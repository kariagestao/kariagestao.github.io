/* ========= K CONTROLLERS — abas e cupons (DEV-019) ========= */
(function(){
'use strict';

const ENDERECO = 'https://k-controllers-webhook.kariagestao25.workers.dev/admin/cupons';
const ADMIN = 'nathalya@kariagestao.com';   // só mostra o menu; quem barra de verdade é o Worker
const MENSALIDADE = 49.90;                  // igual a VALOR_ASSINATURA no Worker

const kc = { cupons:[], editando:null, ocupado:false, aba:'cupons' };
const el = id => document.getElementById(id);
const reais = v => Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const diaBR = t => new Date(t).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
const diaISO = t => t ? new Date(t).toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'}) : '';

async function chamar(corpo){
  const { data } = await SB.auth.getSession();
  const token = data?.session?.access_token;
  if(!token) throw new Error('Sua sessão expirou. Saia e entre de novo.');
  let res;
  try{
    res = await fetch(ENDERECO,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(corpo)});
  }catch(e){ throw new Error('Sem conexão com o servidor. Tente de novo.'); }
  const dados = await res.json().catch(()=>null);
  if(!res.ok || !dados) throw new Error(dados?.error || 'O servidor não respondeu como esperado.');
  return dados;
}

/* ---------- contas ---------- */
function finalDe(tipo,valor){
  const desconto = tipo==='percentage' ? Number((valor/100*MENSALIDADE).toFixed(2)) : Math.min(Number(valor),MENSALIDADE);
  return Math.max(0, Number((MENSALIDADE-desconto).toFixed(2)));
}
function situacao(c){
  if(!c.active) return ['pausado','Pausado'];
  if(c.expires_at && new Date(c.expires_at) < new Date()) return ['expirado','Expirado'];
  if(c.max_uses!==null && c.used_count>=c.max_uses) return ['esgotado','Esgotado'];
  return ['ativo','Ativo'];
}

/* ---------- lista ---------- */
function linha(c){
  const [classe,nome] = situacao(c);
  const final = finalDe(c.discount_type,c.discount_value);
  const desconto = c.discount_type==='percentage' ? Number(c.discount_value).toLocaleString('pt-BR')+'%' : reais(c.discount_value);
  return `<div class="kc-cupom kc-${classe}">
    <div class="kc-codigo"><strong>${escH(c.code)}</strong><span class="kc-status">${nome}</span></div>
    <div><small>Desconto</small>${desconto}</div>
    <div><small>A pessoa paga</small>${final===0?'Gratuito':reais(final)+'/mês'}</div>
    <div><small>Usos</small>${c.used_count}${c.max_uses!==null?' de '+c.max_uses:''}</div>
    <div><small>Vale até</small>${c.expires_at?diaBR(c.expires_at):'Sem data'}</div>
    <div class="kc-botoes">
      <button type="button" class="btn btn-ghost btn-sm" data-kc="copiar" data-id="${c.id}">Copiar código</button>
      <button type="button" class="btn btn-ghost btn-sm" data-kc="editar" data-id="${c.id}">Editar</button>
      <button type="button" class="btn btn-outline btn-sm" data-kc="alternar" data-id="${c.id}">${c.active?'Pausar':'Reativar'}</button>
    </div>
  </div>`;
}
function pintar(){
  el('kc-lista').innerHTML = kc.cupons.length ? kc.cupons.map(linha).join('') : '<div class="kc-vazio">Nenhum cupom criado ainda.</div>';
}
async function carregar(){
  if(!kc.cupons.length) el('kc-lista').innerHTML='<div class="kc-vazio">Carregando…</div>';
  try{
    kc.cupons = (await chamar({acao:'listar'})).cupons;
    pintar();
  }catch(e){
    el('kc-lista').innerHTML=`<div class="kc-vazio">${escH(e.message)}</div>`;
  }
}

/* ---------- formulário ---------- */
function previa(){
  const tipo = el('kc-tipo').value;
  const valor = Number(el('kc-valor').value);
  const alvo = el('kc-previa');
  el('kc-valor-rotulo').textContent = tipo==='percentage' ? 'Desconto (%)' : 'Desconto (R$)';
  if(!(valor>0) || (tipo==='percentage' && valor>100)){ alvo.textContent=''; alvo.className='kc-previa'; return; }
  const final = finalDe(tipo,valor);
  let texto = `Quem usar paga ${reais(final)} por mês, em vez de ${reais(MENSALIDADE)}. O desconto vale em todas as mensalidades.`;
  let alerta = false;
  if(final===0){ texto='Acesso gratuito, sem cobrança e sem data para acabar.'; alerta=true; }
  else if(final<5){ texto=`Sobrariam ${reais(final)}. O ASAAS não costuma aceitar cobrança abaixo de R$ 5,00, e o checkout pode dar erro.`; alerta=true; }
  alvo.textContent = texto;
  alvo.className = 'kc-previa'+(alerta?' kc-alerta':'');
}
function abrir(cupom){
  kc.editando = cupom || null;
  el('kc-form').reset();
  el('kc-erro').textContent='';
  el('kc-titulo').textContent = cupom ? 'Editar cupom' : 'Novo cupom';
  for(const id of ['kc-code','kc-tipo','kc-valor']) el(id).disabled = !!cupom;
  el('kc-fixo').hidden = !cupom;
  if(cupom){
    el('kc-code').value = cupom.code;
    el('kc-tipo').value = cupom.discount_type;
    el('kc-valor').value = Number(cupom.discount_value);
    el('kc-usos').value = cupom.max_uses ?? '';
    el('kc-ate').value = diaISO(cupom.expires_at);
  }
  previa();
  el('kc-modal').classList.add('open');
  (cupom ? el('kc-usos') : el('kc-code')).focus();
}
function fechar(){ el('kc-modal').classList.remove('open'); }

async function salvar(evento){
  evento.preventDefault();
  if(kc.ocupado) return;
  const usos = el('kc-usos').value.trim();
  const ate = el('kc-ate').value;
  let pedido;
  if(kc.editando){
    // Só manda o que mudou, para não regravar a validade sem querer
    pedido = {acao:'atualizar',id:kc.editando.id};
    if(usos !== String(kc.editando.max_uses ?? '')) pedido.max_uses = usos || null;
    if(ate !== diaISO(kc.editando.expires_at)) pedido.expires_on = ate || null;
    if(Object.keys(pedido).length===2){ fechar(); return; }
  }else{
    pedido = {acao:'criar',code:el('kc-code').value,discount_type:el('kc-tipo').value,discount_value:el('kc-valor').value,max_uses:usos||null,expires_on:ate||null};
  }
  kc.ocupado=true; el('kc-salvar').disabled=true; el('kc-erro').textContent='';
  try{
    const { cupom } = await chamar(pedido);
    fechar();
    showToast(kc.editando ? 'Cupom atualizado.' : `Cupom ${cupom.code} criado.`);
    await carregar();
  }catch(e){
    el('kc-erro').textContent=e.message;
  }finally{
    kc.ocupado=false; el('kc-salvar').disabled=false;
  }
}

async function alternar(cupom){
  if(kc.ocupado) return;
  if(!confirm(cupom.active ? `Pausar o cupom ${cupom.code}? Ele deixa de funcionar no checkout.` : `Reativar o cupom ${cupom.code}?`)) return;
  kc.ocupado=true;
  try{
    await chamar({acao:'atualizar',id:cupom.id,active:!cupom.active});
    showToast(cupom.active?'Cupom pausado.':'Cupom reativado.');
    await carregar();
  }catch(e){ showToast(e.message,'err'); }
  finally{ kc.ocupado=false; }
}

/* ---------- ligação com o OS ---------- */
function mostrarAba(nome){
  kc.aba = nome;
  document.querySelectorAll('[data-kcaba]').forEach(b=>{
    const ativa = b.dataset.kcaba===nome;
    b.classList.toggle('ativa',ativa);
    b.setAttribute('aria-selected',ativa);
  });
  el('kc-painel-cupons').hidden = nome!=='cupons';
  el('kc-painel-materiais').hidden = nome!=='materiais';
  el('kc-painel-membros').hidden = nome!=='membros';
  el('kc-painel-mimo').hidden = nome!=='mimo';
  if(nome==='membros') return kcMembrosAbrir();
  if(nome==='mimo') return kcMimoAbrir();
  return nome==='materiais' ? kcMateriaisAbrir() : carregar();
}
document.addEventListener('click',e=>{
  const aba = e.target.closest('[data-kcaba]');
  if(aba) mostrarAba(aba.dataset.kcaba);
});
document.addEventListener('click',e=>{
  const botao = e.target.closest('[data-kc]');
  if(!botao) return;
  const acao = botao.dataset.kc;
  if(acao==='novo') return abrir();
  if(acao==='fechar') return fechar();
  const cupom = kc.cupons.find(c=>c.id===botao.dataset.id);
  if(!cupom) return;
  if(acao==='editar') abrir(cupom);
  if(acao==='alternar') alternar(cupom);
  if(acao==='copiar') navigator.clipboard.writeText(cupom.code).then(()=>showToast('Código copiado.'),()=>showToast('Não foi possível copiar.','err'));
});
el('kc-form').addEventListener('submit',salvar);
el('kc-form').addEventListener('input',previa);

window.kcAbrir = () => mostrarAba(kc.aba);
window.kcAbrirMembros = () => mostrarAba('membros');
window.kcAbrirMaterial = id => { kc.aba='materiais'; mostrarAba('materiais'); return kcMateriaisMostrar(id); };
window.kcEhAdmin = user => (user?.email||'').toLowerCase()===ADMIN;
window.kcIniciar = user => {
  el('nav-kc').style.display = kcEhAdmin(user) ? '' : 'none';
};
})();
