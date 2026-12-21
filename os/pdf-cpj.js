/* ===== AGENDAS EM PDF DO CPJ =====
   O CPJ envia os relatórios agendados só em PDF. Este arquivo lê o PDF e entrega
   à importação de "Agendas e e-mails" o mesmo formato do CSV, completando pela Base
   os nomes que o PDF corta. O que não for reconhecido é marcado para conferir.
   Usa do index.html: SB, showToast, receberAgenda. */
(function(raiz){
'use strict';

const DATA = '\\d{2}/\\d{2}/\\d{4}';
const INICIO = new RegExp(`^(${DATA}) (\\d{3,9}) (.+)$`);
// 2ª linha do registro: "Hora da agenda" + data do lançamento. Prazo vem com "0,00"; audiência, com o horário ("14:00").
const LANCAMENTO = new RegExp(`^(?:[\\d.]*\\d,\\d{2}|\\d{1,2}:\\d{2}) ${DATA}`);
const CNJ = /^(.*?)\s*(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4})(?:\s+(?:Sim|Não))?$/;
const FICHA = /^[A-Z]\d{6}\.\d{2}$/;
// Grupos que o escritório usa hoje. Grupo novo gera aviso para conferência.
const GRUPOS = /^(Cooperativa Sicredi|Altis)/i;

function separarRegistros(linhas){
  const blocos = [];
  let atual = null;
  linhas.forEach((l, i) => {
    if(INICIO.test(l) && LANCAMENTO.test(linhas[i + 1] || '')){ atual = [l]; blocos.push(atual); return; }
    if(l === 'LINZMEYER ADVOGADOS' || /^\d+ Registros?$/.test(l)) return;   // cabeçalho de página e rodapé
    if(atual) atual.push(l);
  });
  return blocos;
}

function lerRegistro(b){
  const [, agendado, tramId, estado] = b[0].match(INICIO);
  const avisos = [];
  const sit = (estado.match(/\b(Pendente|Conclu[ií]d[oa]|Cancelad[oa])\b/) || [])[1] || '';
  if(!sit) avisos.push('situação');

  const iSigla = b.findIndex(l => /^\$?[A-Z]{2,6}$/.test(l));
  const sigla = iSigla >= 0 ? b[iSigla] : '';
  const eventoNome = iSigla >= 0 ? (b[iSigla + 2] || '') : '';

  // "Tipo do prazo\Ação" (a linha "SIGLA\$EP" não serve)
  const iDesc = b.findIndex((l, i) => i > iSigla && l.includes('\\') && !l.includes('\\$'));
  const desc = iDesc >= 0 ? b[iDesc] : '';
  if(!desc) avisos.push('descrição');

  // Linha anterior à descrição: "Atribuída para  Data fatal"
  const m = iDesc > 0 ? b[iDesc - 1].match(new RegExp(`^(.*?)\\s*(${DATA})?$`)) : null;
  const atribuida = m ? m[1] : '';
  const fatal = m && m[2] ? m[2] : '';
  if(!fatal) avisos.push('data fatal');

  const iFicha = b.findIndex(l => FICHA.test(l));
  const ficha = iFicha >= 0 ? b[iFicha] : '';
  if(!ficha) avisos.push('ficha');

  // Entre o título (linha após "TIPO\SIGLA", ex.: JPH\$EP ou AP\REVPT) e a unidade
  // vêm responsável e grupo, ambos opcionais.
  const iSigTar = sigla ? b.findIndex((l, i) => i > iDesc && l.endsWith('\\' + sigla)) : -1;
  // Sem essa marca o grupo ficaria em branco calado e a tarefa iria para o e-mail errado.
  if(iSigTar < 0) avisos.push('grupo');
  const meio = iSigTar >= 0 && iFicha >= 0 ? b.slice(iSigTar + 2, iFicha - 1) : [];
  let grupo = meio.find(l => GRUPOS.test(l)) || '';
  if(!grupo && meio.length === 2){ grupo = meio[1]; avisos.push('grupo desconhecido'); }
  if(meio.length > 2) avisos.push('grupo');
  const agenda = b.find(l => /^Agenda /.test(l)) || '';
  if(!grupo && /SICREDI|ALTIS|Busca de Bens/i.test(agenda)) avisos.push('grupo em branco');

  // Depois da ficha: ["Ação  nº do processo  Sim", matéria] ou ["Não"], e então o PJ.
  const resto = iFicha >= 0 ? b.slice(iFicha + 1) : [];
  const iPJ = resto.findIndex(l => /^\d{1,6}$/.test(l));
  const pj = iPJ >= 0 ? resto[iPJ] : '';
  const antes = iPJ >= 0 ? resto.slice(0, iPJ) : resto;
  const mp = antes.map(l => l.match(CNJ)).find(Boolean) || null;
  const processo = mp ? mp[2] : pj ? 'PJ ' + Number(pj) : '';   // mesma regra do KARIA OS
  const acao = mp ? mp[1] : '';
  if(!processo || (!mp && antes.some(l => !/^(Sim|Não)$/.test(l)))) avisos.push('número do processo');

  const iAutor = b.indexOf('Autor:');
  // Sem autor cadastrado, a linha anterior a "Autor:" já é outro campo.
  const anterior = iAutor > 0 ? b[iAutor - 1] : '';
  const autor = /^(\d{1,6}|Sim|Não|EM TRAMITACAO|.*\/[A-Z]{2} [A-Z]{2})$/.test(anterior) ? '' : anterior;
  const lReu = b.find(l => l.startsWith('Réu:'));
  const reu = lReu ? lReu.slice(4).trim() : '';
  if(iAutor < 0) avisos.push('autor');
  if(!lReu) avisos.push('réu');

  // Agenda com tarefas concluídas (DEV-041): 2ª linha traz a criação; a 3ª, "dd/mm/aaaa hh:mm:ss Nome" de quem concluiu.
  const mCriada = (b[1] || '').match(new RegExp(`(${DATA}) \\d{2}:\\d{2}`));
  const mConc = (b[2] || '').match(new RegExp(`^(${DATA}) \\d{2}:\\d{2}:\\d{2}\\s+(.+)$`));
  const criada = mCriada ? mCriada[1] : '', conc = mConc ? mConc[1] : '', por = mConc ? mConc[2].trim() : '';
  return { agendado, tramId, estado, sit, sigla, eventoNome, desc, atribuida, fatal, criada, conc, por,
    processo, pj, acao, ficha, grupo, agenda, autor, reu, avisos };
}

/* texto: saída de "pdftotext -raw -enc UTF-8" */
function lerRelatorio(texto){
  const linhas = String(texto).replace(/[\r\f]/g, '\n').split('\n').map(l => l.trim()).filter(Boolean);
  const rodape = linhas.map(l => l.match(/^(\d+) Registros?$/)).filter(Boolean).pop();
  const registros = separarRegistros(linhas).map(lerRegistro);
  const esperado = rodape ? Number(rodape[1]) : null;
  // Sem a contagem do próprio relatório batendo, nada é considerado completo.
  return { registros, esperado, completo: esperado === registros.length };
}

/* ---------- linhas do PDF ---------- */
// Reproduz a ordem do arquivo: linha nova quando muda a altura ou o texto volta para a esquerda.
// No relatório, campos da mesma linha variam até 4 pontos de altura; linhas diferentes, 11 ou mais.
function linhasDoPdf(itens){
  const linhas = [];
  let texto = '', y = null, fim = 0;
  for(const it of itens){
    if(!it.str || !it.str.trim()) continue;
    const x = it.transform[4], altura = it.transform[5];
    if(y === null || Math.abs(altura - y) > 5 || x < fim - 1){
      if(texto) linhas.push(texto);
      texto = it.str;
    } else texto += (x - fim > 1 && !texto.endsWith(' ') && !it.str.startsWith(' ') ? ' ' : '') + it.str;
    y = altura; fim = x + it.width;
  }
  if(texto) linhas.push(texto);
  return linhas.join('\n');
}

/* ---------- Agenda da Controladoria (base do Relatório de Publicações) ---------- */
// A primeira linha de cada registro traz, em colunas de posição fixa: Andamento, Situação, Status (cortado) e
// Justificativa. O texto corrido mistura tudo; a posição horizontal de cada pedaço separa os campos.
// Situação = Concluído, Sem prazo, Devolver publicação, Descartar, Não pertence ao escritório, Pendente...
function colunasDoPdf(itens){
  const mapa = {};
  const comTexto = itens.filter(it => it.str && it.str.trim());
  for(const idItem of comTexto){
    const x0 = idItem.transform[4], y0 = idItem.transform[5];
    if(!/^\d{3,9}$/.test(idItem.str.trim()) || x0 < 100 || x0 > 135) continue;
    const mesmaLinha = comTexto.filter(it => Math.abs(it.transform[5] - y0) <= 3);
    if(!mesmaLinha.some(it => new RegExp(`^${DATA}$`).test(it.str.trim()) && it.transform[4] < 30)) continue;
    const faixa = (de, ate) => mesmaLinha.filter(it => it.transform[4] >= de && it.transform[4] < ate)
      .sort((a, b) => a.transform[4] - b.transform[4]).map(it => it.str.trim()).filter(Boolean).join(' ');
    mapa[idItem.str.trim()] = { sit: faixa(270, 360), status: faixa(360, 438), justif: faixa(438, 100000) };
  }
  return mapa;
}

/* texto: linhasDoPdf das páginas; colunas: colunasDoPdf de todas as páginas */
function lerPublicacoes(texto, colunas){
  const rel = lerRelatorio(texto);
  const registros = rel.registros.map(r => {
    const k = colunas[r.tramId] || {};
    const avisos = r.avisos.filter(a => a !== 'situação');
    if(!k.sit) avisos.push('situação');
    return { ...r, sit: k.sit || '', status: k.status || '', justif: k.justif || '', avisos };
  });
  return { ...rel, registros };
}

// Mesmo formato do CSV que o Relatório de Publicações já lê (pubParseCSV).
const COLUNAS_PUB = ['Agendado para', 'Numero da Tramitação', 'Situação', 'Status', 'Justificativa/Motivo', 'Sigla do Evento',
  'Grupo de Trabalho', 'Ação', 'Número do processo', 'PJ - Protocolo Jurídico', 'Primeiro Autor', 'Primeiro Réu'];
function paraCsvPublicacoes(registros){
  const limpar = v => String(v || '').replace(/[;"\r\n]+/g, ' ').trim();
  const linhas = registros.map(r => [r.agendado, r.tramId, r.sit, r.status, r.justif, r.sigla, r.grupo, r.acao,
    r.processo.startsWith('PJ ') ? '' : r.processo, r.pj, r.autor, r.reu].map(limpar).join(';'));
  return [COLUNAS_PUB.join(';'), ...linhas].join('\n');
}

// Dia a que a agenda se refere: o "Agendado para" mais frequente (aaaa-mm-dd), ou '' se não houver registros.
function diaDaAgenda(registros){
  const cont = {};
  registros.forEach(r => { cont[r.agendado] = (cont[r.agendado] || 0) + 1; });
  const top = Object.entries(cont).sort((a, b) => b[1] - a[1])[0];
  return top ? top[0].split('/').reverse().join('-') : '';
}

/* ---------- nomes cortados ---------- */
const SICREDI = 'Cooperativa de Crédito, Poupança e Investimento do Norte e Nordeste de Santa Catarina';
const simples = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const continua = (inteiro, cortado) => !!inteiro && simples(inteiro).startsWith(simples(cortado));

/* base: linha de base_processos do mesmo PJ/processo, ou null.
   Só troca o texto do PDF quando o nome da Base começa igual a ele. */
function completar(reg, base){
  const r = { ...reg, avisos: [...reg.avisos] };
  for(const campo of ['acao', 'grupo', 'autor', 'reu']){
    const lido = reg[campo];
    if(!lido) continue;
    if(base && continua(base[campo], lido)){ r[campo] = base[campo].trim(); continue; }
    if(campo === 'grupo' && continua('Cooperativa Sicredi Norte SC', lido)){ r.grupo = 'Cooperativa Sicredi Norte SC'; continue; }
    if(campo === 'grupo' && simples(lido) === 'altis') continue;
    if((campo === 'autor' || campo === 'reu') && lido.length > 40 && continua(SICREDI, lido)){ r[campo] = SICREDI; continue; }
    // Nome curto de pessoa não é cortado; os demais sem confirmação são marcados.
    if((campo === 'autor' || campo === 'reu') && lido.length < 60) continue;
    r.avisos.push(campo);
  }
  return r;
}

/* ---------- entrega no formato do CSV ---------- */
// A coluna 14 é o nome da agenda: o KARIA OS a usa quando não há "Atribuída para".
const COLUNAS = ['Agendado para', 'Numero da Tramitação', 'Situação', 'Sigla do Evento', 'Evento',
  'TRA.Evento descricao principal tarefa', 'Grupo de Trabalho', 'Ação', 'Número do processo',
  'PJ - Protocolo Jurídico', 'Primeiro Autor', 'Primeiro Réu', 'Data final prazo tarefa pai', 'Conferir',
  'Agenda', 'Atribuída para'];
const CAMPO_DA_TELA = { 'número do processo': 'processo', acao: 'tipoAcao', grupo: 'grupo', 'grupo desconhecido': 'grupo',
  'grupo em branco': 'grupo', autor: 'parte', reu: 'parteAdv', 'réu': 'parteAdv', 'data fatal': 'fatal' };

function paraCsv(registros){
  const limpar = v => String(v || '').replace(/[;"\r\n]+/g, ' ').trim();
  const linhas = registros.map(r => [r.agendado, r.tramId, r.sit, r.sigla, r.eventoNome, r.desc, r.grupo, r.acao,
    r.processo.startsWith('PJ ') ? '' : r.processo, r.pj, r.autor, r.reu, r.fatal,
    [...new Set(r.avisos.map(a => CAMPO_DA_TELA[a] || 'obs'))].join(' '), r.agenda, r.atribuida].map(limpar).join(';'));
  return [COLUNAS.join(';'), ...linhas].join('\n');
}

// Cartão de "Importar agendas" correspondente ao nome da agenda impresso no PDF.
function origemDaAgenda(agenda){
  const regras = [['validacao', /valida/i], ['protocolo', /protocol/i], ['busca', /busca de bens/i],
    ['financeiro', /financ/i], ['outros', /contencioso|outros clientes/i], ['geral', /altis|sicredi|geral/i]];
  const achada = regras.find(([, re]) => re.test(agenda || ''));
  return achada ? achada[0] : '';
}

const api = { lerRelatorio, linhasDoPdf, completar, paraCsv, origemDaAgenda, colunasDoPdf, lerPublicacoes, paraCsvPublicacoes, diaDaAgenda };
if(typeof module !== 'undefined' && module.exports){ module.exports = api; return; }

/* ===================== NO NAVEGADOR ===================== */
const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/';
const NOMES = { geral: 'Agenda Geral', validacao: 'Validações', protocolo: 'Protocolos', busca: 'Busca de Bens', financeiro: 'Financeiro', outros: 'Outros Clientes' };
let biblioteca = null;
let fila = Promise.resolve();   // um arquivo por vez

async function abrirPdf(file){
  if(!biblioteca){
    biblioteca = await import(PDFJS + 'pdf.min.mjs');
    biblioteca.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
  }
  const doc = await biblioteca.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const paginas = [];
  let colunas = {};
  for(let n = 1; n <= doc.numPages; n++){
    const conteudo = await (await doc.getPage(n)).getTextContent();
    paginas.push(linhasDoPdf(conteudo.items));
    colunas = { ...colunas, ...colunasDoPdf(conteudo.items) };
  }
  const info = (await doc.getMetadata()).info || {};
  const d = String(info.CreationDate || '').match(/^D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/);
  return { texto: paginas.join('\n'), colunas, gerado: d ? new Date(+d[1], d[2] - 1, +d[3], +d[4], +d[5]) : null };
}

async function buscarNaBase(registros){
  const porPj = new Map();
  if(!raiz.SB && typeof SB === 'undefined') return porPj;
  const pjs = [...new Set(registros.map(r => String(Number(r.pj) || '')).filter(Boolean))];
  for(let i = 0; i < pjs.length; i += 200){
    const { data, error } = await SB.from('base_processos').select('pj,proc,grupo,acao,autor,reu').in('pj', pjs.slice(i, i + 200));
    if(error) throw error;
    data.forEach(b => porPj.set(String(b.pj), [...(porPj.get(String(b.pj)) || []), b]));
  }
  return porPj;
}

function avisar(texto, cor){
  const p = document.createElement('div');
  p.textContent = texto;
  p.style.color = cor;
  document.getElementById('pdfMsg').appendChild(p);
}

async function importar(file, cartao){
  const { texto, gerado } = await abrirPdf(file);
  const rel = lerRelatorio(texto);
  if(!rel.registros.length || !rel.completo){
    avisar(`✗ ${file.name}: li ${rel.registros.length} de ${rel.esperado ?? '?'} tarefas. Não importei este arquivo.`, '#8b1a1a');
    return;
  }
  const detectado = origemDaAgenda(rel.registros[0].agenda);
  const origem = cartao || detectado;
  if(!origem){
    avisar(`✗ ${file.name}: não reconheci a agenda "${rel.registros[0].agenda}". Importe clicando no cartão dela.`, '#8b1a1a');
    return;
  }
  if(cartao && detectado && detectado !== cartao &&
     !confirm(`Este PDF é da agenda "${rel.registros[0].agenda}", mas você clicou em ${NOMES[cartao]}. Importar assim mesmo?`)) return;

  let base = new Map();
  try{ base = await buscarNaBase(rel.registros); }
  catch(e){ avisar('Não consegui consultar a Base para completar nomes: ' + e.message, '#8b1a1a'); }
  const registros = rel.registros.map(r => {
    const mesmoPj = base.get(String(Number(r.pj))) || [];
    // A Base só vale se for do mesmo processo; sem número, só quando o PJ não se repete.
    const b = r.processo.startsWith('PJ ') ? (mesmoPj.length === 1 ? mesmoPj[0] : null) : mesmoPj.find(x => x.proc === r.processo);
    return completar(r, b || null);
  });
  receberAgenda(origem, paraCsv(registros), false, file.name);

  const conferir = registros.filter(r => r.avisos.length).length;
  avisar(`✓ ${NOMES[origem]}: ${registros.length} tarefas de ${file.name}` +
    (conferir ? ` · ${conferir} com campo para conferir (destacado na revisão)` : ''), conferir ? '#7a5a00' : '#1a5c3a');
  if(gerado && gerado.toDateString() !== new Date().toDateString())
    avisar(`⚠ ${file.name} foi gerado em ${gerado.toLocaleString('pt-BR')}, não é de hoje.`, '#8b1a1a');
}

// Agenda da Controladoria em PDF → { csv, total, dia (aaaa-mm-dd), gerado }. Lança erro se a contagem não bater.
raiz.lerAgendaControladoria = async (file) => {
  const { texto, colunas, gerado } = await abrirPdf(file);
  const rel = lerPublicacoes(texto, colunas);
  if(!rel.registros.length || !rel.completo) throw new Error(`li ${rel.registros.length} de ${rel.esperado ?? '?'} tarefas`);
  let base = new Map();
  try{ base = await buscarNaBase(rel.registros); }catch(e){ /* sem a Base, valem os nomes do PDF */ }
  const registros = rel.registros.map(r => {
    const mesmoPj = base.get(String(Number(r.pj))) || [];
    const b = r.processo.startsWith('PJ ') ? (mesmoPj.length === 1 ? mesmoPj[0] : null) : mesmoPj.find(x => x.proc === r.processo);
    return completar(r, b || null);
  });
  return { csv: paraCsvPublicacoes(registros), total: registros.length, dia: diaDaAgenda(registros), gerado };
};

raiz.importarPdfCpj = (file, cartao) => {
  fila = fila.then(() => importar(file, cartao))
    .catch(e => avisar(`✗ ${file.name}: não consegui ler o PDF (${e.message}).`, '#8b1a1a'));
  return fila;
};
raiz.cpjPdf = api;
})(typeof window !== 'undefined' ? window : globalThis);
