import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { getProperties } from '../services/api';
import { subscribePropertiesChanged } from '../utils/propertySync';
import { PROPERTY_TYPES, FACILITIES_LIST } from '../constants/propertyOptions';
import { useLanguage } from '../context/LanguageContext';
import { useFavorites } from '../context/FavoritesContext';
import PropertyGridCarousel from '../components/PropertyGridCarousel';
import OnboardingTour from '../components/OnboardingTour';

const Properties = () => {
  const { t, translateOption } = useLanguage();
  const { isFavorite, favoritesCount } = useFavorites();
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
    savedOnly: searchParams.get('savedOnly') === 'true',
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
    if (next.savedOnly) nextParams.savedOnly = 'true';
    if (next.sort !== 'newest') nextParams.sort = next.sort;
    if (next.page > 1) nextParams.page = String(next.page);
    setSearchParams(nextParams);
  };

  useEffect(() => {
    let active = true;
    const load = async (silent = false) => {
      if (!silent) setLoading(true);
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
        if (active && !silent) {
          toast.error(err.response?.data?.message || t('properties.loadError'));
        }
      } finally {
        if (active && !silent) setLoading(false);
      }
    };

    load(false);
    const unsubscribe = subscribePropertiesChanged(() => {
      load(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [filters, t]);

  const displayedProperties = useMemo(() => {
    if (!filters.savedOnly) return properties;
    return properties.filter((prop) => isFavorite(prop._id));
  }, [properties, filters.savedOnly, isFavorite]);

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

  const totalCount = filters.savedOnly ? displayedProperties.length : pagination.total;
  const countUnit = totalCount === 1 ? t('properties.propertySingular') : t('properties.propertyPlural');

  return (
    <div className="properties-page">
      <OnboardingTour ready={!loading} />

      <div className="properties-page-header">
        <div>
          <h1>{t('properties.title')}</h1>
          <p>{t('properties.subtitle')}</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary filter-toggle-mobile"
          onClick={() => setShowMobileFilters((prev) => !prev)}
        >
          {showMobileFilters ? t('properties.hideFilters') : t('properties.filtersBtn')}
        </button>
      </div>

      <div className="properties-layout">
        <aside className={`filters-sidebar ${showMobileFilters ? 'open' : ''}`} data-tour="filter-panel">
          <div className="filters-header">
            <h3>{t('properties.searchAndFilters')}</h3>
            <button type="button" className="btn-link-clear" onClick={handleClearFilters}>
              {t('properties.resetAll')}
            </button>
          </div>

          <div className="form-group">
            <label htmlFor="filterSearch">{t('properties.locationLabel')}</label>
            <input
              id="filterSearch"
              name="search"
              type="text"
              className="form-input"
              placeholder={t('properties.locationPlaceholder')}
              value={filters.search}
              onChange={handleInputChange}
              data-tour="search-bar"
            />
          </div>

          <div className="form-group">
            <label htmlFor="filterType">{t('properties.propertyType')}</label>
            <select
              id="filterType"
              name="propertyType"
              className="form-input"
              value={filters.propertyType}
              onChange={handleInputChange}
            >
              <option value="All">{t('properties.allPropertyTypes')}</option>
              {PROPERTY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {translateOption('propertyTypes', type)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>{t('properties.rentRange')}</label>
            <div className="rent-range-inputs">
              <input
                type="number"
                min="0"
                name="minRent"
                className="form-input"
                placeholder={t('properties.min')}
                value={filters.minRent}
                onChange={handleInputChange}
              />
              <span>–</span>
              <input
                type="number"
                min="0"
                name="maxRent"
                className="form-input"
                placeholder={t('properties.max')}
                value={filters.maxRent}
                onChange={handleInputChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="filterAvailability">{t('properties.availability')}</label>
            <select
              id="filterAvailability"
              name="available"
              className="form-input"
              value={filters.available}
              onChange={handleInputChange}
            >
              <option value="true">{t('properties.availableOnly')}</option>
              <option value="all">{t('properties.allListings')}</option>
            </select>
          </div>

          <label className="checkbox-inline">
            <input
              type="checkbox"
              checked={filters.savedOnly}
              onChange={(e) => updateFilters({ savedOnly: e.target.checked, page: 1 })}
            />
            <span>
              {t('properties.savedFilter')} {favoritesCount > 0 ? `(${favoritesCount})` : ''}
            </span>
          </label>

          <div className="form-group">
            <label>{t('properties.facilitiesLabel')}</label>
            <div className="facilities-filter-list">
              {FACILITIES_LIST.map((facility) => (
                <label key={facility} className="checkbox-inline facility-checkbox">
                  <input
                    type="checkbox"
                    checked={filters.facilities.includes(facility)}
                    onChange={() => toggleFacility(facility)}
                  />
                  <span>{translateOption('facilities', facility)}</span>
                </label>
              ))}
            </div>
          </div>
        </aside>

        <section className="properties-results">
          <div className="results-toolbar">
            <span className="results-count">
              {loading
                ? t('properties.searching')
                : t('properties.showingResults', {
                    shown: displayedProperties.length,
                    total: totalCount,
                    unit: countUnit
                  })}
            </span>

            <div className="sort-control">
              <label htmlFor="sortSelect">{t('properties.sortBy')}</label>
              <select
                id="sortSelect"
                name="sort"
                className="form-input sort-select"
                value={filters.sort}
                onChange={handleInputChange}
              >
                <option value="newest">{t('properties.newestFirst')}</option>
                <option value="rent_asc">{t('properties.rentLowHigh')}</option>
                <option value="rent_desc">{t('properties.rentHighLow')}</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="properties-grid">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="property-skeleton" />
              ))}
            </div>
          ) : displayedProperties.length === 0 ? (
            <div className="empty-state-box">
              <h3>{t('properties.noMatchesTitle')}</h3>
              <p style={{ marginTop: '0.5rem' }}>{t('properties.noMatchesDesc')}</p>
              <button
                type="button"
                className="btn btn-primary"
                style={{ width: 'auto', marginTop: '1rem' }}
                onClick={handleClearFilters}
              >
                {t('properties.clearAllFilters')}
              </button>
            </div>
          ) : (
            <>
              <PropertyGridCarousel properties={displayedProperties} />

              {!filters.savedOnly && pagination.totalPages > 1 && (
                <div className="pagination-bar">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pagination.page <= 1}
                    onClick={() => updateFilters({ page: pagination.page - 1 })}
                  >
                    {t('properties.previous')}
                  </button>
                  <span className="pagination-info">
                    {t('properties.pageOf', { page: pagination.page, total: pagination.totalPages })}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => updateFilters({ page: pagination.page + 1 })}
                  >
                    {t('properties.next')}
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
