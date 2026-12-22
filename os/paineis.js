/* ===== PAINÉIS DE INDICADORES — interface (DEV-041) =====
   Paineis.montar(elemento, { modelo, vitrine, nivel, nivelFixo, abrir })
   • modelo   : modelo único do cliente (ver paineis-calculo.js)
   • vitrine  : true = faixa "dados fictícios" e troca de nível liberada (apresentações e vídeos)
   • nivel    : 1 Essencial, 2 Evolução, 3 Estratégico
   • nivelFixo: true = nível vem do contrato do cliente e não pode ser trocado na tela
   Usa Chart.js (já carregado no OS e na página da vitrine). */
(function (raiz) {
'use strict';
const { criar, D, mesCurto, mesLongo, mesNome } = raiz.PainelCalc;

const COR = { azul: '#257de0', azulClaro: '#84b9f3', cobre: '#B87333', aqua: '#00b894', violeta: '#6a4ce2', cinza: '#9aa3ad', musgo: '#0D1F2D',
  tinta: '#191919', tinta2: '#666666', grade: '#e7e7e7', base: '#c2c2c2', bom: '#0aac23', aviso: '#fbb315', ruim: '#dc3c3d' };
// cores das pessoas: as 7 que mais executam têm cor própria (fixa, pela posição na equipe inteira); as demais ficam em cinza e viram "Demais" nos gráficos
const PALETA_P = [COR.azul, COR.cobre, COR.aqua, COR.violeta, '#e84393', '#d4a300', '#5f6b7a'];
// as N maiores categorias de uma lista {nome, v}; o resto soma em "Outros" (evita gráfico com dezenas de rótulos)
const topN = (lista, n) => {
  const a = lista.filter((x) => x.nome !== 'Outros').sort((x, y) => y.v - x.v);
  const resto = a.slice(n).reduce((s, x) => s + x.v, 0) + lista.filter((x) => x.nome === 'Outros').reduce((s, x) => s + x.v, 0);
  const t = a.slice(0, n).map((x) => ({ nome: x.nome, v: x.v }));
  if (resto) t.push({ nome: 'Outros', v: resto });
  return t;
};
const COR_GRUPO = [COR.azul, COR.cobre, COR.aqua, COR.violeta];
const NIVEIS = { 1: 'Essencial', 2: 'Evolução', 3: 'Estratégico' };
const ABAS = [
  { id: 'visao', nome: 'Visão geral', nivel: 1 }, { id: 'volume', nome: 'Volumetria', nivel: 1 }, { id: 'equipe', nome: 'Produtividade', nivel: 1 },
  { id: 'prazos', nome: 'Prazos', nivel: 2 }, { id: 'ciclos', nome: 'Ciclos', nivel: 2 }, { id: 'ajuiz', nome: 'Ajuizamento', nivel: 2 }, { id: 'metas', nome: 'Metas', nivel: 2 },
  { id: 'gov', nome: 'Governança', nivel: 3 }, { id: 'reco', nome: 'Recomendações', nivel: 3 },
];
const TRAVA = {
  2: ['Controle de prazos: a vencer, vencidos e calendário de vencimentos', 'Curva de ajuizamento com sazonalidade e projeção', 'Metas do ciclo e comparativo mês a mês'],
  3: ['Índice de dependência do sócio', 'Capacidade operacional e simulador de crescimento', 'Recomendações trimestrais da KARIA'],
};
const PAPEL = { socio: 'Sócio', coordenador: 'Coordenador', controller: 'Controller', advogado: 'Advogado', administrativo: 'Administrativo', analista: 'Analista', estagio: 'Estagiária' };
const TOUR = [
  { n: 1, aba: 'visao', txt: 'Essencial · o mês inteiro em uma tela' }, { n: 1, aba: 'volume', txt: 'Volumetria: carteira por grupo, ação e tribunal' },
  { n: 1, aba: 'equipe', txt: 'Produtividade da equipe, pessoa por pessoa' }, { n: 2, aba: 'prazos', txt: 'Evolução · controle de prazos e calendário de vencimentos' },
  { n: 2, aba: 'ajuiz', txt: 'Curva de ajuizamento, sazonalidade e projeção' }, { n: 2, aba: 'metas', txt: 'Metas do ciclo e comparativo mês a mês' },
  { n: 3, aba: 'gov', txt: 'Estratégico · dependência do sócio e capacidade da equipe' }, { n: 3, aba: 'reco', txt: 'Recomendações trimestrais da KARIA' },
];

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nf = (v, d) => (v == null || isNaN(v) ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }));
const dBR = (s) => s.slice(8, 10) + '/' + s.slice(5, 7);
const fim = (a) => a[a.length - 1];
// rótulo longo vira lista de linhas (o Chart.js desenha em várias linhas)
const quebra = (t, n) => { const l = []; let a = ''; String(t).split(' ').forEach((w) => { if ((a + ' ' + w).trim().length > n && a) { l.push(a); a = w; } else a = (a + ' ' + w).trim(); }); if (a) l.push(a); return l.length > 1 ? l : l[0] || ''; };

/* ---------- Chart.js: padrão visual ---------- */
let pronto = false;
function prepararChart() {
  if (pronto || !raiz.Chart) return;
  pronto = true;
  Chart.defaults.font.family = "'Poppins', sans-serif";
  Chart.defaults.font.size = 11;
  Chart.defaults.color = COR.tinta2;
  Chart.register({
    id: 'pnRotulos',
    afterDatasetsDraw(chart, _a, opt) {
      if (!opt || !opt.on) return;
      const { ctx } = chart;
      ctx.save(); ctx.font = "600 11px 'Poppins'"; ctx.fillStyle = COR.tinta; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      chart.getDatasetMeta(0).data.forEach((bar, i) => { ctx.fillText(opt.fmt ? opt.fmt(chart.data.datasets[0].data[i], i) : nf(chart.data.datasets[0].data[i]), bar.x + 7, bar.y); });
      ctx.restore();
    },
  });
}
const junta = (a, b) => { const o = Array.isArray(a) ? a.slice() : Object.assign({}, a); for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a && typeof a[k] === 'object' ? junta(a[k], b[k]) : b[k]; return o; };
const BASE = {
  responsive: true, maintainAspectRatio: false, animation: { duration: 700 }, interaction: { mode: 'index', intersect: false },
  plugins: { legend: { display: false }, tooltip: { backgroundColor: COR.musgo, padding: 10, cornerRadius: 8, boxPadding: 4, titleFont: { weight: '600' } } },
  scales: { x: { grid: { display: false }, border: { color: COR.base } }, y: { beginAtZero: true, grid: { color: COR.grade }, border: { display: false }, ticks: { maxTicksLimit: 6 } } },
};
const legenda = { display: true, position: 'bottom', labels: { usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 9, boxHeight: 9, padding: 16 } };
const HORIZ = (extra) => junta(BASE, junta({ indexAxis: 'y', interaction: { mode: 'nearest', intersect: true }, layout: { padding: { right: 46 } },
  scales: { x: { display: false, grid: { display: false } }, y: { grid: { display: false }, border: { display: false }, ticks: { autoSkip: false } } }, plugins: { pnRotulos: { on: true } } }, extra || {}));
const barra = (cor, extra) => Object.assign({ type: 'bar', backgroundColor: cor, borderRadius: 4, borderSkipped: 'bottom', maxBarThickness: 34 }, extra || {});
const linha = (cor, extra) => Object.assign({ type: 'line', borderColor: cor, backgroundColor: cor, borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, pointHoverBorderWidth: 2, pointHoverBorderColor: '#fff', tension: 0.3 }, extra || {});
const tracejada = (cor, rotulo, n, v) => linha(cor, { label: rotulo, data: Array(n).fill(v), borderDash: [5, 4], borderWidth: 1.5, pointHoverRadius: 0, semTabela: false });

