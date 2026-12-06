#![no_std]
//! Minga: crowdfunding "todo o nada" para proyectos de barrio.
//!
//! Reglas del dinero:
//! 1. Aportar: el aportante aprueba (`approve`) al contrato en el token USDC y
//!    el contrato cobra con `transfer_from`. Recibe el mismo monto en MINGA,
//!    un token de agradecimiento que solo este contrato puede acuñar.
//! 2. Custodia: el USDC queda en el contrato. Nadie lo puede sacar salvo por
//!    las dos salidas de abajo.
//! 3. Si se llega a la meta, el creador cobra todo lo recaudado (una vez).
//! 4. Si vence el plazo sin llegar a la meta, cada aportante recupera su
//!    aporte y el contrato le retira los MINGA que recibió.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error,
    token::TokenClient, Address, Env, String, Vec,
};

mod reward {
    soroban_sdk::contractimport!(
        file = "../../target/wasm32v1-none/release/minga_token.wasm"
    );
}

const DAY_LEDGERS: u32 = 17_280;
const DATA_TTL: u32 = 120 * DAY_LEDGERS;
const DATA_THRESHOLD: u32 = 60 * DAY_LEDGERS;

const DAY_SECS: u64 = 86_400;
/// Plazo máximo de una minga: 60 días.
const MAX_DURATION: u64 = 60 * DAY_SECS;
const MAX_TITLE: u32 = 80;
const MAX_DESCRIPTION: u32 = 400;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvalidAmount = 1,
    InvalidDeadline = 2,
    TextTooLong = 3,
    NotFound = 4,
    Closed = 5,
    GoalNotReached = 6,
    AlreadyClaimed = 7,
    StillOpen = 8,
    GoalReached = 9,
    NothingToRefund = 10,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    /// Recibe aportes.
    Open,
    /// Llegó a la meta y el creador ya cobró.
    Claimed,
    /// Llegó a la meta y venció el plazo; falta que el creador cobre.
    Funded,
    /// Venció sin llegar a la meta: los aportantes pueden pedir devolución.
    Failed,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Campaign {
    pub id: u32,
    pub creator: Address,
    pub title: String,
    pub description: String,
    /// Meta en unidades del token (USDC tiene 7 decimales).
    pub goal: i128,
    pub raised: i128,
    /// Lo que todavía está en custodia para esta minga.
    pub held: i128,
    /// Unix timestamp (segundos).
    pub deadline: u64,
    pub backers: u32,
    pub claimed: bool,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Usdc,
    Reward,
    NextId,
    Campaign(u32),
    Pledge(u32, Address),
}

#[contractevent(data_format = "single-value")]
pub struct Created {
    #[topic]
    pub id: u32,
    #[topic]
    pub creator: Address,
    pub goal: i128,
}

#[contractevent(data_format = "single-value")]
pub struct Pledged {
    #[topic]
    pub id: u32,
    #[topic]
    pub backer: Address,
    pub amount: i128,
}

#[contractevent(data_format = "single-value")]
pub struct Claimed {
    #[topic]
    pub id: u32,
    #[topic]
    pub creator: Address,
    pub amount: i128,
}

#[contractevent(data_format = "single-value")]
pub struct Refunded {
    #[topic]
    pub id: u32,
    #[topic]
    pub backer: Address,
    pub amount: i128,
}

fn bump_instance(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(DATA_THRESHOLD, DATA_TTL);
}

fn usdc(env: &Env) -> TokenClient<'_> {
    let id: Address = env.storage().instance().get(&DataKey::Usdc).unwrap();
    TokenClient::new(env, &id)
}

fn reward_token(env: &Env) -> reward::Client<'_> {
    let id: Address = env.storage().instance().get(&DataKey::Reward).unwrap();
    reward::Client::new(env, &id)
}

fn load(env: &Env, id: u32) -> Campaign {
    let key = DataKey::Campaign(id);
    let c: Campaign = env
        .storage()
        .persistent()
        .get(&key)
        .unwrap_or_else(|| panic_with_error!(env, Error::NotFound));
    env.storage()
        .persistent()
        .extend_ttl(&key, DATA_THRESHOLD, DATA_TTL);
    c
}

fn save(env: &Env, c: &Campaign) {
    let key = DataKey::Campaign(c.id);
    env.storage().persistent().set(&key, c);
    env.storage()
        .persistent()
        .extend_ttl(&key, DATA_THRESHOLD, DATA_TTL);
}

fn pledge_of(env: &Env, id: u32, backer: &Address) -> i128 {
    env.storage()
        .persistent()
        .get(&DataKey::Pledge(id, backer.clone()))
        .unwrap_or(0)
}

fn set_pledge(env: &Env, id: u32, backer: &Address, amount: i128) {
    let key = DataKey::Pledge(id, backer.clone());
    if amount == 0 {
        env.storage().persistent().remove(&key);
    } else {
        env.storage().persistent().set(&key, &amount);
        env.storage()
            .persistent()
            .extend_ttl(&key, DATA_THRESHOLD, DATA_TTL);
    }
}

fn status(env: &Env, c: &Campaign) -> Status {
    if c.claimed {
        Status::Claimed
    } else if env.ledger().timestamp() < c.deadline {
        Status::Open
    } else if c.raised >= c.goal {
        Status::Funded
    } else {
        Status::Failed
    }
}

#[contract]
pub struct Minga;

#[contractimpl]
impl Minga {
    /// `usdc`: contrato del token en que se aporta (USDC de Testnet).
    /// `reward`: contrato MINGA; después de desplegar, su admin pasa a ser
    /// este contrato.
    pub fn __constructor(env: Env, usdc: Address, reward: Address) {
        env.storage().instance().set(&DataKey::Usdc, &usdc);
        env.storage().instance().set(&DataKey::Reward, &reward);
        env.storage().instance().set(&DataKey::NextId, &0u32);
    }

