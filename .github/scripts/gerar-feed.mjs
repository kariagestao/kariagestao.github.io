// Gera blog/feed.xml (RSS 2.0) a partir do array ARTS de blog/index.html.
// Uso, na raiz do site: node .github/scripts/gerar-feed.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const SITE = 'https://www.kariagestao.com';
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const html = readFileSync('blog/index.html', 'utf8');
const bloco = html.match(/\bARTS\s*=\s*(\[[\s\S]*?\r?\n\s*\])\s*;/);
if (!bloco) throw new Error('Array ARTS não encontrado em blog/index.html');
const artigos = JSON.parse(bloco[1]);
if (!artigos.length) throw new Error('Array ARTS vazio');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// "17 nov. 2026" -> Date (meio-dia de Brasília)
function data(texto) {
  const m = texto.match(/^(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{4})$/i);
  const mes = m ? MESES.indexOf(m[2].toLowerCase()) : -1;
  if (mes < 0) throw new Error(`Data não reconhecida: "${texto}"`);
  return new Date(Date.UTC(Number(m[3]), mes, Number(m[1]), 15));
}

const itens = artigos
  .map((a) => ({ ...a, quando: data(a.date), link: new URL(a.url, SITE).href }))
  .sort((a, b) => b.quando - a.quando);

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Blog KARIA Gestão</title>
  <link>${SITE}/blog/</link>
  <description>Artigos da KARIA Gestão sobre gestão e Controladoria Jurídica.</description>
  <language>pt-BR</language>
  <atom:link href="${SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>
  <lastBuildDate>${itens[0].quando.toUTCString()}</lastBuildDate>
${itens.map((i) => `  <item>
    <title>${esc(i.title)}</title>
    <link>${esc(i.link)}</link>
    <guid isPermaLink="true">${esc(i.link)}</guid>
    <pubDate>${i.quando.toUTCString()}</pubDate>
    <description>${esc(i.excerpt)}</description>
  </item>`).join('\n')}
</channel>
</rss>
`;

writeFileSync('blog/feed.xml', xml);
console.log(`blog/feed.xml: ${itens.length} artigos`);
