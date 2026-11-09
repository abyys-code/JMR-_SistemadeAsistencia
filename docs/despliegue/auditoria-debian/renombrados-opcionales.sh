#!/usr/bin/env bash
# OPCIONAL: no hay discrepancias de caso que obliguen a ejecutar estos movimientos.
# Revisar el diff después. No renombrar dist/assets ni clases PHP.
set -eu
cd "$(git rev-parse --show-toplevel)"
python3 - <<'PY'
from pathlib import Path
moves={
 'docs/img-logos/Captura de pantalla (241).png':'docs/img-logos/captura-de-pantalla-241.png',
 'frontend/src/assets/fonts/Carlito-Regular.ttf':'frontend/src/assets/fonts/carlito-regular.ttf',
 'frontend/src/assets/fonts/Carlito-Bold.ttf':'frontend/src/assets/fonts/carlito-bold.ttf',
 'frontend/src/assets/fonts/OFL-Carlito.txt':'frontend/src/assets/fonts/ofl-carlito.txt',
}
# Check the entire set before moving anything (case-sensitive Debian checkout).
for source,dest in moves.items():
 if not Path(source).is_file() or Path(dest).exists():raise SystemExit('Revisar origen/destino: '+source+' -> '+dest)
for source,dest in moves.items():Path(source).rename(dest)
p=Path('frontend/src/utils/qrDocument.js');s=p.read_text(encoding='utf-8').replace('../assets/fonts/Carlito-Regular.ttf','../assets/fonts/carlito-regular.ttf').replace('../assets/fonts/Carlito-Bold.ttf','../assets/fonts/carlito-bold.ttf');p.write_text(s,encoding='utf-8')
p=Path('frontend/tests/bulk-qr.mjs');s=p.read_text(encoding='utf-8').replace('../src/assets/fonts/Carlito-${style}.ttf','../src/assets/fonts/carlito-${style.toLowerCase()}.ttf');p.write_text(s,encoding='utf-8')
PY
npm run build
node frontend/tests/bulk-qr.mjs
