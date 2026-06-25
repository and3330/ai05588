---
name: GCIS eligibility via 營業項目 (AI-judged; web66 unreachable)
description: How the 台灣企業轉型輔助 申辦資格 is judged in-app because web66 is unreachable/flaky server-side.
---

# 申辦資格 (AI 產業競爭力輔導) self-built judgment

web66 (`www.web66.com.tw/web/QA?command=checkP30Taxno`) is **flaky/unreliable from this
environment server-side** — intermittently HTTP 000 (connection fails ~2/3 of the time),
and when it does respond it returns a **full HTML page** (answer embedded in markup/JS,
e.g. `var vipback=Number(0);//1=已入會`, text 「查無符合項目分類查詢」), not JSON. Scraping
it is brittle (breaks on redesign) and unreliable. So an official server-side proxy is
infeasible; only the end user's own browser reaches it reliably.

**Decision:** judge eligibility in-app from GCIS open data + an LLM classifier.
- Basic company data: dataset `5F64D864-61CB-4D0D-8AD9-492047CC1EA6`.
- 營業項目 (所營事業) codes: dataset `236EE382-4942-41A9-BD03-CA0709025E7C`, field
  `Cmp_Business[]` with `Business_Item` (code) + `Business_Item_Desc`.
- **Classification is done by an LLM (ARK chat)**, NOT the old 大類 first-letter heuristic
  (C=製造業, F/G/H/I/J=服務業, which mis-binned many codes). The model gets the company name +
  營業項目 list and returns `{matched:[{code,category:服務業|製造業}]}`; we join `desc` back by
  code and keep only codes that actually exist in the GCIS list.

**Why:** the first-letter heuristic mis-binned many codes; the user asked for an AI judgment
of whether the company fits 服務業/製造業. web66's official check can't be wired server-side.

**GCIS empty-result quirk:** for a 統編 with no record, the GCIS OData API returns
**HTTP 200 with an EMPTY body** (not `[]`). Calling `resp.json()` on it throws and gets
mis-reported as a 502「政府查詢服務暫時無法使用」. Always read the body as text first and
treat empty/whitespace as `[]` (→ 404 查無此統一編號), so 查無 isn't shown as an outage.

**How to apply:**
- `determinable` is true ONLY when AI successfully classified from real 營業項目. Empty
  matched in a successful call = genuine 不符合. **Any** path with no usable data (missing
  row, empty `Cmp_Business`, AI/parse error, ARK_API_KEY missing) must return
  determinable=false → 無法判定, never a false 不符合 (that false-negative was caught in review).
- The eligibility `{determinable,eligible,categories,matchedItems}` shape is the api-server
  tax-lookup response contract. **As of the latest UX, enterprise-support.tsx NO LONGER calls
  it** — the in-app 統編 lookup + AI 研判 + company-info result card were removed from the page.
  The backend endpoint still exists (kept for possible reuse), but the page no longer renders
  any of it; do not assume a frontend `Eligibility`/`CompanyResult` interface still exists there.
- Current enterprise-support.tsx UX: a top card links users to web66 QA
  (`www.web66.com.tw/web/QA`) to self-check 資格 in their own browser, then the always-visible
  3-step flow (web66 商家登錄 服務業/製造業 MT links → smebiz 計畫 → LINE 小幫手). The web66 QA
  pre-check is intentional now (supersedes the older "no checkP30Taxno self-check step" note).
