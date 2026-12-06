#!/usr/bin/env bash
# Despliega el token MINGA y el contrato Minga en Testnet, le pasa el control
# del token al contrato y regenera los bindings de TypeScript.
# Uso: ./scripts/deploy.sh [identidad]   (por defecto: minga-deployer)
set -euo pipefail

SOURCE="${1:-minga-deployer}"
USDC="CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA"

if ! stellar keys address "$SOURCE" >/dev/null 2>&1; then
  stellar keys generate "$SOURCE" --network testnet --fund
fi
ADMIN=$(stellar keys address "$SOURCE")

stellar contract build --package minga-token
stellar contract build

TOKEN=$(stellar contract deploy \
  --wasm target/wasm32v1-none/release/minga_token.wasm \
  --source-account "$SOURCE" --network testnet --alias minga-token \
  -- --admin "$ADMIN" --decimals 7 --name Minga --symbol MINGA)
echo "Token MINGA: $TOKEN"

MINGA=$(stellar contract deploy \
  --wasm target/wasm32v1-none/release/minga.wasm \
  --source-account "$SOURCE" --network testnet --alias minga \
  -- --usdc "$USDC" --reward "$TOKEN")
echo "Contrato Minga: $MINGA"

# Desde aquí solo el contrato Minga puede acuñar MINGA.
stellar contract invoke --id "$TOKEN" --source-account "$SOURCE" --network testnet \
  -- set_admin --new_admin "$MINGA"

stellar contract bindings typescript --network testnet --id "$MINGA" \
  --output-dir packages/minga --overwrite
(cd packages/minga && npm install && npm run build)

printf 'VITE_MINGA_ID=%s\nVITE_MINGA_TOKEN_ID=%s\n' "$MINGA" "$TOKEN" > frontend/.env.local
echo "Listo. IDs guardados en frontend/.env.local"
