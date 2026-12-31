// App del equipo de CreandoUnSueldo: Hoy · Captación · Pisos (con la postventa) · Clientes · Más.
// Habla con la función `app` de Supabase, que usa los mismos procesos que los bots de Telegram.
import { createClient } from '/equipo/supabase.js';

const SUPA_URL = 'https://vblyzzhixeoamcstnsqk.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZibHl6emhpeGVvYW1jc3Ruc3FrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU2NTk5MzUsImV4cCI6MjA5MTIzNTkzNX0.wRTF5dEeI2TkNfUm_xnWJCglE6SWfW_0kri0avfOVRI'; // clave pública (la misma que la web)
const sb = createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

const S = { yo: null, hoy: null, pisos: null, piso: {}, caps: null, clientes: null, fCap: 'libres', fPisos: 'mios', fCli: 'nuevos', cargando: {} };
const $root = document.getElementById('root');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = (n) => (n == null || n === '' || isNaN(Number(n))) ? '—' : Number(n).toLocaleString('es-ES', { maximumFractionDigits: 0 }) + ' €';
const pct = (n) => (n == null || n === '' || isNaN(Number(n))) ? '—' : Number(n).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' %';
const tel = (t) => String(t || '').replace(/[^\d+]/g, '');
const wa = (t) => { let d = String(t || '').replace(/\D/g, ''); if (d.length === 9) d = '34' + d; return d; };
const cuando = (iso) => {
  if (!iso) return '';
  const d = new Date(iso), hoy = new Date();
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return new Date(iso + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  const h = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === hoy.toDateString()) return 'hoy, ' + h;
  const ayer = new Date(hoy); ayer.setDate(hoy.getDate() - 1);
  if (d.toDateString() === ayer.toDateString()) return 'ayer, ' + h;
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
};
const ESTADO = { pte_validacion: 'Por validar', disponible: 'Disponible', reservado: 'Reservado', arras: 'Arras', notaria: 'Notaría', puesta_a_punto: 'Puesta a punto', busqueda_inquilino: 'Buscando inquilino', alquilado: 'Alquilado', descartado: 'Cancelado' };
const ORDEN = ['pte_validacion', 'disponible', 'reservado', 'arras', 'notaria', 'puesta_a_punto', 'busqueda_inquilino', 'alquilado'];
const MOTIVOS = ['No quiere agencia', 'Ya con otra agencia', 'Precio irreal', 'Ya vendido o retirado', 'Fuera de zona', 'No contesta'];
const dir = () => S.yo?.rol === 'direccion';

function toast(t) {
  document.querySelector('.toast')?.remove();
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t;
  document.body.append(d); setTimeout(() => d.remove(), 3500);
}

// ------------------------------------------------------------------ API
async function api(accion, datos = {}) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { pintarLogin(); throw new Error('sin sesión'); }
  const r = await fetch(`${SUPA_URL}/functions/v1/app`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}`, apikey: SUPA_KEY },
    body: JSON.stringify({ accion, ...datos }),
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { S.sinAcceso = d.error; pintarLogin(d.error); throw new Error(d.error); }
  if (!r.ok || d.error) throw new Error(d.error || `Error ${r.status}`);
  return d;
}
async function hacer(fn, ok) {
  try { const r = await fn(); if (ok) toast(ok); return r; } catch (e) { toast('⚠️ ' + e.message); throw e; }
}
async function subirArchivo(file, extra) {
  const f = await comprimir(file);
  const s = await api('subir', { nombre: f.name, ...extra });
  const r = await fetch(s.url, { method: 'PUT', headers: { 'content-type': f.type || 'application/octet-stream', 'x-upsert': 'true' }, body: f });
  if (!r.ok) throw new Error('No se ha podido subir el archivo');
  return s.ruta;
}
async function comprimir(file) {
  if (!file.type.startsWith('image/') || file.size < 900_000) return file;
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (_) { return file; }
}

// ------------------------------------------------------------------ acceso
function pintarLogin(msg = '') {
  $root.innerHTML = `<div class="login">
    <p class="marca">Creando<span>un sueldo</span></p>
    <p class="muted">La app del equipo: tus pisos, la postventa, captación y clientes.</p>
    ${msg ? `<div class="card" role="alert" style="border-color:#F5D3D4;background:#FFF7F7">${esc(msg)}</div>` : ''}
    <form id="f-login" class="card">
      <label for="em" style="margin-top:0">Email</label><input id="em" type="email" autocomplete="email" required>
      <label for="pw">Contraseña</label><input id="pw" type="password" autocomplete="current-password">
      <button class="btn rojo full" style="margin-top:14px" type="submit">Entrar</button>
      <button class="btn linea full" style="margin-top:8px" type="button" id="b-enlace">Mándame un enlace para entrar</button>
      <p class="muted small" style="margin:10px 0 0">Sin contraseña: te llega un email con un enlace y entras con un toque. Sirve también si la has olvidado.</p>
    </form></div>`;
  const em = document.getElementById('em');
  document.getElementById('f-login').onsubmit = async (e) => {
    e.preventDefault();
    const pw = document.getElementById('pw').value;
    if (!pw) return enlace();
    document.activeElement?.blur();   // iPhone: si el teclado sigue abierto al cambiar de pantalla, el menú se queda a media altura
    const { error } = await sb.auth.signInWithPassword({ email: em.value.trim(), password: pw });
    if (error) return pintarLogin('Email o contraseña incorrectos. Prueba con «Mándame un enlace».');
    arrancar();
  };
  let enviando = false;   // 14/12: un doble toque mandaba dos emails y el primero dejaba de valer
  const enlace = async () => {
    if (!em.value.trim()) { em.focus(); return; }
    if (enviando) return;
    enviando = true;
    const b = document.getElementById('b-enlace'); b.disabled = true; b.textContent = 'Enviando…';
    // El enlace lo manda nuestra función con el correo de la empresa (el de Supabase solo deja 2 por hora)
    let r;
    try { r = await (await fetch(`${SUPA_URL}/functions/v1/app?task=enlace`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: em.value.trim() }) }).catch(() => null))?.json(); } catch (_) { r = null; }
    if (!r) r = { error: 'No he podido mandar el enlace. Prueba otra vez en un momento.' };
    pintarLogin(r.error ? r.error : `Te he mandado un enlace a ${em.value.trim()} (mira también en spam). Ábrelo en este mismo móvil y navegador. Si te llegan varios, vale solo el último.`);
  };
  document.getElementById('b-enlace').onclick = enlace;
}

// ------------------------------------------------------------------ marco
const TABS_BASE = { hoy: 'Hoy', captacion: 'Captación', pisos: 'Pisos', clientes: 'Clientes', mas: 'Más' };
const tabs = () => dir() ? { hoy: 'Hoy', captacion: 'Captación', pisos: 'Pisos', clientes: 'Clientes', marketing: 'Marketing', mas: 'Más' } : TABS_BASE;
const ruta = () => (location.hash || '#hoy').slice(1);
function marco(cuerpo, tab) {
  const n = { hoy: (S.hoy?.pasos?.length || 0) + (S.hoy?.clientes?.length || 0), captacion: S.hoy?.revision || 0, marketing: S.mk?.items?.length || 0 };
  $root.innerHTML = `<header class="top"><svg aria-hidden="true"><use href="#logo"/></svg><h1>Creando <span>un sueldo</span></h1>
      <button id="b-rec" aria-label="Actualizar">Actualizar</button></header>
    <main id="main">${cuerpo}</main>
    <nav class="tabs" aria-label="Secciones">${Object.entries(tabs()).map(([k, t]) => `<a href="#${k}" ${tab === k ? 'aria-current="page"' : ''}><svg aria-hidden="true"><use href="#i-${k}"/></svg>${t}${n[k] ? `<span class="n">${n[k]}</span>` : ''}</a>`).join('')}</nav>`;
  document.getElementById('b-rec').onclick = () => { S.hoy = S.pisos = S.caps = S.clientes = S.mk = S.alertas = S.adm = S.eq = null; S.piso = {}; pintar(); };
}
const cargando = '<p class="muted">Cargando…</p>';

async function pintar() {
  const r = ruta();
  try {
    if (r.startsWith('piso/')) return await vistaPiso(r.slice(5));
    if (r === 'captacion') return await vistaCaptacion();
    // enlaces de los avisos: #captacion/revision, #captacion/libres… abren ese filtro con la lista recién cargada
    if (r.startsWith('captacion/')) { S.fCap = r.split('/')[1]; S.caps = null; history.replaceState(null, '', '#captacion'); return await vistaCaptacion(); }
    if (r === 'pasar') return vistaPasar();
    if (r === 'pisos') return await vistaPisos();
    if (r === 'clientes') return await vistaClientes();
    if (r === 'mas') return vistaMas();
    if (r === 'marketing') return await vistaMarketing();
    if (r === 'admin') return await vistaAdmin();
    if (r === 'equipo') return await vistaEquipo();
    if (r === 'alertas') return await vistaAlertas();
    if (r === 'subir' || r.startsWith('subir/')) return vistaSubir(r.split('/')[1]);
    return await vistaHoy();
  } catch (e) {
    if (e.message !== 'sin sesión' && !S.sinAcceso) marco(`<div class="vacio">No he podido cargar esto: ${esc(e.message)}<br><button class="btn mini" onclick="location.reload()" style="margin-top:10px">Reintentar</button></div>`, r.split('/')[0]);
  }
}

// ------------------------------------------------------------------ HOY
function filaCliente(c) {
  const t = tel(c.telefono);
  return `<div class="card">
    <div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b>${esc(c.nombre || 'Sin nombre')}</b><span class="muted small">${esc(cuando(c.fecha))}</span></div>
    <div class="small muted">${c.piso ? `🏠 ${c.piso.id ? `<a href="#piso/${esc(c.piso.id)}">${esc(c.piso.etiqueta)}</a>` : esc(c.piso.etiqueta)} · ` : ''}${esc(c.origen || '')}${c.tipo === 'correo' ? ' · correo a info@' : ''}</div>
    ${c.mensaje ? `<p style="margin:8px 0 0;font-size:14.5px">${esc(c.mensaje)}</p>` : ''}
    ${c.completo ? `<details style="margin-top:6px"${c.tipo === 'correo' && c.estado === 'nuevo' ? ' open' : ''}><summary class="small"><b>${c.tipo === 'correo' ? 'Su correo' : 'Ver el correo completo'}</b></summary><div class="small" style="white-space:pre-wrap;margin-top:6px;max-height:60vh;overflow:auto">${esc(c.completo)}</div></details>` : ''}
    ${c.tipo === 'correo' && c.estado === 'nuevo' && c.respuesta ? `<div style="margin-top:8px"><div class="small"><b>Nuestra respuesta</b></div><p style="white-space:pre-wrap;font-size:14px;margin:6px 0 0;padding:10px;border-radius:10px;background:var(--gris-f, #f4f4f2)">${esc(c.respuesta)}</p></div>` : ''}
    ${c.falta ? `<p class="small" style="margin:8px 0 0;color:var(--rojo-o)">Falta: ${esc(c.falta)}</p>` : ''}
    ${c.estado && c.estado !== 'nuevo' && (c.atendido_por || c.primer_envio) ? `<p class="small" style="margin:8px 0 0;color:var(--verde-o, #1a7f3c)">✓ Atendido${c.atendido_por ? ` por ${esc(c.atendido_por)}` : ''}${c.primer_envio?.via ? ` · mensaje del piso por ${esc(c.primer_envio.via)}` : ''}</p>` : ''}
    ${c.nota ? `<p class="small muted" style="margin:6px 0 0">📝 ${esc(c.nota)}</p>` : ''}
    ${c.borrador ? `<details class="borrador" ${c.estado === 'nuevo' ? 'open' : ''}><summary class="small"><b>Primer mensaje preparado</b> · se envía con WhatsApp o Email</summary>
      <textarea rows="9" data-asunto="${esc(c.borrador.asunto)}">${esc(c.borrador.texto)}</textarea></details>` : ''}
    <div class="botones">
      ${t ? `<a class="btn verde mini" href="tel:${esc(t)}">Llamar</a><a class="btn linea mini" data-envia="wa" href="https://wa.me/${wa(t)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}
      ${c.tipo === 'correo' && c.estado === 'nuevo' ? `<button class="btn verde mini" data-correo="${esc(c.id)}:ok">${c.falta ? 'Enviar (falta un dato)' : 'Enviar'}</button><button class="btn linea mini" data-correo="${esc(c.id)}:cambiar">Cambiar la respuesta</button><button class="btn linea mini" data-correo="${esc(c.id)}:ya">Ya contestado</button>`
        : c.email ? `<a class="btn linea mini" data-envia="mail" data-email="${esc(c.email)}" href="mailto:${esc(c.email)}">Email</a>` : ''}
      ${c.estado === 'nuevo' && c.tipo !== 'correo' ? `<button class="btn mini" data-atendido="${esc(c.tipo)}:${esc(c.id)}">Atendido</button>` : ''}
      ${c.mensaje_piso && c.piso ? `<button class="btn verde mini" data-pc-uno="${esc(c.piso.id)}|interesado:${esc(c.id)}">Enviar mensaje del piso (${esc(c.mensaje_piso.canal)}${c.mensaje_piso.audio ? ' + audio' : ''})</button>` : ''}
      <button class="btn linea mini" data-descartar="${esc(c.tipo)}:${esc(c.id)}">Descartar</button>
    </div></div>`;
}
function enlazarClientes() {
  // correos a info@: se aprueban aquí mismo (David, 31/12: «quiero ver su mail y nuestra propuesta para aprobar aquí»)
  document.querySelectorAll('[data-correo]').forEach((b) => b.onclick = async () => {
    const [id, op] = b.dataset.correo.split(':');
    let texto;
    if (op === 'cambiar') { texto = prompt('¿Qué cambio en la respuesta?'); if (!texto) return; }
    if (op === 'ok' && !confirm('¿Envío esta respuesta desde info@?')) return;
    b.disabled = true;
    try {
      const r = await api('mk_boton', { tipo: 'correo', id, op, texto });
      toast(r.resultado ? String(r.resultado).slice(0, 140) : op === 'ok' ? 'Enviado (sale desde info@ en un minuto)' : 'Hecho');
    } catch (e) { toast('⚠️ ' + e.message); b.disabled = false; return; }
    S.clientes = null; S.hoy = null; S.mk = null;
    if (op === 'ya') b.closest('.card')?.remove(); else setTimeout(pintar, op === 'cambiar' ? 25000 : 1500);
  });
  document.querySelectorAll('[data-pc-uno]').forEach((b) => b.onclick = async () => {
    const [piso, clave] = b.dataset.pcUno.split('|');
    if (!confirm('¿Le envío el mensaje del piso?')) return;
    b.disabled = true;
    try {
      const r = await api('primer_contacto_enviar', { id: piso, solo: [clave] });
      const x = (r.resultados || [])[0];
      if (!x?.ok) throw new Error(x?.error || 'no se ha enviado');
      toast(`Enviado por ${x.via}`); b.closest('.card')?.remove(); S.clientes = null; S.hoy = null;
    } catch (e) { toast('⚠️ ' + e.message); b.disabled = false; }
  });
  document.querySelectorAll('[data-descartar]').forEach((b) => b.onclick = async () => {
    const [tipo, ...resto] = b.dataset.descartar.split(':'); const id = resto.join(':');
    if (!confirm('¿Descartar este contacto? Desaparece de la lista para todos.')) return;
    b.disabled = true;
    try { await hacer(() => api('cliente_descartar', { tipo, id: tipo === 'correo' ? id : Number(id) }), 'Descartado'); } catch (_) { b.disabled = false; return; }
    b.closest('.card')?.remove(); S.clientes = null; S.hoy = null;
  });
  // WhatsApp y Email llevan el primer mensaje preparado (lo que haya en el cuadro, aunque se haya retocado)
  document.querySelectorAll('[data-envia]').forEach((b) => b.onclick = () => {
    const ta = b.closest('.card').querySelector('.borrador textarea');
    if (!ta) return;
    const texto = ta.value.trim();
    b.href = b.dataset.envia === 'wa' ? `${b.href.split('?')[0]}?text=${encodeURIComponent(texto)}`
      : `mailto:${b.dataset.email}?subject=${encodeURIComponent(ta.dataset.asunto || '')}&body=${encodeURIComponent(texto)}`;
  });
  document.querySelectorAll('[data-atendido]').forEach((b) => b.onclick = async () => {
    const [tipo, id] = b.dataset.atendido.split(':');
    const nota = prompt('¿Qué ha pasado? (opcional: «le interesa, visita el martes», «no contesta»…)') ?? '';
    await hacer(() => api('cliente', { tipo, id: Number(id), estado: 'atendido', nota: nota || undefined }), 'Apuntado');
    S.hoy = S.clientes = null; pintar();
  });
}
async function vistaHoy() {
  if (!S.hoy) { marco(cargando, 'hoy'); S.hoy = await api('hoy'); S.yo = S.hoy.yo; }
  const h = S.hoy;
  const partes = [];
  partes.push(`<h2>Hola, ${esc(h.yo.nombre.split(' ')[0])}</h2>`);
  if (dir() && (h.revision || h.validar.length)) partes.push(`<div class="card" style="background:var(--tinta);color:#fff;border:0">
      <b>Te toca decidir</b><div class="botones">
      ${h.revision ? `<a class="btn rojo" href="#captacion" data-f="revision">${h.revision} pisos de captación por revisar</a>` : ''}
      ${h.validar.length ? `<a class="btn linea" href="#pisos">${h.validar.length} pisos por validar</a>` : ''}</div></div>`);
  partes.push(`<h3>Postventa: lo siguiente en cada piso${h.pasos.length ? `<span class="n">${h.pasos.length}</span>` : ''}</h3>`);
  partes.push(h.pasos.length ? h.pasos.map((p) => `<a class="fila" href="#piso/${esc(p.id)}"><div class="txt"><b>${esc(p.paso.t)}</b><small>${esc(p.etiqueta)}${p.comprador ? ' · ' + esc(p.comprador) : ''}${dir() && p.lleva ? ' · lo lleva ' + esc(p.lleva) : ''}</small></div><span class="chev">›</span></a>`).join('') : '<div class="vacio">Ninguna postventa pendiente.</div>');
  partes.push(`<h3>Clientes por atender${h.clientes.length ? `<span class="n">${h.clientes.length}</span>` : ''}</h3>`);
  partes.push(h.clientes.length ? h.clientes.map(filaCliente).join('') : '<div class="vacio">Nadie esperando. 👌</div>');
  if (h.mias.length) partes.push(`<h3>Captación que estás llamando</h3>` + h.mias.map((o) => `<a class="fila" href="#captacion"><span class="nota ${claseNota(o.nota)}">${o.nota != null ? String(o.nota).replace(".", ",") : "—"}</span><div class="txt"><b>${esc(o.ciudad || o.titulo || 'OP-' + o.id)}</b><small>${eur(o.precio)} · OP-${o.id}</small></div><span class="chev">›</span></a>`).join(''));
  if (h.notarias.length) partes.push(`<h3>Próximas notarías</h3>` + h.notarias.map((n) => `<a class="fila" href="#piso/${esc(n.id)}"><div class="txt"><b>${esc(cuando(n.fecha))}</b><small>${esc(n.etiqueta)}</small></div><span class="chev">›</span></a>`).join(''));
  partes.push(`<h3>Captación</h3><a class="fila" href="#captacion"><div class="txt"><b>${h.disponibles} pisos libres para llamar</b><small>Coge uno o pásaselo a Javier</small></div><span class="chev">›</span></a>
    <div class="botones"><a class="btn rojo" href="#pasar">+ Pasar un piso para captar</a><a class="btn" href="#subir">+ Subir un piso captado</a></div>
    <a class="fila" href="#alertas" style="margin-top:8px"><div class="txt"><b>Alertas de Idealista</b><small>Lo que ha llegado estos días y su nota</small></div><span class="chev">›</span></a>`);
  marco(partes.join(''), 'hoy');
  enlazarClientes();
  document.querySelector('[data-f=revision]')?.addEventListener('click', () => { S.fCap = 'revision'; });
}

