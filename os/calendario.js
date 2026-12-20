/* ========= CALENDÁRIO INSTITUCIONAL (Meu dia) =========
   Dados na tabela karia_calendario (só equipe). */
(function(){
'use strict';

const MESES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const CAMADAS={inst:'Institucional',equipe:'Endomarketing',clientes:'Clientes',kc:'K Controllers'};
const CANAIS=['E-mail','Mimo','Comunidade','Mensagem','Reunião','Conversa','Evento','Material','Tarefa'];
const TIPOS={feriado:'Feriado / data comemorativa',emenda:'Emenda, plantão e recesso',retorno:'Retorno',aniversario:'Aniversário da KARIA',externo:'Evento externo'};
const PRIMEIRO=2027;
let ANO=Math.max(PRIMEIRO,new Date().getFullYear());

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=(a,m,d)=>a+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
const dataDe=s=>new Date(s+'T00:00:00');
const br=s=>s.slice(8,10)+'/'+s.slice(5,7);
const dias=(de,ate)=>Math.round((dataDe(ate)-dataDe(de))/86400000);

const hojeIso=()=>{ const d=new Date(); return iso(d.getFullYear(),d.getMonth(),d.getDate()); };
const est={ banco:{inst:[],acoes:[]}, vista:'ano', mes:0, dia:null, ligadas:new Set(Object.keys(CAMADAS)), editando:null, erro:false };
async function carregar(){
  const {data,error}=await SB.from('karia_calendario').select('*').order('data').limit(1000);
  est.erro=!!error;
  if(!error) est.banco={inst:data.filter(x=>x.camada==='inst'),acoes:data.filter(x=>x.camada!=='inst')};
  avisos();
}
const falhou=e=>{ showToast('Não foi possível salvar: '+e.message,'err'); };

const todos=()=>[...est.banco.inst,...est.banco.acoes].filter(x=>est.ligadas.has(x.camada)).sort((a,b)=>a.data.localeCompare(b.data));
const doDia=d=>todos().filter(x=>x.data===d);

/* ---------- grade de um mês ---------- */
function grade(m,opcoes={}){
  const primeiro=new Date(ANO,m,1).getDay(), total=new Date(ANO,m+1,0).getDate();
  let cel='<span></span>'.repeat(primeiro);
  for(let d=1;d<=total;d++){
    const s=iso(ANO,m,d), itens=opcoes.soInst?est.banco.inst.filter(x=>x.data===s):doDia(s);
    const inst=itens.find(x=>x.camada==='inst'), fds=[0,6].includes((primeiro+d-1)%7);
    const pontos=opcoes.soInst?'':[...new Set(itens.filter(x=>x.camada!=='inst').map(x=>x.camada))].map(c=>`<i class="cal-p-${c}"></i>`).join('');
    const cls=['cal-dia',fds?'cal-fds':'',inst?'cal-t-'+inst.tipo:'',est.dia===s&&!opcoes.soInst?'cal-sel':'',s===hojeIso()&&!opcoes.soInst?'cal-hoje':''].join(' ');
    cel+=opcoes.soInst?`<span class="${cls}">${d}</span>`
      :`<button class="${cls}" data-dia="${s}" title="${esc(itens.map(x=>x.titulo).join(' · '))}" aria-label="${d} de ${MESES[m]}">${d}<em>${pontos}</em></button>`;
  }
  return `<div class="cal-grade">${['D','S','T','Q','Q','S','S'].map(x=>`<b>${x}</b>`).join('')}${cel}</div>`;
}

/* ---------- vistas ---------- */
function cartaoItem(x){
  const acao=x.camada!=='inst';
  return `<li class="cal-item c-${x.camada} ${x.feito?'cal-feito':''}">
    ${acao?`<input type="checkbox" data-feito="${x.id}" ${x.feito?'checked':''} aria-label="Marcar como feito">`:'<span class="cal-bola cal-t-'+x.tipo+'"></span>'}
    <div><strong>${br(x.data)} · ${esc(x.titulo)}</strong>
      <small>${CAMADAS[x.camada]}${acao?' · '+esc(x.canal)+' · avisa '+x.antes+' dias antes':' · '+TIPOS[x.tipo]}</small>
      ${x.preparo?`<p>${esc(x.preparo)}</p>`:''}
      ${x.imagem?`<div class="cal-img"><img src="${esc(x.imagem)}" alt="Foto de perfil a aprovar" width="96" height="96"><a class="cal-btn contorno" href="${esc(x.imagem)}" download="${esc(x.imagem.split('/').pop())}">Baixar imagem</a></div>`:''}</div>
    <button class="cal-lapis" data-editar="${x.id}">Editar</button></li>`;
}
const lista=(itens,vazio)=>itens.length?`<ul class="cal-lista">${itens.map(cartaoItem).join('')}</ul>`:`<p class="cal-vazio">${vazio}</p>`;

function vistaAno(){
  return `<div class="cal-ano">${MESES.map((n,m)=>`<section><button class="cal-nome" data-mes="${m}">${n}</button>${grade(m)}</section>`).join('')}</div>`;
}
function vistaMes(){
  const prefixo=iso(ANO,est.mes,1).slice(0,7);
  const doMes=todos().filter(x=>x.data.startsWith(prefixo));
  const painel=est.dia?doDia(est.dia):doMes;
  return `<div class="cal-mes">
    <div class="cal-folha">
      <div class="cal-nav"><button data-passo="-1" aria-label="Mês anterior">‹</button><h3>${MESES[est.mes]}</h3><button data-passo="1" aria-label="Próximo mês">›</button></div>
      ${grade(est.mes)}
      <div class="cal-legenda">${est.banco.inst.filter(x=>x.data.startsWith(prefixo)).map(x=>`<div><b>${x.data.slice(8)} -</b> ${esc(x.titulo)}</div>`).join('')}</div>
    </div>
    <div class="cal-painel">
      <div class="cal-painel-topo"><h4>${est.dia?'Dia '+br(est.dia):'No mês'}</h4>
        ${est.dia?'<button class="cal-link" data-limpar>Ver o mês todo</button>':''}
        <button class="cal-btn" data-novo>+ Incluir</button></div>
      ${lista(painel,est.dia?'Nada neste dia.':'Nada neste mês com as camadas ligadas.')}
    </div></div>`;
}
function vistaAcoes(){
  const acoes=todos().filter(x=>x.camada!=='inst');
  return `<div class="cal-acoes">
    <div class="cal-painel-topo"><h4>${acoes.filter(a=>a.feito).length} de ${acoes.length} feitas</h4><button class="cal-btn" data-novo>+ Incluir</button></div>
    ${MESES.map((n,m)=>{ const l=acoes.filter(a=>+a.data.slice(5,7)===m+1); return l.length?`<h5>${n}</h5>${lista(l,'')}`:''; }).join('')}</div>`;
}

/* ---------- incluir / editar ---------- */
function formulario(){
  const x=est.editando;
  const op=(v,rotulo,atual)=>`<option value="${v}" ${v===atual?'selected':''}>${rotulo}</option>`;
  return `<form class="cal-form" id="cal-form">
    <h4>${x.id?'Editar':'Incluir'}</h4>
    <label>Data<input type="date" name="data" required value="${x.data}"></label>
    <label>Camada<select name="camada">${Object.entries(CAMADAS).map(([k,v])=>op(k,v,x.camada)).join('')}</select></label>
    <label class="larga">Título<input name="titulo" required maxlength="120" value="${esc(x.titulo)}"></label>
    <label class="so-inst">Tipo<select name="tipo">${Object.entries(TIPOS).map(([k,v])=>op(k,v,x.tipo)).join('')}</select></label>
    <label class="so-acao">Canal<select name="canal">${CANAIS.map(c=>op(c,c,x.canal)).join('')}</select></label>
    <label class="so-acao">Avisar quantos dias antes<input type="number" name="antes" min="0" max="120" value="${x.antes??7}"></label>
    <label class="larga so-acao">O que preparar<textarea name="preparo" rows="3" maxlength="500">${esc(x.preparo)}</textarea></label>
    <div class="larga cal-botoes"><button class="cal-btn">Salvar</button><button type="button" class="cal-link" data-cancelar>Cancelar</button>
      ${x.id?'<button type="button" class="cal-link perigo" data-apagar>Excluir</button>':''}</div></form>`;
}
async function salvar(f){
  const d=Object.fromEntries(new FormData(f)), x=est.editando, inst=d.camada==='inst';
  const item={data:d.data,camada:d.camada,titulo:d.titulo.trim(),tipo:inst?d.tipo:null,canal:inst?null:d.canal,
    antes:inst?7:+d.antes,preparo:inst?null:d.preparo.trim()||null};
  if(!item.titulo) return;
  f.querySelector('.cal-btn').disabled=true;
  const q=SB.from('karia_calendario');
  const {error}=await (x.id?q.update(item).eq('id',x.id):q.insert(item));
  if(error){ falhou(error); f.querySelector('.cal-btn').disabled=false; return; }
  await carregar();
  est.editando=null; ANO=+d.data.slice(0,4); est.mes=+d.data.slice(5,7)-1; est.dia=d.data; est.vista='mes';
  pintar();
}
async function marcar(id,feito){
  const {error}=await SB.from('karia_calendario').update({feito}).eq('id',id);
  if(error) falhou(error);
  await carregar(); pintar();
}
async function apagar(id){
  if(!confirm('Excluir este item?')) return;
  const {error}=await SB.from('karia_calendario').delete().eq('id',id);
  if(error) return falhou(error);
  est.editando=null; await carregar(); pintar();
}

/* ---------- janela ---------- */
const janela=document.createElement('div');
janela.className='cal-fundo'; janela.hidden=true;
document.body.appendChild(janela);

function pintar(){
  const rolagem=janela.querySelector('.cal-corpo')?.scrollTop||0;
  janela.innerHTML=`<div class="cal-janela" role="dialog" aria-modal="true" aria-label="Calendário institucional ${ANO}">
    <header>
      <h2>Calendário KARIA <button data-ano="-1" aria-label="Ano anterior" ${ANO<=PRIMEIRO?'disabled':''}>‹</button><span>${ANO}</span><button data-ano="1" aria-label="Próximo ano">›</button></h2>
      <nav>${[['ano','Ano'],['mes','Mês'],['acoes','Ações']].map(([k,v])=>`<button class="${est.vista===k?'ativa':''}" data-vista="${k}">${v}</button>`).join('')}</nav>
      <button class="cal-btn contorno" data-imprimir>PDF institucional</button>
      <button class="cal-fechar" data-fechar aria-label="Fechar">×</button>
    </header>
    <div class="cal-filtros">${Object.entries(CAMADAS).map(([k,v])=>`<button class="cal-p-${k} ${est.ligadas.has(k)?'ligada':''}" data-camada="${k}" aria-pressed="${est.ligadas.has(k)}"><i></i>${v}</button>`).join('')}
      <span class="cal-chaves">${Object.entries(TIPOS).map(([k,v])=>`<span><i class="cal-t-${k}"></i>${v}</span>`).join('')}</span></div>
    <div class="cal-corpo">${est.erro?'<p class="cal-vazio">Não consegui carregar o calendário. Feche e abra de novo.</p>':''}${est.editando?formulario():est.vista==='ano'?vistaAno():est.vista==='mes'?vistaMes():vistaAcoes()}</div></div>`;
  const f=janela.querySelector('#cal-form');
  if(f){
    const ajustar=()=>f.dataset.camada=f.camada.value;
    f.camada.addEventListener('change',ajustar); ajustar();
    f.addEventListener('submit',e=>{ e.preventDefault(); salvar(f); });
  }
  janela.querySelector('.cal-corpo').scrollTop=rolagem;
}
async function abrir(dia){
  est.editando=null;
  if(dia){ ANO=+dia.slice(0,4); est.vista='mes'; est.mes=+dia.slice(5,7)-1; est.dia=dia; } else { est.vista='ano'; est.dia=null; }
  janela.hidden=false; document.body.style.overflow='hidden'; pintar();
  janela.querySelector('[data-fechar]').focus();
  await carregar();
  if(!janela.hidden&&!est.editando) pintar();
}
function fechar(){ janela.hidden=true; document.body.style.overflow=''; avisos(); }

janela.addEventListener('click',e=>{
  if(e.target===janela) return fechar();
  const b=e.target.closest('button,input[data-feito]'); if(!b) return;
  const d=b.dataset;
  if('fechar' in d) return fechar();
  if(d.feito) return marcar(d.feito,b.checked);
  else if(d.ano){ ANO=Math.max(PRIMEIRO,ANO+ +d.ano); est.dia=null; est.editando=null; }
  else if(d.vista){ est.vista=d.vista; est.dia=null; est.editando=null; }
  else if(d.mes){ est.vista='mes'; est.mes=+d.mes; est.dia=null; }
  else if(d.passo){ est.mes=(est.mes+ +d.passo+12)%12; est.dia=null; }
  else if(d.dia){ est.dia=d.dia; est.mes=+d.dia.slice(5,7)-1; est.vista='mes'; }
  else if('limpar' in d) est.dia=null;
  else if(d.camada){ est.ligadas.has(d.camada)?est.ligadas.delete(d.camada):est.ligadas.add(d.camada); }
  else if('novo' in d) est.editando={data:est.dia||iso(ANO,est.mes,1),camada:'clientes',titulo:'',preparo:'',tipo:'feriado'};
  else if(d.editar) est.editando={...[...est.banco.inst,...est.banco.acoes].find(x=>x.id===d.editar)};
  else if('cancelar' in d) est.editando=null;
  else if('apagar' in d) return apagar(est.editando.id);
  else if('imprimir' in d) return imprimir();
  else return;
  pintar();
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!janela.hidden) fechar(); });

/* ---------- PDF só institucional (capa, 12 meses e visão do ano) ---------- */
function montarImpressao(){
  let alvo=document.getElementById('cal-impressao');
  if(!alvo){ alvo=document.createElement('div'); alvo.id='cal-impressao'; document.body.appendChild(alvo); }
  alvo.innerHTML=`<section class="pg capa"><img src="calendario-fotos/m12.jpg" alt=""><div><img class="marca" src="calendario-fotos/logo.png" alt="KARIA Gestão"><h1>${ANO}</h1><em>Calendário Institucional</em></div></section>
  ${MESES.map((n,m)=>`<section class="pg mes"><div class="cal-folha"><h3>${n}</h3>${grade(m,{soInst:true})}
      <div class="cal-legenda">${legendaImpressa(m)}</div></div><img src="calendario-fotos/m${String(m+1).padStart(2,'0')}.jpg" alt=""></section>`).join('')}
  <section class="pg anual"><h1>${ANO}</h1><div class="cal-ano">${MESES.map((n,m)=>`<section><span class="cal-nome">${n}</span>${grade(m,{soInst:true})}</section>`).join('')}</div></section>`;
}
function legendaImpressa(m){
  const prefixo=iso(ANO,m,1).slice(0,7);
  const linhas=est.banco.inst.filter(x=>x.data.startsWith(prefixo)&&x.titulo!=='Recesso').map(x=>[x.data,x.data.slice(8),x.titulo]);
  const recesso=est.banco.inst.filter(x=>x.data.startsWith(prefixo)&&x.titulo==='Recesso');
  if(recesso.length) linhas.push([recesso[0].data,recesso[0].data.slice(8)+' a '+recesso.at(-1).data.slice(8),'Recesso']);
  if(m===11) est.banco.inst.filter(x=>x.data.startsWith(String(ANO+1))).forEach(x=>linhas.push([x.data,br(x.data)+'/'+String(ANO+1).slice(2),x.titulo]));
  return linhas.sort((a,b)=>a[0].localeCompare(b[0])).map(l=>`<div><b>${l[1]} -</b> ${esc(l[2])}</div>`).join('');
}
async function imprimir(){
  montarImpressao();
  await Promise.all([...document.querySelectorAll('#cal-impressao img')].map(i=>i.decode().catch(()=>{})));
  const pagina=document.createElement('style'), titulo=document.title;
  pagina.textContent='@page{size:297mm 210mm;margin:0}';
  document.head.appendChild(pagina);
  document.body.classList.add('cal-imprimindo');
  document.title='Calendário Institucional - '+ANO;
  addEventListener('afterprint',()=>{ pagina.remove(); document.body.classList.remove('cal-imprimindo'); document.title=titulo; },{once:true});
  print();
}

/* ---------- avisos no Meu dia ---------- */
function avisos(){
  const alvo=document.getElementById('cal-avisos'); if(!alvo) return;
  const hoje=hojeIso();
  const proximos=est.banco.acoes.filter(a=>!a.feito&&dias(hoje,a.data)>=0&&dias(hoje,a.data)<=a.antes);
  /* feriado o Meu dia já avisa */
  alvo.innerHTML=est.banco.inst.filter(x=>x.data===hoje&&x.tipo!=='feriado').map(x=>`<div class="md-aviso">📌 Hoje: ${esc(x.titulo)}</div>`).join('')+
    proximos.slice(0,4).map(a=>{ const n=dias(hoje,a.data); return `<button type="button" class="md-aviso cal-aviso" data-abrir="${a.data}">🗓️ <b>${n===0?'Hoje':n===1?'Amanhã':'Em '+n+' dias'}:</b> ${esc(a.titulo)} <small>${CAMADAS[a.camada]} · ${esc(a.canal)}</small></button>`; }).join('');
  alvo.querySelectorAll('[data-abrir]').forEach(b=>b.onclick=()=>abrir(b.dataset.abrir));
}
let relogio;
function iniciar(){
  carregar();
  if(relogio) return;
  relogio=setInterval(()=>{ if(!document.hidden&&janela.hidden) carregar(); },600000);
  document.getElementById('cal-abrir').addEventListener('click',()=>abrir());
}

window.calendarioKaria={abrir,iniciar};
})();
