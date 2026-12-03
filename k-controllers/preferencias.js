// Preferências de e-mail: usado em "Meu Perfil" e na página do link do e-mail.
// Uso: KCPreferencias.montar(elemento, { ler, salvar })
//   ler()            → { materiais, novidades }
//   salvar(mat, nov) → erro ou null
(function () {
  'use strict';

  const OPCOES = [
    ['materiais', 'Materiais e conteúdos novos', 'Quando sair um material, uma aula ou um conteúdo.'],
    ['novidades', 'Novidades e convites', 'Eventos, novidades da K Controllers e convites.'],
  ];

  const CSS = `
  .pref-opcao { display: flex; gap: 10px; align-items: flex-start; margin-bottom: 12px; cursor: pointer; font-size: 13px; line-height: 1.5; text-transform: none; letter-spacing: 0; font-weight: 400; color: #1a2e3f; }
  .pref-opcao input { width: 17px; height: 17px; margin-top: 2px; flex-shrink: 0; accent-color: #0D1F2D; }
  .pref-opcao strong { display: block; color: #0D1F2D; }
  .pref-opcao small { display: block; font-size: 12px; color: #4a6070; }
  .pref-nota { font-size: 11px; color: #4a6070; line-height: 1.55; margin-bottom: 12px; }
  .pref-salvar { padding: 12px 20px; background: #0D1F2D; color: #fff; border: none; border-radius: 8px; font-family: 'Montserrat', sans-serif; font-size: 12px; font-weight: 700; cursor: pointer; }
  .pref-salvar:disabled { opacity: 0.5; cursor: default; }
  .pref-msg { margin-top: 10px; font-size: 13px; font-weight: 600; color: #0D1F2D; }
  .pref-msg.erro { color: #c0392b; }`;

  const el = (tag, props = {}, ...filhos) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...filhos);
    return e;
  };

  async function montar(raiz, { ler, salvar }) {
    if (!raiz || raiz.dataset.montado) return false;
    raiz.dataset.montado = '1';
    let atual;
    try { atual = await ler(); } catch (e) { console.warn('[preferencias]', e.message); }
    if (!atual) { delete raiz.dataset.montado; return false; }
    if (!document.getElementById('pref-css')) document.head.append(el('style', { id: 'pref-css', textContent: CSS }));

    const caixas = OPCOES.map(([chave]) => el('input', { type: 'checkbox', checked: !!atual[chave] }));
    const botao = el('button', { type: 'button', className: 'pref-salvar', textContent: 'Salvar preferências' });
    const msg = el('div', { className: 'pref-msg', role: 'status' });
    caixas.forEach(c => c.addEventListener('change', () => { msg.textContent = ''; }));

    botao.onclick = async () => {
      const [mat, nov] = caixas.map(c => c.checked);
      botao.disabled = true;
      msg.className = 'pref-msg';
      msg.textContent = 'Salvando...';
      let erro;
      try { erro = await salvar(mat, nov); } catch (e) { erro = e; }
      botao.disabled = false;
      if (erro) {
        msg.className = 'pref-msg erro';
        msg.textContent = 'Não foi possível salvar. Tente novamente.';
        return;
      }
      msg.textContent = mat || nov ? 'Salvo! Você pode mudar quando quiser.'
        : 'Salvo. Você não vai receber materiais nem novidades por e-mail.';
    };

    raiz.replaceChildren(
      ...OPCOES.map(([, titulo, detalhe], i) => el('label', { className: 'pref-opcao' }, caixas[i],
        el('span', {}, el('strong', { textContent: titulo }), el('small', { textContent: detalhe })))),
      el('p', { className: 'pref-nota', textContent: 'Avisos sobre a sua conta, cobranças, acesso e mudanças nos Termos continuam chegando. Guardamos o registro das suas escolhas.' }),
      botao, msg);
    return true;
  }

  window.KCPreferencias = { montar };
})();
