// Envio dos e-mails da agenda (Controle de Prazos, passo 3).
// Destinatários e assunto vêm da função os-enviar-agenda: esta página não os escolhe.
(function () {
  const EQUIPES = { sicredi: 'SICREDI/ALTIS', outros: 'Outros Clientes' };
  const AGENDAS = { geral: 'Geral', validacao: 'Validações', protocolo: 'Protocolos', busca: 'Busca de Bens', financeiro: 'Financeiro', outros: 'Outros Clientes' };
  let atual = 'sicredi';
  let previas = {};
  let ocupado = false;
  let pedido = 0;

  const el = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const br = (iso) => iso.split('-').reverse().join('/');
  const hora = (ts) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const linhas = (equipe) => (equipe === 'sicredi' ? rSicredi : rOutros);
  const temFinanceiro = (equipe) => equipe === 'sicredi' && rSicredi.some((r) => r.origem === 'financeiro' && !/conclu/i.test(r.sit || ''));

  async function chamar(corpo) {
    const { data, error } = await SB.functions.invoke('os-enviar-agenda', { body: corpo });
    if (error) throw error;
    return data;
  }

  function aviso(texto, cor) {
    const m = el('envioMsg');
    m.textContent = texto || '';
    m.style.color = cor || '#555';
  }

  function desenhar() {
    const p = previas[atual];
    const dados = el('envioDados');
    const enviar = el('btnEnviar');
    const teste = el('btnTeste');
    teste.disabled = enviar.disabled = ocupado || !p || p.situacao !== 'ok';
    enviar.textContent = 'Aprovar e enviar ' + EQUIPES[atual];
    if (!p) { dados.textContent = 'Preparando o envio…'; return; }
    if (p.situacao !== 'ok') { dados.textContent = 'Envio pelo sistema indisponível agora. Use o botão de baixar e envie pelo Outlook.'; return; }
    const n = linhas(atual).length;
    let h = '<b>De:</b> operacao@kariagestao.com<br><b>Para:</b> ' + esc(p.para.join('; '));
    if (p.copia.length) h += '<br><b>Cópia:</b> ' + esc(p.copia.join('; '));
    h += '<br><b>Assunto:</b> ' + esc(p.assunto);
    h += '<br><b>Conteúdo:</b> ' + (n ? n + ' tarefa(s)' : '<b style="color:#B87333">sem pendências</b>');
    if (p.enviado) {
      h += '<br><b style="color:' + (p.enviado.status === 'enviado' ? '#1a5c3a">✓ Já enviado hoje' : '#8b1a1a">⚠ Envio de hoje sem confirmação (confira os Enviados da operacao@)') +
        ' às ' + hora(p.enviado.criado_em) + ' por ' + esc(p.enviado.enviado_por) + '</b>';
      enviar.textContent = 'Enviar novamente';
    }
    dados.innerHTML = h;
  }

  async function atualizar() {
    const meu = ++pedido;
    previas = {};
    aviso('');
    desenhar();
    await Promise.all(Object.keys(EQUIPES).map(async (equipe) => {
      let r;
      try { r = await chamar({ acao: 'previa', equipe, financeiro: temFinanceiro(equipe) }); }
      catch (e) { r = { situacao: 'indisponivel' }; }
      if (meu === pedido) previas[equipe] = r;
    }));
    if (meu === pedido) desenhar();
  }

  function mostrar(equipe) { atual = equipe; aviso(''); desenhar(); }

  async function mandar(acao) {
    const equipe = atual;
    const p = previas[equipe];
    if (ocupado || !p || p.situacao !== 'ok') return;
    if (el('refDate').value !== hoje()) {
      aviso('A "Data de envio" está em ' + br(el('refDate').value || hoje()) + '. Ajuste para hoje (' + br(hoje()) + ') no passo 1 e gere de novo.', '#8b1a1a');
      return;
    }
    const rows = linhas(equipe);
    const financeiro = temFinanceiro(equipe);
    if (acao === 'enviar') {
      const carregadas = Object.keys(AGENDAS).filter((o) => loaded[o]).map((o) => AGENDAS[o]);
      const faltando = Object.keys(AGENDAS).filter((o) => !loaded[o]).map((o) => AGENDAS[o]);
      const texto = (p.enviado ? 'ATENÇÃO: este e-mail já saiu hoje. Enviar DE NOVO?\n\n' : 'Enviar ao cliente agora?\n\n') +
        'Para: ' + p.para.join('; ') + (p.copia.length ? '\nCópia: ' + p.copia.join('; ') : '') +
        '\nAssunto: ' + p.assunto +
        '\nConteúdo: ' + (rows.length ? rows.length + ' tarefa(s)' : 'SEM PENDÊNCIAS') +
        '\n\nAgendas carregadas: ' + (carregadas.join(', ') || 'nenhuma') +
        '\nNão carregadas: ' + (faltando.join(', ') || 'nenhuma');
      if (!confirm(texto)) return;
    }
    ocupado = true;
    desenhar();
    aviso('Enviando…');
    let r;
    try {
      r = await chamar({ acao, equipe, financeiro, total: rows.length, reenviar: !!p.enviado, html: buildEmail(rows, EQUIPES[equipe]) });
    } catch (e) {
      r = { situacao: 'incerto' };
    }
    ocupado = false;
    const textos = {
      enviado: [acao === 'teste' ? '✓ Teste enviado para ' + (r.para || []).join('; ') + '. Nada foi para o cliente.' : '✓ E-mail ' + EQUIPES[equipe] + ' enviado ao cliente.', '#1a5c3a'],
      ja_enviado: ['Este e-mail já foi enviado hoje. Nada saiu agora.', '#8b1a1a'],
      em_andamento: ['Já há um envio em andamento. Nada saiu agora.', '#8b1a1a'],
      data_errada: ['A data dentro do e-mail não é a de hoje. Nada foi enviado.', '#8b1a1a'],
      sem_permissao: ['O envio pela operacao@ ainda não está liberado no Outlook. Nada foi enviado.', '#8b1a1a'],
      incerto: ['Não recebi a confirmação. Confira os Itens Enviados da operacao@ antes de tentar de novo.', '#8b1a1a'],
    };
    const [texto, cor] = textos[r.situacao] || ['Não foi enviado: ' + (r.detalhe || r.erro || 'erro inesperado') + '.', '#8b1a1a'];
    try { previas[equipe] = await chamar({ acao: 'previa', equipe, financeiro }); } catch (e) { /* mantém a anterior */ }
    desenhar();
    if (atual === equipe) aviso(texto, cor);
    showToast(texto, r.situacao === 'enviado' ? 'ok' : 'err');
  }

  // Dia raro: nenhum relatório trouxe anexo, e os dois e-mails saem "sem pendências".
  function seguirSemAnexo() {
    if (Object.keys(loaded).length) { alert('Há agendas carregadas. Use o botão "Processar".'); return; }
    if (!confirm('Confirma que NENHUM relatório do CPJ veio com anexo hoje?\n\nOs dois e-mails serão gerados sem pendências. Você ainda revisa e aprova antes de enviar.')) return;
    processarTudo();
  }

  window.envioAtualizar = atualizar;
  window.envioMostrar = mostrar;
  window.envioMandar = mandar;
  window.envioSemAnexo = seguirSemAnexo;
})();
