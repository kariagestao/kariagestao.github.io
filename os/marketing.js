/* ========= MARKETING — fase 1: calendário de stories ========= */
(function(){
'use strict';

const mk = { inicio:null, modo:'dia', canal:'', aba:'semana', stories:[], videos:[], aberto:null, canalRt:null, acervo:[], usos:{}, urls:{}, espera:null, carga:0, contas:[], ocupado:false, destaque:'', rolar:false };
const BUCKET = 'marketing';
const MAX_BYTES = 50*1024*1024;
const CANAIS = { karia:'KARIA Gestão', comunidade:'Comunidade K' };
const FORMATOS = { foto:'📷 Foto', card:'🖼️ Card', video:'🎥 Vídeo' };
const DESENHOS = { '':'Automático', bomdia:'Bom dia', frase:'Frase', lista:'Lista', opcoes:'Opções', pergunta:'Pergunta', chamada:'Chamada', foto:'Foto cheia', fotopainel:'Foto com painel', polaroid:'Polaroid', print:'Print da plataforma' };
const DESENHOS_POR_CANAL = { karia:['','bomdia','frase','lista','chamada','foto','fotopainel'], comunidade:['','bomdia','frase','lista','opcoes','pergunta','chamada','foto','polaroid','print'] };
const FIGURINHAS = { enquete:'Enquete', pergunta:'Caixa de perguntas', link:'Link', marcar: 'Menção (marcar perfil)' };
const STATUS = { rascunho:'A aprovar', aprovado:'Aprovado', publicado:'Publicado', pulado:'Pulado' };
const DIAS = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];

const iso = d => d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dataDe = t => new Date(t+'T00:00:00');
const soma = (d,n) => new Date(d.getFullYear(), d.getMonth(), d.getDate()+n);
const br = t => t.slice(8,10)+'/'+t.slice(5,7);
const segunda = d => soma(d, -((d.getDay()+6)%7));
const hhmm = t => String(t||'').slice(0,5);
/* período na tela: um dia, uma semana (começa na segunda) ou um mês */
const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const inicioDe = d => mk.modo==='mes' ? new Date(d.getFullYear(),d.getMonth(),1) : mk.modo==='dia' ? soma(d,0) : segunda(d);
const diasNoPeriodo = () => mk.modo==='mes' ? new Date(mk.inicio.getFullYear(),mk.inicio.getMonth()+1,0).getDate() : mk.modo==='dia' ? 1 : 7;
const andar = n => mk.modo==='mes' ? new Date(mk.inicio.getFullYear(),mk.inicio.getMonth()+n,1) : soma(mk.inicio,n*(mk.modo==='dia'?1:7));
function rotuloPeriodo(){
  if(mk.modo==='mes') return MESES[mk.inicio.getMonth()]+' de '+mk.inicio.getFullYear();
  if(mk.modo==='dia') return DIAS[mk.inicio.getDay()]+', '+br(iso(mk.inicio));
  return br(iso(mk.inicio))+' a '+br(iso(soma(mk.inicio,6)));
}
function mudarModo(modo){
  /* se hoje está na tela, o novo período parte de hoje */
  const hoje=new Date(), fim=iso(soma(mk.inicio,diasNoPeriodo()-1));
  const base=iso(hoje)>=iso(mk.inicio) && iso(hoje)<=fim ? hoje : mk.inicio;
  mk.modo=modo; mk.inicio=inicioDe(base);
  carregar();
}
const el = id => document.getElementById(id);
const acha = id => mk.stories.find(s=>s.id===id) || mk.videos.find(s=>s.id===id);
const aviso = (t,tipo) => showToast(t,tipo);

/* ---------- carga ---------- */
async function carregar(){
  const carga=++mk.carga;
  const de=iso(mk.inicio), ate=iso(soma(mk.inicio,diasNoPeriodo()-1));
  const [semana,videos,contas] = await Promise.all([
    SB.from('karia_stories').select('*').gte('data',de).lte('data',ate).order('data').order('horario').order('canal').order('ordem'),
    SB.from('karia_stories').select('*').eq('formato','video').is('midia_path',null).in('status',['rascunho','aprovado']).gte('data',iso(new Date())).order('data').order('ordem').limit(60),
    SB.from('karia_ig_contas').select('canal,usuario,ligado').order('canal',{ascending:false})
  ]);
  if(carga!==mk.carga) return;
  if(semana.error){ el('mk-corpo').innerHTML='<div class="mk-vazio">Não foi possível carregar os stories. Tente de novo.</div>'; return; }
  mk.stories=semana.data||[]; mk.videos=videos.data||[]; mk.contas=contas.data||[];
  pintar();
}
function ouvir(){
  if(mk.canalRt) return;
  mk.canalRt=SB.channel('mk-stories').on('postgres_changes',{event:'*',schema:'public',table:'karia_stories'},()=>{
    clearTimeout(mk.espera);
    mk.espera=setTimeout(()=>{ if(_curMod==='marketing' && !mk.ocupado) carregar(); },800);
  }).subscribe();
}

/* ---------- publicação automática ---------- */
const ligado = canal => mk.contas.some(c=>c.canal===canal && c.ligado);
/* mesma regra do mkt-publicar: perfil ligado, sem figurinha */
const saiSozinho = s => ligado(s.canal) && !s.figurinha;
function pintarContas(){
  if(!mk.contas.length) return '';
  return `<div class="mk-contas"><strong>Publicação automática</strong>${mk.contas.map(c=>`<span>
    ${CANAIS[c.canal]}${c.usuario?` <small>@${escH(c.usuario)}</small>`:''}
    ${c.usuario?`<button type="button" class="btn${c.ligado?' btn-primary':''}" data-acao="ligar" data-id="${c.canal}" aria-pressed="${c.ligado}">${c.ligado?'Ligada':'Desligada'}</button>`
      :'<small>Instagram ainda não conectado</small>'}</span>`).join('')}</div>`;
}
async function ligarConta(canal){
  const c=mk.contas.find(x=>x.canal===canal);
  if(!c) return;
  const pergunta=c.ligado
    ? `Desligar a publicação automática de ${CANAIS[canal]}? Os próximos stories voltam a chegar no Telegram para você postar.`
    : `Ligar a publicação automática de ${CANAIS[canal]} (@${c.usuario})? Os stories aprovados e sem figurinha passam a sair sozinhos no horário.`;
  if(!confirm(pergunta)) return;
  const {error}=await SB.from('karia_ig_contas').update({ligado:!c.ligado,updated_at:new Date().toISOString()}).eq('canal',canal);
  if(error) throw error;
  await carregar();
}

/* ---------- tela ---------- */
function chips(s){
  return `<span class="mk-chip mk-${s.canal}">${CANAIS[s.canal]}</span>
    <span class="mk-chip">${FORMATOS[s.formato]}</span>
    ${s.figurinha?`<span class="mk-chip mk-fig">${FIGURINHAS[s.figurinha]}</span>`:''}`;
}
function falta(s){
  if(s.status!=='rascunho' && s.status!=='aprovado') return '';
  if(s.formato==='video' && !s.midia_path) return 'Falta gravar';
  if(s.formato==='foto' && !s.midia_path && s.status==='rascunho') return 'Sem foto';
  return '';
}
function linha(s){
  const f=falta(s);
  return `<button type="button" class="mk-item mk-st-${s.status}${mk.destaque===s.data&&s.status==='rascunho'?' mk-destaque':''}" data-acao="abrir" data-id="${s.id}">
    <span class="mk-hora">${hhmm(s.horario)}</span>
    <span class="mk-info">
      <span class="mk-chips">${chips(s)}</span>
      <span class="mk-texto">${escH(s.texto||s.producao||'(sem texto)')}</span>
    </span>
    <span class="mk-lado"><span class="mk-status">${STATUS[s.status]}</span>${s.status==='aprovado'&&s.erro?'<span class="mk-falta">Poste à mão</span>':s.status==='aprovado'&&saiSozinho(s)?'<small>Sai sozinho</small>':''}${f?`<span class="mk-falta">${f}</span>`:''}</span>
  </button>`;
}
function pintarSemana(){
  const lista=mk.stories.filter(s=>!mk.canal||s.canal===mk.canal);
  const hoje=iso(new Date());
  let html='';
  for(let i=0;i<diasNoPeriodo();i++){
    const d=soma(mk.inicio,i), dia=iso(d), itens=lista.filter(s=>s.data===dia);
    if(!itens.length && mk.modo==='semana' && (d.getDay()===0||d.getDay()===6)) continue;
    if(!itens.length && mk.modo==='mes') continue;
    const pend=itens.filter(s=>s.status==='rascunho').length;
    html+=`<section class="mk-dia${dia===hoje?' mk-hoje':''}">
      <header><div><strong>${DIAS[d.getDay()]}, ${br(dia)}</strong>${dia===hoje?' <em>hoje</em>':''}
        <small>${escH([...new Set(itens.map(s=>s.tema).filter(Boolean))].join(' · '))}</small></div>
        <div class="mk-botoes">${itens.length?`<button type="button" class="btn" data-acao="artes" data-dia="${dia}">👁 Ver artes</button>`:''}
        ${pend?`<button type="button" class="btn btn-primary" data-acao="aprovar-dia" data-dia="${dia}">Aprovar o dia (${pend})</button>`:''}</div></header>
      ${itens.length?itens.map(linha).join(''):'<div class="mk-vazio">Nada neste dia.</div>'}
    </section>`;
  }
  if(!html) html='<div class="mk-vazio">Nenhum story neste período.</div>';
  const semKaria=mk.modo==='semana' && !mk.stories.some(s=>s.canal==='karia') && iso(soma(mk.inicio,4))>=hoje;
  const semFoto=lista.some(s=>s.formato==='foto' && s.status==='rascunho' && !s.midia_path && s.data>=hoje);
  return (semFoto?'<div class="mk-aviso">Há stories esperando foto.<button type="button" class="btn btn-primary" data-acao="preencher">✨ Preencher com o acervo</button></div>':'')+(semKaria?`<div class="mk-aviso">Esta semana ainda não tem os stories da KARIA Gestão.
    <button type="button" class="btn btn-primary" data-acao="gerar">Gerar a partir do roteiro semanal</button></div>`:'')+html;
}
function pintarGravar(){
  const lista=mk.videos.filter(s=>!mk.canal||s.canal===mk.canal);
  if(!lista.length) return '<div class="mk-vazio">Nenhum vídeo pendente de gravação. 🎉</div>';
  return `<div class="mk-aviso">Grave na vertical, em 1080p (não em 4K), com até 60 segundos. As falas são um guia, não precisam ser decoradas.</div>`+
    lista.map(s=>`<article class="mk-gravar">
      <div class="mk-chips"><strong>${br(s.data)}</strong>${chips(s)}</div>
      <small>${escH(s.tema||'')}</small>
      <p>${escH(s.texto)}</p>
      ${s.producao?`<small>${escH(s.producao)}</small>`:''}
      <button type="button" class="btn btn-primary" data-acao="abrir" data-id="${s.id}">Anexar vídeo</button>
    </article>`).join('');
}
/* as abas ficam em 4 grupos por "para quem é"; só as divisões do grupo atual aparecem */
const GRUPOS={redes:['semana','gravar','acervo','kagrupo'],prospeccao:['prospeccao'],relacionamento:['emails','lista','nutricao'],resultados:['metricas','kasite']};
const grupoDe=aba=>Object.keys(GRUPOS).find(g=>GRUPOS[g].includes(aba))||'redes';
const ultimaDoGrupo={};
function marcarAbas(){
  const g=grupoDe(mk.aba); ultimaDoGrupo[g]=mk.aba;
  document.querySelectorAll('#mod-marketing button[data-grupo]').forEach(b=>b.classList.toggle('active',b.dataset.grupo===g));
  document.querySelectorAll('#mod-marketing button[data-aba]').forEach(b=>{ b.classList.toggle('active',b.dataset.aba===mk.aba); b.style.display=grupoDe(b.dataset.aba)===g?'':'none'; });
}
function pintar(){
  el('mk-periodo').textContent=rotuloPeriodo();
  el('mk-modo').value=mk.modo;
  el('mk-nav').style.visibility=mk.aba==='semana'?'visible':'hidden';
  el('mk-qt-gravar').textContent=mk.videos.length||'';
  marcarAbas();
  const emails=mk.aba==='emails';
  const semStory=emails||mk.aba==='metricas'||mk.aba==='nutricao'||mk.aba==='kasite'||mk.aba==='kagrupo'||mk.aba==='lista'||mk.aba==='prospeccao';
  el('mk-filtro').style.display=semStory?'none':'';
  document.querySelector('#mod-marketing [data-acao="novo"]').style.display=semStory?'none':'';
  if(emails) return window.mkEmails.mostrar(el('mk-corpo'));
  if(mk.aba==='lista') return window.mkLista.mostrar(el('mk-corpo'));
  if(mk.aba==='prospeccao') return window.mkProspeccao.mostrar(el('mk-corpo'));
  if(mk.aba==='nutricao') return window.mkNutricao.mostrar(el('mk-corpo'));
  if(mk.aba==='kasite') return window.mkKaSite.mostrar(el('mk-corpo'));
  if(mk.aba==='kagrupo') return window.mkKaGrupo.mostrar(el('mk-corpo'));
  el('mk-corpo').dataset.aba=mk.aba;
  el('mk-corpo').innerHTML=mk.aba==='semana'?pintarContas()+pintarSemana():mk.aba==='acervo'?pintarAcervo():mk.aba==='metricas'?mk.metricas||'<div class="mk-vazio">Carregando…</div>':pintarGravar();
  const alvo=mk.rolar && el('mk-corpo').querySelector('.mk-destaque');
  if(alvo){ mk.rolar=false; alvo.scrollIntoView({block:'center'}); }
}

/* ---------- arquivos ---------- */
async function urlDe(caminho,baixar){
  const {data,error}=await SB.storage.from(BUCKET).createSignedUrl(caminho,3600,baixar?{download:baixar}:undefined);
  if(error) throw error;
  return data.signedUrl;
}
async function enviarArquivo(caminho,blob,tipo){
  const {error}=await SB.storage.from(BUCKET).upload(caminho,blob,{contentType:tipo,upsert:true});
  if(error) throw error;
}
const apagarArquivos = lista => { const c=lista.filter(Boolean); return c.length?SB.storage.from(BUCKET).remove(c):null; };
async function lerImagem(blob){
  try{ return await createImageBitmap(blob,{imageOrientation:'from-image'}); }
  catch(e){ throw new Error('Não consegui abrir esta imagem. Envie em JPG ou PNG.'); }
}
const paraJpeg = canvas => new Promise((ok,erro)=>canvas.toBlob(b=>b?ok(b):erro(new Error('Falha ao gerar a imagem')),'image/jpeg',0.92));
function duracao(arquivo){
  return new Promise(ok=>{
    const v=document.createElement('video'), url=URL.createObjectURL(arquivo);
    const fim=n=>{ URL.revokeObjectURL(url); ok(n); };
    v.preload='metadata'; v.onloadedmetadata=()=>fim(v.duration); v.onerror=()=>fim(0); v.src=url;
  });
}
/* foto vira JPEG com no máximo 2160 px; vídeo confere tamanho e duração */
async function prepararMidia(arquivo){
  if(arquivo.type.startsWith('video/')){
    if(!['video/mp4','video/quicktime'].includes(arquivo.type)) throw new Error('Envie o vídeo em MP4 ou MOV.');
    if(arquivo.size>MAX_BYTES) throw new Error('Vídeo com mais de 50 MB. Grave em 1080p ou corte um trecho.');
    if(await duracao(arquivo)>61) throw new Error('Story aceita até 60 segundos.');
    return {blob:arquivo,tipo:arquivo.type,ext:arquivo.type==='video/mp4'?'mp4':'mov',video:true};
  }
  const img=await lerImagem(arquivo), k=Math.min(1,2160/Math.max(img.width,img.height));
  const c=document.createElement('canvas'); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return {blob:await paraJpeg(c),tipo:'image/jpeg',ext:'jpg',video:false};
}

/* ---------- arte 1080x1920 ---------- */
const TEMAS = {
  karia:{fundo:['#0D1F2D','#16324A'],texto:'#F8F6F3',marca:'#B87333',nome:'KARIA GESTÃO'},
  comunidade:{fundo:['#F8F6F3','#EFE6DC'],texto:'#0D1F2D',marca:'#B87333',nome:'COMUNIDADE K'}
};
function quebrar(ctx,texto,largura){
  const linhas=[];
  String(texto).split('\n').forEach(par=>{
    let atual='';
    par.split(/\s+/).filter(Boolean).forEach(p=>{
      const tent=atual?atual+' '+p:p;
      if(atual && ctx.measureText(tent).width>largura){ linhas.push(atual); atual=p; }
      else atual=tent;
    });
    linhas.push(atual);
  });
  return linhas;
}
/* maior fonte em que o texto cabe na área */
function ajustar(ctx,texto,largura,altura,maximo){
  for(let t=maximo;t>=30;t-=2){
    ctx.font=`600 ${t}px Montserrat, sans-serif`;
    const linhas=quebrar(ctx,texto,largura);
    if(linhas.length*t*1.35<=altura && linhas.every(l=>ctx.measureText(l).width<=largura)) return {t,linhas};
  }
  ctx.font='600 30px Montserrat, sans-serif';
  return {t:30,linhas:quebrar(ctx,texto,largura)};
}
/* stories com "layout" são desenhados no servidor (mkt-bot/arte.ts), o único lugar do desenho novo */
async function arteDoServidor(s){
  const {data,error}=await SB.functions.invoke('mkt-bot',{body:{acao:'render',id:s.id,texto:s.texto||'',layout:s.layout||'',canal:s.canal,data:s.data}});
  if(error||!data?.jpeg) throw new Error((data&&data.erro)||'Não consegui montar a arte. Tente de novo.');
  const bin=atob(data.jpeg), u=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  return new Blob([u],{type:'image/jpeg'});
}
async function desenharArte(s,foto){
  if(s.layout && s.id) return arteDoServidor(s);
  await Promise.all([document.fonts.load('600 60px Montserrat'),document.fonts.load('700 34px Montserrat')]).catch(()=>{});
  const W=1080,H=1920,c=document.createElement('canvas'); c.width=W; c.height=H;
  const x=c.getContext('2d'), tema=TEMAS[s.canal];
  x.textAlign='center'; x.textBaseline='middle';
  const texto=(s.texto||'').trim();
  if(foto){
    const k=Math.max(W/foto.width,H/foto.height), w=foto.width*k, h=foto.height*k;
    x.drawImage(foto,(W-w)/2,(H-h)/2,w,h);
    if(texto){
      /* com figurinha o texto sobe, para sobrar espaço embaixo */
      const {t,linhas}=ajustar(x,texto,840,520,56), alt=linhas.length*t*1.35;
      const topo=(s.figurinha?900:1560)-alt;
      x.fillStyle='rgba(13,31,45,.78)'; x.beginPath(); x.roundRect(70,topo-50,940,alt+100,36); x.fill();
      x.fillStyle='#F8F6F3';
      linhas.forEach((l,i)=>x.fillText(l,W/2,topo+t*.68+i*t*1.35));
    }
  }else{
    const g=x.createLinearGradient(0,0,W,H); g.addColorStop(0,tema.fundo[0]); g.addColorStop(1,tema.fundo[1]);
    x.fillStyle=g; x.fillRect(0,0,W,H);
    x.fillStyle=tema.marca; x.font='700 34px Montserrat, sans-serif'; x.fillText(tema.nome,W/2,290);
    x.fillRect(W/2-60,335,120,6);
    const area=s.figurinha?640:1100, centro=s.figurinha?740:960;
    const {t,linhas}=ajustar(x,texto,880,area,78);
    x.fillStyle=tema.texto;
    linhas.forEach((l,i)=>x.fillText(l,W/2,centro-(linhas.length*t*1.35)/2+t*.68+i*t*1.35));
  }
  return paraJpeg(c);
}

/* ---------- ações ---------- */
async function gravarStory(id,campos){
  const {data,error}=await SB.from('karia_stories').update({...campos,updated_at:new Date().toISOString()}).eq('id',id).select().single();
  if(error) throw error;
  return data;
}
/* devolve '' se aprovou, ou o motivo de não ter aprovado */
async function aprovar(s,perguntar){
  if(s.formato==='video' && !s.midia_path) return 'falta o vídeo';
  if(s.formato!=='video' && !s.midia_path){
    if(!(s.texto||'').trim()) return 'falta o texto ou a foto';
    if(s.formato==='foto' && !(perguntar && confirm('Este story está sem foto. Aprovar como card, só com o texto?'))) return 'falta a foto';
  }
  let arte=null;
  if(s.formato!=='video'){
    let foto=null;
    if(s.midia_path){
      const {data,error}=await SB.storage.from(BUCKET).download(s.midia_path);
      if(error) throw error;
      foto=await lerImagem(data);
    }
    arte=`${s.id}/arte-${Date.now()}.jpg`;
    await enviarArquivo(arte,await desenharArte(s,foto),'image/jpeg');
  }
  await gravarStory(s.id,{status:'aprovado',arte_path:arte,aviso_em:null});
  await apagarArquivos([s.arte_path]);
  return '';
}
async function aprovarDia(dia){
  const lista=mk.stories.filter(s=>s.data===dia && s.status==='rascunho' && (!mk.canal||s.canal===mk.canal));
  let ok=0; const pulados=[];
  for(const s of lista){
    const motivo=await aprovar(s,false);
    if(motivo) pulados.push(hhmm(s.horario)+' '+motivo); else ok++;
  }
  await carregar();
  aviso(`${ok} aprovado${ok===1?'':'s'}${pulados.length?`, ${pulados.length} esperando foto, vídeo ou texto`:''}.`, ok?'ok':'err');
}
async function gerarSemana(){
  const {data,error}=await SB.from('karia_stories_modelo').select('*').eq('canal','karia').order('dia_semana').order('ordem');
  if(error) throw error;
  const hoje=iso(new Date());
  const novos=(data||[]).map(({id,dia_semana,...m})=>({...m,data:iso(soma(mk.inicio,dia_semana-1))})).filter(s=>s.data>=hoje);
  if(!novos.length) return aviso('Não há dias futuros do roteiro nesta semana.','err');
  const r=await SB.from('karia_stories').insert(novos);
  if(r.error) throw r.error;
  await carregar();
  aviso(novos.length+' stories da KARIA criados. Ajuste os textos e aprove.');
}

/* ---------- acervo ---------- */
const ASSUNTOS=['retrato','notebook','mesa','café','caderno','agenda','livro','reunião','evento','equipe','natal'];
const PISTAS={'café':/caf[eé]/,caderno:/caderno|anota|bloco|estud/,agenda:/agenda|calend[aá]rio|checklist|lista de tarefas/,mesa:/mesa|ambiente/,
  notebook:/notebook|computador|an[aá]lise/,livro:/livro/,retrato:/nathalya|institucional/,'reunião':/reuni[aã]o|conversa|aula/,natal:/natal/};
/* o que a orientação de produção pede; cena real, telas, modelos, convidadas e reposts não saem do acervo.
   Sem assunto definido ("Foto + frase"), vale uma foto de ambiente. */
function assuntosDe(s){
  const t=String(s.producao||'').toLowerCase().replace(/sem necessidade de mostrar nathalya/,'');
  if(/expert|convidada|tela|área de membros|repost|bastidor|cena real|modelo|credenciais|autorizad/.test(t)) return [];
  const achou=Object.keys(PISTAS).filter(a=>PISTAS[a].test(t));
  if(achou.includes('natal')) return ['natal'];
  return achou.length?achou:['mesa','café','caderno','livro'];
}
async function carregarAcervo(){
  const [a,u]=await Promise.all([
    SB.from('karia_acervo').select('*').order('created_at'),
    SB.from('karia_stories').select('acervo_id,data')
  ]);
  if(a.error) throw a.error;
  mk.acervo=a.data||[];
  mk.usos={};
  (u.data||[]).forEach(x=>{ if(x.acervo_id) mk.usos[x.acervo_id]=(mk.usos[x.acervo_id]||0)+1; });
  const faltam=mk.acervo.filter(f=>!mk.urls[f.path]).map(f=>f.path);
  if(faltam.length){
    const {data}=await SB.storage.from(BUCKET).createSignedUrls(faltam,3600);
    (data||[]).forEach(x=>{ if(x.signedUrl) mk.urls[x.path]=x.signedUrl; });
  }
}
const miniatura = f => `<img src="${escH(mk.urls[f.path]||'')}" alt="${escH(f.descricao||'Foto do acervo')}" loading="lazy">`;
function pintarAcervo(){
  const topo=`<div class="mk-aviso">Só as fotos aprovadas entram nos stories.
    <label class="btn btn-primary">+ Adicionar fotos<input type="file" id="mk-novas" accept="image/*" multiple hidden></label></div>`;
  if(!mk.acervo.length) return topo+'<div class="mk-vazio">Nenhuma foto ainda.</div>';
  return topo+`<div class="mk-galeria mk-acervo">${mk.acervo.map(f=>`<article class="${f.aprovado?'mk-ok':''}">
    ${miniatura(f)}
    <small>${escH(f.tags.join(', ')||'sem assunto')}${mk.usos[f.id]?` · usada ${mk.usos[f.id]}x`:''}</small>
    ${f.aviso?`<small class="mk-falta">${escH(f.aviso)}</small>`:''}
    <div><button type="button" class="btn${f.aprovado?'':' btn-primary'}" data-acao="foto-aprovar" data-id="${f.id}">${f.aprovado?'Aprovada ✓':'Aprovar'}</button>
    <button type="button" class="btn" data-acao="foto-assuntos" data-id="${f.id}" aria-label="Editar assuntos">✏️</button>
    <button type="button" class="btn" data-acao="foto-excluir" data-id="${f.id}" aria-label="Excluir">🗑️</button></div>
  </article>`).join('')}</div>`;
}
async function adicionarFotos(arquivos){
  let n=0;
  for(const arquivo of arquivos){
    const m=await prepararMidia(arquivo);
    if(m.video) continue;
    const path=`acervo/${crypto.randomUUID()}.jpg`;
    await enviarArquivo(path,m.blob,m.tipo);
    const {error}=await SB.from('karia_acervo').insert({path,aprovado:true,tags:[]});
    if(error) throw error;
    n++;
  }
  await carregarAcervo(); pintar();
  aviso(`${n} foto${n===1?'':'s'} no acervo. Marque os assuntos no ✏️.`);
}
async function acaoFoto(acao,id){
  const f=mk.acervo.find(x=>x.id===id);
  if(!f) return;
  let r;
  if(acao==='foto-aprovar') r=await SB.from('karia_acervo').update({aprovado:!f.aprovado}).eq('id',id);
  else if(acao==='foto-assuntos'){
    const t=prompt('Assuntos desta foto, separados por vírgula.\nSugestões: '+ASSUNTOS.join(', '),f.tags.join(', '));
    if(t===null) return;
    r=await SB.from('karia_acervo').update({tags:t.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)}).eq('id',id);
  }else{
    if(!confirm('Excluir esta foto do acervo? Os stories que já usam uma cópia dela não mudam.')) return;
    r=await SB.from('karia_acervo').delete().eq('id',id);
    if(!r.error) await apagarArquivos([f.path]);
  }
  if(r.error) throw r.error;
  await carregarAcervo(); pintar();
}
/* o story guarda uma cópia: excluir ou limpar o story não mexe no acervo */
async function usarDoAcervo(s,f){
  const caminho=`${s.id}/midia-${Date.now()}.jpg`;
  const {error}=await SB.storage.from(BUCKET).copy(f.path,caminho);
  if(error) throw error;
  const atual=await gravarStory(s.id,{midia_path:caminho,acervo_id:f.id,arte_path:null,aviso_em:null,status:'rascunho'});
  await apagarArquivos([s.midia_path,s.arte_path]);
  mk.usos[f.id]=(mk.usos[f.id]||0)+1;
  return atual;
}
async function preencherFotos(){
  await carregarAcervo();
  const hoje=iso(new Date());
  /* preenche tudo daqui para a frente, não só a semana na tela */
  let busca=SB.from('karia_stories').select('*').eq('formato','foto').eq('status','rascunho').is('midia_path',null).gte('data',hoje);
  if(mk.canal) busca=busca.eq('canal',mk.canal);
  const {data:lista,error}=await busca.order('data').order('ordem');
  if(error) throw error;
  const aprovadas=mk.acervo.filter(f=>f.aprovado);
  let n=0; const faltam=new Set();
  for(const s of lista){
    const quer=assuntosDe(s);
    const nota=f=>f.tags.filter(t=>quer.includes(t)).length;
    const melhor=aprovadas.filter(nota).sort((a,b)=>(mk.usos[a.id]||0)-(mk.usos[b.id]||0) || nota(b)-nota(a))[0];
    if(!melhor){ quer.forEach(a=>faltam.add(a)); continue; }
    await usarDoAcervo(s,melhor); n++;
  }
  await carregar();
  const semFoto=lista.length-n;
  aviso(!lista.length?'Nenhum story está esperando foto.'
    :`${n} preenchido${n===1?'':'s'}${semFoto?`, ${semFoto} que precisam de uma foto sua${faltam.size?` (faltam: ${[...faltam].join(', ')})`:''}`:''}. Confira em Ver artes.`, n?'ok':'err');
}
async function mostrarEscolha(){
  await carregarAcervo();
  const lista=mk.acervo.filter(f=>f.aprovado);
  el('mk-escolha').innerHTML=lista.length
    ? `<div class="mk-galeria">${lista.map(f=>`<button type="button" data-acao="usar-foto" data-id="${f.id}">${miniatura(f)}</button>`).join('')}</div>`
    : '<div class="mk-vazio">Nenhuma foto aprovada. Aprove na aba Acervo.</div>';
}

