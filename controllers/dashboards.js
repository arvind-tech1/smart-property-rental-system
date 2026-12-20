const mongoose = require("mongoose");
const Listing = require("../models/listing.js");
const Booking = require("../models/booking.js");
const Favourite = require("../models/favourite.js");
const User = require("../models/user.js");
const {
  COLLEGES,
  CITIES,
  STAY_TYPES,
  GENDER_PREFERENCES,
  AMENITY_OPTIONS,
  findCollege,
  getListingDistanceKm,
} = require("../utils/colleges.js");

function filterListings({ allListings, q, city, college, stayType, maxPrice }) {
  const selectedCollege = findCollege(college);
  const selectedCity = CITIES.includes(city) ? city : selectedCollege ? selectedCollege.city : "";
  const selectedStayType = STAY_TYPES.includes(stayType) ? stayType : "";
  const parsedMaxPrice = maxPrice && Number(maxPrice) > 0 ? Number(maxPrice) : null;

  const escapeRegex = (text) => text.replace(/[-\\/\\^$*+?.()|[\]{}]/g, "\\$&");

  let filtered = allListings;

  if (q && q.trim().length > 0) {
    const regex = new RegExp(escapeRegex(q.trim()), "i");
    filtered = filtered.filter(
      (item) =>
        regex.test(item.title || "") ||
        regex.test(item.location || "") ||
        regex.test(item.country || "") ||
        regex.test(item.nearbyCollege || "") ||
        regex.test(item.stayType || "") ||
        regex.test(item.description || "")
    );
  }

  if (selectedStayType) {
    filtered = filtered.filter((item) => item.stayType === selectedStayType);
  }

  if (parsedMaxPrice != null) {
    filtered = filtered.filter((item) => item.price != null && item.price <= parsedMaxPrice);
  }

  if (selectedCity && !selectedCollege) {
    const cityColleges = COLLEGES.filter((c) => c.city === selectedCity);
    const cityRegex = new RegExp(escapeRegex(selectedCity), "i");
    filtered = filtered.filter((item) => {
      const tagged = findCollege(item.nearbyCollege);
      if (tagged && tagged.city === selectedCity) return true;
      if (
        cityRegex.test(item.location || "") ||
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
    filtered = filtered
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
    filtered = filtered.map((item) => {
      const taggedCollege = findCollege(item.nearbyCollege);
      const distKm = taggedCollege ? getListingDistanceKm(item, taggedCollege) : null;
      return {
        ...item,
        distanceKm: distKm != null ? Number(distKm.toFixed(1)) : null,
      };
    });
  }

  return {
    listings: filtered,
    selectedCity,
    selectedCollege,
    selectedCollegeSlug: selectedCollege ? selectedCollege.slug : "",
    selectedStayType,
    selectedMaxPrice: parsedMaxPrice,
  };
}

module.exports.studentDashboard = async (req, res) => {
  const studentId = req.user._id;
  const { q, city, college, stayType, maxPrice } = req.query;

  const [allProperties, favouriteDocs, bookings] = await Promise.all([
    Listing.find({}).sort({ _id: -1 }).lean(),
    Favourite.find({ student: studentId })
      .populate("property")
      .sort({ createdAt: -1 })
      .lean(),
    Booking.find({ requester: studentId })
      .populate("listing", "title location price stayType nearbyCollege contactPhone contactEmail image")
      .populate("owner", "fullName username email phone")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const favouriteProperties = favouriteDocs
    .map((f) => f.property)
    .filter(Boolean);
  const favouriteIdSet = new Set(favouriteProperties.map((p) => String(p._id)));

  const filteredResult = filterListings({
    allListings: allProperties,
    q,
    city,
    college,
    stayType,
    maxPrice,
  });

  const stats = {
    totalProperties: allProperties.length,
    favouritesCount: favouriteProperties.length,
    totalBookings: bookings.length,
    approvedBookings: bookings.filter((b) => b.status === "Approved").length,
  };

  res.render("dashboards/student.ejs", {
    student: req.user,
    properties: filteredResult.listings,
    favouriteProperties,
    favouriteIdSet,
    bookings,
    stats,
    q: q || "",
    cities: CITIES,
    colleges: COLLEGES,
    stayTypes: STAY_TYPES,
    selectedCity: filteredResult.selectedCity,
    selectedCollege: filteredResult.selectedCollege,
    selectedCollegeSlug: filteredResult.selectedCollegeSlug,
    selectedStayType: filteredResult.selectedStayType,
    selectedMaxPrice: filteredResult.selectedMaxPrice,
  });
};

module.exports.toggleFavourite = async (req, res) => {
  const { listingId } = req.params;
  if (!mongoose.isValidObjectId(listingId)) {
    if (req.xhr || req.headers.accept?.includes("application/json")) {
      return res.status(404).json({ error: "Property not found." });
    }
    req.flash("error", "Property not found.");
    return res.redirect("/student/dashboard");
  }

  const listing = await Listing.findById(listingId).select("_id title");
  if (!listing) {
    if (req.xhr || req.headers.accept?.includes("application/json")) {
      return res.status(404).json({ error: "Property not found." });
    }
    req.flash("error", "Property not found.");
    return res.redirect("/student/dashboard");
  }

  const existing = await Favourite.findOne({
    student: req.user._id,
    property: listing._id,
  });

  let favourited = false;
  if (existing) {
    await Favourite.deleteOne({ _id: existing._id });
    favourited = false;
  } else {
    await Favourite.create({ student: req.user._id, property: listing._id });
    favourited = true;
  }

  const count = await Favourite.countDocuments({ student: req.user._id });

  if (req.xhr || req.headers.accept?.includes("application/json")) {
    return res.json({ favourited, count });
  }

  req.flash(
    "success",
    favourited
      ? `Added "${listing.title}" to your favourites.`
      : `Removed "${listing.title}" from your favourites.`
  );
  const backUrl = req.get("Referrer") || "/student/dashboard";
  return res.redirect(backUrl);
};

module.exports.updateStudentProfile = async (req, res) => {
  const { fullName, phone, city, collegeName } = req.body;
  await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        fullName,
        phone,
        city,
        collegeName: collegeName || "",
      },
    },
    { runValidators: true }
  );
  req.flash("success", "Student profile updated successfully.");
  res.redirect("/student/dashboard#profile");
};

module.exports.ownerDashboard = async (req, res) => {
  const ownerId = req.user._id;

  const [myProperties, incomingRequests] = await Promise.all([
    Listing.find({ owner: ownerId }).sort({ _id: -1 }).lean(),
    Booking.find({ owner: ownerId })
      .populate("listing", "title location price stayType nearbyCollege")
      .populate("requester", "fullName username email phone city collegeName")
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const countsByListing = {};
  for (const r of incomingRequests) {
    if (!r.listing) continue;
    const key = String(r.listing._id);
    if (!countsByListing[key]) countsByListing[key] = { pending: 0, total: 0 };
    countsByListing[key].total += 1;
    if (r.status === "Pending") countsByListing[key].pending += 1;
  }

  const stats = {
    totalProperties: myProperties.length,
    totalRequests: incomingRequests.length,
    pendingRequests: incomingRequests.filter((r) => r.status === "Pending").length,
    approvedRequests: incomingRequests.filter((r) => r.status === "Approved").length,
  };

  res.render("dashboards/owner.ejs", {
    owner: req.user,
    myProperties,
    incomingRequests,
    countsByListing,
    stats,
    cities: CITIES,
    colleges: COLLEGES,
    stayTypes: STAY_TYPES,
    genderPreferences: GENDER_PREFERENCES,
    amenityOptions: AMENITY_OPTIONS,
  });
};

module.exports.updateOwnerProfile = async (req, res) => {
  const { fullName, phone, city } = req.body;
  await User.findByIdAndUpdate(
    req.user._id,
    {
      $set: {
        fullName,
        phone,
        city,
      },
    },
    { runValidators: true }
  );
  req.flash("success", "Owner profile updated successfully.");
  res.redirect("/owner/dashboard#profile");
};
