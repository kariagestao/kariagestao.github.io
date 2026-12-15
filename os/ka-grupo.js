/* ========= MARKETING — aba Comunidade: o que o grupo do WhatsApp conversa (DEV-021) ========= */
(function(){
'use strict';

/* A KA só lê o grupo em silêncio (ka-queue) e a função kc-grupo-temas classifica. Aqui a equipe vê temas, dúvidas e pautas.
   Lê kc_grupo_painel (só equipe) e a tabela kc_grupo_ideias. Nada é enviado ao grupo. */
const num = n => Number(n||0).toLocaleString('pt-BR');
const dm = t => String(t).slice(8,10)+'/'+String(t).slice(5,7);
const quando = t => new Date(t).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const FORMATOS = { newsletter:'Newsletter', material:'Material', aula:'Aula', post:'Post' };
const estado = { dias:30, alvo:null, timer:null };

function variacao(atual,antes){
  if(!antes) return atual?'novo':'';
  const p=Math.round((atual-antes)/antes*100);
  return (p>0?'+':'')+p+'%';
}
function numero(rotulo,valor,nota){
  return `<div class="mkm-numero"><small>${rotulo}</small><strong>${valor}</strong>${nota?`<small>${nota}</small>`:''}</div>`;
}
function status(p){
  if(!p.total) return {classe:'kas-parado',texto:'Ainda sem mensagens guardadas. A leitura começou em 15/12/2026; só entram mensagens novas.'};
  const d=p.parado_dias;
  if(d<=3) return {classe:'kas-ok',texto:`Lendo o grupo: última mensagem em ${quando(p.ultima)}.`};
  if(d<=10) return {classe:'kas-atencao',texto:`Grupo quieto há ${d} dias (última mensagem em ${quando(p.ultima)}).`};
  return {classe:'kas-parado',texto:`Sem mensagens há ${d} dias (última em ${quando(p.ultima)}). Se o grupo anda ativo, confira se a KA continua nele.`};
}
function grafico(serie){
  const max=Math.max(1,...serie.map(s=>s.n));
  return `<figure class="mkm-grafico">
    <figcaption>Mensagens por dia<small>pico: ${num(max===1&&!serie.some(s=>s.n)?0:max)}</small></figcaption>
    <div class="mkm-barras">${serie.map(s=>{
      const dica=`${dm(s.dia)}: ${s.n} mensagem${s.n===1?'':'s'}`;
      return `<span tabindex="0" data-dica="${dica}" aria-label="${dica}"><i style="height:${s.n>0?Math.max(3,s.n/max*100):0}%"></i></span>`;
    }).join('')}</div>
    <div class="mkm-eixo"><span>${dm(serie[0].dia)}</span><output></output><span>${dm(serie[serie.length-1].dia)}</span></div>
  </figure>`;
}
function tabela(titulo,cab,linhas){
  return linhas.length?`<div class="mkm-tabela"><h4>${titulo}</h4><div><table><thead><tr>${cab.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map(l=>`<tr>${l.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`:'';
}

/* pautas sugeridas toda segunda (só sugestões; nada é publicado sozinho) */
function ideias(lista){
  const novas=lista.filter(i=>i.status==='nova');
  return `<section class="mkm-bloco"><h3>Pautas sugeridas pelo grupo</h3>
    <small>Geradas toda segunda às 7h10 a partir das dúvidas dos últimos 30 dias. Precisa de pelo menos 5 dúvidas no período.</small>
    ${novas.length?novas.map(i=>`<div class="mkm-ideia" data-ideia="${escH(i.id)}">
      <h4>${escH(FORMATOS[i.formato]||i.formato)} · ${escH(i.titulo)}</h4>
      <p>${escH(i.porque||'')}</p>
      ${(i.duvidas||[]).length?`<details><summary>Dúvidas que motivaram</summary><ul>${i.duvidas.map(d=>`<li>${escH(d)}</li>`).join('')}</ul></details>`:''}
      <p class="mkm-acoes"><button type="button" class="btn" data-gi="usada">Já usei</button>
        <button type="button" class="btn" data-gi="descartada">Descartar</button></p></div>`).join('')
      :'<p class="mk-vazio">Nenhuma pauta nova. Elas aparecem quando o grupo reunir dúvidas suficientes.</p>'}
  </section>`;
}

function acoes(p){
  const lista=[];
  const temas=p.temas.filter(t=>!['Sem classificar','Conversa geral','Vagas e eventos'].includes(t.tema));
  const topo=temas[0];
  if(topo && topo.n>=3) lista.push(`<b>${escH(topo.tema)}</b> é o assunto mais conversado (${topo.n} mensagens${topo.duvidas?`, ${topo.duvidas} dúvida${topo.duvidas>1?'s':''}`:''}). Vale um item na newsletter ou um material.`);
  const cresce=temas.filter(t=>t.n>=3&&t.anterior>0&&t.n>t.anterior*1.5)[0];
  if(cresce) lista.push(`<b>${escH(cresce.tema)}</b> cresceu de ${cresce.anterior} para ${cresce.n} mensagens contra o período anterior.`);
  const duv=temas.filter(t=>t.duvidas>=2).sort((a,b)=>b.duvidas-a.duvidas)[0];
  if(duv) lista.push(`${duv.duvidas} dúvidas sobre <b>${escH(duv.tema)}</b>: confira as dúvidas abaixo e veja se já há material que responda.`);
  if(p.temas.some(t=>t.tema==='Sem classificar')) lista.push('Há mensagens ainda sem tema; a classificação roda de hora em hora.');
  return lista.length?`<ul class="kas-acoes">${lista.map(l=>`<li>${l}</li>`).join('')}</ul>`:'<p class="mk-vazio">Nenhuma sugestão por enquanto: faltam mensagens para mostrar um padrão.</p>';
}

function montar(p,lista){
  const st=status(p), per=p.periodo, ant=p.anterior;
  const classificadas=p.temas.filter(t=>t.tema!=='Sem classificar');
  const maxT=Math.max(1,...p.temas.map(t=>t.n));
  return `<div class="kas-status ${st.classe}"><span></span>${st.texto}</div>
    <section class="mkm-bloco"><h3>Conversa do grupo · últimos ${p.dias} dias</h3>
      <div class="mkm-numeros">
        ${numero('Mensagens',num(per.mensagens),variacao(per.mensagens,ant.mensagens)&&variacao(per.mensagens,ant.mensagens)+' vs período anterior')}
        ${numero('Pessoas que escreveram',num(per.participantes),variacao(per.participantes,ant.participantes)&&variacao(per.participantes,ant.participantes)+' vs período anterior')}
        ${numero('Dúvidas',num(per.duvidas))}
      </div>
      ${p.serie.length?grafico(p.serie):''}
    </section>
    <section class="mkm-bloco"><h3>Do que falam</h3>
      ${classificadas.length?p.temas.map(t=>{
        const v=variacao(t.n,t.anterior);
        return `<div class="kas-tema"><span>${escH(t.tema)}</span><div><i style="width:${Math.max(3,t.n/maxT*100)}%"></i></div><b>${t.n}</b><small>${v}${t.duvidas?` · ${t.duvidas} dúvida${t.duvidas>1?'s':''}`:''}</small></div>`;
      }).join(''):'<p class="mk-vazio">Os temas aparecem assim que a classificação automática rodar.</p>'}
      ${tabela('Tipo de mensagem',['Tipo','Mensagens'],p.tipos.map(i=>[escH(i.tipo),num(i.n)]))}
    </section>
    <section class="mkm-bloco"><h3>O que fazer com isso</h3>${acoes(p)}</section>
    ${ideias(lista)}
    <section class="mkm-bloco"><h3>Dúvidas recentes</h3>
      <small>Só a equipe vê. Ninguém é identificado: não guardamos nome nem telefone, e o texto é apagado após 90 dias (ficam só tema e data).</small>
      ${p.duvidas.length?p.duvidas.map(r=>`<details class="kas-pergunta">
        <summary><span>${escH(r.texto.length>140?r.texto.slice(0,140)+'…':r.texto)}</span><em>${escH(r.tema||'Sem tema')} · ${quando(r.quando)} · ${escH(r.membro)}</em></summary>
        <p>${escH(r.texto)}</p></details>`).join(''):'<p class="mk-vazio">Nenhuma dúvida no período.</p>'}
    </section>
    <small class="kas-rodape">A KA só lê o grupo, nunca responde · atualiza sozinho a cada minuto com a aba aberta · gerado às ${new Date(p.gerado_em).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'})}.</small>`;
}

async function carregar(){
  const alvo=estado.alvo;
  if(!alvo||!alvo.isConnected||alvo.dataset.aba!=='kagrupo') return parar();
  const [pn,id]=await Promise.all([
    SB.rpc('kc_grupo_painel',{p_dias:estado.dias}),
    SB.from('kc_grupo_ideias').select('id,formato,titulo,porque,duvidas,status').eq('status','nova').order('created_at',{ascending:false}).limit(20),
  ]);
  if(!alvo.isConnected||alvo.dataset.aba!=='kagrupo') return parar();
  if(pn.error){ if(!alvo.querySelector('.kas-status')) alvo.innerHTML='<div class="mk-vazio">Não foi possível carregar o grupo.</div>'; return; }
  const aberto=[...alvo.querySelectorAll('details[open] summary')].map(s=>s.textContent);
  alvo.innerHTML=`<div class="kas-barra"><label>Período <select id="kag-dias" class="form-control mk-filtro">
      ${[7,30,90].map(n=>`<option value="${n}"${n===estado.dias?' selected':''}>Últimos ${n} dias</option>`).join('')}</select></label></div>`+montar(pn.data,id.data||[]);
  alvo.querySelectorAll('details').forEach(d=>{ if(aberto.includes(d.querySelector('summary').textContent)) d.open=true; });
  alvo.querySelector('#kag-dias').addEventListener('change',e=>{ estado.dias=+e.target.value; carregar(); });
}
function parar(){ if(estado.timer){ clearInterval(estado.timer); estado.timer=null; } }

function mostrar(alvo){
  parar();
  estado.alvo=alvo;
  alvo.dataset.aba='kagrupo';
  alvo.innerHTML='<div class="mk-vazio">Carregando…</div>';
  carregar();
  estado.timer=setInterval(()=>{ if(!document.hidden) carregar(); },60000);
}

document.addEventListener('click',async e=>{
  const b=e.target.closest && e.target.closest('#mk-corpo[data-aba="kagrupo"] [data-gi]');
  if(b){
    const card=b.closest('[data-ideia]');
    b.disabled=true;
    const {error}=await SB.from('kc_grupo_ideias').update({status:b.dataset.gi}).eq('id',card.dataset.ideia);
    if(error){ b.disabled=false; return; }
    card.remove();
    return;
  }
  const s=e.target.closest && e.target.closest('#mk-corpo[data-aba="kagrupo"] .mkm-barras span');
  if(s) s.closest('figure').querySelector('output').textContent=s.dataset.dica;
});
['mouseover','focusin'].forEach(t=>document.addEventListener(t,e=>{
  const s=e.target.closest && e.target.closest('#mk-corpo[data-aba="kagrupo"] .mkm-barras span');
  if(s) s.closest('figure').querySelector('output').textContent=s.dataset.dica;
}));

window.mkKaGrupo={ mostrar };
})();