// ------------------------------------------------------------------ CAPTACIÓN
const claseNota = (n) => n == null ? '' : n >= 7 ? 'v' : n >= 5 ? 'a' : 'r';
function tarjetaOp(o) {
  const det = [o.m2 ? o.m2 + ' m²' : null, o.habitaciones ? o.habitaciones + ' hab.' : null, o.planta, o.ascensor === false ? 'sin ascensor' : o.ascensor ? 'con ascensor' : null].filter(Boolean).join(' · ');
  const EJ = { llamando: '📞 llamando ahora', reintento: '⏰ volverá a llamar', pendiente: 'a medias', agotado: 'no lo cogen', hecha: 'hecha' };
  const jav = o.javier?.historial?.length ? `<details class="jav" ${o.javier.resumen || o.javier.estado === 'llamando' ? 'open' : ''}><summary><b>Llamadas de Javier</b> <span class="small muted">· ${esc(EJ[o.javier.estado] || o.javier.estado || '')} · ${esc(o.javier.historial.at(-1))}</span></summary>
      ${o.javier.resumen ? `<p style="margin:6px 0">${esc(o.javier.resumen)}</p>` : ''}
      <div class="small muted">${o.javier.historial.slice(-8).map((l) => `<div>${esc(l)}</div>`).join('')}</div></details>` : '';
  const pr = o.javier?.propuesta?.estado === 'pendiente' ? o.javier.propuesta : null;
  const ultimoSuyo = pr ? [...(o.javier.historial || [])].reverse().find((l) => l.includes('el vendedor por WhatsApp')) : null;
  const prop = pr ? `<div class="card" style="margin:10px 0 0;border-color:#F2C94C;background:#FFFBEA"><b>Respuesta de WhatsApp para aprobar</b>
      ${ultimoSuyo ? `<p class="small muted" style="margin:4px 0">${esc(ultimoSuyo.replace(/^.*?· 💬 /, ''))}</p>` : ''}
      <textarea rows="5" data-prop="${o.id}">${esc(pr.texto)}</textarea>
      ${pr.por_que ? `<p class="small muted" style="margin:4px 0 0">${esc(pr.por_que)}</p>` : ''}
      <div class="botones"><button class="btn verde mini" data-wa="${o.id}:enviar">Enviar por WhatsApp</button><button class="btn linea mini" data-wa="${o.id}:no">Descartar</button></div></div>` : '';
  let botones = '';
  if (o.estado === 'revision') botones = `<button class="btn verde" data-op="aprobar:${o.id}">Pasar a comerciales</button><button class="btn linea" data-op="rechazar:${o.id}">Descartar</button>`;
  else if (o.estado === 'disponible') botones = `<button class="btn" data-op="claim:${o.id}">La llamo yo</button><button class="btn linea" data-jav="${o.id}">Que llame Javier</button><button class="btn linea" data-op="descartar:${o.id}">Descartar</button>`;
  else if (o.estado === 'asignada') botones = (o.mia || dir()) ? `<button class="btn verde" data-op="captado:${o.id}">¡Captado!</button><button class="btn linea" data-jav="${o.id}">Que llame Javier</button><button class="btn linea" data-op="descartar:${o.id}">Descartar</button><button class="btn linea" data-op="soltar:${o.id}">Soltar</button>` : `<span class="small muted">La está llamando ${esc(o.asignado)}</span>`;
  return `<div class="card">
    <div style="display:flex;gap:12px;align-items:flex-start">
      <span class="nota ${claseNota(o.nota)}" title="Nota del análisis">${o.nota != null ? String(o.nota).replace(".", ",") : "—"}</span>
      <div style="flex:1;min-width:0"><b>${esc(o.ciudad || o.titulo || 'Sin datos')}</b> <span class="muted small">OP-${o.id} · ${esc(cuando(o.creado))}</span>
        <div class="small">${eur(o.precio)}${det ? ' · ' + esc(det) : ''}</div>
        ${o.alquiler ? `<div class="small muted">Alquiler ${esc(o.alquiler)} €/mes · ${pct(o.bruta)} bruta${o.reforma ? ' · reforma ~' + eur(o.reforma) : ''}</div>` : o.analisis_estado !== 'ok' ? '<div class="small" style="color:var(--rojo-o)">Sin análisis: falta la captura del anuncio</div>' : ''}
      </div></div>
    ${(o.pros.length || o.contras.length) ? `<ul class="pros">${o.pros.map((p) => `<li>${esc(p)}</li>`).join('')}${o.contras.map((p) => `<li class="c">${esc(p)}</li>`).join('')}</ul>` : ''}
    ${o.estado === 'captado' ? `<p class="small" style="margin:8px 0 0">✅ Captado por ${esc(o.asignado || '—')}</p><div class="botones"><a class="btn mini" href="#subir/${o.id}">Subir este piso</a></div>` : ''}
    ${prop}${jav}
    <div class="botones"><a class="btn linea mini" href="${esc(o.url)}" target="_blank" rel="noopener">Ver anuncio</a>${o.analisis_estado !== 'ok' && o.estado !== 'captado' ? `<button class="btn linea mini" data-cap="${o.id}">Añadir captura</button>` : ''}</div>
    ${botones ? `<div class="botones">${botones}</div>` : ''}</div>`;
}
async function vistaCaptacion() {
  if (!S.caps) { marco(cargando, 'captacion'); S.caps = await api('captacion'); }
  const f = S.fCap;
  const grupos = { libres: (o) => o.estado === 'disponible', mias: (o) => o.estado === 'asignada' && (o.mia || dir()), revision: (o) => o.estado === 'revision', captados: (o) => o.estado === 'captado' };
  const lista = S.caps.filter(grupos[f] || grupos.libres).sort((a, b) => Date.parse(b.creado) - Date.parse(a.creado));   // más recientes arriba (David, 14/12)
  const cuenta = (k) => S.caps.filter(grupos[k]).length;
  marco(`<h2>Captación</h2>
    <div class="botones" style="margin:0 0 12px"><a class="btn rojo" href="#pasar">+ Pasar un piso</a><a class="btn linea" href="#alertas">Alertas de Idealista</a></div>
    <div class="seg" role="group" aria-label="Filtro">
      <button data-f="libres" aria-pressed="${f === 'libres'}">Libres (${cuenta('libres')})</button>
      <button data-f="mias" aria-pressed="${f === 'mias'}">${dir() ? 'Llamándose' : 'Mías'} (${cuenta('mias')})</button>
      ${dir() ? `<button data-f="revision" aria-pressed="${f === 'revision'}">Por revisar (${cuenta('revision')})</button>` : ''}
      <button data-f="captados" aria-pressed="${f === 'captados'}">Captados</button></div>
    ${lista.length ? lista.map(tarjetaOp).join('') : '<div class="vacio">Nada aquí ahora mismo.</div>'}`, 'captacion');
  document.querySelectorAll('.seg [data-f]').forEach((b) => b.onclick = () => { S.fCap = b.dataset.f; vistaCaptacion(); });
  document.querySelectorAll('[data-op]').forEach((b) => b.onclick = async () => {
    const [que, id] = b.dataset.op.split(':');
    let motivo;
    if (que === 'descartar') { motivo = await elegir('¿Por qué se descarta?', MOTIVOS, true); if (!motivo) return; }
    b.disabled = true;
    const msg = { claim: 'Es tuya. Cuando hables, marca el resultado aquí.', captado: '¡Bien! Avisado a dirección.', descartar: 'Descartada', soltar: 'Soltada', aprobar: 'Pasada a comerciales', rechazar: 'Descartada' }[que];
    try { await hacer(() => api('op', { que, op_id: Number(id), motivo }), msg); } catch (_) { b.disabled = false; return; }
    S.caps = null; S.hoy = null; vistaCaptacion();
  });
  document.querySelectorAll('[data-jav]').forEach((b) => b.onclick = async () => {
    const t = prompt('Teléfono del anunciante para Javier (9 cifras):');
    if (!t) return;
    // (24/12) antes era un confirm() donde «Cancelar» significaba «particular» y parecía que anulaba la llamada
    const quien = await elegir('¿Quién anuncia el piso?', ['Particular', 'Inmobiliaria'], false, true);
    if (!quien) return;
    const agencia = quien === 'Inmobiliaria';
    const r = await hacer(() => api('javier', { op_id: Number(b.dataset.jav), telefono: t, agencia }));
    toast(r.programada ? 'Fuera de horario: Javier llama en cuanto abra (lo verás en la tarjeta).' : 'Javier está llamando. El resultado sale en la tarjeta.');
    S.caps = null; setTimeout(vistaCaptacion, 1500);
  });
  document.querySelectorAll('[data-wa]').forEach((b) => b.onclick = async () => {
    const [id, que] = b.dataset.wa.split(':');
    const texto = document.querySelector(`[data-prop="${id}"]`)?.value.trim();
    if (que === 'enviar' && !confirm('¿Envío este mensaje por WhatsApp al anunciante?')) return;
    b.disabled = true;
    try { await hacer(() => api('wa_responder', { id: Number(id), texto, descartar: que === 'no' }), que === 'no' ? 'Descartada' : 'Enviado por WhatsApp'); }
    catch (_) { b.disabled = false; return; }
    S.caps = null; vistaCaptacion();
  });
  document.querySelectorAll('[data-cap]').forEach((b) => b.onclick = () => pedirCapturas(async (rutas) => {
    await hacer(() => api('op', { que: 'analizar', op_id: Number(b.dataset.cap), capturas: rutas }), 'Analizado');
    S.caps = null; vistaCaptacion();
  }));
}
function pedirCapturas(cb) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
  inp.onchange = async () => {
    if (!inp.files.length) return;
    toast('Subiendo y analizando… (unos 30 s)');
    const rutas = [];
    for (const f of [...inp.files].slice(0, 4)) rutas.push(await subirArchivo(f, { para: 'captura' }));
    await cb(rutas);
  };
  inp.click();
}
function vistaPasar() {
  marco(`<p><a href="#captacion">← Captación</a></p><h2>Pasar un piso</h2>
    <form id="f-pasar" class="card">
      <label for="url" style="margin-top:0">Enlace del anuncio</label><input id="url" type="url" inputmode="url" placeholder="https://www.idealista.com/inmueble/…" required>
      <label for="cap">Capturas del anuncio <span class="muted small">(precio, metros, planta y fotos: con esto sale el análisis)</span></label>
      <input id="cap" type="file" accept="image/*" multiple>
      <label for="notas">Notas <span class="muted small">(opcional)</span></label><textarea id="notas" placeholder="Lo que sepas: teléfono, si es particular, si aceptan agencia…"></textarea>
      <button class="btn rojo full" style="margin-top:14px" type="submit">Analizar y publicar</button>
      <p class="muted small" style="margin:10px 0 0">Sale en el grupo de comerciales como siempre y aquí en Captación. Con capturas tarda unos 30 segundos.</p>
    </form>`, 'captacion');
  document.getElementById('f-pasar').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = 'Analizando…';
    try {
      const rutas = [];
      for (const f of [...document.getElementById('cap').files].slice(0, 4)) rutas.push(await subirArchivo(f, { para: 'captura' }));
      const r = await api('op', { que: 'nueva', url: document.getElementById('url').value.trim(), notas: document.getElementById('notas').value.trim(), capturas: rutas });
      if (r.duplicada) toast(`Ya estaba: OP-${r.duplicada.id} (${r.duplicada.estado}${r.duplicada.asignado_nombre ? ' · ' + r.duplicada.asignado_nombre : ''})`);
      else toast(r.op ? `Publicada como OP-${r.op.id}${r.op.nota != null ? ' · nota ' + r.op.nota : ''}` : 'Publicada');
      S.caps = null; S.hoy = null; location.hash = '#captacion';
    } catch (err) { toast('⚠️ ' + err.message); btn.disabled = false; btn.textContent = 'Analizar y publicar'; }
  };
}

