/* Mimo de Natal 2026 na área de membros: jornada em pop-up, "Meus mimos" no perfil e resgate.
   Fala só com as funções kc_mimo_* do banco (cada pessoa vê apenas o que é dela; o prazo é conferido no banco). */
(function () {
  const JORNADA = '/k-controllers/natal/jornada.html';
  const K_VISTO = 'kc_natal_2026_visto';
  let sb = null, nome = '', estado = null, overlay = null, ifr = null, bolha = null;
  // Modo de teste: só a administradora, com ?mimo=teste (e &perfil=expert para ver a versão das experts). Nada é gravado.
  const QS = new URLSearchParams(location.search);
  let teste = false;

  const CSS = `
  #kc-natal{position:fixed;inset:0;z-index:99998;background:#24150c}
  #kc-natal iframe{width:100%;height:100%;border:0;display:block}
  #kc-natal-bolha{position:fixed;right:16px;bottom:16px;z-index:99997;display:none;background:#B87333;color:#fff;border:0;border-radius:30px;padding:12px 18px;font:600 14px/1.2 Poppins,sans-serif;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.35)}
  #kc-natal-bolha:hover{background:#E0A04A}
  .mimos-card{background:#F8F6F3;border:1px solid rgba(184,115,51,.45);border-radius:16px;padding:20px 22px;margin-bottom:24px;color:#2a1608}
  .mimos-card h3{font:800 18px Montserrat,sans-serif;margin:0 0 12px;color:#7a4a1c}
  .mimos-linha{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:12px 0;border-top:1px solid rgba(184,115,51,.25)}
  .mimos-linha:first-of-type{border-top:0}
  .mimos-selo{width:64px;height:64px;flex:none;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f6d58a,#E0A04A 55%,#B87333);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#3b2112;box-shadow:0 0 0 3px #F8F6F3,0 0 0 5px #B87333;text-align:center;line-height:1.05}
  .mimos-selo small{font:700 7px Montserrat,sans-serif;letter-spacing:.25em;text-transform:uppercase}
  .mimos-selo b{font:800 10px Montserrat,sans-serif;text-transform:uppercase}
  .mimos-selo span{font:600 8px Montserrat,sans-serif}
  .mimos-txt{flex:1;min-width:200px;font:400 14px/1.5 Poppins,sans-serif}
  .mimos-txt b{font-weight:600}
  .mimos-btn{border:0;border-radius:24px;padding:10px 20px;font:600 14px Poppins,sans-serif;cursor:pointer;background:#B87333;color:#fff;text-decoration:none;display:inline-block}
  .mimos-btn:hover{background:#9c5f28}
  .mimos-btn.sec{background:transparent;color:#7a4a1c;border:1.5px solid #B87333}
  .mimos-btn:disabled{opacity:.6;cursor:default}
  .mimos-codigo{font:700 16px/1 'Courier New',monospace;background:#fff;border:1px dashed #B87333;border-radius:8px;padding:8px 12px;display:inline-block;letter-spacing:.06em;user-select:all}
  .mimos-aviso{font:500 12px/1.4 Poppins,sans-serif;color:#7a6a58;margin-top:4px}
  `;

  const el = (tag, props, ...filhos) => { const e = Object.assign(document.createElement(tag), props || {}); filhos.flat().forEach(f => e.append(f)); return e; };
  const dataPrazo = p => { try { return new Date(p).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }); } catch (e) { return ''; } };

  async function ler() {
    const { data, error } = await sb.rpc('kc_mimo_minha');
    return error ? null : data;
  }

  // ---------- jornada (pop-up) ----------
  function abrirJornada() {
    if (overlay) { overlay.style.display = 'block'; return; }
    const q = new URLSearchParams({ embed: '1', nome: (nome || '').trim().split(/\s+/)[0] || 'Controller' });
    if (estado && estado.expert) q.set('perfil', 'expert');
    if (teste) q.set('teste', '1');
    ifr = el('iframe', { src: JORNADA + '?' + q, title: 'Mimo de Natal da K Controllers' });
    ifr.setAttribute('allow', 'autoplay; camera');
    overlay = el('div', { id: 'kc-natal' }, ifr);
    overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true');
    document.body.append(overlay);
  }
  const paraJornada = msg => { try { ifr.contentWindow.postMessage(Object.assign({ kc: 'natal-resp' }, msg), location.origin); } catch (e) {} };

  function minimizar(acao) {
    overlay.style.display = 'none';
    paraJornada({ acao: 'pausar' });
    if (!bolha) { bolha = el('button', { id: 'kc-natal-bolha', textContent: 'Voltar para a jornada 🎁' }); bolha.onclick = voltar; document.body.append(bolha); }
    bolha.style.display = 'block';
    if (acao === 'perfil') { const t = document.querySelector('.tab[data-painel="perfil"]'); if (t) t.click(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (acao === 'avaliar') { window.KCAvaliacao && window.KCAvaliacao.abrir && window.KCAvaliacao.abrir(); }
  }
  function voltar() { bolha.style.display = 'none'; overlay.style.display = 'block'; paraJornada({ acao: 'retomar' }); }

  async function concluir() {
    if (!teste) try { localStorage.setItem(K_VISTO, '1'); } catch (e) {}
    if (overlay) { overlay.remove(); overlay = null; ifr = null; }
    if (bolha) bolha.style.display = 'none';
    if (!teste) { try { await sb.rpc('kc_mimo_marcar_visto'); } catch (e) {} estado = await ler() || estado; }
    estado.visto = true;
    cartao();
  }

  addEventListener('message', async e => {
    if (e.origin !== location.origin || !ifr || e.source !== ifr.contentWindow) return;
    const d = e.data || {}; if (d.kc !== 'natal') return;
    if (d.acao === 'perfil' || d.acao === 'avaliar') minimizar(d.acao);
    else if (d.acao === 'resgatar') { const r = await resgatar(); paraJornada({ acao: 'resgatar', ok: r.ok, motivo: r.motivo }); }
    else if (d.acao === 'concluir') concluir();
  });

  async function resgatar() {
    if (estado.resgatou) return { ok: true };   // ao rever a jornada depois de resgatar
    if (teste) { estado.resgatou = true; cartao(); return { ok: true }; }   // teste: simula, não grava
    const { data, error } = await sb.rpc('kc_mimo_resgatar');
    const r = error ? { ok: false, motivo: 'erro' } : (data || { ok: false, motivo: 'erro' });
    if (r.ok) { estado = await ler() || estado; cartao(); }
    return r;
  }

  // ---------- "Meus mimos" no Meu Perfil ----------
  function cartao() {
    const dono = document.getElementById('meus-mimos');
    if (!dono || !estado || (estado.admin && !teste)) return;
    if (!estado.prazo && !teste) return;   // antes da liberação, nada aparece para os membros
    if (!estado.visto) return;             // enquanto a jornada não for terminada ou fechada, o cartão não aparece
    dono.replaceChildren();
    const linhas = [];
    if (estado.selo) {
      linhas.push(el('div', { className: 'mimos-linha' },
        el('div', { className: 'mimos-selo', innerHTML: '<small>Membro</small><b>Fundador</b><span>2026</span>' }),
        el('div', { className: 'mimos-txt', innerHTML: '<b>Selo de Membro Fundador 2026</b><br>É seu por ter assinado a comunidade dentro do primeiro mês. Fica no seu perfil para sempre.' })));
    }
    if (estado.resgatou) {
      linhas.push(el('div', { className: 'mimos-linha' },
        el('div', { className: 'mimos-txt', innerHTML: '<b>📓 Planner digital 2027</b><br>Calendário, metas e prazos, salvos só para você.' }),
        el('a', { className: 'mimos-btn', href: '/k-controllers/planner', textContent: 'Abrir meu planner' })));
      const v = el('div', { className: 'mimos-linha' });
      if (estado.vale_status === 'enviado' && estado.vale_codigo) {
        const cod = el('span', { className: 'mimos-codigo', textContent: estado.vale_codigo });
        const cp = el('button', { className: 'mimos-btn sec', textContent: 'Copiar código' });
        cp.onclick = async () => { try { await navigator.clipboard.writeText(estado.vale_codigo); cp.textContent = 'Copiado ✓'; } catch (e) { cp.textContent = 'Selecione e copie'; } };
        v.append(el('div', { className: 'mimos-txt', innerHTML: '<b>🎁 Seu vale-presente chegou!</b><br>Use este código na loja do vale.' }), cod, cp);
      } else {
        v.append(el('div', { className: 'mimos-txt', innerHTML: '<b>🎁 Vale-presente</b><br>Pedido registrado. O seu código aparece aqui em até 2 dias úteis.<div class="mimos-aviso">Volte aqui para pegar. Não enviamos o código por e-mail ou WhatsApp.</div>' }));
      }
      linhas.push(v);
      if (estado.aberto) {
        const rev = el('button', { className: 'mimos-btn sec', textContent: 'Rever a jornada' });
        rev.onclick = () => { try { localStorage.removeItem(K_VISTO); } catch (e) {} abrirJornada(); };
        linhas.push(el('div', { className: 'mimos-linha' },
          el('div', { className: 'mimos-txt', innerHTML: '<b>🎄 Moldura de Natal</b><br>Quer gravar ou postar nos stories? Revise a jornada e crie sua moldura. Disponível até <b>' + dataPrazo(estado.prazo) + '</b>.' }), rev));
      }
    } else if (estado.aberto) {
      const b = el('button', { className: 'mimos-btn', textContent: 'Resgatar planner e vale' });
      b.onclick = async () => { b.disabled = true; b.textContent = 'Registrando…'; const r = await resgatar(); if (!r.ok) { b.disabled = false; b.textContent = r.motivo === 'fora_do_prazo' ? 'O prazo terminou' : 'Tentar de novo'; } };
      const rever = el('button', { className: 'mimos-btn sec', textContent: 'Rever a jornada' });
      rever.onclick = () => { try { localStorage.removeItem(K_VISTO); } catch (e) {} abrirJornada(); };
      linhas.push(el('div', { className: 'mimos-linha' },
        el('div', { className: 'mimos-txt', innerHTML: '<b>🎁 Seu mimo de Natal</b><br>Planner digital 2027 e um vale-presente. Resgate até <b>' + dataPrazo(estado.prazo) + '</b>.' }), b, rever));
    }
    if (!linhas.length) return;
    dono.append(el('div', { className: 'mimos-card' }, el('h3', { textContent: 'Meus mimos' }), ...linhas));
  }

  async function iniciar(cfg) {
    if (sb) return;
    sb = cfg.sb; nome = cfg.nome || '';
    estado = await ler();
    if (!estado) return;
    if (estado.admin && QS.get('mimo') === 'teste') {
      teste = true;
      const exp = QS.get('perfil') === 'expert';
      estado = Object.assign({}, estado, { admin: false, expert: exp, selo: !exp, aberto: true, visto: false, resgatou: false, vale_status: null, vale_codigo: null,
        prazo: new Date(Date.now() + 3 * 864e5).toISOString() });
      if (QS.get('vale') === 'enviado') Object.assign(estado, { resgatou: true, vale_status: 'enviado', vale_codigo: 'TESTE-0000-0000', planner: true });   // ver o cartão com o código
      document.head.append(el('style', { textContent: CSS }));
      cartao();
      const aviso = el('div', { textContent: 'MODO DE TESTE: nada é gravado e os membros não veem isto.' });
      aviso.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;background:#c0392b;color:#fff;text-align:center;font:600 12px Poppins,sans-serif;padding:4px';
      document.body.append(aviso);
      abrirJornada();
      return;
    }
    if (estado.admin) return;
    document.head.append(el('style', { textContent: CSS }));
    cartao();
    let visto = estado.visto;
    try { if (localStorage.getItem(K_VISTO) === '1' && !visto) { visto = true; sb.rpc('kc_mimo_marcar_visto'); } } catch (e) {}
    if (estado.aberto && !visto) abrirJornada();
  }

  window.KCMimo = { iniciar };
})();
