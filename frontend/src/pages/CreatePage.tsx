import { useState } from "react";
import { MAX_DIAS } from "../config";
import { parseUsdc } from "../lib/money";
import { formatUsdc, isoAUnixSegundos, maxDeadlineISO, minDeadlineISO } from "../lib/money";
import { clienteMinga, firmarYEnviar } from "../lib/stellar";
import { useWallet } from "../lib/wallet";
import { irA } from "../lib/router";
import { AccionTransaccion } from "../components/AccionTransaccion";

export function CreatePage() {
  const { address, firmante } = useWallet();
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [meta, setMeta] = useState("");
  const [plazo, setPlazo] = useState("");

  const metaUnidades = meta.trim() ? parseUsdc(meta) : null;
  const plazoValido = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(plazo);
  const plazoUnix = plazoValido ? isoAUnixSegundos(plazo) : null;
  const ahora = Math.floor(Date.now() / 1000);
  const maxUnix = ahora + MAX_DIAS * 24 * 60 * 60;

  const valido =
    titulo.trim().length >= 1 &&
    titulo.length <= 80 &&
    descripcion.length <= 400 &&
    metaUnidades !== null &&
    metaUnidades > 0n &&
    plazoUnix !== null &&
    plazoUnix > ahora &&
    plazoUnix <= maxUnix;

  if (!address || !firmante) {
    return (
      <section className="seccion">
        <h1>Crear una minga</h1>
        <p className="ayuda texto-intro">
          Para crear una minga primero conectá tu wallet: la obra necesita un responsable que cobre cuando se
          llegue a la meta.
        </p>
        <p className="ayuda">
          Conectala desde el botón «Conectar wallet» arriba, o desde la sección Tu cuenta.
        </p>
      </section>
    );
  }

  return (
    <section className="seccion">
      <h1>Crear una minga</h1>
      <p className="ayuda" style={{ marginTop: 10, marginBottom: 24 }}>
        Contá qué se necesita, cuánto cuesta y hasta cuándo se pueden sumar los vecinos. El contrato guarda el
        dinero hasta el final: si no se llega a la meta, todos reciben su devolución.
      </p>

      <form
        className="tarjeta tarjeta-padre form-angosto"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="campo-grupo">
          <label className="campo" htmlFor="titulo">
            Título
          </label>
          <input
            id="titulo"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Láminas para el techo de la escuela"
            maxLength={80}
          />
          <div className="ayuda">{titulo.length} de 80 caracteres</div>
        </div>

        <div className="campo-grupo">
          <label className="campo" htmlFor="descripcion">
            Descripción
          </label>
          <textarea
            id="descripcion"
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Qué se va a comprar, quién lo va a instalar, cómo se va a beneficiar el barrio…"
            maxLength={400}
          />
          <div className="ayuda">{descripcion.length} de 400 caracteres</div>
        </div>

        <div className="campo-grupo">
          <label className="campo" htmlFor="meta">
            Meta en USDC
          </label>
          <div className="entrada-monto">
            <input
              id="meta"
              value={meta}
              onChange={(e) => setMeta(e.target.value)}
              inputMode="decimal"
              placeholder="150"
            />
            <span className="sufijo">USDC</span>
          </div>
          {meta.trim() && metaUnidades === null ? (
            <div className="error-campo">Escribí un monto entero o con hasta 7 decimales, sin comas.</div>
          ) : metaUnidades !== null && metaUnidades <= 0n ? (
            <div className="error-campo">La meta tiene que ser mayor que cero.</div>
          ) : (
            <div className="ayuda">Se reciben hasta 7 decimales (0.0000001 USDC).</div>
          )}
        </div>

        <div className="campo-grupo">
          <label className="campo" htmlFor="plazo">
            Fecha límite
          </label>
          <input
            id="plazo"
            type="datetime-local"
            value={plazo}
            min={minDeadlineISO()}
            max={maxDeadlineISO()}
            onChange={(e) => setPlazo(e.target.value)}
          />
          {plazoUnix !== null && plazoUnix > maxUnix ? (
            <div className="error-campo">El plazo máximo es de {MAX_DIAS} días.</div>
          ) : (
            <div className="ayuda">Hasta {MAX_DIAS} días a partir de ahora.</div>
          )}
        </div>

        <AccionTransaccion<number>
          etiqueta="Crear la minga"
          deshabilitado={!valido}
          mensajeExito="Minga creada."
          ejecutar={async (enFase) => {
            const cliente = clienteMinga(firmante);
            const { resultado, hash } = await firmarYEnviar(
              () =>
                cliente.create({
                  creator: address,
                  title: titulo.trim(),
                  description: descripcion.trim(),
                  goal: metaUnidades!,
                  deadline: BigInt(plazoUnix!),
                }),
              firmante,
              enFase
            );
            return { hash, valor: resultado };
          }}
          alExito={({ valor }) => {
            if (typeof valor === "number") irA(`#/minga/${valor}`);
          }}
        />
        {valido ? (
          <p className="ayuda">
            Se creará con una meta de {metaUnidades ? formatUsdc(metaUnidades) : "0"} USDC. Revisá todo antes de
            firmar: la minga no se puede editar después.
          </p>
        ) : null}
      </form>
    </section>
  );
}
