/* ========= MARKETING — aba Prospecção =========
   Pessoas que a KARIA escolheu contatar (planilha, LinkedIn, perdidos do pipeline). NÃO são assinantes da newsletter:
   assinante é só quem pede pelo site (aba "Assinantes"). Tabela karia_prospeccao (RLS só equipe).
   Cada pessoa guarda as campanhas que já recebeu; o envio e as listas novas devem pular quem já recebeu a mesma. */
(function(){
'use strict';

const pr={ linhas:[], emails:new Map(), assinantes:0, filtro:'ativa', busca:'', camp:'', modo:'tem', alvo:null, ocupado:false };
const el=id=>document.getElementById(id);
const br=s=>{ if(!s) return ''; const [a,m,d]=String(s).slice(0,10).split('-'); return d&&m?`${d}/${m}`:''; };
const SITU={ ativa:'Prospecto', perdido:'Perdido', no_cadastro:'Já no cadastro', saiu:'Saiu', invalido:'E-mail inválido' };
const SITU_COR={ ativa:'nl-ok', perdido:'nl-pend', no_cadastro:'nl-pend', saiu:'', invalido:'' };

async function carregar(){
  const [p,e,a]=await Promise.all([
    SB.from('karia_prospeccao').select('email,nome,escritorio,origem,situacao,obs,campanhas,created_at').order('nome',{ascending:true,nullsFirst:false}).limit(5000),
    SB.from('karia_emails').select('id,assunto').limit(500),
    SB.from('karia_newsletter_inscritos').select('email',{count:'exact',head:true}).eq('lista',true).is('descadastrada_em',null)
  ]);
  if(p.error) throw p.error;
  pr.linhas=p.data||[];
  pr.emails=new Map((e.data||[]).map(x=>[x.id,x.assunto]));
  pr.assinantes=a.count||0;
}

function nomeCampanha(chave){
  if(chave==='recesso-2026-12') return 'Recesso 2026/27';
  if(chave.startsWith('email-')){ const s=pr.emails.get(chave.slice(6)); return s?(s.length>38?s.slice(0,36)+'…':s):'E-mail enviado'; }
  return chave;
}
function chaves(){
  const s=new Set(); pr.linhas.forEach(r=>(r.campanhas||[]).forEach(c=>s.add(c.chave)));
  return [...s];
}
const teve=(r,k)=>(r.campanhas||[]).some(c=>c.chave===k);

function filtradas(){
  const q=pr.busca.trim().toLowerCase();
  return pr.linhas.filter(r=>{
    if(pr.filtro!=='todos'&&r.situacao!==pr.filtro) return false;
    if(pr.camp){ const t=teve(r,pr.camp); if(pr.modo==='tem'?!t:t) return false; }
    if(q&&!((r.nome||'')+' '+(r.escritorio||'')+' '+r.email).toLowerCase().includes(q)) return false;
    return true;
  });
}

function linha(r){
  const camps=(r.campanhas||[]).map(c=>`<i class="nl-tag nl-ok" title="Recebeu em ${escH(br(c.data))}">${escH(nomeCampanha(c.chave))} · ${escH(br(c.data))}</i>`).join(' ');
  const quando=r.obs?`<small>${escH(r.obs)}</small>`:'';
  const acao=r.situacao==='ativa'
    ?`<button type="button" class="btn em-nao" data-pr="perdido" data-e="${escH(r.email)}">Marcar como perdido</button>`
    :r.situacao==='perdido'?`<button type="button" class="btn" data-pr="ativa" data-e="${escH(r.email)}">Voltar para prospecto</button>`:'';
  return `<div class="nl-linha${r.situacao==='ativa'?'':' nl-avalidar'}">
    <span class="nl-nome"><b>${escH(r.nome||r.escritorio||r.email)}</b><small>${escH(r.escritorio&&r.nome?r.escritorio+' · ':'')}${escH(r.email)}</small>${quando}</span>
    <span class="nl-origem">${escH(r.origem||'—')}<br>${camps||'<small>Nenhuma campanha ainda</small>'}</span>
    <span class="nl-status"><i class="nl-tag ${SITU_COR[r.situacao]||''}">${escH(SITU[r.situacao]||r.situacao)}</i></span>
    <span class="nl-acoes">${acao}</span></div>`;
}

function pintar(){
  const alvo=pr.alvo; if(!alvo||!alvo.isConnected||alvo.dataset.aba!=='prospeccao') return;
  const conta=k=>pr.linhas.filter(r=>r.situacao===k).length;
  const chip=(k,nome,n)=>`<button type="button" class="em-chip${pr.filtro===k?' on':''}" data-pr="filtro" data-e="${k}">${nome} <small>${n}</small></button>`;
  const lista=filtradas(), cs=chaves();
  alvo.innerHTML=`<div class="mk-aviso"><span><b>Prospecção não é newsletter.</b> Aqui ficam as pessoas que a KARIA escolheu contatar. Hoje há <b>${pr.assinantes}</b> assinante${pr.assinantes===1?'':'s'} da newsletter (só quem pede pelo site) e <b>${conta('ativa')}</b> prospectos ativos. Campanhas de prospecção saem de segunda a sexta, até 30 por dia (o resto da cota do e-mail fica para cobrança e comunidade). Quem já recebeu uma campanha não entra nela de novo.</span></div>
    <fieldset class="nl-incluir"><legend>Incluir alguém na prospecção</legend>
      <input class="form-control" id="pr-nome" placeholder="Nome (opcional)" maxlength="80">
      <input class="form-control" id="pr-esc" placeholder="Escritório (opcional)" maxlength="120">
      <input class="form-control" id="pr-email" type="email" placeholder="e-mail@escritorio.com.br" maxlength="160">
      <button type="button" class="btn btn-primary" data-pr="incluir">Incluir</button>
    </fieldset>
    <div class="em-chips">${chip('ativa','Prospectos',conta('ativa'))}${chip('perdido','Perdidos',conta('perdido'))}${chip('no_cadastro','Já no cadastro',conta('no_cadastro'))}${chip('saiu','Saíram',conta('saiu'))}${chip('invalido','E-mail inválido',conta('invalido'))}${chip('todos','Todos',pr.linhas.length)}</div>
    <fieldset class="nl-incluir"><legend>Buscar e filtrar por campanha</legend>
      <input class="form-control" id="pr-busca" value="${escH(pr.busca)}" autocomplete="off" placeholder="Buscar por nome, escritório ou e-mail">
      <select class="form-control" id="pr-modo"><option value="tem"${pr.modo==='tem'?' selected':''}>Receberam</option><option value="nao"${pr.modo==='nao'?' selected':''}>Ainda não receberam</option></select>
      <select class="form-control" id="pr-camp"><option value="">(qualquer campanha)</option>${cs.map(k=>`<option value="${escH(k)}"${pr.camp===k?' selected':''}>${escH(nomeCampanha(k))}</option>`).join('')}</select>
    </fieldset>
    <div class="nl-lista">${lista.length?lista.map(linha).join(''):'<div class="mk-vazio">Ninguém neste filtro.</div>'}</div>`;
  const b=el('pr-busca'); if(b&&document.activeElement===document.body){ /* mantém o foco de quem está digitando */ }
}

async function mostrarAba(alvo){
  pr.alvo=alvo; alvo.dataset.aba='prospeccao';
  if(!pr.linhas.length) alvo.innerHTML='<div class="mk-vazio">Carregando…</div>';
  try{ await carregar(); pintar(); }
  catch(err){ console.error('[PROSPECÇÃO]',err); alvo.innerHTML='<div class="mk-vazio">Não foi possível carregar a lista. Tente de novo.</div>'; }
}

async function acao(nome,e){
  if(nome==='filtro'){ pr.filtro=e; return pintar(); }
  if(nome==='perdido'||nome==='ativa'){
    const r=pr.linhas.find(x=>x.email===e);
    if(nome==='perdido'&&!confirm(`Marcar ${r?.nome||e} como perdido?\nElas não entram nas campanhas de prospecção; podem receber o conteúdo de relacionamento.`)) return;
    const {error}=await SB.from('karia_prospeccao').update({situacao:nome,obs:nome==='perdido'?'Marcado como perdido por você em '+new Date().toLocaleDateString('pt-BR'):null}).eq('email',e);
    if(error) throw error;
    showToast(nome==='perdido'?'Marcada como perdida.':'Voltou para prospecto.');
  }else if(nome==='incluir'){
    const email=(el('pr-email').value||'').trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('Digite um e-mail válido.');
    if(pr.linhas.some(x=>x.email===email)) throw new Error('Essa pessoa já está na lista.');
    const {error}=await SB.from('karia_prospeccao').insert({email,nome:(el('pr-nome').value||'').trim()||null,escritorio:(el('pr-esc').value||'').trim()||null,origem:'incluída por você',situacao:'ativa'});
    if(error) throw error;
    showToast('Incluída na prospecção.');
  }
  await carregar(); pintar();
}

document.addEventListener('input',ev=>{
  if(ev.target.id==='pr-busca'){ pr.busca=ev.target.value; const pos=ev.target.selectionStart; pintar(); const n=el('pr-busca'); if(n){ n.focus(); n.setSelectionRange(pos,pos); } }
});
document.addEventListener('change',ev=>{
  if(ev.target.id==='pr-camp'){ pr.camp=ev.target.value; pintar(); }
  if(ev.target.id==='pr-modo'){ pr.modo=ev.target.value; pintar(); }
});
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('#mk-corpo [data-pr]');
  if(!b||pr.ocupado) return;
  pr.ocupado=true; b.disabled=true;
  try{ await acao(b.dataset.pr,b.dataset.e); }
  catch(err){ console.error('[PROSPECÇÃO]',err); showToast(err.message||'Não foi possível concluir.','err'); }
  finally{ pr.ocupado=false; b.disabled=false; }
});

window.mkProspeccao={ mostrar:mostrarAba };
})();
