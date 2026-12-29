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
const SLUG = { diagnostico:'Diagnostico', implantacao:'Implantacao', terceirizada:'Terceirizada', acompanhamento:'Acompanhamento', controladoria_dedicada:'Controladoria-Dedicada' };
const ORDEM = ['diagnostico', 'implantacao', 'terceirizada', 'acompanhamento', 'controladoria_dedicada'];
const NIVEIS = {
  essencial:{ nome:'Essencial', valor:1500, entregas:['Painel de indicadores atualizado todo mês, até o dia 10', 'Reunião estratégica mensal de 60 minutos', 'Registro Executivo (ata) de cada reunião', 'Canal de suporte'] },
  evolucao:{ nome:'Evolução', valor:2100, entregas:['Painel de indicadores atualizado todo mês, até o dia 10', 'Análise comparativa de tendências', 'Revisão e refino contínuo dos fluxos', 'Definição e acompanhamento de metas e OKRs', 'Reunião estratégica mensal de 90 minutos', 'Registro Executivo (ata) de cada reunião', 'Canal de suporte'] },
  estrategico:{ nome:'Estratégico', valor:3500, entregas:['Painel de indicadores atualizado todo mês, até o dia 10', 'Análise comparativa de tendências', 'Revisão e refino contínuo dos fluxos', 'Definição e acompanhamento de metas e OKRs', 'Suporte a decisões estratégicas do sócio', 'Cenários e planejamento de médio prazo', 'Acompanhamento de expansão e reestruturação', 'Reunião estratégica mensal de 90 minutos', 'Registro Executivo (ata) de cada reunião', 'Canal de suporte e disponibilidade estendida'] },
};
const ESC = () => c.tipo === 'escritorio';
const DED = () => (c.produtos || []).includes('controladoria_dedicada');
const DEP_PADRAO = { valor_diag:4000, valor_impl:12000, valor_acomp:2500, parcelas:4 };
const ESC_PADRAO = { valor_diag:2500, valor_impl:7000, valor_acomp:1500, parcelas:4, valor_avista:6300, valor_terc:3000, nivel:'essencial', pgto_impl:'ambas', dias_onb:20, area_atuacao:'', valor_mensal:6000, software:'', cenario_titulo:'Um escritório que cresce precisa de uma controladoria que acompanhe o ritmo' };

