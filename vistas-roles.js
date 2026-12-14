/* Pantallas principales de cada rol y horarios de laboratorio. */
'use strict';
const contarPcs = lab => Store.db.equipos.filter(e => Number(e.lab) === Number(lab)).length;
const franjaActual = () => { const h = new Date().getHours(); return h >= 7 && h < 20 ? `${h}-${h + 1}` : '7-8'; };

function labNum(labDefecto = 3) {
  const labs = Reglas.labsDisponibles();
  const opciones = labs.map(l => [l.id, `${l.nombre} (${contarPcs(l.id)} PCs)`]);
  const selLab = selector('Número de laboratorio', 'lab', opciones, labDefecto);
  const inpPc = campo('Número de computadora', 'numero', { type: 'number', min: 1, max: 200, inputmode: 'numeric' });
  return [selLab, inpPc];
}

function listaEquipos() {
  return el('aside', { class: 'panel lateral' }, el('h2', {}, `Equipos (${Store.db.equipos.length})`),
    el('ul', {}, Store.db.equipos.map(e => el('li', {},
      el('button', { type: 'button', onclick: () => fichaEquipo(e) }, el('strong', {}, e.id), insignia(Reglas.estado(e)))))));
}

function inicioAlumno(u) {
  const activa = Store.db.sesiones.find(s => s.matricula === u.matricula && !s.salida);
  const mios = Store.db.registros.slice().reverse(); // la base de datos ya filtra lo que puede ver el alumno
  const reportes = Store.db.tickets.slice().reverse();

  const prestamo = activa
    ? panel('Tu estación actual', el('p', {}, `${activa.equipo} · ${activa.asignatura} · Horario: ${activa.horario || 'Actual'} · entrada ${fecha(activa.entrada)}`),
        boton('Check-out (liberar estación)', { class: 'btn azul', onclick: () => accion(() => Reglas.checkOut(activa.id), 'Estación liberada.') }))
    : panel('Check-in de práctica',
        formulario(d => accion(() => Reglas.checkIn({ ...d, matricula: u.matricula, alumno: `${u.nombre} ${u.apellidos}` }), e => `Check-in en ${e.id}`),
          el('p', {}, `${u.nombre} ${u.apellidos} · Matrícula ${u.matricula}`),
          el('div', { class: 'rejilla' },
            selector('Grado y grupo', 'grupo', GRUPOS, '5AMP'),
            campo('Docente', 'docente'),
            campo('Asignatura', 'asignatura'),
            selector('Horario', 'horario', FRANJAS_HORARIAS, franjaActual()),
            labNum(3)),
          el('button', { class: 'btn azul' }, 'Registrar entrada')));

  /* Mejora 5 y 6: Si el estado es "Buen estado" (ok), solo pide # lab y # PC (sin campos extra).
     Si es falla, pide descripción y datos de quién usó la PC. */
  const bloqueExtrasFalla = el('div', { class: 'oculto' },
    el('div', { class: 'rejilla' },
      selector('Tipo de falla', 'tipo', TIPOS_FALLA),
      selector('Prioridad (Alta = fuera de servicio)', 'prioridad', PRIORIDADES, 'Media'),
      campo('Alumno que usó la PC', 'alumno_uso', { value: `${u.nombre} ${u.apellidos} (${u.matricula})`, required: false }),
      selector('Grupo de quien usó la PC', 'grupo_uso', GRUPOS, '5AMP'),
      campo('Docente en turno', 'docente_uso', { required: false }),
      selector('Horario de uso', 'horario_uso', FRANJAS_HORARIAS, franjaActual())),
    area('Descripción / comentario de la falla ("Mal estado" se marca con prioridad Alta)', 'comentario'));

  const alCambiarEstado = cond => {
    bloqueExtrasFalla.classList.toggle('oculto', cond === 'ok');
  };

  const reporte = panel('Estado de tu computadora',
    formulario(d => accion(() => Reglas.reportar(d), e => `Registro guardado para ${e.id}`),
      semaforo(REPORTE, false, alCambiarEstado),
      el('div', { class: 'rejilla' }, labNum(3)),
      bloqueExtrasFalla,
      el('button', { class: 'btn' }, 'Guardar registro')));

  return el('div', { class: 'columnas' },
    el('aside', { class: 'panel lateral' }, el('h2', {}, 'Tus registros y respuestas del técnico'),
      mios.length ? el('ul', {}, mios.map(r => el('li', {},
        el('strong', {}, r.equipo), ` · ${fecha(r.fecha)}`,
        el('br'), el('small', {}, `${r.autor}: ${r.comentario}`)))) : vacio('Aún no tienes registros.'),
      boton('↻ Actualizar', { class: 'btn linea', onclick: () => accion(() => {}, 'Registros actualizados.') })),
    el('div', {}, el('div', { class: 'bienvenida' }, avatar(u.avatar), el('h1', {}, `Bienvenido, ${u.nombre}`)), prestamo, reporte,
      panel('Tus reportes', reportes.length ? reportes.map(t => el('article', { class: 'ticket' },
        el('h3', {}, `${t.equipo} · ${t.tipo}`),
        el('p', {}, `${t.estatus} · ${fecha(t.fecha)} · ${t.descripcion}`),
        el('ul', {}, t.historial.map(h => el('li', {}, `${fecha(h.fecha)} · ${h.autor} → ${h.estatus}: ${h.nota}`))))) : vacio('No has reportado fallas.'))));
}

