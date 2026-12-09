import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { getFallbackCityCoords } from '../constants/propertyOptions';
import { useLanguage } from '../context/LanguageContext';

const createPinIcon = () =>
  L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="
      width: 34px;
      height: 34px;
      background: #111c2e;
      border: 3px solid #e0ba72;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      box-shadow: 0 4px 12px rgba(11, 19, 32, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
    "><div style="width:10px;height:10px;background:#e0ba72;border-radius:50%;transform:rotate(45deg);"></div></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -34]
  });

const PropertyMap = ({ lat, lng, title, address, city }) => {
  const { t } = useLanguage();
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const hasExactCoords = typeof lat === 'number' && typeof lng === 'number';
  const exactCoords = useMemo(
    () => (hasExactCoords ? { lat, lng, approximate: false } : null),
    [hasExactCoords, lat, lng]
  );
  const [geocodedCoords, setGeocodedCoords] = useState(null);

  const resolvedCoords = exactCoords || geocodedCoords;
  const resolvedLat = resolvedCoords?.lat ?? null;
  const resolvedLng = resolvedCoords?.lng ?? null;
  const isApproximate = Boolean(resolvedCoords?.approximate);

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
    if (resolvedLat === null || resolvedLng === null || !mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [resolvedLat, resolvedLng],
      zoom: isApproximate ? 13 : 15,
      scrollWheelZoom: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    const marker = L.marker([resolvedLat, resolvedLng], {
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
  }, [resolvedLat, resolvedLng, isApproximate, title, address, city]);

  const mapCoords = resolvedCoords || getFallbackCityCoords(city);
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapCoords.lat},${mapCoords.lng}`;
  const osmUrl = `https://www.openstreetmap.org/?mlat=${mapCoords.lat}&mlon=${mapCoords.lng}#map=16/${mapCoords.lat}/${mapCoords.lng}`;

  return (
    <div className="property-map-wrapper">
      <div ref={mapContainerRef} className="property-map-canvas" />
      <div className="property-map-footer">
        <span className="map-note">
          {resolvedCoords?.approximate ? t('details.mapApprox') : t('details.mapExact')}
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
