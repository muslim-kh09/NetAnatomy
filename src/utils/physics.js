export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; // Distance in km
  return d;
};

const deg2rad = (deg) => {
  return deg * (Math.PI / 180);
};

export const calculateLatency = (distanceKm) => {
  // Speed of light in fiber optic cable is approx 200,000 km/s
  const speedInFiber = 200000; 
  const oneWaySeconds = distanceKm / speedInFiber;
  const rttMs = (oneWaySeconds * 2) * 1000;
  
  // Add base processing delays for hardware (routers, switches)
  const baseHardwareDelay = 15; // ms
  
  return (rttMs + baseHardwareDelay).toFixed(2);
};
