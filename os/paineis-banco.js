/* ===== PAINÉIS — leitura do banco (DEV-041) =====
   Monta o MODELO ÚNICO de um cliente a partir das tabelas painel_* do Supabase (projeto karia-linzmeyer).
   Só a equipe KARIA lê essas tabelas (RLS). Dado de cliente nunca fica em arquivo do site. */
(function (raiz) {
'use strict';

async function tudo(SB, tabela, cliente) {
  const lin = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await SB.from(tabela).select('*').eq('cliente', cliente).order(tabela === 'painel_recomendacoes' ? 'id' : 'cliente').range(de, de + 999);
    if (error) throw new Error(tabela + ': ' + error.message);
    lin.push(...(data || []));
    if (!data || data.length < 1000) return lin;
  }
}
const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const mesAnterior = (iso) => { const a = +iso.slice(0, 4), m = +iso.slice(5, 7); return m === 1 ? (a - 1) + '-12' : a + '-' + String(m - 1).padStart(2, '0'); };

async function clientes(SB) {
  const { data, error } = await SB.from('painel_clientes').select('id,nome,sistema,nivel').order('nome');
  if (error) throw new Error(error.message);
  return data || [];
}

async function carregar(SB, cliente) {
  const [cli, equipe, proc, pub, tar, metas, rec] = await Promise.all([
    SB.from('painel_clientes').select('*').eq('id', cliente).single().then((r) => { if (r.error) throw new Error(r.error.message); return r.data; }),
    tudo(SB, 'painel_equipe', cliente), tudo(SB, 'painel_processos', cliente), tudo(SB, 'painel_publicacoes', cliente),
    tudo(SB, 'painel_tarefas', cliente), tudo(SB, 'painel_metas', cliente), tudo(SB, 'painel_recomendacoes', cliente),
  ]);
  const hoje = hojeISO();
  // Pessoas: vale a equipe cadastrada; sem ela, deduz dos relatórios ("Marcelo" e "MARCELO VOLLES" viram uma só pessoa).
  const norm = (n) => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  // nomes: um por pessoa (ignora maiúsculas/minúsculas, números soltos que o PDF às vezes traz e a conta do próprio escritório)
  const ruido = (n) => !n || /^\d+$/.test(n.trim()) || /sociedade individual/i.test(n);
  const porChave = {};
  [].concat(tar.map((t) => t.resp), tar.map((t) => t.por), pub.map((p) => p.resp)).forEach((n) => { n = (n || '').trim(); if (ruido(n)) return; const k = norm(n); if (!porChave[k] || (porChave[k] === porChave[k].toUpperCase() && n !== n.toUpperCase())) porChave[k] = n; });
  const nomes = Object.values(porChave);
  const toks = (n) => norm(n).split(' ');
  const canonico = {};   // chave normalizada -> nome mais completo
  Object.keys(porChave).forEach((k) => { const t = k.split(' '); const longos = Object.keys(porChave).filter((m) => m !== k && m.split(' ').length > t.length && t.every((x, i) => m.split(' ')[i] === x)); canonico[k] = porChave[longos.length === 1 ? longos[0] : k]; });
  const bonito = (n) => n.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, (c) => c.toLowerCase());
  let pessoas = equipe.map((e) => ({ id: e.id, nome: e.nome, papel: e.papel, capacidade: e.capacidade, ativo: e.ativo }));   // quem saiu continua valendo para o histórico
  let idDe;
  if (pessoas.length) {
    const chaves = pessoas.map((e) => [e.id, toks(e.nome)]);
    const acha = (n) => { const t = toks(n); const c = chaves.filter(([, k]) => t.every((x, i) => k[i] === x) || k.every((x, i) => t[i] === x)); return c.length === 1 ? c[0][0] : null; };
    // quem aparece nos relatórios e ainda não está na equipe entra como "a classificar" (papel e capacidade ficam para a KARIA definir)
    const extra = {};
    nomes.forEach((n) => { if (!acha(n)) { const c = canonico[norm(n)]; extra[c] = true; } });
    Object.keys(extra).sort().forEach((n) => { const id = norm(n).replace(/ /g, '-'); pessoas.push({ id, nome: bonito(n), papel: 'analista', capacidade: 0, auto: true }); chaves.push([id, toks(n)]); });
    idDe = (n) => { if (ruido(n)) return null; return acha(canonico[norm(n)] || n); };
  } else {
    const vistos = {};
    Object.values(canonico).forEach((n) => { vistos[n] = true; });
    pessoas = Object.keys(vistos).sort().map((n) => ({ id: norm(n).replace(/ /g, '-'), nome: bonito(n), papel: 'analista', capacidade: 0, auto: true }));
    idDe = (n) => (ruido(n) ? null : norm(canonico[norm(n)] || n).replace(/ /g, '-'));
  }
  const grupos = [...new Set(proc.map((p) => p.grupo).filter(Boolean).concat(proc.some((p) => !p.grupo) ? ['Outros clientes'] : []))].sort();
  // O PDF do CPJ corta o nome do grupo ("Cooperativa Sicredi Nor"): completa pelo grupo conhecido que começa igual.
  const OUTROS = 'Outros clientes';
  // Prazo legal = tarefa de prazo das agendas do Jurídico (ou sem agenda, vinda do controle de prazos). Validação, protocolo, busca e faturamento contam na produtividade, não no cumprimento de prazos.
  const ehPrazo = (t) => (!t.agenda || /jur[ií]dico/i.test(t.agenda)) && (!t.natureza || t.natureza === 'Prazo') && !['Descartada', 'Sem prazo'].includes(t.situacao);
  const grupoDe = (g) => { if (!g) return OUTROS; if (grupos.includes(g)) return g; const c = grupos.filter((x) => x.startsWith(g)); return c.length === 1 ? c[0] : g; };
  const tri = {};
  rec.forEach((r) => { (tri[r.trimestre] = tri[r.trimestre] || []).push({ titulo: r.titulo, texto: r.texto, prioridade: r.prioridade, situacao: r.situacao, ordem: r.ordem }); });
  // incidentes (fichas .01, .02…) repetem o número do processo: conta o processo uma vez; está ativo se alguma ficha dele é N
  function unicos(lista) {
    const m = new Map();
    lista.forEach((p) => {
      const k = p.numero || p.id, a = m.get(k);
      if (!a) { m.set(k, Object.assign({}, p)); return; }
      if (p.situacao === 'ativo' || (!a.situacao && p.situacao)) a.situacao = p.situacao === 'ativo' ? 'ativo' : a.situacao || p.situacao;
      if (p.aju && (!a.aju || p.aju < a.aju)) a.aju = p.aju;
      if (!a.grupo && p.grupo) a.grupo = p.grupo;
    });
    return [...m.values()];
  }
  return {
    vitrine: false, hoje, nivel: cli.nivel, disponivel: (cli.config && cli.config.disponivel) || {},
    cliente: { id: cli.id, nome: cli.nome, sistema: cli.sistema },
    referencia: (cli.config && cli.config.referencia) || mesAnterior(hoje),
    equipe: pessoas,
    grupos,
    processos: unicos(proc).map((p) => ({ id: p.id, numero: p.numero, grupo: p.grupo || OUTROS, acao: p.acao || 'Não informada', tribunal: p.tribunal || 'Outros', aju: p.aju, enc: p.enc, encerrado: p.situacao === 'encerrado' })),
    publicacoes: pub.map((p) => ({ id: p.id, data: p.data, tratada: p.tratada, numero: p.numero, grupo: p.grupo || OUTROS, resp: idDe(p.resp) })),
    tarefas: tar.map((t) => ({ id: t.id, proc: t.numero, numero: t.numero, grupo: grupoDe(t.grupo), tipo: t.tipo || 'Outros', criada: t.criada, fatal: t.fatal, conc: t.conc, resp: idDe(t.resp), por: idDe(t.por), agenda: t.agenda, falhou: t.situacao === 'Não cumprimento', legal: ehPrazo(t) })),
    metas: metas.map((m) => ({ id: m.id, nome: m.nome, alvo: +m.alvo, sentido: m.sentido, un: m.un })),
    recomendacoes: Object.keys(tri).sort().map((k) => ({ trimestre: k, itens: tri[k].sort((a, b) => a.ordem - b.ordem) })),
  };
}

raiz.PainelBanco = { clientes, carregar };
})(typeof window !== 'undefined' ? window : globalThis);
