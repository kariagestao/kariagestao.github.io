/* ===== PAINÉIS — gerador de dados FICTÍCIOS para a vitrine (DEV-041) =====
   Cria um escritório inventado (nomes, números de processo e valores fictícios) com 24 meses de histórico,
   no mesmo MODELO ÚNICO que o painel lê dos clientes reais (ver paineis-calculo.js).
   Determinístico: a mesma semente gera sempre o mesmo escritório, então os vídeos e as apresentações batem.
   Enredo embutido (para a demonstração contar uma história):
     • a dependência do sócio cai ao longo dos 24 meses, com um pico quando a controller se afasta;
     • o volume cresce e a ocupação da equipe sobe — o simulador mostra quando falta gente;
     • o cumprimento de prazos melhora com a rotina implantada.
   Nenhum dado real entra aqui. */
(function (raiz) {
'use strict';
const { D } = raiz.PainelCalc;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const escolhe = (R, itens) => { let x = R() * itens.reduce((s, i) => s + i.p, 0); for (const i of itens) { x -= i.p; if (x <= 0) return i; } return itens[itens.length - 1]; };

const EQUIPE = [
  { id: 's', nome: 'Dr. Henrique Almeida', papel: 'socio', capacidade: 0 },
  { id: 'c', nome: 'Camila Ribeiro', papel: 'controller', capacidade: 150 },
  { id: 'a1', nome: 'Bruno Teixeira', papel: 'analista', capacidade: 170 },
  { id: 'a2', nome: 'Larissa Nogueira', papel: 'analista', capacidade: 170 },
  { id: 'e', nome: 'Júlia Campos', papel: 'estagio', capacidade: 100 },
];
const GRUPOS = [{ n: 'Cooperativas', p: 0.5 }, { n: 'Financeiras', p: 0.32 }, { n: 'Varejo', p: 0.18 }];
const ACOES = [{ n: 'Execução de título extrajudicial', p: 0.34 }, { n: 'Busca e apreensão', p: 0.18 }, { n: 'Ação monitória', p: 0.16 },
  { n: 'Cobrança', p: 0.14 }, { n: 'Revisional de contrato', p: 0.1 }, { n: 'Indenizatória', p: 0.08 }];
const TRIBUNAIS = [{ n: 'TJSC', p: 0.58 }, { n: 'TJPR', p: 0.22 }, { n: 'TJRS', p: 0.14 }, { n: 'TJSP', p: 0.06 }];
const TIPOS = [
  { n: 'Manifestação', d: 5, p: 0.26 }, { n: 'Réplica', d: 15, p: 0.1 }, { n: 'Embargos de declaração', d: 5, p: 0.07 },
  { n: 'Recurso de apelação', d: 15, p: 0.08, socio: 0.55 }, { n: 'Cumprimento de sentença', d: 15, p: 0.12 }, { n: 'Juntada de documentos', d: 10, p: 0.15 },
  { n: 'Impugnação', d: 15, p: 0.07 }, { n: 'Informar endereço', d: 5, p: 0.09 }, { n: 'Proposta de acordo', d: 10, p: 0.04, socio: 0.9 }, { n: 'Preparar audiência', d: 5, p: 0.02 },
];
const SAZON = [0.74, 0.9, 1.1, 1.0, 1.06, 1.0, 0.95, 1.1, 1.05, 1.1, 1.0, 0.76];   // janeiro a dezembro

function gerar(op) {
  const o = Object.assign({ seed: 20261, meses: 36 }, op || {});
  const hoje = o.hoje || new Date().toISOString().slice(0, 10);
  const ref = o.referencia || D.mesAdd(hoje.slice(0, 7), -1);
  const ini = D.mesAdd(ref, -(o.meses - 1));
  const corte = D.fim(ref);                     // data da "extração": o que acontece depois ainda não existe
  const R = rng(o.seed);

  /* ---- processos: 36 meses antes da janela (para já existir carteira) + a janela ---- */
  const processos = [];
  let nProc = 0;
  for (let t = -36; t < o.meses; t++) {
    const m = D.mesAdd(ini, t), mo = +m.slice(5, 7) - 1;
    const taxa = (t < 0 ? 30 : 38 * (1 + 0.013 * t)) * SAZON[mo] * (0.88 + R() * 0.24);
    const n = Math.round(taxa);
    for (let i = 0; i < n; i++) {
      let aju = m + '-' + String(1 + Math.floor(R() * 28)).padStart(2, '0');
      const w = D.dow(aju); if (w === 0) aju = D.add(aju, 1); else if (w === 6) aju = D.add(aju, 2);
      const vida = 5 + -Math.log(1 - R()) * 16;                     // meses até encerrar
      let enc = D.add(aju, Math.round(vida * 30.4));
      if (enc > corte) enc = null;
      if (enc && enc < ini + '-01') continue;                        // já encerrado antes da janela: fora
      const ano = aju.slice(0, 4);
      nProc++;
      processos.push({
        id: nProc, aju, enc, entrada: D.add(aju, -Math.round(R() * 9)),
        numero: `${String(5000000 + Math.floor(R() * 999999))}-${String(10 + Math.floor(R() * 89))}.${ano}.8.${escolhe(R, [{ p: 1, n: '24' }, { p: 0.4, n: '16' }, { p: 0.25, n: '21' }, { p: 0.1, n: '26' }]).n}.${String(1000 + Math.floor(R() * 8999))}`,
        grupo: escolhe(R, GRUPOS.map((g) => ({ p: g.p, n: g.n }))).n, acao: escolhe(R, ACOES).n, tribunal: escolhe(R, TRIBUNAIS).n,
      });
    }
  }

  /* ---- publicações e tarefas ---- */
  const publicacoes = [], tarefas = [];
  const ops = EQUIPE.filter((e) => e.papel !== 'socio');
  const pesosOps = [{ p: 0.31, id: 'c' }, { p: 0.28, id: 'a1' }, { p: 0.27, id: 'a2' }, { p: 0.14, id: 'e' }];
  let nPub = 0, nTar = 0;
  for (let t = 0; t < o.meses; t++) {
    const m = D.mesAdd(ini, t), meio = m + '-15';
    const ativos = processos.filter((p) => p.aju <= meio && (!p.enc || p.enc > meio));
    const prog = t / (o.meses - 1);
    const qtd = Math.round(ativos.length * 0.47 * (0.92 + R() * 0.16));
    const lagMedio = 2.4 - 1.3 * prog;
    const pOn = 0.9 + 0.075 * prog + (R() - 0.5) * 0.02;
    const pSocio = 0.26 - 0.18 * prog + ((t === o.meses - 9 || t === o.meses - 8) ? 0.07 : 0);   // pico: afastamento da controller
    const ultimoDia = +D.fim(m).slice(8, 10);
    for (let i = 0; i < qtd; i++) {
      let data = m + '-' + String(1 + Math.floor(R() * ultimoDia)).padStart(2, '0');
      const w = D.dow(data); if (w === 0) data = D.add(data, 1); else if (w === 6) data = D.add(data, -1);
      if (D.mes(data) !== m) data = D.add(data, -3);
      const p = ativos[Math.floor(R() * ativos.length)];
      const lag = Math.min(6, Math.floor(-Math.log(1 - R()) * lagMedio));
      let tratada = D.addUteis(data, lag);
      if (tratada > corte) tratada = null;
      const resp = escolhe(R, pesosOps).id;
      nPub++;
      publicacoes.push({ id: nPub, data, tratada, grupo: p.grupo, resp });
      if (!tratada) continue;
      const k = R() < 0.3 ? 2 : 1;
      for (let j = 0; j < k; j++) {
        const tp = escolhe(R, TIPOS);
        let fatal = D.addUteis(data, tp.d); if (fatal < tratada) fatal = tratada;
        let atrib = resp;
        if ((tp.socio && R() < tp.socio) || R() < pSocio) atrib = 's';
        let por = atrib; if (atrib !== 's' && R() < 0.07) por = escolhe(R, pesosOps).id;
        let conc = R() < pOn ? D.add(fatal, -Math.floor(R() * 5)) : D.add(fatal, 1 + Math.floor(R() * 4));
        if (conc < tratada) conc = tratada;
        if (conc > corte) conc = null;
        nTar++;
        tarefas.push({ id: nTar, proc: p.id, numero: p.numero, grupo: p.grupo, tipo: tp.n, criada: tratada, fatal, conc, resp: atrib, por: conc ? por : null });
      }
    }
  }

  // volume de operações da controladoria (fictício): cresce junto com a carteira
  const operacoes = [];
  D.meses(ref, 36).forEach((m, i) => {
    const f = 0.55 + i * 0.013, n = (b) => Math.round(b * f * (0.85 + R() * 0.3));
    const dia = () => m + '-' + String(1 + Math.floor(R() * 27)).padStart(2, '0');
    for (let j = n(150); j > 0; j--) operacoes.push({ tipo: 'Monitoramento Processual \\ Monitoramento Processual', sigla: 'MON', data: dia(), situacao: 'Concluído' });
    for (let j = n(55); j > 0; j--) operacoes.push({ tipo: 'Publicação \\ Vincular publicação à pasta', sigla: 'VPAP', data: dia(), situacao: 'Concluído' });
    for (let j = n(26); j > 0; j--) operacoes.push({ tipo: 'Solicitação de faturamento', agenda: 'Agenda Financeiro', data: dia(), situacao: 'Concluído' });
    for (let j = n(30); j > 0; j--) operacoes.push({ tipo: 'Analisar Ajuizamento \\ Cumprir tarefa', data: dia(), situacao: 'Concluído' });
    for (let j = n(70); j > 0; j--) operacoes.push({ tipo: 'Publicação \\ Lançar prazo', data: dia(), situacao: R() < 0.85 ? 'Sem prazo' : 'Descartada' });
  });

  return {
    vitrine: true,
    cliente: { nome: 'Almeida & Prado Advogados', sistema: 'CPJ' },
    referencia: ref, ciclo: { primeiro: D.mesAdd(ref, -17), fimPrimeiro: D.mesAdd(ref, -12), meses: 6 }, inicioDados: ini, equipe: EQUIPE, grupos: GRUPOS.map((g) => g.n), processos, publicacoes, tarefas, operacoes,
    metas: [
      { id: 'cumprimento', nome: 'Prazos cumpridos dentro do prazo', alvo: 98, sentido: 'min', un: '%' },
      { id: 'lag', nome: 'Tempo médio de tratativa das publicações', alvo: 1.5, sentido: 'max', un: ' dia(s)' },
      { id: 'dependencia', nome: 'Dependência do sócio', alvo: 15, sentido: 'max', un: '%' },
      { id: 'ocupacao', nome: 'Ocupação da equipe', alvo: 85, sentido: 'max', un: '%' },
      { id: 'vencidos', nome: 'Prazos vencidos em aberto', alvo: 0, sentido: 'max', un: '' },
    ],
    recomendacoes: [
      { trimestre: '3º trimestre', itens: [
        { titulo: 'Reduzir a execução de rotina pelo sócio', texto: 'Delegar à controller a triagem dos recursos de menor risco e manter com o sócio apenas a decisão estratégica e as propostas de acordo.', prioridade: 'Alta', situacao: 'Em andamento' },
        { titulo: 'Cobertura de afastamentos', texto: 'Documentar o fluxo da controller e treinar uma analista como substituta, para que férias e licenças não recaiam sobre o sócio.', prioridade: 'Alta', situacao: 'Concluída' },
      ] },
      { trimestre: '4º trimestre', itens: [
        { titulo: 'Preparar a equipe para o crescimento da carteira', texto: 'Com a carteira em alta e a ocupação perto do limite, planejar a próxima contratação antes que o prazo cumprido comece a cair.', prioridade: 'Alta', situacao: 'Nova' },
        { titulo: 'Padronizar a juntada de documentos', texto: 'Criar modelo único e lista de conferência para reduzir retrabalho na tarefa de maior volume depois da manifestação.', prioridade: 'Média', situacao: 'Nova' },
        { titulo: 'Revisão trimestral dos indicadores', texto: 'Reavaliar o nível do acompanhamento e as metas do próximo ciclo com base nos resultados deste painel.', prioridade: 'Média', situacao: 'Nova' },
      ] },
    ],
  };
}

raiz.PainelDemo = { gerar };
if (typeof module !== 'undefined' && module.exports) module.exports = raiz.PainelDemo;
})(typeof window !== 'undefined' ? window : globalThis);
