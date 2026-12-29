/* ===== PROPOSTA NO FORMATO NOVO (páginas A4 editáveis) =====
   Abre a proposta (karia_propostas.formato = 'canvas') dentro do OS: 5 páginas A4 (capa, cenário e jornada,
   etapas, investimento, condições). Clique no texto para editar; salva sozinho em karia_propostas.conteudo.
   "Exportar PDF" usa a impressão do navegador (Salvar como PDF, A4, sem margens).
   conteudo = { v:1, tipo:'departamento'|'escritorio', produtos:[...], dados:{...}, t:{ chave:texto editado }, blocos:{...} }
   A KA (ka-proposta) grava os dados; preço, prazo e cláusulas vêm do código dela, nunca do modelo de linguagem.
   Usa do index.html: SB, escH, showToast. Botão no modal do card (pip-prop-btn) via propostaCardAtualizar(). */
(function(){
'use strict';

const K = '/images/favicon-karia.png';
const COR = { cobre:'#B87333', cobre2:'#8F5524', cobre3:'#D49A66', navy:'#0D1F2D', bg:'#F8F6F3', cinza:'#5A6670', linha:'#D9D2C8' };
const MONT = 'font-family:Montserrat,sans-serif';
const SLUG = { diagnostico:'Diagnostico', implantacao:'Implantacao', acompanhamento:'Acompanhamento' };

let row = null, c = null, lista = [], saveT = null, painel = false, estado = 'ok';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const clone = o => JSON.parse(JSON.stringify(o));
const brl = n => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits:2, maximumFractionDigits:2 });
const brl0 = n => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits:0 });
const has = p => (c.produtos || []).includes(p);

const PADRAO = {
  empresa:'Cliente', destinatario:'', numero:'', data:'',
  titulo:'Jornada de\nControladoria\nJurídica',
  cenario_titulo:'Uma empresa em expansão precisa de um jurídico que enxergue a própria operação',
  cenario_texto:'[Descreva o cenário do cliente]',
  cards:[{ t:'[Ponto 1]', d:'' }, { t:'[Ponto 2]', d:'' }, { t:'[Ponto 3]', d:'' }, { t:'[Ponto 4]', d:'' }],
  valor_diag:4000, valor_impl:12000, valor_acomp:2500, parcelas:4,
};
const BLOCOS = { suporte:true };

/* ---------- texto editável ---------- */
function T(k, def, st){
  const v = (c.t && c.t[k] !== undefined) ? c.t[k] : def;
  return `<span class="pe-t" data-k="${esc(k)}" data-d="${esc(def)}" contenteditable="plaintext-only" spellcheck="false"${st ? ` style="${st}"` : ''}>${esc(v)}</span>`;
}

/* ---------- peças comuns ---------- */
const BASE = `box-sizing:border-box;background:${COR.bg};color:${COR.navy};font-family:Poppins,sans-serif;display:flex;flex-direction:column;`;
const foot = n => `<div style="margin-top:auto;display:flex;justify-content:space-between;font-size:11px;color:${COR.cinza}"><span style="display:flex;align-items:center;gap:8px"><img src="${K}" alt="" style="height:15px;width:auto;display:block">KARIA Gestão</span><span>${n}</span></div>`;
const pagina = (n, estilo, corpo, rodape = true) => `<div class="pe-page" style="${BASE}${estilo}">${corpo}${rodape ? foot(n) : ''}</div>`;
const rotulo = t => `<div style="font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:${COR.cobre2}">${t}</div>`;
const num2 = n => String(n).padStart(2, '0');
const ENT = () => c.tipo === 'escritorio' ? 'o escritório' : 'o departamento';

