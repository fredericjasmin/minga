import {
  Client as MingaClient,
  contract,
  rpc,
  Horizon,
  type Campaign,
  type Status,
} from "minga";
import {
  MINGA_CONTRACT_ID,
  MINGA_TOKEN_ID,
  USDC_CONTRACT_ID,
  RPC_URL,
  HORIZON_URL,
  NETWORK_PASSPHRASE,
} from "../config";

/** Firmante estilo SEP-43: lo que aporta la wallet conectada. */
export interface Firmante {
  address: string;
  signTransaction: (xdr: string, opts?: { networkPassphrase?: string; address?: string }) => Promise<{ signedTxXdr: string; signerAddress?: string }>;
}

export type Fase = "preparando" | "firmando" | "enviando";

export const server = new rpc.Server(RPC_URL);
export const horizon = new Horizon.Server(HORIZON_URL);

/** Cliente del contrato Minga. Para lecturas no hace falta wallet. */
export function clienteMinga(firmante?: Firmante): MingaClient {
  return new MingaClient({
    contractId: MINGA_CONTRACT_ID,
    networkPassphrase: NETWORK_PASSPHRASE,
    rpcUrl: RPC_URL,
    ...(firmante
      ? { publicKey: firmante.address, signTransaction: firmante.signTransaction }
      : {}),
  });
}

/** Interfaz del cliente genérico de token (SEP-41) para USDC y MINGA. */
export interface TokenClient {
  balance: (args: { id: string }) => Promise<contract.AssembledTransaction<bigint>>;
  allowance: (args: { from: string; spender: string }) => Promise<contract.AssembledTransaction<bigint>>;
  approve: (args: {
    from: string;
    spender: string;
    amount: bigint;
    /** Nombre del campo en el spec del Stellar Asset Contract (USDC). */
    expiration_ledger?: number;
    /** Nombre del campo en tokens SEP-41 escritos en Rust (MINGA). */
    live_until_ledger?: number;
  }) => Promise<contract.AssembledTransaction<boolean>>;
  symbol: () => Promise<contract.AssembledTransaction<string>>;
  decimals: () => Promise<contract.AssembledTransaction<number>>;
  total_supply?: () => Promise<contract.AssembledTransaction<bigint>>;
}

/** Cliente genérico de un token SEP-41 a partir del id del contrato. */
export async function clienteToken(contractId: string, firmante?: Firmante): Promise<TokenClient> {
  const cliente = await contract.Client.from<TokenClient>({
    contractId,
    networkPassphrase: NETWORK_PASSPHRASE,
    rpcUrl: RPC_URL,
    ...(firmante
      ? { publicKey: firmante.address, signTransaction: firmante.signTransaction }
      : {}),
  });
  return cliente as unknown as TokenClient;
}

/**
 * Arma la transacción, pide la firma a la wallet y la envía.
 * `enFase` informa el avance para la interfaz.
 */
export async function firmarYEnviar<T>(
  armar: () => Promise<contract.AssembledTransaction<T>>,
  firmante: Firmante,
  enFase: (fase: Fase) => void,
): Promise<{ resultado: T; hash: string }> {
  enFase("preparando");
  const tx = await armar();
  enFase("firmando");
  await tx.sign({ signTransaction: firmante.signTransaction });
  enFase("enviando");
  const enviada = await tx.send();
  const hash = enviada.sendTransactionResponse?.hash ?? "";
  return { resultado: enviada.result, hash };
}

// ---------------------------------------------------------------------------
// Lecturas de Minga
// ---------------------------------------------------------------------------

/** Todas las mingas, en páginas de 50 (máximo del contrato). */
export async function obtenerMingas(): Promise<Campaign[]> {
  const cliente = clienteMinga();
  const total = (await cliente.count()).result;
  const mingas: Campaign[] = [];
  for (let start = 0; start < total; start += 50) {
    const lote = (await cliente.list({ start, limit: Math.min(50, total - start) })).result;
    mingas.push(...lote);
  }
  return mingas;
}

export async function obtenerMinga(id: number): Promise<Campaign> {
  const cliente = clienteMinga();
  return (await cliente.get({ id })).result;
}

export async function obtenerEstado(id: number): Promise<Status> {
  const cliente = clienteMinga();
  return (await cliente.status({ id })).result;
}

export async function obtenerAporte(id: number, backer: string): Promise<bigint> {
  const cliente = clienteMinga();
  return (await cliente.pledge_of({ id, backer })).result;
}

/** USDC en custodia en todo el contrato. */
export async function obtenerCustodia(): Promise<bigint> {
  const cliente = clienteMinga();
  return (await cliente.balance()).result;
}

/** Total de MINGA en circulación. */
export async function obtenerSuministroMinga(): Promise<bigint> {
  const token = await clienteToken(MINGA_TOKEN_ID);
  if (!token.total_supply) throw new Error("El token MINGA no expone total_supply.");
  return (await token.total_supply()).result;
}

export async function ledgerActual(): Promise<number> {
  return (await server.getLatestLedger()).sequence;
}

/** Saldo de USDC de una cuenta. Cero si no existe o no tiene trustline. */
export async function saldoUsdc(address: string): Promise<bigint> {
  try {
    const token = await clienteToken(USDC_CONTRACT_ID);
    return (await token.balance({ id: address })).result;
  } catch {
    return 0n;
  }
}

/** Saldo de MINGA de una cuenta. Cero si no existe la trustline. */
export async function saldoMinga(address: string): Promise<bigint> {
  try {
    const token = await clienteToken(MINGA_TOKEN_ID);
    return (await token.balance({ id: address })).result;
  } catch {
    return 0n;
  }
}

/** Allowance vigente de una cuenta para el contrato Minga. */
export async function allowanceUsdc(address: string): Promise<bigint> {
  try {
    const token = await clienteToken(USDC_CONTRACT_ID);
    return (await token.allowance({ from: address, spender: MINGA_CONTRACT_ID })).result;
  } catch {
    return 0n;
  }
}

/** ¿Existe la cuenta en la red? */
export async function existeCuenta(address: string): Promise<boolean> {
  try {
    await server.getAccount(address);
    return true;
  } catch {
    return false;
  }
}