/* ---------- prévia ---------- */
const fotos=new Map(); /* imagens já abertas, para a prévia não baixar de novo */
async function fotoDe(origem){
  if(!fotos.has(origem)){
    let blob=origem;
    if(typeof origem==='string'){
      const {data,error}=await SB.storage.from(BUCKET).download(origem);
      if(error) throw error;
      blob=data;
    }
    fotos.set(origem,await lerImagem(blob));
  }
  return fotos.get(origem);
}
/* devolve o elemento que mostra como o story vai ficar */
async function montarPrevia(s,arquivo){
  const ehVideo=arquivo?arquivo.type.startsWith('video/'):/\.(mp4|mov)$/.test(s.midia_path||'');
  if(s.formato==='video'||ehVideo){
    if(ehVideo){
      const v=document.createElement('video'); v.controls=true; v.playsInline=true; v.className='mk-previa';
      v.src=arquivo?URL.createObjectURL(arquivo):await urlDe(s.midia_path);
      return v;
    }
    const d=document.createElement('div'); d.className='mk-previa mk-semvideo'; d.textContent='🎥 A prévia aparece quando você anexar o vídeo.';
    return d;
  }
  const origem=arquivo||s.midia_path;
  const blob=await desenharArte(s,origem?await fotoDe(origem):null);
  const img=document.createElement('img'); img.className='mk-previa'; img.alt='Prévia do story'; img.src=URL.createObjectURL(blob);
  return img;
}
let vez=0, adiado=null;
async function atualizarPrevia(){
  const s=mk.aberto, minha=++vez;
  if(!s || !el('mk-f-texto')) return;
  const dados={canal:el('mk-f-canal').value,formato:el('mk-f-formato').value,figurinha:el('mk-f-figurinha').value,
    texto:el('mk-f-texto').value,midia_path:s.midia_path,id:s.id,layout:s.layout,data:s.data};
  /* foto nova ainda não salva: o servidor não a conhece, então mostra o desenho simples */
  dados.layout=el('mk-f-layout').value||null;
  /* foto nova ainda não salva: o servidor não a conhece, então mostra o desenho simples até salvar */
  if(el('mk-f-arquivo').files[0]) dados.layout=null;
  try{
    const no=await montarPrevia(dados,el('mk-f-arquivo').files[0]);
    if(minha!==vez || !el('mk-previa')) return;
    const notas=[];
    if(dados.figurinha) notas.push(`A figurinha (${FIGURINHAS[dados.figurinha]}) você coloca no Instagram, no espaço livre.`);
    if(dados.formato==='foto' && !dados.midia_path && !el('mk-f-arquivo').files[0]) notas.push('Sem foto, sai assim, como card.');
    const p=document.createElement('small'); p.textContent=notas.join(' ');
    el('mk-previa').replaceChildren(no,p);
  }catch(e){
    console.warn('[MARKETING] prévia indisponível',e);
    if(minha===vez && el('mk-previa')) el('mk-previa').textContent=e.message||'Prévia indisponível.';
  }
}
const pedirPrevia=()=>{ clearTimeout(adiado); adiado=setTimeout(atualizarPrevia,350); };

