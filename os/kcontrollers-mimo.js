/* ========= K CONTROLLERS — Mimo de Natal 2026 ========= */
(function(){
'use strict';

const ENDERECO = 'https://k-controllers-webhook.kariagestao25.workers.dev/admin/mimo';
const SITUACOES = { pedido:'Pedido feito', comprado:'Vale comprado', enviado:'Enviado (aparece no perfil)', usado:'Usado pela pessoa' };
const mimo = { dados:null, ocupado:false };
const el = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const quando = t => t ? new Date(t).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : '';
const moeda = n => 'R$ ' + Number(n).toLocaleString('pt-BR',{minimumFractionDigits:2});

async function chamar(corpo){
  const { data } = await SB.auth.getSession();
  const token = data?.session?.access_token;
  if(!token) throw new Error('Sua sessão expirou. Saia e entre de novo.');
  let res;
  try{ res = await fetch(ENDERECO,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(corpo||{})}); }
  catch(e){ throw new Error('Sem conexão com o servidor. Tente de novo.'); }
  const dados = await res.json().catch(()=>null);
  if(!res.ok || !dados?.resgates) throw new Error(dados?.error || 'O servidor não respondeu como esperado.');
  return dados;
}

function paraCampo(iso){ // ISO -> valor do datetime-local no horário de Brasília
  if(!iso) return '';
  const p = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(iso));
  return p.replace(' ','T');
}

function desenhar(){
  const d = mimo.dados; if(!d) return;
  const n = d.resgates.length, enviados = d.resgates.filter(r=>r.status==='enviado').length;
  const aberto = d.prazo && new Date(d.prazo) > new Date();
  el('kc-mimo-prazo').value = paraCampo(d.prazo);
  el('kc-mimo-resumo').innerHTML =
    `<span><strong>${n}</strong> de ${d.elegiveis} resgataram</span>`
    + `<span>Vales a comprar: <strong>${n}</strong> × ${moeda(d.valor_vale)} = <strong>${moeda(n*d.valor_vale)}</strong></span>`
    + `<span>Enviados: <strong>${enviados}</strong> · faltam <strong>${n-enviados}</strong></span>`
    + `<span>Selo Fundador: <strong>${d.com_selo}</strong> pessoas</span>`
    + `<span>${d.prazo ? (aberto ? 'Resgate aberto até <strong>'+quando(d.prazo)+'</strong>' : 'Resgate <strong>encerrado</strong>') : '<strong>Resgate fechado</strong> (sem prazo definido)'}</span>`
    + `<span>Lembrete do último dia (1 aviso no grupo + e-mail só para quem não resgatou): ${d.lembrete&&d.lembrete.enviado_em ? 'enviado em <strong>'+quando(d.lembrete.enviado_em)+'</strong>'+(d.lembrete.resumo?' · grupo: '+(d.lembrete.resumo.grupo?'enviado':'falhou')+', '+d.lembrete.resumo.email+' e-mail(s)':'') : '<strong>agendado</strong> para a manhã do dia do prazo'} <button type="button" class="btn btn-sm" data-mimo="lembrete-teste">Enviar o e-mail de teste só para mim</button></span>`
    + `<span>Aviso no Telegram quando alguém resgata: <strong>ligado</strong> <button type="button" class="btn btn-sm" data-mimo="aviso-teste">Enviar um teste no Telegram</button></span>`;
  el('kc-mimo-lista').innerHTML = n ? d.resgates.map(r=>`
    <div class="kc-mem" data-mimo-id="${esc(r.id)}" style="display:grid;gap:8px;grid-template-columns:minmax(180px,1.2fr) 130px minmax(150px,1fr) 100px 140px auto;align-items:center;padding:10px 0;border-bottom:1px solid var(--border,#ddd)">
      <div><strong>${esc(r.nome)}</strong><br><small>${esc(r.email)} · resgatou ${quando(r.resgatado_em)}</small></div>
      <select class="form-control" data-campo="status">${Object.entries(SITUACOES).map(([k,v])=>`<option value="${k}" ${k===r.status?'selected':''}>${v}</option>`).join('')}</select>
      <input class="form-control" data-campo="codigo" type="text" placeholder="Código do cartão" value="${esc(r.codigo)}" maxlength="200">
      <input class="form-control" data-campo="pin" type="text" placeholder="PIN" value="${esc(r.pin)}" maxlength="40">
      <input class="form-control" data-campo="validade" type="date" title="Validade do cartão" value="${esc(r.validade)}">
      <div style="display:flex;flex-direction:column;gap:4px;align-items:stretch">
        <button type="button" class="btn btn-primary btn-sm" data-mimo="salvar">Salvar</button>
        ${r.status==='enviado' && r.codigo && r.pin && r.validade
          ? `<button type="button" class="btn btn-sm" data-mimo="avisar" data-nome="${esc(r.nome)}" data-avisado="${r.avisado_em?'1':''}">${r.avisado_em?'Avisar de novo':'Avisar por e-mail'}</button>`
          : ''}
        ${r.avisado_em ? `<small style="color:#1f8a4c">Avisada em ${quando(r.avisado_em)}</small>` : ''}
      </div>
    </div>`).join('') : '<p style="padding:16px 0">Ninguém resgatou ainda.</p>';
  el('kc-mimo-lista').insertAdjacentHTML('beforeend', quemFalta(d.pendentes||[]));
}

