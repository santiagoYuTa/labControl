# Cómo conectar LabControl con Supabase, paso por paso

Piensa así: la **página** es el mostrador y **Supabase** es el almacén donde se guarda todo.
Vas a construir el almacén, darle llaves al personal y decirle al mostrador dónde está.

## Paso 1. Crea (o abre) tu proyecto
1. Entra a https://supabase.com e inicia sesión.
2. Si ya tienes el proyecto de LabControl, ábrelo. Si no, pulsa **New project**.
3. Ponle nombre (`labcontrol`), inventa una contraseña de base de datos y **anótala**.
4. Elige la región más cercana y espera un par de minutos.

## Paso 2. Construye el almacén (las tablas)
1. En el menú izquierdo abre **SQL Editor** y pulsa **New query**.
2. Abre `supabase/1_instalar.sql` con el Bloc de notas, selecciona todo (Ctrl+A) y copia (Ctrl+C).
3. Pégalo en Supabase y pulsa **Run**.
4. Si avisa que hay operaciones "destructivas", confirma. Es normal: el script reemplaza reglas viejas.
5. Debe terminar sin errores en rojo.

## Paso 3. Quita la confirmación por correo
El correo gratuito de Supabase no envía mensajes a tus alumnos, así que no podrían activar su cuenta.
1. Ve a **Authentication > Sign In / Providers**.
2. Comprueba que **Allow new users to sign up** esté encendido.
3. Abre el proveedor **Email**, apaga **Confirm email** y pulsa **Save**.

## Paso 4. Crea las 4 cuentas del personal
Ve a **Authentication > Users > Add user > Create new user**. Repite 4 veces:

| Correo | Perfil |
|---|---|
| tecnico@cbtis83.edu.mx | Técnico |
| mariaviccg@cbtis83.edu.mx | Administrador |
| mcaagiss@cbtis83.edu.mx | Administrador |
| guadalupeangeles@cbtis83.edu.mx | Administrador |

En cada una escribe la contraseña del personal y marca **Auto Confirm User**.

> Haz este paso **antes** de compartir la página, para que nadie registre esos correos primero.
> Si dice que un correo ya existe, bórralo en la lista y vuelve a crearlo.

## Paso 5. Entrega las llaves (los roles)
1. **SQL Editor > New query**.
2. Pega todo `supabase/2_roles.sql` y pulsa **Run**.
3. Abajo deben aparecer **4 filas**. Si hay menos, revisa que los correos del paso 4 estén bien escritos y ejecútalo otra vez.

## Paso 6. Dile a la página dónde está el almacén
1. En Supabase pulsa **Connect** (arriba). También está en **Settings > API Keys**.
2. Copia la **Project URL** y la **Publishable key** (`sb_publishable_...`).
3. Abre `js/supabase-config.js` con el Bloc de notas y reemplaza los dos valores, sin borrar las comillas:

```js
const SUPABASE_URL = 'https://TU-PROYECTO.supabase.co';
const SUPABASE_KEY = 'sb_publishable_...';
```

**Nunca** pegues la *secret key* ni la *service_role*.

## Paso 7. Prueba
1. Abre `index.html` con doble clic (Chrome o Edge).
2. Entra como administrador y revisa que aparezcan las computadoras en **Mapa**.
3. Cierra sesión, crea una cuenta de alumno y haz un check-in y un reporte.
4. Entra como técnico, responde el reporte y vuelve al alumno: verá la respuesta en **Tus reportes**.

## Paso 8. Publícala en internet (opcional)
1. Entra a https://app.netlify.com/drop
2. Arrastra la carpeta `LabControl` completa.
3. Te da un enlace para compartir. Crea una cuenta en Netlify para conservarlo.

## Si algo falla
| Mensaje | Qué hacer |
|---|---|
| Falta preparar la base de datos | Repite el paso 2 |
| La llave de Supabase no es válida | Copia de nuevo la llave (paso 6) |
| No hay conexión con la base de datos | Revisa internet y la URL. En el plan gratis, un proyecto sin uso por una semana se pausa: entra a Supabase y reactívalo |
| Correo o contraseña incorrectos | Revisa la cuenta en Authentication > Users |
| Confirma tu correo antes de ingresar | Repite el paso 3; las cuentas ya creadas bórralas y créalas de nuevo |
| El personal entra como alumno | Repite el paso 5 |
| No se pudo crear la cuenta | La matrícula ya está registrada, o el correo no es institucional |

## Cambiar una contraseña
En **SQL Editor** (cambia el correo y la contraseña nueva; no guardes ese texto en el proyecto):

```sql
update auth.users
   set encrypted_password = extensions.crypt('NUEVA_CONTRASEÑA', extensions.gen_salt('bf'))
 where email = 'tecnico@cbtis83.edu.mx';
```

## Importante sobre seguridad
- Usar la misma contraseña para todo el personal es riesgoso. Cámbiala por una distinta y larga para cada quien.
- Sin confirmación por correo, alguien podría registrarse como alumno con un correo institucional que no es suyo.
  Para evitarlo más adelante, configura un correo propio (SMTP) y vuelve a encender **Confirm email**.
