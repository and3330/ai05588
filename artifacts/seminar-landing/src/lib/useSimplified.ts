import { useEffect } from "react";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "CODE", "PRE", "NOSCRIPT"]);
const HAS_HAN = /[\u3400-\u9fff\uf900-\ufaff]/;

/**
 * Runtime Traditional -> Simplified Chinese conversion of the rendered DOM.
 *
 * Mirrors the proven student-portal approach: walk text nodes, convert with
 * opencc-js, and re-apply on mutations (framer-motion / React re-renders). It
 * runs only while the component using it is mounted (e.g. the /malaysia page),
 * and disconnects on unmount so other Traditional routes are untouched.
 */
export function useSimplified(enabled: boolean = true, convertAttributes: boolean = false) {
  useEffect(() => {
    if (!enabled) return;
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
      if (convertAttributes && root instanceof Element) {
        root.querySelectorAll<HTMLElement>("[alt], [aria-label], [title], [placeholder]").forEach(element => {
          if (SKIP_TAGS.has(element.tagName) || element.isContentEditable) return;
          for (const attribute of ["alt", "aria-label", "title", "placeholder"]) {
            const original = element.getAttribute(attribute);
            if (!original || !HAS_HAN.test(original)) continue;
            const converted = converter!(original);
            if (converted !== original) element.setAttribute(attribute, converted);
          }
        });
      }
    };

    const startObserving = () => {
      observer?.observe(document.body, {
        childList: true, subtree: true, characterData: true,
        ...(convertAttributes ? { attributes: true, attributeFilter: ["alt", "aria-label", "title", "placeholder"] } : {}),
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
        if (convertAttributes) {
          document.title = converter(document.title);
          document.head.querySelectorAll<HTMLMetaElement>('meta[name="description"], meta[property="og:title"], meta[property="og:description"]').forEach(meta => {
            meta.content = converter!(meta.content);
          });
        }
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
      document.documentElement.lang = "zh-Hant";
    };
  }, [enabled, convertAttributes]);
}
