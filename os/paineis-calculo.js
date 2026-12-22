/* ===== PAINÉIS DE INDICADORES — motor de cálculo (DEV-041) =====
   Recebe o MODELO ÚNICO de um cliente e devolve todos os indicadores dos 3 níveis do Acompanhamento Estratégico.
   O modelo é o mesmo para qualquer sistema (CPJ, Astrea, Projuris...): cada sistema ganha só um adaptador que
   traduz o relatório dele para este formato. Nada aqui conhece o CPJ.

   MODELO (datas sempre 'aaaa-mm-dd'):
   {
     cliente: { nome, sistema },
     referencia: 'aaaa-mm',                     // último mês fechado
     equipe:  [{ id, nome, papel: 'socio'|'coordenador'|'controller'|'advogado'|'analista'|'estagio', capacidade }],   // capacidade = tarefas/mês
     grupos:  ['Cooperativas', ...],
     processos: [{ id, numero, grupo, acao, tribunal, aju, enc|null }],
     publicacoes: [{ id, data, tratada|null, grupo, resp }],
     tarefas: [{ id, proc, numero, grupo, tipo, criada, fatal, conc|null, resp, por|null }],  // resp = atribuída; por = quem concluiu
     metas: [{ id, nome, alvo, sentido: 'min'|'max', un }],
     recomendacoes: [{ trimestre, itens: [{ titulo, texto, prioridade, situacao }] }]
   }
*/
(function (raiz) {
'use strict';

/* ---------- datas ---------- */
const D = {
  parse: (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)),
  fmt: (t) => new Date(t).toISOString().slice(0, 10),
  add: (s, n) => D.fmt(D.parse(s) + n * 864e5),
  mes: (s) => s.slice(0, 7),
  mesAdd: (m, n) => {
    const t = +m.slice(0, 4) * 12 + (+m.slice(5, 7) - 1) + n;
    return Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0');
  },
  fim: (m) => D.add(D.mesAdd(m, 1) + '-01', -1),
  diffMeses: (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)),
  dow: (s) => new Date(D.parse(s)).getUTCDay(),
  diff: (a, b) => Math.round((D.parse(b) - D.parse(a)) / 864e5),
  addUteis: (s, n) => { let d = s, k = 0; while (k < n) { d = D.add(d, 1); const w = D.dow(d); if (w !== 0 && w !== 6) k++; } return d; },
  meses: (m, n) => Array.from({ length: n }, (_, i) => D.mesAdd(m, i - n + 1)),
};
const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesCurto = (m) => NOMES_MES[+m.slice(5, 7) - 1].slice(0, 3) + '/' + m.slice(2, 4);
const mesLongo = (m) => NOMES_MES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4);
const mesNome = (m) => NOMES_MES[+m.slice(5, 7) - 1];

const soma = (a) => a.reduce((x, y) => x + y, 0);
const media = (a) => (a.length ? soma(a) / a.length : 0);
const pct = (a, b) => (b ? (a / b) * 100 : 0);
const varPct = (v, p) => (p ? ((v - p) / p) * 100 : null);

