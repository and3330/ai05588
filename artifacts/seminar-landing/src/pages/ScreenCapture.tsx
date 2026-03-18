import { useEffect, useRef, useState } from "react";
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
import html2canvas from "html2canvas";

export default function ScreenCapture() {
  const captureRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState("載入中...");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setStatus("頁面已載入，點擊按鈕開始截圖");
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  const doCapture = async () => {
    if (!captureRef.current || capturing) return;
    setCapturing(true);
    setStatus("正在生成長圖，請稍候...");

    try {
      const canvas = await html2canvas(captureRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        width: 390,
        windowWidth: 390,
        logging: false,
      });

      const url = canvas.toDataURL("image/png");
      setImageUrl(url);
      setStatus("截圖完成！點擊下方圖片可長按儲存，或點擊下載按鈕。");
    } catch (err) {
      setStatus("截圖失敗：" + String(err));
    } finally {
      setCapturing(false);
    }
  };

  const downloadImage = () => {
    if (!imageUrl) return;
    const link = document.createElement("a");
    link.download = "nocoding-ai-mobile.png";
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
        <span style={{ fontSize: "14px" }}>{status}</span>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            onClick={doCapture}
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
        style={{ width: "390px", margin: "0 auto", paddingTop: "0" }}
        className="min-h-screen bg-background text-foreground"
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
          <button
            onClick={() => setImageUrl(null)}
            style={{
              position: "fixed",
              top: "10px",
              right: "10px",
              zIndex: 10001,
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
          <button
            onClick={downloadImage}
            style={{
              position: "fixed",
              top: "10px",
              left: "10px",
              zIndex: 10001,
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
