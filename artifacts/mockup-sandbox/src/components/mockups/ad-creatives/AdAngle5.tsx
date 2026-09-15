import React from 'react';

export function AdAngle5() {
  return (
    <div
      style={{
        width: '100vw',
        height: '100vw', // keep it square if it's placed in a square iframe. Or 100vh if iframe is square.
        maxHeight: '100vh',
        backgroundColor: '#fafafa',
        overflow: 'hidden',
        position: 'relative',
        fontFamily: "'Noto Sans TC', sans-serif",
        color: '#1a1a2e',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        boxSizing: 'border-box',
      }}
    >
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap');
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
        `}
      </style>

      {/* Top Urgent Accent Stripe */}
      <div
        style={{
          width: '100vw',
          height: '2vw',
          backgroundColor: '#f97316',
          position: 'absolute',
          top: 0,
          left: 0,
        }}
      />

      {/* Main Content Area */}
      <div
        style={{
          padding: '12vw 8vw 8vw 8vw',
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          justifyContent: 'center',
          gap: '6vw',
        }}
      >
        {/* Warning Badge */}
        <div
          style={{
            backgroundColor: 'rgba(249, 115, 22, 0.15)',
            color: '#f97316',
            padding: '1.5vw 4vw',
            borderRadius: '1vw',
            fontWeight: 700,
            fontSize: '4vw',
            display: 'flex',
            alignItems: 'center',
            gap: '2vw',
            border: '0.4vw solid #f97316',
            boxShadow: '0 1vw 2vw rgba(249, 115, 22, 0.1)',
          }}
        >
          <span>⚠️</span>
          <span>警告</span>
        </div>

        {/* Headline */}
        <h1
          style={{
            fontWeight: 900,
            fontSize: '11vw',
            lineHeight: 1.2,
            letterSpacing: '-0.2vw',
            marginTop: '2vw',
          }}
        >
          學不會 AI，<br />
          <span style={{ color: '#f97316' }}>你就等著被淘汰</span>
        </h1>

        {/* Subline */}
        <p
          style={{
            fontWeight: 700,
            fontSize: '5vw',
            color: '#4a4a5a',
            borderLeft: '1vw solid #7c3aed',
            paddingLeft: '3vw',
            lineHeight: 1.4,
          }}
        >
          跟 ANDY 小安老師學 AI，<br />
          搶佔先機
        </p>

        {/* CTA Button */}
        <div
          style={{
            backgroundColor: '#7c3aed',
            color: '#ffffff',
            padding: '4vw 8vw',
            borderRadius: '2vw',
            fontWeight: 700,
            fontSize: '6vw',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: '4vw',
            boxShadow: '0 2vw 4vw rgba(124, 58, 237, 0.3)',
          }}
        >
          免費參加說明會 &rarr;
        </div>
      </div>

      {/* Bottom Course Info */}
      <div
        style={{
          padding: '4vw 8vw',
          borderTop: '0.4vw solid rgba(0,0,0,0.05)',
          backgroundColor: '#ffffff',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <p
          style={{
            fontWeight: 700,
            fontSize: '3.5vw',
            color: '#666',
            textAlign: 'center',
            letterSpacing: '0.1vw',
          }}
        >
          12 堂課 · 從零打造 AI 自動賺錢系統<br />
          <span style={{ color: '#7c3aed', fontWeight: 900, fontSize: '4vw', display: 'block', marginTop: '1vw' }}>
            AI大學|AI University
          </span>
        </p>
      </div>
    </div>
  );
}

export default AdAngle5;
