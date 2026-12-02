# MediaDesign OS — Documento de definición v3 (para revisión cruzada)

## 0. Para quién es este documento y qué se pide

Este documento lo preparó Claude (Anthropic) junto con Pablo, de MediaDesign, para pasárselo a ChatGPT.

ChatGPT ya había tomado la propuesta original y la había pulido con una definición de producto muy clara (el documento "MediaDesign OS administra el trabajo, las herramientas externas lo ejecutan"). Este documento parte de esa versión, la resume completa, y le suma una corrección importante que surgió después: **pizarra por cliente en vez de pizarra única**, más los ajustes de PWA/notificaciones y la decisión de base de datos.

**Lo que se pide:**
1. Comparar esta versión con la que vos ya habías armado y decir qué mejora y qué empeora.
2. Señalar riesgos, huecos o contradicciones — no solo pulir el texto.
3. Opinar sobre las **decisiones abiertas** de la sección 12.
4. Devolver una versión final consolidada, marcando qué cambiaste y por qué.

---

## 1. Qué es MediaDesign OS

Herramienta interna de **organización, coordinación, seguimiento y aprobación del trabajo** de MediaDesign — *Estudio Digital Integral*, que dirigen Pablo y Yamila.

> **MediaDesign OS administra el trabajo. Las herramientas externas ejecutan el trabajo.**

No es un editor ni reemplaza nada de lo que ya se usa: Canva (diseño), CapCut (video), Google Drive (archivos), GitHub / Cursor / VS Code (desarrollo web), Instagram / Meta (publicación). Solo debe responder rápido:

- ¿Qué hay que hacer, para qué cliente y quién lo hace?
- ¿En qué etapa está y cuándo vence?
- ¿Está bloqueado o esperando algo?
- ¿Quién lo tiene que revisar? ¿Está aprobado?
- ¿Ya se publicó o entregó?
- ¿Dónde están los archivos y herramientas relacionadas?

**Servicios de MediaDesign:** sitios web, landing pages, tiendas online, gestión de redes, diseño gráfico, branding y contenido audiovisual.

**Criterio para cualquier función nueva:** ¿ayuda a organizar, coordinar, revisar, aprobar o recordar trabajo? Si empieza a diseñar, editar video, guardar archivos pesados, programar o reemplazar herramientas especializadas, no entra.

**Qué NO hace:** editar imágenes/video/código, almacenar archivos pesados (solo enlaces a Drive/Canva/etc.), guardar contraseñas (a lo sumo un enlace a un gestor como Bitwarden), chat interno completo (alcanzan los comentarios dentro de cada tarea), contabilidad completa.

---

## 2. Marca y estética

- La marca es **MediaDesign**. Ya no existen DevCraft / MediaCraft como marcas separadas dentro del sistema — no hay campo "marca" en las tareas.
- Las pantallas de referencia que circularon como demo sirvieron para validar la estructura y el flujo, no el estilo visual final. La estética definitiva se aplica después del núcleo funcional.
- Identidad de marca:
  - Colores: `#000000`, `#ffffff`, `#18375d` (azul de marca), `#00ffff` (cian), `#ff00ff` (magenta).
  - Tipografías: Macabro Danger, SRC-N Seven, Helvetica Now Display.
- Criterio de uso: azul de marca como color estructural; cian y magenta como acentos puntuales; **verde** reservado para "Aprobado" y **rojo** para "bloqueada/vencida", para que los colores de estado no pierdan significado.
- Pendiente a verificar: licencias web de Helvetica Now Display y Macabro Danger. Si no alcanzan para uso web, usar una fuente libre para la interfaz general y reservar las de marca para logo y títulos grandes.

---

## 3. Estructura principal: Cliente → Proyecto → Tarea

No se conecta directamente cliente con tareas. La jerarquía es:

```text
Cliente
   ↓
Proyecto / Campaña
   ↓
Tareas
```

