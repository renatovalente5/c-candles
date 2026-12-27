// Contactos e páginas legais. Os dados da empresa e os portes vêm de content/loja.json (o que ainda não foi
// dito aparece «[por confirmar: …]» na pré-visualização); os textos da lei vêm da legal-comum.
// Regras da casa: a identificação NÃO vai no rodapé (vai aqui: Contactos, Termos, Privacidade); o
// Livro de Reclamações só no rodapé, discreto; o WhatsApp só como ligação, sem o número.
import {
  COMO_SE_FAZ_A_ENCOMENDA, LIVRE_RESOLUCAO, SEM_LIVRE_RESOLUCAO_PERSONALIZADO, FORMULARIO_LIVRE_RESOLUCAO, formularioLivreResolucao,
  textoGarantia, ralHtml, centrosPorConcelho, destinatariosHtml, direitosHtml, avisoDe, correioDe,
} from '../legal-comum/index.mjs';
import { url, esc, euro, icone, porConfirmar, whatsapp, foto, enumerar } from './util.mjs';
import { DESTINOS } from './seo.mjs';
import { ldMigalhas } from './seo.mjs';

// ── O que a lei pede na ficha de cada peça (27 dez 2026) ──
/** Quem faz a peça, com a morada e o email (enquanto não os há, a terra e a página dos contactos). Os queimadores são loiça
    que a loja escolhe e vende: «Vendido por», até a Cristiana dizer quem os faz. */
export function quemFaz(p, loja) {
  const e = loja.empresa || {};
  return {
    rotulo: p.categoria === 'queimadores' ? 'Vendido por' : 'Feito por',
    html: [esc(loja.nome), esc(e.morada?.trim() || loja.localidade), e.email ? `<a href="mailto:${esc(e.email)}">${esc(e.email)}</a>` : `<a href="${url('/contactos/')}">Contactos</a>`].join(' · '),
  };
}
/** Os avisos de segurança de uma peça ('' se não leva chama nem cera): as três categorias que ardem ou derretem e, na
    decoração, as peças que o seu próprio texto diz que levam vela ou luz. */
export function avisoDaPeca(p) {
  const deCera = ['wax-melts', 'velas'].includes(p.categoria);
  if (p.categoria === 'queimadores') return avisoDe(['chama', 'cera-que-parece-comida'], { extra: 'Não mexer no queimador enquanto a cera estiver quente.' });
  if (p.categoria === 'wax-melts') return avisoDe(['cera-que-parece-comida', 'chama'], { extra: 'Não mexer no queimador enquanto a cera estiver quente.' }).replace('Leva chama e fica quente.', 'O queimador leva chama e fica quente.');
  if (deCera) return avisoDe(['vela', 'cera-que-parece-comida']);
  const t = [p.nome, p.frase, ...(p.detalhes || [])].join(' ');
  return /velinha|em vela|com vela|\bluz\b|aces[ao]\b|acender/i.test(t) ? avisoDe('vela') : '';
}
/** Os portes que a ficha e o carrinho anunciam: nenhum valor enquanto a loja não os confirmar. */
export const portesDesde = (ent) => (ent.porConfirmar ? '' : euro(Math.min(...ent.zonas.filter((z) => z.portes > 0).map((z) => z.portes))));

// Os centros de arbitragem: os do concelho da loja (a localidade do painel, onde se escreve o que se quiser: «Oliveira de Azeméis,
// Aveiro» também serve). Se não se reconhece nenhum concelho no que lá está, vai a lista dos centros de todo o país.
const centros = (localidade) => {
  const concelho = [localidade, ...String(localidade ?? '').split(/[,;()/–—-]/)].find((x) => centrosPorConcelho(String(x ?? '').trim()).length);
  return concelho === undefined ? ralHtml({ ambito: 'nacional' }) : ralHtml({ ambito: 'local', concelhos: [concelho.trim()] });
};
const valor = (v, falta) => (typeof v === 'string' && v.trim() ? esc(v.trim()) : porConfirmar(falta));
const identificacao = (e) => `<ul class="identificacao">
  <li><span>Nome</span> ${valor(e.nome, 'nome ou firma')}</li>
  <li><span>NIF</span> ${valor(e.nif, 'NIF')}</li>
  <li><span>Morada</span> ${valor(e.morada, 'morada')}</li>
  <li><span>Email</span> ${e.email ? `<a href="mailto:${esc(e.email)}">${esc(e.email)}</a>` : porConfirmar('email')}</li>
</ul>`;

