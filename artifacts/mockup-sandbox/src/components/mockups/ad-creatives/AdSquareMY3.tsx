import bgImg from "@/assets/ad-square-crossroads.png";

export const AdSquareMY3 = () => {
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
            left: 50,
            right: 50,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              background: 'rgba(37,99,235,0.9)',
              borderRadius: 8,
              padding: '8px 20px',
              color: '#fff',
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            🇲🇾 免費線上說明會
          </div>
          <div
            style={{
              background: 'rgba(239,68,68,0.9)',
              borderRadius: 8,
              padding: '8px 16px',
              color: '#fff',
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            名額有限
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
              fontSize: 52,
              fontWeight: 900,
              color: '#fff',
              lineHeight: 1.3,
              textShadow: '0 2px 20px rgba(0,0,0,0.8)',
              marginBottom: 16,
            }}
          >
            不管你在
            <br />
            <span style={{ color: '#60a5fa' }}>吉隆坡</span>還是<span style={{ color: '#a78bfa' }}>檳城</span>
          </div>

          <div
            style={{
              fontSize: 36,
              fontWeight: 700,
              color: '#facc15',
              marginBottom: 24,
              textShadow: '0 2px 10px rgba(0,0,0,0.5)',
            }}
          >
            一台電腦就能開始！
          </div>

          <div
            style={{
              background: 'rgba(255,255,255,0.08)',
              backdropFilter: 'blur(8px)',
              borderRadius: 16,
              padding: '20px 30px',
              border: '1px solid rgba(255,255,255,0.15)',
              marginBottom: 24,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              {[
                { num: '17', text: '堂完整課程' },
                { num: '6', text: '大 AI 系統' },
                { num: '1V1', text: '顧問服務' },
              ].map((item) => (
                <div key={item.text} style={{ textAlign: 'center' }}>
                  <div style={{ color: '#a78bfa', fontSize: 36, fontWeight: 900 }}>{item.num}</div>
                  <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 18 }}>{item.text}</div>
                </div>
              ))}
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
              立即免費報名 →
            </div>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 20 }}>
              台灣 ANDY 老師親授
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default AdSquareMY3;
