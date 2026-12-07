import { useEffect, useState } from "react";
import type { Campaign, Status } from "minga";
import { CIRCLE_FAUCET_URL, EXPLORER, MINGA_TOKEN_ID } from "../config";
import { formatUsdc } from "../lib/money";
import { obtenerAporte, obtenerEstado, obtenerMingas } from "../lib/stellar";
import { traducirError } from "../lib/errors";
import { useWallet } from "../lib/wallet";
import { AccionTransaccion } from "../components/AccionTransaccion";
import { BadgeEstado, Cargando } from "../components/comunes";

const UMBRAL_USDC_BAJO = 1n * 10_000_000n; // 1 USDC

export function AccountPage() {
  const {
    address,
    info,
    cargandoInfo,
    errorConexion,
    conectar,
    conectando,
    desconectar,
    fondear,
    conseguirUsdc,
    refrescar,
  } = useWallet();
  const [fondendo, setFondendo] = useState(false);
  const [errorFondeo, setErrorFondeo] = useState<string | null>(null);
  const [aportes, setAportes] = useState<Array<{ minga: Campaign; estado?: Status; monto: bigint }> | null>(null);

  useEffect(() => {
    let vivo = true;
    if (!address) return;
    (async () => {
      try {
        const mingas = await obtenerMingas();
        const filas = await Promise.all(
          mingas.map(async (m) => {
            const monto = await obtenerAporte(m.id, address);
            return { minga: m, monto };
          })
        );
        const conAporte = filas.filter((f) => f.monto > 0n);
        const estados = await Promise.all(
          conAporte.map(async (f) => ({ ...f, estado: await obtenerEstado(f.minga.id) }))
        );
        if (vivo) setAportes(estados);
      } catch {
        if (vivo) setAportes([]);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [address, info]);

  if (!address) {
    return (
      <section className="seccion">
        <h1>Tu cuenta</h1>
        <p className="ayuda texto-intro">
          Conectá tu wallet para ver tu saldo de USDC y MINGA, tus aportes y pedir USDC de prueba. Minga nunca
          tiene tu llave privada: las transacciones se firman en tu wallet.
        </p>
        <button className="btn btn-primario btn-grande" onClick={() => conectar()} disabled={conectando}>
          {conectando ? "Conectando…" : "Conectar wallet"}
        </button>
        {errorConexion ? (
          <div className="aviso aviso-error" role="alert">
            {errorConexion}
          </div>
        ) : null}
      </section>
    );
  }

  const pocoUsdc = info ? !info.tieneTrustline || info.usdc < UMBRAL_USDC_BAJO : false;

  async function fondearAhora() {
    setFondendo(true);
    setErrorFondeo(null);
    try {
      await fondear();
    } catch (err) {
      setErrorFondeo(traducirError(err));
    } finally {
      setFondendo(false);
    }
  }

  return (
    <section className="seccion">
      <h1>Tu cuenta</h1>
      <div className="cuenta-grid">
        <div>
          <div className="tarjeta tarjeta-padre">
            <h2 className="subtitulo">Tus aportes</h2>
            {cargandoInfo && aportes === null ? <Cargando texto="Buscando tus aportes…" /> : null}
            {aportes === null && !cargandoInfo ? <Cargando texto="Buscando tus aportes…" /> : null}
            {aportes !== null && aportes.length === 0 ? (
              <div className="vacio">
                <strong>Todavía no aportás a ninguna minga</strong>
                Elegí una minga abierta y sumate con lo que puedas: cada aporte recibe tokens MINGA.
              </div>
            ) : null}
            {aportes !== null && aportes.length > 0 ? (
              <div className="movimientos">
                {aportes.map(({ minga, estado, monto }) => (
                  <a key={minga.id} className="movimiento movimiento-aporte" href={`#/minga/${minga.id}`}>
                    <div>
                      <div className="movimiento-minga">{minga.title}</div>
                      <div className="movimiento-cuenta">
                        Aporte de {formatUsdc(monto)} USDC
                      </div>
                    </div>
                    {estado ? <BadgeEstado estado={estado} /> : null}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <aside className="wallet-caja">
          <div className="tarjeta tarjeta-padre">
            <h2>Tu wallet</h2>
            <p className="direccion">
              <a href={EXPLORER.account(address)} target="_blank" rel="noreferrer">
                {address}
              </a>
            </p>
            {cargandoInfo ? (
              <p className="ayuda">Leyendo saldos…</p>
            ) : info ? (
              <dl>
                <div className="fila-datos">
                  <dt>USDC</dt>
                  <dd>{formatUsdc(info.usdc)}</dd>
                </div>
                <div className="fila-datos">
                  <dt>
                    <a href={EXPLORER.contract(MINGA_TOKEN_ID)} target="_blank" rel="noreferrer">
                      MINGA
                    </a>
                  </dt>
                  <dd>{formatUsdc(info.minga)}</dd>
                </div>
                <div className="fila-datos">
                  <dt>XLM</dt>
                  <dd>{Number(info.xlm).toFixed(2)}</dd>
                </div>
              </dl>
            ) : (
              <p className="ayuda">No se pudieron leer los saldos.</p>
            )}
          </div>

          {info && !info.existe ? (
            <div className="tarjeta tarjeta-padre">
              <h3>Cuenta nueva en Testnet</h3>
              <p className="ayuda nota-caja">
                Tu cuenta todavía no existe en la red. Fondeala con Friendbot para empezar con XLM de prueba.
              </p>
              <button className="btn btn-secundario" onClick={fondearAhora} disabled={fondendo}>
                {fondendo ? "Fondeando…" : "Fondear con Friendbot"}
              </button>
              {errorFondeo ? (
                <div className="aviso aviso-error" role="alert">
                  {errorFondeo}
                </div>
              ) : null}
            </div>
          ) : null}

          {info && info.existe && pocoUsdc ? (
            <div className="tarjeta tarjeta-padre">
              <h3>USDC de prueba</h3>
              <p className="ayuda nota-caja">
                Una sola transacción agrega la trustline de USDC (si te falta) y cambia 100 XLM por USDC en el
                cambio descentralizado de Testnet.
              </p>
              <AccionTransaccion
                etiqueta="Conseguir USDC de prueba"
                mensajeExito="USDC en camino a tu cuenta."
                ejecutar={async (enFase) => {
                  const hash = await conseguirUsdc((f) => enFase(f));
                  return { hash };
                }}
                alExito={() => refrescar()}
              />
              <p className="ayuda">
                Alternativa:{" "}
                <a href={CIRCLE_FAUCET_URL} target="_blank" rel="noreferrer">
                  grifo oficial de Circle
                </a>
                .
              </p>
            </div>
          ) : null}

          <button className="btn btn-secundario" onClick={() => desconectar()}>
            Desconectar wallet
          </button>
        </aside>
      </div>
    </section>
  );
}
