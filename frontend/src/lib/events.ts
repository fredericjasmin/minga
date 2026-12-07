import { Address, rpc, xdr } from "minga";
import { MINGA_CONTRACT_ID } from "../config";
import { server } from "./stellar";

/** Un movimiento del contrato Minga, decodificado de los eventos. */
export interface Movimiento {
  tipo: "created" | "pledged" | "claimed" | "refunded";
  mingaId: number;
  cuenta: string;
  /** Para created es la meta; para los demás, el monto movido. */
  monto: bigint;
  ledger: number;
  fecha: string; // ISO del cierre del ledger
  txHash: string;
}

export const TIPO_MOVIMIENTO: Record<Movimiento["tipo"], string> = {
  created: "Creación",
  pledged: "Aporte",
  claimed: "Cobro",
  refunded: "Devolución",
};

function scvI128ABigInt(v: xdr.ScVal): bigint {
  const i128 = v.i128();
  return (BigInt(i128.hi().toString()) << 64n) | BigInt(i128.lo().toString());
}

function decodificar(ev: rpc.Api.EventResponse): Movimiento | null {
  try {
    const [nombre, id, cuenta] = ev.topic;
    const tipo = nombre.sym().toString() as Movimiento["tipo"];
    if (tipo !== "created" && tipo !== "pledged" && tipo !== "claimed" && tipo !== "refunded") return null;
    return {
      tipo,
      mingaId: id.u32(),
      cuenta: Address.fromScAddress(cuenta.address()).toString(),
      monto: scvI128ABigInt(ev.value),
      ledger: ev.ledger,
      fecha: ev.ledgerClosedAt,
      txHash: ev.txHash,
    };
  } catch {
    return null;
  }
}

const VENTANA = 10000; // el RPC de testnet rechaza rangos más grandes devolviendo 0 eventos
const FILO = 120000; // ~7 días de ledgers; lo que guarda el RPC

/** Todos los movimientos del contrato Minga dentro de la retención del RPC
 * (~7 días), barriendo hacia atrás en ventanas de 10 000 ledgers.
 * Cachea el resultado 30 segundos para no repetir el barrido en cada página.
 */
let cacheMov: { cuando: number; promesa: Promise<Movimiento[]> } | null = null;

export async function obtenerMovimientos(
  desdeLedger = FILO,
  progreso?: (hecho: number, total: number) => void
): Promise<Movimiento[]> {
  const ahora = Date.now();
  if (cacheMov && ahora - cacheMov.cuando < 30_000) return cacheMov.promesa;
  const promesa = obtenerMovimientosSinCache(desdeLedger, progreso).catch((err) => {
    cacheMov = null;
    throw err;
  });
  cacheMov = { cuando: ahora, promesa };
  return promesa;
}

async function obtenerMovimientosSinCache(
  desdeLedger: number,
  progreso?: (hecho: number, total: number) => void
): Promise<Movimiento[]> {
  const filtros: rpc.Api.EventFilter[] = [{ type: "contract", contractIds: [MINGA_CONTRACT_ID] }];

  const latest = (await server.getLatestLedger()).sequence;
  // Retención real del RPC: la sacamos con una sonda mínima.
  const sonda = await server.getEvents({ filters: filtros, startLedger: latest - 10, limit: 1 });
  const minLedger = Math.max(sonda.oldestLedger, latest - desdeLedger);

  const ventanas: Array<{ start: number; end: number }> = [];
  for (let fin = latest + 1; fin > minLedger; fin -= VENTANA) {
    ventanas.push({ start: Math.max(minLedger, fin - VENTANA), end: fin });
  }

  const porId = new Map<string, Movimiento>();
  let hechas = 0;
  for (const v of ventanas) {
    let res = await server.getEvents({ filters: filtros, startLedger: v.start, endLedger: v.end, limit: 200 });
    for (const ev of res.events) {
      const m = decodificar(ev);
      if (m) porId.set(ev.id, m);
    }
    // Si la ventana venía llena, seguimos el cursor hasta agotarla.
    let pagina = res;
    while (pagina.events.length >= 200 && pagina.cursor) {
      pagina = await server.getEvents({ filters: filtros, cursor: pagina.cursor, limit: 200 });
      for (const ev of pagina.events) {
        const m = decodificar(ev);
        if (m) porId.set(ev.id, m);
      }
    }
    hechas += 1;
    progreso?.(hechas, ventanas.length);
  }

  return [...porId.values()].sort((a, b) => b.ledger - a.ledger); // más recientes primero
}
