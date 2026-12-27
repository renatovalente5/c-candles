// Testes rápidos do conteúdo e das regras (correm antes de cada publicação):  node scripts/testar.mjs
// O caminho da compra no browser prova-se à parte (Playwright, no Chromium e no WebKit).
//
// O CONTEÚDO MUDA NO PAINEL (o projeto c-candles-painel): os preços, as fotografias, os produtos e os aromas são da
// Cristiana. No conteúdo de hoje confere-se só o que pararia ou estragaria o site (o que bloqueia, e um produto no site
// que o gerador esconderia); um aviso, ou um produto fora do site («No site» desligado), não pára nada. As contas das
// regras (as opções, os suplementos, o aroma, os portes) conferem-se nos preços das legendas do Instagram e do Word da
// Cristiana, CONGELADOS AQUI como estavam a 4 dez 2026: um preço novo no painel nunca pára a publicação. No GitHub
// Actions, cada falha vai também como anotação (::error), como as do gerador: é o que o painel lê para dizer porque é
// que a publicação parou.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as R from '../src/lib/regras.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const ler = (f) => JSON.parse(readFileSync(RAIZ + f, 'utf8'));
const loja = ler(R.FICHEIROS.loja);
const catalogo = ler(R.FICHEIROS.catalogo);
const fotos = ler(R.FICHEIROS.fotos);
const produtos = Object.fromEntries(readdirSync(RAIZ + R.PASTAS.produtos).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), { slug: f.slice(0, -5), ...ler(`${R.PASTAS.produtos}/${f}`) }]));

let ok = 0;
const falhas = [];
const conferir = (cond, msg) => (cond ? ok++ : falhas.push(msg));

// 1. O conteúdo de hoje: nada que bloqueie, e nenhum produto no site escondido (também com o que há em media/fotos/,
//    como o gerador). Os avisos e os produtos fora do site não contam: o painel deixa gravá-los, e o gerador segue.
const conteudo = { loja, catalogo, produtos, fotos };
const nomesEm = (pasta) => { try { return readdirSync(RAIZ + pasta); } catch { return []; } };
const ficheiros = { fotos: nomesEm(R.PASTAS.fotos).filter((f) => /\.jpg$/i.test(f)).map((f) => f.replace(/\.jpg$/i, '')) };
const paramOSite = (lista) => lista.filter((p) => p.classe === 'bloqueia' || (p.classe === 'neutraliza' && R.noSite(produtos[String(p.chave).split(':')[1]])));
const doConteudo = [];
for (const [lista, oQue] of [[R.problemas(conteudo), 'problemas no conteúdo'], [R.problemas({ ...conteudo, ficheiros }), 'problemas com os ficheiros']]) {
  const maus = paramOSite(lista);
  doConteudo.push(...maus);
  conferir(!maus.length, `${oQue}: ${maus.map((p) => p.mensagem).join(' | ')}`);
}

