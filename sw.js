/* Luận Tuổi Lạc Việt – phần chạy nền của web app.
   Tệp này do build.py sinh ra; BAN đổi theo nội dung mỗi lần dựng nên máy khách luôn nhận ra bản mới.
   Trang: có mạng thì lấy bản mới nhất, mất mạng mới dùng bản đã giữ. Không đụng tới dữ liệu khách đã lưu (localStorage). */
const BAN = "v3.4.1-3f23d75834", DAU = "luantuoilacviet-", KHO = DAU + BAN;
const TEP = ["an-duong-minh-vang.png", "an-duong-minh.png", "apple-touch-icon.png", "chart-4.6.4.min.js", "favicon-48.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "manifest.webmanifest"];
const goc = new URL("./", self.location).href, laTrang = u => { const s = u.origin + u.pathname; return s === goc || s === goc + "index.html"; };
const laTep = u => TEP.includes((u.origin + u.pathname).slice(goc.length)) && (u.origin + u.pathname).startsWith(goc);

self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(KHO);
  await c.addAll([goc, ...TEP.map(t => goc + t)].map(u => new Request(u, { cache: "reload" })));
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil((async () => { // chỉ dọn kho cũ của chính trang này, các web khác cùng tên miền giữ nguyên
  for (const k of await caches.keys()) if (k.startsWith(DAU) && k !== KHO) await caches.delete(k);
  await self.clients.claim();
  for (const k of await self.clients.matchAll({ type: "window" })) k.postMessage({ ban: BAN }); // trang nào còn mở bản khác thì tự báo
})()));

async function giuDuTep() { // web khác cùng tên miền có thể dọn nhầm kho, thiếu tệp nào thì lấy lại tệp đó
  const c = await caches.open(KHO);
  for (const t of TEP) if (!await c.match(goc + t)) await c.add(goc + t).catch(() => {});
}
async function layTrang(e) {
  const c = await caches.open(KHO), cu = await c.match(goc);
  let daTraBanCu = false;
  const mang = (async () => {
    const r = await fetch(goc, { cache: "no-cache", credentials: "same-origin" });
    if (!r.ok || r.redirected || !/text\/html/.test(r.headers.get("content-type") || "")) { if (cu) throw new Error("trang lỗi " + r.status); return r; }
    const chu = daTraBanCu && cu ? await r.clone().text() : null;
    await c.put(goc, r.clone());
    if (chu !== null && chu !== await cu.clone().text()) for (const k of await self.clients.matchAll({ type: "window" })) k.postMessage({ ban: "moi-hon" });
    return r;
  })();
  e.waitUntil(mang.then(giuDuTep).catch(() => {}));
  if (!cu) return mang;
  const cho = new Promise(x => setTimeout(x, 5000)).then(() => { daTraBanCu = true; return cu.clone(); }); // mạng quá chậm thì mở bản đã giữ trước
  return Promise.race([mang.catch(() => cu.clone()), cho]);
}
async function layTep(u) {
  const k = u.origin + u.pathname, co = await caches.match(k, { cacheName: KHO }); if (co) return co;
  const r = await fetch(k); if (r.ok) (await caches.open(KHO)).put(k, r.clone()); return r;
}
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url);
  if (e.request.mode === "navigate" && laTrang(u)) e.respondWith(layTrang(e));
  else if (laTep(u)) e.respondWith(layTep(u));
});
