import { useWallet } from "../lib/wallet";
import { irA, type Ruta } from "../lib/router";
import { shortAddress } from "../lib/money";
import { IconoCasa, IconoCrear, IconoCuenta, IconoTransparencia, Logo } from "./icons";

const LINKS: Array<{ href: string; etiqueta: string; icono: () => React.ReactNode; activa: (r: Ruta) => boolean }> = [
  { href: "#/", etiqueta: "Mingas", icono: IconoCasa, activa: (r) => r.pagina === "inicio" || r.pagina === "minga" },
  { href: "#/crear", etiqueta: "Crear", icono: IconoCrear, activa: (r) => r.pagina === "crear" },
  { href: "#/transparencia", etiqueta: "Transparencia", icono: IconoTransparencia, activa: (r) => r.pagina === "transparencia" },
  { href: "#/cuenta", etiqueta: "Tu cuenta", icono: IconoCuenta, activa: (r) => r.pagina === "cuenta" },
];

export function Navbar({ ruta }: { ruta: Ruta }) {
  const { address, conectando, conectar, desconectar } = useWallet();

  return (
    <header className="navbar">
      <div className="contenedor navbar-inner">
        <a href="#/" className="logo" aria-label="Minga, ir al inicio">
          <Logo />
          <span>Minga</span>
        </a>
        <nav className="nav-links" aria-label="Navegación principal">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className={l.activa(ruta) ? "activa" : undefined}>
              {l.etiqueta}
            </a>
          ))}
        </nav>
        <div className="nav-acciones">
          {address ? (
            <>
              <button className="btn btn-secundario btn-chico" onClick={() => irA("#/cuenta")} title={address}>
                {shortAddress(address)}
              </button>
              <button className="btn btn-secundario btn-chico" onClick={() => desconectar()}>
                Salir
              </button>
            </>
          ) : (
            <button className="btn btn-primario btn-chico" onClick={() => conectar()} disabled={conectando}>
              {conectando ? "Conectando…" : "Conectar wallet"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function Tabbar({ ruta }: { ruta: Ruta }) {
  return (
    <nav className="tabbar" aria-label="Navegación principal">
      {LINKS.map((l) => {
        const Icono = l.icono;
        return (
          <a key={l.href} href={l.href} className={l.activa(ruta) ? "activa" : undefined}>
            <Icono />
            {l.etiqueta}
          </a>
        );
      })}
    </nav>
  );
}