function texto(caminho, titulo, frase, html, descricao, { indexar = true } = {}) {
  return {
    caminho, titulo, descricao: descricao || frase, indexar,
    corpo: `<section class="pagina-topo"><div class="contentor"><h1>${esc(titulo)}</h1>${frase ? `<p class="pagina-topo__frase">${frase}</p>` : ''}</div></section>
<section class="seccao seccao--primeira"><div class="contentor texto-largo"><div class="texto">${html}</div></div></section>`,
  };
}

export function paginasDeTexto(loja) {
  const e = loja.empresa;
  const ent = loja.entrega;
  const meios = loja.pagamentos.meios;
  const meiosTexto = esc(enumerar(meios));
  const portes = ent.zonas.map((z) => `<li>${esc(z.nome)}: ${z.portes === 0 ? 'sem portes' : ent.porConfirmar || typeof z.portes !== 'number' ? 'confirmamos-te o valor antes de pagares' : euro(z.portes)}</li>`).join('');
  const osPortes = ent.porConfirmar ? 'Dizemos-te os portes e o total pelo WhatsApp, e só pagas depois de confirmares.' : 'Os portes aparecem no resumo, antes de enviares a encomenda.';
  const formulario = e.nome && e.morada && e.email ? formularioLivreResolucao({ nome: e.nome, morada: e.morada, email: e.email }) : FORMULARIO_LIVRE_RESOLUCAO;
  // O «Finalizar» manda a encomenda pelo WhatsApp: fica feita quando o cliente confirma o resumo da loja
  const comoSeFaz = COMO_SE_FAZ_A_ENCOMENDA({ canal: 'whatsapp', pagamentos: [enumerar(meios)], linguas: ['português'], urlTermos: url('/termos/'), arquivo: 'o tempo que a lei obriga' });

  const contactos = {
    caminho: '/contactos/', titulo: DESTINOS.contactos.titulo, descricao: DESTINOS.contactos.descricao,
    ld: [ldMigalhas([['Início', '/'], ['Contactos', '/contactos/']])],
    corpo: `<section class="pagina-topo pagina-topo--duas"><div class="contentor pagina-topo__grelha">
  <div>
    <h1>Contactos</h1>
    <p class="pagina-topo__frase">Respondemos por WhatsApp e no Instagram. Para lembranças, diz-nos a ocasião, a data e quantas precisas.</p>
    <div class="cartoes-contacto">
      <a class="cartao-contacto" href="${whatsapp(loja.whatsapp, 'Olá! ')}" rel="noopener"><span class="cartao-contacto__icone">${icone('whatsapp')}</span><span><strong>WhatsApp</strong>Enviar uma mensagem</span>${icone('seta', 'icone icone--p')}</a>
      <a class="cartao-contacto" href="https://www.instagram.com/${loja.instagram}/" rel="noopener"><span class="cartao-contacto__icone">${icone('instagram')}</span><span><strong>Instagram</strong>@${esc(loja.instagram)}</span>${icone('seta', 'icone icone--p')}</a>
      <div class="cartao-contacto"><span class="cartao-contacto__icone">${icone('local')}</span><span><strong>Oliveira de Azeméis</strong>Entregas em mão e o Street Market, a cada quinze dias</span></div>
    </div>
  </div>
  <div class="pagina-topo__foto">${foto('outono-casa-do-bosque', { sizes: '(max-width:900px) 92vw, 520px', prioridade: true })}</div>
</div></section>
<section class="seccao seccao--primeira"><div class="contentor texto-largo"><div class="texto"><h2>Quem vende</h2>${identificacao(e)}</div></div></section>`,
  };

  return [
    contactos,
    texto('/envios-e-devolucoes/', 'Envios e devoluções', `Enviamos para todo o país em ${esc(ent.prazo)}.`, `
<h2>Portes</h2>
<ul>${portes}</ul>
<p>${osPortes} Na entrega em mão combinamos o dia e o sítio por mensagem.</p>
<h2>Prazos</h2>
<p>As peças em stock seguem em ${esc(ent.prazo)}. As lembranças e as peças por encomenda têm o prazo que combinarmos contigo antes de pagares. Sem outra data combinada, entregamos no máximo em 30 dias.</p>
<h2>Devoluções</h2>
<p>${LIVRE_RESOLUCAO}</p>
<p>${SEM_LIVRE_RESOLUCAO_PERSONALIZADO}</p>
<h2>Se chegar partido ou diferente do que pediste</h2>
<p>Diz-nos logo, com uma fotografia, e resolvemos. ${textoGarantia({ feitoAMao: true })}</p>
<h2>Como pedir</h2>
<p>Por <a href="${whatsapp(loja.whatsapp)}" rel="noopener">WhatsApp</a>${e.email ? ',' : ' ou'} por <a href="https://ig.me/m/${loja.instagram}" rel="noopener">mensagem no Instagram</a>${e.email ? ` ou por email para <a href="mailto:${esc(e.email)}">${esc(e.email)}</a>` : ''}. Também podes usar este formulário:</p>
<pre>${esc(formulario)}</pre>`, 'Portes, prazos de envio e devoluções na C’Candles: 14 dias para desistir das peças sem personalização.', { indexar: false }),

    texto('/termos/', 'Termos e condições', 'As condições das compras na loja online da C’Candles.', `
<h2>1. Quem vende</h2>
${identificacao(e)}
<h2>2. Como se faz a encomenda</h2>
${comoSeFaz}
<h2>3. Preços e pagamento</h2>
<p>Os preços são finais, com os impostos incluídos. O total, com os portes, vem no resumo que enviamos pelo WhatsApp antes de a encomenda ficar feita. Paga-se por ${meiosTexto}, depois de confirmada a encomenda.</p>
<h2>4. Peças personalizadas e por encomenda</h2>
<p>As lembranças e as peças personalizadas fazem-se depois de combinados o texto, as cores e o prazo. O texto é usado exatamente como foi escrito no pedido.</p>
<h2>5. Prazos e entrega</h2>
<p>As peças em stock seguem para todo o país em ${esc(ent.prazo)}. A entrega em mão em Oliveira de Azeméis não tem portes e combina-se por mensagem. Sem outra data combinada, entregamos no máximo em 30 dias.</p>
<h2>6. Direito de livre resolução</h2>
<p>${LIVRE_RESOLUCAO}</p>
<p>${SEM_LIVRE_RESOLUCAO_PERSONALIZADO}</p>
<h2>7. Garantia</h2>
<p>${textoGarantia({ feitoAMao: true })}</p>
<h2>8. Segurança das velas e dos wax melts</h2>
<p>Não deixes velas ou queimadores acesos sem vigilância, usa-os numa superfície estável e resistente ao calor, longe de crianças, animais e materiais inflamáveis. A cera perfumada não se come, mesmo quando parece um doce.</p>
<h2>9. Litígios e reclamações</h2>
${centros(loja.localidade)}
<p>Pode também usar o <a href="https://www.livroreclamacoes.pt/inicio" rel="noopener">Livro de Reclamações Eletrónico</a>.</p>`,
    'Termos e condições da loja online da C’Candles.', { indexar: false }),

    texto('/privacidade/', 'Política de privacidade', 'Que dados pedimos, para quê, e os teus direitos.', `
<h2>Quem trata os dados</h2>
${identificacao(e)}
<h2>Que dados e para quê</h2>
<ul>
  <li><strong>Encomendas:</strong> nome, email, telemóvel, NIF (se o deres), morada e o texto das peças personalizadas, para fazer, enviar e faturar a encomenda (execução do contrato e obrigações fiscais). Guardamos as encomendas o tempo que a lei obriga; as faturas, 10 anos.</li>
  <li><strong>Mensagens e pedidos de orçamento:</strong> o que nos escreves por WhatsApp, Instagram ou email, para responder. Guardamos estas mensagens enquanto fizerem falta para isso.</li>
  <li><strong>Carrinho:</strong> fica guardado só no teu browser (armazenamento local), para não o perderes entre páginas. Não usamos cookies.</li>
  <li><strong>Visitas:</strong> para saber quantas são, contamos as páginas vistas no próprio site, sem guardar nada no teu browser nem o endereço IP: só a página, de onde veio a visita (por exemplo, do Google) e o país (interesse legítimo).</li>
</ul>
<h2>A quem os damos</h2>
${destinatariosHtml({ alojamento: 'cloudflare', dns: 'cloudflare', email: correioDe(e.email), pagamentos: 'mbway-manual', whatsapp: true, instagram: true, entregas: 'transportadora', faturas: true, manutencao: { nome: 'R-Digital' } }, { formato: 'lista' })}
<h2>Os teus direitos</h2>
${e.email ? direitosHtml({ email: e.email }) : direitosHtml({ email: 'x@x.pt' }).replace('por email para <a href="mailto:x@x.pt">x@x.pt</a>', `por <a href="${whatsapp(loja.whatsapp)}" rel="noopener">WhatsApp</a>`)}`,
    'Política de privacidade da C’Candles.', { indexar: false }),
  ];
}
