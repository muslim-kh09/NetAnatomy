import React, { useEffect } from 'react';
import gsap from 'gsap';
import { Smartphone, Router, Building, Waves, Server, Shield } from 'lucide-react';

const icons = {
  phone: Smartphone,
  router: Router,
  isp: Building,
  ocean: Waves,
  server: Server,
};

const Journey = ({ phases }) => {
  useEffect(() => {
    if (!phases || phases.length === 0) return;
    
    gsap.fromTo('.phase-card', 
      { x: -50, opacity: 0 },
      { 
        x: 0, 
        opacity: 1, 
        duration: 0.8, 
        stagger: 1.5, // Slow stagger for narrative feel
        ease: 'power3.out' 
      }
    );
  }, [phases]);

  if (!phases || phases.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem', padding: '2rem 0' }}>
      {phases.map((phase, idx) => {
        const Icon = icons[phase.icon] || Server;
        
        return (
          <div key={idx} className="phase-card bento-card" style={{ position: 'relative', overflow: 'visible' }}>
            {/* Connecting Line (except last) */}
            {idx !== phases.length - 1 && (
              <div style={{
                position: 'absolute',
                left: '4rem',
                top: '100%',
                height: '3rem',
                width: '2px',
                background: 'var(--accent-cyan)',
                opacity: 0.3
              }} />
            )}
            
            <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start' }}>
              <div style={{ 
                background: 'rgba(0, 240, 255, 0.1)', 
                padding: '1rem', 
                borderRadius: '50%',
                border: '1px solid var(--accent-cyan)'
              }}>
                <Icon size={32} color="var(--accent-cyan)" />
              </div>
              
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <h3 style={{ fontSize: '1.5rem', color: 'var(--text-primary)' }}>
                    Phase {idx + 1}: {phase.title}
                  </h3>
                  {phase.encrypted && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent-neon)' }} className="mono">
                      <Shield size={16} /> E2EE Encrypted
                    </div>
                  )}
                </div>
                
                <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', lineHeight: 1.6 }}>
                  {phase.desc}
                </p>
                
                {phase.metric && (
                  <div style={{ marginTop: '1rem', display: 'inline-flex', gap: '1rem' }}>
                    <div className="mono" style={{ padding: '0.5rem 1rem', background: 'var(--bg-tertiary)', borderRadius: '4px', border: '1px solid var(--border-color)', color: '#ffbd2e' }}>
                      {phase.metric}
                    </div>
                    {phase.distance && (
                      <div className="mono" style={{ padding: '0.5rem 1rem', background: 'var(--bg-tertiary)', borderRadius: '4px', border: '1px solid var(--border-color)', color: 'var(--accent-cyan)' }}>
                        Distance: {phase.distance} km
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default Journey;
