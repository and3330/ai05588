import React from 'react';

export function AdAngle3() {
  return (
    <div 
      className="min-h-screen w-full flex flex-col relative overflow-hidden font-sans"
      style={{ 
        backgroundColor: '#f5f3ff', // Light purple background
        fontFamily: "'Noto Sans TC', sans-serif",
      }}
    >
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap');
        `}
      </style>

      {/* Decorative Elements */}
      <div 
        className="absolute top-0 right-0 opacity-10"
        style={{ width: '40vw', height: '40vw', transform: 'translate(20%, -20%)' }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
          <polyline points="16 18 22 12 16 6"></polyline>
          <polyline points="8 6 2 12 8 18"></polyline>
        </svg>
      </div>
      
      <div 
        className="absolute bottom-0 left-0 opacity-10"
        style={{ width: '30vw', height: '30vw', transform: 'translate(-20%, 10%)' }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
          <rect x="3" y="11" width="18" height="10" rx="2"></rect>
          <circle cx="12" cy="5" r="2"></circle>
          <path d="M12 7v4"></path>
          <line x1="8" y1="16" x2="8" y2="16"></line>
          <line x1="16" y1="16" x2="16" y2="16"></line>
        </svg>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col justify-center items-start z-10" style={{ padding: '8vw' }}>
        
        {/* Top Badge / Tag */}
        <div 
          className="rounded-full inline-flex items-center justify-center font-bold"
          style={{ 
            backgroundColor: '#0ea5e9', // Accent cyan
            color: 'white',
            padding: '1vw 3vw',
            fontSize: '3.5vw',
            marginBottom: '4vw'
          }}
        >
          <span>零基礎友善</span>
        </div>

        {/* Headline */}
        <h1 
          className="font-black leading-tight tracking-tight text-gray-900"
          style={{ 
            fontSize: '11vw',
            marginBottom: '3vw'
          }}
        >
          不會寫程式？<br />
          <span style={{ color: '#7c3aed' }}>正好！</span>
        </h1>

        {/* Subline */}
        <p 
          className="font-bold text-gray-700"
          style={{ 
            fontSize: '6vw',
            marginBottom: '8vw',
            borderLeft: '1vw solid #0ea5e9',
            paddingLeft: '3vw',
            lineHeight: '1.4'
          }}
        >
          AI 替你寫扣、<br />
          除錯、部署
        </p>

        {/* CTA Button */}
        <button 
          className="font-bold rounded-xl shadow-lg transform transition-transform hover:scale-105 active:scale-95 flex items-center justify-center"
          style={{ 
            backgroundColor: '#7c3aed', 
            color: 'white',
            padding: '3.5vw 8vw',
            fontSize: '5.5vw',
          }}
        >
          免費參加說明會
          <svg className="ml-2" style={{ width: '6vw', height: '6vw', marginLeft: '2vw' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </button>
      </div>

      {/* Footer / Extra Text */}
      <div 
        className="w-full flex items-center justify-center font-bold z-10"
        style={{ 
          backgroundColor: '#ffffff',
          padding: '4vw',
          borderTop: '0.5vw solid #e5e7eb',
          fontSize: '3.5vw',
          color: '#4b5563'
        }}
      >
        <div className="flex items-center">
          <svg style={{ width: '4vw', height: '4vw', marginRight: '1.5vw', color: '#7c3aed' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          12 堂課 · 從零到自動賺錢系統 | Nocoding AI 大學
        </div>
      </div>
    </div>
  );
}

export default AdAngle3;