Ejemplo redes:
```text
IMS
└── Gestión de redes septiembre
    ├── Reel Ecografía
    ├── Día del Corazón
    ├── Alzheimer
    └── Seguridad del Paciente
```

Ejemplo desarrollo web:
```text
Centro Médico de la Planta
└── Nueva web institucional
    ├── Desarrollo
    ├── Responsive
    ├── Formularios
    ├── QA
    └── Deploy
```

En el MVP, `Proyecto` puede ser una estructura simple dentro del cliente (no un módulo complejo aparte) y crecer después.

---

## 4. Corrección clave: una pizarra por cliente, no una pizarra única

Esto es lo que se ajustó sobre la versión anterior. **Cada cliente tiene su propia pizarra Kanban**, con las mismas 4 etapas en todas, pero cada tarea vive en la pizarra de **un solo cliente** (y opcionalmente un solo proyecto dentro de él).

```text
Cliente IMS            → Pizarra IMS            → Pendiente | En trabajo | Revisión | Aprobado
Cliente Santa María    → Pizarra Santa María    → Pendiente | En trabajo | Revisión | Aprobado
Centro Médico de la Planta → Pizarra …          → Pendiente | En trabajo | Revisión | Aprobado
```

**Vista global ("Todo junto"):** una pantalla aparte que junta las tareas de todos los clientes, filtrable por cliente, persona, etapa y fecha — para tener panorama sin entrar a cada pizarra una por una.

**Propuesta de implementación (a validar por ChatGPT):** una "pizarra" no necesita ser una entidad de base de datos aparte. Puede ser simplemente la lista de tareas de un cliente agrupadas por etapa (`tasks` filtradas por `client_id`, agrupadas por `stage`), y la vista global es la misma consulta sin el filtro de cliente. Esto evita mantener dos estructuras paralelas. Los proyectos funcionan como sub-filtro dentro de la pizarra de cada cliente, porque un cliente puede tener varios proyectos activos a la vez. Para trabajo interno de MediaDesign (marketing propio, administración) se sugiere un cliente especial "MediaDesign (interno)", así toda tarea tiene cliente y pizarra sin excepciones.

---

## 5. Estados de una tarea — producción y salida por separado

**Estado de producción** (posición en la pizarra del cliente):
```text
Pendiente → En trabajo → Revisión → Aprobado
```

**Estado de salida** (separado, para no confundir "aprobado" con "publicado"):
```text
Sin programar → Programado → Publicado / Entregado
```

Ejemplo:
```text
Reel IMS
Producción: ✅ Aprobado
Salida: 🕐 Programado para 29/09
```

Las opciones de salida cambian según el tipo de tarea: un reel llega a Programado/Publicado, una web a Deploy/Entregado, una propuesta a Enviada.

---

## 6. Estado "Bloqueada"

Cualquier tarea puede marcarse 🔴 **Bloqueada**, con un motivo:
```text
Esperando cliente / material / información / grabación / aprobación externa / otro
```
No se crea una columna nueva por cada causa — es un flag sobre la tarea existente, visible en cualquier etapa.

---

## 7. Revisión: aprobar o solicitar cambios, con historial

El paso de Revisión no es binario simple. Dentro de la tarea hay dos acciones:
```text
✅ Aprobar          ↩ Solicitar cambios
```

Si se solicitan cambios, la tarea vuelve a **En trabajo** y queda registrado qué pasó (quién, cuándo, qué pidió). Al reenviarse, sube de versión (Versión 2, 3…) sin borrar el historial anterior. Se debe poder reconstruir: quién revisó, cuándo, qué pidió, qué versión, quién aprobó y cuándo.

**Regla de aprobación entre los dos socios:** quien hizo la pieza la manda a revisión (eso cuenta como su OK) y el revisor debe ser **la otra persona**. Si esa persona no está disponible, un admin puede aprobar igual, y queda registrado que fue una excepción. Esta regla conviene validarla en el backend/base de datos, no solo en la interfaz.

