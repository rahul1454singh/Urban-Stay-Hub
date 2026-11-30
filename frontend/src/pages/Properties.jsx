import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { getProperties } from '../services/api';
import { PROPERTY_TYPES, FACILITIES_LIST } from '../constants/propertyOptions';
import PropertyCard from '../components/PropertyCard';

const Properties = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => ({
    search: searchParams.get('search') || '',
    propertyType: searchParams.get('propertyType') || 'All',
    minRent: searchParams.get('minRent') || '',
    maxRent: searchParams.get('maxRent') || '',
    facilities: searchParams.get('facilities')
      ? searchParams.get('facilities').split(',').filter(Boolean)
      : [],
    available: searchParams.get('available') || 'true',
    sort: searchParams.get('sort') || 'newest',
    page: Number(searchParams.get('page')) || 1
  }), [searchParams]);

  const [properties, setProperties] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const updateFilters = (updater) => {
    const next = typeof updater === 'function' ? updater(filters) : { ...filters, ...updater };
    const nextParams = {};
    if (next.search.trim()) nextParams.search = next.search.trim();
    if (next.propertyType !== 'All') nextParams.propertyType = next.propertyType;
    if (next.minRent !== '') nextParams.minRent = next.minRent;
    if (next.maxRent !== '') nextParams.maxRent = next.maxRent;
    if (next.facilities.length > 0) nextParams.facilities = next.facilities.join(',');
    if (next.available !== 'true') nextParams.available = next.available;
    if (next.sort !== 'newest') nextParams.sort = next.sort;
    if (next.page > 1) nextParams.page = String(next.page);
    setSearchParams(nextParams);
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = {
          page: filters.page,
          limit: 9,
          sort: filters.sort,
          available: filters.available
        };
        if (filters.search.trim()) params.search = filters.search.trim();
        if (filters.propertyType && filters.propertyType !== 'All') {
          params.propertyType = filters.propertyType;
        }
        if (filters.minRent !== '') params.minRent = filters.minRent;
        if (filters.maxRent !== '') params.maxRent = filters.maxRent;
        if (filters.facilities.length > 0) {
          params.facilities = filters.facilities.join(',');
        }

        const res = await getProperties(params);
        if (active && res.data.success) {
          setProperties(res.data.properties || []);
          setPagination(res.data.pagination || { total: 0, page: 1, totalPages: 1 });
        }
      } catch (err) {
        if (active) {
          toast.error(err.response?.data?.message || 'Failed to load properties');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [filters]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    updateFilters({ [name]: value, page: 1 });
  };

  const toggleFacility = (facility) => {
    const exists = filters.facilities.includes(facility);
    updateFilters({
      facilities: exists
        ? filters.facilities.filter((f) => f !== facility)
        : [...filters.facilities, facility],
      page: 1
    });
  };

  const handleClearFilters = () => {
    setSearchParams({});
  };

  return (
    <div className="properties-page">
      <div className="properties-page-header">
        <div>
          <h1>Browse Accommodations</h1>
          <p>Discover verified rooms, flats, hostels, and apartments tailored to your budget.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary filter-toggle-mobile"
          onClick={() => setShowMobileFilters((prev) => !prev)}
        >
          {showMobileFilters ? 'Hide Filters' : 'Filters & Search'}
        </button>
      </div>

      <div className="properties-layout">
        <aside className={`filters-sidebar ${showMobileFilters ? 'open' : ''}`}>
          <div className="filters-header">
            <h3>Search & Filters</h3>
            <button type="button" className="btn-link-clear" onClick={handleClearFilters}>
              Reset All
            </button>
          </div>

          <div className="form-group">
            <label htmlFor="filterSearch">Location or Keyword</label>
            <input
              id="filterSearch"
              name="search"
              type="text"
              className="form-input"
              placeholder="City, area, or title..."
              value={filters.search}
              onChange={handleInputChange}
            />
          </div>

          <div className="form-group">
            <label htmlFor="filterType">Property Type</label>
            <select
              id="filterType"
              name="propertyType"
              className="form-input"
              value={filters.propertyType}
              onChange={handleInputChange}
            >
              <option value="All">All Property Types</option>
              {PROPERTY_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Monthly Rent Range (NPR)</label>
            <div className="rent-range-inputs">
              <input
                type="number"
                min="0"
                name="minRent"
                className="form-input"
                placeholder="Min"
                value={filters.minRent}
                onChange={handleInputChange}
              />
              <span>–</span>
              <input
                type="number"
                min="0"
                name="maxRent"
                className="form-input"
                placeholder="Max"
                value={filters.maxRent}
                onChange={handleInputChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="filterAvailability">Availability</label>
            <select
              id="filterAvailability"
              name="available"
              className="form-input"
              value={filters.available}
              onChange={handleInputChange}
            >
              <option value="true">Available Only</option>
              <option value="all">All Listings</option>
            </select>
          </div>

          <div className="form-group">
            <label>Facilities & Amenities</label>
            <div className="facilities-filter-list">
              {FACILITIES_LIST.map((facility) => (
                <label key={facility} className="checkbox-inline facility-checkbox">
                  <input
                    type="checkbox"
                    checked={filters.facilities.includes(facility)}
                    onChange={() => toggleFacility(facility)}
                  />
                  <span>{facility}</span>
                </label>
              ))}
            </div>
          </div>
        </aside>

        <section className="properties-results">
          <div className="results-toolbar">
            <span className="results-count">
              {loading
                ? 'Searching accommodations...'
                : `Showing ${properties.length} of ${pagination.total} ${pagination.total === 1 ? 'property' : 'properties'}`}
            </span>

            <div className="sort-control">
              <label htmlFor="sortSelect">Sort by:</label>
              <select
                id="sortSelect"
                name="sort"
                className="form-input sort-select"
                value={filters.sort}
                onChange={handleInputChange}
              >
                <option value="newest">Newest First</option>
                <option value="rent_asc">Rent: Low to High</option>
                <option value="rent_desc">Rent: High to Low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="properties-grid">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="property-skeleton" />
              ))}
            </div>
          ) : properties.length === 0 ? (
            <div className="empty-state-box">
              <h3>No matching accommodations found</h3>
              <p style={{ marginTop: '0.5rem' }}>
                Try broadening your location search, adjusting the rent range, or clearing some facility filters.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: 'auto', marginTop: '1rem' }}
                onClick={handleClearFilters}
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="properties-grid">
                {properties.map((property) => (
                  <PropertyCard key={property._id} property={property} />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="pagination-bar">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pagination.page <= 1}
                    onClick={() => updateFilters({ page: pagination.page - 1 })}
                  >
                    ← Previous
                  </button>
                  <span className="pagination-info">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => updateFilters({ page: pagination.page + 1 })}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default Properties;
