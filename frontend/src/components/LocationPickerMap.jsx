import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { getFallbackCityCoords } from '../constants/propertyOptions';

const createPinIcon = () =>
  L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="
      width: 30px;
      height: 30px;
      background: #dc2626;
      border: 3px solid #ffffff;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      box-shadow: 0 3px 10px rgba(220, 38, 38, 0.4);
    "></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30]
  });

const LocationPickerMap = ({ lat, lng, city, address, onChange }) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [locating, setLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (!containerRef.current) return;

    const initialCenter =
      typeof lat === 'number' && typeof lng === 'number'
        ? { lat, lng }
        : getFallbackCityCoords(city);

    const map = L.map(containerRef.current, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: typeof lat === 'number' && typeof lng === 'number' ? 15 : 12
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    if (typeof lat === 'number' && typeof lng === 'number') {
      markerRef.current = L.marker([lat, lng], { icon: createPinIcon() }).addTo(map);
    }

    map.on('click', (e) => {
      const clickedLat = Number(e.latlng.lat.toFixed(6));
      const clickedLng = Number(e.latlng.lng.toFixed(6));

      if (markerRef.current) {
        markerRef.current.setLatLng([clickedLat, clickedLng]);
      } else {
        markerRef.current = L.marker([clickedLat, clickedLng], { icon: createPinIcon() }).addTo(map);
      }

      onChange({ lat: clickedLat, lng: clickedLng });
      setStatusMsg(`Pinned at ${clickedLat}, ${clickedLng}`);
    });

    mapRef.current = map;

    const resizeTimer = setTimeout(() => {
      if (mapRef.current) {
        mapRef.current.invalidateSize();
      }
    }, 200);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initialize map once when modal opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    if (typeof lat === 'number' && typeof lng === 'number') {
      if (markerRef.current) {
        markerRef.current.setLatLng([lat, lng]);
      } else {
        markerRef.current = L.marker([lat, lng], { icon: createPinIcon() }).addTo(mapRef.current);
      }
      mapRef.current.setView([lat, lng], 15);
    } else if (markerRef.current) {
      mapRef.current.removeLayer(markerRef.current);
      markerRef.current = null;
    }
  }, [lat, lng]);

  const handleFindOnMap = async () => {
    const query = [address, city, 'Nepal'].filter(Boolean).join(', ');
    if (!query || query === 'Nepal') {
      setStatusMsg('Enter a city or address first to locate on the map.');
      return;
    }

    setLocating(true);
    setStatusMsg('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`
      );
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const foundLat = Number(parseFloat(data[0].lat).toFixed(6));
        const foundLng = Number(parseFloat(data[0].lon).toFixed(6));
        onChange({ lat: foundLat, lng: foundLng });
        setStatusMsg(`Located near "${data[0].display_name.split(',').slice(0, 2).join(', ')}"`);
      } else {
        const fallback = getFallbackCityCoords(city);
        mapRef.current?.setView([fallback.lat, fallback.lng], 13);
        setStatusMsg('Exact street not found — click on the map to place the pin manually.');
      }
    } catch {
      setStatusMsg('Unable to search address right now. Click directly on the map to pin.');
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className="location-picker-box">
      <div className="location-picker-toolbar">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleFindOnMap}
          disabled={locating}
        >
          {locating ? 'Locating...' : '📍 Find Address on Map'}
        </button>
        {typeof lat === 'number' && typeof lng === 'number' && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onChange({ lat: null, lng: null });
              setStatusMsg('Pin cleared');
            }}
          >
            Clear Pin
          </button>
        )}
      </div>
      <div ref={containerRef} className="location-picker-canvas" />
      <p className="location-picker-hint">
        {statusMsg || (typeof lat === 'number' && typeof lng === 'number'
          ? `Pinned coordinates: ${lat}, ${lng}`
          : 'Click anywhere on the map to pin the exact property location.')}
      </p>
    </div>
  );
};

export default LocationPickerMap;