// Quem ainda não resgatou e até onde foi na jornada (registro começou em 22/12)
function quemFalta(l){
  if(!l.length) return '';
  const linha = p => `<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--border,#ddd)"><strong>${esc(p.nome)}</strong><small>${
    !p.aberto_em ? 'sem registro de abertura' : (p.concluiu ? 'terminou a jornada' : p.tela ? 'parou na tela '+p.tela : 'viu só a tela inicial')+' · último acesso à jornada '+quando(p.atualizado_em)}</small></div>`;
  return `<h4 style="margin:20px 0 6px">Ainda não resgataram (${l.length})</h4>` + l.map(linha).join('');
}

async function carregar(corpo){
  if(mimo.ocupado) return; mimo.ocupado = true;
  try{ mimo.dados = await chamar(corpo); desenhar(); }
  catch(e){ showToast(e.message,'err'); }
  finally{ mimo.ocupado = false; }
}

document.addEventListener('click',e=>{
  const b = e.target.closest('[data-mimo]'); if(!b) return;
  if(b.dataset.mimo==='prazo'){
    const v = el('kc-mimo-prazo').value;
    const iso = v ? new Date(v + ':00-03:00').toISOString() : null;
    return carregar({acao:'prazo',prazo:iso}).then(()=>showToast('Prazo salvo.'));
  }
  if(b.dataset.mimo==='aviso-teste'){
    return chamar({acao:'aviso_teste'}).then(d=>{ const t=d&&d.lembrete_teste; showToast(t&&t.ok?'Teste enviado no Telegram.':'Não consegui enviar no Telegram.', t&&t.ok?undefined:'err'); }).catch(e=>showToast(e.message,'err'));
  }
  if(b.dataset.mimo==='lembrete-teste'){
    if(!confirm('Enviar o e-mail de teste do lembrete só para o seu e-mail de administradora? (o aviso do grupo não é testado)')) return;
    return chamar({acao:'lembrete_teste'}).then(d=>{ const t=d&&d.lembrete_teste; showToast(t&&t.ok?'E-mail de teste enviado.':'Não foi possível enviar o teste.', t&&t.ok?undefined:'err'); }).catch(e=>showToast(e.message,'err'));
  }
  if(b.dataset.mimo==='avisar'){
    const linha = b.closest('[data-mimo-id]'), jaFoi = !!b.dataset.avisado;
    if(!confirm((jaFoi ? 'Essa pessoa JÁ recebeu este aviso. Enviar de novo para ' : 'Enviar o e-mail "Seu cartão presente de Natal chegou" para ') + b.dataset.nome + '?\n\nO e-mail não leva o código nem o PIN, só avisa que o cartão está na área de membros.')) return;
    b.disabled = true;
    return chamar({acao:'avisar_cartao',id:linha.dataset.mimoId,reenviar:jaFoi})
      .then(d=>{ mimo.dados = d; desenhar(); showToast('E-mail enviado para '+b.dataset.nome+'.'); })
      .catch(e=>{ b.disabled = false; showToast(e.message,'err'); });
  }
  if(b.dataset.mimo==='salvar'){
    const linha = b.closest('[data-mimo-id]');
    const q = c => linha.querySelector('[data-campo='+c+']').value;
    const status = q('status'), codigo = q('codigo'), pin = q('pin'), validade = q('validade');
    if(status==='enviado' && (!codigo.trim() || !pin.trim() || !validade)) return showToast('Para marcar como enviado, preencha código, PIN e validade do cartão.','err');
    return carregar({acao:'atualizar',id:linha.dataset.mimoId,status,codigo,pin,validade}).then(()=>showToast('Salvo.'));
  }
});

window.kcMimoAbrir = () => carregar();
})();