**"Enviar a revisión"** es una acción central y visible: cambia el estado automáticamente de En trabajo a Revisión y notifica al revisor (push + email + actividad en la app). Dentro de la tarea, accesos directos a las herramientas externas (🎨 Abrir Canva, 📁 Abrir Drive) para que el revisor no tenga que buscarlas.

---

## 8. Captura rápida / Inbox

Acción rápida disponible desde cualquier pantalla (ej. Ctrl+K): se escribe una línea de texto libre y Enter crea un elemento en el Inbox, sin tener que completar cliente/proyecto/responsable en el momento. Se organiza después. También permite accesos directos: `+ Tarea`, `+ Idea`, `+ Evento`, `+ Cliente`, `+ Prospecto`.

---

## 9. Tareas recurrentes y plantillas

Trabajos que se repiten periódicamente (ej. "todos los días 20, preparar planificación IMS del próximo mes"; "todos los viernes, revisar contenido de la semana próxima") deberían generarse solos, sin depender de que alguien se acuerde. De la misma familia: **plantillas de proyecto** (esqueleto de tareas para "gestión de redes mensual" o para una web nueva), que evitan cargar a mano lo mismo cada vez.

---

## 10. Aula de Ideas

Pizarra libre de stickers, mucho menos estructurada que la pizarra de trabajo. No necesita responsable, fecha, prioridad, estado ni cliente obligatorio — es solo una idea. Acción central: **"Convertir en tarea"**, que pide título, cliente, proyecto, responsable, fecha y tipo, y la manda a Pendiente en la pizarra de ese cliente.

```text
Idea → Tarea → En trabajo → Revisión → Aprobación → Publicación / Entrega
```

---

## 11. Centro de actividad

Registro de acciones importantes (no cada micro-movimiento) para que Pablo y Yamila sepan qué hizo el otro sin preguntar: crear, mover de etapa, enviar a revisión, aprobar, solicitar cambios, bloquear.

---

## 12. Dashboard operativo (no de métricas)

Pantalla de entrada centrada en "¿qué necesita mi atención hoy?": tareas asignadas, cuántas esperan tu revisión, vencidas, publicaciones de hoy, próximos eventos. Las estadísticas y gráficos quedan para después — primero utilidad operativa del día a día.

---

## 13. Vista "Mi trabajo"

Vista personal por usuario, aparte de las pizarras por cliente: Hoy, Próximas, En trabajo, Esperando mi revisión, Bloqueadas, Vencidas. Así ni Pablo ni Yamila necesitan recorrer cada pizarra de cliente buscando lo suyo.

---

## 14. Ficha completa del cliente

Página propia por cliente: Resumen, Proyectos, Tareas (= su pizarra), Contenido, Archivos/Enlaces, Notas, Actividad. Datos de contacto, servicio contratado, estado, fecha de inicio, y enlaces de referencia (Drive, Canva, manual de marca, sitio) — nunca contraseñas.

---

## 15. Lo que MediaDesign OS no almacena

No es almacenamiento masivo (nada de video 4K, proyectos de CapCut completos, fotos originales de clientes) ni gestor de contraseñas. Guarda **enlaces**, no los archivos en sí: Drive para archivos, Canva para diseño, CapCut para edición, GitHub para código. Dentro de cada tarea, una sección de accesos directos a esas herramientas.

---

## 16. Comentarios dentro de las tareas

Sí, pero acotados al trabajo puntual de esa tarea — no es un chat interno completo. La conversación relevante queda vinculada a la pieza en cuestión en vez de perderse en WhatsApp.

---

## 17. Notificaciones útiles

