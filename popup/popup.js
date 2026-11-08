// Generic binding: any input with data-f (feature id) and data-k (setting key) is saved to storage.sync.
(async () => {
  const ids = Object.keys(ARE_DEFAULTS);
  const stored = await chrome.storage.sync.get(ids);
  const settings = Object.fromEntries(ids.map(id => [id, { ...ARE_DEFAULTS[id], ...stored[id] }]));

  document.querySelectorAll("[data-f]").forEach(el => {
    const { f, k } = el.dataset;
    const val = settings[f][k];
    if (el.type === "checkbox") el.checked = val;
    else if (el.type === "radio") el.checked = el.value === val;
    else el.value = val;

    el.addEventListener("change", () => {
      settings[f][k] = el.type === "checkbox" ? el.checked
        : el.type === "number" ? Number(el.value) : el.value;
      chrome.storage.sync.set({ [f]: settings[f] });
      setTimeout(showStats, 300);
    });
  });

  async function showStats() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const out = document.getElementById("stats");
    try {
      const s = await chrome.tabs.sendMessage(tab.id, "are:stats");
      out.textContent = `${s.bought || 0} highlighted · ${s.sales || 0} estimated · ${s.sponsored || 0} sponsored`;
    } catch {
      out.textContent = "Open an Amazon search page to use.";
    }
  }
  showStats();
})();