// 2. As contas das regras, nos preços de 4 dez 2026 (legendas do Instagram de out–nov e o Word da Cristiana de 2 dez),
//    congelados aqui: só os campos que as regras lêem.
const PRECARIO = {
  'queimador-pai-natal': {"nome":"Queimador Pai Natal","preco":12,"opcoes":[{"id":"levar","nome":"Levar com","valores":[{"nome":"Só o queimador","suplemento":0},{"nome":"Snapbar 35 g","suplemento":3,"aroma":true},{"nome":"Wax melts 100 g","suplemento":5.4,"aroma":true}]}],"aromas":["sunday-in-cashmere","coffee-first","caramel-and-chill","meet-me-in-dubai","you-had-me-at-pumpkin","wood-you","bonjour-paris","maca-e-canela","rolo-de-canela","pinheiros-de-natal","bengala-doce","doce-tradicao","natal-silvestre","desejo-proibido","biscoitos-da-avo","bombons-de-chocolate"]},
  'queimador-casa-do-bosque': {"nome":"Queimador Casa do Bosque","preco":17.5,"opcoes":[{"id":"levar","nome":"Levar com","valores":[{"nome":"Só o queimador","suplemento":0},{"nome":"Snapbar 35 g","suplemento":3,"aroma":true},{"nome":"Wax melts 100 g","suplemento":5.4,"aroma":true}]}],"aromas":["sunday-in-cashmere","coffee-first","caramel-and-chill","meet-me-in-dubai","you-had-me-at-pumpkin","wood-you","bonjour-paris","maca-e-canela","rolo-de-canela","pinheiros-de-natal","bengala-doce","doce-tradicao","natal-silvestre","desejo-proibido","biscoitos-da-avo","bombons-de-chocolate"]},
  'queimador-rena': {"nome":"Queimador Rena","preco":9,"opcoes":[{"id":"levar","nome":"Levar com","valores":[{"nome":"Só o queimador","suplemento":0},{"nome":"Snapbar 35 g (Conjunto Rena)","suplemento":3,"aroma":true}]}],"aromas":["sunday-in-cashmere","coffee-first","caramel-and-chill","meet-me-in-dubai","you-had-me-at-pumpkin","wood-you","bonjour-paris","maca-e-canela","rolo-de-canela","pinheiros-de-natal","bengala-doce","doce-tradicao","natal-silvestre","desejo-proibido","biscoitos-da-avo","bombons-de-chocolate"]},
  'snapbar': {"nome":"Snapbar","preco":4,"aromas":["sunday-in-cashmere","coffee-first","caramel-and-chill","meet-me-in-dubai","you-had-me-at-pumpkin","wood-you","bonjour-paris","maca-e-canela","rolo-de-canela","pinheiros-de-natal","bengala-doce","doce-tradicao","natal-silvestre","desejo-proibido","biscoitos-da-avo","bombons-de-chocolate"]},
  'wax-melts': {"nome":"Wax melts","preco":6.4,"aromas":["sunday-in-cashmere","coffee-first","caramel-and-chill","meet-me-in-dubai","you-had-me-at-pumpkin","wood-you","bonjour-paris","maca-e-canela","rolo-de-canela","pinheiros-de-natal","bengala-doce","doce-tradicao","natal-silvestre","desejo-proibido","biscoitos-da-avo","bombons-de-chocolate"]},
  'vela-coffee-first': {"nome":"Vela Coffee First","preco":13.5,"aroma":"coffee-first"},
  'bosque-encantado': {"nome":"Peças do Bosque Encantado","preco":2,"opcoes":[{"id":"peca","nome":"Peça","valores":[{"nome":"Mini abóbora","suplemento":0},{"nome":"Esquilo","suplemento":2},{"nome":"Pinha","suplemento":2.5},{"nome":"Bolota","suplemento":2.5}]}]},
  'kit-pinta-a-tua-abobora': {"nome":"Kit Pinta a tua Abóbora","preco":12.6,"personalizacao":{"rotulo":"As 4 cores que preferes","ajuda":"Por exemplo: rosa, creme, verde e dourado.","obrigatoria":false,"max":60}},
  'ambientadores-de-natal': {"nome":"Ambientadores de Natal","sobConsulta":true,"precoDesde":5.5},
  'anjinhos': {"nome":"Anjinhos com vela","preco":6.9},
  'presepio': {"nome":"Presépio","preco":4,"opcoes":[{"id":"caixa","nome":"Embalagem","valores":[{"nome":"Sem caixa","suplemento":0},{"nome":"Caixa de acrílico","suplemento":3}]}]},
  'carrossel': {"nome":"Carrossel de Natal","preco":12,"opcoes":[{"id":"caixa","nome":"Embalagem","valores":[{"nome":"Sem caixa","suplemento":0},{"nome":"Caixa de acrílico","suplemento":1.5}]}]},
  'vela-arvore-de-natal': {"nome":"Vela Árvore de Natal","preco":7},
  'casinhas-de-luz': {"nome":"Casinhas de luz","preco":4,"opcoes":[{"id":"casa","nome":"Casa","valores":[{"nome":"Casa pequena","suplemento":0},{"nome":"Casa pequena com caixa","suplemento":2.2},{"nome":"Casa grande","suplemento":2.5}]}]},
  'vela-boneco-de-neve': {"nome":"Vela Boneco de Neve","preco":4.9,"opcoes":[{"id":"caixa","nome":"Embalagem","valores":[{"nome":"Sem caixa","suplemento":0},{"nome":"Com caixa","suplemento":0.6}]}]},
  'vela-cervo': {"nome":"Vela Cervo","preco":3.3,"opcoes":[{"id":"caixa","nome":"Embalagem","valores":[{"nome":"Sem caixa","suplemento":0},{"nome":"Com caixa","suplemento":0.45}]}]},
  'vela-boneco-de-gengibre': {"nome":"Vela Boneco de Gengibre","preco":3.3,"opcoes":[{"id":"caixa","nome":"Embalagem","valores":[{"nome":"Sem caixa","suplemento":0},{"nome":"Com caixa","suplemento":0.45}]}]},
  'vela-cidade-de-natal': {"nome":"Vela Cidade de Natal","preco":8.3,"opcoes":[{"id":"caixa","nome":"Embalagem","valores":[{"nome":"Sem caixa","suplemento":0},{"nome":"Com caixa","suplemento":0.9}]}]},
  'estrela-de-natal': {"nome":"Estrela de Natal","preco":8.3},
  'vela-pai-natal-sentado': {"nome":"Vela Pai Natal sentado","preco":6.15},
  'pendente-feliz-natal': {"nome":"Pendente perfumado Feliz Natal","preco":3,"personalizacao":{"rotulo":"Cor da fita","ajuda":"Por exemplo: azul, vermelha, cor de pêssego.","obrigatoria":false,"max":40}},
  'pendente-com-asas': {"nome":"Pendente com asas","preco":2},
  'pendente-obrigada': {"nome":"Pendente «Feliz Natal, querida…»","preco":2.5,"opcoes":[{"id":"para","nome":"Para","valores":[{"nome":"Professora","suplemento":0},{"nome":"Educadora","suplemento":0},{"nome":"Auxiliar","suplemento":0}]}]},
};
const AROMAS_2026 = [{"id":"sunday-in-cashmere","nome":"Sunday in Cashmere"},{"id":"coffee-first","nome":"Coffee First"},{"id":"caramel-and-chill","nome":"Caramel & Chill"},{"id":"meet-me-in-dubai","nome":"Meet Me in Dubai"},{"id":"you-had-me-at-pumpkin","nome":"You Had Me at Pumpkin"},{"id":"wood-you","nome":"Wood You?"},{"id":"bonjour-paris","nome":"Bonjour Paris"},{"id":"maca-e-canela","nome":"Maçã & Canela"},{"id":"rolo-de-canela","nome":"Rolo de Canela"},{"id":"pinheiros-de-natal","nome":"Pinheiros de Natal"},{"id":"bengala-doce","nome":"Bengala Doce"},{"id":"doce-tradicao","nome":"Doce Tradição"},{"id":"natal-silvestre","nome":"Natal Silvestre"},{"id":"desejo-proibido","nome":"Desejo Proibido"},{"id":"biscoitos-da-avo","nome":"Biscoitos da Avó"},{"id":"bombons-de-chocolate","nome":"Bombons de Chocolate"}];
const LOJA_2026 = {"entrega":{"prazo":"até 5 dias úteis","gratisAPartirDe":null,"zonas":[{"id":"continente","nome":"Portugal continental","portes":4.9},{"id":"ilhas","nome":"Açores e Madeira","portes":7.9},{"id":"mao","nome":"Entrega em mão em Oliveira de Azeméis","portes":0}],"porConfirmar":true}};
const preco = (slug, escolha = {}, aromas = AROMAS_2026) => R.conferirEscolha(PRECARIO[slug], escolha, aromas);
conferir(preco('queimador-pai-natal').unitario === 1200, 'queimador 12 €');
conferir(preco('queimador-pai-natal', { opcoes: { levar: 1 }, aroma: 'rolo-de-canela' }).unitario === 1500, 'queimador + snapbar 15 €');
conferir(preco('queimador-pai-natal', { opcoes: { levar: 2 }, aroma: 'rolo-de-canela' }).unitario === 1740, 'queimador + wax melts 17,40 €');
conferir(preco('queimador-casa-do-bosque', { opcoes: { levar: 1 }, aroma: 'wood-you' }).unitario === 2050, 'Casa do Bosque + snapbar 20,50 €');
conferir(preco('queimador-casa-do-bosque', { opcoes: { levar: 2 }, aroma: 'wood-you' }).unitario === 2290, 'Casa do Bosque + wax melts 22,90 €');
conferir(preco('queimador-rena', { opcoes: { levar: 1 }, aroma: 'bengala-doce' }).unitario === 1200, 'Conjunto Rena 12 €');
conferir(preco('snapbar', { aroma: 'coffee-first' }).unitario === 400, 'snapbar 4 €');
conferir(preco('wax-melts', { aroma: 'coffee-first' }).unitario === 640, 'wax melts 6,40 €');
conferir(preco('vela-coffee-first').unitario === 1350, 'vela 13,50 €');
conferir(preco('bosque-encantado', { opcoes: { peca: 1 } }).unitario === 400, 'esquilo 4 €');
conferir(preco('bosque-encantado', { opcoes: { peca: 2 } }).unitario === 450, 'pinha 4,50 €');
conferir(preco('kit-pinta-a-tua-abobora').unitario === 1260, 'kit abóbora 12,60 €');
conferir(preco('anjinhos').unitario === 690, 'anjinhos com vela 6,90 €');
conferir(preco('presepio').unitario === 400 && preco('presepio', { opcoes: { caixa: 1 } }).unitario === 700, 'presépio 4,00 / acrílico 7,00 €');
conferir(preco('carrossel').unitario === 1200 && preco('carrossel', { opcoes: { caixa: 1 } }).unitario === 1350, 'carrossel 12,00 / acrílico 13,50 €');
conferir(preco('vela-arvore-de-natal').unitario === 700, 'árvore grande 7,00 €');
conferir([0, 1, 2].map((i) => preco('casinhas-de-luz', { opcoes: { casa: i } }).unitario).join() === '400,620,650', 'casinhas 4,00 / 6,20 / 6,50 €');
conferir(preco('vela-boneco-de-neve').unitario === 490 && preco('vela-boneco-de-neve', { opcoes: { caixa: 1 } }).unitario === 550, 'boneco de neve 4,90 / 5,50 €');
conferir(preco('vela-cervo', { opcoes: { caixa: 1 } }).unitario === 375 && preco('vela-boneco-de-gengibre').unitario === 330, 'cervo e gengibre 3,30 / 3,75 €');
conferir(preco('vela-cidade-de-natal').unitario === 830 && preco('vela-cidade-de-natal', { opcoes: { caixa: 1 } }).unitario === 920, 'Cidade de Natal 8,30 / 9,20 €');
conferir(preco('estrela-de-natal').unitario === 830, 'estrela 8,30 €');
conferir(preco('vela-pai-natal-sentado').unitario === 615, 'Pai Natal sentado 6,15 €');
conferir(preco('pendente-feliz-natal').unitario === 300 && preco('pendente-com-asas').unitario === 200 && preco('pendente-obrigada', { opcoes: { para: 2 } }).unitario === 250, 'pendentes 3,00 / 2,00 / 2,50 €');
conferir(R.precoBase(PRECARIO['queimador-pai-natal']).base === 1200 && R.precoBase(PRECARIO['queimador-pai-natal']).desde, 'queimador «desde 12 €»');