/* ---------- páginas ---------- */
function pCapa(){
  const d = c.dados;
  return `<div class="pe-page" style="box-sizing:border-box;position:relative;overflow:hidden;background:${COR.navy};color:${COR.bg};font-family:Poppins,sans-serif;padding:72px;display:flex;flex-direction:column;justify-content:space-between">
  <svg aria-hidden="true" width="520" height="520" viewBox="0 0 520 520" style="position:absolute;right:-200px;top:-140px"><circle cx="260" cy="260" r="258" fill="none" stroke="#B87333" stroke-width="1.5"/><circle cx="260" cy="260" r="196" fill="none" stroke="#B87333" stroke-width="1.5" opacity=".6"/><circle cx="260" cy="260" r="134" fill="none" stroke="#B87333" stroke-width="1.5" opacity=".35"/></svg>
  <div style="display:flex;flex-direction:column;gap:6px;position:relative">
    <div style="display:flex;align-items:center;gap:16px"><img src="${K}" alt="KARIA Gestão" style="height:54px;width:auto;display:block"><div style="${MONT};font-weight:700;font-size:26px;letter-spacing:.08em">KARIA Gestão</div></div>
    <div style="font-size:13px;color:${COR.cobre3}">Gestão que entrega. Estratégia que transforma.</div>
  </div>
  <div style="display:flex;flex-direction:column;gap:28px;position:relative">
    <div style="width:72px;height:4px;background:${COR.cobre}"></div>
    <div style="font-size:14px;letter-spacing:.22em;text-transform:uppercase;color:${COR.cobre3}">Proposta de consultoria</div>
    <h1 style="margin:0;${MONT};font-weight:700;font-size:54px;line-height:1.1">${T('titulo', d.titulo)}</h1>
    <p style="margin:0;font-weight:300;font-size:20px;line-height:1.5;max-width:500px">${T('subtitulo', `Organização, visibilidade e gestão para ${ENT()} jurídico da ${d.empresa}.`.replace('o departamento jurídico', 'o departamento jurídico').replace('o escritório jurídico', 'o escritório'))}</p>
  </div>
  <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;border-top:1px solid #4A5A68;padding-top:24px;position:relative">
    <div><div style="font-size:12px;color:${COR.cobre3}">Preparada para</div><div style="font-size:15px;font-weight:500">${T('destinatario', d.destinatario)}<br>${T('empresa_capa', d.empresa)}</div></div>
    <div><div style="font-size:12px;color:${COR.cobre3}">Data</div><div style="font-size:15px;font-weight:500">${T('data', d.data)}</div></div>
    <div><div style="font-size:12px;color:${COR.cobre3}">Proposta</div><div style="font-size:15px;font-weight:500">${esc(d.numero)}</div></div>
  </div>
</div>`;
}

function pJornada(n){
  const d = c.dados;
  const passos = [];
  if(has('diagnostico')) passos.push(['Diagnóstico Estruturado', 'Entendemos a operação e ouvimos a equipe. As prioridades de cada fase partem daqui.', '15 a 20 dias úteis', 'j_diag']);
  if(has('implantacao')) passos.push(['Consultoria de Implantação', 'Colocamos a controladoria para funcionar em fases, com reuniões semanais ou quinzenais.', '4 a 5 meses', 'j_impl']);
  if(has('acompanhamento')) passos.push(['Acompanhamento Estratégico', 'Sustentamos o que foi implantado e transformamos dados em decisão.', has('implantacao') ? 'Opcional · mensal, após a implantação' : 'Opcional · mensal', 'j_acomp']);
  const verbos = [];
  if(has('diagnostico')) verbos.push('entendemos');
  if(has('implantacao')) verbos.push('implantamos');
  if(has('acompanhamento')) verbos.push('acompanhamos');
  let intro = verbos.length > 1 ? 'Primeiro ' + verbos[0] + (verbos.length === 3 ? ', depois ' + verbos[1] + ' e então ' + verbos[2] : ' e depois ' + verbos[1]) + '.' : '';
  if(has('acompanhamento') && verbos.length > 1) intro += ' O Acompanhamento é opcional.';
  const palavra = ['', 'uma', 'duas', 'três'][passos.length] || String(passos.length);
  const cards = (d.cards || []).slice(0, 4).map((cd, i) => `<div style="background:#fff;border-radius:10px;padding:14px 18px"><strong>${T('card' + i + 't', cd.t || '')}</strong><br>${T('card' + i + 'd', cd.d || '')}</div>`).join('');
  return pagina(n, 'padding:56px 64px 36px;gap:24px;font-size:13px;line-height:1.6;', `
  <div style="display:flex;flex-direction:column;gap:10px">
    <div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:${COR.cobre2}">O cenário</div>
    <h1 style="margin:0;${MONT};font-size:28px;line-height:1.2">${T('cenario_titulo', d.cenario_titulo)}</h1>
    <p style="margin:0">${T('cenario_texto', d.cenario_texto)}</p>
  </div>
  <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">${cards}</div>
  <div style="display:flex;flex-direction:column;gap:14px">
    <h2 style="margin:0;${MONT};font-size:22px">${T('j_titulo', 'Uma jornada em ' + palavra + ' etapa' + (passos.length > 1 ? 's' : ''))}</h2>
    ${intro ? `<p style="margin:0">${T('j_intro', intro)}</p>` : ''}
    ${passos.map((p, i) => `<div style="display:flex;gap:18px;align-items:flex-start;border-top:2px solid ${COR.cobre};padding-top:14px"><div style="${MONT};font-size:34px;font-weight:300;color:${COR.cobre2};width:56px;line-height:1">${num2(i + 1)}</div><div style="flex:1"><strong style="${MONT};font-size:16px">${T(p[3] + 't', p[0])}</strong><br>${T(p[3] + 'd', p[1])}<br><span style="color:${COR.cobre2}">${T(p[3] + 'p', p[2])}</span></div></div>`).join('')}
  </div>
  <div style="margin-top:auto;background:${COR.navy};color:${COR.bg};border-radius:12px;padding:18px 22px;font-size:12.5px"><strong style="${MONT};color:${COR.cobre3}">Sobre a KARIA Gestão</strong><br>${T('sobre', 'Consultoria especializada em Controladoria Jurídica, nascida na rotina de escritórios de advocacia e com frente dedicada a departamentos jurídicos. Método de diagnóstico e acompanhamento por maturidade para reduzir riscos e ganhar eficiência.')}</div>`);
}

