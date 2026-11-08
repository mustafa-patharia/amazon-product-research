// Product panel: sellers, profit calculator and listing details for one ASIN, in a modal.
(() => {
  const FEES_KEY = ARE_PROFIT_KEY, DEFAULT_FEES = ARE_PROFIT_DEFAULTS;
  // Per-product overrides saved in the DB record's `profit` field (anything you typed over an auto value).
  const OVERRIDABLE = ["cat", "l", "w", "h", "kg", "referralPct", "closingFee", "shipFee"];

  const fmt = n => (Math.round(n * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 });
  const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 2880 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
  const date = t => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

  function h(tag, cls, ...kids) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.append(...kids.flat().filter(k => k != null && k !== false && k !== ""));
    return e;
  }
  const link = (cls, text, href) => Object.assign(h("a", cls, text), { href, target: "_blank", rel: "noopener" });
  const button = (cls, text, onclick) => Object.assign(h("button", cls, text), { type: "button", onclick });
  const stat = (label, value, cls = "") => h("div", `are-m-stat ${cls}`, h("div", "are-m-stat-v", value), h("div", "are-m-stat-l", label));

  function skeleton() {
    const bar = (w, ht) => { const e = h("div", "are-skel"); e.style.cssText = `width:${w};height:${ht}px`; return e; };
    return [
      h("div", "are-m-head", h("div", "are-m-headtext", bar("85%", 16), bar("45%", 10))),
      h("div", "are-m-stats", [0, 1, 2, 3].map(() => h("div", "are-m-stat", bar("55%", 20), bar("75%", 9)))),
      h("div", "are-m-pane", [0, 1, 2].map(() =>
        h("div", "are-m-row", h("div", "are-m-main", bar("150px", 14), bar("230px", 10), bar("120px", 16)), bar("72px", 20)))),
    ];
  }

  // ---- Sellers tab ----
  function offerRow(o, i, low, cur, multi) {
    const r = o.stars != null ? Math.round(o.stars) : 0;
    const cheapest = multi && o.price === low;
    const row = h("div", `are-m-row${o.buyBox ? " is-bb" : ""}`,
      h("div", "are-m-main",
        o.sellerId ? link("are-m-seller", o.seller, `${location.origin}/s?me=${o.sellerId}`) : h("span", "are-m-seller", o.seller),
        o.stars != null
          ? h("div", "are-m-rating",
              h("span", "are-stars", "★".repeat(r) + "☆".repeat(5 - r)),
              ` ${o.stars} · ${fmt(o.ratings || 0)} ratings`, o.positive != null && ` · ${o.positive}% positive`)
          : h("div", "are-m-rating", "No seller rating yet"),
        h("div", "are-m-tags",
          o.buyBox && h("span", "are-tag bb", "Buy Box"),
          h("span", `are-tag ${o.fba ? "fba" : "fbm"}`, o.fba ? "FBA · ships from Amazon" : `Ships from ${o.shipsFrom || "seller"}`),
          o.condition && o.condition !== "New" && h("span", "are-tag", o.condition)),
        o.delivery && h("div", "are-m-deliv", o.delivery)),
      h("div", `are-m-price${cheapest ? " cheapest" : ""}`,
        o.priceText || "—",
        cheapest && h("div", "are-m-low", "Lowest"),
        multi && o.price > low && h("div", "are-m-delta", `+${cur}${fmt(o.price - low)}`)));
    row.style.animationDelay = `${i * 45}ms`;
    return row;
  }

  function sellersPane(s, err, low, cur) {
    if (!s) return h("div", "are-m-empty", "Couldn't load sellers: ", err);
    const offers = [...s.offers].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    const multi = offers.filter(o => o.price != null).length > 1;
    return h("div", null, offers.map((o, i) => offerRow(o, i, low, cur, multi)));
  }

  // ---- Profit tab ----
  function profitPane(asin, ctx) {
    const { cur, price, monthly, fees, cost, details: d } = ctx;
    const IN = ARE.feesIN;
    const auto = location.hostname.endsWith(".in"); // fee card is Amazon.in only
    const o = { ...ctx.saved };                       // this product's overrides
    const start = IN.inputsFor(d, o);
    const { pkg, detected } = IN.inputsFor(d);        // listing values, without overrides

    const control = (el, key, label, hint) => {
      el.dataset.k = key;
      return h("label", "are-p-field", h("span", null, label), el, h("small", null, hint || ""));
    };
    const field = (key, label, value, hint) =>
      control(Object.assign(h("input"), { type: "number", step: "any", min: "0", value: value ?? "" }), key, label, hint);
    const select = (key, label, options, value, hint) => {
      const s = h("select");
      for (const [v, t] of options) s.add(new Option(t, v));
      s.value = value;
      return control(s, key, label, hint);
    };
    const from = (label, isPackage) =>
      label ? `From listing: ${label}${isPackage ? "" : " — boxed is usually bigger"}` : "Not on listing — enter it";

    const form = h("div", "are-p-form",
      field("price", `Selling price (${cur})`, price),
      field("cost", `Your landed cost (${cur})`, cost, "Product + freight + duty, per unit, ex-GST"),
      auto && select("cat", "Fee category", IN.CATEGORIES.map(c => [c, c]), start.cat,
        detected.from ? `Detected from “${detected.from}”` : "Not detected — pick one"),
      auto && select("channel", "Fulfilment", Object.entries(IN.CHANNELS), fees.channel),
      auto && select("step", "STEP level", Object.entries(IN.STEPS), fees.step),
      auto && field("l", "Package length (cm)", start.l, from(pkg.dimsFrom, pkg.isPackage)),
      auto && field("w", "Package width (cm)", start.w),
      auto && field("h", "Package height (cm)", start.h),
      auto && field("kg", "Package weight (kg)", start.kg, from(pkg.kgFrom, pkg.isPackage)),
      field("referralPct", "Referral fee %", auto ? o.referralPct : fees.referralPct),
      field("closingFee", `Closing fee (${cur})`, auto ? o.closingFee : fees.closingFee),
      field("shipFee", `Shipping fee (${cur})`, auto ? o.shipFee : fees.shipFee, auto ? "" : "Weight handling + pick & pack"),
      auto && field("courier", `Your courier cost (${cur})`, o.courier, ""),
      field("feeGstPct", "GST on Amazon fees %", fees.feeGstPct),
      field("saleGstPct", "GST on sale %", fees.saleGstPct, "Price includes it; 0 = not GST-registered"));

    const out = h("div", "are-p-out");
    const bar = h("div", "are-p-bar");
    const breakdown = h("p", "are-p-note");
    const reset = button("are-m-btn are-p-reset", "↺ Use listing values", () => {
      for (const k of OVERRIDABLE) {
        delete o[k];
        const el = get(k);
        if (!el) continue;
        el.classList.remove("is-edited");
        const listing = IN.inputsFor(d);
        if (k === "cat") el.value = listing.cat;
        else if (["l", "w", "h", "kg"].includes(k)) el.value = listing[k] ?? "";
      }
      savePatch({ profit: { ...o } });
      calc();
    });
    const note = h("p", "are-p-note", auto
      ? "Amazon.in fee card: closing fees from 7 Sep 2026, shipping from 16 Mar 2026. FBA shipping uses national rates. Confirm in Seller Central's Revenue Calculator."
      : "Fees are rough defaults — confirm with Seller Central's fee preview for your category.");

    // Saved to the DB and to the page's copy, so this product's opportunity score updates right away.
    const savePatch = patch => { ARE.db("patchProduct", { asin, patch }); ARE.setSaved(asin, patch); };
    const get = k => form.querySelector(`[data-k="${k}"]`);
    const val = k => parseFloat(get(k)?.value) || 0;
    const hint = (k, text) => { const s = get(k)?.nextElementSibling; if (s) s.textContent = text; };
    // Auto fields follow the calculation until you type over them.
    const setAuto = (k, v) => { if (!(k in o)) get(k).value = Math.round(v * 100) / 100; };
    for (const k of OVERRIDABLE) if (k in o) get(k)?.classList.add("is-edited");

    // Self Ship: Amazon charges no shipping and STEP level doesn't apply; you pay your own courier.
    const show = (k, on) => { const l = get(k)?.closest("label"); if (l) l.hidden = !on; };

    function calc() {
      const p = val("price"), c = val("cost");
      const self = auto && get("channel").value === "selfShip";
      if (auto) {
        const channel = get("channel").value;
        const ship = IN.chargeable({ l: val("l"), w: val("w"), h: val("h"), kg: val("kg") });
        const billed = ship.kg ? `${fmt(ship.kg)} kg billed${ship.vol > val("kg") ? " (volumetric)" : ""}${ship.heavy ? " · heavy & bulky" : ""}` : "Enter package weight";
        show("step", !self);
        show("shipFee", !self);
        show("courier", self);
        setAuto("referralPct", IN.referralPct(get("cat").value, p));
        setAuto("closingFee", IN.closing(channel, p));
        setAuto("shipFee", IN.shipping(channel, get("step").value, ship.kg));
        hint("shipFee", billed);
        hint("l", ["l", "w", "h"].some(k => k in o) ? "Your box size" : from(pkg.dimsFrom, pkg.isPackage));
        hint("kg", "kg" in o ? "Your box weight" : from(pkg.kgFrom, pkg.isPackage));
        hint("courier", ship.kg ? `Per order incl. packing · quote for ${fmt(ship.kg)} kg billed` : "Per order incl. packing");
      }
      const { referral, feeGst, amazon, gst, feeCost, courier, profit } = ARE.profit({
        price: p, cost: c, referralPct: val("referralPct"), closingFee: val("closingFee"),
        shipFee: self ? 0 : val("shipFee"), courier: self ? val("courier") : 0,
        feeGstPct: val("feeGstPct"), saleGstPct: val("saleGstPct"),
      });
      const cls = profit > 0 ? "good" : profit < 0 ? "bad" : "";

      out.replaceChildren(
        stat("Paid to Amazon", `${cur}${fmt(amazon)}`),
        stat("Payout to bank", `${cur}${fmt(p - amazon)}`),
        stat("GST payable", `${cur}${fmt(gst)}`),
        // Without a cost, "profit" is just the payout after GST — don't present it as profit.
        stat("Profit / unit", c ? `${cur}${fmt(profit)}` : "add cost", c ? cls : ""),
        stat("Margin", !c ? "add cost" : p ? `${fmt((profit / p) * 100)}%` : "—", c ? cls : ""),
        stat("ROI", c ? `${fmt((profit / c) * 100)}%` : "add cost", c ? cls : ""),
        stat("Profit / month", !c ? "add cost" : monthly ? `${cur}${ARE.compact(profit * monthly)}` : "—", c ? cls : ""));
      breakdown.textContent = `Referral ${cur}${fmt(referral)} (${fmt(val("referralPct"))}%) · Closing ${cur}${fmt(val("closingFee"))} · `
        + (self ? `GST on fees ${cur}${fmt(feeGst)} · Your courier ${cur}${fmt(courier)}${courier ? "" : " (add it)"}`
          : `Shipping ${cur}${fmt(val("shipFee"))} · GST on fees ${cur}${fmt(feeGst)}`);

      // Width is purely proportional (basis 0); zero segments are left out so their label doesn't take space.
      const seg = (cls, v, label) => {
        if (!(v > 0)) return null;
        const e = h("div", `are-p-seg ${cls}`, h("span", null, label));
        e.style.flex = `${v} 1 0`;
        e.title = `${label}: ${cur}${fmt(v)}`;
        return e;
      };
      bar.replaceChildren(...[
        seg("cost", c, "Cost"), seg("fees", feeCost, "Fees"), seg("ship", courier, "Courier"), seg("tax", gst, "GST"),
        profit > 0 ? seg("profit", profit, "Profit") : seg("loss", -profit, "Loss")].filter(Boolean));
    }

    form.addEventListener("input", e => {
      const k = e.target.dataset.k;
      if (k === "courier") o.courier = parseFloat(e.target.value) || 0;
      else if (auto && OVERRIDABLE.includes(k)) {
        if (e.target.value === "") delete o[k];
        else o[k] = k === "cat" ? e.target.value : parseFloat(e.target.value);
        e.target.classList.toggle("is-edited", k in o);
      }
      calc();
    });
    form.addEventListener("change", e => {
      const k = e.target.dataset.k;
      if (k === "cost") savePatch({ cost: val("cost") || null });
      else if (auto && (OVERRIDABLE.includes(k) || k === "courier")) savePatch({ profit: { ...o } });
      else if (k !== "price") {
        const next = { ...fees, feeGstPct: val("feeGstPct"), saleGstPct: val("saleGstPct") };
        if (auto) Object.assign(next, { channel: get("channel").value, step: get("step").value });
        else for (const f of ["referralPct", "closingFee", "shipFee"]) next[f] = val(f);
        chrome.storage.local.set({ [FEES_KEY]: next });
      }
    });
    calc();
    return h("div", "are-p", form, bar, out, breakdown, auto && reset, note);
  }

  // ---- Listing tab ----
  function listingPane(asin, d, est, cur) {
    const hist = ARE.history(asin);
    const first = hist[0], last = hist[hist.length - 1];
    const kv = (k, v) => v != null && v !== "" && h("div", "are-kv", h("span", null, k), h("b", null, v));
    return h("div", "are-kv-list",
      kv("Brand", d?.brand),
      d?.bsr?.map((b, i) => kv(i ? "Sub-category rank" : "Best Sellers Rank", `#${fmt(b.rank)} in ${b.category}`)),
      kv("Rating", d?.stars && `${d.stars}★ · ${fmt(d.ratings || 0)} ratings`),
      kv("Bought in past month", d?.bought && `${fmt(d.bought)}+`),
      kv("Returns", d?.returns?.text),
      kv("Category", d?.category?.join(" › ")),
      kv("Item weight", d?.weight),
      kv("Dimensions", d?.dimensions),
      d?.pkg?.isPackage && kv("Package", `${d.pkg.l} × ${d.pkg.w} × ${d.pkg.h} cm · ${fmt(d.pkg.kg)} kg`),
      est && kv("Sales estimate", `${est.approx}${fmt(Math.round(est.monthly))} units/mo`),
      est && kv("Estimate source", est.source),
      est?.lifetime > 0 && kv("Lifetime units (from ratings)", `~${fmt(Math.round(est.lifetime))}`),
      kv("Tracked since", first ? `${date(first.t)} · ${hist.length} day${hist.length > 1 ? "s" : ""} of data` : "Not tracked yet — seen on a search page it starts today"),
      first && last && first !== last && first.ratings && last.ratings &&
        kv("Ratings growth", `+${fmt(last.ratings - first.ratings)} since ${date(first.t)}`),
      first && last && first !== last && first.price && last.price &&
        kv("Price change", `${cur}${fmt(first.price)} → ${cur}${fmt(last.price)}`),
      !d && h("div", "are-m-empty", "Listing details couldn't be loaded."));
  }

  // ---- panel ----
  let lastTab = "sellers";

  function content(asin, card, [sRes, dRes, profitCtx]) {
    const s = sRes.value, d = dRes.value;
    const prices = (s?.offers || []).map(o => o.price).filter(p => p != null);
    const low = prices.length ? Math.min(...prices) : null;
    const cur = s?.offers.find(o => o.priceText)?.priceText.match(/^[^\d]*/)[0].trim() || (location.hostname.endsWith(".in") ? "₹" : "$");
    const cd = card?.dataset || {};
    const price = +cd.arePrice || d?.price || low;
    const est = ARE.estimate({ asin, ratings: +cd.areRatings || d?.ratings, bought: +cd.areBought || d?.bought, price });
    const n = s?.sellers.length;

    const tabs = [
      ["sellers", `Sellers${n ? ` · ${n}` : ""}`, () => sellersPane(s, sRes.reason?.message, low, cur)],
      ["profit", "Profit", () => profitPane(asin, { ...profitCtx, cur, price, monthly: est?.monthly, details: d })],
      ["listing", "Listing", () => listingPane(asin, d, est, cur)],
    ];
    const pane = h("div", "are-m-pane");
    const bar = h("div", "are-m-tabs");
    const select = id => {
      lastTab = id;
      bar.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.tab === id));
      pane.replaceChildren(tabs.find(t => t[0] === id)[2]());
      pane.scrollTop = 0;
    };
    tabs.forEach(([id, label]) => { const b = button("are-m-tab", label, () => select(id)); b.dataset.tab = id; bar.append(b); });
    select(tabs.some(t => t[0] === lastTab) ? lastTab : "sellers");

    const bsr = d?.bsr?.[0];
    return [
      h("div", "are-m-head",
        h("div", "are-m-headtext",
          h("div", "are-m-title", s?.title || d?.title || asin),
          h("div", "are-m-sub",
            h("span", null, `ASIN ${asin}`),
            d?.brand && h("span", null, d.brand),
            bsr && h("span", "are-m-bsr", `BSR #${fmt(bsr.rank)} in ${bsr.category}`)))),
      h("div", "are-m-stats",
        n != null && stat("Sellers", String(n), ARE.sellers.level(n)),
        low != null && stat("Lowest price", `${cur}${fmt(low)}`),
        s && stat("FBA offers", `${s.offers.filter(o => o.fba).length}/${s.offers.length}`),
        est && stat("Est. sales/mo", `${est.approx}${ARE.compact(est.monthly)}`),
        est?.revenue && stat("Est. revenue/mo", `${est.approx}${ARE.compact(est.revenue, cur)}`),
        d?.returns && stat("Returns", d.returns.level === "low" ? "Low" : "High", d.returns.level === "low" ? "low" : "high"),
        cd.areScore && stat("Opportunity", `${cd.areScore}/100`, "score")),
      bar,
      pane,
      h("div", "are-m-foot",
        h("span", null, s ? `Checked ${ago(s.t)}` : ""),
        button("are-m-btn", "↻ Refresh", () => openPanel(asin, card, true)),
        link("are-m-open", "Open on Amazon ↗", `${location.origin}/dp/${asin}?aod=1`)),
    ];
  }

  let current; // { backdrop, onKey }
  function closeModal(instant = false) {
    if (!current) return;
    const { backdrop, onKey } = current;
    current = null;
    document.removeEventListener("keydown", onKey);
    if (instant) return backdrop.remove();
    backdrop.classList.add("closing");
    setTimeout(() => backdrop.remove(), 180);
  }

  async function openPanel(asin, card, fresh = false) {
    closeModal(true);
    const body = h("div", "are-m-body", skeleton());
    const close = button("are-m-close", "×", () => closeModal());
    close.setAttribute("aria-label", "Close");
    const modal = h("div", "are-m", close, body);
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    const backdrop = h("div", "are-m-backdrop", modal);
    backdrop.addEventListener("click", e => { if (e.target === backdrop) closeModal(); });
    const onKey = e => { if (e.key === "Escape") closeModal(); };
    document.addEventListener("keydown", onKey);
    document.body.appendChild(backdrop);
    current = { backdrop, onKey };
    close.focus();

    // Reloading the extension leaves already-open tabs running the old script with no chrome.* access.
    if (!chrome.runtime?.id) {
      body.replaceChildren(h("div", "are-m-error",
        h("div", "are-m-error-t", "Extension was updated"),
        h("div", null, "Refresh this page to use it again."),
        button("are-m-btn", "Refresh page", () => location.reload())));
      return;
    }

    const results = await Promise.allSettled([
      ARE.sellers.lookup(asin, fresh),
      ARE.details(asin, fresh),
      (async () => {
        const [f, p] = await Promise.all([chrome.storage.local.get(FEES_KEY), ARE.db("getProduct", { asin })]);
        return { fees: { ...DEFAULT_FEES, ...f[FEES_KEY] }, cost: p?.cost ?? null, saved: p?.profit || {} };
      })(),
    ]);
    if (results[1].status === "fulfilled") ARE.cardsFor(asin).forEach(ARE.refresh); // e.g. returns row on the search card
    if (current?.backdrop !== backdrop) return;
    if (results[0].status === "rejected" && results[1].status === "rejected") {
      body.replaceChildren(h("div", "are-m-error",
        h("div", "are-m-error-t", "Couldn't load this product"),
        h("div", null, String(results[0].reason?.message || results[0].reason)),
        button("are-m-btn", "Try again", () => openPanel(asin, card, true))));
      return;
    }
    results[2] = results[2].status === "fulfilled" ? results[2].value : { fees: DEFAULT_FEES, cost: null, saved: {} };
    body.replaceChildren(...content(asin, card, results));
  }

  ARE.openPanel = openPanel;
})();
