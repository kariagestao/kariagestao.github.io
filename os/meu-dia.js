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
function avisosCalendario(agora){
  const hoje=new Date(agora.getFullYear(),agora.getMonth(),agora.getDate()), avisos=[];
  const prox=[...feriados(hoje.getFullYear()),...feriados(hoje.getFullYear()+1)].find(f=>f.data>=hoje);
  const dias=prox?diasAte(prox.data,hoje):99;
  if(dias<=20){
    const rotulo={nacional:'feriado nacional',forense:'feriado forense (confira o seu tribunal)',facultativo:'ponto facultativo'}[prox.tipo];
    const quando=dias===0?'Hoje é':dias===1?'Amanhã é':'Em '+dias+' dias:';
    const frase=dias===0?'Respira: o descanso também faz parte da entrega.':dias<=3?'Adiante o que vence perto e aproveite sem pendência.':'Dá tempo de se organizar com calma.';
    avisos.push({icone:'🎉',texto:`${quando} ${prox.nome}, ${rotulo}. ${frase}`,curto:`${quando} ${prox.nome}`});
  }
  const m=hoje.getMonth()+1, d=hoje.getDate();
  if((m===12&&d>=20)||(m===1&&d<=20)){
    avisos.push({icone:'🌴',texto:'Prazos processuais suspensos até 20/01 (art. 220 do CPC). Tempo bom para arrumar a casa.',curto:'Recesso: tempo de arrumar a casa'});
  }else{
    const falta=diasAte(new Date(hoje.getFullYear(),11,20),hoje);
    if(falta>0&&falta<=45) avisos.push({icone:'🎯',texto:`Faltam ${falta} dia${falta>1?'s':''} para a suspensão dos prazos (20/12). Bora fechar o ano leve.`,curto:`Faltam ${falta} dias para o recesso`});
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
    SB.from('karia_pipeline').select('id,numero,etapa,followup,responsavel_id,user_id,produto,contato:karia_contatos(nome,empresa)').not('followup','is',null),
    SB.from('karia_tarefas').select('*').eq('user_id',eu).lte('data',hoje).order('created_at'),
    SB.from('karia_marcacoes').select('*').eq('user_id',eu),
    SB.rpc('karia_agenda_periodo',{p_de:ini.toISOString(),p_ate:somaDias(ini,8).toISOString()}),
    md.admin ? SB.from('karia_lancamentos').select('id,descricao,valor,vencimento,status,pago_em,recebido_em') : Promise.resolve({data:[]})
  ];
  const res = await Promise.all(pedidos);
  if(carga!==md.carga) return;
  md.erro = res.some(r=>r.error);
  res.forEach(r=>{ if(r.error) console.error('[MEU DIA]',r.error); });
  const [dev,pip,tar,marc,age,fin] = res.map(r=>r.data||[]);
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

  tar.forEach(t=>{
    const item={tipo:'tarefa',id:t.id,titulo:t.titulo,rotulo:'Minha',data:t.data};
    if(!t.concluida_em) abertas.push(item);
    else if(isoDe(new Date(t.concluida_em))===hoje) feitas.push(item);
  });

  const porData=(a,b)=>(a.data||'9999').localeCompare(b.data||'9999')||a.titulo.localeCompare(b.titulo);
  md.abertas=abertas.sort(porData); md.proximas=proximas.sort(porData); md.feitas=feitas.sort(porData);
  md.agenda=age; md.pronto=true;
  pintar();
}