function pEtapas(n){
  let e = 0;
  let h = '';
  if(has('diagnostico')){
    e++;
    h += `${rotulo('Etapa ' + num2(e))}
<h1 style="margin:0;${MONT};font-size:26px;line-height:1.25">Diagnóstico Estruturado</h1>
<p style="margin:0;font-size:13px">${T('e1', 'Antes de implantar, entendemos a operação. Em 15 a 20 dias úteis, ouvimos a equipe, analisamos documentos e mapeamos os fluxos atuais. O Diagnóstico não altera a rotina: entrega o retrato da operação e o plano do que fazer primeiro.')}</p>
<p style="margin:0;font-size:13px;background:#fff;border-radius:10px;padding:14px 18px"><strong>Entregas:</strong> ${T('e1_entregas', 'Mapa de Maturidade, riscos críticos, plano de ação priorizado e apresentação dos resultados.')}</p>`;
  }
  if(has('implantacao')){
    e++;
    const f3 = 'Indicadores, Manual de Controladoria consolidado, ' + (c.blocos.suporte ? 'período de suporte à equipe com os fluxos em uso, ' : '') + 'workshop de boas práticas e encerramento oficial.';
    h += `${rotulo('Etapa ' + num2(e))}
<h2 style="margin:0;${MONT};font-size:26px;line-height:1.25">Implantação da Controladoria Jurídica</h2>
${has('diagnostico') ? `<p style="margin:4px 0 0;${MONT};font-size:17px;line-height:1.35;color:${COR.cobre2}">${T('e2_frase', 'O Diagnóstico diz o que fazer. A Implantação faz acontecer.')}</p>` : ''}
<p style="margin:0;font-size:13px">${T('e2', 'Um projeto com começo, meio e fim, conduzido pela KARIA, com reuniões semanais ou quinzenais. ' + (c.tipo === 'escritorio' ? 'O escritório' : 'O departamento') + ' passa a ter sistema, fluxos definidos, responsáveis claros e dados para decidir.')}</p>
<div style="background:#fff;border-radius:10px;padding:14px 16px">
<div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:${COR.cinza};margin-bottom:6px"><span>Mês 1</span><span>Mês 2</span><span>Mês 3</span><span>Mês 4</span><span>Mês 5</span></div>
<div style="display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px 4px;font-size:11.5px;font-weight:500;color:${COR.bg}">
<div style="grid-column:1/3;grid-row:1;background:${COR.navy};border-radius:6px;padding:5px 10px">1 · Plano e sistema</div>
<div style="grid-column:3/5;grid-row:2;background:${COR.cobre};border-radius:6px;padding:5px 10px">2 · Fluxos e manuais</div>
<div style="grid-column:4/6;grid-row:3;background:${COR.cobre2};border-radius:6px;padding:5px 10px">3 · Indicadores e consolidação</div>
</div>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:12px;padding-top:10px;border-top:1px solid ${COR.linha};font-size:11px;line-height:1.5">
<div><strong>Fase 1</strong><br>${T('fase1', 'Plano de trabalho a partir do Diagnóstico, papéis e canais de entrada definidos e sistema escolhido.')}</div>
<div><strong>Fase 2</strong><br>${T('fase2', 'Fluxos, POPs, manuais e rotinas para cada atividade, incluindo contratos e documentos.')}</div>
<div><strong>Fase 3</strong><br>${T('fase3', f3)}</div>
</div>
<div style="margin-top:8px;font-size:10.5px;color:${COR.cinza}">O detalhamento de cada fase é definido no contrato${has('diagnostico') ? ', a partir do Diagnóstico' : ''}.</div>
</div>
<h3 style="margin:0;${MONT};font-size:17px;line-height:1.25">Como cada fluxo é implantado</h3>
<div style="display:flex;align-items:center;gap:10px">
${['Partimos do Diagnóstico', 'Desenhamos e validamos com a equipe', 'Rodamos a rotina e ajustamos'].map((t, i) => (i ? `<span style="color:${COR.cobre};font-size:18px">→</span>` : '') + `<div style="flex:1;background:#fff;border-radius:10px;border-top:3px solid ${COR.cobre};padding:12px 14px"><span style="${MONT};color:${COR.cobre2};font-size:18px">${num2(i + 1)}</span><br><strong>${T('flux' + i, i === 0 && !has('diagnostico') ? 'Partimos do levantamento da operação' : t)}</strong></div>`).join('')}
</div>
<h3 style="margin:6px 0 0;${MONT};font-size:17px;line-height:1.25">Quem faz o quê</h3>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
<div style="background:#fff;border-radius:10px;padding:12px 16px"><strong style="color:${COR.cobre2}">KARIA</strong><br>${T('quem_karia', 'Conduz cronograma, reuniões, fluxos e manuais.')}</div>
<div style="background:#fff;border-radius:10px;padding:12px 16px"><strong style="color:${COR.cobre2}">Ponto focal do cliente</strong><br>${T('quem_ponto', 'Pessoa com disponibilidade, que leva o projeto e as validações ao gestor.')}</div>
</div>`;
  }
  return pagina(n, 'padding:56px 56px 36px;gap:15px;font-size:12px;line-height:1.55;', h);
}

