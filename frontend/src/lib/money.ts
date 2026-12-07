import { DECIMALS } from "../config";

const SCALE = 10n ** BigInt(DECIMALS);

/**
 * Convierte un monto escrito en USDC ("12.34") a unidades de 7 decimales.
 * Sin floats: todo con BigInt. Devuelve null si el texto no es un monto válido.
 */
export function parseUsdc(input: string): bigint | null {
  const text = input.trim().replace(",", ".");
  if (!/^\d{1,9}(\.\d{1,7})?$/.test(text)) return null;
  const [entera, fraccion = ""] = text.split(".");
  const fraccionPadded = fraccion.padEnd(DECIMALS, "0");
  return BigInt(entera) * SCALE + BigInt(fraccionPadded || "0");
}

/** Formatea unidades de 7 decimales a texto con 2 decimales (hacia abajo). */
export function formatUsdc(units: bigint): string {
  const negativo = units < 0n;
  const abs = negativo ? -units : units;
  const entero = abs / SCALE;
  const fraccion = (abs % SCALE) / 100000n; // recorta a 2 decimales
  const texto = `${entero}.${fraccion.toString().padStart(2, "0")}`;
  return negativo ? `-${texto}` : texto;
}

/** Igual que formatUsdc pero redondea hacia arriba (para mostrar cuánto falta). */
export function formatUsdcUp(units: bigint): string {
  const bajo2Decimales = units % 100000n;
  const redondeado = bajo2Decimales > 0n ? units + (100000n - bajo2Decimales) : units;
  return formatUsdc(redondeado);
}

export function shortAddress(address: string): string {
  if (address.length <= 10) return address;
  return `${address.slice(0, 5)}…${address.slice(-5)}`;
}

const fechaFmt = new Intl.DateTimeFormat("es-CR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

export function formatFecha(unixSegundos: number | bigint): string {
  return fechaFmt.format(new Date(Number(unixSegundos) * 1000));
}

export function formatFechaISO(iso: string): string {
  return fechaFmt.format(new Date(iso));
}

/** Texto humano del tiempo que falta o que pasó, p. ej. "3 días" o "12 horas". */
export function tiempoRestante(deadline: number | bigint, ahora = Date.now()): { texto: string; vencida: boolean } {
  const ms = Number(deadline) * 1000 - ahora;
  if (ms <= 0) return { texto: "venció", vencida: true };
  const minutos = Math.floor(ms / 60000);
  if (minutos < 60) return { texto: `${minutos} min`, vencida: false };
  const horas = Math.floor(minutos / 60);
  if (horas < 48) return { texto: `${horas} horas`, vencida: false };
  const dias = Math.floor(horas / 24);
  if (dias < 60) return { texto: `${dias} días`, vencida: false };
  const meses = Math.round(dias / 30);
  return { texto: `${meses} meses`, vencida: false };
}

/** Fecha límite máxima que acepta el contrato: hoy + 60 días, en ISO para datetime-local. */
export function maxDeadlineISO(): string {
  const max = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
  max.setSeconds(0, 0);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${max.getFullYear()}-${pad(max.getMonth() + 1)}-${pad(max.getDate())}T${pad(max.getHours())}:${pad(max.getMinutes())}`;
}

export function minDeadlineISO(): string {
  const ahora = new Date(Date.now() + 5 * 60 * 1000); // 5 minutos de margen
  ahora.setSeconds(0, 0);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}T${pad(ahora.getHours())}:${pad(ahora.getMinutes())}`;
}

/** Convierte el valor de un input datetime-local a unix segundos. */
export function isoAUnixSegundos(iso: string): number {
  return Math.floor(new Date(iso).getTime() / 1000);
}
