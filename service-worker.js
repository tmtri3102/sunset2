// File: service-worker.js

// no-op fetch handler keeps Chrome's PWA installability check happy
self.addEventListener("fetch", () => {});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : "" };
  }

  event.waitUntil(self.registration.showNotification(data.title || "Hoàng hôn hôm nay", {
    body: data.body || "",
    icon: "/icon-192.png",
    badge: "/badge-72.png",
    tag: data.tag,
    data: { url: data.url || "/" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((client) => "focus" in client);
      return open ? open.focus() : clients.openWindow((event.notification.data && event.notification.data.url) || "/");
    })
  );
});