function pInvest(n){
  const d = c.dados;
  let e = 0;
  if(has('diagnostico')) e++;
  if(has('implantacao')) e++;
  const eAcomp = e + 1;
  let cab;
  if(has('acompanhamento')){
    cab = `<div style="display:flex;flex-direction:column;gap:10px">
    <div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:${COR.cobre2}">Etapa ${num2(eAcomp)}</div>
    <h1 style="margin:0;${MONT};font-size:26px">Acompanhamento Estratégico · Nível Essencial (opcional)</h1>
    <p style="margin:0;background:#fff;border-radius:10px;padding:14px 18px">${T('acomp', (has('implantacao') ? 'Ao fim da implantação, recomendamos iniciar o Acompanhamento de imediato, por no mínimo 3 meses, para consolidar o que foi implantado. ' : 'Recomendamos o Acompanhamento mensal, por no mínimo 3 meses, para sustentar o que for definido. ') + 'Começamos no nível Essencial' + (has('implantacao') ? ', acompanhando os indicadores construídos na Fase 3' : '') + ': painel de indicadores atualizado todo mês até o dia 10, reunião estratégica mensal de 60 minutos, registro executivo de cada reunião e canal de suporte. O nível é reavaliado tecnicamente a cada 3 meses.' + (has('implantacao') ? ' O valor do nível Essencial é mantido para contratação até o encerramento da implantação.' : ''))}</p>
  </div>
  <h2 style="margin:0;${MONT};font-size:22px">Investimento</h2>`;
  } else {
    cab = `<h1 style="margin:0;${MONT};font-size:26px">Investimento</h1>`;
  }
  const cartoes = [];
  let i = 0;
  if(has('diagnostico')){ i++; cartoes.push(`<div style="background:#fff;border-radius:12px;border-top:3px solid ${COR.cobre};padding:16px 16px 14px"><div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${COR.cobre2}">${num2(i)} · Diagnóstico</div><div style="${MONT};font-size:24px;font-weight:600;margin:6px 0">${brl0(d.valor_diag)}</div><div style="font-size:11.5px;color:${COR.cinza}">${T('cond_diag', 'Pagamento antecipado, em até 3 dias após o aceite')}</div></div>`); }
  if(has('implantacao')){ i++; cartoes.push(`<div style="background:#fff;border-radius:12px;border-top:3px solid ${COR.cobre};padding:16px 16px 14px"><div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${COR.cobre2}">${num2(i)} · Implantação</div><div style="${MONT};font-size:24px;font-weight:600;margin:6px 0">${brl0(d.valor_impl)}</div><div style="font-size:11.5px;color:${COR.cinza}">${T('cond_impl', d.parcelas + ' parcelas de ' + brl0(d.valor_impl / d.parcelas) + ' vinculadas às entregas')}</div></div>`); }
  if(has('acompanhamento')){ i++; cartoes.push(`<div style="background:#fff;border-radius:12px;border:1.5px dashed ${COR.cobre};padding:18.5px 16px 14px"><div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${COR.cobre2}">${num2(i)} · Acompanhamento (opcional)</div><div style="${MONT};font-size:24px;font-weight:600;margin:6px 0">${brl0(d.valor_acomp)}<span style="font-size:12px;font-weight:400">/mês</span></div><div style="font-size:11.5px;color:${COR.cinza}">${T('cond_acomp', 'A partir de, no nível Essencial.' + (has('implantacao') ? ' Contrato próprio após a implantação, pré pago até o 5º dia útil' : ' Contrato próprio, pré pago até o 5º dia útil'))}</div></div>`); }
  let parcelas = '';
  if(has('implantacao')){
    const np = Number(d.parcelas) || 4, base = Math.floor((d.valor_impl / np) * 100) / 100;
    const val = k => brl(k === np - 1 ? Math.round((d.valor_impl - base * (np - 1)) * 100) / 100 : base);
    const venc = [
      has('diagnostico') ? 'Na reunião inicial da implantação, em até 10 dias úteis após a apresentação dos resultados do Diagnóstico' : 'Na reunião inicial da implantação',
      'Na conclusão da Fase 1', 'Na conclusão da Fase 2',
      'Na conclusão da Fase 3, com o workshop de boas práticas e o encerramento oficial da consultoria',
    ];
    parcelas = `<h2 style="margin:0;${MONT};font-size:18px">Parcelas da implantação</h2>
  <table class="pe-tab"><thead><tr><th style="width:20%">Parcela</th><th style="width:55%">Vencimento</th><th style="width:25%">Valor</th></tr></thead><tbody>
  ${venc.slice(0, np).map((v, k) => `<tr><td>${k + 1}ª</td><td>${T('venc' + k, v)}</td><td>${val(k)}</td></tr>`).join('')}
  </tbody></table>`;
  }
  const nota = (has('implantacao') ? 'A implantação começa após ' + (has('diagnostico') ? 'a apresentação dos resultados do Diagnóstico e ' : '') + 'a confirmação do plano e do ponto focal. ' : '') + 'Pagamentos via PIX ou boleto bancário, com emissão de nota fiscal.';
  return pagina(n, 'padding:52px 64px 34px;gap:16px;font-size:12.5px;line-height:1.55;', `${cab}
  <div style="display:grid;grid-template-columns:repeat(${cartoes.length || 1},minmax(0,1fr));gap:12px">${cartoes.join('')}</div>
  ${parcelas}
  <p style="margin:0">${T('nota_pgto', nota)}</p>
  <div style="border:2px solid ${COR.cobre};border-radius:12px;padding:16px 20px"><strong style="${MONT}">O investimento remunera o trabalho da KARIA Gestão.</strong><br>${T('nota_invest', 'Sistema jurídico, licenças, migração de dados, integrações e outras ferramentas não estão incluídos e são contratados pela contratante junto aos fornecedores.')}</div>`);
}

