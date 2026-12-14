/* Utilidades de interfaz. Todo texto se inserta como nodo, nunca como HTML. */
'use strict';
function el(tag, attrs = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, '');
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...hijos.flat().filter(h => h != null && h !== false));
  return n;
}
const fecha = iso => iso ? new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '—';
const fechaCorta = iso => iso ? new Date(iso).toLocaleDateString('es-MX') : '';

function aviso(mensaje, tipo = 'ok') {
  const n = el('p', { class: `aviso ${tipo}`, role: tipo === 'error' ? 'alert' : 'status' }, mensaje);
  const m = document.getElementById('modal');
  let zona = document.getElementById('avisos');
  if (m.open && tipo === 'error') { zona = m; m.querySelector('.aviso')?.remove(); } // el diálogo tapa los avisos normales
  else while (zona.children.length > 1) zona.firstChild.remove();
  zona.append(n);
  setTimeout(() => n.remove(), 4500);
}

let ocupado = false;
async function accion(fn, exito) {
  if (ocupado) return false;
  ocupado = true;
  try {
    const r = await fn();
    await Store.recargar();
    if (exito) aviso(typeof exito === 'function' ? exito(r) : exito);
    App.render(); return true;
  } catch (e) {
    aviso(e.message, 'error');
    editando = true; // no borrar el formulario que se está corrigiendo
    await Store.recargar().catch(() => {});
    if (!Store.sesionActual()) App.render();
    return false;
  } finally { ocupado = false; }
}

const campo = (etiqueta, nombre, attrs = {}) =>
  el('label', { class: 'campo' }, el('span', {}, etiqueta), el('input', { name: nombre, required: true, ...attrs }));
const selector = (etiqueta, nombre, opciones, actual, attrs = {}) =>
  el('label', { class: 'campo' }, el('span', {}, etiqueta),
    el('select', { name: nombre, ...attrs }, opciones.map(o => {
      const [v, t] = Array.isArray(o) ? o : [o, o];
      return el('option', { value: v, selected: String(v) === String(actual) }, String(t));
    })));
const area = (etiqueta, nombre, attrs = {}) =>
  el('label', { class: 'campo' }, el('span', {}, etiqueta), el('textarea', { name: nombre, rows: 3, maxlength: 300, ...attrs }));
const boton = (texto, attrs = {}) => el('button', { type: 'button', class: 'btn', ...attrs }, texto);

function formulario(alEnviar, ...hijos) {
  return el('form', { novalidate: true, onsubmit: ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target), datos = Object.fromEntries(fd);
    datos.software = fd.getAll('software');
    alEnviar(datos);
  } }, ...hijos);
}

const semaforo = (opciones, vertical, alCambiar) =>
  el('fieldset', { class: `semaforo ${vertical ? 'vertical' : ''}` }, el('legend', {}, 'Estado del equipo'),
    opciones.map(o => el('label', { class: `luz ${o.color}` },
      el('input', { type: 'radio', name: 'condicion', value: o.id, onchange: alCambiar ? () => alCambiar(o.id) : null }),
      el('strong', {}, o.titulo), o.detalle && !vertical ? el('small', {}, o.detalle) : null)));

const insignia = estado => el('span', { class: `insignia ${ESTADOS[estado].color}` }, ESTADOS[estado].texto);

/* Mejora 4: soporta avatares predefinidos y fotos de perfil (URL o DataURL) */
function avatar(idOUrl) {
  if (idOUrl?.startsWith('data:image/')) {
    return el('img', { class: 'avatar', src: idOUrl, alt: 'Foto de perfil' });
  }
  const a = AVATARES.find(x => x.id === idOUrl) || AVATARES[0];
  return a.src ? el('img', { class: 'avatar', src: a.src, alt: a.nombre })
               : el('span', { class: 'avatar', role: 'img', 'aria-label': a.nombre }, a.emoji);
}

const panel = (titulo, ...hijos) => el('section', { class: 'panel' }, el('h2', {}, titulo), ...hijos);
const vacio = texto => el('p', { class: 'vacio' }, texto);

function tabla(columnas, filas, sinDatos) {
  if (!filas.length) return vacio(sinDatos);
  return el('div', { class: 'tabla' }, el('table', {},
    el('thead', {}, el('tr', {}, columnas.map(c => el('th', {}, c)))),
    el('tbody', {}, filas.map(f => el('tr', {}, f.map((v, i) => el('td', { 'data-col': columnas[i] }, v)))))));
}

function modal(titulo, ...hijos) {
  const m = document.getElementById('modal');
  m.replaceChildren(el('h2', {}, titulo), ...hijos, boton('Cerrar', { class: 'btn linea', onclick: () => m.close() }));
  m.showModal();
}
const cerrarModal = () => document.getElementById('modal').close();