async function verArtes(dia){
  const lista=mk.stories.filter(s=>s.data===dia && s.status!=='pulado' && (!mk.canal||s.canal===mk.canal));
  const marca={dia}; mk.aberto=marca;
  el('mk-modal-corpo').innerHTML=`<div class="modal-title"><span>Artes de ${br(dia)}</span><button type="button" class="mk-x" data-acao="fechar" aria-label="Fechar">×</button></div>
    <small>Toque numa arte para editar.</small>
    <div class="mk-galeria">${lista.map(s=>`<button type="button" data-acao="abrir" data-id="${s.id}"><span class="mk-quadro">Montando…</span><span>${hhmm(s.horario)} · ${CANAIS[s.canal]}<br>${STATUS[s.status]}</span></button>`).join('')}</div>`;
  el('mk-modal').classList.add('open');
  const quadros=el('mk-modal-corpo').querySelectorAll('.mk-quadro');
  for(let i=0;i<lista.length;i++){
    let no;
    try{ no=await montarPrevia(lista[i]); no.controls=false; }
    catch(e){ no=document.createTextNode('Prévia indisponível'); }
    if(mk.aberto!==marca) return;
    quadros[i].replaceChildren(no);
  }
}

/* ---------- editor ---------- */
const opcoes = (mapa,valor,vazio) => (vazio?`<option value="">${vazio}</option>`:'')+
  Object.entries(mapa).map(([k,v])=>`<option value="${k}"${k===valor?' selected':''}>${v}</option>`).join('');

