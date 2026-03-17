import React from 'react';

export function AdAngle3() {
  return (
    <div 
      style={{ 
        width: 1080,
        height: 1080,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: '#f5f3ff',
        fontFamily: "'Noto Sans TC', sans-serif",
      }}
    >
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap');
        `}
      </style>

      <div 
        style={{ position: 'absolute', top: 0, right: 0, opacity: 0.1, width: 432, height: 432, transform: 'translate(20%, -20%)' }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '100%', height: '100%' }}>
          <polyline points="16 18 22 12 16 6"></polyline>
          <polyline points="8 6 2 12 8 18"></polyline>
        </svg>
      </div>
      
      <div 
        style={{ position: 'absolute', bottom: 0, left: 0, opacity: 0.1, width: 324, height: 324, transform: 'translate(-20%, 10%)' }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '100%', height: '100%' }}>
          <rect x="3" y="11" width="18" height="10" rx="2"></rect>
          <circle cx="12" cy="5" r="2"></circle>
          <path d="M12 7v4"></path>
          <line x1="8" y1="16" x2="8" y2="16"></line>
          <line x1="16" y1="16" x2="16" y2="16"></line>
        </svg>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', zIndex: 10, padding: 86 }}>
        
        <div 
          style={{ 
            backgroundColor: '#0ea5e9',
            color: 'white',
            padding: '11px 32px',
            fontSize: 38,
            marginBottom: 43,
            fontWeight: 700,
            borderRadius: 999,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span>零基礎友善</span>
        </div>

        <h1 
          style={{ 
            fontSize: 119,
            marginBottom: 32,
            fontWeight: 900,
            lineHeight: 1.1,
            letterSpacing: -2,
            color: '#111827',
            margin: 0,
            marginBottom: 32,
          }}
        >
          不會寫程式？<br />
          <span style={{ color: '#7c3aed' }}>正好！</span>
        </h1>

        <p 
          style={{ 
            fontSize: 65,
            marginBottom: 86,
            borderLeft: '11px solid #0ea5e9',
            paddingLeft: 32,
            lineHeight: 1.4,
            fontWeight: 700,
            color: '#374151',
            margin: 0,
            marginBottom: 86,
          }}
        >
          AI 替你寫扣、<br />
          除錯、部署
        </p>

        <div 
          style={{ 
            backgroundColor: '#7c3aed', 
            color: 'white',
            padding: '38px 86px',
            fontSize: 59,
            fontWeight: 700,
            borderRadius: 16,
            boxShadow: '0 10px 30px rgba(124,58,237,0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontFamily: "'Noto Sans TC', 'Microsoft JhengHei', 'PingFang TC', sans-serif",
          }}
        >
          免費參加說明會
          <svg style={{ width: 65, height: 65, marginLeft: 22 }} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </div>
      </div>

      <div 
        style={{ 
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 700,
          zIndex: 10,
          backgroundColor: '#ffffff',
          padding: 43,
          borderTop: '5px solid #e5e7eb',
          fontSize: 38,
          color: '#4b5563'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <svg style={{ width: 43, height: 43, marginRight: 16, color: '#7c3aed' }} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          12 堂課 · 從零到自動賺錢系統 | Nocoding AI 大學
        </div>
      </div>
    </div>
  );
}

export default AdAngle3;