/* Mejora 2: Exportar PDF con formato tipo bitácora impresa CBTis No. 83 */
function exportarBitacoraPDF(labFiltro = '') {
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const sesiones = Store.db.sesiones.filter(s => !labFiltro || s.equipo.startsWith(`LAB${labFiltro}-`));
  const registros = Store.db.registros.filter(r => !labFiltro || r.equipo.startsWith(`LAB${labFiltro}-`));

  const filas = [], usados = new Set();
  const numPc = id => id.split('-PC')[1] || id;
  for (const s of sesiones) {
    /* Observaciones hechas desde esta entrada y antes del siguiente uso del mismo equipo. */
    const siguiente = sesiones.find(x => x.equipo === s.equipo && x.id > s.id);
    const propios = registros.filter(r => r.equipo === s.equipo && new Date(r.fecha) >= new Date(s.entrada)
      && (!siguiente || new Date(r.fecha) < new Date(siguiente.entrada)));
    propios.forEach(r => usados.add(r.id));
    const h = new Date(s.entrada).getHours();
    filas.push({
      cuando: s.entrada, fecha: fechaCorta(s.entrada), alumno: `${s.alumno} (${s.matricula})`,
      grupo: s.grupo, docente: s.docente, horario: s.horario || `${h}-${h + 1}`, equipo: numPc(s.equipo),
      obs: propios.filter(r => r.condicion !== 'ok').map(r => r.comentario).join(' / ') || 'Ninguna',
    });
  }
  for (const r of registros) {
    if (usados.has(r.id) || (!r.alumno_uso && r.condicion === 'ok')) continue;
    filas.push({
      cuando: r.fecha, fecha: fechaCorta(r.fecha), alumno: r.alumno_uso || (r.autor_rol === 'alumno' ? r.autor : `— (registró ${r.autor})`), grupo: r.grupo_uso || '—',
      docente: r.docente_uso || '—', horario: r.horario_uso || '—', equipo: numPc(r.equipo), obs: r.comentario || 'Ninguna',
    });
  }
  filas.sort((a, b) => new Date(a.cuando) - new Date(b.cuando));

  // Rellena hasta al menos 18 renglones para mantener estética de hoja de bitácora impresa
  while (filas.length < 18) {
    filas.push({ fecha: '', alumno: '', grupo: '', docente: '', horario: '', equipo: '', obs: '' });
  }

  const tituloLab = labFiltro ? `LABORATORIO N° ${labFiltro}` : 'TODOS LOS LABORATORIOS';
  const htmlFilas = filas.map(f => `
    <tr>
      <td class="c">${esc(f.fecha)}</td>
      <td>${esc(f.alumno)}</td>
      <td class="c">${esc(f.grupo)}</td>
      <td>${esc(f.docente)}</td>
      <td class="c">${esc(f.horario)}</td>
      <td class="c">${esc(f.equipo)}</td>
      <td>${esc(f.obs)}</td>
    </tr>`).join('');

  const win = window.open('', '_blank', 'width=1100,height=780');
  if (!win) {
    aviso('Permite las ventanas emergentes para generar el PDF.', 'error');
    return;
  }
  win.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>Bitácora Laboratorio - ${esc(tituloLab)}</title>
  <style>
    @page { size: letter landscape; margin: 10mm; }
    body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; }
    .encabezado { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #222; padding-bottom: 6px; margin-bottom: 6px; }
    .sep { font-size: 12px; }
    .sep strong { font-size: 16px; letter-spacing: .5px; }
    .plantel { text-align: right; font-size: 10px; line-height: 1.3; }
    .titulo { text-align: center; font-weight: 700; font-size: 13px; margin: 4px 0 8px; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    th, td { border: 1px solid #222; padding: 3px 6px; height: 21px; }
    th { background: #f2f2f2; text-align: center; font-weight: 700; }
    .c { text-align: center; }
  </style>
</head>
<body>
  <div class="encabezado">
    <div class="sep"><strong>Educación</strong> | Secretaría de Educación Pública</div>
    <div class="plantel">
      <strong>CENTRO DE BACHILLERATO TECNOLÓGICO INDUSTRIAL Y DE SERVICIOS N° 83</strong><br>
      ${esc(tituloLab)} · Fecha de impresión: ${esc(new Date().toLocaleDateString('es-MX'))}
    </div>
  </div>
  <div class="titulo">BITÁCORA LABORATORIO</div>
  <table>
    <thead>
      <tr>
        <th style="width:10%;">Fecha</th>
        <th style="width:23%;">Nombre del alumno</th>
        <th style="width:8%;">Grupo</th>
        <th style="width:21%;">Nombre del Docente</th>
        <th style="width:9%;">Horario</th>
        <th style="width:8%;">N° de equipo</th>
        <th style="width:21%;">Observaciones</th>
      </tr>
    </thead>
    <tbody>${htmlFilas}</tbody>
  </table>
  <script>window.onload = () => window.print();</script>
</body>
</html>`);
  win.document.close();
}
