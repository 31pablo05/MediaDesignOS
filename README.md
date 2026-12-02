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

> El plan Free de Supabase pausa el proyecto si pasa 1 semana sin uso y no hace backups automáticos. Usándolo todos los días no se pausa. Cada tanto, exportá un backup desde el panel de Supabase.

---

## 4. Instalarlo en el celular (PWA)

Abrí la dirección de Vercel en el celular:
- **Android (Chrome):** menú ⋮ → *Agregar a la pantalla principal*.
- **iPhone (Safari):** botón compartir → *Agregar a inicio*.

---

## 5. Qué tiene esta versión

| Pantalla | Qué hace |
|---|---|
| **Inicio** | Resumen del día: tus tareas, lo que espera tu revisión, publicaciones de hoy, vencidas, próximos 7 días, Inbox, actividad, ventas y clientes |
| **Mi trabajo** | Solo lo tuyo: hoy, próximos 7 días, en trabajo, esperando mi revisión, bloqueadas, vencidas |
| **Vista global** | Tabla de todas las tareas con filtros por cliente, persona, área, tipo, etapa, prioridad, bloqueadas y vencidas |
| **MediaDesign** | Pizarra del trabajo propio: marca, propuestas, facturación, organización |
| **Clientes** | Ficha por cliente con pizarra, proyectos con % de avance, enlaces, notas, cobros y actividad |
| **Ideas** | Pizarra libre de stickers que se arrastran; cada idea se convierte en tarea con un click |
| **Calendario** | Mes y agenda: eventos, vencimientos y publicaciones programadas |
| **Ventas** | Pipeline con próxima acción. Al ganar una venta crea el cliente y el proyecto, y le pasa las tareas previas |
| **Cobros** | Pendientes, cobrados y vencidos, con totales del mes |
| **Ctrl + K** | Buscar cualquier cosa o capturar una tarea rápida al Inbox |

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

- Avisos por email y notificaciones push al celular cuando algo vence o te mandan a revisar (hoy los avisos se ven en la campanita dentro de la app).
- Tareas recurrentes automáticas (por ejemplo, "el día 20, planificar el mes de IMS").
- Tipografías de marca (Macabro Danger / SRC-N Seven) en el logo y los títulos, una vez verificadas las licencias web.
- Link de aprobación para clientes, sin cuenta.
