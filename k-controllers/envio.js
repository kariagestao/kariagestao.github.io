// Envio do e-mail de novidades (aparece só para a conta admin; o servidor confere de novo).
// Uso: KCEnvio.montar(elemento, { sb, workerUrl })
(function () {
  'use strict';

  const CSS = `
  .env-btn { padding: 11px 18px; border-radius: 8px; border: 1.5px solid #0D1F2D; background: #0D1F2D; color: #fff; font-family: 'Montserrat', sans-serif; font-size: 12px; font-weight: 700; cursor: pointer; margin: 0 8px 8px 0; }
  .env-btn.claro { background: none; color: #0D1F2D; }
  .env-btn:disabled { opacity: 0.45; cursor: default; }
  .env-lista { margin: 6px 0 14px; font-size: 12px; line-height: 1.5; }
  .env-linha { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-bottom: 1px solid rgba(13,31,45,0.08); }
  .env-linha span:last-child { color: #4a6070; text-align: right; }
  .env-msg { font-size: 13px; font-weight: 600; margin: 6px 0; }
  .env-msg.erro { color: #c0392b; }`;

  const el = (tag, props = {}, ...filhos) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...filhos);
    return e;
  };

  function montar(raiz, { sb, workerUrl }) {
    if (!raiz || raiz.dataset.montado) return;
    raiz.dataset.montado = '1';
    document.head.append(el('style', { textContent: CSS }));

    const corpo = el('div');
    const msg = el('div', { className: 'env-msg', role: 'status' });
    const avisar = (texto, erro) => { msg.className = erro ? 'env-msg erro' : 'env-msg'; msg.textContent = texto; };

    async function chamar(pedido) {
      const { data: { session } } = await sb.auth.getSession();
      const res = await fetch(workerUrl + '/campanha-novidades', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session?.access_token },
        body: JSON.stringify(pedido),
      });
      const dados = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(dados.error || 'Não foi possível concluir.');
      return dados;
    }

    // Trava o botão enquanto a ação roda e mostra o erro
    const botao = (texto, acao, classe = 'env-btn') => {
      const b = el('button', { type: 'button', className: classe, textContent: texto });
      b.onclick = async () => {
        b.disabled = true;
        avisar('Aguarde...');
        try { await acao(); }
        catch (e) { avisar(e.message, true); }
        b.disabled = false;
      };
      return b;
    };

    async function mostrarLista() {
      const { pessoas } = await chamar({ acao: 'lista' });
      const pendentes = pessoas.filter(p => !p.enviado_em).length;
      const linhas = pessoas.map(p => el('div', { className: 'env-linha' },
        el('span', { textContent: p.nome }),
        el('span', { textContent: [p.situacao, p.pagante && 'pagante',
          p.enviado_em && 'enviado em ' + new Date(p.enviado_em).toLocaleDateString('pt-BR')].filter(Boolean).join(' · ') })));
      const enviar = botao(pendentes ? `Enviar para ${pendentes} ${pendentes === 1 ? 'pessoa' : 'pessoas'}` : 'Todos já receberam', async () => {
        if (!confirm(`Enviar o e-mail agora para ${pendentes} ${pendentes === 1 ? 'pessoa' : 'pessoas'}? Não dá para desfazer.`)) { avisar(''); return; }
        const r = await chamar({ acao: 'enviar', total: pendentes });
        await mostrarLista();
        avisar(`E-mail enviado para ${r.enviados} ${r.enviados === 1 ? 'pessoa' : 'pessoas'}.`);
      });
      corpo.replaceChildren(el('div', { className: 'env-lista' }, ...linhas), enviar);
      if (!pendentes) enviar.replaceWith(el('p', { className: 'env-msg', textContent: 'Todos já receberam.' }));
      avisar('');
    }

    raiz.replaceChildren(
      el('div', { className: 'perfil-secao-titulo', textContent: 'E-mail de novidades (só você vê)' }),
      el('p', { className: 'perfil-secao-desc', textContent: 'Mande um teste para você, confira a lista e só depois envie.' }),
      botao('Enviar teste para mim', async () => { await chamar({ acao: 'teste' }); avisar('Teste enviado para o seu e-mail.'); }, 'env-btn claro'),
      botao('Ver quem vai receber', mostrarLista),
      corpo, msg);
    raiz.style.display = '';
  }

  window.KCEnvio = { montar };
})();
