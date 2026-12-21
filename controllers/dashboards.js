const mongoose = require("mongoose");
const Listing = require("../models/listing.js");
const Booking = require("../models/booking.js");
const Favourite = require("../models/favourite.js");
const User = require("../models/user.js");
const { queryPublicProperties } = require("./listings.js");
const {
  COLLEGES,
  CITIES,
  STAY_TYPES,
  GENDER_PREFERENCES,
  AMENITY_OPTIONS,
  FURNISHING_OPTIONS,
} = require("../utils/colleges.js");

module.exports.studentDashboard = async (req, res) => {
  const studentId = req.user._id;
  const { q, city, college, stayType, gender, maxPrice, minPrice, sort } = req.query;

  const [filteredResult, favouriteDocs, bookings] = await Promise.all([
    queryPublicProperties({
      q,
      city,
      college,
      stayType,
      gender,
      minPrice,
      maxPrice,
      sort,
      page: 1,
      limit: 30,
    }),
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
    .filter((p) => p && p.approvalStatus !== "Rejected");
  const favouriteIdSet = new Set(favouriteProperties.map((p) => String(p._id)));

  const messages = bookings.filter((b) => (b.message && b.message.trim()) || (b.ownerReply && b.ownerReply.trim()));

  const stats = {
    totalProperties: filteredResult.totalCount,
    favouritesCount: favouriteProperties.length,
    totalBookings: bookings.length,
    approvedBookings: bookings.filter((b) => b.status === "Approved").length,
  };

  res.render("dashboards/student.ejs", {
    student: req.user,
    properties: filteredResult.properties,
    favouriteProperties,
    favouriteIdSet,
    bookings,
    messages,
    stats,
    q: q || "",
    cities: CITIES,
    colleges: COLLEGES,
    stayTypes: STAY_TYPES,
    genderPreferences: GENDER_PREFERENCES,
    selectedCity: filteredResult.selectedCity,
    selectedCollege: filteredResult.selectedCollege,
    selectedCollegeSlug: filteredResult.selectedCollegeSlug,
    selectedStayType: filteredResult.selectedStayType,
    selectedGender: filteredResult.selectedGender,
    selectedMaxPrice: filteredResult.selectedMaxPrice,
    selectedSort: filteredResult.selectedSort,
    pageTitle: "Student Dashboard - SmartRent",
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

  const totalViews = myProperties.reduce((sum, p) => sum + (Number(p.views) || 0), 0);
  const activeListings = myProperties.filter((p) => p.availability !== false && p.approvalStatus !== "Rejected").length;

  const stats = {
    totalProperties: myProperties.length,
    activeListings,
    totalRequests: incomingRequests.length,
    pendingRequests: incomingRequests.filter((r) => r.status === "Pending").length,
    approvedRequests: incomingRequests.filter((r) => r.status === "Approved").length,
    totalViews,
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
    furnishingOptions: FURNISHING_OPTIONS,
    pageTitle: "Owner Dashboard - SmartRent",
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
