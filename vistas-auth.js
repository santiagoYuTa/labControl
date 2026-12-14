/* Inicio de sesión, registro y manual. */
'use strict';
const MANUAL = [
  ['Alumno', ['Crea tu cuenta con correo institucional y elige avatar o foto.', 'En "Inicio" haz check-in en un equipo disponible (verde).', 'En "Tus reportes" sigue la respuesta del técnico.', 'Si el equipo está en "Buen estado", solo indica laboratorio y # de PC.', 'Si tiene falla, registra los datos de quién usó la PC y describe el problema.', 'Al terminar la clase pulsa "Check-out".']],
  ['Administrador', ['Cambia la condición de un equipo en "Registro".', 'Administra equipos, agrega más PCs a cualquier laboratorio y edita horarios en "Inventario" y "Horarios".', 'Exporta la bitácora en PDF impreso desde "Bitácora".']],
  ['Técnico', ['Reasigna el estado de un equipo después de revisarlo; tu registro se sincroniza con el alumno.', 'Actualiza tickets con observaciones en "Tickets" y gestiona horarios/PCs.']],
];
const verManual = () => modal('Manual de usuario', ...MANUAL.map(([rol, pasos]) =>
  el('section', {}, el('h3', {}, rol), el('ol', {}, pasos.map(p => el('li', {}, p))))));

const marca = () => el('div', { class: 'marca' }, el('img', { src: LOGO, alt: 'Logo CBTIS 83' }), el('p', {}, 'Bitácora de laboratorio'));
const acceso = (...hijos) => el('div', { class: 'acceso' }, marca(), el('section', { class: 'tarjeta' }, ...hijos));

function vistaLogin() {
  return acceso(
    el('h1', {}, 'Ingresa a tu cuenta institucional'),
    el('p', {}, `Usa tu correo institucional (${DOMINIOS_INSTITUCIONALES[0]})`),
    formulario(d => accion(() => Reglas.ingresar(d.correo, d.clave), u => `Bienvenido, ${u.nombre}`),
      campo('Correo institucional', 'correo', { type: 'email', placeholder: 'alumno@cbtis83.edu.mx', autocomplete: 'username' }),
      campo('Ingresa tu contraseña', 'clave', { type: 'password', autocomplete: 'current-password' }),
      el('button', { class: 'btn' }, 'Ingresar')),
    el('p', {}, '¿Aún no tienes una cuenta?'),
    boton('Crear cuenta', { class: 'btn linea', onclick: () => App.ir('registro') }),
    boton('Manual de usuario', { class: 'btn texto', onclick: verManual }));
}

function vistaRegistro() {
  const inputFoto = el('input', { type: 'hidden', name: 'foto_personal', value: '' });
  const vistaPrevia = el('div', { style: 'margin-top:6px;' });
  const alSubirFoto = ev => {
    const file = ev.target.files?.[0];
    if (!file) return;
    /* Recorta y reduce la foto a 128×128 para que pese pocos KB. */
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const lado = Math.min(img.width, img.height), c = el('canvas', { width: 128, height: 128 });
      c.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 128, 128);
      inputFoto.value = c.toDataURL('image/jpeg', 0.8);
      vistaPrevia.replaceChildren(el('small', {}, 'Foto seleccionada: '), avatar(inputFoto.value));
      URL.revokeObjectURL(url);
    };
    img.onerror = () => { URL.revokeObjectURL(url); aviso('No se pudo leer esa imagen. Usa JPG o PNG.', 'error'); };
    img.src = url;
  };

  return acceso(
    el('h1', {}, 'Registrarse'),
    el('p', {}, `Regístrate con tu correo institucional (${DOMINIOS_INSTITUCIONALES.join(' / ')})`),
    formulario(d => accion(() => Reglas.registrarCuenta(d), 'Cuenta creada. ¡Bienvenido!'),
      campo('Correo institucional', 'correo', { type: 'email', placeholder: 'nombre@cbtis83.edu.mx' }),
      campo('Contraseña (mínimo 8 caracteres)', 'clave', { type: 'password', autocomplete: 'new-password' }),
      campo('Nombre', 'nombre'), campo('Apellidos', 'apellidos'),
      campo('Matrícula', 'matricula'),
      campo('Número de lista', 'lista', { inputmode: 'numeric' }),
      el('fieldset', { class: 'avatares' }, el('legend', {}, 'Elige tu avatar o sube tu foto de perfil'),
        AVATARES.map((a, i) => el('label', { title: a.nombre },
          el('input', { type: 'radio', name: 'avatar', value: a.id, checked: i === 0, onchange: () => { inputFoto.value = ''; vistaPrevia.replaceChildren(); } }),
          avatar(a.id),
          el('span', {}, a.nombre)))),
      el('label', { class: 'campo' },
        el('span', {}, 'O sube una foto de perfil (opcional)'),
        el('input', { type: 'file', accept: 'image/*', required: false, onchange: alSubirFoto })),
      inputFoto,
      vistaPrevia,
      el('button', { class: 'btn' }, 'Registrarse')),
    boton('Ya tengo cuenta', { class: 'btn texto', onclick: () => App.ir('login') }));
}
