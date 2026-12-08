/* Follow-ups da proposta (karia_pipeline.followups). O banco gera as datas ao entrar em
 * "Proposta enviada" e mantém karia_pipeline.followup igual ao próximo pendente. */
(function(){
  const MODELOS={
    1:'{saudacao}, Dr(a). {nome}, tudo bem?\n\n{quando} enviamos nossa proposta de {servico}, e gostaríamos de confirmar se o e-mail chegou até você.\n\nFicou alguma dúvida sobre o escopo ou as condições? Se preferir, podemos fazer uma conversa rápida de 15 minutos.\n\n{validade7}',
    2:'{saudacao}, Dr(a). {nome}, tudo bem?\n\nPassando para saber se conseguiu avaliar nossa proposta de {servico}.\n\n{validade} Se ainda estiver em análise, nos avise para conversarmos sobre o prazo e as condições.',
    3:'{saudacao}, Dr(a). {nome}, tudo bem?\n\nEstamos organizando nossa agenda de início dos próximos projetos e gostaríamos de saber se o escritório pretende seguir com a proposta de {servico}.\n\nSe houver algum ponto que esteja pesando na decisão, podemos conversar e avaliar juntos.',
    4:'{saudacao}, Dr(a). {nome}, tudo bem?\n\nComo não tivemos retorno, vamos encerrar por aqui o acompanhamento da proposta de {servico}, para não ocupar sua caixa de entrada.\n\nSe o tema voltar à pauta, é só nos chamar. Será um prazer retomar a conversa.',
    retomada:'{saudacao}, Dr(a). {nome}, tudo bem?\n\n{quando} enviamos nossa proposta de {servico} e gostaríamos de saber se conseguiu avaliá-la.\n\nSe o tema ainda estiver em pauta, podemos fazer uma conversa rápida de 15 minutos sobre o momento do escritório e as condições.'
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
    const hoje=iso(new Date()), env=r.followups.enviada_em, val=env?mais(env,7):'', passou=hoje>val;
    const dados={
      saudacao:saudacao(),
      nome:(r.contato?.nome||'').trim().split(/\s+/)[0]||'[nome]',
      servico:SERVICOS[r.produto]||r.produto||'Controladoria Jurídica',
      quando:!env?'Há algum tempo':mais(segunda(env),7)===segunda(hoje)?'Na semana passada':'No dia '+curta(env)+(env.slice(0,4)<hoje.slice(0,4)?'/'+env.slice(0,4):''),
      validade7:env?'A validade de 7 dias '+(passou?'terminou':'termina')+' em '+curta(val)+'.':'',
      validade:env?'A validade dela '+(passou?'terminou em ':'vai até ')+curta(val)+'.':''
    };
    return (item.texto||MODELOS[item.modelo||item.n]||'').replace(/\{(\w+)\}/g,(m,k)=>dados[k]??m);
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

  /* fim de semana e recesso (24/12 a 03/01) vão para o próximo dia útil, como no banco */
  function util(s){
    while([0,6].includes(data(s).getDay())||s.slice(5)>='12-24'||s.slice(5)<='01-03') s=mais(s,1);
    return s;
  }

  /* propostas que já estavam em "Proposta enviada" antes da regra: retomada e encerramento */
  async function criar(r,botao){
    botao.disabled=true;
    const {data:props,error}=await SB.from('karia_propostas').select('enviada_em').eq('pipeline_id',r.id).not('enviada_em','is',null).order('enviada_em',{ascending:false}).limit(1);
    if(error){ botao.disabled=false; showToast('Não foi possível criar: '+error.message,'err'); return; }
    const hoje=iso(new Date()), env=props?.[0]?iso(new Date(props[0].enviada_em)):null;
    const passo=(n,titulo,modelo,dia)=>({n,titulo,modelo,data:util(dia),feito_em:null,texto:null});
    const linha=await fuSalvar(r.id,{enviada_em:env,itens:[passo(1,'Retomada','retomada',hoje),passo(2,'Encerramento',4,mais(hoje,7))]});
    if(!linha){ botao.disabled=false; return; }
    Object.assign(r,linha);
    pipRender();
    if(_pipEditing===r.id){ document.getElementById('pip-followup').value=r.followup||''; fuRender(r); }
  }

  window.fuRender=function(r,aberto){
    const caixa=document.getElementById('pip-fu-wrap'), campo=document.getElementById('pip-followup');
    const l=itens(r), mostra=l.length>0;
    campo.readOnly=mostra&&r.etapa==='Proposta enviada';
    campo.title=campo.readOnly?'Data do próximo follow-up da lista abaixo':'';
    const antiga=!mostra&&r?.etapa==='Proposta enviada';
    caixa.style.display=mostra||antiga?'':'none';
    caixa.textContent='';
    if(antiga){
      caixa.innerHTML='<button type="button" class="btn btn-outline btn-sm">Criar follow-ups</button><div style="font-size:12px;color:#888;margin-top:4px">Retomada hoje e encerramento em 7 dias.</div>';
      const botao=caixa.querySelector('button');
      botao.onclick=()=>criar(r,botao);
    }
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
