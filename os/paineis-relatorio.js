/* ===== PAINÉIS — Relatório do ciclo em slides (DEV-041) =====
   Monta, a partir dos números do painel (aba Ciclos), os slides 1440x810 que a KARIA entrega ao cliente
   a cada ciclo, e deixa salvar em PDF pelo navegador (Imprimir → Salvar como PDF).
   Tudo é HTML/SVG simples, sem biblioteca de gráfico, para imprimir igual ao que aparece na tela. */
(function (raiz) {
'use strict';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = (v) => (v == null || isNaN(v) ? '—' : Math.round(v).toLocaleString('pt-BR'));
const mesExt = (m) => MESES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4);
const mesTit = (m) => MESES[+m.slice(5, 7) - 1].toUpperCase() + ' ' + m.slice(0, 4);
const curto = (m) => MESES[+m.slice(5, 7) - 1].slice(0, 3) + '/' + m.slice(0, 4);
const dmy = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
const ultimoDia = (m) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7), 0); return String(d.getDate()).padStart(2, '0'); };
const nomeGrupo = (g) => (/sicredi/i.test(g) ? 'Sicredi' : g);
const CORES = ['#0D1F2D', '#92B0CF', '#B87333', '#6a4ce2'];

let DADOS_ATE = null;
function pagina(cls, corpo) { return `<section class="pn-slide ${cls || ''}">${corpo}${DADOS_ATE ? `<div class="pn-s-dados">Dados atualizados até ${dmy(DADOS_ATE)}</div>` : ''}</section>`; }
const cab = (olho, titulo, texto) => `<div class="pn-s-olho">${esc(olho)}</div><h1>${esc(titulo)}</h1>${texto ? `<p class="pn-s-txt">${esc(texto)}</p>` : ''}`;
const tile = (rot, v, sub) => `<div class="pn-s-tile"><div class="pn-s-rot">${esc(rot)}</div><div class="pn-s-num">${nf(v)}</div>${sub ? `<div class="pn-s-sub">${esc(sub)}</div>` : ''}</div>`;
const op = (rot, v) => `<div class="pn-s-op"><div class="pn-s-opn">${nf(v)}</div><div class="pn-s-opr">${esc(rot)}</div></div>`;

function donut(itens, total) {
  const R = 100, C = 2 * Math.PI * R; let acc = 0;
  const arcos = itens.map((x, i) => { const f = total ? x.v / total : 0, a = `<circle r="${R}" cx="130" cy="130" fill="none" stroke="${CORES[i % 4]}" stroke-width="34" stroke-dasharray="${(f * C).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-acc * C).toFixed(2)}" transform="rotate(-90 130 130)"/>`; acc += f; return a; }).join('');
  return `<svg viewBox="0 0 260 260" width="250" height="250"><circle r="${R}" cx="130" cy="130" fill="none" stroke="#e9e4dc" stroke-width="34"/>${arcos}<text x="130" y="128" text-anchor="middle" class="pn-s-dn">${nf(total)}</text><text x="130" y="152" text-anchor="middle" class="pn-s-dr">PROCESSOS</text></svg>`;
}
const barras = (itens, max, cor) => itens.map((x) => `<div class="pn-s-br"><div class="pn-s-brt"><span>${esc(x.nome)}</span><b>${nf(x.v)}</b></div><div class="pn-s-trilho"><i style="width:${max ? Math.max(1, (x.v / max) * 100) : 0}%;background:${cor || '#B87333'}"></i></div></div>`).join('');

