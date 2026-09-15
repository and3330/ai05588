import React from 'react';

export function AdAngle4() {
  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: '#1e1b4b', // Dark indigo
        fontFamily: "'Noto Sans TC', sans-serif",
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        color: '#ffffff',
        padding: '8vw',
        boxSizing: 'border-box',
      }}
    >
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap');
          
          * {
            box-sizing: border-box;
          }
        `}
      </style>

      {/* Decorative Background Elements */}
      {/* Top right large circle */}
      <div
        style={{
          position: 'absolute',
          top: '-15vw',
          right: '-10vw',
          width: '55vw',
          height: '55vw',
          backgroundColor: '#7c3aed', // Primary purple
          borderRadius: '50%',
          opacity: 0.9,
          zIndex: 1,
        }}
      />
      {/* Bottom left accent circle */}
      <div
        style={{
          position: 'absolute',
          bottom: '-20vw',
          left: '-10vw',
          width: '70vw',
          height: '70vw',
          backgroundColor: '#0ea5e9', // Accent cyan
          borderRadius: '50%',
          opacity: 0.15,
          zIndex: 1,
        }}
      />
      {/* Floating square */}
      <div
        style={{
          position: 'absolute',
          top: '35vw',
          right: '12vw',
          width: '12vw',
          height: '12vw',
          backgroundColor: '#0ea5e9',
          transform: 'rotate(20deg)',
          opacity: 0.8,
          zIndex: 1,
        }}
      />
      {/* Floating small circle */}
      <div
        style={{
          position: 'absolute',
          bottom: '25vw',
          right: '25vw',
          width: '4vw',
          height: '4vw',
          backgroundColor: '#7c3aed',
          borderRadius: '50%',
          zIndex: 1,
        }}
      />
      {/* Floating dots grid */}
      <div
        style={{
          position: 'absolute',
          top: '15vw',
          left: '8vw',
          width: '15vw',
          height: '15vw',
          backgroundImage: 'radial-gradient(circle, #ffffff 15%, transparent 15%)',
          backgroundSize: '3vw 3vw',
          opacity: 0.2,
          zIndex: 1,
        }}
      />

      {/* Main Content */}
      <div
        style={{
          zIndex: 10,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          width: '100%',
          flex: 1,
          justifyContent: 'center',
          gap: '4vw',
        }}
      >
        {/* Tag badge */}
        <div
          style={{
            backgroundColor: '#0ea5e9',
            padding: '1.5vw 4vw',
            borderRadius: '50vw',
            fontSize: '3.5vw',
            fontWeight: 700,
            letterSpacing: '0.2vw',
            textTransform: 'uppercase',
            display: 'inline-block',
            marginBottom: '2vw',
          }}
        >
          AI 時代來了
        </div>

        {/* Headline */}
        <h1
          style={{
            fontSize: '9vw',
            fontWeight: 900,
            lineHeight: 1.2,
            margin: 0,
            letterSpacing: '-0.1vw',
          }}
        >
          用 AI 打造你的<br />
          <span style={{ color: '#0ea5e9' }}>專業生態系</span>
        </h1>

        {/* Subline */}
        <p
          style={{
            fontSize: '5vw',
            fontWeight: 400,
            margin: '2vw 0 4vw 0',
            opacity: 0.9,
            lineHeight: 1.4,
            borderLeft: '1.5vw solid #7c3aed',
            paddingLeft: '3vw',
          }}
        >
          不需要團隊，<br />
          一人就能建立大平台
        </p>

        {/* CTA Button */}
        <div
          style={{
            backgroundColor: '#0ea5e9',
            color: '#ffffff',
            padding: '3vw 8vw',
            borderRadius: '2vw',
            fontSize: '5.5vw',
            fontWeight: 700,
            textAlign: 'center',
            display: 'inline-block',
          }}
        >
          免費報名說明會
        </div>
      </div>

      {/* Bottom Text */}
      <div
        style={{
          zIndex: 10,
          width: '100%',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          paddingTop: '4vw',
          borderTop: '0.3vw solid rgba(255, 255, 255, 0.1)',
        }}
      >
        <p
          style={{
            fontSize: '3.5vw',
            fontWeight: 400,
            margin: 0,
            opacity: 0.8,
            letterSpacing: '0.1vw',
            textAlign: 'center',
          }}
        >
          <span style={{ fontWeight: 700, color: '#ffffff' }}>ANDY 小安老師</span> 帶你從零開始 | <span style={{ color: '#7c3aed', fontWeight: 700 }}>AI大學|AI University</span>
        </p>
      </div>
    </div>
  );
}

export default AdAngle4;
