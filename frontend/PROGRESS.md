# Progreso del frontend de Minga

Frontend completo en `frontend/`. Vite + React 19 + TypeScript, todo en español, USDC con 2 decimales y conversiones de 7 decimales con BigInt (sin floats). Sin commits, sin cambios fuera de `frontend/`.

## Hecho

**Estructura**

- Vite + React + TypeScript en `frontend/`, dependencia `"minga": "file:../packages/minga"`. Todo lo de Stellar se importa desde el paquete `minga` (reexporta `@stellar/stellar-sdk` 16.4.1, más `rpc` y `contract`).
- `src/config.ts` con los ids de los tres contratos, RPC, Horizon, passphrase, asset clásico USDC, y override por `import.meta.env.VITE_MINGA_ID`, `VITE_USDC_ID`, `VITE_MINGA_TOKEN_ID`, `VITE_RPC_URL`, `VITE_HORIZON_URL`, `VITE_NETWORK_PASSPHRASE`, `VITE_USDC_ISSUER`. `.env.example` incluido.
- Hash routing simple (`#/`, `#/crear`, `#/minga/:id`, `#/transparencia`, `#/cuenta`).

**Páginas**

1. Inicio: hero + lista de mingas con título, descripción, barra de progreso (raised/goal), aportantes, tiempo restante, estado y creador abreviado. Separadas en abiertas y cerradas. Botón «Crear una minga».
2. Crear: formulario con título (1 a 80), descripción (hasta 400), meta en USDC y fecha límite (máximo 60 días, validado en cliente y en el contrato). Al crear redirige al detalle de la minga nueva.
3. Detalle: datos completos, aporte en dos pasos visibles («1. Autorizar USDC» con `approve` por el monto exacto y `live_until_ledger = ledger + 17280`, «2. Aportar» con `pledge`), salto automático del paso 1 cuando el allowance vigente ya alcanza, cobro para el creador cuando llegó a la meta, devolución cuando venció sin meta y hay aporte propio, tu aporte, y los movimientos de esa minga. El paso de autorización muestra el estado con una etiqueta «Listo».
4. Transparencia: reglas del dinero en 4 frases, USDC en custodia (`balance()`), MINGA en circulación (`total_supply` del token), lista de todos los movimientos con tipo, minga, cuenta abreviada, monto, fecha y enlace a la transacción en stellar.expert, y enlaces a los tres contratos.
5. Tu cuenta: dirección, saldos de USDC, MINGA y XLM, botón «Fondear con Friendbot» si la cuenta no existe, botón «Conseguir USDC de prueba» si falta trustline o hay poco USDC (una sola transacción clásica: `changeTrust` si falta + `pathPaymentStrictSend` de 100 XLM con `destMin` 1 y path vacío, firmada por la wallet y enviada a Horizon), enlace alternativo al grifo de Circle, y tus aportes con su estado.

**Wallet**

- `@creit.tech/stellar-wallets-kit` 2.8.0 con Freighter (Varial), xBull, Albedo, Lobstr y Rabet, red TESTNET. Conectar con el modal del kit, desconectar, dirección abreviada en la barra, restauración de sesión al recargar y escucha del evento de desconexión.
- Las firmas usan la firma SEP-43 del kit inyectada en los clientes del SDK (`signTransaction` del kit → `Client` del SDK).

**Datos y eventos**

- Lecturas por simulación sin firmar (cuenta nula del SDK, no necesita wallet): `list` en páginas de 50, `count`, `get`, `status`, `pledge_of`, `balance`, `usdc`, `reward`, `allowance`, `symbol`, `decimals`, `total_supply`.
- Movimientos por `rpc.Server.getEvents` filtrando por el contract id de Minga. Descubierto probando contra el RPC de testnet: `getEvents` devuelve 0 eventos silenciosamente con rangos mayores a 10 000 ledgers, así que el barrido va por ventanas de 10 000 ledgers hacia atrás hasta `máx(oldestLedger, actual − 120000)` (retención ~7 días), con dedupe por id de evento, paginación por cursor dentro de cada ventana y cache de 30 segundos compartido entre páginas.
- Decodificación de los eventos `created`, `pledged`, `claimed`, `refunded` (tópico 0 símbolo, tópico 1 id, tópico 2 cuenta, valor i128), con fecha del cierre del ledger y enlace a la transacción.
- Errores del contrato (`Error(Contract, #n)`) traducidos a frases en español en `src/lib/errors.ts`, más traducción de errores comunes de wallet y red. Estados visibles: cargando, autorizando, firmando, enviando, éxito con enlace a stellar.expert, error legible.

**Diseño**

- Tipografía Bricolage Grotesque (display) y Karla (texto e interfaz), de Google Fonts.
- Paleta propia de papel, verde y tierra (`--papel` #f1ebdc, `--verde` #2c5b3c, `--tierra` #8a4a2b, `--ambar` #96702b, tinta cálida), cartón claro para tarjetas y un verde profundo en el footer. Nada de plantilla: el hero lleva una franja SVG de barrio dibujada a mano (arco de fútbol, escuela con campanario, casas, árbol, banco, farol).
- Reglas cumplidas: sin `transform` en hover (solo color, fondo, borde y opacidad), sin «eyebrows» ni mayúsculas decorativas, sin bordes de acento en un solo lado, sin raya — ni – en ningún texto, y navbar, contenido y footer con el mismo contenedor (mismo max-width de 1080 px y mismo padding).
- Responsive: barra inferior de navegación (pestañas con ícono y etiqueta) por debajo de 720 px, enlaces normales arriba en escritorio, y verificado de 320 px a 1600 px sin scroll horizontal ni contenido recortado.

## Pendiente

- Flujos con firma no probados de punta a punta en este entorno (crear, autorizar, aportar, cobrar, devolver, conseguir USDC): requieren una wallet interactiva con extensión. El código sigue la API SEP-43 del kit y la de `AssembledTransaction` del SDK (`sign` + `send`), y las lecturas que usan los mismos clientes sí están verificadas contra Testnet. Al probar: el paso 2 de aportar se salta solo si el allowance vigente alcanza el monto.
- La lista de movimientos de Transparencia muestra lo que guarda el RPC (~7 días). Con más tráfico convendría paginar por cursor con «ver más».
- El bundle sale en un solo chunk de ~857 kB (gzip ~245 kB) por stellar-sdk; si molesta, code-splitting por página.

## Cómo verificar

```bash
cd frontend
npm install
npm run build        # compila sin errores (tsc -b && vite build)
npm run verify        # lecturas reales contra Testnet: 3 mingas (0 abierta, 1 cobrada, 2 vencida), custodia 25 USDC, 45 MINGA, 8 movimientos decodificados
npm run preview       # sirve dist/ en http://localhost:4173
npm run verificar:ui  # abre la app con Edge/Chrome del sistema: sin scroll horizontal en 320 a 1600 px, sin errores de consola, y datos reales renderizados
npm run sonda:ui      # reporta contenido recortado y medidas del layout en 320 y 1440 px (deja capturas en .verificacion/, ignorado por git)
```

Con una wallet de Testnet (Freighter/Varial, xBull, Albedo, Lobstr o Rabet): conectar en «Tu cuenta», fondear con Friendbot, conseguir USDC de prueba, aportar a la minga 0 (dos pasos), y desde la cuenta del creador (la de las mingas existentes) cobrar la 1 o crear una minga nueva.
