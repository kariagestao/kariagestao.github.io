/* Mimo de Natal 2026 na área de membros: jornada em pop-up, histórico "Meus mimos" (botão no perfil + pop-up),
   atalho do planner e resgate. Fala só com as funções kc_mimo_* do banco (cada pessoa vê apenas o que é dela;
   o prazo é conferido no banco).
   Modo de teste: só a administradora, com ?mimo=teste (e &perfil=expert, &vale=enviado). Nada é gravado. */
(function () {
  const JORNADA = '/k-controllers/natal/jornada.html';
  const K_VISTO = 'kc_natal_2026_visto';
  const QS = new URLSearchParams(location.search);
  let sb = null, nome = '', estado = null, overlay = null, ifr = null, bolha = null, modal = null, pill = null, teste = false;

  const CSS = `
  #kc-natal{position:fixed;inset:0;z-index:99998;background:#24150c}
  #kc-natal iframe{width:100%;height:100%;border:0;display:block}
  #kc-natal-bolha{position:fixed;right:16px;bottom:calc(86px + env(safe-area-inset-bottom,0px));z-index:99997;display:none;align-items:center;gap:10px;background:transparent;border:0;cursor:pointer;padding:0}
  #kc-natal-bolha .rot{background:#fff;color:#7a4a1c;border-radius:14px;padding:8px 12px;font:600 12px/1.2 Poppins,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.25);max-width:150px;text-align:left}
  #kc-natal-bolha .bol{width:62px;height:62px;border-radius:50%;background:#B87333;color:#fff;font-size:28px;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 24px rgba(0,0,0,.4);animation:kcpulsa 1.8s ease-in-out infinite}
  #kc-natal-bolha:hover .bol{background:#E0A04A}
  @keyframes kcpulsa{0%,100%{box-shadow:0 8px 24px rgba(0,0,0,.4),0 0 0 0 rgba(224,160,74,.7)}50%{box-shadow:0 8px 24px rgba(0,0,0,.4),0 0 0 14px rgba(224,160,74,0)}}
  .mimos-abrir{position:relative;display:inline-flex;align-items:center;gap:8px;margin-top:14px;background:#F8F6F3;color:#7a4a1c;border:1.5px solid #B87333;border-radius:24px;padding:8px 18px;font:600 13px Poppins,sans-serif;cursor:pointer}
  .mimos-abrir:hover{background:#B87333;color:#fff}
  .mimos-abrir i{position:absolute;top:-3px;right:-3px;width:11px;height:11px;border-radius:50%;background:#c0392b;border:2px solid #fff}
  .mimos-planner{display:inline-flex;align-items:center;gap:10px;background:#fff;color:var(--musgo,#0d1f2d);text-decoration:none;border:1px solid var(--borda,#e3ddd5);border-radius:999px;padding:6px 20px 6px 6px;font:600 13px Poppins,sans-serif;transition:border-color .2s}
  .mimos-planner:hover{border-color:#B87333}
  .mimos-planner span{width:40px;height:40px;border-radius:50%;background:#B87333;display:flex;align-items:center;justify-content:center;font-size:20px;flex:none}
  .mimos-planner-fixo{position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:90;box-shadow:0 4px 14px rgba(0,0,0,.25)}
  .mimos-fundo{position:fixed;inset:0;z-index:1000;background:rgba(36,21,12,.55);display:flex;align-items:center;justify-content:center;padding:16px}
  .mimos-janela{background:#F8F6F3;border-radius:18px;max-width:520px;width:100%;max-height:88vh;overflow:auto;padding:22px 24px;color:#2a1608;box-shadow:0 20px 60px rgba(0,0,0,.4)}
  .mimos-topo{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
  .mimos-janela h3{font:800 20px Montserrat,sans-serif;margin:0;color:#7a4a1c}
  .mimos-sub{font:400 13px/1.5 Poppins,sans-serif;color:#6a5238;margin:4px 0 14px}
  .mimos-x{border:0;background:transparent;font-size:26px;line-height:1;cursor:pointer;color:#7a4a1c}
  .mimos-grupo{font:700 11px Montserrat,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#B87333;margin:6px 0 2px}
  .mimos-linha{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:12px 0;border-top:1px solid rgba(184,115,51,.25)}
  .mimos-selo{width:56px;height:56px;flex:none;border-radius:50%;background:radial-gradient(circle at 35% 30%,#f6d58a,#E0A04A 55%,#B87333);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#3b2112;box-shadow:0 0 0 3px #F8F6F3,0 0 0 5px #B87333;text-align:center;line-height:1.05}
  .mimos-selo small{font:700 6px Montserrat,sans-serif;letter-spacing:.2em;text-transform:uppercase}
  .mimos-selo b{font:800 9px Montserrat,sans-serif;text-transform:uppercase}
  .mimos-selo span{font:600 7px Montserrat,sans-serif}
  .mimos-ico{width:56px;height:56px;flex:none;border-radius:50%;background:#fff;border:1.5px solid rgba(184,115,51,.4);display:flex;align-items:center;justify-content:center;font-size:26px}
  .mimos-txt{flex:1;min-width:190px;font:400 14px/1.5 Poppins,sans-serif}
  .mimos-txt b{font-weight:600}
  .mimos-aviso{font:500 12px/1.4 Poppins,sans-serif;color:#7a6a58;margin-top:4px}
  .mimos-btn{border:0;border-radius:24px;padding:9px 18px;font:600 13px Poppins,sans-serif;cursor:pointer;background:#B87333;color:#fff;text-decoration:none;display:inline-block}
  .mimos-btn:hover{background:#9c5f28}
  .mimos-btn.sec{background:transparent;color:#7a4a1c;border:1.5px solid #B87333}
  .mimos-btn:disabled{opacity:.6;cursor:default}
  .mimos-codigo{font:700 15px/1 'Courier New',monospace;background:#fff;border:1px dashed #B87333;border-radius:8px;padding:8px 12px;display:inline-block;letter-spacing:.06em;user-select:all;margin-top:6px}
  .mimos-codigo.usado{opacity:.5;text-decoration:line-through}
  .mimos-acoes{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
  .mimos-ok{color:#1f8a4c;font-weight:600}
  .mimos-faixa{position:fixed;left:0;right:0;top:0;z-index:99999;background:#c0392b;color:#fff;text-align:center;font:600 12px Poppins,sans-serif;padding:4px}
  `;

  const el = (tag, props, ...filhos) => { const e = Object.assign(document.createElement(tag), props || {}); filhos.flat().forEach(f => e.append(f)); return e; };
  const dataBR = t => { try { return new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }); } catch (e) { return ''; } };
  const dataPrazo = p => { try { return new Date(p).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }); } catch (e) { return ''; } };
  const ler = async () => { const { data, error } = await sb.rpc('kc_mimo_minha'); return error ? null : data; };

  // ---------- chapéu de Papai Noel nas fotos, só no período de Natal ----------
  const FIM_CHAPEU = new Date('2027-01-07T00:00:00-03:00');   // some depois do Dia de Reis (06/01)
  function chapeu() {
    if (Date.now() >= FIM_CHAPEU.getTime()) return;
    const svg = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 80'><path d='M12 60C16 26 42 6 74 12C68 22 66 36 88 60Z' fill='#c0392b'/><path d='M12 60C16 40 28 24 44 16C36 30 36 46 40 60Z' fill='#a02a1f'/><rect x='4' y='54' width='92' height='18' rx='9' fill='#fff' stroke='#e5dfd6'/><circle cx='78' cy='13' r='9' fill='#fff' stroke='#e5dfd6'/></svg>";
    const url = 'data:image/svg+xml,' + encodeURIComponent(svg);
    document.head.append(el('style', { textContent:
      '#titulo-boas-vindas{position:relative;padding-top:16px}' +
      '#titulo-boas-vindas::before{content:"";position:absolute;left:-6px;top:-1px;width:38px;height:30px;transform:rotate(-14deg);background:url("' + url + '") center/contain no-repeat;pointer-events:none}' }));
  }

  // ---------- jornada (pop-up) ----------
  function abrirJornada() {
    fecharModal();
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
    if (!bolha) { bolha = el('button', { id: 'kc-natal-bolha', type: 'button' }, el('span', { className: 'rot', textContent: 'Toque para voltar à jornada' }), el('span', { className: 'bol', textContent: '🎁' })); bolha.setAttribute('aria-label', 'Voltar para a jornada'); bolha.onclick = voltar; document.body.append(bolha); }
    bolha.style.display = 'flex';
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
    montar();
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
    if (teste) { estado.resgatou = true; estado.planner = true; estado.vale_status = 'pedido'; estado.resgatado_em = new Date().toISOString(); montar(); return { ok: true }; }
    const { data, error } = await sb.rpc('kc_mimo_resgatar');
    const r = error ? { ok: false, motivo: 'erro' } : (data || { ok: false, motivo: 'erro' });
    if (r.ok) { const visto = estado.visto; estado = await ler() || estado; estado.visto = visto; montar(); }
    return r;
  }

  async function valeUsado() {
    if (teste) { estado.vale_status = 'usado'; estado.vale_usado_em = new Date().toISOString(); }
    else { await sb.rpc('kc_mimo_vale_usado'); estado = await ler() || estado; estado.visto = true; }
    abrirModal();
    montar();
  }

  // ---------- botão no perfil, atalho do planner e pop-up de histórico ----------
  function montar() {
    if (!estado || (estado.admin && !teste)) return;
    if (!estado.prazo && !teste) return;      // antes da liberação, nada aparece para os membros
    if (!estado.visto) return;                // enquanto a jornada não for terminada ou fechada, nada aparece
    const dono = document.getElementById('meus-mimos');
    if (dono) {
      dono.replaceChildren();
      const novo = estado.vale_status === 'enviado';
      const b = el('button', { type: 'button', className: 'mimos-abrir' }, '🎁 Meus mimos', novo ? el('i') : '');
      b.onclick = abrirModal; dono.append(b);
    }
    if (estado.resgatou && !pill) {
      pill = el('a', { className: 'mimos-planner', href: '/k-controllers/planner' }, el('span', { textContent: '📓' }), 'Meu planner');
      const topo = document.getElementById('meu-planner-topo');
      if (topo) topo.append(pill); else { pill.classList.add('mimos-planner-fixo'); document.body.append(pill); }
    }
  }

  function fecharModal() { if (modal) { modal.remove(); modal = null; } }
  function abrirModal() {
    fecharModal();
    const itens = [];
    if (estado.selo) {
      itens.push(el('div', { className: 'mimos-linha' }, el('div', { className: 'mimos-ico', textContent: '🏅' }),
        el('div', { className: 'mimos-txt', innerHTML: '<b>Selo de Membro Fundador</b><br>Por ter assinado a comunidade dentro do primeiro mês. Fica no seu perfil para sempre.' })));
    }
    if (estado.resgatou) {
      itens.push(el('div', { className: 'mimos-linha' }, el('div', { className: 'mimos-ico', textContent: '📓' }),
        el('div', { className: 'mimos-txt', innerHTML: '<b>Planner digital 2027</b><br>Calendário, metas e prazos, salvos só para você.' }),
        el('a', { className: 'mimos-btn', href: '/k-controllers/planner', textContent: 'Abrir meu planner' })));
      const v = el('div', { className: 'mimos-linha' }, el('div', { className: 'mimos-ico', textContent: '🎁' }));
      const t = el('div', { className: 'mimos-txt' });
      if (estado.vale_status === 'enviado') {
        t.innerHTML = '<b>Vale-presente de R$ 15</b><br>Seu código chegou! Use na loja do vale.';
        t.append(el('div', {}, el('span', { className: 'mimos-codigo', textContent: estado.vale_codigo })));
        const cp = el('button', { className: 'mimos-btn sec', textContent: 'Copiar código' });
        cp.onclick = async () => { try { await navigator.clipboard.writeText(estado.vale_codigo); cp.textContent = 'Copiado ✓'; } catch (e) { cp.textContent = 'Selecione e copie'; } };
        const us = el('button', { className: 'mimos-btn sec', textContent: 'Já usei meu vale' });
        us.onclick = async () => { us.disabled = true; await valeUsado(); };
        t.append(el('div', { className: 'mimos-acoes' }, cp, us));
      } else if (estado.vale_status === 'usado') {
        t.innerHTML = '<b>Vale-presente de R$ 15</b><br><span class="mimos-ok">Vale utilizado ✓</span>' + (estado.vale_usado_em ? ' em ' + dataBR(estado.vale_usado_em) : '');
        if (estado.vale_codigo) t.append(el('div', {}, el('span', { className: 'mimos-codigo usado', textContent: estado.vale_codigo })));
      } else {
        t.innerHTML = '<b>Vale-presente de R$ 15</b><br>Pedido feito' + (estado.resgatado_em ? ' em ' + dataBR(estado.resgatado_em) : '') + '. O seu código chega aqui em até 2 dias úteis.<div class="mimos-aviso">Volte aqui para pegar. Não enviamos o código por e-mail ou WhatsApp.</div>';
      }
      v.append(t); itens.push(v);
    } else if (estado.aberto || teste) {
      const b = el('button', { className: 'mimos-btn', textContent: 'Resgatar planner e vale' });
      b.onclick = async () => { b.disabled = true; b.textContent = 'Registrando…'; const r = await resgatar(); if (r.ok) abrirModal(); else { b.disabled = false; b.textContent = r.motivo === 'fora_do_prazo' ? 'O prazo terminou' : 'Tentar de novo'; } };
      itens.push(el('div', { className: 'mimos-linha' }, el('div', { className: 'mimos-ico', textContent: '🎁' }),
        el('div', { className: 'mimos-txt', innerHTML: '<b>Seu mimo de Natal</b><br>Planner digital 2027 e um vale-presente de R$ 15. Resgate até <b>' + dataPrazo(estado.prazo) + '</b>.' }), b));
    }
    if (estado.aberto || teste) {
      const rev = el('button', { className: 'mimos-btn sec', textContent: 'Rever a jornada' });
      rev.onclick = () => { try { localStorage.removeItem(K_VISTO); } catch (e) {} abrirJornada(); };
      itens.push(el('div', { className: 'mimos-linha' }, el('div', { className: 'mimos-ico', textContent: '🎄' }),
        el('div', { className: 'mimos-txt', innerHTML: '<b>Moldura de Natal</b><br>Quer gravar ou postar nos stories? Revise a jornada e crie a sua moldura, até <b>' + dataPrazo(estado.prazo) + '</b>.' }), rev));
    }
    const fechar = el('button', { className: 'mimos-x', type: 'button', textContent: '×' }); fechar.setAttribute('aria-label', 'Fechar');
    fechar.onclick = fecharModal;
    const janela = el('div', { className: 'mimos-janela' },
      el('div', { className: 'mimos-topo' }, el('h3', { textContent: 'Meus mimos' }), fechar),
      el('p', { className: 'mimos-sub', textContent: 'Os presentes que você já recebeu da comunidade.' }),
      el('div', { className: 'mimos-grupo', textContent: 'Natal 2026' }), ...itens);
    modal = el('div', { className: 'mimos-fundo' }, janela);
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true');
    modal.onclick = e => { if (e.target === modal) fecharModal(); };
    document.body.append(modal);
  }
  addEventListener('keydown', e => { if (e.key === 'Escape') fecharModal(); });

  // Quem sai sem concluir a jornada recebe um aviso. O texto do aviso ao fechar a aba é do navegador e não pode ser trocado.
  const AVISO_SAIR = 'Você ainda não concluiu a jornada para resgatar o seu mimo de Natal. Tem certeza de que deseja continuar?';
  addEventListener('beforeunload', e => { if (overlay) { e.preventDefault(); e.returnValue = AVISO_SAIR; return AVISO_SAIR; } });
  document.addEventListener('click', e => {
    const sair = e.target.closest && e.target.closest('#btn-sair');
    if (sair && overlay && !confirm(AVISO_SAIR)) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);

  async function iniciar(cfg) {
    if (sb) return;
    sb = cfg.sb; nome = cfg.nome || '';
    estado = await ler();
    if (!estado) return;
    if (estado.prazo || estado.admin) chapeu();   // junto com a liberação do mimo (a administradora vê sempre)
    if (estado.admin && QS.get('mimo') === 'teste') {
      teste = true;
      const exp = QS.get('perfil') === 'expert';
      estado = Object.assign({}, estado, { admin: false, expert: exp, selo: !exp, aberto: true, visto: false, resgatou: false, vale_status: null, vale_codigo: null,
        prazo: new Date(Date.now() + 3 * 864e5).toISOString() });
      if (QS.get('vale') === 'enviado') Object.assign(estado, { resgatou: true, vale_status: 'enviado', vale_codigo: 'TESTE-0000-0000', planner: true, resgatado_em: new Date().toISOString() });
      document.head.append(el('style', { textContent: CSS }));
      document.body.append(el('div', { className: 'mimos-faixa', textContent: 'MODO DE TESTE: nada é gravado e os membros não veem isto.' }));
      abrirJornada();
      return;
    }
    if (estado.admin) return;
    document.head.append(el('style', { textContent: CSS }));
    let visto = estado.visto;
    try { if (localStorage.getItem(K_VISTO) === '1' && !visto) { visto = true; sb.rpc('kc_mimo_marcar_visto'); } } catch (e) {}
    estado.visto = visto;
    montar();
    if (estado.aberto && !visto) abrirJornada();
  }

  window.KCMimo = { iniciar };
})();