function pCond(n){
  const d = c.dados;
  const itens = [];
  itens.push(['Fora do escopo.', 'Execução diária das rotinas, pareceres jurídicos e elaboração do programa de compliance. Solicitações adicionais são tratadas por aditivo.', 'c_escopo']);
  const prazos = (has('diagnostico') ? 'Os prazos do Diagnóstico contam após a confirmação do pagamento e a disponibilização dos documentos e das entrevistas combinadas. ' : '') + (has('implantacao') ? 'O cronograma da implantação é definido em conjunto na reunião inicial da implantação.' : '');
  if(prazos.trim()) itens.push(['Prazos.', prazos.trim(), 'c_prazos']);
  if(has('acompanhamento')) itens.push(['Acompanhamento (opcional).', (has('implantacao') ? 'É formalizado em contrato próprio ao fim da implantação, e a contratação atual cobre ' + [has('diagnostico') ? 'o Diagnóstico' : '', 'a Implantação'].filter(Boolean).join(' e ') + '. ' : 'Se contratado, ') + 'Se contratado, tem vigência mínima de 3 meses, com renovação por prazo indeterminado e rescisão com aviso prévio de 30 dias. Na rescisão antecipada, são devidos os meses restantes do ciclo em curso.', 'c_acomp']);
  if(has('implantacao')) itens.push(['Ponto focal.', 'A implantação depende de uma pessoa destacada pela contratante, com disponibilidade para as reuniões, os testes e as validações.', 'c_ponto']);
  itens.push(['Atendimento.', 'Segunda a sexta, das 08h30 às 12h e das 13h30 às 18h, pelos canais oficiais. Retorno de urgências em até 24 horas úteis e demais demandas em até 48 horas úteis.', 'c_atend']);
  itens.push(['Independência.', 'A KARIA Gestão presta serviços sem vínculo empregatício, societário ou trabalhista com a contratante.', 'c_indep']);
  itens.push(['Validade.', '7 dias corridos a partir do envio.', 'c_valid']);
  const passos = ['Aceite da proposta, por e-mail', 'Assinatura digital do contrato, com esta proposta em anexo', has('diagnostico') ? 'Pagamento do Diagnóstico' : 'Pagamento da primeira parcela', has('diagnostico') ? 'Reunião inicial do Diagnóstico e agenda das entrevistas' : 'Reunião inicial e agenda do projeto'];
  const ic = (p, x) => `<div style="width:34px;height:34px;border-radius:17px;background:${COR.navy};display:flex;align-items:center;justify-content:center;flex:none"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#D49A66" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}${x || ''}</svg></div>`;
  const wpp = `<div style="width:34px;height:34px;border-radius:17px;background:${COR.navy};display:flex;align-items:center;justify-content:center;flex:none"><svg width="17" height="17" viewBox="0 0 24 24" fill="#D49A66"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg></div>`;
  const card = (icone, rot, val) => `<div style="background:#fff;border-radius:12px;padding:11px 16px;display:flex;align-items:center;gap:12px">${icone}<div><div style="font-size:9.5px;letter-spacing:.16em;text-transform:uppercase;color:${COR.cobre2}">${rot}</div><div style="font-size:12.5px;font-weight:500">${val}</div></div></div>`;
  return pagina(n, 'padding:56px 64px 40px;gap:17px;font-size:12.5px;line-height:1.65;', `
  <h1 style="margin:0;${MONT};font-size:26px">Condições</h1>
  <div style="display:flex;flex-direction:column;gap:10px">${itens.map(it => `<div><strong>${it[0]}</strong> ${T(it[2], it[1])}</div>`).join('')}</div>
  <div style="background:#fff;border-radius:12px;padding:20px 24px"><h2 style="margin:0 0 8px;${MONT};font-size:18px">Próximos passos</h2><ol style="margin:0;padding-left:18px">${passos.map((p, i) => `<li>${T('passo' + i, p)}</li>`).join('')}</ol></div>
  <p style="margin:0">${T('fecho', 'Será um prazer caminhar com vocês nessa jornada de organização e gestão do jurídico.')}</p>
  <p style="margin:10px 0 0"><strong>Atenciosamente,</strong><br>${T('assina', 'Nathalya Pereira')}</p>
  <div style="margin-top:auto;border-top:1px solid ${COR.linha};padding-top:20px;display:flex;flex-direction:column;align-items:center;gap:16px">
    <div style="display:flex;align-items:center;gap:12px"><img src="${K}" alt="KARIA Gestão" style="height:38px;width:auto;display:block"><div style="${MONT};font-weight:700;font-size:20px;letter-spacing:.08em">KARIA Gestão</div></div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;width:100%">
      ${card(ic('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'), 'E-mail', 'contato@kariagestao.com')}
      ${card(wpp, 'WhatsApp', '(51) 3376-5996')}
      ${card(ic('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'), 'Site', 'kariagestao.com')}
      ${card(ic('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>', '<circle cx="17.5" cy="6.5" r="0.9" fill="#D49A66" stroke="none"/>'), 'Instagram', '@kariagestao')}
    </div>
  </div>`, false);
}

