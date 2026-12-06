#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke},
    token::StellarAssetClient,
    IntoVal,
};

const USDC: i128 = 10_000_000; // 1 USDC con 7 decimales

struct T {
    env: Env,
    minga: MingaClient<'static>,
    usdc: TokenClient<'static>,
    reward: reward::Client<'static>,
    creator: Address,
}

fn setup() -> T {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| l.timestamp = 1_000_000);

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let usdc_id = sac.address();

    let deployer = Address::generate(&env);
    let reward_id = env.register(
        reward::WASM,
        (
            deployer,
            7u32,
            String::from_str(&env, "Minga"),
            String::from_str(&env, "MINGA"),
        ),
    );
    let minga_id = env.register(Minga, (usdc_id.clone(), reward_id.clone()));
    let reward = reward::Client::new(&env, &reward_id);
    reward.set_admin(&minga_id);

    T {
        minga: MingaClient::new(&env, &minga_id),
        usdc: TokenClient::new(&env, &usdc_id),
        reward,
        creator: Address::generate(&env),
        env,
    }
}

impl T {
    fn backer(&self, usdc: i128) -> Address {
        let b = Address::generate(&self.env);
        StellarAssetClient::new(&self.env, &self.usdc.address).mint(&b, &(usdc * USDC));
        b
    }

    fn approve(&self, backer: &Address, amount: i128) {
        let until = self.env.ledger().sequence() + 1_000;
        self.usdc
            .approve(backer, &self.minga.address, &amount, &until);
    }

    fn create(&self, goal_usdc: i128) -> u32 {
        self.minga.create(
            &self.creator,
            &String::from_str(&self.env, "Techo de la escuela"),
            &String::from_str(&self.env, "Láminas nuevas antes de las lluvias"),
            &(goal_usdc * USDC),
            &(self.env.ledger().timestamp() + 7 * DAY_SECS),
        )
    }

    fn pass_deadline(&self) {
        self.env
            .ledger()
            .with_mut(|l| l.timestamp += 8 * DAY_SECS);
    }
}

#[test]
fn pledge_uses_approve_and_transfer_from() {
    let t = setup();
    let id = t.create(100);
    let ana = t.backer(50);

    t.approve(&ana, 30 * USDC);
    t.minga.pledge(&ana, &id, &(30 * USDC));

    assert_eq!(t.usdc.balance(&ana), 20 * USDC);
    assert_eq!(t.usdc.balance(&t.minga.address), 30 * USDC);
    assert_eq!(t.minga.balance(), 30 * USDC);
    // El allowance se gastó completo.
    assert_eq!(t.usdc.allowance(&ana, &t.minga.address), 0);
    // Recibió MINGA 1 a 1.
    assert_eq!(t.reward.balance(&ana), 30 * USDC);

    let c = t.minga.get(&id);
    assert_eq!(c.raised, 30 * USDC);
    assert_eq!(c.backers, 1);
    assert_eq!(t.minga.pledge_of(&id, &ana), 30 * USDC);
}

#[test]
fn pledge_without_approve_fails() {
    let t = setup();
    let id = t.create(100);
    let ana = t.backer(50);
    assert!(t.minga.try_pledge(&ana, &id, &(10 * USDC)).is_err());
    assert_eq!(t.usdc.balance(&ana), 50 * USDC);
}

#[test]
fn creator_claims_when_goal_is_reached() {
    let t = setup();
    let id = t.create(40);
    let ana = t.backer(50);
    let beto = t.backer(50);
    t.approve(&ana, 25 * USDC);
    t.minga.pledge(&ana, &id, &(25 * USDC));

    // Todavía no llega a la meta.
    assert_eq!(
        t.minga.try_claim(&id),
        Err(Ok(soroban_sdk::Error::from_contract_error(
            Error::GoalNotReached as u32
        )))
    );

    t.approve(&beto, 20 * USDC);
    t.minga.pledge(&beto, &id, &(20 * USDC));
    assert_eq!(t.minga.claim(&id), 45 * USDC);
    assert_eq!(t.usdc.balance(&t.creator), 45 * USDC);
    assert_eq!(t.minga.balance(), 0);
    assert_eq!(t.minga.status(&id), Status::Claimed);

    // No se puede cobrar dos veces ni aportar después de cobrar.
    assert!(t.minga.try_claim(&id).is_err());
    t.approve(&ana, USDC);
    assert!(t.minga.try_pledge(&ana, &id, &USDC).is_err());
}

#[test]
fn backers_get_refund_when_goal_fails() {
    let t = setup();
    let id = t.create(100);
    let ana = t.backer(50);
    t.approve(&ana, 30 * USDC);
    t.minga.pledge(&ana, &id, &(30 * USDC));

    // Antes del plazo no hay devolución.
    assert!(t.minga.try_refund(&ana, &id).is_err());

    t.pass_deadline();
    assert_eq!(t.minga.status(&id), Status::Failed);
    assert!(t.minga.try_claim(&id).is_err());
    assert!(t.minga.try_pledge(&ana, &id, &USDC).is_err());

    assert_eq!(t.minga.refund(&ana, &id), 30 * USDC);
    assert_eq!(t.usdc.balance(&ana), 50 * USDC);
    assert_eq!(t.reward.balance(&ana), 0);
    assert_eq!(t.minga.get(&id).held, 0);
    // Una sola vez.
    assert!(t.minga.try_refund(&ana, &id).is_err());
}

