import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const Lifecycle = ({ logs, steps }) => {
  const containerRef = useRef();

  useEffect(() => {
    if (!steps || steps.length === 0) return;
    
    // Animate steps coming in
    gsap.fromTo('.step-card', 
      { y: 50, opacity: 0 },
      { 
        y: 0, 
        opacity: 1, 
        duration: 0.6, 
        stagger: 0.2, 
        ease: 'power3.out' 
      }
    );
  }, [steps]);

  if (!steps || steps.length === 0) return null;

  return (
    <section className="section" ref={containerRef} style={{ background: 'var(--bg-secondary)' }}>
      <div className="container">
        <h2 className="title-massive glow-text" style={{ fontSize: '3rem', marginBottom: '4rem', textAlign: 'center' }}>
          Packet Lifecycle
        </h2>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4rem' }}>
          {/* Left: Terminal Logs */}
          <div className="terminal-window" style={{ position: 'sticky', top: '100px' }}>
            <div className="terminal-header">
              <div className="terminal-dot dot-red"></div>
              <div className="terminal-dot dot-yellow"></div>
              <div className="terminal-dot dot-green"></div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {logs.map((log, idx) => (
                <div key={idx} className="mono" style={{ opacity: 0.8 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>[{log.time}]</span> {log.msg}
                </div>
              ))}
              <div className="mono" style={{ animation: 'pulseGlow 2s infinite' }}>_</div>
            </div>
          </div>

          {/* Right: Steps (Scrollable) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            {steps.map((step, idx) => (
              <div key={idx} className="step-card bento-card">
                <h3 style={{ fontSize: '1.5rem', color: 'var(--accent-cyan)', marginBottom: '1rem' }}>
                  {idx + 1}. {step.title}
                </h3>
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                  {step.desc}
                </p>
                {step.metric && (
                  <div style={{ marginTop: '1rem', display: 'inline-block', padding: '0.5rem 1rem', background: 'rgba(0, 240, 255, 0.1)', borderRadius: '4px', border: '1px solid var(--accent-cyan)' }} className="mono">
                    {step.metric}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Lifecycle;
