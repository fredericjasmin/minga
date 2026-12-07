import { useEffect, useState } from "react";

export type Ruta =
  | { pagina: "inicio" }
  | { pagina: "crear" }
  | { pagina: "minga"; id: number }
  | { pagina: "transparencia" }
  | { pagina: "cuenta" };

export function parsearHash(hash: string): Ruta {
  const limpio = hash.replace(/^#\/?/, "");
  const [nombre, ...resto] = limpio.split("/");
  switch (nombre) {
    case "crear":
      return { pagina: "crear" };
    case "minga": {
      const id = Number(resto[0]);
      return Number.isInteger(id) && id >= 0 ? { pagina: "minga", id } : { pagina: "inicio" };
    }
    case "transparencia":
      return { pagina: "transparencia" };
    case "cuenta":
      return { pagina: "cuenta" };
    default:
      return { pagina: "inicio" };
  }
}

export function useRuta(): Ruta {
  const [ruta, setRuta] = useState<Ruta>(() => parsearHash(window.location.hash));
  useEffect(() => {
    const onHash = () => setRuta(parsearHash(window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return ruta;
}

export function irA(destino: string) {
  window.location.hash = destino;
}
