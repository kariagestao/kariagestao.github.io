/* ========= MARKETING — aba Nutrição (DEV-035) =========
   Quem baixou o Guia ou o E-book e a sequência de 5 e-mails. Nada sai com os envios desligados.
   Quem envia é a função mkt-nutricao. */
(function(){
'use strict';

const nu={ downloads:[], pessoas:[], envios:[], textos:[], ligada:false, alvo:null, aberto:null, ocupado:false };
const NOMES={'1-guia':'1º · quem fez o Guia','1-ebook':'1º · quem baixou o E-book','2':'2º','3':'3º','4':'4º','5':'5º · convite'};
const QUANDO={1:'dia útil seguinte',2:'2 dias depois',3:'4 dias depois',4:'5 dias depois',5:'6 dias depois'};
const MATERIAL={guia:'Guia',ebook:'E-book'};
const NIVEIS=['Base Operacional','Em Desenvolvimento','Alta Maturidade'];
const el=id=>document.getElementById(id);
const br=s=>s?new Date(s.length===10?s+'T12:00:00':s).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}):'';

async function carregar(){
  const r=await Promise.all([
    SB.from('karia_nutricao').select('*').order('created_at',{ascending:false}).limit(1000),
    SB.from('karia_nutricao_pessoas').select('*').limit(1000),
    SB.from('karia_nutricao_envios').select('email,passo,enviado_em,clicado_em').limit(5000),
    SB.from('karia_nutricao_textos').select('*').order('id'),
    SB.from('karia_nutricao_config').select('ligada').maybeSingle()
  ]);
  const erro=r.find(x=>x.error); if(erro) throw erro.error;
  [nu.downloads,nu.pessoas,nu.envios,nu.textos]=r.slice(0,4).map(x=>x.data||[]);
  nu.ligada=!!r[4].data?.ligada;
}

/* uma linha por pessoa */
function lista(){
  const por=new Map();
  nu.downloads.forEach(d=>por.set(d.email,[...(por.get(d.email)||[]),d]));
  return [...por].map(([email,ds])=>{
    const p=nu.pessoas.find(x=>x.email===email), guia=ds.find(d=>d.material==='guia');
    const cliques=nu.envios.filter(x=>x.email===email&&x.clicado_em);
    const recebe=ds.some(d=>d.autoriza&&d.situacao==='aguardando');
    let situacao;
    if(p?.descadastrada_em) situacao='Pediu para não receber';
    else if(p?.encerrada) situacao='Parou: '+p.encerrada;
    else if(p?.pausada) situacao='Pausada';
    else if(p?.passo>=5) situacao='Sequência concluída';
    else if(!recebe) situacao=ds.some(d=>d.situacao==='fora')?'Não recebe: já é cliente ou parceiro':'Não recebe';
    else situacao=`${p?.passo||0} de 5 enviados`+(p?.proximo_em?` · próximo em ${br(p.proximo_em)}`:'');
    return { email, ds, p, guia, recebe, situacao,
      nome:ds[0].nome,
      clicou:cliques.length?`clicou no e-mail ${cliques.map(c=>c.passo).sort().join(', ')}`:'',
      convite:cliques.some(c=>c.passo===5) };
  });
}

function cartao(x){
  const zap=x.ds.find(d=>d.autoriza_whatsapp&&d.whatsapp)?.whatsapp;
  const podePausar=x.recebe&&!x.p?.descadastrada_em&&!x.p?.encerrada&&(x.p?.passo||0)<5;
  return `<article class="nu-pessoa${x.convite?' nu-quente':''}">
    <div><strong>${escH(x.nome)}</strong> <small>${escH(x.email)}</small>
      <div class="nu-detalhe">${x.ds.map(d=>MATERIAL[d.material]+' em '+br(d.created_at)).join(' · ')}${x.guia?.nivel?` · ${escH(x.guia.nivel)} (${x.guia.pontos}/30)`:''}${zap?' · WhatsApp autorizado: '+escH(zap):''}</div>
      <div class="nu-detalhe"><strong>${escH(x.situacao)}</strong>${x.clicou?' · '+x.clicou:''}</div></div>
    <div class="nu-acoes">
      ${podePausar?`<button type="button" class="btn" data-nu="pausar" data-id="${escH(x.email)}">${x.p?.pausada?'Retomar':'Pausar'}</button>`:''}
      <button type="button" class="btn" data-nu="pipeline" data-id="${escH(x.email)}">Mandar para o pipeline</button>
    </div></article>`;
}

