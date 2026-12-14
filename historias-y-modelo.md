# Sprint 1: análisis y diseño

## Historias de usuario
| ID | Como | Quiero | Para | Criterio de aceptación |
|----|------|--------|------|------------------------|
| HU1 | alumno | crear mi cuenta con avatar | identificarme | No se aceptan correos ni matrículas repetidos |
| HU2 | alumno | hacer check-in y check-out | registrar mi práctica | Solo en equipos disponibles; se guarda la hora |
| HU3 | alumno/docente | reportar una falla | que se atienda | Se crea un ticket y cambia el color del mapa |
| HU4 | encargado | administrar el inventario | tener fichas al día | Alta, consulta, edición y baja solo para este rol |
| HU5 | técnico | cambiar el estatus de un ticket | dar seguimiento | Requiere observación y actualiza el mapa |
| HU6 | encargado | exportar e importar datos | respaldar | Archivo JSON validado |

## Modelo de datos (esquema)
```mermaid
erDiagram
  EQUIPO ||--o{ SESION : "se presta en"
  EQUIPO ||--o{ TICKET : "tiene"
  EQUIPO ||--o{ REGISTRO : "recibe"
  USUARIO ||--o{ SESION : "matricula"
  USUARIO { string correo PK
    string hash
    string rol
    string nombre
    string apellidos
    string matricula
    string lista
    string avatar }
  EQUIPO { string id PK
    int lab
    int numero
    string serie
    string procesador
    string ram
    string almacenamiento
    string perifericos
    list software
    string condicion }
  SESION { string id PK
    string equipo FK
    string matricula
    string alumno
    string grupo
    string docente
    string asignatura
    date entrada
    date salida }
  TICKET { string id PK
    string equipo FK
    string autor
    string tipo
    string prioridad
    string descripcion
    string estatus
    date fecha
    list historial }
  REGISTRO { string id PK
    string equipo FK
    string autor
    string condicion
    string comentario
    date fecha }
```

## Wireframes
Agreguen en esta carpeta los bocetos de las vistas principales.

## Reglas del semáforo
1. Rojo: condición "fuera" o ticket abierto de prioridad Alta.
2. Azul: sesión activa.
3. Amarillo: condición "obs" o cualquier ticket abierto.
4. Verde: en otro caso.
