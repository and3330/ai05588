import React from "react";

export const AdAngle2: React.FC = () => {
  return (
    <>
      <style>
        {`
          @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap');
          
          body, html {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
            overflow: hidden;
            font-family: 'Noto Sans TC', sans-serif;
            background-color: #1e1b4b;
          }
          
          * {
            box-sizing: border-box;
          }
        `}
      </style>
      <div 
        className="w-full min-h-screen flex flex-col items-center justify-between relative overflow-hidden"
        style={{ 
          backgroundColor: '#1e1b4b',
          padding: '8vw',
        }}
      >
        {/* Solid Color Blocks for clean tech look */}
        <div 
          className="absolute top-0 right-0 z-0"
          style={{
            width: '60vw',
            height: '60vw',
            backgroundColor: '#7c3aed',
            borderRadius: '50%',
            transform: 'translate(20vw, -20vw)',
            opacity: '0.9'
          }}
        />
        <div 
          className="absolute bottom-0 left-0 z-0"
          style={{
            width: '40vw',
            height: '40vw',
            backgroundColor: '#0ea5e9',
            borderRadius: '50%',
            transform: 'translate(-15vw, 15vw)',
            opacity: '0.2'
          }}
        />

        {/* Header Section */}
        <div className="w-full flex flex-col items-start z-10" style={{ marginTop: '2vh' }}>
          <h1 
            className="font-black text-white leading-tight"
            style={{ fontSize: '11vw' }}
          >
            30 分鐘，<br/>
            AI 幫你建好網站
          </h1>
          <p 
            className="font-bold text-white/90"
            style={{ fontSize: '5.5vw', marginTop: '3vh', backgroundColor: '#7c3aed', padding: '1vw 3vw', borderRadius: '1vw' }}
          >
            不用寫任何一行程式碼
          </p>
        </div>

        {/* Visual Element: Laptop Mockup */}
        <div className="w-full flex items-center justify-center z-10 relative" style={{ margin: '6vh 0' }}>
          {/* Laptop Screen */}
          <div 
            className="relative flex flex-col items-center justify-start"
            style={{
              width: '80vw',
              height: '50vw',
              backgroundColor: '#ffffff',
              border: '2vw solid #0f172a',
              borderRadius: '3vw 3vw 0 0',
              borderBottom: 'none',
              overflow: 'hidden',
              boxShadow: '0 2vw 5vw rgba(0,0,0,0.5)',
            }}
          >
            {/* Window controls */}
            <div 
              className="w-full flex items-center justify-start bg-slate-900"
              style={{ padding: '1.5vw 2.5vw', height: '5vw' }}
            >
              <div className="rounded-full bg-slate-500" style={{ width: '1.5vw', height: '1.5vw', marginRight: '1vw' }}></div>
              <div className="rounded-full bg-slate-500" style={{ width: '1.5vw', height: '1.5vw', marginRight: '1vw' }}></div>
              <div className="rounded-full bg-slate-500" style={{ width: '1.5vw', height: '1.5vw' }}></div>
            </div>
            
            {/* Website Content Mockup */}
            <div className="flex-1 w-full flex flex-col" style={{ backgroundColor: '#f8fafc' }}>
              {/* Fake Website Header */}
              <div className="w-full flex items-center justify-between bg-white border-b border-slate-200" style={{ padding: '2vw 3vw' }}>
                <div className="bg-slate-800 rounded-sm" style={{ width: '10vw', height: '2vw' }}></div>
                <div className="flex" style={{ gap: '2vw' }}>
                  <div className="bg-slate-200 rounded-sm" style={{ width: '5vw', height: '1.5vw' }}></div>
                  <div className="bg-slate-200 rounded-sm" style={{ width: '5vw', height: '1.5vw' }}></div>
                  <div className="bg-slate-200 rounded-sm" style={{ width: '5vw', height: '1.5vw' }}></div>
                </div>
              </div>
              
              {/* Fake Website Body */}
              <div className="flex-1 flex flex-col items-center justify-center w-full relative" style={{ padding: '3vw' }}>
                {/* Hero section inside mockup */}
                <div className="bg-indigo-50 rounded-lg w-full h-full flex flex-col items-center justify-center" style={{ border: '0.2vw solid #e2e8f0' }}>
                  <div className="bg-slate-800 rounded" style={{ width: '35vw', height: '4vw', marginBottom: '2vw' }}></div>
                  <div className="bg-slate-300 rounded" style={{ width: '25vw', height: '1.5vw', marginBottom: '1vw' }}></div>
                  <div className="bg-slate-300 rounded" style={{ width: '20vw', height: '1.5vw', marginBottom: '4vw' }}></div>
                  <div className="bg-cyan-500 rounded" style={{ width: '12vw', height: '4vw' }}></div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Laptop Base */}
          <div 
            className="absolute bottom-0 bg-slate-400 z-20"
            style={{
              width: '90vw',
              height: '2vw',
              borderRadius: '0 0 1.5vw 1.5vw',
              borderBottom: '0.5vw solid #64748b',
              transform: 'translateY(1.8vw)',
              boxShadow: '0 2vw 4vw rgba(0,0,0,0.6)',
            }}
          >
            {/* Trackpad notch */}
            <div className="absolute top-0 left-1/2 bg-slate-500" style={{ width: '10vw', height: '0.5vw', transform: 'translateX(-50%)', borderRadius: '0 0 0.5vw 0.5vw' }}></div>
          </div>
        </div>

        {/* Footer Section */}
        <div className="w-full flex flex-col items-center justify-end z-10" style={{ marginTop: 'auto' }}>
          <button 
            className="w-full font-black text-white shadow-2xl"
            style={{ 
              backgroundColor: '#0ea5e9',
              fontSize: '6vw',
              padding: '4.5vw',
              borderRadius: '2vw',
              marginBottom: '3vh',
              letterSpacing: '0.2vw'
            }}
          >
            立即報名 →
          </button>
          
          <div 
            className="font-bold text-white/60 tracking-widest uppercase"
            style={{ fontSize: '3.5vw' }}
          >
            Nocoding AI 大學
          </div>
        </div>
      </div>
    </>
  );
};

export default AdAngle2;
