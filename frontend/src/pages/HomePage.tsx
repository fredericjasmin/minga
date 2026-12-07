import { useEffect, useState } from "react";
import type { Campaign, Status } from "minga";
import { obtenerEstado, obtenerMingas } from "../lib/stellar";
import { MingaCard, Cargando } from "../components/comunes";
import { Skyline } from "../components/icons";

export function HomePage() {
  const [mingas, setMingas] = useState<Campaign[] | null>(null);
  const [estados, setEstados] = useState<Record<number, Status>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const lista = await obtenerMingas();
        if (!vivo) return;
        setMingas(lista);
        const pares = await Promise.all(
          lista.map(async (m) => [m.id, await obtenerEstado(m.id)] as const)
        );
        if (!vivo) return;
        setEstados(Object.fromEntries(pares));
      } catch {
        if (vivo) setError("No se pudieron cargar las mingas. Revisá tu conexión e intentá de nuevo.");
      }
    })();
    return () => {
      vivo = false;
    };
  }, []);

  const activas = (mingas ?? []).filter((m) => estados[m.id]?.tag === "Open" || estados[m.id]?.tag === "Funded");
  const terminadas = (mingas ?? []).filter(
    (m) => estados[m.id]?.tag === "Claimed" || estados[m.id]?.tag === "Failed"
  );

  return (
    <>
      <section className="hero">
        <div className="hero-cuerpo">
          <h1>Lo que el barrio necesita, se hace entre todos.</h1>
          <p>
            Minga es financiamiento colectivo para obras del barrio: el techo de la escuela, las redes de la
            plaza. Los aportes son en USDC sobre Stellar y el dinero queda en custodia del contrato hasta que
            la minga llega a su meta o devuelve cada aporte.
          </p>
          <div className="hero-acciones">
            <a className="btn btn-primario btn-grande" href="#/crear">
              Crear una minga
            </a>
            <a className="btn btn-secundario btn-grande" href="#/transparencia">
              Ver la transparencia
            </a>
          </div>
          <ul className="hero-reglas">
            <li>Todo o nada: sin meta, hay devolución.</li>
            <li>El dinero queda en custodia del contrato.</li>
            <li>Cada aporte recibe tokens MINGA.</li>
          </ul>
        </div>
        <Skyline />
      </section>

      {error ? (
        <div className="aviso aviso-error" role="alert">
          {error}
        </div>
      ) : null}

      <section className="seccion">
        <div className="seccion-encabezado">
          <h2>Mingas abiertas</h2>
          <a href="#/crear" className="btn btn-secundario btn-chico">
            Crear una minga
          </a>
        </div>
        {mingas === null && !error ? <Cargando texto="Cargando las mingas…" /> : null}
        {mingas !== null && activas.length === 0 && !error ? (
          <div className="vacio">
            <strong>No hay mingas abiertas</strong>
            La próxima obra del barrio puede ser la primera. Creá una minga y contale a los vecinos.
          </div>
        ) : null}
        <div className="grilla">
          {activas.map((m) => (
            <MingaCard key={m.id} minga={m} estado={estados[m.id]} />
          ))}
        </div>
      </section>

      {terminadas.length > 0 ? (
        <section className="seccion">
          <div className="seccion-encabezado">
            <h2>Mingas cerradas</h2>
          </div>
          <div className="grilla">
            {terminadas.map((m) => (
              <MingaCard key={m.id} minga={m} estado={estados[m.id]} />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
