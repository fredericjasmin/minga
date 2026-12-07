import { useCallback, useEffect, useState } from "react";
import type { Campaign, Status } from "minga";
import { APPROVE_LEDGERS, EXPLORER, MINGA_CONTRACT_ID, USDC_CONTRACT_ID } from "../config";
import { formatFecha, formatUsdc, parseUsdc, shortAddress, tiempoRestante } from "../lib/money";
import {
  allowanceUsdc,
  clienteMinga,
  clienteToken,
  firmarYEnviar,
  ledgerActual,
  obtenerAporte,
  obtenerEstado,
  obtenerMinga,
  type Firmante,
} from "../lib/stellar";
import { obtenerMovimientos, type Movimiento } from "../lib/events";
import { useWallet } from "../lib/wallet";
import { AccionTransaccion } from "../components/AccionTransaccion";
import { BadgeEstado, Cargando, Montos } from "../components/comunes";
import { ListaMovimientos } from "../components/Movimientos";
import { IconoCandado } from "../components/icons";

export function MingaDetailPage({ id }: { id: number }) {
  const { address, firmante, info, refrescar } = useWallet();
  const [minga, setMinga] = useState<Campaign | null>(null);
  const [estado, setEstado] = useState<Status | null>(null);
  const [aporte, setAporte] = useState<bigint | null>(null);
  const [allowance, setAllowance] = useState<bigint | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [monto, setMonto] = useState("");

  const cargar = useCallback(async () => {
    try {
      const [m, e] = await Promise.all([obtenerMinga(id), obtenerEstado(id)]);
      setMinga(m);
      setEstado(e);
      if (address) {
        const [a, al] = await Promise.all([obtenerAporte(id, address), allowanceUsdc(address)]);
        setAporte(a);
        setAllowance(al);
      }
    } catch (err) {
      setError(
        err instanceof Error && /NotFound|#4/.test(err.message)
          ? "Esa minga no existe. Puede que se haya creado en otra red."
          : "No se pudo cargar esta minga. Intentá de nuevo."
      );
    }
  }, [id, address]);

  useEffect(() => {
    setMinga(null);
    setEstado(null);
    setError(null);
    setAporte(null);
    cargar();
  }, [cargar]);

  useEffect(() => {
    let vivo = true;
    obtenerMovimientos()
      .then((todos) => {
        if (vivo) setMovimientos(todos.filter((m) => m.mingaId === id));
      })
      .catch(() => {
        if (vivo) setMovimientos([]);
      });
    return () => {
      vivo = false;
    };
  }, [id]);

  if (error) {
    return (
      <section className="seccion">
        <div className="aviso aviso-error" role="alert">
          {error}
        </div>
        <a href="#/" className="btn btn-secundario">
          Volver a las mingas
        </a>
      </section>
    );
  }

  if (!minga || !estado) {
    return (
      <section className="seccion">
        <Cargando texto="Cargando la minga…" />
      </section>
    );
  }

  const tiempo = tiempoRestante(minga.deadline);
  const esCreador = address !== null && address === minga.creator;
  const montoUnidades = monto.trim() ? parseUsdc(monto) : null;
  const autorizacionSuficiente = allowance !== null && montoUnidades !== null && allowance >= montoUnidades;
  const abierta = estado.tag === "Open";
  const saldoUsdcCuenta = info ? info.usdc : null;

  const refrescarTodo = async () => {
    await Promise.all([cargar(), refrescar()]);
    if (address) setAllowance(await allowanceUsdc(address));
  };

  return (
    <section className="seccion">
      <div className="detalle-grid">
        <div>
          <div className="detalle-titulo">
            <h1>{minga.title}</h1>
            <BadgeEstado estado={estado} />
          </div>
          <p className="detalle-desc">{minga.description}</p>

          <div className="tarjeta tarjeta-padre">
            <dl>
              <div className="fila-datos">
                <dt>Creada por</dt>
                <dd>
                  <a href={EXPLORER.account(minga.creator)} target="_blank" rel="noreferrer">
                    {shortAddress(minga.creator)}
                  </a>
                  {esCreador ? " (tu cuenta)" : null}
                </dd>
              </div>
              <div className="fila-datos">
                <dt>Aportantes</dt>
                <dd>{minga.backers}</dd>
              </div>
              <div className="fila-datos">
                <dt>En custodia para esta minga</dt>
                <dd>{formatUsdc(minga.held)} USDC</dd>
              </div>
              {address ? (
                <div className="fila-datos">
                  <dt>Tu aporte</dt>
                  <dd>{aporte === null ? "…" : `${formatUsdc(aporte)} USDC`}</dd>
                </div>
              ) : null}
              <div className="fila-datos">
                <dt>Vence</dt>
                <dd>
                  {formatFecha(minga.deadline)} ({tiempo.vencida ? "plazo vencido" : `faltan ${tiempo.texto}`})
                </dd>
              </div>
            </dl>
          </div>

          <h2 className="subtitulo">Movimientos de esta minga</h2>
          {movimientos === null ? (
            <Cargando texto="Buscando los movimientos en la red…" />
          ) : movimientos.length === 0 ? (
            <p className="ayuda">Todavía no hay movimientos registrados para esta minga.</p>
          ) : (
            <ListaMovimientos movimientos={movimientos} titulos={{ [minga.id]: minga.title }} />
          )}
        </div>

        <aside className="detalle-acciones">
          <div className="tarjeta tarjeta-padre">
            <Montos minga={minga} />
            <p className="ayuda">
              {minga.raised >= minga.goal
                ? "La meta se alcanzó: el creador ya puede cobrar el total."
                : `Faltan ${formatUsdc(minga.goal - minga.raised)} USDC para la meta.`}
            </p>

            {abierta ? (
              address && firmante ? (
                <Aportar
                  monto={monto}
                  setMonto={setMonto}
                  montoUnidades={montoUnidades}
                  autorizacionSuficiente={autorizacionSuficiente}
                  saldo={saldoUsdcCuenta}
                  id={id}
                  address={address}
                  firmante={firmante}
                  alCambiar={refrescarTodo}
                />
              ) : (
                <div className="aviso aviso-info">Conectá tu wallet para aportar a esta minga.</div>
              )
            ) : null}

            {estado.tag === "Funded" ? (
              esCreador && firmante ? (
                <AccionTransaccion
                  etiqueta="Cobrar lo recaudado"
                  variante="tierra"
                  mensajeExito="Cobro listo. El total llegó a tu cuenta."
                  ejecutar={async (enFase) => {
                    const cliente = clienteMinga(firmante);
                    const { hash } = await firmarYEnviar(() => cliente.claim({ id }), firmante, enFase);
                    await refrescarTodo();
                    return { hash };
                  }}
                />
              ) : (
                <div className="aviso aviso-info">
                  {esCreador
                    ? "Conectá la wallet del creador para cobrar."
                    : "Meta alcanzada: el creador ya puede cobrar el total recaudado."}
                </div>
              )
            ) : null}

            {estado.tag === "Claimed" ? (
              <div className="aviso aviso-info">El creador ya cobró lo recaudado. La minga está cerrada.</div>
            ) : null}

            {estado.tag === "Failed" ? (
              aporte !== null && aporte > 0n ? (
                address && firmante ? (
                  <AccionTransaccion
                    etiqueta="Pedir mi devolución"
                    mensajeExito="Devolución lista: recibiste tu aporte y el contrato retiró los MINGA."
                    ejecutar={async (enFase) => {
                      const cliente = clienteMinga(firmante);
                      const { hash } = await firmarYEnviar(
                        () => cliente.refund({ backer: address, id }),
                        firmante,
                        enFase
                      );
                      await refrescarTodo();
                      return { hash };
                    }}
                  />
                ) : null
              ) : (
                <div className="aviso aviso-info">
                  Esta minga venció sin llegar a la meta: quienes aportaron pueden pedir su devolución.
                </div>
              )
            ) : null}

            <p className="ayuda">
              El dinero de esta minga está en custodia del{" "}
              <a href={EXPLORER.contract(MINGA_CONTRACT_ID)} target="_blank" rel="noreferrer">
                contrato Minga
              </a>
              , nadie más puede moverlo.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}

/** Formulario de aporte en dos pasos: autorizar USDC y aportar. */
function Aportar({
  monto,
  setMonto,
  montoUnidades,
  autorizacionSuficiente,
  saldo,
  id,
  address,
  firmante,
  alCambiar,
}: {
  monto: string;
  setMonto: (v: string) => void;
  montoUnidades: bigint | null;
  autorizacionSuficiente: boolean;
  saldo: bigint | null;
  id: number;
  address: string;
  firmante: Firmante;
  alCambiar: () => Promise<void>;
}) {
  const montoValido = montoUnidades !== null && montoUnidades > 0n;
  const alcanzaSaldo = saldo === null || (montoValido && montoUnidades <= saldo);

  return (
    <div className="pasos">
      <div className="campo-grupo sin-margen">
        <label className="campo" htmlFor="monto">
          Cuánto querés aportar
        </label>
        <div className="entrada-monto">
          <input
            id="monto"
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            inputMode="decimal"
            placeholder="10"
          />
          <span className="sufijo">USDC</span>
        </div>
        {saldo !== null ? <div className="ayuda">Tu saldo: {formatUsdc(saldo)} USDC.</div> : null}
        {montoValido && !alcanzaSaldo ? (
          <div className="error-campo">El saldo no alcanza. Podés conseguir USDC de prueba en «Tu cuenta».</div>
        ) : null}
      </div>

      <div className={`paso${autorizacionSuficiente ? " paso-listo" : ""}`}>
        <div className="paso-encabezado">
          <span className="paso-titulo">1. Autorizar USDC</span>
          {autorizacionSuficiente ? <span className="badge badge-abierta">Listo</span> : null}
        </div>
        <p className="paso-texto">
          El contrato Minga solo puede mover USDC que tu cuenta le autorice. La autorización es por el monto
          exacto del aporte y dura un día ({APPROVE_LEDGERS} ledgers).
        </p>
        {autorizacionSuficiente ? (
          <p className="paso-texto">Ya tenés autorización suficiente para este aporte.</p>
        ) : (
          <AccionTransaccion
            etiqueta="Autorizar USDC"
            variante="secundario"
            chico
            deshabilitado={!montoValido}
            mensajeExito="Autorización lista."
            ejecutar={async (enFase) => {
              const token = await clienteToken(USDC_CONTRACT_ID, firmante);
              const ledger = await ledgerActual();
              const { hash } = await firmarYEnviar(
                () =>
                  token.approve({
                    from: address,
                    spender: MINGA_CONTRACT_ID,
                    amount: montoUnidades!,
                    // USDC es un Stellar Asset Contract: su spec llama a
                    // este campo expiration_ledger.
                    expiration_ledger: ledger + APPROVE_LEDGERS,
                  }),
                firmante,
                enFase
              );
              await alCambiar();
              return { hash };
            }}
          />
        )}
      </div>

      <div className="paso">
        <div className="paso-encabezado">
          <span className="paso-titulo">2. Aportar</span>
          <IconoCandado />
        </div>
        <p className="paso-texto">
          El contrato transfiere tu aporte a custodia y te acredita la misma cantidad en tokens MINGA, el
          agradecimiento del barrio.
        </p>
        <AccionTransaccion
          etiqueta={montoValido ? `Aportar ${formatUsdc(montoUnidades!)} USDC` : "Aportar"}
          deshabilitado={!montoValido || !alcanzaSaldo}
          mensajeExito="Aporte registrado. Gracias por sumarte."
          ejecutar={async (enFase) => {
            const cliente = clienteMinga(firmante);
            const { hash } = await firmarYEnviar(
              () => cliente.pledge({ backer: address, id, amount: montoUnidades! }),
              firmante,
              enFase
            );
            await alCambiar();
            return { hash };
          }}
        />
      </div>
    </div>
  );
}
