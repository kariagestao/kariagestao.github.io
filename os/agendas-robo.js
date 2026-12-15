// KA Controller no Controle de Prazos: carrega sozinho os PDFs que o robô (os-agendas-cpj) pegou na operacao@.
// A leitura dos PDFs é a mesma da importação manual (pdf-cpj.js).
(function () {
  const AGENDAS = { geral: 'Geral', validacao: 'Validações', protocolo: 'Protocolos', busca: 'Busca de Bens', financeiro: 'Financeiro', outros: 'Outros Clientes' };
  let ocupado = false;

  const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const nomes = (l) => l.map((a) => AGENDAS[a.agenda]).join(', ');

  function mostrar(linhas) {
    const caixa = document.getElementById('roboMsg');
    caixa.textContent = '';
    linhas.forEach(([texto, cor]) => {
      const p = document.createElement('div');
      p.textContent = texto;
      p.style.color = cor || '#555';
      caixa.appendChild(p);
    });
    caixa.style.display = linhas.length ? 'block' : 'none';
  }

  // manual = clicou no botão: busca na caixa agora e carrega mesmo que a agenda do dia já tenha saído
  async function buscar(manual) {
    if (ocupado || !SB) return;
    ocupado = true;
    try {
      const dia = hoje();
      let situacao = 'ok';
      if (manual) {
        mostrar([['Buscando os relatórios na operacao@…']]);
        const { data, error } = await SB.functions.invoke('os-agendas-cpj', { body: {} });
        situacao = error ? 'erro' : data.situacao;
      }
      let { data: linhas, error } = await SB.from('os_agendas_cpj').select('agenda,situacao,arquivo').eq('dia', dia);
      if (error) throw error;
      if (situacao !== 'ok') {
        mostrar([['Não consegui ler a caixa operacao@ agora. Importe os PDFs pelo botão ao lado.', '#8b1a1a']]);
        return;
      }
      if (!linhas.length) {
        mostrar(manual ? [['Nenhum relatório do CPJ chegou hoje.', '#8b1a1a']] : []);
        return;
      }

      let jaEnviou = false;
      if (!manual) {
        const r = await SB.from('os_envios_agenda').select('id').eq('tipo', 'prazos').eq('data_envio', dia).eq('teste', false).not('status', 'in', '(falhou,cancelado,agendado)').limit(1);
        jaEnviou = !!(r.data && r.data.length);
      }

      linhas = linhas.filter((l) => AGENDAS[l.agenda]); // a "controladoria" é das Publicações, não dos Prazos
      if (!linhas.length) {
        mostrar(manual ? [['Nenhum relatório do CPJ chegou hoje.', '#8b1a1a']] : []);
        return;
      }
      const comAnexo = linhas.filter((l) => l.situacao === 'anexo' && l.arquivo);
      const avisos = [];
      const falhas = [];
      if (!jaEnviou) {
        for (const l of comAnexo) {
          if (loaded[l.agenda]) continue;
          const arq = await SB.storage.from('agendas-cpj').download(l.arquivo);
          if (arq.error) { falhas.push(l); continue; }
          await importarPdfCpj(new File([arq.data], 'CPJ ' + AGENDAS[l.agenda] + ' ' + dia + '.pdf', { type: 'application/pdf' }));
          if (!loaded[l.agenda]) falhas.push(l);
        }
      }

      const carregadas = comAnexo.filter((l) => loaded[l.agenda]);
      const sem = linhas.filter((l) => l.situacao === 'sem_pendencia');
      const erro = linhas.filter((l) => l.situacao === 'erro');
      const faltam = Object.keys(AGENDAS).filter((a) => !linhas.some((l) => l.agenda === a)).map((agenda) => ({ agenda }));
      if (jaEnviou) avisos.push(['A agenda de hoje já foi enviada; não carreguei de novo. Para carregar, clique em "Buscar agendas de hoje".']);
      if (carregadas.length) avisos.push(['✓ Carregadas pelo KA Controller: ' + nomes(carregadas), '#1a5c3a']);
      if (sem.length) avisos.push(['○ Sem pendência (validar direto no sistema): ' + nomes(sem)]);
      if (erro.length || falhas.length) avisos.push(['⚠ Conferir o e-mail e importar à mão: ' + nomes([...erro, ...falhas]), '#8b1a1a']);
      if (faltam.length) avisos.push(['✗ Não chegou: ' + nomes(faltam), '#8b1a1a']);
      mostrar(avisos);
    } catch (e) {
      mostrar(manual ? [['Não consegui buscar as agendas (' + e.message + '). Importe os PDFs pelo botão ao lado.', '#8b1a1a']] : []);
    } finally {
      ocupado = false;
    }
  }

  window.agendasDoDia = buscar;

  // ---------- Relatório de Publicações: Agenda da Controladoria ----------
  // O mesmo robô guarda o PDF da "Agenda da Controladoria"; aqui ele é lido e entregue ao passo 1 das Publicações.
  let ocupadoPub = false;
  const diaAnteriorUtil = () => {
    const d = new Date(hoje() + 'T12:00:00Z');
    do { d.setUTCDate(d.getUTCDate() - 1); } while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
    return d.toISOString().slice(0, 10);
  };
  const msgPub = (texto, cor) => {
    const m = document.getElementById('pubLoadMsg');
    if (!m) return;
    m.textContent = texto;
    m.style.color = cor || '#555';
  };

  async function controladoria(manual) {
    if (ocupadoPub || !SB) return;
    if (!manual && pubCSVData) return; // já tem agenda carregada (à mão ou por aqui)
    ocupadoPub = true;
    try {
      const dia = hoje();
      if (manual) {
        msgPub('Buscando a Agenda da Controladoria na operacao@…');
        const { data, error } = await SB.functions.invoke('os-agendas-cpj', { body: {} });
        if (error || data.situacao !== 'ok') { msgPub('Não consegui ler a caixa operacao@ agora. Importe o arquivo pelo cartão abaixo.', '#8b1a1a'); return; }
      } else {
        const j = await SB.from('os_envios_agenda').select('id').eq('tipo', 'publicacoes').eq('data_envio', dia).eq('teste', false).not('status', 'in', '(falhou,cancelado,agendado)').limit(1);
        if (j.data && j.data.length) { msgPub('O relatório de Publicações de hoje já foi enviado; não carreguei a agenda de novo. Para carregar, clique em "Buscar agenda de hoje".'); return; }
      }
      // Segunda-feira: o e-mail de hoje é o de domingo (vazio); o relatório é o das publicações de sexta, que chegou no sábado.
      const segunda = new Date(dia + 'T12:00:00Z').getUTCDay() === 1;
      const diaAgenda = segunda ? new Date(Date.parse(dia + 'T12:00:00Z') - 2 * 86400000).toISOString().slice(0, 10) : dia;
      const { data: l, error } = await SB.from('os_agendas_cpj').select('situacao,arquivo').eq('dia', diaAgenda).eq('agenda', 'controladoria').maybeSingle();
      if (error) throw error;
      if (!l) { msgPub(manual ? (segunda ? 'A Agenda da Controladoria de sábado (publicações de sexta) não está guardada. Importe o arquivo pelo cartão abaixo.' : 'A Agenda da Controladoria de hoje ainda não chegou na operacao@.') : '', manual ? '#8b1a1a' : '#555'); return; }

      let csv, diaRef, quantas;
      if (l.situacao === 'sem_pendencia') {
        // chegou sem anexo e "Página(s) 0": nada na agenda; o relatório segue só com o que foi tratado no sistema
        csv = 'Agendado para;Numero da Tramitação;Situação;Status;Justificativa/Motivo;Sigla do Evento;Grupo de Trabalho;Ação;Número do processo;PJ - Protocolo Jurídico;Primeiro Autor;Primeiro Réu';
        diaRef = diaAnteriorUtil();
        quantas = 0;
      } else if (l.situacao === 'anexo' && l.arquivo) {
        const arq = await SB.storage.from('agendas-cpj').download(l.arquivo);
        if (arq.error) throw arq.error;
        let r;
        if (/\.(xlsx|xls)$/i.test(l.arquivo)) {
          // Excel (modelo novo, com o prazo lançado de cada publicação)
          r = await lerAgendaPlanilha(await arq.data.arrayBuffer());
          if (!r) throw new Error('o Excel não está no modelo esperado (faltam as colunas Tarefa Principal e CALC_SQL05)');
        } else {
          r = await lerAgendaControladoria(new File([arq.data], 'Agenda da Controladoria ' + dia + '.pdf', { type: 'application/pdf' }));
        }
        csv = r.csv; diaRef = r.dia || diaAnteriorUtil(); quantas = r.total;
        if (r.avisos && r.avisos.length) setTimeout(() => msgPub('⚠ Conferir os prazos: ' + r.avisos.join('; '), '#7a5a00'), 0);
      } else {
        msgPub('A Agenda da Controladoria chegou com problema. Confira o e-mail e importe o arquivo pelo cartão abaixo.', '#8b1a1a');
        return;
      }
      pubCSVData = csv;
      document.getElementById('pubDate').value = diaRef;
      document.getElementById('card-agenda-ctrl').classList.add('loaded');
      document.getElementById('cc-agenda-ctrl').textContent = 'KA Controller · ' + quantas + ' tarefa(s)';
      pubCheckReady();
      msgPub('✓ Agenda da Controladoria carregada pelo KA Controller: ' + quantas + ' tarefa(s) de ' + diaRef.split('-').reverse().join('/') + '. Confira a "Data de referência" e clique em Processar.', '#1a5c3a');
    } catch (e) {
      msgPub(manual ? 'Não consegui carregar a agenda (' + e.message + '). Importe o arquivo pelo cartão abaixo.' : '', '#8b1a1a');
    } finally {
      ocupadoPub = false;
    }
  }
  window.agendaControladoria = controladoria;
})();