function slides(d) {
  const cs = d.ciclos, i = d.i, c = cs[i], a = cs[i - 1] || null, cli = d.cliente;
  DADOS_ATE = d.dadosAte || null;
  const ate = c.parcial ? c.ultimo : c.fim;
  const per = `${mesExt(c.inicio)} a ${mesExt(ate)}`;
  const S = [];
  // 1 — capa
  S.push(pagina('pn-s-capa', `<div class="pn-s-marca">KARIA Gestão</div><div class="pn-s-capac"><div class="pn-s-olho">${c.tipo === 'ano' ? 'Relatório anual · ' + c.nome.replace('ano ', '') : 'Relatório do ' + c.nome}${c.parcial ? ' · parcial' : ''}</div><h1>Controladoria Jurídica</h1><h2>${esc(cli)}</h2>
    <p>${dmy(c.inicio + '-01')} a ${dmy(ate + '-' + ultimoDia(ate))}</p></div><div class="pn-s-rodape">Acompanhamento Estratégico · KARIA Gestão</div>`));
  // 2 — evolução da base
  const gr = (c.porGrupo || []).map((x) => ({ nome: nomeGrupo(x.nome), v: x.v }));
  S.push(pagina('', `${cab(`${c.nome} · ${dmy(c.inicio + '-01')} a ${dmy(ate + '-' + ultimoDia(ate))}`, 'Evolução da base',
    a ? `A carteira ${c.fichas >= a.fichas ? 'cresceu' : 'reduziu'} no ciclo, de ${nf(a.fichas)} para ${nf(c.fichas)} processos ativos. O trabalho de estruturação e higienização da base permite uma gestão precisa de cada processo, com rastreabilidade, histórico e controle de prazos integrados.`
      : 'O trabalho de estruturação e higienização da base permite uma gestão precisa de cada processo, com rastreabilidade, histórico e controle de prazos integrados.')}
    <div class="pn-s-tiles">${tile('Processos ativos', c.fichas, 'Carteira total em gestão')}${gr.map((x) => tile(x.nome, x.v, x.nome === 'Outros clientes' ? 'Demais carteiras' : `Processos ${x.nome} ativos`)).join('')}${tile('Cadastros no ciclo', c.cadastros, 'Novos processos cadastrados')}</div>`));
  // 3 — composição
  const tot = gr.reduce((t, x) => t + x.v, 0), maxA = Math.max(1, ...(c.porAcao || []).map((x) => x.v), c.aguardando || 0);
  S.push(pagina('pn-s-bege', `${cab('Composição da carteira', 'Distribuição por tipo de ação')}
    <div class="pn-s-duas"><div><div class="pn-s-sec">Por cliente</div><div class="pn-s-donut">${donut(gr, tot)}</div>
      <div class="pn-s-leg">${gr.map((x, j) => `<div><i style="background:${CORES[j % 4]}"></i><span>${esc(x.nome)}</span><b>${nf(x.v)}</b></div>`).join('')}</div></div>
      <div><div class="pn-s-sec">Por tipo de ação</div>${barras(c.porAcao || [], maxA)}
      ${c.aguardando ? `<div class="pn-s-sep"></div>${barras([{ nome: 'Aguardando ajuizamento', v: c.aguardando }], maxA, '#d69a62')}` : ''}</div></div>`));
  // 4 — operações
  S.push(pagina('', `${cab(`Atividades · ${c.nome}`, 'Volume de operações realizadas', 'Cada evento representa uma ação executada pela Controladoria Jurídica, da publicação tratada ao prazo lançado, passando pelo monitoramento contínuo dos processos ativos.')}
    <div class="pn-s-ops">${op('Monitoramentos', c.monitoramentos)}${op('Prazos lançados', c.prazos)}${op('Publicações vinculadas', c.vinculos)}${op('Análises de ajuizamento', c.analises)}${op('Faturamentos solicitados', c.faturamentos)}${op('Descartadas / sem prazo', c.descartadas)}</div>`));
  // 5 — evolução em números (ciclo anterior x este)
  if (a) {
    const ind = [['Cadastros realizados', 'cadastros'], ['Total de operações', 'total'], ['Monitoramentos', 'monitoramentos'], ['Prazos lançados', 'prazos'], ['Vínculos de publicação', 'vinculos'], ['Análises de ajuizamento', 'analises'], ['Faturamentos', 'faturamentos']];
    const mx = Math.max(1, ...ind.map((x) => Math.max(c[x[1]], a[x[1]])));
    S.push(pagina('pn-s-bege', `${cab((c.tipo === 'ano' ? 'Crescimento entre anos' : 'Crescimento entre ciclos'), 'Evolução em números', 'A comparação entre os dois ciclos mostra a evolução da operação em cada frente, mantendo a qualidade da entrega ao longo da expansão.')}
      <div class="pn-s-key"><i style="background:#c8cbd0"></i>${a.nome}<i style="background:#B87333;margin-left:18px"></i>${c.nome}</div>
      <div class="pn-s-cmp">${ind.map(([r, f]) => `<div class="pn-s-cmpl"><span>${esc(r)}</span><div><div class="pn-s-trilho"><i style="width:${(a[f] / mx) * 100}%;background:#c8cbd0"></i><b>${nf(a[f])}</b></div><div class="pn-s-trilho"><i style="width:${(c[f] / mx) * 100}%;background:#B87333"></i><b style="color:#B87333">${nf(c[f])}</b></div></div></div>`).join('')}</div>`));
  }
  // 6 — visão consolidada (todos os ciclos) + nota de escopo
  const linhas = [['Processos ativos', 'fichas'], ['Cadastros realizados', 'cadastros'], ['Eventos totais', 'total'], ['Prazos lançados', 'prazos'], ['Análises de ajuizamento', 'analises'], ['Faturamentos', 'faturamentos'], ['Monitoramentos', 'monitoramentos'], ['Publicações vinculadas', 'vinculos']];
  const ult = cs.slice(0, i + 1).slice(-2);
  S.push(pagina('', `${cab(`Visão consolidada · ${cs[0] ? mesTit(cs[0].inicio).toLowerCase() : ''}`, 'Do início à maturidade')}
    <div class="pn-s-ciclos">${ult.map((x, j) => `<div class="pn-s-cc ${j === ult.length - 1 ? 'atual' : ''}"><div class="pn-s-ccr">${esc(x.nome)} · ${esc(curto(x.inicio))} a ${esc(curto(x.parcial ? x.ultimo : x.fim))}</div>${linhas.map(([r, f]) => `<div class="pn-s-cl"><span>${esc(r)}</span><b>${nf(x[f])}</b></div>`).join('')}</div>`).join('')}</div>
    ${d.nota ? `<div class="pn-s-nota"><div class="pn-s-olho">Nota sobre escopo</div><p>${esc(d.nota)}</p></div>` : ''}`));
  // 7 — trajetória
  const ev = [];
  cs.slice(0, i + 1).forEach((x, j) => {
    if (j === 0) ev.push({ q: x.inicio, t: 'Início do acompanhamento. Estruturação da base de processos e implantação do modelo de controladoria jurídica.', s: 'Início' });
    else ev.push({ q: x.inicio, t: `Início do ${x.nome}.`, s: x.nome });
    if (!x.parcial) ev.push({ q: x.fim, t: `Encerramento do ${x.nome}. ${nf(x.total)} eventos registrados, ${nf(x.faturamentos)} faturamentos processados e ${nf(x.analises)} análises de ajuizamento entregues.`, s: `${x.nome} encerrado` });
    else ev.push({ q: x.ultimo, t: `Ciclo em andamento: ${nf(x.total)} eventos registrados até aqui.`, s: 'Em andamento' });
  });
  S.push(pagina('', `${cab('Trajetória do acompanhamento', 'Uma trajetória de evolução')}<div class="pn-s-linha">${ev.slice(-6).map((e) => `<div class="pn-s-ev"><i></i><div class="pn-s-evq">${esc(mesTit(e.q))}</div><div class="pn-s-evt">${esc(e.t)}</div><span class="pn-s-selo">${esc(e.s)}</span></div>`).join('')}</div>`));
  void per;
  return S;
}