    /// Crea una minga. Devuelve su id.
    pub fn create(
        env: Env,
        creator: Address,
        title: String,
        description: String,
        goal: i128,
        deadline: u64,
    ) -> u32 {
        creator.require_auth();
        if goal <= 0 {
            panic_with_error!(&env, Error::InvalidAmount);
        }
        let now = env.ledger().timestamp();
        if deadline <= now || deadline > now + MAX_DURATION {
            panic_with_error!(&env, Error::InvalidDeadline);
        }
        if title.len() == 0 || title.len() > MAX_TITLE || description.len() > MAX_DESCRIPTION {
            panic_with_error!(&env, Error::TextTooLong);
        }

        let id: u32 = env.storage().instance().get(&DataKey::NextId).unwrap();
        env.storage().instance().set(&DataKey::NextId, &(id + 1));
        bump_instance(&env);

        save(
            &env,
            &Campaign {
                id,
                creator: creator.clone(),
                title,
                description,
                goal,
                raised: 0,
                held: 0,
                deadline,
                backers: 0,
                claimed: false,
            },
        );
        Created { id, creator, goal }.publish(&env);
        id
    }

    /// Aporta `amount` a una minga. Antes, el aportante tiene que haber
    /// aprobado al contrato en USDC (`approve`) por al menos ese monto.
    pub fn pledge(env: Env, backer: Address, id: u32, amount: i128) {
        backer.require_auth();
        if amount <= 0 {
            panic_with_error!(&env, Error::InvalidAmount);
        }
        let mut c = load(&env, id);
        if status(&env, &c) != Status::Open {
            panic_with_error!(&env, Error::Closed);
        }

        // Cobro con approve + transfer_from: el contrato es el "spender".
        let me = env.current_contract_address();
        usdc(&env).transfer_from(&me, &backer, &me, &amount);

        let before = pledge_of(&env, id, &backer);
        if before == 0 {
            c.backers += 1;
        }
        set_pledge(&env, id, &backer, before + amount);
        c.raised += amount;
        c.held += amount;
        save(&env, &c);
        bump_instance(&env);

        // Agradecimiento: 1 MINGA por cada USDC aportado.
        reward_token(&env).mint(&backer, &amount);

        Pledged { id, backer, amount }.publish(&env);
    }

    /// El creador cobra lo recaudado cuando se alcanzó la meta. Puede cobrar
    /// apenas se llega a la meta, sin esperar el plazo. Al cobrar se cierra.
    pub fn claim(env: Env, id: u32) -> i128 {
        let mut c = load(&env, id);
        c.creator.require_auth();
        if c.claimed {
            panic_with_error!(&env, Error::AlreadyClaimed);
        }
        if c.raised < c.goal {
            panic_with_error!(&env, Error::GoalNotReached);
        }
        let amount = c.held;
        c.claimed = true;
        c.held = 0;
        save(&env, &c);
        bump_instance(&env);

        usdc(&env).transfer(&env.current_contract_address(), &c.creator, &amount);
        Claimed {
            id,
            creator: c.creator.clone(),
            amount,
        }
        .publish(&env);
        amount
    }

    /// Devuelve su aporte a un aportante si la minga venció sin llegar a la
    /// meta. Le retira los MINGA recibidos (los que todavía tenga).
    pub fn refund(env: Env, backer: Address, id: u32) -> i128 {
        backer.require_auth();
        let mut c = load(&env, id);
        match status(&env, &c) {
            Status::Failed => {}
            Status::Open => panic_with_error!(&env, Error::StillOpen),
            _ => panic_with_error!(&env, Error::GoalReached),
        }
        let amount = pledge_of(&env, id, &backer);
        if amount == 0 {
            panic_with_error!(&env, Error::NothingToRefund);
        }
        set_pledge(&env, id, &backer, 0);
        c.held -= amount;
        save(&env, &c);
        bump_instance(&env);

        usdc(&env).transfer(&env.current_contract_address(), &backer, &amount);

        let reward = reward_token(&env);
        let take_back = reward.balance(&backer).min(amount);
        if take_back > 0 {
            reward.clawback(&backer, &take_back);
        }

        Refunded { id, backer, amount }.publish(&env);
        amount
    }

    // ------------------------------------------------------------ lecturas

    pub fn get(env: Env, id: u32) -> Campaign {
        load(&env, id)
    }

    pub fn status(env: Env, id: u32) -> Status {
        let c = load(&env, id);
        status(&env, &c)
    }

    /// Hasta `limit` mingas desde `start`.
    pub fn list(env: Env, start: u32, limit: u32) -> Vec<Campaign> {
        let count: u32 = env.storage().instance().get(&DataKey::NextId).unwrap_or(0);
        let mut out = Vec::new(&env);
        let end = start.saturating_add(limit.min(50)).min(count);
        for id in start..end {
            if let Some(c) = env.storage().persistent().get(&DataKey::Campaign(id)) {
                out.push_back(c);
            }
        }
        out
    }

    pub fn count(env: Env) -> u32 {
        env.storage().instance().get(&DataKey::NextId).unwrap_or(0)
    }

    pub fn pledge_of(env: Env, id: u32, backer: Address) -> i128 {
        pledge_of(&env, id, &backer)
    }

    /// USDC en custodia en todo el contrato.
    pub fn balance(env: Env) -> i128 {
        usdc(&env).balance(&env.current_contract_address())
    }

    pub fn usdc(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Usdc).unwrap()
    }

    pub fn reward(env: Env) -> Address {
        env.storage().instance().get(&DataKey::Reward).unwrap()
    }
}

mod test;
