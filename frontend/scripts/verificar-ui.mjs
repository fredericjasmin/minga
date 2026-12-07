/**
 * Verificación visual y funcional con un navegador real (Edge o Chrome del sistema).
 * Corrélo con: npm run verificar:ui  (requiere el preview en localhost:4173)
 * Revisa: carga de cada página sin errores de consola, ausencia de scroll
 * horizontal entre 320 y 1600 px, y presencia de los datos reales de Testnet.
 * Deja capturas en .verificacion/.
 */
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = "http://localhost:4173";
const CAPTURAS = ".verificacion";
const ANCHOS = [320, 390, 768, 1440, 1600];

fs.mkdirSync(CAPTURAS, { recursive: true });

let lanzador;
for (const canal of ["msedge", "chrome"]) {
  try {
    lanzador = await chromium.launch({ channel: canal, headless: true });
    console.log(`Navegador: ${canal}`);
    break;
  } catch (e) {
    console.log(`${canal} no disponible: ${String(e).slice(0, 80)}`);
  }
}
if (!lanzador) {
  console.log("No hay navegador del sistema para probar. Instalá Edge o Chrome.");
  process.exit(1);
}

let fallas = 0;

function bien(cond, mensaje) {
  if (cond) {
    console.log(`  ok: ${mensaje}`);
  } else {
    fallas += 1;
    console.log(`  FALLA: ${mensaje}`);
  }
}

async function sinScrollHorizontal(page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
  );
}

const rutas = [
  { url: "#/", nombre: "inicio", espera: 7000 },
  { url: "#/minga/0", nombre: "detalle-0", espera: 9000 },
  { url: "#/minga/1", nombre: "detalle-1", espera: 7000 },
  { url: "#/minga/2", nombre: "detalle-2", espera: 7000 },
  { url: "#/transparencia", nombre: "transparencia", espera: 16000 },
  { url: "#/cuenta", nombre: "cuenta", espera: 4000 },
];

for (const ancho of ANCHOS) {
  const context = await lanzador.newContext({ viewport: { width: ancho, height: ancho > 768 ? 900 : 720 } });
  const page = await context.newPage();
  const errores = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errores.push(msg.text().slice(0, 200));
  });
  page.on("pageerror", (err) => errores.push(`pageerror: ${String(err).slice(0, 200)}`));

  console.log(`\n== Ancho ${ancho}px ==`);
  for (const ruta of rutas) {
    await page.goto(`${BASE}/${ruta.url}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(ruta.espera);
    bien(await sinScrollHorizontal(page), `${ruta.nombre}: sin scroll horizontal`);
    await page.screenshot({ path: `${CAPTURAS}/${ruta.nombre}-${ancho}.png`, fullPage: true });
    if (errores.length) {
      bien(false, `${ruta.nombre}: errores de consola: ${JSON.stringify(errores.slice(0, 3))}`);
      errores.length = 0;
    }
  }
  await context.close();
}

// Contenido real de Testnet
const context = await lanzador.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
console.log("\n== Contenido contra Testnet ==");
await page.goto(`${BASE}/#/`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(8000);
const titulos = await page.locator(".minga-card h3").allTextContents();
bien(titulos.length >= 3, `inicio muestra ${titulos.length} mingas (esperadas 3): ${JSON.stringify(titulos)}`);
const barras = await page.locator(".progreso-fill").count();
bien(barras >= 3, `barras de progreso visibles: ${barras}`);

await page.goto(`${BASE}/#/transparencia`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(17000);
const stats = await page.locator(".stat .numeral strong").allTextContents();
bien(stats.length === 2, `transparencia: dos estadísticas: ${JSON.stringify(stats)}`);
const movs = await page.locator(".movimiento").count();
bien(movs >= 8, `transparencia: movimientos listados: ${movs} (esperados 8)`);

await page.goto(`${BASE}/#/minga/0`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(8000);
const detalle = await page.locator("h1").first().textContent();
bien(!!detalle && detalle.includes("techo"), `detalle de la minga 0: ${detalle}`);

await context.close();
await lanzador.close();

console.log(`\n${fallas === 0 ? "TODO OK" : `HAY ${fallas} FALLAS`}`);
process.exit(fallas === 0 ? 0 : 1);
