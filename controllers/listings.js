const mongoose = require("mongoose");
const Listing = require("../models/listing.js");
const {
  COLLEGES,
  CITIES,
  STAY_TYPES,
  GENDER_PREFERENCES,
  AMENITY_OPTIONS,
  findCollege,
  getListingDistanceKm,
} = require("../utils/colleges.js");

const DEFAULT_IMAGE = {
  url: "https://images.unsplash.com/photo-1625505826533-5c80aca7d157?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTJ8fGdvYXxlbnwwfHwwfHx8MA%3D%3D&auto=format&fit=crop&w=800&q=60",
  filename: "default_listing_image",
};

function normalizeListingFields(data) {
  for (const field of ["category", "stayType", "nearbyCollege", "genderPreference", "contactPhone", "contactEmail"]) {
    if (!data[field] || !String(data[field]).trim()) {
      delete data[field];
    } else {
      data[field] = String(data[field]).trim();
    }
  }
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

module.exports.index = async (req, res) => {
  const { q, city, college, stayType, maxPrice } = req.query;
  const selectedCollege = findCollege(college);
  const selectedCity = CITIES.includes(city) ? city : (selectedCollege ? selectedCollege.city : "");
  const selectedStayType = STAY_TYPES.includes(stayType) ? stayType : "";
  const parsedMaxPrice = maxPrice && Number(maxPrice) > 0 ? Number(maxPrice) : null;

  const escapeRegex = (text) => text.replace(/[-\\/\\^$*+?.()|[\]{}]/g, "\\$&");

  const mongoFilter = {};
  if (q && q.trim().length > 0) {
    const regex = new RegExp(escapeRegex(q.trim()), "i");
    mongoFilter.$or = [
      { title: regex },
      { location: regex },
      { country: regex },
      { nearbyCollege: regex },
      { stayType: regex },
      { description: regex },
    ];
  }
  if (selectedStayType) {
    mongoFilter.stayType = selectedStayType;
  }
  if (parsedMaxPrice != null) {
    mongoFilter.price = { $lte: parsedMaxPrice };
  }

  let allListings = await Listing.find(mongoFilter).lean();

  if (selectedCity && !selectedCollege) {
    const cityColleges = COLLEGES.filter((c) => c.city === selectedCity);
    const cityRegex = new RegExp(escapeRegex(selectedCity), "i");
    allListings = allListings.filter((item) => {
      const tagged = findCollege(item.nearbyCollege);
      if (tagged && tagged.city === selectedCity) return true;
      if (cityRegex.test(item.location || "") || cityRegex.test(item.title || "") || cityRegex.test(item.description || "")) {
        return true;
      }
      return cityColleges.some((c) => {
        const d = getListingDistanceKm(item, c);
        return d != null && d <= 15;
      });
    });
  }

  // Apply college-wise filtering (by tagged nearbyCollege, text match, or within 10km radius)
  if (selectedCollege) {
    allListings = allListings
      .map((item) => {
        const distKm = getListingDistanceKm(item, selectedCollege);
        const haystack = `${item.nearbyCollege || ""} ${item.title || ""} ${item.location || ""} ${item.description || ""}`.toLowerCase();
        const textMatched =
          haystack.includes(selectedCollege.name.toLowerCase()) ||
          haystack.includes(selectedCollege.shortName.toLowerCase()) ||
          selectedCollege.keywords.some((kw) => haystack.includes(kw));
        const withinRadius = distKm != null && distKm <= 10;
        return {
          ...item,
          distanceKm: distKm != null ? Number(distKm.toFixed(1)) : null,
          _collegeMatch: textMatched || withinRadius,
        };
      })
      .filter((item) => item._collegeMatch)
      .sort((a, b) => {
        if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
        if (a.distanceKm != null) return -1;
        if (b.distanceKm != null) return 1;
        return 0;
      });
  } else {
    allListings = allListings.map((item) => {
      const taggedCollege = findCollege(item.nearbyCollege);
      const distKm = taggedCollege ? getListingDistanceKm(item, taggedCollege) : null;
      return {
        ...item,
        distanceKm: distKm != null ? Number(distKm.toFixed(1)) : null,
      };
    });
  }

  const visibleColleges = selectedCity ? COLLEGES.filter((c) => c.city === selectedCity) : COLLEGES.filter((c) => c.city === "Indore");

  res.render("listings/index.ejs", {
    allListings,
    q: q || "",
    cities: CITIES,
    colleges: COLLEGES,
    visibleColleges,
    stayTypes: STAY_TYPES,
    selectedCity,
    selectedCollege,
    selectedCollegeSlug: selectedCollege ? selectedCollege.slug : "",
    selectedStayType,
    selectedMaxPrice: parsedMaxPrice,
  });
};

module.exports.renderNewForm = (req, res) => {
  res.render("listings/new.ejs", {
    cities: CITIES,
    colleges: COLLEGES,
    stayTypes: STAY_TYPES,
    genderPreferences: GENDER_PREFERENCES,
    amenityOptions: AMENITY_OPTIONS,
    ownerDefaults: {
      phone: req.user?.phone || "",
      email: req.user?.email || "",
    },
  });
};

module.exports.myListings = async (req, res) => {
  const Booking = require("../models/booking.js");
  const myListings = await Listing.find({ owner: req.user._id }).sort({ _id: -1 }).lean();
  const listingIds = myListings.map((l) => l._id);
  const bookings = listingIds.length
    ? await Booking.find({ listing: { $in: listingIds } }).select("listing status").lean()
    : [];

  const countsByListing = {};
  for (const b of bookings) {
    const key = String(b.listing);
    if (!countsByListing[key]) countsByListing[key] = { pending: 0, total: 0 };
    countsByListing[key].total += 1;
    if (b.status === "Pending") countsByListing[key].pending += 1;
  }

  res.render("listings/my.ejs", { myListings, countsByListing });
};

module.exports.createListing = async (req, res) => {
  const listingData = normalizeListingFields({ ...req.body.listing });

  if (req.file) {
    listingData.image = { url: req.file.path, filename: req.file.filename };
  } else {
    listingData.image = DEFAULT_IMAGE;
  }

  const newListing = new Listing(listingData);
  newListing.owner = req.user._id;
  await newListing.save();

  req.flash("success", "Successfully created a new listing!");
  res.redirect("/owner/dashboard#properties");
};

module.exports.showListing = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Cannot find that listing!");
    return res.redirect("/listings");
  }

  const listing = await Listing.findById(id)
    .populate({
      path: "reviews",
      populate: {
        path: "author",
      },
    })
    .populate("owner");

  if (!listing) {
    req.flash("error", "Cannot find that listing!");
    return res.redirect("/listings");
  }

  let isFavourited = false;
  if (req.isAuthenticated() && req.user && req.user.role === "student") {
    const Favourite = require("../models/favourite.js");
    const fav = await Favourite.findOne({ student: req.user._id, property: listing._id }).select("_id");
    isFavourited = Boolean(fav);
  }

  const nearbyCollegeInfo = findCollege(listing.nearbyCollege);
  const distanceKm = nearbyCollegeInfo ? getListingDistanceKm(listing, nearbyCollegeInfo) : null;

  res.render("listings/show.ejs", {
    listing,
    isFavourited,
    nearbyCollegeInfo,
    distanceKm: distanceKm != null ? Number(distanceKm.toFixed(1)) : null,
  });
};