function abrir(d) {
  const antigo = document.querySelector('.pn-rel'); if (antigo) antigo.remove();
  const el = document.createElement('div'); el.className = 'pn-rel';
  el.innerHTML = `<div class="pn-rel-bar"><b>${d.ciclos[d.i].tipo === 'ano' ? 'Relatório anual' : 'Relatório do ' + d.ciclos[d.i].nome} · ${esc(d.cliente)}</b><span>Na janela de impressão, escolha “Salvar como PDF”, sem margens e com “Gráficos de segundo plano” ligado.</span><button class="pn-rel-pdf">⎙ Salvar em PDF</button><button class="pn-rel-x">Fechar</button></div><div class="pn-rel-corpo">${slides(d).join('')}</div>`;
  const estilo = document.createElement('style'); estilo.id = 'pn-rel-print';
  estilo.textContent = '@media print{@page{size:1440px 810px;margin:0}body>*:not(.pn-rel){display:none!important}.pn-rel{position:static!important;background:#fff!important;overflow:visible!important}.pn-rel-bar{display:none!important}.pn-rel-corpo{padding:0!important}.pn-slide{zoom:1!important;margin:0!important;box-shadow:none!important;break-after:page;page-break-after:always}}';
  document.head.appendChild(estilo); document.body.appendChild(el); document.body.style.overflow = 'hidden';
  const ajusta = () => { const z = Math.min(1, (el.clientWidth - 60) / 1440); el.querySelectorAll('.pn-slide').forEach((s) => { s.style.zoom = z; }); };
  ajusta(); window.addEventListener('resize', ajusta);
  const fecha = () => { window.removeEventListener('resize', ajusta); el.remove(); estilo.remove(); document.body.style.overflow = ''; };
  el.querySelector('.pn-rel-x').onclick = fecha;
  el.querySelector('.pn-rel-pdf').onclick = () => window.print();
}

raiz.PainelRelatorio = { abrir, slides };
if (typeof module !== 'undefined' && module.exports) module.exports = raiz.PainelRelatorio;
})(typeof window !== 'undefined' ? window : globalThis);