let row = null, c = null, lista = [], saveT = null, painel = false, estado = 'ok';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const clone = o => JSON.parse(JSON.stringify(o));
const brl = n => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits:2, maximumFractionDigits:2 });
const brl0 = n => 'R$ ' + Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits:0 });
const has = p => (c.produtos || []).includes(p);
const d_ = () => c.dados;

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
  if(has('diagnostico')) passos.push(['Diagnóstico Estruturado', 'Entendemos a operação e ouvimos a equipe. As prioridades de cada fase partem daqui.', ESC() ? 'Até 20 dias úteis' : '15 a 20 dias úteis', 'j_diag']);
  if(has('implantacao')) passos.push(['Consultoria de Implantação', 'Colocamos a controladoria para funcionar em fases, com reuniões semanais ou quinzenais.', ESC() ? 'Até 4 meses' : '4 a 5 meses', 'j_impl']);
  if(has('terceirizada')) passos.push(['Controladoria Terceirizada', 'A KARIA assume a rotina diária de publicações, prazos e cadastros, dentro de um escopo fechado.', 'Contínua, após o onboarding', 'j_terc']);
  if(has('acompanhamento')) passos.push(['Acompanhamento Estratégico', 'Sustentamos o que foi implantado e transformamos dados em decisão.', (ESC() ? '' : 'Opcional · ') + (has('implantacao') ? 'mensal, após a implantação' : 'mensal'), 'j_acomp']);
  if(DED()){ passos.length = 0; passos.push(['Onboarding', 'Mapeamos a base, validamos os acessos ao software jurídico e organizamos os fluxos antes de qualquer operação.', 'Até ' + (d.dias_onb || 20) + ' dias úteis', 'j_onb'], ['Estruturação da controladoria', 'Construímos os fluxos, os indicadores, os relatórios e o Manual de Controladoria, em paralelo à operação.', 'Meses 1 a 4, após o onboarding', 'j_estr'], ['Operação diária', 'A KARIA atua como Controller dedicado do escritório: publicações, prazos e cadastros, de segunda a sexta.', 'Contínua, desde o fim do onboarding', 'j_oper']); }
  const verbos = [];
  if(has('diagnostico')) verbos.push('entendemos');
  if(has('implantacao')) verbos.push('implantamos');
  if(has('acompanhamento')) verbos.push('acompanhamos');
  let intro = (verbos.length > 1 && !has('terceirizada')) ? 'Primeiro ' + verbos[0] + (verbos.length === 3 ? ', depois ' + verbos[1] + ' e então ' + verbos[2] : ' e depois ' + verbos[1]) + '.' : '';
  if(has('acompanhamento') && intro && !ESC()) intro += ' O Acompanhamento é opcional.';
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
    const f3 = ESC() ? 'Workshop de boas práticas com toda a equipe, consolidação dos fluxos e encerramento oficial da consultoria.' : 'Indicadores, Manual de Controladoria consolidado, ' + (c.blocos.suporte ? 'período de suporte à equipe com os fluxos em uso, ' : '') + 'workshop de boas práticas e encerramento oficial.';
    const f1 = ESC() ? 'Fluxo 1 (publicações, prazos e protocolos) e Fluxo 2 (demais atividades de controladoria e organização documental), com o Manual de Controladoria.' : 'Plano de trabalho a partir do Diagnóstico, papéis e canais de entrada definidos e sistema escolhido.';
    const f2 = ESC() ? 'Fluxo 3 (indicadores operacionais) e Fluxo 4 (relatórios gerenciais, com base nos indicadores).' : 'Fluxos, POPs, manuais e rotinas para cada atividade, incluindo contratos e documentos.';
    const nm = ESC() ? 4 : 5;
    const meses = Array.from({ length: nm }, (_, i) => `<span>Mês ${i + 1}</span>`).join('');
    const fase0 = ESC() ? `<div style="font-size:11px;line-height:1.5"><strong>Fase 0</strong> · ${T('fase0', has('terceirizada') ? 'Onboarding da Controladoria Terceirizada, até ' + (d_().dias_onb || 20) + ' dias úteis; a Fase 1 inicia ao término do onboarding.' : 'Processo seletivo do Controller Jurídico, com apoio da KARIA (quando aplicável), em até 10 dias úteis após a assinatura. A Fase 1 inicia após a contratação ou a confirmação do profissional existente.')}</div>` : '';
    h += `${rotulo('Etapa ' + num2(e))}
<h2 style="margin:0;${MONT};font-size:26px;line-height:1.25">Implantação da Controladoria Jurídica</h2>
${has('diagnostico') ? `<p style="margin:4px 0 0;${MONT};font-size:17px;line-height:1.35;color:${COR.cobre2}">${T('e2_frase', 'O Diagnóstico diz o que fazer. A Implantação faz acontecer.')}</p>` : ''}
<p style="margin:0;font-size:13px">${T('e2', 'Um projeto com começo, meio e fim, conduzido pela KARIA, com reuniões semanais ou quinzenais. ' + (c.tipo === 'escritorio' ? 'O escritório' : 'O departamento') + ' passa a ter sistema, fluxos definidos, responsáveis claros e dados para decidir.')}</p>
<div style="background:#fff;border-radius:10px;padding:14px 16px">
<div style="display:grid;grid-template-columns:repeat(${nm},minmax(0,1fr));gap:4px;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:${COR.cinza};margin-bottom:6px">${meses}</div>
<div style="display:grid;grid-template-columns:repeat(${nm},minmax(0,1fr));gap:6px 4px;font-size:11.5px;font-weight:500;color:${COR.bg}">
<div style="grid-column:1/3;grid-row:1;background:${COR.navy};border-radius:6px;padding:5px 10px">1 · ${ESC() ? 'Fluxos críticos' : 'Plano e sistema'}</div>
<div style="grid-column:3/${nm === 4 ? 5 : 5};grid-row:2;background:${COR.cobre};border-radius:6px;padding:5px 10px">2 · ${ESC() ? 'Indicadores e gestão' : 'Fluxos e manuais'}</div>
<div style="grid-column:${nm === 4 ? '4/5' : '4/6'};grid-row:3;background:${COR.cobre2};border-radius:6px;padding:5px 10px">3 · ${ESC() ? 'Workshop' : 'Indicadores e consolidação'}</div>
</div>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:12px;padding-top:10px;border-top:1px solid ${COR.linha};font-size:11px;line-height:1.5">
<div><strong>Fase 1</strong><br>${T('fase1', f1)}</div>
<div><strong>Fase 2</strong><br>${T('fase2', f2)}</div>
<div><strong>Fase 3</strong><br>${T('fase3', f3)}</div>
</div>
${fase0 ? `<div style="margin-top:10px;padding-top:8px;border-top:1px solid ${COR.linha}">${fase0}</div>` : ''}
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

function pServicos(n){
  const d = c.dados, nv = NIVEIS[d.nivel] || NIVEIS.essencial;
  const li = (k, arr) => arr.map((t, i) => `<li>${T(k + i, t)}</li>`).join('');
  let h = '';
  if(has('terceirizada')){
    h += `${rotulo('Serviço mensal')}