function pintar(){
  const alvo=nu.alvo; if(!alvo||!alvo.isConnected||alvo.dataset.aba!=='nutricao') return;
  const pessoas=lista();
  alvo.innerHTML=`<div class="mk-aviso"><span>${nu.ligada
      ?'Envios <strong>ligados</strong>. Saem em dia útil, das 9h às 18h, fora do recesso.'
      :'Envios <strong>desligados</strong>. Revise os textos e ligue quando estiver tudo certo.'}</span>
      <button type="button" class="btn btn-primary" data-nu="ligar">${nu.ligada?'Desligar':'Ligar envios'}</button></div>
    <h4 class="em-titulo">Textos da sequência</h4>
    ${nu.textos.map(t=>`<button type="button" class="em-item" data-nu="abrir" data-id="${t.id}"><span class="em-data">${QUANDO[t.passo]}</span><span class="em-assunto">${escH(t.assunto)}</span><span class="em-status">${NOMES[t.id]}</span></button>`).join('')}
    <h4 class="em-titulo">Pessoas (${pessoas.length})</h4>
    ${pessoas.length?pessoas.map(cartao).join(''):'<div class="mk-vazio">Ninguém baixou um material desde que a lista foi criada.</div>'}`;
}

async function mostrar(alvo){
  nu.alvo=alvo; alvo.dataset.aba='nutricao';
  alvo.innerHTML='<div class="mk-vazio">Carregando…</div>';
  try{ await carregar(); pintar(); }
  catch(err){ console.error('[NUTRIÇÃO]',err); alvo.innerHTML='<div class="mk-vazio">Não foi possível carregar a nutrição. Tente de novo.</div>'; }
}

/* ---------- um texto ---------- */
const modal=document.createElement('div');
modal.className='modal-overlay'; modal.id='nu-modal';
document.body.appendChild(modal);

function abrir(id){
  const t=nu.aberto=nu.textos.find(x=>x.id===id); if(!t) return;
  modal.innerHTML=`<div class="modal em-modal">
    <div class="modal-title"><span>E-mail ${NOMES[t.id]}</span><button type="button" class="md-x" data-nu="fechar" aria-label="Fechar">×</button></div>
    <div class="em-colunas">
      <div>
        <label>Assunto<input class="form-control" id="nu-assunto" maxlength="150" value="${escH(t.assunto)}"></label>
        <label>Título na arte<input class="form-control" id="nu-tit" maxlength="100" value="${escH(t.titulo)}"></label>
        <label>Texto <small>{nome} vira o primeiro nome${t.por_nivel?'; {resultado} vira o parágrafo do nível':''}</small><textarea class="form-control" id="nu-texto" rows="11" maxlength="5000">${escH(t.texto)}</textarea></label>
        ${t.por_nivel?NIVEIS.map((n,i)=>`<label>Parágrafo para ${n}<textarea class="form-control" id="nu-nivel${i}" rows="3" maxlength="1000">${escH(t.por_nivel[n]||'')}</textarea></label>`).join(''):''}
        <label>Texto do botão<input class="form-control" id="nu-botao" maxlength="60" value="${escH(t.botao)}"></label>
        <label>O botão abre <small>página do nosso site ou a agenda</small><input class="form-control" id="nu-link" maxlength="300" value="${escH(t.link)}"></label>
      </div>
      <div><iframe id="nu-previa" title="Como o e-mail vai chegar" sandbox=""></iframe></div>
    </div>
    <div class="em-botoes">
      <button type="button" class="btn btn-primary" data-nu="salvar">Salvar</button>
      <button type="button" class="btn" data-nu="teste">Mandar teste para contato@</button>
    </div></div>`;
  modal.classList.add('open');
  previa();
}
const fechar=()=>{ modal.classList.remove('open'); modal.innerHTML=''; };

function ler(){
  const d={assunto:el('nu-assunto').value.trim(),titulo:el('nu-tit').value.trim(),texto:el('nu-texto').value.trim(),botao:el('nu-botao').value.trim(),link:el('nu-link').value.trim()};
  if(nu.aberto.por_nivel) d.por_nivel=Object.fromEntries(NIVEIS.map((n,i)=>[n,el('nu-nivel'+i).value.trim()]));
  return d;
}
let espera, pedido=0;
async function previa(){
  const quadro=el('nu-previa'); if(!quadro) return;
  const n=++pedido;
  const {data,error}=await SB.functions.invoke('mkt-nutricao',{body:{acao:'previa',...ler()}});
  if(n===pedido&&quadro.isConnected) quadro.srcdoc=error||!data?.html?'<p style="font-family:sans-serif">Não consegui montar a prévia.</p>':data.html;
}

