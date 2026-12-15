// Agenda da Controladoria em Excel (modelo novo do CPJ, 12/2026): entrega o mesmo CSV que o Relatório de Publicações já lê,
// com o prazo lançado de cada publicação e a quantidade de dias (calculada da data fatal).
// Colunas usadas (lidas pelo nome): Tarefa Principal (tipo do prazo), CALC_SQL05 (data fatal de cada prazo, na mesma ordem,
// separados por " | "), Texto da tarefas filhas (traz "Data Publicação"), Matéria (penal conta em dias corridos).
(function (raiz) {
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.toISOString().slice(0, 10);
  const dBR = (d) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;

  // ---------- datas ----------
  // dd/mm/aaaa, aaaa-mm-dd (com ou sem hora) ou número de série do Excel → Date (UTC, meio-dia) ou null
  function paraData(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000 + 43200000);
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
    m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], 12));
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/); // americano m/d/aa, como o Excel mostra
    if (m) return new Date(Date.UTC(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1] - 1, +m[2], 12));
    return null;
  }

  // ---------- feriados ----------
  function pascoa(ano) { // algoritmo de Meeus/Jones/Butcher
    const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Date.UTC(ano, mes - 1, dia, 12));
  }
  // Nacionais + Carnaval, Sexta-feira Santa e Corpus Christi (feriados forenses). Os locais não entram:
  // se faltar algum, o arredondamento (abaixo) corrige a diferença de 1 dia.
  const FERIADOS_EXTRAS = []; // 'aaaa-mm-dd' de feriados do tribunal que queira acrescentar
  const cache = {};
  function feriados(ano) {
    if (cache[ano]) return cache[ano];
    const p = pascoa(ano), mais = (n) => { const d = new Date(p); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
    cache[ano] = new Set([`${ano}-01-01`, `${ano}-04-21`, `${ano}-05-01`, `${ano}-09-07`, `${ano}-10-12`, `${ano}-11-02`, `${ano}-11-15`, `${ano}-11-20`, `${ano}-12-25`,
      mais(-48), mais(-47), mais(-2), mais(60), ...FERIADOS_EXTRAS]);
    return cache[ano];
  }
  const util = (d) => ![0, 6].includes(d.getUTCDay()) && !feriados(d.getUTCFullYear()).has(iso(d));

  // ---------- dias do prazo ----------
  const PADRAO = [5, 10, 15, 20, 30, 45, 60, 90];
  // Dias entre a publicação e a data fatal: úteis (padrão) ou corridos (penal). Diferença de 1 dia de um prazo padrão
  // (feriado local que a lista não conhece) é arredondada para o padrão.
  function diasDoPrazo(publicacao, fatal, corridos) {
    if (!publicacao || !fatal || fatal <= publicacao) return null;
    let n = 0;
    if (corridos) n = Math.round((fatal - publicacao) / 86400000);
    else for (const d = new Date(publicacao); iso(d) < iso(fatal);) { d.setUTCDate(d.getUTCDate() + 1); if (util(d)) n++; }
    if (n >= 5 && !PADRAO.includes(n)) { const p = PADRAO.find((x) => Math.abs(x - n) === 1); if (p) return p; }
    return n;
  }

  // ---------- leitura ----------
  const COLUNAS_SAIDA = ['Agendado para', 'Numero da Tramitação', 'Situação', 'Status', 'Justificativa/Motivo', 'Sigla do Evento',
    'Grupo de Trabalho', 'Ação', 'Número do processo', 'PJ - Protocolo Jurídico', 'Primeiro Autor', 'Primeiro Réu',
    'Prazos (tarefa)', 'Prazos (dias)', 'Data Publicação'];

  // matriz: linhas da planilha (primeira linha = cabeçalho). Devolve null se não for o modelo novo.
  function lerMatriz(matriz) {
    const cab = (matriz[0] || []).map(norm);
    const col = (nome) => cab.indexOf(norm(nome));
    const iPrincipal = col('Tarefa Principal'), iFatal = col('CALC_SQL05'), iTexto = col('Texto da tarefas filhas');
    if (iPrincipal < 0 || iFatal < 0) return null;
    const I = {
      agendado: col('Agendado para'), tram: col('Numero da Tramitação'), sit: col('Situação'), status: col('Status'), justif: col('Justificativa/Motivo'),
      sigla: col('Sigla do Evento'), grupo: col('Grupo de Trabalho'), acao: col('Ação'), proc: col('Número do processo'), pj: col('PJ - Protocolo Jurídico'),
      autor: col('Primeiro Autor'), reu: col('Primeiro Réu'), materia: col('Matéria'),
    };
    const limpar = (v) => String(v ?? '').replace(/[;"\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    const registros = [];
    const avisos = [];
    for (const l of matriz.slice(1)) {
      const tram = limpar(l[I.tram]);
      if (!tram) continue;
      const ag = paraData(l[I.agendado]);
      const sigla = limpar(l[I.sigla]);
      const texto = iTexto >= 0 ? String(l[iTexto] ?? '') : '';
      const pub = paraData((texto.match(/Data Publica[çc][ãa]o:\s*(\d{2}\/\d{2}\/\d{4})/) || [])[1]);
      const tarefas = String(l[iPrincipal] ?? '').split('|').map((s) => limpar(s)).filter(Boolean);
      const datas = String(l[iFatal] ?? '').split('|').map((s) => paraData(s.trim())).filter(Boolean);
      const penal = /penal|criminal/i.test(String(l[I.materia] ?? ''));
      let dias = [];
      if (tarefas.length) {
        if (tarefas.length !== datas.length || !pub) avisos.push(`tramitação ${tram}: ${tarefas.length} prazo(s) e ${datas.length} data(s)${pub ? '' : ', sem data de publicação'}`);
        dias = tarefas.map((_, i) => diasDoPrazo(pub, datas[i], penal));
      }
      registros.push({
        agendado: ag ? dBR(ag) : '', tram, sit: limpar(l[I.sit]), status: limpar(l[I.status]), justif: limpar(l[I.justif]), sigla,
        grupo: limpar(l[I.grupo]), acao: limpar(l[I.acao]), proc: limpar(l[I.proc]), pj: limpar(l[I.pj]), autor: limpar(l[I.autor]), reu: limpar(l[I.reu]),
        tarefas, dias, publicacao: pub ? dBR(pub) : '',
      });
    }
    return { registros, avisos };
  }

  function paraCsv(registros) {
    const linhas = registros.map((r) => [r.agendado, r.tram, r.sit, r.status, r.justif, r.sigla, r.grupo, r.acao, r.proc, r.pj, r.autor, r.reu,
      r.tarefas.join(' | '), r.dias.map((d) => (d == null ? '?' : d)).join(' | '), r.publicacao].join(';'));
    return [COLUNAS_SAIDA.join(';'), ...linhas].join('\n');
  }

  // "Agendado para" mais frequente (aaaa-mm-dd)
  function diaDaAgenda(registros) {
    const cont = {};
    registros.forEach((r) => { if (r.agendado) cont[r.agendado] = (cont[r.agendado] || 0) + 1; });
    const top = Object.entries(cont).sort((a, b) => b[1] - a[1])[0];
    return top ? top[0].split('/').reverse().join('-') : '';
  }

  const api = { paraData, feriados, diasDoPrazo, lerMatriz, paraCsv, diaDaAgenda, FERIADOS_EXTRAS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // No navegador: arquivo (ArrayBuffer/File) → { csv, total, dia, avisos } ou null se não for o modelo novo
  raiz.lerAgendaPlanilha = async (arquivo) => {
    const buf = arquivo instanceof ArrayBuffer ? arquivo : await arquivo.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const matriz = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    const r = lerMatriz(matriz);
    if (!r) return null;
    return { csv: paraCsv(r.registros), total: r.registros.length, dia: diaDaAgenda(r.registros), avisos: r.avisos };
  };
  raiz.agendaPlanilha = api;
})(typeof window !== 'undefined' ? window : globalThis);
