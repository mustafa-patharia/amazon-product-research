// Extension-wide IndexedDB (lives in the extension's origin, shared by every Amazon domain).
// Content scripts talk to it via runtime messages: { db: "<op>", ...args }.
//   products:  { asin, sellers, details, cost, updatedAt }
//   snapshots: { id: "ASIN|YYYY-MM-DD", asin, t, price, ratings, stars, bought, sellers }  (one per product per day)
const DB_NAME = "are", DB_VERSION = 1;

const req = r => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

let conn;
const open = () => (conn ||= new Promise((resolve, reject) => {
  const r = indexedDB.open(DB_NAME, DB_VERSION);
  r.onupgradeneeded = () => {
    r.result.createObjectStore("products", { keyPath: "asin" });
    r.result.createObjectStore("snapshots", { keyPath: "id" }).createIndex("asin", "asin");
  };
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
}));

// Run fn(...stores) in one transaction; resolves with fn's result once committed.
async function tx(names, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(names, mode);
    let result;
    Promise.resolve(fn(...[].concat(names).map(n => t.objectStore(n)))).then(r => (result = r), reject);
    t.oncomplete = () => resolve(result);
    t.onerror = t.onabort = () => reject(t.error);
  });
}

const handlers = {
  getProduct: ({ asin }) => tx("products", "readonly", s => req(s.get(asin))),

  patchProduct: ({ asin, patch }) => tx("products", "readwrite", async s => {
    const cur = (await req(s.get(asin))) || { asin };
    s.put({ ...cur, ...patch, updatedAt: Date.now() });
  }),

  snapshots: ({ rows }) => tx("snapshots", "readwrite", s => rows.forEach(r => s.put(r))),

  // Product records + history (oldest first) for many ASINs in one round trip.
  bulk: ({ asins }) => tx(["products", "snapshots"], "readonly", async (p, snaps) => {
    const products = {}, history = {};
    const idx = snaps.index("asin");
    await Promise.all(asins.map(async a => {
      const rec = await req(p.get(a));
      if (rec) products[a] = rec;
      const rows = await req(idx.getAll(a));
      if (rows.length) history[a] = rows.sort((x, y) => x.t - y.t);
    }));
    return { products, history };
  }),
};

chrome.runtime.onMessage.addListener((msg, _, reply) => {
  const fn = handlers[msg?.db];
  if (!fn) return;
  fn(msg).then(r => reply(r ?? null), e => reply({ error: String(e) }));
  return true; // async reply
});
