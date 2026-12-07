import type { Movimiento } from "../lib/events";
import { formatFechaISO, formatUsdc, shortAddress } from "../lib/money";
import { BadgeTipo, EnlaceTx } from "./comunes";

export function ListaMovimientos({
  movimientos,
  titulos,
}: {
  movimientos: Movimiento[];
  titulos: Record<number, string>;
}) {
  return (
    <div className="movimientos">
      {movimientos.map((m) => (
        <div className="movimiento" key={m.txHash + m.mingaId + m.tipo}>
          {BadgeTipo(m.tipo)}
          <div>
            <div className="movimiento-minga">{titulos[m.mingaId] ?? `Minga ${m.mingaId}`}</div>
            <div className="movimiento-cuenta">{shortAddress(m.cuenta)}</div>
          </div>
          <div className={`movimiento-monto${m.tipo === "created" ? " nulo" : ""}`}>
            {m.tipo === "created" ? `Meta ${formatUsdc(m.monto)}` : `${formatUsdc(m.monto)} USDC`}
          </div>
          <div className="movimiento-info">
            <span>{formatFechaISO(m.fecha)}</span>
            <EnlaceTx hash={m.txHash}>Transacción</EnlaceTx>
          </div>
        </div>
      ))}
    </div>
  );
}
