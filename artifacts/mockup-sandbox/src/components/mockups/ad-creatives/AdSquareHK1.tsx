import bgImg from "@/assets/ad-square-ai-entrepreneur.png";

export const AdSquareHK1 = () => {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap" rel="stylesheet" />

      <div
        style={{
          width: 1080,
          height: 1080,
          overflow: 'hidden',
          position: 'relative',
          fontFamily: "'Noto Sans TC', sans-serif",
          boxSizing: 'border-box',
        }}
      >
        <img
          src={bgImg}
          alt=""
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'linear-gradient(180deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.15) 40%, rgba(0,0,0,0.92) 72%, rgba(0,0,0,0.98) 100%)',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 50,
            left: 50,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              background: 'rgba(220,38,38,0.9)',
              borderRadius: 8,
              padding: '8px 20px',
              color: '#fff',
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: 2,
            }}
          >
            🇭🇰 香港站・免費說明會
          </div>
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: 50,
            left: 50,
            right: 50,
          }}
        >
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              color: '#fff',
              lineHeight: 1.3,
              textShadow: '0 2px 20px rgba(0,0,0,0.8)',
              marginBottom: 16,
            }}
          >
            用 AI 幫你
            <br />
            <span style={{ color: '#facc15' }}>自動搵錢</span>
          </div>
          <div
            style={{
              fontSize: 28,
              color: 'rgba(255,255,255,0.85)',
              lineHeight: 1.6,
              marginBottom: 30,
            }}
          >
            唔使識寫 Code，一個人就做到
            <br />
            全線上課程・台灣名師親自教學
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 20,
            }}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, #7c3aed, #3b82f6)',
                borderRadius: 12,
                padding: '16px 40px',
                color: '#fff',
                fontSize: 30,
                fontWeight: 700,
              }}
            >
              立即免費報名 →
            </div>
            <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 22 }}>
              ANDY 小安老師
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default AdSquareHK1;
