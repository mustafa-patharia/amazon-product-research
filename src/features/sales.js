// Estimate monthly sales & revenue. Best source first:
//   1. Amazon's "bought in past month"                       (real, lower bound)
//   2. review velocity from your local history               (ratings gained ÷ days tracked)
//   3. lifetime ratings ÷ review rate ÷ assumed listing age  (rough)
(() => {
  const RATINGS_SEL = '[aria-label$=" ratings"], [aria-label$=" rating"]';
  const STARS_SEL = '[aria-label*="out of 5 stars"]';
  const PRICE_SEL = ".a-price:not(.a-text-price) .a-offscreen";
  const MIN_DAYS = 7;
  const { num, compact, full } = ARE;

  // Ratings gained since the oldest snapshot at least MIN_DAYS old.
  function velocity(asin, ratings) {
    if (!ratings) return null;
    const old = ARE.history(asin).find(s => s.ratings && Date.now() - s.t >= MIN_DAYS * 864e5);
    if (!old || ratings <= old.ratings) return null;
    const days = Math.round((Date.now() - old.t) / 864e5);
    const delta = ratings - old.ratings;
    return { delta, days, perMonth: (delta / days) * 30 };
  }

  // info: { asin, ratings, bought, price } -> { monthly, revenue, approx, source, lifetime } | null
  function estimate({ asin, ratings, bought, price }) {
    const s = ARE.settings().sales;
    const rate = Math.max(s.reviewRate, 0.1), age = Math.max(s.ageMonths, 1);
    const lifetime = ratings ? ratings / (rate / 100) : 0;
    const v = velocity(asin, ratings);
    let monthly, approx = "~", source;
    if (bought) {
      monthly = bought; approx = "≥"; source = 'Amazon "bought in past month"';
    } else if (v) {
      monthly = v.perMonth / (rate / 100); source = `Tracked: +${full(v.delta)} ratings in ${v.days} days ÷ ${rate}%`;
    } else if (lifetime) {
      monthly = lifetime / age; source = `${full(ratings)} ratings ÷ ${rate}% ÷ ${age} mo (assumed age)`;
    } else return null;
    return { monthly, revenue: price ? monthly * price : 0, approx, source, lifetime, velocity: v };
  }
  ARE.estimate = estimate;

  ARE.register({
    id: "sales",

    reset(card) {
      ARE.unchip(card, "sales");
      for (const k of ["arePrice", "areRatings", "areStars", "areMonthly", "areRevenue", "areMonthlyText", "areRevenueText", "areSource"])
        delete card.dataset[k];
    },

    apply(card, s) {
      const d = card.dataset;
      const pm = card.__are; // product-page metrics, when rendering the card on a /dp/ page
      const ratings = pm ? pm.ratings : num(card.querySelector(RATINGS_SEL)?.getAttribute("aria-label"));
      const stars = pm ? pm.stars : num(card.querySelector(STARS_SEL)?.getAttribute("aria-label"));
      const priceText = (pm ? pm.priceText : card.querySelector(PRICE_SEL)?.textContent.trim()) || "";
      const price = num(priceText);
      const sym = priceText.match(/^[^\d]*/)[0].trim();
      // Raw metrics are always stored: score, toolbar and history read them.
      if (ratings) d.areRatings = ratings;
      if (stars) d.areStars = stars;
      if (price) d.arePrice = price;

      const e = estimate({ asin: d.asin, ratings, bought: Number(d.areBought) || 0, price });
      if (!e) return false;
      d.areMonthly = Math.round(e.monthly);
      d.areMonthlyText = `${e.approx}${compact(e.monthly)}`;
      d.areSource = e.velocity && !d.areBought ? "tracked" : d.areBought ? "amazon" : "assumed";
      if (e.revenue) {
        d.areRevenue = Math.round(e.revenue);
        d.areRevenueText = `${e.approx}${compact(e.revenue, sym)}`;
      }
      if (!s.enabled) return false;

      const chip = ARE.chip(card, "sales", 2);
      chip.classList.add("sales", d.areSource);
      const tracked = d.areSource === "tracked" ? " · tracked" : "";
      if (e.revenue) ARE.fill(chip, `${e.approx}${compact(e.revenue, sym)}`, `revenue / mo${tracked}`);
      else ARE.fill(chip, `${e.approx}${compact(e.monthly)}`, `sold / mo${tracked}`);
      chip.dataset.tip = [
        `Est. sales: ${e.approx}${full(e.monthly)} units/mo`,
        `Source: ${e.source}`,
        e.revenue && `Est. revenue: ${e.approx}${sym}${full(e.revenue)}/mo at ${priceText}`,
        ratings && `Lifetime units ≈ ${full(e.lifetime)} (${full(ratings)} ratings)`,
        d.areSource === "assumed" && "Revisit in a week for a tracked (real) rate",
      ].filter(Boolean).join("\n");
      return true;
    },
  });
})();