// ------------------------------------------------------------------ PISOS
function filaPiso(p) {
  const pv = p.postventa;
  return `<a class="fila" href="#piso/${esc(p.id)}">${p.foto ? `<img class="thumb" src="${esc(p.foto)}" alt="" loading="lazy">` : '<span class="thumb"></span>'}
    <div class="txt"><b>${esc(p.etiqueta)}</b>
      <small>${eur(p.precio)}${p.alquiler ? ' · ' + eur(p.alquiler) + '/mes' : ''}${p.comprador ? ' · ' + esc(p.comprador) : ''}${p.lleva && dir() ? ' · ' + esc(p.lleva) : ''}</small>
      ${pv && !pv.cerrado ? `<small style="color:var(--tinta)">${pv.siguiente ? 'Siguiente: ' + esc(pv.siguiente.t) : 'Postventa al día'}</small><div class="progreso"><i style="width:${Math.round(100 * pv.hechos / pv.total)}%"></i></div>` : ''}
    </div><span class="chip ${esc(p.status)}">${esc(ESTADO[p.status] || p.status)}</span></a>`;
}
async function vistaPisos() {
  if (!S.pisos) { marco(cargando, 'pisos'); S.pisos = await api('pisos', { todos: true }); }
  const f = S.fPisos;
  const lista = S.pisos.filter((p) => f === 'todos' || p.mio || (dir() && f !== 'mios'));
  const porEstado = ORDEN.map((st) => [st, lista.filter((p) => p.status === st)]).filter(([, l]) => l.length);
  marco(`<h2>Pisos</h2>
    <a class="btn rojo full" href="#subir" style="margin-bottom:12px">+ Subir un piso captado</a>
    <div class="seg" role="group" aria-label="Filtro"><button data-f="mios" aria-pressed="${f === 'mios'}">Los míos</button><button data-f="todos" aria-pressed="${f === 'todos'}">Todos</button></div>
    ${porEstado.length ? porEstado.map(([st, l]) => `<h3>${esc(ESTADO[st])} · ${l.length}</h3>${l.map(filaPiso).join('')}`).join('') : '<div class="vacio">No llevas ningún piso ahora mismo. En «Todos» están los del equipo.</div>'}`, 'pisos');
  document.querySelectorAll('.seg [data-f]').forEach((b) => b.onclick = () => { S.fPisos = b.dataset.f; vistaPisos(); });
}

