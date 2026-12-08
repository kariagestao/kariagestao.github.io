/* Consentimento de cookies da KARIA: único lugar que liga o Google Analytics.
   O Analytics só é carregado depois de "Aceitar todos".
   Ao mudar este arquivo, suba o ?v= nas páginas que o chamam (cache do Cloudflare). */
(function () {
  var ID = 'G-YE6CYRG627';
  var CHAVE = 'karia_cookies';
  var escolha = null;
  var carregado = false;

  window.dataLayer = window.dataLayer || [];
  // Sem consentimento, os eventos das páginas são descartados (não ficam em fila).
  window.gtag = function () {
    if (permitido()) window.dataLayer.push(arguments);
  };

  function permitido() {
    // 'accepted' é o valor que a página de mentoria gravava antes.
    return escolha === 'all' || escolha === 'accepted';
  }

  function ler() {
    try { escolha = localStorage.getItem(CHAVE); } catch (e) { /* navegador sem armazenamento */ }
  }

  function apagarCookies() {
    var partes = location.hostname.split('.');
    var dominios = [''];
    for (var i = 0; i < partes.length - 1; i++) dominios.push('.' + partes.slice(i).join('.'));
    document.cookie.split(';').forEach(function (c) {
      var nome = c.split('=')[0].trim();
      if (!/^(_ga|_gid|_gat)/.test(nome)) return;
      dominios.forEach(function (d) {
        document.cookie = nome + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : '');
      });
    });
  }

  function aplicar() {
    window['ga-disable-' + ID] = !permitido();
    if (!permitido()) { apagarCookies(); return; }
    if (carregado) return;
    carregado = true;
    window.gtag('js', new Date());
    window.gtag('config', ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }

  function fechar() {
    var a = document.getElementById('karia-cookies');
    if (a) a.remove();
  }

  function escolher(valor) {
    escolha = valor;
    try { localStorage.setItem(CHAVE, valor); } catch (e) { /* vale só nesta página */ }
    aplicar();
    fechar();
  }

  function abrir() {
    // Dentro de um quadro (iframe) o aviso fica só na página de fora.
    if (window.top !== window.self || document.getElementById('karia-cookies')) return;
    var a = document.createElement('div');
    a.id = 'karia-cookies';
    a.setAttribute('role', 'dialog');
    a.setAttribute('aria-label', 'Aviso de cookies');
    a.innerHTML =
      '<style>' +
      '#karia-cookies{position:fixed;bottom:0;left:0;right:0;z-index:2147483647;background:#0D1F2D;border-top:1px solid rgba(184,115,51,.35);padding:1rem 1.25rem;box-shadow:0 -4px 24px rgba(0,0,0,.35);font-family:Poppins,Arial,sans-serif;text-align:left}' +
      '#karia-cookies .kc-in{max-width:1100px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:1rem 1.5rem;flex-wrap:wrap}' +
      '#karia-cookies p{margin:0;padding:0;flex:1;min-width:230px;font:400 .83rem/1.6 Poppins,Arial,sans-serif;color:#C8D4DC}' +
      '#karia-cookies a{color:#D08A48;text-decoration:underline}' +
      '#karia-cookies .kc-botoes{display:flex;gap:.75rem;flex-wrap:wrap}' +
      '#karia-cookies button{margin:0;width:auto;font:500 .82rem Poppins,Arial,sans-serif;letter-spacing:0;text-transform:none;padding:.6rem 1.15rem;border-radius:4px;cursor:pointer;background:transparent;color:#F8F6F3;border:1px solid rgba(200,212,220,.45)}' +
      '#karia-cookies button.kc-sim{background:#B87333;border-color:#B87333;color:#fff}' +
      '@media print{#karia-cookies{display:none}}' +
      '</style>' +
      '<div class="kc-in">' +
      '<p>Usamos cookies essenciais para o site funcionar. Com a sua autorização, usamos também o Google Analytics para medir as visitas. ' +
      '<a href="/politica-de-privacidade.html">Política de Privacidade</a></p>' +
      '<div class="kc-botoes">' +
      '<button type="button" data-v="essential">Apenas essenciais</button>' +
      '<button type="button" class="kc-sim" data-v="all">Aceitar todos</button>' +
      '</div></div>';
    a.addEventListener('click', function (e) {
      var v = e.target.getAttribute('data-v');
      if (v) escolher(v);
    });
    document.body.appendChild(a);
  }

  window.cookiePreferencias = abrir;

  ler();
  aplicar();

  // Escolha feita em outra aba vale também nesta.
  window.addEventListener('storage', function (e) {
    if (e.key !== CHAVE) return;
    ler();
    aplicar();
    if (escolha) fechar();
  });

  /* Além das visitas, medimos contatos e leitura do blog. Sem "Aceitar todos", nada é enviado. */
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a,[data-cal-link]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (a.hasAttribute('data-cal-link') || /\/\/(www\.)?cal\.com\//.test(href)) window.gtag('event', 'contato_agendar');
    else if (/wa\.me\/|api\.whatsapp\.com/.test(href)) window.gtag('event', 'contato_whatsapp');
    else if (/\.(pdf|docx|xlsx|pptx)($|\?)/i.test(href)) window.gtag('event', 'baixar_material', { arquivo: href.split('?')[0].split('/').pop() });
    if (a.closest('.article-cta')) window.gtag('event', 'artigo_cta');
  }, true);

  // Artigo lido: chegou ao fim do texto depois de pelo menos 30 segundos na página.
  function leitura() {
    var corpo = document.querySelector('.article-body');
    if (!corpo || location.pathname.indexOf('/blog/') !== 0) return;
    var inicio = Date.now();
    var relogio = setInterval(ver, 5000);
    window.addEventListener('scroll', ver, { passive: true });
    function ver() {
      if (Date.now() - inicio < 30000 || corpo.getBoundingClientRect().bottom > window.innerHeight * 1.2) return;
      clearInterval(relogio);
      window.removeEventListener('scroll', ver);
      window.gtag('event', 'artigo_lido');
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', leitura);
  else leitura();

  function iniciar() { if (!escolha) abrir(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
