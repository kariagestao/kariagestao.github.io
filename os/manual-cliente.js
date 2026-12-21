/* ===== MANUAL DO CLIENTE (DEV-024) =====
   Modal de consulta dentro da operação do cliente, só para a equipe logada no OS.
   Conteúdo na tabela karia_manuais_cliente (uma linha por cliente, seções em JSON).
   Para um cliente novo: inserir a linha na tabela e incluir o módulo em CLIENTES.
   Usa do index.html: SB, escH, showToast. */
(function(){
'use strict';

const CLIENTES = { linzmeyer: 'linzmeyer' };   // módulo do OS -> cliente na tabela
const MODOS = { cartoes: 'Cartões', etapas: 'Etapas (passo a passo)', texto: 'Texto', classificacoes: 'Classificações do CPJ (tabela)' };

let slug = null, row = null, sec = [], orig = null;
let ativa = 0, busca = '', editando = false, aberta = {}, fechados = {}, rapido = null;

const $ = s => document.querySelector(s);
const esc = s => escH(s);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- botão no cabeçalho ---------- */
window.manualClienteModulo = function(mod){
  const b = $('#mc-btn');
  if(!b) return;
  slug = CLIENTES[mod] || null;
  b.style.display = slug ? '' : 'none';
};

/* ---------- abrir / fechar ---------- */
window.manualClienteAbrir = async function(){
  if(!slug) return;
  garantirModal();
  const o = $('#mc-overlay');
  o.classList.add('open');
  $('.mc-modal', o).innerHTML = '<div class="mc-vazio" style="margin:auto">Carregando o manual…</div>';
  const { data, error } = await SB.from('karia_manuais_cliente').select('*').eq('cliente', slug).maybeSingle();
  if(error || !data){
    $('.mc-modal', o).innerHTML = '<div class="mc-vazio" style="margin:auto">Não consegui abrir o manual deste cliente.<br><button class="mc-mini" data-act="fechar" style="margin-top:12px">Fechar</button></div>';
    return;
  }
  row = data; sec = row.secoes || []; ativa = 0; busca = ''; editando = false; rapido = null; aberta = {};
  render();
};

function fechar(){
  if((editando || rapido) && !confirm('Sair sem salvar as alterações?')) return;
  editando = false; rapido = null;
  $('#mc-overlay')?.classList.remove('open');
}

function garantirModal(){
  if($('#mc-overlay')) return;
  const o = document.createElement('div');
  o.className = 'modal-overlay';
  o.id = 'mc-overlay';
  o.innerHTML = '<div class="mc-modal"></div>';
  document.body.appendChild(o);
  o.addEventListener('mousedown', e => { if(e.target === o) fechar(); });
  o.addEventListener('click', onClick);
  o.addEventListener('input', onInput);
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && o.classList.contains('open')) fechar(); });
}

/* ---------- texto simples: linhas com "- " viram lista ---------- */
function fmt(t){
  const linhas = String(t || '').split('\n');
  let h = '', lista = false;
  for(const l of linhas){
    if(/^\s*-\s+/.test(l)){ if(!lista){ h += '<ul>'; lista = true; } h += '<li>' + esc(l.replace(/^\s*-\s+/, '')) + '</li>'; }
    else { if(lista){ h += '</ul>'; lista = false; } if(l.trim()) h += '<p>' + esc(l) + '</p>'; }
  }
  return h + (lista ? '</ul>' : '');
}

