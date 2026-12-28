/* ========= MEU DIA + MEU PERFIL ========= */
(function(){
'use strict';

const md = { perfil:null, nomeCadastro:'', admin:false, abertas:[], feitas:[], proximas:[], agenda:[], canal:null, timer:null, espera:null, carga:0, erro:false, pronto:false };

/* ---------- datas ---------- */
const isoDe = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const hojeIso = () => isoDe(new Date());
const dataDe = iso => new Date(iso+'T00:00:00');
const somaDias = (d,n) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n);
const diasAte = (d,base) => Math.round((d-base)/86400000);
const br = iso => iso ? iso.slice(8,10)+'/'+iso.slice(5,7) : '';
/* lançamentos guardam a data como texto: DD/MM/AAAA ou AAAA-MM-DD */
const textoParaIso = t => {
  if(!t) return '';
  const m = String(t).match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? m[3]+'-'+m[2]+'-'+m[1] : String(t).slice(0,10);
};

/* ---------- feriados ---------- */
function pascoa(a){
  const g=a%19,c=Math.floor(a/100),h=(c-Math.floor(c/4)-Math.floor((8*c+13)/25)+19*g+15)%30;
  const i=h-Math.floor(h/28)*(1-Math.floor(29/(h+1))*Math.floor((21-g)/11));
  const j=(a+Math.floor(a/4)+i+2-c+Math.floor(c/4))%7,l=i-j;
  const mes=3+Math.floor((l+40)/44);
  return new Date(a,mes-1,l+28-31*Math.floor(mes/4));
}
function feriados(ano){
  const p=pascoa(ano), f=(m,d,nome,tipo)=>({data:new Date(ano,m-1,d),nome,tipo:tipo||'nacional'});
  const m=(n,nome,tipo)=>({data:somaDias(p,n),nome,tipo});
  return [
    f(1,1,'Confraternização Universal'), m(-48,'Carnaval','facultativo'), m(-47,'Carnaval','facultativo'),
    m(-2,'Sexta-feira Santa','nacional'), f(4,21,'Tiradentes'), f(5,1,'Dia do Trabalho'),
    m(60,'Corpus Christi','facultativo'), f(8,11,'Dia do Advogado','forense'), f(9,7,'Independência'),
    f(10,12,'Nossa Senhora Aparecida'), f(11,2,'Finados'), f(11,15,'Proclamação da República'),
    f(11,20,'Consciência Negra'), f(12,8,'Dia da Justiça','forense'), f(12,25,'Natal')
  ].sort((a,b)=>a.data-b.data);
}
/* tarefa fixa repete de segunda a sexta, menos em feriado nacional (forense e facultativo contam como dia de trabalho) */
function diaUtil(d){
  if(d.getDay()===0||d.getDay()===6) return false;
  return !feriados(d.getFullYear()).some(f=>f.tipo==='nacional' && f.data.getMonth()===d.getMonth() && f.data.getDate()===d.getDate());
}
function avisosCalendario(agora){
  const hoje=new Date(agora.getFullYear(),agora.getMonth(),agora.getDate()), avisos=[];
  const prox=[...feriados(hoje.getFullYear()),...feriados(hoje.getFullYear()+1)].find(f=>f.data>=hoje);
  const dias=prox?diasAte(prox.data,hoje):99;
  if(dias<=20){
    const rotulo={nacional:'feriado nacional',forense:'feriado forense (confira o seu tribunal)',facultativo:'ponto facultativo'}[prox.tipo];
    const quando=dias===0?'Hoje é':dias===1?'Amanhã é':'Em '+dias+' dias:';
    const frase=dias===0?'Respira: o descanso também faz parte da entrega.':dias<=3?'Adiante o que vence perto e aproveite sem pendência.':'Dá tempo de se organizar com calma.';
    avisos.push({icone:'🎉',texto:`${quando} ${prox.nome}, ${rotulo}. ${frase}`});
  }
  const m=hoje.getMonth()+1, d=hoje.getDate();
  if((m===12&&d>=20)||(m===1&&d<=20)){
    avisos.push({icone:'🌴',texto:'Prazos processuais suspensos até 20/01 (art. 220 do CPC). Tempo bom para arrumar a casa.'});
  }else{
    const falta=diasAte(new Date(hoje.getFullYear(),11,20),hoje);
    if(falta>0&&falta<=45) avisos.push({icone:'🎯',texto:`Faltam ${falta} dia${falta>1?'s':''} para a suspensão dos prazos (20/12). Bora fechar o ano leve.`});
  }
  return avisos;
}

/* ---------- saudação e cenário ---------- */
const PERIODOS = {
  manha:{oi:'Bom dia', ceu:['#1F4E6E','#C98A55'], astro:'#FFE3A8', frases:['Comece pelo que destrava o resto.','Um passo de cada vez, sem pular etapa.','Organização cedo é tranquilidade à tarde.','Hoje é um bom dia para tirar algo da lista.','Prioridade clara, dia leve.']},
  tarde:{oi:'Boa tarde', ceu:['#6E3B2A','#C9782F'], astro:'#FFD27A', frases:['Qual é a próxima entrega?','Meio do caminho: mantenha o ritmo.','Uma coisa feita vale mais que três começadas.','Pausa, água e foco.','O que dá para resolver em quinze minutos?']},
  noite:{oi:'Boa noite', ceu:['#0A1724','#243B53'], astro:'#F1EEDF', frases:['Feche o dia: o que ficou tem hora amanhã.','Você fez o que cabia no dia.','Descansar também é gestão.','Deixe amanhã pronto e desligue.','Reconheça o que avançou hoje.']}
};
const periodo = h => h>=5&&h<12?'manha':h>=12&&h<18?'tarde':'noite';
function fraseDoDia(agora){
  if(md.perfil?.frase) return md.perfil.frase;
  const f=PERIODOS[periodo(agora.getHours())].frases;
  return f[diasAte(new Date(agora.getFullYear(),agora.getMonth(),agora.getDate()),new Date(agora.getFullYear(),0,1))%f.length];
}
function nomeCompleto(){ return md.perfil?.nome || md.nomeCadastro || (currentUser?.email||'').split('@')[0]; }
function primeiroNome(){ return nomeCompleto().trim().split(/\s+/)[0]; }
const iniciais = () => nomeCompleto().trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase();
function avatar(classe){
  return md.perfil?.foto ? `<img class="${classe}" src="${escH(md.perfil.foto)}" alt="Foto de perfil">` : `<span class="${classe} md-ini">${escH(iniciais())}</span>`;
}
function cenario(agora){
  const p=PERIODOS[periodo(agora.getHours())], natal=agora.getMonth()===11, noite=periodo(agora.getHours())==='noite';
  let pontos='';
  if(natal||noite) for(let i=0;i<26;i++) pontos+=`<circle class="md-brilho" style="animation-delay:${(i%7)*.4}s" cx="${(i*137)%600}" cy="${(i*53)%110+6}" r="${i%3?1.4:2.4}" fill="${natal&&i%4===0?'#E8B04B':'#fff'}"/>`;
  return `<svg class="md-cena" viewBox="0 0 600 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle class="md-astro" cx="430" cy="${noite?45:60}" r="${noite?22:34}" fill="${p.astro}" opacity=".75"/>${pontos}
    <path d="M0 150 Q140 105 290 145 T600 132 V180 H0Z" fill="#0D1F2D" opacity=".35"/>
    <path d="M0 168 Q180 135 360 165 T600 158 V180 H0Z" fill="#0D1F2D" opacity=".55"/></svg>`;
}

/* ---------- agenda: Outlook + Cal.com, sem duplicar ---------- */
const outlookCache={dia:'',em:0,resposta:null};
/* a função consulta a Microsoft: guarda o resultado por 5 minutos */
async function lerOutlook(de,ate){
  const dia=isoDe(de);
  if(outlookCache.dia===dia && Date.now()-outlookCache.em<300000) return outlookCache.resposta;
  let resposta={situacao:'indisponivel',eventos:[]};
  try{
    const {data,error}=await SB.functions.invoke('os-agenda',{body:{de:de.toISOString(),ate:ate.toISOString()}});
    if(!error && data?.eventos) resposta=data;
  }catch(e){ console.warn('[MEU DIA] agenda do Outlook indisponível',e); }
  Object.assign(outlookCache,{dia,em:Date.now(),resposta});
  return resposta;
}
const chaveLink = u => { if(!/^https:/.test(u||'')) return ''; let s=u; try{ s=decodeURIComponent(u); }catch(e){} return s.split('?')[0].toLowerCase(); };
const semAcento = t => String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* é a mesma reunião: mesmo link do Teams ou, no mesmo horário, a mesma pessoa */
function mesmaReuniao(cal,ev){
  const perto=Math.abs(new Date(cal.inicio)-new Date(ev.inicio))<60000;
  const a=chaveLink(cal.meeting_url), b=chaveLink(ev.link);
  if(a && b && a===b) return perto;
  const quem=semAcento(cal.nome).split(/\s+/)[0];
  return perto && quem.length>2 && semAcento(ev.nome+' '+ev.participantes).includes(quem);
}
function juntarAgenda(cal,eventos){
  const usadas=new Set();
  const itens=cal.map(r=>{
    const par=eventos.find(e=>!usadas.has(e)&&mesmaReuniao(r,e));
    if(par) usadas.add(par);
    return {inicio:r.inicio,nome:r.nome,link:r.meeting_url||par?.link};
  });
  eventos.forEach(e=>{
    if(usadas.has(e)) return;
    /* dia inteiro vem como data pura: fixa no dia local, sem deslocar pelo fuso */
    itens.push({inicio:e.dia_inteiro?e.inicio.slice(0,10)+'T00:00:00':e.inicio,nome:e.nome,link:e.link,diaInteiro:e.dia_inteiro});
  });
  return itens.sort((a,b)=>new Date(a.inicio)-new Date(b.inicio));
}

/* ---------- carga dos dados ---------- */
async function carregarPerfil(){
  const [p,c] = await Promise.all([
    SB.from('karia_perfis').select('*').eq('user_id',currentUser.id).limit(1),
    SB.from('karia_contatos').select('nome,cargo,is_admin').eq('email',currentUser.email).limit(1)
  ]);
  md.perfil = p.data?.[0] || null;
  md.nomeCadastro = c.data?.[0]?.nome || '';
  md.cargoCadastro = c.data?.[0]?.cargo || '';
  md.admin = !!c.data?.[0]?.is_admin;
  pintarUsuario();
}

async function carregarDia(){
  if(!SB||!currentUser) return;
  const carga=++md.carga, eu=currentUser.id, hoje=hojeIso(), limite=isoDe(somaDias(new Date(),7));
  const ini=dataDe(hoje);
  const pedidos=[
    SB.from('karia_desenvolvimento').select('id,numero,titulo,status,vencimento,updated_at').eq('responsavel_id',eu),
    SB.from('karia_pipeline').select('id,numero,etapa,followup,followups,responsavel_id,user_id,produto,contato:karia_contatos(nome,empresa)').or('followup.not.is.null,followups.not.is.null'),
    SB.from('karia_tarefas').select('*').eq('user_id',eu).lte('data',limite).order('created_at'),
    SB.from('karia_marcacoes').select('*').eq('user_id',eu),
    SB.rpc('karia_agenda_periodo',{p_de:ini.toISOString(),p_ate:somaDias(ini,8).toISOString()}),
    md.admin ? SB.from('karia_lancamentos').select('id,descricao,valor,vencimento,status,pago_em,recebido_em') : Promise.resolve({data:[]}),
    md.admin ? SB.from('karia_stories').select('data,status,formato,midia_path').in('data',[hoje,isoDe(somaDias(ini,1))]).neq('status','pulado') : Promise.resolve({data:[]}),
    md.admin ? SB.from('karia_emails').select('id,assunto,enviar_em,revisar_dias,status').in('status',['rascunho','falhou']) : Promise.resolve({data:[]}),
    md.admin ? SB.from('karia_news_edicoes').select('id,alvo').eq('status','tema') : Promise.resolve({data:[]}),
    md.admin ? SB.from('karia_artigos').select('id,titulo,status,created_at').in('status',['rascunho','erro']) : Promise.resolve({data:[]})
  ];
  const [res,outlook,materiais,aniversarios] = await Promise.all([Promise.all(pedidos), lerOutlook(ini,somaDias(ini,8)), window.kcPendentes ? window.kcPendentes() : [], window.kcAniversarios ? window.kcAniversarios() : []]);
  md.aniversarios = aniversarios;
  if(carga!==md.carga) return;
  md.erro = res.some(r=>r.error);
  res.forEach(r=>{ if(r.error) console.error('[MEU DIA]',r.error); });
  const [dev,pip,tar,marc,age,fin,sto,emails,edicoes,artigos] = res.map(r=>r.data||[]);
  const marca = new Map(marc.map(m=>[m.tipo+'|'+m.ref,m]));
  const abertas=[], feitas=[], proximas=[];

  dev.forEach(d=>{
    const item={tipo:'dev',id:d.id,titulo:(d.numero?d.numero+' · ':'')+d.titulo,rotulo:'Desenvolvimento',data:d.vencimento,status:d.status,mod:'dev'};
    if(d.status==='Finalizado'){
      const m=marca.get('dev|'+d.id);
      if(m?.dia===hoje || (d.updated_at && isoDe(new Date(d.updated_at))===hoje)) feitas.push({...item,anterior:m?.anterior});
    }else if(d.vencimento && d.vencimento<=hoje) abertas.push(item);
    else if(d.status==='Em Andamento' || (d.vencimento && d.vencimento<=limite)) proximas.push(item);
  });

  pip.forEach(p=>{
    if(['Fechado','Perdido'].includes(p.etapa)) return;
    if(!(p.responsavel_id===eu || (!p.responsavel_id && p.user_id===eu))) return;
    const quem=p.contato?.nome||p.contato?.empresa||p.numero||'lead';
    /* proposta enviada com a lista de follow-ups: marcar aqui marca o passo no card */
    const passos=p.etapa==='Proposta enviada' ? p.followups?.itens : null;
    if(passos){
      const passo=i=>({tipo:'followup',id:p.id,n:i.n,followups:p.followups,titulo:`Follow-up ${i.n}/${passos.length}: ${quem}`,rotulo:'Comercial',data:i.data,mod:'crm'});
      passos.filter(i=>i.feito_em===hoje).forEach(i=>feitas.push(passo(i)));
      const prox=passos.find(i=>!i.feito_em);
      if(prox && prox.data<=hoje) abertas.push(passo(prox));
      else if(prox && prox.data<=limite) proximas.push(passo(prox));
      return;
    }
    if(!p.followup) return;
    const item={tipo:'followup',id:p.id,ref:p.id+'|'+p.followup,titulo:'Follow-up: '+quem,rotulo:'Comercial',data:p.followup,mod:'crm'};
    const m=marca.get('followup|'+item.ref);
    if(m){ if(m.dia===hoje) feitas.push(item); }
    else if(p.followup<=hoje) abertas.push(item);
    else if(p.followup<=limite) proximas.push(item);
  });

  fin.forEach(l=>{
    const venc=textoParaIso(l.vencimento), receber=Number(l.valor)>0;
    const item={tipo:'fin',id:l.id,titulo:(receber?'Receber: ':'Pagar: ')+l.descricao,rotulo:'Financeiro',data:venc,mod:'financeiro'};
    if(l.status==='pago'||l.status==='recebido'){
      if(textoParaIso(l.pago_em||l.recebido_em)===hoje) feitas.push(item);
    }else if(venc && venc<=hoje) abertas.push(item);
  });

  materiais.forEach(m=>{
    abertas.push({tipo:'kc',id:m.id,titulo:(m.pronto?'Material para aprovar':'Material sem rascunho')+' (sai '+br(m.data).slice(0,5)+'): '+m.titulo,rotulo:'K Controllers',data:m.data,mod:'kc'});
  });

  tar.forEach(t=>{
    const item={tipo:'tarefa',id:t.id,titulo:t.titulo,rotulo:t.fixa?'Fixa':'Minha',data:t.data,fixa:!!t.fixa,obs:t.observacoes||''};
    const feitaHoje=t.concluida_em && isoDe(new Date(t.concluida_em))===hoje;
    if(feitaHoje) feitas.push(item);
    /* a fixa volta desmarcada a cada dia útil e nunca fica atrasada */
    else if(t.fixa){ if(diaUtil(ini)) abertas.push({...item,data:hoje}); }
    /* tarefa com vencimento futuro só entra na checklist no dia; até lá fica no radar */
    else if(!t.concluida_em) (t.data>hoje?proximas:abertas).push(item);
  });

  /* stories: uma pendência por dia, que some quando tudo está aprovado no Marketing */
  [hoje,isoDe(somaDias(ini,1))].forEach((dia,n)=>{
    const doDia=sto.filter(s=>s.data===dia);
    if(!doDia.length) return;
    const quando=n?'amanhã':'hoje', pend=doDia.filter(s=>s.status==='rascunho');
    const gravar=pend.filter(s=>s.formato==='video'&&!s.midia_path).length;
    const item={tipo:'story',id:dia,data:dia,rotulo:'Marketing',mod:'marketing',
      titulo:pend.length?`Aprovar ${pend.length} ${pend.length>1?'stories':'story'} de ${quando}${gravar?` (${gravar} para gravar)`:''}`:`Stories de ${quando} aprovados`};
    if(!pend.length){ if(!n) feitas.push(item); }
    else (n?proximas:abertas).push(item);
  });

  /* e-mails: aparecem dentro do prazo de revisão e somem quando aprovados */
  emails.forEach(m=>{
    if(m.status!=='falhou' && diasAte(dataDe(m.enviar_em),ini)>m.revisar_dias) return;
    abertas.push({tipo:'email',id:m.id,data:m.enviar_em,rotulo:'Marketing',mod:'marketing',
      titulo:(m.status==='falhou'?'E-mail com falha no envio: ':'Aprovar e-mail (envio '+br(m.enviar_em)+'): ')+m.assunto});
  });

  /* newsletter mensal: escolher o tema (depois o texto aparece como e-mail a aprovar) */
  edicoes.forEach(x=>abertas.push({tipo:'email',id:x.id,data:x.alvo,rotulo:'Marketing',mod:'marketing',titulo:'Newsletter: escolher o tema (envio '+br(x.alvo)+')'}));

  /* artigos do blog: ficam aqui até serem publicados ou descartados */
  artigos.forEach(a=>abertas.push({tipo:'artigo',id:a.id,data:isoDe(new Date(a.created_at)),rotulo:'Marketing',mod:'marketing',
    titulo:(a.status==='erro'?'Artigo do blog com erro: ':'Aprovar artigo do blog: ')+a.titulo}));

  const porData=(a,b)=>(a.data||'9999').localeCompare(b.data||'9999')||a.titulo.localeCompare(b.titulo);
  md.abertas=abertas.sort(porData); md.proximas=proximas.sort(porData); md.feitas=feitas.sort(porData);
  md.agenda=juntarAgenda(age,outlook.eventos); md.outlook=outlook.situacao; md.pronto=true;
  pintar();
}

/* ---------- marcar e desmarcar ---------- */
async function marcar(item,feito){
  const eu=currentUser.id, hoje=hojeIso();
  let r={};
  if(item.tipo==='tarefa'){
    r=await SB.from('karia_tarefas').update({concluida_em:feito?new Date().toISOString():null}).eq('id',item.id);
  }else if(item.tipo==='followup' && item.followups){
    const itens=item.followups.itens.map(i=>i.n===item.n?{...i,feito_em:feito?hoje:null}:i);
    r=await SB.from('karia_pipeline').update({followups:{...item.followups,itens}}).eq('id',item.id);
  }else if(item.tipo==='followup'){
    r=feito ? await SB.from('karia_marcacoes').upsert({user_id:eu,tipo:'followup',ref:item.ref,dia:hoje})
            : await SB.from('karia_marcacoes').delete().eq('user_id',eu).eq('tipo','followup').eq('ref',item.ref);
  }else if(item.tipo==='dev'){
    const status=feito?'Finalizado':(item.anterior||'Em Andamento');
    r=await SB.from('karia_desenvolvimento').update({status,updated_at:new Date().toISOString()}).eq('id',item.id);
    if(!r.error){
      r=feito ? await SB.from('karia_marcacoes').upsert({user_id:eu,tipo:'dev',ref:item.id,dia:hoje,anterior:item.status})
              : await SB.from('karia_marcacoes').delete().eq('user_id',eu).eq('tipo','dev').eq('ref',item.id);
    }
  }
  if(r.error){ showToast('Não foi possível salvar: '+r.error.message,'err'); }
  else if(feito && md.abertas.length===1 && md.abertas[0]===item) festa();
  await carregarDia();
}
async function novaTarefa(){
  const campo=document.getElementById('md-nova'), titulo=campo.value.trim();
  if(!titulo){ campo.focus(); return; }
  const opcao=document.getElementById('md-nova-fixa'), fixa=opcao.checked;
  const campoData=document.getElementById('md-nova-data'), hoje=hojeIso();
  /* fixa repete todo dia útil: a data de vencimento não vale para ela */
  const data=(!fixa && /^\d{4}-\d{2}-\d{2}$/.test(campoData.value)) ? campoData.value : hoje;
  const campoObs=document.getElementById('md-nova-obs'), obs=campoObs.value.trim().slice(0,1000);
  campo.value='';
  const {error}=await SB.from('karia_tarefas').insert({user_id:currentUser.id,titulo:titulo.slice(0,200),data,fixa,observacoes:obs||null});
  if(error){ campo.value=titulo; showToast('Não foi possível salvar: '+error.message,'err'); return; }
  opcao.checked=false; campoData.value=''; campoObs.value='';
  if(fixa && !diaUtil(new Date())) showToast('Tarefa fixa salva: aparece no próximo dia útil');
  else if(data>hoje) showToast('Tarefa salva: aparece na checklist em '+br(data));
  await carregarDia();
}
/* ao deixar de ser fixa, a tarefa continua na lista de hoje como comum */
async function fixarTarefa(item,feitaHoje){
  const campos=item.fixa ? {fixa:false,data:hojeIso(),...(feitaHoje?{}:{concluida_em:null})} : {fixa:true};
  const {error}=await SB.from('karia_tarefas').update(campos).eq('id',item.id);
  if(error) showToast('Não foi possível salvar: '+error.message,'err');
  else showToast(item.fixa?'Não repete mais':'Fixada: repete de segunda a sexta');
  await carregarDia();
}
async function apagarTarefa(id){
  const fixa=[...md.abertas,...md.feitas].some(i=>i.tipo==='tarefa' && i.id===id && i.fixa);
  if(!confirm(fixa?'Apagar esta tarefa fixa? Ela deixa de se repetir.':'Apagar esta tarefa?')) return;
  const {error}=await SB.from('karia_tarefas').delete().eq('id',id);
  if(error) showToast('Não foi possível apagar: '+error.message,'err');
  await carregarDia();
}
function festa(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cores=['#B87333','#E8B04B','#0D1F2D','#2E8B57','#C9782F'];
  for(let i=0;i<70;i++){
    const c=document.createElement('i');
    c.className='md-confete';
    c.style.cssText=`left:${Math.random()*100}vw;background:${cores[i%cores.length]};animation-delay:${Math.random()*.6}s`;
    document.body.appendChild(c);
    setTimeout(()=>c.remove(),3200);
  }
}

/* ---------- abrir o item no módulo de origem ---------- */
async function irPara(item){
  switchModule(item.mod);
  if(item.mod==='kc'){
    await kcAbrirMaterial(item.id);
  }else if(item.mod==='dev'){
    await devLoad();
    if(devData.some(d=>d.id===item.id)) devOpenById(item.id);
  }else if(item.mod==='crm'){
    if(!pipData.some(p=>p.id===item.id)) await pipLoad();
    if(pipData.some(p=>p.id===item.id)) pipOpenModal(item.id);
  }else if(item.tipo==='artigo'){
    window.mkaAbrir(item.id);
  }else if(item.tipo==='email'){
    await window.mkIrEmail(item.id);
  }else if(item.mod==='marketing'){
    window.mkIrDia(item.data);
  }else if(item.mod==='financeiro'){
    await window.finPronto;
    await mostrarLancamento(item.id);
  }
}
/* abre Transações no mês do lançamento, sem os filtros salvos, na página onde ele está */
async function mostrarLancamento(id){
  if(!lancamentos.some(l=>l.id===id)) await carregarDados();
  const l=lancamentos.find(x=>x.id===id);
  if(!l){ showToast('Lançamento não encontrado no Financeiro','err'); return; }
  atualizaFiltroMes();
  ['filtroTxTipo','filtroTxStatus','filtroTxCat','filtroTxConta','txBusca'].forEach(c=>document.getElementById(c).value='');
  document.getElementById('filtroTxMes').value=getMesAno(l.vencimento);
  pgTx=1;
  showTab('transacoes');
  const achar=()=>[...document.querySelectorAll('#tab-transacoes [data-id="'+CSS.escape(id)+'"]')];
  for(let pagina=2; !achar().length && pagina<=50; pagina++){ pgTx=pagina; renderTransacoes(); }
  const alvos=achar();
  alvos.forEach(a=>a.classList.add('md-destaque'));
  alvos.find(a=>a.offsetParent)?.scrollIntoView({block:'center'});
}

/* ---------- tela ---------- */
const lista = grupo => ({a:md.abertas,f:md.feitas,p:md.proximas})[grupo];
function linha(item,grupo,i){
  const feito=grupo==='f', hoje=hojeIso();
  const atraso=!feito && item.data && item.data<hoje;
  const caixa=item.tipo==='fin'
    ? `<span class="md-box md-fixa" title="${feito?'Baixado':'Dê baixa no Financeiro'}">${feito?'✓':'$'}</span>`
    : item.tipo==='kc' ? '<span class="md-box md-fixa" title="Aprove na K Controllers">!</span>'
    : item.tipo==='email' ? '<span class="md-box md-fixa" title="Aprove no Marketing">✉</span>'
    : item.tipo==='artigo' ? '<span class="md-box md-fixa" title="Aprove no artigo">✍</span>'
    : item.tipo==='story' ? `<span class="md-box md-fixa" title="${feito?'Aprovados':'Aprove no Marketing'}">${feito?'✓':'📣'}</span>`
    : `<button class="md-box" role="checkbox" aria-checked="${feito}" aria-label="${feito?'Reabrir':'Concluir'}: ${escH(item.titulo)}" data-acao="marcar" data-g="${grupo}" data-i="${i}">${feito?'✓':''}</button>`;
  return `<li class="md-item${feito?' md-feito':''}">${caixa}
    <button class="md-nome" ${item.mod?`data-acao="ir" data-g="${grupo}" data-i="${i}" title="Abrir este item"`:'tabindex="-1"'}>${escH(item.titulo)}</button>
    ${atraso?`<span class="md-tag md-atraso">atrasada · ${br(item.data)}</span>`:grupo==='p'&&item.data?`<span class="md-tag">${br(item.data)}</span>`:''}
    <span class="md-tag">${item.rotulo}</span>
    ${item.tipo==='tarefa'?`<button class="md-pino" data-acao="fixar" data-g="${grupo}" data-i="${i}" aria-pressed="${item.fixa}" title="${item.fixa?'Parar de repetir':'Repetir de segunda a sexta'}">📌</button>`:''}
    ${item.tipo==='tarefa'?`<button class="md-x" data-acao="apagar" data-id="${item.id}" aria-label="Apagar tarefa">×</button>`:''}
    ${item.obs?`<div class="md-itemobs">${escH(item.obs)}</div>`:''}</li>`;
}
function htmlAgenda(){
  const hoje=hojeIso(), hora=d=>d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  const itens=md.agenda.map(r=>({...r,d:new Date(r.inicio)}));
  const doDia=itens.filter(r=>isoDe(r.d)===hoje), depois=itens.filter(r=>isoDe(r.d)>hoje).slice(0,3);
  const li=(r,comData)=>`<li><b>${comData?r.d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' ':''}${r.diaInteiro?'Dia todo':hora(r.d)}</b> ${escH(r.nome||'Reunião')}${/^https:\/\//.test(r.link||'')&&!comData?` <a href="${escH(r.link)}" target="_blank" rel="noopener">Entrar</a>`:''}</li>`;
  const falta={sem_permissao:'Agenda do Outlook aguardando liberação na Microsoft.',indisponivel:'Não consegui ler o Outlook agora: aparecem só as reuniões do Cal.com.',parcial:'Uma das agendas do Outlook não carregou.'}[md.outlook];
  return `${doDia.length?`<ul class="md-agenda">${doDia.map(r=>li(r)).join('')}</ul>`:'<p class="md-vazio">Nada agendado para hoje.</p>'}
    ${depois.length?`<div class="md-sub">Próximas</div><ul class="md-agenda">${depois.map(r=>li(r,true)).join('')}</ul>`:''}
    ${falta?`<div class="md-sub">${falta}</div>`:''}`;
}
function placar(){
  const feitas=md.feitas.length, total=feitas+md.abertas.length;
  return {feitas,total,pct:total?Math.round(feitas/total*100):0};
}
function pintar(){
  const raiz=document.getElementById('mod-meudia');
  if(!raiz) return;
  const agora=new Date(), p=PERIODOS[periodo(agora.getHours())], {feitas,total,pct}=placar();
  const data=agora.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
  const hero=document.getElementById('md-hero');
  hero.style.background=`linear-gradient(135deg,${p.ceu[0]},${p.ceu[1]})`;
  hero.innerHTML=`${cenario(agora)}
    <button class="md-fotobtn" data-acao="abrir" data-mod="perfil" title="Meu perfil">${avatar('md-foto')}</button>
    <div class="md-texto"><h2>${p.oi}, ${escH(primeiroNome())}</h2><div class="md-data">${data}</div><p>${escH(fraseDoDia(agora))}</p></div>
    <div class="md-anel" role="img" aria-label="${pct}% do dia concluído"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="36" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="8"/><circle cx="42" cy="42" r="36" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-dasharray="226.2" stroke-dashoffset="${226.2*(1-pct/100)}" transform="rotate(-90 42 42)"/></svg><span>${pct}%</span></div>
    <div class="md-marca"><b>KARIA OS</b> · Sistema Operacional da KARIA Gestão</div>`;
  document.getElementById('md-avisos').innerHTML=
    (md.erro?'<div class="md-aviso md-falha">Parte dos dados não carregou. A tela tenta de novo sozinha.</div>':'')+
    (md.aniversarios||[]).map(n=>`<div class="md-aviso">🎂 Hoje é aniversário de <button type="button" class="md-link" data-acao="aniversario">${escH(n)}</button>, da K Controllers.</div>`).join('')+
    avisosCalendario(agora).map(a=>`<div class="md-aviso">${a.icone} ${escH(a.texto)}</div>`).join('');
  if(!md.pronto) return;
  document.getElementById('md-conta').textContent=total?`${feitas} de ${total}`:'';
  document.getElementById('md-lista').innerHTML=
    (md.abertas.length?md.abertas.map((x,i)=>linha(x,'a',i)).join(''):`<li class="md-vazio">${feitas?'Tudo feito por hoje. 👏':'Nada pendente para hoje. Que tal adiantar algo?'}</li>`)+
    md.feitas.map((x,i)=>linha(x,'f',i)).join('');
  document.getElementById('md-c-radar').style.display=md.proximas.length?'':'none';
  document.getElementById('md-radar-conta').textContent=md.proximas.length+(md.proximas.length>1?' itens':' item');
  const reunioes=md.agenda.filter(r=>isoDe(new Date(r.inicio))===hojeIso()).length;
  document.getElementById('md-agenda-conta').textContent=reunioes?reunioes+' hoje':'';
  document.getElementById('md-prox').innerHTML=md.proximas.map((x,i)=>linha(x,'p',i)).join('');
  document.getElementById('md-agenda').innerHTML=htmlAgenda();
}

/* ---------- recolher e expandir os blocos (fica lembrado neste aparelho) ---------- */
const BLOCOS=['check','radar','agenda'];
const imagem = src => new Promise((ok,falha)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=falha; i.src=src; });
function recolhidos(){ try{ return JSON.parse(localStorage.getItem('mdRecolhidos'))||[]; }catch(e){ return []; } }
function pintarRecolhidos(){
  const r=recolhidos();
  BLOCOS.forEach(b=>{
    const cartao=document.getElementById('md-c-'+b), fechado=r.includes(b);
    cartao.classList.toggle('md-recolhido',fechado);
    cartao.querySelector('.md-titulo').setAttribute('aria-expanded',!fechado);
  });
  document.getElementById('md-tudo').textContent=BLOCOS.every(b=>r.includes(b))?'Expandir tudo':'Recolher tudo';
}
function guardarRecolhidos(r){ try{ localStorage.setItem('mdRecolhidos',JSON.stringify(r)); }catch(e){} pintarRecolhidos(); }
function alternar(b){
  const r=recolhidos();
  guardarRecolhidos(r.includes(b)?r.filter(x=>x!==b):[...r,b]);
}
function alternarTudo(){ guardarRecolhidos(BLOCOS.every(b=>recolhidos().includes(b))?[]:[...BLOCOS]); }