Solo cuando hay algo que requiere acción real: te asignaron una tarea, te enviaron algo a revisar, pidieron cambios en tu trabajo, vence en 24hs / hoy / está vencida, publicación programada para hoy, algo lleva mucho tiempo en Revisión sin respuesta, recordatorio de "próxima acción" en Ventas. No se notifican aperturas ni movimientos menores — demasiadas notificaciones terminan ignorándose todas.

---

## 18. Búsqueda global

Disponible desde cualquier pantalla, cruza tareas, proyectos, clientes e ideas por texto libre. Se vuelve imprescindible en cuanto el volumen de tareas crece.

---

## 19. Aprobación externa del cliente — fase futura, no MVP

Una vez que Pablo y Yamila ya aprobaron internamente, "Enviar al cliente" generaría un enlace público (sin cuenta) donde el cliente puede aprobar, pedir cambios o comentar, quedando asociado a la tarea y versión exacta. Reemplazaría el "te mandé la segunda versión por WhatsApp — ¿cuál? — la de ayer". Se construye después de que el sistema interno funcione bien.

---

## 20. Ventas necesita "próxima acción"

El pipeline de Ventas (Nuevo contacto / Propuesta enviada / Seguimiento / Ganada / Perdida) no alcanza solo. Cada oportunidad necesita un campo de **próxima acción con fecha**, para no perder oportunidades por falta de seguimiento. Al ganar una venta, se debería crear el cliente (y su proyecto) automáticamente.

---

## 21. Cobros simples

Visibilidad básica de qué debería cobrarse, qué se cobró y qué falta (abonos mensuales, anticipo/saldo de proyectos puntuales) — sin intentar ser un sistema contable.

---

## 22. PWA y notificaciones — requisito desde el inicio, no fase futura

Uso real: cada socio en su PC y en su celular, incluyendo trabajo fuera de la oficina (grabaciones, eventos, visitas a clientes). Esto cambia respecto a versiones anteriores donde PWA quedaba para el final — ahora se considera **requisito desde el MVP**, no un lujo de fase 4.

**PWA:** instalable en pantalla de inicio. En celular debe permitir rápido: ver tareas, cambiar estado, crear ticket o idea, comentar, abrir Drive/Canva, aprobar o solicitar cambios, ver calendario.

**Puntos técnicos a resolver:**
- Push en iPhone solo funciona con la PWA **instalada** en pantalla de inicio (iOS 16.4+). Conviene sumar **email de respaldo** desde el día uno para no depender solo del push.
- Los avisos de vencimiento necesitan un **proceso programado en el servidor** (cron) que revise periódicamente — no alcanza con lógica en el navegador.
- Fechas con zona horaria (Argentina, UTC-3); las tareas recurrentes deben calcularse en esa hora para no generar corridas.
- Uso con mala señal en el campo (grabaciones): a definir si alcanza con lectura en caché o si hace falta poder crear tickets sin conexión y sincronizar después. Sugerencia: arrancar solo con lectura en caché.

---

## 23. Tiempo real

Si uno mueve, aprueba o solicita cambios en una tarea, el otro lo ve sin recargar. El objetivo es **sincronización**, no colaboración tipo Figma (no hace falta ver cursores en vivo). Con dos usuarios, "gana el último cambio" alcanza como estrategia de conflicto.

---

## 24. Arquitectura preparada para más usuarios

Aunque hoy son Pablo y Yamila, la base de datos no debería asumir que siempre serán solo dos. Estructura sugerida desde el inicio: `workspaces`, `workspace_members` (con rol), `profiles` — sin necesidad de construir permisos complejos todavía, pero dejando el camino abierto para sumar diseñador, editor o community manager más adelante.

---

## 25. Seguridad

Autenticación + reglas de acceso a nivel de base de datos desde el principio (no confiar solo en validaciones del frontend).

---

## 26. Stack técnico y decisión de base de datos — punto abierto

**Frontend:** Astro + React Islands + Tailwind CSS, desplegado en Vercel — stack que Pablo ya usa en sus otros proyectos.

