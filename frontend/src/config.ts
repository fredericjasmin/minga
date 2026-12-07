import { Asset } from "minga";

/** Contrato Minga (crowdfunding). */
export const MINGA_CONTRACT_ID: string = import.meta.env.VITE_MINGA_ID ?? "CDWJQKIRVTMGSK7ITU5KJB63Q3VLLZFM6QMSR3K46ZY2U5NTHBIYUOI5";
/** SAC de USDC en Testnet. */
export const USDC_CONTRACT_ID: string = import.meta.env.VITE_USDC_ID ?? "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
/** Token MINGA (SEP-41, lo acuña el contrato Minga). */
export const MINGA_TOKEN_ID: string = import.meta.env.VITE_MINGA_TOKEN_ID ?? "CA2RVBQKYNPP5OMIDEWL3B44QPINRQS3DSVSKVXNAPHMGGTXLIA6WU4V";

export const RPC_URL: string = import.meta.env.VITE_RPC_URL ?? "https://soroban-testnet.stellar.org";
export const HORIZON_URL: string = import.meta.env.VITE_HORIZON_URL ?? "https://horizon-testnet.stellar.org";
export const NETWORK_PASSPHRASE: string = import.meta.env.VITE_NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015";
export const NETWORK = "TESTNET";

/** Activo clásico USDC de Testnet (para trustline y path payment). */
export const USDC_ASSET = new Asset(
  "USDC",
  import.meta.env.VITE_USDC_ISSUER ?? "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
);

export const DECIMALS = 7;

/** Vida del approve en ledgers: un día a 5 segundos por ledger. */
export const APPROVE_LEDGERS = 17280;

export const EXPLORER = {
  tx: (hash: string) => `https://stellar.expert/explorer/testnet/tx/${hash}`,
  contract: (id: string) => `https://stellar.expert/explorer/testnet/contract/${id}`,
  account: (address: string) => `https://stellar.expert/explorer/testnet/account/${address}`,
};

export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const CIRCLE_FAUCET_URL = "https://faucet.circle.com";

/** Máximo de días de plazo que acepta el contrato. */
export const MAX_DIAS = 60;
