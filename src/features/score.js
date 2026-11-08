// Opportunity score 0–100: strong demand, few reviews to beat, few sellers, beatable rating —
// then scaled by YOUR margin once you've saved a cost for the ASIN (Profit tab). Amazon fees are heavy,
// so only products selling at ~2× your cost are real opportunities; a loss after fees scores 0.
// Runs last so it can read every other feature's card data.
(() => {
  const clamp = x => Math.min(1, Math.max(0, x));
  const pct = x => `${Math.round(x * 100)}%`;
  const W = { demand: 0.45, reviews: 0.3, sellers: 0.15, rating: 0.1 };

  // markup = price ÷ cost − 1. ≥100% → full score, 80–100% → 80–100% of it, below 80% → at most half.
  const marginFactor = (markup, profit) =>
    profit <= 0 ? 0 : markup >= 1 ? 1 : markup >= 0.8 ? 0.8 + (markup - 0.8) : 0.5 * clamp(markup / 0.8);

  ARE.register({
    id: "score",

    reset(card) {
      ARE.unchip(card, "score");
      delete card.dataset.areScore;
      delete card.dataset.areProfit;
    },

    apply(card, s) {
      const d = card.dataset;
      const rev = +d.areRevenue || 0, units = +d.areMonthly || 0;
      if (!rev && !units) return false;

      // ₹10K/mo -> 0, ₹10L/mo -> 1 (log scale); units fallback when there's no price
      const demand = rev ? clamp((Math.log10(rev) - 4) / 2) : clamp((Math.log10(units) - 1) / 2.5);
      const ratings = +d.areRatings || 0;
      const reviews = 1 - clamp((Math.log10(ratings + 1) - 1.3) / 2.2);   // ~20 ratings -> 1, ~3K -> 0
      const n = d.areSellers ? +d.areSellers : null;
      const sellers = n == null ? 0.5 : n <= 1 ? 1 : n <= 3 ? 0.6 : 0.25;
      const stars = +d.areStars || 0;
      const rating = stars ? clamp(4.6 - stars) : 0.5;                    // 4.6★+ -> 0, 3.6★ -> 1
      const market = Math.round(100 * (W.demand * demand + W.reviews * reviews + W.sellers * sellers + W.rating * rating));

      const sv = ARE.saved(d.asin), price = +d.arePrice;
      const cur = location.hostname.endsWith(".in") ? "₹" : "$";
      let score = market, money = null;
      if (sv.cost && price) {
        const details = sv.details || card.__are; // __are: this product page's own parsed details
        const r = ARE.profitFor({ price, cost: sv.cost, details, saved: sv.profit, fees: ARE.profitFees() });
        const markup = price / sv.cost - 1;
        money = { profit: r.profit, markup, factor: marginFactor(markup, r.profit) };
        score = Math.round(market * money.factor);
        d.areProfit = Math.round(r.profit);
      }
      d.areScore = score;
      if (!s.enabled) return false;

      const chip = ARE.chip(card, "score", 0);
      chip.classList.add("score");
      chip.classList.toggle("no-cost", !money);
      chip.style.setProperty("--are-score-h", Math.round(score * 1.3)); // 0 red -> 100 green
      chip.style.setProperty("--are-score", score);
      ARE.fill(chip, String(score), money ? "Opportunity" : "Opportunity · add cost").append(document.createElement("i")); // label + meter bar
      chip.dataset.tip = [
        `Opportunity score ${score}/100`,
        money
          ? `Margin ×${pct(money.factor)} · cost ${cur}${ARE.full(sv.cost)}, price ${cur}${ARE.full(price)} = ${(price / sv.cost).toFixed(2)}× (want 2×)`
          : "No cost saved: market only. Add your cost in Details → Profit",
        money && `Profit after Amazon fees + GST: ${cur}${ARE.full(money.profit)} / unit${money.profit <= 0 ? " → loss, score 0" : ""}`,
        money && `Market score ${market} × ${pct(money.factor)} = ${score}`,
        `Demand ${pct(demand)} · ${d.areRevenueText || d.areMonthlyText || "?"} /mo`,
        `Reviews to beat ${pct(reviews)} · ${ratings ? ARE.full(ratings) : "no"} ratings`,
        `Sellers ${pct(sellers)} · ${n == null ? "not checked" : n}`,
        `Rating gap ${pct(rating)} · ${stars ? `${stars}★` : "no rating"}`,
      ].filter(Boolean).join("\n");
      return true;
    },
  });
})();