async function abrir(id){
  const s=id?acha(id):{canal:mk.canal||'karia',data:iso(new Date()),horario:'12:00',formato:'card',texto:'',status:'rascunho'};
  if(!s) return;
  mk.aberto=s;
  const novo=!s.id, aprovado=s.status==='aprovado';
  el('mk-modal-corpo').innerHTML=`
    <div class="modal-title"><span>${novo?'Novo story':escH(s.tema||'Story')}</span><button type="button" class="mk-x" data-acao="fechar" aria-label="Fechar">×</button></div>
    ${s.nota?`<div class="mk-aviso">Nota do planejamento: ${escH(s.nota)}</div>`:''}
    ${aprovado&&s.erro?`<div class="mk-aviso">${escH(s.erro)}</div>`:''}
    <div class="mk-editor"><div class="mk-form">
      <label>Perfil<select class="form-control" id="mk-f-canal">${opcoes(CANAIS,s.canal)}</select></label>
      <label>Data<input class="form-control" type="date" id="mk-f-data" value="${s.data}"></label>
      <label>Horário<input class="form-control" type="time" id="mk-f-horario" value="${hhmm(s.horario)}"></label>
      <label>Formato<select class="form-control" id="mk-f-formato">${opcoes(FORMATOS,s.formato)}</select></label>
      <label>Desenho da arte<select class="form-control" id="mk-f-layout"></select></label>
      <label>Figurinha<select class="form-control" id="mk-f-figurinha">${opcoes(FIGURINHAS,s.figurinha,'Nenhuma')}</select></label>
      <label>Texto da figurinha<input class="form-control" id="mk-f-figtexto" value="${escH(s.figurinha_texto||'')}" placeholder="Opções da enquete ou nome do link"></label>
      <label class="mk-largo">Texto do story (no vídeo, é o guia da fala)<textarea class="form-control" rows="4" id="mk-f-texto">${escH(s.texto||'')}</textarea></label>
      <label class="mk-largo">Orientação de produção<textarea class="form-control" rows="2" id="mk-f-producao">${escH(s.producao||'')}</textarea></label>
      <label class="mk-largo">Foto ou vídeo<input class="form-control" type="file" id="mk-f-arquivo" accept="image/*,video/mp4,video/quicktime"></label>
      ${!novo?'<div class="mk-largo"><button type="button" class="btn" data-acao="escolher">🗂️ Escolher do acervo</button><div id="mk-escolha"></div></div>':''}
    </div>
    <div id="mk-previa">Montando a prévia…</div></div>
    <div class="mk-acoes">
      <button type="button" class="btn btn-primary" data-acao="salvar">Salvar</button>
      ${!novo&&!aprovado?'<button type="button" class="btn btn-primary" data-acao="aprovar">Salvar e aprovar</button>':''}
      ${aprovado?'<button type="button" class="btn" data-acao="desfazer">Desfazer aprovação</button>':''}
      ${!novo&&s.status!=='publicado'?'<button type="button" class="btn" data-acao="publicado">Marcar como publicado</button>':''}
      ${!novo&&s.status!=='pulado'?'<button type="button" class="btn" data-acao="pular">Pular</button>':''}
      ${(s.arte_path||s.midia_path)?'<button type="button" class="btn" data-acao="baixar">Baixar arquivo</button>':''}
      ${s.texto?'<button type="button" class="btn" data-acao="copiar">Copiar texto</button>':''}
      ${!novo?'<button type="button" class="btn mk-perigo" data-acao="excluir">Excluir</button>':''}
    </div>`;
  el('mk-modal').classList.add('open');
  preencherDesenhos(s.layout||'');
  atualizarPrevia();
}
/* lista os desenhos de arte do perfil escolhido; ao trocar de perfil, mantém o desenho se existir nele */
function preencherDesenhos(atual){
  const sel=el('mk-f-layout'); if(!sel) return;
  const canal=el('mk-f-canal').value;
  const lista=DESENHOS_POR_CANAL[canal]||[''];
  sel.innerHTML=lista.map(k=>`<option value="${k}">${DESENHOS[k]||k}</option>`).join('');
  sel.value=lista.includes(atual)?atual:'';
}
function fechar(){ el('mk-modal').classList.remove('open'); mk.aberto=null; }