/* ---------- peças de HTML ---------- */
function tom(d, bom) { if (d == null || !bom || Math.abs(d) < 0.05) return 'neutro'; return (d > 0) === (bom === 'up') ? 'bom' : 'ruim'; }
function delta(d, bom, pp, ref) {
  if (d == null) return '<span class="pn-delta neutro">&nbsp;</span>';
  const t = tom(d, bom), seta = Math.abs(d) < 0.05 ? '■' : d > 0 ? '▲' : '▼';
  return `<span class="pn-delta ${t}">${seta} ${nf(Math.abs(d), 1)}${pp ? ' p.p.' : '%'} <i>vs ${esc(ref)}</i></span>`;
}
let DISP = {};
const REPORT = { ops: 'agenda da Controladoria (monitoramentos, vínculos, descartes) e agenda Financeiro', cad: 'data de entrada (cadastro) das fichas', proc: 'base de processos com a data de ajuizamento', enc: 'data de encerramento dos processos', pubTrat: 'publicações tratadas', pubRec: 'data de recebimento das publicações', lag: 'datas de recebimento e de tratativa das publicações', abertas: 'agenda de prazos em aberto', conc: 'data de conclusão das tarefas', por: 'quem concluiu cada tarefa', cap: 'capacidade mensal de cada pessoa da equipe', socio: 'identificação do sócio na equipe' };
const REQ = { 'g-cic-g': ['proc'], 'g-cic-c': ['proc'], 'g-cad': ['cad'], 'g-novos': ['proc'], 'g-grupo': ['proc'], 'g-acao': ['proc'], 'g-trib': ['proc'], 'g-es': ['proc', 'enc'], 'g-pub': ['pubRec', 'pubTrat'], 'g-lag': ['lag'], 'g-prod': ['conc', 'por'], 'g-part': ['por'], 'g-cump': ['conc'], 'g-tipo': ['abertas'], 'g-resp': ['abertas'], 'g-venc': ['conc', 'abertas'], 'g-curva': ['proc'], 'g-saz': ['proc'], 'g-dep': ['por', 'socio'], 'g-ocp': ['por', 'cap'], 'g-ocs': ['por', 'cap'] };
const REQK = { 'c-car': ['proc'], 'c-cad': ['cad'], 'c-tot': ['ops'], 'c-prz': ['pubTrat'], 'c-ana': ['conc'], 'c-mon': ['ops'], 'c-fat': ['ops'], 'c-vin': ['ops'], 'c-des': ['ops'], 'c-cump': ['conc'], 'o-aju': ['conc'], 'o-mon': ['ops'], 'o-prz': ['pubTrat'], 'o-vin': ['ops'], 'o-fat': ['ops'], 'o-des': ['ops'], ativos: ['proc'], novos: ['proc'], trat: ['pubTrat'], conc: ['conc'], cump: ['conc'], v7: ['abertas'], v15: ['abertas'], v30: ['abertas'], dep: ['por', 'socio'], ocup: ['por', 'cap'], n: ['proc'], mm: ['proc'], yoy: ['proc'], prev: ['proc'] };
const falta = (rq) => (rq || []).filter((k) => DISP[k] === false);
function aguarda(titulo, rq, cls, kpi) {
  const f = falta(rq).map((k) => REPORT[k]);
  return `<section class="pn-card pn-aguarda ${kpi ? 'pn-kpi' : ''} ${cls || ''}"><h3>${titulo}</h3><div class="pn-leg">Aguardando relatório</div><p>Este indicador aparece assim que chegar: ${f.join('; ')}.</p></section>`;
}
function card(id, titulo, leg, cls, alt) {
  if (falta(REQ[id]).length) return aguarda(titulo, REQ[id], cls);
  return `<section class="pn-card ${cls || ''}"><div class="pn-cab"><div><h3>${titulo}</h3><div class="pn-leg">${leg || ''}</div></div><button class="pn-tab" data-tab="${id}" title="Ver os números em tabela">▤ Tabela</button></div>
  <div class="pn-graf ${alt || ''}" id="box-${id}"><canvas id="${id}"></canvas></div><div class="pn-tabela-v" id="tb-${id}" hidden></div></section>`;
}
function tabelaDe(chart) {
  const ds = chart.data.datasets.filter((d) => !d.semTabela);
  const lab = chart.data.labels;
  const f = (v) => (v == null ? '' : typeof v === 'number' ? nf(v, Number.isInteger(v) ? 0 : 1) : esc(v));
  return `<table><thead><tr><th></th>${ds.map((d) => `<th>${esc(d.label || '')}</th>`).join('')}</tr></thead><tbody>${lab.map((l, i) => `<tr><td>${esc(Array.isArray(l) ? l.join(' ') : l)}</td>${ds.map((d) => `<td>${f(d.data[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/* ---------- montagem ---------- */
function montar(host, opts) {
  prepararChart();
  const M = opts.modelo, calc = criar(M);
  DISP = calc.disp;
  const S = { ciclo: null, nivel: opts.nivel || 3, aba: opts.abrir || 'visao', mes: calc.referencia, modo: 'mes', grupo: null, pessoa: null, dia: null, rec: false, tour: null, sim: 20 };
  const vitrine = !!opts.vitrine, fixo = !!opts.nivelFixo;
  let charts = [], pagina = null, timerTour = null;

  host.classList.add('pn');
  host.innerHTML = `
    <div class="pn-tour"><i></i></div><div class="pn-legenda"></div>
    <header class="pn-topo">
      <div class="pn-marca"><div class="pn-logo">K</div><div><div class="pn-tit">Painel de Indicadores</div><div class="pn-sub">${esc(M.cliente.nome)} · Acompanhamento Estratégico · KARIA Gestão</div></div></div>
      <div class="pn-ctl">
        <div class="pn-mod pn-grp-ed" title="Ver mês a mês ou o acumulado do ano"><button data-modo="mes">Mês</button><button data-modo="ano">Ano</button></div>
        <div class="pn-mes"><button data-mes="-1" title="Mês anterior">‹</button><div class="pn-arv"><button type="button" class="pn-arv-b" data-arv-b aria-haspopup="true"></button><div class="pn-arv-p" data-arv-p hidden></div></div><button data-mes="1" title="Próximo mês">›</button></div>
        <div class="pn-seg pn-grp-ed" data-seg ${fixo ? 'hidden' : ''}>${[1, 2, 3].map((n) => `<button data-nivel="${n}">${NIVEIS[n]}</button>`).join('')}</div>
        <button class="pn-btn pn-grp-ed" data-tour title="Percorre os módulos sozinho (tecla T)">▶ Tour</button>
        <button class="pn-btn pn-grp-ed" data-rec title="Esconde os controles para gravar (tecla G)">● Gravação</button>
        <button class="pn-btn pn-grp-ed" data-pdf title="Salvar em PDF">⎙ PDF</button>
      </div>
    </header>
    ${vitrine ? '<div class="pn-faixa">DADOS FICTÍCIOS · VERSÃO DE DEMONSTRAÇÃO DO PAINEL DE INDICADORES KARIA</div>' : ''}
    <nav class="pn-abas"></nav><div class="pn-filtro"></div><main class="pn-corpo"></main>
    <footer class="pn-rodape">${vitrine ? 'Escritório, equipe e números inventados para demonstração.' : 'Painel gerado a partir dos relatórios do ' + esc(M.cliente.sistema) + (M.dadosAte ? ' · Dados atualizados até ' + M.dadosAte.slice(8, 10) + '/' + M.dadosAte.slice(5, 7) + '/' + M.dadosAte.slice(0, 4) : '') + '.'} · KARIA Gestão — Gestão que entrega. Estratégia que transforma.</footer>`;
  const $ = (s) => host.querySelector(s);
  const corpo = $('.pn-corpo');
  // seletor de mês em árvore: botão com o mês atual; ao abrir, uma pasta por ano (só o ano do mês atual aberto)
  const arvB = $('[data-arv-b]'), arvP = $('[data-arv-p]');
  const anos = [...new Set(calc.meses.map((m) => m.slice(0, 4)))].reverse();
  const nomeMes = (m) => mesLongo(m).replace(/^./, (c) => c.toUpperCase());
  const anosAsc = [...anos].reverse();
  const selMes = { set value(m) {
    if (S.modo === 'ano') {
      arvB.textContent = m.slice(0, 4) + ' ▾';
      arvP.innerHTML = anos.map((a) => `<button type="button" class="pn-arv-m ${a === m.slice(0, 4) ? 'on' : ''}" data-a="${a}">${a}</button>`).join('');
      return;
    }
    arvB.textContent = nomeMes(m) + ' ▾';
    arvP.innerHTML = anos.map((a) => { const aberto = m.slice(0, 4) === a;
      return `<div class="pn-arv-a"><button type="button" class="pn-arv-ano" data-ano="${a}" aria-expanded="${aberto}"><span>${aberto ? '▾' : '▸'}</span> ${a}</button><div class="pn-arv-ms" ${aberto ? '' : 'hidden'}>` +
        calc.meses.filter((x) => x.slice(0, 4) === a).reverse().map((x) => `<button type="button" class="pn-arv-m ${x === m ? 'on' : ''}" data-m="${x}">${nomeMes(x).replace(/ de \d{4}$/, '')}</button>`).join('') + '</div></div>'; }).join('');
  } };
  const ultimoDe = (a) => calc.meses.filter((x) => x.slice(0, 4) === String(a)).slice(-1)[0];

  const P = () => calc.painel(S.mes, S.grupo, S.modo === 'ano' ? 'ano' : undefined);
  const ANOM = () => S.modo === 'ano';
  // posição de cada pessoa pelo total de tarefas que concluiu na história toda (a cor não muda de um mês para outro)
  const contaPor = {}; (M.tarefas || []).forEach((t) => { if (t.por) contaPor[t.por] = (contaPor[t.por] || 0) + 1; });
  const ordemP = Object.keys(contaPor).sort((a, b) => contaPor[b] - contaPor[a]);
  const corP = (id) => { const i = ordemP.indexOf(id); return i >= 0 && i < PALETA_P.length ? PALETA_P[i] : COR.cinza; };
  // ajusta a altura de um gráfico horizontal ao número de barras
  const altura = (id, n) => { const b = host.querySelector('#box-' + id); if (b) b.style.height = Math.max(200, n * 36 + 16) + 'px'; };
  const nivelOk = (n) => n <= S.nivel;

  /* ---- gráficos ---- */
  function grafico(id, cfg) {
    const c = host.querySelector('#' + id); if (!c) return null;
    const ch = new Chart(c, cfg); charts.push(ch); return ch;
  }
  function limpar() { charts.forEach((c) => c.destroy()); charts = []; }
  function spark(id, serie, cor) {
    grafico(id, { type: 'line', data: { labels: serie.map((_, i) => i), datasets: [linha(cor, { data: serie, fill: true, backgroundColor: cor + '22', borderWidth: 1.75, pointHoverRadius: 0 })] },
      options: { responsive: true, maintainAspectRatio: false, animation: { duration: 800 }, events: [], plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false, beginAtZero: false } } } });
  }

  function kpi(id, rotulo, v, o) {
    o = o || {};
    const refMes = o.vs || (S.modo === 'ano' ? String(+S.mes.slice(0, 4) - 1) : mesNome(D.mesAdd(S.mes, -1)));
    return `<section class="pn-card pn-kpi ${o.cls || 'pn-c3'}"><div class="pn-kpi-r">${rotulo}</div>
      <div class="pn-kpi-v" data-n="${v}" data-dec="${o.dec || 0}" data-suf="${o.suf || ''}">${nf(v, o.dec)}${o.suf ? `<small>${o.suf}</small>` : ''}</div>
      ${o.sub ? `<span class="pn-delta neutro">${o.sub}</span>` : delta(o.delta, o.bom, o.pp, refMes)}
      ${o.serie ? `<div class="pn-spark"><canvas id="sp-${id}"></canvas></div>` : ''}</section>`;
  }
  const sparks = [];
  function K(id, rotulo, v, o) { if (falta(REQK[id]).length) return aguarda(rotulo, REQK[id], (o && o.cls) || 'pn-c3', true); if (o && o.serie) sparks.push([id, o.serie, o.cor || COR.azul]); return kpi(id, rotulo, v, o); }

  /* ---- páginas ---- */
  function pVisao() {
    const p = P(), e = p.essencial, v = p.evolucao, g = p.estrategico, N = S.nivel;
    const w = N === 2 ? 'pn-c4' : 'pn-c3';
    let k = K('ativos', 'Processos ativos', e.ativos.v, { delta: e.ativos.delta, serie: e.ativos.serie, cls: w })
      + K('novos', 'Processos novos no mês', e.novos.v, { delta: e.novos.delta, serie: e.novos.serie, cor: COR.cobre, cls: w })
      + K('trat', 'Publicações tratadas', e.tratadas.v, { delta: e.tratadas.delta, bom: 'up', serie: e.tratadas.serie, cls: w })
      + K('conc', 'Tarefas concluídas', e.concluidas.v, { delta: e.concluidas.delta, bom: 'up', serie: e.concluidas.serie, cor: COR.aqua, cls: w });
    if (N >= 2) k += K('cump', 'Prazos cumpridos no prazo', v.cumprimento.v, { suf: '%', dec: 1, delta: v.cumprimento.v - (v.cumprimento.prev || 0), pp: true, bom: 'up', serie: v.cumprimento.serie, cls: w })
      + K('v7', 'Prazos que vencem em 7 dias', v.aVencer.d7, { sub: `${nf(v.aVencer.d30)} nos próximos 30 dias`, cls: w });
    if (N >= 3) k += K('dep', 'Dependência do sócio', g.dependencia.v, { suf: '%', dec: 1, delta: g.dependencia.v - (g.dependencia.prev || 0), pp: true, bom: 'down', serie: g.dependencia.serie, cor: COR.musgo, cls: w })
      + K('ocup', 'Ocupação da equipe', g.ocupacao.v, { suf: '%', dec: 0, delta: g.ocupacao.delta, pp: true, bom: 'down', serie: g.ocupacao.serie, cor: COR.violeta, cls: w });
    const ic = { alta: '✓', atencao: '!', neutro: '•' };
    const dest = p.destaques.filter((d) => d.n <= N).map((d) => `<li><span class="pn-ic ${d.t === 'queda' ? 'atencao' : d.t}">${ic[d.t === 'queda' ? 'atencao' : d.t]}</span><span>${esc(d.x)}</span></li>`).join('');
    return { html: `<div class="pn-grade">${k}</div><div class="pn-grade">
      <section class="pn-card pn-c5"><h3>Destaques de ${S.modo === 'ano' ? S.mes.slice(0, 4) : mesNome(S.mes)}</h3><div class="pn-leg">Texto gerado automaticamente a partir dos números do mês.</div><ul class="pn-dest">${dest}</ul></section>
      ${card('g-novos', 'Processos novos por mês', 'Últimos 12 meses. Clique em uma barra para abrir aquele mês.', 'pn-c7', 'alto')}</div>`,
    depois() {
      const sel = p.meses12.indexOf(S.mes);
      grafico('g-novos', { data: { labels: p.mesesRot12, datasets: [barra(p.meses12.map((m) => (S.modo !== 'ano' && m === S.mes ? COR.cobre : COR.azul)), { label: 'Processos novos', data: e.novos.serie })] },
        options: junta(BASE, { onClick: (_e, els) => { if (els.length) irMes(p.meses12[els[0].index]); }, onHover: (ev, els) => { ev.native.target.style.cursor = els.length ? 'pointer' : 'default'; } }) });
      void sel;
    } };
  }

  function blocoCarteira(c) {
    if (!c || !c.temFicha) return '';
    const L = (t, x, dica) => `<tr><td>${t}${dica ? `<div class="pn-leg">${dica}</div>` : ''}</td><td class="pn-n">${nf(x.ativos)}</td><td class="pn-n">${nf(x.encerrados)}</td><td class="pn-n"><b>${nf(x.ativos + x.encerrados)}</b></td></tr>`;
    const tipos = c.porTipo.slice(0, 8).map((x) => `<li><span>${esc(x.nome)}</span><b>${nf(x.v)}</b> <em>${x.recurso ? 'recurso' : 'ação decorrente'}</em></li>`).join('');
    return `<div class="pn-grade"><section class="pn-card pn-c7"><h3>Processos principais e incidentes</h3><div class="pn-leg">Cada ficha do CPJ conta uma vez. A principal (.00) é o processo; os incidentes (.01, .02…) são recursos e ações decorrentes, cada um com seu próprio PJ.</div>
      <table class="pn-tb"><thead><tr><th></th><th>Ativos</th><th>Encerrados</th><th>Total</th></tr></thead><tbody>
      ${L('Processos principais', c.principais, 'Com número de processo cadastrado')}
      ${L('Incidentes', c.incidentes)}${L('&nbsp;&nbsp;↳ Recursos', c.recursos, 'Agravos, apelações, efeitos suspensivos')}${L('&nbsp;&nbsp;↳ Ações decorrentes', c.decorrentes, 'Embargos à execução, cumprimentos de sentença, carta precatória…')}
      ${L('<b>Total de fichas com número</b>', c.fichas, 'Principais + incidentes')}
      ${c.aguardando.ativos + c.aguardando.encerrados ? L('Aguardando ajuizamento', c.aguardando, 'Fichas principais já cadastradas, ainda sem número de processo') : ''}
      ${c.semNumero.ativos + c.semNumero.encerrados ? L('Fichas sem número e sem grupo', c.semNumero, 'A classificar; não entram nos totais') : ''}</tbody></table></section>
      <section class="pn-card pn-c5"><h3>Incidentes ativos por tipo</h3><div class="pn-leg">Os de maior volume.</div><ul class="pn-lista-tipos">${tipos}</ul></section></div>`;
  }

  function blocoOperacoes(e) {
    const o = e.operacoes; if (!o) return '';
    const t = (id, r, x, cor) => K(id, r, x.v, { delta: x.delta, bom: 'up', serie: x.serie, cor, cls: 'pn-cx' });
    return `<section class="pn-card pn-c12"><h3>Volume de operações</h3><div class="pn-leg">Cada evento é uma ação executada pela Controladoria, do monitoramento ao prazo lançado. Valores do mês e evolução dos últimos 12 meses.</div>
      <div class="pn-grade5">${t('o-mon', 'Monitoramentos', o.monitoramentos, COR.azul)}${t('o-prz', 'Prazos lançados', o.prazos, COR.cobre)}${t('o-vin', 'Publicações vinculadas', o.vinculos, COR.aqua)}${t('o-aju', 'Análises de ajuizamento', o.analises, COR.azulClaro)}${t('o-fat', 'Faturamentos solicitados', o.faturamentos, COR.violeta)}${t('o-des', 'Descartadas / sem prazo', o.descartadas, COR.cinza)}</div></section>`;
  }

  /* ---- Ciclos: o relatório semestral do cliente, direto da tela ---- */
  function pCiclos() {
    const p = P(), ehAno = S.visao === 'ano', cs = (ehAno ? p.essencial.anos : p.essencial.ciclos) || [];
    const Nm = (x) => x.nome.replace(/^./, (c) => c.toUpperCase());
    if (!cs.length) return { html: `<div class="pn-grade">${aguarda('Ciclos', ['proc'], 'pn-c12')}</div>`, depois() {} };
    if (S.ciclo == null || S.ciclo >= cs.length) S.ciclo = cs.length - 1;
    const i = S.ciclo, c = cs[i], a = cs[i - 1] || null, vs = a ? Nm(a) : '';
    const pc = (x, y) => (a && y ? ((x - y) / y) * 100 : null);
    const t = (id, r, f, o) => K(id, r, c[f], Object.assign({ delta: pc(c[f], a && a[f]), bom: 'up', serie: cs.map((x) => x[f]), vs, cls: 'pn-cx' }, o || {}));
    const chips = cs.map((x, j) => `<button class="pn-chip-b ${j === i ? 'on' : ''}" data-ciclo="${j}">${esc(Nm(x))}<small>${esc(x.rotulo)}${x.parcial ? ' · em andamento' : ''}</small></button>`).join('');
    const linhas = [['Carteira ativa (fichas)', 'fichas', ['proc']], ['  principais', 'ativos', ['proc']], ['  incidentes', 'incidentes', ['proc']], [ehAno ? 'Cadastros no ano' : 'Cadastros no ciclo', 'cadastros', ['cad']], ['Total de operações', 'total', ['ops']],
      ['Monitoramentos', 'monitoramentos', ['ops']], ['Prazos lançados', 'prazos', ['pubTrat']], ['Publicações vinculadas', 'vinculos', ['ops']], ['Análises de ajuizamento', 'analises', ['conc']],
      ['Faturamentos solicitados', 'faturamentos', ['ops']], ['Descartadas / sem prazo', 'descartadas', ['ops']], ['Prazos cumpridos no prazo (%)', 'cumprimento', ['conc']]].filter((l) => !falta(l[2]).length);
    const cel = (v, f) => (v == null ? '—' : f === 'cumprimento' ? nf(v, 1) + '%' : nf(v));
    const tabela = `<div class="pn-scroll"><table class="pn-tb"><thead><tr><th></th>${cs.map((x) => `<th>${esc(Nm(x))}<div class="pn-leg">${esc(x.rotulo)}</div></th>`).join('')}<th>Variação</th></tr></thead><tbody>
      ${linhas.map(([r, f]) => { const d = a ? (f === 'cumprimento' ? (c[f] != null && a[f] != null ? c[f] - a[f] : null) : pc(c[f], a[f])) : null; return `<tr><td>${esc(r)}</td>${cs.map((x, j) => `<td class="pn-n ${j === i ? 'pn-sel' : ''}">${cel(x[f], f)}</td>`).join('')}<td class="pn-n">${d == null ? '—' : (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + nf(Math.abs(d), 1) + (f === 'cumprimento' ? ' p.p.' : '%')}</td></tr>`; }).join('')}</tbody></table></div>`;
    const g = c.porGrupo || [];
    const txt = [];
    if (a && !falta(['proc']).length && a.fichas) txt.push(`A carteira passou de ${nf(a.fichas)} para ${nf(c.fichas)} processos ativos (${nf(pc(c.fichas, a.fichas), 0)}%).`);
    if (a && !falta(['ops']).length && a.total) txt.push(`O volume de operações da Controladoria foi de ${nf(c.total)} eventos, ${c.total >= a.total ? 'acima' : 'abaixo'} dos ${nf(a.total)} d${ehAno ? 'o ano' : 'o ciclo'} anterior.`);
    if (c.parcial) txt.push((ehAno ? 'Ano' : 'Ciclo') + ' em andamento: os números cobrem só os meses já fechados.');
    return { html: `<div class="pn-grade"><section class="pn-card pn-c12"><div class="pn-cab"><div><h3>${ehAno ? 'Relatório anual' : 'Relatório do ciclo'}</h3><div class="pn-leg">${ehAno ? 'Consolidado de cada ano civil (janeiro a dezembro). Escolha um ano para ver o resumo e a comparação com o anterior.' : 'Cada ciclo reúne os meses do acompanhamento. Escolha um ciclo para ver o resumo e a comparação com o anterior.'}</div></div><button class="pn-btn pn-grp-ed" data-rel title="Abrir os slides do relatório para salvar em PDF">▣ Gerar relatório (PDF)</button></div>
        <div class="pn-ciclos">${chips}</div><p class="pn-ciclo-txt">${esc(txt.join(' '))}</p></section></div>
      <div class="pn-grade pn-grade5">${t('c-car', 'Carteira ativa', 'fichas', { sub: undefined })}${t('c-cad', ehAno ? 'Cadastros no ano' : 'Cadastros no ciclo', 'cadastros')}${t('c-tot', 'Total de operações', 'total')}${t('c-prz', 'Prazos lançados', 'prazos')}${t('c-ana', 'Análises de ajuizamento', 'analises')}</div>
      <div class="pn-grade pn-grade5">${t('c-mon', 'Monitoramentos', 'monitoramentos')}${t('c-vin', 'Publicações vinculadas', 'vinculos')}${t('c-fat', 'Faturamentos solicitados', 'faturamentos')}${t('c-des', 'Descartadas / sem prazo', 'descartadas', { bom: 'down' })}${t('c-cump', 'Prazos no prazo', 'cumprimento', { suf: '%', dec: 1, pp: true, delta: a && a.cumprimento != null && c.cumprimento != null ? c.cumprimento - a.cumprimento : null })}</div>
      <div class="pn-grade"><section class="pn-card pn-c12"><h3>Comparação entre ciclos</h3>${tabela}</section></div>
      <div class="pn-grade">${g.length ? card('g-cic-g', 'Carteira por cliente no fim do ciclo', 'Fichas ativas cadastradas até o fim do ciclo.', 'pn-c5') : ''}${card('g-cic-c', 'Evolução em números', 'Este ciclo e o anterior, lado a lado.', g.length ? 'pn-c7' : 'pn-c12', 'alto')}</div>`,
    depois() {
      if (g.length) grafico('g-cic-g', { type: 'bar', data: { labels: g.map((x) => x.nome), datasets: [barra(g.map((_, j) => COR_GRUPO[j % 4]), { label: 'Fichas ativas', data: g.map((x) => x.v), barThickness: 26 })] }, options: junta(HORIZ(), { plugins: { pnRotulos: { fmt: (v) => nf(v) } } }) });
      const ind = [['Cadastros', 'cadastros'], ['Monitoramentos', 'monitoramentos'], ['Prazos lançados', 'prazos'], ['Vínculos de publicação', 'vinculos'], ['Análises de ajuizamento', 'analises'], ['Faturamentos', 'faturamentos']];
      const ds = [barra(COR.cobre, { label: `${c.n}º ciclo`, data: ind.map((x) => c[x[1]]), barThickness: 14 })];
      if (a) ds.unshift(barra(COR.cinza, { label: `${a.n}º ciclo`, data: ind.map((x) => a[x[1]]), barThickness: 14 }));
      grafico('g-cic-c', { type: 'bar', data: { labels: ind.map((x) => x[0]), datasets: ds }, options: junta(HORIZ(), { plugins: { legend: legenda, pnRotulos: { fmt: (v) => nf(v) } } }) });
    } };
  }

  function pVolume() {
    const p = P(), e = p.essencial, todos = calc.painel(S.mes, null, S.modo === 'ano' ? 'ano' : undefined).essencial;
    return { html: blocoCarteira(e.carteira) + `<div class="pn-grade">${blocoOperacoes(e)}</div><div class="pn-grade">
      ${card('g-grupo', 'Carteira por grupo de trabalho', 'Processos ativos. Clique em um grupo para filtrar todo o painel.', 'pn-c4')}
      ${card('g-acao', 'Carteira por tipo de ação', 'Processos ativos', 'pn-c4')}
      ${card('g-trib', 'Carteira por tribunal', 'Processos ativos', 'pn-c4')}</div>
      <div class="pn-grade">
      ${card('g-cad', 'Cadastros por mês', 'Fichas novas no CPJ (principais e incidentes), pela data de ajuizamento.', 'pn-c4')}
      ${card('g-es', 'Entradas e saídas', 'Processos que entraram e que foram encerrados, por mês.', 'pn-c4')}
      ${card('g-pub', 'Publicações recebidas e tratadas', 'Por mês de recebimento.', 'pn-c4')}
      ${card('g-lag', 'Tempo médio de tratativa', 'Dias entre a publicação e o lançamento do prazo. Meta: até 1,5 dia.', 'pn-c4')}</div>`,
    depois() {
      const grupos = todos.porGrupo;
      grafico('g-grupo', { type: 'bar', data: { labels: grupos.map((x) => x.nome), datasets: [barra(grupos.map((x, i) => (S.grupo && S.grupo !== x.nome ? COR_GRUPO[i % 4] + '44' : COR_GRUPO[i % 4])), { label: 'Processos ativos', data: grupos.map((x) => x.v), barThickness: 28 })] },
        options: junta(HORIZ(), { plugins: { pnRotulos: { fmt: (v) => nf(v) + ' · ' + nf((v / todos.totalAtivos) * 100) + '%' } },
          onClick: (_e, els) => { if (els.length) { const g = grupos[els[0].index].nome; S.grupo = S.grupo === g ? null : g; render(); } }, onHover: (ev, els) => { ev.native.target.style.cursor = els.length ? 'pointer' : 'default'; } }) });
      const ac = topN(e.porAcao, 8), tr = topN(e.porTribunal, 7);
      altura('g-acao', ac.length); altura('g-trib', tr.length);
      grafico('g-acao', { type: 'bar', data: { labels: ac.map((x) => quebra(x.nome, 22)), datasets: [barra(COR.azul, { label: 'Processos ativos', data: ac.map((x) => x.v), barThickness: 18 })] }, options: HORIZ() });
      grafico('g-trib', { type: 'bar', data: { labels: tr.map((x) => x.nome), datasets: [barra(COR.azul, { label: 'Processos ativos', data: tr.map((x) => x.v), barThickness: 18 })] }, options: HORIZ() });
      grafico('g-cad', { data: { labels: p.mesesRot12, datasets: [barra(COR.violeta, { label: 'Cadastros', data: e.cadastros.serie })] }, options: junta(BASE, { plugins: { legend: legenda } }) });
      grafico('g-es', { data: { labels: p.mesesRot12, datasets: [barra(COR.azul, { label: 'Entraram', data: e.novos.serie }), barra(COR.cobre, { label: 'Encerrados', data: e.encerrados.serie })] }, options: junta(BASE, { plugins: { legend: legenda } }) });
      grafico('g-pub', { data: { labels: p.mesesRot12, datasets: [linha(COR.azul, { label: 'Recebidas', data: e.recebidas.serie }), linha(COR.cobre, { label: 'Tratadas', data: e.tratadas.serie })] }, options: junta(BASE, { plugins: { legend: legenda } }) });
      grafico('g-lag', { data: { labels: p.mesesRot12, datasets: [linha(COR.azul, { label: 'Dias (média)', data: e.lag.serie.map((x) => +x.toFixed(2)), fill: true, backgroundColor: COR.azul + '1a' }), tracejada(COR.cobre, 'Meta (1,5 dia)', 12, 1.5)] }, options: junta(BASE, { plugins: { legend: legenda } }) });
    } };
  }

  function pEquipe() {
    if (falta(['por']).length) return { html: `<div class="pn-grade">${aguarda('Produtividade por pessoa', ['por'], 'pn-c12')}</div>`, depois() {} };
    const p = P(), e = p.essencial, pr = e.produtividade;
    // 7 pessoas com cor própria + "Demais" (cinza) para a cauda; destacar uma pessoa esmaece as outras
    const ind = pr.filter((x) => corP(x.id) !== COR.cinza).sort((a, b) => ordemP.indexOf(a.id) - ordemP.indexOf(b.id));
    const cauda = pr.filter((x) => corP(x.id) === COR.cinza);
    const gr = ind.map((x) => ({ ids: [x.id], nome: x.nome, cor: corP(x.id), serie: x.serie, v: x.concluidas }));
    if (cauda.length) gr.push({ ids: cauda.map((x) => x.id), nome: cauda.length === 1 ? cauda[0].nome : `Demais pessoas (${cauda.length})`, cor: COR.cinza,
      serie: cauda[0].serie.map((_, i) => cauda.reduce((s, x) => s + x.serie[i], 0)), v: cauda.reduce((s, x) => s + x.concluidas, 0) });
    const alpha = (g) => (S.pessoa && !g.ids.includes(S.pessoa) ? '33' : '');
    const linhas = pr.slice().sort((a, b) => b.concluidas - a.concluidas).map((x) => {
      const d = x.anterior ? ((x.concluidas - x.anterior) / x.anterior) * 100 : null;
      const est = x.pctPrazo == null ? 'neutro' : x.pctPrazo >= 97 ? 'bom' : x.pctPrazo >= 93 ? 'atencao' : 'critico';
      return `<tr data-id="${x.id}" class="${S.pessoa === x.id ? 'sel' : ''}"><td><span class="pn-dot" style="background:${corP(x.id)}"></span><b>${esc(x.nome)}</b></td><td>${PAPEL[x.papel] || ''}</td>
        <td class="n"><b>${nf(x.concluidas)}</b></td><td class="n">${d == null ? '—' : (d >= 0 ? '▲ ' : '▼ ') + nf(Math.abs(d), 1) + '%'}</td>
        <td><div class="pn-bar"><i style="width:${Math.min(100, x.pctPrazo || 0)}%;background:${corP(x.id)}"></i></div></td><td><span class="pn-pill ${est}">${x.pctPrazo == null ? '—' : nf(x.pctPrazo, 1) + '%'}</span></td></tr>`;
    }).join('');
    return { html: `<div class="pn-grade">
      ${card('g-prod', 'Tarefas concluídas por pessoa', 'Últimos 12 meses. Clique em uma pessoa na tabela para destacá-la.', 'pn-c8', 'alto')}
      ${card('g-part', 'Quem executou em ' + (S.modo === 'ano' ? S.mes.slice(0, 4) : mesNome(S.mes)), 'Participação nas tarefas do mês.', 'pn-c4', 'alto')}</div>
      <div class="pn-grade"><section class="pn-card pn-c12"><h3>Produtividade no mês</h3><div class="pn-leg">Tarefas concluídas, variação sobre o mês anterior e percentual concluído dentro do prazo.</div>
      <table class="pn-tb"><thead><tr><th>Pessoa</th><th>Papel</th><th class="n">Concluídas</th><th class="n">vs mês anterior</th><th>No prazo</th><th></th></tr></thead><tbody>${linhas}</tbody></table></section></div>`,
    depois() {
      grafico('g-prod', { data: { labels: p.mesesRot12, datasets: gr.map((g) => barra(g.cor + alpha(g), { label: g.nome, data: g.serie, stack: 's', borderRadius: 0, maxBarThickness: 38 })) },
        options: junta(BASE, { plugins: { legend: legenda }, scales: { x: { stacked: true }, y: { stacked: true } } }) });
      grafico('g-part', { type: 'doughnut', data: { labels: gr.map((g) => g.nome), datasets: [{ data: gr.map((g) => g.v), backgroundColor: gr.map((g) => g.cor + alpha(g)), borderColor: '#fff', borderWidth: 2, hoverOffset: 6, label: 'Tarefas' }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: legenda, tooltip: BASE.plugins.tooltip } } });
      host.querySelectorAll('.pn-tb tr[data-id]').forEach((tr) => tr.addEventListener('click', () => { S.pessoa = S.pessoa === tr.dataset.id ? null : tr.dataset.id; render(); }));
    } };
  }

  function pPrazos() {
    const p = P(), v = p.evolucao, N = S.nivel;
    const w = 'pn-c3', t = (n) => (n > 0 ? 'atencao' : 'bom');
    const k = K('v7', 'Vencem em 7 dias', v.aVencer.d7, { sub: 'prazos críticos', cls: w }) + K('v15', 'Vencem em 15 dias', v.aVencer.d15, { sub: 'incluindo os 7 dias', cls: w })
      + K('v30', 'Vencem em 30 dias', v.aVencer.d30, { sub: 'carga do próximo mês', cls: w })
      + (falta(['abertas']).length ? aguarda('Vencidos em aberto', ['abertas'], w, true) : `<section class="pn-card pn-kpi ${w}"><div class="pn-kpi-r">Vencidos em aberto</div><div class="pn-kpi-v">${nf(v.vencidos)}</div><span class="pn-pill ${t(v.vencidos)}">${v.vencidos ? '! Exige tratativa imediata' : '✓ Nenhum prazo vencido'}</span></section>`);
    const cal = calendario(v.calendario);
    const lista = v.proximos.filter((x) => !S.dia || x.fatal === S.dia).slice(0, 40);
    const tb = lista.map((x) => `<tr><td><b>${dBR(x.fatal)}</b></td><td>${esc(x.numero)}</td><td>${esc(x.tipo)}</td><td>${esc(x.grupo)}</td><td>${esc(x.resp)}</td><td class="n"><span class="pn-pill ${x.dias <= 3 ? 'critico' : x.dias <= 7 ? 'atencao' : 'neutro'}">${x.dias}d</span></td></tr>`).join('');
    void N;
    return { html: `<div class="pn-grade">${k}</div><div class="pn-grade">
      ${card('g-cump', 'Prazos cumpridos dentro do prazo', 'Por mês de vencimento. Meta do ciclo: 98%.', 'pn-c7')}
      ${card('g-tipo', 'Prazos abertos por tipo', 'Todos os prazos em aberto ao fim do mês.', 'pn-c5', 'alto')}</div>
      <div class="pn-grade">${falta(['abertas']).length ? aguarda('Calendário e próximos prazos', ['abertas'], 'pn-c12') : `<section class="pn-card pn-c5"><h3>Vencimentos de ${mesNome(v.calendario.mes)}</h3><div class="pn-leg">Quantidade de prazos em aberto por dia. Clique em um dia para listar.</div>${cal}</section>
      <section class="pn-card pn-c7"><h3>Próximos prazos ${S.dia ? '· ' + dBR(S.dia) + ' <button class="pn-tab" data-limpa-dia>limpar</button>' : ''}</h3><div class="pn-leg">Em ordem de vencimento${S.dia ? '' : '. Mostrando os 40 primeiros'}.</div>
      <div class="pn-scroll"><table class="pn-tb"><thead><tr><th>Vence</th><th>Processo</th><th>Tipo</th><th>Grupo</th><th>Responsável</th><th class="n">Faltam</th></tr></thead><tbody>${tb || '<tr><td colspan="6">Nenhum prazo nesta data.</td></tr>'}</tbody></table></div></section>`}</div>
      <div class="pn-grade">${card('g-resp', 'Prazos abertos por responsável', 'Em destaque os que vencem em até 7 dias.', 'pn-c6')}${card('g-venc', 'Prazos vencidos em aberto', 'Ao fim de cada mês. O ideal é zero.', 'pn-c6')}</div>`,
    depois() {
      grafico('g-cump', { data: { labels: p.mesesRot12, datasets: [linha(COR.azul, { label: 'Cumpridos no prazo (%)', data: v.cumprimento.serie.map((x) => +x.toFixed(1)), fill: true, backgroundColor: COR.azul + '1a' }), tracejada(COR.cobre, 'Meta do ciclo (98%)', 12, 98)] },
        options: junta(BASE, { plugins: { legend: legenda }, scales: { y: { beginAtZero: false, suggestedMin: 85, suggestedMax: 100 } } }) });
      const tp = topN(v.tiposAbertos, 8);
      altura('g-tipo', tp.length);
      grafico('g-tipo', { type: 'bar', data: { labels: tp.map((x) => quebra(x.nome, 22)), datasets: [barra(COR.azul, { label: 'Prazos abertos', data: tp.map((x) => x.v), barThickness: 18 })] }, options: HORIZ() });
      grafico('g-resp', { data: { labels: v.porResp.map((x) => x.nome.split(' ').slice(0, 2).join(' ')), datasets: [
        barra(COR.cobre, { label: 'Vencem em até 7 dias', data: v.porResp.map((x) => x.criticos), stack: 'r', borderRadius: 0 }),
        barra(COR.azulClaro, { label: 'Demais prazos abertos', data: v.porResp.map((x) => x.v - x.criticos), stack: 'r', borderRadius: 0 })] },
        options: junta(BASE, { plugins: { legend: legenda }, scales: { x: { stacked: true }, y: { stacked: true } } }) });
      grafico('g-venc', { data: { labels: p.mesesRot12, datasets: [barra(p.evolucao.vencidosSerie.map((x) => (x ? COR.ruim : COR.azul)), { label: 'Vencidos em aberto', data: v.vencidosSerie })] }, options: junta(BASE, { scales: { y: { suggestedMax: 6, ticks: { precision: 0 } } } }) });
      host.querySelectorAll('.pn-dia.tem').forEach((b) => b.addEventListener('click', () => { S.dia = S.dia === b.dataset.dia ? null : b.dataset.dia; render(); }));
      const lp = host.querySelector('[data-limpa-dia]'); if (lp) lp.addEventListener('click', () => { S.dia = null; render(); });
    } };
  }
  function calendario(c) {
    const [ano, mes] = c.mes.split('-').map(Number), ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
    const inicio = (new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay() + 6) % 7;
    const max = Math.max(1, ...Object.values(c.dias));
    const cor = (t) => (t < 0.5 ? mistura([204, 227, 253], [37, 125, 224], t * 2) : mistura([37, 125, 224], [14, 61, 126], (t - 0.5) * 2));
    let h = '<div class="pn-cal">' + ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => `<b>${d}</b>`).join('') + '<span class="pn-dia vazio"></span>'.repeat(inicio);
    for (let d = 1; d <= ultimo; d++) {
      const iso = c.mes + '-' + String(d).padStart(2, '0'), n = c.dias[iso] || 0;
      h += n ? `<button class="pn-dia tem ${S.dia === iso ? 'sel' : ''}" data-dia="${iso}" style="background:${cor(n / max)}" title="${n} prazo(s) em ${dBR(iso)}"><strong>${n}</strong>${d}</button>` : `<span class="pn-dia">${d}</span>`;
    }
    return h + `</div><div class="pn-escala">menos<span></span>mais prazos no dia</div>`;
  }
  const mistura = (a, b, t) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`;

  function pAjuiz() {
    if (falta(['proc']).length) return { html: `<div class="pn-grade">${aguarda('Curva de ajuizamento', ['proc'], 'pn-c12')}</div>`, depois() {} };
    const p = P(), a = p.evolucao.ajuizamento, e = p.essencial;
    const ult = a.serie.length - 1, mmAtual = a.mm3[ult], prev1 = a.previsao[0];
    const k = K('n', 'Novos no mês', e.novos.v, { delta: e.novos.delta, serie: e.novos.serie, cor: COR.cobre })
      + K('mm', 'Média móvel de 3 meses', mmAtual, { dec: 1, sub: 'suaviza o ruído mensal', serie: a.mm3.slice(-12).map((x) => x || 0), cor: COR.azul })
      + K('yoy', 'Semestre vs mesmo semestre do ano anterior', a.yoy == null ? 0 : a.yoy, { suf: '%', dec: 1, sub: a.yoy > 0 ? '▲ carteira em crescimento' : '▼ carteira em retração' })
      + K('prev', 'Projeção para ' + mesNome(prev1.m), prev1.v, { sub: `faixa de ${prev1.lo} a ${prev1.hi} processos` });
    const rot = p.mesesRot24.concat(a.previsao.map((x) => mesCurto(x.m)));
    const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    return { html: `<div class="pn-grade">${k}</div><div class="pn-grade">
      ${card('g-curva', 'Curva de ajuizamento', 'Processos novos por mês (24 meses), média móvel de 3 meses e projeção dos próximos 3 meses.', 'pn-c8', 'alto')}
      ${card('g-saz', 'Sazonalidade', `${a.sazonal.anoAtual} comparado a ${a.sazonal.anoAnterior}, mês a mês.`, 'pn-c4', 'alto')}</div>`,
    depois() {
      const nul = Array(a.previsao.length).fill(null);
      grafico('g-curva', { data: { labels: rot, datasets: [
        barra(COR.azul, { label: 'Novos processos', data: a.serie.concat(nul), order: 2 }),
        linha(COR.cobre, { label: 'Média móvel (3 meses)', data: a.mm3.concat(nul), order: 1 }),
        barra(COR.azulClaro, { label: 'Projeção', data: Array(a.serie.length).fill(null).concat(a.previsao.map((x) => x.v)), order: 2, borderColor: COR.azul, borderWidth: 1.5, borderDash: [4, 3] })] },
        options: junta(BASE, { plugins: { legend: legenda, tooltip: { callbacks: { afterBody: (it) => { const i = it[0].dataIndex - a.serie.length; return i >= 0 ? `Faixa provável: ${a.previsao[i].lo} a ${a.previsao[i].hi}` : ''; } } } }, scales: { x: { ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 14 } } } }) });
      grafico('g-saz', { data: { labels: meses, datasets: [linha(COR.cinza, { label: String(a.sazonal.anoAnterior), data: a.sazonal.anterior }), linha(COR.cobre, { label: String(a.sazonal.anoAtual), data: a.sazonal.atual, borderWidth: 2.5, pointRadius: 3 })] },
        options: junta(BASE, { plugins: { legend: legenda } }) });
    } };
  }

  function pMetas() {
    const p = P(), v = p.evolucao, e = p.essencial, g = p.estrategico, N = S.nivel;
    const fmt = (m, x) => (m.id === 'lag' ? nf(x, 1) : m.id === 'vencidos' ? nf(x) : nf(x, m.un === '%' ? 1 : 0)) + m.un;
    const REQM = { cumprimento: ['conc'], lag: ['lag'], dependencia: ['por', 'socio'], ocupacao: ['por', 'cap'], vencidos: ['conc', 'abertas'] };
    const metas = v.metas.filter((m) => !falta(REQM[m.id]).length && (N >= 3 || (m.id !== 'dependencia' && m.id !== 'ocupacao'))).map((m) => `<div class="pn-meta"><b>${esc(m.nome)}</b><span class="pn-pill ${m.ok ? 'bom' : 'atencao'}">${m.ok ? '✓ Meta atingida' : '! Abaixo da meta'}</span>
      <div class="pn-bar"><i style="width:${Math.round(m.prog * 100)}%;background:${m.ok ? COR.bom : COR.aviso}"></i></div><small>Resultado: <b>${fmt(m, m.v)}</b></small><small style="text-align:right">Meta: ${m.sentido === 'min' ? 'no mínimo' : 'no máximo'} ${fmt(m, m.alvo)}</small></div>`).join('');
    const lin = [];
    if (!falta(['proc']).length) lin.push(['Processos novos', e.novos.prev, e.novos.v, 0, null]);
    if (!falta(['pubTrat']).length) lin.push(['Publicações tratadas', e.tratadas.prev, e.tratadas.v, 0, 'up']);
    if (!falta(['conc']).length) lin.push(['Tarefas concluídas', e.concluidas.prev, e.concluidas.v, 0, 'up'], ['Prazos cumpridos (%)', v.cumprimento.prev, v.cumprimento.v, 1, 'up']);
    if (!falta(['lag']).length) lin.push(['Tempo de tratativa (dias)', e.lag.prev, e.lag.v, 1, 'down']);
    if (N >= 3 && !falta(['por', 'socio']).length) lin.push(['Dependência do sócio (%)', g.dependencia.prev, g.dependencia.v, 1, 'down']);
    if (N >= 3 && !falta(['por', 'cap']).length) lin.push(['Ocupação da equipe (%)', g.ocupacao.prev, g.ocupacao.v, 0, 'down']);
    const tb = lin.map(([n, a, b, d, bom]) => { const dd = b - a, t = tom(dd, bom); return `<tr><td>${n}</td><td class="n">${nf(a, d)}</td><td class="n"><b>${nf(b, d)}</b></td><td class="n"><span class="pn-delta ${t}">${Math.abs(dd) < 0.05 ? '■' : dd > 0 ? '▲' : '▼'} ${nf(Math.abs(dd), d)}</span></td></tr>`; }).join('');
    return { html: `<div class="pn-grade"><section class="pn-card pn-c7"><h3>Metas do ciclo</h3><div class="pn-leg">Indicadores combinados com o escritório para o ciclo de acompanhamento em curso.</div>${metas || '<p class="pn-vazio">As metas aparecem conforme os relatórios correspondentes chegam.</p>'}</section>
      <section class="pn-card pn-c5"><h3>${ANOM() ? 'Comparativo ano a ano' : 'Comparativo mês a mês'}</h3><div class="pn-leg">${ANOM() ? (+S.mes.slice(0, 4) - 1) + ' e ' + S.mes.slice(0, 4) + ' (mesmo período).' : mesNome(D.mesAdd(S.mes, -1)) + ' e ' + mesNome(S.mes) + '.'}</div>
      <table class="pn-tb"><thead><tr><th>Indicador</th><th class="n">${ANOM() ? +S.mes.slice(0, 4) - 1 : mesCurto(D.mesAdd(S.mes, -1))}</th><th class="n">${ANOM() ? S.mes.slice(0, 4) : mesCurto(S.mes)}</th><th class="n">Variação</th></tr></thead><tbody>${tb}</tbody></table></section></div>`, depois() {} };
  }

  function pGov() {
    if (falta(['por', 'cap']).length) return { html: `<div class="pn-grade">${aguarda('Governança e capacidade operacional', ['por', 'cap'], 'pn-c12')}</div>`, depois() {} };
    const p = P(), g = p.estrategico, d = g.dependencia;
    const sem = g.semaforos.map((s) => `<section class="pn-card pn-sem pn-c4"><div class="pn-kpi-r">${s.nome}</div><div class="pn-kpi-v" data-n="${s.v}" data-dec="1" data-suf="%">${nf(s.v, 1)}<small>%</small></div>
      <span class="pn-st ${s.est}">${{ bom: '✓ Saudável', atencao: '! Atenção', critico: '✕ Crítico' }[s.est]}</span><p>${s.regra}</p></section>`).join('');
    const tipos = g.tiposSocio.map((x) => `<tr><td>${esc(x.nome)}</td><td class="n"><b>${x.v}</b></td></tr>`).join('');
    return { html: `<div class="pn-grade">${sem}</div><div class="pn-grade">
      ${card('g-dep', 'Dependência do sócio', 'Percentual das tarefas do mês executadas pelo próprio sócio.', 'pn-c7')}
      <section class="pn-card pn-c5"><h3>Onde o sócio ainda executa</h3><div class="pn-leg">Tipos de tarefa mais executados por ele nos últimos 3 meses.</div>
        <table class="pn-tb"><thead><tr><th>Tipo de tarefa</th><th class="n">Tarefas</th></tr></thead><tbody>${tipos}</tbody></table>
        <p class="pn-sim-msg ${g.criticos.socio ? 'alerta' : ''}" style="margin-top:14px">${g.criticos.socio ? `<b>${g.criticos.socio} de ${g.criticos.total}</b> prazos críticos (até 7 dias) estão com o sócio.` : 'Nenhum prazo crítico está com o sócio.'}</p></section></div>
      <div class="pn-grade">${card('g-ocp', 'Ocupação por pessoa', 'Tarefas concluídas no mês sobre a capacidade mensal de cada uma.', 'pn-c6')}${card('g-ocs', 'Ocupação da equipe', 'Últimos 12 meses. Faixa saudável: até 85%.', 'pn-c6')}</div>
      <div class="pn-grade"><section class="pn-card pn-c12 pn-sim"><h3>Simulador de crescimento</h3><div class="pn-leg">E se a carteira crescer? Arraste para ver o efeito na ocupação da equipe, com a capacidade atual.</div>
        <div class="pn-grade" style="margin:0"><div class="pn-c6"><label style="font-size:13px;font-weight:600">Crescimento do volume: <b id="pn-sim-v">${S.sim}%</b></label><input type="range" min="0" max="60" step="5" value="${S.sim}" id="pn-sim-r">
          <div class="pn-sim-res" id="pn-sim-res"></div><div class="pn-sim-msg" id="pn-sim-msg"></div></div>
        <div class="pn-c6"><div class="pn-graf baixo" style="height:250px"><canvas id="g-sim"></canvas></div></div></div></section></div>`,
    depois() {
      const lim = (v, r) => tracejada(r, '', 12, v);
      grafico('g-dep', { data: { labels: p.mesesRot12, datasets: [linha(COR.musgo, { label: '% executado pelo sócio', data: d.serie.map((x) => +x.toFixed(1)), fill: true, backgroundColor: COR.musgo + '14' }),
        Object.assign(lim(20, COR.bom), { label: 'Limite saudável (20%)' }), Object.assign(lim(30, COR.ruim), { label: 'Limite de atenção (30%)' })] },
        options: junta(BASE, { plugins: { legend: legenda }, scales: { y: { suggestedMax: 40 } } }) });
      const cp = g.capacidadePessoas;
      grafico('g-ocp', { data: { labels: cp.map((x) => x.nome.split(' ')[0]), datasets: [barra(cp.map((x) => (x.ocup > 100 ? COR.ruim : x.ocup > 85 ? COR.aviso : COR.azul)), { label: 'Ocupação (%)', data: cp.map((x) => +x.ocup.toFixed(0)) }), Object.assign(tracejada(COR.cobre, 'Limite saudável (85%)', cp.length, 85), { type: 'line' })] },
        options: junta(BASE, { plugins: { legend: Object.assign({}, legenda, { labels: Object.assign({}, legenda.labels, { filter: (i) => i.datasetIndex === 1 }) }) }, scales: { y: { suggestedMax: 120 } } }) });
      grafico('g-ocs', { data: { labels: p.mesesRot12, datasets: [linha(COR.violeta, { label: 'Ocupação da equipe (%)', data: g.ocupacao.serie.map((x) => +x.toFixed(0)), fill: true, backgroundColor: COR.violeta + '1a' }), tracejada(COR.cobre, 'Limite saudável (85%)', 12, 85)] },
        options: junta(BASE, { plugins: { legend: legenda }, scales: { y: { suggestedMax: 110 } } }) });
      const sim = grafico('g-sim', { type: 'bar', data: { labels: ['Hoje', 'Com o crescimento', 'Sem o sócio executando'], datasets: [barra(COR.azul, { label: 'Ocupação da equipe (%)', data: [0, 0, 0] }), Object.assign(tracejada(COR.cobre, 'Limite saudável (85%)', 3, 85), { type: 'line' })] },
        options: junta(BASE, { plugins: { legend: legenda }, scales: { x: { ticks: { autoSkip: false, maxRotation: 0 } }, y: { suggestedMax: 150 } } }) });
      const atualiza = () => {
        const r = g.simular(S.sim), hoje = g.ocupacao.v;
        host.querySelector('#pn-sim-v').textContent = S.sim + '%';
        host.querySelector('#pn-sim-res').innerHTML = `<div><small>Ocupação projetada</small><strong>${nf(r.ocup)}%</strong></div><div><small>Pessoas a mais para voltar a 85%</small><strong>${r.pessoas}</strong></div><div><small>Se o sócio deixar de executar</small><strong>${nf(r.ocupSemSocio)}%</strong></div>`;
        const m = host.querySelector('#pn-sim-msg');
        m.className = 'pn-sim-msg' + (r.ocup > 85 ? ' alerta' : '');
        m.textContent = r.ocup <= 85 ? `Com +${S.sim}% de volume a equipe atual ainda opera dentro da faixa saudável.`
          : `Com +${S.sim}% de volume, a equipe passa de 85% de ocupação: é o momento de planejar ${r.pessoas} pessoa(s) a mais, antes que o cumprimento de prazos caia.`;
        sim.data.datasets[0].data = [hoje, r.ocup, r.ocupSemSocio].map((x) => +x.toFixed(0));
        sim.data.datasets[0].backgroundColor = [hoje, r.ocup, r.ocupSemSocio].map((x) => (x > 100 ? COR.ruim : x > 85 ? COR.aviso : COR.azul));
        sim.update();
      };
      host.querySelector('#pn-sim-r').addEventListener('input', (ev) => { S.sim = +ev.target.value; atualiza(); });
      atualiza();
    } };
  }

  function pReco() {
    const rs = (M.recomendacoes || []).slice().reverse();
    const cor = { Alta: 'critico', Média: 'atencao', Baixa: 'neutro' }, sit = { Nova: 'neutro', 'Em andamento': 'atencao', Concluída: 'bom' };
    return { html: `<div class="pn-grade"><section class="pn-card pn-c12"><h3>Recomendações trimestrais da KARIA</h3><div class="pn-leg">Leitura estratégica dos indicadores para o sócio decidir: o que fazer, em que ordem e com que prioridade.</div></section></div>
      ${rs.map((t) => `<div class="pn-tri"><h4>${esc(t.trimestre)}</h4>${t.itens.map((i) => `<div class="pn-rec-item"><h5>${esc(i.titulo)} <span class="pn-pill ${cor[i.prioridade] || 'neutro'}">Prioridade ${esc(i.prioridade)}</span><span class="pn-pill ${sit[i.situacao] || 'neutro'}">${esc(i.situacao)}</span></h5><p>${esc(i.texto)}</p></div>`).join('')}</div>`).join('')}`, depois() {} };
  }

  const PAGINAS = { visao: pVisao, volume: pVolume, ciclos: pCiclos, equipe: pEquipe, prazos: pPrazos, ajuiz: pAjuiz, metas: pMetas, gov: pGov, reco: pReco };

  /* ---- render ---- */
  function contar() {
    corpo.querySelectorAll('.pn-kpi-v[data-n]').forEach((el) => {
      const alvo = +el.dataset.n, dec = +el.dataset.dec || 0, suf = el.dataset.suf || '', t0 = performance.now();
      const pinta = (x) => { el.innerHTML = nf(x, dec) + (suf ? `<small>${suf}</small>` : ''); };
      (function f(t) { const k = Math.min(1, (t - t0) / 700); pinta(alvo * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0);
      setTimeout(() => pinta(alvo), 900);
    });
  }
  function render() {
    limpar(); sparks.length = 0;
    const aba = ABAS.find((a) => a.id === S.aba);
    selMes.value = S.mes;
    host.querySelectorAll('[data-modo]').forEach((b) => b.classList.toggle('on', b.dataset.modo === S.modo));
    const bA = host.querySelector('[data-mes="-1"]'), bP = host.querySelector('[data-mes="1"]');
    bA.title = ANOM() ? 'Ano anterior' : 'Mês anterior'; bP.title = ANOM() ? 'Próximo ano' : 'Próximo mês';
    bA.disabled = ANOM() ? S.mes.slice(0, 4) <= calc.meses[0].slice(0, 4) : S.mes <= calc.meses[0];
    bP.disabled = ANOM() ? S.mes.slice(0, 4) >= fim(calc.meses).slice(0, 4) : S.mes >= fim(calc.meses);
    host.querySelectorAll('[data-nivel]').forEach((b) => b.classList.toggle('on', +b.dataset.nivel === S.nivel));
    $('.pn-abas').innerHTML = ABAS.map((a) => `<button class="pn-aba ${a.id === S.aba ? 'on' : ''} ${nivelOk(a.nivel) ? '' : 'trava'}" data-aba="${a.id}">${nivelOk(a.nivel) ? '' : '🔒 '}${a.nome}<span class="pn-nv">${NIVEIS[a.nivel]}</span></button>`).join('');
    $('.pn-filtro').innerHTML = S.grupo ? `<span class="pn-chip">Filtro: grupo ${esc(S.grupo)} <button data-limpa title="Remover filtro">✕</button></span><span class="pn-dica">Todos os indicadores abaixo consideram só este grupo.</span>` : (S.aba === 'volume' ? '<span class="pn-dica">Dica: clique em um grupo para filtrar todo o painel.</span>' : '');
    const pg = PAGINAS[S.aba](); pagina = pg;
    const bloq = !nivelOk(aba.nivel);
    if (ANOM()) pg.html = pg.html.replace(/Comparativo mês a mês/g, 'Comparativo ano a ano').replace(/vs mês anterior/g, 'vs ano anterior').replace(/sobre o mês anterior/g, 'sobre o ano anterior').replace(/\b(no|do|ao fim do|de cada) mês\b/g, '$1 ano').replace(/Valores do mês/g, 'Valores do ano').replace(/Produtividade no mês/g, 'Produtividade no ano').replace(/tarefas do mês/g, 'tarefas do ano').replace(/Novos no mês/g, 'Novos no ano').replace(/Últimos 12 meses/g, 'Mês a mês no ano').replace(/dos últimos 12 meses/g, 'mês a mês no ano');
    corpo.innerHTML = bloq
      ? `<div class="pn-bloq"><div class="pn-pagina">${pg.html}</div><div class="pn-trava"><div class="pn-trava-card"><div class="pn-cad">🔒</div><h3>Disponível a partir do nível ${NIVEIS[aba.nivel]}</h3><p>Esta parte do painel faz parte do Acompanhamento Estratégico no nível ${NIVEIS[aba.nivel]}.</p><ul>${TRAVA[aba.nivel].map((x) => `<li>${x}</li>`).join('')}</ul>${fixo ? '' : `<button data-ver="${aba.nivel}">Ver como fica no nível ${NIVEIS[aba.nivel]}</button>`}</div></div></div>`
      : `<div class="pn-pagina">${pg.html}</div>`;
    sparks.forEach(([id, serie, cor]) => spark('sp-' + id, serie, cor));
    pg.depois();
    if (!bloq) contar();
  }
  function irMes(m) { if (calc.meses.includes(m)) { S.mes = m; S.modo = 'mes'; S.dia = null; render(); } }
  function irAnoNav(a) { const m = ultimoDe(a); if (m) { S.mes = m; S.modo = 'ano'; S.dia = null; render(); } }
  function irAba(id) { S.aba = id; S.dia = null; render(); }
  function irNivel(n) { S.nivel = n; render(); }

  /* ---- eventos ---- */
  host.addEventListener('click', (ev) => {
    const t = ev.target.closest('button'); if (!t) return;
    if (t.dataset.aba) { pararTour(); irAba(t.dataset.aba); }
    else if (t.dataset.nivel) { pararTour(); irNivel(+t.dataset.nivel); }
    else if (t.hasAttribute('data-rel')) { const cs = (S.visao === 'ano' ? P().essencial.anos : P().essencial.ciclos) || []; if (cs.length && window.PainelRelatorio) PainelRelatorio.abrir({ ciclos: cs, i: S.ciclo == null ? cs.length - 1 : S.ciclo, cliente: M.cliente.nome, nota: M.notaEscopo, dadosAte: M.dadosAte }); }
    else if (t.dataset.ciclo) { S.ciclo = +t.dataset.ciclo; render(); }
    else if (t.dataset.visao) { S.visao = t.dataset.visao; S.ciclo = null; render(); }
    else if (t.dataset.modo) { pararTour(); if (t.dataset.modo === 'ano') irAnoNav(S.mes.slice(0, 4)); else irMes(S.mes); }
    else if (t.dataset.mes) { if (ANOM()) { const i = anosAsc.indexOf(S.mes.slice(0, 4)) + +t.dataset.mes; if (anosAsc[i]) irAnoNav(anosAsc[i]); } else { const i = calc.meses.indexOf(S.mes) + +t.dataset.mes; if (calc.meses[i]) irMes(calc.meses[i]); } }
    else if (t.dataset.ver) { irNivel(+t.dataset.ver); }
    else if (t.hasAttribute('data-limpa')) { S.grupo = null; render(); }
    else if (t.dataset.tab) {
      const box = host.querySelector('#box-' + t.dataset.tab), tb = host.querySelector('#tb-' + t.dataset.tab);
      const ch = charts.find((c) => c.canvas.id === t.dataset.tab);
      if (!tb.hidden) { tb.hidden = true; box.hidden = false; t.textContent = '▤ Tabela'; }
      else if (ch) { tb.innerHTML = tabelaDe(ch); tb.hidden = false; box.hidden = true; t.textContent = '◔ Gráfico'; }
    } else if (t.hasAttribute('data-tour')) { S.tour ? pararTour() : iniciarTour(); }
    else if (t.hasAttribute('data-rec')) { alternarRec(); }
    else if (t.hasAttribute('data-pdf')) { window.print(); }
  });
  arvB.addEventListener('click', (e) => { e.stopPropagation(); arvP.hidden = !arvP.hidden; });
  arvP.addEventListener('click', (e) => { e.stopPropagation(); const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.ano) { const ms = t.nextElementSibling, ab = ms.hidden; arvP.querySelectorAll('.pn-arv-ms').forEach((x) => { x.hidden = true; x.previousElementSibling.setAttribute('aria-expanded', false); x.previousElementSibling.firstElementChild.textContent = '▸'; }); ms.hidden = !ab; t.setAttribute('aria-expanded', ab); t.firstElementChild.textContent = ab ? '▾' : '▸'; }
    else if (t.dataset.m) { arvP.hidden = true; pararTour(); irMes(t.dataset.m); }
    else if (t.dataset.a) { arvP.hidden = true; pararTour(); irAnoNav(t.dataset.a); } });
  document.addEventListener('click', () => { arvP.hidden = true; });

  function alternarRec(v) { S.rec = v == null ? !S.rec : v; host.classList.toggle('rec', S.rec); const b = $('[data-rec]'); if (b) b.classList.toggle('on', S.rec); setTimeout(() => charts.forEach((c) => c.resize()), 50); }
  function iniciarTour() {
    S.tour = 0; host.classList.add('touring'); $('[data-tour]').classList.add('on'); $('[data-tour]').textContent = '■ Parar';
    if (fixo) S.nivel = Math.max(S.nivel, 1);
    const passo = () => {
      const s = TOUR[S.tour % TOUR.length]; if (!fixo) S.nivel = s.n; else if (s.n > S.nivel) { S.tour++; return passo(); }
      S.aba = s.aba; S.dia = null; render();
      $('.pn-legenda').textContent = s.txt;
      const barra = $('.pn-tour i'); barra.style.transition = 'none'; barra.style.width = '0'; void barra.offsetWidth; barra.style.transition = 'width 7s linear'; barra.style.width = '100%';
      S.tour++;
      timerTour = setTimeout(passo, 7000);
    };
    passo();
  }
  function pararTour() {
    if (S.tour == null) return;
    clearTimeout(timerTour); S.tour = null; host.classList.remove('touring');
    const b = $('[data-tour]'); b.classList.remove('on'); b.textContent = '▶ Tour';
  }
  const tecla = (ev) => {
    if (!document.body.contains(host) || host.offsetParent === null || /INPUT|SELECT|TEXTAREA/.test((ev.target || {}).tagName || '')) return;
    if (ev.key === 'g' || ev.key === 'G') alternarRec();
    else if (ev.key === 't' || ev.key === 'T') (S.tour == null ? iniciarTour() : pararTour());
    else if (ev.key === 'Escape') { pararTour(); alternarRec(false); }
  };
  document.addEventListener('keydown', tecla);

  // impressão: monta todas as páginas liberadas para o PDF e volta ao que estava na tela
  window.addEventListener('beforeprint', () => { if (!host.offsetParent) return; host._antes = S.aba; });
  window.addEventListener('afterprint', () => { if (host._antes) { S.aba = host._antes; render(); host._antes = null; } });

  if (opts.rec) alternarRec(true);
  // o Chart.js mede os textos ao criar o gráfico: espera as fontes da marca para não cortar rótulos
  const fontes = document.fonts && document.fonts.load ? Promise.race([Promise.all(["400 11px Poppins", "600 11px Poppins", "700 14px Montserrat"].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2000))]) : Promise.resolve();
  fontes.then(() => { render(); if (opts.tour) setTimeout(iniciarTour, 400); });
  return { irAba, irNivel, irMes, iniciarTour, pararTour, alternarRec, estado: S, calc, render };
}

raiz.Paineis = { montar, NIVEIS };
})(window);
