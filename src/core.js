// Core: settings, feature registry, card runner, chips, local DB, throttled fetch cache, history.
// A feature is { id, apply(card, settings, allSettings) -> bool, reset(card) }.
// apply() returning true counts the card in that feature's stats.
(() => {
  const CARD_SEL = '[data-component-type="s-search-result"]';
  const CACHE_MS = 12 * 3600e3;
  const MAX_ACTIVE = 2;   // parallel Amazon requests; keep low to avoid throttling
  const GAP_MS = 400;

  const features = [];
  const listeners = [];
  let settings = {};
  let profitFees = { ...ARE_PROFIT_DEFAULTS };
  let stats = {};

  async function loadSettings() {
    const ids = Object.keys(ARE_DEFAULTS);
    const [stored, local] = await Promise.all([chrome.storage.sync.get(ids), chrome.storage.local.get(ARE_PROFIT_KEY)]);
    settings = Object.fromEntries(ids.map(id => [id, { ...ARE_DEFAULTS[id], ...stored[id] }]));
    profitFees = { ...ARE_PROFIT_DEFAULTS, ...local[ARE_PROFIT_KEY] };
  }

  // ---- local DB (IndexedDB in background.js) ----
  // sendMessage throws synchronously once the extension is reloaded under an open tab ("context invalidated").
  const db = (op, args = {}) => {
    try {
      return chrome.runtime.sendMessage({ db: op, ...args }).then(r => (r?.error ? null : r)).catch(() => null);
    } catch {
      return Promise.resolve(null);
    }
  };

  // ---- throttled fetch cache: memory -> DB product record -> network ----
  const mem = new Map();      // "kind:asin" -> data
  const pending = new Map();  // "kind:asin" -> Promise
  const queue = [];
  let active = 0;

  function pump() {
    while (active < MAX_ACTIVE && queue.length) {
      const { fn, resolve, reject } = queue.shift();
      active++;
      fn().then(resolve, reject).finally(() => setTimeout(() => { active--; pump(); }, GAP_MS));
    }
  }
  const enqueue = fn => new Promise((resolve, reject) => { queue.push({ fn, resolve, reject }); pump(); });
  const isFresh = d => d && Date.now() - d.t < CACHE_MS;

  function cached(kind, asin, fetcher, fresh = false) {
    const k = `${kind}:${asin}`;
    if (!fresh && mem.has(k)) return Promise.resolve(mem.get(k));
    if (!fresh && pending.has(k)) return pending.get(k);
    const p = (async () => {
      const stored = fresh ? null : (await db("getProduct", { asin }))?.[kind];
      const data = isFresh(stored) ? stored : await enqueue(() => fetcher(asin));
      if (data !== stored) db("patchProduct", { asin, patch: { [kind]: data } });
      mem.set(k, data);
      return data;
    })().finally(() => pending.delete(k));
    pending.set(k, p);
    return p;
  }

  // ---- cards ----
  function processCard(card, count = true) {
    for (const f of features) {
      f.reset?.(card);
      if (f.apply(card, settings[f.id] || {}, settings) && count) stats[f.id] = (stats[f.id] || 0) + 1;
    }
    sweep(card);
    card.dataset.areDone = "1";
  }

  let notifyTimer;
  const notify = () => { clearTimeout(notifyTimer); notifyTimer = setTimeout(() => listeners.forEach(fn => fn()), 150); };
  // Search cards plus the product-page card host (content.js).
  const cardsFor = asin => document.querySelectorAll(`${CARD_SEL}[data-asin="${asin}"], .are-dp-host[data-asin="${asin}"]`);

  // Re-render one card after async data (sellers, history) arrives.
  function refresh(card) {
    if (!card.isConnected) return;
    processCard(card, false);
    notify();
  }

  // full=true reprocesses every card (settings changed); otherwise only new cards.
  function run(full = false) {
    if (full) stats = {};
    const cards = [...document.querySelectorAll(full ? `${CARD_SEL}, .are-dp-host` : `${CARD_SEL}:not([data-are-done])`)];
    if (!cards.length) return;
    cards.forEach(c => processCard(c));
    notify();
    hydrate(cards);
  }

  // ---- history + saved data, loaded once per ASIN per page ----
  const history = new Map(); // asin -> snapshots, oldest first
  const saved = new Map();   // asin -> { cost, profit (Profit-tab overrides), details (even if stale) }
  const hydrated = new Set();

  async function hydrate(cards) {
    const asins = [...new Set(cards.map(c => c.dataset.asin).filter(a => a && !hydrated.has(a)))];
    if (!asins.length) return;
    asins.forEach(a => hydrated.add(a));
    const res = await db("bulk", { asins });
    for (const a of asins) {
      const p = res?.products[a], h = res?.history[a];
      for (const kind of ["sellers", "details"]) if (isFresh(p?.[kind])) mem.set(`${kind}:${a}`, p[kind]);
      if (p) saved.set(a, { cost: p.cost, profit: p.profit, details: p.details });
      if (h) history.set(a, h);
      if (p || h) cardsFor(a).forEach(refresh);
    }
    snapshot(cards);
  }

  // One row per product per day; builds the history used for review velocity & trends.
  function snapshot(cards) {
    const day = new Date().toISOString().slice(0, 10);
    const rows = cards
      .map(c => c.dataset)
      .filter(d => d.asin && (d.areRatings || d.areBought))
      .map(d => ({
        id: `${d.asin}|${day}`, asin: d.asin, t: Date.now(),
        price: +d.arePrice || null, ratings: +d.areRatings || null, stars: +d.areStars || null,
        bought: +d.areBought || null, sellers: +d.areSellers || null,
      }));
    if (!rows.length) return;
    db("snapshots", { rows });
    for (const r of rows) history.set(r.asin, [...(history.get(r.asin) || []).filter(x => x.id !== r.id), r]);
  }

  // ---- insight card: one clickable card per product, features add rows ("chips") sorted by `order` ----
  function chip(card, key, order = 0) {
    let stack = card.querySelector(":scope > .are-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "are-stack";
      stack.tabIndex = 0;
      stack.setAttribute("role", "button");
      const open = e => { e.preventDefault(); e.stopPropagation(); ARE.openPanel?.(card.dataset.asin, card); };
      stack.addEventListener("click", open);
      stack.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") open(e); });
      const foot = document.createElement("div");
      foot.className = "are-stack-foot";
      foot.textContent = "Details";
      stack.appendChild(foot);
      card.classList.add("are-pos");
      card.appendChild(stack);
    }
    let el = stack.querySelector(`:scope > [data-chip="${key}"]`);
    if (!el) {
      el = document.createElement("div");
      el.dataset.chip = key;
      el.style.order = order;
      stack.appendChild(el);
    }
    el.className = "are-chip";
    delete el.dataset.stale;
    delete el.dataset.tip;
    return el;
  }
  // Rows are only marked stale here and swept after all features ran, so a re-render
  // keeps existing elements (no re-animation flicker when async data arrives).
  function unchip(card, key) {
    const el = card.querySelector(`:scope > .are-stack > [data-chip="${key}"]`);
    if (el) el.dataset.stale = "1";
  }
  function sweep(card) {
    const stack = card.querySelector(":scope > .are-stack");
    if (!stack) return;
    stack.querySelectorAll(":scope > [data-stale]").forEach(el => el.remove());
    if (!stack.querySelector(":scope > .are-chip")) stack.remove();
  }
  // Row content: bold value + muted label.
  function fill(el, value, label) {
    const b = document.createElement("b"), s = document.createElement("span");
    b.textContent = value;
    s.textContent = label;
    el.replaceChildren(b, s);
    return s;
  }

  // ---- shared helpers ----
  const num = s => { const m = String(s ?? "").match(/[\d,]+(?:\.\d+)?/); return m ? parseFloat(m[0].replace(/,/g, "")) : null; };
  const compact = (n, sym = "") =>
    sym + new Intl.NumberFormat(sym === "₹" ? "en-IN" : undefined, { notation: "compact", maximumFractionDigits: 1 }).format(Math.round(n));
  const full = n => Math.round(n).toLocaleString();

  globalThis.ARE = {
    CARD_SEL,
    dpAsin: location.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/)?.[1] || null,
    register: f => features.push(f),
    onUpdate: fn => listeners.push(fn),
    settings: () => settings,
    loadSettings,
    run,
    refresh,
    hydrate,
    cardsFor,
    getStats: () => stats,
    db,
    cached,
    peek: (kind, asin) => mem.get(`${kind}:${asin}`),
    isPending: (kind, asin) => pending.has(`${kind}:${asin}`),
    history: asin => history.get(asin) || [],
    profitFees: () => profitFees,
    // Your saved cost/overrides for a product; details prefer this page's fresh copy (fees barely change).
    saved: asin => {
      const s = saved.get(asin) || {};
      return { ...s, details: mem.get(`details:${asin}`) || s.details };
    },
    // Profit tab edits: keep the in-page copy in sync and redraw that product's cards (score uses cost).
    setSaved(asin, patch) {
      saved.set(asin, { ...saved.get(asin), ...patch });
      cardsFor(asin).forEach(refresh);
    },
    chip,
    unchip,
    fill,
    num,
    compact,
    full,
  };
})();
