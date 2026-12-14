/* Navegación, control de roles y modo oscuro. */
'use strict';
const Tema = (() => {
  const KEY = 'labcontrol.tema';
  let guardado = null;
  try { guardado = localStorage.getItem(KEY); } catch { /* modo privado */ }
  const inicial = guardado || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', inicial);

  function alternar() {
    const actual = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const nuevo = actual === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nuevo);
    try { localStorage.setItem(KEY, nuevo); } catch { /* modo privado */ }
    App.render();
  }
  const esOscuro = () => document.documentElement.getAttribute('data-theme') === 'dark';
  return { alternar, esOscuro };
})();

const App = (() => {
  const mapa = ['mapa', 'Mapa', vistaMapa];
  const MENUS = {
    alumno:  [['inicio', 'Inicio', inicioAlumno], mapa],
    admin:   [['inicio', 'Registro', inicioAdmin], mapa, ['inventario', 'Inventario', vistaInventario],
              ['horarios', 'Horarios / PCs', vistaHorarios], ['bitacora', 'Bitácora', vistaBitacora],
              ['tickets', 'Tickets', vistaTickets], ['respaldo', 'Respaldo', vistaRespaldo]],
    tecnico: [['inicio', 'Panel', inicioTecnico], mapa, ['horarios', 'Horarios / PCs', vistaHorarios],
              ['tickets', 'Tickets', vistaTickets], ['comentarios', 'Comentarios', vistaComentarios]],
  };
  let ruta = 'inicio';
  function render() {
    const u = Store.sesionActual(), cab = document.getElementById('cabecera'), app = document.getElementById('app');
    document.body.classList.toggle('publico', !u);
    const btnTema = boton(Tema.esOscuro() ? '☀️ Claro' : '🌙 Oscuro', {
      class: 'pestana',
      title: 'Cambiar modo oscuro/claro',
      onclick: Tema.alternar,
    });

    if (!u) {
      cab.replaceChildren(
        el('div', { class: 'logo' }, el('img', { src: LOGO, alt: 'Logo CBTIS 83' }), el('strong', {}, 'LabControl')),
        el('div', { class: 'controles-cab' }, btnTema)
      );
      app.replaceChildren(ruta === 'registro' ? vistaRegistro() : vistaLogin());
      return;
    }
    const menu = MENUS[u.rol];
    const actual = menu.find(m => m[0] === ruta) || menu[0];
    ruta = actual[0];
    cab.replaceChildren(
      el('div', { class: 'logo' }, el('img', { src: LOGO, alt: 'Logo CBTIS 83' }), el('strong', {}, 'LabControl')),
      el('nav', {}, menu.map(([id, texto]) => boton(texto, { class: 'pestana', 'aria-current': id === ruta ? 'page' : false, onclick: () => ir(id) })),
        boton('Manual', { class: 'pestana', onclick: verManual })),
      el('div', { class: 'controles-cab' },
        btnTema,
        el('details', { class: 'perfil' }, el('summary', { 'aria-label': 'Tu perfil' }, avatar(u.avatar)),
          el('div', {}, el('p', {}, `${u.nombre} · ${ROLES[u.rol]}`),
            boton('Cerrar sesión', { onclick: () => { Store.salir(); ir('login'); } })))));
    app.replaceChildren(actual[2](u));
  }
  function ir(nueva) { editando = false; ruta = nueva; render(); window.scrollTo(0, 0); }
  return { render: () => { const antes = Store.sesionActual(); if (!antes && ruta !== 'registro') ruta = 'login'; if (ruta === 'login' && antes) ruta = 'inicio'; render(); }, ir };
})();

/* Iluminación del semáforo al tocar (pantallas táctiles). */
document.addEventListener('pointerdown', ev => ev.target.closest('.luz')?.classList.add('tocada'));
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () =>
  setTimeout(() => document.querySelectorAll('.tocada').forEach(n => n.classList.remove('tocada')), 350)));

/* Actualiza cada 20 s sin borrar lo que se está escribiendo. */
let editando = false;
document.addEventListener('input', ev => { if (ev.target.closest('form')) editando = true; });
document.addEventListener('submit', () => { editando = false; });
setInterval(async () => {
  if (ocupado || editando || !Store.sesionActual() || document.hidden || document.getElementById('modal').open
      || document.activeElement?.matches('input, textarea, select')) return;
  const antes = JSON.stringify(Store.db);
  try { await Store.recargar(); } catch (e) { if (!Store.sesionActual()) { aviso(e.message, 'error'); App.render(); } return; }
  if (JSON.stringify(Store.db) !== antes && !editando) App.render();
}, 20000);

Store.recargar().catch(e => aviso(e.message, 'error')).finally(() => App.render());
