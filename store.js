/* Datos en Supabase (API REST y Auth) + respaldo JSON. */
'use strict';
const Store = (() => {
  const SESION = 'labcontrol.token';
  const vacia = () => ({ version: 1, usuarios: [], laboratorios: [...LABORATORIOS_DEFAULT], horarios: [], equipos: [], sesiones: [], tickets: [], registros: [], estados: {} });
  let db = vacia(), usuario = null, token = null, renovacion = null;
  const guardado = () => { try { return JSON.parse(localStorage.getItem(SESION)); } catch { return null; } };
  token = guardado();
  const recordar = t => {
    token = t;
    try { t ? localStorage.setItem(SESION, JSON.stringify(t)) : localStorage.removeItem(SESION); } catch { /* modo privado */ }
  };
  function traducir(m) {
    const casos = [[/invalid login/i, 'Correo o contraseña incorrectos.'], [/already registered/i, 'Ese correo ya está registrado.'],
      [/database error saving/i, 'No se pudo crear la cuenta: revisa que la matrícula no esté repetida y que el correo sea institucional.'],
      [/una_sesion_por_matricula/, 'Esa matrícula ya tiene una estación asignada.'], [/una_sesion_por_equipo/, 'Alguien acaba de ocupar ese equipo.'],
      [/sin_ticket_duplicado/, 'Ya hay un ticket abierto de ese tipo en el equipo.'],
      [/equipos_serie/, 'Ese número de serie ya está registrado.'], [/equipos_(pkey|lab)/, 'Ese equipo ya existe.'],
      [/not confirmed/i, 'Confirma tu correo antes de ingresar.'], [/permission denied|row-level/i, 'Tu rol no tiene permiso para esta acción.'],
      [/rate limit/i, 'Demasiados intentos. Espera unos minutos.'], [/signups? not allowed|signups are disabled/i, 'El registro de cuentas está desactivado.'],
      [/could not find the (table|function)|schema cache|does not exist/i, 'Falta preparar la base de datos: ejecuta supabase/1_instalar.sql.'],
      [/api key/i, 'La llave de Supabase no es válida. Revisa js/supabase-config.js.']];
    return casos.find(([r]) => r.test(m))?.[1] || m;
  }
  async function pedir(ruta, { metodo = 'GET', cuerpo, auth = true } = {}) {
    if (!/^https:\/\/|^http:\/\/(localhost|127\.)/.test(SUPABASE_URL) || !/^(sb_publishable_|eyJ)/.test(SUPABASE_KEY))
      throw new Error('Falta pegar la URL y la publishable key en js/supabase-config.js.');
    if (auth && token && Date.now() > token.vence) await renovar();
    const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
    if (auth && token) headers.Authorization = `Bearer ${token.acceso}`;
    let r, d;
    try { r = await fetch(SUPABASE_URL + ruta, { method: metodo, headers, body: cuerpo && JSON.stringify(cuerpo) }); }
    catch { throw new Error('No hay conexión con la base de datos. Revisa tu internet y la URL en js/supabase-config.js.'); }
    const t = await r.text();
    try { d = t ? JSON.parse(t) : null; } catch { throw new Error(`Respuesta inesperada del servidor (${r.status}).`); }
    if (!r.ok) throw new Error(traducir(d?.message || d?.msg || d?.error_description || `Error ${r.status}`));
    return d;
  }
  const guardarToken = d => recordar({ acceso: d.access_token, refresco: d.refresh_token, vence: Date.now() + (d.expires_in - 60) * 1000, id: d.user.id, correo: d.user.email });
  /* Una sola renovación a la vez: varias peticiones simultáneas invalidarían la sesión. */
  function renovar() {
    renovacion ??= (async () => {
      const otra = guardado(); // otra pestaña pudo renovarla
      if (otra && Date.now() < otra.vence) { token = otra; return; }
      try { guardarToken(await pedir('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', auth: false, cuerpo: { refresh_token: token.refresco } })); }
      catch (e) { if (!/conexión/.test(e.message)) { recordar(null); usuario = null; db = vacia(); } throw e; }
    })().finally(() => { renovacion = null; });
    return renovacion;
  }
  const leer = consulta => pedir(`/rest/v1/${consulta}`);
  /* Lo más reciente (Supabase entrega máximo 1000 filas), devuelto en orden cronológico. */
  const recientes = async tabla => (await leer(`${tabla}?select=*&order=id.desc&limit=1000`)).reverse();
  async function leerTodo(tabla, orden = 'id') {
    const filas = [];
    for (;;) {
      const parte = await leer(`${tabla}?select=*&order=${orden}&limit=1000&offset=${filas.length}`);
      filas.push(...parte);
      if (parte.length < 1000) return filas;
    }
  }
  async function recargar() {
    if (!token) { db = vacia(); usuario = null; return; }
    const [propio, perfiles, laboratorios, horarios, equipos, sesiones, tickets, historial, registros, estados] = await Promise.all([
      leer(`perfiles?select=*&id=eq.${token.id}`),
      leer('perfiles?select=id,nombre,apellidos,rol&order=rol.asc,id.asc&limit=1000'),
      leer('laboratorios?select=*&order=id'),
      leer('horarios_laboratorio?select=*&order=id'),
      leer('equipos?select=*&activo=is.true&order=lab,numero'),
      recientes('sesiones'),
      recientes('tickets'),
      recientes('historial'),
      recientes('registros'),
      pedir('/rest/v1/rpc/estado_equipos', { metodo: 'POST', cuerpo: {} })
    ]);
    const yo = propio[0];
    if (!yo) { recordar(null); usuario = null; throw new Error('Tu cuenta no tiene perfil. Pide que se ejecute el SQL y vuelve a crearla.'); }
    usuario = { ...yo, correo: token.correo };
    const porId = new Map(perfiles.map(p => [p.id, p]));
    const nombre = id => { const p = porId.get(id); return p ? `${p.nombre} ${p.apellidos}`.trim() : 'Usuario'; };
    const rolDe = id => porId.get(id)?.rol || 'alumno';
    db = {
      version: 1,
      usuarios: perfiles,
      laboratorios: laboratorios.length ? laboratorios : [...LABORATORIOS_DEFAULT],
      horarios,
      equipos,
      sesiones,
      tickets: tickets.map(t => ({
        ...t,
        autor: nombre(t.autor_id),
        historial: historial.filter(h => h.ticket === t.id).map(h => ({ ...h, autor: nombre(h.autor_id) }))
      })),
      registros: registros.map(r => ({ ...r, autor: nombre(r.autor_id), autor_rol: rolDe(r.autor_id) })),
      estados: Object.fromEntries(estados.map(x => [x.equipo, x.estado]))
    };
  }
  return {
    get db() { return db; },
    pedir, recargar,
    sesionActual: () => usuario,
    async entrar(correo, clave) {
      guardarToken(await pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', auth: false, cuerpo: { email: correo, password: clave } }));
      await recargar(); return usuario;
    },
    async crearCuenta(correo, clave, datos, foto) {
      const d = await pedir('/auth/v1/signup', { metodo: 'POST', auth: false, cuerpo: { email: correo, password: clave, data: datos } });
      if (!d.access_token) throw new Error('Cuenta creada. Confirma tu correo y después inicia sesión.');
      guardarToken(d);
      /* La foto va en la tabla de perfiles, no en la sesión. */
      if (foto) await pedir(`/rest/v1/perfiles?id=eq.${d.user.id}`, { metodo: 'PATCH', cuerpo: { avatar: foto } }).catch(() => {});
      await recargar();
    },
    salir() {
      if (token) pedir('/auth/v1/logout?scope=local', { metodo: 'POST' }).catch(() => {});
      recordar(null); usuario = null; db = vacia();
    },
    async exportar() {
      const [laboratorios, horarios, equipos, sesiones, tickets, historial, registros] = await Promise.all(
        ['laboratorios', 'horarios_laboratorio', 'equipos', 'sesiones', 'tickets', 'historial', 'registros'].map(t => leerTodo(t)));
      return JSON.stringify({ version: 1, laboratorios, horarios, equipos: equipos.filter(e => e.activo), sesiones, tickets, historial, registros }, null, 2);
    },
  };
})();
