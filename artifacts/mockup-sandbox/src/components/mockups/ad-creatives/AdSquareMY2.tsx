import bgImg from "@/assets/ad-square-transformation.png";

export const AdSquareMY2 = () => {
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
            background: 'linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.1) 25%, rgba(0,0,0,0.1) 50%, rgba(0,0,0,0.85) 75%, rgba(0,0,0,0.98) 100%)',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 40,
            left: 50,
            right: 50,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              background: 'linear-gradient(135deg, #2563eb, #0ea5e9)',
              borderRadius: 50,
              padding: '10px 30px',
              color: '#fff',
              fontSize: 24,
              fontWeight: 700,
              marginBottom: 16,
            }}
          >
            🇲🇾 大馬華人專屬
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              color: '#fff',
              lineHeight: 1.3,
              textShadow: '0 2px 20px rgba(0,0,0,0.8)',
            }}
          >
            一台電腦
            <br />
            打造<span style={{ color: '#facc15' }}>自動收入</span>系統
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
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              marginBottom: 24,
            }}
          >
            {[
              { label: '不用寫程式', icon: '🚫💻' },
              { label: '不用請員工', icon: '🤖' },
              { label: '不限地區', icon: '🌍' },
              { label: '全線上教學', icon: '📱' },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  backdropFilter: 'blur(6px)',
                  borderRadius: 12,
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  border: '1px solid rgba(255,255,255,0.15)',
                }}
              >
                <span style={{ fontSize: 28 }}>{item.icon}</span>
                <span style={{ color: '#fff', fontSize: 22, fontWeight: 700 }}>{item.label}</span>
              </div>
            ))}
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
              台灣名師親授
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default AdSquareMY2;
