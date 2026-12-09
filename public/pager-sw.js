/*
 * Doork (دورك) — Web Push service worker for the customer ticket page.
 * Registered ONLY with scope "/t/" (see TicketView.tsx) so it never touches the dashboard PWA worker (/sw.js).
 * Payload sent by the backend notifier (QR_PAGER_BACKEND.md §6): {title, body, url, tag}
 */
self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", function (event) {
  var data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : "" };
  }
  var title = data.title || "Doork";
  var url = data.url || "/";
  var code = data.code || "ticket";
  var tag =
    data.kind === "near"
      ? "pager-near-" + code
      : data.tag || "pager-" + code;
  var options = {
    body: data.body || "",
    tag: tag,
    renotify: true,
    requireInteraction: true,
    vibrate: [300, 100, 300],
    icon: data.icon || "/icons/icon-192x192.png",
    badge: "/icons/icon-192x192.png",
    dir: "auto",
    data: { url: url },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        try {
          if (c.url && new URL(c.url).pathname === new URL(url, self.location.origin).pathname && "focus" in c) {
            return c.focus();
          }
        } catch (e) {}
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return undefined;
    })
  );
});
