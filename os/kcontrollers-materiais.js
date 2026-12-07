/* ========= K CONTROLLERS — materiais (DEV-019) ========= */
(function(){
'use strict';

const BASE = 'https://k-controllers-webhook.kariagestao25.workers.dev/admin/materiais';
const CATEGORIAS = { guias:'Guia', aulas:'Material de aula', checklists:'Checklist', modelos:'Modelo', roteiros:'Roteiro', ebooks:'Ebook', artigos:'Artigo' };
const ANTECEDENCIA = 5; // dias; igual a DIAS_DE_ANTECEDENCIA no Worker
const SITUACOES = { falta:'Sem rascunho', aprovar:'Para aprovar', agendado:'Agendado', noar:'No ar' };

const mat = { lista:[], aberto:null, ocupado:false, previaUrl:null };
const el = id => document.getElementById(id);
const diaBR = t => new Date(t).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
const diaISO = t => t ? new Date(t).toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'}) : '';

async function chamar(url, corpo, tipoCorpo){
  const { data } = await SB.auth.getSession();
  const token = data?.session?.access_token;
  if(!token) throw new Error('Sua sessão expirou. Saia e entre de novo.');
  let res;
  try{
    res = await fetch(url,{method:'POST',headers:{'Content-Type':tipoCorpo||'application/json',Authorization:'Bearer '+token},body:tipoCorpo?corpo:JSON.stringify(corpo)});
  }catch(e){ throw new Error('Sem conexão com o servidor. Tente de novo.'); }
  const dados = await res.json().catch(()=>null);
  if(!res.ok || !dados) throw new Error(dados?.error || 'O servidor não respondeu como esperado.');
  return dados;
}
const acao = (nome, extra) => chamar(BASE, {acao:nome, ...extra});

function situacao(m){
  if(!m.file_path) return 'falta';
  if(!m.is_published) return 'aprovar';
  return new Date(m.publish_at) > new Date() ? 'agendado' : 'noar';
}

const chegaEm = m => new Date(new Date(m.publish_at).getTime() - ANTECEDENCIA*86400000);
function selo(m, s){
  if(s==='falta' && m.erro_geracao) return 'Não consegui escrever';
  if(s==='falta' && m.em_cronograma && chegaEm(m) > new Date()) return 'Rascunho chega em '+diaBR(chegaEm(m)).slice(0,5);
  return SITUACOES[s];
}

/* ---------- lista ---------- */
function linha(m){
  const s = situacao(m);
  const atrasado = (s==='falta'||s==='aprovar') && new Date(m.publish_at) < new Date();
  return `<button type="button" class="kc-mat kc-mat-${s}" data-mat="abrir" data-id="${m.id}">
    <span class="kc-mat-data">${m.publish_at?diaBR(m.publish_at):'Sem data'}</span>
    <span class="kc-mat-info"><strong>${escH(m.title)}</strong>
      <small>${CATEGORIAS[m.category]||''}${m.author?' · '+escH(m.author):''}${m.em_cronograma?'':' · fora do cronograma'}</small></span>
    <span class="kc-mat-lado"><span class="kc-selo">${selo(m,s)}</span>${atrasado?'<span class="kc-atraso">Data já passou</span>':''}</span>
  </button>`;
}
function pintar(){
  const noAr = mat.lista.filter(m=>situacao(m)==='noar').reverse();
  const resto = mat.lista.filter(m=>situacao(m)!=='noar');
  el('kc-mat-lista').innerHTML =
    (resto.length ? resto.map(linha).join('') : '<div class="kc-vazio">Nada por publicar.</div>') +
    (noAr.length ? '<h3 class="section-title kc-mat-titulo">Já no ar</h3>'+noAr.map(linha).join('') : '');
}
async function carregar(){
  if(!mat.lista.length) el('kc-mat-lista').innerHTML='<div class="kc-vazio">Carregando…</div>';
  try{
    mat.lista = (await acao('listar')).materiais;
    pendencias.quando = Date.now(); pendencias.lista = mat.lista;
    pintar();
  }catch(e){
    el('kc-mat-lista').innerHTML=`<div class="kc-vazio">${escH(e.message)}</div>`;
  }
}

/* ---------- janela do material ---------- */
function limparPrevia(){
  if(mat.previaUrl) URL.revokeObjectURL(mat.previaUrl);
  mat.previaUrl = null;
  el('kc-mat-previa').innerHTML = '';
}
async function mostrarPrevia(m){
  limparPrevia();
  const alvo = el('kc-mat-previa');
  if(!m.file_path){ alvo.innerHTML='<div class="kc-vazio">Quando o rascunho for escrito, ele aparece aqui para você ler.</div>'; return; }
  alvo.innerHTML='<div class="kc-vazio">Abrindo a prévia…</div>';
  try{
    const { url, tipo } = await acao('previa',{id:m.id});
    const res = await fetch(url);
    if(!res.ok) throw new Error('Não foi possível abrir o arquivo.');
    if(mat.aberto?.id!==m.id || mat.aberto.file_path!==m.file_path) return;
    if(tipo==='xlsx'){
      alvo.innerHTML=`<div class="kc-vazio">Planilha não tem prévia aqui. <a href="${escH(url)}">Baixar para conferir</a></div>`;
      return;
    }
    const quadro = document.createElement('iframe');
    quadro.title = 'Prévia do material';
    if(tipo==='pdf'){
      mat.previaUrl = URL.createObjectURL(new Blob([await res.arrayBuffer()],{type:'application/pdf'}));
      quadro.src = mat.previaUrl;
    }else{
      // Na prévia ficam de fora os scripts de login e de cookies; o resto roda isolado do OS
      const doc = new DOMParser().parseFromString(await res.text(),'text/html');
      doc.querySelectorAll('script').forEach(s=>{
        if(/createClient|supabase|consent\.js/.test((s.getAttribute('src')||'')+s.textContent)) s.remove();
      });
      quadro.setAttribute('sandbox','allow-scripts');
      quadro.srcdoc = '<!doctype html>'+doc.documentElement.outerHTML;
    }
    alvo.innerHTML='';
    alvo.appendChild(quadro);
  }catch(e){
    alvo.innerHTML=`<div class="kc-vazio">${escH(e.message)}</div>`;
  }
}

function pintarJanela(){
  const m = mat.aberto;
  const s = m ? situacao(m) : null;
  el('kc-mat-titulo').textContent = m ? m.title : 'Novo material';
  el('kc-mat-etapa').hidden = !m;
  el('kc-mat-previa').hidden = !m;
  el('kc-mat-aprovar').hidden = s!=='aprovar';
  el('kc-mat-tirar').hidden = !(s==='noar'||s==='agendado');
  el('kc-mat-excluir').hidden = !(m && !m.em_cronograma && !m.is_published);
  el('kc-mat-gerar').textContent = m?.gerado_em ? 'Escrever de novo' : 'Escrever rascunho agora';
  el('kc-mat-ajuste').hidden = !m?.gerado_em;
  el('kc-mat-salvar').textContent = m ? 'Salvar dados' : 'Criar e continuar';
  if(m){
    el('kc-mat-situacao').textContent = selo(m,s) + (s==='agendado' ? ' para '+diaBR(m.publish_at)+', às 9h' : '') + (m.erro_geracao ? ': '+m.erro_geracao : '');
    el('kc-mat-enviar').textContent = m.file_path ? 'Trocar por arquivo pronto' : 'Enviar arquivo pronto';
  }
}
function preencher(m){
  el('kc-mat-form').reset();
  el('kc-mat-erro').textContent='';
  el('kc-mat-pedido').value='';
  if(m){
    el('kc-mat-nome').value = m.title;
    el('kc-mat-categoria').value = m.category;
    el('kc-mat-data').value = diaISO(m.publish_at);
    el('kc-mat-autoria').value = m.author||'';
    el('kc-mat-descricao').value = m.description||'';
    el('kc-mat-texto').value = m.texto_base||'';
  }
}
function abrir(m){
  if(mat.ocupado) return;
  mat.aberto = m || null;
  preencher(mat.aberto);
  pintarJanela();
  el('kc-mat-modal').classList.add('open');
  if(m) mostrarPrevia(m); else { limparPrevia(); el('kc-mat-nome').focus(); }
}
function fechar(){
  if(mat.ocupado && !el('kc-mat-andamento').hidden) return;   // não perder o que está sendo escrito
  mat.aberto=null; limparPrevia(); el('kc-mat-modal').classList.remove('open'); }

const dadosDoFormulario = () => ({
  title: el('kc-mat-nome').value, category: el('kc-mat-categoria').value, publish_on: el('kc-mat-data').value,
  author: el('kc-mat-autoria').value, description: el('kc-mat-descricao').value, texto_base: el('kc-mat-texto').value,
});
const mudou = () => {
  const m = mat.aberto, d = dadosDoFormulario();
  return d.title!==m.title || d.category!==m.category || d.publish_on!==diaISO(m.publish_at) || d.author!==(m.author||'') || d.description!==(m.description||'') || d.texto_base!==(m.texto_base||'');
};

// Executa uma ação sem deixar clicar duas vezes e mostra o erro na janela
async function fazer(tarefa){
  if(mat.ocupado) return;
  mat.ocupado=true;
  el('kc-mat-modal').classList.add('kc-ocupado');
  el('kc-mat-erro').textContent='';
  try{ await tarefa(); }
  catch(e){ el('kc-mat-erro').textContent=e.message; }
  finally{ mat.ocupado=false; el('kc-mat-modal').classList.remove('kc-ocupado'); }
}
async function salvarDados(){
  const d = dadosDoFormulario();
  const { material } = mat.aberto ? await acao('atualizar',{id:mat.aberto.id,...d}) : await acao('criar',d);
  mat.aberto = material;
  preencher(material);
  pintarJanela();
  await carregar();
}

function salvar(evento){
  evento.preventDefault();
  fazer(async()=>{
    const novo = !mat.aberto;
    await salvarDados();
    if(novo) mostrarPrevia(mat.aberto);
    showToast(novo?'Material criado. Agora envie o arquivo.':'Dados salvos.');
  });
}
function enviarArquivo(){
  const campo = el('kc-mat-arquivo');
  const arquivo = campo.files[0];
  campo.value='';
  if(!arquivo || !mat.aberto) return;
  const tipo = arquivo.name.split('.').pop().toLowerCase().replace(/^htm$/,'html');
  if(!['html','pdf','xlsx'].includes(tipo)){ el('kc-mat-erro').textContent='Envie um arquivo HTML, PDF ou Excel (.xlsx).'; return; }
  if(mat.aberto.is_published && !confirm('Trocar o arquivo tira o material do ar até você aprovar de novo. Continuar?')) return;
  fazer(async()=>{
    const { material } = await chamar(`${BASE}/arquivo?id=${mat.aberto.id}&tipo=${tipo}`, arquivo, 'application/octet-stream');
    mat.aberto = material;
    pintarJanela();
    mostrarPrevia(material);
    showToast('Arquivo enviado. Confira a prévia e aprove.');
    await carregar();
  });
}
// Escrever e ajustar demoram: a janela avisa e segura os botões até o rascunho voltar
function escrever(nome, aviso){
  const pedido = el('kc-mat-pedido').value.trim();
  if(nome==='ajustar' && !pedido){ el('kc-mat-erro').textContent='Escreva o que precisa mudar.'; el('kc-mat-pedido').focus(); return; }
  const m = mat.aberto;
  if(m.is_published && !confirm('Mudar o texto tira o material do ar até você aprovar de novo. Continuar?')) return;
  if(nome==='gerar' && m.file_path && !confirm('Escrever um texto novo substitui o que está aqui. Continuar?')) return;
  fazer(async()=>{
    const andamento = el('kc-mat-andamento');
    try{
      if(mudou()) await salvarDados();
      andamento.textContent = aviso+' Leva um ou dois minutos: deixe esta janela aberta.';
      andamento.hidden = false;
      const { material } = await acao(nome,{id:m.id, ...(nome==='ajustar'?{pedido}:{})});
      mat.aberto = material;
      preencher(material);
      pintarJanela();
      mostrarPrevia(material);
      showToast('Rascunho pronto. Leia e aprove.');
      el('kc-mat-etapa').scrollIntoView({block:'nearest'});
    }finally{
      andamento.hidden = true;
      await carregar();
    }
  });
}
function aprovar(){
  fazer(async()=>{
    if(mudou()) await salvarDados();   // aprova o que está escrito na tela
    const m = mat.aberto;
    const futuro = new Date(m.publish_at) > new Date();
    const pergunta = futuro
      ? `Aprovar "${m.title}"? Ele aparece para os membros em ${diaBR(m.publish_at)}, às 9h.`
      : `Aprovar "${m.title}"? Ele aparece para os membros agora, e o aviso de material novo é enviado.`;
    if(!confirm(pergunta)) return;
    await acao('aprovar',{id:m.id});
    fechar();
    showToast(futuro?'Aprovado e agendado.':'Aprovado. Já está no ar.');
    await carregar();
  });
}
function tirar(){
  if(!confirm('Tirar este material do ar? Ele deixa de aparecer para os membros.')) return;
  fazer(async()=>{
    const { material } = await acao('tirar',{id:mat.aberto.id});
    mat.aberto = material;
    pintarJanela();
    showToast('Material fora do ar.');
    await carregar();
  });
}
function excluir(){
  if(!confirm('Excluir este material e o arquivo dele? Não dá para desfazer.')) return;
  fazer(async()=>{
    await acao('excluir',{id:mat.aberto.id});
    fechar();
    showToast('Material excluído.');
    await carregar();
  });
}

/* ---------- ligação com o OS ---------- */
document.addEventListener('click',e=>{
  const botao = e.target.closest('[data-mat]');
  if(!botao) return;
  const qual = botao.dataset.mat;
  if(qual==='novo') return abrir();
  if(qual==='abrir') return abrir(mat.lista.find(m=>m.id===botao.dataset.id));
  if(qual==='fechar') return fechar();
  if(qual==='enviar') return el('kc-mat-arquivo').click();
  if(qual==='gerar') return escrever('gerar','Escrevendo o rascunho…');
  if(qual==='ajustar') return escrever('ajustar','Fazendo o ajuste…');
  if(qual==='aprovar') return aprovar();
  if(qual==='tirar') return tirar();
  if(qual==='excluir') return excluir();
});
el('kc-mat-form').addEventListener('submit',salvar);
el('kc-mat-arquivo').addEventListener('change',enviarArquivo);

window.kcMateriaisAbrir = carregar;

// Meu dia: o que espera aprovação (a consulta é guardada por 5 minutos)
const pendencias = { quando:0, lista:[] };
window.kcPendentes = async () => {
  if(!window.kcEhAdmin?.(currentUser)) return [];
  if(Date.now()-pendencias.quando > 300000){
    try{ pendencias.lista = (await acao('listar')).materiais; pendencias.quando = Date.now(); }
    catch(e){ console.warn('[MEU DIA] materiais:', e.message); }
  }
  const limite = Date.now()+ANTECEDENCIA*86400000, passado = Date.now()-30*86400000;
  return pendencias.lista.filter(m=>{
    const s = situacao(m), sai = new Date(m.publish_at).getTime();
    return s==='aprovar' || (s==='falta' && m.em_cronograma && sai<=limite && sai>=passado);
  }).map(m=>({ id:m.id, titulo:m.title, pronto:!!m.file_path, data:diaISO(m.publish_at) }));
};
// usado pelo Meu dia: abre direto o material que espera aprovação
window.kcMateriaisMostrar = async id => {
  await carregar();
  const m = mat.lista.find(x=>x.id===id);
  if(m) abrir(m);
};
})();
