/* ===== PAINÉIS no KARIA OS (DEV-041) =====
   • Menu "Painéis": só a vitrine (dados fictícios), para apresentações comerciais e vídeos.
   • Aba "Painéis" dentro da operação de cada cliente: paineisCliente(elemento, 'linzmeyer') monta o painel
     real do cliente a partir do Supabase (tabelas painel_* e base_processos), só para a equipe KARIA. */
(function () {
'use strict';
let hostVitrine = null, painelVitrine = null;
const clientes = {}; // id -> { host, painel, carregando }

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

window.paineisAbrir = function () {
  const el = document.getElementById('mod-paineis');
  if (!el) return;
  if (hostVitrine) { if (painelVitrine) setTimeout(() => painelVitrine.render(), 30); return; }
  hostVitrine = el;
  el.innerHTML = '<div class="pn-area"><div></div></div>';
  painelVitrine = Paineis.montar(el.querySelector('.pn-area').firstChild, { modelo: PainelDemo.gerar(), vitrine: true, nivel: 3 });
};

async function carregar(id) {
  const c = clientes[id];
  const area = c.host.querySelector('.pn-area');
  area.innerHTML = '<p style="padding:30px;color:#7a7368">Carregando os dados do cliente…</p>';
  try {
    const modelo = await PainelBanco.carregar(SB, id);
    area.innerHTML = '<div></div>';
    c.painel = Paineis.montar(area.firstChild, { modelo, vitrine: false, nivel: modelo.nivel || 3, nivelFixo: false });
  } catch (e) {
    area.innerHTML = `<p style="padding:30px;color:#a33">Não foi possível carregar este painel: ${esc(e.message)}</p>`;
  }
}

window.paineisCliente = function (el, id) {
  if (!el) return;
  let c = clientes[id];
  if (c && c.host === el) { if (c.painel) setTimeout(() => c.painel.render(), 30); return; }
  c = clientes[id] = { host: el, painel: null };
  el.innerHTML = '<div class="pn-seletor"><button class="pn-btn" data-imp>⬆ Importar agendas (PDF)</button><button class="pn-btn" data-recarregar>↻ Atualizar painel</button></div><div class="pn-area"></div>';
  el.querySelector('[data-imp]').addEventListener('click', () => PainelImportador.abrir(SB, id, () => carregar(id)));
  el.querySelector('[data-recarregar]').addEventListener('click', () => carregar(id));
  carregar(id);
};
})();
