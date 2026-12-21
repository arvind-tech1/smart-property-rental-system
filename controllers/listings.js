const mongoose = require("mongoose");
const Listing = require("../models/listing.js");
const Favourite = require("../models/favourite.js");
const {
  COLLEGES,
  CITIES,
  STAY_TYPES,
  GENDER_PREFERENCES,
  AMENITY_OPTIONS,
  FURNISHING_OPTIONS,
  findCollege,
  getListingDistanceKm,
} = require("../utils/colleges.js");

const DEFAULT_IMAGE = {
  url: "https://images.unsplash.com/photo-1625505826533-5c80aca7d157?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTJ8fGdvYXxlbnwwfHwwfHx8MA%3D%3D&auto=format&fit=crop&w=800&q=60",
  filename: "default_listing_image",
};

function parseBoolField(val, fallback = false) {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    const v = val.trim().toLowerCase();
    if (v === "true" || v === "on" || v === "1" || v === "yes") return true;
    if (v === "false" || v === "0" || v === "no") return false;
  }
  return fallback;
}

function normalizeListingFields(data) {
  for (const field of [
    "category",
    "stayType",
    "nearbyCollege",
    "genderPreference",
    "contactPhone",
    "contactEmail",
    "address",
    "furnishing",
    "rules",
  ]) {
    if (!data[field] || !String(data[field]).trim()) {
      delete data[field];
    } else {
      data[field] = String(data[field]).trim();
    }
  }

  if (data.securityDeposit === "" || data.securityDeposit == null) {
    data.securityDeposit = 0;
  } else {
    data.securityDeposit = Number(data.securityDeposit) || 0;
  }

  if (data.availableRooms === "" || data.availableRooms == null) {
    data.availableRooms = 1;
  } else {
    data.availableRooms = Math.max(0, Number(data.availableRooms) || 0);
  }

  data.foodAvailable = parseBoolField(data.foodAvailable, false);
  data.availability = data.availability !== undefined ? parseBoolField(data.availability, true) : true;

  if (typeof data.amenities === "string") {
    data.amenities = data.amenities
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (Array.isArray(data.amenities)) {
    data.amenities = data.amenities.map((s) => String(s).trim()).filter(Boolean);
  } else {
    data.amenities = [];
  }
  return data;
}

function computeRatingStats(reviews) {
  if (!Array.isArray(reviews) || reviews.length === 0) {
    return { avgRating: null, reviewCount: 0 };
  }
  const ratings = reviews.map((r) => Number(r.rating)).filter((n) => Number.isFinite(n) && n > 0);
  if (ratings.length === 0) return { avgRating: null, reviewCount: 0 };
  const sum = ratings.reduce((a, b) => a + b, 0);
  return {
    avgRating: Number((sum / ratings.length).toFixed(1)),
    reviewCount: ratings.length,
  };
}

async function queryPublicProperties({
  q = "",
  city = "",
  college = "",
  stayType = "",
  gender = "",
  facilities = [],
  minPrice = null,
  maxPrice = null,
  sort = "",
  page = 1,
  limit = 9,
} = {}) {
  const selectedCollege = findCollege(college);
  const selectedCity = CITIES.includes(city) ? city : selectedCollege ? selectedCollege.city : "";
  const selectedStayType = [...STAY_TYPES, "Flat"].includes(stayType) ? stayType : "";
  const selectedGender = GENDER_PREFERENCES.includes(gender) ? gender : "";
  const selectedFacilities = (Array.isArray(facilities) ? facilities : [facilities])
    .map((f) => String(f || "").trim())
    .filter(Boolean);
  const parsedMin = minPrice !== "" && minPrice != null && Number(minPrice) >= 0 ? Number(minPrice) : null;
  const parsedMax = maxPrice !== "" && maxPrice != null && Number(maxPrice) > 0 ? Number(maxPrice) : null;

  const escapeRegex = (text) => text.replace(/[-\\/\\^$*+?.()|[\]{}]/g, "\\$&");

  // Public listings must only return approved and available properties (backward-compatible for legacy docs)
  const mongoFilter = {
    availability: { $ne: false },
    $and: [
      {
        $or: [
          { approvalStatus: "Approved" },
          { approvalStatus: { $exists: false } },
        ],
      },
    ],
  };

  if (q && q.trim().length > 0) {
    const regex = new RegExp(escapeRegex(q.trim()), "i");
    mongoFilter.$and.push({
      $or: [
        { title: regex },
        { location: regex },
        { address: regex },
        { country: regex },
        { nearbyCollege: regex },
        { stayType: regex },
        { description: regex },
      ],
    });
  }

  if (selectedStayType) {
    if (selectedStayType === "Flat" || selectedStayType === "Flat / Apartment") {
      mongoFilter.stayType = { $in: ["Flat", "Flat / Apartment"] };
    } else {
      mongoFilter.stayType = selectedStayType;
    }
  }

  if (selectedGender) {
    if (selectedGender === "Unisex" || selectedGender === "Co-ed") {
      mongoFilter.genderPreference = { $in: ["Unisex", "Co-ed", "Any"] };
    } else {
      mongoFilter.genderPreference = selectedGender;
    }
  }

  if (selectedFacilities.length > 0) {
    mongoFilter.amenities = { $all: selectedFacilities };
  }

  if (parsedMin != null || parsedMax != null) {
    mongoFilter.price = {};
    if (parsedMin != null) mongoFilter.price.$gte = parsedMin;
    if (parsedMax != null) mongoFilter.price.$lte = parsedMax;
  }

  let items = await Listing.find(mongoFilter)
    .populate("reviews", "rating")
    .sort({ _id: -1 })
    .lean();

  if (selectedCity && !selectedCollege) {
    const cityColleges = COLLEGES.filter((c) => c.city === selectedCity);
    const cityRegex = new RegExp(escapeRegex(selectedCity), "i");
    items = items.filter((item) => {
      const tagged = findCollege(item.nearbyCollege);
      if (tagged && tagged.city === selectedCity) return true;
      if (
        cityRegex.test(item.location || "") ||
        cityRegex.test(item.address || "") ||
        cityRegex.test(item.title || "") ||
        cityRegex.test(item.description || "")
      ) {
        return true;
      }
      return cityColleges.some((c) => {
        const d = getListingDistanceKm(item, c);
        return d != null && d <= 15;
      });
    });
  }

  if (selectedCollege) {
    items = items
      .map((item) => {
        const distKm = getListingDistanceKm(item, selectedCollege);
        const haystack = `${item.nearbyCollege || ""} ${item.title || ""} ${item.location || ""} ${item.address || ""} ${item.description || ""}`.toLowerCase();
        const textMatched =
          haystack.includes(selectedCollege.name.toLowerCase()) ||
          haystack.includes(selectedCollege.shortName.toLowerCase()) ||
          selectedCollege.keywords.some((kw) => haystack.includes(kw));
        const withinRadius = distKm != null && distKm <= 10;
        return {
          ...item,
          ...computeRatingStats(item.reviews),
          distanceKm: distKm != null ? Number(distKm.toFixed(1)) : null,
          _collegeMatch: textMatched || withinRadius,
        };
      })
      .filter((item) => item._collegeMatch);
  } else {
    items = items.map((item) => {
      const taggedCollege = findCollege(item.nearbyCollege);
      const distKm = taggedCollege ? getListingDistanceKm(item, taggedCollege) : null;
      return {
        ...item,
        ...computeRatingStats(item.reviews),
        distanceKm: distKm != null ? Number(distKm.toFixed(1)) : null,
      };
    });
  }

  if (sort === "price_asc") {
    items.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  } else if (sort === "price_desc") {
    items.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
  } else if (selectedCollege) {
    items.sort((a, b) => {
      if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
      if (a.distanceKm != null) return -1;
      if (b.distanceKm != null) return 1;
      return 0;
    });
  }

  const totalCount = items.length;
  const safeLimit = Math.max(1, Number(limit) || 9);
  const totalPages = Math.max(1, Math.ceil(totalCount / safeLimit));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (currentPage - 1) * safeLimit;
  const paginated = items.slice(start, start + safeLimit);

  return {
    properties: paginated,
    allMatching: items,
    totalCount,
    currentPage,
    totalPages,
    selectedCity,
    selectedCollege,
    selectedCollegeSlug: selectedCollege ? selectedCollege.slug : "",
    selectedStayType,
    selectedGender,
    selectedFacilities,
    selectedMinPrice: parsedMin,
    selectedMaxPrice: parsedMax,
    selectedSort: sort || "",
  };
}

module.exports.queryPublicProperties = queryPublicProperties;

module.exports.homePage = async (req, res) => {
  const result = await queryPublicProperties({ page: 1, limit: 6 });

  let favouriteIdSet = new Set();
  if (req.isAuthenticated() && req.user && req.user.role === "student") {
    const favs = await Favourite.find({ student: req.user._id }).select("property").lean();
    favouriteIdSet = new Set(favs.map((f) => String(f.property)));
  }

  const cityStats = CITIES.map((cityName) => ({
    name: cityName,
    collegeCount: COLLEGES.filter((c) => c.city === cityName).length,
  }));

  res.render("home.ejs", {
    featuredProperties: result.properties,
    totalAvailableCount: result.totalCount,
    favouriteIdSet,
    cities: CITIES,
    cityStats,
    colleges: COLLEGES,
    stayTypes: STAY_TYPES,
    pageTitle: "SmartRent | Find Your Perfect Student Stay, PG & Hostel",
    metaDescription:
      "Discover verified, affordable PGs, hostels, flats and rooms near top colleges across Indore, Bhopal, Ujjain, Pune and Delhi NCR.",
  });
};

module.exports.index = async (req, res) => {
  const { q, city, college, stayType, gender, facilities, minPrice, maxPrice, sort, page } = req.query;

  const result = await queryPublicProperties({
    q,
    city,
    college,
    stayType,
    gender,
    facilities,
    minPrice,
    maxPrice,
    sort,
    page: page || 1,
    limit: 9,
  });

  let favouriteIdSet = new Set();
  if (req.isAuthenticated() && req.user && req.user.role === "student") {
    const favs = await Favourite.find({ student: req.user._id }).select("property").lean();
    favouriteIdSet = new Set(favs.map((f) => String(f.property)));
  }

  const visibleColleges = result.selectedCity
    ? COLLEGES.filter((c) => c.city === result.selectedCity)
    : COLLEGES.filter((c) => c.city === "Indore");

  res.render("listings/index.ejs", {
    allListings: result.properties,
    totalCount: result.totalCount,
    currentPage: result.currentPage,
    totalPages: result.totalPages,
    favouriteIdSet,
    q: q || "",
    cities: CITIES,
    colleges: COLLEGES,
    visibleColleges,
    stayTypes: STAY_TYPES,
    genderPreferences: GENDER_PREFERENCES,
    amenityOptions: AMENITY_OPTIONS,
    selectedCity: result.selectedCity,
    selectedCollege: result.selectedCollege,
    selectedCollegeSlug: result.selectedCollegeSlug,
    selectedStayType: result.selectedStayType,
    selectedGender: result.selectedGender,
    selectedFacilities: result.selectedFacilities,
    selectedMinPrice: result.selectedMinPrice,
    selectedMaxPrice: result.selectedMaxPrice,
    selectedSort: result.selectedSort,
    basePath: req.path === "/properties" ? "/properties" : "/listings",
    pageTitle: result.selectedCollege
      ? `Stays near ${result.selectedCollege.name} - SmartRent`
      : result.selectedCity
      ? `PGs, Hostels & Rooms in ${result.selectedCity} - SmartRent`
      : "Explore Properties - SmartRent",
    metaDescription:
      "Search and filter verified student PGs, hostels, rental rooms and flats by rent, gender preference, facilities, and distance from college.",
  });
};

module.exports.publicApiList = async (req, res) => {
  const { q, city, college, stayType, gender, facilities, minPrice, maxPrice, sort, page, limit } = req.query;
  const result = await queryPublicProperties({
    q,
    city,
    college,
    stayType,
    gender,
    facilities,
    minPrice,
    maxPrice,
    sort,
    page: page || 1,
    limit: Math.min(50, Number(limit) || 20),
  });

  // Expose strictly public, sanitized property data (never expose private owner contact/tokens)
  const sanitized = result.properties.map((p) => ({
    _id: p._id,
    title: p.title,
    description: p.description,
    propertyType: p.stayType || p.category || "Room",
    monthlyRent: p.price,
    securityDeposit: p.securityDeposit || 0,
    location: p.location,
    nearbyCollege: p.nearbyCollege || "",
    genderPreference: p.genderPreference || "Any",
    facilities: p.amenities || [],
    foodAvailable: Boolean(p.foodAvailable),
    furnishing: p.furnishing || "Semi-Furnished",
    availableRooms: p.availableRooms ?? 1,
    availability: p.availability !== false,
    image: p.image?.url || DEFAULT_IMAGE.url,
    images: (p.images && p.images.length > 0 ? p.images : [p.image]).filter(Boolean).map((img) => img.url),
    avgRating: p.avgRating,
    reviewCount: p.reviewCount,
    distanceKm: p.distanceKm,
  }));

  res.json({
    totalCount: result.totalCount,
    page: result.currentPage,
    totalPages: result.totalPages,
    properties: sanitized,
  });
};

module.exports.renderNewForm = (req, res) => {
  res.render("listings/new.ejs", {
    cities: CITIES,
    colleges: COLLEGES,
    stayTypes: STAY_TYPES,
    genderPreferences: GENDER_PREFERENCES,
    amenityOptions: AMENITY_OPTIONS,
    furnishingOptions: FURNISHING_OPTIONS,
    ownerDefaults: {
      phone: req.user?.phone || "",
      email: req.user?.email || "",
    },
    pageTitle: "Add New Property - SmartRent",
  });
};

module.exports.myListings = async (req, res) => {
  res.redirect("/owner/dashboard#properties");
};

function extractUploadedImages(req) {
  const collected = [];
  if (req.file) {
    collected.push({ url: req.file.path, filename: req.file.filename });
  }
  if (req.files) {
    if (Array.isArray(req.files)) {
      for (const f of req.files) {
        collected.push({ url: f.path, filename: f.filename });
      }
    } else {
      const singleArr = req.files["listing[image]"] || [];
      const multiArr = req.files["listing[images]"] || [];
      for (const f of [...singleArr, ...multiArr]) {
        collected.push({ url: f.path, filename: f.filename });
      }
    }
  }
  return collected;
}

module.exports.createListing = async (req, res) => {
  const listingData = normalizeListingFields({ ...req.body.listing });
  const uploaded = extractUploadedImages(req).slice(0, 4);

  if (uploaded.length > 0) {
    listingData.image = uploaded[0];
    listingData.images = uploaded;
  } else {
    listingData.image = DEFAULT_IMAGE;
    listingData.images = [DEFAULT_IMAGE];
  }

  const newListing = new Listing(listingData);
  newListing.owner = req.user._id;
  newListing.approvalStatus = "Approved";
  await newListing.save();

  req.flash("success", `Successfully published your property with ${uploaded.length || 1} photo(s)!`);
  res.redirect("/owner/dashboard#properties");
};

module.exports.showListing = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Cannot find that property!");
    return res.redirect("/properties");
  }

  const listing = await Listing.findById(id)
    .populate({
      path: "reviews",
      populate: {
        path: "author",
        select: "username fullName",
      },
    })
    .populate("owner", "username fullName city isVerified");

  if (!listing) {
    req.flash("error", "Cannot find that property!");
    return res.redirect("/properties");
  }

  const isOwnerViewer = req.isAuthenticated() && req.user && listing.owner && req.user._id.equals(listing.owner._id);
  const isAdminViewer = req.isAuthenticated() && req.user && req.user.role === "admin";
  if ((listing.approvalStatus === "Rejected" || listing.approvalStatus === "Pending") && !isOwnerViewer && !isAdminViewer) {
    req.flash("error", "This property is currently not available.");
    return res.redirect("/properties");
  }

  // Track property view analytics safely
  Listing.findByIdAndUpdate(id, { $inc: { views: 1 } }).catch(() => {});

  let isFavourited = false;
  if (req.isAuthenticated() && req.user && req.user.role === "student") {
    const fav = await Favourite.findOne({ student: req.user._id, property: listing._id }).select("_id");
    isFavourited = Boolean(fav);
  }

  const galleryImages = [];
  if (Array.isArray(listing.images) && listing.images.length > 0) {
    for (const img of listing.images) {
      if (img && img.url) galleryImages.push(img.url);
    }
  }
  const primaryImg = listing.image
    ? typeof listing.image === "string"
      ? listing.image
      : listing.image.url
    : null;
  if (primaryImg && !galleryImages.includes(primaryImg)) {
    galleryImages.unshift(primaryImg);
  }
  if (galleryImages.length === 0) {
    galleryImages.push(DEFAULT_IMAGE.url);
  }

  const ratingStats = computeRatingStats(listing.reviews);
  const nearbyCollegeInfo = findCollege(listing.nearbyCollege);
  const distanceKm = nearbyCollegeInfo ? getListingDistanceKm(listing, nearbyCollegeInfo) : null;

  res.render("listings/show.ejs", {
    listing,
    galleryImages,
    avgRating: ratingStats.avgRating,
    reviewCount: ratingStats.reviewCount,
    isFavourited,
    requestedAction: req.query.action || "",
    nearbyCollegeInfo,
    distanceKm: distanceKm != null ? Number(distanceKm.toFixed(1)) : null,
    pageTitle: `${listing.title} - SmartRent`,
    metaDescription: `${listing.stayType || "Property"} in ${listing.location || "India"} for ₹${listing.price || 0}/month. ${(listing.description || "").slice(0, 120)}`,
  });
};

