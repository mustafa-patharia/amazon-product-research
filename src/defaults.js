// Profit tab choices that apply to every product (chrome.storage.local "profitFees").
// On amazon.in referral/closing/shipping are calculated (fees.js); the flat values are for other marketplaces.
globalThis.ARE_PROFIT_KEY = "profitFees";
globalThis.ARE_PROFIT_DEFAULTS = { channel: "easyShip", step: "standard", referralPct: 12, closingFee: 25, shipFee: 65, feeGstPct: 18, saleGstPct: 18 };

// Default settings per feature id. Shared by content scripts and the popup.
globalThis.ARE_DEFAULTS = {
  bought: {
    enabled: true,
    min: 100,        // lowest value to highlight (0 = everything)
    maxRef: 100000,  // value that maps to full red
  },
  sponsored: {
    mode: "hide",    // "off" | "highlight" | "hide"
  },
  sales: {
    enabled: true,
    reviewRate: 2,   // % of buyers who leave a rating
    ageMonths: 12,   // assumed listing age when Amazon shows no monthly number
  },
  score: {
    enabled: true,   // opportunity score chip
  },
  sellers: {
    enabled: true,
    autoCheck: false, // fetch seller list for every card automatically (more requests)
  },
};
