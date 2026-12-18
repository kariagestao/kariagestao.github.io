// "Avalie nossa comunidade": quadro do membro e tela de aprovação.
// Uso: KCAvaliacao.iniciar({ sb, onde }) — "onde" é o elemento que recebe o botão.
// O link membros?avaliar=1 abre o quadro mesmo para quem já fechou o botão.
// Todo texto vindo do banco entra por textContent (nunca como HTML).
(function () {
  'use strict';

  const LIMITE = 600;
  // guardado antes de um possível desvio para o login
  try { if (new URLSearchParams(location.search).get('avaliar') === '1') sessionStorage.setItem('kc_avaliar', '1'); } catch (e) {}
  const OPCOES = [
    ['identificada', 'Sim, com meu nome e foto', ' do perfil.'],
    ['anonima', 'Sim, sem me identificar', '.'],
    ['privada', 'Não publicar', '. Quero que só a equipe da K Controllers leia.'],
  ];
  const DIVULGACAO = { identificada: 'Com nome e foto', anonima: 'Sem identificação', privada: 'Não publicar' };

  const CSS = `
  .av-aviso { position: fixed; right: 16px; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); z-index: 90; display: flex; align-items: center; gap: 6px; }
  .av-dispensar { width: 26px; height: 26px; border-radius: 50%; background: #fff; border: 1px solid rgba(13,31,45,0.15); color: #4a6070; font-size: 15px; line-height: 1; cursor: pointer; box-shadow: 0 3px 12px rgba(13,31,45,0.12); }
  .av-botao { display: flex; align-items: center; gap: 7px; padding: 9px 15px; background: #fff; border: 1.5px solid rgba(184,115,51,0.45); border-radius: 999px; font-family: 'Montserrat', sans-serif; font-size: 11px; font-weight: 700; color: #0D1F2D; cursor: pointer; box-shadow: 0 3px 12px rgba(13,31,45,0.12); }
  .av-botao:hover { border-color: #B87333; }
  .av-botao span { color: #B87333; font-size: 13px; line-height: 1; }
  .av-fundo { position: fixed; inset: 0; z-index: 1000; background: rgba(13,31,45,0.35); display: flex; justify-content: flex-end; align-items: flex-end; padding: 16px; }
  .av-quadro { position: relative; width: 100%; max-width: 380px; max-height: 100%; overflow-y: auto; background: #fff; border-radius: 14px; padding: 22px; box-shadow: 0 12px 40px rgba(13,31,45,0.3); color: #1a2e3f; font-size: 13px; line-height: 1.55; }
  .av-quadro h2 { font-family: 'Montserrat', sans-serif; font-size: 15px; font-weight: 800; color: #0D1F2D; margin: 0 24px 12px 0; }
  .av-fechar { position: absolute; top: 12px; right: 14px; background: none; border: none; font-size: 20px; color: #8a9aa6; cursor: pointer; line-height: 1; }
  .av-estrelas { display: flex; gap: 4px; margin-bottom: 14px; }
  .av-estrelas button { background: none; border: none; padding: 0 2px; font-size: 28px; line-height: 1; color: #d5d0c8; cursor: pointer; }
  .av-estrelas button.cheia { color: #B87333; }
  .av-quadro label.av-titulo, .av-quadro legend { display: block; font-weight: 600; color: #0D1F2D; margin-bottom: 6px; }
  .av-quadro textarea { width: 100%; min-height: 96px; resize: vertical; padding: 10px 12px; border: 1.5px solid rgba(13,31,45,0.15); border-radius: 8px; font: inherit; color: inherit; }
  .av-contador, .av-nota-rodape { font-size: 11px; color: #4a6070; }
  .av-contador { text-align: right; margin-bottom: 10px; }
  .av-quadro fieldset { border: none; padding: 0; margin: 0 0 10px; }
  .av-opcao { display: flex; gap: 8px; align-items: flex-start; margin-bottom: 6px; cursor: pointer; }
  .av-opcao input { margin-top: 3px; accent-color: #0D1F2D; }
  .av-acao { width: 100%; margin-top: 12px; padding: 12px; background: #0D1F2D; color: #fff; border: none; border-radius: 8px; font-family: 'Montserrat', sans-serif; font-size: 12px; font-weight: 700; cursor: pointer; }
  .av-acao:disabled { opacity: 0.45; cursor: default; }
  .av-msg { margin-top: 10px; font-weight: 600; }
  .av-msg.erro { color: #c0392b; }
  .av-situacao { background: #F8F6F3; border-radius: 8px; padding: 8px 12px; margin-bottom: 12px; font-size: 12px; }
  .av-item { border-top: 1px solid rgba(13,31,45,0.1); padding: 12px 0; }
  .av-item strong { color: #0D1F2D; }
  .av-item .av-estrelinhas { color: #B87333; letter-spacing: 2px; }
  .av-item p { margin: 4px 0; white-space: pre-line; overflow-wrap: anywhere; }
  .av-item button { padding: 7px 14px; border-radius: 7px; border: 1.5px solid #0D1F2D; background: #0D1F2D; color: #fff; font-size: 12px; font-weight: 600; cursor: pointer; margin-top: 4px; }
  .av-item button.tirar { background: none; color: #0D1F2D; }
  @media (max-width: 600px) {
    .av-fundo { align-items: flex-end; padding: 0; }
    .av-quadro { max-width: none; max-height: 88vh; border-radius: 16px 16px 0 0; padding-bottom: calc(22px + env(safe-area-inset-bottom, 0px)); }
    .av-quadro textarea { font-size: 16px; }
  }`;

  let sb = null;
  let situacao = null;
  let botao = null;
  let aviso = null;
  let onde = null;
  let fundo = null;

  function el(tag, props = {}, ...filhos) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...filhos.filter(f => f !== null && f !== undefined && f !== false));
    return e;
  }

  const estrelas = n => '★'.repeat(n) + '☆'.repeat(5 - n);

  async function atualizar() {
    const { data, error } = await sb.rpc('kc_avaliacao_minha');
    if (error) { console.warn('[avaliacao]', error.message); return false; }
    situacao = data;
    return true;
  }

  function rotular() {
    if (!botao) return;
    const rotulo = !situacao.admin ? 'Avalie nossa comunidade'
      : situacao.pendentes ? `Avaliações (${situacao.pendentes} ${situacao.pendentes === 1 ? 'pendente' : 'pendentes'})` : 'Avaliações';
    botao.replaceChildren(el('span', { textContent: '★', ariaHidden: 'true' }), rotulo);
  }

  function removerAviso() {
    aviso?.remove();
    aviso = botao = null;
  }

  function criarAviso() {
    botao = el('button', { type: 'button', className: 'av-botao', onclick: () => (situacao.admin ? moderacao() : formulario()) });
    aviso = el('div', { className: 'av-aviso' }, botao,
      !situacao.admin && el('button', {
        type: 'button', className: 'av-dispensar', textContent: '×', ariaLabel: 'Fechar aviso de avaliação',
        onclick: async () => {
          removerAviso();
          const { error } = await sb.rpc('kc_avaliacao_fechar');
          if (error) console.warn('[avaliacao]', error.message);
        },
      }));
    rotular();
    onde.append(aviso);
  }

  function fechar() {
    if (!fundo) return;
    fundo.remove();
    fundo = null;
    document.removeEventListener('keydown', teclaEsc);
    botao?.focus();
  }

  function teclaEsc(e) { if (e.key === 'Escape') fechar(); }

  function abrirQuadro(titulo) {
    fechar();
    const quadro = el('div', { className: 'av-quadro', role: 'dialog', ariaModal: 'true', ariaLabel: titulo },
      el('button', { type: 'button', className: 'av-fechar', textContent: '×', ariaLabel: 'Fechar', onclick: fechar }),
      el('h2', { textContent: titulo }));
    fundo = el('div', { className: 'av-fundo' }, quadro);
    fundo.addEventListener('click', e => { if (e.target === fundo) fechar(); });
    document.addEventListener('keydown', teclaEsc);
    document.body.append(fundo);
    return quadro;
  }

  // ── Membro ───────────────────────────────────────────────────────────
  function formulario() {
    const quadro = abrirQuadro('Avalie nossa comunidade');
    let nota = 0;

    const botoes = [1, 2, 3, 4, 5].map(n => el('button', {
      type: 'button', textContent: '★', ariaLabel: n === 1 ? '1 estrela' : n + ' estrelas',
      onclick: () => { nota = n; pintar(); conferir(); },
    }));
    const pintar = () => botoes.forEach((b, i) => {
      b.classList.toggle('cheia', i < nota);
      b.ariaPressed = String(i + 1 === nota);
    });

    const texto = el('textarea', { id: 'av-texto', maxLength: LIMITE });
    const contador = el('div', { className: 'av-contador' });

    const radios = OPCOES.map(([valor]) => el('input', {
      type: 'radio', name: 'av-divulgacao', value: valor, onchange: () => conferir(),
    }));
    const opcoes = el('fieldset', {}, el('legend', { textContent: 'Podemos divulgar sua avaliação?' }),
      ...OPCOES.map(([, forte, resto], i) => el('label', { className: 'av-opcao' }, radios[i],
        el('span', {}, el('strong', { textContent: forte }), resto))));

    const enviar = el('button', { type: 'button', className: 'av-acao', textContent: 'Enviar avaliação' });
    const msg = el('div', { className: 'av-msg', role: 'status' });
    const escolhida = () => radios.find(r => r.checked)?.value;

    function conferir() {
      contador.textContent = texto.value.length + '/' + LIMITE;
      enviar.disabled = !(nota && texto.value.trim() && escolhida());
    }
    texto.addEventListener('input', conferir);

    enviar.onclick = async () => {
      enviar.disabled = true;
      msg.className = 'av-msg';
      msg.textContent = 'Salvando...';
      const { error } = await sb.rpc('kc_avaliacao_salvar', { p_nota: nota, p_comentario: texto.value.trim(), p_divulgacao: escolhida() });
      if (error) {
        msg.className = 'av-msg erro';
        msg.textContent = 'Não foi possível salvar. Tente novamente.';
        conferir();
        return;
      }
      removerAviso();
      const privada = escolhida() === 'privada';
      abrirQuadro('Obrigada!').append(el('p', {
        textContent: privada ? 'Recebemos sua avaliação. Só a equipe da K Controllers vai ler.'
          : 'Recebemos sua avaliação. Ela só é divulgada depois de aprovada, da forma que você escolheu.',
      }));
    };

    quadro.append(
      el('div', { className: 'av-estrelas', role: 'group', ariaLabel: 'Sua nota' }, ...botoes),
      el('label', { className: 'av-titulo', htmlFor: 'av-texto', textContent: 'Como tem sido sua experiência?' }),
      texto, contador, opcoes,
      el('div', { className: 'av-nota-rodape', textContent: 'A divulgação pode ser feita no site kariagestao.com e nas redes sociais (Instagram e LinkedIn) da KARIA Gestão e da K Controllers. Se quiser alterar ou remover, escreva para contato@kariagestao.com. Não inclua dados de clientes, processos ou do escritório.' }),
      enviar, msg);

    pintar();
    conferir();
  }

  // ── Aprovação (só a conta admin; o banco confere) ────────────────────
  async function moderacao(alerta) {
    const quadro = abrirQuadro('Avaliações recebidas');
    const corpo = el('div', { textContent: 'Carregando...' });
    quadro.append(corpo);
    const { data, error } = await sb.rpc('kc_avaliacoes_moderacao');
    if (error) { corpo.textContent = 'Não foi possível carregar as avaliações.'; return; }
    const aprovadas = data.filter(a => a.aprovada).length;
    corpo.textContent = '';
    corpo.append(el('div', {
      className: 'av-situacao',
      textContent: `${aprovadas} aprovada(s). A seção da página de vendas aparece a partir de 5.`,
    }));
    if (alerta) corpo.append(el('div', { className: 'av-msg erro', textContent: alerta }));
    if (!data.length) corpo.append(el('p', { textContent: 'Nenhuma avaliação ainda.' }));

    data.forEach(a => {
      const papel = a.papel === 'expert' || a.papel === 'expert_fundadora' ? 'Expert' : 'Membro';
      const item = el('div', { className: 'av-item' },
        el('strong', { textContent: a.nome || 'Sem nome' }), ` · ${papel}`,
        el('div', { className: 'av-estrelinhas', textContent: estrelas(a.nota) }),
        el('p', { textContent: a.comentario }),
        el('div', { className: 'av-nota-rodape', textContent: `Autorização: ${DIVULGACAO[a.divulgacao]} · ${a.divulgacao === 'privada' ? 'só leitura' : a.aprovada ? 'aprovada' : a.fora_do_ar ? 'não publicada' : 'pendente'}` }));
      if (a.divulgacao !== 'privada') {
        const decidir = (texto, aprovar, classe) => el('button', {
          type: 'button', className: classe, textContent: texto,
          onclick: async () => {
            item.querySelectorAll('button').forEach(b => { b.disabled = true; });
            const { error: erro } = await sb.rpc('kc_avaliacao_moderar', { p_id: a.id, p_aprovar: aprovar, p_atualizada_em: a.atualizada_em });
            await atualizar();
            rotular();
            moderacao(erro ? 'Essa avaliação mudou ou não pôde ser gravada. Confira a lista.' : '');
          },
        });
        if (a.aprovada) item.append(decidir('Tirar do ar', false, 'tirar'));
        else {
          item.append(decidir('Aprovar', true, ''));
          if (!a.fora_do_ar) item.append(' ', decidir('Recusar', false, 'tirar'));
        }
      }
      corpo.append(item);
    });
  }

  async function iniciar(cfg) {
    if (onde || !cfg.onde) return;
    sb = cfg.sb;
    onde = cfg.onde;
    if (!(await atualizar()) || !situacao) return;
    document.head.append(el('style', { textContent: CSS }));
    if (situacao.mostrar_botao) criarAviso();

    let peloLink = false;
    try { peloLink = sessionStorage.getItem('kc_avaliar') === '1'; sessionStorage.removeItem('kc_avaliar'); } catch (e) {}
    if (!peloLink) return;
    if (situacao.admin) moderacao();
    else if (situacao.pode_avaliar) formulario();
    else if (situacao.ja_avaliou) {
      abrirQuadro('Você já avaliou').append(el('p', { textContent: 'Obrigada! Se quiser alterar ou remover sua avaliação, escreva para contato@kariagestao.com.' }));
    }
  }

  // abre o formulario (ou o quadro) a pedido da jornada de Natal
  function abrir() {
    if (!situacao) return;
    if (situacao.admin) moderacao();
    else if (situacao.pode_avaliar) formulario();
    else if (situacao.ja_avaliou) abrirQuadro('Você já avaliou').append(el('p', { textContent: 'Obrigada! Se quiser alterar ou remover sua avaliação, escreva para contato@kariagestao.com.' }));
  }

  window.KCAvaliacao = { iniciar, abrir };
})();
