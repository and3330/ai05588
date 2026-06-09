import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";

export type Lang = "tw" | "cn";

const STORAGE_KEY = "student_portal_lang";

export function getStoredLang(): Lang {
  if (typeof window === "undefined") return "tw";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "tw" || saved === "cn") return saved;
  } catch {
    /* ignore */
  }
  return "tw";
}

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
}

const LangContext = createContext<LangContextValue | null>(null);

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "TEXTAREA",
  "INPUT",
  "CODE",
  "PRE",
  "NOSCRIPT",
]);

const HAS_HAN = /[\u3400-\u9fff\uf900-\ufaff]/;

function useChineseConversion(lang: Lang) {
  useEffect(() => {
    if (lang !== "cn") return;
    if (typeof window === "undefined") return;

    let converter: ((text: string) => string) | null = null;
    let observer: MutationObserver | null = null;
    let rafId: number | null = null;
    let cancelled = false;

    const convertTextNode = (node: Text) => {
      const parent = node.parentElement;
      if (parent && SKIP_TAGS.has(parent.tagName)) return;
      if (parent && parent.isContentEditable) return;
      const original = node.nodeValue;
      if (!original || !HAS_HAN.test(original)) return;
      const converted = converter!(original);
      if (converted !== original) node.nodeValue = converted;
    };

    const walk = (root: Node) => {
      const treeWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      let current = treeWalker.nextNode();
      while (current) {
        nodes.push(current as Text);
        current = treeWalker.nextNode();
      }
      nodes.forEach(convertTextNode);
    };

    const startObserving = () => {
      observer?.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    };

    const scheduleConvert = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (cancelled || !converter) return;
        observer?.disconnect();
        walk(document.body);
        startObserving();
      });
    };

    import("opencc-js")
      .then((mod) => {
        if (cancelled) return;
        const OpenCC = (mod as { default?: unknown }).default ?? mod;
        const ConverterFactory = (
          OpenCC as { Converter: (opts: { from: string; to: string }) => (text: string) => string }
        ).Converter;
        converter = ConverterFactory({ from: "tw", to: "cn" });
        document.documentElement.lang = "zh-CN";
        walk(document.body);
        observer = new MutationObserver(() => scheduleConvert());
        startObserving();
      })
      .catch(() => {
        /* conversion unavailable; leave text untouched */
      });

    return () => {
      cancelled = true;
      observer?.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [lang]);
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang] = useState<Lang>(() => getStoredLang());

  useChineseConversion(lang);

  const setLang = useCallback((next: Lang) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    // Reload so the source (Traditional) DOM renders fresh, then the
    // converter re-applies cleanly. This avoids fighting React's
    // reconciliation when switching back to Traditional.
    window.location.reload();
  }, []);

  return (
    <LangContext.Provider value={{ lang, setLang }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used within LangProvider");
  return ctx;
}