<h1 style="margin:0;${MONT};font-size:26px;line-height:1.25">Controladoria Jurídica Terceirizada</h1>
<p style="margin:0">${T('t1', 'A KARIA assume a rotina diária de controle de publicações e prazos, dentro de um escopo fechado por área de atuação' + (d.area_atuacao ? ': ' + d.area_atuacao : '') + '. Uma profissional dedicada, contratada e supervisionada pela KARIA, atua como Controller do escritório, sem vínculo com ele.')}</p>
<div style="background:#fff;border-radius:10px;padding:14px 18px"><strong>O que está incluído</strong><ul style="margin:6px 0 0;padding-left:18px">${li('t_inc', ['Leitura e tratativa diária das publicações', 'Lançamento de prazos no software jurídico', 'Cadastro de novos processos', 'Relatório semanal consolidado'])}</ul></div>
<p style="margin:0"><strong>Não inclui:</strong> ${T('t_nao', 'protocolo de petições, cobrança ativa de advogados internos e áreas fora do escopo contratado.')}</p>
<p style="margin:0"><strong>Onboarding.</strong> ${T('t_onb', 'Nenhum serviço operacional inicia antes do onboarding, previsto em até ' + (d.dias_onb || 20) + ' dias úteis a partir ' + (has('diagnostico') ? 'do término do Diagnóstico' : 'da assinatura') + '. A operação começa ao final do onboarding' + (has('implantacao') ? ', e a Fase 1 da Implantação inicia na mesma data.' : '.'))}</p>`;
  }
  if(has('acompanhamento')){
    h += `${rotulo('Serviço mensal')}
<h2 style="margin:${has('terceirizada') ? '8px' : '0'} 0 0;${MONT};font-size:${has('terceirizada') ? 22 : 26}px;line-height:1.25">Acompanhamento Estratégico · Nível ${esc(nv.nome)}</h2>
<p style="margin:0">${T('a1', (has('implantacao') ? 'Incluído nesta proposta, com início após o Workshop (Fase 3), quando o painel de indicadores já existe. ' : 'Acompanhamento consultivo mensal, com início na assinatura. ') + 'A execução diária permanece com o Controller interno ou com a equipe terceirizada. A cada ciclo de 3 meses, os indicadores são reavaliados para manter ou ajustar o nível' + (has('implantacao') ? ' (a Implantação sempre começa no nível Essencial)' : '') + '.')}</p>
<div style="background:#fff;border-radius:10px;padding:14px 18px"><ul style="margin:0;padding-left:18px">${li('a_ent_' + (d.nivel || 'essencial') + '_', nv.entregas)}</ul></div>`;
  }
  return pagina(n, 'padding:56px 56px 36px;gap:15px;font-size:12.5px;line-height:1.6;', h);
}

/* Controladoria Dedicada (contrato único: estruturação + operação diária) */
function pDedEscopo(n){
  const d = c.dados;
  const li = (k, arr) => arr.map((t, i) => `<li>${T(k + i, t)}</li>`).join('');
  const sw = d.software || 'software jurídico do escritório';
  return pagina(n, 'padding:56px 56px 36px;gap:14px;font-size:12.5px;line-height:1.55;', `${rotulo('Escopo do serviço')}
