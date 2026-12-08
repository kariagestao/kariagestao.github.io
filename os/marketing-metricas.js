/* ========= MARKETING — aba Métricas (DEV-029) ========= */
(function(){
'use strict';

/* lê karia_metricas (por dia) e karia_metricas_resumo (totais e listas do período) */
const num = n => Number(n||0).toLocaleString('pt-BR');
const br = t => t.slice(8,10)+'/'+t.slice(5,7);
const link = u => /^https:\/\//.test(u||'') ? escH(u) : '';

function intervalo(de,ate){
  const dias=[];
  for(let d=new Date(de+'T12:00:00Z'); d.toISOString().slice(0,10)<=ate; d.setUTCDate(d.getUTCDate()+1)) dias.push(d.toISOString().slice(0,10));
  return dias;
}

function montar(linhas,resumo){
  if(!linhas.length) return '<div class="mk-vazio">Ainda não há métricas guardadas.</div>';
  /* cada fonte tem o seu período: o Instagram anda sozinho, as outras param na última carga */
  const periodo=fonte=>{
    const ate=resumo.filter(r=>r.fonte===fonte).map(r=>r.ate).sort().pop() || linhas.filter(l=>l.fonte===fonte).map(l=>l.dia).sort().pop() || linhas.map(l=>l.dia).sort().pop();
    const ini=new Date(ate+'T12:00:00Z'); ini.setUTCDate(ini.getUTCDate()-29);
    return intervalo(ini.toISOString().slice(0,10),ate);
  };
  const serie=(fonte,perfil,metrica)=>{
    const m=new Map(linhas.filter(l=>l.fonte===fonte&&l.perfil===perfil&&l.metrica===metrica).map(l=>[l.dia,Number(l.valor)]));
    return periodo(fonte).map(d=>m.has(d)?m.get(d):null);
  };
  const itens=(fonte,perfil,tipo)=>resumo.find(r=>r.fonte===fonte&&r.perfil===perfil&&r.tipo===tipo)?.itens;
  const soma=v=>v.reduce((a,b)=>a+(b||0),0);
  const media=v=>{ const t=v.filter(x=>x!==null); return t.length?Math.round(soma(t)/t.length):0; };

  const numero=(rotulo,valor)=>valor===undefined?'':`<div class="mkm-numero"><small>${rotulo}</small><strong>${num(valor)}</strong></div>`;
  const grafico=(titulo,fonte,valores)=>{
    const dias=periodo(fonte);
    const max=Math.max(1,...valores.map(v=>v||0));
    return `<figure class="mkm-grafico">
      <figcaption>${titulo}<small>pico: ${num(max===1&&!valores.some(v=>v>0)?0:max)}</small></figcaption>
      <div class="mkm-barras">${valores.map((v,i)=>{
        const dica=br(dias[i])+': '+(v===null?'sem dado':num(v));
        return `<span tabindex="0" data-dica="${dica}" aria-label="${dica}"><i style="height:${v>0?Math.max(3,v/max*100):0}%"></i></span>`;
      }).join('')}</div>
      <div class="mkm-eixo"><span>${br(dias[0])}</span><output></output><span>${br(dias[dias.length-1])}</span></div>
    </figure>`;
  };
  const tabela=(titulo,cab,linhasT)=>linhasT.length?`<div class="mkm-tabela"><h4>${titulo}</h4><div><table>
    <thead><tr>${cab.map(c=>`<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${linhasT.map(l=>`<tr>${l.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`:'';

  const instagram=[['karia','KARIA Gestão'],['comunidade','Comunidade K']].map(([p,nome])=>{
    const alcance=serie('instagram',p,'alcance'), novos=serie('instagram',p,'novos_seguidores');
    const pubs=itens('instagram',p,'publicacoes')||[];
    return `<section class="mkm-bloco"><h3>Instagram · ${nome}</h3>
      <div class="mkm-numeros">${numero('Seguidores',itens('instagram',p,'totais')?.seguidores)}
        ${numero('Novos seguidores',soma(novos))}${numero('Alcance médio por dia',media(alcance))}</div>
      ${grafico('Contas alcançadas por dia','instagram',alcance)}
      ${tabela('Publicações com mais alcance',['Publicação','Data','Alcance','Interações','Salvos'],pubs.map(x=>[
        link(x.url)?`<a href="${link(x.url)}" target="_blank" rel="noopener">${escH(x.titulo)}</a>`:escH(x.titulo),
        br(x.data),num(x.alcance),num(x.interacoes),num(x.salvos)]))}
      ${tabela('Stories',['Quando','Alcance','Visualizações','Respostas'],(itens('instagram',p,'stories')||[]).slice(0,12).map(x=>[
        br(x.data)+' '+escH(x.hora),num(x.alcance),num(x.visualizacoes),num(x.respostas)]))}
    </section>`;
  }).join('');

  const site=itens('site','','totais')||{};
  const buscas=itens('google','','buscas')||[];
  const ate=f=>br(periodo(f).pop());
  /* a lista de contatos só existe depois que a atualização automática do Google rodou */
  const contatos=itens('site','','contatos');
  /* o Google só conta como automático se foi gravado na mesma rodada do site */
  const quando=(f,tipo)=>Date.parse(resumo.find(r=>r.fonte===f&&r.tipo===tipo)?.atualizado_em||0);
  const googleAuto=Math.abs(quando('site','contatos')-quando('google','buscas'))<3600000;
  const aviso=!contatos
    ? `O Instagram se atualiza sozinho (até ${ate('instagram')}). Site, Google e LinkedIn ainda não: vão até ${ate('site')}.`
    : googleAuto
    ? `Instagram (até ${ate('instagram')}), site (até ${ate('site')}) e Google (até ${ate('google')}) se atualizam sozinhos. O LinkedIn ainda não: vai até ${ate('linkedin')}.`
    : `Instagram (até ${ate('instagram')}) e site (até ${ate('site')}) se atualizam sozinhos. Google (até ${ate('google')}) e LinkedIn (até ${ate('linkedin')}) ainda não.`;
  const artigo=c=>escH(String(c).replace('/blog/posts/','').replace('.html','').replace(/-/g,' '));
  return `<div class="mk-aviso">${aviso}</div>
    ${instagram}
    <section class="mkm-bloco"><h3>Site</h3>
      <div class="mkm-numeros">${numero('Visitantes',site.visitantes)}${numero('Visitas',site.visitas)}${numero('Páginas vistas',soma(serie('site','','paginas_vistas')))}</div>
      ${grafico('Visitas por dia','site',serie('site','','visitas'))}
      <small>Desde 07/12 o site só conta quem aceita os cookies, então os números tendem a cair.</small>
      ${tabela('Contatos vindos do site',['Ação','Vezes'],(contatos||[]).map(([a,b])=>[escH(a),num(b)]))}
      ${tabela('Artigos do blog',['Artigo','Vistas','Leram até o fim','Clicaram no botão'],(itens('site','','artigos')||[]).map(([a,b,c,d])=>[artigo(a),num(b),num(c),num(d)]))}
      ${tabela('Páginas mais vistas',['Página','Vistas'],(itens('site','','paginas')||[]).map(([a,b])=>[escH(a),num(b)]))}
      ${tabela('De onde vieram as visitas',['Origem','Visitas'],(itens('site','','origens')||[]).map(([a,b])=>[escH(a),num(b)]))}
    </section>
    <section class="mkm-bloco"><h3>Busca no Google</h3>
      <div class="mkm-numeros">${numero('Vezes que apareceu',soma(serie('google','','aparicoes')))}${numero('Cliques',soma(serie('google','','cliques')))}</div>
      ${grafico('Vezes que o site apareceu por dia','google',serie('google','','aparicoes'))}
      ${tabela('O que as pessoas buscaram',['Busca','Apareceu','Cliques','Posição média'],buscas.map(([q,a,c,p])=>[escH(q),num(a),num(c),num(p)]))}
    </section>
    <section class="mkm-bloco"><h3>LinkedIn (página)</h3>
      <div class="mkm-numeros">${numero('Seguidores',itens('linkedin','','totais')?.seguidores)}${numero('Novos seguidores',soma(serie('linkedin','','novos_seguidores')))}${numero('Visualizações',soma(serie('linkedin','','aparicoes')))}</div>
      ${grafico('Visualizações por dia','linkedin',serie('linkedin','','aparicoes'))}
    </section>`;
}

/* ideias de conteúdo geradas toda segunda pela função mkt-oportunidades (só sugestões) */
const TIPOS={blog:'Blog',linkedin:'LinkedIn',instagram:'Instagram'};
const BASES={desempenho:'do que já deu certo',busca:'do que buscam no Google',mercado:'do que está em destaque'};
function oportunidades(lista){
  const lote=lista[0]?.lote;
  const ideias=lista.filter(o=>o.lote===lote&&o.status!=='descartada').sort((a,b)=>a.tipo.localeCompare(b.tipo));
  return `<section class="mkm-bloco"><h3>Oportunidades de conteúdo${lote?' · '+br(lote):''}</h3>
    <small>Sugestões novas toda segunda. Nada é publicado sozinho: confira os fatos e ajuste antes de usar.</small>
    ${ideias.length?ideias.map(o=>`<article class="mkm-ideia" data-ideia="${escH(o.id)}">
      <p class="mkm-selos"><span>${TIPOS[o.tipo]||''}</span><span>${BASES[o.base]||''}</span></p>
      <h4>${escH(o.titulo)}</h4>
      <p>${escH(o.porque)}</p>
      ${(o.fontes||[]).filter(link).map(u=>`<p><a href="${link(u)}" target="_blank" rel="noopener">Fonte: ${escH(new URL(u).hostname.replace(/^www\./,''))}</a></p>`).join('')}
      <details><summary>Ver rascunho</summary><div class="mkm-rascunho">${escH(o.rascunho)}</div></details>
      <p class="mkm-acoes">${o.tipo==='blog'?`<button type="button" class="btn" data-escrever="${escH(o.id)}">Escrever artigo</button>`:''}<button type="button" class="btn" data-op="copiar">Copiar texto</button>
        <button type="button" class="btn" data-op="usada"${o.status==='usada'?' disabled':''}>${o.status==='usada'?'Já usada':'Já usei'}</button>
        <button type="button" class="btn" data-op="descartada">Descartar</button></p>
    </article>`).join(''):'<div class="mk-vazio">Nenhuma sugestão por enquanto.</div>'}
  </section>`;
}
document.addEventListener('click',async e=>{
  const b=e.target.closest && e.target.closest('[data-op]'), card=b&&b.closest('[data-ideia]');
  if(!card) return;
  if(b.dataset.op==='copiar'){
    const ok=await navigator.clipboard.writeText(card.querySelector('.mkm-rascunho').textContent).then(()=>true,()=>false);
    b.textContent=ok?'Copiado':'Não copiou';
    return setTimeout(()=>{ b.textContent='Copiar texto'; },2000);
  }
  b.disabled=true;
  const {error}=await SB.from('karia_oportunidades').update({status:b.dataset.op}).eq('id',card.dataset.ideia);
  if(error){ b.disabled=false; b.textContent='Não salvou'; return; }
  if(b.dataset.op==='descartada') card.remove(); else b.textContent='Já usada';
});

/* mostra o valor do dia ao passar o mouse, tocar ou navegar pelo teclado */
function dica(e){
  const b=e.target.closest && e.target.closest('.mkm-barras span');
  if(b) b.closest('figure').querySelector('output').textContent=b.dataset.dica;
}
['mouseover','focusin','click'].forEach(t=>document.addEventListener(t,dica));

window.mkMetricas=async function(){
  const desde=new Date(); desde.setDate(desde.getDate()-60);
  const [d,r,o,a]=await Promise.all([
    SB.from('karia_metricas').select('*').gte('dia',desde.toISOString().slice(0,10)).order('dia'),
    SB.from('karia_metricas_resumo').select('*'),
    SB.from('karia_oportunidades').select('*').order('lote',{ascending:false}).limit(40),
    SB.from('karia_artigos').select('id,titulo,status,url').order('created_at',{ascending:false}).limit(20)
  ]);
  if(d.error||r.error) throw d.error||r.error;
  return (window.mkArtigos?window.mkArtigos(a.data||[]):'')+oportunidades(o.data||[])+montar(d.data||[],r.data||[]);
};
})();
