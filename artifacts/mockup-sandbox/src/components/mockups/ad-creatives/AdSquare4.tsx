import bgImg from "@/assets/ad-square-crossroads.png";

export const AdSquare4 = () => {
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
            background: 'linear-gradient(180deg, rgba(0,0,20,0.7) 0%, rgba(0,0,20,0.2) 40%, rgba(0,0,20,0.3) 60%, rgba(0,0,20,0.92) 100%)',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 60,
            left: 50,
            right: 50,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: 58,
              fontWeight: 900,
              color: '#fff',
              lineHeight: 1.3,
              textShadow: '0 2px 30px rgba(0,0,0,0.8)',
            }}
          >
            AI 時代
            <br />
            <span style={{ color: '#facc15' }}>你準備好了嗎？</span>
          </div>
          <div
            style={{
              fontSize: 26,
              color: 'rgba(255,255,255,0.7)',
              marginTop: 16,
              lineHeight: 1.6,
            }}
          >
            90% 的人還在觀望
            <br />
            10% 的人已經開始行動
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
              background: 'rgba(124,58,237,0.2)',
              backdropFilter: 'blur(10px)',
              borderRadius: 16,
              padding: '30px 40px',
              border: '1px solid rgba(124,58,237,0.4)',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontSize: 30,
                color: '#fff',
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              現在學 AI = 未來的競爭力
            </div>
            <div
              style={{
                fontSize: 22,
                color: 'rgba(255,255,255,0.7)',
                marginBottom: 20,
              }}
            >
              用 AI 打造自動賺錢系統，不用寫程式
            </div>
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
      </div>
    </>
  );
};

export default AdSquare4;
