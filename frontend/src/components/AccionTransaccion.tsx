import { useState } from "react";
import { traducirError } from "../lib/errors";
import { EnlaceTx } from "./comunes";

type Variante = "primario" | "secundario" | "tierra";

const ETIQUETA_FASE: Record<string, string> = {
  preparando: "Preparando…",
  firmando: "Firmando en la wallet…",
  enviando: "Enviando…",
};

export interface ResultadoAccion<T = unknown> {
  hash: string;
  /** Valor de retorno del contrato cuando es útil (p. ej. el id de una minga nueva). */
  valor?: T;
}

/**
 * Botón que corre una acción de blockchain informando cada fase:
 * preparación, firma en la wallet y envío a la red. Muestra el
 * resultado con enlace al explorador o un error legible.
 */
export function AccionTransaccion<T = unknown>({
  etiqueta,
  variante = "primario",
  chico = false,
  deshabilitado,
  ejecutar,
  alExito,
  mensajeExito = "Listo.",
}: {
  etiqueta: string;
  variante?: Variante;
  chico?: boolean;
  deshabilitado?: boolean;
  ejecutar: (enFase: (fase: "preparando" | "firmando" | "enviando") => void) => Promise<ResultadoAccion<T>>;
  alExito?: (resultado: ResultadoAccion<T>) => void;
  mensajeExito?: string;
}) {
  const [fase, setFase] = useState<"preparando" | "firmando" | "enviando" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hash, setHash] = useState<string | null>(null);

  const ocupado = fase !== null;

  async function correr() {
    setError(null);
    setHash(null);
    try {
      const resultado = await ejecutar((f) => setFase(f));
      setHash(resultado.hash);
      alExito?.(resultado);
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setFase(null);
    }
  }

  return (
    <div>
      <button
        className={`btn btn-${variante}${chico ? " btn-chico" : ""}`}
        onClick={correr}
        disabled={deshabilitado || ocupado}
      >
        {ocupado ? (
          <>
            <span className="espera" />
            {ETIQUETA_FASE[fase!] ?? "Un momento…"}
          </>
        ) : (
          etiqueta
        )}
      </button>
      {hash ? (
        <div className="aviso aviso-exito" role="status">
          {mensajeExito} <EnlaceTx hash={hash} />
        </div>
      ) : null}
      {error ? (
        <div className="aviso aviso-error" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
