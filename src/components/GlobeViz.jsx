import React, { useState, useEffect, useRef } from 'react';
import Globe from 'globe.gl';

const GlobeViz = ({ routes }) => {
  const globeEl = useRef();
  
  useEffect(() => {
    if (globeEl.current) {
      const globe = Globe()
        (globeEl.current)
        .globeImageUrl('https://unpkg.com/three-globe/example/img/earth-dark.jpg')
        .bumpImageUrl('https://unpkg.com/three-globe/example/img/earth-topology.png')
        .backgroundColor('#050505')
        .width(window.innerWidth)
        .height(window.innerHeight * 0.8)
        .pointOfView({ lat: 39.6, lng: -98.5, altitude: 2 }); // Center roughly on US

      globe.controls().autoRotate = true;
      globe.controls().autoRotateSpeed = 0.5;

      // Add arcs if routes exist
      if (routes && routes.length > 0) {
        globe
          .arcsData(routes)
          .arcColor(() => '#39ff14')
          .arcDashLength(0.4)
          .arcDashGap(0.2)
          .arcDashAnimateTime(1500)
          .arcStroke(1);
      }
    }
  }, [routes]);

  return <div ref={globeEl} style={{ width: '100%', cursor: 'grab' }} />;
};

export default GlobeViz;