/* ---------- motor ---------- */
function criar(M) {
  const ref = M.referencia;
  const eq = Object.fromEntries(M.equipe.map((e) => [e.id, e]));
  const socio = (M.equipe.find((e) => e.papel === 'socio') || {}).id;
  const ops = M.equipe.filter((e) => e.papel !== 'socio' && e.papel !== 'administrativo' && e.ativo !== false);   // capacidade e ocupação: só a equipe ativa que executa
  const capTotal = soma(ops.map((e) => e.capacidade));
  const cache = {};
  // O que o cliente já alimentou. O painel mostra "aguardando relatório" no que depende de dado que ainda não chegou.
  const disp = Object.assign({
    proc: M.processos.some((p) => p.aju), cad: M.processos.some((p) => p.entrada), enc: M.processos.some((p) => p.enc),
    pubTrat: M.publicacoes.some((p) => p.tratada), pubRec: M.publicacoes.some((p) => p.data), lag: M.publicacoes.some((p) => p.data && p.tratada),
    abertas: M.tarefas.some((t) => t.fatal), conc: M.tarefas.some((t) => t.conc), por: M.tarefas.some((t) => t.por),
    cap: capTotal > 0, socio: !!socio, ops: (M.operacoes || []).length > 0,
  }, M.disponivel || {});

  // modo 'ano': `mes` é o último mês do período (jan até ele) e todos os indicadores viram o acumulado do ano, comparado ao mesmo período do ano anterior
  function painel(mes, grupo, modo) {
    const ANO = modo === 'ano';
    const chave = mes + '|' + (grupo || '') + '|' + (ANO ? 'a' : '');
    if (cache[chave]) return cache[chave];
    const todosProc = grupo ? M.processos.filter((p) => p.grupo === grupo) : M.processos;
    const proc = todosProc.filter((p) => !p.incidente && !p.semNumero);   // volumetria = processos principais; incidentes e fichas sem número vão para a "carteira"
    const ehRecurso = (a) => /agravo|apela|recurso|efeito suspensivo|embargos de declara/i.test(a || '');
    const cart = (lista) => ({ ativos: lista.filter((p) => !p.encerrado).length, encerrados: lista.filter((p) => p.encerrado).length });
    const incs = todosProc.filter((p) => p.incidente);
    const carteira = { principais: cart(todosProc.filter((p) => !p.incidente && !p.semNumero)), // ficha principal sem número do Sicredi/Altis = processo ainda a ajuizar; sem número e sem grupo fica à parte
      aguardando: cart(todosProc.filter((p) => p.semNumero && !p.incidente && p.grupo && p.grupo !== 'Outros clientes')),
      semNumero: cart(todosProc.filter((p) => p.semNumero && !p.incidente && (!p.grupo || p.grupo === 'Outros clientes'))),
      fichas: cart(todosProc.filter((p) => !p.semNumero)),
      incidentes: cart(incs), recursos: cart(incs.filter((p) => ehRecurso(p.acao))), decorrentes: cart(incs.filter((p) => !ehRecurso(p.acao))),
      porTipo: Object.entries(incs.filter((p) => !p.encerrado).reduce((o, p) => { const a = p.acao || 'Não informada'; o[a] = (o[a] || 0) + 1; return o; }, {})).map(([nome, v]) => ({ nome, v, recurso: ehRecurso(nome) })).sort((x, y) => y.v - x.v),
      temFicha: todosProc.some((p) => p.incidente || p.semNumero || p.encerrado) };
    const baseT = M.tarefas.filter((t) => t.fatal);
    const tar = grupo ? baseT.filter((t) => t.grupo === grupo) : baseT;
    const tarP = tar.filter((t) => t.legal !== false);   // prazos legais (cumprimento, vencidos, a vencer)
    const noPz = (t) => t.conc && t.conc <= t.fatal && !t.falhou;
    const pub = grupo ? M.publicacoes.filter((p) => p.grupo === grupo) : M.publicacoes;
    const nM = ANO ? +mes.slice(5, 7) : 1, Y = +mes.slice(0, 4);
    const mesesP = ANO ? D.meses(mes, nM) : [mes], ant = D.mesAdd(mes, -1), mesesA = ANO ? mesesP.map((m) => D.mesAdd(m, -12)) : [ant];
    const m12 = ANO ? mesesP : D.meses(mes, 12), m24 = D.meses(mes, 24);
    const nomeP = ANO ? String(Y) : mesNome(mes), nomeA = ANO ? 'o mesmo período de ' + (Y - 1) : mesNome(ant);
    const R = D.fim(mes);

    /* --- volumetria --- */
    // encerrado sem data (só a ficha M): vale como encerrado de hoje em diante; antes disso estava ativo
    const vivo = (p, f) => !p.enc ? !(p.encerrado && f >= R) : p.enc > f;
    const ativosEm = (m) => { const f = D.fim(m); return proc.filter((p) => p.aju && p.aju <= f && vivo(p, f)).length; };
    const novosEm = (m) => proc.filter((p) => p.aju && D.mes(p.aju) === m).length;
    const encEm = (m) => proc.filter((p) => p.enc && D.mes(p.enc) === m).length;
    const recEm = (m) => pub.filter((p) => p.data && D.mes(p.data) === m).length;
    const tratEm = (m) => pub.filter((p) => p.tratada && D.mes(p.tratada) === m).length;
    const lagEm = (m) => media(pub.filter((p) => p.data && D.mes(p.data) === m && p.tratada).map((p) => D.diff(p.data, p.tratada)));
    const concEm = (m) => tar.filter((t) => t.conc && D.mes(t.conc) === m);

    // agg (só no modo ano): como juntar os meses do período; padrão = soma
    const k = (fn, agg) => { const serie = m12.map(fn);
      if (!ANO) return { v: serie[11], prev: serie[10], serie, delta: varPct(serie[11], serie[10]) };
      const A = agg || ((ms) => soma(ms.map(fn))), v = A(mesesP), prev = A(mesesA);
      return { v, prev, serie, delta: varPct(v, prev) }; };
    const fimP = (fn) => (ms) => fn(ms[ms.length - 1]);   // estoque: vale o último mês do período
    const dataCad = (p) => (p.semNumero ? null : (p.aju || p.entrada));   // cadastro = data de ajuizamento da ficha com número (principais e incidentes); ficha sem número ainda não foi ajuizada
    const cadEm = (m) => todosProc.filter((p) => { const d = dataCad(p); return d && D.mes(d) === m; }).length;
    // volume de operações: eventos da Controladoria (monitoramentos, vínculos de publicação), prazos lançados (= publicações tratadas),
    // faturamentos solicitados (agenda Financeiro) e tarefas descartadas ou sem prazo. Não filtra por grupo (o CPJ não traz grupo nesses eventos).
    const descartou = (s) => s === 'Descartada' || s === 'Sem prazo';
    const OPS = M.operacoes || [];
    const opsDe = (f) => OPS.filter(f);
    const monitor = opsDe((o) => !descartou(o.situacao) && (o.sigla === 'MON' || /^monitoramento processual \\ monitoramento/i.test(o.tipo || '')));
    const vinculos = opsDe((o) => !descartou(o.situacao) && (o.sigla === 'VPAP' || /vincular publica/i.test(o.tipo || '')));
    const fatur = M.tarefas.filter((t) => /financeiro/i.test(t.agenda || ''));
    const descart = OPS.filter((o) => descartou(o.situacao)).map((o) => o.data).concat(M.tarefas.filter((t) => descartou(t.situacao)).map((t) => t.conc || t.fatal));
    const noMes = (arr, g) => (m) => arr.filter((x) => { const d = g(x); return d && D.mes(d) === m; }).length;
    const fMon = noMes(monitor, (o) => o.data), fVin = noMes(vinculos, (o) => o.data);
    const fFat = noMes(fatur.map((t) => t.criada || t.fatal).concat(opsDe((o) => /financeiro/i.test(o.agenda || '')).map((o) => o.data)), (d) => d);
    const fDes = noMes(descart, (d) => d);
    // prazos lançados = publicações tratadas menos os "Lançar prazo" que viraram descartada/sem prazo (esses contam em descartadas)
    const fDesLP = noMes(opsDe((o) => descartou(o.situacao) && /lan[cç]ar prazo/i.test(o.tipo || '')).map((o) => o.data), (d) => d);
    const fPrz = (m) => Math.max(0, tratEm(m) - fDesLP(m));
    // análise de ajuizamento: tarefa do Jurídico (a Controladoria lança e ela vai para a agenda do Jurídico); conta pela conclusão
    const fAna = noMes(M.tarefas.filter((t) => /analisar ajuizamento/i.test(t.tipo || '')).map((t) => t.conc || t.criada).concat(opsDe((x) => /analisar ajuizamento/i.test(x.tipo || '')).map((x) => x.data)), (d) => d);
    const operacoes = { monitoramentos: k(fMon), vinculos: k(fVin), faturamentos: k(fFat), descartadas: k(fDes), prazos: k(fPrz), analises: k(fAna) };
    const ativos = k(ativosEm, fimP(ativosEm)), novos = k(novosEm), encerrados = k(encEm), cadastros = k(cadEm);
    const lagA = (ms) => media(pub.filter((p) => p.data && p.tratada && ms.includes(D.mes(p.data))).map((p) => D.diff(p.data, p.tratada)));
    const recebidas = k(recEm), tratadas = k(tratEm), lag = k(lagEm, lagA), concluidas = k((m) => concEm(m).length);

    const contar = (arr, f) => { const o = {}; arr.forEach((x) => { const c = f(x); o[c] = (o[c] || 0) + 1; }); return Object.entries(o).map(([nome, v]) => ({ nome, v })).sort((a, b) => b.v - a.v); };
    /* --- ciclos (relatório semestral): somas por período de n meses, do mais antigo até o mês de referência --- */
    // 1º ciclo: do início da parceria até fimPrimeiro (o do Linzmeyer tem 7 meses: set/25 a mar/26); os seguintes têm `meses` meses
    const cfgC = Object.assign({ primeiro: '2025-09', fimPrimeiro: '2026-03', meses: 6 }, M.ciclo || {});
    const calc0 = (() => { const ds = [].concat(proc.map((p) => p.aju), todosProc.map((p) => p.entrada), pub.map((p) => p.data), tar.map((t) => t.conc || t.criada || t.fatal), (M.operacoes || []).map((o) => o.data)).filter((d) => d && d >= '2000'); return ds.length ? ds.reduce((x, y) => (x < y ? x : y)) : cfgC.primeiro; })();
    const periodo = (ini, tam, n, nome, tipo) => {
      const todos = Array.from({ length: tam }, (_, i) => D.mesAdd(ini, i)), ms = todos.filter((m) => m <= mes), ultimo = ms[ms.length - 1];
      const som = (f) => ms.reduce((t, m) => t + f(m), 0), f = D.fim(ultimo);
      const doCiclo = tarP.filter((t) => ms.includes(D.mes(t.fatal)));
      return ({ n, nome, tipo, inicio: ini, fim: todos[todos.length - 1], ultimo, parcial: todos.length !== ms.length, rotulo: mesCurto(ini) + ' a ' + mesCurto(todos[todos.length - 1]),
        // carteira da base no fim do ciclo = fichas ativas já ajuizadas (data de ajuizamento) até aquela data; é a contagem do relatório semestral
        ...(() => { const base = todosProc.filter((p) => !p.semNumero && ((dataCad(p) || '9999') <= f) && vivo(p, f));
          const acoes = contar(base, (p) => p.acao), topo = acoes.slice(0, 5), resto = acoes.slice(5).reduce((t, x) => t + x.v, 0);
          return { fichas: base.length, ativos: base.filter((p) => !p.incidente).length, incidentes: base.filter((p) => p.incidente).length, porGrupo: contar(base, (p) => p.grupo),
            porAcao: topo.concat(resto ? [{ nome: 'Outros', v: resto }] : []),
            aguardando: todosProc.filter((p) => p.semNumero && !p.incidente && p.grupo && p.grupo !== 'Outros clientes' && !p.encerrado && (p.entrada || '0000') <= f).length }; })(),
        cadastros: som(cadEm), novos: som(novosEm), encerrados: som(encEm), concluidas: som((m) => concEm(m).length), tratadas: som(tratEm),
        cumprimento: doCiclo.length ? pct(doCiclo.filter(noPz).length, doCiclo.length) : null,
        monitoramentos: som(fMon), prazos: som(fPrz), vinculos: som(fVin), analises: som(fAna), faturamentos: som(fFat), descartadas: som(fDes),
        total: som(fMon) + som(fPrz) + som(fVin) + som(fAna) + som(fFat) });
    };
    const ciclos = [];
    for (let ini = cfgC.primeiro, n = 1; ini <= mes && n < 40; ini = D.mesAdd(ini, n === 1 ? D.diffMeses(cfgC.primeiro, cfgC.fimPrimeiro) + 1 : cfgC.meses), n++)
      ciclos.push(periodo(ini, n === 1 ? D.diffMeses(cfgC.primeiro, cfgC.fimPrimeiro) + 1 : cfgC.meses, n, n + 'º ciclo', 'ciclo'));
    // consolidado por ano civil: do ano do dado mais antigo até o ano do mês de referência (o último fica parcial se o ano não terminou)
    const anos = [];
    for (let a = +calc0.slice(0, 4), n = 1; a <= +mes.slice(0, 4) && n < 40; a++, n++) anos.push(periodo(a + '-01', 12, n, 'ano ' + a, 'ano'));
    const ativosAgora = proc.filter((p) => p.aju && p.aju <= R && vivo(p, R));
    const porGrupo = contar(ativosAgora, (p) => p.grupo);
    const porAcao = contar(ativosAgora, (p) => p.acao);
    const porTribunal = contar(ativosAgora, (p) => p.tribunal);

    /* --- produtividade --- */
    const concIn = (ms) => tar.filter((t) => t.conc && ms.includes(D.mes(t.conc)));
    const doMes = concIn(mesesP), doAnt = concIn(mesesA);
    const produtividade = M.equipe.filter((e) => e.ativo !== false || m12.some((m) => tar.some((t) => t.por === e.id && t.conc && D.mes(t.conc) === m))).map((e) => {
      const minhas = doMes.filter((t) => t.por === e.id);
      const minhasP = minhas.filter((t) => t.legal !== false), noPrazo = minhasP.filter(noPz).length;
      return {
        id: e.id, nome: e.nome, papel: e.papel, capacidade: e.capacidade,
        concluidas: minhas.length, anterior: doAnt.filter((t) => t.por === e.id).length,
        noPrazo, pctPrazo: minhasP.length ? pct(noPrazo, minhasP.length) : null,
        serie: m12.map((m) => tar.filter((t) => t.por === e.id && t.conc && D.mes(t.conc) === m).length),
      };
    });

    /* --- prazos --- */
    const abertosEm = (f) => tarP.filter((t) => (!t.criada || t.criada <= f) && (!t.conc || t.conc > f));
    // sem data de conclusão no relatório, só dá para olhar a agenda de hoje (o que está pendente agora)
    const RP = disp.conc ? R : (M.hoje || R);
    const abertos = abertosEm(RP);
    const aVencer = (n) => abertos.filter((t) => t.fatal >= RP && t.fatal <= D.add(RP, n));   // inclui o que vence no último dia
    const vencidos = abertos.filter((t) => t.fatal < RP);
    const cumpEm = (m) => { const doMesF = tarP.filter((t) => D.mes(t.fatal) === m); return pct(doMesF.filter(noPz).length, doMesF.length); };
    const cumpA = (ms) => { const dp = tarP.filter((t) => ms.includes(D.mes(t.fatal))); return pct(dp.filter(noPz).length, dp.length); };
    const cumprimento = k(cumpEm, cumpA);
    const vencidosSerie = m12.map((m) => abertosEm(D.fim(m)).filter((t) => t.fatal < D.fim(m)).length);

    const tiposAbertos = contar(abertos, (t) => t.tipo).map((x) => ({
      nome: x.nome, v: x.v,
      pctPrazo: pct(tarP.filter((t) => t.tipo === x.nome && mesesP.includes(D.mes(t.fatal)) && noPz(t)).length, tarP.filter((t) => t.tipo === x.nome && mesesP.includes(D.mes(t.fatal))).length),
    }));
    const porResp = ops.concat(socio ? [eq[socio]] : []).map((e) => ({ id: e.id, nome: e.nome, v: abertos.filter((t) => t.resp === e.id).length, criticos: aVencer(7).filter((t) => t.resp === e.id).length }));

    // calendário do mês seguinte: prazos abertos por dia de vencimento
    const prox = disp.conc ? D.mesAdd(mes, 1) : D.mes(RP);
    const diasCal = {};
    abertos.filter((t) => D.mes(t.fatal) === prox).forEach((t) => { diasCal[t.fatal] = (diasCal[t.fatal] || 0) + 1; });
    const proximos = abertos.filter((t) => t.fatal >= RP).sort((a, b) => (a.fatal < b.fatal ? -1 : a.fatal > b.fatal ? 1 : 0)).slice(0, 400)
      .map((t) => ({ numero: t.numero, tipo: t.tipo, grupo: t.grupo, fatal: t.fatal, dias: D.diff(RP, t.fatal), resp: (eq[t.resp] || {}).nome || '—', respId: t.resp }));

    /* --- curva de ajuizamento --- */
    const nov24 = m24.map(novosEm);
    const mm3 = nov24.map((_, i) => (i < 2 ? null : media(nov24.slice(i - 2, i + 1))));
    const ano = +mes.slice(0, 4);
    const doAno = (a) => Array.from({ length: 12 }, (_, i) => { const m = a + '-' + String(i + 1).padStart(2, '0'); return m > mes && a === ano ? null : (m < m24[0] ? null : novosEm(m)); });
    const sazonal = { anoAtual: ano, anoAnterior: ano - 1, atual: doAno(ano), anterior: doAno(ano - 1) };
    const s6 = soma(nov24.slice(18)), s6a = soma(nov24.slice(6, 12));
    const g = Math.max(-0.3, Math.min(0.5, s6a ? s6 / s6a - 1 : 0));
    const previsao = [1, 2, 3].map((i) => {
      const m = D.mesAdd(mes, i), base = novosEm(D.mesAdd(m, -12)) || media(nov24);
      const v = Math.round(base * (1 + g));
      return { m, v, lo: Math.round(v * 0.88), hi: Math.round(v * 1.12) };
    });
    const yoy = varPct(s6, s6a);

    /* --- governança --- */
    const depEm = (m) => { const c = concEm(m); return pct(c.filter((t) => t.por === socio).length, c.length); };
    const depA = (ms) => { const c = concIn(ms); return pct(c.filter((t) => t.por === socio).length, c.length); };
    const dependencia = k(depEm, depA);
    const criticos = aVencer(7);
    const criticosSocio = criticos.filter((t) => t.resp === socio).length;
    const ult3 = ANO ? mesesP : m24.slice(21);
    const tiposSocio = contar(tar.filter((t) => t.por === socio && t.conc && ult3.includes(D.mes(t.conc))), (t) => t.tipo).slice(0, 4);

    const ocupEm = (m) => { const c = concEm(m).filter((t) => t.por !== socio); return pct(c.length, capTotal); };
    const ocupSerie = m12.map(ocupEm);
    const nOps = (l) => l.filter((t) => t.por !== socio).length;
    const cargaOps = nOps(doMes) / nM;   // carga média por mês (no modo mês, a do próprio mês)
    const cargaSocio = (doMes.length - nOps(doMes)) / nM;
    const ocupacao = ANO ? (() => { const v = pct(nOps(doMes), capTotal * nM), prev = pct(nOps(doAnt), capTotal * nM); return { v, prev, serie: ocupSerie, delta: v - prev }; })()
      : { v: ocupSerie[11], prev: ocupSerie[10], serie: ocupSerie, delta: ocupSerie[11] - ocupSerie[10] };
    const capacidadePessoas = ops.map((e) => {
      const carga = doMes.filter((t) => t.por === e.id).length / nM;
      return { id: e.id, nome: e.nome, papel: e.papel, carga: ANO ? Math.round(carga) : carga, cap: e.capacidade, ocup: pct(carga, e.capacidade) };
    });
    const simular = (cresc, folga) => {
      const carga = (cargaOps + cargaSocio) * (1 + cresc / 100);          // se o sócio parasse de executar, a equipe absorve tudo
      const base = cargaOps * (1 + cresc / 100);
      const capMedia = media(ops.filter((e) => e.papel === 'analista' || e.papel === 'advogado').map((e) => e.capacidade)) || media(ops.map((e) => e.capacidade));
      const alvo = capTotal * (folga || 0.85);
      return {
        cargaEquipe: base, ocup: pct(base, capTotal),
        ocupSemSocio: pct(carga, capTotal),
        pessoas: Math.max(0, Math.ceil((base - alvo) / capMedia)),
        pessoasSemSocio: Math.max(0, Math.ceil((carga - alvo) / capMedia)),
      };
    };

    /* --- metas --- */
    const atual = { cumprimento: cumprimento.v, lag: lag.v, dependencia: dependencia.v, ocupacao: ocupacao.v, vencidos: vencidos.length };
    const metas = (M.metas || []).map((m) => {
      const v = atual[m.id];
      const ok = m.sentido === 'min' ? v >= m.alvo : v <= m.alvo;
      const prog = m.sentido === 'min' ? Math.min(1, v / m.alvo) : (v <= m.alvo ? 1 : Math.min(1, m.alvo / v));
      return Object.assign({}, m, { v, ok, prog: m.alvo === 0 ? (v === 0 ? 1 : 0) : prog });
    });

    /* --- semáforos --- */
    const sem = (v, verde, amar, inverso) => (inverso ? (v >= verde ? 'bom' : v >= amar ? 'atencao' : 'critico') : (v <= verde ? 'bom' : v <= amar ? 'atencao' : 'critico'));
    const semaforos = [
      { id: 'prazo', nome: 'Cumprimento de prazos', v: cumprimento.v, un: '%', est: sem(cumprimento.v, 97, 93, true), regra: 'Verde a partir de 97%; amarelo de 93% a 97%.' },
      { id: 'dep', nome: 'Dependência do sócio', v: dependencia.v, un: '%', est: sem(dependencia.v, 20, 30), regra: 'Verde até 20%; amarelo até 30%.' },
      { id: 'cap', nome: 'Ocupação da equipe', v: ocupacao.v, un: '%', est: sem(ocupacao.v, 85, 100), regra: 'Verde até 85%; amarelo até 100%.' },
    ];

    /* --- destaques automáticos (texto gerado pelas regras: não depende de redação manual) --- */
    const f1 = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    const f0 = (n) => Math.round(n).toLocaleString('pt-BR');
    const d = [];
    if (novos.delta != null) d.push({ n: 1, r: ['proc'], t: Math.abs(novos.delta) >= 8 ? (novos.delta > 0 ? 'alta' : 'queda') : 'neutro',
      x: `Entraram ${f0(novos.v)} processos novos em ${nomeP}, ${novos.delta >= 0 ? 'alta' : 'queda'} de ${f1(Math.abs(novos.delta))}% sobre ${nomeA}.` });
    d.push({ n: 1, r: ['proc'], t: 'neutro', x: `A carteira fechou com ${f0(ativos.v)} processos ativos${porGrupo[0] ? `; ${porGrupo[0].nome} concentra ${f0(pct(porGrupo[0].v, ativosAgora.length))}%.` : '.'}` });
    d.push({ n: 1, r: ['lag'], t: lag.v <= 1.5 ? 'alta' : 'atencao', x: `As publicações foram tratadas em ${f1(lag.v)} dia(s), em média (${f0(recebidas.v)} recebidas, ${f0(tratadas.v)} tratadas ${ANO ? 'no ano' : 'no mês'}).` });
    d.push({ n: 2, r: ['conc'], t: cumprimento.v >= 97 ? 'alta' : 'atencao', x: `${f1(cumprimento.v)}% dos prazos ${ANO ? 'do ano' : 'do mês'} foram cumpridos dentro do prazo${cumprimento.prev ? ` (${cumprimento.v - cumprimento.prev >= 0 ? '+' : ''}${f1(cumprimento.v - cumprimento.prev)} p.p. sobre ${nomeA})` : ''}.` });
    d.push({ n: 2, r: ['abertas'], t: vencidos.length ? 'atencao' : 'alta', x: vencidos.length ? `Há ${vencidos.length} prazo(s) vencido(s) ainda em aberto, que pedem tratativa imediata.` : 'Nenhum prazo vencido em aberto ao fechar o mês.' });
    d.push({ n: 2, r: ['abertas'], t: 'neutro', x: `${f0(aVencer(7).length)} prazos vencem nos próximos 7 dias e ${f0(aVencer(30).length)} nos próximos 30.` });
    if (yoy != null) d.push({ n: 2, r: ['proc'], t: 'neutro', x: `No semestre, os ajuizamentos estão ${yoy >= 0 ? 'acima' : 'abaixo'} ${f1(Math.abs(yoy))}% do mesmo período do ano anterior; a projeção para ${mesNome(previsao[0].m)} é de cerca de ${previsao[0].v} processos.` });
    d.push({ n: 3, r: ['por', 'socio'], t: dependencia.v <= 20 ? 'alta' : 'atencao', x: `O sócio executou ${f1(dependencia.v)}% das tarefas ${ANO ? 'do ano' : 'do mês'}${dependencia.prev ? ` (${dependencia.v - dependencia.prev >= 0 ? '+' : ''}${f1(dependencia.v - dependencia.prev)} p.p. sobre ${nomeA})` : ''}${criticosSocio ? `; ${criticosSocio} prazo(s) crítico(s) estão com ele.` : '.'}` });
    d.push({ n: 3, r: ['por', 'cap'], t: ocupacao.v <= 85 ? 'alta' : 'atencao', x: `A equipe operou a ${f0(ocupacao.v)}% da capacidade${ocupacao.v > 85 ? ', acima da faixa saudável de 85%' : ''}.` });

    return (cache[chave] = {
      mes, rotulo: ANO ? String(Y) : mesLongo(mes), modo: ANO ? 'ano' : 'mes', ano: Y, meses12: m12, meses24: m24, mesesRot12: m12.map(mesCurto), mesesRot24: m24.map(mesCurto),
      essencial: { ativos, novos, encerrados, cadastros, operacoes, ciclos, anos, recebidas, tratadas, lag, concluidas, porGrupo, porAcao, porTribunal, produtividade, totalAtivos: ativosAgora.length, carteira },
      evolucao: { aVencer: { d7: aVencer(7).length, d15: aVencer(15).length, d30: aVencer(30).length }, vencidos: vencidos.length, vencidosSerie, cumprimento,
        tiposAbertos, porResp, proximos, calendario: { mes: prox, dias: diasCal },
        ajuizamento: { serie: nov24, mm3, sazonal, previsao, yoy, g }, metas },
      estrategico: { dependencia, criticos: { total: criticos.length, socio: criticosSocio }, tiposSocio, ocupacao, capacidadePessoas, capTotal, cargaOps, cargaSocio, simular, semaforos },
      destaques: d.filter((x) => x.r.every((k) => disp[k])), disp,
    });
  }

  return { painel, disp, modelo: M, equipe: M.equipe, grupos: M.grupos, referencia: ref, meses: (() => { // navegáveis: do mês do dado mais antigo (qualquer fonte, mesmo anterior à parceria) até o mês de referência
    const ds = [].concat(M.processos.map((p) => p.aju || p.entrada), M.publicacoes.map((p) => p.data), M.tarefas.map((t) => t.conc || t.criada || t.fatal), (M.operacoes || []).map((o) => o.data)).filter((d) => d && d.length >= 7 && d >= '2000');
    const ini = ds.length ? ds.reduce((a, b) => (a < b ? a : b)).slice(0, 7) : null;
    const n = ini && ini < ref ? Math.min(60, D.diffMeses(ini, ref) + 1) : 13; return D.meses(ref, Math.max(13, n)); })() };   // meses navegáveis: os que têm 24 meses de histórico antes
}

raiz.PainelCalc = { criar, D, mesCurto, mesLongo, mesNome };
if (typeof module !== 'undefined' && module.exports) module.exports = raiz.PainelCalc;
})(typeof window !== 'undefined' ? window : globalThis);
