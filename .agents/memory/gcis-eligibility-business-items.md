---
name: GCIS eligibility via 營業項目 (web66 unreachable)
description: How the 台灣企業轉型輔助 申辦資格 is judged in-app because web66 is unreachable server-side.
---

# 申辦資格 (AI 產業競爭力輔導) self-built judgment

web66 (`web66.moea.gov.tw/web/QA`, `command=checkP30Taxno`) is **unreachable from this
environment server-side** — GET/POST fail and the live api-server gets 502; only the
end user's own browser can reach it. So the official-proxy approach is infeasible.

**Decision (方式二):** judge eligibility in-app from GCIS open data.
- Basic company data: dataset `5F64D864-61CB-4D0D-8AD9-492047CC1EA6`.
- 營業項目 (所營事業) codes: dataset `236EE382-4942-41A9-BD03-CA0709025E7C`, field
  `Cmp_Business[]` with `Business_Item` (code) + `Business_Item_Desc`.
- Classify by the **first letter (大類)** of the 公司行號營業項目代碼: `C` => 製造業;
  `F/G/H/I/J` => 服務業. Eligible if any item matches.

**Why:** the user accepted a non-official heuristic; GCIS basic data alone has no
industry field, so the second dataset is required for any classification.

**How to apply:** `determinable` must come from whether usable 營業項目 were actually
retrieved — a missing row, empty `Cmp_Business`, or fetch error all mean 無法判定, never
a false 不符合 (that false-negative was caught in review). The 營業項目 fetch is
supplementary: if it fails, still return the basic company data with 無法判定.