// 3. As regras recusam o que a página não deixa fazer
conferir(!preco('queimador-pai-natal', { opcoes: { levar: 1 } }).ok, 'snapbar sem aroma é recusado');
conferir(!preco('queimador-pai-natal', { opcoes: { levar: 9 } }).ok, 'opção que não existe é recusada');
conferir(!preco('snapbar', { aroma: 'nao-existe' }).ok, 'aroma que não existe é recusado');
conferir(!preco('ambientadores-de-natal').ok, 'peça sob consulta não se compra');
conferir(R.linhaDoCarrinho(PRECARIO['vela-coffee-first'], { qtd: 0 }, AROMAS_2026).ok === false, 'quantidade 0 recusada');
conferir(R.linhaDoCarrinho(PRECARIO['vela-coffee-first'], { qtd: 51 }, AROMAS_2026).ok === false, 'quantidade 51 recusada');
conferir(R.linhaDoCarrinho(PRECARIO['vela-coffee-first'], { qtd: 2 }, AROMAS_2026).total === 2700, 'duas velas 27 €');

// 4. Os portes: 4,90 € no continente, 7,90 € nas ilhas, sem portes em mão
conferir(R.portesDe(LOJA_2026, 'mao', 5000) === 0, 'entrega em mão sem portes');
conferir(R.portesDe(LOJA_2026, 'continente', 1000) === 490, 'portes do continente 4,90 €');
conferir(R.portesDe(LOJA_2026, 'ilhas', 1000) === 790, 'portes das ilhas 7,90 €');
const comGratis = { entrega: { ...LOJA_2026.entrega, gratisAPartirDe: 40 } };
conferir(R.portesDe(comGratis, 'continente', 4000) === 0 && R.portesDe(comGratis, 'continente', 3999) === 490, 'portes grátis a partir de 40 €');

