// Profit math + Amazon.in seller fee card, from sell.amazon.in/fees-and-pricing:
// referral fees, closing fees (effective 7 Sep 2026), weight handling (effective 16 Mar 2026). All ex-GST.
// Slabs are [upToPrice, value]; the whole item price falls into one slab (not marginal).
(() => {
  const INF = Infinity;
  const ZERO_TO_1K = pct => [[1000, 0], [INF, pct]];
  const ACC = pct => [[300, 0], [1000, 5], [INF, pct]];

  // [fee category, keywords matched against breadcrumb / BSR / title, referral % slabs].
  // Order matters: earlier entries win when a text matches several (e.g. "chainsaw" is garden, not tools).
  const CATEGORIES = [
    ["Fans & Robotic Vacuums", /robotic vacuum|\bfans?\b/i, [[1000, 0], [5000, 7], [INF, 8]]],
    ["Cleaning & Home Appliances", /vacuum|pressure washers?|steam (cleaner|mop)s?|cleaning & ironing|\birons?\b|garment steamer|window cleaner|sewing machine/i, [[1000, 0], [5000, 7.5], [INF, 8.5]]],
    ["Small Appliances", /small (kitchen )?appliances|mixer|juicer|kettle|toaster|air fryer|induction|sandwich maker|coffee machine|blender|food processor/i, [[1000, 0], [5000, 4.5], [INF, 8]]],
    ["Gas Stoves & Pressure Cookers", /gas stoves?|pressure cookers?/i, [[1000, 0], [1500, 6], [INF, 10]]],
    ["Lawn & Garden – Outdoor Equipment", /lawn|mowers?|trimmers?|cultivator|tiller|water pumps?|generators?|leaf blower|barbe?que|greenhouse|chainsaw/i, ZERO_TO_1K(6.5)],
    ["Power & Hand Tools", /power tools|hand tools|power & hand tools|\bdrills?\b|screwdrivers?|wrench|spanner|angle grinder|tool (kit|set|box|organi[sz]er)s?|sanders?|\bsaws?\b|heat guns?|soldering|multimeter|measuring tools|pliers|water dispensers?/i, ZERO_TO_1K(10)],
    ["Vehicle Tools & Appliances", /tyre inflator|vehicle tools|automotive tools|jump starter|car (vacuum|washer|tool)s?/i, ZERO_TO_1K(8.5)],
    ["Car Electronics Accessories", /car electronics|dash ?cam|car (charger|stereo|audio)/i, ACC(15)],
    ["Power Banks & Chargers", /power banks?|chargers?/i, ZERO_TO_1K(20.5)],
    ["Cables & Adapters", /cables?|adapters?/i, ZERO_TO_1K(20)],
    ["Electronics / PC Accessories", /computer accessories|mobile accessories|pc accessories|electronics accessories/i, ACC(17)],
    ["Kitchen Tools – Knives, Choppers, Bakeware", /knife|knives|chopper|bakeware|kitchen tools|graters?|peelers?|kitchen utensils/i, ZERO_TO_1K(12.5)],
    ["Cookware, Tableware & Dinnerware", /cookware|tableware|dinnerware|kadai|tawa/i, ZERO_TO_1K(12.5)],
    ["Kitchen Containers & Storage", /containers?|lunch box|kitchen storage|bottles?/i, ZERO_TO_1K(12)],
    ["Kitchen – Glassware & Ceramicware", /glassware|ceramicware|mugs?\b/i, ZERO_TO_1K(12.5)],
    ["Ladders", /ladders?/i, ZERO_TO_1K(8)],
    ["Wall Paints & Tools", /wall paints?|painting tools|\bpaints?\b/i, ZERO_TO_1K(6)],
    ["LED Bulbs & Battens", /led bulbs?|battens?|\bbulbs?\b/i, ZERO_TO_1K(14)],
    ["Indoor Lighting", /lighting|ceiling lights?|wall lights?|lamps?\b/i, ZERO_TO_1K(12.5)],
    ["Safes & Lockers", /\bsafes?\b|lockers?/i, ZERO_TO_1K(12)],
    ["Home Safety & Security", /security|cctv|smart locks?|door locks?/i, ZERO_TO_1K(6)],
    ["Home Improvement – Hardware, Electricals, Bath", /hardware|electricals?|switches|sockets|building materials|kitchen & bath|bath fittings|faucets?|\btaps?\b|cleaning supplies|fasteners|screws|nails/i, ZERO_TO_1K(12)],
    ["Shelves, Cabinets & Racks", /shel(f|fs|ves)|cabinets?|racks?|item stands?/i, ZERO_TO_1K(13)],
    ["Home Storage", /home storage|storage & organi[sz]ation|organi[sz]ers?/i, ZERO_TO_1K(15)],
    ["Home Improvement – Other", /home improvement/i, ZERO_TO_1K(13.5)],
    ["Home Décor", /d[eé]cor/i, ZERO_TO_1K(17)],
    ["Kitchen – Other", /kitchen/i, ZERO_TO_1K(12.5)],
    ["Home – Other", /\bhome\b/i, ZERO_TO_1K(18)],
    ["Other – set referral % yourself", null, [[INF, 12]]],
  ];
  const OTHER = CATEGORIES[CATEGORIES.length - 1][0];

  const CHANNELS = { easyShip: "Easy Ship", selfShip: "Self Ship", fba: "FBA (Amazon warehouse)" };
  const CLOSING = {
    easyShip: [[300, 2], [500, 23], [1000, 48], [INF, 79]],
    selfShip: [[300, 20], [500, 26], [1000, 51], [INF, 101]],
    fba: [[300, 27], [500, 23], [1000, 30], [INF, 55]], // standard; some categories pay ₹21/14, ₹19/15 or ₹75
  };

  const STEPS = { basic: "Basic", standard: "Standard (new sellers)", premium: "Premium / Advanced" };
  // Weight handling per shipment: [first 500 g, 500 g–1 kg, 1–2 kg]; then +₹34/kg up to 5 kg, +₹18/kg after.
  const WEIGHT = {
    easyShip: { premium: [53, 73, 110], standard: [55, 75, 112], basic: [59, 79, 116] }, // flat, all zones
    fba: { premium: [63, 83, 120], standard: [65, 85, 122], basic: [69, 89, 126] },      // national (worst case)
  };

  const slab = (slabs, price) => slabs.find(([max]) => price <= max)[1];

  function weightFee(r, kg) {
    if (kg <= 0.5) return r[0];
    if (kg <= 1) return r[1];
    if (kg <= 2) return r[2];
    const whole = Math.ceil(kg);
    return r[2] + 34 * Math.min(whole - 2, 3) + 18 * Math.max(whole - 5, 0);
  }
  // FBA pick & pack: ₹17 up to 1 kg, +₹5/kg up to 5 kg, +₹2 per extra 5 kg.
  const pickPack = kg => 17 + 5 * Math.min(Math.max(Math.ceil(kg) - 1, 0), 4) + 2 * Math.ceil(Math.max(kg - 5, 0) / 5);

  // Billed on the higher of actual and volumetric weight (L×W×H cm ÷ 5000).
  function chargeable({ l, w, h, kg }) {
    const vol = l && w && h ? (l * w * h) / 5000 : 0;
    return { kg: Math.max(kg || 0, vol), vol, heavy: (kg || 0) > 22.5 || Math.max(l || 0, w || 0, h || 0) > 183 };
  }

  const detect = texts => {
    for (const t of texts.filter(Boolean))
      for (const [name, re] of CATEGORIES) if (re?.test(t)) return { name, from: t };
    return { name: OTHER, from: null };
  };

  // Starting values for a product: listing data, with your saved overrides on top.
  function inputsFor(d, saved = {}) {
    const pkg = d?.pkg || {};
    const detected = detect([...(d?.category || [])].reverse().concat((d?.bsr || []).map(b => b.category).reverse(), d?.title));
    return {
      detected, pkg,
      cat: saved.cat ?? detected.name,
      l: saved.l ?? pkg.l, w: saved.w ?? pkg.w, h: saved.h ?? pkg.h,
      kg: saved.kg ?? (pkg.kg && Math.round(pkg.kg * 100) / 100),
    };
  }

  // Plain-number profit math shared by the Profit tab and the opportunity score.
  // GST on Amazon's fees is claimable input credit when you're registered (sale GST > 0).
  function profit({ price: p, cost: c = 0, referralPct, closingFee, shipFee = 0, courier = 0, feeGstPct = 18, saleGstPct = 18 }) {
    const referral = (p * referralPct) / 100;
    const feesEx = referral + closingFee + shipFee;
    const feeGst = (feesEx * feeGstPct) / 100;
    const amazon = feesEx + feeGst;
    const registered = saleGstPct > 0;
    const gst = registered ? p - p / (1 + saleGstPct / 100) - feeGst : 0;
    return { referral, feesEx, feeGst, amazon, payout: p - amazon, gst, feeCost: registered ? feesEx : amazon, courier,
             profit: p - amazon - gst - c - courier };
  }
  ARE.profit = profit;

  // Full calculation for a stored product (score, search cards). fees = global Profit-tab choices.
  ARE.profitFor = ({ price, cost, details, saved = {}, fees }) => {
    if (!location.hostname.endsWith(".in"))
      return profit({ price, cost, ...fees });
    const i = inputsFor(details, saved);
    const self = fees.channel === "selfShip";
    const kg = chargeable(i).kg;
    return profit({
      price, cost,
      referralPct: saved.referralPct ?? slab((CATEGORIES.find(c => c[0] === i.cat) || CATEGORIES.at(-1))[2], price),
      closingFee: saved.closingFee ?? slab(CLOSING[fees.channel] || CLOSING.easyShip, price),
      shipFee: self ? 0 : saved.shipFee ?? ARE.feesIN.shipping(fees.channel, fees.step, kg),
      courier: self ? saved.courier || 0 : 0,
      feeGstPct: fees.feeGstPct, saleGstPct: fees.saleGstPct,
    });
  };

  ARE.feesIN = {
    CATEGORIES: CATEGORIES.map(c => c[0]),
    CHANNELS,
    STEPS,
    OTHER,
    detect, // texts: most specific first (breadcrumb leaf → root, then BSR, then title)
    inputsFor,
    referralPct: (name, price) => slab((CATEGORIES.find(c => c[0] === name) || CATEGORIES.at(-1))[2], price),
    closing: (channel, price) => slab(CLOSING[channel] || CLOSING.easyShip, price),
    // Fee Amazon charges to deliver; Self Ship pays its own courier, so 0 here.
    shipping(channel, step, kg) {
      if (channel === "selfShip" || !kg) return 0;
      const fee = weightFee(WEIGHT[channel === "fba" ? "fba" : "easyShip"][step] || WEIGHT.easyShip.standard, kg);
      return channel === "fba" ? fee + pickPack(kg) : fee;
    },
    chargeable,
  };
})();