<h1 style="margin:0;${MONT};font-size:26px;line-height:1.25">Controladoria Jurídica Dedicada</h1>
<p style="margin:0">${T('d_modelo', 'A KARIA atua como Controller Jurídico dedicado ' + ENT().replace('o ', 'do ') + ', nos moldes de um profissional interno, com responsabilidade sobre a rotina de prazos e publicações e sobre a construção da estrutura de controladoria. Contrato único, sem módulos contratados separadamente.')}</p>
<h2 style="margin:6px 0 0;${MONT};font-size:18px">1. Estruturação da controladoria</h2>
<p style="margin:0">${T('d_estr', 'Cada fluxo passa por três encontros: levantamento, validação e implantação.')}</p>
<div style="background:#fff;border-radius:10px;padding:12px 18px"><ul style="margin:0;padding-left:18px">${li('d_fl', ['Fluxo 1: Gestão de Publicações, Prazos e Protocolos', 'Fluxo 2: Demais Atividades de Controladoria Jurídica (cadastro, encerramento e auditoria processual, governança do sistema, revisão de manuais e fluxos) e Organização Documental', 'Fluxo 3: Indicadores Operacionais (volumetria de processos e produtividade da equipe)', 'Fluxo 4: Relatórios Gerenciais e dashboards, com base nos indicadores', 'Manual de Controladoria'])}</ul></div>
<h2 style="margin:6px 0 0;${MONT};font-size:18px">2. Operação diária</h2>
<p style="margin:0">${T('d_oper', 'Execução da rotina de controle de prazos e leitura de publicações dos tribunais, de segunda a sexta-feira, no ' + sw + ':')}</p>
<div style="background:#fff;border-radius:10px;padding:12px 18px"><ul style="margin:0;padding-left:18px">${li('d_op', ['Leitura e tratativa diária das publicações dos tribunais', 'Lançamento e controle de prazos no software jurídico', 'Cadastro de novos processos', 'Relatório semanal consolidado ao sócio'])}</ul></div>
<h2 style="margin:6px 0 0;${MONT};font-size:18px">Régua de cadastro de processos</h2>
<p style="margin:0">${T('d_regua', 'Os processos novos são cadastrados por ordem de prioridade, em horas úteis contadas do recebimento:')}</p>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">
${[['Prioridade alta', 'Ações com liminares, despachos com prazo de até 48 horas e audiências próximas.', 'até 24 horas úteis'], ['Prioridade média', 'Ações ajuizadas comuns, sem urgência específica.', 'até 48 horas úteis'], ['Prioridade baixa', 'Ações ajuizadas em massa que não se encaixem nas situações de prioridade alta.', 'até 72 horas úteis']].map((r, i) => `<div style="background:#fff;border-radius:10px;border-top:3px solid ${COR.cobre};padding:12px 14px"><strong>${T('d_rg' + i + 't', r[0])}</strong><br><span style="font-size:11.5px">${T('d_rg' + i + 'd', r[1])}</span><br><span style="color:${COR.cobre2};font-weight:600">${T('d_rg' + i + 'p', r[2])}</span></div>`).join('')}
</div>
<p style="margin:0;font-size:11.5px;color:${COR.cinza}">${T('d_regua_nota', 'Os prazos contam do recebimento pelo canal definido no onboarding e valem como meta de atendimento, acompanhada no relatório semanal. Lotes de processos acima do volume da faixa contratada são tratados como projeto, por aditivo.')}</p>`);
}

function pDedPrazo(n){
  const d = c.dados;
  const li = (k, arr) => arr.map((t, i) => `<li>${T(k + i, t)}</li>`).join('');
  const linhas = [['Onboarding', 'Início', 'Mapeamento da base, acessos e organização dos fluxos (até ' + (d.dias_onb || 20) + ' dias úteis)'], ['Meses 1-2', 'Estruturação', 'Fluxos 1 e 2 e entrega do Manual de Controladoria'], ['Meses 3-4', 'Gestão', 'Fluxos 3 e 4: indicadores operacionais, relatórios gerenciais e dashboards'], ['Contínuo', 'Operação diária', 'Publicações, prazos, cadastros e relatório semanal, desde o fim do onboarding']];
  return pagina(n, 'padding:56px 56px 36px;gap:15px;font-size:12.5px;line-height:1.6;', `${rotulo('Prazo e cronograma')}
