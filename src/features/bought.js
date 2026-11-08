// Highlight cards by "X bought in past month/week", coloured green -> red on a log scale.
(() => {
  const RE = /([\d.,]+)\s*([KM])?\s*\+?\s*bought\s+in\s+past\s+(?:month|week)/i;

  const colorFor = (n, maxRef) => {
    const lo = Math.log10(50), hi = Math.log10(maxRef);
    const t = Math.min(1, Math.max(0, (Math.log10(Math.max(n, 1)) - lo) / (hi - lo)));
    return { h: Math.round(130 - 130 * t), s: 75, l: 38 };
  };

  ARE.register({
    id: "bought",

    reset(card) {
      card.classList.remove("are-bought");
      ARE.unchip(card, "bought");
      card.style.removeProperty("--are-color");
      card.style.removeProperty("--are-tint");
      delete card.dataset.areBought;
    },

    apply(card, s) {
      const text = card.__are ? card.__are.boughtText : card.textContent; // __are: product-page metrics
      const m = text.replace(/\s+/g, " ").match(RE);
      if (!m) return false;

      let n = parseFloat(m[1].replace(/,/g, ""));
      const unit = (m[2] || "").toUpperCase();
      if (unit === "K") n *= 1e3;
      if (unit === "M") n *= 1e6;
      if (isNaN(n)) return false;

      card.dataset.areBought = n; // exposed for future features (sorting, export...)
      if (!s.enabled || n < s.min) return false;

      const { h, s: sat, l } = colorFor(n, s.maxRef);
      card.style.setProperty("--are-color", `hsl(${h} ${sat}% ${l}%)`);
      card.style.setProperty("--are-tint", `hsl(${h} ${sat}% ${l}% / 0.08)`);
      card.classList.add("are-bought");

      const chip = ARE.chip(card, "bought", 1);
      chip.classList.add("bought");
      ARE.fill(chip, `${m[1]}${m[2] || ""}+`, "bought / mo");
      chip.dataset.tip = "Amazon: bought in past month";
      return true;
    },
  });
})();
