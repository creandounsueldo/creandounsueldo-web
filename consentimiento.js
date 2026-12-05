/* Aviso de cookies para las páginas con píxel de Meta (5/12/2026).
   El píxel arranca en modo «revocado» y solo mide si el visitante acepta (lo guarda en localStorage
   «cookiesAccepted», la misma clave que usa la portada). */
(function () {
  var clave = 'cookiesAccepted';
  var valor = null;
  try { valor = localStorage.getItem(clave); } catch (e) {}
  if (valor) return;

  function guardar(v) {
    try { localStorage.setItem(clave, v); } catch (e) {}
    if (v === 'all' && window.fbq) { fbq('consent', 'grant'); fbq('track', 'PageView'); }
    var b = document.getElementById('cus-cookies');
    if (b) b.remove();
  }

  function pintar() {
    if (document.getElementById('cus-cookies')) return;
    var b = document.createElement('div');
    b.id = 'cus-cookies';
    b.setAttribute('role', 'dialog');
    b.setAttribute('aria-label', 'Aviso de cookies');
    b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:560px;margin:0 auto;' +
      'background:#111;color:#fff;border-radius:12px;padding:14px 16px;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;' +
      'box-shadow:0 8px 30px rgba(0,0,0,.25);display:flex;flex-wrap:wrap;gap:10px;align-items:center';
    b.innerHTML =
      '<div style="flex:1;min-width:220px">Usamos una cookie de Meta para medir nuestros anuncios. ' +
      '<a href="/cookies" style="color:#fff;text-decoration:underline">Más información</a></div>' +
      '<div style="display:flex;gap:8px">' +
      '<button type="button" data-v="necessary" style="background:transparent;color:#fff;border:1px solid rgba(255,255,255,.4);border-radius:8px;padding:8px 12px;font:inherit;cursor:pointer">Rechazar</button>' +
      '<button type="button" data-v="all" style="background:#fff;color:#111;border:0;border-radius:8px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer">Aceptar</button>' +
      '</div>';
    b.addEventListener('click', function (e) {
      var v = e.target && e.target.getAttribute && e.target.getAttribute('data-v');
      if (v) guardar(v);
    });
    document.body.appendChild(b);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pintar);
  else pintar();
})();
