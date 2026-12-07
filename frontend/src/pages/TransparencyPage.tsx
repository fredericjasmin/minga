import { useEffect, useState } from "react";
import type { Campaign } from "minga";
import { CIRCLE_FAUCET_URL, EXPLORER, MINGA_CONTRACT_ID, MINGA_TOKEN_ID, USDC_CONTRACT_ID } from "../config";
import { formatUsdc } from "../lib/money";
import { obtenerCustodia, obtenerMingas, obtenerSuministroMinga } from "../lib/stellar";
import { obtenerMovimientos, type Movimiento } from "../lib/events";
import { Cargando } from "../components/comunes";
import { ListaMovimientos } from "../components/Movimientos";

export function TransparencyPage() {
  const [custodia, setCustodia] = useState<bigint | null>(null);
  const [suministro, setSuministro] = useState<bigint | null>(null);
  const [mingas, setMingas] = useState<Campaign[] | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[] | null>(null);
  const [progreso, setProgreso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [cust, mingasLista] = await Promise.all([obtenerCustodia(), obtenerMingas()]);
        if (!vivo) return;
        setCustodia(cust);
        setMingas(mingasLista);
        const supply = await obtenerSuministroMinga();
        if (!vivo) return;
        setSuministro(supply);
      } catch {
        if (vivo) setError("No se pudo leer la información del contrato. Intentá de nuevo en un momento.");
      }
    })();
    (async () => {
      try {
        const todos = await obtenerMovimientos(120000, (hecho, total) =>
          setProgreso(`Revisando la red, ventana ${hecho} de ${total}…`)
        );
        if (!vivo) return;
        setMovimientos(todos);
      } catch {
        if (vivo) setMovimientos([]);
      } finally {
        if (vivo) setProgreso(null);
      }
    })();
    return () => {
      vivo = false;
    };
  }, []);

  const titulos = Object.fromEntries((mingas ?? []).map((m) => [m.id, m.title]));

  return (
    <section className="seccion">
      <h1>Transparencia</h1>
      <p className="ayuda texto-intro">
        Todo lo que pasa con el dinero de las mingas se puede revisar aquí, movimiento por movimiento, leyendo
        la cadena directamente.
      </p>

      <div className="tarjeta tarjeta-padre reglas">
        <h2>Cómo se maneja el dinero</h2>
        <p>
          Los aportes quedan en custodia del contrato Minga: ni el creador de la minga ni quienes hacemos esta
          página pueden moverlos. El creador solo puede cobrar cuando su minga llega a la meta, y se lleva todo
          lo recaudado. Si el plazo vence sin llegar a la meta, cada aportante recupera su dinero con una
          devolución y el contrato retira los MINGA recibidos. Cada movimiento de abajo salió de una
          transacción firmada en la red, con su enlace para revisarla.
        </p>
      </div>

      {error ? (
        <div className="aviso aviso-error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="stats seccion">
        <div className="tarjeta stat">
          <div className="numeral">
            <strong>{custodia === null ? "…" : formatUsdc(custodia)}</strong>
            <span>USDC</span>
          </div>
          <p>
            En custodia en el{" "}
            <a href={EXPLORER.contract(MINGA_CONTRACT_ID)} target="_blank" rel="noreferrer">
              contrato Minga
            </a>
            . Es la suma de los aportes de las mingas que todavía no cobran ni devuelven.
          </p>
        </div>
        <div className="tarjeta stat">
          <div className="numeral">
            <strong>{suministro === null ? "…" : formatUsdc(suministro)}</strong>
            <span>MINGA</span>
          </div>
          <p>
            Tokens MINGA en circulación. Cada aporte acredita la misma cantidad en MINGA y cada devolución la
            retira. Contrato del{" "}
            <a href={EXPLORER.contract(MINGA_TOKEN_ID)} target="_blank" rel="noreferrer">
              token
            </a>
            .
          </p>
        </div>
      </div>

      <div className="seccion">
        <div className="seccion-encabezado">
          <h2>Todos los movimientos</h2>
          <span className="ayuda">Últimos 7 días de la red, o lo que guarde el RPC.</span>
        </div>
        {movimientos === null ? (
          <Cargando texto={progreso ?? "Revisando la red…"} />
        ) : movimientos.length === 0 ? (
          <div className="vacio">
            <strong>Sin movimientos todavía</strong>
            Cuando alguien cree, aporte, cobre o reciba una devolución, aparece acá con su transacción.
          </div>
        ) : (
          <ListaMovimientos movimientos={movimientos} titulos={titulos} />
        )}
      </div>

      <div className="seccion">
        <h2>Contratos de esta app</h2>
        <ul className="lista-contratos">
          <li>
            <a href={EXPLORER.contract(MINGA_CONTRACT_ID)} target="_blank" rel="noreferrer">
              Minga
            </a>{" "}
            <span className="direccion">{MINGA_CONTRACT_ID}</span>
          </li>
          <li>
            <a href={EXPLORER.contract(USDC_CONTRACT_ID)} target="_blank" rel="noreferrer">
              USDC de prueba
            </a>{" "}
            <span className="direccion">{USDC_CONTRACT_ID}</span>
          </li>
          <li>
            <a href={EXPLORER.contract(MINGA_TOKEN_ID)} target="_blank" rel="noreferrer">
              Token MINGA
            </a>{" "}
            <span className="direccion">{MINGA_TOKEN_ID}</span>
          </li>
        </ul>
        <p className="ayuda">
          ¿Necesitás USDC de prueba? Acá se consigue con{" "}
          <a href="#/cuenta">tu cuenta de Testnet</a> o en el{" "}
          <a href={CIRCLE_FAUCET_URL} target="_blank" rel="noreferrer">
            grifo de Circle
          </a>
          .
        </p>
      </div>
    </section>
  );
}
