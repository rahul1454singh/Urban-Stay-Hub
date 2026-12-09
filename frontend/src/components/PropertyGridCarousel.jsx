import { useCallback, useEffect, useRef, useState } from 'react';
import PropertyCard from './PropertyCard';
import { useLanguage } from '../context/LanguageContext';

/**
 * Displays property cards in a responsive grid on tablet/desktop (>= 768px)
 * and a single-card horizontal swipeable carousel with indicators on mobile (< 768px).
 */
const PropertyGridCarousel = ({ properties = [] }) => {
  const { t } = useLanguage();
  const trackRef = useRef(null);
  const rafRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const safeActive = properties.length > 0 ? Math.min(activeIndex, properties.length - 1) : 0;

  useEffect(() => {
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [properties.length]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleScroll = useCallback(() => {
    if (!trackRef.current || properties.length <= 1) return;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const el = trackRef.current;
      if (!el || el.clientWidth === 0) return;
      const next = Math.round(el.scrollLeft / el.clientWidth);
      const bounded = Math.max(0, Math.min(properties.length - 1, next));
      setActiveIndex(bounded);
    });
  }, [properties.length]);

  const scrollToSlide = useCallback(
    (index) => {
      if (!trackRef.current || properties.length === 0) return;
      const bounded = Math.max(0, Math.min(properties.length - 1, index));
      setActiveIndex(bounded);
      trackRef.current.scrollTo({
        left: bounded * trackRef.current.clientWidth,
        behavior: 'smooth'
      });
    },
    [properties.length]
  );

  const handleKeyDown = (e) => {
    if (properties.length <= 1) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollToSlide(safeActive + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollToSlide(safeActive - 1);
    }
  };

  const progressPercent =
    properties.length > 1 ? ((safeActive + 1) / properties.length) * 100 : 100;

  return (
    <div
      className="properties-showcase"
      role="region"
      aria-roledescription="carousel"
      aria-label={t('carousel.regionLabel')}
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      <div ref={trackRef} className="properties-grid" onScroll={handleScroll}>
        {properties.map((property, idx) => (
          <div key={property._id} className="property-slide-item">
            <PropertyCard property={property} isTourTarget={idx === 0} />
          </div>
        ))}
      </div>

      {properties.length > 1 && (
        <div className="mobile-carousel-controls">
          <div className="mobile-carousel-nav-row">
            <button
              type="button"
              className="mobile-carousel-arrow"
              onClick={() => scrollToSlide(safeActive - 1)}
              disabled={safeActive === 0}
              aria-label={t('carousel.prevCard')}
            >
              ‹
            </button>

            <div className="mobile-carousel-dots" role="tablist" aria-label={t('carousel.regionLabel')}>
              {properties.map((prop, idx) => (
                <button
                  key={prop._id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeActive}
                  aria-label={t('carousel.slideLabel', {
                    current: idx + 1,
                    total: properties.length
                  })}
                  className={`mobile-carousel-dot ${idx === safeActive ? 'active' : ''}`}
                  onClick={() => scrollToSlide(idx)}
                />
              ))}
            </div>

            <button
              type="button"
              className="mobile-carousel-arrow"
              onClick={() => scrollToSlide(safeActive + 1)}
              disabled={safeActive === properties.length - 1}
              aria-label={t('carousel.nextCard')}
            >
              ›
            </button>
          </div>

          <div className="mobile-carousel-progress-track" aria-hidden="true">
            <div
              className="mobile-carousel-progress-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="mobile-carousel-hint">
            {t('carousel.slideLabel', { current: safeActive + 1, total: properties.length })} •{' '}
            {t('carousel.swipeHint')}
          </p>
        </div>
      )}
    </div>
  );
};

export default PropertyGridCarousel;
