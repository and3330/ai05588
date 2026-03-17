import React from 'react';

export const AdAngle1 = () => {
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
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#ffffff',
          fontFamily: "'Noto Sans TC', sans-serif",
          boxSizing: 'border-box'
        }}
      >
        <div 
          style={{ 
            position: 'absolute',
            top: 0,
            right: 0,
            width: '100%',
            height: 486,
            backgroundColor: '#f8fafc',
            borderBottomLeftRadius: 216,
            zIndex: 0
          }}
        />
        
        <div 
          style={{ 
            position: 'absolute',
            backgroundColor: '#0ea5e9',
            width: 162, 
            height: 162,
            top: 86,
            right: 86,
            borderRadius: 43,
            transform: 'rotate(15deg)',
            zIndex: 1
          }}
        />

        <div 
          style={{ 
            position: 'absolute',
            backgroundColor: '#7c3aed',
            width: 86, 
            height: 86,
            top: 270,
            right: 270,
            borderRadius: '50%',
            zIndex: 1
          }}
        />

        <div style={{ zIndex: 10, display: 'flex', flexDirection: 'column', padding: '108px 86px 0 86px' }}>
          <h1 
            style={{ 
              color: '#111827',
              fontSize: 119,
              marginBottom: 65,
              position: 'relative',
              fontWeight: 900,
              lineHeight: 1.1,
              letterSpacing: -2,
              margin: 0,
              marginBottom: 65,
            }}
          >
            還在花幾十萬<br />
            請人<span style={{ color: '#7c3aed' }}>做網站？</span>
            <div 
              style={{
                position: 'absolute',
                bottom: 11,
                right: 162,
                height: 32,
                width: 486,
                backgroundColor: '#0ea5e9',
                opacity: 0.2,
                zIndex: -1,
                transform: 'rotate(-2deg)'
              }}
            />
          </h1>

          <div style={{ display: 'inline-block', alignSelf: 'flex-start' }}>
            <h2 
              style={{ 
                color: '#ffffff',
                backgroundColor: '#111827',
                fontSize: 65,
                padding: '27px 54px',
                borderRadius: 11,
                letterSpacing: 2,
                fontWeight: 700,
                margin: 0,
              }}
            >
              AI 時代，30 分鐘自己搞定
            </h2>
          </div>
        </div>

        <div 
          style={{ zIndex: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', padding: '0 86px 65px 86px' }}
        >
          <div 
            style={{ 
              backgroundColor: '#7c3aed',
              color: '#ffffff',
              fontSize: 70,
              padding: '54px 0',
              borderRadius: 32,
              marginBottom: 54,
              letterSpacing: 2,
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              boxShadow: '0 10px 30px rgba(124,58,237,0.3)',
            }}
          >
            免費報名說明會
            <svg 
              style={{ width: 76, height: 76, marginLeft: 32 }} 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24" 
              xmlns="http://www.w3.org/2000/svg"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </div>

          <div 
            style={{ 
              fontSize: 38,
              color: '#6b7280',
              fontWeight: 700,
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              width: '100%',
            }}
          >
            <span style={{ color: '#7c3aed' }}>Nocoding AI 大學</span>
            <span style={{ margin: '0 22px', color: '#d1d5db' }}>|</span>
            <span>零基礎也能上手</span>
          </div>
        </div>

      </div>
    </>
  );
};

export default AdAngle1;
