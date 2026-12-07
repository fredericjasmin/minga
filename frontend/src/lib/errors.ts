/**
 * Traducción de los errores del contrato Minga (Error #n del spec) y de otros
 * errores comunes (wallet, red) a frases legibles en español.
 */

export const ERRORES_MINGA: Record<number, string> = {
  1: "El monto tiene que ser mayor que cero.",
  2: "La fecha límite tiene que estar en el futuro y a lo mucho 60 días.",
  3: "El texto queda demasiado largo: el título admite 80 caracteres y la descripción 400.",
  4: "Esa minga no existe.",
  5: "La minga ya está cerrada y no acepta más aportes.",
  6: "La minga todavía no llega a su meta.",
  7: "El creador ya cobró esta minga.",
  8: "La minga sigue abierta: se puede cobrar cuando llegue a la meta o devolver cuando venza.",
  9: "No se puede devolver porque la minga ya llegó a su meta.",
  10: "No hay nada que devolver: no hay aporte de esa cuenta en esta minga.",
};

const CONTRATO = /Error\(Contract, #(\d+)\)/;

/** Error del contrato Minga según el número del spec, o null si no es uno. */
export function errorDeContrato(mensaje: string): number | null {
  const m = CONTRATO.exec(mensaje);
  return m ? Number(m[1]) : null;
}

/** Traduce cualquier error de la app a una frase en español. */
export function traducirError(err: unknown): string {
  const mensaje = err instanceof Error ? err.message : typeof err === "object" && err !== null && "message" in err ? String((err as { message: unknown }).message) : String(err);

  const n = errorDeContrato(mensaje);
  if (n !== null && ERRORES_MINGA[n]) return ERRORES_MINGA[n];

  if (/user closed the modal|cerró la ventana/i.test(mensaje))
    return "Se cerró la ventana para conectar la wallet.";
  if (/denied|rejected|cancel|rechaz/i.test(mensaje))
    return "La wallet rechazó la firma. Podés intentarlo de nuevo.";
  if (/No wallet has been connected|Please set the wallet first/i.test(mensaje))
    return "No hay ninguna wallet conectada.";
  if (/not found|does not exist|cuenta no existe|404/i.test(mensaje))
    return "La cuenta todavía no existe en la red. Fijate de fondearla con Friendbot.";
  if (/insufficient fund|saldo insuficiente/i.test(mensaje))
    return "La cuenta no tiene suficiente saldo para pagar la comisión de la red.";
  if (/budget|ExceededLliance|exceeded/i.test(mensaje))
    return "La transacción superó el presupuesto de la red. Probá con un monto o una acción más chica.";
  if (/allowance|auth/i.test(mensaje) && /Error Number/i.test(mensaje))
    return "La autorización de USDC no alcanza. Volvé a autorizar el monto.";
  if (/rate limit|429/i.test(mensaje))
    return "La red está ocupada. Esperá unos segundos y volvé a intentar.";
  if (/Failed to fetch|network|NetworkError|timeout/i.test(mensaje))
    return "No se pudo hablar con la red de Stellar. Revisá tu conexión e intentá de nuevo.";
  if (/does not have a trustline/i.test(mensaje))
    return "A la cuenta le falta la trustline de USDC. Usá el botón de conseguir USDC de prueba.";

  return mensaje || "Algo falló. Intentá de nuevo.";
}
