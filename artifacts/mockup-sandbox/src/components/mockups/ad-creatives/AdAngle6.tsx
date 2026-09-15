import React from 'react';

export const AdAngle6: React.FC = () => {
  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: '#f5f3ff',
        overflow: 'hidden',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Noto Sans TC', sans-serif",
        color: '#1f2937',
        boxSizing: 'border-box',
      }}
    >
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap');
          
          .ecosystem-node {
            position: absolute;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 700;
            color: white;
            box-shadow: 0 0.5vw 1vw rgba(0,0,0,0.1);
            z-index: 10;
          }

          .connection-line {
            position: absolute;
            background-color: #cbd5e1;
            transform-origin: left center;
            z-index: 5;
          }
        `}
      </style>

      {/* Decorative Ecosystem Visual */}
      <div style={{ position: 'absolute', width: '100%', height: '100%', top: 0, left: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        {/* Lines */}
        <div className="connection-line" style={{ top: '22vh', left: '18vw', width: '25vw', height: '0.4vw', transform: 'rotate(25deg)' }} />
        <div className="connection-line" style={{ top: '34vh', left: '40vw', width: '35vw', height: '0.4vw', transform: 'rotate(-15deg)' }} />
        <div className="connection-line" style={{ top: '22vh', left: '18vw', width: '60vw', height: '0.4vw', transform: 'rotate(5deg)' }} />
        
        {/* Nodes */}
        <div className="ecosystem-node" style={{ top: '15vh', left: '10vw', width: '15vw', height: '15vw', backgroundColor: '#7c3aed', fontSize: '3vw' }}>
          <span style={{ margin: 'auto' }}>網站</span>
        </div>
        <div className="ecosystem-node" style={{ top: '30vh', left: '35vw', width: '12vw', height: '12vw', backgroundColor: '#0ea5e9', fontSize: '2.5vw' }}>
          <span style={{ margin: 'auto' }}>AI</span>
        </div>
        <div className="ecosystem-node" style={{ top: '20vh', left: '70vw', width: '14vw', height: '14vw', backgroundColor: '#7c3aed', fontSize: '2.8vw' }}>
          <span style={{ margin: 'auto' }}>金流</span>
        </div>
      </div>

      <div style={{ zIndex: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', width: '100%', padding: '5vw' }}>
        {/* Top Tag */}
        <div
          style={{
            backgroundColor: '#7c3aed',
            color: '#ffffff',
            padding: '1.5vw 4vw',
            borderRadius: '9999px',
            fontSize: '3.5vw',
            fontWeight: 700,
            marginBottom: '4vh',
            letterSpacing: '0.1vw',
            boxShadow: '0 1vw 2vw rgba(124, 58, 237, 0.2)',
          }}
        >
          一人公司時代
        </div>

        {/* Headline */}
        <h1
          style={{
            fontSize: '9vw',
            fontWeight: 900,
            lineHeight: 1.15,
            textAlign: 'center',
            marginBottom: '3vh',
            color: '#111827',
            letterSpacing: '-0.2vw',
          }}
        >
          在 AI 時代，<br />人人都是創業家
        </h1>

        {/* Subline */}
        <p
          style={{
            fontSize: '4.5vw',
            fontWeight: 700,
            color: '#4b5563',
            textAlign: 'center',
            marginBottom: '8vh',
            maxWidth: '80vw',
            lineHeight: 1.5,
          }}
        >
          <span style={{ color: '#0ea5e9' }}>ANDY 小安老師</span>教你用 AI<br/>建立自己的生態系
        </p>

        {/* CTA Button */}
        <div
          style={{
            backgroundColor: '#7c3aed',
            color: '#ffffff',
            padding: '3vw 8vw',
            borderRadius: '2vw',
            fontSize: '5vw',
            fontWeight: 900,
            boxShadow: '0 2vw 4vw rgba(124, 58, 237, 0.3)',
            marginBottom: '6vh',
            letterSpacing: '0.2vw',
          }}
        >
          立即報名 →
        </div>

        {/* Bottom text */}
        <div
          style={{
            fontSize: '3vw',
            fontWeight: 700,
            color: '#6b7280',
            textAlign: 'center',
            marginTop: 'auto',
          }}
        >
          AI大學|AI University | 零基礎・零代碼・零門檻
        </div>
      </div>
    </div>
  );
};

export default AdAngle6;