function inicioAdmin() {
  const bloqueExtras = el('div', {},
    el('div', { class: 'rejilla' },
      campo('Alumno que usó la PC (opcional)', 'alumno_uso', { required: false }),
      campo('Grupo (opcional)', 'grupo_uso', { required: false }),
      campo('Docente (opcional)', 'docente_uso', { required: false }),
      selector('Horario', 'horario_uso', ['', ...FRANJAS_HORARIAS], '')),
    area('Ingresar un comentario', 'comentario'));

  return el('div', { class: 'columnas' }, listaEquipos(),
    panel('Modo administrador',
      formulario(d => accion(() => Reglas.fijarCondicion(d), e => `${e.id} actualizado`),
        semaforo(REPORTE, true, cond => bloqueExtras.classList.toggle('oculto', cond === 'ok')),
        el('div', { class: 'rejilla' }, labNum(3)),
        bloqueExtras,
        el('button', { class: 'btn' }, 'Guardar registro'))));
}

function inicioTecnico() {
  return el('div', { class: 'columnas' }, listaEquipos(),
    panel('Modo técnico',
      el('p', {}, 'Reasigna un estado después de tu supervisión. Tu diagnóstico llegará automáticamente al alumno.'),
      formulario(d => accion(() => Reglas.revisar(d), e => `${e.id} reasignado y notificado`),
        semaforo(REVISION, true), el('div', { class: 'rejilla' }, labNum(3)),
        area('Observación / diagnóstico técnico', 'comentario', { maxlength: 250 }),
        el('button', { class: 'btn' }, 'Guardar registro')),
      el('div', { class: 'acciones' },
        boton('Comentarios y búsqueda', { class: 'btn linea', onclick: () => App.ir('comentarios') }),
        boton('Horarios y PCs', { class: 'btn linea', onclick: () => App.ir('horarios') }))));
}

function vistaComentarios() {
  const dueno = el('output', {}, 'Busca una PC para ver quién la usó');
  const registros = Store.db.registros.slice().reverse();
  const lista = el('div');
  const mostrar = id => {
    const r = registros.filter(x => !id || x.equipo === id);
    lista.replaceChildren(tabla(['Equipo', 'Autor', 'Usó la PC', 'Fecha', 'Comentario'],
      r.map(x => [
        x.equipo,
        x.autor,
        x.alumno_uso ? `${x.alumno_uso} (${x.grupo_uso || '—'})` : '—',
        fecha(x.fecha),
        x.comentario,
      ]), 'Sin comentarios.'));
  };
  mostrar('');
  return panel('Comentarios e historial por PC',
    selector('Equipos', 'equipo', [['', 'Todos'], ...Store.db.equipos.map(e => e.id)], '', { onchange: ev => mostrar(ev.target.value) }),
    lista,
    el('h3', {}, 'Buscar alumno que usó una computadora'),
    formulario(d => accion2(() => {
      const e = Reglas.buscar(d.lab, d.numero);
      const s = Store.db.sesiones.filter(x => x.equipo === e.id).pop();
      const rUso = Store.db.registros.filter(x => x.equipo === e.id && x.alumno_uso).pop();
      if (s) {
        dueno.textContent = `${e.id}: ${s.alumno} · Matrícula ${s.matricula} · Grupo ${s.grupo} · Doc: ${s.docente} (${s.salida ? 'último uso' : 'en uso ahora'})`;
      } else if (rUso) {
        dueno.textContent = `${e.id}: Reportado en uso por ${rUso.alumno_uso} · Grupo ${rUso.grupo_uso || '—'} · Horario ${rUso.horario_uso || '—'}`;
      } else {
        dueno.textContent = `${e.id} no tiene registros de uso todavía.`;
      }
      mostrar(e.id);
    }), el('div', { class: 'rejilla' }, labNum(3)), el('button', { class: 'btn' }, '🔍 Buscar')),
    dueno,
    boton('← Regresar', { class: 'btn linea', onclick: () => App.ir('inicio') }));
}

