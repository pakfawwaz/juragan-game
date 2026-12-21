# Juragan

A browser strategy game about building an Indonesian business group between 2000 and 2024: found a UD, CV or PT, open businesses in more than 500 regencies, set up teams and regional divisions, pay dividends through the RUPS, spin off units or whole divisions, merge companies, take your best PT public and play the IDX.

You can start in 2000, 2003, 2005, 2008, 2010, 2013, 2016 or 2020. Games starting before 2005 use monthly IHSG, BI rate, exchange-rate and minimum-wage history from 2000; stock prices before 2005 are back-filled from the index.

## Run locally

With Node:

```
npm start
```

Then open http://localhost:3000.

Without Node, on Windows:

```
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Then open http://localhost:8765.

## Deploy to Heroku

```
heroku create your-app-name
git push heroku main
```

`server.js` is a dependency-free static server for `index.html`, `css/` and `js/`.

## Family

You start with a fixed family: two parents, three siblings, five uncles and aunts on each side and about twenty cousins, on the **Family** tab. Relatives are cheap and usually loyal, but each can hold one full-time post in the group and sit on at most three boards of commissioners. Children grow up, civil servants (PNS) cannot take a business post until they retire at 58, the over-72s only serve as commissioners, and people die. Relatives in a full-time post get a little more skilled each year.

## Offshore companies

Set up a company in Hong Kong, Singapore, the British Virgin Islands or Bermuda. It holds money in US dollars, can own your Indonesian PTs (as PT PMA) and bill them management fees.

- Indonesia withholds 20% (PPh 26) on dividends and fees paid abroad, less under the Singapore treaty and the Hong Kong treaty (from 2013). From 2010 treaty rates need real substance abroad; a letterbox risks having them denied.
- Hong Kong and Singapore tax fee income; the BVI and Bermuda tax nothing.
- Declared companies fall under the CFC rule from 2009: profit kept abroad is taxed as a deemed dividend.
- An undeclared company escapes Indonesian tax until it is found. The odds rise with the Panama Papers (2016) and automatic exchange of bank data (2018). The 2016-17 tax amnesty offers a way out; whatever is still hidden after it is taxed at 30% plus a 200% penalty.

## Manufacturing

Besides konveksi, batik and mebel there are tofu and tempe makers, bakeries, printers, brick and tile works, shoe and bag makers (Usaha Kecil and up), plastics and packaging (Usaha Kecil and up) and electronics assembly (Usaha Menengah and up). Each has towns where it does best: electronics in Batam and the Bekasi, Karawang and Tangerang estates, shoes in Bandung and Sidoarjo, tofu in Sumedang and Kediri, roof tiles in Majalengka. Printers are busiest before elections, brick kilns slow in the rainy season, tofu makers suffer when soybean prices spike, and exporters gain when the rupiah weakens.

Shop and workshop sales grow with incomes, and the share of the margin that pays wages rises with the local minimum wage, so labour-heavy businesses no longer sink as wages climb.

## Supply chain

Each company has a Supply chain tab. For every good its shops, restaurants and factories buy (rice, beef, chillies, cigarettes, tobacco, cloves, leather, flour, paper and so on) you choose the supplier: the pasar induk at the day's price, a supply contract at the 12-month average plus a fee, or a company in your group that produces it. Buying from your own farm skips the middlemen: the buyer pays 8% under wholesale and the farm earns 12% more, up to what the farm actually harvests. The same tab shows each business's share of its local market (the regency for shops and food, the province for factories), and lets factories export part of their output, paid at the dollar price.

Kretek factories (Pabrik Rokok Kretek) buy tobacco and cloves and sell through warungs, so a tobacco farm, a kretek factory and a chain of warungs can feed each other.

## Banking

- **One licence per PT.** A PT holds one BPR licence. To open in another regency you either add a branch office (Kantor Kas, Kantor Cabang) to the existing BPR, which only works inside the province of its head office, or found a separate PT with its own BPR.
- **Payroll as a job.** Payroll & BPJS administration is a job from the first day. A team can handle it, or you outsource it to a payroll bureau, your own outsourcing firm, or a BPR or bank in your group. A group bank earns the fee and keeps the wages as deposits for a while; a BPR only reaches workers in the provinces where it has offices.
- **Converting to a Bank Umum.** A BPR with a year of results, in a Usaha Menengah or bigger with enough core capital (Rp 80 M before 2011, Rp 100 M to 2020, then Rp 1 T, 2 T and 3 T under POJK 12/2020), can convert into a commercial bank. Its branches become bank branches, and the bank can open branches anywhere. Dividends stop while capital is below the minimum.

## The stock exchange

- **IPO desk.** A regular PT with twelve months of accounts, Rp 5 M of net assets, a profit, two directors and two commissioners can file for an IPO. You pick the ticker, the share of the company to sell and the valuation; about three months later the market mood decides whether the book fills, how the first day goes, or whether the offer is called off.
- **Listed companies.** After listing the company carries a `Tbk` name and a market price driven by its earnings, growth, governance and the index. Your stake counts at market value. You can trade your own shares against the public float (after an eight-month lock-up), buy shares back, or place new shares with institutions. Listing costs a monthly fee, public shareholders expect a dividend, and a 40% float earns a lower income tax rate.
- **Public offerings.** Listings that happened in real life (Adaro 2008, Garuda 2011, GoTo 2022 and others) open for subscription three weeks before their date. Hot offers are oversubscribed and only partly allotted.
- **Trading.** 45 stocks plus the IHSG, sector filter and sorting, market and 30-day limit orders.

## Code layout

Plain scripts that share one global scope, loaded in this order by `index.html`:

| File | Contents |
|---|---|
| `js/core.js` | Formatting, game clock, random numbers |
| `js/data.js` | Inflation, BI rate, exchange rate, minimum wages, regencies |
| `js/market.js` | Trading calendar, stock data, price-path generator, quotes |
| `js/bonds.js` | Government bonds |
| `js/law.js` | Company law and tax rules by date |
| `js/business.js` | Business catalogue, monitoring, boards |
| `js/sim.js` | Game state, hourly and daily simulation, player actions |
| `js/ui.js` | Rendering, modals, event handlers, game loop |
| `js/corporate.js` | Spin-off, inbreng, merger, treasury desk, RUPS |
| `js/reports.js` | Financial reports and the regions screen |
| `js/org.js` | Company size, departments, outsourcing, hiring |
| `js/news.js` | Dated historical news |
| `js/exchange.js` | IPO, listed companies, public offerings, stock market screen |
| `js/family.js` | Family tree, relatives as candidates, Family tab |
| `js/offshore.js` | Offshore companies, tax treaties, CFC rules, tax amnesty |
| `js/banking.js` | BPR branches, conversion to a commercial bank, payroll banking |
| `js/supply.js` | Goods, suppliers, market share and exports |
| `js/boot.js` | Start-up |

Saves live in each player's browser (localStorage). Market and macro data are approximate reconstructions for play: stock prices are anchored on approximate year-end closes with simulated moves in between, and IPO offer prices and first-day moves are approximate too.
