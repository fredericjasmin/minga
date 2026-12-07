/**
 * Sonda de maquetado: busca contenido recortado y solapamientos en los anchos
 * extremos, y reporta medidas clave del layout. Uso: node scripts/sonda-ui.mjs
 */
import { chromium } from "playwright";

const BASE = "http://localhost:4173";
let lanzador;
for (const canal of ["msedge", "chrome"]) {
  try {
    lanzador = await chromium.launch({ channel: canal, headless: true });
    break;
  } catch {}
}

const rutas = [
  ["#/", "inicio"],
  ["#/minga/0", "detalle"],
  ["#/transparencia", "transparencia"],
  ["#/crear", "crear"],
  ["#/cuenta", "cuenta"],
];

for (const ancho of [320, 1440]) {
  const context = await lanzador.newContext({ viewport: { width: ancho, height: 900 } });
  const page = await context.newPage();
  console.log(`\n===== ${ancho}px =====`);
  for (const [ruta, nombre] of rutas) {
    await page.goto(`${BASE}/${ruta}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(nombre === "transparencia" ? 15000 : 6000);
    const reporte = await page.evaluate(() => {
      const problemas = [];
      for (const el of document.querySelectorAll("body *")) {
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        // texto recortado dentro de su caja
        if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
          const hijoTexto = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          if (hijoTexto || el.tagName === "INPUT" || el.tagName === "TEXTAREA") continue;
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && el.tagName !== "HTML" && el.tagName !== "BODY") {
            problemas.push(`${el.tagName}.${String(el.className).slice(0, 40)} recorta ${el.scrollWidth}->${el.clientWidth}`);
          }
        }
      }
      return problemas.slice(0, 8);
    });
    console.log(`${nombre}: ${reporte.length === 0 ? "sin recortes" : reporte.join(" | ")}`);

    if (nombre === "inicio" && ancho === 320) {
      const tabbar = await page.evaluate(() => {
        const t = document.querySelector(".tabbar");
        if (!t) return "tabbar ausente";
        const items = [...t.querySelectorAll("a")].map((a) => Math.round(a.getBoundingClientRect().width));
        return `tabbar ${Math.round(t.getBoundingClientRect().width)}px, items ${items.join(",")}`;
      });
      console.log(`  ${tabbar}`);
    }
    if (nombre === "inicio" && ancho === 1440) {
      const nav = await page.evaluate(() => {
        const links = document.querySelector(".nav-links");
        const cont = document.querySelector(".contenedor");
        return `nav ${links ? "visible" : "oculto"}, contenedor ${Math.round(cont.getBoundingClientRect().width)}px`;
      });
      console.log(`  ${nav}`);
    }
  }
  await context.close();
}
await lanzador.close();
console.log("\nSonda lista.");
