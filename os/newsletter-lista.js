/* ========= MARKETING — aba Lista da newsletter =========
   Quem recebe a newsletter mensal: inscritos pelo site e pessoas incluídas pela equipe (leads do cadastro).
   Tabela karia_newsletter_inscritos (lista = true). Alterações passam pelas funções karia_news_lista_* (só equipe). */
(function(){
'use strict';

const nl={ linhas:[], filtro:'todos', alvo:null, ocupado:false, cadastro:[] };
const el=id=>document.getElementById(id);
const br=s=>s?new Date(s).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'2-digit'}):'';

async function carregar(){
  const {data,error}=await SB.from('karia_newsletter_inscritos')
    .select('email,nome,origem,lista,lista_origem,validada_em,descadastrada_em,created_at')
    .or('lista.eq.true,descadastrada_em.not.is.null').order('nome',{ascending:true,nullsFirst:false}).limit(3000);
  if(error) throw error;
  nl.linhas=data||[];
  /* cadastro de pessoas (qualquer categoria) para a busca de quem incluir */
  const [c,x]=await Promise.all([
    SB.from('karia_contatos').select('id,nome,empresa,email,categoria,email_temas').limit(2000),
    SB.from('karia_contatos_emails').select('contato_id,email,nome,temas').limit(2000)
  ]);
  const porId=new Map((c.data||[]).map(k=>[k.id,k]));
  nl.cadastro=[];
  (c.data||[]).forEach(k=>{ if(k.email) nl.cadastro.push({email:k.email.trim().toLowerCase(),nome:k.nome||'',empresa:k.empresa||'',categoria:k.categoria||'',temas:k.email_temas}); });
  (x.data||[]).forEach(r=>{ const k=porId.get(r.contato_id); if(r.email) nl.cadastro.push({email:r.email.trim().toLowerCase(),nome:r.nome||k?.nome||'',empresa:k?.empresa||'',categoria:k?.categoria||'',temas:r.temas}); });
}
const naLista=()=>nl.linhas.filter(r=>r.lista&&!r.descadastrada_em);
const saiu=()=>nl.linhas.filter(r=>r.descadastrada_em);
const origemTxt=r=>r.lista_origem==='site'?'Inscrição pelo site':/^lead do cadastro/.test(r.lista_origem||'')?'Lead do cadastro':/^incluida pela equipe/.test(r.lista_origem||'')?'Incluída por você':(r.lista_origem||'—');

function linha(r){
  const ok=!!r.validada_em;
  return `<div class="nl-linha${ok?'':' nl-avalidar'}">
    <span class="nl-nome"><b>${escH(r.nome||r.email)}</b><small>${escH(r.email)}</small></span>
    <span class="nl-origem">${escH(origemTxt(r))}</span>
    <span class="nl-status">${ok?'<i class="nl-tag nl-ok">validada</i>':'<i class="nl-tag nl-pend">a validar</i>'}</span>
    <span class="nl-acoes">
      ${ok?'':`<button type="button" class="btn" data-nl="validar" data-e="${escH(r.email)}">Validar</button>`}
      <button type="button" class="btn em-nao" data-nl="tirar" data-e="${escH(r.email)}">Tirar da lista</button>
    </span></div>`;
}

function pintar(){
  const alvo=nl.alvo; if(!alvo||!alvo.isConnected||alvo.dataset.aba!=='lista') return;
  const todos=naLista(), pend=todos.filter(r=>!r.validada_em), site=todos.filter(r=>r.lista_origem==='site');
  const f=nl.filtro;
  const mostrar=f==='pend'?pend:f==='site'?site:todos;
  const chip=(k,nome,n)=>`<button type="button" class="em-chip${f===k?' on':''}" data-nl="filtro" data-e="${k}">${nome} <small>${n}</small></button>`;
  alvo.innerHTML=`<div class="mk-aviso">Estas pessoas recebem a newsletter mensal. Quem sai pelo link do e-mail, ou tem "conteúdos" desmarcado no cadastro, sai daqui sozinho. Qualquer pessoa do cadastro (lead, cliente, ex-cliente, parceiro) pode entrar, desde que tenha "conteúdos" marcado.${pend.length?`<button type="button" class="btn btn-primary" data-nl="validar-todos">Validar as ${pend.length} que faltam</button>`:''}</div>
    <fieldset class="nl-incluir"><legend>Incluir alguém do cadastro</legend>
      <input class="form-control" id="nl-busca" autocomplete="off" placeholder="Buscar por nome, empresa ou e-mail (qualquer categoria; precisa ter &quot;conteúdos&quot; marcado)">
      <div id="nl-sugestoes" class="nl-sugestoes"></div>
    </fieldset>
    <fieldset class="nl-incluir"><legend>Incluir alguém de fora do cadastro</legend>
      <input class="form-control" id="nl-nome" placeholder="Nome (opcional)" maxlength="80">
      <input class="form-control" id="nl-email" type="email" placeholder="e-mail@escritorio.com.br" maxlength="160">
      <button type="button" class="btn btn-primary" data-nl="incluir">Incluir</button>
    </fieldset>
    <div class="em-chips">${chip('todos','Todos',todos.length)}${chip('pend','A validar',pend.length)}${chip('site','Inscritos pelo site',site.length)}</div>
    <div class="nl-lista">${mostrar.length?mostrar.map(linha).join(''):'<div class="mk-vazio">Ninguém neste filtro.</div>'}</div>
    ${saiu().length?`<h4 class="em-titulo">Saíram da newsletter (${saiu().length})</h4><div class="nl-lista">${saiu().map(r=>`<div class="nl-linha nl-saiu"><span class="nl-nome"><b>${escH(r.nome||r.email)}</b><small>${escH(r.email)}</small></span><span class="nl-origem">saiu em ${br(r.descadastrada_em)}</span></div>`).join('')}</div>`:''}`;
}