async function salvar(){
  const s=mk.aberto;
  const v=id=>el('mk-f-'+id).value.trim();
  const campos={canal:v('canal'),data:v('data'),horario:v('horario')||'12:00',formato:v('formato'),
    figurinha:v('figurinha')||null,figurinha_texto:v('figtexto')||null,texto:v('texto'),producao:v('producao')||null,layout:v('layout')||null};
  if(!campos.data) throw new Error('Informe a data.');
  const arquivo=el('mk-f-arquivo').files[0];
  const midia=arquivo?await prepararMidia(arquivo):null;
  if(midia) campos.formato=midia.video?'video':(campos.formato==='video'?'foto':campos.formato);

  let atual=s;
  if(!s.id){
    const {data,error}=await SB.from('karia_stories').insert({...campos,ordem:9}).select().single();
    if(error) throw error;
    atual=data; mk.aberto=data;
  }else{
    const mudouConteudo=!!midia || ['canal','formato','texto','figurinha','layout'].some(k=>(campos[k]||'')!==(s[k]||''));
    const mudouHora=campos.data!==s.data || campos.horario.slice(0,5)!==hhmm(s.horario);
    if(mudouConteudo){ campos.arte_path=null; if(s.status==='aprovado') campos.status='rascunho'; }
    if(mudouConteudo||mudouHora) campos.aviso_em=null;
    atual=await gravarStory(s.id,campos);
    if(mudouConteudo) await apagarArquivos([s.arte_path]);
  }
  if(midia){
    const caminho=`${atual.id}/midia-${Date.now()}.${midia.ext}`;
    await enviarArquivo(caminho,midia.blob,midia.tipo);
    const antigo=atual.midia_path;
    atual=await gravarStory(atual.id,{midia_path:caminho,acervo_id:null});
    await apagarArquivos([antigo]);
  }
  mk.aberto=atual;
  return atual;
}

