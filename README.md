# MediaDesign OS

Sistema interno de **MediaDesign — Estudio Digital Integral** para que Pablo y Yamila organicen, revisen y aprueben todo el trabajo del estudio: clientes, tareas, contenido, ventas y cobros.

> MediaDesign OS administra el trabajo. Las herramientas externas (Canva, CapCut, Drive, GitHub, Instagram) lo ejecutan.

**Stack:** React + Vite + TypeScript + Tailwind CSS · Supabase (base de datos, login y tiempo real) · Vercel.

---

## 1. Probarlo ya en tu compu (modo demo, sin configurar nada)

Necesitás Node 20 o más nuevo.

```bash
npm install
npm run dev
```

Abrí `http://localhost:5173`, elegí **Pablo** o **Yamila** y listo. Arranca con datos de ejemplo guardados en tu navegador.

Para ver la sincronización entre los dos: abrí una segunda pestaña, entrá como el otro usuario y mové una tarea. Se actualiza sola en la otra pestaña.

Los datos de ejemplo se reinician desde **Configuración → Reiniciar datos de ejemplo**.

---

## 2. Subirlo a GitHub y Vercel

```bash
git add .
git commit -m "MediaDesign OS: primera versión"
git push origin main
```

En Vercel: **Add New → Project → importá `MediaDesignOS`**. Detecta Vite solo; no hay que tocar nada. Si no cargaste variables de entorno, la versión online también arranca en modo demo.

---

## 3. Conectar Supabase (para usarlo de verdad con Yamila)

