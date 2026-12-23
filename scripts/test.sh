#!/usr/bin/env sh
# Roda todos os testes do projeto (macOS e Linux). Usado também pelo GitHub Actions.
# Monta o site numa pasta temporária e confere se tudo que o celular precisa foi gerado.
set -eu
cd "$(dirname "$0")/.."

SAIDA="$(mktemp -d "${TMPDIR:-/tmp}/megasena-teste.XXXXXX")"
trap 'rm -rf "$SAIDA"' EXIT

echo "1. Montando o site (também confere os dados dos concursos)"
python3 scripts/montar-site.py "$SAIDA"

echo "2. Conferindo os arquivos gerados"
for f in index.html bolao.html sw.js manifest.webmanifest icone.svg icone-180.png icone-192.png icone-512.png icone-maskable-512.png; do
  [ -s "$SAIDA/$f" ] || { echo "ERRO: faltou $f"; exit 1; }
done

echo "3. Conferindo o manifesto, os ícones e as marcas trocadas"
python3 - "$SAIDA" <<'EOF'
import json, struct, sys
from pathlib import Path
s = Path(sys.argv[1])
m = json.loads((s / "manifest.webmanifest").read_text(encoding="utf-8"))
for icone in m["icons"]:
    assert (s / icone["src"]).exists(), f"ícone do manifesto não existe: {icone['src']}"
for nome, tam in [("icone-180.png", 180), ("icone-192.png", 192), ("icone-512.png", 512), ("icone-maskable-512.png", 512)]:
    b = (s / nome).read_bytes()
    assert b[:8] == b"\x89PNG\r\n\x1a\n", f"{nome} não é PNG"
    assert struct.unpack(">II", b[16:24]) == (tam, tam), f"{nome} não tem {tam}x{tam}"
for nome in ["index.html", "sw.js"]:
    t = (s / nome).read_text(encoding="utf-8")
    for marca in ["__DATA__", "__FAIXA__", "__VERSAO__", "__TOTAL__"]:
        assert marca not in t, f"{nome} ainda tem {marca}"
print("   manifesto, ícones e marcas OK")
EOF

echo "4. Conferindo a sintaxe do JavaScript"
if command -v node >/dev/null 2>&1; then
  python3 -c "import sys;t=open(sys.argv[1],encoding='utf-8').read();open(sys.argv[2],'w',encoding='utf-8').write(t.split('<script>')[2].split('</script>')[0])" "$SAIDA/index.html" "$SAIDA/painel.js"
  node --check "$SAIDA/painel.js"
  node --check "$SAIDA/sw.js"
  python3 -c "import sys;t=open(sys.argv[1],encoding='utf-8').read();open(sys.argv[2],'w',encoding='utf-8').write(t.split('<script>')[1].split('</script>')[0])" "$SAIDA/bolao.html" "$SAIDA/bolao.js"
  node --check "$SAIDA/bolao.js"
  echo "   JavaScript OK"
  echo "5. Testando as regras do bolão"
  node testes/bolao.test.js
else
  echo "   node não instalado: sintaxe do JavaScript não conferida"
fi

echo "Todos os testes passaram."
