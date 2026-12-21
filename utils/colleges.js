const COLLEGES = [
  // Indore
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
  // Bhopal
  {
    slug: "manit-bhopal",
    name: "MANIT Bhopal",
    shortName: "MANIT Bhopal",
    area: "Link Road No. 3, Near Kali Mata Mandir, Bhopal",
    city: "Bhopal",
    lat: 23.2167,
    lng: 77.4086,
    keywords: ["manit", "maulana azad", "bhopal", "mata mandir", "new market"],
  },
  {
    slug: "rgpv-bhopal",
    name: "RGPV Bhopal",
    shortName: "RGPV Bhopal",
    area: "Airport Bypass Road, Gandhi Nagar, Bhopal",
    city: "Bhopal",
    lat: 23.3102,
    lng: 77.3619,
    keywords: ["rgpv", "gandhi nagar", "airport road", "bhopal"],
  },
  {
    slug: "lnct-bhopal",
    name: "LNCT Bhopal",
    shortName: "LNCT Bhopal",
    area: "Raisen Road, Kalchuri Nagar, Bhopal",
    city: "Bhopal",
    lat: 23.2512,
    lng: 77.5256,
    keywords: ["lnct", "raisen road", "bhopal", "kalchuri nagar"],
  },
  // Ujjain
  {
    slug: "vikram-ujjain",
    name: "Vikram University Ujjain",
    shortName: "Vikram Univ",
    area: "Kothi Road, Madhav Nagar, Ujjain",
    city: "Ujjain",
    lat: 23.1605,
    lng: 75.7924,
    keywords: ["vikram university", "ujjain", "madhav nagar", "kothi road"],
  },
  {
    slug: "uec-ujjain",
    name: "Ujjain Engineering College (UEC)",
    shortName: "UEC Ujjain",
    area: "Indore Road, Vasant Vihar, Ujjain",
    city: "Ujjain",
    lat: 23.1449,
    lng: 75.7932,
    keywords: ["uec", "ujjain engineering", "vasant vihar", "ujjain"],
  },
  // Pune
  {
    slug: "coep-pune",
    name: "COEP Technological University",
    shortName: "COEP Pune",
    area: "Shivajinagar, Pune",
    city: "Pune",
    lat: 18.5293,
    lng: 73.8565,
    keywords: ["coep", "shivajinagar", "pune", "deccan"],
  },
  {
    slug: "mit-wpu-pune",
    name: "MIT-WPU Pune",
    shortName: "MIT-WPU",
    area: "Kothrud, Paud Road, Pune",
    city: "Pune",
    lat: 18.5186,
    lng: 73.8147,
    keywords: ["mit-wpu", "mit wpu", "kothrud", "paud road", "pune"],
  },
  // Delhi NCR
  {
    slug: "du-north",
    name: "Delhi University (North Campus)",
    shortName: "DU North",
    area: "GTB Nagar / Kamla Nagar, Delhi",
    city: "Delhi NCR",
    lat: 28.6881,
    lng: 77.2116,
    keywords: ["delhi university", "du", "north campus", "gtb nagar", "kamla nagar", "delhi"],
  },
  {
    slug: "iit-delhi",
    name: "IIT Delhi",
    shortName: "IIT Delhi",
    area: "Hauz Khas / Jia Sarai, New Delhi",
    city: "Delhi NCR",
    lat: 28.5459,
    lng: 77.1926,
    keywords: ["iit delhi", "hauz khas", "jia sarai", "katwaria sarai", "delhi"],
  },
];

const CITIES = [...new Set(COLLEGES.map((c) => c.city))];
const STAY_TYPES = ["Room", "PG", "Hostel", "Flat / Apartment"];
const GENDER_PREFERENCES = ["Any", "Boys", "Girls", "Unisex", "Co-ed"];
const AMENITY_OPTIONS = ["WiFi", "Food / Mess", "AC", "Laundry", "Parking", "24x7 Security"];
const FURNISHING_OPTIONS = ["Fully Furnished", "Semi-Furnished", "Unfurnished"];

function findCollege(value) {
  if (!value) return null;
  const normalized = String(value).trim().toLowerCase();
  return (
    COLLEGES.find(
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
  if (lat === 0 && lng === 0) return null;
  return haversineKm(college.lat, college.lng, lat, lng);
}

module.exports = {
  INDORE_COLLEGES: COLLEGES,
  COLLEGES,
  CITIES,
  STAY_TYPES,
  GENDER_PREFERENCES,
  AMENITY_OPTIONS,
  FURNISHING_OPTIONS,
  findCollege,
  haversineKm,
  getListingDistanceKm,
};