async function acaoEditor(acao){
  const s=mk.aberto;
  if(acao==='salvar'){ await salvar(); aviso('Story salvo.'); }
  else if(acao==='aprovar'){
    const atual=await salvar();
    const motivo=await aprovar(atual,true);
    if(motivo) throw new Error('Salvo, mas não aprovado: '+motivo+'.');
    aviso(saiSozinho(atual)?'Aprovado. Sai sozinho no horário marcado.':'Aprovado. O lembrete chega no Telegram no horário.');
  }
  else if(acao==='desfazer'){ await gravarStory(s.id,{status:'rascunho',aviso_em:null}); aviso('Voltou para aprovação.'); }
  else if(acao==='publicado'){ await gravarStory(s.id,{status:'publicado',publicado_em:new Date().toISOString()}); aviso('Marcado como publicado.'); }
  else if(acao==='pular'){ await gravarStory(s.id,{status:'pulado'}); aviso('Story pulado.'); }
  else if(acao==='excluir'){
    if(!confirm('Excluir este story e os arquivos dele? Não dá para desfazer.')) return;
    const {error}=await SB.from('karia_stories').delete().eq('id',s.id);
    if(error) throw error;
    await apagarArquivos([s.midia_path,s.arte_path]);
    aviso('Story excluído.');
  }
  fechar();
  await carregar();
}

