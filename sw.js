// オフラインでも開けるようにするキャッシュ
// ・このサイトのファイル: ネットを優先 (更新がすぐ反映される)。つながらないときはキャッシュ
// ・three.js やフォントなど外部のファイル: キャッシュを優先
const CACHE = "sekigae-v147";
const VAULT_VIDEO = "media/vault/vault-reveal-v3.mp4?v=6";
// 金庫演出は動画とパーティーの声をまとめて事前キャッシュする。
const CORE = [
  "./", "index.html", "style.css", "students.js", "seat-mix.js", "sound.js", "app.js", "stage-arch.js", "dj-booth.js", "finale-fx.js", "render-budget.js", "world.js", "models.js", "mc-model.js", "mc-suit.js", "mc.js", "groove.js", "extras.js", "frontrow.js", "pair.js", "show.js",
  "vendor/three/build/three.core.min.js",
  "vendor/three/build/three.module.min.js",
  "vendor/three/examples/jsm/environments/RoomEnvironment.js",
  "vendor/three/examples/jsm/geometries/RoundedBoxGeometry.js",
  "vendor/three/examples/jsm/loaders/GLTFLoader.js",
  "vendor/three/examples/jsm/postprocessing/EffectComposer.js",
  "vendor/three/examples/jsm/postprocessing/MaskPass.js",
  "vendor/three/examples/jsm/postprocessing/OutputPass.js",
  "vendor/three/examples/jsm/postprocessing/Pass.js",
  "vendor/three/examples/jsm/postprocessing/RenderPass.js",
  "vendor/three/examples/jsm/postprocessing/ShaderPass.js",
  "vendor/three/examples/jsm/postprocessing/UnrealBloomPass.js",
  "vendor/three/examples/jsm/shaders/CopyShader.js",
  "vendor/three/examples/jsm/shaders/LuminosityHighPassShader.js",
  "vendor/three/examples/jsm/shaders/OutputShader.js",
  "vendor/three/examples/jsm/utils/BufferGeometryUtils.js",
  "director.html", "director.css", "director-core.js", "director.js", "director-main-plan.js", "director-tension-plan.js", "director-finale-plan.js", "director-kinetic.js", "director-effects.js", "director-preview.js", "director-accent-map.js", "director-live.js", "arena-presentation.js", "arena.js", "crowd.js", "show2.js", "show2.css", "control.html", "control.js",
  "sounds/_list.json", "manifest.webmanifest", "icons/favicon.ico", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png",
  "media/mc/cup-reveal.wav", "media/mc/cup-remember.wav", "media/mc/cup-question.wav", "media/mc/cup-question-alt.wav",
  "media/mc/futaba-cup.png", "media/mc/cup-label.woff2", "fx-audience.js", "fx-audience.css", "fx-crane.js", "fx-detour.js", "fx-clone.js", "fx-swap.js", "fx-rebound.js", "fx-cat-chase.js", "fx-suction.js", "fx-toast.js", "fx-rabbit.js",
  "vault-party.js", "vault-choreo.js", "vault-closeup.js", "desk-vault.js", VAULT_VIDEO, "media/vault-last.webp",
  "vault-book.js", "media/vault/narration-paper.webp", "media/vault/narration-mincho.woff2",
  "media/vault/voice/party-bgm.m4a", "media/vault/voice/caught-bgm.m4a",
  ...["mc1", "mc2", "man1", "mc3", "woman1", "mc6", "mc4", "mc5", "mc7"].map(name => `media/vault/voice/${name}.wav`),
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("sekigae-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  // frontRowPrepare は全体を取得して Blob URL にするので、完全な動画をキャッシュから渡す。
  if (!req.headers.has("range") && req.url === new URL(VAULT_VIDEO, self.registration.scope).href) {
    e.respondWith(caches.open(CACHE).then(cache => cache.match(req)).then(hit => hit || fetch(req)));
    return;
  }
  // 動画は部分読み込み (Range) で届くので、キャッシュを通さずそのままネットから
  if (req.headers.has("range") || /\.(mp4|webm|mov)(\?|$)/.test(req.url)) return;
  const sameOrigin = new URL(req.url).origin === location.origin;

  if (sameOrigin) {
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          const hit = await cache.match(req);
          if (hit) return hit;
          if (req.mode === "navigate") {
            const page = await cache.match("index.html");
            if (page) return page;
          }
          return new Response("Resource unavailable offline", { status: 503 });
        })
    );
  } else {
    e.respondWith(
      caches.open(CACHE).then(cache => cache.match(req)).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
