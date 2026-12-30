/* ========= MARKETING — aba E-mails (karia_emails) =========
   Nada é enviado sem "Aprovar". Quem envia é a função mkt-emails, na data marcada. */
(function(){
'use strict';

const em={ lista:[], clientes:[], aberto:null, alvo:null, ocupado:false };
const STATUS={rascunho:'A aprovar',aprovado:'Aprovado',enviando:'Enviando',enviado:'Enviado',falhou:'Falhou',cancelado:'Cancelado'};

const hojeIso=()=>{ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const br=s=>s.slice(8,10)+'/'+s.slice(5,7)+(s.slice(0,4)!==hojeIso().slice(0,4)?'/'+s.slice(0,4):'');
const dias=s=>Math.round((new Date(s+'T00:00:00')-new Date(hojeIso()+'T00:00:00'))/86400000);
const el=id=>document.getElementById(id);
const paraRevisar=e=>e.status==='falhou'||(e.status==='rascunho'&&dias(e.enviar_em)<=e.revisar_dias);

async function carregar(){
  const [e,c,p,x,ins,ed]=await Promise.all([
    SB.from('karia_emails').select('*').order('enviar_em').limit(500),
    SB.from('karia_clientes').select('razao_social,status,email,contato:karia_contatos(id,nome,email,email_temas)').eq('status','Ativo'),
    SB.from('karia_contatos').select('id,nome,empresa,email,email_temas').order('nome').limit(1000),
    SB.from('karia_contatos_emails').select('contato_id,email,nome,temas'),
    SB.from('karia_newsletter_inscritos').select('email,nome').eq('lista',true).is('descadastrada_em',null),
    SB.from('karia_news_edicoes').select('id,alvo,status,temas').eq('status','tema').order('alvo')
  ]);
  em.edicoes=ed.data||[]; em.listaN=(ins.data||[]).length;
  em.listaPessoas=(ins.data||[]).map(r=>({email:(r.email||'').trim().toLowerCase(),nome:r.nome||''}));
  if(e.error) throw e.error;
  em.lista=e.data||[];
  /* e-mails adicionais de cada contato (pessoas do escritório) */
  em.extras={};
  (x.data||[]).forEach(r=>{ (em.extras[r.contato_id]=em.extras[r.contato_id]||[]).push({email:(r.email||'').trim().toLowerCase(),nome:r.nome||'',temas:r.temas||[]}); });
  /* busca no cadastro: o principal (se recebe algo) e todos os adicionais */
  em.contatos=[];
  (p.data||[]).forEach(ct=>{
    const emp=ct.empresa||'', pe=(ct.email||'').trim().toLowerCase();
    if(pe&&(ct.email_temas||['x']).length) em.contatos.push({email:pe,nome:ct.nome||'',empresa:emp});
    (em.extras[ct.id]||[]).forEach(r=>em.contatos.push({email:r.email,nome:r.nome||ct.nome||'',empresa:emp}));
  });
  /* lista da newsletter (inscritos do site + leads incluídos por ela): aparece na busca de quem recebe */
  em.inscritosSite=(ins.data||[]).map(r=>({email:(r.email||'').trim().toLowerCase(),nome:r.nome||'',empresa:'Lista da newsletter'}));
  em.inscritosSite.forEach(r=>{ if(!em.contatos.some(c=>c.email===r.email)) em.contatos.push(r); });
  em.clientesBase=(c.data||[]);
  em.semClientes=!!c.error;
}
/* clientes ativos que recebem o tema ("avisos" ou "conteudos"): principal (se não foi desligado) + adicionais com o tema */
function clientesPara(tema){
  const vistos=new Set(), out=[];
  const poe=(email,nome,empresa)=>{ email=(email||'').trim().toLowerCase(); if(email&&!vistos.has(email)){ vistos.add(email); out.push({email,nome:nome||'',empresa:empresa||''}); } };
  em.clientesBase.forEach(b=>{
    const ct=b.contato||{};
    const pe=ct.email||b.email, temas=ct.id?(ct.email_temas||['conteudos','avisos','cobranca','contrato']):['conteudos','avisos','cobranca','contrato'];
    if(pe&&temas.includes(tema)) poe(pe,ct.nome,b.razao_social);
    ((ct.id&&em.extras[ct.id])||[]).filter(r=>r.temas.includes(tema)).forEach(r=>poe(r.email,r.nome||ct.nome,b.razao_social));
  });
  return out;
}

/* ---------- lista ---------- */
/* etiqueta de cada e-mail: newsletter (arte própria), institucional (tipo conteúdo) ou aviso */
const CATS={aviso:'Aviso',institucional:'Datas e campanhas',newsletter:'Newsletter'};
const catDe=e=>e.publico==='newsletter'?'newsletter':e.tipo==='conteudo'||e.html_modelo?'institucional':'aviso';
function linha(e){
  const n=dias(e.enviar_em), cat=catDe(e);
  const quando=e.status==='enviado'?'enviado em '+br(String(e.enviado_em||e.enviar_em).slice(0,10)):
    (n<0?'era para '+br(e.enviar_em):n===0?'envia hoje':n===1?'envia amanhã':'envia em '+br(e.enviar_em));
  return `<button type="button" class="em-item em-${e.status}" data-em="abrir" data-id="${e.id}">
    <span class="em-data">${quando}</span><span class="em-assunto"><i class="em-tag em-tag-${cat}">${CATS[cat]}</i>${escH(e.assunto)}</span><span class="em-status">${STATUS[e.status]}</span></button>`;
}
function pintarLista(){
  const alvo=em.alvo; if(!alvo||!alvo.isConnected||alvo.dataset.aba!=='emails') return;
  const grupo=(titulo,itens,vazio)=>itens.length||vazio?`<h4 class="em-titulo">${titulo}</h4>${itens.length?itens.map(linha).join(''):`<div class="mk-vazio">${vazio}</div>`}`:'';
  const fim=['enviado','cancelado'];
  const f=em.filtro||'todos', lista=em.lista.filter(e=>f==='todos'||catDe(e)===f);
  const chip=(k,nome)=>{ const n=k==='todos'?em.lista.length:em.lista.filter(e=>catDe(e)===k).length; return n||k==='todos'?`<button type="button" class="em-chip${f===k?' on':''}" data-em="filtro" data-id="${k}">${nome} <small>${n}</small></button>`:''; };
  const chips=`<div class="em-chips">${chip('todos','Todos')}${Object.keys(CATS).map(k=>chip(k,CATS[k])).join('')}</div>`;
  alvo.innerHTML=`<div class="mk-aviso">Nada é enviado sem a sua aprovação. Os e-mails saem entre 9h e 18h do dia marcado.<button type="button" class="btn btn-primary" data-em="novo">+ Novo e-mail</button></div>`+chips+
    temasEdicao()+
    grupo('Para aprovar',lista.filter(paraRevisar),'Nada esperando por você agora.')+
    grupo('Aprovados, aguardando a data',lista.filter(e=>e.status==='aprovado'||e.status==='enviando'))+
    grupo('Programados',lista.filter(e=>e.status==='rascunho'&&!paraRevisar(e)))+
    grupo('Histórico',lista.filter(e=>fim.includes(e.status)&&!(e.status==='cancelado'&&dias(e.enviar_em)<0)).reverse());
}
const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
/* newsletter mensal: 3 temas para ela escolher; só depois a IA escreve o texto */
function temasEdicao(){
  return (em.edicoes||[]).map(ed=>`<div class="em-temas"><h4 class="em-titulo">Newsletter de ${MESES[+ed.alvo.slice(5,7)-1]} · envio ${br(ed.alvo)}</h4>
    <div class="mk-aviso">Escolha o tema desta edição (só gestão e controladoria jurídica). Depois de escolher, o texto é escrito e fica aqui para você ler, ajustar e aprovar. Nada sai sem a sua aprovação.</div>
    ${(ed.temas||[]).map((t,i)=>`<div class="em-tema"><b>${escH(t.titulo)}</b><p>${escH(t.angulo)}</p><button type="button" class="btn btn-primary" data-em="tema" data-id="${ed.id}" data-i="${i}">Escrever com este tema</button></div>`).join('')}
    <button type="button" class="btn" data-em="outros" data-id="${ed.id}">Propor outros 3 temas</button></div>`).join('');
}
async function mostrar(alvo){
  em.alvo=alvo; alvo.dataset.aba='emails';
  if(!em.lista.length) alvo.innerHTML='<div class="mk-vazio">Carregando…</div>';
  try{ await carregar(); pintarLista(); }
  catch(err){ console.error('[E-MAILS]',err); alvo.innerHTML='<div class="mk-vazio">Não foi possível carregar os e-mails. Tente de novo.</div>'; }
}

function listaClientes(marcado){
  return em.clientes.length?em.clientes.map(c=>`<label class="em-quem"><input type="checkbox" value="${escH(c.email)}" ${marcado(c)?'checked':''}> ${escH(c.nome||c.empresa)} <small>${escH(c.email)}</small></label>`).join(''):`<small>${em.semClientes?'Não consegui ler os clientes.':'Nenhum cliente ativo com e-mail para este tipo.'}</small>`;
}

/* ---------- um e-mail ---------- */
const modal=document.createElement('div');
modal.className='modal-overlay'; modal.id='em-modal';
document.body.appendChild(modal);

function abrir(id){
  em.aberto=id?em.lista.find(x=>x.id===id):{assunto:'',titulo:'',texto:'Prezado Cliente,\n\n',tipo:'aviso',enviar_em:hojeIso(),status:'rascunho',destinatarios:[]};
  const e=em.aberto; if(!e) return;
  em.clientes=clientesPara(e.tipo==='conteudo'?'conteudos':'avisos');
  const editavel=['rascunho','falhou','cancelado'].includes(e.status), trava=editavel?'':'disabled';
  /* rascunho sem escolha salva: todos os clientes ativos */
  let salvos=[...(e.destinatarios||[])];
  const marcado=c=>salvos.length?salvos.some(d=>d.email===c.email):!em.reenvio; /* cópia para reenvio nasce sem ninguém marcado */
  const extras=salvos.filter(d=>!em.clientes.some(c=>c.email===d.email)).map(d=>d.email);
  const falhas=e.resultado?.falhas||[];
  /* newsletter (arte própria): texto, título e destinatários não se editam aqui; só a data */
  const news=!!e.html_modelo, travaNews=news?'disabled':trava;
  const nl=e.publico==='newsletter'&&!news; /* newsletter mensal: texto editável, quem recebe é a lista própria */
  if(nl&&editavel){ /* quem entrou na lista depois da última gravação aparece marcado; quem ela tirou não volta */
    const vistos=new Set([...(e.lista_vista||[]),...salvos.map(d=>d.email)]);
    salvos.push(...(em.listaPessoas||[]).filter(p=>!vistos.has(p.email)));
  }
  /* arte pronta para clientes ou comunidade (ex.: Natal): quem entrou depois da criação do rascunho aparece marcado */
  const natal=news&&String(e.titulo).startsWith('Natal ·'), comunidade=news&&e.publico==='todos';
  /* felicitação e aviso vão para todos; convite, evento, novidade e material só para quem autorizou em Meu Perfil */
  const soAutorizados=/^(Convite|Evento|Novidade|Material) ·/.test(e.titulo);
  const atuais=comunidade?(em.assinantes||[]).filter(p=>!soAutorizados||p.autorizou):natal&&e.publico==='clientes'?em.clientes:[];
  if(editavel&&e.id&&atuais.length){
    const vistos=new Set([...(e.lista_vista||[]),...salvos.map(d=>d.email)]);
    salvos=[...salvos,...atuais.filter(p=>!vistos.has(p.email))];
  }
  if(news||nl) em.news=salvos.map(d=>({email:d.email,nome:d.nome||(em.contatos||[]).find(c=>c.email===d.email)?.nome||'',empresa:(em.contatos||[]).find(c=>c.email===d.email)?.empresa||'',marcado:true}));
  const quemNews=`<fieldset ${trava}><legend>Quem recebe</legend>
    <div id="em-news-lista" class="em-news-lista"></div>
    <label>Incluir alguém do cadastro <small>digite o nome, a empresa ou o e-mail</small><input class="form-control" id="em-busca" autocomplete="off" placeholder="Buscar no cadastro de pessoas"></label>
    <div id="em-sugestoes"></div>
    <label>Outro e-mail <small>fora do cadastro; separe por vírgula</small><input class="form-control" id="em-extras" placeholder="nome@escritorio.com.br"></label>
    <small>Desmarque quem não deve receber. Quem pediu para sair da newsletter é pulado no envio.</small></fieldset>`;
  modal.innerHTML=`<div class="modal em-modal">
    <div class="modal-title"><span>${e.id?'E-mail':'Novo e-mail'} · ${STATUS[e.status]}</span><button type="button" class="md-x" data-em="fechar" aria-label="Fechar">×</button></div>
    <div class="em-colunas">
      <div>
        <label>Enviar em<input type="date" class="form-control" id="em-data" value="${e.enviar_em}" min="${hojeIso()}" ${trava}></label>
        <label>Tipo <small>Aviso: "Prezado Cliente", operacional, chega a todos. Conteúdo: com o nome da pessoa e opção de parar de receber.</small><select class="form-control" id="em-tipo" ${news||nl?'disabled':trava}><option value="aviso" ${e.tipo!=='conteudo'&&!news?'selected':''}>Aviso (genérico)</option><option value="conteudo" ${e.tipo==='conteudo'||news||nl?'selected':''}>Conteúdo institucional (nominal)</option></select></label>
        <label>Assunto<input class="form-control" id="em-assunto" maxlength="150" value="${escH(e.assunto)}" ${travaNews}></label>
        <label>Título na arte<input class="form-control" id="em-tit" maxlength="100" value="${escH(e.titulo)}" ${travaNews}></label>
        <label>Texto <small>${news?'Newsletter com arte própria: este é só o texto simples, para quem não vê imagens':nl?'{nome} vira o primeiro nome. Marcas: [imagem: endereço], ## título de seção, > quadro de exemplo, - item numerado, [botão: texto | endereço], **negrito**. Troque a imagem mudando o endereço.':'{nome} vira o primeiro nome de quem recebe'}</small><textarea class="form-control" id="em-texto" rows="${news?6:nl?18:11}" maxlength="5000" ${travaNews}>${escH(e.texto)}</textarea></label>
        ${news||nl?quemNews:`<fieldset ${trava}><legend>Quem recebe (clientes ativos)</legend>
          <div id="em-clientes-lista">${listaClientes(marcado)}</div>
          <label>Outros e-mails <small>separe por vírgula</small><input class="form-control" id="em-extras" value="${escH(extras.join(', '))}"></label>
        </fieldset>`}
        ${falhas.length?`<div class="mk-aviso">Não chegou a: ${escH(falhas.map(f=>f.email).join(', '))}</div>`:''}
        ${e.id&&['enviado','enviando','falhou'].includes(e.status)?'<div id="em-resultado" class="em-res">Carregando resultado…</div>':''}
      </div>
      <div><iframe id="em-previa" title="Como o e-mail vai chegar" sandbox=""></iframe></div>
    </div>
    <div class="em-botoes">
      ${editavel?`<button type="button" class="btn btn-primary" data-em="aprovar">Aprovar envio</button>
        <button type="button" class="btn" data-em="salvar">Salvar sem aprovar</button>`:''}
      ${e.status==='aprovado'?'<button type="button" class="btn" data-em="voltar">Cancelar a aprovação para editar</button>':''}
      ${e.id&&e.status==='enviado'?'<button type="button" class="btn btn-primary" data-em="reenviar">Enviar de novo para outras pessoas</button>':''}
      ${e.id&&e.status!=='enviando'?'<button type="button" class="btn" data-em="teste">Mandar teste para contato@</button>':''}
      ${e.id&&['rascunho','falhou','aprovado'].includes(e.status)?'<button type="button" class="btn em-nao" data-em="cancelar">Não enviar</button>':''}
    </div></div>`;
  modal.classList.add('open');
  if(news||nl) pintaNews();
  previa();
  if(el('em-resultado')) resultado(e);
}

/* ---------- resultado do envio (eventos do Resend + quem saiu) ---------- */
async function resultado(e){
  const alvo=el('em-resultado'); if(!alvo) return;
  const emails=(e.destinatarios||[]).map(d=>d.email);
  const [ev,sai]=await Promise.all([
    SB.from('karia_emails_eventos').select('para,tipo,link,motivo,ocorrido_em').eq('email_id',e.id).order('ocorrido_em').limit(5000),
    e.html_modelo&&emails.length?SB.from('karia_newsletter_inscritos').select('email,descadastrada_em').not('descadastrada_em','is',null).in('email',emails):Promise.resolve({data:[]})
  ]);
  if(!alvo.isConnected||em.aberto?.id!==e.id) return;
  if(ev.error){ alvo.innerHTML='<small>Não consegui ler o resultado agora.</small>'; return; }
  const nome=mail=>{ const d=(e.destinatarios||[]).find(x=>x.email===mail); return d?.nome?`${escH(d.nome)} <small>${escH(mail)}</small>`:escH(mail); };
  const por=t=>[...new Map(ev.data.filter(x=>x.tipo===t).map(x=>[x.para,x])).values()];
  const entregues=por('delivered'), recusados=[...new Map([...por('bounced'),...por('failed'),...por('suppressed')].map(x=>[x.para,x])).values()],
    spam=por('complained'), cliques=ev.data.filter(x=>x.tipo==='clicked'), pessoasClique=[...new Set(cliques.map(x=>x.para))],
    atrasados=por('delivery_delayed').filter(x=>!entregues.some(y=>y.para===x.para)&&!recusados.some(y=>y.para===x.para));
  const enviados=(e.resultado?.enviados||[]).length, puladas=(e.resultado?.puladas||[]).length;
  const saidas=sai.data||[];
  const porLink={}; cliques.forEach(c=>{ (porLink[c.link||'(sem link)']=porLink[c.link||'(sem link)']||new Set()).add(c.para); });
  const lista=(itens,fn)=>itens.length?`<ul>${itens.map(i=>`<li>${fn(i)}</li>`).join('')}</ul>`:'';
  const semEventos=!ev.data.length;
  alvo.innerHTML=`<h4 class="em-titulo">Resultado do envio</h4>
    <div class="em-res-num">
      <span><b>${enviados}</b>enviados</span><span><b>${entregues.length}</b>entregues</span><span><b>${recusados.length}</b>não chegaram</span>
      <span><b>${pessoasClique.length}</b>clicaram</span><span><b>${saidas.length}</b>pediram para sair</span>${spam.length?`<span><b>${spam.length}</b>marcaram spam</span>`:''}
    </div>
    ${semEventos?'<small>Os avisos de entrega e de clique chegam em poucos minutos; este envio pode ter saído antes do acompanhamento ser ligado.</small>':''}
    ${recusados.length?`<h5>Não chegaram</h5>${lista(recusados,x=>`${nome(x.para)}${x.motivo?' — '+escH(x.motivo):''}`)}`:''}
    ${atrasados.length?`<h5>Ainda sem confirmação de entrega</h5>${lista(atrasados,x=>nome(x.para))}`:''}
    ${spam.length?`<h5>Marcaram como spam</h5>${lista(spam,x=>nome(x.para))}`:''}
    ${saidas.length?`<h5>Pediram para sair</h5>${lista(saidas,x=>`${nome(x.email)} <small>${br(String(x.descadastrada_em).slice(0,10))}</small>`)}`:''}
    ${puladas?`<small>${puladas} ${puladas>1?'pessoas já tinham saído e foram puladas':'pessoa já tinha saído e foi pulada'} no envio.</small>`:''}
    ${pessoasClique.length?`<h5>Cliques por link</h5>${lista(Object.entries(porLink),([l,s])=>`${escH(l)} — <b>${s.size}</b> ${s.size>1?'pessoas':'pessoa'}`)}<h5>Quem clicou</h5>${lista(pessoasClique,p=>`${nome(p)} <small>${cliques.filter(c=>c.para===p).length}x</small>`)}
      <small>Programas de segurança de alguns escritórios abrem os links sozinhos. Um clique é sinal de interesse, não prova.</small>`:''}`;
}

/* ---------- newsletter: quem recebe ---------- */
function sincNews(){ /* guarda no estado o que está marcado na tela */
  modal.querySelectorAll('#em-news-lista input[type=checkbox]').forEach(i=>{ const p=em.news.find(x=>x.email===i.value); if(p) p.marcado=i.checked; });
}
function pintaNews(){
  const alvo=el('em-news-lista'); if(!alvo) return;
  const n=em.news.filter(p=>p.marcado).length;
  alvo.innerHTML=`<small><b>${n}</b> de ${em.news.length} marcados</small>`+
    em.news.map(p=>`<label class="em-quem"><input type="checkbox" value="${escH(p.email)}" ${p.marcado?'checked':''}> ${escH(p.nome||p.email)} <small>${escH(p.empresa?p.empresa+' · ':'')}${escH(p.email)}</small></label>`).join('');
}
function sugerir(){
  const alvo=el('em-sugestoes'); if(!alvo) return;
  const q=(el('em-busca').value||'').trim().toLowerCase();
  if(q.length<2){ alvo.innerHTML=''; return; }
  const ja=new Set(em.news.map(p=>p.email));
  const achados=(em.contatos||[]).filter(c=>!ja.has(c.email)&&(c.nome+' '+c.empresa+' '+c.email).toLowerCase().includes(q)).slice(0,6);
  alvo.innerHTML=achados.length?achados.map(c=>`<button type="button" class="btn" data-em="add" data-id="${escH(c.email)}">+ ${escH(c.nome||c.email)} <small>${escH(c.empresa?c.empresa+' · ':'')}${escH(c.email)}</small></button>`).join(''):'<small>Ninguém encontrado no cadastro (ou já está na lista).</small>';
}
function adicionar(email){
  sincNews();
  const c=(em.contatos||[]).find(x=>x.email===email);
  if(c&&!em.news.some(p=>p.email===email)) em.news.push({...c,marcado:true});
  el('em-busca').value=''; sugerir(); pintaNews();
}
const fechar=()=>{ modal.classList.remove('open'); modal.innerHTML=''; };

let espera, pedido=0;
/* nome mostrado na prévia: alguém que de fato recebe (o primeiro marcado da lista) */
function nomePrevia(){
  const e=em.aberto;
  if(e?.html_modelo) return e.destinatarios?.[0]?.nome||'';
  if(e?.publico==='newsletter'){ sincNews(); return (em.news||[]).find(p=>p.marcado&&p.nome)?.nome||''; }
  return em.clientes[0]?.nome||'';
}
async function previa(){
  const quadro=el('em-previa'); if(!quadro) return;
  const n=++pedido;
  const {data,error}=await SB.functions.invoke('mkt-emails',{body:{acao:'previa',id:em.aberto?.html_modelo?em.aberto.id:undefined,assunto:el('em-assunto').value,titulo:el('em-tit').value,texto:el('em-texto').value,tipo:el('em-tipo')?.value,publico:em.aberto?.publico,nome:nomePrevia()}});
  if(n===pedido&&quadro.isConnected) quadro.srcdoc=error||!data?.html?'<p style="font-family:sans-serif">Não consegui montar a prévia.</p>':data.html;
}

function ler(){
  const atual=em.aberto;
  if(atual?.publico==='newsletter'&&!atual.html_modelo){
    sincNews();
    const dest=em.news.filter(p=>p.marcado).map(p=>({email:p.email,nome:p.nome||''}));
    const extras=(el('em-extras').value||'').split(/[,;\s]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);
    const ruim=extras.find(x=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
    if(ruim) throw new Error('E-mail inválido: '+ruim);
    extras.forEach(x=>{ if(!dest.some(d=>d.email===x)) dest.push({email:x,nome:''}); });
    const d={enviar_em:el('em-data').value,assunto:el('em-assunto').value.trim(),titulo:el('em-tit').value.trim(),texto:el('em-texto').value.trim(),tipo:'conteudo',destinatarios:dest,lista_vista:[...new Set([...(atual.lista_vista||[]),...em.news.map(p=>p.email)])]};
    if(!d.enviar_em||!d.assunto||!d.titulo||!d.texto) throw new Error('Preencha data, assunto, título e texto.');
    return d;
  }
  if(atual?.html_modelo){ /* newsletter: só a data muda; o resto fica como está no banco */
    const data=el('em-data').value;
    if(!data) throw new Error('Escolha a data de envio.');
    sincNews();
    const dest=em.news.filter(p=>p.marcado).map(p=>({email:p.email,nome:p.nome||''}));
    const extras=(el('em-extras').value||'').split(/[,;\s]+/).map(s=>s.trim().toLowerCase()).filter(Boolean);
    const ruim=extras.find(s=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
    if(ruim) throw new Error('E-mail inválido: '+ruim);
    extras.forEach(x=>{ if(!dest.some(d=>d.email===x)) dest.push({email:x,nome:''}); });
    return {enviar_em:data,assunto:atual.assunto,titulo:atual.titulo,texto:atual.texto,destinatarios:dest,lista_vista:[...new Set([...(atual.lista_vista||[]),...em.news.map(p=>p.email)])]};
  }
  const marcados=[...modal.querySelectorAll('.em-quem input:checked')].map(i=>em.clientes.find(c=>c.email===i.value)).filter(Boolean).map(c=>({email:c.email,nome:c.nome}));
  const extras=el('em-extras').value.split(/[,;\s]+/).map(s=>s.trim().toLowerCase()).filter(Boolean);
  const ruim=extras.find(s=>!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s));
  if(ruim) throw new Error('E-mail inválido: '+ruim);
  const dados={enviar_em:el('em-data').value,assunto:el('em-assunto').value.trim(),titulo:el('em-tit').value.trim(),texto:el('em-texto').value.trim(),tipo:el('em-tipo').value,
    destinatarios:[...marcados,...extras.filter(x=>!marcados.some(m=>m.email===x)).map(email=>({email,nome:''}))]};
  if(!dados.enviar_em||!dados.assunto||!dados.titulo||!dados.texto) throw new Error('Preencha data, assunto, título e texto.');
  return dados;
}
async function gravar(dados,filtro){
  const e=em.aberto;
  let q=SB.from('karia_emails');
  q=e.id?q.update(dados).eq('id',e.id).in('status',filtro||['rascunho','falhou','cancelado']):q.insert(dados);
  const {data,error}=await q.select('*');
  if(error) throw error;
  if(!data?.length) throw new Error('Este e-mail mudou de situação. Abra de novo.');
  em.aberto=data[0];
  return data[0];
}
async function atualizar(){ await carregar(); pintarLista(); window.mdAtualizar?.(); }

/* comunidade: busca a lista atual de assinantes antes de abrir o rascunho */
async function assinantes(id){
  const e=em.lista.find(x=>x.id===id);
  if(!e||e.publico!=='todos'||!e.html_modelo||!['rascunho','falhou','cancelado'].includes(e.status)) return;
  try{ em.assinantes=await window.kcAssinantes(); }
  catch(err){ em.assinantes=[]; showToast('Não consegui atualizar a lista de assinantes. Tente abrir de novo.','err'); }
}
async function acao(nome,id,i){
  if(nome==='abrir'){ await assinantes(id); return abrir(id); }
  if(nome==='tema'||nome==='outros'){
    showToast(nome==='tema'?'Escrevendo a newsletter… leva cerca de um minuto.':'Pensando em outros temas…');
    const {data,error}=await SB.functions.invoke('mkt-newsletter',{body:{acao:nome==='tema'?'escolher':'outros',id,indice:+i}});
    if(error||!data?.ok) throw new Error('Não consegui agora. Tente de novo em instantes.');
    await atualizar();
    if(nome==='tema') abrir(data.email_id);
    return;
  }
  if(nome==='novo') return abrir(null);
  if(nome==='filtro'){ em.filtro=id; return pintarLista(); }
  if(nome==='fechar') return fechar();
  if(nome==='add') return adicionar(id);
  if(nome==='salvar'){
    await gravar({...ler(),status:'rascunho',aprovado_em:null});
    showToast('Salvo. Ainda falta aprovar.');
  }else if(nome==='aprovar'){
    const dados=ler();
    if(!dados.destinatarios.length) throw new Error('Escolha ao menos uma pessoa para receber.');
    if(/\[.*\]/s.test(dados.texto.replace(/\[(imagem|bot[ãa]o):[^\]]*\]/gi,''))) throw new Error('O texto ainda tem um trecho entre colchetes para preencher.');
    if(dados.enviar_em<hojeIso()) throw new Error('A data de envio já passou. Escolha outra.');
    const quando=dados.enviar_em===hojeIso()?'hoje (se já passou das 18h, amanhã às 9h)':'em '+br(dados.enviar_em);
    const msg=`Aprovar o envio para ${dados.destinatarios.length} ${dados.destinatarios.length>1?'pessoas':'pessoa'} ${quando}?\n\n${dados.destinatarios.map(d=>d.email).join('\n')}`;
    if(!confirm(msg)) return;
    await gravar({...dados,status:'aprovado',aprovado_em:new Date().toISOString()});
    showToast('Aprovado. Será enviado '+quando+'.');
  }else if(nome==='reenviar'){
    /* cópia como rascunho, sem destinatários: escolha quem recebe e aprove como um e-mail novo */
    const o=em.aberto;
    const {data,error}=await SB.from('karia_emails').insert({assunto:o.assunto,titulo:o.titulo,texto:o.texto,html_modelo:o.html_modelo||null,publico:o.publico,tipo:o.tipo||'aviso',status:'rascunho',enviar_em:hojeIso(),destinatarios:[],revisar_dias:o.revisar_dias}).select('*');
    if(error||!data?.length) throw error||new Error('Não consegui criar a cópia.');
    await atualizar();
    em.reenvio=true; abrir(data[0].id); em.reenvio=false;
    showToast('Cópia criada. Escolha quem recebe e aprove.');
    return;
  }else if(nome==='voltar'){
    await gravar({status:'rascunho',aprovado_em:null},['aprovado']);
    await atualizar(); return abrir(em.aberto.id);
  }else if(nome==='cancelar'){
    if(!confirm('Não enviar este e-mail?')) return;
    await gravar({status:'cancelado',aprovado_em:null},['rascunho','falhou','aprovado']);
  }else if(nome==='teste'){
    if(['rascunho','falhou','cancelado'].includes(em.aberto.status)) await gravar(ler());
    const {data,error}=await SB.functions.invoke('mkt-emails',{body:{acao:'teste',id:em.aberto.id}});
    if(error||!data?.ok) throw new Error('Não consegui mandar o teste.');
    showToast('Teste enviado para '+data.para);
    return atualizar();
  }
  fechar();
  await atualizar();
}
async function clique(ev){
  const b=ev.target.closest('[data-em]');
  if(!b||em.ocupado) return;
  em.ocupado=true; b.disabled=true;
  try{ await acao(b.dataset.em,b.dataset.id,b.dataset.i); }
  catch(err){ console.error('[E-MAILS]',err); showToast(err.message||'Não foi possível concluir.','err'); }
  finally{ em.ocupado=false; b.disabled=false; }
}
modal.addEventListener('click',clique);
modal.addEventListener('change',ev=>{ if(ev.target.closest('#em-news-lista')){ sincNews(); pintaNews(); if(em.aberto?.publico==='newsletter') previa(); } });
modal.addEventListener('change',ev=>{
  if(ev.target.id!=='em-tipo') return;
  const t=el('em-texto');
  t.value=ev.target.value==='conteudo'?t.value.replace(/^Prezado Cliente,/,'Olá, {nome}.'):t.value.replace(/^Olá, \{nome\}\./,'Prezado Cliente,');
  /* a lista de quem recebe depende do tema (avisos x conteúdos): refaz, mantendo o que foi desmarcado */
  const lista=el('em-clientes-lista');
  if(lista){
    const desmarcados=new Set([...lista.querySelectorAll('input:not(:checked)')].map(i=>i.value));
    em.clientes=clientesPara(ev.target.value==='conteudo'?'conteudos':'avisos');
    lista.innerHTML=listaClientes(c=>!desmarcados.has(c.email));
  }
  previa();
});
modal.addEventListener('input',ev=>{ if(ev.target.id==='em-busca') sugerir(); if(['em-assunto','em-tit','em-texto'].includes(ev.target.id)){ clearTimeout(espera); espera=setTimeout(previa,600); } });
document.addEventListener('click',ev=>{ if(ev.target.closest('#mk-corpo [data-em]')) clique(ev); });

window.mkEmails={
  mostrar,
  /* chamado pelo Meu dia */
  async abrirPorId(id){ await carregar(); pintarLista(); await assinantes(id); abrir(id); }
};
})();
