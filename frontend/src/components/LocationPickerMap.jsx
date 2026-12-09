import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { toast } from 'react-hot-toast';
import { getFallbackCityCoords } from '../constants/propertyOptions';
import { useLanguage } from '../context/LanguageContext';

const createPinIcon = () =>
  L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="
      width: 30px;
      height: 30px;
      background: #111c2e;
      border: 3px solid #e0ba72;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      box-shadow: 0 3px 10px rgba(11, 19, 32, 0.4);
    "></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30]
  });

const getBrowserPosition = (options) =>
  new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });

const LocationPickerMap = ({ lat, lng, city, address, onChange }) => {
  const { t } = useLanguage();
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const accuracyCircleRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const coordsRef = useRef({ lat, lng });
  const pendingZoomRef = useRef(null);
  const isMountedRef = useRef(true);
  const tRef = useRef(t);

  const [locatingMode, setLocatingMode] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    coordsRef.current = { lat, lng };
  }, [lat, lng]);

  const applyCoordinates = useCallback((targetLat, targetLng, zoom) => {
    const unchanged =
      coordsRef.current.lat === targetLat && coordsRef.current.lng === targetLng;
    if (unchanged) {
      pendingZoomRef.current = null;
      mapRef.current?.setView([targetLat, targetLng], zoom);
    } else {
      pendingZoomRef.current = zoom;
    }
    onChangeRef.current({ lat: targetLat, lng: targetLng });
  }, []);

  const clearAccuracyCircle = useCallback(() => {
    if (accuracyCircleRef.current && mapRef.current) {
      mapRef.current.removeLayer(accuracyCircleRef.current);
      accuracyCircleRef.current = null;
    }
  }, []);

  const upsertMarker = useCallback(
    (map, targetLat, targetLng) => {
      if (markerRef.current) {
        markerRef.current.setLatLng([targetLat, targetLng]);
        return;
      }

      const marker = L.marker([targetLat, targetLng], {
        icon: createPinIcon(),
        draggable: true
      }).addTo(map);

      marker.on('dragend', (evt) => {
        const pos = evt.target.getLatLng();
        const movedLat = Number(pos.lat.toFixed(6));
        const movedLng = Number(pos.lng.toFixed(6));
        clearAccuracyCircle();
        applyCoordinates(movedLat, movedLng, Math.max(map.getZoom(), 15));
        setStatusMsg(tRef.current('map.pinnedAt', { lat: movedLat, lng: movedLng }));
      });

      markerRef.current = marker;
    },
    [applyCoordinates, clearAccuracyCircle]
  );

  useEffect(() => {
    isMountedRef.current = true;
    if (!containerRef.current) return undefined;

    const hasInitialCoords = typeof lat === 'number' && typeof lng === 'number';
    const initialCenter = hasInitialCoords ? { lat, lng } : getFallbackCityCoords(city);

    const map = L.map(containerRef.current, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: hasInitialCoords ? 15 : 12,
      scrollWheelZoom: false
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    map.on('focus', () => map.scrollWheelZoom.enable());
    map.on('blur', () => map.scrollWheelZoom.disable());

    if (hasInitialCoords) {
      upsertMarker(map, lat, lng);
    }

    map.on('click', (e) => {
      const clickedLat = Number(e.latlng.lat.toFixed(6));
      const clickedLng = Number(e.latlng.lng.toFixed(6));

      clearAccuracyCircle();
      upsertMarker(map, clickedLat, clickedLng);
      applyCoordinates(clickedLat, clickedLng, Math.max(map.getZoom(), 15));
      setStatusMsg(tRef.current('map.pinnedAt', { lat: clickedLat, lng: clickedLng }));
    });

    mapRef.current = map;

    const resizeTimer = setTimeout(() => {
      mapRef.current?.invalidateSize();
    }, 200);

    let resizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        mapRef.current?.invalidateSize();
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      isMountedRef.current = false;
      clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      clearAccuracyCircle();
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
      upsertMarker(mapRef.current, lat, lng);
      const targetZoom = pendingZoomRef.current ?? Math.max(mapRef.current.getZoom(), 15);
      pendingZoomRef.current = null;
      mapRef.current.setView([lat, lng], targetZoom);
    } else if (markerRef.current) {
      mapRef.current.removeLayer(markerRef.current);
      markerRef.current = null;
      clearAccuracyCircle();
    }
  }, [lat, lng, upsertMarker, clearAccuracyCircle]);

  const handleFindOnMap = async () => {
    const query = [address, city, 'Nepal'].filter(Boolean).join(', ');
    if (!query || query === 'Nepal') {
      setStatusMsg(t('map.enterAddressFirst'));
      return;
    }

    setLocatingMode('address');
    setStatusMsg('');
    clearAccuracyCircle();
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`
      );
      const data = await res.json();
      if (!isMountedRef.current) return;
      if (Array.isArray(data) && data.length > 0) {
        const foundLat = Number(parseFloat(data[0].lat).toFixed(6));
        const foundLng = Number(parseFloat(data[0].lon).toFixed(6));
        applyCoordinates(foundLat, foundLng, 15);
        mapRef.current?.setView([foundLat, foundLng], 15);
        setStatusMsg(
          t('map.locatedNear', { place: data[0].display_name.split(',').slice(0, 2).join(', ') })
        );
      } else {
        const fallback = getFallbackCityCoords(city);
        mapRef.current?.setView([fallback.lat, fallback.lng], 13);
        setStatusMsg(t('map.notFound'));
      }
    } catch {
      if (isMountedRef.current) {
        setStatusMsg(t('map.searchUnavailable'));
      }
    } finally {
      if (isMountedRef.current) {
        setLocatingMode(null);
      }
    }
  };

  const getGeoErrorMsg = (error) => {
    if (error?.code === 1) return t('map.geoDenied');
    if (error?.code === 2) return t('map.geoUnavailable');
    if (error?.code === 3) return t('map.geoTimeout');
    return t('map.geoGeneric');
  };

  const handleUseCurrentLocation = async () => {
    if (!navigator.geolocation) {
      const msg = t('map.geoUnsupported');
      setStatusMsg(msg);
      toast.error(msg);
      return;
    }

    if (!window.isSecureContext) {
      const msg = t('map.geoHttps');
      setStatusMsg(msg);
      toast.error(msg);
      return;
    }

    setLocatingMode('current');
    setStatusMsg(t('map.detectingLocation'));

    try {
      let position;
      try {
        position = await getBrowserPosition({
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0
        });
      } catch (highAccuracyError) {
        if (highAccuracyError?.code === 1) {
          throw highAccuracyError;
        }
        position = await getBrowserPosition({
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 0
        });
      }

      if (!isMountedRef.current) return;

      const exactLat = Number(position.coords.latitude.toFixed(6));
      const exactLng = Number(position.coords.longitude.toFixed(6));
      const accuracy = position.coords.accuracy;

      clearAccuracyCircle();
      if (mapRef.current && Number.isFinite(accuracy) && accuracy > 0 && accuracy <= 2000) {
        accuracyCircleRef.current = L.circle([exactLat, exactLng], {
          radius: accuracy,
          color: '#c89b4b',
          fillColor: '#c89b4b',
          fillOpacity: 0.14,
          weight: 1.5,
          interactive: false
        }).addTo(mapRef.current);
      }

      if (mapRef.current) {
        upsertMarker(mapRef.current, exactLat, exactLng);
        mapRef.current.setView([exactLat, exactLng], 17);
      }
      applyCoordinates(exactLat, exactLng, 17);

      const accText = Number.isFinite(accuracy) ? ` (±${Math.round(accuracy)}m)` : '';
      setStatusMsg(t('map.pinnedCurrent', { lat: exactLat, lng: exactLng, acc: accText }));
      toast.success(t('map.pinnedCurrentToast'));
    } catch (error) {
      if (!isMountedRef.current) return;
      const msg = getGeoErrorMsg(error);
      setStatusMsg(msg);
      toast.error(msg);
    } finally {
      if (isMountedRef.current) {
        setLocatingMode(null);
      }
    }
  };

  return (
    <div className="location-picker-box">
      <div className="location-picker-toolbar">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleFindOnMap}
          disabled={Boolean(locatingMode)}
        >
          {locatingMode === 'address' ? t('map.locating') : t('map.findAddress')}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ gap: '0.4rem' }}
          onClick={handleUseCurrentLocation}
          disabled={Boolean(locatingMode)}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
            <circle cx="12" cy="12" r="7" />
          </svg>
          {locatingMode === 'current' ? t('map.gettingLocation') : t('map.currentLocation')}
        </button>
        {typeof lat === 'number' && typeof lng === 'number' && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              clearAccuracyCircle();
              onChange({ lat: null, lng: null });
              setStatusMsg(t('map.pinCleared'));
            }}
          >
            {t('map.clearPin')}
          </button>
        )}
      </div>
      <div ref={containerRef} className="location-picker-canvas" />
      <p className="location-picker-hint">
        {statusMsg ||
          (typeof lat === 'number' && typeof lng === 'number'
            ? t('map.pinnedCoords', { lat, lng })
            : t('map.defaultHint'))}
      </p>
    </div>
  );
};

export default LocationPickerMap;
