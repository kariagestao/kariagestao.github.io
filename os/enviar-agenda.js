// Envio dos e-mails pela operacao@: Controle de Prazos (passo 3) e Relatório de Publicações (passo 3).
// Destinatários e assunto vêm da função os-enviar-agenda: esta página não os escolhe.
// "Aprovar e enviar agora" envia na hora; "Aprovar e agendar" guarda o e-mail aprovado e a função o envia no horário (margem de 5 min).
(function () {
  const AGENDAS = { geral: 'Geral', validacao: 'Validações', protocolo: 'Protocolos', busca: 'Busca de Bens', financeiro: 'Financeiro', outros: 'Outros Clientes' };

  const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const br = (iso) => iso.split('-').reverse().join('/');
  const hora = (ts) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const somaDias = (iso, n) => new Date(Date.parse(iso + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);

  // Observação livre para o cliente: uma por e-mail (tipo + equipe), vale só no dia em que foi escrita.
  const notas = {};
  const lerNota = (tipo, eq) => { const n = notas[tipo + ':' + eq]; return n && n.dia === hoje() ? n.texto : ''; };
  const limparNotas = (tipo) => Object.keys(notas).forEach((k) => { if (k.startsWith(tipo + ':')) delete notas[k]; });
  // Bloco que entra no e-mail (tabela + bgcolor porque o Outlook ignora fundo em CSS).
  function blocoNota(tipo, eq) {
    const t = lerNota(tipo, eq).trim();
    if (!t) return '';
    return '<tr><td style="padding:6px 22px 10px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
      '<td bgcolor="#FFF8E1" style="background:#FFF8E1;border-left:3px solid #B87333;padding:10px 14px">' +
      '<p style="margin:0 0 4px;font-size:9px;font-weight:bold;letter-spacing:1px;color:#B87333;font-family:Arial"><font color="#B87333">OBSERVAÇÕES</font></p>' +
      '<p style="margin:0;font-size:12px;line-height:1.6;color:#333333;font-family:Arial"><font color="#333333">' + esc(t).replace(/\r?\n/g, '<br>') + '</font></p>' +
      '</td></tr></table></td></tr>';
  }

  // c = { tipo, prefixo, api, titulo, equipes, financeiro(eq), total(eq), html(eq), detalhes(eq), validarData(), dataRef() }
  function criar(c) {
    let atual = Object.keys(c.equipes)[0];
    let previas = {};
    let ocupado = false;
    let pedido = 0;
    const el = (s) => document.getElementById(c.prefixo + s);

    function montar() {
      const caixa = document.getElementById(c.prefixo + 'Caixa');
      if (!caixa) return;
      const a = c.api;
      caixa.innerHTML =
        '<div class="inst-box">' +
        '<h4>' + c.titulo + '</h4>' +
        '<div id="' + c.prefixo + 'Dados" style="font-size:11px;color:#555;line-height:1.8"></div>' +
        '<label style="display:block;font-size:11px;color:#555;margin:6px 0">Observações para o cliente (opcional; entram no e-mail da aba escolhida)' +
        '<textarea id="' + c.prefixo + 'Nota" rows="3" oninput="' + a + '.anotar(this.value)" placeholder="Ex.: Processo 0000000-00.0000.0.00.0000: favor verificar..." ' +
        'style="display:block;width:100%;box-sizing:border-box;margin-top:3px;padding:6px 8px;border:.5px solid #ccc;border-radius:4px;font-size:12px;font-family:inherit;resize:vertical"></textarea></label>' +
        '<div class="btn-row" style="align-items:center;flex-wrap:wrap;gap:6px">' +
        '<button class="btn btn-ghost btn-sm" id="' + c.prefixo + 'Teste" onclick="' + a + '.mandar(\'teste\')" disabled>✉ Enviar teste para mim</button>' +
        '<div style="flex:1"></div>' +
        '<label style="font-size:11px;color:#555">Horário de hoje: <input type="time" id="' + c.prefixo + 'Horario" value="08:30" style="padding:4px 6px;border:.5px solid #ccc;border-radius:4px;font-size:12px;font-family:inherit"></label>' +
        '<button class="btn btn-copper" id="' + c.prefixo + 'Agendar" onclick="' + a + '.mandar(\'agendar\')" disabled>⏰ Aprovar e agendar</button>' +
        '<button class="btn btn-primary" id="' + c.prefixo + 'Enviar" onclick="' + a + '.mandar(\'enviar\')" disabled>Aprovar e enviar agora</button>' +
        '</div>' +
        '<div id="' + c.prefixo + 'Msg" style="font-size:11px;margin-top:6px"></div>' +
        '</div>';
    }

    async function chamar(corpo) {
      const { data, error } = await SB.functions.invoke('os-enviar-agenda', { body: { tipo: c.tipo, ...corpo } });
      if (error) throw error;
      return data;
    }

    function aviso(texto, cor) {
      const m = el('Msg');
      if (!m) return;
      m.textContent = texto || '';
      m.style.color = cor || '#555';
    }

    function dataRefCorpo() { return c.tipo === 'publicacoes' ? { data_ref: c.dataRef() } : {}; }

    function preencherNota() {
      const t = el('Nota');
      if (t && t.value !== lerNota(c.tipo, atual)) t.value = lerNota(c.tipo, atual);
    }

    function anotar(texto) {
      notas[c.tipo + ':' + atual] = { texto, dia: hoje() };
      c.redesenhar(atual);
      const p = previas[atual];
      if (p && p.agendado) aviso('O e-mail já agendado não muda sozinho: clique em "Aprovar e agendar" de novo para incluir a observação.', '#8b1a1a');
      else aviso('');
    }

    function desenhar() {
      preencherNota();
      const p = previas[atual];
      const dados = el('Dados');
      if (!dados) return;
      const enviar = el('Enviar'), agendar = el('Agendar'), teste = el('Teste');
      teste.disabled = enviar.disabled = agendar.disabled = ocupado || !p || p.situacao !== 'ok';
      enviar.textContent = 'Aprovar e enviar agora';
      if (!p) { dados.textContent = 'Preparando o envio…'; return; }
      if (p.situacao !== 'ok') { dados.textContent = 'Envio pelo sistema indisponível agora. Use o botão de baixar e envie pelo Outlook.'; return; }
      let h = '<b>De:</b> operacao@kariagestao.com<br><b>Para:</b> ' + esc(p.para.join('; '));
      if (p.copia.length) h += '<br><b>Cópia:</b> ' + esc(p.copia.join('; '));
      h += '<br><b>Assunto:</b> ' + esc(p.assunto);
      h += '<br><b>Conteúdo:</b> ' + c.detalhes(atual);
      if (p.enviado) {
        h += '<br><b style="color:' + (p.enviado.status === 'enviado' ? '#1a5c3a">✓ Já enviado hoje' : '#8b1a1a">⚠ Envio de hoje sem confirmação (confira os Enviados da operacao@)') +
          ' às ' + hora(p.enviado.criado_em) + ' por ' + esc(p.enviado.enviado_por) + '</b>';
        enviar.textContent = 'Enviar novamente';
      }
      if (p.agendado) {
        h += '<br><b style="color:#B87333">⏰ Agendado para as ' + hora(p.agendado.agendado_para) + ' (por ' + esc(p.agendado.enviado_por) + ')</b> ' +
          '<a href="#" onclick="' + c.api + '.cancelar(' + Number(p.agendado.id) + ');return false" style="color:#8b1a1a;font-size:11px">cancelar agendamento</a>';
      }
      dados.innerHTML = h;
    }

    async function atualizar() {
      const meu = ++pedido;
      previas = {};
      aviso('');
      desenhar();
      await Promise.all(Object.keys(c.equipes).map(async (equipe) => {
        let r;
        try { r = await chamar({ acao: 'previa', equipe, financeiro: c.financeiro(equipe), ...dataRefCorpo() }); }
        catch (e) { r = { situacao: 'indisponivel' }; }
        if (meu === pedido) previas[equipe] = r;
      }));
      if (meu === pedido) desenhar();
    }

    function mostrar(equipe) { atual = equipe; aviso(''); desenhar(); }

    async function cancelar(id) {
      const equipe = atual;
      if (!confirm('Cancelar o envio agendado? O e-mail NÃO sairá no horário.')) return;
      try { await chamar({ acao: 'cancelar', equipe, id }); } catch (e) { /* a prévia abaixo mostra o estado real */ }
      try { previas[equipe] = await chamar({ acao: 'previa', equipe, financeiro: c.financeiro(equipe), ...dataRefCorpo() }); } catch (e) { /* mantém */ }
      desenhar();
      aviso('Agendamento cancelado.', '#555');
    }

    async function mandar(acao) {
      const equipe = atual;
      const p = previas[equipe];
      if (ocupado || !p || p.situacao !== 'ok') return;
      const chk = c.validarData();
      if (!chk.ok) { aviso(chk.msg, '#8b1a1a'); return; }
      let horario = '';
      if (acao === 'agendar') {
        horario = (el('Horario').value || '').trim();
        if (!/^\d{2}:\d{2}$/.test(horario)) { aviso('Escolha o horário do envio.', '#8b1a1a'); return; }
        const agora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Sao_Paulo' });
        if (horario <= agora) { aviso('Esse horário já passou (agora são ' + agora + '). Escolha um horário à frente ou use "Aprovar e enviar agora".', '#8b1a1a'); return; }
      }
      const total = c.total(equipe);
      const financeiro = c.financeiro(equipe);
      if (acao === 'enviar' || acao === 'agendar') {
        const cabeca = p.enviado ? 'ATENÇÃO: este e-mail já saiu hoje. ' + (acao === 'agendar' ? 'Agendar' : 'Enviar') + ' DE NOVO?\n\n'
          : acao === 'agendar' ? 'Agendar o envio ao cliente para as ' + horario + ' de hoje?\n\n' : 'Enviar ao cliente agora?\n\n';
        const texto = cabeca + 'Para: ' + p.para.join('; ') + (p.copia.length ? '\nCópia: ' + p.copia.join('; ') : '') +
          '\nAssunto: ' + p.assunto + '\nConteúdo: ' + c.detalhes(equipe).replace(/<[^>]+>/g, '') + (lerNota(c.tipo, equipe).trim() ? '\nSua observação: ' + lerNota(c.tipo, equipe).trim() : '') + (c.confirmacao ? '\n\n' + c.confirmacao(equipe) : '') +
          (acao === 'agendar' ? '\n\nO sistema envia nesse horário (margem de até 5 minutos). Você pode cancelar antes.' : '');
        if (!confirm(texto)) return;
      }
      ocupado = true;
      desenhar();
      aviso(acao === 'agendar' ? 'Agendando…' : 'Enviando…');
      let r;
      try {
        r = await chamar({ acao, equipe, financeiro, total, reenviar: !!p.enviado, horario, html: c.html(equipe), ...dataRefCorpo() });
      } catch (e) {
        r = { situacao: 'incerto' };
      }
      ocupado = false;
      const nome = c.equipes[equipe];
      const textos = {
        enviado: [acao === 'teste' ? '✓ Teste enviado para ' + (r.para || []).join('; ') + '. Nada foi para o cliente.' : '✓ E-mail ' + nome + ' enviado ao cliente.', '#1a5c3a'],
        agendado: ['✓ E-mail ' + nome + ' agendado para as ' + (r.agendado_para ? hora(r.agendado_para) : horario) + '. O sistema envia nessa hora e avisa no Telegram.', '#1a5c3a'],
        horario_passado: ['Esse horário já passou. Escolha um horário à frente.', '#8b1a1a'],
        ja_enviado: ['Este e-mail já foi enviado hoje. Nada saiu agora.', '#8b1a1a'],
        em_andamento: ['Já há um envio em andamento. Nada saiu agora.', '#8b1a1a'],
        data_errada: ['A data do relatório não confere com a de hoje/ontem. Nada foi enviado.', '#8b1a1a'],
        sem_permissao: ['O envio pela operacao@ ainda não está liberado no Outlook. Nada foi enviado.', '#8b1a1a'],
        incerto: ['Não recebi a confirmação. Confira os Itens Enviados da operacao@ antes de tentar de novo.', '#8b1a1a'],
      };
      const [texto, cor] = textos[r.situacao] || ['Não foi enviado: ' + (r.detalhe || r.erro || 'erro inesperado') + '.', '#8b1a1a'];
      try { previas[equipe] = await chamar({ acao: 'previa', equipe, financeiro, ...dataRefCorpo() }); } catch (e) { /* mantém a anterior */ }
      desenhar();
      if (atual === equipe) aviso(texto, cor);
      showToast(texto, r.situacao === 'enviado' || r.situacao === 'agendado' ? 'ok' : 'err');
    }

    montar();
    return { atualizar, mostrar, mandar, cancelar, anotar };
  }

  // ---------- Controle de Prazos ----------
  const linhas = (equipe) => (equipe === 'sicredi' ? rSicredi : rOutros);
  const prazos = criar({
    tipo: 'prazos', prefixo: 'envio', api: 'envioPrazos',
    titulo: 'Aprovar e enviar (um e-mail de cada vez: escolha a aba abaixo)',
    equipes: { sicredi: 'SICREDI/ALTIS', outros: 'Outros Clientes' },
    financeiro: (eq) => eq === 'sicredi' && rSicredi.some((r) => r.origem === 'financeiro' && !/conclu/i.test(r.sit || '')),
    total: (eq) => linhas(eq).length,
    html: (eq) => buildEmail(linhas(eq), eq === 'sicredi' ? 'SICREDI/ALTIS' : 'Outros Clientes'),
    redesenhar: (eq) => { document.getElementById('prev-' + eq).innerHTML = buildEmail(linhas(eq), eq === 'sicredi' ? 'SICREDI/ALTIS' : 'Outros Clientes'); },
    dataRef: () => hoje(),
    validarData: () => {
      const d = document.getElementById('refDate').value;
      return d === hoje() ? { ok: true }
        : { ok: false, msg: 'A "Data de envio" está em ' + br(d || hoje()) + '. Ajuste para hoje (' + br(hoje()) + ') no passo 1 e gere de novo.' };
    },
    detalhes: (eq) => { const n = linhas(eq).length; return n ? n + ' tarefa(s)' : '<b style="color:#B87333">sem pendências</b>'; },
    confirmacao: () => {
      const carregadas = Object.keys(AGENDAS).filter((o) => loaded[o]).map((o) => AGENDAS[o]);
      const faltando = Object.keys(AGENDAS).filter((o) => !loaded[o]).map((o) => AGENDAS[o]);
      return 'Agendas carregadas: ' + (carregadas.join(', ') || 'nenhuma') + '\nNão carregadas: ' + (faltando.join(', ') || 'nenhuma');
    },
  });

  // ---------- Relatório de Publicações ----------
  const pub = criar({
    tipo: 'publicacoes', prefixo: 'pubEnvio', api: 'envioPub',
    titulo: 'Aprovar e enviar o Relatório de Publicações (um e-mail de cada vez: escolha a aba abaixo)',
    equipes: { sicredi: 'SICREDI/ALTIS', outros: 'Outros Clientes' },
    financeiro: () => false,
    total: (eq) => pubResumo(eq).total,
    html: (eq) => pubBuildEmail(eq),
    redesenhar: (eq) => { document.getElementById('previewContent').innerHTML = pubBuildEmail(eq); },
    dataRef: () => document.getElementById('pubDate').value,
    validarData: () => {
      const d = document.getElementById('pubDate').value;
      return d && d < hoje() && d >= somaDias(hoje(), -7) ? { ok: true }
        : { ok: false, msg: 'A "Data de referência" (' + (d ? br(d) : 'vazia') + ') deve ser um dia anterior a hoje (o relatório é sempre do dia anterior). Ajuste no passo 1 e processe de novo.' };
    },
    detalhes: (eq) => { const r = pubResumo(eq); return r.total ? r.texto : '<b style="color:#B87333">nada a relatar</b>'; },
  });

  // Dia raro: nenhum relatório trouxe anexo, e os dois e-mails saem "sem pendências".
  function seguirSemAnexo() {
    if (Object.keys(loaded).length) { alert('Há agendas carregadas. Use o botão "Processar".'); return; }
    if (!confirm('Confirma que NENHUM relatório do CPJ veio com anexo hoje?\n\nOs dois e-mails serão gerados sem pendências. Você ainda revisa e aprova antes de enviar.')) return;
    processarTudo();
  }

  window.envioPrazos = prazos;
  window.envioPub = pub;
  window.envioAtualizar = prazos.atualizar;
  window.envioMostrar = prazos.mostrar;
  window.envioMandar = prazos.mandar;
  window.envioSemAnexo = seguirSemAnexo;
  window.blocoNota = blocoNota;
  window.limparNotas = limparNotas;
})();
