/* Lógica de negocio (sin DOM). Cada función lanza Error con un mensaje para el usuario. */
'use strict';
const Reglas = (() => {
  const db = () => Store.db;
  const api = (ruta, metodo, cuerpo) => Store.pedir('/rest/v1/' + ruta, { metodo, cuerpo });
  const limpio = v => String(v ?? '').trim();
  const exigir = (cond, msg) => { if (!cond) throw new Error(msg); };
  const requeridos = obj => Object.entries(obj).forEach(([k, v]) => exigir(limpio(v), `Completa el campo: ${k}.`));

  const labsDisponibles = () => (db().laboratorios?.length ? db().laboratorios : LABORATORIOS_DEFAULT);
  const equipo = id => db().equipos.find(e => e.id === id);
  const buscar = (lab, num) => {
    const labN = Number(lab), numN = Number(num);
    exigir(Number.isInteger(labN) && labN > 0, 'Selecciona un laboratorio válido.');
    exigir(Number.isInteger(numN) && numN > 0, 'Ingresa un número de computadora válido.');
    const e = db().equipos.find(x => Number(x.lab) === labN && Number(x.numero) === numN);
    exigir(e, `No existe la computadora #${numN} en el laboratorio ${labN}.`);
    return e;
  };
  const sesionActiva = id => db().sesiones.find(s => s.equipo === id && !s.salida);
  const ultimaSesion = id => db().sesiones.filter(s => s.equipo === id).pop();
  const abiertos = id => db().tickets.filter(t => t.equipo === id && t.estatus !== 'Resuelto');
  const estado = e => db().estados[e.id] || 'disponible';

  function validarCorreoInstitucional(correo) {
    const c = limpio(correo).toLowerCase();
    exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c), 'Escribe un correo válido.');
    const valido = DOMINIOS_INSTITUCIONALES.some(dom => c.endsWith(dom));
    exigir(valido, `Usa tu correo institucional (${DOMINIOS_INSTITUCIONALES.join(', ')}).`);
    return c;
  }

  async function registrarCuenta(f) {
    requeridos({ correo: f.correo, contraseña: f.clave, nombre: f.nombre, apellidos: f.apellidos, 'número de lista': f.lista, matrícula: f.matricula });
    const correo = validarCorreoInstitucional(f.correo);
    exigir(f.clave.length >= 8, 'La contraseña debe tener al menos 8 caracteres.');
    exigir(/^\d{1,2}$/.test(limpio(f.lista)) && +f.lista > 0, 'El número de lista debe ser de 1 a 99.');
    exigir(f.avatar, 'Elige un avatar o foto de perfil.');
    await Store.crearCuenta(correo, f.clave, {
      nombre: limpio(f.nombre),
      apellidos: limpio(f.apellidos),
      matricula: limpio(f.matricula).toUpperCase(),
      lista: limpio(f.lista),
      avatar: f.avatar,
    }, limpio(f.foto_personal));
  }

  async function ingresar(correo, clave) {
    const c = validarCorreoInstitucional(correo);
    return Store.entrar(c, clave);
  }

  async function checkIn(f) {
    requeridos({ matrícula: f.matricula, nombre: f.alumno, grupo: f.grupo, docente: f.docente, asignatura: f.asignatura });
    const e = buscar(f.lab, f.numero), u = Store.sesionActual();
    exigir(estado(e) === 'disponible', `${e.id} no está disponible (${ESTADOS[estado(e)].texto}).`);
    await api('sesiones', 'POST', {
      equipo: e.id,
      alumno_id: u.rol === 'alumno' ? u.id : null,
      matricula: limpio(f.matricula).toUpperCase(),
      alumno: limpio(f.alumno),
      grupo: limpio(f.grupo).toUpperCase(),
      docente: limpio(f.docente),
      asignatura: limpio(f.asignatura),
      horario: limpio(f.horario),
    });
    return e;
  }

  const checkOut = id => api(`sesiones?id=eq.${id}`, 'PATCH', { salida: new Date().toISOString() });

  const rpc = (nombre, cuerpo) => api(`rpc/${nombre}`, 'POST', cuerpo);

  /* "Buen estado" solo pide laboratorio y # de PC; una falla genera además un ticket. */
  async function reportar(f) {
    exigir(REPORTE.some(r => r.id === f.condicion), 'Selecciona un estado del semáforo.');
    const e = buscar(f.lab, f.numero);
    if (f.condicion === 'ok') { await rpc('reportar_equipo', { p_equipo: e.id, p_condicion: 'ok' }); return e; }
    const comentario = limpio(f.comentario);
    exigir(comentario.length >= 5, 'Describe la falla (mínimo 5 caracteres).');
    requeridos({ 'quién usó la PC': f.alumno_uso, grupo: f.grupo_uso });
    await rpc('reportar_equipo', {
      p_equipo: e.id, p_condicion: f.condicion, p_comentario: comentario,
      p_tipo: f.tipo || TIPOS_FALLA[0], p_prioridad: f.prioridad || 'Media',
      p_alumno: limpio(f.alumno_uso), p_grupo: limpio(f.grupo_uso), p_docente: limpio(f.docente_uso), p_horario: limpio(f.horario_uso),
    });
    return e;
  }

  async function fijarCondicion(f) {
    exigir(REPORTE.some(r => r.id === f.condicion), 'Selecciona un estado del semáforo.');
    const e = buscar(f.lab, f.numero), ok = f.condicion === 'ok';
    if (ok) exigir(!abiertos(e.id).length, `${e.id} tiene tickets abiertos; resuélvelos primero.`);
    else requeridos({ comentario: f.comentario });
    await rpc('fijar_condicion', {
      p_equipo: e.id, p_condicion: f.condicion, p_comentario: limpio(f.comentario),
      ...(ok ? {} : { p_alumno: limpio(f.alumno_uso), p_grupo: limpio(f.grupo_uso), p_docente: limpio(f.docente_uso), p_horario: limpio(f.horario_uso) }),
    });
    return e;
  }

  async function actualizarTicket(id, estatus, nota) {
    exigir(limpio(nota), 'Agrega una observación para el historial.');
    await rpc('actualizar_ticket', { p_ticket: id, p_estatus: estatus, p_nota: limpio(nota) });
  }

  async function revisar(f) {
    exigir(REVISION.some(x => x.id === f.condicion), 'Selecciona un estado del semáforo.');
    const e = buscar(f.lab, f.numero);
    requeridos({ observación: f.comentario });
    await rpc('revisar_equipo', { p_equipo: e.id, p_condicion: f.condicion, p_nota: limpio(f.comentario) });
    return e;
  }

  async function guardarEquipo(f, idOriginal) {
    requeridos({ 'número de serie': f.serie, procesador: f.procesador, RAM: f.ram, almacenamiento: f.almacenamiento, periféricos: f.perifericos });
    const lab = Number(f.lab), numero = Number(f.numero);
    exigir(labsDisponibles().some(l => Number(l.id) === lab), 'Laboratorio no válido.');
    exigir(Number.isInteger(numero) && numero >= 1 && numero <= 200, 'El número de equipo debe ser de 1 a 200.');
    exigir(f.software.length, 'Selecciona al menos un software instalado.');
    const id = idOriginal || `LAB${lab}-PC${String(numero).padStart(2, '0')}`;
    exigir(idOriginal || !equipo(id), `Ya existe el equipo ${id}.`);
    const datos = {
      serie: limpio(f.serie).toUpperCase(),
      procesador: limpio(f.procesador),
      ram: limpio(f.ram),
      almacenamiento: limpio(f.almacenamiento),
      perifericos: limpio(f.perifericos),
      software: f.software,
    };
    if (idOriginal) await api(`equipos?id=eq.${id}`, 'PATCH', datos);
    else if ((await api(`equipos?select=id&id=eq.${id}`)).length) await api(`equipos?id=eq.${id}`, 'PATCH', { ...datos, condicion: 'ok', activo: true }); // reactiva una baja
    else await api('equipos', 'POST', { id, lab, numero, condicion: 'ok', ...datos });
    return id;
  }

  async function borrarEquipo(id) {
    exigir(!sesionActiva(id), 'No se puede dar de baja un equipo en uso.');
    exigir(!abiertos(id).length, 'No se puede dar de baja un equipo con tickets abiertos.');
    await api(`equipos?id=eq.${id}`, 'PATCH', { activo: false }); // conserva su historial
  }

  /* Mejora 1: agregar N PCs adicionales a un laboratorio */
  async function agregarPcsLaboratorio(labId, cantidadExtra) {
    const lab = Number(labId);
    const extra = Number(cantidadExtra);
    exigir(labsDisponibles().some(l => Number(l.id) === lab), 'Laboratorio no válido.');
    exigir(Number.isInteger(extra) && extra >= 1 && extra <= 100, 'Ingresa entre 1 y 100 PCs para agregar.');

    const [ultimo] = await api(`equipos?select=numero&lab=eq.${lab}&order=numero.desc&limit=1`); // incluye bajas
    const maxNum = ultimo ? Number(ultimo.numero) : 0;
    exigir(maxNum + extra <= 200, `Cada laboratorio admite hasta 200 PCs (la numeración va en ${maxNum}).`);
    const nuevos = [];
    for (let i = 1; i <= extra; i++) {
      const n = maxNum + i;
      nuevos.push({
        id: `LAB${lab}-PC${String(n).padStart(2, '0')}`,
        lab,
        numero: n,
        serie: `SN-${lab}${String(n).padStart(4, '0')}`,
        procesador: 'Intel Core i5-12400',
        ram: '16 GB',
        almacenamiento: '512 GB SSD',
        perifericos: 'Completos',
        software: ['Windows 11', 'VS Code', 'Python', 'Java JDK', 'XAMPP', 'MySQL'],
        condicion: 'ok',
      });
    }
    await api('equipos', 'POST', nuevos);
    return db().equipos.filter(e => Number(e.lab) === lab).length + extra;
  }

  /* Mejora 1: agregar horario de laboratorio */
  async function agregarHorario(f) {
    requeridos({ día: f.dia, horario: f.hora_rango, grupo: f.grupo, docente: f.docente });
    const lab = Number(f.lab);
    exigir(labsDisponibles().some(l => Number(l.id) === lab), 'Laboratorio no válido.');
    await api('horarios_laboratorio', 'POST', {
      lab,
      dia: limpio(f.dia).toUpperCase(),
      hora_rango: limpio(f.hora_rango),
      grupo: limpio(f.grupo).toUpperCase(),
      docente: limpio(f.docente).toUpperCase(),
      periodo: limpio(f.periodo) || 'AGOSTO 26 - ENERO 27',
    });
  }

  async function borrarHorario(id) {
    await api(`horarios_laboratorio?id=eq.${id}`, 'DELETE');
  }

  /* Restaura el inventario desde un respaldo JSON. */
  async function importar(json) {
    let d; try { d = JSON.parse(json); } catch { throw new Error('El archivo no es JSON válido.'); }
    exigir(d?.version === 1 && Array.isArray(d.equipos) && d.equipos.every(e => e && /^LAB\d+-PC\d{2,3}$/.test(e.id) && Array.isArray(e.software)), 'No es un respaldo de LabControl.');
    for (const e of d.equipos) await guardarEquipo(e, equipo(e.id) ? e.id : undefined);
  }

  return {
    labsDisponibles, equipo, buscar, estado, sesionActiva, ultimaSesion, abiertos,
    registrarCuenta, ingresar, checkIn, checkOut, importar, reportar, fijarCondicion,
    actualizarTicket, revisar, guardarEquipo, borrarEquipo, agregarPcsLaboratorio, agregarHorario, borrarHorario,
  };
})();
