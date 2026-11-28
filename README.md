<div align="center">

# 🔎 Amazon Research Helper

**Open-source Chrome extension to estimate demand, competition, and profit before starting your Amazon business.**

Get a fast directional read right on Amazon's search page — 100% local in your browser, no account or server needed.

<p align="center"><a href="#-install"><img src="https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white" alt="Manifest V3"></a> <a href="#-privacy"><img src="https://img.shields.io/badge/data-100%25%20local-brightgreen" alt="100% Local"></a> <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a> <a href="https://github.com/mustafa-patharia/amazon-product-research/stargazers"><img src="https://img.shields.io/github/stars/mustafa-patharia/amazon-product-research?style=social" alt="GitHub stars"></a> <a href="https://buymeachai.in/mustafapatharia"><img src="https://img.shields.io/badge/Buy%20me%20a%20chai-FF813F?logo=buymeacoffee&logoColor=white" alt="Buy me a chai"></a></p>

<img src="assets/preview-search.png" alt="Amazon Research Helper search page overlay showing sort and filter toolbar, market summary, demand heatmap, and opportunity score cards" width="100%">

</div>

---

## Why install this?

When you search Amazon, every card immediately shows whether a product is worth chasing — **without opening 20 tabs or pasting ASINs into paid tools**:

- **Opportunity Score (0–100):** Ranks demand, review count, seller competition, and rating gap — then scales by *your* actual margin once you save a landed cost.
- **Sort & Market Summary Bar:** Re-order results by Opportunity Score, Revenue, Bought/mo, or Fewest Reviews, and see the whole page's monthly market size and top-3 concentration at a glance.
- **Real Demand Tracking:** Uses Amazon's *"bought in past month"* badge first, and automatically builds daily rating-velocity history in IndexedDB to estimate sales even on listings without a badge.

---

## Click any card to inspect Profit & Competition

<table>
  <tr>
    <td width="50%" valign="top">
      <h3 align="center">Real Profit &amp; Margin Calculator</h3>
      <p align="center">
        <img src="assets/preview-profit.png" alt="Profit calculator tab showing Amazon.in fee breakdown, GST, margin, ROI, and stacked cost bar" width="100%">
      </p>
      <p>
        Enter your landed cost once — referral %, closing fee, volumetric/actual weight handling (Easy Ship / FBA / Self Ship), and GST are calculated automatically from listing dimensions. Saving a cost updates that product's <b>Opportunity Score</b> everywhere.
      </p>
    </td>
    <td width="50%" valign="top">
      <h3 align="center">Sellers, Buy Box &amp; Returns</h3>
      <p align="center">
        <img src="assets/preview-sellers.png" alt="Sellers tab showing Buy Box owner, FBA vs FBM offers, seller ratings, and price differences" width="100%">
      </p>
      <p>
        See every offer on the listing: who holds the <b>Buy Box</b>, FBA vs. seller-fulfilled split, seller ratings, and price gaps — plus Amazon's return-rate signal (<i>Low</i> vs. <i>High returns</i>) and BSR / price history in the <b>Listing</b> tab.
      </p>
    </td>
  </tr>
</table>

> **Also works on product pages:** Opening any `/dp/` listing injects the same insight card at the top of the Buy Box.

---

## 🚀 Install

1. Download and unzip the latest release from [**Releases**](../../releases/latest) *(or clone this repo)*.
2. Open `chrome://extensions` in Chrome, Brave, or Edge and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.
4. Search for anything on Amazon — the toolbar and insight cards appear automatically.

---

## ⚙️ Controls & Marketplaces

<table>
  <tr>
    <td width="300" valign="top">
      <img src="assets/preview-popup.png" alt="Extension popup settings" width="280">
    </td>
    <td valign="top">
      <p>Click the extension icon anytime to:</p>
      <ul>
        <li>Tune the <b>Bought/mo</b> heatmap range (green → red).</li>
        <li>Adjust assumed <b>Review rate %</b> and <b>Listing age</b> for fallback estimates.</li>
        <li>Toggle automatic background <b>Seller checks</b> on all cards.</li>
        <li><b>Hide</b>, <b>Dim</b>, or <b>Show</b> Sponsored results.</li>
      </ul>
      <p><b>Supported Marketplaces</b></p>
      <p>
        <code>amazon.in</code> · <code>.com</code> · <code>.co.uk</code> · <code>.ca</code> · <code>.com.au</code> · <code>.de</code> · <code>.fr</code> · <code>.it</code> · <code>.es</code> · <code>.ae</code> · <code>.sa</code> · <code>.co.jp</code>
      </p>
      <sub>The category/weight fee model is built for <b>Amazon.in</b>; other marketplaces use editable flat fees.</sub>
    </td>
  </tr>
</table>

---

## 🔒 Privacy

Everything stays in your browser (`chrome.storage` + local IndexedDB). The extension only requests `storage` and `unlimitedStorage`, runs only on Amazon domains, and sends zero data to external servers.

<details>
<summary><b>Default settings &amp; project architecture</b></summary>

<br>

**Default Settings**

| Setting | Default | Purpose |
|---|---|---|
| Min bought | `100` | Lowest monthly bought count to highlight |
| Full red at | `100,000` | Monthly bought count mapped to full red |
| Review rate % | `2` | Share of buyers assumed to leave a rating |
| Listing age (months) | `12` | Assumed age when no monthly badge or 7-day history exists |
| Auto-check sellers | `off` | Automatically fetch seller offers for every card |
| Sponsored | `Hide` | `Show` / `Dim` / `Hide` sponsored cards |

**Project Structure**

```text
manifest.json          MV3 manifest
popup/                 Toolbar popup settings UI
src/
  core.js              Feature registry, card runner, snapshots & cache
  background.js        IndexedDB service worker
  toolbar.js           Sort, filters & market summary bar
  modal.js             Sellers / Profit / Listing modal panel
  fees.js              Amazon.in referral, closing, weight & GST model
  details.js           Product-page BSR, dimensions & returns parser
  features/            bought, sales, sponsored, sellers, returns, score
```

Each feature registers via `ARE.register({ id, reset, apply })`, so adding a new overlay metric only requires adding one file under `src/features/` and listing it in `manifest.json`.

</details>

---

## ⭐ Support & Contributing

If this helped you size up a product idea, **give the repo a star** — it helps more sellers find it.  
Spot a broken layout, wrong fee slab, or have an idea? **Open an [issue](../../issues) or raise a [pull request](../../pulls)** and I'll look into it.

<p><a href="https://buymeachai.in/mustafapatharia"><img src="https://img.shields.io/badge/Buy%20me%20a%20chai-FF813F?style=for-the-badge&logo=buymeacoffee&logoColor=white" alt="Buy me a chai"></a></p>

---

<sub><b>Disclaimer:</b> This is an open-source estimation tool meant to give you a directional idea before investing in inventory. "Bought in past month" is a lower bound and Amazon fee schedules change — always confirm numbers in Seller Central. Not affiliated with Amazon. · <a href="LICENSE">MIT License</a> © Mustafa Patharia</sub>
