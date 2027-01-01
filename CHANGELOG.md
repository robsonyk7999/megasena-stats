# Changelog

Formato descrito em `padroes/versionamento.md` do repositório `workflow-padrao`. Versão mais nova no topo.

## Não publicado
### Adicionado
- estrutura inicial criada a partir do repositório modelo.
- painel de estatísticas da Mega-Sena (`src/painel.html`) com 6 abas: frequência, comparação de dezenas, atrasos e intervalos, duplas e ternos, pares, primos e finais, e todos os resultados.
- resultados oficiais dos concursos 2440 a 3099 em `dados/concursos.json`.
- app instalável no celular (PWA): manifesto, ícone e service worker para uso offline.
- `scripts/montar-site.py`: monta o site em `_site/`, confere os dados e desenha os ícones PNG.
- `.github/workflows/pages.yml`: publica o painel no GitHub Pages pelo runner próprio.
- página do bolão (`src/bolao.html`) e script da planilha Google (`apps-script/Codigo.gs`), para 8 pessoas registrarem palpites com nome e PIN, sem repetir dezena no mesmo jogo.
- testes das regras do bolão em `testes/`, rodados pelo `scripts/test.sh`.
- resultado do sorteio no bolão: aba `Resultado` na planilha, dezenas sorteadas em destaque e contagem de senas, quinas e quadras por jogo.

### Alterado
- `src/sw.js`: a página do bolão não é guardada para uso offline.
- `.github/workflows/docs-pdf.yml`: `actions/checkout` e `actions/upload-artifact` passam para a v7 (Node 24), que exige runner 2.327.1 ou mais novo.
- `scripts/test.sh`: monta o site numa pasta temporária e confere arquivos, manifesto, ícones e JavaScript.
