# Minga

Crowdfunding "todo o nada" para proyectos de barrio, con USDC en Stellar Testnet.

- **App:** https://minga-beta.vercel.app (la página de transparencia está en https://minga-beta.vercel.app/#/transparencia)
- **Contrato Minga:** [`CDWJQKIRVTMGSK7ITU5KJB63Q3VLLZFM6QMSR3K46ZY2U5NTHBIYUOI5`](https://stellar.expert/explorer/testnet/contract/CDWJQKIRVTMGSK7ITU5KJB63Q3VLLZFM6QMSR3K46ZY2U5NTHBIYUOI5)
- **Token MINGA:** [`CA2RVBQKYNPP5OMIDEWL3B44QPINRQS3DSVSKVXNAPHMGGTXLIA6WU4V`](https://stellar.expert/explorer/testnet/contract/CA2RVBQKYNPP5OMIDEWL3B44QPINRQS3DSVSKVXNAPHMGGTXLIA6WU4V)
- **USDC de Testnet (SAC):** [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA)

Proyecto de la tarea del Campamento 04 del Pura Vida Bootcamp.

## El problema

En los barrios de Costa Rica las cosas se arreglan "en minga": los vecinos juntan plata para el techo de la escuela, las redes de la plaza o el arreglo del salón comunal. Hoy eso se hace con una alcancía, un SINPE a la cuenta de alguien o una lista en WhatsApp, y siempre aparecen las mismas dudas:

- ¿Cuánto se ha juntado de verdad?
- ¿Quién tiene la plata mientras tanto?
- Si no se llega a la meta, ¿me la devuelven?

## Para quién es

Para juntas de vecinos, comités de escuela, equipos de fútbol del barrio y cualquier grupo que quiera juntar dinero para algo concreto, y para los vecinos que aportan y quieren ver en qué quedó su plata.

## Cómo funciona

1. Alguien crea una minga con un título, una meta en USDC y una fecha límite (máximo 60 días).
2. Los vecinos aportan USDC. Por cada USDC reciben 1 **MINGA**, un token de agradecimiento que muestra que participaron.
3. Si se llega a la meta, quien creó la minga cobra todo lo recaudado.
4. Si vence el plazo sin llegar a la meta, cada vecino pide la devolución de su aporte completo.

Todo el dinero queda a la vista en la página de **Transparencia**: el saldo que custodia el contrato y cada movimiento con su enlace a Stellar Expert.

## Por qué el dinero se mueve así

| Mecánica | Dónde | Por qué |
|---|---|---|
| **Cobro con `approve` + `transfer_from`** | `pledge` | El vecino autoriza un monto exacto al contrato y el contrato lo cobra. Nunca entrega más permiso del que quiere aportar, y el contrato no puede tomar nada que no se haya aprobado. |
| **Guardar fondos y pagarlos según reglas** | `pledge` → `claim` | El USDC queda en el contrato, no en la cuenta de una persona. La única forma de sacarlo hacia el creador es `claim`, que exige su firma y que se haya llegado a la meta. Se cobra una sola vez. |
| **Devolver fondos según una condición** | `refund` | Si vence el plazo y no se llegó a la meta, cada aportante recupera exactamente lo que puso. Nadie más puede pedir la devolución en su nombre. |
| **Token propio que solo el contrato acuña** | `minga-token` | MINGA es un token SEP-41 cuyo administrador es el contrato Minga (se le pasó el control con `set_admin` al desplegar). Solo se acuña al aportar y se retira al devolver, así que la cantidad de MINGA en circulación siempre corresponde a aportes que siguen en pie o que ya se cobraron. |

Es "todo o nada" a propósito: así nadie cobra a medias un proyecto que no se puede terminar, y el vecino sabe que o su plata se usa para lo que se dijo o vuelve a su bolsillo.

## Seguridad: quién puede mover qué

- `pledge`: solo el aportante (firma) y solo hasta el monto que aprobó.
- `claim`: solo el creador de esa minga, solo si `raised >= goal` y una única vez.
- `refund`: solo el propio aportante, solo si la minga falló y una única vez.
- `mint` y `clawback` de MINGA: solo el contrato Minga.
- No hay función de administrador para sacar fondos del contrato.

Los tests (`contracts/*/src/test.rs`) prueban estos casos, incluidos los intentos sin permiso:

- `stranger_cannot_claim_the_funds`: un extraño intenta cobrar los fondos de una minga y falla.
- `stranger_cannot_refund_someone_else`: un extraño intenta pedir la devolución del aporte de otra persona y falla.
- `stranger_cannot_pull_from_a_backer_with_pledge`: un extraño intenta usar el `approve` de otra persona para aportar en su nombre y falla.
- `stranger_cannot_mint_minga`: un extraño intenta acuñar MINGA y falla.
- `old_admin_cannot_mint_after_handing_over`: quien desplegó el token ya no puede acuñar.
- `pledge_without_approve_fails`: sin `approve` no se puede cobrar.

```bash
cargo test
```

## Estructura

```
contracts/minga         Contrato de crowdfunding (Rust, Soroban) y tests
contracts/minga-token   Token MINGA (SEP-41) y tests
packages/minga          Bindings TypeScript generados con stellar contract bindings
frontend                App React + Vite + Stellar Wallets Kit
scripts/deploy.sh       Despliega todo en Testnet
```

## Correr en local

Requisitos: Rust con el target `wasm32v1-none`, Stellar CLI y Node 20 o más.

```bash
# Tests (compila primero el token, que el contrato Minga importa)
stellar contract build --package minga-token
cargo test

# Desplegar tu propia copia en Testnet (opcional)
./scripts/deploy.sh

# Frontend
cd packages/minga && npm install && npm run build && cd ../..
cd frontend && npm install && npm run dev
```

## Conseguir USDC de prueba

La app tiene un botón "Conseguir USDC de prueba" que agrega la trustline de USDC y cambia 100 XLM de Testnet por USDC en el DEX de Stellar, en una sola transacción. También se puede usar el faucet de Circle: https://faucet.circle.com.

## Funciones del contrato

| Función | Firma | Qué hace |
|---|---|---|
| `create(creator, title, description, goal, deadline)` | creador | Crea una minga |
| `pledge(backer, id, amount)` | aportante | Cobra con `transfer_from` y acuña MINGA |
| `claim(id)` | creador | Paga lo recaudado si se llegó a la meta |
| `refund(backer, id)` | aportante | Devuelve el aporte si la minga falló |
| `list(start, limit)`, `get(id)`, `status(id)`, `count()` | no | Lecturas |
| `pledge_of(id, backer)` | no | Aporte de una cuenta |
| `balance()` | no | USDC en custodia en el contrato |

## Almacenamiento y TTL

Las mingas y los aportes están en almacenamiento `persistent` y se extienden 120 días cada vez que se tocan (umbral de 60), más que el plazo máximo de una minga, para que las devoluciones estén disponibles. La configuración vive en `instance`. Los permisos de `approve` los guarda el token USDC con el vencimiento que elige el aportante.
