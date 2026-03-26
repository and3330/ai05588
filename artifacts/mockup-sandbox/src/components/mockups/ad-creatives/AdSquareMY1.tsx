import bgImg from "@/assets/ad-square-passive-income.png";

export const AdSquareMY1 = () => {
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
            background: 'linear-gradient(180deg, rgba(30,0,60,0.6) 0%, rgba(30,0,60,0.3) 30%, rgba(30,0,60,0.7) 70%, rgba(30,0,60,0.95) 100%)',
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
              background: 'rgba(37,99,235,0.9)',
              borderRadius: 8,
              padding: '8px 20px',
              color: '#fff',
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: 2,
            }}
          >
            🇲🇾 馬來西亞・免費說明會
          </div>
        </div>

        <div
          style={{
            position: 'absolute',
            top: 140,
            left: 0,
            right: 0,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: 64,
              fontWeight: 900,
              color: '#fff',
              lineHeight: 1.3,
              textShadow: '0 2px 30px rgba(0,0,0,0.8)',
            }}
          >
            在家就能創業
            <br />
            <span style={{ color: '#facc15' }}>不限地區</span>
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
              background: 'rgba(255,255,255,0.1)',
              backdropFilter: 'blur(10px)',
              borderRadius: 16,
              padding: '30px 40px',
              border: '1px solid rgba(255,255,255,0.2)',
            }}
          >
            <div
              style={{
                fontSize: 28,
                color: '#fff',
                fontWeight: 700,
                marginBottom: 12,
                textAlign: 'center',
              }}
            >
              AI 自動化系統 24 小時運轉
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-around',
                marginBottom: 20,
              }}
            >
              {['自動接單', '自動回覆', '自動收款'].map((t) => (
                <div
                  key={t}
                  style={{
                    color: '#e0e7ff',
                    fontSize: 24,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span style={{ color: '#34d399', fontSize: 28 }}>✓</span>
                  {t}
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
          </div>
          <div
            style={{
              textAlign: 'center',
              color: 'rgba(255,255,255,0.5)',
              fontSize: 20,
              marginTop: 12,
            }}
          >
            台灣名師 ANDY 小安老師・全線上教學
          </div>
        </div>
      </div>
    </>
  );
};

export default AdSquareMY1;