<h1 style="margin:0;${MONT};font-size:26px;line-height:1.25">Como o trabalho acontece</h1>
<p style="margin:0"><strong>Onboarding.</strong> ${T('d_onb', 'Nenhum serviço operacional inicia antes do onboarding, previsto em até ' + (d.dias_onb || 20) + ' dias úteis a partir da assinatura, para mapear a base, validar os acessos ao software jurídico e organizar os fluxos. A operação diária começa ao final do onboarding.')}</p>
<p style="margin:0">${T('d_prazo', 'A contratação é por prazo indeterminado, com vigência mínima de 6 meses. A construção da estrutura acontece em paralelo à operação diária, e o cronograma detalhado, com as datas das reuniões e entregas, é ajustado em conjunto na reunião inicial.')}</p>
<table class="pe-tab"><thead><tr><th style="width:20%">Período</th><th style="width:25%">Frente</th><th style="width:55%">Atividades</th></tr></thead><tbody>
${linhas.map((l, k) => `<tr><td>${T('d_cr' + k + 'a', l[0])}</td><td>${T('d_cr' + k + 'b', l[1])}</td><td>${T('d_cr' + k + 'c', l[2])}</td></tr>`).join('')}
</tbody></table>
<p style="margin:0;font-size:11.5px;color:${COR.cinza}">${T('d_cr_nota', 'Os meses indicados contam a partir do término do onboarding.')}</p>
<h2 style="margin:6px 0 0;${MONT};font-size:18px">Fora do escopo</h2>
<div style="background:#fff;border-radius:10px;padding:12px 18px"><ul style="margin:0;padding-left:18px">${li('d_fora', ['Órgãos administrativos (por exemplo, órgãos ambientais municipais, estaduais e federais), exceto quando as publicações e os andamentos estejam automatizados dentro do software jurídico do escritório', 'Protocolo de petições', 'Cobrança ativa de advogados internos', 'Qualquer atividade não prevista nesta proposta, tratada como solicitação adicional, mediante novo orçamento ou aditivo'])}</ul></div>`);
}

function pDedInvest(n){
  const d = c.dados, m = Number(d.valor_mensal) || 0;
  const faixas = [['1', 'até 30', 'até 15', m], ['2', '31 a 37', '16 a 18', m + 500], ['3', '38 a 45', 'acima de 18', m + 1000]];
  return pagina(n, 'padding:52px 64px 34px;gap:16px;font-size:12.5px;line-height:1.55;', `<h1 style="margin:0;${MONT};font-size:26px">Investimento</h1>
  <div style="background:#fff;border-radius:12px;border-top:3px solid ${COR.cobre};padding:16px 20px"><div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${COR.cobre2}">Controladoria Jurídica Dedicada</div><div style="${MONT};font-size:28px;font-weight:600;margin:6px 0">${brl0(m)}<span style="font-size:13px;font-weight:400">/mês</span></div><div style="font-size:11.5px;color:${COR.cinza}">${T('d_cond', 'Valor mensal fechado, pré-pago, na faixa 1 de volume')}</div></div>
  <h2 style="margin:0;${MONT};font-size:18px">Faixas de volume</h2>
  <p style="margin:0">${T('d_faixa_t', 'O valor acima corresponde à faixa 1. Se o volume do escritório crescer, o valor acompanha a faixa correspondente.')}</p>
  <table class="pe-tab"><thead><tr><th style="width:12%">Faixa</th><th style="width:28%">Publicações por dia</th><th style="width:28%">Cadastros por dia</th><th style="width:32%">Valor mensal</th></tr></thead><tbody>
  ${faixas.map(f => `<tr><td>${f[0]}</td><td>${f[1]}</td><td>${f[2]}</td><td>${brl(f[3])}</td></tr>`).join('')}
  </tbody></table>
  <p style="margin:0;font-size:11.5px">${T('d_faixa_n', 'A faixa é apurada pela média diária do mês. Ultrapassando o limite da faixa por dois meses consecutivos, o valor passa para a faixa seguinte a partir do mês subsequente. Acima de 45 publicações por dia, o valor é revisto por aditivo.')}</p>
  <h2 style="margin:0;${MONT};font-size:18px">Forma de pagamento</h2>
  <table class="pe-tab"><thead><tr><th style="width:30%">Item</th><th style="width:45%">Vencimento</th><th style="width:25%">Valor</th></tr></thead><tbody>
  <tr><td>${T('d_pg0a', '1ª mensalidade')}</td><td>${T('d_pg0b', 'Na assinatura (cobre da assinatura ao último dia do mês seguinte)')}</td><td>${brl(m)}</td></tr>
  <tr><td>${T('d_pg1a', 'Demais mensalidades')}</td><td>${T('d_pg1b', 'Todo dia 1º, pré-pago')}</td><td>${brl(m)}</td></tr>
  </tbody></table>
  <p style="margin:0">${T('d_pgto', 'Pagamentos via PIX ou boleto bancário, com emissão de nota fiscal. Em caso de atraso, aplicam-se multa de 2% e juros de 1% ao mês, com suspensão da execução dos serviços até a regularização.')}</p>
  <div style="border:2px solid ${COR.cobre};border-radius:12px;padding:16px 20px;margin-top:auto"><strong style="${MONT}">O investimento remunera o trabalho da KARIA Gestão.</strong><br>${T('nota_invest', 'Sistema jurídico, licenças, migração de dados, integrações e outras ferramentas não estão incluídos e são contratados pela contratante junto aos fornecedores.')}</div>`);
}

function pInvest(n){
  if(DED()) return pDedInvest(n);
  const d = c.dados;
  let e = 0;
  if(has('diagnostico')) e++;
  if(has('implantacao')) e++;
  const eAcomp = e + 1;
  let cab;
  if(has('acompanhamento') && !ESC()){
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
  if(has('implantacao')){ i++; cartoes.push(`<div style="background:#fff;border-radius:12px;border-top:3px solid ${COR.cobre};padding:16px 16px 14px"><div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${COR.cobre2}">${num2(i)} · Implantação</div><div style="${MONT};font-size:24px;font-weight:600;margin:6px 0">${brl0(d.valor_impl)}</div><div style="font-size:11.5px;color:${COR.cinza}">${T('cond_impl', d.parcelas + ' parcelas de ' + brl0(d.valor_impl / d.parcelas) + ' vinculadas às entregas' + (ESC() && d.pgto_impl !== 'parcelado' ? ' · ou ' + brl0(d.valor_avista) + ' à vista (10% de desconto)' : ''))}</div></div>`); }
  if(has('terceirizada')){ i++; cartoes.push(`<div style="background:#fff;border-radius:12px;border-top:3px solid ${COR.cobre};padding:16px 16px 14px"><div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${COR.cobre2}">${num2(i)} · Terceirizada</div><div style="${MONT};font-size:24px;font-weight:600;margin:6px 0">${brl0(d.valor_terc)}<span style="font-size:12px;font-weight:400">/mês</span></div><div style="font-size:11.5px;color:${COR.cinza}">${T('cond_terc', 'Taxa de implantação de 1 mensalidade, paga na assinatura. Mensalidade pré-paga, todo dia 1º')}</div></div>`); }
  if(has('acompanhamento')){ i++; const opc = !ESC(); cartoes.push(`<div style="background:#fff;border-radius:12px;${opc ? `border:1.5px dashed ${COR.cobre};padding:18.5px 16px 14px` : `border-top:3px solid ${COR.cobre};padding:16px 16px 14px`}"><div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:${COR.cobre2}">${num2(i)} · Acompanhamento${opc ? ' (opcional)' : ''}</div><div style="${MONT};font-size:24px;font-weight:600;margin:6px 0">${brl0(d.valor_acomp)}<span style="font-size:12px;font-weight:400">/mês</span></div><div style="font-size:11.5px;color:${COR.cinza}">${T('cond_acomp', ESC() ? 'Nível ' + (NIVEIS[d.nivel] || NIVEIS.essencial).nome + ', pré-pago até o 5º dia útil' + (has('implantacao') ? ', a partir do Workshop' : '') : 'A partir de, no nível Essencial.' + (has('implantacao') ? ' Contrato próprio após a implantação, pré pago até o 5º dia útil' : ' Contrato próprio, pré pago até o 5º dia útil'))}</div></div>`); }
  let parcelas = '';
  if(has('implantacao') && !(ESC() && d.pgto_impl === 'avista')){
    const np = Number(d.parcelas) || 4, base = Math.floor((d.valor_impl / np) * 100) / 100;
    const val = k => brl(k === np - 1 ? Math.round((d.valor_impl - base * (np - 1)) * 100) / 100 : base);
    const venc = ESC() ? ['Na assinatura do contrato', 'Na conclusão da Fase 1', 'Na conclusão da Fase 2', 'Na realização do Workshop (Fase 3)'] : [
      has('diagnostico') ? 'Na reunião inicial da implantação, em até 10 dias úteis após a apresentação dos resultados do Diagnóstico' : 'Na reunião inicial da implantação',
      'Na conclusão da Fase 1', 'Na conclusão da Fase 2',
      'Na conclusão da Fase 3, com o workshop de boas práticas e o encerramento oficial da consultoria',
    ];
    parcelas = `<h2 style="margin:0;${MONT};font-size:18px">Parcelas da implantação</h2>
  <table class="pe-tab"><thead><tr><th style="width:20%">Parcela</th><th style="width:55%">Vencimento</th><th style="width:25%">Valor</th></tr></thead><tbody>
  ${venc.slice(0, np).map((v, k) => `<tr><td>${k + 1}ª</td><td>${T('venc' + k, v)}</td><td>${val(k)}</td></tr>`).join('')}
  </tbody></table>`;
  }
  if(ESC() && (has('terceirizada') || has('acompanhamento'))){
    const linhas = [];
    if(has('terceirizada')){ linhas.push(['Taxa de implantação da Terceirizada', 'Na assinatura (equivale a 1 mensalidade; cobre da assinatura ao último dia do mês seguinte)', brl(d.valor_terc)]); linhas.push(['Mensalidade da Terceirizada', 'Todo dia 1º, após o período coberto pela taxa', brl(d.valor_terc)]); }
    if(has('acompanhamento')){ linhas.push(['1ª mensalidade do Acompanhamento', has('implantacao') ? 'Na conclusão do Workshop (Fase 3)' : 'Na assinatura', brl(d.valor_acomp)]); linhas.push(['Demais mensalidades do Acompanhamento', 'Até o 5º dia útil de cada mês', brl(d.valor_acomp)]); }
    parcelas += `<h2 style="margin:0;${MONT};font-size:18px">Serviços mensais</h2>
  <table class="pe-tab"><thead><tr><th style="width:30%">Item</th><th style="width:45%">Vencimento</th><th style="width:25%">Valor</th></tr></thead><tbody>
  ${linhas.map((l, k) => `<tr><td>${T('mens' + k + 'a', l[0])}</td><td>${T('mens' + k + 'b', l[1])}</td><td>${l[2]}</td></tr>`).join('')}
  </tbody></table>`;
  }
  const nota = (has('implantacao') ? 'A implantação começa após ' + (has('diagnostico') ? 'a apresentação dos resultados do Diagnóstico e ' : '') + 'a confirmação do plano e do ponto focal. ' : '') + 'Pagamentos via PIX ou boleto bancário, com emissão de nota fiscal.';
  return pagina(n, 'padding:52px 64px 34px;gap:16px;font-size:12.5px;line-height:1.55;', `${cab}
  <div style="display:grid;grid-template-columns:repeat(${Math.min(cartoes.length || 1, cartoes.length > 3 ? 2 : 3)},minmax(0,1fr));gap:12px">${cartoes.join('')}</div>
  ${parcelas}
  <p style="margin:0">${T('nota_pgto', nota)}</p>
  <div style="border:2px solid ${COR.cobre};border-radius:12px;padding:16px 20px"><strong style="${MONT}">O investimento remunera o trabalho da KARIA Gestão.</strong><br>${T('nota_invest', 'Sistema jurídico, licenças, migração de dados, integrações e outras ferramentas não estão incluídos e são contratados pela contratante junto aos fornecedores.')}</div>`);
}

