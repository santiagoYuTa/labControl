-- LabControl: base de datos completa.
-- Supabase > SQL Editor > New query > pega TODO este archivo > Run.
-- Sirve para una instalación nueva y para actualizar una anterior. Se puede ejecutar varias veces.
begin;

-- 1. TABLAS
create table if not exists public.perfiles (
  id uuid primary key references auth.users on delete cascade,
  rol text not null default 'alumno' check (rol in ('alumno','admin','tecnico')),
  nombre text not null, apellidos text not null default '',
  matricula text unique, lista int check (lista between 1 and 99),
  avatar text not null default 'a1'
);

create table if not exists public.laboratorios (
  id int primary key,
  nombre text not null,
  total_pcs int not null default 30 check (total_pcs between 1 and 200)
);

insert into public.laboratorios (id, nombre, total_pcs) values
  (1, 'Laboratorio 1', 12),
  (2, 'Laboratorio 2', 12),
  (3, 'Laboratorio de Programación N° 3', 47)
on conflict (id) do nothing;

create table if not exists public.horarios_laboratorio (
  id bigint generated always as identity primary key,
  lab int not null references public.laboratorios(id) on delete cascade,
  dia text not null check (dia in ('LUNES','MARTES','MIERCOLES','JUEVES','VIERNES')),
  hora_rango text not null,
  grupo text not null,
  docente text not null,
  periodo text not null default 'AGOSTO 26 - ENERO 27',
  creado_por uuid default auth.uid() references public.perfiles on delete set null,
  fecha timestamptz not null default now()
);

create table if not exists public.equipos (
  id text primary key,
  lab int not null references public.laboratorios(id),
  numero int not null check (numero between 1 and 200),
  serie text not null unique,
  procesador text not null, ram text not null, almacenamiento text not null, perifericos text not null,
  software text[] not null,
  condicion text not null default 'ok' check (condicion in ('ok','obs','fuera')),
  unique (lab, numero)
);

create table if not exists public.sesiones (
  id bigint generated always as identity primary key,
  equipo text not null references public.equipos on delete cascade,
  alumno_id uuid references public.perfiles on delete set null,
  matricula text not null, alumno text not null, grupo text not null,
  docente text not null check (btrim(docente) <> ''),
  asignatura text not null check (btrim(asignatura) <> ''),
  horario text not null default '',
  entrada timestamptz not null default now(), salida timestamptz
);
create unique index if not exists una_sesion_por_equipo on public.sesiones (equipo) where salida is null;
create unique index if not exists una_sesion_por_matricula on public.sesiones (matricula) where salida is null;

create table if not exists public.tickets (
  id bigint generated always as identity primary key,
  equipo text not null references public.equipos on delete cascade,
  autor_id uuid default auth.uid() references public.perfiles on delete set null,
  tipo text not null check (tipo in ('Falla de hardware','Sin conexión a red','Software faltante','Periférico dañado')),
  prioridad text not null check (prioridad in ('Baja','Media','Alta')),
  descripcion text not null check (length(btrim(descripcion)) between 5 and 300),
  estatus text not null default 'Abierto' check (estatus in ('Abierto','En revisión','Resuelto')),
  fecha timestamptz not null default now()
);
create unique index if not exists sin_ticket_duplicado on public.tickets (equipo, tipo) where estatus <> 'Resuelto';

create table if not exists public.historial (
  id bigint generated always as identity primary key,
  ticket bigint not null references public.tickets on delete cascade,
  autor_id uuid default auth.uid() references public.perfiles on delete set null,
  estatus text not null, nota text not null check (btrim(nota) <> ''),
  fecha timestamptz not null default now()
);

create table if not exists public.registros (
  id bigint generated always as identity primary key,
  equipo text not null references public.equipos on delete cascade,
  autor_id uuid default auth.uid() references public.perfiles on delete set null,
  condicion text not null check (condicion in ('ok','obs','fuera')),
  comentario text not null default 'En buen estado' check (length(btrim(comentario)) between 1 and 300),
  alumno_uso text not null default '',
  grupo_uso text not null default '',
  docente_uso text not null default '',
  horario_uso text not null default '',
  fecha timestamptz not null default now()
);

