const INDORE_COLLEGES = [
  {
    slug: "medicaps",
    name: "Medi-Caps University",
    shortName: "Medi-Caps",
    area: "Pigdamber, Rau, Indore",
    city: "Indore",
    lat: 22.6209,
    lng: 75.8037,
    keywords: ["medicaps", "medi-caps", "rau", "pigdamber", "ab road"],
  },
  {
    slug: "iiti",
    name: "IIT Indore",
    shortName: "IIT Indore",
    area: "Simrol, Khandwa Road, Indore",
    city: "Indore",
    lat: 22.5204,
    lng: 75.9207,
    keywords: ["iit indore", "iiti", "simrol", "khandwa road"],
  },
  {
    slug: "davv",
    name: "DAVV (Takshashila Campus)",
    shortName: "DAVV Indore",
    area: "Bhawarkua / Khandwa Road, Indore",
    city: "Indore",
    lat: 22.6812,
    lng: 75.8798,
    keywords: ["davv", "takshashila", "bhawarkua", "bhanwarkuan", "khandwa road"],
  },
  {
    slug: "sgsits",
    name: "SGSITS Indore",
    shortName: "SGSITS",
    area: "Park Road, Vallabh Nagar, Indore",
    city: "Indore",
    lat: 22.7252,
    lng: 75.8717,
    keywords: ["sgsits", "park road", "vallabh nagar", "race course", "palasia"],
  },
  {
    slug: "acropolis",
    name: "Acropolis Institute",
    shortName: "Acropolis",
    area: "Manglia Bypass, Indore",
    city: "Indore",
    lat: 22.8208,
    lng: 75.9432,
    keywords: ["acropolis", "manglia", "bypass", "dewas naka"],
  },
];

const STAY_TYPES = ["Room", "PG", "Hostel", "Flat / Apartment"];
const GENDER_PREFERENCES = ["Any", "Boys", "Girls", "Co-ed"];
const AMENITY_OPTIONS = ["WiFi", "Food / Mess", "AC", "Laundry", "Parking", "24x7 Security"];

function findCollege(value) {
  if (!value) return null;
  const normalized = String(value).trim().toLowerCase();
  return (
    INDORE_COLLEGES.find(
      (c) =>
        c.slug === normalized ||
        c.name.toLowerCase() === normalized ||
        c.shortName.toLowerCase() === normalized
    ) || null
  );
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getListingDistanceKm(listing, college) {
  if (!college || !listing?.geometry?.coordinates || listing.geometry.coordinates.length !== 2) {
    return null;
  }
  const [lng, lat] = listing.geometry.coordinates.map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  // Treat [0, 0] as unset coordinates
  if (lat === 0 && lng === 0) return null;
  return haversineKm(college.lat, college.lng, lat, lng);
}

module.exports = {
  INDORE_COLLEGES,
  STAY_TYPES,
  GENDER_PREFERENCES,
  AMENITY_OPTIONS,
  findCollege,
  haversineKm,
  getListingDistanceKm,
};