/* ---------- Meu perfil ---------- */
let fotoNova; /* undefined = não mudou; null = removida */
function pintarUsuario(){
  const el=document.getElementById('sidebarUser');
  if(el) el.innerHTML=`<button class="md-eu" onclick="switchModule('perfil')" title="Meu perfil">${avatar('md-mini')}<span>${escH(nomeCompleto())}</span></button>`;
}
function pintarPerfil(){
  fotoNova=undefined;
  document.getElementById('pf-foto').innerHTML=avatar('md-grande');
  document.getElementById('pf-nome').value=md.perfil?.nome||md.nomeCadastro||'';
  document.getElementById('pf-cargo').value=md.perfil?.cargo||md.cargoCadastro||'';
  document.getElementById('pf-frase').value=md.perfil?.frase||'';
  document.getElementById('pf-email').value=currentUser.email;
}
/* recorta no centro e reduz para 384 px antes de guardar */
async function escolherFoto(e){
  const arquivo=e.target.files[0]; e.target.value='';
  if(!arquivo) return;
  const url=URL.createObjectURL(arquivo);
  try{
    const img=await imagem(url), lado=Math.min(img.width,img.height);
    const cv=document.createElement('canvas'); cv.width=cv.height=384;
    const c=cv.getContext('2d'); c.fillStyle='#fff'; c.fillRect(0,0,384,384);
    c.drawImage(img,(img.width-lado)/2,(img.height-lado)/2,lado,lado,0,0,384,384);
    fotoNova=cv.toDataURL('image/jpeg',.85);
    document.getElementById('pf-foto').innerHTML=`<img class="md-grande" src="${fotoNova}" alt="Nova foto">`;
  }catch(err){ showToast('Não consegui abrir essa imagem. Use JPG ou PNG.','err'); }
  finally{ URL.revokeObjectURL(url); }
}
async function salvarPerfil(){
  const v=id=>document.getElementById(id).value.trim()||null;
  const linhaPerfil={user_id:currentUser.id,nome:v('pf-nome'),cargo:v('pf-cargo'),frase:v('pf-frase'),
    foto:fotoNova===undefined?(md.perfil?.foto||null):fotoNova,updated_at:new Date().toISOString()};
  const {error}=await SB.from('karia_perfis').upsert(linhaPerfil);
  if(error){ showToast('Não foi possível salvar: '+error.message,'err'); return; }
  md.perfil=linhaPerfil;
  pintarUsuario(); pintarPerfil(); pintar();
  showToast('Perfil salvo');
}

