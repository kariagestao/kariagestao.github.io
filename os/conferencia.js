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

/* ---------- junção das agendas ---------- */
// Quando a mesma tramitação vem em dois arquivos, vale a classificação do primeiro desta ordem.
const ORDEM = ['busca', 'financeiro', 'validacao', 'protocolo', 'geral', 'outros'];
const CONCLUIDA = /^\s*(conclu|cumprid|cancelad|baixad|finalizad|realizad)/i;
const posicao = o => { const i = ORDEM.indexOf(o); return i < 0 ? ORDEM.length : i; };
const dataIso = s => /^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(0, 10) : isoDeBR(s);

/* arquivos: [{origem, linhas:[linha de parseRows]}] */
function unir(arquivos){
  const porId = new Map();
  let semId = 0;
  for(const arq of [...arquivos].sort((a, b) => posicao(a.origem) - posicao(b.origem))){
    for(const r of arq.linhas){
      if(!r.tramId){ semId++; continue; }
      const nova = {
        tramId: String(r.tramId), processo: r.processo || '', setor: r.setor || '',
        descricao: r.desc || r.obs || '', tipo: `${r.setor} · ${r.obs}`,
        responsavel: r.responsavel || '', parteAdv: r.parteAdv || '',
        fatal: dataIso(r.fatal), concluida: CONCLUIDA.test(r.sit || ''), origem: arq.origem
      };
      const atual = porId.get(nova.tramId);
      if(!atual){ porId.set(nova.tramId, nova); continue; }
      ['processo', 'responsavel', 'parteAdv', 'fatal'].forEach(k => { if(!atual[k]) atual[k] = nova[k]; });
      if(nova.concluida) atual.concluida = true;
    }
  }
  const todas = [...porId.values()];
  return { pendentes: todas.filter(t => !t.concluida), concluidas: todas.filter(t => t.concluida), semId };
}

