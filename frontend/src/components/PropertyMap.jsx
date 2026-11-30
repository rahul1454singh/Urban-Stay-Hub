import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { getFallbackCityCoords } from '../constants/propertyOptions';

const createPinIcon = () =>
  L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="
      width: 34px;
      height: 34px;
      background: #2563eb;
      border: 3px solid #ffffff;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
    "><div style="width:10px;height:10px;background:#fff;border-radius:50%;transform:rotate(45deg);"></div></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -34]
  });

const PropertyMap = ({ lat, lng, title, address, city }) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const hasExactCoords = typeof lat === 'number' && typeof lng === 'number';
  const exactCoords = hasExactCoords ? { lat, lng, approximate: false } : null;
  const [geocodedCoords, setGeocodedCoords] = useState(null);

  const resolvedCoords = exactCoords || geocodedCoords;

  useEffect(() => {
    if (hasExactCoords) return;

    let cancelled = false;
    const geocodeAddress = async () => {
      const query = [address, city, 'Nepal'].filter(Boolean).join(', ');
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`
        );
        const data = await res.json();
        if (!cancelled && Array.isArray(data) && data.length > 0) {
          setGeocodedCoords({
            lat: parseFloat(data[0].lat),
            lng: parseFloat(data[0].lon),
            approximate: true
          });
          return;
        }
      } catch {
        // Ignore network error and fall back to city center
      }

      if (!cancelled) {
        const fallback = getFallbackCityCoords(city);
        setGeocodedCoords({ ...fallback, approximate: true });
      }
    };

    geocodeAddress();
    return () => {
      cancelled = true;
    };
  }, [hasExactCoords, address, city]);

  useEffect(() => {
    if (!resolvedCoords || !mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [resolvedCoords.lat, resolvedCoords.lng],
      zoom: resolvedCoords.approximate ? 13 : 15,
      scrollWheelZoom: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    const marker = L.marker([resolvedCoords.lat, resolvedCoords.lng], {
      icon: createPinIcon()
    }).addTo(map);

    marker.bindPopup(
      `<strong>${title || 'Property Location'}</strong><br/>${[address, city].filter(Boolean).join(', ')}`
    ).openPopup();

    mapInstanceRef.current = map;

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [resolvedCoords, title, address, city]);

  const mapCoords = resolvedCoords || getFallbackCityCoords(city);
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapCoords.lat},${mapCoords.lng}`;
  const osmUrl = `https://www.openstreetmap.org/?mlat=${mapCoords.lat}&mlon=${mapCoords.lng}#map=16/${mapCoords.lat}/${mapCoords.lng}`;

  return (
    <div className="property-map-wrapper">
      <div ref={mapContainerRef} className="property-map-canvas" />
      <div className="property-map-footer">
        <span className="map-note">
          {resolvedCoords?.approximate
            ? 'Showing approximate area based on address'
            : 'Exact location pinned by property owner'}
        </span>
        <div className="map-external-links">
          <a href={osmUrl} target="_blank" rel="noopener noreferrer">OpenStreetMap ↗</a>
          <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
        </div>
      </div>
    </div>
  );
};

export default PropertyMap;
