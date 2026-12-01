/* Roteiro da reunião de closer dentro do card do pipeline (KARIA OS).
 * Abre por rtOpen(pipelineId). Salva sozinho em karia_pipeline.roteiro (RLS por usuário).
 * Vem pré-preenchido com o que a SDR/formulário já descobriu (dossiê do contato + fichas da KA).
 * Regras do painel = playbook de propostas. NÃO há valores em reais aqui: este arquivo é público (GitHub Pages).
 * Dados do lead entram na tela só por textContent/value (nunca por innerHTML). */
(function () {
  'use strict';
  var NIVEIS = ['', 'Essencial', 'Evolução', 'Estratégico'];

  /* ---------- roteiro completo (passos, tempos, perguntas) ---------- */
  var PASSOS = [
    { id: 'ctx', grupo: 'PREPARAÇÃO', titulo: 'Antes de entrar', min: 0, etiqueta: 'ROTEIRO DO CLOSER', h2: 'Conduza, não interrogue.',
      sub: 'Siga a ordem, faça só as perguntas que ainda não têm resposta e deixe o lead falar. O resto a gente preenche depois, pela transcrição.',
      blocos: [
        { t: 'sdr' },
        { t: 'cards', itens: [
          { h: 'REGRA 1', txt: 'Leia o que a SDR já sabe (acima). **Só pergunte o que ainda não está respondido.**' },
          { h: 'REGRA 2', txt: '**Não fale preço**, a menos que o lead pergunte.' },
          { h: 'REGRA 3', txt: '**Forma de pagamento não é assunto da reunião.** Pergunta-se quando a proposta é enviada.' },
          { h: 'REGRA 4', txt: 'Se o lead contar algo sozinho, **não repita a pergunta**. O sistema lê a transcrição.' }] },
        { t: 'chips', campo: 'hist', rot: 'Histórico com a KARIA (vem do CRM)', ops: [['nenhum', 'Nunca contratou'], ['diagnostico', 'Já fez Diagnóstico'], ['implantacao', 'Já fez Implantação']] },
        { t: 'check', id: 'pre1', txt: 'Li o que a **SDR já sabe** e só vou perguntar o que falta.' },
        { t: 'check', id: 'pre2', txt: 'Conferi o **histórico com a KARIA**. Isso define o onboarding (20, 15 ou 10 dias úteis).' },
        { t: 'check', id: 'pre3', txt: 'Entrei com a **minha conta** e vou iniciar a **gravação e transcrição** do Teams assim que o lead entrar (se não ligou sozinha).' },
        { t: 'check', id: 'pre4', txt: 'Reunião marcada pelo **link do Cal.com** (só assim ela cai no fluxo automático).' }] },
    { id: 'abertura', grupo: 'REUNIÃO', titulo: 'Abertura', min: 3, etiqueta: '0:00 → 3 MIN', h2: 'Abertura',
      sub: 'Deixar o lead à vontade, alinhar a agenda e avisar da transcrição.',
      blocos: [
        { t: 'passos', itens: [
          '**Cumprimente e quebre o gelo** com algo do perfil do lead (cidade, área, indicação).',
          '**Avise que a reunião é transcrita** (o Teams já mostra o aviso): “vou deixar a transcrição ligada só para eu não perder nada do que você me contar”.',
          '**Alinhe a agenda:** “são 30 minutos: primeiro entendo seu cenário, depois mostro como a gente poderia ajudar e combinamos o próximo passo”.'] },
        { t: 'check', id: 'ab1', txt: 'Transcrição ligada e lead avisado.' },
        { t: 'check', id: 'ab2', txt: 'Agenda e duração alinhadas.' }] },
    { id: 'p1', grupo: 'PERGUNTAS ESSENCIAIS', num: '1', titulo: 'Cenário, dor e urgência', min: 6, etiqueta: 'PERGUNTA 1 DE 5 · ~6 MIN', h2: 'Cenário, dor e urgência',
      pergunta: 'Conta como está a operação jurídica hoje e o que te fez procurar a gente agora?',
      blocos: [
        { t: 'cards', itens: [
          { h: 'OUÇA E ANOTE', lis: ['Como o escritório controla prazos e publicações hoje', 'A dor principal, nas palavras do lead', 'Houve um fato que motivou a busca agora?'] },
          { h: 'DECIDE', lis: ['Texto do cenário na proposta', 'Urgência real → ponte (Terceirizada) ou contratação interna'] }] },
        { t: 'chips', campo: 'urg', rot: 'Urgência', ops: [['nao', 'Sem urgência'], ['sim', 'Urgência real (prazo apertado, saída de Controller, risco imediato)']] },
        { t: 'check', id: 'p1a', txt: '**Cenário atual** entendido' },
        { t: 'check', id: 'p1b', txt: '**Dor principal** identificada' },
        { t: 'check', id: 'p1c', txt: '**Urgência**: prazo apertado, saída de Controller ou risco imediato?' },
        { t: 'dica', txt: '**Se já está no que a SDR sabe,** confirme em vez de perguntar: “vi que vocês usam [sistema], é isso?”' }] },
    { id: 'p2', grupo: 'PERGUNTAS ESSENCIAIS', num: '2', titulo: 'Controller', min: 4, etiqueta: 'PERGUNTA 2 DE 5 · ~4 MIN', h2: 'Situação do Controller',
      pergunta: 'Vocês têm um Controller hoje? Ele é mais sênior ou júnior? Está saindo, ou vão contratar?',
      blocos: [
        { t: 'cards', itens: [
          { h: 'DECIDE', lis: ['Implantação: exige Controller interno dedicado (ou compromisso de contratar na Fase 0)', 'Terceirizada: só se não há Controller ou ele está saindo', 'Nível do Acompanhamento'] },
          { h: 'COMO LER A RESPOSTA', lis: ['Autônomo, fluxos estáveis → Essencial', 'Júnior / recém-contratado → Evolução', 'Sem Controller / saindo → ver Terceirizada'] }] },
        { t: 'chips', campo: 'ctrl', rot: 'Situação do Controller', ops: [['autonomo', 'Tem, autônomo/sênior'], ['junior', 'Tem, júnior ou recém-contratado'], ['saindo', 'Está saindo'], ['contratar', 'Não tem, vai contratar'], ['naotem', 'Não tem e não pretende contratar']] },
        { t: 'check', id: 'p2a', txt: 'Sei se **tem Controller**, o nível dele e se há **mudança prevista**' },
        { t: 'dica', aviso: true, txt: '**Atenção:** se o lead não tem Controller e não pretende contratar, a Implantação não se sustenta. Registre isso e siga.' }] },
    { id: 'p3', grupo: 'PERGUNTAS ESSENCIAIS', num: '3', titulo: 'Momento do escritório', min: 3, etiqueta: 'PERGUNTA 3 DE 5 · ~3 MIN', h2: 'Momento do escritório',
      pergunta: 'Como você descreveria o escritório agora: estável, crescendo com metas ou em expansão e reestruturação?',
      blocos: [
        { t: 'cards', itens: [{ h: 'COMO LER A RESPOSTA', lis: ['Estável → Essencial', 'Crescendo, com metas → Evolução', 'Expansão / reestruturação / troca de sistema → Estratégico'] }] },
        { t: 'chips', campo: 'momento', rot: 'Momento', ops: [['manut', 'Estável, manutenção'], ['cresc', 'Crescendo, com metas'], ['exp', 'Expansão ou reestruturação']] },
        { t: 'check', id: 'p3a', txt: 'Momento do escritório definido' },
        { t: 'dica', txt: '**Lembrete:** o maior gatilho vence, e o volume de processos **não** é critério de nível.' }] },
    { id: 'p4', grupo: 'PERGUNTAS ESSENCIAIS', num: '4', titulo: 'O que o sócio espera', min: 3, etiqueta: 'PERGUNTA 4 DE 5 · ~3 MIN', h2: 'O que o sócio espera',
      pergunta: 'O que você, como sócio, espera da controladoria: ver indicadores, acompanhar metas ou ter alguém para pensar as decisões junto?',
      blocos: [
        { t: 'cards', itens: [{ h: 'COMO LER A RESPOSTA', lis: ['Quer ver indicadores → Essencial', 'Quer definir e acompanhar metas → Evolução', 'Quer um parceiro de decisão → Estratégico'] }] },
        { t: 'chips', campo: 'socio', rot: 'Expectativa do sócio', ops: [['ind', 'Ver indicadores'], ['metas', 'Definir e acompanhar metas'], ['parceiro', 'Parceiro de decisão']] },
        { t: 'check', id: 'p4a', txt: 'Expectativa do sócio registrada' },
        { t: 'dica', txt: '**Importante:** com Implantação, o Acompanhamento nasce no **Essencial** e é reavaliado ao fim do 1º ciclo de 3 meses. Anote o sinal de nível maior para esse momento.' }] },
    { id: 'p5', grupo: 'PERGUNTAS ESSENCIAIS', num: '5', titulo: 'Decisão e prazo', min: 3, etiqueta: 'PERGUNTA 5 DE 5 · ~3 MIN', h2: 'Quem decide e quando',
      pergunta: 'Quem decide isso aí no escritório e em quanto tempo vocês gostariam de começar? Tem mais algum sócio envolvido?',
      blocos: [
        { t: 'cards', itens: [
          { h: 'DECIDE', lis: ['Seu follow-up no pipeline', 'A validade de 7 dias da proposta', 'Quem precisa ver a proposta'] },
          { h: 'SE HOUVER OUTRO SÓCIO', lis: ['Combine quem recebe a proposta', 'Ofereça uma conversa com ele, se ajudar'] }] },
        { t: 'chips', campo: 'decisor', rot: 'Quem decide', ops: [['sozinho', 'Decide sozinho(a)'], ['outro', 'Há outro sócio envolvido']] },
        { t: 'chips', campo: 'prazo', rot: 'Prazo para começar', ops: [['ja', 'Quer começar já'], ['30', 'Em até 30 dias'], ['longo', 'Mais de 30 dias']] },
        { t: 'check', id: 'p5a', txt: 'Sei **quem decide** e o **prazo** que o lead quer' }] },
    { id: 'terc', grupo: 'CONDICIONAL', opc: true, titulo: 'Só se for oferecer Terceirizada', min: 3, etiqueta: 'CONDICIONAL · ~3 MIN', h2: 'Só se for oferecer a Terceirizada',
      sub: 'Pule este bloco se a SDR já trouxe as respostas ou se não vai oferecer o serviço. A Terceirizada é produto de entrada e emergência, não o core.',
      blocos: [
        { t: 'cards', itens: [
          { h: 'OFEREÇA COMO PONTE QUANDO', cls: 'ok', lis: ['É elegível', 'Sem Controller ou com Controller saindo', 'Há urgência'] },
          { h: 'NÃO OFEREÇA QUANDO', cls: 'alerta', lis: ['Não é contencioso cível (consultivo, administrativo, família, tributário, trabalhista, previdenciário, criminal, ambiental e RJ ficam fora; empresarial só se for contencioso)', 'Sem sistema jurídico ou sem captura automática de publicações', 'Acima de 45 publicações por dia', 'Já tem Controller (perfil ideal é Acompanhamento)'] }] },
        { t: 'chips', campo: 'sistema', rot: 'Tem sistema jurídico?', ops: [['sim', 'Sim'], ['nao', 'Não']] },
        { t: 'texto', campo: 'software', rot: 'Qual sistema?', ph: 'Ex.: Projuris, Astrea, Legal One…' },
        { t: 'chips', campo: 'captura', rot: 'O sistema captura as publicações automaticamente?', ops: [['sim', 'Sim'], ['nao', 'Não']] },
        { t: 'chips', campo: 'civel', rot: 'Área', ops: [['sim', 'Contencioso cível'], ['nao', 'Outra área']] },
        { t: 'chips', campo: 'pub', rot: 'Publicações por dia', ops: [['30', 'Até 30'], ['37', '31 a 37'], ['45', '38 a 45'], ['mais', 'Mais de 45']] },
        { t: 'chips', campo: 'cad', rot: 'Processos novos por dia', ops: [['15', 'Até 15'], ['18', '16 a 18'], ['22', '19 a 22'], ['mais', 'Mais de 22']] },
        { t: 'chips', campo: 'troca', rot: 'Plano de trocar de sistema', ops: [['nao', 'Não'], ['sim', 'Sim']] },
        { t: 'dica', txt: '**Sem urgência e com intenção de contratar Controller?** Recomende a contratação interna (Implantação + Acompanhamento). A Terceirizada só entra se o lead pedir.' }] },
    { id: 'caminho', grupo: 'REUNIÃO', titulo: 'Apresentar o caminho', min: 5, etiqueta: 'APRESENTAÇÃO · ~5 MIN', h2: 'Apresentar o caminho',
      sub: 'Devolva o que ouviu, em uma frase, e mostre a ordem lógica. Só os produtos que fazem sentido para esse caso.',
      blocos: [
        { t: 'passos', itens: [
          '**Devolva o cenário:** “pelo que você me contou, o ponto central hoje é [dor]. Correto?”',
          '**Mostre a jornada:** Diagnóstico (entende e prioriza) → Implantação (constrói) → Acompanhamento (mantém e evolui).',
          '**Recomende** o que se encaixa e explique em uma frase por quê. Não monte um cardápio.'] },
        { t: 'cards', itens: [
          { h: 'DIAGNÓSTICO ESTRUTURADO', lis: ['Até 20 dias úteis', 'Relatório executivo com plano de prioridades', 'Proposta própria, paga antes, sem abatimento'] },
          { h: 'IMPLANTAÇÃO', lis: ['Até 4 meses, 4 fases', 'Constrói fluxos, indicadores e manual', 'Exige Controller dedicado', 'Já sai com Acompanhamento Essencial'] },
          { h: 'ACOMPANHAMENTO', lis: ['Mantém e evolui o que foi construído', '3 níveis, vigência mínima de 6 meses', 'Começa após o Workshop'] },
          { h: 'TERCEIRIZADA (PONTE)', lis: ['Operação por escopo fechado', 'Só para elegíveis com urgência', 'Onboarding de 10 a 20 dias úteis'] }] },
        { t: 'check', id: 'c1', txt: 'Devolvi o cenário e o lead confirmou.' },
        { t: 'check', id: 'c2', txt: 'Recomendei o caminho certo para esse caso (sem cardápio).' },
        { t: 'dica', txt: '**Se o lead perguntar valores,** responda só o do que foi perguntado e volte ao escopo. A tabela de valores está no roteiro em HTML da pasta Apresentações Comerciais.' }] },
    { id: 'fecha', grupo: 'REUNIÃO', titulo: 'Fechamento', min: 2, etiqueta: 'FECHAMENTO · ~2 MIN', h2: 'Fechamento e próximo passo',
      sub: 'Saia da reunião com um combinado claro, nunca com um “qualquer coisa me fala”.',
      blocos: [
        { t: 'passos', itens: [
          '**Resuma em uma frase** o que vai na proposta.',
          '**Combine o envio:** “te mando a proposta por e-mail até [prazo]. Ela vale por 7 dias corridos”.',
          '**Confirme o destinatário** e o e-mail (e se outro sócio precisa receber).',
          '**Marque o retorno:** “posso te ligar na [data] para tirar dúvidas?”'] },
        { t: 'dica', aviso: true, txt: '**Não fale de forma de pagamento agora.** Você pergunta (parcelado ou à vista) quando for enviar a proposta.' },
        { t: 'check', id: 'f1', txt: 'Combinei prazo de envio e validade de 7 dias.' },
        { t: 'check', id: 'f2', txt: 'Confirmei destinatário e e-mail.' },
        { t: 'check', id: 'f3', txt: 'Marquei a data do retorno (follow-up).' }] },
    { id: 'depois', grupo: 'PÓS-REUNIÃO', titulo: 'Depois da reunião', min: 0, etiqueta: 'DEPOIS DE DESLIGAR', h2: 'O que acontece (e o que você faz)',
      sub: 'O fluxo automático cuida do registro. Seu papel é revisar e mover o card.',
      blocos: [
        { t: 'cards', itens: [
          { h: 'SOZINHO, EM ~10 A 20 MIN', cls: 'escuro', lis: ['Transcrição baixada do Teams (aba Transcrição aqui no card)', 'Ficha preenchida e resumo no dossiê', 'Produto sugerido no card', 'Rascunho da proposta com PROP-AAAA-NNN na pasta do lead'] },
          { h: 'VOCÊ FAZ', lis: ['Abre o rascunho na pasta do lead', 'Lê a página Notas internas e resolve os [A CONFIRMAR]', 'Apaga a página de notas', 'Pergunta a forma de pagamento e apaga a opção que não vale'] }] },
        { t: 'cards', itens: [{ h: 'PIPELINE', lis: ['Enviou a proposta → mova o card para “Proposta enviada”', 'O lead aceitou → “Fechado” (gera o número do contrato)', 'O lead recusou → “Perdido”'] }] },
        { t: 'check', id: 'd1', txt: 'A transcrição foi gerada (se não, cole o texto no chat com a Claude).' },
        { t: 'check', id: 'd2', txt: 'Conferi a ficha e o rascunho na pasta do lead.' },
        { t: 'check', id: 'd3', txt: 'Revisei as notas internas e removi a página antes de enviar.' },
        { t: 'check', id: 'd4', txt: 'Enviei e movi o card para **Proposta enviada**.' }] },
    { id: 'transc', grupo: 'HISTÓRICO', titulo: 'Transcrição da reunião', min: 0, especial: 'transc' },
  ];

  /* ---------- motor de regras (playbook) ---------- */
  function motor(v) {
    var r = { caminho: [], alertas: [], nivel: [], terc: [], notas: [], prox: null, nivelMax: 0, tercEstado: '?', faixa: 0 };
    var semCtrl = v.ctrl === 'saindo' || v.ctrl === 'naotem' || v.ctrl === 'contratar';
    var temCtrl = v.ctrl === 'autonomo' || v.ctrl === 'junior';
    var inel = [];
    if (v.civel === 'nao') inel.push('não é contencioso cível');
    if (v.sistema === 'nao') inel.push('sem sistema jurídico');
    if (v.captura === 'nao') inel.push('sistema sem captura automática de publicações');
    if (v.pub === 'mais') inel.push('acima de 45 publicações por dia');
    var terc = '?';
    if (inel.length) terc = 'nao'; else if (v.civel === 'sim' && v.captura === 'sim' && v.pub && v.sistema !== 'nao') terc = 'sim';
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
    if (semCtrl || v.urg === 'sim') ordem.push(['sistema', 'Tem sistema jurídico? Qual?'], ['civel', 'É contencioso cível?'], ['captura', 'O sistema captura publicações automaticamente?'], ['pub', 'Quantas publicações por dia?'], ['cad', 'Quantos processos novos por dia?'], ['troca', 'Há plano de trocar de sistema?']);
    ordem.push(['decisor', 'Quem decide? Há outro sócio? (pergunta 5)'], ['prazo', 'Em quanto tempo quer começar?']);
    for (var i = 0; i < ordem.length; i++) { if (!v[ordem[i][0]]) { r.prox = ordem[i][1]; break; } }
    r.total = ordem.length; r.feitos = ordem.filter(function (o) { return v[o[0]]; }).length;
    return r;
  }

  /* ---------- o que a SDR/formulário já sabe ---------- */
  var ROTULOS = [ // [regex do rótulo no dossiê, chave]
    [/^(software de gest[aã]o utilizado|software jur[ií]dico|sistema jur[ií]dico)$/i, 'software_juridico'],
    [/^possui controladoria interna$/i, 'possui_controller'],
    [/^(para entender melhor o seu cen[aá]rio atual|cen[aá]rio)$/i, 'cenario'],
    [/^[aá]rea de atua[cç][aã]o$/i, 'area_atuacao'], [/^publica[cç][oõ]es\/dia$/i, 'publicacoes_dia'], [/^cadastros\/dia$/i, 'cadastros_dia'],
    [/^(situa[cç][aã]o do controller|controller)$/i, 'controller_situacao'], [/^captura autom[aá]tica.*$/i, 'captura_automatica'],
    [/^dor principal$/i, 'dor_principal'], [/^urg[eê]ncia$/i, 'urgencia'], [/^processos ativos$/i, 'qtd_processos'],
    [/^(nome do escrit[oó]rio\/empresa|escrit[oó]rio)$/i, 'escritorio'], [/^(cargo que ocupa|cargo)$/i, 'cargo']];
  function lerDossie(obs) {
    var out = {};
    String(obs || '').split(/\r?\n/).forEach(function (ln) {
      var m = /^\s*([^:\[\]]{2,60}):\s*(.+)$/.exec(ln); if (!m) return;
      var rot = m[1].trim();
      for (var i = 0; i < ROTULOS.length; i++) if (ROTULOS[i][0].test(rot)) { out[ROTULOS[i][1]] = m[2].trim().slice(0, 400); break; }
    });
    return out;
  }
  function num(v) { var m = String(v || '').match(/\d+/g); return m ? Math.max.apply(null, m.map(Number)) : null; }
  function paraSel(sdr) { // converte o que a SDR sabe em respostas do roteiro (só o que é claro)
    var s = {}, t = {};
    var sw = sdr.software_juridico;
    if (sw) { if (/^(n[aã]o|nenhum|sem|planilha)/i.test(sw)) s.sistema = 'nao'; else { s.sistema = 'sim'; t.software = sw; } }
    if (sdr.captura_automatica) s.captura = /^s/i.test(sdr.captura_automatica) ? 'sim' : /^n/i.test(sdr.captura_automatica) ? 'nao' : undefined;
    var area = sdr.area_atuacao; if (area && /c[ií]vel/i.test(area) && !/n[aã]o/i.test(area)) s.civel = 'sim';
    var p = num(sdr.publicacoes_dia); if (p !== null) s.pub = p <= 30 ? '30' : p <= 37 ? '37' : p <= 45 ? '45' : 'mais';
    var c = num(sdr.cadastros_dia); if (c !== null) s.cad = c <= 15 ? '15' : c <= 18 ? '18' : c <= 22 ? '22' : 'mais';
    var ct = sdr.controller_situacao || '';
    if (/(sa[ií]u|sa[ií]da|saindo|pediu demiss|vai sair)/i.test(ct)) s.ctrl = 'saindo';
    else if (/(vai contratar|pretende contratar|quer contratar)/i.test(ct)) s.ctrl = 'contratar';
    else if (/j[uú]nior|rec[eé]m/i.test(ct)) s.ctrl = 'junior';
    else if (/s[eê]nior|aut[oô]nom/i.test(ct)) s.ctrl = 'autonomo';
    if (sdr.urgencia) s.urg = 'sim';
    Object.keys(s).forEach(function (k) { if (s[k] === undefined) delete s[k]; });
    return { sel: s, txt: t };
  }
  var ROT_SDR = { escritorio: 'Escritório', cargo: 'Cargo', area_atuacao: 'Área de atuação', software_juridico: 'Sistema jurídico', qtd_processos: 'Processos ativos', publicacoes_dia: 'Publicações por dia', cadastros_dia: 'Cadastros por dia', possui_controller: 'Possui controladoria interna', controller_situacao: 'Controller', captura_automatica: 'Captura automática', urgencia: 'Urgência', dor_principal: 'Dor principal', cenario: 'Cenário contado ao agendar' };

  /* ---------- UI ---------- */
  var CSS = '\
  #rt-overlay{position:fixed;inset:0;background:rgba(13,31,45,.72);z-index:9999;display:none;align-items:stretch;justify-content:center;padding:14px}\
  #rt-overlay.open{display:flex}\
  .rt-box{background:#F8F6F3;border-radius:16px;display:flex;flex-direction:column;width:min(1400px,100%);overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.4);font-family:Poppins,sans-serif;color:#2C2C2C}\
  .rt-top{background:#0D1F2D;color:#fff;padding:10px 18px;display:flex;align-items:center;gap:14px;border-bottom:3px solid #B87333;flex-shrink:0}\
  .rt-top h2{font-family:Montserrat,sans-serif;font-size:15px;flex:1;font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\
  .rt-top small{color:#D9A066;font-weight:500}\
  .rt-relogio{display:flex;align-items:center;gap:10px;background:#16303f;padding:5px 12px;border-radius:10px}\
  .rt-tempo{font-family:Montserrat,sans-serif;font-weight:700;font-size:19px;font-variant-numeric:tabular-nums;min-width:58px;text-align:center}\
  .rt-ritmo{font-size:11px;color:#cfd8de;min-width:128px}\
  .rt-btn{font-family:Montserrat,sans-serif;font-weight:600;font-size:12px;border:0;border-radius:8px;padding:7px 12px;cursor:pointer;background:#B87333;color:#fff}\
  .rt-status{font-size:12px;color:#8be0b4;min-width:96px;text-align:right}\
  .rt-x{background:none;border:0;color:#fff;font-size:26px;cursor:pointer;line-height:1}\
  .rt-body{display:flex;flex:1;min-height:0}\
  .rt-nav{width:240px;background:#fff;border-right:1px solid #e6e1d9;overflow-y:auto;padding:10px 8px;flex-shrink:0}\
  .rt-nav .g{font-family:Montserrat,sans-serif;font-size:10px;font-weight:700;letter-spacing:.12em;color:#6b7280;margin:12px 8px 5px}\
  .rt-nav button{display:flex;align-items:center;gap:8px;width:100%;text-align:left;background:none;border:0;padding:7px 9px;border-radius:9px;cursor:pointer;font-family:Poppins,sans-serif;font-size:12.5px;color:#2C2C2C}\
  .rt-nav button:hover{background:#F8F6F3}.rt-nav button.on{background:#0D1F2D;color:#fff}\
  .rt-nav .n{width:21px;height:21px;border-radius:50%;background:#F8F6F3;border:1px solid #e6e1d9;display:flex;align-items:center;justify-content:center;font-family:Montserrat,sans-serif;font-weight:700;font-size:10px;flex-shrink:0}\
  .rt-nav button.on .n{background:#B87333;border-color:#B87333;color:#fff}.rt-nav button.ok .n{background:#2e7d5b;border-color:#2e7d5b;color:#fff}\
  .rt-nav .m{margin-left:auto;font-size:10.5px;color:#6b7280}.rt-nav button.on .m{color:#D9A066}.rt-nav .opc{font-style:italic}\
  .rt-main{flex:1;overflow-y:auto;padding:20px 28px 40px}\
  .rt-et{font-family:Montserrat,sans-serif;font-weight:700;font-size:10.5px;letter-spacing:.14em;color:#B87333}\
  .rt-h2{font-family:Montserrat,sans-serif;font-size:24px;font-weight:800;color:#0D1F2D;line-height:1.2;margin:4px 0 4px}\
  .rt-sub{color:#6b7280;font-size:13.5px;margin-bottom:14px}\
  .rt-q{background:#0D1F2D;color:#fff;border-radius:14px;padding:16px 22px;font-family:Montserrat,sans-serif;font-weight:600;font-size:18px;line-height:1.4;margin:8px 0 12px}\
  .rt-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px;margin:10px 0}\
  .rt-card{background:#fff;border:1px solid #e6e1d9;border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.55}\
  .rt-card h3{font-family:Montserrat,sans-serif;font-size:10.5px;letter-spacing:.1em;color:#B87333;margin-bottom:6px}\
  .rt-card ul{padding-left:16px}.rt-card.ok{background:#f1faf5;border-color:#bfe0d0}.rt-card.ok h3{color:#2e7d5b}\
  .rt-card.alerta{background:#fdf3f1;border-color:#f0c4bd}.rt-card.alerta h3{color:#c0392b}.rt-card.escuro{background:#16303f;color:#eef2f4;border-color:#16303f}.rt-card.escuro h3{color:#D9A066}\
  .rt-g{margin:10px 0}.rt-g .rot{display:block;font-size:10px;font-weight:700;letter-spacing:.1em;color:#6b7280;margin-bottom:5px;font-family:Montserrat,sans-serif;text-transform:uppercase}\
  .rt-chip{font-family:Poppins,sans-serif;font-size:13px;border:1.5px solid #e6e1d9;background:#fff;color:#2C2C2C;padding:7px 13px;border-radius:999px;cursor:pointer;margin:0 6px 6px 0}\
  .rt-chip:hover{border-color:#B87333}.rt-chip.sel{background:#0D1F2D;border-color:#0D1F2D;color:#fff;font-weight:600}\
  .rt-chip.sdr::after{content:"SDR";font-size:9px;font-weight:700;letter-spacing:.06em;background:#B87333;color:#fff;border-radius:6px;padding:1px 5px;margin-left:7px}\
  .rt-txt{width:100%;border:1.5px solid #e6e1d9;border-radius:10px;padding:9px 12px;font-family:Poppins,sans-serif;font-size:13.5px;background:#fff}\
  .rt-txt:focus{outline:2px solid #D9A066;border-color:#B87333}\
  .rt-chk{display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #e6e1d9;border-radius:11px;padding:10px 13px;margin:7px 0;cursor:pointer;font-size:13.5px;line-height:1.5}\
  .rt-chk input{width:19px;height:19px;margin-top:2px;accent-color:#2e7d5b;flex-shrink:0;cursor:pointer}.rt-chk.m{background:#f1faf5;border-color:#bfe0d0}\
  .rt-dica{border-left:4px solid #B87333;background:#fff;border-radius:0 11px 11px 0;padding:10px 14px;font-size:13px;margin:10px 0;line-height:1.5}.rt-dica.av{border-left-color:#c0392b;background:#fdf3f1}\
  .rt-pass{list-style:none;margin:8px 0;counter-reset:p}.rt-pass li{counter-increment:p;display:flex;gap:12px;margin:9px 0;font-size:14px;line-height:1.5}\
  .rt-pass li::before{content:counter(p);background:#B87333;color:#fff;font-family:Montserrat,sans-serif;font-weight:700;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:12px}\
  .rt-sdr{background:#fff7ed;border:1px solid #f2d3a8;border-radius:12px;padding:12px 15px;margin:10px 0}\
  .rt-sdr h3{font-family:Montserrat,sans-serif;font-size:11px;letter-spacing:.1em;color:#9A5B1B;margin-bottom:6px}\
  .rt-sdr dl{display:grid;grid-template-columns:170px 1fr;gap:3px 12px;font-size:13px}.rt-sdr dt{color:#6b7280}.rt-sdr dd{margin:0;word-break:break-word}\
  .rt-notas{margin-top:16px}.rt-notas label{display:block;font-family:Montserrat,sans-serif;font-size:10px;font-weight:700;letter-spacing:.12em;color:#6b7280;margin-bottom:5px}\
  .rt-notas textarea,.rt-transc{width:100%;border:1px solid #e6e1d9;border-radius:10px;padding:10px 12px;font-family:Poppins,sans-serif;font-size:13px;min-height:80px;resize:vertical;background:#fff}\
  .rt-transc{min-height:420px;white-space:pre-wrap;line-height:1.55;overflow:auto}\
  .rt-side{width:316px;background:#0D1F2D;color:#eef2f4;overflow-y:auto;padding:14px;border-left:3px solid #B87333;flex-shrink:0}\
  .rt-side h3{font-family:Montserrat,sans-serif;font-size:12px;letter-spacing:.14em;color:#D9A066}\
  .rt-b{background:#16303f;border-radius:12px;padding:10px 12px;margin:9px 0;font-size:12.5px;line-height:1.5}.rt-b h4{font-family:Montserrat,sans-serif;font-size:10px;letter-spacing:.12em;color:#D9A066;margin-bottom:5px}\
  .rt-b.d{background:#B87333;color:#fff}.rt-b.d h4{color:#fbe6cf}.rt-b.a{background:#4a2420;border:1px solid #8a3a32}.rt-b.a h4{color:#ffb4a8}.rt-b.p{background:#fff;color:#0D1F2D}.rt-b.p h4{color:#B87333}.rt-b ul{padding-left:15px}\
  .rt-bar{height:5px;background:#27465a;border-radius:4px;overflow:hidden;margin:6px 0 10px}.rt-bar i{display:block;height:100%;background:#D9A066;width:0;transition:.3s}\
  @media(max-width:1100px){.rt-side{display:none}}@media(max-width:760px){.rt-nav{display:none}}';

  var st = null, overlay = null, refs = {}, saveTimer = null, tickTimer = null, atual = 0, acumMin = [];

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function rich(parent, texto) { // **negrito** sem innerHTML
    String(texto).split('**').forEach(function (p, i) { if (!p) return; if (i % 2) parent.appendChild(el('b', null, p)); else parent.appendChild(document.createTextNode(p)); });
    return parent;
  }

  function montar() {
    if (overlay) return;
    var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    var tot = 0; PASSOS.forEach(function (p, i) { if (!p.opc) tot += p.min || 0; acumMin[i] = tot; }); refs.totalMin = tot;
    overlay = el('div'); overlay.id = 'rt-overlay';
    var box = el('div', 'rt-box'); overlay.appendChild(box);
    var top = el('div', 'rt-top'); refs.titulo = el('h2');
    var rel = el('div', 'rt-relogio'); refs.ritmo = el('div', 'rt-ritmo'); refs.tempo = el('div', 'rt-tempo', '00:00'); refs.btnCron = el('button', 'rt-btn', 'Iniciar'); refs.btnCron.type = 'button';
    refs.btnCron.onclick = alternarCron; rel.appendChild(refs.ritmo); rel.appendChild(refs.tempo); rel.appendChild(refs.btnCron);
    refs.status = el('div', 'rt-status'); var x = el('button', 'rt-x', '×'); x.onclick = fechar;
    top.appendChild(refs.titulo); top.appendChild(rel); top.appendChild(refs.status); top.appendChild(x); box.appendChild(top);
    var body = el('div', 'rt-body'); box.appendChild(body);
    refs.nav = el('div', 'rt-nav'); refs.main = el('div', 'rt-main'); refs.side = el('div', 'rt-side');
    body.appendChild(refs.nav); body.appendChild(refs.main); body.appendChild(refs.side);
    refs.side.appendChild(el('h3', null, 'CENÁRIO EM TEMPO REAL'));
    var peq = el('div', null, 'Apoio baseado nas regras do playbook. Quem decide é você.'); peq.style.cssText = 'font-size:11px;color:#9fb0bb;margin:2px 0 8px'; refs.side.appendChild(peq);
    var bar = el('div', 'rt-bar'); refs.barra = el('i'); bar.appendChild(refs.barra); refs.side.appendChild(bar);
    refs.painel = el('div'); refs.side.appendChild(refs.painel);
    document.body.appendChild(overlay);
    document.addEventListener('keydown', function (e) {
      if (!overlay.classList.contains('open')) return;
      if (e.key === 'Escape') { fechar(); return; }
      if (/textarea|input/i.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') ir(atual + 1); if (e.key === 'ArrowLeft') ir(atual - 1);
    });
  }

  /* cronômetro (persistido no roteiro: sobrevive a recarregar e a trocar de aparelho) */
  function decorrido() { var c = st.dados.cron || {}; return (c.acum || 0) + (c.ini ? Math.floor((Date.now() - c.ini) / 1000) : 0); }
  function fmt(s) { var m = Math.floor(s / 60), r = s % 60; return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; }
  function pintarRitmo() {
    if (!st) return;
    var d = decorrido(); refs.tempo.textContent = fmt(d); refs.tempo.style.color = d > refs.totalMin * 60 ? '#ff8a7a' : '';
    var alvo = acumMin[atual] || 0;
    if (!d && !(st.dados.cron && st.dados.cron.ini)) { refs.ritmo.textContent = 'Alvo até aqui: ' + alvo + ' min'; refs.ritmo.style.color = '#cfd8de'; return; }
    var dif = d - alvo * 60;
    if (dif > 60) { refs.ritmo.textContent = 'Atrasada ' + Math.round(dif / 60) + ' min (alvo ' + alvo + ')'; refs.ritmo.style.color = '#ff8a7a'; }
    else if (dif < -60) { refs.ritmo.textContent = 'Adiantada ' + Math.round(-dif / 60) + ' min (alvo ' + alvo + ')'; refs.ritmo.style.color = '#8be0b4'; }
    else { refs.ritmo.textContent = 'No ritmo (alvo ' + alvo + ' min)'; refs.ritmo.style.color = '#cfd8de'; }
  }
  function rodarCron() { clearInterval(tickTimer); tickTimer = setInterval(pintarRitmo, 1000); pintarRitmo(); refs.btnCron.textContent = 'Pausar'; }
  function alternarCron() {
    var c = st.dados.cron = st.dados.cron || { acum: 0, ini: null };
    if (c.ini) { c.acum = decorrido(); c.ini = null; clearInterval(tickTimer); refs.btnCron.textContent = 'Retomar'; pintarRitmo(); }
    else { c.ini = Date.now(); rodarCron(); }
    agendar();
  }

  /* navegação */
  function nomeNav() {
    refs.nav.textContent = ''; var gAnt = '', btns = [];
    PASSOS.forEach(function (p, i) {
      if (p.grupo !== gAnt) { refs.nav.appendChild(el('div', 'g', p.grupo)); gAnt = p.grupo; }
      var b = el('button'); b.type = 'button'; b.appendChild(el('span', 'n', p.num || (i === 0 ? '✓' : p.opc ? '+' : '•')));
      b.appendChild(el('span', p.opc ? 'opc' : '', p.titulo)); if (p.min) b.appendChild(el('span', 'm', p.min + '′'));
      b.onclick = function () { ir(i); }; refs.nav.appendChild(b); btns.push(b);
    });
    refs.btns = btns;
  }
  function marcarFeitos() {
    PASSOS.forEach(function (p, i) {
      if (!p.blocos) return; var ids = p.blocos.filter(function (b) { return b.t === 'check'; }).map(function (b) { return b.id; });
      refs.btns[i].classList.toggle('ok', ids.length > 0 && ids.every(function (id) { return st.dados.marcas[id]; }));
    });
  }
  function ir(i) {
    atual = Math.max(0, Math.min(PASSOS.length - 1, i));
    refs.btns.forEach(function (b, k) { b.classList.toggle('on', k === atual); });
    desenhar(); pintarRitmo(); refs.main.scrollTop = 0; st.dados.passo = atual;
  }

  /* blocos */
  function blocoSdr() {
    var d = el('div', 'rt-sdr'); d.appendChild(el('h3', null, 'O QUE A SDR E O FORMULÁRIO JÁ SABEM (NÃO PERGUNTE DE NOVO)'));
    var chaves = Object.keys(ROT_SDR).filter(function (k) { return st.sdr && st.sdr[k]; });
    if (!chaves.length) { d.appendChild(el('div', null, 'Nada registrado ainda. Faça as perguntas normalmente.')); return d; }
    var dl = el('dl'); chaves.forEach(function (k) { dl.appendChild(el('dt', null, ROT_SDR[k])); dl.appendChild(el('dd', null, st.sdr[k])); }); d.appendChild(dl);
    d.appendChild(el('div', null, 'As respostas claras já vêm marcadas com o selo SDR nos botões. Clique para confirmar ou trocar.')).style.cssText = 'font-size:11.5px;color:#9A5B1B;margin-top:8px';
    return d;
  }
  function desenharBloco(b) {
    var d = st.dados;
    if (b.t === 'sdr') return blocoSdr();
    if (b.t === 'cards') { var w = el('div', 'rt-cards'); b.itens.forEach(function (c) { var k = el('div', 'rt-card' + (c.cls ? ' ' + c.cls : '')); k.appendChild(el('h3', null, c.h)); if (c.txt) rich(k, c.txt); if (c.lis) { var ul = el('ul'); c.lis.forEach(function (t) { ul.appendChild(el('li', null, t)); }); k.appendChild(ul); } w.appendChild(k); }); return w; }
    if (b.t === 'passos') { var ol = el('ol', 'rt-pass'); b.itens.forEach(function (t) { ol.appendChild(rich(el('li'), t)); }); return ol; }
    if (b.t === 'dica') return rich(el('div', 'rt-dica' + (b.aviso ? ' av' : '')), b.txt);
    if (b.t === 'check') {
      var lb = el('label', 'rt-chk'), cb = el('input'); cb.type = 'checkbox'; cb.checked = !!d.marcas[b.id]; lb.classList.toggle('m', cb.checked);
      cb.onchange = function () { d.marcas[b.id] = cb.checked; lb.classList.toggle('m', cb.checked); marcarFeitos(); agendar(); };
      lb.appendChild(cb); lb.appendChild(rich(el('span'), b.txt)); return lb;
    }
    if (b.t === 'texto') {
      var g = el('div', 'rt-g'); g.appendChild(el('span', 'rot', b.rot)); var inp = el('input', 'rt-txt'); inp.type = 'text'; inp.maxLength = 120; inp.placeholder = b.ph || ''; inp.value = d.txt[b.campo] || '';
      inp.oninput = function () { d.txt[b.campo] = inp.value; if (inp.value.trim() && !d.sel.sistema) { d.sel.sistema = 'sim'; } if (d.origem) delete d.origem[b.campo]; pintar(); agendar(); };
      g.appendChild(inp); return g;
    }
    if (b.t === 'chips') {
      var w2 = el('div', 'rt-g'); w2.appendChild(el('span', 'rot', b.rot));
      var pinta = function () { [].forEach.call(w2.querySelectorAll('.rt-chip'), function (x, i) { x.classList.toggle('sel', d.sel[b.campo] === b.ops[i][0]); x.classList.toggle('sdr', d.sel[b.campo] === b.ops[i][0] && !!(d.origem && d.origem[b.campo])); }); };
      b.ops.forEach(function (o) {
        var bt = el('button', 'rt-chip', o[1]); bt.type = 'button';
        bt.onclick = function () {
          var veioSdr = d.origem && d.origem[b.campo] === 'sdr';
          if (d.sel[b.campo] === o[0] && veioSdr) { delete d.origem[b.campo]; } // clicar numa resposta da SDR = confirmar
          else { if (d.origem) delete d.origem[b.campo]; if (d.sel[b.campo] === o[0]) delete d.sel[b.campo]; else d.sel[b.campo] = o[0]; }
          pinta(); pintar(); agendar();
        };
        w2.appendChild(bt);
      }); pinta(); return w2;
    }
    return el('div');
  }
  function desenhar() {
    var p = PASSOS[atual]; refs.main.textContent = '';
    if (p.especial === 'transc') { refs.secTr = el('div'); refs.main.appendChild(refs.secTr); carregarTranscricao(st.id); refs.side.style.display = 'none'; return; }
    refs.side.style.display = '';
    if (p.etiqueta) refs.main.appendChild(el('div', 'rt-et', p.etiqueta));
    refs.main.appendChild(el('div', 'rt-h2', p.h2 || p.titulo));
    if (p.sub) refs.main.appendChild(rich(el('div', 'rt-sub'), p.sub));
    if (p.pergunta) refs.main.appendChild(el('div', 'rt-q', '“' + p.pergunta + '”'));
    p.blocos.forEach(function (b) { refs.main.appendChild(desenharBloco(b)); });
    var nt = el('div', 'rt-notas'); nt.appendChild(el('label', null, 'ANOTAÇÕES')); var ta = el('textarea'); ta.placeholder = 'Anotações desta etapa…'; ta.value = st.dados.notas[p.id] || '';
    ta.oninput = function () { st.dados.notas[p.id] = ta.value; agendar(); }; nt.appendChild(ta); refs.main.appendChild(nt);
    var nav2 = el('div'); nav2.style.cssText = 'display:flex;justify-content:space-between;margin-top:18px';
    var a = el('button', 'rt-btn', '← Anterior'); a.type = 'button'; a.style.background = '#fff'; a.style.color = '#0D1F2D'; a.style.border = '1px solid #e6e1d9'; a.onclick = function () { ir(atual - 1); }; if (atual === 0) a.style.visibility = 'hidden';
    var n = el('button', 'rt-btn', 'Próximo →'); n.type = 'button'; n.onclick = function () { ir(atual + 1); }; nav2.appendChild(a); nav2.appendChild(n); refs.main.appendChild(nav2);
  }

  function bloco(cls, tit, itens) {
    if (!itens.length) return null;
    var b = el('div', 'rt-b ' + cls); b.appendChild(el('h4', null, tit));
    if (itens.length === 1) b.appendChild(document.createTextNode(itens[0])); else { var ul = el('ul'); itens.forEach(function (t) { ul.appendChild(el('li', null, t)); }); b.appendChild(ul); }
    return b;
  }
  function pintar() {
    var r = motor(st.dados.sel);
    refs.barra.style.width = Math.round(r.feitos / r.total * 100) + '%'; refs.painel.textContent = '';
    var prox = el('div', 'rt-b p'); prox.appendChild(el('h4', null, 'PRÓXIMA PERGUNTA')); prox.appendChild(document.createTextNode(r.prox || 'Tudo respondido. Avance para apresentar o caminho.')); refs.painel.appendChild(prox);
    [bloco('d', 'CAMINHO SUGERIDO', r.caminho), bloco('', 'NÍVEL DO ACOMPANHAMENTO', r.nivel), bloco('', 'TERCEIRIZADA', r.terc), bloco('a', 'ATENÇÃO', r.alertas), bloco('', 'ANOTAR PARA A PROPOSTA', r.notas)].forEach(function (b) { if (b) refs.painel.appendChild(b); });
    st.motor = { caminho: r.caminho, nivel_sinal: r.nivelMax ? NIVEIS[r.nivelMax] : null, terceirizada: r.tercEstado, faixa: r.faixa, alertas: r.alertas };
  }

  function agendar() {
    st.dados.atualizado_em = new Date().toISOString();
    refs.status.textContent = 'Salvando…'; refs.status.style.color = '#D9A066';
    clearTimeout(saveTimer); saveTimer = setTimeout(gravar, 600);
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

  async function carregarTranscricao(id) {
    refs.secTr.textContent = '';
    var box = el('div'); refs.secTr.appendChild(box);
    box.appendChild(el('div', 'rt-h2', 'Transcrição da reunião'));
    var corpo = el('div', 'rt-transc', 'Carregando…'); box.appendChild(corpo);
    try {
      var res = await SB.from('karia_transcricoes').select('texto,created_at,origem').eq('pipeline_id', id).order('created_at', { ascending: false }).limit(1);
      if (res.error) throw res.error;
      if (!st || st.id !== id) return;
      var t = res.data && res.data[0];
      corpo.textContent = t ? t.texto : 'Ainda não há transcrição arquivada para este lead. Ela aparece aqui cerca de 10 a 20 minutos depois de a reunião terminar.';
      if (t) { var info = el('div', null, 'Arquivada em ' + new Date(t.created_at).toLocaleString('pt-BR') + ' · origem: ' + (t.origem === 'manual' ? 'colada manualmente' : 'Teams')); info.style.cssText = 'font-size:11px;color:#6b7280;margin:4px 0 6px'; box.insertBefore(info, corpo); }
    } catch (e) { corpo.textContent = 'Não foi possível carregar a transcrição.'; }
  }

  /* o que a SDR/formulário já sabe: dossiê do contato (RLS do usuário) + fichas da KA (RPC restrita ao dono do card) */
  async function carregarSdr(id, card) {
    var sdr = {};
    try { if (card && card.contato_id) { var r1 = await SB.from('karia_contatos').select('obs').eq('id', card.contato_id).single(); if (!r1.error && r1.data) sdr = lerDossie(r1.data.obs); } } catch (e) { /* segue sem */ }
    try { var r2 = await SB.rpc('karia_roteiro_sdr', { p_pipeline_id: id }); if (!r2.error && r2.data) Object.keys(r2.data).forEach(function (k) { if (!sdr[k]) sdr[k] = r2.data[k]; }); } catch (e) { /* segue sem */ }
    return sdr;
  }

  async function abrir(id) {
    if (!id) { if (typeof showToast === 'function') showToast('Salve o lead antes de abrir o roteiro', 'err'); return; }
    montar();
    var card = (typeof pipData !== 'undefined') ? pipData.find(function (x) { return x.id === id; }) : null;
    var nome = card && card.contato ? (card.contato.empresa || card.contato.nome || '') : '';
    var dados = { v: 2 };
    try {
      var res = await SB.from('karia_pipeline').select('roteiro').eq('id', id).single();
      if (!res.error && res.data && res.data.roteiro && typeof res.data.roteiro === 'object') dados = res.data.roteiro;
    } catch (e) { /* abre vazio */ }
    dados.v = 2; dados.sel = dados.sel || {}; dados.txt = dados.txt || {}; dados.notas = dados.notas || {}; dados.marcas = dados.marcas || {}; dados.origem = dados.origem || {};
    st = { id: id, dados: dados, motor: null, sdr: {} };
    refs.titulo.textContent = ''; refs.titulo.appendChild(document.createTextNode('Roteiro da reunião · ')); refs.titulo.appendChild(el('small', null, nome || 'lead'));
    refs.status.textContent = dados.atualizado_em ? 'Salvo ✓' : ''; refs.status.style.color = '#8be0b4';
    nomeNav(); atual = Math.min(dados.passo || 0, PASSOS.length - 1); overlay.classList.add('open');
    st.sdr = await carregarSdr(id, card);
    if (!st || st.id !== id) return;
    // pré-preenche (uma vez) só o que ainda está em branco e é claro
    if (!dados.sdr_aplicado) {
      var pre = paraSel(st.sdr), mudou = false;
      Object.keys(pre.sel).forEach(function (k) { if (!dados.sel[k]) { dados.sel[k] = pre.sel[k]; dados.origem[k] = 'sdr'; mudou = true; } });
      Object.keys(pre.txt).forEach(function (k) { if (!dados.txt[k]) { dados.txt[k] = pre.txt[k]; dados.origem[k] = 'sdr'; mudou = true; } });
      if (st.sdr.dor_principal && !dados.notas.p1) { dados.notas.p1 = 'SDR: ' + st.sdr.dor_principal; mudou = true; }
      dados.sdr_aplicado = true; if (mudou) agendar(); else { refs.status.textContent = ''; }
    }
    var c = dados.cron; if (c && c.ini) rodarCron(); else { refs.btnCron.textContent = (c && c.acum) ? 'Retomar' : 'Iniciar'; }
    ir(atual); marcarFeitos(); pintar();
  }

  async function fechar() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; await gravar(); }
    clearInterval(tickTimer); tickTimer = null;
    if (overlay) overlay.classList.remove('open');
    st = null;
  }

  window.rtOpen = abrir;
})();
