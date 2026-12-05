# C'Candles — o site da loja

Site da **C'Candles** (@c_candles.pt): queimadores, wax melts e snapbar em 16 aromas, velas em copo, peças
decorativas e lembranças personalizadas, feitos à mão em Oliveira de Azeméis.

É um site estático: um gerador em Node (sem dependências) lê o conteúdo em `content/` e escreve as páginas em
`_site/`. O GitHub Pages publica-o a cada mudança, e o **painel** (o projeto `c-candles-painel`, à parte) é por onde
a loja muda o conteúdo.

O site sai em **pré-visualização**: com `noindex` (não aparece nas pesquisas). Os dados legais que ainda faltam
aparecem no site como «[por confirmar: …]» e preenchem-se no painel, em «Dados da loja».

**As encomendas vão pelo WhatsApp da loja.** O «Finalizar» abre o WhatsApp (o número em `whatsapp`, em
`content/loja.json`) com a encomenda já escrita: artigos, portes, total com IVA, nome, morada, email e a forma de
pagamento (de `pagamentos.meios`). A loja responde com o resumo, e a encomenda fica feita quando o cliente o confirma;
paga-se depois. O número e as formas de pagamento mudam-se no painel, em «Dados da loja».

## O que está aqui

| Pasta ou ficheiro | O que é |
| --- | --- |
| `content/` | O conteúdo: `loja.json` (dados da loja, o WhatsApp das encomendas, as formas de pagamento, envios, dados legais), `catalogo.json` (categorias, coleções, aromas, ocasiões), `fotos.json` (as descrições das fotografias) e um ficheiro por produto em `content/produtos/`. **Muda-se no painel.** |
| `media/fotos/` | As fotografias originais (JPEG). O painel junta-lhe as novas. |
| `src/` | O gerador: `build.mjs` (o princípio), as páginas, o SEO, e `src/lib/regras.mjs` (as regras dos preços, das escolhas e do que pode ser publicado; o carrinho, no browser, usa a mesma cópia). |
| `assets/` | CSS, letras, ícones, logótipos e o JavaScript do carrinho. |
| `scripts/imagens.py` | As versões web das fotografias (AVIF, WebP e JPEG; precisa do Pillow). |
| `scripts/testar.mjs` | Os testes do conteúdo e dos preços. |
| `scripts/endereco.mjs` | O endereço do site publicado (para o workflow). |
| `.github/workflows/pre-visualizacao.yml` | A publicação no GitHub Pages. |
| `legal-comum/` | Os textos legais partilhados (livre resolução, garantia, RAL…). |

## Construir no computador

Precisa do **Node 22** e do **Python 3 com o Pillow** (`python3 -m pip install 'pillow==11.3.0'`).

```sh
python3 scripts/imagens.py              # as versões web das fotografias (a primeira vez demora; depois há cache)
node scripts/testar.mjs                 # os testes
node src/build.mjs                      # escreve _site/ para http://127.0.0.1:8977
python3 -m http.server 8977 -d _site    # e abre http://127.0.0.1:8977/
```

`node src/build.mjs --base=/c-candles --site=https://<conta>.github.io` constrói como no GitHub Pages (o site numa
pasta); `--producao` tira o `noindex` e faz parar a publicação se faltarem os dados que a lei pede — só quando os
dados legais estiverem preenchidos.

## Publicar no GitHub Pages

1. Cria um repositório **público** na conta do GitHub da loja (ex.: `c-candles`; o GitHub Pages grátis só publica
   repositórios públicos — o histórico do conteúdo fica visível, mas os commits do painel saem em nome da App, sem o
   email de ninguém) e envia este projeto para lá (vindo de um zip, sem a pasta `.git`, começa pela primeira linha):

   ```sh
   git init -b main && git add -A && git commit -m "O site da C'Candles"     # só se veio de um zip
   git remote remove origin 2>/dev/null; git remote add origin https://github.com/<conta>/c-candles.git
   git push -u origin main
   ```

2. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Em **Actions**, a corrida «Pré-visualização» do envio constrói e publica. Se não arrancou, **Run workflow**.
   O site fica em `https://<conta>.github.io/c-candles/`.

### Com o domínio da loja

1. O domínio com o DNS na Cloudflare (o mesmo que o painel usa; o README do painel diz como).
2. No GitHub, **Settings → Secrets and variables → Actions → Variables → New repository variable**:
   `SITE_URL` = `https://o-dominio.pt` (sem barra no fim). O site passa a ser construído para a raiz desse domínio
   (`SITE_BASE` só é precisa para outro caminho; `/` é a raiz).
3. **Settings → Pages → Custom domain**: `o-dominio.pt` → **Save**. Com a publicação por GitHub Actions não há
   ficheiro `CNAME` no repositório: o domínio fica nas definições (e o painel nunca escreve um `CNAME`).
4. No DNS da Cloudflare, para o domínio sem «www», quatro registos **A** — `185.199.108.153`, `185.199.109.153`,
   `185.199.110.153`, `185.199.111.153` — e um **CNAME** `www` → `<conta>.github.io`, todos em **DNS only** (a nuvem
   cinzenta: o GitHub tem de ver o domínio para fazer o certificado). Quando o GitHub disser que o certificado
   está pronto, liga **Enforce HTTPS**.
5. **Actions → Pré-visualização → Run workflow**, para as páginas saírem com o endereço novo.
6. No painel, o `SITE_URL` do `wrangler.toml` passa a ser o mesmo endereço (e publica-se outra vez o painel).

## Como o painel muda o conteúdo

- O painel tem uma **GitHub App** instalada **só neste repositório**. Cada «Gravar» é **um commit** no `main`, em
  nome da App (`<nome da App>[bot]`), e só em `content/` e `media/fotos/` — nunca no código, no workflow, nem num
  `CNAME`.
- Cada commit faz correr o workflow, e o painel acompanha a corrida (o ecrã «Publicação»). Um problema que
  «bloqueia» pára a publicação (o site fica como estava) e chega ao painel como anotação `::error`. Os que vêm do
  código ou dos ficheiros, e não do conteúdo, vão marcados «(Não se corrige no painel.)»: corrigem-se aqui.
- Nada se apaga do site pelo painel: um produto com «No site» desligado sai do site (`"publicado": false`), e um
  aroma com «Disponível» desligado sai das escolhas e da página dos aromas (`"disponivel": false`).
- O painel usa uma **cópia byte a byte** de `src/lib/regras.mjs` (o `estatico/js/regras.js` dele), no browser e no
  servidor: quem mudar as regras aqui copia o ficheiro para o painel e publica-o também (as baterias do painel
  conferem que são iguais).
- As miniaturas que o painel mostra vêm do site publicado: `_site/assets/painel/fotos/` (320 px) e
  `_site/assets/painel/grandes/` (1024 px), que o gerador escreve.
- O conteúdo muda-se pelo painel. Mudá-lo à mão também funciona (o painel lê o que estiver no `main`), mas as
  regras só se conferem na publicação.
