import { useRef, useState } from "react";
import html2canvas from "html2canvas";
import AdAngle1 from "./AdAngle1";
import AdAngle2 from "./AdAngle2";
import AdAngle3 from "./AdAngle3";
import AdAngle4 from "./AdAngle4";
import AdAngle5 from "./AdAngle5";
import AdAngle6 from "./AdAngle6";
import AdSquare1 from "./AdSquare1";
import AdSquare2 from "./AdSquare2";
import AdSquare3 from "./AdSquare3";
import AdSquare4 from "./AdSquare4";
import AdSquare5 from "./AdSquare5";
import AdSquareHK1 from "./AdSquareHK1";
import AdSquareHK2 from "./AdSquareHK2";
import AdSquareHK3 from "./AdSquareHK3";
import AdSquareMY1 from "./AdSquareMY1";
import AdSquareMY2 from "./AdSquareMY2";
import AdSquareMY3 from "./AdSquareMY3";

interface AdEntry {
  id: string;
  label: string;
  Component: React.ComponentType;
}

interface AdSection {
  title: string;
  color: string;
  ads: AdEntry[];
}

const sections: AdSection[] = [
  {
    title: "通用版（台灣）",
    color: "#7c3aed",
    ads: [
      { id: "sq1", label: "方形 1 — AI 創業家", Component: AdSquare1 },
      { id: "sq2", label: "方形 2 — 被動收入", Component: AdSquare2 },
      { id: "sq3", label: "方形 3 — 系統總覽", Component: AdSquare3 },
      { id: "sq4", label: "方形 4 — 抉擇", Component: AdSquare4 },
      { id: "sq5", label: "方形 5 — 前後對比", Component: AdSquare5 },
      { id: "ad1", label: "Angle 1 — 痛點", Component: AdAngle1 },
      { id: "ad2", label: "Angle 2 — 成果", Component: AdAngle2 },
      { id: "ad3", label: "Angle 3 — 身份", Component: AdAngle3 },
      { id: "ad4", label: "Angle 4 — AI 生態系", Component: AdAngle4 },
      { id: "ad5", label: "Angle 5 — 緊迫感", Component: AdAngle5 },
      { id: "ad6", label: "Angle 6 — 創業家", Component: AdAngle6 },
    ],
  },
  {
    title: "🇭🇰 香港版",
    color: "#dc2626",
    ads: [
      { id: "hk1", label: "香港 1 — 自動搵錢", Component: AdSquareHK1 },
      { id: "hk2", label: "香港 2 — 6大系統", Component: AdSquareHK2 },
      { id: "hk3", label: "香港 3 — 行動號召", Component: AdSquareHK3 },
    ],
  },
  {
    title: "🇲🇾 馬來西亞版",
    color: "#2563eb",
    ads: [
      { id: "my1", label: "馬來 1 — 在家創業", Component: AdSquareMY1 },
      { id: "my2", label: "馬來 2 — 自動收入", Component: AdSquareMY2 },
      { id: "my3", label: "馬來 3 — 不限地區", Component: AdSquareMY3 },
    ],
  },
];

const allAds = sections.flatMap((s) => s.ads);

export default function ExportPage() {
  const allRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [downloadingAll, setDownloadingAll] = useState(false);

  const handleDownloadAll = async () => {
    setDownloadingAll(true);
    for (let i = 0; i < allAds.length; i++) {
      const el = allRefs.current[i];
      if (!el) continue;
      try {
        const canvas = await html2canvas(el, {
          width: 1080,
          height: 1080,
          scale: 1,
          useCORS: true,
          backgroundColor: null,
        });
        const link = document.createElement("a");
        link.download = `${allAds[i].id}-${allAds[i].label}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
        await new Promise((r) => setTimeout(r, 500));
      } catch (e) {
        console.error("Export failed for", allAds[i].id, e);
      }
    }
    setDownloadingAll(false);
  };

  const adIndexMap = new Map<string, number>();
  allAds.forEach((ad, i) => adIndexMap.set(ad.id, i));

  return (
    <div style={{ padding: 40, background: "#f5f5f5", minHeight: "100vh" }}>
      <div style={{ textAlign: "center", marginBottom: 40 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: "#1a1a2e" }}>
          Meta 廣告素材匯出
        </h1>
        <p style={{ color: "#666", marginTop: 8 }}>
          所有廣告尺寸為 1080 x 1080 (1:1 方形)，適合 Meta 投放
        </p>
        <button
          onClick={handleDownloadAll}
          disabled={downloadingAll}
          style={{
            marginTop: 16,
            padding: "12px 40px",
            fontSize: 18,
            fontWeight: 700,
            color: "#fff",
            background: downloadingAll ? "#aaa" : "#7c3aed",
            border: "none",
            borderRadius: 10,
            cursor: downloadingAll ? "not-allowed" : "pointer",
          }}
        >
          {downloadingAll ? "匯出中..." : "一鍵下載全部"}
        </button>
      </div>

      {sections.map((section) => (
        <div key={section.title} style={{ marginBottom: 60 }}>
          <div
            style={{
              textAlign: "center",
              marginBottom: 30,
              padding: "16px 0",
              borderBottom: `3px solid ${section.color}`,
            }}
          >
            <h2 style={{ fontSize: 24, fontWeight: 700, color: section.color }}>
              {section.title}
            </h2>
            <p style={{ color: "#888", fontSize: 14, marginTop: 4 }}>
              {section.ads.length} 張素材
            </p>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 60,
              alignItems: "center",
            }}
          >
            {section.ads.map((ad) => {
              const idx = adIndexMap.get(ad.id)!;
              return (
                <div key={ad.id}>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                    <h3 style={{ fontSize: 18, fontWeight: 600, color: "#333" }}>{ad.label}</h3>
                    <div
                      ref={(el) => { allRefs.current[idx] = el; }}
                      style={{
                        width: 1080,
                        height: 1080,
                        overflow: "hidden",
                        borderRadius: 8,
                        boxShadow: "0 2px 12px rgba(0,0,0,0.1)",
                        flexShrink: 0,
                      }}
                    >
                      <ad.Component />
                    </div>
                    <button
                      onClick={async () => {
                        const el = allRefs.current[idx];
                        if (!el) return;
                        const canvas = await html2canvas(el, {
                          width: 1080,
                          height: 1080,
                          scale: 1,
                          useCORS: true,
                          backgroundColor: null,
                        });
                        const link = document.createElement("a");
                        link.download = `${ad.id}-${ad.label}.png`;
                        link.href = canvas.toDataURL("image/png");
                        link.click();
                      }}
                      style={{
                        padding: "10px 32px",
                        fontSize: 16,
                        fontWeight: 600,
                        color: "#fff",
                        background: section.color,
                        border: "none",
                        borderRadius: 8,
                        cursor: "pointer",
                      }}
                    >
                      下載 PNG
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