// 5. Um aroma esgotado («disponivel: false») sai das escolhas sem se apagar
const esgotado = AROMAS_2026.map((a) => (a.id === 'coffee-first' ? { ...a, disponivel: false } : a));
conferir(!preco('snapbar', { aroma: 'coffee-first' }, esgotado).ok, 'aroma esgotado é recusado');
conferir(preco('snapbar', { aroma: 'sunday-in-cashmere' }, esgotado).ok, 'os outros aromas continuam');
conferir(preco('vela-coffee-first', {}, esgotado).unitario === 1350, 'a vela de aroma fixo continua à venda');
conferir(R.disponivel({ id: 'x' }) && !R.disponivel({ id: 'x', disponivel: false }) && !R.disponivel(null), 'disponível');

// 6. O que o painel pode estragar: o gerador pára (bloqueia), esconde o produto (neutraliza) ou só avisa (os problemas
//    que o conteúdo de hoje já tem não contam). Os produtos mudados são três de ensaio, juntos à cópia: os da Cristiana
//    podem sair do site, ou deixar de ter opções ou aromas, e isso não pára nada.
const tem = (lista, classe, chave) => lista.some((p) => p.classe === classe && p.chave === chave);
const A0 = catalogo.aromas[0].id;
const C0 = catalogo.categorias[0].id;
const COL0 = catalogo.colecoes[0].id;
const O0 = catalogo.ocasioes[0].id;
const umaFoto = Object.keys(fotos).find((f) => ficheiros.fotos.includes(f));
const comOpcoes = 'produto-de-ensaio';
const comAromas = 'wax-de-ensaio';
const seWax = 'queimador-de-ensaio';
const deEnsaio = (slug, resto) => ({ slug, nome: 'De ensaio', categoria: C0, preco: 12.5, frase: 'Uma frase.', fotos: [umaFoto], ordem: 1, publicado: true, ...resto });
const osAromas = catalogo.aromas.map((a) => a.id);
const ENSAIO = {
  [comOpcoes]: deEnsaio(comOpcoes, { opcoes: [{ id: 'caixa', nome: 'Embalagem', valores: [{ nome: 'Sem caixa', suplemento: 0 }, { nome: 'Com caixa', suplemento: 1.5 }] }] }),
  [comAromas]: deEnsaio(comAromas, { aromas: osAromas }),
  [seWax]: deEnsaio(seWax, { aromas: osAromas, opcoes: [{ id: 'levar', nome: 'Levar com', valores: [{ nome: 'Só o queimador', suplemento: 0 }, { nome: 'Snapbar 35 g', suplemento: 3, aroma: true }] }] }),
};
const comEnsaio = { ...conteudo, produtos: { ...produtos, ...ENSAIO } };
const com = (mudar, comFicheiros = false) => { const c = structuredClone(comEnsaio); mudar(c); return R.problemas(comFicheiros ? { ...c, ficheiros } : c); };
const dosDeEnsaio = (lista) => lista.filter((p) => !p.chave.startsWith('produto:') || Object.keys(ENSAIO).some((s) => p.chave.startsWith(`produto:${s}:`)));
conferir(R.modoDoAroma(ENSAIO[comAromas]) === 'sempre' && R.modoDoAroma(ENSAIO[seWax]) === 'se-wax'
  && !com((c) => { for (const a of c.catalogo.aromas) a.disponivel = true; }, true).some((p) => Object.keys(ENSAIO).some((s) => p.chave.startsWith(`produto:${s}:`))), 'os três produtos de ensaio passam as regras');