-- 2. ACTUALIZACIÓN DE INSTALACIONES ANTERIORES (no afecta una instalación nueva)
alter table public.equipos add column if not exists activo boolean not null default true;
alter table public.sesiones add column if not exists horario text not null default '';
alter table public.registros add column if not exists alumno_uso text not null default '';
alter table public.registros add column if not exists grupo_uso text not null default '';
alter table public.registros add column if not exists docente_uso text not null default '';
alter table public.registros add column if not exists horario_uso text not null default '';
alter table public.equipos drop constraint if exists equipos_lab_check;
alter table public.equipos drop constraint if exists equipos_numero_check;
alter table public.equipos add constraint equipos_numero_check check (numero between 1 and 200);

-- Permite borrar usuarios sin perder la bitácora
do $$ declare t text; begin
  foreach t in array array['tickets','historial','registros'] loop
    execute format('alter table public.%I alter column autor_id drop not null', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_autor_id_fkey');
    execute format('alter table public.%I add constraint %I foreign key (autor_id) references public.perfiles on delete set null', t, t || '_autor_id_fkey');
  end loop;
end $$;

-- Las fotos grandes guardadas en la sesión rompían el inicio de sesión
update auth.users set raw_user_meta_data = raw_user_meta_data - 'avatar' where raw_user_meta_data ? 'avatar';
alter table public.perfiles drop constraint if exists perfiles_avatar_check;
update public.perfiles set avatar = 'a1'
 where not (avatar ~ '^a[1-5]$' or (avatar like 'data:image/%' and length(avatar) <= 60000));
alter table public.perfiles add constraint perfiles_avatar_check
  check (avatar ~ '^a[1-5]$' or (avatar like 'data:image/%' and length(avatar) <= 60000));

-- 3. FUNCIONES
create or replace function public.mi_rol() returns text language sql stable security definer set search_path = ''
as $$ select rol from public.perfiles where id = auth.uid() $$;

-- ¿El alumno actual usó o reportó este equipo? (para mostrarle las respuestas del técnico)
create or replace function public.me_incumbe(p_equipo text) returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.sesiones where equipo = p_equipo and alumno_id = auth.uid())
      or exists (select 1 from public.registros where equipo = p_equipo and autor_id = auth.uid())
$$;

-- Toda cuenta nueva es de ALUMNO. El rol solo se cambia con 2_roles.sql.
create or replace function public.crear_perfil() returns trigger language plpgsql security definer set search_path = ''
as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if lower(coalesce(new.email, '')) !~ '@(cbtis83\.edu\.mx|dgeti\.sems\.gob\.mx|remoto\.sems\.gob\.mx)$' then
    raise exception 'Solo se permiten correos institucionales';
  end if;
  insert into public.perfiles (id, nombre, apellidos, matricula, lista, avatar) values (
    new.id,
    coalesce(nullif(left(btrim(m->>'nombre'), 60), ''), 'Sin nombre'),
    coalesce(left(btrim(m->>'apellidos'), 80), ''),
    nullif(upper(left(btrim(m->>'matricula'), 30)), ''),
    case when m->>'lista' ~ '^[1-9][0-9]?$' then (m->>'lista')::int end,
    case when m->>'avatar' ~ '^a[1-5]$' then m->>'avatar' else 'a1' end);
  return new;
end $$;
drop trigger if exists al_registrarse on auth.users;
create trigger al_registrarse after insert on auth.users for each row execute function public.crear_perfil();

create or replace function public.estado_equipos() returns table (equipo text, estado text)
language sql stable security definer set search_path = ''
as $$
  select e.id, case
    when e.condicion = 'fuera' or exists (select 1 from public.tickets t where t.equipo = e.id and t.estatus <> 'Resuelto' and t.prioridad = 'Alta') then 'fuera'
    when exists (select 1 from public.sesiones s where s.equipo = e.id and s.salida is null) then 'uso'
    when e.condicion = 'obs' or exists (select 1 from public.tickets t where t.equipo = e.id and t.estatus <> 'Resuelto') then 'observacion'
    else 'disponible' end
  from public.equipos e where auth.uid() is not null and e.activo
