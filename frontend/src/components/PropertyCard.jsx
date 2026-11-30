import { Link } from 'react-router-dom';
import { resolveImageUrl } from '../services/api';

const PropertyCard = ({ property }) => {
  const coverImage = resolveImageUrl(property.images?.[0]?.url);
  const formattedRent = Number(property.monthlyRent || 0).toLocaleString('en-NP');

  return (
    <article className="property-card">
      <Link to={`/properties/${property._id}`} className="property-card-media">
        <img
          src={coverImage}
          alt={property.title}
          className="property-card-img"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.src = '/images/hostel1.jpeg';
          }}
        />
        <span className={`property-badge-type`}>{property.propertyType}</span>
        <span className={`property-badge-status ${property.isAvailable ? 'available' : 'unavailable'}`}>
          {property.isAvailable ? 'Available' : 'Unavailable'}
        </span>
      </Link>

      <div className="property-card-body">
        <div className="property-card-top">
          <div className="property-price">
            Rs. {formattedRent}
            <span>/month</span>
          </div>
          {property.owner?.verificationStatus === 'approved' && (
            <span className="verified-owner-chip" title="ID Verified Owner">
              ✓ Verified Owner
            </span>
          )}
        </div>

        <h3 className="property-card-title">
          <Link to={`/properties/${property._id}`}>{property.title}</Link>
        </h3>

        <p className="property-card-location">
          <svg width="15" height="15" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.243-4.243a8 8 0 1111.314 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span>{property.address}, {property.city}</span>
        </p>

        <div className="property-card-meta">
          <span>{property.rooms} {property.rooms === 1 ? 'Room' : 'Rooms'}</span>
          <span>•</span>
          <span>{property.bathrooms ?? 1} {(property.bathrooms ?? 1) === 1 ? 'Bath' : 'Baths'}</span>
          <span>•</span>
          <span>{property.furnishing || 'Unfurnished'}</span>
        </div>

        {property.facilities && property.facilities.length > 0 && (
          <div className="property-card-facilities">
            {property.facilities.slice(0, 3).map((facility) => (
              <span key={facility} className="facility-pill">{facility}</span>
            ))}
            {property.facilities.length > 3 && (
              <span className="facility-pill facility-pill-more">+{property.facilities.length - 3} more</span>
            )}
          </div>
        )}

        <div className="property-card-footer">
          <Link to={`/properties/${property._id}`} className="btn btn-primary btn-sm">
            View Details
          </Link>
        </div>
      </div>
    </article>
  );
};

export default PropertyCard;
