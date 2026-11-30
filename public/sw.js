const CACHE_NAME = "tyh-pwa-v2";
const PRECACHE_URLS = [
  "/",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/images/logo-techoyhecho.jpg",
];

const OFFLINE_HTML = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Sin conexión · Techo y Hecho</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #fbf9f4;
      color: #161513;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      padding: 24px;
    }
    .card {
      max-width: 420px;
      background: #ffffff;
      border: 1px solid #cdc5bd;
      border-radius: 20px;
      padding: 32px 28px;
      text-align: center;
      box-shadow: 0 12px 32px rgba(22, 21, 19, 0.06);
    }
    img {
      width: 64px;
      height: 64px;
      border-radius: 16px;
      margin-bottom: 16px;
    }
    h1 {
      font-size: 22px;
      margin: 0 0 8px;
    }
    p {
      font-size: 14px;
      line-height: 1.55;
      color: #4b4640;
      margin: 0 0 20px;
    }
    button {
      background: #161513;
      color: #ffffff;
      border: 0;
      border-radius: 12px;
      padding: 12px 20px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="card">
    <img src="/icons/icon-192.png" alt="Techo y Hecho" />
    <h1>Sin conexión a internet</h1>
    <p>Parece que ahora mismo no tienes cobertura. Comprueba tu conexión y vuelve a intentarlo para acceder a tus pisos, recibos y avisos.</p>
    <button onclick="window.location.reload()">Reintentar</button>
  </div>
</body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => undefined))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Network-First para navegación y recursos estáticos
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && response.type === "basic") {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;

        if (request.mode === "navigate") {
          return new Response(OFFLINE_HTML, {
            status: 200,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        }

        return new Response("", { status: 504, statusText: "Offline" });
      })
  );
});

function resolverRutaNotificacion(data) {
  const rawUrl = (data && (data.url || data.enlace)) || "";
  if (typeof rawUrl === "string" && rawUrl.startsWith("/")) {
    return rawUrl;
  }
  const tipo = (data && data.tipo) || "";
  switch (tipo) {
    case "recibo":
    case "pago":
      return "/pagos";
    case "incidencia":
    case "averia":
      return "/averias";
    case "comunicacion":
    case "aviso_legal":
      return "/propietario";
    default:
      return "/";
  }
}

self.addEventListener("push", (event) => {
  let payload = {
    title: "Techo y Hecho",
    body: "Tienes un nuevo aviso en tu alquiler.",
    url: "/",
    tipo: "general",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
        title: parsed.title || parsed.titulo || payload.title,
        body: parsed.body || parsed.mensaje || payload.body,
        url: parsed.url || parsed.enlace || payload.url,
      };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const targetUrl = resolverRutaNotificacion(payload);

  event.waitUntil(
    self.registration.showNotification(payload.title || "Techo y Hecho", {
      body: payload.body || "Tienes una novedad en tu alquiler.",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: payload.tag || `tyh-${payload.tipo || "aviso"}`,
      renotify: true,
      data: { url: targetUrl, tipo: payload.tipo || "general" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = resolverRutaNotificacion(event.notification.data || {});

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client && client.url.startsWith(self.location.origin)) {
            client.focus();
            if ("navigate" in client) {
              return client.navigate(targetUrl);
            }
            return client;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
