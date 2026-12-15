/* ========= MARKETING — aba KA Site: o que visitantes perguntam à KA do site ========= */
(function(){
'use strict';

/* lê a função ka_site_painel (só equipe) e se atualiza sozinha enquanto a aba está aberta */
const num = n => Number(n||0).toLocaleString('pt-BR');
const dm = t => String(t).slice(8,10)+'/'+String(t).slice(5,7);
const DIAS = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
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
  if(!p.total) return {classe:'kas-parado',texto:'Ainda sem perguntas registradas.'};
  const d=p.parado_dias, quando=new Date(p.ultima).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  if(d<=1) return {classe:'kas-ok',texto:`Ativa: última pergunta em ${quando}.`};
  if(d<=7) return {classe:'kas-atencao',texto:`Quieta há ${d} dias (última pergunta em ${quando}).`};
  return {classe:'kas-parado',texto:`Parada há ${d} dias (última pergunta em ${quando}). Se o site tem visitas, vale testar o chat.`};
}

function grafico(serie){
  const max=Math.max(1,...serie.map(s=>s.perguntas));
  return `<figure class="mkm-grafico">
    <figcaption>Perguntas por dia<small>pico: ${num(Math.max(0,...serie.map(s=>s.perguntas)))}</small></figcaption>
    <div class="mkm-barras">${serie.map(s=>{
      const dica=`${dm(s.dia)}: ${s.perguntas} pergunta${s.perguntas===1?'':'s'}, ${s.sessoes} conversa${s.sessoes===1?'':'s'}`;
      return `<span tabindex="0" data-dica="${dica}" aria-label="${dica}"><i style="height:${s.perguntas>0?Math.max(3,s.perguntas/max*100):0}%"></i></span>`;
    }).join('')}</div>
    <div class="mkm-eixo"><span>${dm(serie[0].dia)}</span><output></output><span>${dm(serie[serie.length-1].dia)}</span></div>
  </figure>`;
}

function mapa(celulas){
  const m=new Map(celulas.map(c=>[c.dow+'-'+c.hora,c.n]));
  const max=Math.max(1,...celulas.map(c=>c.n));
  const horas=[...Array(24).keys()].filter(h=>h>=7&&h<=22);
  return `<div class="kas-mapa" role="table" aria-label="Perguntas por dia da semana e hora">
    <div class="kas-lin"><b></b>${horas.map(h=>`<b>${h}h</b>`).join('')}</div>
    ${[1,2,3,4,5,6,0].map(d=>`<div class="kas-lin"><b>${DIAS[d]}</b>${horas.map(h=>{
      const n=m.get(d+'-'+h)||0;
      return `<i title="${DIAS[d]} ${h}h: ${n}" style="opacity:${n?(.2+.8*n/max).toFixed(2):.06}"></i>`;
    }).join('')}</div>`).join('')}
  </div>`;
}

function tabela(titulo,cab,linhas){
  return linhas.length?`<div class="mkm-tabela"><h4>${titulo}</h4><div><table><thead><tr>${cab.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${linhas.map(l=>`<tr>${l.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`:'';
}

/* sugestões de ação a partir do que os números mostram; só sugerem, nada é feito sozinho */
function acoes(p){
  const lista=[];
  const temas=p.temas.filter(t=>t.tema!=='Sem classificar'&&t.tema!=='Fora do assunto');
  const topo=temas[0];
  if(topo && topo.n>=3) lista.push(`<b>${escH(topo.tema)}</b> é o assunto mais perguntado (${topo.n} perguntas). Vale um artigo no blog ou um story sobre isso — a aba Métricas tem o botão "Escrever artigo".`);
  const cresce=temas.filter(t=>t.n>=3&&t.n>t.anterior*1.5&&t.anterior>0)[0];
  if(cresce) lista.push(`<b>${escH(cresce.tema)}</b> cresceu de ${cresce.anterior} para ${cresce.n} perguntas contra o período anterior.`);
  const lac=temas.filter(t=>t.lacunas>0).sort((a,b)=>b.lacunas-a.lacunas)[0];
  if(lac) lista.push(`A KA não resolveu ${lac.lacunas} pergunta${lac.lacunas>1?'s':''} sobre <b>${escH(lac.tema)}</b>. Leia as perguntas abaixo (marcadas como lacuna) e, se faltar informação, ajuste a base da KA.`);
  const quer=p.intencoes.find(i=>i.intencao==='Quer contratar ou reunião');
  if(quer && quer.n) lista.push(`${quer.n} visitante${quer.n>1?'s':''} demonstrou${quer.n>1?'ram':''} interesse em contratar ou marcar reunião. Confira na aba Pipeline se entraram como lead.`);
  const preco=p.intencoes.find(i=>i.intencao==='Pede preço');
  if(preco && preco.n) lista.push(`${preco.n} pergunta${preco.n>1?'s':''} de preço. A KA não informa valores dos serviços B2B e leva para uma conversa; se é frequente, um conteúdo sobre "como funciona a contratação" pode ajudar.`);
  if(p.parado_dias>7) lista.push('O chat está sem uso há mais de 7 dias. Se o site recebe visitas, confira se o botão do chat aparece e responde.');
  if(p.temas.some(t=>t.tema==='Sem classificar')) lista.push('Há perguntas ainda sem tema; a classificação roda de hora em hora.');
  return lista.length?`<ul class="kas-acoes">${lista.map(l=>`<li>${l}</li>`).join('')}</ul>`:'<p class="mk-vazio">Nenhuma sugestão por enquanto: faltam perguntas para mostrar um padrão.</p>';
}

function montar(p){
  const st=status(p), per=p.periodo, ant=p.anterior;
  const classificadas=p.temas.filter(t=>t.tema!=='Sem classificar');
  const maxT=Math.max(1,...p.temas.map(t=>t.n));
  const paginas=p.paginas.filter(x=>x.pagina!=='/'||p.paginas.length>1);
  return `<div class="kas-status ${st.classe}"><span></span>${st.texto}</div>
    <section class="mkm-bloco"><h3>Uso da KA no site · últimos ${p.dias} dias</h3>
      <div class="mkm-numeros">
        ${numero('Perguntas',num(per.perguntas),variacao(per.perguntas,ant.perguntas)&&variacao(per.perguntas,ant.perguntas)+' vs período anterior')}
        ${numero('Conversas',num(per.sessoes),variacao(per.sessoes,ant.sessoes)&&variacao(per.sessoes,ant.sessoes)+' vs período anterior')}
        ${numero('Perguntas por conversa',per.sessoes?(per.perguntas/per.sessoes).toFixed(1).replace('.',','):'0')}
        ${numero('Últimos 7 dias',num(p.ult7))}
      </div>
      ${p.serie.length?grafico(p.serie):''}
      ${per.perguntas?`<h4 class="kas-sub">Quando perguntam</h4>${mapa(p.semana_hora)}`:''}
    </section>
    <section class="mkm-bloco"><h3>O que mais perguntam</h3>
      ${classificadas.length?p.temas.map(t=>{
        const v=variacao(t.n,t.anterior);
        return `<div class="kas-tema"><span>${escH(t.tema)}</span><div><i style="width:${Math.max(3,t.n/maxT*100)}%"></i></div><b>${t.n}</b><small>${v}${t.lacunas?` · ${t.lacunas} sem resposta`:''}</small></div>`;
      }).join(''):'<p class="mk-vazio">Os temas aparecem assim que a classificação automática rodar.</p>'}
      ${tabela('Intenção do visitante',['Intenção','Perguntas'],p.intencoes.map(i=>[escH(i.intencao),num(i.n)]))}
      ${paginas.length?tabela('Páginas de onde perguntam',['Página','Perguntas'],paginas.map(x=>[escH(x.pagina),num(x.n)])):''}
    </section>
    <section class="mkm-bloco"><h3>O que fazer com isso</h3>${acoes(p)}</section>
    <section class="mkm-bloco"><h3>Perguntas recentes</h3>
      <small>Só a equipe vê. Os visitantes são anônimos; não guardamos nome nem telefone.</small>
      ${p.recentes.length?p.recentes.map(r=>`<details class="kas-pergunta${r.lacuna?' kas-lacuna':''}">
        <summary><span>${escH(r.pergunta)}</span><em>${escH(r.tema||'Sem tema')} · ${new Date(r.quando).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}${r.lacuna?' · sem resposta':''}</em></summary>
        <p><b>KA:</b> ${escH(r.resposta)}</p></details>`).join(''):'<p class="mk-vazio">Nenhuma pergunta ainda.</p>'}
    </section>
    <small class="kas-rodape">Atualiza sozinho a cada minuto enquanto esta aba está aberta · gerado às ${new Date(p.gerado_em).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'})}.</small>`;
}

async function carregar(){
  const alvo=estado.alvo;
  if(!alvo||!alvo.isConnected||alvo.dataset.aba!=='kasite') return parar();
  const {data,error}=await SB.rpc('ka_site_painel',{p_dias:estado.dias});
  if(!alvo.isConnected||alvo.dataset.aba!=='kasite') return parar();
  if(error){ if(!alvo.querySelector('.kas-status')) alvo.innerHTML='<div class="mk-vazio">Não foi possível carregar a KA do site.</div>'; return; }
  const aberto=[...alvo.querySelectorAll('details[open]')].map(d=>d.querySelector('summary span').textContent);
  alvo.innerHTML=`<div class="kas-barra"><label>Período <select id="kas-dias" class="form-control mk-filtro">
      ${[7,30,90].map(n=>`<option value="${n}"${n===estado.dias?' selected':''}>Últimos ${n} dias</option>`).join('')}</select></label></div>`+montar(data);
  alvo.querySelectorAll('details').forEach(d=>{ if(aberto.includes(d.querySelector('summary span').textContent)) d.open=true; });
  alvo.querySelector('#kas-dias').addEventListener('change',e=>{ estado.dias=+e.target.value; carregar(); });
}
function parar(){ if(estado.timer){ clearInterval(estado.timer); estado.timer=null; } }

function mostrar(alvo){
  parar();
  estado.alvo=alvo;
  alvo.dataset.aba='kasite';
  alvo.innerHTML='<div class="mk-vazio">Carregando…</div>';
  carregar();
  estado.timer=setInterval(()=>{ if(!document.hidden) carregar(); },60000);
}

/* mostra o valor do dia ao passar o mouse (mesmo comportamento da aba Métricas) */
['mouseover','focusin','click'].forEach(t=>document.addEventListener(t,e=>{
  const b=e.target.closest && e.target.closest('#mk-corpo[data-aba="kasite"] .mkm-barras span');
  if(b) b.closest('figure').querySelector('output').textContent=b.dataset.dica;
}));

window.mkKaSite={ mostrar };
})();