async function clique(e){
  const b=e.target.closest('[data-acao],button[data-aba],button[data-grupo]');
  if(!b || mk.ocupado) return;
  if(b.dataset.aba||b.dataset.grupo){
    const g=b.dataset.grupo;
    mk.aba=g?(ultimaDoGrupo[g]||GRUPOS[g][0]):b.dataset.aba;
    try{ localStorage.setItem('kariaMkAba',mk.aba); }catch(err){}
    if(mk.aba==='acervo') await carregarAcervo().catch(()=>aviso('Não foi possível abrir o acervo.','err'));
    if(mk.aba==='metricas') mk.metricas=await window.mkMetricas().catch(()=>'<div class="mk-vazio">Não foi possível carregar as métricas.</div>');
    return pintar();
  }
  const acao=b.dataset.acao;
  if(acao==='fechar') return fechar();
  if(acao==='abrir') return abrir(b.dataset.id);
  if(acao==='novo') return abrir(null);
  if(acao==='artes') return verArtes(b.dataset.dia);
  if(acao==='periodo'){ const n=+b.dataset.n; mk.inicio=n?andar(n):inicioDe(new Date()); return carregar(); }
  if(acao==='copiar'){
    try{ await navigator.clipboard.writeText(mk.aberto.texto); aviso('Texto copiado.'); }catch(err){ aviso('Não consegui copiar.','err'); }
    return;
  }
  mk.ocupado=true; b.disabled=true; document.body.classList.add('mk-esperando');
  try{
    if(acao==='aprovar-dia') await aprovarDia(b.dataset.dia);
    else if(acao==='gerar') await gerarSemana();
    else if(acao==='ligar') await ligarConta(b.dataset.id);
    else if(acao==='preencher') await preencherFotos();
    else if(acao.startsWith('foto-')) await acaoFoto(acao,b.dataset.id);
    else if(acao==='escolher') await mostrarEscolha();
    else if(acao==='usar-foto'){
      const id=b.dataset.id, s=await salvar(); /* guarda o que foi digitado antes de trocar a foto */
      const atual=await usarDoAcervo(s.formato==='video'?await gravarStory(s.id,{formato:'foto'}):s,mk.acervo.find(f=>f.id===id));
      await carregar();
      mk.stories=mk.stories.map(x=>x.id===atual.id?atual:x);
      await abrir(atual.id);
    }
    else if(acao==='baixar'){
      const s=mk.aberto, caminho=s.arte_path||s.midia_path;
      const a=document.createElement('a');
      a.href=await urlDe(caminho,`story-${s.data}-${hhmm(s.horario).replace(':','h')}.${caminho.split('.').pop()}`);
      document.body.appendChild(a); a.click(); a.remove();
    }
    else await acaoEditor(acao);
  }catch(err){
    console.error('[MARKETING]',err);
    aviso(err.message||'Não foi possível concluir.','err');
  }finally{
    mk.ocupado=false; b.disabled=false; document.body.classList.remove('mk-esperando');
  }
}