$$;

create or replace function public.validar_sesion() returns trigger language plpgsql security definer set search_path = ''
as $$ declare p public.perfiles; begin
  if tg_op = 'UPDATE' then
    if new.salida is not distinct from old.salida then return new; end if; -- p. ej. al borrar un usuario
    if old.salida is not null then raise exception 'La sesión ya estaba cerrada'; end if;
    new.salida := now(); return new;
  end if;
  if public.mi_rol() = 'alumno' then
    select * into p from public.perfiles where id = auth.uid();
    if p.matricula is null then raise exception 'Tu cuenta no tiene matrícula registrada'; end if;
    new.alumno_id := p.id; new.matricula := p.matricula; new.alumno := btrim(p.nombre || ' ' || p.apellidos);
  else
    -- Check-in manual: se liga a la cuenta del alumno para que él pueda hacer check-out
    new.alumno_id := (select id from public.perfiles where matricula = upper(btrim(new.matricula)));
  end if;
  new.entrada := now(); new.salida := null;
  if (select x.estado from public.estado_equipos() x where x.equipo = new.equipo) is distinct from 'disponible' then
    raise exception 'El equipo no está disponible';
  end if;
  return new;
end $$;
drop trigger if exists validar_sesion on public.sesiones;
create trigger validar_sesion before insert or update on public.sesiones for each row execute function public.validar_sesion();

create or replace function public.limitar_tecnico() returns trigger language plpgsql set search_path = ''
as $$ begin
  if public.mi_rol() = 'tecnico' and (to_jsonb(new) - 'condicion') <> (to_jsonb(old) - 'condicion') then
    raise exception 'El técnico solo puede cambiar la condición';
  end if;
  return new;
end $$;
drop trigger if exists limitar_tecnico on public.equipos;
create trigger limitar_tecnico before update on public.equipos for each row execute function public.limitar_tecnico();

create or replace function public.actualizar_ticket(p_ticket bigint, p_estatus text, p_nota text) returns void
language plpgsql set search_path = ''
as $$ declare v_equipo text; begin
  update public.tickets set estatus = p_estatus where id = p_ticket returning equipo into v_equipo;
  if v_equipo is null then raise exception 'Sin permiso o el ticket no existe'; end if;
  insert into public.historial (ticket, estatus, nota) values (p_ticket, p_estatus, p_nota);
  if p_estatus = 'Resuelto' and not exists (select 1 from public.tickets where equipo = v_equipo and estatus <> 'Resuelto') then
    update public.equipos set condicion = 'ok' where id = v_equipo;
  end if;
end $$;

-- Reporte del alumno: ticket + bitácora en una sola operación (o se guarda todo o nada)
create or replace function public.reportar_equipo(
  p_equipo text, p_condicion text, p_comentario text default '', p_tipo text default 'Falla de hardware',
  p_prioridad text default 'Media', p_alumno text default '', p_grupo text default '',
  p_docente text default '', p_horario text default '') returns void
