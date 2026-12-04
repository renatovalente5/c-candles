# C'Candles — loja online

Site da **C'Candles** (@c_candles.pt): queimadores, wax melts e snapbar em 16 aromas, velas em copo, peças
decorativas e lembranças personalizadas, feitos à mão em Oliveira de Azeméis.

- Pré-visualização: https://renatovalente5.github.io/c-candles/ (noindex)
- Encomendas: o «Finalizar» abre o WhatsApp da loja (`whatsapp` em `content/loja.json`) com a encomenda já
  escrita (artigos, portes, total com IVA, nome, morada, email e a forma de pagamento, de `pagamentos.meios`).
  A loja responde com o resumo e a encomenda fica feita quando o cliente o confirma; paga-se depois.
- Conteúdo: `content/` (loja, catálogo com categorias, coleções, aromas e ocasiões; um JSON por produto) e
  `media/fotos/` (as fotografias originais, do Instagram da marca)
- Regras dos preços e das escolhas: `src/lib/regras.mjs` (o carrinho no browser usa a mesma cópia)

```sh
python3 scripts/imagens.py     # versões web das fotografias (AVIF/WebP/JPEG, com cache)
node scripts/testar.mjs        # testes do conteúdo e dos preços
node src/build.mjs             # gera _site/ (com --base=/c-candles para o GitHub Pages)
```
