import React from 'react';

export const AdAngle1 = () => {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap" rel="stylesheet" />
      
      <div 
        className="w-full h-screen overflow-hidden relative flex flex-col justify-between bg-white"
        style={{ 
          fontFamily: "'Noto Sans TC', sans-serif",
          boxSizing: 'border-box'
        }}
      >
        {/* Decorative Background Elements - Clean color blocking */}
        <div 
          className="absolute top-0 right-0 w-full"
          style={{ 
            height: '45vw',
            backgroundColor: '#f8fafc',
            borderBottomLeftRadius: '20vw',
            zIndex: 0
          }}
        />
        
        <div 
          className="absolute"
          style={{ 
            backgroundColor: '#0ea5e9',
            width: '15vw', 
            height: '15vw',
            top: '8vw',
            right: '8vw',
            borderRadius: '4vw',
            transform: 'rotate(15deg)',
            zIndex: 1
          }}
        />

        <div 
          className="absolute"
          style={{ 
            backgroundColor: '#7c3aed',
            width: '8vw', 
            height: '8vw',
            top: '25vw',
            right: '25vw',
            borderRadius: '50%',
            zIndex: 1
          }}
        />

        {/* Top/Main Content */}
        <div className="z-10 flex flex-col" style={{ padding: '10vw 8vw 0 8vw' }}>
          
          {/* Headline */}
          <h1 
            className="font-black leading-tight tracking-tight"
            style={{ 
              color: '#111827',
              fontSize: '11vw',
              marginBottom: '6vw',
              position: 'relative'
            }}
          >
            還在花幾十萬<br />
            請人<span style={{ color: '#7c3aed' }}>做網站？</span>
            <div 
              style={{
                position: 'absolute',
                bottom: '1vw',
                right: '15vw',
                height: '3vw',
                width: '45vw',
                backgroundColor: '#0ea5e9',
                opacity: 0.2,
                zIndex: -1,
                transform: 'rotate(-2deg)'
              }}
            />
          </h1>

          {/* Subline */}
          <div style={{ display: 'inline-block', alignSelf: 'flex-start' }}>
            <h2 
              className="font-bold inline-block"
              style={{ 
                color: '#ffffff',
                backgroundColor: '#111827',
                fontSize: '6vw',
                padding: '2.5vw 5vw',
                borderRadius: '1vw',
                letterSpacing: '0.2vw'
              }}
            >
              AI 時代，30 分鐘自己搞定
            </h2>
          </div>
        </div>

        {/* Bottom CTA Area */}
        <div 
          className="z-10 flex flex-col items-center w-full"
          style={{ padding: '0 8vw 6vw 8vw' }}
        >
          {/* CTA Button */}
          <div 
            className="font-black uppercase flex items-center justify-center w-full shadow-xl"
            style={{ 
              backgroundColor: '#7c3aed',
              color: '#ffffff',
              fontSize: '6.5vw',
              padding: '5vw 0',
              borderRadius: '3vw',
              marginBottom: '5vw',
              letterSpacing: '0.2vw'
            }}
          >
            免費報名說明會
            <svg 
              style={{ width: '7vw', height: '7vw', marginLeft: '3vw' }} 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24" 
              xmlns="http://www.w3.org/2000/svg"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </div>

          {/* Brand/Footer */}
          <div 
            className="w-full flex justify-center items-center font-bold"
            style={{ 
              fontSize: '3.5vw',
              color: '#6b7280'
            }}
          >
            <span style={{ color: '#7c3aed' }}>Nocoding AI 大學</span>
            <span style={{ margin: '0 2vw', color: '#d1d5db' }}>|</span>
            <span>零基礎也能上手</span>
          </div>
        </div>

      </div>
    </>
  );
};

export default AdAngle1;