/* chamado pelo Meu dia: abre a semana e destaca o que falta aprovar naquele dia */
window.mkIrDia=function(dia){
  mk.irDireto=true; mk.aba='semana'; mk.modo='semana'; mk.inicio=segunda(dataDe(dia)); mk.canal='';
  window.mkAbrir();
  el('mk-filtro').value='';
  mk.destaque=dia; mk.rolar=true;
};
window.mkIrEmail=async function(id){
  mk.irDireto=true; mk.aba='emails';
  window.mkAbrir();
  marcarAbas();
  await window.mkEmails.abrirPorId(id).catch(()=>aviso('Não foi possível abrir o e-mail.','err'));
};
window.mkAbrir=function(){
  mk.destaque=''; mk.rolar=false;
  const raiz=el('mod-marketing');
  const primeira=!raiz.dataset.pronto;
  if(!raiz.dataset.pronto){
    raiz.dataset.pronto='1';
    raiz.innerHTML=`
      <div class="mk-barra">
        <div class="mk-grupos">
          <button type="button" class="mk-grupo" data-grupo="redes">Redes</button>
          <button type="button" class="mk-grupo" data-grupo="prospeccao">Prospecção</button>
          <button type="button" class="mk-grupo" data-grupo="relacionamento">Relacionamento</button>
          <button type="button" class="mk-grupo" data-grupo="resultados">Resultados</button>
        </div>
        <div class="mk-abas">
          <button type="button" class="tab-btn" data-aba="semana">Stories</button>
          <button type="button" class="tab-btn" data-aba="gravar">Para gravar <span id="mk-qt-gravar" class="mk-qt"></span></button>
          <button type="button" class="tab-btn" data-aba="acervo">Acervo</button>
          <button type="button" class="tab-btn" data-aba="kagrupo">Comunidade</button>
          <button type="button" class="tab-btn" data-aba="prospeccao">Contatos</button>
          <button type="button" class="tab-btn" data-aba="emails">E-mails</button>
          <button type="button" class="tab-btn" data-aba="lista">Assinantes da news</button>
          <button type="button" class="tab-btn" data-aba="nutricao">Nutrição</button>
          <button type="button" class="tab-btn" data-aba="metricas">Métricas</button>
          <button type="button" class="tab-btn" data-aba="kasite">KA Site</button>
        </div>
        <div id="mk-nav" class="mk-navsemana">
          <select class="form-control mk-filtro" id="mk-modo" aria-label="Ver por">${opcoes({dia:'Por dia',semana:'Por semana',mes:'Por mês'},mk.modo)}</select>
          <button type="button" class="btn" data-acao="periodo" data-n="-1" aria-label="Anterior">‹</button>
          <button type="button" class="btn" data-acao="periodo" data-n="0">Hoje</button>
          <button type="button" class="btn" data-acao="periodo" data-n="1" aria-label="Próximo">›</button>
          <strong id="mk-periodo"></strong>
        </div>
        <select class="form-control mk-filtro" id="mk-filtro">${opcoes(CANAIS,'','Os dois perfis')}</select>
        <button type="button" class="btn btn-primary" data-acao="novo">+ Novo story</button>
      </div>
      <div id="mk-corpo"><div class="mk-vazio">Carregando…</div></div>
      <div class="modal-overlay" id="mk-modal"><div class="modal mk-modal" id="mk-modal-corpo"></div></div>`;
    raiz.addEventListener('click',clique);
    ['input','change'].forEach(t=>raiz.addEventListener(t,e=>{ if(e.target.id && e.target.id.startsWith('mk-f-')) pedirPrevia(); }));
    raiz.addEventListener('change',e=>{
      if(e.target.id==='mk-f-canal') preencherDesenhos(el('mk-f-layout')?el('mk-f-layout').value:'');
      if(e.target.id!=='mk-novas' || !e.target.files.length) return;
      adicionarFotos([...e.target.files]).catch(err=>aviso(err.message||'Não foi possível enviar.','err'));
    });
    el('mk-filtro').addEventListener('change',e=>{ mk.canal=e.target.value; pintar(); });
    el('mk-modo').addEventListener('change',e=>mudarModo(e.target.value));
    mk.inicio=inicioDe(new Date());
    /* ao atualizar a página, reabre a aba em que estava (menos quando veio de um atalho do Meu dia) */
    let guardada=null; try{ guardada=localStorage.getItem('kariaMkAba'); }catch(err){}
    if(guardada && !mk.irDireto && raiz.querySelector(`button[data-aba="${guardada}"]`)){
      mk.aba=guardada;
      if(guardada==='acervo') carregarAcervo().then(()=>{ if(mk.aba==='acervo') pintar(); },()=>{});
      if(guardada==='metricas') window.mkMetricas().then(h=>{ mk.metricas=h; if(mk.aba==='metricas') pintar(); },()=>{ mk.metricas='<div class="mk-vazio">Não foi possível carregar as métricas.</div>'; if(mk.aba==='metricas') pintar(); });
    }
  }
  ouvir();
  /* na primeira abertura, o dia mostrado é o próximo que tem story (hoje, se tiver) */
  (async()=>{
    if(primeira && !mk.irDireto && mk.modo==='dia'){
      try{
        const r=await SB.from('karia_stories').select('data').gte('data',iso(new Date())).neq('status','pulado').order('data').limit(1);
        if(r.data&&r.data[0]) mk.inicio=dataDe(r.data[0].data);
      }catch(err){}
    }
    carregar();
  })();
};
})();
