# C'Candles — loja online

Site da **C'Candles** (@c_candles.pt): queimadores, wax melts e snapbar em 16 aromas, velas em copo, peças
decorativas e lembranças personalizadas, feitos à mão em Oliveira de Azeméis.

- Pré-visualização: https://renatovalente5.github.io/c-candles/ (noindex; o pagamento ainda não está ligado)
- Conteúdo: `content/` (loja, catálogo com categorias, coleções, aromas e ocasiões; um JSON por produto) e
  `media/fotos/` (as fotografias originais, do Instagram da marca)
- Regras dos preços e das escolhas: `src/lib/regras.mjs` (o carrinho no browser usa a mesma cópia)
- O conteúdo muda no **painel** (`c-candles-painel`, previsto em backoffice.ccandles.pt): um commit por cada vez que a
  Cristiana grava. O painel usa uma cópia byte a byte de `src/lib/regras.mjs` e as miniaturas em `_site/assets/painel/`;
  um problema que «bloqueia» pára a publicação (o site fica como estava) e vai como anotação `::error`, que o painel
  mostra. Um aroma que acabou fica com `"disponivel": false` (sai das escolhas e da página dos aromas sem se apagar).
- Não correr `_cliente/ferramentas/catalogo.py`: reescreve `content/`, que agora é do painel.

```sh
python3 scripts/imagens.py     # versões web das fotografias (AVIF/WebP/JPEG, com cache)
node scripts/testar.mjs        # testes do conteúdo e dos preços
node src/build.mjs             # gera _site/ (com --base=/c-candles para o GitHub Pages)
```
