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
      const { data: linhas, error } = await SB.from('os_agendas_cpj').select('agenda,situacao,arquivo').eq('dia', dia);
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
        const r = await SB.from('os_envios_agenda').select('id').eq('data_envio', dia).eq('teste', false).neq('status', 'falhou').limit(1);
        jaEnviou = !!(r.data && r.data.length);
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
})();
