import type { Campaign, Status } from "minga";
import { EXPLORER } from "../config";
import { formatUsdc, formatUsdcUp, shortAddress, tiempoRestante } from "../lib/money";
import { IconoEnlace } from "./icons";

/** Etiqueta del estado de una minga. */
export function BadgeEstado({ estado }: { estado: Status }) {
  switch (estado.tag) {
    case "Open":
      return <span className="badge badge-abierta">Abierta</span>;
    case "Funded":
      return <span className="badge badge-meta">Meta alcanzada</span>;
    case "Claimed":
      return <span className="badge badge-cobrada">Cobrada</span>;
    case "Failed":
      return <span className="badge badge-vencida">Vencida sin meta</span>;
    default:
      return null;
  }
}

export function BadgeTipo(tipo: "created" | "pledged" | "claimed" | "refunded") {
  switch (tipo) {
    case "pledged":
      return <span className="badge badge-aporte">Aporte</span>;
    case "claimed":
      return <span className="badge badge-cobro">Cobro</span>;
    case "refunded":
      return <span className="badge badge-devolucion">Devolución</span>;
    default:
      return <span className="badge badge-creacion">Creación</span>;
  }
}

export function Progreso({ recaudado, meta }: { recaudado: bigint; meta: bigint }) {
  const pct = meta <= 0n ? 0 : Number((recaudado * 10000n) / meta) / 100;
  return (
    <div
      className={`progreso${recaudado >= meta && meta > 0n ? " progreso-meta" : ""}`}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${pct.toFixed(0)} por ciento de la meta`}
    >
      <div className="progreso-fill" style={{ width: `${Math.min(100, Math.max(pct, recaudado > 0n ? 2 : 0))}%` }} />
    </div>
  );
}

/** Resumen recaudado/meta en USDC. */
export function Montos({ minga }: { minga: Campaign }) {
  return (
    <>
      <div className="minga-numeros">
        <strong>{formatUsdc(minga.raised)} USDC</strong>
        <span>de {formatUsdcUp(minga.goal)} USDC</span>
      </div>
      <Progreso recaudado={minga.raised} meta={minga.goal} />
    </>
  );
}

export function MingaCard({ minga, estado }: { minga: Campaign; estado?: Status }) {
  const tiempo = tiempoRestante(minga.deadline);
  return (
    <a className="tarjeta tarjeta-enlace minga-card" href={`#/minga/${minga.id}`}>
      <div className="minga-card-top">
        <h3>{minga.title}</h3>
        {estado ? <BadgeEstado estado={estado} /> : null}
      </div>
      <p>{minga.description}</p>
      <div>
        <Montos minga={minga} />
      </div>
      <div className="minga-meta">
        <span>
          {minga.backers} {minga.backers === 1 ? "aportante" : "aportantes"}
        </span>
        <span>
          {tiempo.vencida ? "Plazo vencido" : `Quedan ${tiempo.texto}`}
        </span>
        <span>Creada por {shortAddress(minga.creator)}</span>
      </div>
    </a>
  );
}

export function EnlaceTx({ hash, children }: { hash: string; children?: React.ReactNode }) {
  return (
    <a href={EXPLORER.tx(hash)} target="_blank" rel="noreferrer">
      {children ?? "Ver la transacción en Stellar Expert"}
      <IconoEnlace />
    </a>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="cargando" role="status">
      <span className="espera" />
      {texto}
    </div>
  );
}
