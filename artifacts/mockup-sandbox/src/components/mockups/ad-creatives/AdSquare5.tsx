import bgImg from "@/assets/ad-square-transformation.png";

export const AdSquare5 = () => {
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
            height: '50%',
            background: 'linear-gradient(180deg, rgba(0,0,0,0.75) 0%, rgba(0,0,0,0.1) 100%)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '50%',
            background: 'linear-gradient(0deg, rgba(88,28,175,0.9) 0%, rgba(88,28,175,0.1) 100%)',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 40,
            left: 50,
            right: 50,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              marginBottom: 16,
            }}
          >
            <div
              style={{
                background: '#ef4444',
                borderRadius: 50,
                padding: '6px 24px',
                color: '#fff',
                fontSize: 24,
                fontWeight: 700,
              }}
            >
              BEFORE
            </div>
            <div style={{ color: '#fff', fontSize: 24, fontWeight: 700, textShadow: '0 2px 10px rgba(0,0,0,0.8)' }}>
              每天忙到崩潰，事情永遠做不完
            </div>
          </div>
        </div>

        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 10,
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '50%',
              width: 80,
              height: 80,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 40,
              boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
            }}
          >
            ↓
          </div>
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: 40,
            left: 50,
            right: 50,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              marginBottom: 20,
            }}
          >
            <div
              style={{
                background: '#22c55e',
                borderRadius: 50,
                padding: '6px 24px',
                color: '#fff',
                fontSize: 24,
                fontWeight: 700,
              }}
            >
              AFTER
            </div>
            <div style={{ color: '#fff', fontSize: 24, fontWeight: 700, textShadow: '0 2px 10px rgba(0,0,0,0.8)' }}>
              AI 幫你處理一切，輕鬆當老闆
            </div>
          </div>

          <div
            style={{
              fontSize: 48,
              fontWeight: 900,
              color: '#fff',
              lineHeight: 1.3,
              textShadow: '0 2px 20px rgba(0,0,0,0.6)',
              marginBottom: 20,
            }}
          >
            告別瞎忙
            <br />
            讓 <span style={{ color: '#facc15' }}>AI</span> 幫你工作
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
    </>
  );
};

export default AdSquare5;
