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

const ads = [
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
];

function AdCard({
  id,
  label,
  Component,
}: {
  id: string;
  label: string;
  Component: React.ComponentType;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!ref.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(ref.current, {
        width: 1080,
        height: 1080,
        scale: 1,
        useCORS: true,
        backgroundColor: null,
      });
      const link = document.createElement("a");
      link.download = `${id}-${label}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (e) {
      console.error("Export failed:", e);
    }
    setDownloading(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
      <h3 style={{ fontSize: 18, fontWeight: 600, color: "#333" }}>{label}</h3>
      <div
        ref={ref}
        style={{
          width: 1080,
          height: 1080,
          overflow: "hidden",
          borderRadius: 8,
          boxShadow: "0 2px 12px rgba(0,0,0,0.1)",
          flexShrink: 0,
        }}
      >
        <Component />
      </div>
      <button
        onClick={handleDownload}
        disabled={downloading}
        style={{
          padding: "10px 32px",
          fontSize: 16,
          fontWeight: 600,
          color: "#fff",
          background: downloading ? "#aaa" : "#7c3aed",
          border: "none",
          borderRadius: 8,
          cursor: downloading ? "not-allowed" : "pointer",
        }}
      >
        {downloading ? "匯出中..." : "下載 PNG"}
      </button>
    </div>
  );
}

export default function ExportPage() {
  const allRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [downloadingAll, setDownloadingAll] = useState(false);

  const handleDownloadAll = async () => {
    setDownloadingAll(true);
    for (let i = 0; i < ads.length; i++) {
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
        link.download = `${ads[i].id}-${ads[i].label}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
        await new Promise((r) => setTimeout(r, 500));
      } catch (e) {
        console.error("Export failed for", ads[i].id, e);
      }
    }
    setDownloadingAll(false);
  };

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

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 60,
          alignItems: "center",
        }}
      >
        {ads.map((ad, i) => (
          <div key={ad.id}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
              <h3 style={{ fontSize: 18, fontWeight: 600, color: "#333" }}>{ad.label}</h3>
              <div
                ref={(el) => { allRefs.current[i] = el; }}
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
                  const el = allRefs.current[i];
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
                  background: "#7c3aed",
                  border: "none",
                  borderRadius: 8,
                  cursor: "pointer",
                }}
              >
                下載 PNG
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
