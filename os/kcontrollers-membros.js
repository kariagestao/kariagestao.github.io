/* ========= K CONTROLLERS — membros (DEV-019), só consulta ========= */
(function(){
'use strict';

const ENDERECO = 'https://k-controllers-webhook.kariagestao25.workers.dev/admin/membros';
const SITUACOES = { ativo:'Ativo', atrasado:'Pagamento atrasado', saindo:'Cancelado', aguardando:'Aguardando pagamento', inativo:'Inativo' };
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const comAcesso = m => ['ativo','atrasado','saindo'].includes(m.situacao);

const guardado = { quando:0, lista:[] };
const el = id => document.getElementById(id);
const dois = n => String(n).padStart(2,'0');
const diaBR = t => new Date(t).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});
const hoje = () => {
  const [ano,mes,dia] = new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'}).split('-').map(Number);
  return { ano, mes, dia };
};
// Quem nasceu em 29/02 é lembrado no dia 28 nos anos sem 29
function fazAniversarioHoje(m){
  const h = hoje();
  if(m.mes!==h.mes) return false;
  const bissexto = new Date(h.ano,1,29).getMonth()===1;
  return m.dia===h.dia || (m.mes===2 && m.dia===29 && h.dia===28 && !bissexto);
}

async function buscar(){
  const { data } = await SB.auth.getSession();
  const token = data?.session?.access_token;
  if(!token) throw new Error('Sua sessão expirou. Saia e entre de novo.');
  let res;
  try{
    res = await fetch(ENDERECO,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}'});
  }catch(e){ throw new Error('Sem conexão com o servidor. Tente de novo.'); }
  const dados = await res.json().catch(()=>null);
  if(!res.ok || !dados?.membros) throw new Error(dados?.error || 'O servidor não respondeu como esperado.');
  guardado.lista = dados.membros;
  guardado.quando = Date.now();
}

/* ---------- resumo e lista ---------- */
function comunicacoes(m){
  const c = m.comunicacoes;
  if(!c) return '<span class="kc-fraco">Não respondeu</span>';
  const aceitos = [c.materiais&&'Materiais', c.novidades&&'Novidades'].filter(Boolean);
  return aceitos.length ? aceitos.join(' e ') : 'Não quer receber';
}
function linha(m){
  const digitos = (m.telefone||'').replace(/\D/g,'');
  return `<div class="kc-membro kc-membro-${m.situacao}">
    <div class="kc-membro-quem"><strong>${escH(m.nome)}${fazAniversarioHoje(m)?' 🎂':''}</strong>
      <small>${escH(m.email)}</small>${digitos?`<small>${escH(m.telefone)}</small>`:''}</div>
    <div><small>Situação</small><span class="kc-selo">${SITUACOES[m.situacao]}</span>${m.acesso_ate?`<small>acesso até ${diaBR(m.acesso_ate)}</small>`:''}</div>
    <div><small>Plano</small>${m.cortesia?'Cortesia':'Pagante'}${m.expert?' · Expert':''}</div>
    <div><small>Na comunidade desde</small>${m.desde?diaBR(m.desde+'T12:00:00Z'):'—'}</div>
    <div><small>Comunicações</small>${comunicacoes(m)}</div>
    <div><small>Aniversário</small>${m.dia?dois(m.dia)+'/'+dois(m.mes):'<span class="kc-fraco">Não informado</span>'}</div>
  </div>`;
}
function resumo(){
  const l = guardado.lista;
  const numeros = [
    [l.filter(comAcesso).length,'com acesso'],
    [l.filter(m=>!comAcesso(m)).length,'sem acesso'],
    [l.filter(m=>comAcesso(m)&&m.cortesia).length,'de cortesia'],
    [l.filter(m=>comAcesso(m)&&m.comunicacoes?.materiais).length,'recebem aviso de material'],
    [l.filter(m=>comAcesso(m)&&!m.comunicacoes).length,'não responderam'],
  ];
  el('kc-mem-resumo').innerHTML = numeros.map(([n,rotulo])=>`<div><strong>${n}</strong><span>${rotulo}</span></div>`).join('');
}
function pintar(){
  const busca = el('kc-mem-busca').value.trim().toLowerCase();
  const filtro = el('kc-mem-filtro').value;
  const mes = hoje().mes;
  const passa = {
    todos: () => true,
    acesso: comAcesso,
    sem: m => !comAcesso(m),
    pagantes: m => comAcesso(m) && !m.cortesia,
    cortesias: m => comAcesso(m) && m.cortesia,
    atrasado: m => m.situacao==='atrasado',
    aniversario: m => m.mes===mes,
    aceita: m => !!(m.comunicacoes?.materiais || m.comunicacoes?.novidades),
    recusa: m => !!m.comunicacoes && !m.comunicacoes.materiais && !m.comunicacoes.novidades,
    semresposta: m => !m.comunicacoes,
  }[filtro];
  const lista = guardado.lista.filter(m=>passa(m) && (!busca || (m.nome+' '+m.email).toLowerCase().includes(busca)));
  if(filtro==='aniversario') lista.sort((a,b)=>a.dia-b.dia);
  resumo();
  el('kc-mem-conta').textContent = lista.length+(lista.length===1?' pessoa':' pessoas')+(filtro==='aniversario'?' fazem aniversário em '+MESES[mes-1]:'');
  el('kc-mem-lista').innerHTML = lista.length ? lista.map(linha).join('') : '<div class="kc-vazio">Ninguém nesse filtro.</div>';
}
async function carregar(){
  if(!guardado.lista.length) el('kc-mem-lista').innerHTML='<div class="kc-vazio">Carregando…</div>';
  try{ await buscar(); pintar(); }
  catch(e){ el('kc-mem-lista').innerHTML=`<div class="kc-vazio">${escH(e.message)}</div>`; }
}

el('kc-mem-busca').addEventListener('input',pintar);
el('kc-mem-filtro').addEventListener('change',pintar);
window.kcMembrosAbrir = carregar;

// Marketing → E-mails: lista atual de assinantes (com acesso, inclusive experts)
window.kcAssinantes = async () => {
  await buscar();
  return guardado.lista.filter(m=>comAcesso(m) && m.email).map(m=>({email:m.email.trim().toLowerCase(),nome:m.nome,autorizou:!!m.comunicacoes?.novidades}));
};

// Meu dia: quem faz aniversário hoje (a consulta é guardada por uma hora)
window.kcAniversarios = async () => {
  if(!window.kcEhAdmin?.(currentUser)) return [];
  if(Date.now()-guardado.quando > 3600000){
    try{ await buscar(); }catch(e){ console.warn('[MEU DIA] aniversários:', e.message); }
  }
  return guardado.lista.filter(m=>comAcesso(m) && fazAniversarioHoje(m)).map(m=>m.nome);
};
})();
