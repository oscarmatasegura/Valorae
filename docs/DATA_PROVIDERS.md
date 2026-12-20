# Data provider system

The `FinancialDataProvider` contract is the only data boundary used by services.
It returns normalized company profiles, periods, estimates, market history and
share counts. Vendor-specific field names, units and fiscal calendars belong in
their adapter, never in UI components.

## Mock provider

`MockFinancialDataProvider` is deterministic and requires no network or API key.
Its five companies and every derived estimate are labelled demonstration data.
This provider is selected when `FINANCIAL_DATA_PROVIDER=mock` or no external key
is configured.

## Massive + SEC provider

Set `FINANCIAL_DATA_PROVIDER=massive`, add `FINANCIAL_DATA_API_KEY`, and identify
the application with `SEC_USER_AGENT="FinScope your-email@example.com"`.
The adapter uses Massive for the US ticker directory, profiles and aggregate price
history. It uses the issuer CIK to retrieve official SEC Company Facts for reported
US-GAAP statements. This hybrid is necessary because Massive's free plan does not
include its financial-statement endpoints.

SEC flow facts can be year-to-date. The normalizer converts Q2 and Q3 cumulative
cash flow into standalone quarters and derives Q4 from the fiscal year less Q1-Q3.
Amounts are scaled to millions. Responses are cached in server memory for six hours;
the API key is only read by server-side code.

The current adapter deliberately returns no analyst estimates. A missing SEC fact
stays `null`; the UI shows the gap instead of substituting zero or demo data. The
dashboard and calculator presets remain explicit demonstrations so they do not
consume a large number of free-plan requests.

Any future concrete adapter must:

1. keep its API key server-side;
2. normalize units into millions and preserve reporting currency;
3. map the vendor fiscal-period identifier to explicit start/end dates;
4. return `null` for unavailable values;
5. attach source and update timestamps;
6. observe vendor rate limits and cache policy.

The application never scrapes websites.

## Manual imports

CSV templates live under `templates/`. The guided mapping and persistence flow
is scheduled for phase 4. Until it lands, templates document the normalized
column contract and can be transformed into provider fixtures without guessing
units or periods.
