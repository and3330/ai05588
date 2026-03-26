import bgImg from "@/assets/ad-square-crossroads.png";

export const AdSquareHK3 = () => {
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
            background: 'linear-gradient(180deg, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0.1) 40%, rgba(0,0,0,0.85) 70%, rgba(0,0,0,0.95) 100%)',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 50,
            right: 50,
          }}
        >
          <div
            style={{
              background: 'rgba(239,68,68,0.9)',
              borderRadius: 8,
              padding: '8px 20px',
              color: '#fff',
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            名額有限・即將截止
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
            AI 時代
            <br />
            你準備好未？
          </div>

          <div
            style={{
              display: 'flex',
              gap: 16,
              marginBottom: 24,
            }}
          >
            <div
              style={{
                flex: 1,
                background: 'rgba(239,68,68,0.15)',
                borderRadius: 12,
                padding: '16px 20px',
                border: '1px solid rgba(239,68,68,0.3)',
              }}
            >
              <div style={{ color: '#fca5a5', fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
                90% 嘅人
              </div>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 18 }}>
                仲喺度觀望
              </div>
            </div>
            <div
              style={{
                flex: 1,
                background: 'rgba(34,197,94,0.15)',
                borderRadius: 12,
                padding: '16px 20px',
                border: '1px solid rgba(34,197,94,0.3)',
              }}
            >
              <div style={{ color: '#86efac', fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
                10% 嘅人
              </div>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 18 }}>
                已經用 AI 搵緊錢
              </div>
            </div>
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
                fontSize: 28,
                fontWeight: 700,
              }}
            >
              免費報名說明會 →
            </div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 20 }}>
              全線上・不限地區
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default AdSquareHK3;