/* ---------- marcar e desmarcar ---------- */
async function marcar(item,feito){
  const eu=currentUser.id, hoje=hojeIso();
  let r={};
  if(item.tipo==='tarefa'){
    r=await SB.from('karia_tarefas').update({concluida_em:feito?new Date().toISOString():null}).eq('id',item.id);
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
  campo.value='';
  const {error}=await SB.from('karia_tarefas').insert({user_id:currentUser.id,titulo:titulo.slice(0,200),data:hojeIso()});
  if(error){ campo.value=titulo; showToast('Não foi possível salvar: '+error.message,'err'); return; }
  await carregarDia();
}
async function apagarTarefa(id){
  if(!confirm('Apagar esta tarefa?')) return;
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

/* ---------- tela ---------- */
const lista = grupo => ({a:md.abertas,f:md.feitas,p:md.proximas})[grupo];
function linha(item,grupo,i){
  const feito=grupo==='f', hoje=hojeIso();
  const atraso=!feito && item.data && item.data<hoje;
  const caixa=item.tipo==='fin'
    ? `<span class="md-box md-fixa" title="${feito?'Baixado':'Dê baixa no Financeiro'}">${feito?'✓':'$'}</span>`
    : `<button class="md-box" role="checkbox" aria-checked="${feito}" aria-label="${feito?'Reabrir':'Concluir'}: ${escH(item.titulo)}" data-acao="marcar" data-g="${grupo}" data-i="${i}">${feito?'✓':''}</button>`;
  return `<li class="md-item${feito?' md-feito':''}">${caixa}
    <button class="md-nome" ${item.mod?`data-acao="abrir" data-mod="${item.mod}" title="Abrir no módulo"`:'tabindex="-1"'}>${escH(item.titulo)}</button>
    ${atraso?`<span class="md-tag md-atraso">atrasada · ${br(item.data)}</span>`:grupo==='p'&&item.data?`<span class="md-tag">${br(item.data)}</span>`:''}
    <span class="md-tag">${item.rotulo}</span>
    ${item.tipo==='tarefa'?`<button class="md-x" data-acao="apagar" data-id="${item.id}" aria-label="Apagar tarefa">×</button>`:''}</li>`;
}
function htmlAgenda(){
  const hoje=hojeIso(), hora=d=>d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  const itens=md.agenda.map(r=>({...r,d:new Date(r.inicio)}));
  const doDia=itens.filter(r=>isoDe(r.d)===hoje), depois=itens.filter(r=>isoDe(r.d)>hoje).slice(0,3);
  const li=(r,comData)=>`<li><b>${comData?r.d.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})+' ':''}${hora(r.d)}</b> ${escH(r.nome||'Reunião')}${/^https:\/\//.test(r.meeting_url||'')&&!comData?` <a href="${escH(r.meeting_url)}" target="_blank" rel="noopener">Entrar</a>`:''}</li>`;
  return `${doDia.length?`<ul class="md-agenda">${doDia.map(r=>li(r)).join('')}</ul>`:'<p class="md-vazio">Nenhuma reunião do Cal.com hoje.</p>'}
    ${depois.length?`<div class="md-sub">Próximas</div><ul class="md-agenda">${depois.map(r=>li(r,true)).join('')}</ul>`:''}`;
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
    <div class="md-anel" role="img" aria-label="${pct}% do dia concluído"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="36" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="8"/><circle cx="42" cy="42" r="36" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-dasharray="226.2" stroke-dashoffset="${226.2*(1-pct/100)}" transform="rotate(-90 42 42)"/></svg><span>${pct}%</span></div>`;
  document.getElementById('md-avisos').innerHTML=
    (md.erro?'<div class="md-aviso md-falha">Parte dos dados não carregou. A tela tenta de novo sozinha.</div>':'')+
    avisosCalendario(agora).map(a=>`<div class="md-aviso">${a.icone} ${escH(a.texto)}</div>`).join('');
  if(!md.pronto) return;
  document.getElementById('md-conta').textContent=total?`${feitas} de ${total}`:'';
  document.getElementById('md-lista').innerHTML=
    (md.abertas.length?md.abertas.map((x,i)=>linha(x,'a',i)).join(''):`<li class="md-vazio">${feitas?'Tudo feito por hoje. 👏':'Nada pendente para hoje. Que tal adiantar algo?'}</li>`)+
    md.feitas.map((x,i)=>linha(x,'f',i)).join('');
  document.getElementById('md-prox-cartao').style.display=md.proximas.length?'':'none';
  document.getElementById('md-prox').innerHTML=md.proximas.map((x,i)=>linha(x,'p',i)).join('');
  document.getElementById('md-agenda').innerHTML=htmlAgenda();
}

/* ---------- imagem para stories (sem nomes de clientes nem valores) ---------- */
const imagem = src => new Promise((ok,falha)=>{ const i=new Image(); i.onload=()=>ok(i); i.onerror=falha; i.src=src; });
function quebrar(ctx,texto,x,y,largura,alt){
  let l='';
  for(const palavra of texto.split(' ')){
    if(ctx.measureText(l+palavra).width>largura && l){ ctx.fillText(l.trim(),x,y); y+=alt; l=''; }
    l+=palavra+' ';
  }
  ctx.fillText(l.trim(),x,y);
  return y;
}
async function gerarStory(){
  const agora=new Date(), p=PERIODOS[periodo(agora.getHours())], {feitas,total,pct}=placar();
  await document.fonts.ready;
  const cv=document.createElement('canvas'); cv.width=1080; cv.height=1920;
  const c=cv.getContext('2d');
  const g=c.createLinearGradient(0,0,1080,1920); g.addColorStop(0,p.ceu[0]); g.addColorStop(.6,p.ceu[1]); g.addColorStop(1,'#0D1F2D');
  c.fillStyle=g; c.fillRect(0,0,1080,1920);
  const bola=(x,y,r,cor,a)=>{ c.globalAlpha=a; c.fillStyle=cor; c.beginPath(); c.arc(x,y,r,0,7); c.fill(); c.globalAlpha=1; };
  bola(880,260,170,p.astro,.35);
  if(agora.getMonth()===11||periodo(agora.getHours())==='noite') for(let i=0;i<60;i++) bola((i*211)%1080,(i*97)%700+30,i%3?3:6,agora.getMonth()===11&&i%4===0?'#E8B04B':'#fff',.7);
  c.textAlign='center'; c.fillStyle='#fff';
  bola(540,430,196,'#B87333',1);
  c.save(); c.beginPath(); c.arc(540,430,180,0,7); c.clip();
  let foto=null; if(md.perfil?.foto) try{ foto=await imagem(md.perfil.foto); }catch(e){}
  if(foto) c.drawImage(foto,360,250,360,360);
  else{ c.fillStyle='#fff'; c.fillRect(360,250,360,360); c.fillStyle='#0D1F2D'; c.font='600 130px Montserrat'; c.fillText(iniciais(),540,478); }
  c.restore();
  c.fillStyle='#fff'; c.font='700 82px Montserrat'; c.fillText(p.oi+',',540,760);
  c.fillText(primeiroNome(),540,860);
  c.font='400 40px Poppins'; c.fillText(agora.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}),540,935);
  c.lineWidth=34; c.lineCap='round';
  c.strokeStyle='rgba(255,255,255,.22)'; c.beginPath(); c.arc(540,1205,190,0,7); c.stroke();
  if(pct){ c.strokeStyle='#E8B04B'; c.beginPath(); c.arc(540,1205,190,-Math.PI/2,-Math.PI/2+Math.PI*2*pct/100); c.stroke(); }
  c.font='700 110px Montserrat'; c.fillText(total?feitas+'/'+total:'✓',540,1230);
  c.font='400 36px Poppins'; c.fillText(total?'entregas do dia':'dia em ordem',540,1295);
  c.font='500 46px Poppins';
  let y=quebrar(c,fraseDoDia(agora),540,1510,880,64);
  const aviso=avisosCalendario(agora)[0];
  if(aviso){ c.fillStyle='#E8B04B'; c.font='400 36px Poppins'; quebrar(c,aviso.curto,540,y+90,900,50); }
  c.fillStyle='#fff'; c.font='700 44px Montserrat'; c.fillText('K A R I A',540,1840);
  return cv;
}
async function abrirStory(){
  const cv=await gerarStory();
  cv.toBlob(blob=>{
    const url=URL.createObjectURL(blob), nome='meu-dia-'+hojeIso()+'.png';
    const arquivo=new File([blob],nome,{type:'image/png'});
    const podeEnviar=!!navigator.canShare?.({files:[arquivo]});
    const fundo=document.createElement('div');
    fundo.className='md-modal';
    fundo.innerHTML=`<div role="dialog" aria-label="Imagem para stories"><img src="${url}" alt="Prévia da imagem para stories">
      <div class="md-botoes">${podeEnviar?'<button class="btn btn-primary" data-s="enviar">Compartilhar</button>':''}
      <a class="btn btn-primary" href="${url}" download="${nome}">Baixar</a><button class="btn" data-s="fechar">Fechar</button></div></div>`;
    const fechar=()=>{ fundo.remove(); URL.revokeObjectURL(url); };
    fundo.addEventListener('click',e=>{
      if(e.target===fundo||e.target.dataset.s==='fechar') fechar();
      else if(e.target.dataset.s==='enviar') navigator.share({files:[arquivo]}).catch(()=>{});
    });
    document.body.appendChild(fundo);
  },'image/png');
}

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
  ['karia_desenvolvimento','karia_pipeline','karia_lancamentos','karia_tarefas','karia_marcacoes']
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
  else if(a==='apagar') apagarTarefa(b.dataset.id);
  else if(a==='nova') novaTarefa();
  else if(a==='story') abrirStory();
}

window.mdIniciar = async function(){
  const raiz=document.getElementById('mod-meudia');
  if(!raiz.dataset.ligado){
    raiz.dataset.ligado='1';
    raiz.addEventListener('click',aoClicar);
    document.getElementById('md-nova').addEventListener('keydown',e=>{ if(e.key==='Enter') novaTarefa(); });
    document.getElementById('pf-arquivo').addEventListener('change',escolherFoto);
  }
  await carregarPerfil();
  pintar();
  await carregarDia();
  ligarAtualizacao();
};
window.mdAbrir = function(){ pintar(); carregarDia(); };
window.mdPerfilAbrir = pintarPerfil;
window.mdPerfilSalvar = salvarPerfil;
window.mdPerfilRemoverFoto = function(){
  fotoNova=null;
  document.getElementById('pf-foto').innerHTML=`<span class="md-grande md-ini">${escH(iniciais())}</span>`;
};
})();