function paginas(){
  const out = [pCapa()];
  let n = 2;
  out.push(pJornada(n++));
  if(has('diagnostico') || has('implantacao')) out.push(pEtapas(n++));
  out.push(pInvest(n++));
  out.push(pCond(n++));
  return out;
}

/* ---------- normaliza o conteúdo ---------- */
function preparar(cont){
  const x = clone(cont || {});
  x.v = x.v || 1;
  x.tipo = x.tipo || 'departamento';
  x.produtos = (x.produtos && x.produtos.length) ? x.produtos : ['diagnostico', 'implantacao', 'acompanhamento'];
  x.dados = Object.assign(clone(PADRAO), x.dados || {});
  x.t = x.t || {};
  x.blocos = Object.assign(clone(BLOCOS), x.blocos || {});
  return x;
}

/* ---------- interface ---------- */
function garantirOverlay(){
  if($('#pe-overlay')) return;
  if(!document.getElementById('pe-fontes')){
    const l = document.createElement('link');
    l.id = 'pe-fontes'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@300;400;500;600;700&family=Poppins:wght@300;400;500;600&display=swap';
    document.head.appendChild(l);
  }
  const o = document.createElement('div');
  o.id = 'pe-overlay';
  o.innerHTML = '<div class="pe-bar"></div><div class="pe-corpo"><div class="pe-scroll"><div class="pe-paginas"></div></div><div class="pe-side"></div></div>';
  document.body.appendChild(o);
  o.addEventListener('input', e => {
    const el = e.target.closest && e.target.closest('.pe-t');
    if(!el) return;
    const k = el.dataset.k, v = el.textContent;
    if(v === el.dataset.d) delete c.t[k]; else c.t[k] = v;
    agendar(); verificarPaginas();
  });
  o.addEventListener('click', e => {
    const b = e.target.closest('[data-pe]');
    if(!b) return;
    const a = b.dataset.pe;
    if(a === 'fechar') fechar();
    else if(a === 'pdf') exportarPdf();
    else if(a === 'painel'){ painel = !painel; desenharPainel(); }
    else if(a === 'restaurar'){ if(confirm('Voltar todos os textos desta proposta ao texto original?')){ c.t = {}; salvar(); desenharPaginas(); } }
  });
  o.addEventListener('change', e => {
    const f = e.target.closest('[data-f]');
    if(f){ aplicarCampo(f); return; }
    if(e.target.id === 'pe-sel-prop') abrir(e.target.value);
  });
  window.addEventListener('beforeprint', () => { if($('#pe-overlay')?.classList.contains('open')){ window._peTitulo = document.title; document.title = nomeArquivo(); } });
  window.addEventListener('afterprint', () => { if(window._peTitulo){ document.title = window._peTitulo; window._peTitulo = null; } });
}

