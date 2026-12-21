/* ===== PAINÉIS — importador de relatórios (DEV-041) =====
   A equipe KARIA solta aqui o relatório que o sistema do cliente gera (hoje: CPJ, em Excel ou CSV). O importador:
   reconhece o tipo pelas colunas, mostra o que entendeu e os avisos, e só grava depois do "Confirmar".
   Cada sistema novo ganha só um novo conjunto de apelidos de coluna em ADAPTADORES; o resto não muda. */
(function (raiz) {
'use strict';
const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const pad = (n) => String(n).padStart(2, '0');

/* ---- datas: serial do Excel, dd/mm/aaaa, aaaa-mm-dd, Date ---- */
function data(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return isNaN(v) ? null : v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate());
  if (typeof v === 'number') { if (v < 20000 || v > 80000) return null; const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
  return null;
}
const texto = (v) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
function tribunal(numero) {
  const m = String(numero || '').match(/\.(\d)\.(\d{2})\.\d{4}$/); if (!m) return 'Outros';
  const k = m[1] + '.' + m[2];
  return { '8.24': 'TJSC', '8.16': 'TJPR', '8.21': 'TJRS', '8.26': 'TJSP', '4.04': 'TRF4', '4.03': 'TRF3', '4.01': 'TRF1', '5.12': 'TRT12' }[k] || 'Outros';
}

/* ---- adaptador CPJ: apelidos de coluna (já sem acento e em minúsculas) ---- */
const CPJ = {
  processos: { tabela: 'painel_processos', rotulo: 'Base de processos',
    obrig: ['numero', 'aju'],
    col: { numero: ['numero do processo', 'processo', 'n do processo', 'numero processo'], pj: ['pj protocolo juridico', 'pj', 'protocolo juridico'], grupo: ['grupo de trabalho', 'grupo'], acao: ['acao', 'tipo de acao', 'classe'],
      tribunal: ['tribunal', 'orgao'], aju: ['data de ajuizamento', 'ajuizamento', 'data ajuizamento', 'data de distribuicao', 'distribuicao'], enc: ['data de encerramento', 'encerramento', 'data de baixa', 'data baixa', 'data do arquivamento', 'arquivamento'] },
    linha(r) { const numero = texto(r.numero); if (!numero) return null; const pj = texto(r.pj).replace(/\.0$/, '');
      return { id: pj ? pj + '|' + numero : numero, numero, pj: pj || null, grupo: texto(r.grupo) || null, acao: texto(r.acao) || null, tribunal: texto(r.tribunal) || tribunal(numero), aju: data(r.aju), enc: data(r.enc) }; } },
  publicacoes: { tabela: 'painel_publicacoes', rotulo: 'Publicações',
    obrig: ['numero'],
    col: { id: ['numero da tramitacao', 'tramitacao', 'id'], numero: ['numero do processo', 'processo'], grupo: ['grupo de trabalho', 'grupo'], data: ['data de publicacao', 'data publicacao', 'data de recebimento', 'recebimento', 'publicado em'],
      tratada: ['data de tratamento', 'data da tratativa', 'data tratativa', 'tratada em', 'data de conclusao', 'concluido em'], resp: ['tratado por', 'tratada por', 'concluido por', 'responsavel'] },
    linha(r, i) { const numero = texto(r.numero); const d = data(r.data), t = data(r.tratada); if (!numero || (!d && !t)) return null;
      const base = texto(r.id) || numero; return { id: base + '|' + (d || '') + '|' + (t || ''), numero, grupo: texto(r.grupo) || null, data: d, tratada: t, resp: texto(r.resp) || null }; } },
  tarefas: { tabela: 'painel_tarefas', rotulo: 'Tarefas e prazos',
    obrig: ['fatal'],
    col: { id: ['numero da tramitacao', 'tramitacao', 'id'], numero: ['numero do processo', 'processo'], grupo: ['grupo de trabalho', 'grupo'], tipo: ['tarefa principal', 'tipo de tarefa', 'tipo', 'tarefa', 'sigla do evento'],
      criada: ['data de criacao', 'criada em', 'data de inclusao', 'incluida em'], fatal: ['data fatal', 'fatal', 'calc sql05', 'data de vencimento', 'vencimento', 'agendado para'],
      conc: ['data de conclusao', 'data da conclusao', 'concluida em', 'concluido em', 'baixado em', 'data de baixa'], resp: ['responsavel', 'atribuido a', 'executor', 'agendado a'], por: ['concluido por', 'concluida por', 'baixado por', 'usuario da conclusao'], situacao: ['situacao', 'status'] },
    linha(r) {   // no CPJ, uma tramitação pode trazer vários prazos juntos ("dd/mm/aaaa | dd/mm/aaaa"), na mesma ordem dos tipos
      const fs = typeof r.fatal === 'string' && r.fatal.includes('|') ? r.fatal.split('|') : [r.fatal];
      const ts = typeof r.tipo === 'string' && r.tipo.includes('|') ? r.tipo.split('|') : [r.tipo];
      const numero = texto(r.numero), out = [];
      fs.forEach((f, i) => { const fatal = data(f.trim ? f.trim() : f); if (!fatal) return; const tipo = texto(ts.length === fs.length ? ts[i] : ts[0]);
        const base = texto(r.id) || (numero + '|' + tipo);
        out.push({ id: base + '|' + fatal, numero: numero || null, grupo: texto(r.grupo) || null, tipo: tipo || null, criada: data(r.criada), fatal, conc: data(r.conc), resp: texto(r.resp) || null, por: texto(r.por) || null, situacao: texto(r.situacao) || null, origem: 'relatorio' }); });
      return out.length ? out : null; } },
};

/* ---- lê a planilha e reconhece o tipo ---- */
function ler(matriz, forcar) {
  let hi = 0; // cabeçalho = primeira linha (dentro das 8 primeiras) com mais colunas reconhecidas
  const pontos = (cab) => Object.values(CPJ).map((t) => Object.values(t.col).filter((al) => cab.some((c) => al.includes(c))).length);
  let melhor = -1;
  for (let i = 0; i < Math.min(8, matriz.length); i++) { const p = Math.max(...pontos((matriz[i] || []).map(norm))); if (p > melhor) { melhor = p; hi = i; } }
  const cab = (matriz[hi] || []).map(norm);
  const pts = pontos(cab), chaves = Object.keys(CPJ);
  const tipo = forcar || chaves[pts.indexOf(Math.max(...pts))];
  const T = CPJ[tipo];
  const mapa = {}; for (const [campo, al] of Object.entries(T.col)) { let i = -1; for (const a of al) { i = cab.indexOf(a); if (i >= 0) break; } if (i >= 0) mapa[campo] = i; }   // vale a ordem dos apelidos, não a das colunas
  const faltam = T.obrig.filter((c) => mapa[c] == null);
  const linhas = [], descartadas = [];
  const vistos = new Set();
  matriz.slice(hi + 1).forEach((l, n) => {
    if (!l || !l.some((x) => x !== '' && x != null)) return;
    const r = {}; for (const [c, i] of Object.entries(mapa)) r[c] = l[i];
    const regs = T.linha(r, n);
    if (!regs) { descartadas.push(hi + n + 2); return; }
    [].concat(regs).forEach((reg) => { let id = reg.id, k = 2; while (vistos.has(id)) id = reg.id + '#' + k++;   // mesma chave repetida no arquivo: mantém as duas
      vistos.add(id); reg.id = id; linhas.push(reg); });
  });
  return { tipo, T, cab: matriz[hi], mapa, faltam, linhas, descartadas, total: matriz.length - hi - 1 };
}

function resumo(res) {
  const L = res.linhas, av = [];
  const conta = (f) => L.filter((x) => x[f]).length;
  if (res.faltam.length) av.push('Não achei a coluna obrigatória: ' + res.faltam.join(', ') + '. Confira se escolheu o tipo certo de relatório.');
  if (res.descartadas.length) av.push(res.descartadas.length + ' linha(s) sem número do processo ou sem data foram ignoradas (linhas ' + res.descartadas.slice(0, 6).join(', ') + (res.descartadas.length > 6 ? '…' : '') + ').');
  const campos = res.tipo === 'processos' ? { aju: 'data de ajuizamento', enc: 'data de encerramento', grupo: 'grupo' } : res.tipo === 'publicacoes' ? { data: 'data de recebimento', tratada: 'data de tratativa', resp: 'responsável' } : { conc: 'data de conclusão', por: 'quem concluiu', resp: 'responsável', criada: 'data de criação' };
  const lib = [];
  for (const [c, nome] of Object.entries(campos)) { const n = conta(c); if (!n) lib.push(nome); }
  if (lib.length && !res.faltam.length) av.push('Este relatório não traz: ' + lib.join(', ') + '. Os indicadores que dependem disso continuam como "aguardando relatório".');
  return av.concat(res.extra || []);
}

/* ---- PDF "Agenda da Pessoa" do CPJ (tarefas concluídas: traz quem concluiu e quando) ---- */
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/';
let pdfjs = null;
const ehKaria = (agenda) => /controladoria|seguran[cç]a do workflow/i.test(agenda || '');
function situacaoDe(r, conc) {
  const e = String(r.estado || ''), n = norm(e);
  if (/cancel/.test(n)) return 'Cancelado';
  if (/descart/.test(n)) return 'Descartada';
  if (/sem prazo/.test(n)) return 'Sem prazo';
  if (/nao cumprimen/.test(n)) return 'Não cumprimento';
  if (/aceit/.test(n)) return 'Aceito';
  if (/pendente/.test(n)) return 'Pendente';
  return conc ? 'Concluído' : (texto(r.sit) || 'Pendente');
}
function deRegistros(registros, esperado) {
  const linhas = [], pubs = [], vistos = new Set(), vistosP = new Set(); let cancel = 0, semData = 0, karia = 0;
  const unico = (set, id) => { let k = 2, x = id; while (set.has(x)) x = id + '#' + k++; set.add(x); return x; };
  registros.forEach((r) => {
    const esq = (r.desc.split('\\')[0] || r.eventoNome || '').trim(), dir = (r.desc.split('\\')[1] || '').trim();
    const numero = r.processo && !r.processo.startsWith('PJ ') ? r.processo : (r.pj ? 'PJ ' + r.pj : null);
    if (ehKaria(r.agenda)) {   // tarefas da KARIA: o "Lançar prazo" de uma publicação é a publicação tratada; o resto (monitoramentos) não entra
      if (esq === 'Publicação' && /lan[cç]ar prazo/i.test(dir)) {
        if (/cancel/i.test(r.estado || '')) { cancel++; return; }
        pubs.push({ id: unico(vistosP, r.tramId + '|pub'), numero, grupo: r.grupo || null, data: data(r.criada), tratada: data(r.conc), resp: texto(r.por) || null });
      } else karia++;
      return;
    }
    const sit = situacaoDe(r, data(r.conc));
    if (sit === 'Cancelado') { cancel++; return; }
    const fatal = data(r.fatal) || data(r.agendado); if (!fatal) { semData++; return; }
    linhas.push({ id: unico(vistos, r.tramId + '|' + fatal), numero, grupo: r.grupo || null, tipo: esq || null, criada: data(r.criada), fatal, conc: data(r.conc), resp: texto(r.atribuida) || null, por: texto(r.por) || null,
      situacao: sit, origem: 'pdf_agenda', agenda: texto(r.agenda) || null, natureza: (String(r.estado || '').split(' ')[0] || '').slice(0, 20) || null });
  });
  const T = CPJ.tarefas, campos = ['id', 'numero', 'grupo', 'tipo', 'criada', 'fatal', 'conc', 'resp', 'por', 'situacao', 'agenda', 'natureza'];
  const mapa = {}; campos.forEach((c, i) => { mapa[c] = i; });
  const ag = {}; linhas.forEach((l) => { ag[l.agenda] = (ag[l.agenda] || 0) + 1; });
  return { tipo: 'tarefas', T, cab: campos, mapa, faltam: [], linhas, pubs, descartadas: [], total: registros.length, fonte: 'PDF',
    extra: [Object.keys(ag).length ? 'Agendas neste arquivo: ' + Object.entries(ag).map(([k, v]) => k + ' (' + v + ')').join('; ') + '.' : '',
      pubs.length ? pubs.length + ' publicação(ões) tratada(s) lidas das tarefas "Lançar prazo" da Controladoria.' : '',
      karia ? karia + ' tarefa(s) da Controladoria (monitoramentos e vínculos) não entram no painel do cliente.' : '',
      cancel ? cancel + ' cancelada(s) ficaram de fora.' : '', semData ? semData + ' sem data foram ignoradas.' : '',
      esperado != null && esperado !== registros.length ? 'Atenção: o PDF diz ' + esperado + ' registros e li ' + registros.length + '.' : ''].filter(Boolean) };
}
async function lerPdf(file, progresso) {
  if (!raiz.cpjPdf) throw new Error('leitor de PDF do CPJ não carregou');
  if (!pdfjs) { pdfjs = await import(PDFJS + 'pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs'; }
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const pags = [];
  for (let n = 1; n <= doc.numPages; n++) { if (progresso && n % 25 === 0) { progresso(n, doc.numPages); await new Promise((r) => setTimeout(r, 0)); } pags.push(raiz.cpjPdf.linhasDoPdf((await (await doc.getPage(n)).getTextContent()).items)); }
  const rel = raiz.cpjPdf.lerRelatorio(pags.join('\n'));
  if (!rel.registros.length) throw new Error('não achei tarefas neste PDF');
  return deRegistros(rel.registros, rel.esperado);
}

/* ---- gravação ---- */
async function gravar(SB, cliente, res, opc) {
  const T = res.T, agora = new Date().toISOString();
  const rows = res.linhas.map((l) => Object.assign({ cliente, atualizado_em: agora }, l));
  let ok = 0;
  for (let i = 0; i < rows.length; i += 400) {
    const { error } = await SB.from(T.tabela).upsert(rows.slice(i, i + 400), { onConflict: 'cliente,id' });
    if (error) throw new Error(error.message);
    ok += Math.min(400, rows.length - i);
  }
  if (res.pubs && res.pubs.length) {
    const ps = res.pubs.map((l) => Object.assign({ cliente, atualizado_em: agora }, l));
    for (let i = 0; i < ps.length; i += 400) {
      const { error } = await SB.from('painel_publicacoes').upsert(ps.slice(i, i + 400), { onConflict: 'cliente,id' });
      if (error) throw new Error(error.message);
    }
    ok += ps.length;
  }
  let removidas = 0;
  if (res.tipo === 'tarefas' && opc.agendaCompleta) {
    const ags = [...new Set(res.linhas.map((l) => l.agenda).filter(Boolean))];   // só mexe nas agendas que vieram no arquivo
    let q = SB.from('painel_tarefas').delete().eq('cliente', cliente).is('conc', null).lt('atualizado_em', agora);
    if (ags.length) q = q.in('agenda', ags);
    const { data: del, error } = await q.select('id');
    if (error) throw new Error(error.message);
    removidas = (del || []).length;
  }
  await SB.from('painel_importacoes').insert({ cliente, tipo: res.tipo, arquivo: opc.arquivo || null, linhas: res.total, novos: ok, atualizados: 0, avisos: resumo(res) });
  return { ok, removidas };
}

/* ---- janela ---- */
function abrir(SB, cliente, aoFinalizar) {
  const fundo = document.createElement('div');
  fundo.className = 'pn-modal';
  fundo.innerHTML = `<div class="pn-modal-c"><button class="pn-x" title="Fechar">✕</button><h2>Importar relatório do CPJ</h2>
    <p class="pn-leg">Solte o Excel, CSV ou PDF que o CPJ gerou (o PDF “Agenda da Pessoa” com tarefas concluídas traz quem concluiu). Nada é gravado antes do seu “Confirmar”.</p>
    <div class="pn-imp-linha"><label>Tipo de relatório <select id="pn-imp-tipo"><option value="">Reconhecer sozinho</option>${Object.entries(CPJ).map(([k, t]) => `<option value="${k}">${t.rotulo}</option>`).join('')}</select></label>
      <input type="file" id="pn-imp-arq" accept=".xlsx,.xls,.csv,.pdf"></div><div id="pn-imp-res"></div></div>`;
  document.body.appendChild(fundo);
  const fechar = () => fundo.remove();
  fundo.querySelector('.pn-x').onclick = fechar;
  fundo.addEventListener('click', (e) => { if (e.target === fundo) fechar(); });
  let ultimo = null, nome = '', matriz = null, pdfRes = null;
  const saida = fundo.querySelector('#pn-imp-res');
  const mostrar = () => {
    const forcar = fundo.querySelector('#pn-imp-tipo').value || null;
    const res = ultimo = pdfRes || ler(matriz, forcar);
    const av = resumo(res), pode = !res.faltam.length && (res.linhas.length || (res.pubs && res.pubs.length));
    const amostra = res.linhas.slice(0, 5);
    const cols = Object.keys(res.T.col).filter((c) => res.mapa[c] != null);
    saida.innerHTML = `<p><b>${res.T.rotulo}</b> · ${res.linhas.length}${res.pubs && res.pubs.length ? ' tarefas + ' + res.pubs.length + ' publicações' : ''} de ${res.total} linhas válidas</p>
      <p class="pn-leg">Colunas reconhecidas: ${cols.map((c) => `<code>${esc(c)}</code> ← ${esc(res.cab[res.mapa[c]])}`).join(' · ') || 'nenhuma'}</p>
      ${av.map((a) => `<p class="pn-imp-av">⚠ ${esc(a)}</p>`).join('')}
      ${amostra.length ? `<div class="pn-scroll"><table class="pn-tb"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${amostra.map((l) => `<tr>${cols.map((c) => `<td>${esc(l[c] == null ? '' : l[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${res.tipo === 'tarefas' ? '<label class="pn-imp-ck"><input type="checkbox" id="pn-imp-ag"> Este arquivo é a agenda completa em aberto (as tarefas em aberto que não vierem nele saem do painel)</label>' : ''}
      <div class="pn-imp-acoes"><button class="pn-btn" id="pn-imp-ok" ${pode ? '' : 'disabled'}>Confirmar e gravar ${res.linhas.length + (res.pubs ? res.pubs.length : 0)} linhas</button></div><div id="pn-imp-msg"></div>`;
    const ok = saida.querySelector('#pn-imp-ok');
    if (ok) ok.onclick = async () => {
      const msg = saida.querySelector('#pn-imp-msg'), ag = !!(saida.querySelector('#pn-imp-ag') || {}).checked;
      if (ag && !confirm('As tarefas em aberto que não estiverem neste arquivo serão removidas do painel. Continuar?')) return;
      ok.disabled = true; msg.textContent = 'Gravando…';
      try { const r = await gravar(SB, cliente, res, { agendaCompleta: ag, arquivo: nome }); msg.innerHTML = `✓ ${r.ok} linhas gravadas${r.removidas ? ' · ' + r.removidas + ' tarefas fora da agenda removidas' : ''}.`; if (aoFinalizar) aoFinalizar(); }
      catch (e) { msg.innerHTML = '<span style="color:#a33">Não gravou: ' + esc(e.message) + '</span>'; ok.disabled = false; }
    };
  };
  fundo.querySelector('#pn-imp-tipo').onchange = () => { if (matriz && !pdfRes) mostrar(); };
  fundo.querySelector('#pn-imp-arq').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return; nome = f.name; saida.textContent = 'Lendo o arquivo…'; pdfRes = null;
    if (/\.pdf$/i.test(f.name)) { lerPdf(f, (n, t) => { saida.textContent = 'Lendo o PDF: página ' + n + ' de ' + t + '…'; }).then((r) => { pdfRes = r; matriz = [[]]; mostrar(); }).catch((err) => { saida.innerHTML = '<span style="color:#a33">Não consegui ler o PDF: ' + esc(err.message) + '</span>'; }); return; }
    const rd = new FileReader();
    rd.onload = (ev) => {
      try {
        const wb = XLSX.read(ev.target.result, { type: 'array', raw: true });
        matriz = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
        mostrar();
      } catch (err) { saida.innerHTML = '<span style="color:#a33">Não consegui ler o arquivo: ' + esc(err.message) + '</span>'; }
    };
    rd.readAsArrayBuffer(f);
  };
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

raiz.PainelImportador = { abrir, ler, resumo, data, deRegistros, ADAPTADORES: { CPJ } };
})(typeof window !== 'undefined' ? window : globalThis);