conferir(tem(com((c) => { c.loja.whatsapp = '+351 912'; }), 'bloqueia', 'loja:whatsapp'), 'WhatsApp que não é número: bloqueia');
conferir(tem(com((c) => { c.loja.instagram = 'c candles'; }), 'bloqueia', 'loja:instagram'), 'Instagram com espaços: bloqueia');
conferir(tem(com((c) => { c.loja.entrega.prazo = ' '; }), 'bloqueia', 'loja:entrega:prazo'), 'sem prazo: bloqueia');
conferir(tem(com((c) => { c.loja.entrega.zonas[0].portes = null; }), 'bloqueia', `loja:entrega:${loja.entrega.zonas[0].id}`), 'sem os portes do continente: bloqueia');
conferir(tem(com((c) => { c.loja.entrega.gratisAPartirDe = 0; }), 'bloqueia', 'loja:entrega:gratis'), 'portes grátis a partir de 0: bloqueia');
conferir(tem(com((c) => { c.loja.pagamentos.meios = []; }), 'bloqueia', 'loja:pagamentos'), 'sem meios de pagamento: bloqueia');
conferir(tem(com((c) => { c.loja.empresa = { ...c.loja.empresa, email: 'nao é email' }; }), 'bloqueia', 'loja:empresa:email'), 'email que não é email: bloqueia');
conferir(tem(com((c) => { c.catalogo.categorias[0].foto = 'nao-existe'; }), 'bloqueia', `categoria:${C0}:foto`), 'categoria sem fotografia: bloqueia');
conferir(tem(com((c) => { c.catalogo.categorias[0].nome = ''; }), 'bloqueia', `categoria:${C0}:nome`), 'categoria sem nome: bloqueia');
conferir(tem(com((c) => { c.catalogo.colecoes[0].fotos = []; }), 'bloqueia', `colecao:${COL0}:fotos`), 'coleção sem fotografias: bloqueia');
conferir(tem(com((c) => { c.catalogo.colecoes[0].etiqueta = ''; }), 'bloqueia', `colecao:${COL0}:etiqueta`), 'coleção sem etiqueta: bloqueia');
conferir(tem(com((c) => { c.catalogo.ocasioes[0].fotos = ['nao-existe']; }), 'bloqueia', `ocasiao:${O0}:fotos`), 'ocasião com fotografia que não existe: bloqueia');
conferir(tem(com((c) => { c.catalogo.aromas[0].cor = 'red;background:url(x)'; }), 'bloqueia', `aroma:${A0}:cor`), 'cor de aroma que não é #RRGGBB: bloqueia');
conferir(tem(com((c) => { c.catalogo.aromas[0].colecao = 'primavera'; }), 'bloqueia', `aroma:${A0}:colecao`), 'aroma fora das coleções: bloqueia');
conferir(tem(com((c) => { delete c.catalogo.aromas[0].piramide; c.catalogo.aromas[0].notas = []; }), 'bloqueia', `aroma:${A0}:notas`), 'aroma sem notas: bloqueia');
conferir(tem(com((c) => { c.catalogo.aromas[0].piramide = { saida: ['a'], coracao: [], fundo: ['c'] }; }), 'bloqueia', `aroma:${A0}:notas`), 'pirâmide sem coração: bloqueia');
conferir(tem(com((c) => { c.catalogo.aromas[0].foto = 'nao-existe'; }), 'bloqueia', `aroma:${A0}:foto`), 'aroma com fotografia que não existe: bloqueia');
conferir(tem(com((c) => { c.catalogo.aromas.push({ ...c.catalogo.aromas[0] }); }), 'bloqueia', `aroma:${A0}:repetido`), 'aroma repetido: bloqueia');
conferir(tem(com((c) => { c.catalogo.aromas.push({ id: 'Novo Aroma', nome: 'x' }); }), 'bloqueia', 'aroma:id'), 'aroma sem identificador: bloqueia');
conferir(tem(com((c) => { c.produtos[comOpcoes].opcoes[0].id = 'x" onmouseover="y'; }), 'bloqueia', `produto:${comOpcoes}:opcao`), 'opção com identificador estranho: bloqueia');
conferir(tem(com((c) => { c.produtos[comOpcoes].opcoes.push({ ...c.produtos[comOpcoes].opcoes[0] }); }), 'bloqueia', `produto:${comOpcoes}:opcao`), 'opção repetida: bloqueia');
conferir(tem(com((c) => { c.produtos[comOpcoes].opcoes[0].valores[0].foto = 'nao-esta-na-galeria'; }), 'avisa', `produto:${comOpcoes}:opcao-foto`), 'escolha com fotografia fora da galeria: avisa');
conferir(tem(com((c) => { c.produtos[comOpcoes].preco = 0; }), 'neutraliza', `produto:${comOpcoes}:preco`), 'preço 0: esconde o produto');
conferir(tem(com((c) => { Object.assign(c.produtos[comOpcoes], { sobConsulta: true, precoDesde: 'muito' }); }), 'neutraliza', `produto:${comOpcoes}:precoDesde`), '«desde» que não é preço: esconde o produto');
conferir(!com((c) => { Object.assign(c.produtos[comOpcoes], { sobConsulta: true, precoDesde: 12.5 }); }).some((p) => p.chave.startsWith(`produto:${comOpcoes}:`)), 'sob consulta, desde 12,50 €: aceite');
conferir(tem(com((c) => { c.produtos[comOpcoes].detalhes = 'texto solto'; }), 'neutraliza', `produto:${comOpcoes}:detalhes`), 'detalhes que não são lista: esconde o produto');
conferir(tem(com((c) => { c.produtos[comOpcoes].fotos = []; }), 'neutraliza', `produto:${comOpcoes}:fotos`), 'produto sem fotografias: escondido');
conferir(tem(com((c) => { c.produtos[comAromas].aromas = ['nao-existe']; }), 'neutraliza', `produto:${comAromas}:aroma`), 'aroma que não existe: esconde o produto');
const semAromas = (c, slug) => { for (const a of c.catalogo.aromas) if (c.produtos[slug].aromas.includes(a.id)) a.disponivel = false; };
conferir(tem(com((c) => semAromas(c, comAromas)), 'neutraliza', `produto:${comAromas}:aromas`), 'sem nenhum aroma disponível: esconde o produto');
conferir(tem(com((c) => semAromas(c, seWax)), 'avisa', `produto:${seWax}:aromas`), 'queimador sem aromas disponíveis: só avisa');
conferir(!dosDeEnsaio(com((c) => { for (const a of c.catalogo.aromas) a.disponivel = a.id !== A0; })).some((p) => p.classe !== 'avisa'), 'um aroma esgotado não pára nada');
conferir(com((c) => { c.produtos[comOpcoes].publicado = false; }).every((p) => !p.chave.startsWith(`produto:${comOpcoes}:`)), 'um produto fora do site não é problema');