/* ---------- visualização ---------- */
/* link para outra seção do manual: [[Título da seção]] (só vira link se a seção existir) */
function alertaTxt(a){
  return esc(a).replace(/\[\[([^\]]+)\]\]/g, (m, nome) => {
    const i = sec.findIndex(s => norm(s.titulo) === norm(nome.trim()));
    return i < 0 ? esc(nome) : '<a href="#" data-act="ir" data-i="' + i + '">' + esc(nome) + ' →</a>';
  });
}
function alertasHtml(s){
  return (s.alertas || []).filter(a => a.trim()).map(a => '<div class="mc-alerta"><b>Atenção</b>' + alertaTxt(a) + '</div>').join('');
}
function cartaoHtml(it){
  return '<div class="mc-card"><div class="mc-card-t">' + esc(it.titulo) + '</div>' +
    (it.tag ? '<span class="mc-tag">' + esc(it.tag) + '</span>' : '') +
    (it.texto ? '<div class="mc-card-x">' + esc(it.texto).replace(/\n/g, '<br>') + '</div>' : '') + '</div>';
}
function etapaHtml(it, n, k){
  const tem = !!(it.texto && it.texto.trim());
  return '<div class="mc-etapa' + (tem ? ' tem' : '') + (aberta[k] ? ' open' : '') + '"' + (tem ? ' data-act="toggle" data-k="' + k + '"' : '') + '>' +
    '<div class="mc-n">' + n + '</div><div class="mc-etapa-c"><div class="mc-card-t">' + esc(it.titulo) + '</div>' +
    (it.tag ? '<span class="mc-tag">' + esc(it.tag) + '</span>' : '') +
    (tem ? '<div class="mc-etapa-x">' + esc(it.texto).replace(/\n/g, '<br>') + '</div>' : '') + '</div></div>';
}
/* classificação do CPJ: número, nome e os eventos de prazo que ela lança */
function classifHtml(it, si, idx){
  const ev = (it.eventos || []).map(e =>
    '<div class="mc-ev"><span class="mc-cod">' + esc(e.codigo || '—') + '</span>' +
    '<span class="mc-evn">' + esc(e.nome) + (e.antiga ? ' <em>(antiga ' + esc(e.antiga) + ')</em>' : '') + '</span>' +
    (e.prazo ? '<span class="mc-tag">' + esc(e.prazo) + '</span>' : '') + '</div>').join('');
  return '<div class="mc-cl"><div class="mc-cl-n">' + esc(it.numero || '·') + '</div><div class="mc-cl-b">' +
    '<div class="mc-card-t">' + esc(it.titulo) + '</div>' + ev +
    (it.texto ? '<div class="mc-card-x" style="margin-top:6px">' + esc(it.texto).replace(/\n/g, '<br>') + '</div>' : '') + '</div>' +
    '<button class="mc-lapis" title="Editar só esta classificação" data-act="rap-edit" data-s="' + si + '" data-i="' + idx + '">✏️</button></div>';
}
function classifSecaoHtml(its, si){
  const grupos = [];
  its.forEach(it => { const g = (it.grupo || '').trim() || 'Outras'; let x = grupos.find(a => a.nome === g); if(!x) grupos.push(x = { nome: g, its: [] }); x.its.push(it); });
  return grupos.map(g => {
    const k = si + '-' + g.nome;
    return '<div class="mc-grupo' + (fechados[k] ? '' : ' open') + '"><div class="mc-grupo-h" data-act="grupo" data-k="' + esc(k) + '">' + esc(g.nome) + ' <span>' + g.its.length + '</span></div>' +
      '<div class="mc-lista">' + g.its.map(it => classifHtml(it, si, its.indexOf(it))).join('') + '</div></div>';
  }).join('');
}
function secaoHtml(s, si){
  const its = s.itens || [];
  let h = '<h3><span>' + esc(s.icone || '') + '</span>' + esc(s.titulo) + '</h3>' + alertasHtml(s);
  if(s.modo === 'classificacoes') return h + '<div class="mc-barra"><button class="mc-novo" data-act="rap-novo">+ Nova classificação</button></div>' +
    (its.length ? classifSecaoHtml(its, si) : '<div class="mc-vazio">Nenhuma classificação ainda.</div>');
  if(!its.length) return h + '<div class="mc-vazio">Esta seção ainda está vazia. Clique em Editar para preencher.</div>';
  if(s.modo === 'etapas') return h + '<div class="mc-etapas">' + its.map((it, i) => etapaHtml(it, i + 1, si + '-' + i)).join('') + '</div>';
  if(s.modo === 'texto') return h + '<div class="mc-texto">' + its.map(it => (it.titulo ? '<h4>' + esc(it.titulo) + '</h4>' : '') + fmt(it.texto)).join('') + '</div>';
  return h + '<div class="mc-grade">' + its.map(cartaoHtml).join('') + '</div>';
}
function buscaHtml(){
  const q = norm(busca.trim());
  let h = '', total = 0;
  sec.forEach((s, si) => {
    const texto = it => [it.numero, it.titulo, it.tag, it.texto, it.grupo].concat((it.eventos || []).map(e => [e.codigo, e.antiga, e.nome, e.prazo].join(' '))).join(' ');
    const achou = (s.itens || []).filter(it => norm(texto(it)).includes(q));
    const al = (s.alertas || []).filter(a => norm(a).includes(q));
    if(!achou.length && !al.length) return;
    total += achou.length + al.length;
    const cl = s.modo === 'classificacoes';
    h += '<div class="mc-sec-rot">' + esc(s.icone || '') + ' ' + esc(s.titulo) + '</div>' +
      al.map(a => '<div class="mc-alerta"><b>Atenção</b>' + alertaTxt(a) + '</div>').join('') +
      '<div class="' + (cl ? 'mc-lista' : 'mc-grade') + '">' + achou.map(it => cl ? classifHtml(it, si, s.itens.indexOf(it)) : cartaoHtml(it)).join('') + '</div>';
  });
  return total ? h : '<div class="mc-vazio">Nada encontrado para “' + esc(busca) + '”.</div>';
}

