// Revê o site: todas as páginas do _site a 320, 390 e 1440 — erros na consola, pedidos falhados, transbordo,
// imagens sem tamanho, campos < 16 px, alvos < 24 px — e capturas das páginas pedidas.
//   node scripts/provas/rever.mjs <url-base> <pasta-capturas> ["/,/loja/"] [chromium|webkit]
// (o Playwright: PLAYWRIGHT=…/playwright/index.mjs, ou um instalado com npm install --no-save playwright; o _site tem
// de estar construído para a lista das páginas.)
import { readdirSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium, webkit } = await import(process.env.PLAYWRIGHT || 'playwright');
const [base, saida, capturar = '', motor = 'chromium'] = process.argv.slice(2);
mkdirSync(saida, { recursive: true });
const SITE = fileURLToPath(new URL('../../_site', import.meta.url));
const paginas = [];
(function andar(d, rel) {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) { if (f !== 'assets') andar(p, rel + f + '/'); }
    else if (f === 'index.html') paginas.push('/' + rel);
  }
})(SITE, '');
const browser = await (motor === 'webkit' ? webkit : chromium).launch();
const larguras = [[320, 700, true], [390, 844, true], [1440, 900, false]];
const problemas = [];
const quero = new Set(capturar.split(',').filter(Boolean));
for (const [w, h, mob] of larguras) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mob ? 2 : 1, isMobile: mob && motor !== 'webkit', hasTouch: mob, reducedMotion: 'reduce' });
  for (const pg of paginas) {
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', (e) => erros.push('pageerror ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') erros.push('console ' + m.text()); });
    page.on('requestfailed', (r) => erros.push('falhou ' + r.url()));
    page.on('response', (r) => { if (r.status() >= 400) erros.push(r.status() + ' ' + r.url()); });
    await page.goto(base + pg, { waitUntil: 'networkidle' });
    const m = await page.evaluate(() => {
      const de = document.documentElement;
      const out = { sw: de.scrollWidth, cw: de.clientWidth, imgsSemTam: 0, campos: [], alvos: [] };
      for (const i of document.images) if (!i.getAttribute('width') && !i.closest('[hidden]')) out.imgsSemTam++;
      for (const c of document.querySelectorAll('input:not([type=radio]):not([type=hidden]), select, textarea')) {
        const r = c.getBoundingClientRect(); if (!r.width) continue;
        const fs = parseFloat(getComputedStyle(c).fontSize); if (fs < 16) out.campos.push(c.name + ':' + fs);
      }
      for (const a of document.querySelectorAll('a, button')) {
        const r = a.getBoundingClientRect(); if (!r.width || a.closest('[hidden], dialog:not([open]), .menu')) continue;
        if (getComputedStyle(a).visibility === 'hidden') continue;
        if (r.height < 24 && !a.closest('p, li, dd, .texto, .ral, .campo__ajuda, .cartao__nome')) out.alvos.push((a.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      }
      return out;
    });
    if (m.sw > m.cw) problemas.push(`${w} ${pg}: transborda ${m.sw} > ${m.cw}`);
    if (m.imgsSemTam) problemas.push(`${w} ${pg}: ${m.imgsSemTam} imagens sem width`);
    if (m.campos.length && mob) problemas.push(`${w} ${pg}: campos < 16px ${m.campos.join(', ')}`);
    if (m.alvos.length) problemas.push(`${w} ${pg}: alvos < 24px ${m.alvos.slice(0, 5).join(' | ')}`);
    for (const e of erros) problemas.push(`${w} ${pg}: ${e}`);
    if (quero.has(pg) && w !== 320) {
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(300);
      const nome = pg === '/' ? 'inicio' : pg.replace(/^\/|\/$/g, '').replace(/\//g, '_');
      await page.screenshot({ path: `${saida}/${nome}-${w}.jpg`, type: 'jpeg', quality: 72, fullPage: true });
    }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(paginas.length, 'páginas ×', larguras.length, 'larguras');
console.log(problemas.length ? problemas.join('\n') : 'sem problemas');
