const CACHE = "fil-1", COQUE = ["./", "index.html", "style.css", "app.js", "config.js", "manifest.webmanifest", "icone-192.png"];
addEventListener("install", (e) => { skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUE))); });
addEventListener("activate", (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => clients.claim())));
// Réseau d'abord, copie locale si hors ligne. Les données passent par l'app, pas par ce cache.
addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/api/")) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, k)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("./"))));
});
addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch {}
  e.waitUntil(registration.showNotification(m.titre || "Fil actu", { body: m.corps || "", icon: "icone-192.png", tag: m.id || "point", data: { id: m.id || "" } }));
});
addEventListener("notificationclick", (e) => {
  e.notification.close();
  const id = e.notification.data?.id || "";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (l) => {
    if (!l.length) return clients.openWindow("./" + (id ? "#" + id : ""));
    await l[0].focus();
    l[0].postMessage({ id });
  }));
});
