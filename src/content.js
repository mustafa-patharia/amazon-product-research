// Boot: load settings, process cards, watch for new results and settings changes.
(async () => {
  await ARE.loadSettings();
  ARE.run(true);
  ARE.toolbar.init();

  // Only unprocessed cards are touched, so our own DOM edits don't cause loops.
  let timer;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => ARE.run(), 250);
  }).observe(document.body, { childList: true, subtree: true });

  // Feature settings (sync) or Profit-tab choices like fulfilment/GST (local) change the score.
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== "sync" && !(area === "local" && changes[ARE_PROFIT_KEY])) return;
    await ARE.loadSettings();
    ARE.run(true);
  });

  chrome.runtime.onMessage.addListener((msg, _, reply) => {
    if (msg === "are:stats") reply(ARE.getStats());
  });

  // Product page: the same insight card as search results, at the top of the buy box.
  // Features read this page's metrics from host.__are instead of parsing a search card.
  const asin = ARE.dpAsin;
  const slot = ["#desktop_buybox", "#buybox", "#rightCol"].map(s => document.querySelector(s)).find(Boolean);
  if (asin && slot) {
    const host = document.createElement("div");
    host.className = "are-dp-host";
    host.dataset.asin = asin;
    host.__are = ARE.parseDetails(document);
    slot.prepend(host);
    ARE.refresh(host);
    ARE.hydrate([host]);        // loads history (tracked rate) and records today's snapshot
    ARE.sellers.lookup(asin).catch(() => {});
  }
})();
