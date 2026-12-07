# Minga, el frontend

Frontend de Minga: financiamiento colectivo «todo o nada» para proyectos de barrio, en USDC de Stellar Testnet.

## Correrlo

```bash
npm install
npm run dev
```

Abre http://localhost:5173. Para el build de producción:

```bash
npm run build
npm run preview
```

La app habla directo con el contrato Minga de Testnet usando el paquete local `minga` (los bindings TS del contrato, en `../packages/minga`).

## Contratos y red

Los ids de los contratos viven en `src/config.ts` y se pueden sobreescribir con variables de entorno (`VITE_MINGA_ID`, `VITE_USDC_ID`, `VITE_MINGA_TOKEN_ID`, `VITE_RPC_URL`, `VITE_HORIZON_URL`, `VITE_NETWORK_PASSPHRASE`, `VITE_USDC_ISSUER`). Ver `.env.example`.

## Wallets

Conexión con `@creit.tech/stellar-wallets-kit`: Freighter (Varial), xBull, Albedo, Lobstr y Rabet, en TESTNET. Para probar, una cuenta nueva se fondea con Friendbot y el botón de USDC de prueba arma una transacción clásica con `changeTrust` y `pathPaymentStrictSend` (100 XLM a USDC).

## Verificación

```bash
npm run verify         # lecturas reales contra Testnet (contrato, tokens y eventos)
npm run build          # tiene que compilar sin errores
npm run preview        # sirve dist/ en el 4173
npm run verificar:ui   # abre la app en Edge/Chrome, revisa scroll horizontal y datos reales
npm run sonda:ui       # mide recortes de contenido en 320 y 1440 px
```
