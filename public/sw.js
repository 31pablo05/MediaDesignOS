// MediaDesign OS — service worker mínimo: permite mostrar notificaciones del sistema
// (en Android y en la app instalada) y abrir la app al tocarlas. No guarda nada en caché.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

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
