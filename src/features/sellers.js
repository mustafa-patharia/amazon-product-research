// Competition: who sells each listing, from Amazon's offer panel (AOD).
// Card chip shows the seller count; clicking opens the product panel (modal.js).
(() => {
  const OFFERS_RE = /\((\d+)\s+(?:new\s+)?offers?\)/i;
  const txt = el => el?.textContent.replace(/\s+/g, " ").trim() || "";
  const { num } = ARE;
  const errors = new Map(); // asin -> message

  function parseOffer(o) {
    const sold = o.querySelector("#aod-offer-soldBy");
    const link = sold?.querySelector("a");
    const rating = txt(o.querySelector("#aod-offer-seller-rating"));
    const priceText = (txt(o.querySelector("[id^=aod-price-] .a-offscreen")) ||
                       txt(o.querySelector("[id^=aod-price-] .aok-offscreen"))).split(" with")[0];
    const shipsFrom = txt(o.querySelector("#aod-offer-shipsFrom .a-col-right"));
    return {
      seller: txt(link) || txt(sold?.querySelector(".a-col-right .a-size-small")),
      sellerId: /seller=([A-Z0-9]+)/.exec(link?.getAttribute("href") || "")?.[1] || null,
      priceText,
      price: num(priceText),
      shipsFrom,
      fba: /amazon/i.test(shipsFrom),
      stars: num(rating.match(/([\d.]+) out of 5/)?.[1]),
      ratings: num(rating.match(/\(([\d,]+) ratings?\)/)?.[1]),
      positive: num(rating.match(/(\d+)% positive/)?.[1]),
      condition: txt(o.querySelector("#aod-offer-heading")),
      delivery: txt(o.querySelector("[id^=mir-layout-DELIVERY_BLOCK-slot-PRIMARY]")).replace(/\s*Details$/, ""),
      buyBox: o.id === "aod-pinned-offer",
    };
  }

  async function fetchSellers(asin) {
    const res = await fetch(`${location.origin}/gp/product/ajax/aodAjaxMain/?asin=${asin}&pc=dp`, { credentials: "include" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const doc = new DOMParser().parseFromString(await res.text(), "text/html");
    const seen = new Set();
    const offers = [...doc.querySelectorAll("#aod-pinned-offer, #aod-offer")]
      .map(parseOffer)
      .filter(o => o.seller && !seen.has(o.seller + o.priceText) && seen.add(o.seller + o.priceText));
    if (!offers.length) throw new Error("No offer data — Amazon may be showing a captcha, or the layout changed.");
    return {
      title: txt(doc.querySelector("#aod-asin-title-text")),
      offers,
      sellers: [...new Set(offers.map(o => o.seller))],
      t: Date.now(),
    };
  }

  const lookup = (asin, fresh = false) => {
    errors.delete(asin);
    const p = ARE.cached("sellers", asin, fetchSellers, fresh);
    p.catch(e => errors.set(asin, String(e.message || e)))
      .finally(() => ARE.cardsFor(asin).forEach(ARE.refresh));
    ARE.cardsFor(asin).forEach(ARE.refresh); // show the loading state now
    return p;
  };
  const level = n => (n <= 1 ? "low" : n <= 3 ? "mid" : "high");
  ARE.sellers = { lookup, level };

  ARE.register({
    id: "sellers",

    reset(card) {
      ARE.unchip(card, "sellers");
      delete card.dataset.areSellers;
    },

    apply(card, s, all) {
      const asin = card.dataset.asin;
      if (!s.enabled || !asin) return false;

      const b = ARE.chip(card, "sellers", 3);
      b.classList.add("sellers");

      const data = ARE.peek("sellers", asin);
      if (data) {
        const n = data.sellers.length;
        b.classList.add(level(n));
        ARE.fill(b, `${n} seller${n > 1 ? "s" : ""}`, n <= 1 ? "no competition" : n <= 3 ? "some competition" : "crowded");
        card.dataset.areSellers = n;
      } else if (ARE.isPending("sellers", asin)) {
        b.classList.add("loading");
        ARE.fill(b, "Sellers", "checking…");
      } else if (errors.has(asin)) {
        b.classList.add("error");
        ARE.fill(b, "Sellers", "retry");
        b.dataset.tip = errors.get(asin);
      } else {
        const quick = card.textContent.match(OFFERS_RE);
        ARE.fill(b, quick ? `${quick[1]} offers` : "Sellers", "not checked");
        if (s.autoCheck) queueMicrotask(() => lookup(asin));
      }
      return true;
    },
  });
})();
