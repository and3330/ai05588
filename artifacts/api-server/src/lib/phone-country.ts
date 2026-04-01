const PHONE_PREFIX_MAP: [string, string][] = [
  ["+886", "台灣"],
  ["+852", "香港"],
  ["+853", "澳門"],
  ["+86", "中國大陸"],
  ["+65", "新加坡"],
  ["+60", "馬來西亞"],
  ["+81", "日本"],
  ["+82", "韓國"],
  ["+1", "美國/加拿大"],
  ["+44", "英國"],
  ["+61", "澳洲"],
  ["+64", "紐西蘭"],
  ["+66", "泰國"],
  ["+84", "越南"],
  ["+62", "印尼"],
  ["+63", "菲律賓"],
  ["+91", "印度"],
  ["+49", "德國"],
  ["+33", "法國"],
  ["+39", "義大利"],
  ["+34", "西班牙"],
  ["+31", "荷蘭"],
  ["+46", "瑞典"],
  ["+41", "瑞士"],
  ["+55", "巴西"],
];

const sorted = [...PHONE_PREFIX_MAP].sort((a, b) => b[0].length - a[0].length);

export function detectCountryFromPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  if (!trimmed) return null;
  for (const [prefix, country] of sorted) {
    if (trimmed.startsWith(prefix)) return country;
  }
  return null;
}