language plpgsql security definer set search_path = ''
as $$
declare yo public.perfiles; s public.sesiones; v_nota text := btrim(coalesce(p_comentario, ''));
begin
  select * into yo from public.perfiles where id = auth.uid();
  if yo.id is null then raise exception 'Inicia sesión para reportar'; end if;
  if not exists (select 1 from public.equipos where id = p_equipo and activo) then raise exception 'El equipo no existe'; end if;
  if p_condicion is null or p_condicion not in ('ok','obs','fuera') then raise exception 'Estado no válido'; end if;

  if p_condicion = 'ok' then
    select * into s from public.sesiones where equipo = p_equipo and alumno_id = yo.id order by id desc limit 1;
    insert into public.registros (equipo, condicion, comentario, alumno_uso, grupo_uso, docente_uso, horario_uso)
    values (p_equipo, 'ok', 'Buen estado', btrim(yo.nombre || ' ' || yo.apellidos) || coalesce(' (' || yo.matricula || ')', ''),
            coalesce(s.grupo, ''), coalesce(s.docente, ''), coalesce(s.horario, ''));
    return;
  end if;

  if length(v_nota) < 5 then raise exception 'Describe la falla (mínimo 5 caracteres)'; end if;
  insert into public.tickets (equipo, tipo, prioridad, descripcion)
  values (p_equipo, p_tipo, case when p_condicion = 'fuera' then 'Alta' else p_prioridad end, v_nota)
  on conflict (equipo, tipo) where estatus <> 'Resuelto'
  do update set prioridad = case when excluded.prioridad = 'Alta' then 'Alta' else public.tickets.prioridad end;
  insert into public.registros (equipo, condicion, comentario, alumno_uso, grupo_uso, docente_uso, horario_uso)
  values (p_equipo, p_condicion, v_nota, left(coalesce(p_alumno, ''), 120), upper(left(coalesce(p_grupo, ''), 10)),
          left(coalesce(p_docente, ''), 100), left(coalesce(p_horario, ''), 10));
end $$;

-- Cambio de condición hecho por el administrador
create or replace function public.fijar_condicion(
  p_equipo text, p_condicion text, p_comentario text default '', p_alumno text default '',
  p_grupo text default '', p_docente text default '', p_horario text default '') returns void
language plpgsql set search_path = ''
as $$ begin
  if public.mi_rol() is distinct from 'admin' then raise exception 'permission denied'; end if;
  if p_condicion = 'ok' and exists (select 1 from public.tickets where equipo = p_equipo and estatus <> 'Resuelto') then
    raise exception 'El equipo tiene tickets abiertos; resuélvelos primero';
  end if;
  update public.equipos set condicion = p_condicion where id = p_equipo;
  insert into public.registros (equipo, condicion, comentario, alumno_uso, grupo_uso, docente_uso, horario_uso)
  values (p_equipo, p_condicion, coalesce(nullif(btrim(p_comentario), ''), 'Buen estado'),
          coalesce(p_alumno, ''), upper(coalesce(p_grupo, '')), coalesce(p_docente, ''), coalesce(p_horario, ''));
end $$;

-- Revisión del técnico: actualiza tickets, equipo y bitácora de una sola vez
create or replace function public.revisar_equipo(p_equipo text, p_condicion text, p_nota text) returns void
language plpgsql set search_path = ''
as $$ declare t record; v_estatus text; v_titulo text; begin
  if coalesce(public.mi_rol(), '') not in ('tecnico','admin') then raise exception 'permission denied'; end if;
  if btrim(coalesce(p_nota, '')) = '' then raise exception 'Escribe una observación'; end if;
  v_estatus := case p_condicion when 'ok' then 'Resuelto' when 'obs' then 'En revisión' else 'Abierto' end;
  v_titulo  := case p_condicion when 'ok' then 'Reparado' when 'obs' then 'En reparación' else 'Pendiente' end;
  for t in select id from public.tickets where equipo = p_equipo and estatus <> 'Resuelto' loop
    perform public.actualizar_ticket(t.id, v_estatus, btrim(p_nota));
  end loop;
  update public.equipos set condicion = p_condicion where id = p_equipo;
  insert into public.registros (equipo, condicion, comentario)
  values (p_equipo, p_condicion, left('[Técnico · ' || v_titulo || '] ' || btrim(p_nota), 300));
end $$;

