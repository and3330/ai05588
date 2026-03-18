import { useRef, useState } from "react";
import { Navbar } from "../components/Navbar";
import { HeroSection } from "../components/HeroSection";
import { TargetAudienceSection } from "../components/TargetAudienceSection";
import { PainPointsSection } from "../components/PainPointsSection";
import { AILevelsSection } from "../components/AILevelsSection";
import { CoursePreviewSection } from "../components/CoursePreviewSection";
import { ToolsSection } from "../components/ToolsSection";
import { CurriculumSection } from "../components/CurriculumSection";
import { SavingsSection } from "../components/SavingsSection";
import { InstructorSection } from "../components/InstructorSection";
import { PortfolioSection } from "../components/PortfolioSection";
import { TestimonialsSection } from "../components/TestimonialsSection";
import { TakeawaysSection } from "../components/TakeawaysSection";
import { HowToStartSection } from "../components/HowToStartSection";
import { RegisterSection } from "../components/RegisterSection";
import { FAQSection } from "../components/FAQSection";
import { Footer } from "../components/Footer";
import { domToPng } from "modern-screenshot";

const CAPTURE_CSS = `
  .capture-active .capture-zone header[class*="fixed"] {
    position: relative !important;
  }
`;

export default function ScreenCapture() {
  const captureRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("頁面已載入，點擊按鈕開始截圖");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const doCapture = async (scale: number) => {
    if (!captureRef.current) throw new Error("No element");

    return await domToPng(captureRef.current, {
      scale,
      width: 390,
      backgroundColor: "#f8f9fc",
      quality: 1,
      style: {
        width: "390px",
      },
      fetchOptions: {
        mode: "cors" as RequestMode,
      },
      onCloneNode: (cloned: Node) => {
        const el = cloned as HTMLElement;
        if (el.querySelectorAll) {
          el.querySelectorAll('link[href*="fonts.googleapis"]').forEach(link => link.remove());
        }
        return cloned;
      },
      filter: (node: Element | null) => {
        if (!node) return true;
        const el = node as HTMLElement;
        if (el.tagName === "IFRAME") return false;
        if (el.tagName === "LINK" && (el as HTMLLinkElement).href?.includes("fonts.googleapis")) return false;
        if (el.classList?.contains("ewebinar-widget")) return false;
        return true;
      },
    });
  };

  const handleCapture = async () => {
    if (!captureRef.current || capturing) return;
    setCapturing(true);
    setStatus("正在生成高清長圖，請稍候（約 15-60 秒）...");

    const style = document.createElement("style");
    style.textContent = CAPTURE_CSS;
    document.head.appendChild(style);
    document.body.classList.add("capture-active");

    await new Promise(r => setTimeout(r, 200));

    try {
      const dataUrl = await doCapture(4);
      setImageUrl(dataUrl);
      setStatus("高清截圖完成（4x）！點擊下載按鈕儲存圖片。");
    } catch (err) {
      console.error("4x capture error:", err);

      try {
        setStatus("4x 失敗，嘗試 2x 解析度...");
        const dataUrl = await doCapture(2);
        setImageUrl(dataUrl);
        setStatus("截圖完成（2x）！點擊下載按鈕儲存圖片。");
      } catch (err2) {
        console.error("2x capture error:", err2);
        setStatus("截圖失敗：" + String(err2));
      }
    } finally {
      document.body.classList.remove("capture-active");
      document.head.removeChild(style);
      setCapturing(false);
    }
  };

  const downloadImage = () => {
    if (!imageUrl) return;
    const link = document.createElement("a");
    link.download = "nocoding-ai-mobile-hd.png";
    link.href = imageUrl;
    link.click();
  };

  return (
    <div>
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 9999,
          background: "#7c3aed",
          color: "white",
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: "14px", flex: 1 }}>{status}</span>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            onClick={handleCapture}
            disabled={capturing}
            style={{
              padding: "8px 20px",
              borderRadius: "8px",
              background: capturing ? "#a78bfa" : "white",
              color: "#7c3aed",
              fontWeight: "bold",
              border: "none",
              cursor: capturing ? "wait" : "pointer",
              fontSize: "14px",
            }}
          >
            {capturing ? "截圖中..." : "開始截圖"}
          </button>
          {imageUrl && (
            <button
              onClick={downloadImage}
              style={{
                padding: "8px 20px",
                borderRadius: "8px",
                background: "#10b981",
                color: "white",
                fontWeight: "bold",
                border: "none",
                cursor: "pointer",
                fontSize: "14px",
              }}
            >
              下載圖片
            </button>
          )}
        </div>
      </div>

      <div
        ref={captureRef}
        className="capture-zone bg-background text-foreground"
        style={{ width: "390px", margin: "60px auto 0", overflow: "hidden" }}
      >
        <Navbar />
        <main>
          <HeroSection />
          <TargetAudienceSection />
          <PainPointsSection />
          <AILevelsSection />
          <CoursePreviewSection />
          <ToolsSection />
          <SavingsSection />
          <InstructorSection />
          <PortfolioSection />
          <TestimonialsSection />
          <TakeawaysSection />
          <CurriculumSection />
          <RegisterSection />
          <HowToStartSection />
          <FAQSection />
        </main>
        <Footer />
      </div>

      {imageUrl && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 10000,
            background: "rgba(0,0,0,0.9)",
            overflow: "auto",
            padding: "60px 20px 20px",
          }}
        >
          <div style={{ position: "fixed", top: 10, right: 10, zIndex: 10001, display: "flex", gap: "8px" }}>
            <button
              onClick={downloadImage}
              style={{
                padding: "8px 16px",
                borderRadius: "8px",
                background: "#10b981",
                color: "white",
                fontWeight: "bold",
                border: "none",
                cursor: "pointer",
              }}
            >
              下載 PNG
            </button>
            <button
              onClick={() => setImageUrl(null)}
              style={{
                padding: "8px 16px",
                borderRadius: "8px",
                background: "#ef4444",
                color: "white",
                fontWeight: "bold",
                border: "none",
                cursor: "pointer",
              }}
            >
              關閉
            </button>
          </div>
          <img
            src={imageUrl}
            alt="手機版長圖"
            style={{ width: "100%", maxWidth: "390px", margin: "0 auto", display: "block" }}
          />
        </div>
      )}
    </div>
  );
}