**Base de datos — a definir entre Supabase y MongoDB.** La comparación para este caso de uso específico:

| | Supabase (PostgreSQL) | MongoDB Atlas |
|---|---|---|
| Autenticación | Incluida | Hay que sumar una aparte (Auth.js, Clerk, u otra) |
| Tiempo real | Incluido (Realtime) | Change Streams necesitan un proceso persistente; en despliegue serverless (Vercel) hace falta un servicio aparte (Pusher, Ably) o polling |
| Permisos/seguridad | Row Level Security a nivel de base | Se valida a mano en cada endpoint del backend |
| Forma de los datos | Muy relacionales (cliente → proyecto → tarea → revisiones → comentarios) — encajan naturalmente en tablas | Documentos flexibles; las relaciones se manejan a mano |
| Backend propio necesario | Mínimo | Hay que construir una capa de API |
| Costo | Conviene plan pago (el free tier pausa proyectos inactivos) | Plan pago en Atlas |

Dado que el dominio del problema es marcadamente relacional (jerarquía Cliente→Proyecto→Tarea, historial de revisiones con relaciones múltiples, permisos por workspace), Supabase con plan pago resuelve auth + permisos + tiempo real con menos piezas propias que armar. Si se optara igual por MongoDB, habría que sumar explícitamente autenticación, tiempo real, capa de API y validación de permisos como trabajo aparte. Se recomienda confirmar precios y condiciones vigentes de ambas opciones, y las condiciones de uso comercial y frecuencia mínima de cron jobs en el plan de Vercel elegido.

Otros puntos: backups periódicos, y todas las tablas con `workspace_id` para permitir sumar integrantes después sin rediseñar.

---

## 27. Modelo de datos (agnóstico de motor)

- `workspaces`, `workspace_members` (con rol), `profiles`
- `clients` (incluyendo el cliente interno "MediaDesign") y `projects`
- `tasks` — cliente, proyecto, tipo, responsable, revisor, etapa de producción, estado de salida, fecha de vencimiento, fecha programada, prioridad, bloqueada + motivo, número de versión, aprobación del cliente
- `task_reviews` — una fila por revisión: versión, revisor, decisión, comentario, fecha (este es el historial de revisiones)
- `task_links` (Canva, Drive, video final, sitio, GitHub, documento) y `comments`
- `activity_log`
- `ideas` (con referencia a la tarea si se convirtió)
- `events` (reuniones, grabaciones — el resto del calendario se deriva de fechas de tareas)
- `templates` y `recurring_rules`
- `deals` (con próxima acción y fecha) y `payments`
- `notifications`, `push_subscriptions`, `notification_preferences`

No hace falta una tabla "boards" — cada pizarra es una consulta sobre `tasks` filtrada por `client_id`.

---

## 28. Navegación / sidebar

```text
MEDIADESIGN OS

⌂ Inicio (Mi trabajo)
▦ Vista global
✦ Ideas
▣ Calendario

TRABAJO
♙ Clientes (cada uno con su pizarra y proyectos adentro)

NEGOCIO           ← oculto hasta que exista contenido real
◇ Ventas
$ Cobros

────────
⌕ Buscar
⚙ Configuración
Pablo ●
```

Pocas secciones, y "Contenido" no es un módulo aparte — un reel o un post es una tarea con tipo "reel"/"post" dentro de la pizarra de su cliente.

---

## 29. Flujo de una tarea de punta a punta