1. Entrá a [supabase.com](https://supabase.com), creá una cuenta y un proyecto nuevo (`mediadesign-os`, región São Paulo, plan Free). Guardá la contraseña de la base.
2. **SQL Editor → New query** → pegá todo `supabase/schema.sql` → **Run**. Tiene que decir *Success*.
3. **Authentication → Users → Add user → Create new user**: creá a Pablo y a Yamila con email y contraseña, tildando **Auto Confirm User**.
4. **SQL Editor** → pegá `supabase/alta-equipo.sql`, reemplazá los dos emails por los reales y corrélo. La consulta final tiene que mostrar 2 filas.
5. **Project Settings → API Keys**: copiá la **URL del proyecto** y la clave pública (**publishable**, o **anon** en proyectos viejos). Nunca uses la clave `secret` / `service_role` en la app.
6. En tu carpeta, copiá `.env.example` como `.env` y completalo:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-clave-publica
   ```
7. Reiniciá `npm run dev`. Ahora aparece el login con email y contraseña.
8. En **Vercel → Settings → Environment Variables** cargá esas mismas dos variables y hacé **Redeploy**.
9. En **Supabase → Authentication → URL Configuration** poné la dirección de Vercel como **Site URL**.

Con eso, todo lo que carguen se guarda en la base compartida y se ve en vivo en las dos computadoras y en los celulares.

**Actualizaciones de la base.** `schema.sql` ya trae todo para una instalación nueva. En la base que ya está en uso se fueron corriendo, en orden, estos ajustes (todos se pueden volver a correr sin problema):

| Archivo | Qué agrega |
|---|---|
| `supabase/ajustes-v0.2.sql` | Arreglo de seguridad de una función |
| `supabase/ajustes-v0.4.sql` | Pedidos de tareas, Canal, fotos de perfil |
| `supabase/ajustes-v0.5.sql` | Piezas (imágenes y videos) en las tareas: carpeta privada `piezas` |
| `supabase/ajustes-v0.7.sql` | Fotos, audios y stickers en el Canal |
| `supabase/ajustes-v0.9.sql` | Asistente con IA: consumo y resumen del día |
| `supabase/ajustes-v0.19.sql` | Abonos mensuales, tiempo por tarea, aprobación del cliente por link y avisos con la app cerrada |

**Asistente con IA.** Usa Claude Haiku a través de la función `supabase/functions/asistente/index.ts`, que se instala desde **Supabase → Edge Functions** (editor del panel, nombre `asistente`). La clave de Anthropic se guarda en **Edge Functions → Secrets** como `ANTHROPIC_API_KEY`: nunca va en la app ni en GitHub. Tope: 40 consultas por persona cada 24 horas.

**Avisos y sugerencias del compañero.** La app avisa sola un día antes de lo que hay en el calendario, las entregas, las publicaciones y los cobros (globito del compañero, sonido y notificación del sistema, una vez por dispositivo), y en Inicio muestra **Se viene** y **Sugerencias**: tareas olvidadas, secciones sin usar y lo que se habló en el Canal y no se anotó. Esa última parte usa la IA una vez por día (solo si hubo mensajes nuevos), así que después de actualizar hay que volver a pegar `supabase/functions/asistente/index.ts` en la función `asistente` y desplegarla. No hace falta correr SQL nuevo.

**Avisos con la app cerrada y aprobación del cliente (v0.19).** Usan dos funciones más en **Supabase → Edge Functions**: `avisos` (`supabase/functions/avisos/index.ts`) y `cliente` (`supabase/functions/cliente/index.ts`, con **Verify JWT apagado** porque el cliente no inicia sesión). Necesitan los secretos `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (se generan con `npx web-push generate-vapid-keys`) y `VAPID_SUBJECT` (`mailto:` + un email). Cada uno activa los avisos en **Configuración → Avisos con la app cerrada**, en la compu y en el celu (en iPhone, con la app instalada en la pantalla de inicio).

> El plan Free de Supabase pausa el proyecto si pasa 1 semana sin uso y no hace backups automáticos. Usándolo todos los días no se pausa. Cada tanto, exportá un backup desde el panel de Supabase.

---

## Si alguien se olvida la contraseña

Cada uno la cambia desde **Configuración → Mi cuenta**. Si alguien no puede entrar, Pablo la resetea desde **Supabase → SQL Editor** (el correo automático de Supabase gratis solo llega a los miembros del equipo de Supabase, por eso conviene hacerlo así):

```sql
update auth.users
set encrypted_password = extensions.crypt('CONTRASEÑA-NUEVA', extensions.gen_salt('bf'))
where email = 'email@de-la-persona.com';
```

Después esa persona entra con la contraseña nueva y la cambia por una propia.

---

## 4. Instalarlo como app (PC y celular)

En el menú lateral aparece **Instalar la app** mientras no esté instalada, y en **Configuración → Instalar la app** están los pasos de cada dispositivo:
- **PC (Chrome o Edge):** ícono de instalar en la barra de direcciones. Queda en el menú Inicio y se puede anclar a la barra de tareas.
- **Android (Chrome):** menú ⋮ → *Agregar a la pantalla principal* → *Instalar*.
- **iPhone (Safari):** botón compartir → *Agregar a inicio*. Abrirla siempre desde ese ícono (así funcionan las notificaciones).

---

## 5. Qué tiene esta versión

| Pantalla | Qué hace |
|---|---|
| **Inicio** | Tus tareas abiertas, lo que espera tu revisión, libres para tomar y vencidas · **Equipo ahora** (qué está haciendo cada uno) · pedidos de ayuda · novedades desde tu última visita · agenda de 7 días con entregas · canal · seguimientos de ventas · cobros del mes |
| **Mi trabajo** | Solo lo tuyo: hoy, todas las mías, próximos 7 días, en trabajo, esperando mi revisión, bloqueadas, vencidas y libres para tomar |
| **Tablero del equipo** | Quién hace qué: columna **Para tomar** (tareas libres) y una columna por persona con **Te toca revisar**, En trabajo, En revisión, Pendientes y **Terminadas esta semana**. **Tomar** una libre, **Pedir para ayudar** una del otro (le llega aviso y acepta o rechaza), **Liberar** una tuya. Máximo **3 en trabajo** por persona |
| **Canal** | Chat de trabajo en vivo: texto, emojis, **stickers** de Monitorcito, **fotos y videos** (también arrastrando o pegando con Ctrl+V), **notas de voz**, tarea vinculada y mensajes **fijados**. **Responder citando** un mensaje (botón Responder, doble clic, o deslizar en el celu; si elegís un pedazo del texto se cita solo eso) y tocar la cita te lleva al original. **Ventanita flotante** tipo Spotify: botón Minimizar (o el ícono al lado de Canal en el menú) para seguir el chat mientras trabajás en otra pantalla; se arrastra y se achica a una barrita. Suena y avisa con notificación del sistema |
| **Vista global** | Tabla de todas las tareas con filtros por cliente, persona, área, tipo, etapa, prioridad, bloqueadas y vencidas |
| **Etapas** | Pizarra de todas las tareas (clientes y estudio, o filtradas) por etapa. Cada tarjeta tiene el botón del próximo paso: Empezar → Enviar a revisión → Revisar / Aprobar |
| **Clientes** | Ficha por cliente con pizarra, proyectos con % de avance, enlaces, notas, cobros y actividad |
| **Ideas** | Pizarra libre de stickers que se arrastran; cada idea se convierte en tarea con un click |
| **Calendario** | Mes y agenda: eventos, vencimientos y publicaciones programadas |
| **Ventas** | Pipeline con próxima acción. Al ganar una venta crea el cliente y el proyecto, y le pasa las tareas previas |
| **Cobros** | Pendientes, cobrados y vencidos, con totales del mes |
| **Ctrl + K** | Buscar cualquier cosa o capturar una tarea rápida al Inbox |
| **Piezas** (en cada tarea) | Se sube la placa, el carrusel o el reel (hasta 50 MB) y se revisa ahí mismo, por versión. En **Configuración** se ve el espacio usado y se libera lo publicado |
| **Asistente ✨** | Resumen **Para hoy** en Inicio (qué preparar, qué revisar, qué está trabado) y chat con los datos del estudio: prioridades, copys, pasos, mensajes a clientes. También desde cada tarea |
| **Configuración** | **Copia de seguridad** (descarga todo en un archivo: conviene una vez por mes), foto de perfil con encuadre, **modo claro / oscuro / automático**, avisos (sonido y notificaciones), instalar la app, espacio de piezas, contraseña |

**Al crear una tarea** queda **libre** por defecto: aparece en el Tablero del equipo para que la tome quien vaya a hacerla.

**Flujo de una tarea:** Pendiente → En trabajo → **Enviar a revisión** (el revisor es el otro, automático) → **Aprobar** o **Solicitar cambios** (vuelve a En trabajo como versión nueva, con historial) → Aprobado → Programado → Publicado / Entregado.

- Las tareas administrativas pueden no requerir revisión: pasan directo a "Completada".
- Cualquier tarea se puede marcar 🔴 **Bloqueada** con el motivo.
- Un admin puede aprobar en lugar del revisor, pero queda registrado como **excepción** con su motivo.

---

## 6. Estructura

```
supabase/
  schema.sql          ← tablas, seguridad (RLS) y tiempo real
  alta-equipo.sql     ← alta de Pablo y Yamila en el workspace
src/
  data/api.ts         ← modo demo (navegador) o Supabase, misma interfaz
  data/demoSeed.ts    ← datos de ejemplo
  state/store.tsx     ← estado global + toda la lógica del flujo (revisión, ventas, etc.)
  lib/                ← tipos, etiquetas, fechas
  components/         ← layout, Kanban, tarjetas, panel de tarea, UI base
  pages/              ← una pantalla por archivo
```

---

## 7. Próximos pasos (no incluidos todavía)

- Notificaciones push con la app cerrada (hoy llegan con la app abierta, aunque sea minimizada).
- Tareas recurrentes automáticas (por ejemplo, "el día 20, planificar el mes de IMS").
- Tipografías de marca (Macabro Danger / SRC-N Seven) en el logo y los títulos, una vez verificadas las licencias web.
- Link de aprobación para clientes, sin cuenta.
