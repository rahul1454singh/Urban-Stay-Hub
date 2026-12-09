import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-hot-toast';
import {
  PROPERTY_TYPES,
  FURNISHING_OPTIONS,
  TENANT_OPTIONS,
  FACILITIES_LIST
} from '../constants/propertyOptions';
import { createProperty, updateProperty, resolveImageUrl } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import LocationPickerMap from './LocationPickerMap';

const PropertyFormModal = ({ isOpen = true, onClose, onSaved, editingProperty }) => {
  const { t, translateOption } = useLanguage();
  const isEdit = Boolean(editingProperty);

  const [formData, setFormData] = useState(() => ({
    title: editingProperty?.title || '',
    propertyType: editingProperty?.propertyType || 'Room',
    description: editingProperty?.description || '',
    monthlyRent: editingProperty?.monthlyRent ?? '',
    city: editingProperty?.city || '',
    address: editingProperty?.address || '',
    rooms: editingProperty?.rooms ?? 1,
    bathrooms: editingProperty?.bathrooms ?? 1,
    areaSqFt: editingProperty?.areaSqFt ?? '',
    furnishing: editingProperty?.furnishing || 'Unfurnished',
    preferredTenant: editingProperty?.preferredTenant || 'Any',
    facilities: editingProperty?.facilities || [],
    isAvailable: editingProperty?.isAvailable ?? true,
    lat: editingProperty?.location?.lat ?? null,
    lng: editingProperty?.location?.lng ?? null
  }));

  const [existingImages, setExistingImages] = useState(() => editingProperty?.images || []);
  const [removedImages, setRemovedImages] = useState([]);
  const [newFiles, setNewFiles] = useState([]);
  const [newPreviews, setNewPreviews] = useState([]);
  const previewsRef = useRef([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    previewsRef.current = newPreviews;
  }, [newPreviews]);

  useEffect(() => {
    return () => {
      previewsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const toggleFacility = (facility) => {
    setFormData((prev) => {
      const exists = prev.facilities.includes(facility);
      return {
        ...prev,
        facilities: exists
          ? prev.facilities.filter((f) => f !== facility)
          : [...prev.facilities, facility]
      };
    });
  };

  const handleFileSelect = (e) => {
    const selected = Array.from(e.target.files || []);
    const totalCount = existingImages.length + newFiles.length + selected.length;
    if (totalCount > 8) {
      toast.error(t('propertyForm.maxImagesError'));
      return;
    }

    const validFiles = [];
    const previews = [];
    for (const file of selected) {
      if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
        toast.error(t('propertyForm.invalidTypeError', { name: file.name }));
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error(t('propertyForm.maxSizeError', { name: file.name }));
        continue;
      }
      validFiles.push(file);
      previews.push(URL.createObjectURL(file));
    }

    setNewFiles((prev) => [...prev, ...validFiles]);
    setNewPreviews((prev) => [...prev, ...previews]);
    e.target.value = '';
  };

  const removeNewFile = (index) => {
    URL.revokeObjectURL(newPreviews[index]);
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
    setNewPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingImage = (img) => {
    if (existingImages.length + newFiles.length <= 1) {
      toast.error(t('propertyForm.keepOneImageError'));
      return;
    }
    setExistingImages((prev) => prev.filter((item) => item._id !== img._id));
    setRemovedImages((prev) => [...prev, img._id]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.title.trim().length < 3) {
      return toast.error(t('propertyForm.minTitleError'));
    }
    if (formData.description.trim().length < 10) {
      return toast.error(t('propertyForm.minDescError'));
    }
    if (existingImages.length + newFiles.length === 0) {
      return toast.error(t('propertyForm.requireImageError'));
    }

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('title', formData.title.trim());
      payload.append('propertyType', formData.propertyType);
      payload.append('description', formData.description.trim());
      payload.append('monthlyRent', formData.monthlyRent);
      payload.append('city', formData.city.trim());
      payload.append('address', formData.address.trim());
      payload.append('rooms', formData.rooms);
      payload.append('bathrooms', formData.bathrooms);
      if (formData.areaSqFt !== '') payload.append('areaSqFt', formData.areaSqFt);
      payload.append('furnishing', formData.furnishing);
      payload.append('preferredTenant', formData.preferredTenant);
      payload.append('facilities', JSON.stringify(formData.facilities));
      payload.append('isAvailable', String(formData.isAvailable));
      payload.append(
        'location',
        JSON.stringify({ lat: formData.lat, lng: formData.lng })
      );

      if (isEdit && removedImages.length > 0) {
        payload.append('removedImages', JSON.stringify(removedImages));
      }

      newFiles.forEach((file) => {
        payload.append('images', file);
      });

      const res = isEdit
        ? await updateProperty(editingProperty._id, payload)
        : await createProperty(payload);

      if (res.data.success) {
        toast.success(res.data.message);
        onSaved(res.data.property);
        onClose();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || t('propertyForm.saveError'));
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>{isEdit ? t('propertyForm.editTitle') : t('propertyForm.addTitle')}</h3>
            <p>{t('propertyForm.subtitle')}</p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label={t('common.close')}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="modal-body property-form">
            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="propTitle">{t('propertyForm.titleLabel')}</label>
                <input
                  id="propTitle"
                  name="title"
                  className="form-input"
                  placeholder={t('propertyForm.titlePlaceholder')}
                  value={formData.title}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="propType">{t('propertyForm.typeLabel')}</label>
                <select
                  id="propType"
                  name="propertyType"
                  className="form-input"
                  value={formData.propertyType}
                  onChange={handleChange}
                >
                  {PROPERTY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {translateOption('propertyTypes', type)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-3">
              <div className="form-group">
                <label htmlFor="monthlyRent">{t('propertyForm.rentLabel')}</label>
                <input
                  id="monthlyRent"
                  type="number"
                  min="0"
                  name="monthlyRent"
                  className="form-input"
                  placeholder={t('propertyForm.rentPlaceholder')}
                  value={formData.monthlyRent}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="propCity">{t('propertyForm.cityLabel')}</label>
                <input
                  id="propCity"
                  name="city"
                  className="form-input"
                  placeholder={t('propertyForm.cityPlaceholder')}
                  value={formData.city}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="propAddress">{t('propertyForm.addressLabel')}</label>
                <input
                  id="propAddress"
                  name="address"
                  className="form-input"
                  placeholder={t('propertyForm.addressPlaceholder')}
                  value={formData.address}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-grid-4">
              <div className="form-group">
                <label htmlFor="propRooms">{t('propertyForm.roomsLabel')}</label>
                <input
                  id="propRooms"
                  type="number"
                  min="1"
                  name="rooms"
                  className="form-input"
                  value={formData.rooms}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="propBathrooms">{t('propertyForm.bathroomsLabel')}</label>
                <input
                  id="propBathrooms"
                  type="number"
                  min="0"
                  name="bathrooms"
                  className="form-input"
                  value={formData.bathrooms}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="propArea">{t('propertyForm.areaLabel')}</label>
                <input
                  id="propArea"
                  type="number"
                  min="0"
                  name="areaSqFt"
                  className="form-input"
                  placeholder={t('common.optional')}
                  value={formData.areaSqFt}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label htmlFor="propFurnishing">{t('propertyForm.furnishingLabel')}</label>
                <select
                  id="propFurnishing"
                  name="furnishing"
                  className="form-input"
                  value={formData.furnishing}
                  onChange={handleChange}
                >
                  {FURNISHING_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {translateOption('furnishing', opt)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label htmlFor="preferredTenant">{t('propertyForm.preferredTenantLabel')}</label>
                <select
                  id="preferredTenant"
                  name="preferredTenant"
                  className="form-input"
                  value={formData.preferredTenant}
                  onChange={handleChange}
                >
                  {TENANT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {translateOption('tenants', opt)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ justifyContent: 'flex-end' }}>
                <label className="checkbox-inline">
                  <input
                    type="checkbox"
                    name="isAvailable"
                    checked={formData.isAvailable}
                    onChange={handleChange}
                  />
                  <span>{t('propertyForm.availableCheckbox')}</span>
                </label>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="propDescription">{t('propertyForm.descriptionLabel')}</label>
              <textarea
                id="propDescription"
                name="description"
                className="form-input"
                rows="4"
                placeholder={t('propertyForm.descriptionPlaceholder')}
                value={formData.description}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label>{t('propertyForm.facilitiesLabel')}</label>
              <div className="facilities-selector">
                {FACILITIES_LIST.map((facility) => {
                  const active = formData.facilities.includes(facility);
                  return (
                    <button
                      key={facility}
                      type="button"
                      className={`facility-chip-btn ${active ? 'active' : ''}`}
                      onClick={() => toggleFacility(facility)}
                    >
                      {active ? '✓ ' : '+ '}
                      {translateOption('facilities', facility)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="form-group">
              <label>{t('propertyForm.pinLocationLabel')}</label>
              <LocationPickerMap
                lat={formData.lat}
                lng={formData.lng}
                city={formData.city}
                address={formData.address}
                onChange={({ lat, lng }) => setFormData((prev) => ({ ...prev, lat, lng }))}
              />
            </div>

            <div className="form-group">
              <label htmlFor="propImages">{t('propertyForm.photosLabel')}</label>
              <input
                id="propImages"
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                multiple
                className="form-input"
                onChange={handleFileSelect}
              />

              {(existingImages.length > 0 || newPreviews.length > 0) && (
                <div className="image-preview-grid">
                  {existingImages.map((img) => (
                    <div key={img._id} className="image-preview-item">
                      <img src={resolveImageUrl(img.url)} alt="Existing property" />
                      <button
                        type="button"
                        className="preview-remove-btn"
                        onClick={() => removeExistingImage(img)}
                        aria-label={t('common.delete')}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  {newPreviews.map((src, idx) => (
                    <div key={src} className="image-preview-item">
                      <img src={src} alt={`Upload ${idx + 1}`} />
                      <button
                        type="button"
                        className="preview-remove-btn"
                        onClick={() => removeNewFile(idx)}
                        aria-label={t('common.delete')}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" style={{ width: 'auto' }} onClick={onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primary" style={{ width: 'auto' }} disabled={submitting}>
              {submitting
                ? t('propertyForm.saving')
                : isEdit
                ? t('propertyForm.saveChanges')
                : t('propertyForm.publishProperty')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default PropertyFormModal;