// 7. Os ficheiros (o que há em media/fotos/): uma fotografia sem ficheiro esconde o produto; uma sem descrição bloqueia
const semFicheiro = R.problemas({ ...comEnsaio, ficheiros: { fotos: ficheiros.fotos.filter((f) => f !== umaFoto) } });
conferir(semFicheiro.some((p) => p.classe === 'neutraliza' && p.chave === `produto:${comOpcoes}:foto`), 'uma fotografia sem ficheiro esconde o produto');
conferir(R.problemas({ ...conteudo, ficheiros: { fotos: [...ficheiros.fotos, 'sem-descricao'] } }).some((p) => p.chave === 'foto:sem-descricao:alt' && p.classe === 'bloqueia'), 'uma fotografia sem descrição bloqueia (como o imagens.py)');
for (const p of Object.values(produtos).filter(R.noSite)) for (const f of p.fotos || []) conferir(Boolean(fotos[f]?.alt), `${p.slug}: a fotografia ${f} tem descrição`);

// 8. O ecrã do painel de cada problema, e o que a lei pede em produção
conferir(Object.values(R.ECRAS).every(Boolean) && R.ecraDe('produto:x:preco') === 'Produtos' && R.ecraDe('aroma:x:cor') === 'Aromas'
  && R.ecraDe('colecao:x:fotos') === 'Categorias e coleções' && R.ecraDe('loja:whatsapp') === 'Dados da loja' && R.ecraDe('nada') === '', 'o ecrã de cada problema');