async function mostrarAba(alvo){
  nl.alvo=alvo; alvo.dataset.aba='lista';
  if(!nl.linhas.length) alvo.innerHTML='<div class="mk-vazio">Carregando…</div>';
  try{ await carregar(); pintar(); }
  catch(err){ console.error('[LISTA NEWS]',err); alvo.innerHTML='<div class="mk-vazio">Não foi possível carregar a lista. Tente de novo.</div>'; }
}

async function rpc(nome,args){
  const {data,error}=await SB.rpc(nome,args);
  if(error) throw error;
  return data;
}
async function acao(nome,e){
  if(nome==='filtro'){ nl.filtro=e; return pintar(); }
  if(nome==='validar'){ await rpc('karia_news_lista_validar',{p_email:e,p_validar:true}); }
  else if(nome==='validar-todos'){
    const n=naLista().filter(r=>!r.validada_em).length;
    if(!confirm(`Marcar as ${n} pessoas como validadas?`)) return;
    await rpc('karia_news_lista_validar_todos',{});
  }else if(nome==='tirar'){
    const r=nl.linhas.find(x=>x.email===e);
    if(!confirm(`Tirar ${r?.nome||e} da lista da newsletter?\nEla também sai das newsletters já em rascunho ou aprovadas.`)) return;
    await rpc('karia_news_lista_tirar',{p_email:e});
  }else if(nome==='incluir-cad'){
    const b=document.querySelector(`#nl-sugestoes [data-e="${CSS.escape(e)}"]`);
    const r=await rpc('karia_news_lista_incluir',{p_email:e,p_nome:b?.dataset.n||''});
    if(r==='sem_conteudos') throw new Error('Marque "conteúdos" no cadastro dessa pessoa primeiro.');
    if(r==='saiu') throw new Error('Essa pessoa pediu para sair da newsletter.');
    showToast('Incluída na lista.');
  }else if(nome==='incluir'){
    const email=(el('nl-email').value||'').trim(), nome2=(el('nl-nome').value||'').trim();
    if(!email) throw new Error('Digite o e-mail.');
    const r=await rpc('karia_news_lista_incluir',{p_email:email,p_nome:nome2});
    if(r==='email_invalido') throw new Error('E-mail inválido.');
    if(r==='saiu') throw new Error('Essa pessoa pediu para sair da newsletter. Ela só volta se pedir de novo pelo site e confirmar.');
    if(r==='sem_conteudos') throw new Error('Essa pessoa está no cadastro sem "conteúdos" marcado. Marque lá primeiro.');
    showToast(r==='ja_estava'?'Já estava na lista.':'Incluída na lista.');
  }
  await carregar(); pintar();
  window.mkEmails?.recarregar?.();
}
function sugerir(){
  const alvo=el('nl-sugestoes'); if(!alvo) return;
  const q=(el('nl-busca').value||'').trim().toLowerCase();
  if(q.length<2){ alvo.innerHTML=''; return; }
  const ja=new Set(naLista().map(r=>r.email));
  const saiuSet=new Set(saiu().map(r=>r.email));
  const ach=nl.cadastro.filter(c=>!ja.has(c.email)&&(c.nome+' '+c.empresa+' '+c.email).toLowerCase().includes(q)).slice(0,8);
  alvo.innerHTML=ach.length?ach.map(c=>{
    const sem=Array.isArray(c.temas)&&!c.temas.includes('conteudos'), foi=saiuSet.has(c.email);
    const motivo=foi?'pediu para sair':sem?'sem "conteúdos" marcado':'';
    return `<button type="button" class="btn" ${motivo?'disabled':''} data-nl="incluir-cad" data-e="${escH(c.email)}" data-n="${escH(c.nome)}">+ ${escH(c.nome||c.email)} <small>${escH(c.categoria?c.categoria+' · ':'')}${escH(c.empresa?c.empresa+' · ':'')}${escH(c.email)}${motivo?' · '+motivo:''}</small></button>`;
  }).join(''):'<small>Ninguém encontrado no cadastro (ou já está na lista).</small>';
}
document.addEventListener('input',ev=>{ if(ev.target.id==='nl-busca') sugerir(); });
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('#mk-corpo [data-nl]');
  if(!b||nl.ocupado) return;
  nl.ocupado=true; b.disabled=true;
  try{ await acao(b.dataset.nl,b.dataset.e); }
  catch(err){ console.error('[LISTA NEWS]',err); showToast(err.message||'Não foi possível concluir.','err'); }
  finally{ nl.ocupado=false; b.disabled=false; }
});

window.mkLista={ mostrar:mostrarAba };
})();
