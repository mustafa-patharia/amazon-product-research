<div align="center">

# 🔎 Amazon Research Helper

**Spot winning products on Amazon in seconds — right on the search page.**

Demand, revenue, competition, fees and profit, layered onto Amazon's own results. No account, no server, no tracking.

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)
![Version](https://img.shields.io/badge/version-1.0.0-success)
![Privacy](https://img.shields.io/badge/data-100%25%20local-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>

---

## ✨ Features

| | Feature | What you get |
|---|---|---|
| 🔥 | **Bought-in-past-month heatmap** | Cards are tinted white → red by Amazon's "bought in past month" number. Set the minimum and the "full red" level. |
| 💰 | **Sales & revenue estimate** | Monthly units and revenue per product. Uses the best source available: Amazon's own number → your local review-velocity history → lifetime ratings ÷ review rate ÷ listing age. |
| 🎯 | **Opportunity score (0–100)** | Rewards strong demand, few reviews to beat, few sellers and a beatable rating. Scaled by *your* margin once you save a cost. A loss after fees scores 0. |
| 🥊 | **Seller competition** | Seller count per listing, pulled from Amazon's offer panel. Click a card to see every seller, price, rating and ship-from. Optional auto-check for all cards. |
| 🚫 | **Sponsored results** | Show, dim or hide sponsored listings. |
| 🧰 | **Search toolbar** | Sort by opportunity score, revenue, bought/mo, fewest reviews or price. Filter by max sellers, price range, max reviews, min revenue. Live market summary of the page. |
| 🧾 | **Profit calculator** | Amazon.in fee model built in: referral fee by category, closing fee, weight handling, Easy Ship / FBA, GST. Enter your cost, see real profit and markup. |
| 📝 | **Listing inspector** | Product details and a returns badge ("Customers usually keep this item" / "Frequently returned"). |
| 📈 | **Price & rating history** | One snapshot per product per day (price, ratings, stars, bought, sellers) stored locally, which powers the review-velocity estimate. |

## 🌍 Supported marketplaces

`amazon.in` · `.com` · `.co.uk` · `.ca` · `.com.au` · `.de` · `.fr` · `.it` · `.es` · `.ae` · `.sa` · `.co.jp`

> The fee calculator is fully modelled for **Amazon.in**. Other marketplaces use flat fees you can set.

## 🚀 Install

1. Download the latest zip from [**Releases**](../../releases/latest) and unzip it.
2. Open `chrome://extensions` and switch on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.
4. Open any Amazon search page. The toolbar and chips appear on their own.

Works in Chrome, Edge, Brave and other Chromium browsers.

## 🧭 How to use

1. **Search** for a product idea on Amazon.
2. **Sort by Opportunity score**, and filter out crowded listings (max sellers, max reviews).
3. **Click a card** to open the panel:
   - **Sellers**: who you'd compete with.
   - **Profit**: enter your landed cost and get fees, profit and markup.
   - **Listing**: details, returns signal, estimate breakdown.
4. Tune thresholds from the **toolbar icon** popup.

## ⚙️ Settings

| Setting | Default | Meaning |
|---|---|---|
| Min bought | 100 | Lowest "bought" value to highlight |
| Full red at | 100,000 | Value that maps to full red |
| Review rate % | 2 | Share of buyers who leave a rating |
| Listing age (months) | 12 | Assumed age when Amazon shows no monthly number |
| Auto-check sellers | off | Fetch sellers for every card (more requests) |
| Sponsored | Hide | Show / Dim / Hide |

## 🔒 Privacy

Everything stays in your browser (`chrome.storage` and IndexedDB). The extension has only the `storage` and `unlimitedStorage` permissions, runs only on Amazon domains, and sends nothing to any third-party server.

## 🗂️ Project structure

```
manifest.json          MV3 manifest
popup/                 Settings popup
src/
  core.js              Feature registry, card helpers, history
  background.js        IndexedDB service worker
  toolbar.js           Sort, filters, market summary
  modal.js             Sellers / Profit / Listing panel
  fees.js              Amazon.in fee model
  details.js           Product-page parsing
  features/            bought, sales, sponsored, sellers, returns, score
```

Each feature registers itself with `ARE.register({ id, reset, apply })`, so adding a new one means adding one file and listing it in `manifest.json`.

## ⚠️ Disclaimer

Estimates are estimates. "Bought in past month" is a lower bound, and fee tables change. Verify with Amazon's current fee schedule before you commit money. Not affiliated with or endorsed by Amazon.

## 📄 License

[MIT](LICENSE) © Mustafa Patharia
