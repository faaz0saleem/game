# Market data

`BTC-daily.csv` holds one row per **UTC calendar day**: `date_utc,close_usd`.
A close becomes visible in the game only after its UTC day has ended
(`date_utc + 1 day, 00:00:00Z`). Story time runs in `America/New_York`.

The handoff kit was not present for the first build, so the file is seeded
with the five December 2010 closes named in the brief
(Dec 2 $0.2550, Dec 3 $0.2510, Dec 4 $0.2060, Dec 5 $0.1900, Dec 6 $0.2040).
Drop the full daily series in with the same two columns; the loader accepts
any number of rows and extra columns are ignored.

**Source and attribution:** Bitcoin historical prices from
[Maketo — bitcoin-historical-returns](https://github.com/Maketocom/bitcoin-historical-returns),
licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Stock prices, splits, dividends and verified market sessions are not loaded
yet. Share orders stay disabled until those files exist and pass the
`src/engine/stocks.ts` checks.