/* ---------- ligação com o OS ---------- */
function agendarCarga(){ clearTimeout(md.espera); md.espera=setTimeout(carregarDia,600); }
function ligarAtualizacao(){
  if(md.timer) return;
  md.timer=setInterval(()=>{ if(!document.hidden) carregarDia(); },60000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) agendarCarga(); });
  if(!SB.channel) return;
  md.canal=SB.channel('meu-dia');
  ['karia_desenvolvimento','karia_pipeline','karia_lancamentos','karia_tarefas','karia_marcacoes','karia_stories']
    .forEach(table=>md.canal.on('postgres_changes',{event:'*',schema:'public',table},agendarCarga));
  md.canal.subscribe();
}
function aoClicar(e){
  const b=e.target.closest('[data-acao]');
  if(!b) return;
  const a=b.dataset.acao;
  if(a==='marcar'){
    const item=lista(b.dataset.g)[+b.dataset.i];
    if(item){ b.disabled=true; marcar(item,b.dataset.g!=='f'); }
  }
  else if(a==='abrir') switchModule(b.dataset.mod);
  else if(a==='ir'){ const item=lista(b.dataset.g)[+b.dataset.i]; if(item) irPara(item); }
  else if(a==='apagar') apagarTarefa(b.dataset.id);
  else if(a==='fixar'){ const item=lista(b.dataset.g)[+b.dataset.i]; if(item){ b.disabled=true; fixarTarefa(item,b.dataset.g==='f'); } }
  else if(a==='aniversario'){ switchModule('kc'); kcAbrirMembros(); }
  else if(a==='nova') novaTarefa();
  else if(a==='recolher') alternar(b.dataset.c);
  else if(a==='tudo') alternarTudo();
}

window.mdIniciar = async function(){
  const raiz=document.getElementById('mod-meudia');
  if(!raiz.dataset.ligado){
    raiz.dataset.ligado='1';
    raiz.addEventListener('click',aoClicar);
    document.getElementById('md-nova').addEventListener('keydown',e=>{ if(e.key==='Enter') novaTarefa(); });
    document.getElementById('pf-arquivo').addEventListener('change',escolherFoto);
  }
  pintarRecolhidos();
  window.calendarioKaria?.iniciar();
  await carregarPerfil();
  pintar();
  await carregarDia();
  ligarAtualizacao();
};
window.mdAbrir = function(){ pintar(); carregarDia(); };
window.mdPerfilAbrir = pintarPerfil;
window.mdAtualizar = agendarCarga;
window.mdPerfilSalvar = salvarPerfil;
window.mdPerfilRemoverFoto = function(){
  fotoNova=null;
  document.getElementById('pf-foto').innerHTML=`<span class="md-grande md-ini">${escH(iniciais())}</span>`;
};
})();