#[test]
fn refund_works_even_if_backer_moved_their_minga() {
    let t = setup();
    let id = t.create(100);
    let ana = t.backer(10);
    t.approve(&ana, 10 * USDC);
    t.minga.pledge(&ana, &id, &(10 * USDC));
    let friend = Address::generate(&t.env);
    t.reward.transfer(&ana, &friend, &(4 * USDC));

    t.pass_deadline();
    assert_eq!(t.minga.refund(&ana, &id), 10 * USDC);
    assert_eq!(t.reward.balance(&ana), 0);
}

#[test]
fn funded_campaign_cannot_be_refunded() {
    let t = setup();
    let id = t.create(10);
    let ana = t.backer(10);
    t.approve(&ana, 10 * USDC);
    t.minga.pledge(&ana, &id, &(10 * USDC));
    t.pass_deadline();
    assert_eq!(t.minga.status(&id), Status::Funded);
    assert!(t.minga.try_refund(&ana, &id).is_err());
    assert_eq!(t.minga.claim(&id), 10 * USDC);
}

// ------------------------------------------------ intentos sin permiso

#[test]
fn stranger_cannot_claim_the_funds() {
    let t = setup();
    let id = t.create(10);
    let ana = t.backer(10);
    t.approve(&ana, 10 * USDC);
    t.minga.pledge(&ana, &id, &(10 * USDC));

    // Firma solo el atacante; el contrato exige la firma del creador.
    let thief = Address::generate(&t.env);
    let res = t
        .minga
        .mock_auths(&[MockAuth {
            address: &thief,
            invoke: &MockAuthInvoke {
                contract: &t.minga.address,
                fn_name: "claim",
                args: (id,).into_val(&t.env),
                sub_invokes: &[],
            },
        }])
        .try_claim(&id);
    assert!(res.is_err());
    assert_eq!(t.minga.balance(), 10 * USDC);
    assert_eq!(t.usdc.balance(&thief), 0);
}

#[test]
fn stranger_cannot_refund_someone_else() {
    let t = setup();
    let id = t.create(100);
    let ana = t.backer(10);
    t.approve(&ana, 10 * USDC);
    t.minga.pledge(&ana, &id, &(10 * USDC));
    t.pass_deadline();

    let thief = Address::generate(&t.env);
    let res = t
        .minga
        .mock_auths(&[MockAuth {
            address: &thief,
            invoke: &MockAuthInvoke {
                contract: &t.minga.address,
                fn_name: "refund",
                args: (ana.clone(), id).into_val(&t.env),
                sub_invokes: &[],
            },
        }])
        .try_refund(&ana, &id);
    assert!(res.is_err());
    // Y si pide devolución a su nombre, no tiene nada.
    assert!(t.minga.try_refund(&thief, &id).is_err());
    assert_eq!(t.minga.balance(), 10 * USDC);
}

#[test]
fn stranger_cannot_pull_from_a_backer_with_pledge() {
    let t = setup();
    let id = t.create(100);
    let ana = t.backer(50);
    t.approve(&ana, 50 * USDC);

    // Ana aprobó al contrato, pero un extraño no puede aportar en su nombre.
    let thief = Address::generate(&t.env);
    let res = t
        .minga
        .mock_auths(&[MockAuth {
            address: &thief,
            invoke: &MockAuthInvoke {
                contract: &t.minga.address,
                fn_name: "pledge",
                args: (ana.clone(), id, 50 * USDC).into_val(&t.env),
                sub_invokes: &[],
            },
        }])
        .try_pledge(&ana, &id, &(50 * USDC));
    assert!(res.is_err());
    assert_eq!(t.usdc.balance(&ana), 50 * USDC);
}

#[test]
fn stranger_cannot_mint_minga() {
    let t = setup();
    let thief = Address::generate(&t.env);
    let res = t
        .reward
        .mock_auths(&[MockAuth {
            address: &thief,
            invoke: &MockAuthInvoke {
                contract: &t.reward.address,
                fn_name: "mint",
                args: (thief.clone(), 1_000 * USDC).into_val(&t.env),
                sub_invokes: &[],
            },
        }])
        .try_mint(&thief, &(1_000 * USDC));
    assert!(res.is_err());
    assert_eq!(t.reward.admin(), t.minga.address);
}

// ------------------------------------------------ validaciones

#[test]
fn create_validates_inputs() {
    let t = setup();
    let now = t.env.ledger().timestamp();
    let title = String::from_str(&t.env, "Cancha");
    let desc = String::from_str(&t.env, "");
    assert!(t.minga.try_create(&t.creator, &title, &desc, &0, &(now + DAY_SECS)).is_err());
    assert!(t.minga.try_create(&t.creator, &title, &desc, &USDC, &now).is_err());
    assert!(t
        .minga
        .try_create(&t.creator, &title, &desc, &USDC, &(now + MAX_DURATION + 1))
        .is_err());
    assert_eq!(t.minga.count(), 0);
    t.create(5);
    t.create(5);
    assert_eq!(t.minga.count(), 2);
    assert_eq!(t.minga.list(&0, &10).len(), 2);
}