// Etapas diferentes (cada uma com sua tramitação) do mesmo processo e mesmo fatal são um prazo só.
const idPrazo = a => { const c = cnjDe(a.processo); return c && a.fatal ? `${c}|${a.fatal}` : `t${a.tramId}`; };
function agrupar(tarefas){
  const grupos = new Map();
  tarefas.forEach(a => { const k = idPrazo(a); if(!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(a); });
  const juntar = (lista, campo) => [...new Set(lista.map(a => a[campo]).filter(Boolean))].join(' + ');
  return [...grupos.entries()].map(([id, l]) => ({
    id, processo: l[0].processo, fatal: l[0].fatal,
    tramIds: l.map(a => a.tramId).sort(), tramId: l.map(a => a.tramId).sort().join(', '),
    descricao: juntar(l, 'descricao'), responsavel: juntar(l, 'responsavel'),
    naBase: l.some(a => a.naBase)
  }));
}

/* ---------- confronto ---------- */
/* agenda: tarefas pendentes hoje [{tramId,processo,fatal(iso),ehPrazo,descricao,responsavel}]
   saidas: estavam na base e não estão mais pendentes
   concluidas: vieram marcadas como concluídas no arquivo
   eproc: retorno de parseEproc (ou null)                                                     */
function conferir({ agenda, saidas, concluidas = [], eproc, hoje }){
  const itens = [];
  const regs = eproc ? eproc.registros : [];
  const porCnj = new Map();
  regs.forEach(r => { if(!porCnj.has(r.cnj)) porCnj.set(r.cnj, []); porCnj.get(r.cnj).push(r); });
  const tribunais = new Set(regs.map(r => tribunalDe(r.cnj)));

  const prazosPend = agrupar(agenda.filter(a => a.ehPrazo));
  const indexar = lista => {
    const m = new Map();
    lista.forEach(a => { const c = cnjDe(a.processo); if(!c) return; if(!m.has(c)) m.set(c, []); m.get(c).push(a); });
    return m;
  };
  const pendPorCnj = indexar(prazosPend);
  const outrasPorCnj = indexar(agenda.filter(a => !a.ehPrazo));

  const add = (categoria, nivel, chave, dados) => itens.push({ categoria, nivel, chave, ...dados });
  const base = (a, r) => ({
    processo: (a && a.processo) || (r && r.processo) || '',
    tramId: a ? a.tramId : '', tramIds: a ? a.tramIds : [],
    descricao: a ? a.descricao : '', responsavel: a ? a.responsavel : '',
    fatalAgenda: a ? a.fatal : '', finalEproc: r ? r.final : '',
    evento: r ? r.evento : ''
  });

  // 1) Tramitações que saíram da agenda ou vieram concluídas
  const idsSaidas = new Set(saidas.map(s => s.tramId));
  const encerradas = saidas.map(s => ({ ...s, naBase: true }))
    .concat(concluidas.filter(c => !idsSaidas.has(c.tramId)).map(c => ({ ...c, naBase: false })));
  for(const g of agrupar(encerradas.filter(x => x.ehPrazo))){
    const cnj = cnjDe(g.processo);
    const chave = r => `SAIU|${g.tramIds.join(',')}|${g.fatal}|${r ? r.final : ''}`;
    const irmas = (cnj && pendPorCnj.get(cnj)) || [];
    const mesmoPrazo = irmas.find(a => g.fatal && a.fatal === g.fatal);
    if(mesmoPrazo){
      if(g.naBase) add('saiu_continua', 'ok', chave(), { ...base(g), motivo: `Etapa concluída; o prazo segue na agenda: ${mesmoPrazo.descricao}.` });
      continue;
    }
    const conferivel = eproc && cnj && tribunais.has(tribunalDe(cnj));
    const abertos = (conferivel && porCnj.get(cnj)) || [];
    const mesmo = abertos.find(r => g.fatal && (r.final === g.fatal || (r.inicio <= g.fatal && r.final > g.fatal)));
    if(mesmo){
      const outra = irmas.find(a => !a.fatal || (a.fatal >= mesmo.inicio && a.fatal <= mesmo.final));
      if(outra) add('saiu_outra_data', 'validar', chave(mesmo), { ...base(g, mesmo), motivo: `Prazo aberto no eproc; há etapa pendente com ${outra.fatal ? 'outro fatal (' + brDeIso(outra.fatal) + ')' : 'fatal em branco'}: ${outra.descricao}.` });
      else add('saiu_aberto', 'critico', chave(mesmo), { ...base(g, mesmo), motivo: 'Saiu da agenda, nenhuma etapa pendente, e o prazo continua aberto no eproc.' });
      continue;
    }
    if(!g.naBase) continue;   // concluída antiga, sem prazo aberto: nada a fazer
    if(!conferivel) add('saiu_nao_conferido', 'validar', chave(), { ...base(g), motivo: 'Saiu da agenda; não há como conferir pela lista colada. Conferir no tribunal.' });
    else if(abertos.length) add('saiu_outro_prazo', 'validar', chave(abertos[0]), { ...base(g, abertos[0]), motivo: 'Saiu da agenda; o processo tem outro prazo aberto no eproc.' });
    else if(!eproc.completa) add('saiu_nao_conferido', 'validar', chave(), { ...base(g), motivo: 'Saiu da agenda e não está nas páginas coladas. Cole todas as páginas ou confira no tribunal.' });
    else if(g.fatal && g.fatal >= hoje) add('saiu_cumprido', 'confirmar', chave(), { ...base(g), motivo: 'Saiu da agenda e do eproc antes do fatal: provável cumprimento.' });
    else add('saiu_vencido', 'validar', chave(), { ...base(g), motivo: 'Saiu depois do fatal (ou sem fatal): pode ter apenas vencido. Confirmar no tribunal.' });
  }

  // 2) eproc contra a agenda atual
  const jaNasSaidas = new Set(itens.filter(i => i.categoria === 'saiu_aberto' || i.categoria === 'saiu_outra_data')
    .map(i => `${cnjDe(i.processo)}|${i.finalEproc}`));
  for(const r of regs){
    const prazos = pendPorCnj.get(r.cnj) || [];
    const chave = a => `EPROC|${r.cnj}|${r.inicio}|${r.final}|${a ? a.fatal : ''}`;
    const igual = prazos.find(a => a.fatal === r.final);
    if(igual){ add('confere', 'ok', chave(igual), base(igual, r)); continue; }
    if(!prazos.length){
      if(jaNasSaidas.has(`${r.cnj}|${r.final}`)) continue;
      const outras = outrasPorCnj.get(r.cnj) || [];
      add('sem_agenda', 'critico', chave(), { ...base(null, r), motivo: outras.length
        ? 'Prazo aberto no eproc sem tarefa de prazo. Só há: ' + outras.map(a => a.descricao).join('; ')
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
    for(const g of prazosPend){
      const cnj = cnjDe(g.processo);
      if(cnj && porCnj.has(cnj)) continue;
      const chave = `AGENDA|${g.id}|${g.fatal}`;
      const coberto = cnj && tribunais.has(tribunalDe(cnj)) &&
        (eproc.completa || (eproc.coberturaAte && g.fatal && g.fatal < eproc.coberturaAte));
      if(coberto) add('so_agenda', 'validar', chave, { ...base(g), motivo: g.fatal && g.fatal < hoje
        ? 'Na agenda com fatal já vencido e sem prazo aberto no eproc.'
        : 'Na agenda, mas sem prazo aberto no eproc (já protocolado, intimação não aberta ou outro advogado).' });
      else add('nao_conferido', 'info', chave, { ...base(g), motivo: !cnj ? 'Sem número de processo.'
        : !tribunais.has(tribunalDe(cnj)) ? 'Outro tribunal.' : 'Fora das páginas coladas.' });
    }
  }
  return itens;
}

const api = { parseEproc, unir, conferir, cnjDe, isoDeBR };
if(typeof module !== 'undefined' && module.exports){ module.exports = api; return; }

/* ===================== TELA ===================== */
const CLIENTE = 'linzmeyer';
const NOMES = { geral: 'Agenda Geral', validacao: 'Validações', protocolo: 'Protocolos', busca: 'Busca de Bens', financeiro: 'Financeiro', outros: 'Outros Clientes' };
const CATEGORIAS = {
  saiu_aberto: 'Saiu da agenda e continua aberto',
  sem_agenda: 'No eproc, sem agenda',
  agenda_depois: 'Agenda depois do tribunal',
  agenda_antes: 'Agenda antes do tribunal',
  sem_fatal: 'Agenda sem fatal',
  saiu_outra_data: 'Saiu uma etapa e há outra com data diferente',
  saiu_outro_prazo: 'Saiu, mas há outro prazo aberto',
  saiu_vencido: 'Saiu após o fatal',
  saiu_nao_conferido: 'Saiu, não conferido',
  so_agenda: 'Na agenda, não no eproc',
  saiu_cumprido: 'Saiu: provável cumprimento',
  saiu_continua: 'Etapa concluída, prazo em andamento',
  confere: 'Confere',
  nao_conferido: 'Não conferido'
};
const SEM_ACAO = ['saiu_continua', 'confere', 'nao_conferido'];
const DECISOES = ['Cumprido (conferido no tribunal)', 'Margem proposital / correto', 'Ajustar agenda', 'Não se aplica', 'NÃO cumprido: escalar'];
const NIVEIS = [
  ['critico', 'Crítico', '#8b1a1a'],
  ['validar', 'Validar', '#7a5a00'],
  ['confirmar', 'Só confirmar', '#1a3f8c'],
  ['ok', 'Confere / em andamento', '#1a5c3a'],
  ['info', 'Não conferido', '#666']
];

const est = { arquivos: [], tipos: {}, base: [], decisoes: new Map(), origensAntes: [], resultado: null, assinatura: '' };
let montada = false;
let fila = Promise.resolve();      // gravações do dia em ordem
let timerEproc = null;
const el = id => document.getElementById(id);
const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hojeIso = () => isoLocal(new Date());
const quando = iso => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const nomeOrigem = o => NOMES[o] || o.replace(/^extra:/, '');

function montar(){
  el('sub-conferencia').innerHTML = `
    <div class="info-box">Confronta as <b>agendas pendentes</b> do cliente com a lista <b>"Com prazo (abertos)"</b> do eproc. O trabalho do dia fica guardado no seu login e pode ser continuado em outro computador. Antes de encerrar, clique em <b>Salvar conferência</b>.</div>
    <div class="sec-title">1. Agendas do dia</div>
    <div style="font-size:11px;color:#555;margin-bottom:6px">As agendas importadas em <b>Agendas e e-mails</b> aparecem aqui sozinhas.</div>
    <div id="conf-arquivos" style="font-size:11px"></div>
    <button class="btn btn-ghost btn-sm" id="conf-add">+ Adicionar outros arquivos</button>
    <input type="file" id="conf-file" accept=".csv,.xlsx,.xls" multiple>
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
      <button class="btn btn-primary" id="conf-btn" disabled title="Importe primeiro as agendas (passo 1)">Conferir →</button>
      <button class="btn btn-copper" id="conf-salvar" style="display:none">Salvar conferência</button>
      <span id="conf-status" style="font-size:11px;color:#555"></span>
      <div style="flex:1"></div>
      <button class="btn btn-ghost btn-sm" id="conf-fim">Finalizar o dia (limpar)</button>
    </div>
    <div id="conf-resultado"></div>`;
  el('conf-add').addEventListener('click', () => el('conf-file').click());
  el('conf-file').addEventListener('change', lerExtras);
  el('conf-eproc').addEventListener('input', () => {
    infoEproc(); invalidar();
    clearTimeout(timerEproc);
    timerEproc = setTimeout(gravarEproc, 800);
  });
  el('conf-btn').addEventListener('click', executar);
  el('conf-salvar').addEventListener('click', salvar);
  el('conf-fim').addEventListener('click', finalizarDia);
  el('conf-arquivos').addEventListener('click', e => {
    const b = e.target.closest('button[data-chave]');
    if(b) removerArquivo(b.dataset.chave);
  });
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

/* ----- guarda do dia (banco, por usuário) ----- */
function gravar(chave, nome, conteudo){
  fila = fila.then(async () => {
    const { error } = await SB.from('conf_dia').upsert(
      { cliente: CLIENTE, chave, nome, conteudo, atualizado_em: new Date().toISOString() },
      { onConflict: 'user_id,cliente,chave' });
    if(error) showToast('Não consegui guardar para a conferência: ' + error.message, 'err');
  }).catch(e => showToast('Não consegui guardar para a conferência: ' + e.message, 'err'));
  return fila;
}
function apagar(chave){
  fila = fila.then(async () => {
    const { error } = await SB.from('conf_dia').delete().eq('cliente', CLIENTE).eq('chave', chave);
    if(error) showToast('Erro ao remover: ' + error.message, 'err');
  }).catch(e => showToast('Erro ao remover: ' + e.message, 'err'));
  return fila;
}
const enxugar = rows => rows.map(r => ({
  tramId: r.tramId, processo: r.processo, setor: r.setor, obs: r.obs, desc: r.desc,
  responsavel: r.responsavel, parteAdv: r.parteAdv, fatal: r.fatal, sit: r.sit
}));

// Chamada pela importação de "Agendas e e-mails" (index.html, loadFile).
async function guardarAgenda(origem, rows, arquivo){
  await gravar(origem, arquivo, { linhas: enxugar(rows) });
  if(montada && el('sub-conferencia').style.display !== 'none') abrir();
}

function gravarEproc(){
  clearTimeout(timerEproc); timerEproc = null;
  const texto = el('conf-eproc').value;
  return texto.trim() ? gravar('eproc', 'eproc', { texto }) : apagar('eproc');
}

async function carregar(){
  if(timerEproc) gravarEproc();
  await fila;
  const [dia, base, dec, exec] = await Promise.all([
    SB.from('conf_dia').select('*').eq('cliente', CLIENTE),
    selectTudo(() => SB.from('conf_agenda').select('*').eq('cliente', CLIENTE).order('tram_id')),
    selectTudo(() => SB.from('conf_decisoes').select('*').eq('cliente', CLIENTE).order('chave')),
    SB.from('conf_execucoes').select('resumo').eq('cliente', CLIENTE).order('executada_em', { ascending: false }).limit(1)
  ]);
  const erro = dia.error || base.error || dec.error || exec.error;
  if(erro) throw erro;
  const linhasDia = dia.data || [];
  const tipos = linhasDia.find(d => d.chave === 'tipos');
  const eproc = linhasDia.find(d => d.chave === 'eproc');
  est.tipos = tipos ? tipos.conteudo : {};
  est.arquivos = linhasDia.filter(d => d.chave !== 'tipos' && d.chave !== 'eproc')
    .map(d => ({ origem: d.chave, nome: d.nome, quando: d.atualizado_em, linhas: d.conteudo.linhas || [] }))
    .sort((a, b) => posicao(a.origem) - posicao(b.origem));
  est.base = base.data;
  est.decisoes = new Map(dec.data.map(d => [d.chave, d]));
  est.origensAntes = (exec.data && exec.data[0] && exec.data[0].resumo.origens) || [];

  const texto = eproc ? eproc.conteudo.texto : '';
  if(el('conf-eproc').value !== texto) el('conf-eproc').value = texto;
  const assinatura = linhasDia.filter(d => d.chave !== 'tipos').map(d => d.chave + d.atualizado_em).sort().join('|');
  const mudou = assinatura !== est.assinatura;
  est.assinatura = assinatura;
  return mudou;
}

async function abrir(){
  if(!montada){ montar(); montada = true; }
  const st = el('conf-status');
  try{
    if(await carregar()) invalidar();
    mostrarArquivos(); mostrarTipos(); infoEproc();
    st.textContent = est.base.length ? `Base anterior: ${est.base.filter(b => !b.saiu_em).length} tramitações.` : 'Primeira conferência: a agenda de hoje vira a base de comparação.';
  }catch(e){ st.textContent = 'Erro ao carregar: ' + e.message; }
}

/* ----- agendas ----- */
const antigos = () => est.arquivos.filter(a => isoLocal(new Date(a.quando)) < hojeIso());
const faltando = () => est.origensAntes.filter(o => !o.startsWith('extra:') && !est.arquivos.some(a => a.origem === o));

function mostrarArquivos(){
  const u = unir(est.arquivos);
  let html = est.arquivos.map(a => `<div style="background:#e8f4ee;border-radius:5px;padding:4px 10px;margin-bottom:3px;display:flex;gap:8px;align-items:center">
      <b>${escH(nomeOrigem(a.origem))}</b><span>${a.linhas.length} linha(s) · ${escH(a.nome || '')} · importado em ${quando(a.quando)}</span>
      <span style="flex:1"></span><button class="del-btn" title="Remover" data-chave="${escH(a.origem)}">×</button></div>`).join('');
  if(!est.arquivos.length) html = '<div class="warn-box">Nenhuma agenda guardada. Importe em <b>Agendas e e-mails</b> ou adicione aqui.</div>';
  else html += `<div style="color:#555;margin:6px 0">Sem duplicidade: <b>${u.pendentes.length}</b> tramitações pendentes` +
    (u.concluidas.length ? ` · ${u.concluidas.length} marcadas como concluídas` : '') +
    (u.semId ? ` · ${u.semId} linha(s) sem número ignoradas` : '') + '</div>';
  if(antigos().length) html += `<div style="color:#8b1a1a;margin-bottom:6px">⚠ Há agenda de dia anterior: ${escH(antigos().map(a => nomeOrigem(a.origem)).join(', '))}. Importe de novo ou finalize o dia.</div>`;
  if(est.arquivos.length && faltando().length) html += `<div style="color:#8b1a1a;margin-bottom:6px">⚠ Na última conferência você também usou: ${escH(faltando().map(nomeOrigem).join(', '))}.</div>`;
  el('conf-arquivos').innerHTML = html;
  el('conf-btn').disabled = !u.pendentes.length;
}

function lerExtras(ev){
  const arquivos = [...ev.target.files];
  ev.target.value = '';
  if(typeof raiz.tramDB === 'undefined') raiz.tramDB = {};   // parseRows consulta o histórico, que pode não ter carregado
  Promise.all(arquivos.map(file => new Promise((ok, falha) => {
    const isExcel = /\.(xlsx|xls)$/i.test(file.name);
    const reader = new FileReader();
    reader.onload = e => {
      try{ ok(gravar('extra:' + file.name, file.name, { linhas: enxugar(parseRows(e.target.result, 'geral', isExcel)) })); }
      catch(erro){ falha(erro); }
    };
    reader.onerror = () => falha(new Error('não consegui ler ' + file.name));
    if(isExcel) reader.readAsArrayBuffer(file); else reader.readAsText(file, 'latin1');
  }))).then(abrir).catch(e => showToast('Erro no arquivo: ' + e.message, 'err'));
}

async function removerArquivo(chave){
  await apagar(chave);
  abrir();
}

function padraoPrazo(l){
  const t = (l.tipo + ' ' + l.descricao).toLowerCase();
  if(l.origem === 'busca' || l.origem === 'financeiro' || /busca de bens|faturamento|ajuizamento/.test(t)) return false;
  return ['Manifestação', 'Audiência', 'Protocolo', 'Validar'].includes(l.setor) || /[\\\/]\s*(revisar|avaliar)/i.test(l.descricao);
}
const ehPrazo = l => est.tipos[l.tipo] ?? padraoPrazo(l);

function mostrarTipos(){
  const u = unir(est.arquivos);
  const tipos = new Map();
  u.pendentes.concat(u.concluidas).forEach(l => {
    const t = tipos.get(l.tipo) || { n: 0, marcado: ehPrazo(l) };
    t.n++; tipos.set(l.tipo, t);
  });
  const lista = [...tipos.entries()].sort((a, b) => (b[1].marcado - a[1].marcado) || a[0].localeCompare(b[0]));
  const aberto = el('conf-tipos').querySelector('details[open]') ? ' open' : '';
  el('conf-tipos').innerHTML = !lista.length ? '' : `<details${aberto}><summary style="font-size:11px;cursor:pointer">O que conta como prazo (${lista.filter(x => x[1].marcado).length} de ${lista.length} tipos marcados). Revise.</summary>
    <div style="columns:2;font-size:11px;background:#fff;padding:8px;border-radius:5px;margin-top:4px">${lista.map(([tipo, t]) =>
      `<label style="display:block"><input type="checkbox" data-tipo="${escH(tipo)}" ${t.marcado ? 'checked' : ''}> ${escH(tipo)} (${t.n})</label>`).join('')}</div></details>`;
  el('conf-tipos').querySelectorAll('input').forEach(i => i.addEventListener('change', () => {
    est.tipos = { ...est.tipos, [i.dataset.tipo]: i.checked };
    gravar('tipos', 'tipos', est.tipos);
    invalidar();
  }));
}

async function finalizarDia(){
  const pendente = est.resultado && el('conf-salvar').style.display !== 'none';
  if(!confirm((pendente ? 'A conferência da tela AINDA NÃO foi salva.\n\n' : '') +
    'Apagar as agendas e a colagem do eproc guardadas para hoje?\nO histórico, as conferências salvas e as decisões continuam.')) return;
  clearTimeout(timerEproc); timerEproc = null;
  await fila;
  const { error } = await SB.from('conf_dia').delete().eq('cliente', CLIENTE).neq('chave', 'tipos');
  if(error){ showToast('Erro ao limpar: ' + error.message, 'err'); return; }
  el('conf-eproc').value = '';
  invalidar();
  await abrir();
  showToast('Dia limpo.');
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
async function executar(){
  try{ await carregar(); }   // pega o que possa ter sido guardado em outro computador
  catch(e){ showToast('Erro ao carregar: ' + e.message, 'err'); return; }
  mostrarArquivos(); mostrarTipos(); infoEproc();
  if(antigos().length && !confirm('Há agenda de dia anterior guardada. Conferir mesmo assim?')) return;
  const u = unir(est.arquivos);
  if(!u.pendentes.length){ showToast('Nenhuma agenda pendente para conferir.', 'err'); return; }
  const marcar = l => ({ ...l, ehPrazo: ehPrazo(l) });
  const agenda = u.pendentes.map(marcar);
  const ids = new Set(agenda.map(a => a.tramId));
  const saidas = est.base.filter(b => !ids.has(b.tram_id) && !b.baixado_em).map(b => ({
    tramId: b.tram_id, processo: b.processo || '', descricao: b.descricao || '',
    responsavel: b.responsavel || '', fatal: b.fatal || '', ehPrazo: b.eh_prazo
  }));
  const txt = el('conf-eproc').value.trim();
  const eproc = txt ? parseEproc(txt) : null;
  if(eproc && !eproc.registros.length){ showToast('Não consegui ler a lista do eproc.', 'err'); return; }
  const itens = conferir({ agenda, saidas, concluidas: u.concluidas.map(marcar), eproc, hoje: hojeIso() });
  est.resultado = { agenda, eproc, itens, origens: est.arquivos.map(a => a.origem) };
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
    const semAcao = SEM_ACAO.includes(cat);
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
  const encerra = !decisao.startsWith('NÃO');
  // Saída resolvida recebe baixa para não voltar na próxima conferência.
  if(item.chave.startsWith('SAIU|') && encerra){
    const r = await SB.from('conf_agenda').update({ baixado_em: new Date().toISOString(), saiu_em: hojeIso() })
      .eq('cliente', CLIENTE).in('tram_id', item.tramIds);
    if(r.error){ showToast('Decisão salva, mas a baixa falhou: ' + r.error.message, 'err'); }
  }
  est.decisoes.set(item.chave, linha);
  showToast('Registrado.');
  // Preserva o que está digitado nas outras linhas.
  if(encerra) botao.closest('tr').remove(); else botao.disabled = false;
}

async function salvar(){
  const r = est.resultado; if(!r) return;
  const ativas = est.base.filter(b => !b.saiu_em).length;
  const ids = new Set(r.agenda.map(a => a.tramId));
  const novasSaidas = est.base.filter(b => !b.saiu_em && !ids.has(b.tram_id));
  if(novasSaidas.length > 10 && novasSaidas.length > ativas * 0.3 &&
     !confirm(`${novasSaidas.length} de ${ativas} tramitações não estão mais pendentes nestes arquivos. Todas as agendas foram importadas? OK para salvar assim mesmo.`)) return;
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
    const marcar = async (lista, campos) => {
      for(let i = 0; i < lista.length; i += 200){
        const { error } = await SB.from('conf_agenda').update({ ...campos, updated_at: agora })
          .eq('cliente', CLIENTE).in('tram_id', lista.slice(i, i + 200));
        if(error) throw error;
      }
    };
    await marcar(novasSaidas.map(b => b.tram_id), { saiu_em: hoje });
    // Etapa concluída com o prazo ainda em andamento não precisa de validação.
    await marcar(r.itens.filter(i => i.categoria === 'saiu_continua').flatMap(i => i.tramIds), { baixado_em: agora });
    const resumo = { origens: r.origens, tramitacoes: r.agenda.length,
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
raiz.confGuardarAgenda = guardarAgenda;
raiz.conferenciaPrazos = api;
})(typeof window !== 'undefined' ? window : globalThis);
