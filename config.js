/* Catálogos y configuración. */
'use strict';
const LOGO = 'assets/logo.png';

/* Dominios institucionales permitidos en registro y login */
const DOMINIOS_INSTITUCIONALES = [
  '@cbtis83.edu.mx',
  '@dgeti.sems.gob.mx',
  '@remoto.sems.gob.mx',
];

/* Avatares y fotos de perfil (puedes poner rutas locales en assets/ o URLs/DataURL) */
const AVATARES = [
  { id: 'a1', nombre: 'Robot',      src: '', emoji: '🤖' },
  { id: 'a2', nombre: 'Gato',       src: '', emoji: '🐱' },
  { id: 'a3', nombre: 'Zorro',      src: '', emoji: '🦊' },
  { id: 'a4', nombre: 'Búho',       src: '', emoji: '🦉' },
  { id: 'a5', nombre: 'Astronauta', src: '', emoji: '🚀' },
];

/* Semáforo del mapa (Módulo 1) */
const ESTADOS = {
  disponible:  { texto: 'Disponible',          color: 'verde' },
  uso:         { texto: 'En uso',              color: 'azul' },
  observacion: { texto: 'Con observación',     color: 'amarillo' },
  fuera:       { texto: 'Fuera de servicio',   color: 'rojo' },
};

/* Botones tipo semáforo: reporte (alumno/admin) y revisión (técnico) */
const REPORTE = [
  { id: 'ok',    color: 'verde',    titulo: 'Buen estado',   detalle: 'Solo # de laboratorio y # de PC' },
  { id: 'obs',   color: 'amarillo', titulo: 'En reparación', detalle: 'Falla menor o en reparación' },
  { id: 'fuera', color: 'rojo',     titulo: 'Mal estado',    detalle: 'El equipo no responde o le faltan piezas' },
];
const REVISION = [
  { id: 'ok',    color: 'verde',    titulo: 'Reparado',      ticket: 'Resuelto' },
  { id: 'obs',   color: 'amarillo', titulo: 'En reparación', ticket: 'En revisión' },
  { id: 'fuera', color: 'rojo',     titulo: 'Pendiente',     ticket: 'Abierto' },
];

const TIPOS_FALLA = ['Falla de hardware', 'Sin conexión a red', 'Software faltante', 'Periférico dañado'];
const PRIORIDADES = ['Baja', 'Media', 'Alta'];
const ESTATUS_TICKET = ['Abierto', 'En revisión', 'Resuelto'];
const GRUPOS = ['1AMP', '1AVP', '2AMP', '2BMP', '3AMP', '3AVP', '4AMP', '4BMP', '5AMP', '5AVP', '6AMP', '6BMP'];
const DIAS_SEMANA = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'];
const FRANJAS_HORARIAS = ['7-8', '8-9', '9-10', '10-11', '11-12', '12-13', '13-14', '14-15', '15-16', '16-17', '17-18', '18-19', '19-20'];
const LABORATORIOS_DEFAULT = [
  { id: 1, nombre: 'Laboratorio 1', total_pcs: 12 },
  { id: 2, nombre: 'Laboratorio 2', total_pcs: 12 },
  { id: 3, nombre: 'Laboratorio de Programación N° 3', total_pcs: 47 },
];
const SOFTWARE = ['Windows 11', 'Ubuntu', 'VS Code', 'Python', 'Java JDK', 'NetBeans', 'XAMPP', 'MySQL', 'Docker'];
const ROLES = { alumno: 'Alumno', admin: 'Administrador', tecnico: 'Técnico' };
