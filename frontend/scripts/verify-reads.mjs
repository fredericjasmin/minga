/**
 * Verificación de lecturas reales contra Stellar Testnet.
 * Corrélo con: npm run verify
 * No firma nada: solo simula lecturas y lee eventos.
 *
 * Dato importante descubierto probando contra el RPC de testnet:
 * getEvents acepta un rango de como máximo 10 000 ledgers; con rangos
 * más grandes devuelve 0 eventos sin error. Por eso el barrido va por
 * ventanas de 10 000 ledgers hacia atrás (el RPC guarda ~7 días).
 */
import { Client as MingaClient, networks, rpc, contract, Address } from "minga";

const RPC_URL = "https://soroban-testnet.stellar.org";
const USDC_ID = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA";
const MINGA_TOKEN_ID = "CA2RVBQKYNPP5OMIDEWL3B44QPINRQS3DSVSKVXNAPHMGGTXLIA6WU4V";
const passphrase = networks.testnet.networkPassphrase;
const mingaId = networks.testnet.contractId;

const server = new rpc.Server(RPC_URL);
const fmt = (units) => `${(Number(units) / 1e7).toFixed(2)} USDC (${units} unidades)`;
const short = (a) => `${a.slice(0, 6)}…${a.slice(-6)}`;

/** i128 (xdr viejo) a BigInt. */
function scvI128ToBig(v) {
  const i128 = v.i128();
  return (BigInt(i128.hi().toString()) << 64n) | BigInt(i128.lo().toString());
}

console.log("== Minga: lecturas ==");
const mc = new MingaClient({ contractId: mingaId, networkPassphrase: passphrase, rpcUrl: RPC_URL });

const count = (await mc.count()).result;
console.log("count:", count);

const campaigns = (await mc.list({ start: 0, limit: 50 })).result;
for (const c of campaigns) {
  const st = (await mc.status({ id: c.id })).result;
  console.log(
    `minga ${c.id} [${st.tag}] "${c.title}" creador=${short(c.creator)}`,
    `meta=${fmt(c.goal)} recaudado=${fmt(c.raised)} en_custodia=${fmt(c.held)}`,
    `aportantes=${c.backers} cobrada=${c.claimed}`,
    `vence=${new Date(Number(c.deadline) * 1000).toISOString()}`
  );
}

console.log("balance (USDC en custodia):", fmt((await mc.balance()).result));
console.log("usdc():", (await mc.usdc()).result);
console.log("reward():", (await mc.reward()).result);

console.log("\n== Tokens ==");
const tokenOpts = (id) => ({ contractId: id, networkPassphrase: passphrase, rpcUrl: RPC_URL });
const usdcTok = await contract.Client.from(tokenOpts(USDC_ID));
const mingaTok = await contract.Client.from(tokenOpts(MINGA_TOKEN_ID));

console.log("USDC:", (await usdcTok.symbol()).result, (await usdcTok.decimals()).result, "decimales");
console.log("MINGA:", (await mingaTok.symbol()).result, (await mingaTok.decimals()).result, "decimales");
const contractAddress = Address.fromString(mingaId).toString();
console.log("USDC del contrato Minga según el token:", fmt((await usdcTok.balance({ id: contractAddress })).result));
try {
  console.log("MINGA total_supply:", fmt((await mingaTok.total_supply()).result));
} catch (e) {
  console.log("MINGA no expone total_supply:", String(e).slice(0, 120));
}

console.log("\n== Eventos (getEvents por ventanas de 10 000 ledgers) ==");
const latest = (await server.getLatestLedger()).sequence;
const probe = await server.getEvents({
  filters: [{ type: "contract", contractIds: [mingaId] }],
  startLedger: latest - 10,
  limit: 1,
});
console.log("ledger actual:", latest, "| retención: oldestLedger", probe.oldestLedger);

const filters = [{ type: "contract", contractIds: [mingaId] }];
const WINDOW = 10000;
const minLedger = Math.max(probe.oldestLedger, latest - 120000);
const windows = [];
for (let end = latest + 1; end > minLedger; end -= WINDOW) {
  windows.push({ start: Math.max(minLedger, end - WINDOW), end });
}
console.log(`ventanas: ${windows.length} (${windows[0].start} a ${latest})`);

const byId = new Map();
for (const w of windows) {
  const res = await server.getEvents({
    filters,
    startLedger: w.start,
    endLedger: w.end,
    limit: 200,
  });
  for (const ev of res.events) byId.set(ev.id, ev);
}
const events = [...byId.values()].sort((a, b) => a.ledger - b.ledger);
console.log("movimientos encontrados:", events.length);
for (const ev of events) {
  const name = ev.topic[0].sym().toString();
  const id = ev.topic[1].u32();
  const who = Address.fromScAddress(ev.topic[2].address()).toString();
  const amount = scvI128ToBig(ev.value);
  console.log(
    `${name} minga=${id} quien=${short(who)} monto=${fmt(amount)}`,
    `ledger=${ev.ledger} fecha=${ev.ledgerClosedAt} tx=${ev.txHash.slice(0, 10)}…`
  );
}

// allowance de un aportante real contra el contrato Minga
const pledged = events.filter((ev) => ev.topic[0].sym().toString() === "pledged").at(-1);
if (pledged) {
  const backer = Address.fromScAddress(pledged.topic[2].address()).toString();
  const allowance = (await usdcTok.allowance({ from: backer, spender: mingaId })).result;
  console.log("\nallowance actual de", short(backer), "para Minga:", fmt(allowance));
}

console.log("\nListo: lecturas verificadas.");
