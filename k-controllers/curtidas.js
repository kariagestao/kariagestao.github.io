// Curtidas nos materiais da Biblioteca.
// Uma por pessoa por material, com opção de descurtir. A página só recebe o total
// (função kc_contagem_curtidas) e as próprias curtidas: ninguém vê quem curtiu.
(function () {
  const CORACAO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';

  // O identificador é o nome do arquivo do material, sem a extensão.
  // Os publicados pelo painel já trazem o identificador no próprio link.
  function slugDoLink(link) {
    if (link.dataset.materialSlug) return link.dataset.materialSlug;
    return link.getAttribute('href').split('/').pop().split('?')[0].replace(/\.[a-z0-9]+$/i, '').toLowerCase();
  }

  async function iniciar({ sb, userId }) {
    const cards = [...document.querySelectorAll('.bib-card a[data-material-nome]')].map(link => ({
      slug: slugDoLink(link),
      nome: link.dataset.materialNome,
      acoes: link.closest('.bib-card-acoes')
    }));

    const [totais, minhas] = await Promise.all([
      sb.rpc('kc_contagem_curtidas'),
      sb.from('likes').select('material_slug').eq('member_id', userId)
    ]);
    // Sem leitura confiável, melhor não mostrar o botão do que mostrar número errado
    if (totais.error || minhas.error) {
      console.warn('Curtidas não carregadas:', totais.error || minhas.error);
      return;
    }

    const total = new Map(totais.data.map(l => [l.material_slug, Number(l.total)]));
    const curtidos = new Set(minhas.data.map(l => l.material_slug));

    cards.forEach(({ slug, nome, acoes }) => {
      if (acoes.querySelector('.bib-curtir')) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bib-curtir';
      btn.innerHTML = CORACAO + '<span></span>';
      const numero = btn.querySelector('span');

      const desenhar = () => {
        const curtido = curtidos.has(slug);
        const n = total.get(slug) || 0;
        btn.classList.toggle('curtido', curtido);
        btn.setAttribute('aria-pressed', curtido);
        btn.setAttribute('aria-label', (curtido ? 'Descurtir ' : 'Curtir ') + nome + ' (' + n + (n === 1 ? ' curtida)' : ' curtidas)'));
        btn.title = curtido ? 'Descurtir' : 'Curtir';
        numero.textContent = n;
      };

      const marcar = (curtido) => {
        if (curtido === curtidos.has(slug)) return;
        curtidos[curtido ? 'add' : 'delete'](slug);
        total.set(slug, Math.max(0, (total.get(slug) || 0) + (curtido ? 1 : -1)));
        desenhar();
      };

      let salvando = false;
      btn.addEventListener('click', async () => {
        if (salvando) return;
        salvando = true;
        const querCurtir = !curtidos.has(slug);
        acoes.querySelector('.bib-curtir-erro')?.remove();
        marcar(querCurtir);

        let erro;
        try {
          ({ error: erro } = querCurtir
            ? await sb.from('likes').insert({ member_id: userId, material_slug: slug })
            : await sb.from('likes').delete().eq('member_id', userId).eq('material_slug', slug));
        } catch (e) { erro = e; }

        // 23505: já estava curtido (outra aba ou aparelho), então o estado está certo
        if (erro && erro.code !== '23505') {
          console.error('Erro ao salvar curtida:', erro);
          marcar(!querCurtir);
          const aviso = document.createElement('span');
          aviso.className = 'bib-curtir-erro';
          aviso.setAttribute('role', 'alert');
          aviso.textContent = 'Não salvou. Tente de novo.';
          acoes.appendChild(aviso);
        }
        salvando = false;
      });

      desenhar();
      acoes.appendChild(btn);
    });
  }

  window.KCCurtidas = { iniciar };
})();
