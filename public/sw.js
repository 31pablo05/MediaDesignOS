// MediaDesign OS — service worker: muestra las notificaciones del sistema
// (también las que llegan por push con la app cerrada) y abre la app al tocarlas.
// No guarda nada en caché.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

// Aviso que llega por push (función "avisos" de Supabase)
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'MediaDesign OS'
  const options = {
    body: data.body || '',
    // mismo "tag" que usa la app abierta: si llegan los dos, se reemplazan y no se duplica
    tag: data.tag || 'mdos-push',
    renotify: !!data.buzz,
    requireInteraction: !!data.buzz,
    vibrate: data.buzz ? [180, 90, 180, 90, 260] : [120],
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    data: { url: data.url || '/' },
  }
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (list) => {
      await self.registration.showNotification(title, options)
      // Con la app en pantalla ya avisa ella (sonido, compañero y sacudón): se cierra enseguida.
      // Igual hay que mostrarla un instante, porque iPhone da de baja a quien recibe push sin mostrar nada.
      if (list.some((c) => c.visibilityState === 'visible')) {
        const shown = await self.registration.getNotifications({ tag: options.tag })
        shown.forEach((n) => n.close())
      }
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          client.postMessage({ type: 'open', url })
          return client.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