function nomeArquivo(){
  const d = c.dados;
  const prods = c.produtos || [];
  const slug = (prods.includes('diagnostico') && prods.includes('implantacao') && prods.includes('acompanhamento')) ? 'Jornada-Completa' : prods.map(p => SLUG[p]).join('-');
  const nome = String(d.empresa || 'Cliente').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _-]/g, '').trim().replace(/\s+/g, '_').slice(0, 60);
  const hoje = String(d.data || '').replace(/\//g, '');
  return `${d.numero}_KARIA_Proposta_${slug}_${nome}_${hoje}`;
}

function desenharBarra(){
  const sel = lista.length > 1 ? `<select id="pe-sel-prop">${lista.map(p => `<option value="${p.id}"${p.id === row.id ? ' selected' : ''}>${esc(p.numero)}</option>`).join('')}</select>` : '';
  $('#pe-overlay .pe-bar').innerHTML = `<div class="pe-tit"><strong>${esc(row.numero)}</strong> · ${esc(c.dados.empresa)} ${sel}</div>
    <div class="pe-estado" id="pe-estado"></div><div class="pe-aviso" id="pe-aviso"></div>
    <button data-pe="painel">⚙ Dados e blocos</button><button class="pe-pri" data-pe="pdf">⬇ Exportar PDF</button><button data-pe="fechar">Fechar</button>`;
  mostrarEstado();
}
function mostrarEstado(){
  const e = $('#pe-estado');
  if(e) e.textContent = estado === 'salvando' ? 'Salvando…' : estado === 'erro' ? '⚠ Não salvou' : 'Salvo ✓';
}
function desenharPaginas(){
  const sc = $('#pe-overlay .pe-scroll'), y = sc ? sc.scrollTop : 0;
  $('#pe-overlay .pe-paginas').innerHTML = paginas().join('');
  sc.scrollTop = y;
  verificarPaginas();
}
function verificarPaginas(){
  const ruins = [...document.querySelectorAll('#pe-overlay .pe-page')].map((p, i) => p.scrollHeight > p.clientHeight + 1 ? i + 1 : 0).filter(Boolean);
  const a = $('#pe-aviso');
  if(a) a.textContent = ruins.length ? '⚠ Texto passou do fim da página ' + ruins.join(', ') + ': encurte ou tire um bloco' : '';
}
function campo(rot, f, v, tipo){ return `<label>${rot}<input type="${tipo || 'text'}" data-f="${f}" value="${esc(v)}"></label>`; }
function marca(rot, f, v){ return `<label class="pe-ck"><input type="checkbox" data-f="${f}"${v ? ' checked' : ''}> ${rot}</label>`; }
function desenharPainel(){
  const s = $('#pe-overlay .pe-side'), d = c.dados;
  s.style.display = painel ? 'block' : 'none';
  if(!painel) return;
  s.innerHTML = `<h4>Dados da proposta</h4>
    ${campo('Empresa', 'd.empresa', d.empresa)}${campo('Destinatário', 'd.destinatario', d.destinatario)}${campo('Data', 'd.data', d.data)}
    <h4>Valores (R$)</h4>
    ${campo('Diagnóstico', 'd.valor_diag', d.valor_diag, 'number')}${campo('Implantação (total)', 'd.valor_impl', d.valor_impl, 'number')}${campo('Acompanhamento (mensal)', 'd.valor_acomp', d.valor_acomp, 'number')}
    <h4>Produtos nesta proposta</h4>
    ${marca('Diagnóstico', 'p.diagnostico', has('diagnostico'))}${marca('Implantação', 'p.implantacao', has('implantacao'))}${marca('Acompanhamento (opcional)', 'p.acompanhamento', has('acompanhamento'))}
    <h4>Blocos</h4>
    ${marca('Período de suporte na Fase 3', 'b.suporte', c.blocos.suporte)}
    <button class="pe-rest" data-pe="restaurar">Voltar textos ao original</button>
    <p class="pe-dica">Clique em qualquer texto das páginas para editar. As mudanças salvam sozinhas.</p>`;
}
function aplicarCampo(f){
  const [g, k] = f.dataset.f.split('.');
  if(g === 'd'){ c.dados[k] = f.type === 'number' ? (parseFloat(f.value) || 0) : f.value; }
  else if(g === 'p'){ const set = new Set(c.produtos); if(f.checked) set.add(k); else set.delete(k); c.produtos = ['diagnostico', 'implantacao', 'acompanhamento'].filter(x => set.has(x)); }
  else if(g === 'b'){ c.blocos[k] = f.checked; }
  salvar(); desenharPaginas();
  if(g === 'd' && k === 'empresa') desenharBarra();
}

