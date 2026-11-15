#!/bin/bash
# Ajunta la llibreria i els plans en un sol script i l'instal·la a EffectCraft (Archivo › Scripts).
set -euo pipefail
cd "$(dirname "$0")"
OUT="$HOME/Library/Application Support/EffectCraft/Scripts/Reel01 QuinApp.jsx"
cat qr-data.jsx lib.jsx ui.jsx shots-a.jsx shots-b.jsx main.jsx > "$OUT"
node -e "new Function(require('fs').readFileSync(process.argv[1], 'utf8'))" "$OUT"
echo "instal·lat: $OUT"