-- 4. PERMISOS
revoke all on public.perfiles, public.laboratorios, public.horarios_laboratorio, public.equipos, public.sesiones, public.tickets, public.historial, public.registros from anon, authenticated;
grant select on public.perfiles, public.laboratorios, public.horarios_laboratorio, public.equipos, public.sesiones, public.tickets, public.historial, public.registros to authenticated;
grant update (avatar) on public.perfiles to authenticated;
grant insert, delete on public.horarios_laboratorio to authenticated;
grant insert on public.equipos to authenticated;
grant update (serie, procesador, ram, almacenamiento, perifericos, software, condicion, activo) on public.equipos to authenticated;
grant insert (equipo, alumno_id, matricula, alumno, grupo, docente, asignatura, horario) on public.sesiones to authenticated;
grant update (salida) on public.sesiones to authenticated;
grant update (estatus) on public.tickets to authenticated;
grant insert (ticket, estatus, nota) on public.historial to authenticated;
grant insert (equipo, condicion, comentario, alumno_uso, grupo_uso, docente_uso, horario_uso) on public.registros to authenticated;

revoke execute on function public.mi_rol(), public.me_incumbe(text), public.estado_equipos(), public.actualizar_ticket(bigint,text,text),
  public.reportar_equipo(text,text,text,text,text,text,text,text,text), public.fijar_condicion(text,text,text,text,text,text,text),
  public.revisar_equipo(text,text,text), public.crear_perfil(), public.validar_sesion(), public.limitar_tecnico() from public, anon;
grant execute on function public.mi_rol(), public.me_incumbe(text), public.estado_equipos(), public.actualizar_ticket(bigint,text,text),
  public.reportar_equipo(text,text,text,text,text,text,text,text,text), public.fijar_condicion(text,text,text,text,text,text,text),
  public.revisar_equipo(text,text,text) to authenticated;

-- 5. SEGURIDAD POR FILA: cada alumno ve solo lo suyo; el personal ve todo
alter table public.perfiles enable row level security;
alter table public.laboratorios enable row level security;
alter table public.horarios_laboratorio enable row level security;
alter table public.equipos enable row level security;
alter table public.sesiones enable row level security;
alter table public.tickets enable row level security;
alter table public.historial enable row level security;
alter table public.registros enable row level security;

-- Elimina las políticas anteriores
do $$ declare p record; begin
  for p in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('perfiles','laboratorios','horarios_laboratorio','equipos','sesiones','tickets','historial','registros') loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy ver on public.perfiles for select to authenticated
  using (id = auth.uid() or rol in ('admin','tecnico') or public.mi_rol() in ('admin','tecnico'));
create policy mi_avatar on public.perfiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy ver on public.laboratorios for select to authenticated using (true);
create policy ver on public.horarios_laboratorio for select to authenticated using (true);
create policy gestionar on public.horarios_laboratorio for all to authenticated
  using (public.mi_rol() in ('admin','tecnico')) with check (public.mi_rol() in ('admin','tecnico'));

create policy ver on public.equipos for select to authenticated using (true);
create policy alta on public.equipos for insert to authenticated with check (public.mi_rol() in ('admin','tecnico'));
create policy cambio on public.equipos for update to authenticated using (public.mi_rol() in ('admin','tecnico'));

create policy ver on public.sesiones for select to authenticated
  using (alumno_id = auth.uid() or public.mi_rol() in ('admin','tecnico'));
create policy entrada on public.sesiones for insert to authenticated with check (alumno_id = auth.uid() or public.mi_rol() = 'admin');
create policy salida on public.sesiones for update to authenticated using (alumno_id = auth.uid() or public.mi_rol() = 'admin');

create policy ver on public.tickets for select to authenticated
  using (autor_id = auth.uid() or public.mi_rol() in ('admin','tecnico'));
create policy seguimiento on public.tickets for update to authenticated using (public.mi_rol() in ('admin','tecnico'));

create policy ver on public.historial for select to authenticated
  using (public.mi_rol() in ('admin','tecnico') or exists (select 1 from public.tickets t where t.id = ticket and t.autor_id = auth.uid()));
create policy anotar on public.historial for insert to authenticated with check (autor_id = auth.uid() and public.mi_rol() in ('admin','tecnico'));

create policy ver on public.registros for select to authenticated
  using (autor_id = auth.uid() or public.mi_rol() in ('admin','tecnico')
    or (public.me_incumbe(equipo) and exists (select 1 from public.perfiles p where p.id = autor_id and p.rol <> 'alumno')));
