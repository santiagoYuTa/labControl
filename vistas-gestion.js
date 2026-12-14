/* Inventario (CRUD), bitácora con exportación PDF, tickets y respaldos. */
'use strict';
function editarEquipo(e) {
  const labs = Reglas.labsDisponibles();
  const v = e || { lab: 3, numero: '', software: [], perifericos: 'Completos' };
  const fijo = e ? { readonly: true } : {};
  modal(e ? `Editar ${e.id}` : 'Alta de equipo',
    formulario(async d => {
      if (await accion(() => Reglas.guardarEquipo(e ? { ...d, lab: e.lab, numero: e.numero } : d, e?.id), id => `Equipo ${id} guardado`)) cerrarModal();
    },
      selector('Laboratorio', 'lab', labs.map(l => [l.id, l.nombre]), v.lab, { disabled: !!e }),
      campo('Número de equipo', 'numero', { type: 'number', min: 1, max: 200, value: v.numero, ...fijo }),
      campo('Número de serie', 'serie', { value: v.serie }), campo('Procesador', 'procesador', { value: v.procesador }),
      campo('Memoria RAM', 'ram', { value: v.ram }), campo('Almacenamiento', 'almacenamiento', { value: v.almacenamiento }),
      campo('Estado de periféricos', 'perifericos', { value: v.perifericos }),
      el('fieldset', { class: 'checks' }, el('legend', {}, 'Software instalado'),
        [...new Set([...SOFTWARE, ...v.software])].map(s => el('label', {},
          el('input', { type: 'checkbox', name: 'software', value: s, checked: v.software.includes(s) }), s))),
      el('button', { class: 'btn' }, 'Guardar equipo')));
}

function vistaInventario() {
  return panel('Inventario y fichas técnicas',
    el('div', { class: 'acciones' },
      boton('+ Alta de equipo', { onclick: () => editarEquipo() }),
      boton('Horarios y agregar más PCs', { class: 'btn linea', onclick: () => App.ir('horarios') })),
    tabla(['ID', 'Serie', 'Hardware', 'Software', 'Estado', 'Acciones'], Store.db.equipos.map(e => [
      e.id, e.serie, `${e.procesador} · ${e.ram} · ${e.almacenamiento}`, e.software.join(', '), insignia(Reglas.estado(e)),
      el('div', { class: 'acciones' },
        boton('Ver', { class: 'btn linea', onclick: () => fichaEquipo(e) }),
        boton('Editar', { class: 'btn linea', onclick: () => editarEquipo(e) }),
        boton('Baja', { class: 'btn linea', onclick: () => { if (confirm(`¿Dar de baja ${e.id}? Su historial se conserva.`)) accion(() => Reglas.borrarEquipo(e.id), 'Equipo dado de baja.'); } }))
    ]), 'No hay equipos registrados.'));
}

let labExportar = '3';
function vistaBitacora() {
  const labs = Reglas.labsDisponibles();
  return el('div', {},
    panel('Exportar Bitácora Impresa (PDF)',
      el('div', { class: 'rejilla' },
        selector('Laboratorio a exportar', 'lab_pdf', [['', 'Todos los laboratorios'], ...labs.map(l => [l.id, l.nombre])], labExportar, {
          onchange: ev => { labExportar = ev.target.value; }
        }),
        boton('📄 Exportar PDF formato bitácora', { class: 'btn', onclick: () => exportarBitacoraPDF(labExportar) }))),

    panel('Check-in manual', formulario(d => accion(() => Reglas.checkIn(d), e => `Check-in en ${e.id}`),
      el('div', { class: 'rejilla' },
        campo('Matrícula', 'matricula'),
        campo('Nombre del alumno', 'alumno'),
        selector('Grupo', 'grupo', GRUPOS, '5AMP'),
        campo('Docente', 'docente'),
        campo('Asignatura', 'asignatura'),
        selector('Horario', 'horario', FRANJAS_HORARIAS, franjaActual()),
        labNum(3)),
      el('button', { class: 'btn azul' }, 'Registrar entrada'))),

    panel('Bitácora de uso', tabla(['Equipo', 'Alumno', 'Grupo', 'Docente / Asignatura', 'Horario', 'Entrada', 'Salida'],
      Store.db.sesiones.slice().reverse().map(s => [
        s.equipo,
        `${s.alumno} (${s.matricula})`,
        s.grupo,
        `${s.docente} · ${s.asignatura}`,
        s.horario || '—',
        fecha(s.entrada),
        s.salida ? fecha(s.salida) : boton('Check-out', { class: 'btn azul', onclick: () => accion(() => Reglas.checkOut(s.id), 'Estación liberada.') }),
      ]),
      'Todavía no hay préstamos.')));
}

function vistaTickets() {
  /* Primero los pendientes, del más nuevo al más antiguo. */
  const t = Store.db.tickets.slice().reverse().sort((a, b) => (a.estatus === 'Resuelto') - (b.estatus === 'Resuelto'));
  return panel('Tickets de soporte', t.length ? t.map(x => el('article', { class: 'ticket' },
    el('h3', {}, `${x.equipo} · ${x.tipo}`),
    el('p', {}, `${x.estatus} · Prioridad ${x.prioridad} · ${x.autor} · ${fecha(x.fecha)}`),
    el('p', {}, x.descripcion),
    el('ul', {}, x.historial.map(h => el('li', {}, `${fecha(h.fecha)} · ${h.autor} → ${h.estatus}: ${h.nota}`))),
    formulario(d => accion(() => Reglas.actualizarTicket(x.id, d.estatus, d.nota), 'Ticket actualizado.'),
      el('div', { class: 'rejilla' }, selector('Estatus', 'estatus', ESTATUS_TICKET, x.estatus), campo('Observación', 'nota', { maxlength: 250 })),
      el('button', { class: 'btn' }, 'Actualizar ticket')))) : vacio('No hay tickets.'));
}

function vistaRespaldo() {
  const descargar = async () => {
    try {
      const a = el('a', { href: URL.createObjectURL(new Blob([await Store.exportar()], { type: 'application/json' })), download: 'labcontrol-respaldo.json' });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch (e) { aviso(e.message, 'error'); }
  };
  const importar = async ev => {
    const archivo = ev.target.files[0];
    if (!archivo || !confirm('Se actualizará el inventario. ¿Continuar?')) return;
    const contenido = await archivo.text();
    accion(() => Reglas.importar(contenido), 'Inventario restaurado.');
  };
  return panel('Respaldo de datos', boton('Exportar JSON', { onclick: descargar }),
    el('label', { class: 'campo' }, el('span', {}, 'Restaurar inventario desde JSON'), el('input', { type: 'file', accept: '.json,application/json', onchange: importar })));
}
