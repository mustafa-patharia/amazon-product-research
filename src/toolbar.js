// Search-page toolbar: sort, filters and a market summary for the products on the page.
// Sorting uses CSS `order` on the results grid, so Amazon's DOM is never moved.
(() => {
  const KEY = "toolbar";
  const DEFAULTS = { sort: "default", maxSellers: 0, minPrice: "", maxPrice: "", maxReviews: "", minRevenue: "" };
  const SORTS = {
    default: ["Amazon's order", null],
    score: ["Opportunity score", d => -(+d.areScore || -1)],
    revenue: ["Revenue ↓", d => -(+d.areRevenue || 0)],
    bought: ["Bought/mo ↓", d => -(+d.areBought || 0)],
    reviews: ["Fewest reviews", d => +d.areRatings || 0],
    priceAsc: ["Price ↑", d => +d.arePrice || Infinity],
    priceDesc: ["Price ↓", d => -(+d.arePrice || 0)],
  };
  let state = { ...DEFAULTS };
  let bar, summary, sortedCount = -1;

  const num = v => (v === "" || v == null ? null : +v);
  const slot = () => document.querySelector(".s-main-slot");
  const cards = () => [...(slot()?.querySelectorAll(`:scope > ${ARE.CARD_SEL}`) || [])];
  const organic = () => cards().filter(c => !c.classList.contains("are-hidden"));

  function passes(d) {
    if (state.maxSellers && d.areSellers && +d.areSellers > state.maxSellers) return false;
    if (num(state.minPrice) != null && (+d.arePrice || 0) < num(state.minPrice)) return false;
    if (num(state.maxPrice) != null && d.arePrice && +d.arePrice > num(state.maxPrice)) return false;
    if (num(state.maxReviews) != null && (+d.areRatings || 0) > num(state.maxReviews)) return false;
    if (num(state.minRevenue) != null && (+d.areRevenue || 0) < num(state.minRevenue)) return false;
    return true;
  }

  // Cards swap places only among card positions; widgets/pagination keep theirs.
  function sort() {
    const s = slot();
    if (!s) return;
    const kids = [...s.children];
    const key = SORTS[state.sort]?.[1];
    if (!key) { kids.forEach(k => k.style.removeProperty("order")); return; }
    const isCard = k => k.matches(ARE.CARD_SEL);
    const positions = kids.map((k, i) => (isCard(k) ? i : -1)).filter(i => i >= 0);
    const sorted = kids.filter(isCard).sort((a, b) => key(a.dataset) - key(b.dataset));
    kids.forEach((k, i) => { if (!isCard(k)) k.style.order = i; });
    sorted.forEach((c, j) => { c.style.order = positions[j]; });
  }

  function filter() {
    for (const c of cards()) c.classList.toggle("are-filtered", !passes(c.dataset));
  }

  function summarize() {
    const all = organic();
    const shown = all.filter(c => !c.classList.contains("are-filtered"));
    const ds = all.map(c => c.dataset);
    const revs = ds.map(d => +d.areRevenue || 0).sort((a, b) => b - a);
    const total = revs.reduce((a, b) => a + b, 0);
    const prices = ds.map(d => +d.arePrice).filter(Boolean);
    const ratings = ds.map(d => +d.areRatings || 0).sort((a, b) => a - b);
    const checked = ds.filter(d => d.areSellers);
    const cur = location.hostname.endsWith(".in") ? "₹" : "$";
    const item = (label, value, tip) => {
      const e = document.createElement("div");
      e.className = "are-tb-stat";
      e.innerHTML = "<b></b><span></span>";
      e.firstChild.textContent = value;
      e.lastChild.textContent = label;
      if (tip) e.title = tip;
      return e;
    };
    summary.replaceChildren(
      item("showing", `${shown.length}/${all.length}`),
      item("market / mo", total ? ARE.compact(total, cur) : "—", "Sum of estimated monthly revenue of organic results on this page"),
      item("avg price", prices.length ? ARE.compact(prices.reduce((a, b) => a + b, 0) / prices.length, cur) : "—"),
      item("median reviews", ratings.length ? ARE.compact(ratings[Math.floor(ratings.length / 2)]) : "—"),
      item("top-3 share", total ? `${Math.round(((revs[0] + (revs[1] || 0) + (revs[2] || 0)) / total) * 100)}%` : "—",
        "Share of page revenue held by the 3 biggest products. High = dominated niche."),
      item("1-seller", checked.length ? `${checked.filter(d => +d.areSellers <= 1).length}/${checked.length}` : "—",
        "Listings with a single seller, out of those checked"));
  }

  function save() {
    chrome.storage.local.set({ [KEY]: state });
    filter();
    sort();
    summarize();
  }

  function build() {
    bar = document.createElement("div");
    bar.className = "are-tb";
    const sortSel = document.createElement("select");
    for (const [v, [label]] of Object.entries(SORTS)) sortSel.add(new Option(label, v));
    sortSel.value = state.sort;
    sortSel.onchange = () => { state.sort = sortSel.value; save(); };

    const seg = document.createElement("div");
    seg.className = "are-tb-seg";
    for (const [v, label] of [[0, "Any"], [1, "1"], [3, "≤3"]]) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.classList.toggle("on", state.maxSellers === v);
      b.onclick = () => {
        state.maxSellers = v;
        seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
        save();
      };
      seg.append(b);
    }

    const input = (key, placeholder) => {
      const i = document.createElement("input");
      Object.assign(i, { type: "number", min: 0, placeholder, value: state[key] });
      i.oninput = () => { state[key] = i.value; save(); };
      return i;
    };
    const group = (label, ...els) => {
      const g = document.createElement("label");
      g.className = "are-tb-group";
      const s = document.createElement("span");
      s.textContent = label;
      g.append(s, ...els);
      return g;
    };
    const dash = document.createElement("i");
    dash.textContent = "–";

    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "are-tb-reset";
    reset.textContent = "Reset";
    reset.onclick = () => { state = { ...DEFAULTS }; bar.remove(); bar = null; mount(); save(); };

    const row = document.createElement("div");
    row.className = "are-tb-row";
    row.append(
      group("Sort", sortSel),
      group("Sellers", seg),
      group("Price", input("minPrice", "min"), dash, input("maxPrice", "max")),
      group("Max reviews", input("maxReviews", "any")),
      group("Min revenue/mo", input("minRevenue", "any")),
      reset);
    summary = document.createElement("div");
    summary.className = "are-tb-sum";
    bar.append(row, summary);
  }

  function mount() {
    const s = slot();
    if (!s) return false;
    if (!bar) build();
    if (!bar.isConnected) s.parentElement.insertBefore(bar, s);
    return true;
  }

  // Called after cards render/refresh. Re-sorts only when new cards appear, so data trickling in doesn't make the page jump.
  function update() {
    if (!mount()) return;
    filter();
    const n = cards().length;
    if (n !== sortedCount) { sortedCount = n; sort(); }
    summarize();
  }

  ARE.toolbar = {
    async init() {
      if (!slot()) return;
      state = { ...DEFAULTS, ...(await chrome.storage.local.get(KEY))[KEY] };
      ARE.onUpdate(update);
      update();
    },
  };
})();
