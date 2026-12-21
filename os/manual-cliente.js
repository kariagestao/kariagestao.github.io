/* ===== MANUAL DO CLIENTE (DEV-024) =====
   Modal de consulta dentro da operação do cliente, só para a equipe logada no OS.
   Conteúdo na tabela karia_manuais_cliente (uma linha por cliente, seções em JSON).
   Para um cliente novo: inserir a linha na tabela e incluir o módulo em CLIENTES.
   Usa do index.html: SB, escH, showToast. */
(function(){
'use strict';

const CLIENTES = { linzmeyer: 'linzmeyer' };   // módulo do OS -> cliente na tabela
const MODOS = { cartoes: 'Cartões', etapas: 'Etapas (passo a passo)', texto: 'Texto' };

let slug = null, row = null, sec = [], orig = null;
let ativa = 0, busca = '', editando = false, aberta = {};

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
  row = data; sec = row.secoes || []; ativa = 0; busca = ''; editando = false; aberta = {};
  render();
};

function fechar(){
  if(editando && !confirm('Sair sem salvar as alterações?')) return;
  editando = false;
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
function alertasHtml(s){
  return (s.alertas || []).filter(a => a.trim()).map(a => '<div class="mc-alerta"><b>Atenção</b>' + esc(a) + '</div>').join('');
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
function secaoHtml(s, si){
  const its = s.itens || [];
  let h = '<h3><span>' + esc(s.icone || '') + '</span>' + esc(s.titulo) + '</h3>' + alertasHtml(s);
  if(!its.length) return h + '<div class="mc-vazio">Esta seção ainda está vazia. Clique em Editar para preencher.</div>';
  if(s.modo === 'etapas') return h + '<div class="mc-etapas">' + its.map((it, i) => etapaHtml(it, i + 1, si + '-' + i)).join('') + '</div>';
  if(s.modo === 'texto') return h + '<div class="mc-texto">' + its.map(it => (it.titulo ? '<h4>' + esc(it.titulo) + '</h4>' : '') + fmt(it.texto)).join('') + '</div>';
  return h + '<div class="mc-grade">' + its.map(cartaoHtml).join('') + '</div>';
}
function buscaHtml(){
  const q = norm(busca.trim());
  let h = '', total = 0;
  sec.forEach(s => {
    const achou = (s.itens || []).filter(it => norm([it.titulo, it.tag, it.texto].join(' ')).includes(q));
    const al = (s.alertas || []).filter(a => norm(a).includes(q));
    if(!achou.length && !al.length) return;
    total += achou.length + al.length;
    h += '<div class="mc-sec-rot">' + esc(s.icone || '') + ' ' + esc(s.titulo) + '</div>' +
      al.map(a => '<div class="mc-alerta"><b>Atenção</b>' + esc(a) + '</div>').join('') +
      '<div class="mc-grade">' + achou.map(cartaoHtml).join('') + '</div>';
  });
  return total ? h : '<div class="mc-vazio">Nada encontrado para “' + esc(busca) + '”.</div>';
}

/* ---------- edição ---------- */
function edicaoHtml(){
  const s = sec[ativa];
  if(!s) return '<div class="mc-vazio">Adicione uma seção para começar.</div>';
  const n = (s.itens || []).length;
  return '<div class="mc-ed">' +
    '<div class="mc-linha"><div><label>Ícone</label><input data-f="icone" value="' + esc(s.icone || '') + '" maxlength="4"></div>' +
    '<div><label>Título da seção</label><input data-f="titulo" value="' + esc(s.titulo) + '"></div>' +
    '<div><label>Formato</label><select data-f="modo">' + Object.entries(MODOS).map(([k, v]) => '<option value="' + k + '"' + (s.modo === k ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></div></div>' +
    '<label>Alertas de atenção (um por linha)</label><textarea data-f="alertas">' + esc((s.alertas || []).join('\n')) + '</textarea>' +
    (s.itens || []).map((it, i) =>
      '<div class="mc-item-ed"><div class="mc-acoes">' +
      '<button class="mc-mini" data-act="item-sobe" data-i="' + i + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button class="mc-mini" data-act="item-desce" data-i="' + i + '"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
      '<button class="mc-mini del" data-act="item-del" data-i="' + i + '">Excluir</button></div>' +
      '<div class="mc-linha" style="grid-template-columns:1fr 1fr"><div><label>Título</label><input data-i="' + i + '" data-f="it-titulo" value="' + esc(it.titulo) + '"></div>' +
      '<div><label>Etiqueta (prazo, responsável…)</label><input data-i="' + i + '" data-f="it-tag" value="' + esc(it.tag || '') + '"></div></div>' +
      '<label>Texto</label><textarea data-i="' + i + '" data-f="it-texto">' + esc(it.texto || '') + '</textarea></div>').join('') +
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
      : '<input class="mc-busca" id="mc-busca" placeholder="Buscar no manual…" value="' + esc(busca) + '"><button class="mc-hbtn" data-act="editar">✏️ Editar</button><button class="mc-hbtn" data-act="fechar">Fechar ✕</button>') +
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
function renderMain(){
  $('#mc-main').innerHTML = editando ? edicaoHtml() : (busca.trim() ? buscaHtml() : (sec[ativa] ? secaoHtml(sec[ativa], ativa) : '<div class="mc-vazio">Manual vazio.</div>'));
}

/* ---------- eventos ---------- */
function mover(arr, i, d){ const j = i + d; if(j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return j; }

async function salvar(){
  if(sec.some(s => !String(s.titulo || '').trim())) return showToast('Toda seção precisa de título.', 'err');
  const { data: u } = await SB.auth.getUser();
  const { data, error } = await SB.from('karia_manuais_cliente')
    .update({ secoes: sec, revisado_por: u?.user?.id || null })
    .eq('id', row.id).eq('updated_at', row.updated_at).select().maybeSingle();
  if(error || !data){
    return showToast(error ? 'Erro ao salvar o manual.' : 'Outra pessoa alterou o manual enquanto você editava. Feche e abra de novo.', 'err');
  }
  row = data; sec = row.secoes; orig = null; editando = false;
  showToast('Manual salvo.');
  render();
}

function onClick(e){
  const t = e.target.closest('[data-act]');
  if(!t) return;
  const act = t.dataset.act, i = Number(t.dataset.i);
  const s = sec[ativa];
  if(act === 'fechar') return fechar();
  if(act === 'editar'){ orig = clone(sec); editando = true; busca = ''; return render(); }
  if(act === 'cancelar'){ if(!confirm('Descartar as alterações?')) return; sec = orig; orig = null; editando = false; ativa = Math.min(ativa, sec.length - 1); if(ativa < 0) ativa = 0; return render(); }
  if(act === 'salvar') return salvar();
  if(act === 'toggle'){ aberta[t.dataset.k] = !aberta[t.dataset.k]; return t.classList.toggle('open'); }
  if(act === 'sec'){ if(e.target.closest('.mc-mv')) return; ativa = i; if(!editando) busca = ''; const b = $('#mc-busca'); if(b) b.value = busca; renderNav(); return renderMain(); }
  if(act === 'sec-sobe' || act === 'sec-desce'){
    e.stopPropagation();
    const j = mover(sec, i, act === 'sec-sobe' ? -1 : 1);
    if(j !== false){ if(ativa === i) ativa = j; else if(ativa === j) ativa = i; renderNav(); }
    return;
  }
  if(act === 'sec-add'){ sec.push({ id: 's' + Date.now(), titulo: 'Nova seção', icone: '📌', modo: 'cartoes', alertas: [], itens: [] }); ativa = sec.length - 1; renderNav(); return renderMain(); }
  if(act === 'sec-del'){ if(!confirm('Excluir a seção “' + s.titulo + '” e todo o conteúdo dela?')) return; sec.splice(ativa, 1); ativa = Math.max(0, ativa - 1); renderNav(); return renderMain(); }
  if(act === 'item-add'){ (s.itens = s.itens || []).push({ titulo: '', tag: '', texto: '' }); renderMain(); const l = document.querySelectorAll('.mc-item-ed'); l[l.length - 1]?.scrollIntoView({ block: 'center' }); return; }
  if(act === 'item-del'){ if(!confirm('Excluir este item?')) return; s.itens.splice(i, 1); return renderMain(); }
  if(act === 'item-sobe'){ mover(s.itens, i, -1); return renderMain(); }
  if(act === 'item-desce'){ mover(s.itens, i, 1); return renderMain(); }
}

function onInput(e){
  const t = e.target;
  if(t.id === 'mc-busca'){ busca = t.value; renderNav(); return renderMain(); }
  if(!editando || !t.dataset.f) return;
  const s = sec[ativa], f = t.dataset.f, i = Number(t.dataset.i);
  if(f === 'alertas') s.alertas = t.value.split('\n');
  else if(f === 'icone' || f === 'titulo' || f === 'modo'){ s[f] = t.value; if(f !== 'modo') renderNav(); }
  else if(f === 'it-titulo') s.itens[i].titulo = t.value;
  else if(f === 'it-tag') s.itens[i].tag = t.value;
  else if(f === 'it-texto') s.itens[i].texto = t.value;
}
})();
