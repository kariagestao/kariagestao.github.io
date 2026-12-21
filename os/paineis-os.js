/* ===== PAINÉIS no KARIA OS (DEV-041) =====
   Módulo "Painéis": seletor de cliente. "Vitrine" = dados fictícios (apresentações e vídeos);
   os demais vêm do Supabase (tabelas painel_*), só para a equipe KARIA. */
(function () {
'use strict';
let host = null, atual = null, painel = null;

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

async function mostrar(id) {
  atual = id;
  const bi = host.querySelector('#pn-imp'); if (bi) bi.hidden = id === '_vitrine';
  const area = host.querySelector('.pn-area');
  if (id === '_vitrine') { area.innerHTML = '<div></div>'; painel = Paineis.montar(area.firstChild, { modelo: PainelDemo.gerar(), vitrine: true, nivel: 3 }); return; }
  area.innerHTML = '<p style="padding:30px;color:#7a7368">Carregando os dados do cliente…</p>';
  try {
    const modelo = await PainelBanco.carregar(SB, id);
    if (atual !== id) return;
    area.innerHTML = '<div></div>';
    painel = Paineis.montar(area.firstChild, { modelo, vitrine: false, nivel: modelo.nivel || 3, nivelFixo: false });
  } catch (e) {
    area.innerHTML = `<p style="padding:30px;color:#a33">Não foi possível carregar este painel: ${esc(e.message)}</p>`;
  }
}

window.paineisAbrir = async function () {
  const el = document.getElementById('mod-paineis');
  if (!el) return;
  if (host) { if (painel) setTimeout(() => painel.render(), 30); return; }
  host = el;
  el.innerHTML = '<div class="pn-seletor"><label>Painel de</label><select id="pn-cli"><option value="_vitrine">Vitrine (dados fictícios)</option></select><button class="pn-btn" id="pn-imp" hidden>⬆ Importar relatório</button></div><div class="pn-area"></div>';
  const sel = el.querySelector('#pn-cli');
  const bi = el.querySelector('#pn-imp');
  bi.addEventListener('click', () => PainelImportador.abrir(SB, sel.value, () => mostrar(sel.value)));
  sel.addEventListener('change', () => mostrar(sel.value));
  try {
    const lista = await PainelBanco.clientes(SB);
    lista.forEach((c) => { const o = document.createElement('option'); o.value = c.id; o.textContent = c.nome + ' (' + c.sistema + ')'; sel.appendChild(o); });
    if (lista.length) sel.value = lista[0].id;
  } catch (e) { /* sem acesso: fica na vitrine */ }
  mostrar(sel.value);
};
})();
