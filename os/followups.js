/* Follow-ups da proposta (karia_pipeline.followups). O banco gera as datas ao entrar em
 * "Proposta enviada" e mantém karia_pipeline.followup igual ao próximo pendente. */
(function(){
  const MODELOS={
    1:'{saudacao}, Dr(a). {nome}, tudo bem?\n\n{quando} enviamos nossa proposta de {servico}, e gostaríamos de confirmar se o e-mail chegou até você.\n\nFicou alguma dúvida sobre o escopo ou as condições? Se preferir, podemos fazer uma conversa rápida de 15 minutos.\n\n{validade7}',
    2:'{saudacao}, Dr(a). {nome}, tudo bem?\n\nPassando para saber se conseguiu avaliar nossa proposta de {servico}.\n\n{validade} Se ainda estiver em análise, nos avise para conversarmos sobre o prazo e as condições.',
    3:'{saudacao}, Dr(a). {nome}, tudo bem?\n\nEstamos organizando nossa agenda de início dos próximos projetos e gostaríamos de saber se o escritório pretende seguir com a proposta de {servico}.\n\nSe houver algum ponto que esteja pesando na decisão, podemos conversar e avaliar juntos.',
    4:'{saudacao}, Dr(a). {nome}, tudo bem?\n\nComo não tivemos retorno, vamos encerrar por aqui o acompanhamento da proposta de {servico}, para não ocupar sua caixa de entrada.\n\nSe o tema voltar à pauta, é só nos chamar. Será um prazer retomar a conversa.'
  };
  const SERVICOS={
    'Controladoria Terceirizada':'Controladoria Jurídica Terceirizada',
    'Acompanhamento Estratégico — Essencial':'Acompanhamento Estratégico',
    'Acompanhamento Estratégico — Evolução':'Acompanhamento Estratégico',
    'Acompanhamento Estratégico — Estratégico':'Acompanhamento Estratégico'
  };

  const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const data=s=>{ const [a,m,d]=s.split('-').map(Number); return new Date(a,m-1,d); };
  const mais=(s,n)=>{ const d=data(s); d.setDate(d.getDate()+n); return iso(d); };
  const curta=s=>s.slice(8,10)+'/'+s.slice(5,7);
  const segunda=s=>mais(s,-((data(s).getDay()+6)%7));
  const saudacao=()=>{ const h=new Date().getHours(); return h<12?'Bom dia':h<18?'Boa tarde':'Boa noite'; };
  const itens=r=>r?.followups?.itens||[];

  function texto(r,item){
    const hoje=iso(new Date()), env=r.followups.enviada_em, val=mais(env,7), passou=hoje>val;
    const dados={
      saudacao:saudacao(),
      nome:(r.contato?.nome||'').trim().split(/\s+/)[0]||'[nome]',
      servico:SERVICOS[r.produto]||r.produto||'Controladoria Jurídica',
      quando:mais(segunda(env),7)===segunda(hoje)?'Na semana passada':'No dia '+curta(env),
      validade7:'A validade de 7 dias '+(passou?'terminou':'termina')+' em '+curta(val)+'.',
      validade:'A validade dela '+(passou?'terminou em ':'vai até ')+curta(val)+'.'
    };
    return (item.texto||MODELOS[item.n]||'').replace(/\{(\w+)\}/g,(m,k)=>dados[k]??m);
  }

  /* todos feitos há 7 dias ou mais e o card ainda em Proposta enviada */
  function decidir(r){
    const l=itens(r);
    if(r.etapa!=='Proposta enviada'||!l.length||l.some(i=>!i.feito_em)) return false;
    return iso(new Date())>=mais(l.map(i=>i.feito_em).sort().pop(),7);
  }

  window.fuTag=function(r){
    const l=itens(r);
    if(r.etapa!=='Proposta enviada'||!l.length) return '';
    if(decidir(r)) return '<span class="card__tag fu alert">Sem retorno: decidir</span>';
    return `<span class="card__tag">Follow-ups ${l.filter(i=>i.feito_em).length}/${l.length}</span>`;
  };

  /* grava a lista e devolve a linha já com a data do próximo follow-up calculada pelo banco */
  window.fuSalvar=async function(id,followups){
    const {data:linha,error}=await SB.from('karia_pipeline').update({followups}).eq('id',id).select('followup,followups').single();
    if(error){ showToast('Não foi possível salvar: '+error.message,'err'); return null; }
    return linha;
  };

  window.fuRender=function(r,aberto){
    const caixa=document.getElementById('pip-fu-wrap'), campo=document.getElementById('pip-followup');
    const l=itens(r), mostra=l.length>0;
    campo.readOnly=mostra&&r.etapa==='Proposta enviada';
    campo.title=campo.readOnly?'Data do próximo follow-up da lista abaixo':'';
    caixa.style.display=mostra?'':'none';
    caixa.textContent='';
    if(!mostra) return;

    const proximo=l.find(i=>!i.feito_em);
    if(aberto===undefined) aberto=proximo?.n;
    caixa.insertAdjacentHTML('beforeend','<label class="form-label">Follow-ups da proposta</label>');
    if(decidir(r)) caixa.insertAdjacentHTML('beforeend','<div style="font-size:12px;color:var(--red);margin-bottom:8px">Todos os follow-ups foram feitos. Se não houve retorno, decida se o card vai para Perdido.</div>');

    async function mudar(n,campos,manter){
      const novo={...r.followups,itens:l.map(i=>i.n===n?{...i,...campos}:i)};
      const linha=await fuSalvar(r.id,novo);
      if(!linha) return fuRender(r,aberto);
      Object.assign(r,linha);
      campo.value=r.followup||'';
      pipRender();
      if(_pipEditing===r.id) fuRender(r,manter);
    }

    l.forEach(item=>{
      const linha=document.createElement('div');
      linha.style.cssText='border:1px solid #e8e4dd;border-radius:6px;padding:8px 10px;margin-bottom:6px;background:#faf9f7';
      linha.innerHTML=`
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:8px;flex:1;min-width:180px;font-size:13px;cursor:pointer">
            <input type="checkbox" data-fu="feito" ${item.feito_em?'checked':''}>
            <span style="${item.feito_em?'color:#999;text-decoration:line-through':''}">${item.n}. ${escH(item.titulo)}</span>
          </label>
          ${item.feito_em
            ?`<span style="font-size:12px;color:#888">feito em ${curta(item.feito_em)}</span>`
            :`<input type="date" class="form-control" data-fu="data" aria-label="Data do follow-up ${item.n}" value="${escH(item.data)}" style="width:150px;padding:4px 8px;font-size:12px">`}
          <button type="button" class="btn btn-ghost btn-sm" data-fu="abrir">${aberto===item.n?'Ocultar':'Texto'}</button>
        </div>
        <div data-fu="corpo" style="display:${aberto===item.n?'block':'none'};margin-top:8px">
          <textarea class="form-control" rows="9" aria-label="Texto do follow-up ${item.n}" style="font-size:12px;line-height:1.5"></textarea>
          <div style="display:flex;gap:8px;margin-top:6px">
            <button type="button" class="btn btn-primary btn-sm" data-fu="copiar">Copiar</button>
            <button type="button" class="btn btn-outline btn-sm" data-fu="guardar">Salvar texto</button>
          </div>
        </div>`;
      const el=n=>linha.querySelector(`[data-fu="${n}"]`), area=linha.querySelector('textarea');
      area.value=texto(r,item);
      el('feito').onchange=e=>mudar(item.n,{feito_em:e.target.checked?iso(new Date()):null});
      if(el('data')) el('data').onchange=e=>{ if(e.target.value) mudar(item.n,{data:e.target.value},aberto); };
      el('abrir').onclick=()=>{
        const abre=el('corpo').style.display==='none';
        el('corpo').style.display=abre?'block':'none';
        el('abrir').textContent=abre?'Ocultar':'Texto';
      };
      el('copiar').onclick=async()=>{
        try{ await navigator.clipboard.writeText(area.value); showToast('Texto copiado!'); }
        catch(e){ area.select(); showToast('Selecione e copie o texto','err'); }
      };
      el('guardar').onclick=async()=>{
        /* a saudação volta a ser variável para acompanhar a hora da próxima cópia */
        await mudar(item.n,{texto:area.value.replace(/^(Bom dia|Boa tarde|Boa noite)/,'{saudacao}')},item.n);
        showToast('Texto salvo!');
      };
      caixa.appendChild(linha);
    });
  };
})();
