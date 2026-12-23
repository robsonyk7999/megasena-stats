#!/usr/bin/env python3
"""Monta o site do painel na pasta _site/, pronta para o GitHub Pages.

Junta o modelo src/painel.html com os resultados de dados/concursos.json,
copia o manifesto, o service worker e o ícone SVG, e desenha os ícones PNG.
Os PNGs são gerados aqui, na hora, para não guardar binários no repositório.

Uso: python3 scripts/montar-site.py [pasta-de-saida]
Só usa a biblioteca padrão do Python 3.
"""
import hashlib
import json
import struct
import sys
import zlib
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SRC = RAIZ / "src"
DADOS = RAIZ / "dados" / "concursos.json"

VERDE = (0x0B, 0x5A, 0x39)
BRANCO = (0xFF, 0xFF, 0xFF)
OURO = (0xF6, 0xC7, 0x44)


def carregar_concursos():
    """Lê e confere os concursos. Para o script com erro se algo estiver errado."""
    concursos = json.loads(DADOS.read_text(encoding="utf-8"))
    erros = []
    anterior = None
    for c in concursos:
        n, data, dez = c.get("concurso"), c.get("data", ""), c.get("dezenas", [])
        try:
            datetime.strptime(data, "%d/%m/%Y")
        except ValueError:
            erros.append(f"concurso {n}: data inválida {data!r}")
        if len(dez) != 6 or len(set(dez)) != 6 or not all(isinstance(d, int) and 1 <= d <= 60 for d in dez):
            erros.append(f"concurso {n}: dezenas inválidas {dez}")
        if anterior is not None and n != anterior + 1:
            erros.append(f"concurso {n}: esperado {anterior + 1} (falta concurso ou ordem errada)")
        anterior = n
    if not concursos:
        erros.append("nenhum concurso em dados/concursos.json")
    if erros:
        sys.exit("Erro nos dados:\n" + "\n".join(erros))
    return concursos


# ---------- ícones PNG desenhados sem bibliotecas externas ----------

def png(largura, altura, pixels):
    """Grava uma imagem RGBA em PNG. pixels é uma lista de linhas de bytes."""
    def bloco(tipo, dados):
        return struct.pack(">I", len(dados)) + tipo + dados + struct.pack(">I", zlib.crc32(tipo + dados) & 0xFFFFFFFF)
    cru = b"".join(b"\x00" + linha for linha in pixels)
    return (b"\x89PNG\r\n\x1a\n"
            + bloco(b"IHDR", struct.pack(">IIBBBBB", largura, altura, 8, 6, 0, 0, 0))
            + bloco(b"IDAT", zlib.compress(cru, 9))
            + bloco(b"IEND", b""))


def cobertura(dist, raio):
    """Quanto do pixel fica dentro de um círculo (borda suave de 1 pixel)."""
    return max(0.0, min(1.0, raio - dist + 0.5))


def desenhar_icone(tam, cantos, escala):
    """Fundo verde com 5 bolas brancas e 1 dourada, como no icone.svg.

    cantos: raio dos cantos arredondados (0 = quadrado cheio).
    escala: 1 para o ícone normal; menor para o ícone 'maskable' do Android,
    que precisa do desenho dentro da área central segura.
    """
    k = tam / 512
    bolas = [(140, 200, BRANCO), (256, 200, BRANCO), (372, 200, BRANCO),
             (140, 316, BRANCO), (256, 316, BRANCO), (372, 316, OURO)]
    bolas = [(256 + (x - 256) * escala, 256 + (y - 256) * escala, cor) for x, y, cor in bolas]
    raio = 46 * escala * k
    rc = cantos * k
    linhas = []
    for py in range(tam):
        linha = bytearray()
        cy = py + 0.5
        for px in range(tam):
            cx = px + 0.5
            # fundo com cantos arredondados
            alfa = 1.0
            if rc > 0:
                qx = min(max(cx, rc), tam - rc)
                qy = min(max(cy, rc), tam - rc)
                alfa = cobertura(((cx - qx) ** 2 + (cy - qy) ** 2) ** 0.5, rc)
            r, g, b = VERDE
            for bx, by, cor in bolas:
                d = ((cx - bx * k) ** 2 + (cy - by * k) ** 2) ** 0.5
                if d < raio + 1:
                    t = cobertura(d, raio)
                    r, g, b = (round(r + (cor[0] - r) * t), round(g + (cor[1] - g) * t), round(b + (cor[2] - b) * t))
            linha += bytes((r, g, b, round(alfa * 255)))
        linhas.append(bytes(linha))
    return png(tam, tam, linhas)


def main():
    saida = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "_site"
    saida.mkdir(parents=True, exist_ok=True)
    concursos = carregar_concursos()

    dados_js = "[\n" + ",\n".join(
        json.dumps([c["concurso"], c["data"], sorted(c["dezenas"])], separators=(",", ":")) for c in concursos
    ) + "\n]"
    modelo = (SRC / "painel.html").read_text(encoding="utf-8")
    sw = (SRC / "sw.js").read_text(encoding="utf-8")
    # A versão muda sempre que muda o painel, os dados, o ícone ou este script.
    # Isso troca o nome do cache no sw.js, e o celular baixa tudo de novo.
    origem = modelo + sw + dados_js + (SRC / "icone.svg").read_text(encoding="utf-8") + Path(__file__).read_text(encoding="utf-8")
    versao = hashlib.sha256(origem.encode()).hexdigest()[:10]
    primeiro, ultimo = concursos[0], concursos[-1]
    faixa = f"{primeiro['concurso']} a {ultimo['concurso']} ({primeiro['data']} a {ultimo['data']})"

    for marca in ("__DATA__", "__FAIXA__", "__VERSAO__", "__TOTAL__"):
        if marca not in modelo:
            sys.exit(f"Erro: o modelo src/painel.html não tem a marca {marca}")
    html = (modelo.replace("__DATA__", dados_js).replace("__FAIXA__", faixa)
            .replace("__VERSAO__", versao).replace("__TOTAL__", str(len(concursos))))

    (saida / "index.html").write_text(html, encoding="utf-8")
    (saida / "bolao.html").write_text((SRC / "bolao.html").read_text(encoding="utf-8"), encoding="utf-8")
    (saida / "sw.js").write_text(sw.replace("__VERSAO__", versao), encoding="utf-8")
    (saida / "manifest.webmanifest").write_text((SRC / "manifest.webmanifest").read_text(encoding="utf-8"), encoding="utf-8")
    (saida / "icone.svg").write_text((SRC / "icone.svg").read_text(encoding="utf-8"), encoding="utf-8")
    (saida / ".nojekyll").write_text("", encoding="utf-8")

    # iPhone: quadrado cheio (o próprio iOS arredonda). Android: cantos arredondados e versão 'maskable'.
    (saida / "icone-180.png").write_bytes(desenhar_icone(180, 0, 1))
    (saida / "icone-192.png").write_bytes(desenhar_icone(192, 112, 1))
    (saida / "icone-512.png").write_bytes(desenhar_icone(512, 112, 1))
    (saida / "icone-maskable-512.png").write_bytes(desenhar_icone(512, 0, 0.8))

    print(f"Site montado em {saida}: {len(concursos)} concursos ({faixa}), versão {versao}.")


if __name__ == "__main__":
    main()