module.exports.renderEditForm = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Cannot find that property!");
    return res.redirect("/properties");
  }

  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Cannot find that property!");
    return res.redirect("/properties");
  }

  res.render("listings/edit.ejs", {
    listing,
    cities: CITIES,
    colleges: COLLEGES,
    stayTypes: STAY_TYPES,
    genderPreferences: GENDER_PREFERENCES,
    amenityOptions: AMENITY_OPTIONS,
    furnishingOptions: FURNISHING_OPTIONS,
    pageTitle: `Edit ${listing.title} - SmartRent`,
  });
};

module.exports.updateListing = async (req, res) => {
  const { id } = req.params;
  const raw = { ...req.body.listing };
  delete raw.image;
  delete raw.images;

  const unsetFields = {};
  for (const field of [
    "category",
    "stayType",
    "nearbyCollege",
    "genderPreference",
    "contactPhone",
    "contactEmail",
    "address",
    "furnishing",
    "rules",
  ]) {
    if (!raw[field] || !String(raw[field]).trim()) {
      delete raw[field];
      unsetFields[field] = "";
    }
  }

  const updates = normalizeListingFields(raw);
  const updateQuery = { $set: updates };
  if (Object.keys(unsetFields).length > 0) {
    updateQuery.$unset = unsetFields;
  }

  const listing = await Listing.findByIdAndUpdate(id, updateQuery, {
    new: true,
    runValidators: true,
  });

  if (!listing) {
    req.flash("error", "Cannot find that property!");
    return res.redirect("/properties");
  }

  const uploaded = extractUploadedImages(req);
  const rawDelete = req.body.deleteImages;
  const deleteSet = new Set(
    Array.isArray(rawDelete) ? rawDelete : rawDelete ? [rawDelete] : []
  );

  // Build existing gallery safely
  let currentGallery = Array.isArray(listing.images) && listing.images.length > 0
    ? listing.images.map((img) => ({ url: img.url, filename: img.filename }))
    : listing.image && listing.image.url
    ? [{ url: listing.image.url, filename: listing.image.filename }]
    : [];

  if (deleteSet.size > 0) {
    currentGallery = currentGallery.filter(
      (img) => !deleteSet.has(img.url) && !deleteSet.has(img.filename)
    );
  }

  let combined = [...currentGallery, ...uploaded];
  let cappedNotice = "";
  if (combined.length > 4) {
    combined = combined.slice(0, 4);
    cappedNotice = " (Maximum 4 photos allowed per listing — extra photos were skipped.)";
  }

  if (combined.length > 0) {
    listing.image = combined[0];
    listing.images = combined;
  } else {
    listing.image = DEFAULT_IMAGE;
    listing.images = [DEFAULT_IMAGE];
  }
  await listing.save();

  req.flash("success", `Successfully updated the property!${cappedNotice}`);
  res.redirect(`/properties/${id}`);
};

module.exports.toggleAvailability = async (req, res) => {
  const { id } = req.params;
  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Property not found.");
    return res.redirect("/owner/dashboard#properties");
  }
  listing.availability = listing.availability === false ? true : false;
  await listing.save();
  req.flash("success", `Property marked as ${listing.availability ? "Available" : "Unavailable"}.`);
  return res.redirect("/owner/dashboard#properties");
};

module.exports.reportListing = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Property not found.");
    return res.redirect("/properties");
  }
  const reason = (req.body.reason || "Inaccurate or suspicious listing").trim().slice(0, 300);
  const listing = await Listing.findByIdAndUpdate(id, {
    $push: {
      reports: {
        reporter: req.user._id,
        reason,
      },
    },
  });
  if (!listing) {
    req.flash("error", "Property not found.");
    return res.redirect("/properties");
  }
  req.flash("success", "Thank you. This listing has been reported for admin review.");
  return res.redirect(`/properties/${id}`);
};

module.exports.destroyListing = async (req, res) => {
  const { id } = req.params;
  await Listing.findByIdAndDelete(id);
  req.flash("success", "Successfully deleted the property!");
  res.redirect("/owner/dashboard#properties");
};
