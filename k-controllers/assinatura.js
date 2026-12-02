// Aba "Minha assinatura" da área de membros.
// Uso: KCAssinatura.iniciar({ sb, workerUrl })
(function () {
  'use strict';

  const WHATSAPP = 'https://wa.me/555133765996';
  const FORMAS = { PIX: 'PIX', CREDIT_CARD: 'Cartão de crédito', ESCOLHER: 'Você escolhe a cada cobrança' };
  const SITUACOES = { active: 'Em dia', overdue: 'Pagamento pendente', cancelled: 'Cancelada', pending: 'Pendente' };

  let cfg = null;

  const data = iso => iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—';
  const reais = v => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
  const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

  function el(tag, props = {}, ...filhos) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...filhos.filter(Boolean));
    return e;
  }

  const botao = (texto, aoClicar, classe = 'ass-btn') =>
    el('button', { type: 'button', className: classe, textContent: texto, onclick: aoClicar });

  const linha = (rotulo, valor) =>
    el('div', { className: 'ass-linha' }, el('span', { textContent: rotulo }), el('strong', { textContent: valor }));

  async function chamar(rota, corpo) {
    const { data: { session } } = await cfg.sb.auth.getSession();
    if (!session) throw new Error('Sessão expirada. Faça login novamente.');
    const res = await fetch(cfg.workerUrl + rota, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.access_token },
      body: JSON.stringify(corpo || {}),
    });
    const dados = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(dados.error || 'Não foi possível concluir.'), { codigo: dados.code });
    return dados;
  }

  function caixaPagamento(cobranca, forma) {
    const caixa = el('div', { className: 'ass-caixa' });
    caixa.append(el('h4', { textContent: `Mensalidade de ${reais(cobranca.valor)} — vencimento ${data(cobranca.vencimento)}` }));

    if (cobranca.pix && forma !== 'CREDIT_CARD') {
      const copia = el('input', { type: 'text', readOnly: true, value: cobranca.pix.copiaECola, className: 'ass-pix-codigo' });
      const copiar = botao('Copiar código PIX', async () => {
        try { await navigator.clipboard.writeText(copia.value); copiar.textContent = 'Copiado!'; }
        catch { copia.select(); }
      });
      caixa.append(
        el('img', { src: 'data:image/png;base64,' + cobranca.pix.imagem, alt: 'QR Code PIX', className: 'ass-pix-qr' }),
        copia, copiar,
        el('p', { textContent: 'A confirmação é automática e pode levar alguns minutos.' }),
      );
    }
    if (cobranca.link) {
      caixa.append(el('a', {
        href: cobranca.link, target: '_blank', rel: 'noopener', className: 'ass-btn',
        textContent: forma === 'CREDIT_CARD' ? 'Pagar com cartão na página segura' : 'Abrir página de pagamento',
      }));
    }
    return caixa;
  }

  // Executa uma ação travando os botões da área e mostrando o erro nela mesma
  async function executar(area, acao) {
    const botoes = area.querySelectorAll('button');
    const msg = area.querySelector('.ass-msg');
    botoes.forEach(b => b.disabled = true);
    msg.textContent = 'Aguarde...';
    try {
      await acao();
    } catch (err) {
      if (err.codigo === 'assinar') { location.href = '/k-controllers/assinar'; return; }
      msg.textContent = err.message;
      botoes.forEach(b => b.disabled = false);
    }
  }

  function escolhaDeRetorno(raiz) {
    const area = el('div', { className: 'ass-caixa' });
    const voltar = forma => executar(area, async () => {
      const r = await chamar('/renovar', { forma });
      area.replaceChildren(
        el('p', { textContent: 'Pronto! O seu acesso volta assim que o pagamento for confirmado.' }),
        r.cobranca ? caixaPagamento(r.cobranca, r.forma)
          : el('p', { textContent: 'A cobrança está sendo gerada. Atualize a página em alguns instantes.' }),
      );
    });
    area.append(
      el('h4', { textContent: 'Voltar para a K Controllers' }),
      el('p', { textContent: 'A assinatura é de R$ 49,90 por mês. Escolha como pagar:' }),
      el('div', { className: 'ass-acoes' }, botao('Pagar com PIX', () => voltar('PIX')), botao('Pagar com cartão', () => voltar('CREDIT_CARD'))),
      el('p', { className: 'ass-msg' }),
    );
    raiz.append(area);
  }

  function trocaDeForma(raiz, formaAtual) {
    const area = el('div', { className: 'ass-caixa' });
    const trocar = forma => executar(area, async () => {
      const r = await chamar('/trocar-pagamento', { forma });
      await mostrar(`Forma de pagamento alterada para ${FORMAS[r.forma]}.`);
    });
    area.append(el('h4', { textContent: 'Trocar forma de pagamento' }));
    const acoes = el('div', { className: 'ass-acoes' });
    if (formaAtual !== 'PIX') acoes.append(botao('Passar para PIX', () => trocar('PIX')));
    if (formaAtual !== 'CREDIT_CARD') acoes.append(botao('Passar para cartão', () => trocar('CREDIT_CARD')));
    area.append(
      acoes,
      el('p', { textContent: 'A troca vale também para a mensalidade em aberto e o valor não muda. ' + (formaAtual === 'CREDIT_CARD'
        ? 'Ao passar para PIX, o cartão deixa de ficar salvo.'
        : 'No cartão, o débito automático começa depois que você pagar uma mensalidade com ele, na página segura.') }),
      el('p', { className: 'ass-msg' }),
    );
    raiz.append(area);
  }

  function desenhar(raiz, d, aviso) {
    raiz.replaceChildren();
    if (aviso) raiz.append(el('p', { className: 'ass-aviso', textContent: aviso }));

    if (d.cortesia) {
      raiz.append(el('div', { className: 'ass-caixa' },
        el('h4', { textContent: 'Acesso cortesia' }),
        el('p', { textContent: 'O seu acesso é um presente: não há cobranças.' })));
      return;
    }

    const resumo = el('div', { className: 'ass-caixa' }, linha('Situação', SITUACOES[d.situacao] || d.situacao));

    if (d.situacao === 'cancelled') {
      // Com o acesso já encerrado, a própria tela avisa: aqui fica só a renovação
      if (d.acesso_ate && d.acesso_ate >= hoje()) {
        resumo.append(linha('Acesso até', data(d.acesso_ate)));
        raiz.append(resumo);
      }
      escolhaDeRetorno(raiz);
      return;
    }
    raiz.append(resumo);

    const a = d.assinatura;
    if (!a) {
      resumo.append(el('p', { textContent: 'Não encontramos os dados da cobrança. Fale com a gente pelo WhatsApp.' }),
        el('a', { href: WHATSAPP, target: '_blank', rel: 'noopener', className: 'ass-btn', textContent: 'Falar no WhatsApp' }));
      return;
    }

    resumo.append(
      linha('Valor', reais(a.valor) + ' por mês'),
      linha('Forma de pagamento', FORMAS[a.forma]),
      linha('Próximo vencimento', data(a.proximo_vencimento)),
    );
    if (d.situacao === 'overdue') resumo.append(linha('Regularize até', data(d.prazo_regularizacao)));

    const c = a.cobranca;
    const pendente = c && (c.vencida || d.situacao === 'overdue' || c.vencimento <= hoje());
    if (a.forma !== 'CREDIT_CARD') {
      if (c) raiz.append(caixaPagamento(c, a.forma));
    } else if (!a.cartao_salvo) {
      // Sem cartão salvo nada é debitado: é preciso pagar uma mensalidade com ele
      raiz.append(el('p', { className: 'ass-aviso', textContent: c
        ? 'Falta cadastrar o cartão: pague a mensalidade abaixo com ele. A partir daí o débito é automático.'
        : 'Falta cadastrar o cartão: quando a próxima mensalidade for gerada, pague-a com ele aqui.' }));
      if (c) raiz.append(caixaPagamento(c, a.forma));
    } else if (pendente) {
      raiz.append(caixaPagamento(c, a.forma));
    } else {
      raiz.append(el('div', { className: 'ass-caixa' },
        el('p', { textContent: 'O seu cartão está cadastrado: a mensalidade é debitada automaticamente no vencimento.' })));
    }
    trocaDeForma(raiz, a.forma);
  }

  async function mostrar(aviso) {
    const raiz = document.getElementById('ass-conteudo');
    raiz.replaceChildren(el('p', { textContent: 'Carregando a sua assinatura...' }));
    try {
      const d = await chamar('/minha-assinatura');
      desenhar(raiz, d, aviso);
      // Cancelar só faz sentido para quem tem assinatura em andamento
      document.getElementById('zona-cancelamento').style.display =
        !d.cortesia && ['active', 'overdue'].includes(d.situacao) ? 'block' : 'none';
    } catch (err) {
      raiz.replaceChildren(el('p', { textContent: err.message }), botao('Tentar de novo', () => mostrar()));
    }
  }

  window.KCAssinatura = {
    iniciar(opcoes) {
      cfg = opcoes;
      document.querySelector('.tab[data-painel="assinatura"]').addEventListener('click', () => mostrar());
    },
    mostrar,
  };
})();
