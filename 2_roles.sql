-- Asigna los roles de TÉCNICO y ADMINISTRADOR.
-- ANTES: crea estos 4 usuarios en Authentication > Users > Add user > Create new user
-- (marca "Auto Confirm User"). La contraseña se escribe allí, nunca en este archivo.

with personal (correo, rol, nombre) as (values
  ('tecnico@cbtis83.edu.mx',         'tecnico', 'Técnico'),
  ('mariaviccg@cbtis83.edu.mx',      'admin',   'María Victoria'),
  ('mcaagiss@cbtis83.edu.mx',        'admin',   'Administrador'),
  ('guadalupeangeles@cbtis83.edu.mx','admin',   'Guadalupe')
)
update public.perfiles p
   set rol = s.rol, nombre = s.nombre, apellidos = ''
  from personal s join auth.users u on lower(u.email) = s.correo
 where p.id = u.id;

-- Comprobación: deben salir 4 filas. Si falta alguna, ese usuario no se ha creado.
select u.email, p.rol, p.nombre
  from public.perfiles p join auth.users u on u.id = p.id
 where p.rol <> 'alumno' order by p.rol, u.email;
