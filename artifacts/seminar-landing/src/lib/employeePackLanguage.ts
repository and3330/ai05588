/** The first Chinese preference decides the script; non-Chinese browsers keep Traditional. */
export function prefersSimplifiedChinese(languages: readonly string[]): boolean {
  const chinese = languages
    .map(language => language.toLowerCase().replace(/_/g, "-"))
    .find(language => language === "zh" || language.startsWith("zh-"));
  if (!chinese) return false;
  const parts = chinese.split("-");
  if (parts.includes("hant")) return false;
  if (parts.includes("hans")) return true;
  return parts.includes("cn") || parts.includes("sg") || parts.includes("my");
}
