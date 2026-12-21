/* Faixa de aviso do recesso de fim de ano (atendimento externo).
   Aparece sozinha a partir de INICIO_AVISO e sai sozinha depois de FIM_RECESSO.
   Datas oficiais: recesso de 24/12/2026 a 03/01/2027, retorno em 04/01/2027
   (as mesmas usadas pela KA em supabase/functions/ka-agent).
   Ao mudar este arquivo, suba o ?v= nas páginas que o chamam (cache do Cloudflare). */
(function () {
  var INICIO_AVISO = '2026-12-22';
  var FIM_RECESSO = '2027-01-03';
  var CHAVE = 'karia_aviso_recesso_2026';

  // Dentro de um quadro (iframe) o aviso fica só na página de fora.
  if (window.top !== window.self) return;

  var d = new Date();
  var hoje = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  if (hoje < INICIO_AVISO || hoje > FIM_RECESSO) return;
  try { if (localStorage.getItem(CHAVE) === '1') return; } catch (e) { /* sem armazenamento: mostra sempre */ }

  var texto = hoje >= '2026-12-24'
    ? 'Estamos em recesso de fim de ano até 03/01. O atendimento externo volta em 04/01.'
    : 'Recesso de fim de ano: nosso atendimento externo fica pausado de 24/12 a 03/01 e volta em 04/01.';

  var faixa, estilo;

  function ajustar() {
    if (!faixa) return;
    var h = faixa.offsetHeight;
    estilo.textContent =
      'body{padding-top:' + h + 'px!important}' +
      '.nav,nav.nav{top:' + h + 'px!important}';
  }

  function fechar() {
    try { localStorage.setItem(CHAVE, '1'); } catch (e) { /* vale só nesta página */ }
    if (faixa) faixa.remove();
    if (estilo) estilo.remove();
    faixa = estilo = null;
  }

  function abrir() {
    if (document.getElementById('karia-recesso')) return;
    faixa = document.createElement('div');
    faixa.id = 'karia-recesso';
    faixa.setAttribute('role', 'region');
    faixa.setAttribute('aria-label', 'Aviso de recesso');
    faixa.innerHTML =
      '<style>' +
      '#karia-recesso{position:fixed;top:0;left:0;right:0;z-index:2147483000;background:#B87333;color:#fff;font:500 .82rem/1.5 Poppins,Arial,sans-serif;padding:.55rem 2.6rem .55rem 1rem;text-align:center}' +
      '#karia-recesso a{color:#fff;text-decoration:underline;white-space:nowrap}' +
      '#karia-recesso button{position:absolute;right:.5rem;top:50%;transform:translateY(-50%);margin:0;padding:.25rem .55rem;width:auto;background:transparent;border:0;color:#fff;font:400 1.3rem/1 Arial,sans-serif;cursor:pointer}' +
      '@media print{#karia-recesso{display:none}}' +
      '</style>' +
      '<span>' + texto + ' Dúvidas? <a href="https://wa.me/555133765996" target="_blank" rel="noopener">Fale com a KA pelo WhatsApp</a>.</span>' +
      '<button type="button" aria-label="Fechar aviso">&times;</button>';
    faixa.querySelector('button').addEventListener('click', fechar);
    estilo = document.createElement('style');
    document.head.appendChild(estilo);
    document.body.insertBefore(faixa, document.body.firstChild);
    ajustar();
    window.addEventListener('resize', ajustar);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', abrir);
  else abrir();
})();
