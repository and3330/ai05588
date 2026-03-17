import React from "react";

export const AdAngle2: React.FC = () => {
  return (
    <>
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap');
          body, html { margin: 0; padding: 0; overflow: hidden; font-family: 'Noto Sans TC', sans-serif; }
          * { box-sizing: border-box; }
        `}
      </style>
      <div 
        style={{ 
          width: 1080,
          height: 1080,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: '#1e1b4b',
          padding: 86,
          fontFamily: "'Noto Sans TC', sans-serif",
        }}
      >
        <div 
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: 648,
            height: 648,
            backgroundColor: '#7c3aed',
            borderRadius: '50%',
            transform: 'translate(216px, -216px)',
            opacity: 0.9,
            zIndex: 0,
          }}
        />
        <div 
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            width: 432,
            height: 432,
            backgroundColor: '#0ea5e9',
            borderRadius: '50%',
            transform: 'translate(-162px, 162px)',
            opacity: 0.2,
            zIndex: 0,
          }}
        />

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', zIndex: 10, marginTop: 20 }}>
          <h1 
            style={{ fontSize: 119, fontWeight: 900, color: 'white', lineHeight: 1.1, margin: 0 }}
          >
            30 分鐘，<br/>
            AI 幫你建好網站
          </h1>
          <p 
            style={{ fontSize: 59, fontWeight: 700, color: 'rgba(255,255,255,0.9)', marginTop: 30, backgroundColor: '#7c3aed', padding: '11px 32px', borderRadius: 11, margin: 0, marginTop: 30 }}
          >
            不用寫任何一行程式碼
          </p>
        </div>

        <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10, position: 'relative', margin: '50px 0' }}>
          <div 
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-start',
              width: 864,
              height: 540,
              backgroundColor: '#ffffff',
              border: '22px solid #0f172a',
              borderRadius: '32px 32px 0 0',
              borderBottom: 'none',
              overflow: 'hidden',
              boxShadow: '0 22px 54px rgba(0,0,0,0.5)',
            }}
          >
            <div 
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'flex-start', backgroundColor: '#0f172a', padding: '16px 27px', height: 54 }}
            >
              <div style={{ width: 16, height: 16, borderRadius: '50%', backgroundColor: '#64748b', marginRight: 11 }}></div>
              <div style={{ width: 16, height: 16, borderRadius: '50%', backgroundColor: '#64748b', marginRight: 11 }}></div>
              <div style={{ width: 16, height: 16, borderRadius: '50%', backgroundColor: '#64748b' }}></div>
            </div>
            
            <div style={{ flex: 1, width: '100%', display: 'flex', flexDirection: 'column', backgroundColor: '#f8fafc' }}>
              <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'white', borderBottom: '1px solid #e2e8f0', padding: '22px 32px' }}>
                <div style={{ width: 108, height: 22, backgroundColor: '#1e293b', borderRadius: 2 }}></div>
                <div style={{ display: 'flex', gap: 22 }}>
                  <div style={{ width: 54, height: 16, backgroundColor: '#e2e8f0', borderRadius: 2 }}></div>
                  <div style={{ width: 54, height: 16, backgroundColor: '#e2e8f0', borderRadius: 2 }}></div>
                  <div style={{ width: 54, height: 16, backgroundColor: '#e2e8f0', borderRadius: 2 }}></div>
                </div>
              </div>
              
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%', position: 'relative', padding: 32 }}>
                <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: '#eef2ff', borderRadius: 8, border: '2px solid #e2e8f0' }}>
                  <div style={{ width: 378, height: 43, backgroundColor: '#1e293b', borderRadius: 4, marginBottom: 22 }}></div>
                  <div style={{ width: 270, height: 16, backgroundColor: '#cbd5e1', borderRadius: 4, marginBottom: 11 }}></div>
                  <div style={{ width: 216, height: 16, backgroundColor: '#cbd5e1', borderRadius: 4, marginBottom: 43 }}></div>
                  <div style={{ width: 130, height: 43, backgroundColor: '#06b6d4', borderRadius: 4 }}></div>
                </div>
              </div>
            </div>
          </div>
          
          <div 
            style={{
              position: 'absolute',
              bottom: 0,
              width: 972,
              height: 22,
              backgroundColor: '#94a3b8',
              borderRadius: '0 0 16px 16px',
              borderBottom: '5px solid #64748b',
              transform: 'translateY(19px)',
              boxShadow: '0 22px 43px rgba(0,0,0,0.6)',
              zIndex: 20,
            }}
          >
            <div style={{ position: 'absolute', top: 0, left: '50%', width: 108, height: 5, backgroundColor: '#64748b', transform: 'translateX(-50%)', borderRadius: '0 0 5px 5px' }}></div>
          </div>
        </div>

        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', zIndex: 10, marginTop: 'auto' }}>
          <button 
            style={{ 
              width: '100%',
              backgroundColor: '#0ea5e9',
              fontSize: 65,
              padding: 49,
              borderRadius: 22,
              marginBottom: 30,
              letterSpacing: 2,
              fontWeight: 900,
              color: 'white',
              border: 'none',
              boxShadow: '0 10px 30px rgba(14,165,233,0.3)',
            }}
          >
            立即報名 →
          </button>
          
          <div 
            style={{ fontSize: 38, fontWeight: 700, color: 'rgba(255,255,255,0.6)', letterSpacing: 3 }}
          >
            Nocoding AI 大學
          </div>
        </div>
      </div>
    </>
  );
};

export default AdAngle2;
