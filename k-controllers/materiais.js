// Materiais publicados pelo painel do KARIA OS (DEV-019). Os antigos continuam escritos na página.
// A função kc_biblioteca devolve o que já saiu e o que sai nos próximos 7 dias ("Em breve").
(function () {
  const TIPOS = { guias: 'Guia', aulas: 'Slides de Aula', checklists: 'Checklist', modelos: 'Modelo', roteiros: 'Roteiro', ebooks: 'Ebook', artigos: 'Artigo' };
  const ICONE = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
  const SETA = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>';

  // A etiqueta "Novo" vale por 15 dias a partir da publicação
  const DIAS_NOVO = 15;
  const aindaNovo = desde => Date.now() - new Date(desde).getTime() < DIAS_NOVO * 86400000;
  const ESTILO_NOVO = 'display:inline-block;margin-left:7px;background:#B87333;color:#fff;font-size:9px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:2px 7px;border-radius:20px;vertical-align:middle;font-family:Montserrat,sans-serif;';

  // Etiquetas escritas na própria página (aulas): somem sozinhas pela data
  const vencidas = () => document.querySelectorAll('[data-novo-desde]').forEach(e => {
    if (!aindaNovo(e.dataset.novoDesde + 'T09:00:00-03:00')) e.remove();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', vencidas);
  else vencidas();

  const criar = (tag, classe, texto) => {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto) e.textContent = texto;
    return e;
  };

  function cartao(m) {
    const card = criar('div', 'bib-card');
    const tipo = criar('span', 'bib-card-tipo');
    tipo.innerHTML = ICONE;
    tipo.append(' ' + TIPOS[m.category]);
    const acoes = criar('div', 'bib-card-acoes');
    const titulo = criar('h4', '', m.title);
    if (m.disponivel && aindaNovo(m.publish_at)) {
      const novo = criar('span', '', 'Novo');
      novo.style.cssText = ESTILO_NOVO;
      titulo.append(' ', novo);
    }
    card.append(tipo, titulo, criar('p', '', [m.description, m.author && 'Por ' + m.author].filter(Boolean).join(' · ')), acoes);

    if (!m.disponivel) {
      card.style.cssText = 'opacity:.5;pointer-events:none;';
      // A data só aparece enquanto não passou, para não anunciar um dia vencido
      const sai = new Date(m.publish_at);
      const data = sai > new Date() ? ' · ' + sai.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }) : '';
      acoes.append(criar('span', 'bib-badge-em-breve', 'Em breve' + data));
      return card;
    }
    const link = criar('a', 'bib-btn-ver', m.file_type === 'html' ? 'Acessar ' : 'Baixar (.' + m.file_type + ') ');
    link.href = '/k-controllers/material?m=' + m.slug;
    link.dataset.materialNome = m.title;
    link.dataset.materialTipo = TIPOS[m.category];
    link.dataset.materialSlug = m.slug;
    link.insertAdjacentHTML('beforeend', SETA);
    acoes.append(link);
    return card;
  }

  async function iniciar({ sb }) {
    const { data, error } = await sb.rpc('kc_biblioteca');
    if (error || !Array.isArray(data)) {
      if (error) console.warn('Materiais novos não carregados:', error);
      return;
    }
    data.forEach(m => {
      const grade = document.querySelector('#bib-' + m.category + ' .bib-grid');
      if (grade && TIPOS[m.category]) grade.append(cartao(m));
    });
  }

  window.KCMateriais = { iniciar };
})();
