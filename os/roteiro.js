/* Roteiro da reunião de closer dentro do card do pipeline (KARIA OS).
 * Abre por rtOpen(pipelineId). Salva sozinho em karia_pipeline.roteiro (RLS por usuário).
 * Regras do painel = playbook de propostas. NÃO há valores em reais aqui: este arquivo é público (GitHub Pages).
 * Dados do lead entram na tela só por textContent/value (nunca por innerHTML). */
(function () {
  'use strict';
  var NIVEIS = ['', 'Essencial', 'Evolução', 'Estratégico'];

  var CAMPOS = [
    { id: 'ctx', titulo: 'Antes de entrar', pergunta: null, grupos: [
      { campo: 'hist', rot: 'Histórico com a KARIA (vem do CRM)', ops: [['nenhum', 'Nunca contratou'], ['diagnostico', 'Já fez Diagnóstico'], ['implantacao', 'Já fez Implantação']] }] },
    { id: 'p1', titulo: '1 · Cenário, dor e urgência', pergunta: 'Conta como está a operação jurídica hoje e o que te fez procurar a gente agora?', grupos: [
      { campo: 'urg', rot: 'Urgência', ops: [['nao', 'Sem urgência'], ['sim', 'Urgência real (prazo apertado, saída de Controller, risco imediato)']] }] },
    { id: 'p2', titulo: '2 · Controller', pergunta: 'Vocês têm um Controller hoje? Ele é mais sênior ou júnior? Está saindo, ou vão contratar?', grupos: [
      { campo: 'ctrl', rot: 'Situação do Controller', ops: [['autonomo', 'Tem, autônomo/sênior'], ['junior', 'Tem, júnior ou recém-contratado'], ['saindo', 'Está saindo'], ['contratar', 'Não tem, vai contratar'], ['naotem', 'Não tem e não pretende contratar']] }] },
    { id: 'p3', titulo: '3 · Momento do escritório', pergunta: 'Como você descreveria o escritório agora: estável, crescendo com metas ou em expansão e reestruturação?', grupos: [
      { campo: 'momento', rot: 'Momento', ops: [['manut', 'Estável, manutenção'], ['cresc', 'Crescendo, com metas'], ['exp', 'Expansão ou reestruturação']] }] },
    { id: 'p4', titulo: '4 · O que o sócio espera', pergunta: 'O que você, como sócio, espera da controladoria: ver indicadores, acompanhar metas ou ter alguém para pensar as decisões junto?', grupos: [
      { campo: 'socio', rot: 'Expectativa do sócio', ops: [['ind', 'Ver indicadores'], ['metas', 'Definir e acompanhar metas'], ['parceiro', 'Parceiro de decisão']] }] },
    { id: 'p5', titulo: '5 · Decisão e prazo', pergunta: 'Quem decide isso aí no escritório e em quanto tempo vocês gostariam de começar? Tem mais algum sócio envolvido?', grupos: [
      { campo: 'decisor', rot: 'Quem decide', ops: [['sozinho', 'Decide sozinho(a)'], ['outro', 'Há outro sócio envolvido']] },
      { campo: 'prazo', rot: 'Prazo para começar', ops: [['ja', 'Quer começar já'], ['30', 'Em até 30 dias'], ['longo', 'Mais de 30 dias']] }] },
    { id: 'pt', titulo: 'Só se for oferecer a Terceirizada', pergunta: null, grupos: [
      { campo: 'civel', rot: 'Área', ops: [['sim', 'Contencioso cível'], ['nao', 'Outra área']] },
      { campo: 'captura', rot: 'Captura automática de publicações', ops: [['sim', 'Sim'], ['nao', 'Não']] },
      { campo: 'pub', rot: 'Publicações por dia', ops: [['30', 'Até 30'], ['37', '31 a 37'], ['45', '38 a 45'], ['mais', 'Mais de 45']] },
      { campo: 'cad', rot: 'Processos novos por dia', ops: [['15', 'Até 15'], ['18', '16 a 18'], ['22', '19 a 22'], ['mais', 'Mais de 22']] },
      { campo: 'troca', rot: 'Plano de trocar de sistema', ops: [['nao', 'Não'], ['sim', 'Sim']] }] },
  ];

  /* ---------- motor de regras (playbook) ---------- */
  function motor(v) {
    var r = { caminho: [], alertas: [], nivel: [], terc: [], notas: [], prox: null, nivelMax: 0, tercEstado: '?', faixa: 0 };
    var semCtrl = v.ctrl === 'saindo' || v.ctrl === 'naotem' || v.ctrl === 'contratar';
    var temCtrl = v.ctrl === 'autonomo' || v.ctrl === 'junior';
    var inel = [];
    if (v.civel === 'nao') inel.push('não é contencioso cível');
    if (v.captura === 'nao') inel.push('sistema sem captura automática de publicações');
    if (v.pub === 'mais') inel.push('acima de 45 publicações por dia');
    var terc = '?';
    if (inel.length) terc = 'nao'; else if (v.civel === 'sim' && v.captura === 'sim' && v.pub) terc = 'sim';
    var faixa = 0;
    if (terc === 'sim') { var fp = { '30': 1, '37': 2, '45': 3 }[v.pub] || 1, fc = { '15': 1, '18': 2, '22': 3, 'mais': 3 }[v.cad] || 1; faixa = Math.max(fp, fc); }
    r.tercEstado = terc; r.faixa = faixa;

    var nv = 0, gat = [];
    function g(val, txt) { gat.push(txt + ' → ' + NIVEIS[val]); if (val > nv) nv = val; }
    if (v.ctrl === 'autonomo') g(1, 'Controller autônomo'); if (v.ctrl === 'junior') g(2, 'Controller júnior/recém-contratado');
    if (v.momento === 'manut') g(1, 'momento de manutenção'); if (v.momento === 'cresc') g(2, 'crescimento com metas'); if (v.momento === 'exp') g(3, 'expansão/reestruturação');
    if (v.socio === 'ind') g(1, 'sócio quer ver indicadores'); if (v.socio === 'metas') g(2, 'sócio quer metas'); if (v.socio === 'parceiro') g(3, 'sócio quer parceiro de decisão');
    if (v.troca === 'sim') g(3, 'troca de sistema');
    r.nivelMax = nv;

    var comImpl = false;
    if (!v.ctrl) { r.caminho.push('Responda a situação do Controller para ver o caminho.'); }
    else if (temCtrl) {
      r.caminho.push('Acompanhamento Estratégico (perfil ideal: já tem Controller).', 'Terceirizada: não oferecer.');
      if (v.hist === 'nenhum') r.caminho.push('Se os fluxos ainda não estão estruturados, comece pelo Diagnóstico (proposta própria).');
    } else if (v.ctrl === 'naotem') {
      r.alertas.push('Sem Controller e sem intenção de contratar: a Implantação não se sustenta (exige Controller interno dedicado).');
      if (v.urg === 'sim' && terc === 'sim') r.caminho.push('Terceirizada como ponte (elegível e há urgência), com Diagnóstico se ainda não fez.');
      else { r.caminho.push('Diagnóstico e conversa sobre o custo de seguir sem Controller.'); if (terc === 'sim') r.caminho.push('Terceirizada só se pedir ou se surgir urgência.'); }
    } else {
      comImpl = true;
      if (v.urg === 'sim' && terc === 'sim') r.caminho.push('Combo A: Terceirizada como ponte + Implantação + Acompanhamento.', 'A operação e o “Controller” são da KARIA; sem seletivo.');
      else if (v.urg === 'sim' && terc === 'nao') r.caminho.push('Implantação + Acompanhamento, com contratação do Controller na Fase 0 (a KARIA apoia o seletivo).');
      else if (v.urg === 'sim') r.caminho.push('Provável Combo A (Terceirizada como ponte). Falta confirmar a elegibilidade.');
      else if (v.urg === 'nao') r.caminho.push('Combo B: recomende contratação interna (Implantação + Acompanhamento). Terceirizada só se o lead pedir.');
      else r.caminho.push('Implantação + Acompanhamento. Defina a urgência para escolher entre ponte (Terceirizada) e contratação interna.');
    }
    if (comImpl && v.hist === 'nenhum') r.caminho.push('Diagnóstico antes (proposta própria, pago antes, sem abatimento).');
    if (v.hist === 'implantacao') r.caminho.push('Já fez Implantação: reativação com Acompanhamento Essencial.');

    if (nv) {
      r.nivel.push('Sinal atual: ' + NIVEIS[nv], gat.join('; '));
      if (comImpl) r.nivel.push('Com Implantação o Acompanhamento nasce no Essencial e começa após o Workshop. Reavalie no fim do 1º ciclo (3 meses).');
    }
    if (terc === 'sim') { r.terc.push('Elegível · faixa ' + faixa + (v.cad ? '' : ' (falta confirmar cadastros/dia)')); r.terc.push('Onboarding: ' + (v.hist === 'implantacao' ? 10 : v.hist === 'diagnostico' ? 15 : 20) + ' dias úteis.'); }
    else if (terc === 'nao') r.terc.push('Não elegível: ' + inel.join('; ') + '. Não ofereça.');

    if (v.urg === 'sim' && temCtrl) r.alertas.push('Urgência com Controller ativo: entenda o que mudou antes de propor.');
    if (v.decisor === 'outro') r.alertas.push('Há outro sócio: combine quem recebe a proposta e ofereça uma conversa com ele.');
    if (v.prazo) r.notas.push('Prazo do lead: ' + ({ ja: 'quer começar já', '30': 'até 30 dias', longo: 'mais de 30 dias' })[v.prazo] + '. A proposta vale 7 dias corridos: combine o retorno antes do vencimento.');

    var ordem = [['urg', 'Há urgência real? (pergunta 1)'], ['ctrl', 'Como está o Controller? (pergunta 2)'], ['momento', 'Como está o momento do escritório? (pergunta 3)'], ['socio', 'O que o sócio espera? (pergunta 4)']];
    if (semCtrl || v.urg === 'sim') ordem.push(['civel', 'É contencioso cível?'], ['captura', 'O sistema captura publicações automaticamente?'], ['pub', 'Quantas publicações por dia?'], ['cad', 'Quantos processos novos por dia?'], ['troca', 'Há plano de trocar de sistema?']);
    ordem.push(['decisor', 'Quem decide? Há outro sócio? (pergunta 5)'], ['prazo', 'Em quanto tempo quer começar?']);
    for (var i = 0; i < ordem.length; i++) { if (!v[ordem[i][0]]) { r.prox = ordem[i][1]; break; } }
    r.total = ordem.length; r.feitos = ordem.filter(function (o) { return v[o[0]]; }).length;
    return r;
  }

  /* ---------- UI ---------- */
  var CSS = '\
  #rt-overlay{position:fixed;inset:0;background:rgba(13,31,45,.72);z-index:9999;display:none;align-items:stretch;justify-content:center;padding:18px}\
  #rt-overlay.open{display:flex}\
  .rt-box{background:#F8F6F3;border-radius:16px;display:flex;flex-direction:column;width:min(1240px,100%);overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.4)}\
  .rt-top{background:#0D1F2D;color:#fff;padding:12px 20px;display:flex;align-items:center;gap:16px;border-bottom:3px solid #B87333}\
  .rt-top h2{font-family:Montserrat,sans-serif;font-size:16px;flex:1;font-weight:700}\
  .rt-top small{color:#D9A066;font-weight:500}\
  .rt-status{font-size:12px;color:#8be0b4;min-width:110px;text-align:right}\
  .rt-x{background:none;border:0;color:#fff;font-size:26px;cursor:pointer;line-height:1}\
  .rt-tabs{display:flex;gap:6px;padding:10px 20px 0}\
  .rt-tab{border:0;background:#fff;padding:8px 16px;border-radius:10px 10px 0 0;cursor:pointer;font-family:Montserrat,sans-serif;font-weight:600;font-size:12px;color:#6b7280}\
  .rt-tab.on{background:#0D1F2D;color:#fff}\
  .rt-body{display:flex;flex:1;min-height:0}\
  .rt-main{flex:1;overflow-y:auto;padding:18px 26px 40px}\
  .rt-side{width:320px;background:#0D1F2D;color:#eef2f4;overflow-y:auto;padding:16px;border-left:3px solid #B87333;flex-shrink:0}\
  .rt-side h3{font-family:Montserrat,sans-serif;font-size:12px;letter-spacing:.14em;color:#D9A066}\
  .rt-sec{background:#fff;border:1px solid #e6e1d9;border-radius:14px;padding:16px 18px;margin-bottom:14px}\
  .rt-sec h3{font-family:Montserrat,sans-serif;font-size:13px;color:#0D1F2D;margin-bottom:8px}\
  .rt-q{background:#0D1F2D;color:#fff;border-radius:12px;padding:12px 16px;font-family:Montserrat,sans-serif;font-weight:600;font-size:15px;line-height:1.4;margin-bottom:10px}\
  .rt-g{margin:8px 0}\
  .rt-g .rot{display:block;font-size:10px;font-weight:700;letter-spacing:.1em;color:#6b7280;margin-bottom:5px;font-family:Montserrat,sans-serif;text-transform:uppercase}\
  .rt-chip{font-family:Poppins,sans-serif;font-size:13px;border:1.5px solid #e6e1d9;background:#fff;color:#2C2C2C;padding:7px 13px;border-radius:999px;cursor:pointer;margin:0 6px 6px 0}\
  .rt-chip:hover{border-color:#B87333}\
  .rt-chip.sel{background:#0D1F2D;border-color:#0D1F2D;color:#fff;font-weight:600}\
  .rt-sec textarea,.rt-transc{width:100%;border:1px solid #e6e1d9;border-radius:10px;padding:10px 12px;font-family:Poppins,sans-serif;font-size:13px;min-height:70px;resize:vertical;background:#fff}\
  .rt-transc{min-height:380px;white-space:pre-wrap;line-height:1.55;overflow:auto}\
  .rt-b{background:#16303f;border-radius:12px;padding:11px 13px;margin:10px 0;font-size:13px;line-height:1.5}\
  .rt-b h4{font-family:Montserrat,sans-serif;font-size:10px;letter-spacing:.12em;color:#D9A066;margin-bottom:5px}\
  .rt-b.d{background:#B87333;color:#fff}.rt-b.d h4{color:#fbe6cf}\
  .rt-b.a{background:#4a2420;border:1px solid #8a3a32}.rt-b.a h4{color:#ffb4a8}\
  .rt-b.p{background:#fff;color:#0D1F2D}.rt-b.p h4{color:#B87333}\
  .rt-b ul{padding-left:16px}\
  .rt-bar{height:5px;background:#27465a;border-radius:4px;overflow:hidden;margin:6px 0 10px}.rt-bar i{display:block;height:100%;background:#D9A066;width:0;transition:.3s}\
  @media(max-width:900px){.rt-side{display:none}}';

  var st = null; // estado da sessão aberta
  var overlay = null, refs = {};

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  function montar() {
    if (overlay) return;
    var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    overlay = el('div'); overlay.id = 'rt-overlay';
    var box = el('div', 'rt-box'); overlay.appendChild(box);
    var top = el('div', 'rt-top');
    refs.titulo = el('h2'); refs.status = el('div', 'rt-status');
    var x = el('button', 'rt-x', '×'); x.onclick = fechar;
    top.appendChild(refs.titulo); top.appendChild(refs.status); top.appendChild(x); box.appendChild(top);
    var tabs = el('div', 'rt-tabs');
    refs.tabRot = el('button', 'rt-tab on', 'Roteiro'); refs.tabTr = el('button', 'rt-tab', 'Transcrição da reunião');
    refs.tabRot.onclick = function () { aba('rot'); }; refs.tabTr.onclick = function () { aba('tr'); };
    tabs.appendChild(refs.tabRot); tabs.appendChild(refs.tabTr); box.appendChild(tabs);
    var body = el('div', 'rt-body'); box.appendChild(body);
    refs.main = el('div', 'rt-main'); refs.side = el('div', 'rt-side');
    body.appendChild(refs.main); body.appendChild(refs.side);
    refs.side.appendChild(el('h3', null, 'CENÁRIO EM TEMPO REAL'));
    var peq = el('div', null, 'Apoio baseado nas regras do playbook. Quem decide é você.'); peq.style.cssText = 'font-size:11px;color:#9fb0bb;margin:2px 0 8px'; refs.side.appendChild(peq);
    var bar = el('div', 'rt-bar'); refs.barra = el('i'); bar.appendChild(refs.barra); refs.side.appendChild(bar);
    refs.painel = el('div'); refs.side.appendChild(refs.painel);
    document.body.appendChild(overlay);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && overlay.classList.contains('open')) fechar(); });
  }

  function aba(qual) {
    refs.tabRot.classList.toggle('on', qual === 'rot'); refs.tabTr.classList.toggle('on', qual === 'tr');
    refs.main.style.display = ''; refs.secRot.style.display = qual === 'rot' ? '' : 'none'; refs.secTr.style.display = qual === 'tr' ? '' : 'none';
    refs.side.style.display = qual === 'rot' ? '' : 'none';
  }

  function bloco(cls, tit, itens) {
    if (!itens.length) return null;
    var b = el('div', 'rt-b ' + cls); b.appendChild(el('h4', null, tit));
    if (itens.length === 1) b.appendChild(document.createTextNode(itens[0]));
    else { var ul = el('ul'); itens.forEach(function (t) { ul.appendChild(el('li', null, t)); }); b.appendChild(ul); }
    return b;
  }

  function pintar() {
    var r = motor(st.dados.sel);
    refs.barra.style.width = Math.round(r.feitos / r.total * 100) + '%';
    refs.painel.textContent = '';
    var prox = el('div', 'rt-b p'); prox.appendChild(el('h4', null, 'PRÓXIMA PERGUNTA')); prox.appendChild(document.createTextNode(r.prox || 'Tudo respondido. Avance para apresentar o caminho.')); refs.painel.appendChild(prox);
    [bloco('d', 'CAMINHO SUGERIDO', r.caminho), bloco('', 'NÍVEL DO ACOMPANHAMENTO', r.nivel), bloco('', 'TERCEIRIZADA', r.terc), bloco('a', 'ATENÇÃO', r.alertas), bloco('', 'ANOTAR PARA A PROPOSTA', r.notas)].forEach(function (b) { if (b) refs.painel.appendChild(b); });
    st.motor = { caminho: r.caminho, nivel_sinal: r.nivelMax ? NIVEIS[r.nivelMax] : null, terceirizada: r.tercEstado, faixa: r.faixa, alertas: r.alertas };
  }

  var timer = null;
  function agendar() {
    st.dados.atualizado_em = new Date().toISOString();
    refs.status.textContent = 'Salvando…'; refs.status.style.color = '#D9A066';
    clearTimeout(timer); timer = setTimeout(gravar, 600);
  }
  async function gravar() {
    if (!st) return;
    var id = st.id, dados = JSON.parse(JSON.stringify(st.dados)); dados.motor = st.motor;
    try {
      var res = await SB.from('karia_pipeline').update({ roteiro: dados, roteiro_em: dados.atualizado_em }).eq('id', id);
      if (res.error) throw res.error;
      var c = (typeof pipData !== 'undefined') ? pipData.find(function (x) { return x.id === id; }) : null; if (c) { c.roteiro = dados; c.roteiro_em = dados.atualizado_em; }
      if (st && st.id === id) { refs.status.textContent = 'Salvo ✓'; refs.status.style.color = '#8be0b4'; }
    } catch (e) { if (st) { refs.status.textContent = 'Erro ao salvar'; refs.status.style.color = '#ff8a7a'; } if (typeof showToast === 'function') showToast('Não foi possível salvar o roteiro', 'err'); }
  }

  function construir() {
    refs.main.textContent = '';
    refs.secRot = el('div'); refs.secTr = el('div'); refs.secTr.style.display = 'none';
    CAMPOS.forEach(function (sec) {
      var d = el('div', 'rt-sec'); d.appendChild(el('h3', null, sec.titulo));
      if (sec.pergunta) d.appendChild(el('div', 'rt-q', '“' + sec.pergunta + '”'));
      sec.grupos.forEach(function (gr) {
        var w = el('div', 'rt-g'); w.appendChild(el('span', 'rot', gr.rot));
        gr.ops.forEach(function (o) {
          var b = el('button', 'rt-chip', o[1]); b.type = 'button';
          if (st.dados.sel[gr.campo] === o[0]) b.classList.add('sel');
          b.onclick = function () {
            if (st.dados.sel[gr.campo] === o[0]) delete st.dados.sel[gr.campo]; else st.dados.sel[gr.campo] = o[0];
            [].forEach.call(w.querySelectorAll('.rt-chip'), function (x, i) { x.classList.toggle('sel', st.dados.sel[gr.campo] === gr.ops[i][0]); });
            pintar(); agendar();
          };
          w.appendChild(b);
        });
        d.appendChild(w);
      });
      if (sec.id !== 'ctx') {
        var ta = el('textarea'); ta.placeholder = 'Anotações desta etapa…'; ta.value = st.dados.notas[sec.id] || '';
        ta.oninput = function () { st.dados.notas[sec.id] = ta.value; agendar(); };
        d.appendChild(ta);
      }
      refs.secRot.appendChild(d);
    });
    var ger = el('div', 'rt-sec'); ger.appendChild(el('h3', null, 'Anotações gerais da reunião'));
    var tg = el('textarea'); tg.value = st.dados.notas.geral || ''; tg.oninput = function () { st.dados.notas.geral = tg.value; agendar(); }; ger.appendChild(tg);
    refs.secRot.appendChild(ger);
    refs.main.appendChild(refs.secRot);
    refs.main.appendChild(refs.secTr);
  }

  async function carregarTranscricao(id) {
    refs.secTr.textContent = '';
    var box = el('div', 'rt-sec'); refs.secTr.appendChild(box);
    box.appendChild(el('h3', null, 'Transcrição da reunião'));
    var corpo = el('div', 'rt-transc', 'Carregando…'); box.appendChild(corpo);
    try {
      var res = await SB.from('karia_transcricoes').select('texto,created_at,origem').eq('pipeline_id', id).order('created_at', { ascending: false }).limit(1);
      if (res.error) throw res.error;
      if (!st || st.id !== id) return;
      var t = res.data && res.data[0];
      corpo.textContent = t ? t.texto : 'Ainda não há transcrição arquivada para este lead. Ela aparece aqui cerca de 10 a 20 minutos depois de a reunião terminar.';
      if (t) { var info = el('div', null, 'Arquivada em ' + new Date(t.created_at).toLocaleString('pt-BR') + ' · origem: ' + (t.origem === 'manual' ? 'colada manualmente' : 'Teams')); info.style.cssText = 'font-size:11px;color:#6b7280;margin-bottom:6px'; box.insertBefore(info, corpo); }
    } catch (e) { corpo.textContent = 'Não foi possível carregar a transcrição.'; }
  }

  async function abrir(id) {
    if (!id) { if (typeof showToast === 'function') showToast('Salve o lead antes de abrir o roteiro', 'err'); return; }
    montar();
    var card = (typeof pipData !== 'undefined') ? pipData.find(function (x) { return x.id === id; }) : null;
    var nome = card && card.contato ? (card.contato.empresa || card.contato.nome || '') : '';
    var dados = { v: 1, sel: {}, notas: {} };
    try { // sempre a versão mais recente do banco (outra aba ou outro dispositivo pode ter salvo)
      var res = await SB.from('karia_pipeline').select('roteiro').eq('id', id).single();
      if (!res.error && res.data && res.data.roteiro && typeof res.data.roteiro === 'object') { dados = res.data.roteiro; dados.sel = dados.sel || {}; dados.notas = dados.notas || {}; }
    } catch (e) { /* abre vazio */ }
    st = { id: id, dados: dados, motor: null };
    refs.titulo.textContent = ''; refs.titulo.appendChild(document.createTextNode('Roteiro da reunião · ')); refs.titulo.appendChild(el('small', null, nome || 'lead'));
    refs.status.textContent = dados.atualizado_em ? 'Salvo ✓' : ''; refs.status.style.color = '#8be0b4';
    construir(); aba('rot'); pintar(); carregarTranscricao(id);
    overlay.classList.add('open');
  }

  async function fechar() {
    if (timer) { clearTimeout(timer); timer = null; await gravar(); }
    if (overlay) overlay.classList.remove('open');
    st = null;
  }

  window.rtOpen = abrir;
})();