conferir(R.problemas({ ...conteudo, ficheiros }).every((p) => p.ecra), 'cada problema diz o ecrã');
{
  // Com dados de faz-de-conta, nunca os de hoje: a Cristiana preenche os dados legais e confirma os portes no painel,
  // e isso não pode parar a publicação.
  const pronta = { ...loja, entrega: { ...loja.entrega, porConfirmar: false }, empresa: { ...loja.empresa, nome: 'A', nif: '1', morada: 'M', email: 'e@x.pt' } };
  const porConfirmar = { ...pronta, entrega: { ...pronta.entrega, porConfirmar: true } };
  const semNif = { ...pronta, empresa: { ...pronta.empresa, nif: null } };
  const chaves = (l) => R.problemasDeProducao(l).map((p) => p.chave).sort().join();
  conferir(chaves(pronta) === '' && chaves(porConfirmar) === 'loja:entrega:porConfirmar' && chaves(semNif) === 'loja:legal'
    && [porConfirmar, semNif, loja].every((l) => R.problemasDeProducao(l).every((p) => p.classe === 'bloqueia' && p.ecra === 'Dados da loja')),
    'em produção: os dados legais e os portes confirmados param a publicação');
}

// 9. Nada de alegações que se têm de provar, nem de frases proibidas, nos textos do conteúdo: cada uma diz o ecrã onde se
//    corrige e a palavra que sai. Um produto fora do site não conta.
const PROIBIDAS = [
  [/ecol[óo]gic\p{L}*|sustent[áa]ve\p{L}*|biodegrad\p{L}*|eco-?friendly/iu, 'que é uma alegação que se tem de provar: tira-a do texto.'],
  [/obrigação de pagar/iu, 'que não se pode dizer aqui: tira-o do texto.'],
];
const dosTextos = [];
const procurar = (onde, obj) => { const t = JSON.stringify(obj); for (const [re, porque] of PROIBIDAS) { const m = re.exec(t); if (m) dosTextos.push(`${onde} diz «${m[0]}», ${porque}`); } };
procurar('Dados da loja: um texto', loja);
for (const c of catalogo.categorias) procurar(`Categorias e coleções: a categoria «${c.nome}»`, c);
for (const c of catalogo.colecoes) procurar(`Categorias e coleções: a coleção «${c.nome}»`, c);
for (const a of catalogo.aromas) procurar(`Aromas: o aroma «${a.nome}»`, a);
for (const o of catalogo.ocasioes) procurar(`Ocasiões: «${o.nome}»`, o);
for (const p of Object.values(produtos).filter(R.noSite)) procurar(`Produtos: «${p.nome}»`, p);
for (const t of dosTextos) conferir(false, t);
conferir(PROIBIDAS[0][0].test('Cera ecológica') && PROIBIDAS[0][0].test('sustentável') && !PROIBIDAS[0][0].test('Feito à mão') && PROIBIDAS[1][0].test('com obrigação de pagar'), 'as palavras procuradas');
conferir(!R.problemas.toString().includes('eco-friendly'), 'sem alegações ecológicas nas regras');