/* Mejora 1: Gestión de capacidad de PCs por laboratorio y Horario Semanal (estilo foto CBTis 83) */
let labActual = 3;
function vistaHorarios() {
  const labs = Reglas.labsDisponibles();
  const contenedorTabla = el('div');

  const pintarHorario = () => {
    const horariosLab = Store.db.horarios.filter(h => Number(h.lab) === Number(labActual));
    const filas = FRANJAS_HORARIAS.map(hora => {
      const celdas = DIAS_SEMANA.map(dia => {
        const bloques = horariosLab.filter(h => h.dia === dia && h.hora_rango === hora);
        if (!bloques.length) return '—';
        return el('div', { class: 'horario-celda' }, bloques.map(b =>
          el('div', { class: 'horario-bloque' },
            el('strong', {}, b.grupo), el('br'),
            el('span', {}, b.docente), ' ',
            boton('✕', { class: 'btn texto', style: 'min-height:24px;padding:0 4px;', onclick: () => { if (confirm(`¿Quitar ${b.grupo} del ${b.dia} ${b.hora_rango}?`)) accion(() => Reglas.borrarHorario(b.id), 'Bloque eliminado.'); } }))));
      });
      return [hora, ...celdas];
    });
    contenedorTabla.replaceChildren(tabla(['HORAS', ...DIAS_SEMANA], filas, 'Sin horarios cargados.'));
  };

  pintarHorario();

  return el('div', {},
    panel('Capacidad de PCs por laboratorio',
      el('p', {}, 'Agrega más computadoras a cualquier laboratorio:'),
      formulario(d => accion(() => Reglas.agregarPcsLaboratorio(d.lab, d.cantidad), total => `Laboratorio actualizado a ${total} PCs`),
        el('div', { class: 'rejilla' },
          selector('Laboratorio', 'lab', labs.map(l => [l.id, `${l.nombre} (${contarPcs(l.id)} PCs)`]), 3),
          campo('Cantidad de PCs a agregar', 'cantidad', { type: 'number', min: 1, max: 100, value: 1 })),
        el('button', { class: 'btn azul' }, '+ Agregar PCs'))),

    panel('Horario del Laboratorio',
      el('div', { class: 'rejilla' },
        selector('Ver horario de', 'ver_lab', labs.map(l => [l.id, l.nombre]), labActual, {
          onchange: ev => { labActual = Number(ev.target.value); pintarHorario(); }
        })),
      contenedorTabla,
      el('h3', {}, 'Agregar bloque al horario'),
      formulario(d => accion(() => Reglas.agregarHorario(d), 'Horario agregado.'),
        el('div', { class: 'rejilla' },
          selector('Laboratorio', 'lab', labs.map(l => [l.id, l.nombre]), 3),
          selector('Día', 'dia', DIAS_SEMANA),
          selector('Franja horaria', 'hora_rango', FRANJAS_HORARIAS, '10-11'),
          campo('Grupo (ej. 5 AMP)', 'grupo', { value: '5 AMP' }),
          campo('Docente', 'docente'),
          campo('Periodo', 'periodo', { value: 'AGOSTO 26 - ENERO 27' })),
        el('button', { class: 'btn' }, 'Guardar horario'))));
}

function accion2(fn) { try { fn(); } catch (e) { aviso(e.message, 'error'); } }