/* ---------- edição ---------- */
function classifEdHtml(it, i){
  const grupos = [...new Set((sec[ativa].itens || []).map(x => (x.grupo || '').trim()).filter(Boolean))];
  const inp = (f, v, ph, e) => '<input data-i="' + i + '"' + (e !== undefined ? ' data-e="' + e + '"' : '') + ' data-f="' + f + '" value="' + esc(v || '') + '" placeholder="' + ph + '">';
  return '<div class="mc-linha" style="grid-template-columns:80px 1fr 200px"><div><label>Nº CPJ</label>' + inp('it-numero', it.numero, '58') + '</div>' +
    '<div><label>Classificação</label>' + inp('it-titulo', it.titulo, 'Resultado Pesquisa Endereço') + '</div>' +
    '<div><label>Grupo</label><input list="mc-grupos" data-i="' + i + '" data-f="it-grupo" value="' + esc(it.grupo || '') + '" placeholder="Sentenças"></div></div>' +
    '<datalist id="mc-grupos">' + grupos.map(g => '<option value="' + esc(g) + '">').join('') + '</datalist>' +
    '<label>Eventos de prazo que ela lança</label>' +
    (it.eventos || []).map((e, n) =>
      '<div class="mc-evrow">' + inp('ev-codigo', e.codigo, 'MAN01', n) + inp('ev-antiga', e.antiga, 'sigla antiga', n) + inp('ev-nome', e.nome, 'Nome do evento', n) + inp('ev-prazo', e.prazo, '30 dias úteis', n) +
      '<button class="mc-mini del" data-act="ev-del" data-i="' + i + '" data-e="' + n + '">✕</button></div>').join('') +
    '<button class="mc-mini" data-act="ev-add" data-i="' + i + '" style="margin-top:8px">+ Evento</button>' +
    '<label>Observação (opcional)</label><textarea data-i="' + i + '" data-f="it-texto">' + esc(it.texto || '') + '</textarea>';
}
function edicaoHtml(){
  const s = sec[ativa];
  if(!s) return '<div class="mc-vazio">Adicione uma seção para começar.</div>';
  const n = (s.itens || []).length;
  return '<div class="mc-ed">' +
    '<div class="mc-linha"><div><label>Ícone</label><input data-f="icone" value="' + esc(s.icone || '') + '" maxlength="4"></div>' +
    '<div><label>Título da seção</label><input data-f="titulo" value="' + esc(s.titulo) + '"></div>' +
    '<div><label>Formato</label><select data-f="modo">' + Object.entries(MODOS).map(([k, v]) => '<option value="' + k + '"' + (s.modo === k ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></div></div>' +
    '<label>Alertas de atenção (um por linha; para linkar outra seção escreva [[Título da seção]])</label><textarea data-f="alertas">' + esc((s.alertas || []).join('\n')) + '</textarea>' +
    (s.itens || []).map((it, i) =>
      '<div class="mc-item-ed"><div class="mc-acoes">' +
      '<button class="mc-mini" data-act="item-sobe" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button class="mc-mini" data-act="item-desce" data-i="' + i + '"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button class="mc-mini del" data-act="item-del" data-i="' + i + '">Excluir</button></div>' +
      (s.modo === 'classificacoes' ? classifEdHtml(it, i) :
        '<div class="mc-linha" style="grid-template-columns:1fr 1fr"><div><label>Título</label><input data-i="' + i + '" data-f="it-titulo" value="' + esc(it.titulo) + '"></div>' +
        '<div><label>Etiqueta (prazo, responsável…)</label><input data-i="' + i + '" data-f="it-tag" value="' + esc(it.tag || '') + '"></div></div>' +
        '<label>Texto</label><textarea data-i="' + i + '" data-f="it-texto">' + esc(it.texto || '') + '</textarea>') + '</div>').join('') +
    '<button class="mc-addi" data-act="item-add">+ Adicionar item</button>' +
    '<div style="margin-top:22px;text-align:right"><button class="mc-mini del" data-act="sec-del">Excluir esta seção</button></div></div>';
}

/* ---------- montagem ---------- */
function render(){
  const m = $('#mc-overlay .mc-modal');
  const rev = row.updated_at ? new Date(row.updated_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  m.innerHTML =
    '<div class="mc-head"><h2>📘 ' + esc(row.titulo) + '<small>Consulta interna da equipe KARIA' + (editando ? ' · modo edição' : '') + '</small></h2>' +
    (editando
      ? '<button class="mc-hbtn cobre" data-act="salvar">Salvar</button><button class="mc-hbtn" data-act="cancelar">Cancelar</button>'
      : '<input class="mc-busca" id="mc-busca" placeholder="Buscar no manual…" value="' + esc(busca) + '"><button class="mc-hbtn" data-act="pdf" title="Gerar um PDF com todas as regras">📄 PDF</button><button class="mc-hbtn" data-act="editar">✏️ Editar</button><button class="mc-hbtn" data-act="fechar">Fechar ✕</button>') +
    '</div><div class="mc-corpo"><div class="mc-nav" id="mc-nav"></div><div class="mc-main" id="mc-main"></div></div>' +
    '<div class="mc-rodape"><span>Última revisão: ' + rev + '</span><span>' + (editando ? 'As alterações só valem depois de Salvar.' : 'Dúvida de direcionamento? Consulte aqui antes de lançar.') + '</span></div>';
  renderNav(); renderMain();
}
function renderNav(){
  $('#mc-nav').innerHTML = sec.map((s, i) =>
    '<button data-act="sec" data-i="' + i + '" class="' + (i === ativa && !(busca.trim() && !editando) ? 'on' : '') + '"><span class="mc-ic">' + esc(s.icone || '•') + '</span>' + esc(s.titulo) +
    (editando ? '<span class="mc-mv"><span data-act="sec-sobe" data-i="' + i + '">↑</span><span data-act="sec-desce" data-i="' + i + '">↓</span></span>' : '') + '</button>').join('') +
    (editando ? '<button class="mc-add" data-act="sec-add">+ Nova seção</button>' : '');
}
/* edição rápida: uma classificação só (nova ou existente), grava na hora */
function rapidoHtml(){
  const novo = rapido.idx === null;
  return '<h3><span>' + esc(sec[rapido.si].icone || '') + '</span>' + (novo ? 'Nova classificação' : 'Editar classificação') + '</h3>' +
    '<div class="mc-ed">' + classifEdHtml(rapido.item, 0) +
    '<div class="form-actions" style="display:flex;gap:10px;margin-top:20px;align-items:center">' +
    (novo ? '' : '<button class="mc-mini del" data-act="rap-excluir">Excluir</button>') +
    '<span style="flex:1"></span><button class="mc-mini" data-act="rap-cancelar">Cancelar</button><button class="mc-novo" data-act="rap-salvar">Salvar</button></div></div>';
}
function renderMain(){
  $('#mc-main').innerHTML = rapido ? rapidoHtml() : editando ? edicaoHtml() : (busca.trim() ? buscaHtml() : (sec[ativa] ? secaoHtml(sec[ativa], ativa) : '<div class="mc-vazio">Manual vazio.</div>'));
}

/* ---------- eventos ---------- */
function mover(arr, i, d){ const j = i + d; if(j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return j; }

/* grava no banco; trava por updated_at para não sobrescrever edição de outra pessoa */
async function persistir(novo){
  const { data: u } = await SB.auth.getUser();
  const { data, error } = await SB.from('karia_manuais_cliente')
    .update({ secoes: novo, revisado_por: u?.user?.id || null })
    .eq('id', row.id).eq('updated_at', row.updated_at).select().maybeSingle();
  if(error || !data){
    showToast(error ? 'Erro ao salvar o manual.' : 'Outra pessoa alterou o manual enquanto você editava. Feche e abra de novo.', 'err');
    return false;
  }
  row = data; sec = row.secoes;
  return true;
}
async function salvar(){
  if(sec.some(s => !String(s.titulo || '').trim())) return showToast('Toda seção precisa de título.', 'err');
  if(!await persistir(sec)) return;
  orig = null; editando = false;
  showToast('Manual salvo.');
  render();
}
async function salvarRapido(){
  const it = rapido.item;
  if(!String(it.titulo || '').trim()) return showToast('Dê um nome para a classificação.', 'err');
  it.eventos = (it.eventos || []).filter(e => [e.codigo, e.antiga, e.nome, e.prazo].some(v => String(v || '').trim()));
  const novo = clone(sec), its = novo[rapido.si].itens = novo[rapido.si].itens || [];
  if(rapido.idx === null){
    // entra no fim do mesmo grupo
    let pos = -1; its.forEach((x, n) => { if((x.grupo || '').trim() === (it.grupo || '').trim()) pos = n; });
    its.splice(pos < 0 ? its.length : pos + 1, 0, it);
  } else its[rapido.idx] = it;
  if(!await persistir(novo)) return;
  rapido = null; showToast('Classificação salva.'); render();
}
async function excluirRapido(){
  if(!confirm('Excluir esta classificação? Não dá para desfazer.')) return;
  const novo = clone(sec); novo[rapido.si].itens.splice(rapido.idx, 1);
  if(!await persistir(novo)) return;
  rapido = null; showToast('Classificação excluída.'); render();
}

/* ---------- exportar PDF: abre uma página de impressão com a marca; "Salvar como PDF" ---------- */
function pdfSecao(s){
  const sem = a => esc(a).replace(/\[\[([^\]]+)\]\]/g, '$1');
  const its = s.itens || [];
  let h = '<section><h2>' + esc(s.titulo) + '</h2>' +
    (s.alertas || []).filter(a => a.trim()).map(a => '<div class="al"><b>Atenção</b> ' + sem(a) + '</div>').join('');
  const tag = it => it.tag ? '<span class="tg">' + esc(it.tag) + '</span>' : '';
  const par = t => esc(t || '').replace(/\n/g, '<br>');
  if(!its.length) return h + '<p class="mu">Sem conteúdo.</p></section>';
  if(s.modo === 'classificacoes'){
    const grupos = [];
    its.forEach(it => { const g = (it.grupo || '').trim() || 'Outras'; let x = grupos.find(a => a.nome === g); if(!x) grupos.push(x = { nome: g, its: [] }); x.its.push(it); });
    h += grupos.map(g => '<h3>' + esc(g.nome) + '</h3><table><tr><th style="width:9%">Nº CPJ</th><th style="width:34%">Classificação</th><th>Eventos lançados</th></tr>' +
      g.its.map(it => '<tr><td class="num">' + esc(it.numero || '') + '</td><td><b>' + esc(it.titulo) + '</b>' + (it.texto ? '<div class="mu">' + par(it.texto) + '</div>' : '') + '</td><td>' +
        ((it.eventos || []).map(e => '<div><span class="cod">' + esc(e.codigo || '—') + '</span> ' + esc(e.nome) + (e.antiga ? ' <span class="mu">(antiga ' + esc(e.antiga) + ')</span>' : '') + (e.prazo ? ' — <b>' + esc(e.prazo) + '</b>' : '') + '</div>').join('') || '<span class="mu">—</span>') + '</td></tr>').join('') + '</table>').join('');
  } else if(s.modo === 'etapas'){
    h += '<ol class="et">' + its.map(it => '<li><div><b>' + esc(it.titulo) + '</b> ' + tag(it) + (it.texto ? '<div class="mu">' + par(it.texto) + '</div>' : '') + '</div></li>').join('') + '</ol>';
  } else if(s.modo === 'texto'){
    h += its.map(it => (it.titulo ? '<h3>' + esc(it.titulo) + '</h3>' : '') + fmt(it.texto)).join('');
  } else {
    h += '<table><tr><th style="width:38%">Item</th><th>Descrição</th></tr>' + its.map(it => '<tr><td><b>' + esc(it.titulo) + '</b><br>' + tag(it) + '</td><td>' + par(it.texto) + '</td></tr>').join('') + '</table>';
  }
  return h + '</section>';
}
function exportarPdf(){
  const hoje = new Date().toLocaleDateString('pt-BR');
  const rev = row.updated_at ? new Date(row.updated_at).toLocaleDateString('pt-BR') : hoje;
  const nome = row.titulo + ' - ' + hoje.replace(/\//g, '-');
  const css = '@page{size:A4;margin:16mm 15mm}*{box-sizing:border-box}body{font-family:Poppins,Arial,sans-serif;color:#0D1F2D;font-size:10.5pt;line-height:1.5;margin:0}' +
    '.cab{background:#0D1F2D;color:#F8F6F3;padding:18px 22px;border-radius:8px;margin-bottom:6px;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.cab small{color:#E0B98A;letter-spacing:2px;font-size:8pt;font-weight:700}.cab h1{font-family:Montserrat,Arial,sans-serif;font-size:17pt;margin:4px 0 2px}.cab p{margin:0;font-size:9pt;color:#C9D1D9}' +
    'h2{font-family:Montserrat,Arial,sans-serif;font-size:13pt;color:#0D1F2D;border-bottom:2px solid #B87333;padding-bottom:4px;margin:22px 0 10px;break-after:avoid}' +
    'h3{font-family:Montserrat,Arial,sans-serif;font-size:9.5pt;text-transform:uppercase;letter-spacing:.6px;color:#8A5222;margin:14px 0 6px;break-after:avoid}' +
    '.al{background:#FFF7ED;border-left:4px solid #B87333;padding:7px 11px;margin:6px 0;font-size:9.5pt;border-radius:4px;-webkit-print-color-adjust:exact;print-color-adjust:exact}.al b{color:#B87333;text-transform:uppercase;font-size:8pt;letter-spacing:.5px}' +
    'table{width:100%;border-collapse:collapse;margin:6px 0 10px}th{background:#F3E8DC;text-align:left;font-size:8.5pt;text-transform:uppercase;letter-spacing:.4px;padding:6px 8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    'td{padding:7px 8px;border-bottom:1px solid #E5E7EB;vertical-align:top}tr{break-inside:avoid}.num{font-weight:700;font-family:Montserrat,Arial,sans-serif}' +
    '.cod{background:#B87333;color:#fff;border-radius:4px;padding:0 6px;font-weight:700;font-size:8.5pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.tg{background:#F3E8DC;color:#8A5222;border-radius:10px;padding:0 8px;font-size:8.5pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}.mu{color:#6B7280;font-size:9pt}' +
    'ol.et{list-style:none;counter-reset:n;padding:0;margin:8px 0}ol.et li{counter-increment:n;display:flex;gap:12px;margin-bottom:9px;break-inside:avoid}' +
    'ol.et li::before{content:counter(n);flex:0 0 24px;height:24px;border-radius:50%;background:#B87333;color:#fff;font-weight:700;font-size:9pt;display:flex;align-items:center;justify-content:center;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    'p{margin:4px 0}ul{margin:4px 0;padding-left:18px}.rod{margin-top:22px;padding-top:8px;border-top:1px solid #E5E7EB;font-size:8.5pt;color:#6B7280}';
  const html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(nome) + '</title>' +
    '<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700&family=Poppins:wght@400;500;600&display=swap" rel="stylesheet"><style>' + css + '</style></head><body>' +
    '<div class="cab"><small>KARIA GESTÃO</small><h1>' + esc(row.titulo) + '</h1><p>Documento de regras da operação · atualizado em ' + rev + '</p></div>' +
    sec.map(pdfSecao).join('') +
    '<div class="rod">KARIA Gestão · Gestão Jurídica Estratégica · Gerado em ' + hoje + ' a partir do manual no KARIA OS.</div></body></html>';
  const w = window.open('', '_blank');
  if(!w) return showToast('O navegador bloqueou a janela. Permita pop-ups para este site e tente de novo.', 'err');
  w.document.open(); w.document.write(html); w.document.close();
  const imprimir = () => { w.focus(); w.print(); };
  if(w.document.fonts && w.document.fonts.ready) w.document.fonts.ready.then(() => setTimeout(imprimir, 300)); else setTimeout(imprimir, 1200);
}

function onClick(e){
  const t = e.target.closest('[data-act]');
  if(!t) return;
  const act = t.dataset.act, i = Number(t.dataset.i);
  const s = sec[ativa];
  if(act === 'ir'){ e.preventDefault(); ativa = i; busca = ''; const b = $('#mc-busca'); if(b) b.value = ''; renderNav(); renderMain(); return $('#mc-main').scrollTo(0, 0); }
  if(act === 'fechar') return fechar();
  if(act === 'pdf') return exportarPdf();
  if(act === 'rap-novo'){ rapido = { si: ativa, idx: null, item: { numero: '', titulo: '', grupo: '', eventos: [{ codigo: '', antiga: '', nome: '', prazo: '' }], texto: '' } }; return renderMain(); }
  if(act === 'rap-edit'){ const si = Number(t.dataset.s); ativa = si; rapido = { si, idx: i, item: clone(sec[si].itens[i]) }; renderNav(); return renderMain(); }
  if(act === 'rap-cancelar'){ rapido = null; return renderMain(); }
  if(act === 'rap-salvar') return salvarRapido();
  if(act === 'rap-excluir') return excluirRapido();
  if(rapido && (act === 'ev-add' || act === 'ev-del')){
    if(act === 'ev-add') (rapido.item.eventos = rapido.item.eventos || []).push({ codigo: '', antiga: '', nome: '', prazo: '' });
    else rapido.item.eventos.splice(Number(t.dataset.e), 1);
    return renderMain();
  }
  if(act === 'editar'){ if(rapido && !confirm('Descartar a classificação em edição?')) return; rapido = null; orig = clone(sec); editando = true; busca = ''; return render(); }
  if(act === 'cancelar'){ if(!confirm('Descartar as alterações?')) return; sec = orig; orig = null; editando = false; ativa = Math.min(ativa, sec.length - 1); if(ativa < 0) ativa = 0; return render(); }
  if(act === 'salvar') return salvar();
  if(act === 'toggle'){ aberta[t.dataset.k] = !aberta[t.dataset.k]; return t.classList.toggle('open'); }
  if(act === 'sec'){ if(e.target.closest('.mc-mv')) return; if(rapido){ if(!confirm('Descartar a classificação em edição?')) return; rapido = null; } ativa = i; if(!editando) busca = ''; const b = $('#mc-busca'); if(b) b.value = busca; renderNav(); return renderMain(); }
  if(act === 'sec-sobe' || act === 'sec-desce'){
    e.stopPropagation();
    const j = mover(sec, i, act === 'sec-sobe' ? -1 : 1);
    if(j !== false){ if(ativa === i) ativa = j; else if(ativa === j) ativa = i; renderNav(); }
    return;
  }
  if(act === 'sec-add'){ sec.push({ id: 's' + Date.now(), titulo: 'Nova seção', icone: '📌', modo: 'cartoes', alertas: [], itens: [] }); ativa = sec.length - 1; renderNav(); return renderMain(); }
  if(act === 'sec-del'){ if(!confirm('Excluir a seção “' + s.titulo + '” e todo o conteúdo dela?')) return; sec.splice(ativa, 1); ativa = Math.max(0, ativa - 1); renderNav(); return renderMain(); }
  if(act === 'grupo'){ const k = t.dataset.k; fechados[k] = !fechados[k]; return t.parentElement.classList.toggle('open'); }
  if(act === 'ev-add'){ (s.itens[i].eventos = s.itens[i].eventos || []).push({ codigo: '', antiga: '', nome: '', prazo: '' }); return renderMain(); }
  if(act === 'ev-del'){ s.itens[i].eventos.splice(Number(t.dataset.e), 1); return renderMain(); }
  if(act === 'item-add'){ (s.itens = s.itens || []).push(s.modo === 'classificacoes' ? { numero: '', titulo: '', grupo: '', eventos: [{ codigo: '', antiga: '', nome: '', prazo: '' }], texto: '' } : { titulo: '', tag: '', texto: '' }); renderMain(); const l = document.querySelectorAll('.mc-item-ed'); l[l.length - 1]?.scrollIntoView({ block: 'center' }); return; }
  if(act === 'item-del'){ if(!confirm('Excluir este item?')) return; s.itens.splice(i, 1); return renderMain(); }
  if(act === 'item-sobe'){ mover(s.itens, i, -1); return renderMain(); }
  if(act === 'item-desce'){ mover(s.itens, i, 1); return renderMain(); }
}

function onInput(e){
  const t = e.target;
  if(t.id === 'mc-busca'){ busca = t.value; renderNav(); return renderMain(); }
  if(rapido && t.dataset.f){
    const f = t.dataset.f, it = rapido.item;
    if(f === 'it-numero') it.numero = t.value;
    else if(f === 'it-titulo') it.titulo = t.value;
    else if(f === 'it-grupo') it.grupo = t.value;
    else if(f === 'it-texto') it.texto = t.value;
    else if(f.startsWith('ev-')) it.eventos[Number(t.dataset.e)][{ 'ev-codigo': 'codigo', 'ev-antiga': 'antiga', 'ev-nome': 'nome', 'ev-prazo': 'prazo' }[f]] = t.value;
    return;
  }
  if(!editando || !t.dataset.f) return;
  const s = sec[ativa], f = t.dataset.f, i = Number(t.dataset.i);
  if(f === 'alertas') s.alertas = t.value.split('\n');
  else if(f === 'icone' || f === 'titulo' || f === 'modo'){ s[f] = t.value; if(f !== 'modo') renderNav(); else renderMain(); }
  else if(f === 'it-numero') s.itens[i].numero = t.value;
  else if(f === 'it-grupo') s.itens[i].grupo = t.value;
  else if(f.startsWith('ev-')) s.itens[i].eventos[Number(t.dataset.e)][{ 'ev-codigo': 'codigo', 'ev-antiga': 'antiga', 'ev-nome': 'nome', 'ev-prazo': 'prazo' }[f]] = t.value;
  else if(f === 'it-titulo') s.itens[i].titulo = t.value;
  else if(f === 'it-tag') s.itens[i].tag = t.value;
  else if(f === 'it-texto') s.itens[i].texto = t.value;
}
})();
