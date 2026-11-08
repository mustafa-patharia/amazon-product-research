// Returns badge from the product page ("Customers usually keep this item" / "Frequently returned item").
// Shown on the product-page card, and on search cards once that product's details are loaded (panel opened).
(() => {
  ARE.register({
    id: "returns",

    reset(card) {
      ARE.unchip(card, "returns");
      delete card.dataset.areReturns;
    },

    apply(card) {
      const r = (card.__are || ARE.peek("details", card.dataset.asin))?.returns;
      if (!r) return false;
      card.dataset.areReturns = r.level;
      const chip = ARE.chip(card, "returns", 3);
      chip.classList.add("returns", r.level);
      ARE.fill(chip, r.level === "low" ? "Low" : "High", "returns");
      chip.dataset.tip = `Amazon: ${r.text}\n${r.level === "low"
        ? "Fewer returns than similar products"
        : "Returned more often than similar products: budget for return shipping and damaged units"}`;
      return true;
    },
  });
})();