async function mandarParaPipeline(email){
  const x=lista().find(p=>p.email===email); if(!x) return;
  if(!confirm(`Colocar ${x.nome} no pipeline, em "Novo lead"?\n\nA sequência de e-mails dessa pessoa para.`)) return;
  const {data:{user}}=await SB.auth.getUser();
  const padrao=email.replace(/[\\%_]/g,'\\$&');
  let r=await SB.from('karia_contatos').select('id').ilike('email',padrao).limit(1);
  if(r.error) throw r.error;
  let contato=r.data?.[0];
  if(!contato){
    const d=x.ds[0], zap=x.ds.find(i=>i.autoriza_whatsapp&&i.whatsapp)?.whatsapp||null;
    r=await SB.from('karia_contatos').insert({user_id:user.id,nome:x.nome,email,whatsapp:zap,empresa:x.ds.find(i=>i.escritorio)?.escritorio||null,cargo:x.ds.find(i=>i.cargo)?.cargo||null,categoria:'Lead',origem:d.material==='guia'?'Guia de Maturidade':'E-book Legal Operations'}).select('id').single();
    if(r.error) throw r.error;
    contato=r.data;
  }
  r=await SB.from('karia_pipeline').select('id').eq('contato_id',contato.id).neq('etapa','Perdido').limit(1);
  if(r.error) throw r.error;
  const jaTinha=!!r.data?.length;
  if(!jaTinha){
    r=await SB.from('karia_pipeline').insert({user_id:user.id,responsavel_id:user.id,contato_id:contato.id,etapa:'Novo lead'});
    if(r.error) throw r.error;
  }
  r=await SB.from('karia_nutricao_pessoas').upsert({email,encerrada:'está no pipeline'},{onConflict:'email'});
  if(r.error) throw r.error;
  showToast(jaTinha?'Essa pessoa já estava no pipeline.':'Card criado no pipeline, em Novo lead.');
}

async function acao(nome,id){
  if(nome==='abrir') return abrir(id);
  if(nome==='fechar') return fechar();
  if(nome==='salvar'){
    const d=ler();
    if(!d.assunto||!d.titulo||!d.texto||!d.botao||!d.link) throw new Error('Preencha todos os campos.');
    if(!/^https:\/\/(www\.kariagestao\.com\/|cal\.com\/kariagestao)/.test(d.link)) throw new Error('O link precisa ser do nosso site ou da nossa agenda.');
    if(nu.ligada&&!confirm('Salvar a mudança desliga os envios. Você liga de novo depois. Continuar?')) return;
    const {error}=await SB.from('karia_nutricao_textos').update(d).eq('id',nu.aberto.id);
    if(error) throw error;
    showToast('Texto salvo.'); fechar();
  }else if(nome==='teste'){
    const {data,error}=await SB.functions.invoke('mkt-nutricao',{body:{acao:'teste',...ler()}});
    if(error||!data?.ok) throw new Error('Não consegui mandar o teste.');
    return showToast('Teste enviado para '+data.para);
  }else if(nome==='ligar'){
    const ligar=!nu.ligada;
    if(ligar&&!confirm('Ligar os envios?\n\nQuem está na lista e ainda não recebeu começa a receber a sequência em dia útil, das 9h às 18h.')) return;
    const {error}=await SB.from('karia_nutricao_config').update({ligada:ligar,ligada_em:ligar?new Date().toISOString():null}).eq('id',true);
    if(error) throw error;
    showToast(ligar?'Envios ligados.':'Envios desligados.');
  }else if(nome==='pausar'){
    const p=nu.pessoas.find(x=>x.email===id);
    let q;
    if(p) q=await SB.from('karia_nutricao_pessoas').update({pausada:!p.pausada}).eq('email',id);
    else{
      /* ainda não entrou na fila: cria já pausada, com a data do 1º e-mail */
      const dia=new Date(nu.downloads.filter(d=>d.email===id).pop().created_at); dia.setDate(dia.getDate()+1);
      q=await SB.from('karia_nutricao_pessoas').insert({email:id,pausada:true,proximo_em:dia.toLocaleDateString('en-CA')});
    }
    if(q.error) throw q.error;
  }else if(nome==='pipeline'){
    await mandarParaPipeline(id);
  }
  await carregar(); pintar();
}

async function clique(ev){
  const b=ev.target.closest('[data-nu]');
  if(!b||nu.ocupado) return;
  nu.ocupado=true; b.disabled=true;
  try{ await acao(b.dataset.nu,b.dataset.id); }
  catch(err){ console.error('[NUTRIÇÃO]',err); showToast(err.message||'Não foi possível concluir.','err'); }
  finally{ nu.ocupado=false; b.disabled=false; }
}
modal.addEventListener('click',clique);
modal.addEventListener('input',()=>{ clearTimeout(espera); espera=setTimeout(previa,600); });
document.addEventListener('click',ev=>{ if(ev.target.closest('#mk-corpo [data-nu]')) clique(ev); });

window.mkNutricao={ mostrar };
})();
