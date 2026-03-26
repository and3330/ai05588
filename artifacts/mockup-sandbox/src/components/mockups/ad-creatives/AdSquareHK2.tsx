import bgImg from "@/assets/ad-square-system-overview.png";

export const AdSquareHK2 = () => {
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
            background: 'linear-gradient(180deg, rgba(10,5,30,0.85) 0%, rgba(10,5,30,0.2) 35%, rgba(10,5,30,0.2) 65%, rgba(10,5,30,0.9) 100%)',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 50,
            left: 50,
            right: 50,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              background: 'linear-gradient(135deg, #dc2626, #f97316)',
              borderRadius: 50,
              padding: '10px 30px',
              color: '#fff',
              fontSize: 24,
              fontWeight: 700,
              marginBottom: 20,
            }}
          >
            🇭🇰 香港學員招募中
          </div>
          <div
            style={{
              fontSize: 60,
              fontWeight: 900,
              color: '#fff',
              lineHeight: 1.3,
              textShadow: '0 2px 30px rgba(0,0,0,0.8)',
            }}
          >
            <span style={{ color: '#a78bfa' }}>6</span> 大 AI 系統
            <br />
            全線上學識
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
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: 12,
              marginBottom: 30,
            }}
          >
            {[
              { icon: '🌐', name: '形象網站' },
              { icon: '📧', name: '自動Email' },
              { icon: '💬', name: 'WhatsApp Bot' },
              { icon: '💳', name: '自動收款' },
              { icon: '🤖', name: 'AI 客服' },
              { icon: '📊', name: '數據分析' },
            ].map((item) => (
              <div
                key={item.name}
                style={{
                  background: 'rgba(255,255,255,0.1)',
                  backdropFilter: 'blur(6px)',
                  borderRadius: 12,
                  padding: '14px 10px',
                  textAlign: 'center',
                  border: '1px solid rgba(255,255,255,0.15)',
                }}
              >
                <div style={{ fontSize: 32, marginBottom: 4 }}>{item.icon}</div>
                <div style={{ color: '#fff', fontSize: 20, fontWeight: 700 }}>{item.name}</div>
              </div>
            ))}
          </div>
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                display: 'inline-block',
                background: 'linear-gradient(135deg, #7c3aed, #3b82f6)',
                borderRadius: 12,
                padding: '14px 50px',
                color: '#fff',
                fontSize: 28,
                fontWeight: 700,
              }}
            >
              免費報名說明會 →
            </div>
          </div>
          <div
            style={{
              textAlign: 'center',
              color: 'rgba(255,255,255,0.5)',
              fontSize: 20,
              marginTop: 12,
            }}
          >
            唔使識寫 Code・全線上教學・ANDY 小安老師 主講
          </div>
        </div>
      </div>
    </>
  );
};

export default AdSquareHK2;
