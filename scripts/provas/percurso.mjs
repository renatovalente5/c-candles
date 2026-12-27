// O caminho de quem compra, no Chromium e no WebKit (telemóvel 390 e computador 1280).
//   node scripts/provas/percurso.mjs <url-base>      (ex.: http://127.0.0.1:8977, ou o endereço publicado)
//   (o Playwright: PLAYWRIGHT=/caminho/node_modules/playwright/index.mjs, ou um instalado com npm install --no-save playwright)
const { chromium, webkit } = await import(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.argv[2] || 'http://127.0.0.1:8977';
let ok = 0;
const falhas = [];
const conferir = (cond, msg) => { if (cond) ok++; else falhas.push(msg); };
for (const [nomeMotor, motor] of [['chromium', chromium], ['webkit', webkit]]) {
  for (const [w, h, mob] of [[390, 844, true], [1280, 860, false]]) {
    const tag = `${nomeMotor} ${w}`;
    const b = await motor.launch();
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: mob, isMobile: mob && nomeMotor === 'chromium', reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(e.message));
    const primeiraFoto = () => p.locator('.galeria__foto').first().locator('img').getAttribute('src');
    // 1. Queimador com snapbar: o aroma aparece, é obrigatório, o preço sobe para 15 €, a foto passa à snapbar do aroma
    await p.goto(BASE + '/produtos/queimador-pai-natal/', { waitUntil: 'networkidle' });
    conferir(await p.locator('[data-escolha-aroma]').isHidden(), `${tag}: aroma escondido com «Só o queimador»`);
    await p.locator('label.opcao', { hasText: 'Snapbar 35 g' }).click();
    conferir(await p.locator('[data-escolha-aroma]').isVisible(), `${tag}: aroma visível com snapbar`);
    conferir((await p.locator('[data-total]').textContent()).includes('15,00'), `${tag}: total 15,00 com snapbar`);
    await p.locator('[data-botao-comprar]').click();
    conferir(await p.locator('[data-erro-aroma]').isVisible(), `${tag}: erro sem aroma`);
    conferir(!(await p.locator('#gaveta').evaluate((g) => g.open)), `${tag}: gaveta fechada sem aroma`);
    await p.locator('label.opcao--aroma', { hasText: 'Rolo de Canela' }).click();
    conferir((await p.locator('[data-notas]').textContent()).includes('Canela'), `${tag}: notas do aroma`);
    conferir((await primeiraFoto()).includes('snap-rolo-de-canela'), `${tag}: a foto passa à snapbar Rolo de Canela (${await primeiraFoto()})`);
    await p.locator('label.opcao--aroma', { hasText: 'Desejo Proibido' }).click();
    conferir((await primeiraFoto()).includes('snap-desejo-proibido'), `${tag}: a foto muda para Desejo Proibido`);
    await p.locator('label.opcao--aroma', { hasText: 'Rolo de Canela' }).click();
    await p.locator('[data-mais]').click();
    conferir((await p.locator('[data-total]').textContent()).includes('30,00'), `${tag}: total 30,00 com 2`);
    await p.locator('[data-botao-comprar]').click();
    await p.waitForTimeout(400);
    conferir(await p.locator('#gaveta').evaluate((g) => g.open), `${tag}: gaveta aberta`);
    const gav = await p.locator('#gaveta').textContent();
    conferir(gav.includes('Rolo de Canela') && gav.includes('30,00'), `${tag}: gaveta com a linha e 30,00`);
    conferir((await p.locator('[data-conta]').first().textContent()).trim() === '2', `${tag}: contador 2`);
    // 2. Uma peça de Natal com caixa (preço do Word da Cristiana)
    await p.locator('#gaveta [data-fechar]').first().click();
    await p.goto(BASE + '/produtos/vela-cidade-de-natal/', { waitUntil: 'networkidle' });
    await p.locator('label.opcao', { hasText: 'Com caixa' }).click();
    conferir((await p.locator('[data-total]').textContent()).includes('9,20'), `${tag}: Cidade de Natal com caixa 9,20`);
    await p.locator('[data-botao-comprar]').click();
    await p.waitForTimeout(300);
    const gav2 = await p.locator('#gaveta').textContent();
    conferir(gav2.includes('Vela Cidade de Natal') && gav2.includes('39,20'), `${tag}: subtotal 39,20`);
    // 3. Snapbar com #aroma= escolhido pela ligação e a foto troca (outono e Natal)
    await p.goto(BASE + '/produtos/snapbar/#aroma=coffee-first', { waitUntil: 'networkidle' });
    conferir(await p.locator('input[name="aroma"][value="coffee-first"]').isChecked(), `${tag}: #aroma escolhe o aroma`);
    conferir((await primeiraFoto()).includes('snap-coffee-first'), `${tag}: foto do aroma de outono`);
    await p.locator('label.opcao--aroma', { hasText: 'Bengala Doce' }).click();
    conferir((await primeiraFoto()).includes('snap-bengala-doce'), `${tag}: foto do aroma de Natal na snapbar`);
    // 4. Carrinho: menos, remover e desfazer
    await p.goto(BASE + '/carrinho/', { waitUntil: 'networkidle' });
    conferir((await p.locator('[data-pagina-carrinho] .linha').count()) === 2, `${tag}: 2 linhas no carrinho`);
    await p.locator('[data-pagina-carrinho] [data-linha-menos]').first().click();
    await p.waitForTimeout(250);
    conferir((await p.locator('[data-pagina-carrinho] [data-subtotal]').textContent()).includes('24,20'), `${tag}: subtotal 24,20 depois do menos`);
    await p.locator('[data-pagina-carrinho] [data-linha-remover]').nth(1).click();
    await p.waitForTimeout(250);
    conferir((await p.locator('[data-pagina-carrinho] .linha').count()) === 1, `${tag}: remover`);
    await p.locator('[data-aviso-flutuante] button').click();
    await p.waitForTimeout(250);
    conferir((await p.locator('[data-pagina-carrinho] .linha').count()) === 2, `${tag}: desfazer`);
    // 5. Finalizar: erros, código postal, entrega em mão, total e a encomenda pelo WhatsApp (o wa.me não sai daqui)
    await ctx.route(/^https:\/\/(wa\.me|api\.whatsapp\.com)\//, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>WhatsApp</title>' }));
    const texto = (u) => (new URL(u).searchParams.get('text') || '').replace(/[  ]/g, ' '); // o «€» leva espaço inseparável
    const mensagem = async () => texto(await p.locator('[data-enviar]').getAttribute('href'));
    await p.goto(BASE + '/finalizar/', { waitUntil: 'networkidle' });
    // Enquanto a loja não confirma os portes (entrega.porConfirmar), o site não anuncia nenhum valor
    const porConfirmar = (await p.locator('[data-portes]').textContent()).includes('a confirmar');
    const total1 = await p.locator('[data-total-final]').textContent();
    conferir(total1.includes(porConfirmar ? '24,20' : '29,10'), `${tag}: total ${porConfirmar ? 'sem os portes 24,20' : 'com portes 4,90 = 29,10'} (${total1})`);
    conferir((await p.locator('[data-nota-total]').textContent()) === (porConfirmar ? 'sem os portes' : ''), `${tag}: o resumo diz se o total leva os portes`);
    await p.locator('[data-enviar]').click();
    await p.waitForTimeout(300);
    conferir(ctx.pages().length === 1, `${tag}: com erros, o WhatsApp não abre`);
    conferir(await p.locator('#email').evaluate((e) => e.getAttribute('aria-invalid') === 'true'), `${tag}: email marcado`);
    conferir(await p.locator('#email').evaluate((e) => document.activeElement === e), `${tag}: foco no 1.º erro`);
    await p.fill('#email', 'ana@exemplo.pt');
    await p.fill('#nome', 'Ana Silva');
    await p.fill('#morada', 'Rua das Flores, 12');
    await p.locator('#cp').pressSequentially('3720123');
    conferir((await p.inputValue('#cp')) === '3720-123', `${tag}: código postal com hífen`);
    await p.fill('#localidade', 'Oliveira de Azeméis');
    const m1 = await mensagem();
    conferir(m1.includes(porConfirmar ? 'Portes: a confirmar (Portugal continental)' : 'Portes: 4,90 € (Portugal continental)') && m1.includes('Entrega: Rua das Flores, 12, 3720-123 Oliveira de Azeméis') && m1.includes(porConfirmar ? 'Total sem os portes: 24,20 €' : 'Total: 29,10 €'), `${tag}: mensagem com portes e morada (${m1.replace(/\n/g, ' | ')})`);
    await p.locator('label.opcao', { hasText: 'Entrega em mão' }).click();
    conferir(await p.locator('[data-morada]').isHidden(), `${tag}: morada escondida na entrega em mão`);
    conferir((await p.locator('[data-total-final]').textContent()).includes('24,20'), `${tag}: total sem portes 24,20`);
    await p.locator('label.opcao', { hasText: 'Transferência' }).click();
    await p.fill('#notas', 'É para oferta');
    const [wa] = await Promise.all([ctx.waitForEvent('page'), p.locator('[data-enviar]').click()]);
    const waUrl = wa.url();
    const m2 = texto(waUrl);
    conferir(waUrl.startsWith('https://wa.me/351938142706?text='), `${tag}: abre o WhatsApp da loja (${waUrl.slice(0, 44)})`);
    const linhasM2 = ['Olá! Quero fazer esta encomenda:', 'Artigos:', '- 1 × Queimador Pai Natal (', 'Aroma: Rolo de Canela', '— 15,00 € cada — 15,00 €', '- 1 × Vela Cidade de Natal (', '— 9,20 € cada — 9,20 €', 'Portes: grátis (Entrega em mão', 'Total: 24,20 €', `Condições: ${BASE}/termos/`, 'Nome: Ana Silva', 'Email: ana@exemplo.pt', 'Pagamento: Transferência bancária', 'Notas: É para oferta'];
    const faltam = linhasM2.filter((x) => !m2.includes(x));
    conferir(!faltam.length && !m2.includes('Entrega: Rua'), `${tag}: a mensagem do WhatsApp (faltam: ${faltam.join(' / ')}; ${m2.replace(/\n/g, ' | ')})`);
    conferir(p.url().endsWith('/finalizar/'), `${tag}: a loja fica no finalizar enquanto o WhatsApp abre (${p.url()})`);
    await wa.close();
    // Quem volta do WhatsApp (o separador esteve escondido) passa ao obrigado, e o carrinho fica vazio
    await p.evaluate(() => {
      const ver = (v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); };
      ver('hidden'); ver('visible');
    });
    await p.waitForURL('**/obrigado/');
    await p.waitForLoadState('networkidle');
    conferir((await p.locator('h1').textContent()).includes('Ana'), `${tag}: obrigada, Ana`);
    conferir((await p.locator('[data-resumo-obrigado]').textContent()).includes('24,20'), `${tag}: resumo 24,20`);
    conferir((await p.locator('[data-abrir-whatsapp]').getAttribute('href')) === waUrl && await p.locator('[data-abrir-whatsapp]').isVisible(), `${tag}: «Abrir outra vez» com a mesma mensagem`);
    conferir(await p.evaluate(() => localStorage.getItem('cc:carrinho:v1')) === '[]' && await p.locator('[data-conta]').first().isHidden(), `${tag}: o carrinho fica vazio`);
    // 6. Peça «desde»: sem comprar, com o WhatsApp
    await p.goto(BASE + '/produtos/ambientadores-de-natal/', { waitUntil: 'networkidle' });
    conferir((await p.locator('[data-preco]').textContent()).includes('desde 5,50'), `${tag}: ambientadores «desde 5,50 €»`);
    conferir(await p.locator('.comprar--consulta a[href*="wa.me"]').count() === 1, `${tag}: ambientadores pelo WhatsApp`);
    // 6b. Pendente «Feliz Natal, querida…»: escolher «Educadora» leva a galeria à foto da educadora
    await p.goto(BASE + '/produtos/pendente-obrigada/', { waitUntil: 'networkidle' });
    await p.locator('label.opcao', { hasText: 'Educadora' }).click();
    await p.waitForTimeout(300);
    const fx = await p.locator('[data-faixa]').evaluate((f) => [f.scrollLeft, f.clientWidth]);
    conferir(Math.abs(fx[0] - fx[1]) < 3, `${tag}: Educadora mostra a 2.ª foto (${fx})`);
    conferir((await p.locator('[data-conta-fotos]').textContent()).trim().startsWith('2/'), `${tag}: contador 2/4`);
    await p.locator('label.opcao', { hasText: 'Auxiliar' }).click();
    await p.waitForTimeout(300);
    conferir(await p.locator('[data-faixa]').evaluate((f) => Math.abs(f.scrollLeft - 2 * f.clientWidth) < 3), `${tag}: Auxiliar mostra a 3.ª foto`);
    // 7. Separadores da loja: a página fica onde estava
    await p.goto(BASE + '/loja/', { waitUntil: 'networkidle' });
    await p.evaluate(() => scrollTo(0, 400));
    await p.waitForTimeout(150);
    const antes = await p.locator('[data-separadores]').evaluate((e) => e.getBoundingClientRect().top);
    await p.locator('[data-separadores] a', { hasText: 'Velas' }).click();
    await p.waitForLoadState('networkidle');
    await p.waitForTimeout(300);
    const depois = await p.locator('[data-separadores]').evaluate((e) => e.getBoundingClientRect().top);
    const sy = await p.evaluate(() => scrollY);
    conferir(Math.abs(antes - depois) <= 2 && sy > 100, `${tag}: separador não volta ao topo (${antes} → ${depois}, scrollY ${sy})`);
    conferir(!erros.length, `${tag}: erros na página: ${erros.join(' | ')}`);
    await b.close();
  }
}
console.log(`${ok} verificações certas, ${falhas.length} falhas`);
for (const f of falhas) console.log(' ✗ ' + f);
