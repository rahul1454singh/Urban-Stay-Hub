import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { resolveImageUrl } from '../services/api';
import { useFavorites } from '../context/FavoritesContext';
import { useLanguage } from '../context/LanguageContext';

const PropertyCard = ({ property, isTourTarget = false }) => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { t, translateOption } = useLanguage();

  const images =
    property.images && property.images.length > 0
      ? property.images.map((img) => resolveImageUrl(img?.url))
      : ['/images/hostel1.jpeg'];

  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (images.length <= 1) return undefined;
    const timer = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % images.length);
    }, 3000);
    return () => clearInterval(timer);
  }, [images.length]);

  const activeIndex = currentIndex % images.length;
  const formattedRent = Number(property.monthlyRent || 0).toLocaleString('en-NP');
  const saved = isFavorite(property._id);

  const handleToggleFavorite = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const added = toggleFavorite(property._id);
    toast.success(added ? t('card.savedToast') : t('card.removedToast'));
  };

  return (
    <article
      className="property-card"
      data-tour={isTourTarget ? 'property-card' : undefined}
    >
      <div className="property-card-media-wrap">
        <Link to={`/properties/${property._id}`} className="property-card-media">
          {images.map((src, index) => (
            <div
              key={`${property._id}-img-${index}`}
              className={`property-slide-frame ${index === activeIndex ? 'is-active' : ''}`}
            >
              <img
                src={src}
                alt={`${property.title} ${index + 1}`}
                className="property-card-img"
                loading={index === 0 ? 'eager' : 'lazy'}
                onError={(e) => {
                  e.currentTarget.src = '/images/hostel1.jpeg';
                }}
              />
            </div>
          ))}
          <div className="property-media-gradient" aria-hidden="true" />

          {images.length > 1 && (
            <div className="property-card-dots">
              {images.map((_, index) => (
                <span
                  key={`${property._id}-dot-${index}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${property.title} ${index + 1}`}
                  className={`property-card-dot ${index === activeIndex ? 'active' : ''}`}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setCurrentIndex(index);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      e.stopPropagation();
                      setCurrentIndex(index);
                    }
                  }}
                />
              ))}
            </div>
          )}

          <span className="property-badge-type">
            {translateOption('propertyTypes', property.propertyType)}
          </span>
          <span className={`property-badge-status ${property.isAvailable ? 'available' : 'unavailable'}`}>
            {property.isAvailable ? t('card.available') : t('card.unavailable')}
          </span>
        </Link>

        <button
          type="button"
          className={`property-favorite-btn ${saved ? 'is-saved' : ''}`}
          onClick={handleToggleFavorite}
          aria-label={saved ? t('card.removeFavorite') : t('card.addFavorite')}
          aria-pressed={saved}
          data-tour={isTourTarget ? 'favorite-btn' : undefined}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill={saved ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>
      </div>

      <div className="property-card-body">
        <div className="property-card-top">
          <div className="property-price">
            Rs. {formattedRent}
            <span>{t('card.perMonth')}</span>
          </div>
          {property.owner?.verificationStatus === 'approved' && (
            <span className="verified-owner-chip" title={t('card.verifiedOwner')}>
              {t('card.verifiedOwner')}
            </span>
          )}
        </div>

        <h3 className="property-card-title">
          <Link to={`/properties/${property._id}`}>{property.title}</Link>
        </h3>

        <p className="property-card-location">
          <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.243-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span>{property.address}, {property.city}</span>
        </p>

        <div className="property-card-meta">
          <span>{property.rooms} {property.rooms === 1 ? t('card.room') : t('card.rooms')}</span>
          <span>•</span>
          <span>{property.bathrooms ?? 1} {(property.bathrooms ?? 1) === 1 ? t('card.bath') : t('card.baths')}</span>
          <span>•</span>
          <span>{translateOption('furnishing', property.furnishing || 'Unfurnished')}</span>
        </div>

        {property.facilities && property.facilities.length > 0 && (
          <div className="property-card-facilities">
            {property.facilities.slice(0, 3).map((facility) => (
              <span key={facility} className="facility-pill">
                {translateOption('facilities', facility)}
              </span>
            ))}
            {property.facilities.length > 3 && (
              <span className="facility-pill facility-pill-more">
                {t('card.moreFacilities', { count: property.facilities.length - 3 })}
              </span>
            )}
          </div>
        )}

        <div className="property-card-footer">
          <Link to={`/properties/${property._id}`} className="btn btn-primary btn-sm">
            {t('card.viewDetails')}
          </Link>
        </div>
      </div>
    </article>
  );
};

export default PropertyCard;