1. Nace en el Inbox (captura rápida), desde una plantilla, o al convertir una idea del Aula de Ideas.
2. Se le asigna cliente, proyecto (opcional), responsable, fecha y links — queda en **Pendiente**, en la pizarra de ese cliente.
3. Quien la toma la pasa a **En trabajo** y produce en la herramienta externa correspondiente (Canva, CapCut, VS Code). Si se frena, se marca 🔴 **Bloqueada** con motivo.
4. **Enviar a revisión** sube de versión y notifica al revisor (push + email + actividad).
5. El revisor abre el link externo y elige **Aprobar** o **Solicitar cambios** (con comentario). Si pide cambios, la tarea vuelve a En trabajo, con historial conservado, y la próxima entrega es una nueva versión.
6. Al aprobarse, queda **Aprobado** (verde) y el estado de salida pasa a "Sin programar".
7. Se programa o se entrega: **Programado**, **Publicado** o **Entregado**, según el tipo de tarea.
8. Opcionalmente se registra la aprobación del cliente (check + nota + fecha, cargado a mano en esta fase).

---

## 30. Fases de desarrollo

**Fase 1 — núcleo operativo (MVP):** login de dos usuarios, clientes y proyectos básicos, pizarra por cliente, crear tarea, asignar responsable, mover tarea, revisión con solicitar cambios, doble aprobación con la regla de "otra persona revisa", fechas, bloqueos, comentarios, links externos, tiempo real, actividad básica, PWA instalable, y avisos básicos (push + email) para asignación / revisión / vencimiento.

**Fase 2 — productividad:** Dashboard, Mi trabajo, Inbox/captura rápida, Aula de Ideas, Calendario, tareas recurrentes y plantillas, preferencias de notificaciones, búsqueda global, vista de carga de trabajo por persona.

**Fase 3 — organización comercial:** ficha completa de cliente, Ventas con próxima acción, seguimiento, Cobros básicos, aprobación del cliente registrada.

**Fase 4 — mejoras avanzadas:** aprobación externa por link para el cliente, métricas, modo sin conexión con escritura, integraciones y automatizaciones.

*Nota: al incorporar PWA y notificaciones al MVP (antes eran Fase 4), el alcance de la Fase 1 creció respecto a versiones previas. Sugerencia: probarla con tareas reales de un cliente (ej. IMS) apenas esté funcional, en vez de esperar a que esté "completa".*

---

## 31. Criterio general para cualquier función nueva

> ¿Esta función ayuda a organizar, coordinar, revisar, aprobar o recordar trabajo?

Si sí, probablemente pertenece a MediaDesign OS. Si empieza a diseñar, editar video, almacenar archivos pesados, programar código o reemplazar herramientas especializadas, probablemente no.

---

## 32. Decisiones abiertas y preguntas puntuales para ChatGPT

1. **¿Pizarra por cliente (con proyecto como filtro) es la mejor opción**, o conviene pizarra por proyecto cuando un cliente tiene varios proyectos simultáneos activos?
2. **Supabase vs. MongoDB**, con las restricciones de la sección 26 — ¿hay algún argumento a favor de MongoDB que se esté pasando por alto para este caso puntual?
3. **¿Se confirma que la pizarra es una vista (consulta) y no una entidad de base de datos propia?** ¿Qué se perdería con ese enfoque?
4. **Regla de aprobación entre dos socios:** ¿alcanza con "lo manda a revisión quien lo hizo, aprueba el otro, con excepción de admin"? ¿Falta algún caso?
5. **Alcance del MVP con PWA y push incluidos desde el inicio:** ¿es razonable en una sola entrega o conviene partirlo en dos?
6. **Reglas y horarios de notificaciones:** ¿qué sumarías o sacarías para que no terminen ignorándose?
7. **Modo sin conexión:** ¿alcanza con lectura en caché para el uso en el campo (grabaciones, visitas), o hace falta escritura offline desde ya?
8. **Riesgo de adopción:** el mayor riesgo no es técnico, es que el estado del trabajo siga viviendo en WhatsApp en la práctica. ¿Qué hábito o regla de uso (ej. revisión semanal de 15 minutos sobre la vista global) ayudaría a que el sistema se use de verdad desde el día uno?
9. **Qué de tu propuesta anterior conviene recuperar** que esta versión haya dejado afuera sin querer, y qué de esta versión te parece que sobra.
