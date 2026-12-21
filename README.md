# megasena-stats

Painel com as estatísticas dos concursos da Mega-Sena, que abre no navegador e pode ser instalado como app no iPhone e no Android.

O painel mostra a frequência de cada dezena, atrasos e intervalos, duplas e ternos que mais saíram juntos, pares e ímpares, primos, dezenas com final 0 e 5 e a lista de todos os resultados. Ele permite filtrar por período, sobrepor um segundo período e comparar até 8 dezenas.

Endereço, depois de ativar o GitHub Pages: <https://robsonyk7999.github.io/megasena-stats/>

## Instalar no celular

Abra o endereço acima e:

- **iPhone:** no Safari, toque em **Compartilhar** › **Adicionar à Tela de Início**.
- **Android:** no Chrome, toque no menu › **Instalar app** (ou **Adicionar à tela inicial**).

Depois de aberto uma vez com internet, o painel funciona offline.

## Como está organizado

| Caminho | O que é |
|---|---|
| `dados/concursos.json` | Resultados oficiais, um concurso por linha (concurso, data e dezenas) |
| `src/painel.html` | Modelo do painel: gráficos, filtros e abas, em HTML, CSS e JavaScript sem bibliotecas |
| `src/manifest.webmanifest` | Nome, cores e ícones do app no celular |
| `src/sw.js` | Guarda o painel no celular para uso offline |
| `src/icone.svg` | Desenho do ícone |
| `scripts/montar-site.py` | Junta modelo e dados em `_site/` e desenha os ícones PNG |
| `scripts/test.sh` | Monta o site numa pasta temporária e confere o resultado |
| `.github/workflows/pages.yml` | Publica `_site/` no GitHub Pages a cada mudança na `main` |

Os ícones PNG são gerados na hora pelo `montar-site.py`, para não guardar binários no repositório. A pasta `_site/` também não é versionada.

## Como rodar

```sh
./scripts/test.sh                       # testes (macOS e Linux)
python3 scripts/montar-site.py _site    # monta o site em _site/
```

Para ver o site montado no computador:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory _site
```

Depois abra <http://127.0.0.1:8000>. Só Python 3, sem dependências.

## Atualizar os resultados

Acrescente os concursos novos no fim de `dados/concursos.json`, no mesmo formato, e abra um Pull Request. O `montar-site.py` recusa o arquivo se faltar algum concurso, se uma data for inválida ou se um concurso não tiver 6 dezenas diferentes entre 1 e 60. Depois do merge na `main`, o workflow publica o painel atualizado, e o celular baixa a versão nova na próxima vez que abrir com internet.

Fonte dos dados: API pública de resultados das Loterias Caixa.

## Documentação

- [`docs/escopo.md`](docs/escopo.md): objetivo, requisitos e critérios de pronto.
- [`docs/arquitetura.md`](docs/arquitetura.md): módulos e como se conectam.
- [`CHANGELOG.md`](CHANGELOG.md): o que mudou em cada versão.

---

Painel não oficial, sem ligação com a Caixa. Cada sorteio é independente: as estatísticas do passado não mudam a chance dos próximos concursos.