// 10. O que a lei pede antes da compra (27 dez 2026): quem faz cada peça, os avisos do que leva chama ou cera, e nada prometido
//     que ninguém faz (emails que não saem, portes que a loja não confirmou, poupanças, queimadores «feitos à mão»).
{
  const { avisoDaPeca, quemFaz, paginasDeTexto, portesDesde } = await import('../src/textos.mjs');
  const { FOTOS } = await import('../src/util.mjs');
  for (const n of Object.keys(fotos)) FOTOS[n] = { larguras: [1], formatos: ['webp'], resumo: 'x', largura: 1, altura: 1, jpg: 1, alt: '', foco: '50% 50%' }; // só os textos contam aqui
  for (const p of Object.values(produtos).filter(R.noSite)) {
    const q = quemFaz(p, loja);
    conferir(/^(Feito|Vendido) por$/.test(q.rotulo) && /^C(&#39;|')Candles · /.test(q.html), `${p.slug}: a ficha diz quem faz ou vende a peça (${q.html})`);
    if (p.categoria !== 'decoracao') conferir(/(chama|vela acesa)/.test(avisoDaPeca(p)) && avisoDaPeca(p).includes('não se come'), `${p.slug}: os avisos da chama e da cera`);
  }
  const { precoPorQuilo } = await import('../src/paginas.mjs');
  for (const p of Object.values(produtos).filter((x) => R.noSite(x) && x.categoria === 'wax-melts')) conferir(/^[\d.\s]+,\d\d\s€\/kg$/.test(precoPorQuilo(p)), `${p.slug}: a cera que se vende ao peso diz o preço por quilo (${precoPorQuilo(p)})`);
  conferir(precoPorQuilo({ categoria: 'velas', peso: '180 g', preco: 13.5 }) === '' && /^64,00\s€\/kg$/.test(precoPorQuilo({ categoria: 'wax-melts', peso: '100 g', preco: 6.4 })), 'o preço por quilo é só da cera ao peso');
  const peca = (frase, categoria = 'decoracao') => avisoDaPeca({ nome: 'Peça', frase, categoria });
  conferir(peca('com espaço para as velinhas') && peca('ou em vela para acender') && peca('põe uma luz lá dentro') && peca('ganha vida quando acesa'), 'uma peça de decoração com vela ou luz leva o aviso');
  conferir(peca('Fica lindo na árvore') === '' && peca('Também há em conjunto com uma vela') === '', 'uma peça sem chama não leva aviso');
  conferir(quemFaz({ categoria: 'velas' }, { nome: 'X', empresa: { morada: 'Rua A', email: 'a@b.pt' } }).html.includes('Rua A') , 'com a morada e o email, a ficha usa-os');
  conferir(portesDesde({ ...loja.entrega, porConfirmar: true }) === '' && portesDesde(LOJA_2026.entrega) === '' && portesDesde({ ...LOJA_2026.entrega, porConfirmar: false }).startsWith('4,90'), 'portes por confirmar: nenhum valor');
  const textos = (l) => Object.fromEntries(paginasDeTexto(l).map((p) => [p.caminho, p.corpo.replace(/<[^>]+>/g, '')]));
  const t = textos({ ...loja, entrega: { ...LOJA_2026.entrega, porConfirmar: true } });
  conferir(!/em anexo|aviso de receção por email/.test(t['/termos/']) && t['/termos/'].includes('ficam na conversa do WhatsApp'), '/termos/: só promete o que se faz');
  conferir(!/\d,\d\d €/.test(t['/envios-e-devolucoes/']) && !/exemplo/.test(t['/envios-e-devolucoes/']), '/envios-e-devolucoes/: sem valores por confirmar');
  conferir(t['/termos/'].includes('no máximo em 30 dias') && !t['/termos/'].includes('incluem IVA'), '/termos/: a data-limite da entrega e os impostos');
  conferir(['transportadora que faz a entrega', 'Autoridade Tributária', 'R-Digital'].every((n) => t['/privacidade/'].includes(n)), '/privacidade/: diz a quem se dão os dados');
  const completa = textos({ ...loja, empresa: { ...loja.empresa, nome: 'Ana', nif: '1', morada: 'Rua A, 1', email: 'a@gmail.com' }, entrega: { ...LOJA_2026.entrega, porConfirmar: false } });
  conferir(completa['/envios-e-devolucoes/'].includes('Para Ana, Rua A, 1, a@gmail.com') && completa['/envios-e-devolucoes/'].includes('4,90') && completa['/privacidade/'].includes('Google'), 'com os dados da loja, o formulário vai preenchido e os portes aparecem');
  const fonte = ['paginas', 'layout', 'seo'].map((f) => readFileSync(`${RAIZ}src/${f}.mjs`, 'utf8')).join('\n');
  conferir(!/poupas/.test(fonte), 'sem comparar o conjunto com a soma das peças');
  conferir(!/ueimadores[^.'`]{0,60}feitos à mão/.test(fonte), 'os queimadores não se dizem feitos à mão');
  conferir(/Condições: \$\{new URL\(/.test(readFileSync(`${RAIZ}assets/js/site.js`, 'utf8')), 'a mensagem do WhatsApp leva a ligação para as condições');
}

console.log(`${ok} testes certos${falhas.length ? `, ${falhas.length} falhas:\n - ` + falhas.join('\n - ') : ''}`);
// As anotações (no GitHub Actions): os problemas do conteúdo com a frase das regras (o ecrã antes de «: »), como as do
// gerador; o resto, com «(Não se corrige no painel.)».
if (falhas.length && process.env.GITHUB_ACTIONS === 'true') {
  const dados = (t) => String(t).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const propriedade = (t) => dados(t).replace(/:/g, '%3A').replace(/,/g, '%2C');
  const anotar = (t) => { const m = /^([^:]{3,80}?): (.+)$/s.exec(String(t)); console.log(m ? `::error title=${propriedade(m[1])}::${dados(m[2])}` : `::error::${dados(t)}`); };
  const doConteudoSo = [...new Map(doConteudo.map((p) => [p.chave, p])).values()];
  for (const p of doConteudoSo.slice(0, 10)) anotar(p.mensagem);
  for (const t of dosTextos.slice(0, Math.max(0, 10 - doConteudoSo.length))) anotar(t);
  const outras = falhas.filter((f) => !/^problemas (no conteúdo|com os ficheiros): /.test(f) && !dosTextos.includes(f));
  for (const f of outras.slice(0, Math.max(0, 10 - doConteudoSo.length - dosTextos.length))) anotar(`${f} (Não se corrige no painel.)`);
}
process.exit(falhas.length ? 1 : 0);