/* ---------- salvar ---------- */
function agendar(){ estado = 'salvando'; mostrarEstado(); clearTimeout(saveT); saveT = setTimeout(salvar, 900); }
async function salvar(){
  clearTimeout(saveT);
  if(!row) return;
  estado = 'salvando'; mostrarEstado();
  const { error } = await SB.from('karia_propostas').update({ conteudo: c, conteudo_em: new Date().toISOString() }).eq('id', row.id);
  estado = error ? 'erro' : 'ok'; mostrarEstado();
  if(error){ console.error('proposta salvar', error); showToast('Não consegui salvar a proposta', 'err'); }
}

/* ---------- abrir / fechar ---------- */
async function abrir(id){
  garantirOverlay();
  const o = $('#pe-overlay');
  o.classList.add('open'); document.body.classList.add('pe-aberto');
  const { data, error } = await SB.from('karia_propostas').select('id, numero, conteudo, pipeline_id, formato').eq('id', id).maybeSingle();
  if(error || !data || !data.conteudo){ showToast('Esta proposta não tem conteúdo no formato novo', 'err'); fechar(true); return; }
  row = data;
  c = preparar(data.conteudo);
  if(!c.dados.numero) c.dados.numero = data.numero;
  if(!lista.some(p => p.id === id)) lista = [{ id: data.id, numero: data.numero }];
  estado = 'ok';
  desenharBarra(); desenharPaginas(); desenharPainel();
}
async function fechar(semSalvar){
  if(!semSalvar && estado === 'salvando') await salvar();
  document.getElementById('pe-overlay')?.classList.remove('open');
  document.body.classList.remove('pe-aberto');
  row = null; c = null;
}
function exportarPdf(){
  showToast('Na janela de impressão: destino "Salvar como PDF", margens "Nenhuma" e "Gráficos de segundo plano" ligado', 'ok');
  setTimeout(() => window.print(), 300);
}
window.propostaEditorAbrir = abrir;

/* ---------- botão no modal do card ---------- */
window.propostaCardAtualizar = async function(pipelineId){
  const b = document.getElementById('pip-prop-btn');
  if(!b) return;
  lista = [];
  b.style.display = 'none';
  if(!pipelineId) return;
  const { data } = await SB.from('karia_propostas').select('id, numero, status').eq('pipeline_id', pipelineId).eq('formato', 'canvas').order('ano', { ascending: false }).order('seq', { ascending: false }).order('revisao', { ascending: false });
  if(!data || !data.length) return;
  lista = data.map(p => ({ id: p.id, numero: p.numero }));
  b.style.display = 'inline-block';
  b.textContent = '📄 Proposta ' + data[0].numero;
  b.onclick = () => abrir(lista[0].id);
};
})();