create policy crear on public.registros for insert to authenticated with check (autor_id = auth.uid() and public.mi_rol() in ('admin','tecnico'));

-- 6. DATOS INICIALES: Labs 1 y 2 (12 PCs) + Lab 3 (47 PCs)
insert into public.equipos (id, lab, numero, serie, procesador, ram, almacenamiento, perifericos, software)
select format('LAB%s-PC%s', l, lpad(n::text, 2, '0')), l, n, format('SN-%s%s', l, lpad(n::text, 4, '0')),
  case l when 1 then 'Intel Core i5-12400' else 'AMD Ryzen 5 5600G' end,
  case l when 1 then '16 GB' else '8 GB' end, '512 GB SSD', 'Completos',
  case l when 1 then array['Windows 11','VS Code','Python','XAMPP','MySQL']
         else array['Ubuntu','VS Code','Java JDK','NetBeans','Docker'] end
from generate_series(1,2) l, generate_series(1,12) n
on conflict do nothing;

insert into public.equipos (id, lab, numero, serie, procesador, ram, almacenamiento, perifericos, software)
select format('LAB3-PC%s', lpad(n::text, 2, '0')), 3, n, format('SN-3%s', lpad(n::text, 4, '0')),
  'Intel Core i5-12400', '16 GB', '512 GB SSD', 'Completos',
  array['Windows 11','VS Code','Python','Java JDK','NetBeans','XAMPP','MySQL']
from generate_series(1,47) n
on conflict do nothing;

-- Horario inicial Laboratorio N° 3 (AGOSTO 26 - ENERO 27)
insert into public.horarios_laboratorio (lab, dia, hora_rango, grupo, docente, periodo)
select * from (values
  (3, 'LUNES',     '10-11', '5 AMP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'LUNES',     '11-12', '5 AMP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'LUNES',     '13-14', '5 AVP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'LUNES',     '14-15', '5 AVP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'MARTES',    '10-11', '5 AMP', 'ANGELES MATA GUADALUPE',      'AGOSTO 26 - ENERO 27'),
  (3, 'MARTES',    '11-12', '5 AMP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'MARTES',    '12-13', '5 AVP', 'ANGELES MATA GUADALUPE',      'AGOSTO 26 - ENERO 27'),
  (3, 'MARTES',    '13-14', '5 AVP', 'ANGELES MATA GUADALUPE',      'AGOSTO 26 - ENERO 27'),
  (3, 'MARTES',    '15-16', '5 AVP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'MIERCOLES', '8-9',   '5 AMP', 'ANGELES MATA GUADALUPE',      'AGOSTO 26 - ENERO 27'),
  (3, 'MIERCOLES', '9-10',  '5 AMP', 'ANGELES MATA GUADALUPE',      'AGOSTO 26 - ENERO 27'),
  (3, 'MIERCOLES', '12-13', '5 AVP', 'ANGELES MATA GUADALUPE',      'AGOSTO 26 - ENERO 27'),
  (3, 'MIERCOLES', '13-14', '5 AVP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'JUEVES',    '16-17', '5 AVP', 'ANGELES MATA GUADALUPE',      'AGOSTO 26 - ENERO 27'),
  (3, 'VIERNES',   '8-9',   '5 AMP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'VIERNES',   '9-10',  '5 AMP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'VIERNES',   '10-11', '5 AMP', 'ANGELES MATA GUADALUPE',      'AGOSTO 26 - ENERO 27'),
  (3, 'VIERNES',   '13-14', '5 AVP', 'CORTES GOMEZ MARIA VICTORIA', 'AGOSTO 26 - ENERO 27'),
  (3, 'VIERNES',   '14-15', '5 AVP', 'ANGELES MATA GUADALUPE',      'AGOSTO 26 - ENERO 27')
) as v(lab, dia, hora_rango, grupo, docente, periodo)
where not exists (select 1 from public.horarios_laboratorio where lab = 3);

commit;
