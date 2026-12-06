#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    IntoVal,
};

fn setup() -> (Env, MingaTokenClient<'static>, Address) {
    let env = Env::default();
    let admin = Address::generate(&env);
    let id = env.register(
        MingaToken,
        (
            admin.clone(),
            7u32,
            String::from_str(&env, "Minga"),
            String::from_str(&env, "MINGA"),
        ),
    );
    (env.clone(), MingaTokenClient::new(&env, &id), admin)
}

#[test]
fn metadata() {
    let (_env, token, admin) = setup();
    assert_eq!(token.symbol(), String::from_str(&token.env, "MINGA"));
    assert_eq!(token.decimals(), 7);
    assert_eq!(token.admin(), admin);
    assert_eq!(token.total_supply(), 0);
}

#[test]
fn admin_mints_and_holders_transfer() {
    let (env, token, _admin) = setup();
    env.mock_all_auths();
    let a = Address::generate(&env);
    let b = Address::generate(&env);
    token.mint(&a, &100);
    token.transfer(&a, &b, &30);
    assert_eq!(token.balance(&a), 70);
    assert_eq!(token.balance(&b), 30);
    assert_eq!(token.total_supply(), 100);
}

#[test]
fn stranger_cannot_mint() {
    let (env, token, _admin) = setup();
    let stranger = Address::generate(&env);
    // Solo firma el extraño, no el admin: tiene que fallar.
    let res = token
        .mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &token.address,
                fn_name: "mint",
                args: (stranger.clone(), 1_000i128).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .try_mint(&stranger, &1_000);
    assert!(res.is_err());
    assert_eq!(token.balance(&stranger), 0);
}

#[test]
fn old_admin_cannot_mint_after_handing_over() {
    let (env, token, admin) = setup();
    let minga = Address::generate(&env);
    env.mock_all_auths();
    token.set_admin(&minga);
    assert_eq!(token.admin(), minga);

    let res = token
        .mock_auths(&[MockAuth {
            address: &admin,
            invoke: &MockAuthInvoke {
                contract: &token.address,
                fn_name: "mint",
                args: (admin.clone(), 5i128).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .try_mint(&admin, &5);
    assert!(res.is_err());
}

#[test]
fn transfer_from_needs_allowance() {
    let (env, token, _admin) = setup();
    env.mock_all_auths();
    let owner = Address::generate(&env);
    let spender = Address::generate(&env);
    token.mint(&owner, &50);

    assert!(token.try_transfer_from(&spender, &owner, &spender, &10).is_err());

    token.approve(&owner, &spender, &20, &(env.ledger().sequence() + 100));
    token.transfer_from(&spender, &owner, &spender, &15);
    assert_eq!(token.balance(&spender), 15);
    assert_eq!(token.allowance(&owner, &spender), 5);
    assert!(token.try_transfer_from(&spender, &owner, &spender, &10).is_err());
}

#[test]
fn clawback_reduces_supply() {
    let (env, token, _admin) = setup();
    env.mock_all_auths();
    let a = Address::generate(&env);
    token.mint(&a, &40);
    token.clawback(&a, &40);
    assert_eq!(token.balance(&a), 0);
    assert_eq!(token.total_supply(), 0);
}
