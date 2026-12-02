/* ===== CONFERÊNCIA DE PRAZOS: agenda do cliente x lista do eproc =====
   A usuária exporta a agenda completa do sistema do cliente e cola a lista
   "Com prazo (abertos)" do eproc. Nada aqui acessa o tribunal.
   Usa do index.html: SB, selectTudo, parseRows, parseDate, escH, showToast. */
(function(raiz){
'use strict';

const CNJ_LINHA = /^[ \t]*(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4})/;
const CABECALHO = /Lista de Processos\s*\((\d+)\s*registros?(?:\s*-\s*(\d+)\s*a\s*(\d+))?\)/i;

const digitos = s => String(s || '').replace(/\D/g, '');
const cnjDe = s => { const d = digitos(s); return d.length === 20 ? d : ''; };
const tribunalDe = cnj => cnj.slice(13, 16);               // J + TR (ex.: 824 = TJSC)
const isoDeBR = s => { const m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };
const brDeIso = s => s ? s.split('-').reverse().join('/') : '—';

/* ---------- leitura do texto colado ---------- */
function lerBloco(linhas){
  const registros = [];
  let atual = null;
  const fechar = () => {
    if(!atual) return;
    const texto = atual.texto.join('\n');
    const datas = [...texto.matchAll(/(\d{2}\/\d{2}\/\d{4})\s+\d{2}:\d{2}:\d{2}/g)].map(m => isoDeBR(m[1]));
    const dias = texto.match(/(\d+)\s*dias?\s+\d{2}\/\d{2}\/\d{4}/);
    const evento = texto.match(/(?:Encerra[^\t\n]*|Prazo Aberto:)[\t\n ]+((?:Expedida|Intima|Cita|Comunica|Ato|Decorrido|Publica)[^\t\n]*)/i);
    const classe = (atual.texto[1] || '').split('\t')[1] || '';
    registros.push({
      cnj: digitos(atual.numero), processo: atual.numero, classe: classe.trim(),
      evento: evento ? evento[1].trim() : '',
      dias: dias ? Number(dias[1]) : null,
      envio:  datas.length >= 3 ? datas[datas.length - 3] : '',
      inicio: datas.length >= 3 ? datas[datas.length - 2] : '',
      final:  datas.length >= 3 ? datas[datas.length - 1] : ''
    });
    atual = null;
  };
  for(const linha of linhas){
    const m = linha.match(CNJ_LINHA);
    if(m){ fechar(); atual = { numero: m[1], texto: [linha] }; }
    else if(atual) atual.texto.push(linha);
  }
  fechar();
  return registros;
}

function parseEproc(textoBruto){
  const linhas = String(textoBruto || '').replace(/\r/g, '').replace(/ /g, ' ').split('\n');
  // Cada cabeçalho "Lista de Processos (N registros - a a b)" abre uma página.
  const paginas = [];
  let pagina = { de: null, ate: null, linhas: [] };
  let total = null;
  for(const linha of linhas){
    const h = linha.match(CABECALHO);
    if(h){
      paginas.push(pagina);
      total = Number(h[1]);
      pagina = { de: h[2] ? Number(h[2]) : 1, ate: h[3] ? Number(h[3]) : Number(h[1]), linhas: [] };
    } else pagina.linhas.push(linha);
  }
  paginas.push(pagina);

  const porFaixa = new Map();
  const soltos = [];
  for(const p of paginas){
    const regs = lerBloco(p.linhas);
    if(!regs.length) continue;
    if(p.de === null) soltos.push(...regs);
    else porFaixa.set(p.de, { de: p.de, ate: p.ate, regs });   // página colada 2x conta uma vez
  }
  const ordenadas = [...porFaixa.values()].sort((a, b) => a.de - b.de);
  const todos = ordenadas.flatMap(p => p.regs).concat(soltos);
  const registros = todos.filter(r => r.final);
  const avisos = [];

  const semData = todos.length - registros.length;
  if(semData) avisos.push(`${semData} registro(s) sem data final (ex.: prazo por abrir) ficaram de fora.`);
  for(const p of ordenadas){
    const esperado = p.ate - p.de + 1;
    if(p.regs.length !== esperado) avisos.push(`Página ${p.de}–${p.ate}: li ${p.regs.length} de ${esperado}. Copie a página novamente.`);
  }
  if(todos.length && !ordenadas.length) avisos.push('Não encontrei o cabeçalho "Lista de Processos (N registros)". Copie a página inteira (Ctrl+A).');
  if(soltos.length && ordenadas.length) avisos.push(`${soltos.length} registro(s) estavam fora de uma página identificada.`);

  const completa = total !== null && todos.length === total && !soltos.length;

  // Com páginas 1..k em ordem crescente de final, tudo antes do último final lido está coberto.
  const crescente = registros.every((r, i) => !i || registros[i - 1].final <= r.final);
  let prefixo = ordenadas.length > 0 && ordenadas[0].de === 1 && !soltos.length;
  ordenadas.forEach((p, i) => { if(i && p.de !== ordenadas[i - 1].ate + 1) prefixo = false; });
  const coberturaAte = (!completa && prefixo && crescente && registros.length) ? registros[registros.length - 1].final : '';
  if(!completa && registros.length && !crescente) avisos.push('A lista não está ordenada por "Final Prazo" crescente.');

  return { registros, total, lidos: todos.length, completa, coberturaAte, avisos };
}

/* ---------- confronto ---------- */
/* agenda: [{tramId,processo,fatal(iso),ehPrazo,descricao,responsavel}] (exportação de hoje)
   saidas: mesmos campos, itens que estavam na base e não vieram hoje
   eproc:  retorno de parseEproc (ou null)                          */
function conferir({ agenda, saidas, eproc, hoje }){
  const itens = [];
  const regs = eproc ? eproc.registros : [];
  const porCnj = new Map();
  regs.forEach(r => { if(!porCnj.has(r.cnj)) porCnj.set(r.cnj, []); porCnj.get(r.cnj).push(r); });
  const tribunais = new Set(regs.map(r => tribunalDe(r.cnj)));

  const add = (categoria, nivel, chave, dados) => itens.push({ categoria, nivel, chave, ...dados });
  const base = (a, r) => ({
    processo: (a && a.processo) || (r && r.processo) || '',
    tramId: a ? a.tramId : '', descricao: a ? a.descricao : '', responsavel: a ? a.responsavel : '',
    fatalAgenda: a ? a.fatal : '', finalEproc: r ? r.final : '',
    evento: r ? r.evento : ''
  });

  // 1) Tramitações que saíram da agenda
  for(const a of saidas.filter(x => x.ehPrazo)){
    const cnj = cnjDe(a.processo);
    const chave = r => `SAIU|${a.tramId}|${a.fatal}|${r ? r.final : ''}`;
    if(!eproc || !cnj || !tribunais.has(tribunalDe(cnj))){
      add('saiu_nao_conferido', 'validar', chave(), { ...base(a), motivo: 'Saiu da agenda; não há como conferir pela lista colada. Conferir no tribunal.' });
      continue;
    }
    const abertos = porCnj.get(cnj) || [];
    const mesmo = abertos.find(r => a.fatal && (r.final === a.fatal || (r.inicio <= a.fatal && r.final > a.fatal)));
    if(mesmo){
      add('saiu_aberto', 'critico', chave(mesmo), { ...base(a, mesmo), motivo: 'Saiu da agenda, mas o prazo continua aberto no eproc.' });
    } else if(abertos.length){
      add('saiu_outro_prazo', 'validar', chave(abertos[0]), { ...base(a, abertos[0]), motivo: 'Saiu da agenda; o processo tem outro prazo aberto no eproc.' });
    } else if(!eproc.completa){
      add('saiu_nao_conferido', 'validar', chave(), { ...base(a), motivo: 'Saiu da agenda e não está nas páginas coladas. Cole todas as páginas ou confira no tribunal.' });
    } else if(a.fatal && a.fatal >= hoje){
      add('saiu_cumprido', 'confirmar', chave(), { ...base(a), motivo: 'Saiu da agenda e do eproc antes do fatal: provável cumprimento.' });
    } else {
      add('saiu_vencido', 'validar', chave(), { ...base(a), motivo: 'Saiu depois do fatal (ou sem fatal): pode ter apenas vencido. Confirmar no tribunal.' });
    }
  }

  // 2) eproc contra a agenda atual
  const agendaPorCnj = new Map();
  agenda.forEach(a => { const c = cnjDe(a.processo); if(!c) return; if(!agendaPorCnj.has(c)) agendaPorCnj.set(c, []); agendaPorCnj.get(c).push(a); });
  const jaNasSaidas = new Set(itens.filter(i => i.categoria === 'saiu_aberto').map(i => `${cnjDe(i.processo)}|${i.finalEproc}`));

  for(const r of regs){
    const doProc = agendaPorCnj.get(r.cnj) || [];
    const prazos = doProc.filter(a => a.ehPrazo);
    const chave = a => `EPROC|${r.cnj}|${r.inicio}|${r.final}|${a ? a.tramId + '|' + a.fatal : ''}`;
    const igual = prazos.find(a => a.fatal === r.final);
    if(igual){ add('confere', 'ok', chave(igual), base(igual, r)); continue; }
    if(!prazos.length){
      if(jaNasSaidas.has(`${r.cnj}|${r.final}`)) continue;
      add('sem_agenda', 'critico', chave(), { ...base(null, r), motivo: doProc.length
        ? 'Prazo aberto no eproc sem tarefa de prazo. Só há: ' + doProc.map(a => a.descricao).join('; ')
        : 'Prazo aberto no eproc sem nenhuma tarefa na agenda.' });
      continue;
    }
    const datados = prazos.filter(a => a.fatal).sort((x, y) => x.fatal < y.fatal ? 1 : -1);
    // Só é "antecipada" a tarefa que cai dentro da janela deste prazo; fatal anterior ao início é de outro prazo.
    const antes = datados.find(a => a.fatal < r.final && a.fatal >= r.inicio);
    const depois = datados.filter(a => a.fatal > r.final).pop();
    const semData = prazos.find(a => !a.fatal);
    if(antes) add('agenda_antes', 'validar', chave(antes), { ...base(antes, r), motivo: 'Fatal da agenda antes do eproc: margem proposital ou outro prazo (ex.: embargos de declaração).' });
    else if(depois) add('agenda_depois', 'critico', chave(depois), { ...base(depois, r), motivo: 'Fatal da agenda DEPOIS do prazo do eproc.' });
    else if(semData) add('sem_fatal', 'validar', chave(semData), { ...base(semData, r), motivo: 'Tarefa na agenda sem data fatal.' });
    else add('sem_agenda', 'critico', chave(datados[0]), { ...base(datados[0], r), motivo: 'Prazo aberto no eproc; a única tarefa na agenda tem fatal anterior ao início deste prazo.' });
  }

  // 3) agenda sem correspondente no eproc
  if(eproc){
    for(const a of agenda.filter(x => x.ehPrazo)){
      const cnj = cnjDe(a.processo);
      if(cnj && porCnj.has(cnj)) continue;
      const chave = `AGENDA|${a.tramId}|${a.fatal}`;
      const coberto = cnj && tribunais.has(tribunalDe(cnj)) &&
        (eproc.completa || (eproc.coberturaAte && a.fatal && a.fatal < eproc.coberturaAte));
      if(coberto) add('so_agenda', 'validar', chave, { ...base(a), motivo: a.fatal && a.fatal < hoje
        ? 'Na agenda com fatal já vencido e sem prazo aberto no eproc.'
        : 'Na agenda, mas sem prazo aberto no eproc (já protocolado, intimação não aberta ou outro advogado).' });
      else add('nao_conferido', 'info', chave, { ...base(a), motivo: !cnj ? 'Sem número de processo.'
        : !tribunais.has(tribunalDe(cnj)) ? 'Outro tribunal.' : 'Fora das páginas coladas.' });
    }
  }
  return itens;
}

const api = { parseEproc, conferir, cnjDe, isoDeBR };
if(typeof module !== 'undefined' && module.exports){ module.exports = api; return; }

/* ===================== TELA ===================== */
const CLIENTE = 'linzmeyer';
const LS_TIPOS = 'confTipos_' + CLIENTE;
const CATEGORIAS = {
  saiu_aberto: 'Saiu da agenda e continua aberto',
  sem_agenda: 'No eproc, sem agenda',
  agenda_depois: 'Agenda depois do tribunal',
  agenda_antes: 'Agenda antes do tribunal',
  sem_fatal: 'Agenda sem fatal',
  saiu_outro_prazo: 'Saiu, mas há outro prazo aberto',
  saiu_vencido: 'Saiu após o fatal',
  saiu_nao_conferido: 'Saiu, não conferido',
  so_agenda: 'Na agenda, não no eproc',
  saiu_cumprido: 'Saiu: provável cumprimento',
  confere: 'Confere',
  nao_conferido: 'Não conferido'
};
const DECISOES = ['Cumprido (conferido no tribunal)', 'Margem proposital / correto', 'Ajustar agenda', 'Não se aplica', 'NÃO cumprido: escalar'];
const NIVEIS = [
  ['critico', 'Crítico', '#8b1a1a'],
  ['validar', 'Validar', '#7a5a00'],
  ['confirmar', 'Só confirmar', '#1a3f8c'],
  ['ok', 'Confere', '#1a5c3a'],
  ['info', 'Não conferido', '#666']
];

let est = { linhas: [], base: [], decisoes: new Map(), resultado: null, arquivo: '' };
let montada = false;
const el = id => document.getElementById(id);
const hojeIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function montar(){
  el('sub-conferencia').innerHTML = `
    <div class="info-box">Confronta a <b>agenda completa</b> do cliente com a lista <b>"Com prazo (abertos)"</b> do eproc. Antes de fechar o dia, clique em <b>Salvar conferência</b>.</div>
    <div class="sec-title">1. Agenda completa (todos os prazos em aberto)</div>
    <button class="btn btn-ghost btn-sm" onclick="document.getElementById('conf-file').click()">Escolher CSV ou Excel</button>
    <span id="conf-file-info" style="font-size:11px;color:#555;margin-left:8px"></span>
    <input type="file" id="conf-file" accept=".csv,.xlsx,.xls">
    <div id="conf-tipos" style="margin-top:8px"></div>
    <div class="sec-title">2. Tela de prazos do eproc (copiar e colar, sem arquivo)</div>
    <ol style="font-size:11px;color:#555;margin:0 0 8px;padding-left:18px;line-height:1.7">
      <li>No eproc, abra a lista de processos <b>Com prazo (Abertos)</b>.</li>
      <li>Nessa tela, aperte <b>Ctrl+A</b> (seleciona tudo) e depois <b>Ctrl+C</b> (copia).</li>
      <li>Volte aqui, clique no quadro abaixo e aperte <b>Ctrl+V</b> (cola).</li>
      <li>No eproc, clique em <b>Próxima Página</b> e repita. Cole sempre no <b>final</b> do mesmo quadro, sem apagar o que já está lá.</li>
    </ol>
    <textarea id="conf-eproc" placeholder="Clique aqui e aperte Ctrl+V. Para a próxima página, cole logo abaixo." style="width:100%;height:130px;box-sizing:border-box;border:.5px solid #ccc;border-radius:5px;padding:8px;font-size:11px;font-family:inherit"></textarea>
    <div id="conf-eproc-info" style="font-size:11px;color:#555;margin-top:4px"></div>
    <div class="btn-row">
      <button class="btn btn-primary" id="conf-btn" disabled title="Escolha primeiro o arquivo da agenda (passo 1)">Conferir →</button>
      <button class="btn btn-copper" id="conf-salvar" style="display:none">Salvar conferência</button>
      <span id="conf-status" style="font-size:11px;color:#555"></span>
    </div>
    <div id="conf-resultado"></div>`;
  el('conf-file').addEventListener('change', lerArquivo);
  el('conf-eproc').addEventListener('input', () => { infoEproc(); invalidar(); });
  el('conf-btn').addEventListener('click', executar);
  el('conf-salvar').addEventListener('click', salvar);
  el('conf-resultado').addEventListener('click', e => {
    const b = e.target.closest('button[data-i]');
    if(b) decidir(Number(b.dataset.i), b);
  });
}

function invalidar(){
  est.resultado = null;
  el('conf-resultado').innerHTML = '';
  el('conf-salvar').style.display = 'none';
}

async function carregar(){
  const [base, dec] = await Promise.all([
    selectTudo(() => SB.from('conf_agenda').select('*').eq('cliente', CLIENTE).order('tram_id')),
    selectTudo(() => SB.from('conf_decisoes').select('*').eq('cliente', CLIENTE).order('chave'))
  ]);
  if(base.error || dec.error) throw (base.error || dec.error);
  est.base = base.data;
  est.decisoes = new Map(dec.data.map(d => [d.chave, d]));
}

async function abrir(){
  if(!montada){ montar(); montada = true; }
  const st = el('conf-status');
  try{
    await carregar();
    st.textContent = est.base.length ? `Base anterior: ${est.base.filter(b => !b.saiu_em).length} tramitações.` : 'Primeira conferência: a agenda de hoje vira a base de comparação.';
  }catch(e){ st.textContent = 'Erro ao carregar a base: ' + e.message; }
}

/* ----- agenda ----- */
function lerArquivo(ev){
  const file = ev.target.files[0]; if(!file) return;
  const isExcel = /\.(xlsx|xls)$/i.test(file.name);
  const reader = new FileReader();
  reader.onload = e => {
    if(typeof raiz.tramDB === 'undefined') raiz.tramDB = {};   // parseRows consulta o histórico, que pode não ter carregado
    const rows = parseRows(e.target.result, 'geral', isExcel);
    const porId = new Map();
    rows.filter(r => r.tramId).forEach(r => {
      const d = parseDate(r.fatal);
      porId.set(r.tramId, {
        tramId: r.tramId, processo: r.processo, setor: r.setor,
        descricao: r.desc || r.obs, tipo: `${r.setor} · ${r.obs}`,
        responsavel: r.responsavel, parteAdv: r.parteAdv,
        fatal: d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : ''
      });
    });
    est.linhas = [...porId.values()];
    est.arquivo = file.name;
    const semId = rows.filter(r => !r.tramId).length;
    const semFatal = est.linhas.filter(l => !l.fatal).length;
    el('conf-file-info').textContent = `${file.name}: ${est.linhas.length} tramitações`
      + (semFatal ? ` · ${semFatal} sem data fatal` : '')
      + (semId ? ` · ${semId} linha(s) sem número de tramitação ignoradas` : '');
    el('conf-btn').disabled = !est.linhas.length;
    mostrarTipos();
    invalidar();
  };
  if(isExcel) reader.readAsArrayBuffer(file); else reader.readAsText(file, 'latin1');
  ev.target.value = '';
}

function escolhas(){ try{ return JSON.parse(localStorage.getItem(LS_TIPOS)) || {}; }catch(e){ return {}; } }
function padraoPrazo(l){
  const t = (l.tipo + ' ' + l.descricao).toLowerCase();
  if(/busca de bens|faturamento|ajuizamento/.test(t)) return false;
  return ['Manifestação', 'Audiência', 'Protocolo', 'Validar'].includes(l.setor) || /[\\\/]\s*(revisar|avaliar)/i.test(l.descricao);
}
function mostrarTipos(){
  const salvas = escolhas();
  const tipos = new Map();
  est.linhas.forEach(l => {
    const t = tipos.get(l.tipo) || { n: 0, marcado: salvas[l.tipo] ?? padraoPrazo(l) };
    t.n++; tipos.set(l.tipo, t);
  });
  const lista = [...tipos.entries()].sort((a, b) => (b[1].marcado - a[1].marcado) || a[0].localeCompare(b[0]));
  el('conf-tipos').innerHTML = `<details><summary style="font-size:11px;cursor:pointer">O que conta como prazo (${lista.filter(x => x[1].marcado).length} de ${lista.length} tipos marcados). Revise.</summary>
    <div style="columns:2;font-size:11px;background:#fff;padding:8px;border-radius:5px;margin-top:4px">${lista.map(([tipo, t]) =>
      `<label style="display:block"><input type="checkbox" data-tipo="${escH(tipo)}" ${t.marcado ? 'checked' : ''}> ${escH(tipo)} (${t.n})</label>`).join('')}</div></details>`;
  el('conf-tipos').querySelectorAll('input').forEach(i => i.addEventListener('change', () => {
    const s = escolhas(); s[i.dataset.tipo] = i.checked;
    localStorage.setItem(LS_TIPOS, JSON.stringify(s));
    invalidar();
  }));
}
function marcados(){
  return new Set([...el('conf-tipos').querySelectorAll('input:checked')].map(i => i.dataset.tipo));
}

/* ----- eproc ----- */
function infoEproc(){
  const txt = el('conf-eproc').value.trim();
  const info = el('conf-eproc-info');
  if(!txt){ info.textContent = ''; return; }
  const p = parseEproc(txt);
  info.innerHTML = `<b>${p.lidos}</b> registro(s) lidos${p.total !== null ? ` de <b>${p.total}</b>` : ''}` +
    (p.completa ? ' · lista completa ✓' : p.coberturaAte ? ` · parcial: cobre fatais antes de ${brDeIso(p.coberturaAte)}` : ' · parcial') +
    p.avisos.map(a => `<div style="color:#8b1a1a">⚠ ${escH(a)}</div>`).join('');
}

/* ----- execução ----- */
function executar(){
  const tipos = marcados();
  const agenda = est.linhas.map(l => ({ ...l, ehPrazo: tipos.has(l.tipo) }));
  const ids = new Set(agenda.map(a => a.tramId));
  const saidas = est.base.filter(b => !ids.has(b.tram_id) && !b.baixado_em).map(b => ({
    tramId: b.tram_id, processo: b.processo || '', descricao: b.descricao || '',
    responsavel: b.responsavel || '', fatal: b.fatal || '', ehPrazo: b.eh_prazo
  }));
  const txt = el('conf-eproc').value.trim();
  const eproc = txt ? parseEproc(txt) : null;
  if(eproc && !eproc.registros.length){ showToast('Não consegui ler a lista do eproc.', 'err'); return; }
  const itens = conferir({ agenda, saidas, eproc, hoje: hojeIso() });
  est.resultado = { agenda, saidas, eproc, itens, salvo: false };
  el('conf-salvar').style.display = '';
  desenhar();
}

function desenhar(){
  const { itens, eproc } = est.resultado;
  const resolvido = i => { const d = est.decisoes.get(i.chave); return d && !d.decisao.startsWith('NÃO'); };
  const abertos = itens.filter(i => !resolvido(i));
  const resolvidos = itens.length - abertos.length;
  const cartoes = NIVEIS.map(([n, rotulo, cor]) =>
    `<div class="sc" style="border-left-color:${cor}"><div class="sn" style="color:${cor}">${abertos.filter(i => i.nivel === n).length}</div><div class="sl">${rotulo}</div></div>`).join('');

  let html = `<div class="sum-row" style="margin-top:1rem">${cartoes}</div>`;
  if(!eproc) html += '<div class="warn-box"><div class="warn-title">Sem lista do eproc: só as saídas da agenda foram listadas.</div></div>';
  else if(!eproc.completa) html += '<div class="warn-box"><div class="warn-title">Conferência parcial: nem todas as páginas do eproc foram coladas.</div></div>';
  if(resolvidos) html += `<div style="font-size:11px;color:#555">${resolvidos} item(ns) já decidido(s) em conferências anteriores ficaram ocultos.</div>`;

  for(const cat of Object.keys(CATEGORIAS)){
    const grupo = abertos.filter(i => i.categoria === cat).sort((a, b) =>
      (a.finalEproc || a.fatalAgenda || '9').localeCompare(b.finalEproc || b.fatalAgenda || '9'));
    if(!grupo.length) continue;
    const semAcao = cat === 'confere' || cat === 'nao_conferido';
    const linhas = grupo.map(i => {
      const d = est.decisoes.get(i.chave);
      const acao = semAcao ? '' : `<td style="min-width:210px">
        <select><option value="">Decisão…</option>${DECISOES.map(x => `<option ${d && d.decisao === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
        <input type="text" placeholder="Observação" value="${escH(d ? d.observacao : '')}">
        <button class="btn btn-ghost btn-sm" data-i="${itens.indexOf(i)}">Registrar</button></td>`;
      return `<tr><td>${escH(i.processo || '—')}</td><td>${escH(i.tramId || '—')}</td><td>${escH(i.descricao || i.evento || '—')}</td>
        <td>${escH(i.responsavel || '—')}</td><td>${brDeIso(i.fatalAgenda)}</td><td>${brDeIso(i.finalEproc)}</td>
        <td style="min-width:180px">${escH(i.motivo || '')}</td>${acao}</tr>`;
    }).join('');
    const tabela = `<div style="overflow-x:auto"><table class="et"><thead><tr><th>Processo</th><th>Tramitação</th><th>Tarefa / evento</th><th>Responsável</th><th>Fatal agenda</th><th>Final eproc</th><th>Leitura</th>${semAcao ? '' : '<th>Validação</th>'}</tr></thead><tbody>${linhas}</tbody></table></div>`;
    html += semAcao
      ? `<details style="margin-top:1rem"><summary style="font-size:11px;font-weight:700;cursor:pointer">${CATEGORIAS[cat]} (${grupo.length})</summary>${tabela}</details>`
      : `<div class="sec-title">${CATEGORIAS[cat]} (${grupo.length})</div>${tabela}`;
  }
  el('conf-resultado').innerHTML = html;
}

async function decidir(i, botao){
  const item = est.resultado.itens[i];
  const td = botao.closest('td');
  const decisao = td.querySelector('select').value;
  const observacao = td.querySelector('input').value.trim();
  if(!decisao){ showToast('Escolha uma decisão.', 'err'); return; }
  botao.disabled = true;
  const linha = { cliente: CLIENTE, chave: item.chave, categoria: item.categoria, processo: item.processo,
    decisao, observacao, decidido_em: new Date().toISOString() };
  const { error } = await SB.from('conf_decisoes').upsert(linha, { onConflict: 'user_id,cliente,chave' });
  if(error){ botao.disabled = false; showToast('Erro ao registrar: ' + error.message, 'err'); return; }
  // Saída resolvida recebe baixa para não voltar na próxima conferência.
  if(item.chave.startsWith('SAIU|') && !decisao.startsWith('NÃO')){
    const r = await SB.from('conf_agenda').update({ baixado_em: new Date().toISOString(), saiu_em: hojeIso() })
      .eq('cliente', CLIENTE).eq('tram_id', item.tramId);
    if(r.error){ showToast('Decisão salva, mas a baixa falhou: ' + r.error.message, 'err'); }
  }
  est.decisoes.set(item.chave, linha);
  showToast('Registrado.');
  // Preserva o que está digitado nas outras linhas.
  const dec = !decisao.startsWith('NÃO');
  if(dec) botao.closest('tr').remove(); else botao.disabled = false;
}

async function salvar(){
  const r = est.resultado; if(!r) return;
  const ativas = est.base.filter(b => !b.saiu_em).length;
  const ids = new Set(r.agenda.map(a => a.tramId));
  const novasSaidas = est.base.filter(b => !b.saiu_em && !ids.has(b.tram_id));
  if(novasSaidas.length > 10 && novasSaidas.length > ativas * 0.3 &&
     !confirm(`${novasSaidas.length} de ${ativas} tramitações não estão neste arquivo. Ele é mesmo a agenda COMPLETA? OK para salvar assim mesmo.`)) return;
  const botao = el('conf-salvar'), st = el('conf-status');
  botao.disabled = true; st.textContent = 'Salvando…';
  try{
    const hoje = hojeIso(), agora = new Date().toISOString();
    const linhas = r.agenda.map(a => ({
      cliente: CLIENTE, tram_id: a.tramId, processo: a.processo, setor: a.setor, descricao: a.descricao,
      responsavel: a.responsavel, parte_adv: a.parteAdv, fatal: a.fatal || null, eh_prazo: a.ehPrazo,
      ultima_vez: hoje, saiu_em: null, baixado_em: null, updated_at: agora
    }));
    for(let i = 0; i < linhas.length; i += 500){
      const { error } = await SB.from('conf_agenda').upsert(linhas.slice(i, i + 500), { onConflict: 'user_id,cliente,tram_id' });
      if(error) throw error;
    }
    const saiu = novasSaidas.map(b => b.tram_id);
    for(let i = 0; i < saiu.length; i += 200){
      const { error } = await SB.from('conf_agenda').update({ saiu_em: hoje, updated_at: agora })
        .eq('cliente', CLIENTE).in('tram_id', saiu.slice(i, i + 200));
      if(error) throw error;
    }
    const resumo = { arquivo: est.arquivo, tramitacoes: r.agenda.length,
      eproc_lidos: r.eproc ? r.eproc.lidos : 0, eproc_total: r.eproc ? r.eproc.total : null,
      eproc_completa: r.eproc ? r.eproc.completa : false };
    r.itens.forEach(i => { resumo[i.categoria] = (resumo[i.categoria] || 0) + 1; });
    const { error } = await SB.from('conf_execucoes').insert({ cliente: CLIENTE, resumo, itens: r.itens });
    if(error) throw error;
    // A base muda, mas o resultado na tela continua valendo para as validações.
    await carregar();
    st.textContent = '✓ Conferência salva em ' + new Date().toLocaleString('pt-BR') + '.';
    botao.style.display = 'none';
  }catch(e){ st.textContent = 'Erro ao salvar: ' + e.message; }
  botao.disabled = false;
}

raiz.confAbrir = abrir;
raiz.conferenciaPrazos = api;
})(typeof window !== 'undefined' ? window : globalThis);
