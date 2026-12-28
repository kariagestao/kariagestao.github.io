/* ========= MARKETING — artigos do blog: revisar, aprovar e publicar ========= */
(function(){
'use strict';

/* toda gravação passa pela função mkt-artigo; nada é publicado sem o botão de aprovar */
const CTAS={diagnostico:'Diagnóstico Estruturado',implantacao:'Consultoria de Implantação',acompanhamento:'Acompanhamento Estratégico',comunidade:'Comunidade K Controllers',conversa:'Conversar no WhatsApp'};
const SITUACAO={escrevendo:'escrevendo…',rascunho:'para você revisar',publicando:'publicando…',publicado:'publicado',erro:'não deu certo'};
const link=u=>/^https:\/\//.test(u||'')?escH(u):'';
let atual=null, capas=[], podePublicar=false, espera=null, mexeu=false;

async function chamar(body){
  const {data,error}=await SB.functions.invoke('mkt-artigo',{body});
  if(!error) return data;
  const detalhe=await error.context?.json?.().catch(()=>null);
  throw new Error(detalhe?.erro||'Não consegui falar com o servidor. Tente de novo.');
}

/* lista dos artigos em andamento, no topo das Métricas */
window.mkArtigos=function(artigos){
  const lista=artigos.filter(a=>a.status!=='descartado').slice(0,8);
  if(!lista.length) return '';
  return `<section class="mkm-bloco"><h3>Artigos do blog</h3>
    ${lista.map(a=>`<div class="mka-linha"><div><strong>${escH(a.titulo)}</strong><small>${SITUACAO[a.status]||''}</small></div>
      ${a.status==='publicado'&&link(a.url)?`<a class="btn" href="${link(a.url)}" target="_blank" rel="noopener">Ver no site</a>`
        :`<button type="button" class="btn" data-artigo="${escH(a.id)}">Abrir</button>`}</div>`).join('')}
  </section>`;
};

window.mkaAbrir=abrir;

function fechar(){
  clearTimeout(espera); atual=null; mexeu=false;
  document.getElementById('mka')?.remove();
  document.body.style.overflow='';
  document.querySelector('#mod-marketing button[data-aba=metricas]')?.click();
}
function janela(){
  let j=document.getElementById('mka');
  if(!j){
    j=document.createElement('div'); j.id='mka'; j.setAttribute('role','dialog'); j.setAttribute('aria-modal','true'); j.setAttribute('aria-label','Artigo do blog');
    document.body.appendChild(j); document.body.style.overflow='hidden';
    history.pushState({mka:1},''); // assim a seta de voltar fecha a janela em vez de sair do sistema
  }
  return j;
}
const moldura=(conteudo)=>`<div class="mka-caixa"><div class="mka-topo"><strong>Artigo do blog</strong><button type="button" class="btn" data-mka="fechar">Fechar</button></div>${conteudo}</div>`;
const aviso=(texto,ruim)=>{ const el=document.getElementById('mka-aviso'); if(el){ el.textContent=texto; el.classList.toggle('mka-ruim',!!ruim); } };

async function abrir(id){
  clearTimeout(espera);
  const j=janela();
  if(!j.firstChild) j.innerHTML=moldura('<p>Abrindo…</p>');
  const {data:a,error}=await SB.from('karia_artigos').select('*').eq('id',id).maybeSingle();
  if(!document.getElementById('mka')) return;
  if(error||!a){ j.innerHTML=moldura('<p>Não consegui abrir o artigo.</p>'); return; }
  atual=a;
  if(a.status==='escrevendo'||a.status==='publicando'){
    j.innerHTML=moldura(`<p>${a.status==='escrevendo'?'Escrevendo o artigo. Leva de 2 a 4 minutos; pode fechar e voltar depois.':'Publicando…'}</p>`);
    espera=setTimeout(()=>abrir(id),6000);
    return;
  }
  if(a.status==='erro'){
    j.innerHTML=moldura(`<p>${escH(a.erro||'Não deu certo.')}</p><p class="mkm-acoes"><button type="button" class="btn" data-mka="descartar">Descartar</button></p><p id="mka-aviso"></p>`);
    return;
  }
  if(a.status==='publicado'){ j.innerHTML=moldura(`<p>Este artigo já está no site: <a href="${link(a.url)}" target="_blank" rel="noopener">${escH(a.url)}</a></p>`); return; }
  try{ const r=await chamar({acao:'capas'}); capas=r.capas; podePublicar=r.podePublicar; }catch(e){ capas=[]; }
  if(document.getElementById('mka')) editor(a);
}

function editor(a){
  const entrada=(nome,rotulo,valor)=>`<label>${rotulo}<input type="text" name="${nome}" value="${escH(valor)}"></label>`;
  janela().innerHTML=moldura(`
    <p>Leia, ajuste o que quiser e confira os fatos. Nada vai para o site sem o botão <strong>Aprovar e publicar</strong>.</p>
    ${(a.fontes||[]).filter(link).length?`<p class="mka-fontes">Fontes para conferir: ${a.fontes.filter(link).map(u=>`<a href="${link(u)}" target="_blank" rel="noopener">${escH(new URL(u).hostname.replace(/^www\./,''))}</a>`).join(' · ')}</p>`:''}
    <form id="mka-form" autocomplete="off">
      ${entrada('titulo','Título do artigo',a.titulo)}
      <label>Texto<small>## subtítulo · - lista · > destaque · **negrito**</small><textarea name="texto" rows="18">${escH(a.texto)}</textarea></label>
      <fieldset><legend>Foto de capa</legend><div class="mka-capas">${capas.map(c=>`<label><input type="radio" name="capa" value="${escH(c.id)}"${c.id===a.capa?' checked':''}><img src="${link(c.url)}" alt="${escH(c.alt)}" loading="lazy"></label>`).join('')}</div></fieldset>
      <label>Chamada final leva para<select name="cta">${Object.entries(CTAS).map(([v,r])=>`<option value="${v}"${v===a.cta?' selected':''}>${r}</option>`).join('')}</select></label>
      ${entrada('cta_titulo','Título da chamada final',a.cta_titulo)}
      ${entrada('cta_texto','Frase da chamada final',a.cta_texto)}
      <details><summary>Google e endereço da página</summary>
        ${entrada('titulo_seo','Título curto para o Google',a.titulo_seo)}
        ${entrada('descricao','Resumo (aparece no Google e no blog)',a.descricao)}
        ${entrada('categoria','Categoria',a.categoria)}
        ${entrada('slug','Endereço da página',a.slug)}
      </details>
    </form>
    <p id="mka-aviso" role="status">${podePublicar?'':'Para publicar ainda falta a chave do GitHub.'}</p>
    <p class="mkm-acoes">
      <button type="button" class="btn" data-mka="previa">Ver como vai ficar</button>
      <button type="button" class="btn" data-mka="salvar">Salvar</button>
      <button type="button" class="btn mka-principal" data-mka="publicar"${podePublicar?'':' disabled'}>Aprovar e publicar</button>
      <button type="button" class="btn" data-mka="descartar">Descartar</button>
    </p>`);
}
const campos=()=>Object.fromEntries(new FormData(document.getElementById('mka-form')));

/* prévia sem scripts: mostra o texto e a capa exatamente com o visual do blog */
function mostrarPrevia(html){
  const j=document.createElement('div'); j.id='mka-previa';
  j.innerHTML='<div class="mka-topo"><button type="button" class="btn mka-principal" data-mka="voltar">← Voltar para a edição</button><small>Menu e rodapé aparecem só no site</small></div>';
  const f=document.createElement('iframe'); f.setAttribute('sandbox',''); f.title='Prévia do artigo';
  f.srcdoc=html.replace('<head>','<head><base href="https://www.kariagestao.com/">');
  j.appendChild(f); janela().appendChild(j);
  history.pushState({mka:2},'');
}

async function acao(botao){
  const qual=botao.dataset.mka, id=atual?.id;
  if(qual==='voltar'||qual==='fechar') return history.back();
  if(qual==='descartar'&&!confirm('Descartar este artigo?')) return;
  if(qual==='publicar'&&!confirm('Publicar este artigo no blog agora?')) return;
  botao.disabled=true;
  try{
    if(qual==='descartar'){ await chamar({acao:'descartar',id}); mexeu=false; return history.back(); }
    aviso(qual==='publicar'?'Publicando…':qual==='previa'?'Montando a prévia…':'Salvando…');
    const r=await chamar({acao:qual,id,campos:campos()});
    mexeu=false;
    if(qual==='previa'){ mostrarPrevia(r.html); aviso(''); }
    else if(qual==='salvar') aviso('Salvo.');
    else{
      atual.status='publicado';
      janela().innerHTML=moldura(`<p><strong>Publicado.</strong> Em poucos minutos aparece em <a href="${link(r.url)}" target="_blank" rel="noopener">${escH(r.url)}</a></p>`);
      return;
    }
  }catch(e){ aviso(e.message,true); }
  botao.disabled=false;
}

/* a seta do navegador e os botões de voltar passam por aqui */
window.addEventListener('popstate',()=>{
  const previa=document.getElementById('mka-previa');
  if(previa) return previa.remove();
  if(!document.getElementById('mka')) return;
  if(mexeu&&!confirm('Fechar sem salvar as alterações?')) return history.pushState({mka:1},'');
  fechar();
});
document.addEventListener('input',e=>{ if(e.target.closest?.('#mka-form')) mexeu=true; });
document.addEventListener('click',async e=>{
  const botao=e.target.closest?.('[data-mka]');
  if(botao) return acao(botao);
  const abre=e.target.closest?.('[data-artigo]');
  if(abre) return abrir(abre.dataset.artigo);
  const novo=e.target.closest?.('[data-escrever]');
  if(!novo) return;
  novo.disabled=true;
  try{
    const r=await chamar({acao:'escrever',oportunidade_id:novo.dataset.escrever});
    novo.disabled=false;
    abrir(r.id);
  }catch(err){ novo.disabled=false; novo.textContent=err.message; }
});
})();
