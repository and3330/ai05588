---
name: Student-portal 繁/簡 i18n via runtime OpenCC
description: How the student-portal supports Traditional/Simplified Chinese without translation files.
---

The student-portal (34 pages, all hardcoded Traditional Chinese) supports 繁體/簡體
**not** via a translation dictionary (seminar-landing's en/zh map approach does NOT
scale here) but via **runtime OpenCC conversion** of the rendered DOM.

Design (lib/i18n.tsx):
- LangProvider stores lang ("tw" default | "cn") in localStorage key
  `student_portal_lang`. Switching language calls `window.location.reload()` — a
  fresh Traditional render is then re-converted, which avoids fighting React
  reconciliation (mutated text nodes would otherwise revert on re-render).
- When lang === "cn": lazy `import("opencc-js")`, build
  `Converter({ from: "tw", to: "cn" })`, TreeWalker over document.body text nodes,
  plus a MutationObserver (childList + subtree + characterData only — NOT
  attributes, so framer-motion style updates don't trigger it). Observer is
  disconnected during our own writes and reconnected after, debounced via rAF.
- Skips SCRIPT/STYLE/TEXTAREA/INPUT/CODE/PRE/NOSCRIPT; only touches nodes
  matching a Han regex. Input values/placeholders are attributes, so user input
  is never converted (acceptable).

**Why this approach:** source is Traditional and the only target is Simplified, so
conversion is deterministic and char-level — far cheaper than translating every
string, and it also converts API-sourced content (course names, forum posts).

**Tradeoff:** `from:"tw",to:"cn"` is character-level, so Taiwan vocabulary stays
char-mapped (軟體→软体, not the mainland 软件). Switch to `from:"twp"` for phrase
conversion if true mainland vocabulary is ever required.

**Toggle:** 繁體/简体 segmented control in sidebar-layout.tsx (needs LangProvider
wrapping the app in App.tsx). It lives behind login; the login page itself has no
toggle but still honors a persisted "cn" preference.
