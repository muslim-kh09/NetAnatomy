import React, { useState, useEffect } from 'react';
import { Search, Zap, MapPin, Loader2 } from 'lucide-react';

const Hero = ({ onSimulate }) => {
  const [scenario, setScenario] = useState('google');
  const [manualLat, setManualLat] = useState('37.7749');
  const [manualLng, setManualLng] = useState('-122.4194');
  const [useRealLocation, setUseRealLocation] = useState(true);
  const [geoError, setGeoError] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [resolvedGeo, setResolvedGeo] = useState(null);

  useEffect(() => {
    if (useRealLocation) {
      locateUser();
    }
  }, [useRealLocation]);

  const locateUser = async () => {
    setIsLocating(true);
    setGeoError('');
    try {
      const res = await fetch('https://ipapi.co/json/');
      if (!res.ok) throw new Error('API blocked or failed');
      const data = await res.json();
      if (data.latitude && data.longitude) {
        setResolvedGeo(data);
        setManualLat(data.latitude);
        setManualLng(data.longitude);
      } else {
        throw new Error('No coordinates returned');
      }
    } catch (err) {
      setGeoError('Auto-location failed. Please enter coordinates manually.');
      setUseRealLocation(false);
    }
    setIsLocating(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const lat = parseFloat(manualLat);
    const lng = parseFloat(manualLng);
    
    if (isNaN(lat) || isNaN(lng)) {
      setGeoError('Invalid coordinates');
      return;
    }
    
    onSimulate({
      scenario,
      origin: { lat, lng, city: resolvedGeo?.city || 'Manual Location' }
    });
  };

  return (
    <section className="section flex-center" style={{ minHeight: '80vh', flexDirection: 'column' }}>
      <div className="container" style={{ textAlign: 'center', maxWidth: '800px' }}>
        <h1 className="title-massive glow-text" style={{ marginBottom: '1.5rem', fontSize: 'clamp(2.5rem, 4vw, 4.5rem)' }}>
          NetAnatomy
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.25rem', marginBottom: '3rem' }}>
          Realistic Micro-to-Macro packet visualization. We trace the exact physical journey of your data, governed by the speed of light in fiber optics.
        </p>

        <form onSubmit={handleSubmit} className="bento-card" style={{ textAlign: 'left', marginBottom: '3rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginBottom: '2rem' }}>
            
            {/* Scenario Selection */}
            <div>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: 'var(--accent-cyan)' }}>1. Select Target</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input type="radio" name="scenario" checked={scenario === 'google'} onChange={() => setScenario('google')} />
                  <Search size={18} /> Google Search (Ashburn, US)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input type="radio" name="scenario" checked={scenario === 'whatsapp'} onChange={() => setScenario('whatsapp')} />
                  <Zap size={18} /> WhatsApp E2EE (Dublin, IE)
                </label>
              </div>
            </div>

            {/* Origin Location */}
            <div>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: 'var(--accent-neon)' }}>2. Origin Location</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={useRealLocation} onChange={(e) => setUseRealLocation(e.target.checked)} />
                  Use My IP Location
                </label>
                
                {isLocating && <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}><Loader2 size={16} className="spin" /> Locating...</div>}
                
                {!useRealLocation && (
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Latitude</div>
                      <input className="cyber-input" style={{ padding: '0.5rem' }} value={manualLat} onChange={e => setManualLat(e.target.value)} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Longitude</div>
                      <input className="cyber-input" style={{ padding: '0.5rem' }} value={manualLng} onChange={e => setManualLng(e.target.value)} />
                    </div>
                  </div>
                )}
                {geoError && <div style={{ color: '#ff5f56', fontSize: '0.9rem' }}>{geoError}</div>}
                {resolvedGeo && useRealLocation && (
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    <MapPin size={14} style={{ display: 'inline', marginRight: '4px' }}/> 
                    {resolvedGeo.city}, {resolvedGeo.country_name} ({resolvedGeo.latitude}, {resolvedGeo.longitude})
                  </div>
                )}
              </div>
            </div>
          </div>

          <button type="submit" className="cyber-btn" style={{ width: '100%' }}>
            Initiate Trace Sequence
          </button>
        </form>
      </div>
    </section>
  );
};

export default Hero;
