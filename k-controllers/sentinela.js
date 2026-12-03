// KA Sentinela: avisos para o controller jurídico, abertos em janela com camadas
// (avisos → aviso → tribunal). O que não vem do tribunal sai marcado como fonte secundária.
// Primeiro aviso: recesso 2026/2027. Detalhes em docs/recesso-2026-2027.md.
(function () {
  const alvo = document.getElementById('ka-sentinela');
  if (!alvo) return;

  // Duas origens: os avisos escritos aqui e os aprovados pelo robô (tabela sentinela_avisos).
  // Cada aviso sai sozinho depois da data "ate" (horário de Brasília).
  // Sem aviso vigente, o botão nem aparece. Aprovados do robô primeiro, mais recentes no topo.
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const MANUAIS = [
    { id: 'tupancireta', tribunal: 'TJRS', ate: '2026-12-18', titulo: 'RS: prazos suspensos para Tupanciretã', resumo: '2º grau do TJRS, até 18/12 (é preciso pedir nos autos)' },
    { id: 'tjsp', tribunal: 'TJSP', ate: '2026-12-18', titulo: 'SP: suspensões por migração ao eproc', resumo: 'Fonte secundária: OAB/SP · não conferido no TJSP' },
    { id: 'recesso', ate: '2027-01-20', titulo: 'Recesso forense 2026/2027', resumo: 'Prazos suspensos de 20/12 a 20/01' }
  ].filter(a => hoje <= a.ate);
  let doRobo = [];
  const lista = () => doRobo.concat(MANUAIS);

  // Filtro por tribunal na primeira camada. Aviso sem tribunal (recesso) aparece sempre.
  // A escolha fica guardada no navegador.
  let filtro = '';
  try { filtro = localStorage.getItem('ks-tribunal') || ''; } catch (e) { /* navegador sem armazenamento */ }
  const tribunais = () => [...new Set(lista().map(a => a.tribunal).filter(Boolean))].sort();
  const escolhido = () => tribunais().includes(filtro) ? filtro : '';
  const filtrados = () => lista().filter(a => !escolhido() || !a.tribunal || a.tribunal === escolhido());
  const chips = () => tribunais().length < 2 || lista().length < 4 ? '' : `
      <div class="ks-chips ks-filtro" role="group" aria-label="Filtrar por tribunal">${['', ...tribunais()].map(s => `
        <button type="button" class="ks-chip" data-filtro="${s}" aria-pressed="${s === escolhido()}">${s || 'Todos'}</button>`).join('')}
      </div>`;

  const CONFERIDO_EM = '02/12/2026';
  const CPC = 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13105compilada.htm';

  const TRIBUNAIS = [
    {
      sigla: 'TJSC',
      ato: 'Resolução TJ n. 38, de 04/11/2026',
      fechado: '21/12 a 06/01',
      prazos: '20/12 a 20/01',
      pontos: [
        'Sem publicações e intimações de 21/12 a 06/01, salvo as exceções da resolução. Envio ao DJEN até 18/12, retomado em 07/01.',
        'Intimações eletrônicas (eproc ou edital) de 07 a 20/01 consideram-se realizadas no 1º dia útil após 20/01.',
        'A suspensão de prazos não vale para: réus presos, Lei Maria da Penha e medidas urgentes com despacho fundamentado.'
      ],
      fonte: 'https://busca.tjsc.jus.br/dje-consulta/rest/diario/caderno?edicao=4845&cdCaderno=4',
      rotulo: 'Diário da Justiça n. 4845'
    },
    {
      sigla: 'TJPR',
      ato: 'Resolução n. 575/2026 (conforme notícia oficial do tribunal)',
      fechado: '20/12 a 06/01',
      prazos: '20/12 a 20/01',
      pontos: [
        'Processos da “Operação Litoral 2026/2027” não têm os prazos suspensos.',
        'Exceções: infância e juventude, réus presos, Lei Maria da Penha e urgências.',
        'Plantão: 21, 22, 23, 28, 29 e 30/12 e 04, 05 e 06/01, das 12h às 19h.'
      ],
      fonte: 'https://www.tjpr.jus.br/noticias/-/asset_publisher/9jZB/content/tjpr-divulga-informa%C3%A7%C3%B5es-sobre-plant%C3%A3o-de-recesso-e-plant%C3%A3o-judici%C3%A1rio-1/18319',
      rotulo: 'Notícia oficial de 17/11/2026'
    },
    {
      sigla: 'TJES',
      parcial: true,
      ato: 'Calendário de feriados de 2026',
      fechado: '20 a 31/12',
      prazos: 'não informado nesta fonte',
      pontos: ['A página não traz o período de janeiro de 2027. Vale a regra nacional para prazos; confira o ato do tribunal.'],
      fonte: 'https://www.tjes.jus.br/consultas/feriados/',
      rotulo: 'Página de feriados do TJES'
    }
  ];

  const PENDENTES = [
    ['STF', 'https://portal.stf.jus.br/'], ['STJ', 'https://www.stj.jus.br/'], ['TST', 'https://www.tst.jus.br/'],
    ['TRF4', 'https://www.trf4.jus.br/'], ['TRT4', 'https://www.trt4.jus.br/'], ['TJMA', 'https://www.tjma.jus.br/'],
    ['TJPA', 'https://www.tjpa.jus.br/'], ['TJPI', 'https://www.tjpi.jus.br/'], ['TJRO', 'https://www.tjro.jus.br/'],
    ['TJRS', 'https://www.tjrs.jus.br/'], ['TJSP', 'https://www.tjsp.jus.br/']
  ];

  const link = (url, texto) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${texto}</a>`;
  const aviso = `<p class="ks-aviso">Informativo, conferido em ${CONFERIDO_EM}. Não é uma lista completa, não calcula prazos e não substitui o ato oficial. Processos penais, trabalhistas e de juizados podem ter regras específicas.</p>`;

  // Cada camada devolve [título, conteúdo]
  const camadas = {
    avisos: () => ['Avisos para você', chips() + filtrados().map(a => `
      <button type="button" class="ks-item" data-ir="${a.id}">
        <span><strong>${a.titulo}</strong><small>${a.resumo}</small></span><b aria-hidden="true">›</b>
      </button>`).join('') + `
      <p class="ks-alerta"><strong>A KA é uma facilitadora.</strong> Ela não calcula prazos e não substitui o ato oficial. Cada aviso traz o link de onde a informação foi captada: consulte sempre as fontes oficiais antes de contar um prazo.</p>`],
    tupancireta: () => ['Tupanciretã (RS)', `
      <p><strong>TJRS, 2º grau: suspensão prorrogada até 18/12/2026</strong>, com efeitos desde 30/11.</p>
      <ul>
        <li>Vale para processos com jurisdicionados domiciliados na comarca, ou com procuradores com domicílio profissional ou atuação nela.</li>
        <li><strong>Não basta o ato:</strong> o procurador deve requerer a suspensão nos próprios autos, anexando cópia dele. O relator analisa o caso.</li>
      </ul>
      <p>Ato n. 145/2026-P<br>${link('https://www.tjrs.jus.br/static/2026/11/Ato-145_2026-P.pdf', 'Abrir o ato oficial (PDF) ↗')}</p>
      <h4>Citado no mesmo ato</h4>
      <ul>
        <li>1º grau: Ato n. 246/2026 da Corregedoria, com fórum fechado e prazos suspensos de 30/11 a 08/12.</li>
        <li>CNJ (Expediente n. 24937/2026): suspensão nacional dos prazos que vençam até 18/12 em processos com advogados com escritório sediado em Tupanciretã.</li>
      </ul>
      <p>Esses dois atos não foram lidos na íntegra: confira antes de contar o prazo.</p>
      ${aviso}`],
    tjsp: () => ['TJSP · migração ao eproc', `
      <p><strong>Fonte secundária: OAB/SP. Não conferido em fonte oficial.</strong> A informação vem de uma notícia da OAB/SP de 27/11/2026, que cita o Comunicado Conjunto n. 839/2026. Confirme no TJSP antes de contar o prazo.</p>
      <p>Prazos processuais e atendimento ao público suspensos nestas unidades:</p>
      <ul>
        ${hoje <= '2026-12-04' ? '<li><strong>Taboão da Serra</strong>, UPJ da 1ª à 3ª Varas Cíveis e Vara da Família e das Sucessões: 30/11 a 04/12.</li>' : ''}
        <li><strong>Guarulhos</strong>, UPJ I (1ª a 4ª Varas Cíveis): 14 a 18/12.</li>
      </ul>
      <p>Segundo a notícia, ficam mantidos os casos urgentes e as audiências designadas.</p>
      <p>${link('https://www.oabsp.org.br/jornaldaadvocacia/26-11-27-1423-tjsp-suspende-prazos-e-atendimento-em-unidades-judiciais-para-migracao-ao-eproc', 'Ler a notícia da OAB/SP ↗')}<br>${link('https://www.tjsp.jus.br/CanaisComunicacao/Feriados/ExpedienteForense', 'Conferir no site do TJSP ↗')}</p>
      <p class="ks-aviso">Informativo, não é uma lista completa, não calcula prazos e não substitui o ato oficial.</p>`],
    recesso: () => ['Recesso forense 2026/2027', `
      <p><strong>Prazos processuais suspensos de 20/12/2026 a 20/01/2027, inclusive</strong>, sem audiências nem sessões de julgamento (${link(CPC, 'CPC, art. 220 ↗')}).</p>
      <h4>Escolha o tribunal</h4>
      <div class="ks-chips">${TRIBUNAIS.map(t => `<button type="button" class="ks-chip" data-ir="${t.sigla}">${t.sigla}${t.parcial ? ' <small>parcial</small>' : ''}</button>`).join('')}</div>
      <h4>Ato próprio ainda não conferido</h4>
      <p>${PENDENTES.map(([s, u]) => link(u, s)).join(' · ')}</p>
      <p>Tribunais superiores podem ter regras próprias também para janeiro: confira o ato antes de contar o prazo.</p>
      ${aviso}`]
  };
  TRIBUNAIS.forEach(t => {
    camadas[t.sigla] = () => [`${t.sigla} · recesso`, `
      <dl><dt>Sem expediente</dt><dd>${t.fechado}</dd><dt>Prazos suspensos</dt><dd>${t.prazos}</dd></dl>
      <ul>${t.pontos.map(p => `<li>${p}</li>`).join('')}</ul>
      <p>${t.ato}<br>${link(t.fonte, 'Abrir fonte oficial: ' + t.rotulo + ' ↗')}</p>
      ${aviso}`];
  });

  const estilo = document.createElement('style');
  estilo.textContent = `
    @media (min-width: 760px) {
      .boas-vindas { display: grid; grid-template-columns: 1fr auto; column-gap: 24px; align-items: center; }
      .boas-vindas > h1, .boas-vindas > p { grid-column: 1; }
      #ka-sentinela { grid-column: 2; grid-row: 1 / span 2; }
    }
    @media (max-width: 759px) { #ka-sentinela { margin-top: 16px; } }
    .ks-botao { display: flex; align-items: center; gap: 12px; max-width: 100%; text-align: left; background: var(--branco); border: 1px solid var(--borda); border-radius: 999px; padding: 9px 20px 9px 10px; cursor: pointer; font-family: 'Poppins', sans-serif; font-size: 12px; line-height: 1.45; color: var(--texto-suave); transition: border-color .2s; }
    .ks-botao:hover { border-color: var(--cobre); }
    .ks-botao[hidden] { display: none; }
    .ks-corpo dl:empty { display: none; }
    .ks-botao strong { display: block; font-family: 'Montserrat', sans-serif; color: var(--musgo); }
    .ks-icone { position: relative; flex-shrink: 0; width: 52px; height: 52px; }
    .ks-icone img { display: block; width: 52px; height: 52px; border-radius: 50%; object-fit: cover; border: 2px solid var(--cobre); }
    .ks-icone i { position: absolute; top: 0; right: 0; width: 10px; height: 10px; border-radius: 50%; background: var(--cobre); border: 2px solid var(--branco); }
    .ks-janela { margin: auto; width: min(520px, calc(100vw - 32px)); max-height: min(80vh, 640px); padding: 0; border: 0; border-radius: 14px; background: var(--branco); color: var(--texto); overflow: auto; }
    .ks-janela::backdrop { background: rgba(13,31,45,0.65); }
    .ks-topo { position: sticky; top: 0; display: flex; align-items: center; gap: 10px; padding: 14px 16px; background: var(--musgo); color: var(--branco); }
    .ks-topo div { flex: 1; min-width: 0; }
    .ks-topo small { display: block; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: var(--cobre-light); }
    .ks-topo h3 { font-family: 'Montserrat', sans-serif; font-size: 14px; }
    .ks-topo button { background: none; border: 0; color: var(--branco); font-size: 22px; line-height: 1; cursor: pointer; padding: 4px 8px; }
    .ks-topo [hidden] { display: none; }
    .ks-corpo { padding: 18px; font-size: 13px; line-height: 1.65; }
    .ks-corpo p, .ks-corpo ul, .ks-corpo dl { margin-bottom: 12px; }
    .ks-corpo ul { padding-left: 18px; }
    .ks-corpo h4 { font-family: 'Montserrat', sans-serif; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--texto-suave); margin: 16px 0 8px; }
    .ks-corpo a { color: var(--cobre); font-weight: 600; overflow-wrap: anywhere; }
    .ks-corpo dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; }
    .ks-corpo dt { color: var(--texto-suave); }
    .ks-corpo dd { font-weight: 600; }
    .ks-item { display: flex; width: 100%; align-items: center; justify-content: space-between; text-align: left; background: var(--claro); border: 1px solid var(--borda); border-radius: 10px; padding: 14px 16px; cursor: pointer; font-family: 'Poppins', sans-serif; color: var(--texto); }
    .ks-item small { display: block; font-size: 12px; color: var(--texto-suave); }
    .ks-item + .ks-item { margin-top: 10px; }
    .ks-corpo .ks-alerta { margin: 16px 0 0; padding: 10px 14px; border-left: 3px solid var(--cobre); background: var(--claro); font-size: 12px; color: var(--texto-suave); }
    .ks-alerta strong { color: var(--musgo); }
    .ks-corpo .ks-secundaria { margin: 0 0 12px; }
    .ks-item b { color: var(--cobre); font-size: 22px; }
    .ks-chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .ks-chip { background: var(--claro); border: 1px solid var(--borda); border-radius: 999px; padding: 8px 16px; cursor: pointer; font-family: 'Montserrat', sans-serif; font-size: 12px; font-weight: 700; color: var(--musgo); }
    .ks-chip small { font-weight: 600; color: var(--texto-suave); }
    .ks-item:hover, .ks-chip:hover { border-color: var(--cobre); }
    .ks-filtro { margin-bottom: 14px; }
    .ks-filtro .ks-chip { padding: 6px 13px; font-size: 11px; }
    .ks-chip[aria-pressed="true"] { background: var(--musgo); border-color: var(--musgo); color: var(--branco); }
    .ks-corpo .ks-aviso { margin: 16px 0 0; font-size: 11.5px; color: var(--texto-suave); }
  `;
  document.head.appendChild(estilo);

  alvo.innerHTML = `
    <button type="button" class="ks-botao" aria-haspopup="dialog">
      <span class="ks-icone" aria-hidden="true"><img src="ka-sentinela.jpg" alt="" width="52" height="52"><i></i></span>
      <span><strong>KA Sentinela</strong>Confira os avisos que ela tem sobre os tribunais</span>
    </button>`;
  const botao = alvo.querySelector('.ks-botao');
  botao.hidden = !MANUAIS.length;

  const janela = document.createElement('dialog');
  janela.className = 'ks-janela';
  janela.setAttribute('aria-labelledby', 'ks-titulo');
  janela.innerHTML = `
    <div class="ks-topo">
      <button type="button" data-voltar aria-label="Voltar">‹</button>
      <div><small>KA Sentinela</small><h3 id="ks-titulo"></h3></div>
      <button type="button" data-fechar aria-label="Fechar">×</button>
    </div>
    <div class="ks-corpo"></div>`;
  document.body.appendChild(janela);

  const voltar = janela.querySelector('[data-voltar]');
  let caminho = ['avisos'];
  const desenhar = () => {
    const [titulo, html] = camadas[caminho[caminho.length - 1]]();
    janela.querySelector('#ks-titulo').textContent = titulo;
    janela.querySelector('.ks-corpo').innerHTML = html;
    voltar.hidden = caminho.length === 1;
    janela.scrollTop = 0;
  };

  botao.addEventListener('click', () => {
    caminho = ['avisos'];
    desenhar();
    janela.showModal();
  });
  janela.addEventListener('click', e => {
    // Clique no fundo ou no × fecha
    if (e.target === janela || e.target.closest('[data-fechar]')) return janela.close();
    if (e.target.closest('[data-voltar]')) { caminho.pop(); return desenhar(); }
    const chip = e.target.closest('[data-filtro]');
    if (chip) {
      filtro = chip.dataset.filtro;
      try { localStorage.setItem('ks-tribunal', filtro); } catch (err) { /* só não lembra */ }
      desenhar();
      return janela.querySelector(`[data-filtro="${filtro}"]`)?.focus();
    }
    const ir = e.target.closest('[data-ir]');
    if (ir) { caminho.push(ir.dataset.ir); desenhar(); }
  });

  // ---- Avisos aprovados do robô ----
  // Título e resumo vêm de sites externos: tudo é escapado antes de ir para a página.
  const escapar = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const br = iso => String(iso).slice(0, 10).split('-').reverse().join('/');
  const somarDias = (iso, n) => new Date(Date.parse(iso.slice(0, 10) + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const TRIBUNAL_DA_FONTE = { trf4: 'TRF4', tjsp: 'TJSP', tjpr: 'TJPR', stj: 'STJ', cnj: 'CNJ', tjamnotas: 'TJAM' };

  // Fontes que não são o tribunal: o aviso sai marcado.
  const SECUNDARIAS = { oabrs: 'OAB/RS', oabpa: 'OAB/PA', oabpi: 'OAB/PI', oabma: 'OAB/MA' };

  // Com data final: sai depois dela (indisponibilidade fica mais 3 dias, porque é
  // publicada depois de ocorrer). Sem data final: fica 30 dias a partir da aprovação.
  const vigente = a => {
    if (a.expira_em) return hoje <= somarDias(a.expira_em, a.tipo === 'indisponibilidade' ? 3 : 0);
    return hoje <= somarDias(a.aprovado_em || a.publicado_em || hoje, 30);
  };

  const doBanco = a => {
    const id = 'robo-' + a.id;
    const origem = SECUNDARIAS[a.fonte_id];
    const tribunal = origem || TRIBUNAL_DA_FONTE[a.fonte_id]
      || String(a.fonte_id).replace(/^tre(?=..$)/, 'tre-').replace(/^tjdf$/, 'tjdft').toUpperCase();
    const quando = a.expira_em ? `Vale até ${br(a.expira_em)}` : a.publicado_em ? `Publicado em ${br(a.publicado_em)}` : '';
    camadas[id] = () => [`${escapar(tribunal)} · aviso`, `
      ${origem ? `<p class="ks-alerta ks-secundaria"><strong>Fonte secundária: ${origem}.</strong> Esta informação não veio do tribunal. Confirme no ato oficial antes de contar o prazo.</p>` : ''}
      <p><strong>${escapar(a.titulo_claro || a.titulo)}</strong></p>
      ${a.titulo_claro ? `<p><small>Título na fonte: ${escapar(a.titulo)}</small></p>` : ''}
      ${a.resumo ? `<p>${escapar(a.resumo)}</p>` : ''}
      <dl>${a.publicado_em ? `<dt>Publicado em</dt><dd>${br(a.publicado_em)}</dd>` : ''}${a.expira_em ? `<dt>Vale até</dt><dd>${br(a.expira_em)}</dd>` : ''}</dl>
      ${a.alterado_em ? `<p class="ks-alerta"><strong>Alterado na fonte em ${br(a.alterado_em)}.</strong> Confira a versão atual.</p>` : ''}
      <p>${/^https:\/\//.test(a.url) ? link(escapar(a.url), origem ? `Ler a notícia da ${origem} ↗` : 'Abrir a fonte oficial ↗') : ''}</p>
      <p class="ks-aviso">${a.resumo ? 'Resumo feito por inteligência artificial. ' : ''}Informativo, não calcula prazos e não substitui o ato oficial.</p>`];
    return { id, tribunal: escapar(tribunal), titulo: `${escapar(tribunal)}: ${escapar(a.titulo_claro || a.titulo)}`, resumo: [origem && 'Fonte secundária', quando].filter(Boolean).join(' · ') };
  };

  window.kaSentinela = {
    // Chamado por membros.html depois de conferir a assinatura; o banco só entrega aprovados.
    async carregar(sb) {
      try {
        const { data, error } = await sb.from('sentinela_avisos')
          .select('id, fonte_id, url, titulo, titulo_claro, resumo, tipo, publicado_em, expira_em, aprovado_em, alterado_em')
          .eq('status', 'aprovado')
          .order('aprovado_em', { ascending: false })
          .limit(50);
        if (error) throw error;
        doRobo = (data || []).filter(vigente).map(doBanco);
        botao.hidden = !lista().length;
        if (janela.open && caminho.length === 1) desenhar();
      } catch (e) {
        console.warn('KA Sentinela: avisos do robô não carregados', e);
      }
    }
  };
})();