function valor(v) { return v == null || v === '' ? '—' : v; }
async function vistaPiso(id) {
  if (!S.piso[id]) { marco(cargando, 'pisos'); S.piso[id] = await api('piso', { id }); }
  const d = S.piso[id], a = d.activo, e = d.expediente, cat = d.catalogo;
  const est = (k) => e?.pasos?.[k]?.estado ?? 'pendiente';
  const superado = (k) => est(k) !== 'pendiente' || (cat.implica[k] ?? []).some((x) => est(x) === 'hecho');
  const foto = Array.isArray(a.fotos) && a.fotos.length ? (typeof a.fotos[0] === 'string' ? a.fotos[0] : a.fotos[0].url) : null;
  const enVenta = ['reservado', 'arras', 'notaria', 'puesta_a_punto', 'busqueda_inquilino', 'alquilado'].includes(a.status);
  const docsDe = (k) => d.documentos.filter((x) => x.tipo === `postventa_${k}`);

  const pasos = enVenta || e ? `<h3>Postventa${e?.postventa_nombre ? ' · la lleva ' + esc(e.postventa_nombre) : ''}</h3><div class="card"><ol class="pasos">${cat.pasos.map((p) => {
    const st = superado(p.k) ? (est(p.k) === 'no_aplica' ? 'no_aplica' : 'hecho') : 'pendiente';
    const actual = d.siguiente?.k === p.k;
    const info = e?.pasos?.[p.k];
    const docs = docsDe(p.k);
    return `<li class="paso ${st} ${actual ? 'actual' : ''}"><b>${esc(p.t)}${p.opcional ? ' <span class="muted small">(si hace falta)</span>' : ''}</b>
      <div class="det">${st === 'hecho' && info?.fecha ? `Hecho ${esc(cuando(info.fecha))}${info.por ? ' · ' + esc(info.por) : ''}${info.nota ? ' · ' + esc(info.nota) : ''}` : st === 'no_aplica' ? 'No hace falta' : esc(p.ayuda)}</div>
      ${docs.map((x) => `<div class="det">📎 <a href="${esc(x.url || '#')}" target="_blank" rel="noopener">${esc(x.nombre || 'Documento')}</a></div>`).join('')}
      ${actual ? `<div class="caja"><div class="small">${esc(cat.guia[p.k] || '')}</div>
        <div class="botones"><button class="btn verde mini" data-paso="${p.k}:hecho">Hecho</button>${p.doc ? `<button class="btn mini" data-doc="${p.k}">Subir documento</button>` : ''}<button class="btn linea mini" data-paso="${p.k}:no_aplica">No hace falta</button></div></div>`
        : st === 'pendiente' ? `<details class="det"><summary class="small">Ya está hecho</summary><div class="botones"><button class="btn linea mini" data-paso="${p.k}:hecho">Marcar hecho</button>${p.doc ? `<button class="btn linea mini" data-doc="${p.k}">Subir documento</button>` : ''}${p.opcional ? `<button class="btn linea mini" data-paso="${p.k}:no_aplica">No hace falta</button>` : ''}</div></details>`
        : ''}</li>`;
  }).join('')}</ol>
  ${e ? '' : '<p class="small muted">Aún no tiene expediente: se abre al marcar el primer paso.</p>'}
  <button class="btn linea mini" id="b-roles">Cambiar quién lo lleva</button></div>` : '';

  const editar = (campos) => campos.map(([k, t, tipo]) => `<label for="c-${k}">${esc(t)}</label><input id="c-${k}" name="${k}" type="${tipo || 'text'}" value="${esc(a[k] ?? '')}">`).join('');
  const resumenOp = [a.comprador_nombre, a.fecha_notaria ? 'notaría ' + cuando(a.fecha_notaria) : null, a.importe_arras ? 'arras ' + eur(a.importe_arras) : null].filter(Boolean).join(' · ');
  const datosOp = enVenta ? `<h3>Comprador y operación</h3><details class="card"><summary>${esc(resumenOp || 'Añadir datos del comprador y la operación')}</summary><form id="f-datos">
      ${editar([['comprador_nombre', 'Comprador'], ['comprador_telefono', 'Teléfono', 'tel'], ['comprador_email', 'Email', 'email'], ['comprador_dni', 'DNI/NIE'], ['comprador_domicilio', 'Domicilio'],
        ['importe_arras', 'Importe de arras (€)', 'number'], ['fecha_arras', 'Fecha de arras', 'date'], ['notario', 'Notaría'], ['fecha_notaria', 'Fecha de notaría', 'date'], ['metodo_pago_resto', 'Cómo paga el resto (contado, hipoteca…)'],
        ['alquiler_final', 'Alquiler conseguido (€/mes)', 'number'], ['fecha_inicio_alquiler', 'Entrada del inquilino', 'date'], ['inquilino_nombre', 'Inquilino'], ['inquilino_tel', 'Teléfono del inquilino', 'tel']])}
      <button class="btn full" style="margin-top:14px" type="submit">Guardar</button></form></details>` : '';

  const acciones = [];
  if (a.status === 'disponible') acciones.push(`<button class="btn rojo" data-est="reservado">Reservar (lo he vendido)</button>`);
  if (a.status === 'pte_validacion' && dir()) acciones.push(`<button class="btn verde" data-est="disponible">Validar y publicar</button>`);
  if (['reservado', 'arras', 'notaria', 'pte_validacion', 'disponible'].includes(a.status)) acciones.push(`<button class="btn linea" data-est="descartado">${a.status === 'disponible' || a.status === 'pte_validacion' ? 'Descartar piso' : 'Cancelar operación'}</button>`);

  marco(`<p><a href="#pisos">← Pisos</a></p>
    ${foto ? `<img class="hero" src="${esc(foto)}" alt="">` : ''}
    <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><h2 style="margin:0">${esc([a.ciudad, a.zona].filter(Boolean).join(' · '))}</h2><span class="chip ${esc(a.status)}">${esc(ESTADO[a.status] || a.status)}</span></div>
    <p class="muted small" style="margin:4px 0 10px">${esc(a.id)} · ${esc(a.direccion || a.titulo || '')}</p>
    ${dir() || d.mio ? `<div class="card" id="pc-caja" data-piso="${esc(a.id)}"><b>Primer mensaje a los interesados</b>
      <p class="small muted" style="margin:4px 0 8px">Graba un audio o escribe el mensaje una vez. A cada interesado le llega por su canal: WhatsApp si dejó teléfono (texto con la ficha + tu audio) y, si no, email.</p>
      <div id="pc-cuerpo" class="small muted">Cargando…</div></div>` : ''}
    ${Array.isArray(a.fotos) && a.fotos.length > 1 && (dir() || d.mio) ? `<details class="card" id="d-fotos"><summary><b>Fotos (${a.fotos.length})</b> <span class="small muted">· cambiar el orden y la portada</span></summary>
      <div class="orden" id="p-orden"></div><button class="btn full" id="b-orden" type="button" style="margin-top:10px" disabled>Guardar orden</button></details>` : ''}
    <div class="card"><dl class="kv">
      <dt>Precio</dt><dd>${eur(a.precio)} + ${eur(a.honorarios)} honorarios</dd>
      <dt>Alquiler</dt><dd>${eur(a.alquiler_final || a.alquiler_estimado)}/mes · ${pct(a.rentabilidad_bruta)} bruta</dd>
      <dt>Piso</dt><dd>${valor(a.m2)} m² · ${valor(a.habitaciones)} hab. · planta ${esc(valor(a.planta))}${a.ascensor ? ' · ascensor ' + esc(a.ascensor) : ''}</dd>
      <dt>Gastos</dt><dd>Comunidad ${eur(a.gastos_comunidad)}/mes · IBI ${eur(a.ibi)}/año</dd>
      <dt>Comercial</dt><dd>${esc(valor(a.comercial || a.responsable_nombre))}</dd>
    </dl>
    <div class="botones"><a class="btn linea mini" href="/activo/${esc(a.id)}" target="_blank" rel="noopener">Ficha web</a>${a.pdf_url ? `<a class="btn linea mini" href="${esc(a.pdf_url)}" target="_blank" rel="noopener">Dossier PDF</a>` : ''}
      <button class="btn linea mini" id="b-compartir">Compartir</button></div>
    ${acciones.length ? `<div class="botones">${acciones.join('')}</div>` : ''}</div>
    ${pasos}${datosOp}
    ${d.interesados.length ? `<h3>Interesados en este piso · ${d.interesados.length}</h3>${d.interesados.map((i) => filaCliente({ ...i, tipo: 'interesado', fecha: i.created_at, origen: i.fuente })).join('')}` : ''}
    ${d.documentos.length ? `<h3>Documentos</h3><div class="card">${d.documentos.map((x) => `<div class="small" style="padding:4px 0">📎 <a href="${esc(x.url || '#')}" target="_blank" rel="noopener">${esc(x.nombre)}</a> <span class="muted">${esc(x.fecha || '')}</span></div>`).join('')}</div>` : ''}
    ${d.chat.length ? `<h3>Conversación con el bot de postventa</h3><div class="card chat">${d.chat.map((m) => `<p class="${m.rol === 'bot' ? 'bot' : ''}">${esc(m.texto).slice(0, 600)}</p>`).join('')}</div>` : ''}
    ${d.historial.length ? `<details class="card"><summary>Historial del piso</summary>${d.historial.map((x) => `<div class="small" style="padding:3px 0">${esc(cuando(x.created_at))} · ${esc(ESTADO[x.estado_anterior] || x.estado_anterior || '—')} → <b>${esc(ESTADO[x.estado_nuevo] || x.estado_nuevo)}</b> · ${esc(x.usuario || '')}</div>`).join('')}</details>` : ''}`, 'pisos');

  const recargar = () => { delete S.piso[id]; S.pisos = null; S.hoy = null; vistaPiso(id); };
  if (document.getElementById('pc-caja')) primerContacto(a.id);
  // Orden de las fotos de un piso ya subido (David, 15/12)
  if (document.getElementById('p-orden')) {
    let lista = a.fotos.map((f) => (typeof f === 'string' ? f : f.url));
    const caja = document.getElementById('p-orden'), guardar = document.getElementById('b-orden');
    const pintarFotos = () => {
      caja.innerHTML = lista.map((u, i) => `<div class="mini-foto"><img src="${esc(u)}" alt="" loading="lazy"><span class="num">${i === 0 ? 'Portada' : i + 1}</span>
        <div class="flechas"><button type="button" data-pm="${i}:-1" ${i === 0 ? 'disabled' : ''} aria-label="Antes">‹</button><button type="button" data-pm="${i}:1" ${i === lista.length - 1 ? 'disabled' : ''} aria-label="Después">›</button>${i ? `<button type="button" data-pm="${i}:p">Portada</button>` : ''}</div></div>`).join('');
      caja.querySelectorAll('[data-pm]').forEach((b) => b.onclick = () => {
        const [i, m] = b.dataset.pm.split(':'); const k = Number(i);
        const [u] = lista.splice(k, 1); lista.splice(m === 'p' ? 0 : k + Number(m), 0, u);
        guardar.disabled = false; pintarFotos();
      });
    };
    pintarFotos();
    guardar.onclick = async () => {
      guardar.disabled = true;
      try { await hacer(() => api('fotos_orden', { id: a.id, fotos: lista }), 'Orden guardado'); } catch (_) { guardar.disabled = false; return; }
      delete S.piso[id]; S.pisos = null; vistaPiso(id);
    };
  }
  document.querySelectorAll('[data-paso]').forEach((b) => b.onclick = async () => {
    const [k, estado] = b.dataset.paso.split(':');
    const nota = estado === 'hecho' ? (prompt('¿Algo que apuntar? (opcional: fecha, importe, notaría…)') ?? null) : null;
    if (nota === null && estado === 'hecho') return;
    b.disabled = true;
    try { await hacer(() => api('paso', { id, k, estado, nota: nota || undefined }), estado === 'hecho' ? 'Hecho ✅' : 'Apuntado'); recargar(); } catch (_) { b.disabled = false; }
  });
  document.querySelectorAll('[data-doc]').forEach((b) => b.onclick = () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/pdf,image/*';
    inp.onchange = async () => {
      if (!inp.files[0]) return;
      b.disabled = true; toast('Subiendo…');
      try {
        const ruta = await subirArchivo(inp.files[0], { id, k: b.dataset.doc });
        await hacer(() => api('doc', { id, k: b.dataset.doc, ruta }), 'Documento guardado y paso hecho ✅');
        recargar();
      } catch (_) { b.disabled = false; }
    };
    inp.click();
  });
  document.querySelectorAll('[data-est]').forEach((b) => b.onclick = async () => {
    const ahora = b.dataset.est;
    let motivo;
    if (ahora === 'descartado') { motivo = prompt('¿Por qué se cae o se descarta? (lo verá dirección)'); if (motivo === null) return; }
    else if (!confirm(ahora === 'reservado' ? '¿Lo marcas como reservado? Se abre la postventa a tu nombre.' : '¿Seguro?')) return;
    await hacer(() => api('estado', { id, ahora, motivo }), 'Hecho');
    recargar();
  });
  document.getElementById('f-datos')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const campos = {};
    new FormData(ev.target).forEach((v, k) => { if (String(v) !== String(a[k] ?? '')) campos[k] = v; });
    if (!Object.keys(campos).length) return toast('No has cambiado nada');
    await hacer(() => api('datos', { id, campos }), 'Guardado');
    recargar();
  });
  document.getElementById('b-roles')?.addEventListener('click', async () => {
    const equipo = S.hoy?.equipo || (await api('hoy')).equipo;
    const quien = await elegir('¿Quién lleva la postventa?', equipo);
    if (!quien) return;
    await hacer(() => api('roles', { id, postventa: quien }), 'Cambiado');
    recargar();
  });
  document.getElementById('b-compartir').onclick = async () => {
    const url = `${location.origin}/activo/${a.id}`;
    if (navigator.share) navigator.share({ title: a.titulo || 'Piso', url }).catch(() => {});
    else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); }
  };
}

// ------------------------------------------------------------------ CLIENTES
async function vistaClientes() {
  if (!S.clientes) { marco(cargando, 'clientes'); S.clientes = await api('clientes'); }
  const f = S.fCli;
  const lista = S.clientes.filter((c) => f === 'todos' || c.estado === 'nuevo');
  marco(`<h2>Clientes</h2>
    <div class="seg" role="group" aria-label="Filtro"><button data-f="nuevos" aria-pressed="${f === 'nuevos'}">Por atender (${S.clientes.filter((c) => c.estado === 'nuevo').length})</button><button data-f="todos" aria-pressed="${f === 'todos'}">Todos</button></div>
    ${lista.length ? lista.map(filaCliente).join('') : '<div class="vacio">Nadie esperando. 👌</div>'}
    <p class="muted small">Aquí llegan los interesados de los anuncios y la web, los correos a info@ y los contactos de Instagram y TikTok.</p>`, 'clientes');
  document.querySelectorAll('.seg [data-f]').forEach((b) => b.onclick = () => { S.fCli = b.dataset.f; vistaClientes(); });
  enlazarClientes();
}

// ------------------------------------------------------------------ ALERTAS DE IDEALISTA
const EST_AL = { enviado: 'En captación', evaluado: 'No llega a la nota', descartado: 'Descartado', duplicado: 'Repetido', nuevo: 'Sin evaluar', error: 'Error' };
async function vistaAlertas() {
  if (!S.alertas) { marco(cargando, 'captacion'); S.alertas = await api('alertas'); }
  const f = S.fAl || 'todas';
  const lista = S.alertas.filter((a) => f === 'todas' || (f === 'captacion' ? a.estado === 'enviado' : a.estado !== 'enviado'));
  marco(`<p><a href="#captacion">← Captación</a></p><h2>Alertas de Idealista</h2>
    <p class="muted small">Pisos en venta que han llegado por las alertas en los últimos 4 días. Los que llegan a 7 pasan solos a captación; el resto los puedes pasar a mano.</p>
    <div class="seg" role="group" aria-label="Filtro"><button data-f="todas" aria-pressed="${f === 'todas'}">Todas (${S.alertas.length})</button><button data-f="captacion" aria-pressed="${f === 'captacion'}">En captación</button><button data-f="fuera" aria-pressed="${f === 'fuera'}">Fuera</button></div>
    ${lista.length ? lista.map((a) => `<div class="card"><div style="display:flex;gap:12px;align-items:flex-start">
        <span class="nota ${claseNota(a.nota)}">${a.nota != null ? String(a.nota).replace('.', ',') : '—'}</span>
        <div style="flex:1;min-width:0"><b>${esc(a.municipio || a.titulo || '')}</b>${a.barrio ? ` <span class="muted small">${esc(a.barrio)}</span>` : ''}
          <div class="small">${eur(a.precio)}${a.precio_anterior ? ` <s class="muted">${eur(a.precio_anterior)}</s>` : ''} · ${a.m2 ? a.m2 + ' m²' : ''}${a.habitaciones ? ' · ' + a.habitaciones + ' hab.' : ''}${a.planta ? ' · ' + esc(a.planta) : ''}</div>
          <div class="small muted">${esc(cuando(a.vista_primera))} · ${esc(EST_AL[a.estado] || a.estado)}${a.motivo ? ' · ' + esc(a.motivo) : ''}</div></div></div>
        <div class="botones"><a class="btn linea mini" href="${esc(a.url)}" target="_blank" rel="noopener">Ver anuncio</a>
        ${a.oportunidad_id ? `<a class="btn linea mini" href="#captacion">OP-${a.oportunidad_id}</a>` : `<button class="btn mini" data-pasar="${a.id}">Pasar a captación</button>`}</div></div>`).join('') : '<div class="vacio">Nada en estos días.</div>'}`, 'captacion');
  document.querySelectorAll('.seg [data-f]').forEach((b) => b.onclick = () => { S.fAl = b.dataset.f; vistaAlertas(); });
  document.querySelectorAll('[data-pasar]').forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { const r = await hacer(() => api('alerta_pasar', { id: Number(b.dataset.pasar) })); toast(r.op_id ? `Pasada como OP-${r.op_id}${dir() ? '' : ': la revisa dirección'}` : (r.ya ? `Ya estaba: OP-${r.ya}` : 'Hecho')); } catch (_) { b.disabled = false; return; }
    S.alertas = null; S.caps = null; vistaAlertas();
  });
}

// ------------------------------------------------------------------ SUBIR UN PISO CAPTADO
function vistaSubir(opId) {
  const op = opId && S.caps ? S.caps.find((o) => String(o.id) === String(opId)) : null;
  const campo = (k, t, tipo = 'text', extra = '') => `<label for="a-${k}">${t}</label><input id="a-${k}" name="${k}" type="${tipo}" ${tipo === 'number' ? 'inputmode="decimal"' : ''} ${extra}>`;
  marco(`<p><a href="#pisos">← Pisos</a></p><h2>Subir un piso captado</h2>
    ${op ? `<p class="small muted">De OP-${op.id} · ${esc(op.ciudad || '')}. Lo que ya sabemos del análisis se rellena solo: pon lo que falte o haya cambiado.</p>` : '<p class="small muted">Mismo circuito que por el bot: preparo textos, ficha y dossier, y dirección da el ok antes de publicar.</p>'}
    <div class="card"><b>Pegar todo junto o contarlo en un audio</b><p class="small muted" style="margin:4px 0 8px">Pega las notas o el texto del anuncio, graba un audio contándolo o sube uno que te hayan mandado (WhatsApp → compartir → guardar en Archivos). Relleno yo los campos; luego revísalos.</p>
      <div class="botones" style="margin:0 0 8px"><button class="btn linea mini" id="b-grabar" type="button">🎙 Grabar audio</button><button class="btn linea mini" id="b-subaudio" type="button">Subir un audio</button><input id="a-audio" type="file" accept="audio/*,.m4a,.opus,.ogg,.mp3,.wav" hidden></div>
      <textarea id="a-todo" rows="6" placeholder="Arnedo, calle Mayor 10, 46 m², 1 hab, 4º sin ascensor, piden 50.000 negociable, alquiler 425…"></textarea>
      <button class="btn linea full" id="b-todo" type="button" style="margin-top:8px">Rellenar los campos</button></div>
    <form id="f-alta" class="card">
      <label for="a-fotos" style="margin-top:0">Fotos y vídeos del piso</label><input id="a-fotos" type="file" accept="image/*,video/*" multiple required>
      <p class="small muted" style="margin:4px 0 0">La primera es la portada. Para cambiar el orden, usa las flechas o «Portada» en cada foto.</p>
      <div id="a-orden" class="orden"></div>
      ${campo('ciudad', 'Ciudad', 'text', op ? '' : 'required')}${campo('provincia', 'Provincia', 'text', op ? '' : 'required')}${campo('zona', 'Barrio o zona')}${campo('direccion', 'Dirección (no sale en la web)')}
      ${campo('precio', 'Precio de compra (€)', 'number', op ? '' : 'required')}${campo('alquiler', 'Alquiler (€/mes)', 'number', 'required')}
      ${campo('comunidad', 'Comunidad (€/mes)', 'number', 'required')}${campo('ibi', 'IBI (€/año)', 'number', 'required')}
      ${campo('m2', 'Metros (m²)', 'number')}${campo('habitaciones', 'Habitaciones', 'number')}${campo('banos', 'Baños', 'number')}${campo('planta', 'Planta')}
      <label for="a-ascensor">Ascensor</label><select id="a-ascensor" name="ascensor"><option value="">—</option><option>Sí</option><option>No</option></select>
      ${campo('reforma', 'Puesta a punto (€, 0 si nada)', 'number')}${campo('reforma_desc', 'Qué se arregla')}
      ${campo('vendedor_nombre', 'Vendedor o agencia')}${campo('vendedor_telefono', 'Teléfono del vendedor', 'tel')}
      <label for="a-notas">Notas</label><textarea id="a-notas" name="notas" placeholder="Lo que haga falta saber: estado, por qué es buena oportunidad, si se vende amueblado…"></textarea>
      <button class="btn rojo full" style="margin-top:14px" type="submit">Preparar el anuncio</button>
      <p class="muted small" style="margin:10px 0 0">Tarda un par de minutos: subo las fotos, escribo los textos y la ficha. Luego le llega a dirección para publicarlo.</p>
    </form>`, 'pisos');
  // Orden de las fotos (David, 15/12): miniaturas con flechas; se suben en este orden y la primera es la portada
  let orden = [];
  const pintarOrden = () => {
    const caja = document.getElementById('a-orden');
    caja.innerHTML = orden.map((f, i) => `<div class="mini-foto">${f.type.startsWith('video') ? '<div class="vid">🎬</div>' : `<img src="${f._url}" alt="">`}
      <span class="num">${i === 0 ? 'Portada' : i + 1}</span>
      <div class="flechas"><button type="button" data-mov="${i}:-1" ${i === 0 ? 'disabled' : ''} aria-label="Antes">‹</button><button type="button" data-mov="${i}:1" ${i === orden.length - 1 ? 'disabled' : ''} aria-label="Después">›</button>${i ? `<button type="button" data-mov="${i}:p">Portada</button>` : ''}</div></div>`).join('');
    caja.querySelectorAll('[data-mov]').forEach((b) => b.onclick = () => {
      const [i, m] = b.dataset.mov.split(':'); const k = Number(i);
      const [f] = orden.splice(k, 1);
      orden.splice(m === 'p' ? 0 : k + Number(m), 0, f);
      pintarOrden();
    });
  };
  document.getElementById('a-fotos').onchange = (e) => {
    orden.forEach((f) => URL.revokeObjectURL(f._url));
    orden = [...e.target.files].slice(0, 30).map((f) => Object.assign(f, { _url: URL.createObjectURL(f) }));
    pintarOrden();
  };
  // Audio (David, 15/12): se transcribe, se añade al cuadro y se rellenan los campos
  const usarAudio = async (blob, nombre) => {
    const bt = document.getElementById('b-todo'), ta = document.getElementById('a-todo');
    bt.disabled = true; bt.textContent = 'Transcribiendo el audio…';
    try {
      const b64 = await new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); });
      const { texto } = await api('transcribir', { audio_b64: b64, tipo: blob.type || 'audio/mp4', nombre });
      ta.value = [ta.value.trim(), texto].filter(Boolean).join('\n\n');
      bt.disabled = false; bt.textContent = 'Rellenar los campos';
      bt.click();
    } catch (err) { toast('⚠️ ' + err.message); bt.disabled = false; bt.textContent = 'Rellenar los campos'; }
  };
  document.getElementById('b-subaudio').onclick = () => document.getElementById('a-audio').click();
  document.getElementById('a-audio').onchange = (e) => { const f = e.target.files[0]; if (f) usarAudio(f, f.name); e.target.value = ''; };
  let grab = null;
  document.getElementById('b-grabar').onclick = async (ev) => {
    const b = ev.currentTarget;
    if (grab) { grab.stop(); return; }
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';
      const trozos = [];
      grab = new MediaRecorder(flujo, tipo ? { mimeType: tipo } : undefined);
      grab.ondataavailable = (e) => e.data.size && trozos.push(e.data);
      grab.onstop = () => {
        flujo.getTracks().forEach((t) => t.stop());
        const blob = new Blob(trozos, { type: grab.mimeType || 'audio/mp4' });
        grab = null; b.textContent = '🎙 Grabar audio'; b.classList.remove('rojo');
        if (blob.size > 2000) usarAudio(blob, blob.type.includes('webm') ? 'audio.webm' : 'audio.m4a');
      };
      grab.start(1000);
      b.textContent = '⏹ Parar y usar'; b.classList.add('rojo');
    } catch (_) { toast('⚠️ No puedo usar el micrófono: dale permiso en Ajustes'); grab = null; }
  };
  document.getElementById('b-todo').onclick = async (ev) => {
    const b = ev.currentTarget, texto = document.getElementById('a-todo').value.trim();
    if (!texto) return toast('Pega primero el texto');
    b.disabled = true; b.textContent = 'Leyendo…';
    try {
      const { campos } = await api('leer_alta', { texto });
      let n = 0;
      for (const [k, v] of Object.entries(campos || {})) {
        const el = document.getElementById(`a-${k}`);
        if (el && v !== null && v !== '') { el.value = String(v); n++; }
      }
      toast(n ? `He rellenado ${n} campos: revísalos` : 'No he encontrado datos en el texto');
      document.getElementById('a-fotos').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) { toast('⚠️ ' + err.message); }
    b.disabled = false; b.textContent = 'Rellenar los campos';
  };
  document.getElementById('f-alta').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    try {
      const fotos = [];
      const archivos = orden.length ? orden : [...document.getElementById('a-fotos').files].slice(0, 30);
      for (let i = 0; i < archivos.length; i++) {
        btn.textContent = `Subiendo fotos ${i + 1}/${archivos.length}…`;
        const f = await comprimir(archivos[i]);
        const s = await api('subir_foto', { nombre: f.name });
        const r = await fetch(s.url, { method: 'PUT', headers: { 'content-type': f.type || 'image/jpeg', 'x-upsert': 'true' }, body: f });
        if (!r.ok) throw new Error('No se ha podido subir una foto');
        fotos.push(s.ruta);
      }
      btn.textContent = 'Preparando el anuncio… (1-2 min)';
      const datos = {};
      new FormData(e.target).forEach((v, k) => { if (String(v).trim() !== '') datos[k] = String(v).trim(); });
      const r = await api('alta', { datos, fotos, op_id: op ? op.id : null });
      if (r.error) throw new Error(r.error);
      toast(`Listo: ${r.activo_id} está en revisión por dirección`);
      S.pisos = null; S.hoy = null; location.hash = `#piso/${r.activo_id}`;
    } catch (err) { toast('⚠️ ' + err.message); btn.disabled = false; btn.textContent = 'Preparar el anuncio'; }
  };
}

// ------------------------------------------------------------------ MARKETING (dirección)
const TIPO_MK = { video: '🎬 Vídeo', x: '𝕏 Post', blog: '📝 Blog', correo: '📧 Correo a info@', tarea: '📣 Propuesta', comentario: '💬 Comentario' };
const PIDE_TEXTO = new Set(['re', 'xre', 'bre', 'cambiar']);
// Panel de publicidad (David, 18/12): gasto de hoy y de la semana, por día y por campaña en Meta y X, y qué fuente trae más gente al canal
const FUENTE = { meta: 'Anuncios Meta', x: 'X', instagram: 'Instagram', email: 'Email', web: 'Web', directo: 'Directo', whatsapp: 'WhatsApp', blog: 'Blog', dm: 'Mensajes directos', calculadora: 'Calculadora', seo: 'Google', youtube: 'YouTube', telegram: 'Telegram' };
function htmlPubli(p) {
  const eur = (n) => `${(Number(n) || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  const d7 = p.dias.slice(0, 7);
  const s = (f) => d7.reduce((t, d) => t + (Number(f(d)) || 0), 0);
  const gMeta = s((d) => d.meta), gX = s((d) => d.x);
  const pMeta = s((d) => d.personas.meta), pX = s((d) => d.personas.x), pTot = s((d) => d.personas.total);
  const fuentes = {};
  for (const d of d7) for (const [k, v] of Object.entries(d.personas || {})) if (k !== 'total') fuentes[k] = (fuentes[k] || 0) + Number(v || 0);
  const ranking = Object.entries(fuentes).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const max = ranking[0]?.[1] || 1;
  const coste = (g, n) => n ? eur(g / n) : '—';
  const nombreDia = (f) => new Date(f + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' });
  const fecha = (t) => t ? new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: new Date(t).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined }) : null;
  const ESTADO = { ACTIVE: '● activa', PAUSED: 'pausada', TERMINADA: 'terminada' };
  const finTexto = (c) => c.fin ? (Date.parse(c.fin) < Date.now() ? `terminó el ${fecha(c.fin)}` : `hasta el ${fecha(c.fin)}`) : 'sin fecha de fin';
  const campanas = (lista, red) => (lista || []).length ? lista.map((c) => `<details class="camp" style="padding:8px 0;border-top:1px solid var(--linea, #e5e7eb)">
      <summary style="list-style:none;cursor:pointer"><div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:14px">${esc(c.nombre)}</b><span class="small ${c.estado === 'ACTIVE' ? '' : 'muted'}" style="white-space:nowrap">${ESTADO[c.estado] || esc(String(c.estado).toLowerCase())}</span></div>
      <div class="small muted">${c.euros_dia ? `${eur(c.euros_dia)}/día · ` : ''}hoy ${eur(c.gasto_hoy)} · 7 días <b>${eur(c.gasto_7d)}</b> · ${esc(finTexto(c))}</div>
      <div class="small muted">${(c.impresiones || 0).toLocaleString('es-ES')} impresiones · ${c.clics || 0} clics${c.clics ? ` (${eur(c.gasto_7d / c.clics)}/clic)` : ''}${c.visitas ? ` · ${c.visitas} visitas` : ''}${c.leads ? ` · ${c.leads} altas` : ''}</div></summary>
      <div class="small" style="margin-top:8px;padding:8px 10px;background:var(--fondo2, #f6f7f9);border-radius:10px">
        <div>${c.inicio ? `Empezó el ${esc(fecha(c.inicio))} · ` : ''}${esc(finTexto(c))}</div>
        ${(c.conjuntos || []).length ? `<div style="margin-top:6px"><b>${red === 'X' ? 'Líneas' : 'Conjuntos'}</b>${c.conjuntos.map((k) => `<div class="muted">· ${esc(k.nombre)} — ${k.euros_dia ? `${eur(k.euros_dia)}/día` : k.total ? `${eur(k.total)} en total` : 'sin presupuesto propio'}${k.fin ? `, ${Date.parse(k.fin) < Date.now() ? 'terminó' : 'hasta'} el ${esc(fecha(k.fin))}` : ''} (${esc(ESTADO[k.estado] || String(k.estado).toLowerCase())})</div>`).join('')}</div>` : ''}
        ${(c.anuncios || []).length ? `<div style="margin-top:6px"><b>Anuncios</b> <span class="muted">(7 días)</span>${c.anuncios.map((n) => `<div class="muted">· ${esc(n.nombre)} — ${eur(n.gasto_7d)}, ${n.clics} clics${n.estado !== 'ACTIVE' ? ` (${esc(String(n.estado).toLowerCase().replace(/_/g, ' '))})` : ''}</div>`).join('')}</div>` : ''}
        ${c.estado === 'TERMINADA' ? '' : `<div class="botones" style="margin-top:8px"><button class="btn mini ${c.estado === 'ACTIVE' ? 'linea' : 'verde'}" data-camp="${esc(c.red)}|${esc(c.id)}|${c.estado === 'ACTIVE' ? 'pausar' : 'activar'}">${c.estado === 'ACTIVE' ? 'Pausar campaña' : 'Reactivar campaña'}</button></div>`}
      </div></details>`).join('')
    : `<p class="small muted" style="margin:6px 0 0">Sin campañas activas ni con gasto en ${red} estos 7 días.</p>`;
  return `<div class="card"><dl class="kv">
      <dt>Hoy</dt><dd>${eur(p.hoy.meta + p.hoy.x)} · Meta ${eur(p.hoy.meta)} · X ${eur(p.hoy.x)}</dd>
      <dt>7 días</dt><dd><b>${eur(gMeta + gX)}</b> · Meta ${eur(gMeta)} · X ${eur(gX)}</dd>
      <dt>Coste por persona al canal</dt><dd>Meta ${coste(gMeta, pMeta)} (${pMeta}) · X ${coste(gX, pX)} (${pX})</dd></dl></div>
    <div class="card"><b>Qué trae más gente al canal</b> <span class="small muted">· 7 días, ${pTot} personas</span>
      ${ranking.map(([k, v]) => `<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><span class="small" style="width:118px;flex:none">${esc(FUENTE[k] || k)}</span>
        <span style="flex:1;height:10px;background:var(--fondo2, #f1f2f4);border-radius:5px;overflow:hidden"><span style="display:block;height:100%;width:${Math.max(3, Math.round(v / max * 100))}%;background:${k === 'meta' || k === 'x' ? 'var(--rojo, #e31e24)' : '#6b7280'}"></span></span>
        <span class="small" style="width:34px;text-align:right">${v}</span></div>`).join('') || '<p class="small muted">Aún sin datos.</p>'}
      <p class="small muted" style="margin:8px 0 0">En rojo, lo que viene de anuncios.</p></div>
    <div class="card"><b>Día a día</b>
      <table class="small" style="width:100%;border-collapse:collapse;margin-top:6px"><tr class="muted"><td></td><td style="text-align:right">Meta</td><td style="text-align:right">X</td><td style="text-align:right">Personas</td></tr>
      ${d7.map((d) => `<tr style="border-top:1px solid var(--linea, #e5e7eb)"><td style="padding:5px 0">${esc(nombreDia(d.fecha))}</td><td style="text-align:right">${eur(d.meta)}</td><td style="text-align:right">${eur(d.x)}</td>
        <td style="text-align:right">${d.personas.total != null ? `<b>${d.personas.total}</b> <span class="muted">(${d.personas.meta || 0}·${d.personas.x || 0})</span>` : '<span class="muted">—</span>'}</td></tr>`).join('')}
      </table><p class="small muted" style="margin:6px 0 0">Personas: total al canal (de Meta · de X). Las de hoy salen mañana.</p></div>
    <div class="card"><b>Campañas de Meta</b>${p.meta.error ? `<p class="small" style="color:var(--rojo-o)">No he podido leer Meta: ${esc(p.meta.error)}</p>` : campanas(p.meta.campanas, 'Meta')}</div>
    <div class="card"><b>Campañas de X</b>${p.x.error ? `<p class="small" style="color:var(--rojo-o)">No he podido leer X: ${esc(p.x.error)}</p>` : campanas(p.x.campanas, 'X')}</div>`;
}
function enlazarPubli() {
  document.querySelectorAll('[data-camp]').forEach((b) => b.onclick = async () => {
    const [red, id, op] = b.dataset.camp.split('|');
    const nombre = b.closest('details')?.querySelector('summary b')?.textContent || 'la campaña';
    if (!confirm(op === 'pausar' ? `¿Pauso «${nombre}»? Deja de gastar ya.` : `¿Reactivo «${nombre}»? Vuelve a gastar con su presupuesto.`)) return;
    b.disabled = true;
    try {
      await api('publicidad_campana', { red, id, op });
      toast(op === 'pausar' ? 'Campaña pausada' : 'Campaña reactivada');
      S.publi = null; vistaMarketing();
    } catch (e) { toast('⚠️ ' + e.message); b.disabled = false; }
  });
}
async function vistaMarketing() {
  if (!S.mk) { marco(cargando, 'marketing'); S.mk = await api('marketing'); }
  const { items, dias } = S.mk;
  const sum = (k) => dias.slice(0, 7).reduce((t, d) => t + (Number(d[k]) || 0), 0);
  const semana = sum('total'), gasto = sum('gasto_meta');
  marco(`<h2>Marketing</h2>
    <div class="card"><dl class="kv"><dt>Al canal, 7 días</dt><dd>${semana} personas${dias[0] ? ` · ayer ${dias[0].total ?? '—'}` : ''}</dd>
      <dt>Por dónde</dt><dd>Meta ${sum('meta')} · X ${sum('x')} · Instagram ${sum('instagram')} · email ${sum('email')} · web ${sum('web')}</dd>
      <dt>Gasto Meta</dt><dd>${gasto.toLocaleString('es-ES', { maximumFractionDigits: 2 })} € en 7 días</dd></dl></div>
    <h3>Publicidad</h3>
    <div id="mk-publi"><div class="card"><p class="muted">Cargando gasto y campañas de Meta y X…</p></div></div>
    <h3>Necesita tu OK${items.length ? `<span class="n">${items.length}</span>` : ''}</h3>
    ${items.length ? items.map((it, i) => `<div class="card">
      <div class="small muted">${esc(TIPO_MK[it.tipo] || it.tipo)} · ${esc(cuando(it.fecha))}${it.publicar_at ? ' · sale ' + esc(cuando(it.publicar_at)) : ''}</div>
      <b>${esc(it.titulo || '')}</b>
      ${it.video ? `<video src="${esc(it.video)}" controls playsinline preload="none" style="width:100%;max-height:420px;border-radius:12px;margin-top:8px;background:#000"></video>` : ''}
      ${(it.imagenes || []).length ? `<div style="display:flex;gap:6px;overflow-x:auto;margin-top:8px">${it.imagenes.map((u) => `<img src="${esc(u)}" alt="" style="height:150px;border-radius:10px">`).join('')}</div>` : ''}
      ${it.resumen ? `<p class="small muted" style="margin:6px 0 0">${esc(it.resumen)}</p>` : ''}
      ${it.completo ? `<details style="margin-top:6px"><summary class="small"><b>Ver el correo completo</b></summary><div class="small" style="white-space:pre-wrap;margin-top:6px;max-height:60vh;overflow:auto">${esc(it.completo)}</div></details>` : ''}
      ${it.opciones?.length ? `<ol class="small" style="margin:8px 0 0;padding-left:20px">${it.opciones.map((o) => `<li style="margin-bottom:4px">${esc(o)}</li>`).join('')}</ol>` : ''}
      ${it.texto ? `<details style="margin-top:6px"${it.tipo === 'x' || it.tipo === 'correo' ? ' open' : ''}><summary class="small">Texto</summary><p style="white-space:pre-wrap;font-size:14px;margin:6px 0 0">${esc(it.texto)}</p></details>` : ''}
      ${it.falta ? `<p class="small" style="color:var(--rojo-o);margin:6px 0 0">Falta: ${esc(it.falta)}</p>` : ''}
      ${it.enlace ? `<a class="small" href="${esc(it.enlace)}" target="_blank" rel="noopener">Abrir</a>` : ''}
      <div class="botones">${it.botones.map(([op, t], j) => `<button class="btn mini ${j === 0 ? 'verde' : 'linea'}" data-mk="${i}:${op}">${esc(t)}</button>`).join('')}</div></div>`).join('') : '<div class="vacio">Nada pendiente. 👌</div>'}
    <h3>Habla con el equipo de marketing</h3>
    <div class="card"><div class="chat" id="mk-chat"><p class="muted">Cargando…</p></div>
      <form id="f-mk" style="margin-top:8px"><textarea id="mk-txt" placeholder="Ej.: pausa el anuncio de la guía · hazme dos anuncios nuevos con el piso de Tortosa · ¿cómo va X esta semana?"></textarea>
      <button class="btn full" style="margin-top:8px" type="submit">Enviar a los agentes</button></form>
      <p class="small muted" style="margin:6px 0 0">Es lo mismo que escribir en el grupo de Marketing: contestan allí y aquí.</p></div>
    <h3>Vídeo de Escuela CUS</h3>
    <form id="f-esc" class="card"><input id="esc-tema" placeholder="Tema (vacío = que elija el agente)"><button class="btn linea full" style="margin-top:8px" type="submit">Hacer vídeo ahora</button></form>`, 'marketing');
  document.querySelectorAll('[data-mk]').forEach((b) => b.onclick = async () => {
    const [i, op] = b.dataset.mk.split(':');
    const it = items[Number(i)];
    let texto;
    if (PIDE_TEXTO.has(op)) { texto = prompt('¿Qué cambio? (como lo dirías en el grupo)'); if (!texto) return; }
    b.disabled = true;
    try {
      const r = await api('mk_boton', { tipo: it.tipo, id: it.id, op, texto });
      toast(r.resultado ? String(r.resultado).slice(0, 140) : PIDE_TEXTO.has(op) ? 'Pedido: en unos minutos llega la versión nueva' : 'Hecho');
    } catch (e) { toast('⚠️ ' + e.message); b.disabled = false; return; }
    S.mk = null; setTimeout(vistaMarketing, 800);
  });
  const cajaPubli = document.getElementById('mk-publi');
  if (cajaPubli) {
    if (S.publi && Date.now() - S.publi.t < 5 * 60_000) { cajaPubli.innerHTML = htmlPubli(S.publi.d); enlazarPubli(); }
    else api('publicidad_panel').then((d) => { S.publi = { t: Date.now(), d }; const c = document.getElementById('mk-publi'); if (c) { c.innerHTML = htmlPubli(d); enlazarPubli(); } })
      .catch((e) => { const c = document.getElementById('mk-publi'); if (c) c.innerHTML = `<div class="card"><p class="small" style="color:var(--rojo-o)">No he podido leer la publicidad: ${esc(e.message)}</p></div>`; });
  }
  const pintarChat = (lista) => {
    const c = document.getElementById('mk-chat');
    if (!c) return;
    c.innerHTML = lista.map((m) => `<p class="${m.rol === 'agente' ? 'bot' : ''}"><b>${esc(m.rol === 'agente' ? (m.autor || 'agente') : (m.autor || ''))}</b> · <span class="muted">${esc(cuando(m.created_at))}</span><br>${esc(String(m.texto || '').replace(/<[^>]+>/g, '')).slice(0, 1200)}</p>`).join('') || '<p class="muted">Aún no hay mensajes.</p>';
    c.scrollTop = c.scrollHeight;
  };
  api('mk_chat').then(pintarChat).catch(() => {});
  document.getElementById('f-mk').onsubmit = async (e) => {
    e.preventDefault();
    const t = document.getElementById('mk-txt').value.trim(); if (!t) return;
    const btn = e.target.querySelector('button'); btn.disabled = true;
    try { pintarChat(await api('mk_chat', { texto: t })); document.getElementById('mk-txt').value = ''; toast('Enviado. Contestan en un momento.'); setTimeout(() => api('mk_chat').then(pintarChat).catch(() => {}), 20000); }
    catch (err) { toast('⚠️ ' + err.message); }
    btn.disabled = false;
  };
  document.getElementById('f-esc').onsubmit = async (e) => {
    e.preventDefault();
    await hacer(() => api('escuela', { tema: document.getElementById('esc-tema').value.trim() || undefined }), 'En marcha: en unos 10 min llega para aprobar');
  };
}

// ------------------------------------------------------------------ PRIMER CONTACTO con los interesados de un piso (David, 16/12)
const aBase64 = (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = ko; r.readAsDataURL(blob); });
function grabadora(boton, alTerminar) {
  let grab = null;
  boton.onclick = async () => {
    if (grab) { grab.stop(); return; }
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tipo = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';
      const trozos = [];
      grab = new MediaRecorder(flujo, tipo ? { mimeType: tipo } : undefined);
      grab.ondataavailable = (e) => e.data.size && trozos.push(e.data);
      grab.onstop = () => { flujo.getTracks().forEach((t) => t.stop()); const blob = new Blob(trozos, { type: grab.mimeType || 'audio/mp4' }); grab = null; boton.textContent = '🎙 Grabar audio'; boton.classList.remove('rojo'); if (blob.size > 2000) alTerminar(blob); };
      grab.start(1000); boton.textContent = '⏹ Parar'; boton.classList.add('rojo');
    } catch (_) { toast('⚠️ No puedo usar el micrófono: dale permiso en Ajustes'); grab = null; }
  };
}
async function primerContacto(id) {
  const caja = document.getElementById('pc-cuerpo'); if (!caja) return;
  let d;
  try { d = await api('primer_contacto_pendientes', { id }); } catch (e) { caja.textContent = '⚠️ ' + e.message; return; }
  const pc = d.primer_contacto, pend = d.pendientes || [];
  let audioNuevo = null;
  caja.className = '';
  caja.innerHTML = `${pc?.audio_url ? `<audio controls src="${esc(pc.audio_url)}" style="width:100%;margin-bottom:6px"></audio>` : ''}
    <textarea id="pc-texto" rows="7" placeholder="Hola, soy… Te cuento lo principal del piso…">${esc(pc?.texto || '')}</textarea>
    ${pc ? `<p class="small muted" style="margin:4px 0 0">Guardado por ${esc(pc.autor)} · ${esc(cuando(pc.at))}${pc.audio_url ? ' · con audio' : ''}</p>` : ''}
    <div class="botones"><button class="btn linea mini" id="pc-grabar" type="button">🎙 Grabar audio</button><button class="btn linea mini" id="pc-subir" type="button">Subir un audio</button><input id="pc-file" type="file" accept="audio/*,.m4a,.opus,.ogg,.mp3,.wav" hidden>
      ${pc?.audio_url ? '<button class="btn linea mini" id="pc-quitar" type="button">Quitar audio</button>' : ''}<button class="btn mini" id="pc-guardar" type="button">Guardar mensaje</button></div>
    <p class="small" id="pc-nuevo" style="margin:6px 0 0"></p>
    ${pc ? `<label class="fila" style="cursor:pointer;margin-top:8px;border:1px solid var(--linea);border-radius:12px;padding:10px"><input type="checkbox" id="pc-auto" ${pc.auto ? 'checked' : ''} style="width:auto;margin-right:10px"><div class="txt"><b>Responder automáticamente</b><small>A cada interesado nuevo de este piso le llega este mensaje al momento, sin que nadie lo pulse (de 9:00 a 22:00; los de la noche, a las 9:00).</small></div></label>` : ''}
    <h3 style="margin-top:14px">Sin contestar${pend.length ? `<span class="n">${pend.length}</span>` : ''}</h3>
    ${pend.length ? pend.map((p) => `<label class="fila" style="cursor:pointer"><input type="checkbox" checked data-pc="${esc(p.tipo)}:${esc(p.id)}" style="width:auto;margin-right:10px"><div class="txt"><b>${esc(p.nombre || '—')}</b><small>${esc(p.tipo === 'correo' ? 'Correo a info@' : 'Formulario «Me interesa»')} · por ${esc(p.canal)} · ${esc(cuando(p.cuando))}</small></div></label>`).join('')
      + `<button class="btn verde full" id="pc-enviar" type="button" style="margin-top:8px" ${pc ? '' : 'disabled'}>Enviar a los marcados</button>${pc ? '' : '<p class="small muted">Guarda primero el mensaje.</p>'}`
      : '<div class="vacio">No hay nadie pendiente de este piso.</div>'}`;
  const marcarNuevo = (blob) => { audioNuevo = blob; document.getElementById('pc-nuevo').textContent = '🎧 Audio nuevo listo: pulsa «Guardar mensaje».'; };
  grabadora(document.getElementById('pc-grabar'), marcarNuevo);
  document.getElementById('pc-subir').onclick = () => document.getElementById('pc-file').click();
  document.getElementById('pc-file').onchange = (e) => { const f = e.target.files[0]; if (f) marcarNuevo(f); };
  const quitar = document.getElementById('pc-quitar');
  if (quitar) quitar.onclick = async () => { await hacer(() => api('primer_contacto_guardar', { id, texto: document.getElementById('pc-texto').value, quitar_audio: true }), 'Audio quitado'); primerContacto(id); };
  document.getElementById('pc-guardar').onclick = async (ev) => {
    const b = ev.currentTarget; b.disabled = true; b.textContent = audioNuevo ? 'Subiendo el audio…' : 'Guardando…';
    try {
      const extra = audioNuevo ? { audio_b64: await aBase64(audioNuevo), tipo: audioNuevo.type || 'audio/mp4' } : {};
      await api('primer_contacto_guardar', { id, texto: document.getElementById('pc-texto').value, ...extra });
      toast('Mensaje guardado'); primerContacto(id);
    } catch (e) { toast('⚠️ ' + e.message); b.disabled = false; b.textContent = 'Guardar mensaje'; }
  };
  const auto = document.getElementById('pc-auto');
  if (auto) auto.onchange = async () => {
    if (auto.checked && !confirm('¿Activo la respuesta automática? A partir de ahora, a cada interesado nuevo de este piso le llegará este mensaje sin revisarlo.')) { auto.checked = false; return; }
    try { await api('primer_contacto_auto', { id, auto: auto.checked }); toast(auto.checked ? 'Respuesta automática activada' : 'Respuesta automática parada'); } catch (e) { toast('⚠️ ' + e.message); auto.checked = !auto.checked; }
  };
  const env = document.getElementById('pc-enviar');
  if (env) env.onclick = async () => {
    const solo = [...document.querySelectorAll('[data-pc]:checked')].map((c) => c.dataset.pc);
    if (!solo.length) return toast('Marca a quién enviarlo');
    if (!confirm(`¿Envío el mensaje del piso a ${solo.length} ${solo.length === 1 ? 'persona' : 'personas'}, cada una por su canal?`)) return;
    env.disabled = true; env.textContent = 'Enviando…';
    try {
      const r = await api('primer_contacto_enviar', { id, solo });
      const mal = (r.resultados || []).filter((x) => !x.ok);
      toast(`Enviado a ${r.enviados}${mal.length ? ` · ${mal.length} sin enviar: ${mal.map((x) => `${x.nombre} (${x.error})`).join(', ')}` : ''}`);
      S.clientes = null; S.hoy = null; delete S.piso[id]; vistaPiso(id);   // recarga la ficha: los interesados pasan a atendidos
    } catch (e) { toast('⚠️ ' + e.message); env.disabled = false; env.textContent = 'Enviar a los marcados'; }
  };
}

// ------------------------------------------------------------------ ADMINISTRACIÓN (dirección)
const eur2 = (n) => (n == null || isNaN(Number(n))) ? '—' : Number(n).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
async function vistaAdmin() {
  if (!S.adm) { marco(cargando, 'mas'); S.adm = await api('admin'); }
  const a = S.adm, t = a.trimestre;
  const GRAV = { alta: '🔴', media: '🟠', baja: '⚪' };
  marco(`<p><a href="#mas">← Más</a></p><h2>Administración</h2>
    <form id="f-doc" class="card"><b>Subir una factura o ticket</b><p class="small muted" style="margin:4px 0 8px">Foto o PDF: lo leo y lo registro como en el grupo de Administración.</p>
      <input id="doc-f" type="file" accept="application/pdf,image/*" required><input id="doc-n" placeholder="Nota (opcional): «es de la reforma de Siero», «comida con cliente»…" style="margin-top:8px">
      <button class="btn full" style="margin-top:8px" type="submit">Registrar</button></form>
    <div class="card"><dl class="kv"><dt>Trimestre (desde ${esc(cuando(t.desde))})</dt><dd>Ingresos ${eur2(t.ingresos)} · gastos ${eur2(t.gastos)}</dd>
      <dt>IVA</dt><dd>Repercutido ${eur2(t.iva_repercutido)} · soportado ${eur2(t.iva_soportado)} → <b>${eur2(t.iva_repercutido - t.iva_soportado)}</b></dd>
      ${a.prestamo ? `<dt>Préstamo</dt><dd>Próxima cuota ${eur2(a.prestamo.cuota)} el ${esc(cuando(a.prestamo.fecha))}</dd>` : ''}
      <dt>Banco</dt><dd>${a.movimientos_sin_cuadrar} movimientos sin cuadrar</dd></dl></div>
    ${a.vencimientos.length ? `<h3>Próximos impuestos</h3>${a.vencimientos.map((v) => `<div class="fila"><div class="txt"><b>Modelo ${esc(v.modelo)} · ${esc(v.periodo || '')}</b><small>Hasta el ${esc(cuando(v.fecha_limite))}${v.importe ? ' · ' + eur2(v.importe) : ''} · ${esc(v.estado || '')}</small></div></div>`).join('')}` : ''}
    <h3>Honorarios por cobrar${a.cobros.length ? `<span class="n">${a.cobros.length}</span>` : ''}</h3>
    ${a.cobros.length ? a.cobros.map((c) => `<a class="fila" href="#piso/${esc(c.activo_id)}"><div class="txt"><b>${eur(c.importe)} · ${esc(c.que)}</b><small>${esc(c.etiqueta)}${c.comprador ? ' · ' + esc(c.comprador) : ''}${c.lleva ? ' · ' + esc(c.lleva) : ''}</small></div><span class="chev">›</span></a>`).join('') : '<div class="vacio">Nada pendiente de cobrar.</div>'}
    <h3>Incidencias abiertas${a.incidencias.length ? `<span class="n">${a.incidencias.length}</span>` : ''}</h3>
    ${a.incidencias.length ? a.incidencias.map((i) => `<div class="card"><b>${GRAV[i.gravedad] || ''} ${esc(i.titulo)}</b>${i.detalle ? `<p class="small muted" style="margin:4px 0 0">${esc(i.detalle).slice(0, 400)}</p>` : ''}
      <div class="botones"><button class="btn verde mini" data-inc="${i.id}:resuelta">Resuelta</button><button class="btn linea mini" data-inc="${i.id}:descartada">Descartar</button></div></div>`).join('') : '<div class="vacio">Ninguna. 👌</div>'}
    <h3>Últimas facturas</h3>
    ${a.facturas.map((f) => `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(f.nombre || '—')}</b><b>${eur2(f.total)}</b></div>
      <div class="small muted">${f.tipo === 'emitida' ? 'Emitida' : 'Recibida'} · ${esc(cuando(f.fecha))}${f.piso ? ' · ' + esc(f.piso) : ''}${f.concepto ? ' · ' + esc(f.concepto).slice(0, 80) : ''}</div>
      <div class="botones">${f.url ? `<a class="btn linea mini" href="${esc(f.url)}" target="_blank" rel="noopener">Ver</a>` : ''}${f.tipo === 'recibida' ? `<button class="btn linea mini" data-fac="${f.id}:cor">Corregir</button><button class="btn linea mini" data-fac="${f.id}:reforma">Reforma cliente</button><button class="btn linea mini" data-fac="${f.id}:atencion">Atención clientes</button><button class="btn linea mini" data-fac="${f.id}:del">Borrar</button>` : ''}</div></div>`).join('')}`, 'mas');
  document.querySelectorAll('[data-inc]').forEach((b) => b.onclick = async () => {
    const [id, estado] = b.dataset.inc.split(':'); b.disabled = true;
    await hacer(() => api('admin_incidencia', { id: Number(id), estado }), estado === 'resuelta' ? 'Resuelta' : 'Descartada');
    S.adm = null; vistaAdmin();
  });
  document.querySelectorAll('[data-fac]').forEach((b) => b.onclick = async () => {
    const [id, op] = b.dataset.fac.split(':');
    let texto;
    if (op === 'cor') { texto = prompt('¿Qué hay que cambiar? (fecha, importe, proveedor, piso…)'); if (!texto) return; }
    if (op === 'del' && !confirm('¿Anular este registro?')) return;
    b.disabled = true;
    await hacer(() => api('admin_factura', { id: Number(id), op, texto }), 'Hecho');
    S.adm = null; setTimeout(vistaAdmin, op === 'cor' ? 4000 : 300);
  });
  document.getElementById('f-doc').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Leyendo la factura…';
    try {
      const ruta = await subirArchivo(document.getElementById('doc-f').files[0], { para: 'admin' });
      const r = await api('admin_doc', { ruta, nota: document.getElementById('doc-n').value.trim() || undefined });
      if (r.error) throw new Error(r.error);
      toast(`Registrada (#${r.id}). La tarjeta sale también en el grupo de Administración.`);
      S.adm = null; vistaAdmin();
    } catch (err) { toast('⚠️ ' + err.message); btn.disabled = false; btn.textContent = 'Registrar'; }
  };
}

// ------------------------------------------------------------------ EL EQUIPO (dirección)
async function vistaEquipo() {
  if (!S.eq) { marco(cargando, 'mas'); S.eq = await api('equipo'); }
  marco(`<p><a href="#mas">← Más</a></p><h2>El equipo</h2>
    ${S.eq.map((e) => `<details class="card"><summary><b>${esc(e.nombre)}</b> <span class="small muted">· ${e.pisos.length} pisos · ${e.pasos} pasos de postventa · ${e.llamando} llamando${e.clientes ? ` · <span style="color:var(--rojo-o)">${e.clientes} clientes sin atender</span>` : ''}</span>
        ${!e.tiene_email ? '<div class="small" style="color:var(--rojo-o)">Sin email: aún no puede entrar en la app</div>' : ''}</summary>
      <div class="small muted" style="margin:6px 0">Captados este mes: ${e.captados_mes} · movimientos en captación (7 días): ${e.movimiento_7d}</div>
      ${e.pisos.length ? e.pisos.map((p) => `<a class="fila" href="#piso/${esc(p.id)}"><div class="txt"><b>${esc(p.etiqueta)}</b><small>${esc(ESTADO[p.status] || p.status)}${p.siguiente ? ' · siguiente: ' + esc(p.siguiente) : ''}</small></div><span class="chev">›</span></a>`).join('') : '<p class="small muted">No lleva pisos ahora mismo.</p>'}
    </details>`).join('')}`, 'mas');
}

// ------------------------------------------------------------------ MÁS
function vistaMas() {
  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  marco(`<h2>Más</h2>
    <div class="card"><b>${esc(S.yo?.nombre || '')}</b><div class="muted small">${S.yo?.rol === 'direccion' ? 'Dirección' : 'Comercial'}</div>
      <div class="botones"><button class="btn linea mini" id="b-clave">Poner o cambiar contraseña</button><button class="btn linea mini" id="b-salir">Cerrar sesión</button></div></div>
    <div class="card" id="c-push"><b>Avisos en este móvil</b><p class="small muted" style="margin:6px 0 8px">Pisos nuevos para llamar, clientes interesados y lo que tengas que revisar.</p>
      ${!('PushManager' in window) ? `<p class="small">${esIOS && !instalada ? 'En iPhone los avisos solo funcionan con la app añadida a la pantalla de inicio: ábrela desde el icono.' : 'Este navegador no admite avisos.'}</p>`
        : Notification.permission === 'denied' ? '<p class="small">Los avisos están bloqueados. Actívalos en Ajustes → Notificaciones → CreandoUnSueldo.</p>'
        : '<button class="btn mini" id="b-push">Activar avisos</button>'}</div>
    ${instalada ? '' : `<div class="card"><b>Tenla como una app en el móvil</b><p class="small muted" style="margin:6px 0 0">${esIOS ? 'En Safari: botón Compartir → «Añadir a pantalla de inicio».' : 'En Chrome: menú ⋮ → «Instalar aplicación» o «Añadir a pantalla de inicio».'}</p></div>`}
    ${dir() ? `<a class="fila" href="#admin"><div class="txt"><b>Administración</b><small>Facturas, incidencias, impuestos, cobros de honorarios</small></div><span class="chev">›</span></a>
      <a class="fila" href="#equipo"><div class="txt"><b>El equipo</b><small>Qué tiene pendiente cada comercial</small></div><span class="chev">›</span></a>` : ''}
    <div class="card"><b>Telegram sigue funcionando</b><p class="small muted" style="margin:6px 0 0">Todo lo que hagas aquí sale también en los grupos y en el bot, y al revés: es lo mismo por dentro.</p></div>`, 'mas');
  document.getElementById('b-salir').onclick = async () => { await sb.auth.signOut(); location.hash = ''; pintarLogin(); };
  document.getElementById('b-clave').onclick = () => pedirClave();
  const bp = document.getElementById('b-push');
  if (bp) {
    estadoPush().then((on) => { if (on) { bp.textContent = 'Avisos activados ✓ · probar'; } });
    bp.onclick = async () => { bp.disabled = true; try { await activarPush(); toast('Hecho: te acaba de llegar un aviso de prueba'); bp.textContent = 'Avisos activados ✓ · probar'; } catch (e) { toast('⚠️ ' + e.message); } bp.disabled = false; };
  }
}

// ------------------------------------------------------------------ avisos push y contraseña
const b64u = (t) => { const p = '='.repeat((4 - t.length % 4) % 4); const r = atob((t + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
async function estadoPush() {
  try { const reg = await navigator.serviceWorker.ready; return !!(await reg.pushManager.getSubscription()) && Notification.permission === 'granted'; } catch (_) { return false; }
}
async function activarPush() {
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') throw new Error('No has dado permiso para los avisos');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) { const { clave } = await api('push_clave'); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(clave) }); }
  const r = await api('push_alta', { sub: sub.toJSON(), ua: navigator.userAgent });
  if (!r.enviados) throw new Error('Te he apuntado, pero el aviso de prueba no ha salido. Vuelve a probar en un rato.');
}
function pedirClave(titulo = 'Pon tu contraseña') {
  const h = document.createElement('div'); h.className = 'hoja';
  h.innerHTML = `<form class="panel" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><h4>${esc(titulo)}</h4>
    <p class="small muted" style="margin:0 0 8px">Con ella entras con tu email aunque no te llegue el enlace (también desde el icono del iPhone).</p>
    <input id="nc1" type="password" autocomplete="new-password" placeholder="Contraseña (mínimo 8)" minlength="8" required>
    <input id="nc2" type="password" autocomplete="new-password" placeholder="Repítela" minlength="8" required style="margin-top:8px">
    <button class="btn rojo full" style="margin-top:10px" type="submit">Guardar contraseña</button>
    <button class="btn linea full" style="margin-top:8px" type="button" id="nc-no">Cancelar</button></form>`;
  document.body.append(h);
  h.querySelector('#nc-no').onclick = () => h.remove();
  h.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const a = h.querySelector('#nc1').value, b = h.querySelector('#nc2').value;
    if (a !== b) return toast('No coinciden');
    const { error } = await sb.auth.updateUser({ password: a });
    if (error) return toast('⚠️ ' + (/weak|short|least/i.test(error.message) ? 'Demasiado corta o sencilla' : error.message));
    h.remove(); toast('Contraseña guardada'); if (ruta() === 'mas') vistaMas();
  };
  h.querySelector('#nc1').focus();
}

// ------------------------------------------------------------------ hoja para elegir
function elegir(titulo, opciones, libre = false, sinCancelar = false) {
  return new Promise((res) => {
    const h = document.createElement('div'); h.className = 'hoja';
    h.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><h4>${esc(titulo)}</h4>
      ${opciones.map((o, i) => `<button class="btn linea full" style="margin-bottom:8px" data-i="${i}">${esc(o)}</button>`).join('')}
      ${libre ? `<input id="h-otro" placeholder="Otro motivo…" style="margin-top:4px"><button class="btn full" style="margin-top:8px" id="h-ok">Usar este motivo</button>` : ''}
      ${sinCancelar ? '' : '<button class="btn linea full" style="margin-top:8px" id="h-no">Cancelar</button>'}</div>`;
    const cerrar = (v) => { h.remove(); res(v); };
    h.addEventListener('click', (e) => { if (e.target === h) cerrar(null); });
    h.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => cerrar(opciones[Number(b.dataset.i)]));
    h.querySelector('#h-no')?.addEventListener('click', () => cerrar(null));
    h.querySelector('#h-ok')?.addEventListener('click', () => { const v = h.querySelector('#h-otro').value.trim(); if (v) cerrar(v); });
    document.body.append(h);
    h.querySelector('button').focus();
  });
}

// ------------------------------------------------------------------ arranque
async function arrancar() {
  const { data: { session } } = await sb.auth.getSession();
  // Enlace del email ya usado o sustituido por otro más nuevo: Supabase vuelve con #error_code=otp_expired
  const err = new URLSearchParams(location.hash.slice(1));
  if (!session && err.get('error_code')) {
    history.replaceState(null, '', location.pathname);
    return pintarLogin(err.get('error_code') === 'otp_expired'
      ? 'Ese enlace ya no vale: se usó o pediste otro después. Pide uno nuevo con «Mándame un enlace» y abre solo el último email.'
      : `No se pudo entrar con el enlace (${err.get('error_description') || err.get('error_code')}). Pide uno nuevo.`);
  }
  if (!session) return pintarLogin();
  S.sinAcceso = null;
  pintar();
}
addEventListener('hashchange', () => { scrollTo(0, 0); pintar(); });
// iPhone (app en pantalla de inicio): al cerrar el teclado a veces no recupera la altura y el menú de abajo flota.
// Al perder el foco se fuerza a recalcular.
// Menú de abajo flotando a media pantalla en el iPhone (app en pantalla de inicio): tras el teclado, una llamada o
// volver de otra app, iOS a veces deja el viewport encogido y lo «fijo abajo» se queda arriba. Se mide dónde acaba
// de verdad la pantalla visible y se recoloca el menú ahí (David, 13 y 15/12).
const escribiendo = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
function ajustarMenu() {
  const nav = document.querySelector('.tabs'); const vv = window.visualViewport;
  if (!nav) return;
  if (escribiendo() || !vv) { nav.style.transform = ''; return; }
  nav.style.transform = '';
  const fondo = Math.max(vv.height + vv.offsetTop, window.innerHeight);
  const hueco = Math.round(fondo - nav.getBoundingClientRect().bottom);
  if (Math.abs(hueco) > 3) nav.style.transform = `translateY(${hueco}px)`;
}
function despertarViewport() {   // volver a poner la etiqueta viewport obliga a iOS a recalcular el tamaño
  const m = document.querySelector('meta[name=viewport]'); if (!m) return;
  const c = m.content; m.content = c + ',maximum-scale=1'; requestAnimationFrame(() => { m.content = c; setTimeout(ajustarMenu, 60); });
}
addEventListener('focusout', () => setTimeout(() => { if (!escribiendo()) { const y = scrollY; scrollTo(0, y + 1); scrollTo(0, y); despertarViewport(); } }, 120));
['resize', 'orientationchange', 'pageshow', 'scroll'].forEach((ev) => addEventListener(ev, () => requestAnimationFrame(ajustarMenu), { passive: true }));
window.visualViewport?.addEventListener('resize', () => requestAnimationFrame(ajustarMenu));
window.visualViewport?.addEventListener('scroll', () => requestAnimationFrame(ajustarMenu));
document.addEventListener('visibilitychange', () => { if (!document.hidden) { despertarViewport(); setTimeout(ajustarMenu, 400); } });
setInterval(ajustarMenu, 1500);
sb.auth.onAuthStateChange((ev) => {
  if (ev === 'PASSWORD_RECOVERY') { setTimeout(() => pedirClave('Pon tu nueva contraseña'), 600); return; }
  if (ev === 'SIGNED_IN' && !S.yo) arrancar();
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/equipo/sw.js').catch(() => {});
arrancar();