function pCond(n){
  const d = c.dados;
  const itens = [];
  if(DED()){
    itens.push(['Vigência.', 'Vigência mínima de 6 meses, com renovação por prazo indeterminado. Serviço pré-pago; a mensalidade vence todo dia 1º.', 'c_vig']);
    itens.push(['Rescisão.', 'Aviso prévio de 30 dias. Na rescisão antecipada, são devidos os meses restantes do ciclo em curso.', 'c_resc']);
    itens.push(['Reajuste.', 'Após os 6 meses de vigência, reajuste anual pelo IPCA no aniversário do contrato.', 'c_reaj']);
    itens.push(['Atividades adicionais.', 'Atividades fora do escopo descrito são orçadas à parte, por aditivo, antes de serem executadas.', 'c_adic']);  } else if(ESC()) itens.push(['Fora do escopo.', has('terceirizada') ? 'Protocolo de petições, cobrança ativa de advogados internos e áreas fora do escopo contratado. Solicitações adicionais são tratadas por aditivo.' : has('implantacao') ? 'Execução operacional diária das rotinas implantadas, que deve ser feita por profissional interno do escritório. Solicitações adicionais são tratadas por aditivo.' : 'Execução operacional, implantação, treinamento e acompanhamento contínuo, quando não contratados nesta proposta. Solicitações adicionais são tratadas por aditivo.', 'c_escopo']);
  else itens.push(['Fora do escopo.', 'Execução diária das rotinas, pareceres jurídicos e elaboração do programa de compliance. Solicitações adicionais são tratadas por aditivo.', 'c_escopo']);
  const prazos = (has('diagnostico') ? 'Os prazos do Diagnóstico contam após a confirmação do pagamento e a disponibilização dos documentos e das entrevistas combinadas. ' : '') + (has('implantacao') ? 'O cronograma da implantação é definido em conjunto na reunião inicial da implantação.' : '');
  if(prazos.trim()) itens.push(['Prazos.', prazos.trim(), 'c_prazos']);
  if(ESC() && (has('terceirizada') || has('acompanhamento'))) itens.push(['Serviços mensais.', 'Vigência mínima de 6 meses, com renovação por prazo indeterminado. Serviços pré-pagos' + (has('terceirizada') ? ': a Terceirizada vence todo dia 1º' : '') + (has('acompanhamento') ? (has('terceirizada') ? '; o Acompanhamento, até o 5º dia útil' : ': a mensalidade vence até o 5º dia útil') : '') + '. Rescisão com aviso prévio de 30 dias; na rescisão antecipada, são devidos os meses restantes do ciclo em curso.' + (has('terceirizada') ? ' Após os 6 meses, reajuste anual pelo IPCA.' : ''), 'c_mensal']);
  if(!ESC() && has('acompanhamento')) itens.push(['Acompanhamento (opcional).', (has('implantacao') ? 'É formalizado em contrato próprio ao fim da implantação, e a contratação atual cobre ' + [has('diagnostico') ? 'o Diagnóstico' : '', 'a Implantação'].filter(Boolean).join(' e ') + '. ' : 'Se contratado, ') + 'Se contratado, tem vigência mínima de 3 meses, com renovação por prazo indeterminado e rescisão com aviso prévio de 30 dias. Na rescisão antecipada, são devidos os meses restantes do ciclo em curso.', 'c_acomp']);
  if(ESC() && has('implantacao') && !has('terceirizada')) itens.push(['Controller interno.', 'A implantação pressupõe um Controller Jurídico interno dedicado à operação das rotinas. Se o escritório ainda não tem esse profissional, a contratação é condição prévia, e a KARIA apoia o processo seletivo, com prazo limite de 20 dias úteis após a assinatura.', 'c_ctrl']);
  if(ESC() && has('implantacao')) itens.push(['Sistema jurídico.', 'Se houver migração de sistema, a decisão deve estar tomada antes do início da implantação. O investimento no software é de responsabilidade do escritório.', 'c_sist']);
  if(has('implantacao')) itens.push(['Ponto focal.', 'A implantação depende de uma pessoa destacada pela contratante, com disponibilidade para as reuniões, os testes e as validações.', 'c_ponto']);
  itens.push(['Atendimento.', 'Segunda a sexta, das 08h30 às 12h e das 13h30 às 18h, pelos canais oficiais. Retorno de urgências em até 24 horas úteis e demais demandas em até 48 horas úteis.', 'c_atend']);
  itens.push(['Independência.', 'A KARIA Gestão presta serviços sem vínculo empregatício, societário ou trabalhista com a contratante.', 'c_indep']);
  itens.push(['Validade.', '7 dias corridos a partir do envio.', 'c_valid']);
  const passos = DED() ? ['Aceite da proposta, por e-mail', 'Assinatura digital do contrato, com esta proposta em anexo', 'Pagamento da 1ª mensalidade', 'Reunião inicial e início do onboarding'] : ESC() && has('terceirizada') && !has('diagnostico') ? ['Aceite da proposta, por e-mail', 'Assinatura digital do contrato, com esta proposta em anexo', 'Pagamento da taxa de implantação' + (has('implantacao') ? ' e da 1ª parcela da Implantação' : ''), 'Reunião inicial e início do onboarding'] : ['Aceite da proposta, por e-mail', 'Assinatura digital do contrato, com esta proposta em anexo', has('diagnostico') ? 'Pagamento do Diagnóstico' : 'Pagamento da primeira parcela', has('diagnostico') ? 'Reunião inicial do Diagnóstico e agenda das entrevistas' : 'Reunião inicial e agenda do projeto'];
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
  if(DED()){ out.push(pDedEscopo(n++)); out.push(pDedPrazo(n++)); }
  else {
    if(has('diagnostico') || has('implantacao')) out.push(pEtapas(n++));
    if(ESC() && (has('terceirizada') || has('acompanhamento'))) out.push(pServicos(n++));
  }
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
  x.notas = x.notas || [];
  x.dados = Object.assign(clone(PADRAO), x.tipo === 'escritorio' ? clone(ESC_PADRAO) : {}, x.dados || {});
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
  const slug = prods.length >= 3 ? 'Jornada-Completa' : prods.map(p => SLUG[p]).join('-');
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
    ${DED() ? `<h4>Controladoria Dedicada</h4>${campo('Valor mensal, faixa 1 (R$)', 'd.valor_mensal', d.valor_mensal, 'number')}${campo('Software jurídico', 'd.software', d.software)}${campo('Dias úteis do onboarding', 'd.dias_onb', d.dias_onb, 'number')}<p class="pe-dica">As faixas 2 e 3 somam R$ 500 e R$ 1.000 ao valor mensal.</p>` : `<h4>Valores (R$)</h4>
    ${campo('Diagnóstico', 'd.valor_diag', d.valor_diag, 'number')}${campo('Implantação (total)', 'd.valor_impl', d.valor_impl, 'number')}${ESC() ? campo('Implantação à vista', 'd.valor_avista', d.valor_avista, 'number') + campo('Terceirizada (mensal)', 'd.valor_terc', d.valor_terc, 'number') : ''}${campo('Acompanhamento (mensal)', 'd.valor_acomp', d.valor_acomp, 'number')}`}
    ${DED() ? '' : `<h4>Produtos nesta proposta</h4>
    ${marca('Diagnóstico', 'p.diagnostico', has('diagnostico'))}${marca('Implantação', 'p.implantacao', has('implantacao'))}${ESC() ? marca('Controladoria Terceirizada', 'p.terceirizada', has('terceirizada')) : ''}${marca(ESC() ? 'Acompanhamento' : 'Acompanhamento (opcional)', 'p.acompanhamento', has('acompanhamento'))}`}
    ${DED() ? '' : ESC() ? `<h4>Escritório</h4>
    <label>Nível do Acompanhamento<select data-f="d.nivel">${Object.keys(NIVEIS).map(k => `<option value="${k}"${d.nivel === k ? ' selected' : ''}>${NIVEIS[k].nome}</option>`).join('')}</select></label>
    <label>Pagamento da Implantação<select data-f="d.pgto_impl">${[['ambas', 'Mostrar parcelado e à vista'], ['parcelado', 'Só parcelado (4x)'], ['avista', 'Só à vista']].map(o => `<option value="${o[0]}"${d.pgto_impl === o[0] ? ' selected' : ''}>${o[1]}</option>`).join('')}</select></label>
    ${campo('Área de atuação (Terceirizada)', 'd.area_atuacao', d.area_atuacao)}${campo('Dias úteis do onboarding', 'd.dias_onb', d.dias_onb, 'number')}` : `<h4>Blocos</h4>
    ${marca('Período de suporte na Fase 3', 'b.suporte', c.blocos.suporte)}`}
    ${(c.notas || []).length ? `<h4 style="color:#B03A2E">Notas internas (não vão para o PDF)</h4><ul class="pe-notas">${c.notas.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    <button class="pe-rest" data-pe="restaurar">Voltar textos ao original</button>
    <p class="pe-dica">Clique em qualquer texto das páginas para editar. As mudanças salvam sozinhas.</p>`;
}
function aplicarCampo(f){
  const [g, k] = f.dataset.f.split('.');
  if(g === 'd'){ c.dados[k] = f.type === 'number' ? (parseFloat(f.value) || 0) : f.value; if(k === 'nivel' && NIVEIS[f.value]) c.dados.valor_acomp = NIVEIS[f.value].valor; }
  else if(g === 'p'){ const set = new Set(c.produtos); if(f.checked) set.add(k); else set.delete(k); c.produtos = ORDEM.filter(x => set.has(x)); }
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
  painel = (c.notas || []).length > 0;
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
