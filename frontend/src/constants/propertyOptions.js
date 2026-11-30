export const PROPERTY_TYPES = ['Room', 'Flat', 'Hostel', 'Apartment', 'House', 'PG'];

export const FURNISHING_OPTIONS = ['Unfurnished', 'Semi-Furnished', 'Fully Furnished'];

export const TENANT_OPTIONS = ['Any', 'Students', 'Family', 'Working Professionals', 'Bachelors'];

export const FACILITIES_LIST = [
  'WiFi',
  'Parking',
  'Water Supply',
  '24/7 Electricity',
  'Hot Water',
  'Kitchen',
  'Laundry',
  'Security / CCTV',
  'Balcony',
  'AC',
  'Attached Bathroom',
  'Study Table'
];

export const NEPAL_CITY_COORDS = {
  kathmandu: { lat: 27.7172, lng: 85.3240 },
  lalitpur: { lat: 27.6588, lng: 85.3247 },
  patan: { lat: 27.6644, lng: 85.3188 },
  bhaktapur: { lat: 27.6710, lng: 85.4298 },
  pokhara: { lat: 28.2096, lng: 83.9856 },
  biratnagar: { lat: 26.4525, lng: 87.2718 },
  chitwan: { lat: 27.5291, lng: 84.3542 },
  bharatpur: { lat: 27.6766, lng: 84.4359 },
  butwal: { lat: 27.7006, lng: 83.4484 },
  dharan: { lat: 26.8065, lng: 87.2846 }
};

export const getFallbackCityCoords = (city = '') => {
  const key = city.trim().toLowerCase();
  for (const [name, coords] of Object.entries(NEPAL_CITY_COORDS)) {
    if (key.includes(name)) return coords;
  }
  return NEPAL_CITY_COORDS.kathmandu;
};
