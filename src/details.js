// Product page details: BSR, brand, category, weight, package size, rating, bought, price.
// Parsed from the live page when you're on that /dp/ page, otherwise fetched (≈2 MB, so on demand only).
(() => {
  const VERSION = 3; // bump when parse() gains fields, so older cached records are refetched
  const clean = el => el?.textContent.replace(/[\s‎‏]+/g, " ").trim() || "";
  const { num } = ARE;

  // "14 kg 700 g", "800 Grams", "2.5 Pounds" -> kg
  const KG = { kilogram: 1, kilograms: 1, kg: 1, gram: 1e-3, grams: 1e-3, g: 1e-3, pound: 0.4536, pounds: 0.4536, lb: 0.4536, lbs: 0.4536, ounce: 0.02835, ounces: 0.02835, oz: 0.02835 };
  function kg(text) {
    let total = 0;
    for (const m of String(text || "").matchAll(/([\d.,]+)\s*(kilograms?|kg|grams?|g|pounds?|lbs?|ounces?|oz)\b/gi))
      total += num(m[1]) * KG[m[2].toLowerCase()];
    return total || null;
  }
  // "44L x 21W x 40H Centimeters", "10 x 5 x 3 inches; 1.2 kg" -> cm
  const CM = { mm: 0.1, millimet: 0.1, met: 100, in: 2.54, '"': 2.54 };
  function dims(text) {
    const m = String(text || "").match(/([\d.]+)\s*[LWHD]?\s*[x×]\s*([\d.]+)\s*[LWHD]?\s*[x×]\s*([\d.]+)\s*[LWHD]?\s*(centimet|cm|millimet|mm|met|in|")?/i);
    if (!m) return null;
    const f = CM[(m[4] || "").toLowerCase()] || 1;
    const [l, w, h] = [m[1], m[2], m[3]].map(v => Math.round(parseFloat(v) * f * 10) / 10);
    return { l, w, h };
  }

  function parse(doc) {
    const rows = {};
    doc.querySelectorAll("tr").forEach(tr => {
      const th = tr.querySelector("th"), td = tr.querySelector("td");
      if (th && td) rows[clean(th)] = clean(td);
    });
    // Overview table above the bullets uses two <td>s ("Item Weight | 14 kg 700 g").
    doc.querySelectorAll("#productOverview_feature_div tr").forEach(tr => {
      const [k, v] = tr.querySelectorAll("td");
      if (k && v && !rows[clean(k)]) rows[clean(k)] = clean(v);
    });
    doc.querySelectorAll("#detailBullets_feature_div li").forEach(li => {
      const label = clean(li.querySelector(".a-text-bold")).replace(/\s*:.*$/, "");
      if (label) rows[label] = clean(li).replace(/^[^:]*:\s*/, "");
    });
    // First row whose label starts with one of the names (case-insensitive), as [label, value].
    const row = (...names) => {
      for (const n of names) {
        const k = Object.keys(rows).find(k => k.toLowerCase().startsWith(n));
        if (k && rows[k]) return [k, rows[k]];
      }
      return [];
    };

    // Package size is what Amazon bills shipping on; fall back to the item's own size/weight.
    const [pkgDimsKey, pkgDimsText] = row("package dimensions", "item package dimensions");
    const [itemDimsKey, itemDimsText] = row("product dimensions", "item dimensions");
    const [pkgKgKey, pkgKgText] = row("package weight", "item package weight");
    const [itemKgKey, itemKgText] = row("item weight", "weight");
    const pkgDims = dims(pkgDimsText), itemDims = dims(itemDimsText);
    const pkgKg = kg(pkgKgText) || kg(pkgDimsText), itemKg = kg(itemKgText) || kg(itemDimsText);
    const pkg = {
      ...(pkgDims || itemDims),
      kg: pkgKg || itemKg,
      dimsFrom: pkgDims ? pkgDimsKey : itemDims ? itemDimsKey : null,
      kgFrom: pkgKg ? pkgKgKey || pkgDimsKey : itemKg ? itemKgKey || itemDimsKey : null,
      isPackage: !!pkgDims && !!pkgKg,
    };

    // Returns badge in the buy box: "Customers usually keep this item" (low) / "Frequently returned item" (high).
    const badge = clean(doc.querySelector("#buyingOptionNostosBadge_feature_div, [id$='nostos_badge']"));
    const returns = /usually keep|fewer returns/i.test(badge) ? { level: "low", text: "Customers usually keep this item" }
      : /frequently returned|more returns|returned more/i.test(badge) ? { level: "high", text: "Frequently returned item" }
      : null;

    const bsr = [...(rows["Best Sellers Rank"] || "").matchAll(/#([\d,]+) in ([^(#]+)/g)]
      .map(m => ({ rank: num(m[1]), category: m[2].trim() }));
    const byline = clean(doc.querySelector("#bylineInfo"));
    const brand = rows["Brand Name"] || rows["Brand"] ||
      byline.replace(/^Visit the\s+|\s+Store$|^Brand:\s*/g, "") || null;
    const boughtText = clean(doc.querySelector("#social-proofing-faceout-title-tk_bought"));
    const boughtM = boughtText.match(/([\d.,]+)\s*([KM])?\+?\s*bought/i);
    const bought = boughtM ? num(boughtM[1]) * ({ K: 1e3, M: 1e6 }[boughtM[2]?.toUpperCase()] || 1) : null;
    const priceText = clean(doc.querySelector("#corePrice_feature_div .a-offscreen, .priceToPay .a-offscreen, #corePriceDisplay_desktop_feature_div .a-offscreen"));

    return {
      v: VERSION,
      title: clean(doc.querySelector("#productTitle")) || null,
      brand,
      bsr,
      category: [...doc.querySelectorAll("#wayfinding-breadcrumbs_feature_div li a")].map(clean).filter(Boolean),
      weight: itemKgText || pkgKgText || null,
      dimensions: itemDimsText || pkgDimsText || null,
      pkg,
      returns,
      ratings: num(clean(doc.querySelector("#acrCustomerReviewText"))),
      stars: num(doc.querySelector("#acrPopover")?.getAttribute("title")),
      bought,
      boughtText,
      price: num(priceText),
      priceText,
      t: Date.now(),
    };
  }
  ARE.parseDetails = parse;

  async function fetchDetails(asin) {
    if (asin === ARE.dpAsin) return parse(document);
    const res = await fetch(`${location.origin}/dp/${asin}`, { credentials: "include" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parse(new DOMParser().parseFromString(await res.text(), "text/html"));
  }

  ARE.details = async (asin, fresh = false) => {
    const d = await ARE.cached("details", asin, fetchDetails, fresh);
    return d?.v === VERSION || fresh ? d : ARE.cached("details", asin, fetchDetails, true);
  };
})();
