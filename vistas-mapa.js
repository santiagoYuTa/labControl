/* Módulo 1: mapa interactivo con filtros (soporta Lab 1, 2 y Lab 3 de 47+ PCs). */
'use strict';
const filtros = { lab: '', estado: '', software: '', texto: '' };

function fichaEquipo(e) {
  const s = Reglas.sesionActiva(e.id) || Reglas.ultimaSesion(e.id);
  const datos = [['Serie', e.serie], ['Procesador', e.procesador], ['RAM', e.ram], ['Almacenamiento', e.almacenamiento],
    ['Periféricos', e.perifericos], ['Software', e.software.join(', ')]];
  if (s) {
    datos.push([s.salida ? 'Último uso por' : 'En uso por', `${s.alumno} (${s.matricula}) · Grupo ${s.grupo} · Doc: ${s.docente}`]);
  }
  const regsEquipo = Store.db.registros.filter(r => r.equipo === e.id).slice(-5).reverse();
  modal(e.id, insignia(Reglas.estado(e)),
    el('dl', {}, datos.map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
    el('h3', {}, 'Tickets abiertos'),
    Reglas.abiertos(e.id).length
      ? el('ul', {}, Reglas.abiertos(e.id).map(t => el('li', {}, `${t.tipo} · ${t.prioridad} · ${t.estatus}: ${t.descripcion}`)))
      : vacio('Sin tickets abiertos.'),
    el('h3', {}, 'Últimos registros y comentarios'),
    regsEquipo.length
      ? el('ul', {}, regsEquipo.map(r => el('li', {}, `${fecha(r.fecha)} · ${r.autor}: ${r.comentario}`)))
      : vacio('Sin registros recientes.'));
}

function vistaMapa() {
  const salas = el('div');
  const labs = Reglas.labsDisponibles();
  const pintar = () => {
    const q = filtros.texto.toLowerCase();
    const lista = Store.db.equipos.filter(e =>
      (!filtros.lab || Number(e.lab) === Number(filtros.lab)) &&
      (!filtros.estado || Reglas.estado(e) === filtros.estado) &&
      (!filtros.software || e.software.includes(filtros.software)) &&
      (!q || `${e.id} ${e.software.join(' ')}`.toLowerCase().includes(q)));
    const labsIds = [...new Set(lista.map(e => Number(e.lab)))].sort((a, b) => a - b);
    salas.replaceChildren(...(labsIds.length ? labsIds.map(l => {
      const infoLab = labs.find(x => Number(x.id) === l);
      const eqs = lista.filter(e => Number(e.lab) === l).sort((a, b) => a.numero - b.numero);
      return el('section', { class: 'sala' },
        el('h3', {}, `${infoLab?.nombre || `Laboratorio ${l}`} (${eqs.length} PCs)`),
        el('div', { class: 'mesas' }, eqs.map(e => {
          const est = Reglas.estado(e);
          return el('button', { type: 'button', class: `estacion luz ${ESTADOS[est].color}`, onclick: () => fichaEquipo(e) },
            el('span', { 'aria-hidden': 'true' }, '🖥️'), el('strong', {}, e.id), el('small', {}, ESTADOS[est].texto));
        })));
    }) : [vacio('Ningún equipo coincide con los filtros.')]));
  };
  const filtro = k => ev => { filtros[k] = ev.target.value; pintar(); };
  pintar();
  return panel('Mapa de laboratorios',
    el('div', { class: 'filtros' },
      selector('Laboratorio', 'f-lab', [['', 'Todos'], ...labs.map(l => [l.id, `${l.nombre}`])], filtros.lab, { onchange: filtro('lab') }),
      selector('Estado', 'f-estado', [['', 'Todos'], ...Object.entries(ESTADOS).map(([k, v]) => [k, v.texto])], filtros.estado, { onchange: filtro('estado') }),
      selector('Software', 'f-soft', [['', 'Todos'], ...SOFTWARE], filtros.software, { onchange: filtro('software') }),
      campo('Buscar', 'f-texto', { type: 'search', value: filtros.texto, required: false, oninput: filtro('texto') })),
    el('ul', { class: 'leyenda' }, Object.keys(ESTADOS).map(k => el('li', {}, insignia(k)))),
    salas);
}