module.exports.renderEditForm = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Cannot find that listing!");
    return res.redirect("/listings");
  }

  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Cannot find that listing!");
    return res.redirect("/listings");
  }

  res.render("listings/edit.ejs", {
    listing,
    cities: CITIES,
    colleges: COLLEGES,
    stayTypes: STAY_TYPES,
    genderPreferences: GENDER_PREFERENCES,
    amenityOptions: AMENITY_OPTIONS,
  });
};

module.exports.updateListing = async (req, res) => {
  const { id } = req.params;
  const raw = { ...req.body.listing };
  delete raw.image;

  const unsetFields = {};
  for (const field of ["category", "stayType", "nearbyCollege", "genderPreference", "contactPhone", "contactEmail"]) {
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
    req.flash("error", "Cannot find that listing!");
    return res.redirect("/listings");
  }

  if (req.file) {
    listing.image = { url: req.file.path, filename: req.file.filename };
    await listing.save();
  }

  req.flash("success", "Successfully updated the listing!");
  res.redirect(`/listings/${id}`);
};

module.exports.destroyListing = async (req, res) => {
  const { id } = req.params;
  await Listing.findByIdAndDelete(id);
  req.flash("success", "Successfully deleted the listing!");
  res.redirect("/owner/dashboard#properties");
};
