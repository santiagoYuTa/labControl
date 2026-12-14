# LabControl v2
Bitácora y control de los laboratorios de cómputo del CBTis No. 83. HTML, CSS y JavaScript sin dependencias, con Supabase.

**Para instalarlo sigue [GUIA_SUPABASE.md](GUIA_SUPABASE.md).**

## Perfiles
| Perfil | Cómo entra | Qué puede hacer |
|---|---|---|
| Alumno | Crea su cuenta | Check-in y check-out, reportar fallas, ver sus reportes y respuestas, mapa |
| Técnico | Cuenta creada en Supabase | Revisar equipos, tickets, comentarios, horarios, agregar PCs |
| Administrador | Cuenta creada en Supabase | Condición de equipos, inventario, bitácora y PDF, tickets, horarios, respaldo |

## Cambios de esta versión
**Seguridad**
- Cada alumno ve solo sus sesiones, reportes y datos.
- El servidor exige correo institucional y toda cuenta nueva es de alumno.
- Reportes y revisiones se guardan completos o no se guardan.

**Errores corregidos**
- Una foto de perfil grande podía romper la sesión: ahora se reduce y se guarda aparte.
- Con más de 1000 registros dejaban de verse los nuevos.
- "Mal estado" pintaba el equipo en amarillo; ahora en rojo.
- El alumno no podía hacer check-out si el administrador le hizo el check-in.
- El PDF mezclaba observaciones de otros días.
- No se podían borrar usuarios que ya tenían historial.
- Una observación larga del técnico hacía fallar el guardado.
- La actualización automática podía borrar un formulario tras un error.
- Los avisos de error quedaban ocultos detrás de las ventanas.

**Mejoras**
- "Tus reportes" para el alumno, con el seguimiento de cada falla.
- Dar de baja un equipo conserva su historial.
- El horario se propone según la hora actual.
- Confirmación antes de borrar un bloque de horario.

## Archivos de base de datos
- `supabase/1_instalar.sql`: instala o actualiza todo.
- `supabase/2_roles.sql`: asigna técnico y administradores.
