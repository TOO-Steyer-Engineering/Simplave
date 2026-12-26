// Service Worker für Simplave: nur Push-Benachrichtigungen.
// Kein Caching, keine Offline-Seiten — die App braucht immer die Live-Datenbank.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  // iOS meldet das Gerät ab, wenn ein Push keine Benachrichtigung zeigt — daher immer eine anzeigen.
  event.waitUntil(
    self.registration.showNotification(data.title || "Simplave", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag,
      data: { url: data.url || "/heute" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/heute", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          return client
            .navigate(target)
            .then((c) => (c || client).focus())
            .catch(() => client.focus());
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
