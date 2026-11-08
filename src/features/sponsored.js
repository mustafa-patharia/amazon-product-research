// Hide or mark sponsored results.
(() => {
  const LABEL_SEL = ".puis-sponsored-label-text, .s-sponsored-label-text, [aria-label*='Sponsored']";

  const isSponsored = card =>
    card.classList.contains("AdHolder") ||
    !!card.querySelector(LABEL_SEL) ||
    [...card.querySelectorAll("span")].some(el => el.textContent.trim() === "Sponsored");

  ARE.register({
    id: "sponsored",

    reset(card) {
      card.classList.remove("are-hidden", "are-sponsored");
    },

    apply(card, s) {
      if (s.mode === "off" || !isSponsored(card)) return false;
      card.classList.add(s.mode === "hide" ? "are-hidden" : "are-sponsored");
      return true;
    },
  });
})();
