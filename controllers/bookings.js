const mongoose = require("mongoose");
const Listing = require("../models/listing.js");
const Booking = require("../models/booking.js");
const { getDashboardPath } = require("../middleware.js");

module.exports.createBooking = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Property not found!");
    return res.redirect("/properties");
  }

  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Property not found!");
    return res.redirect("/properties");
  }

  if (listing.availability === false || listing.approvalStatus === "Rejected") {
    req.flash("error", "This property is currently unavailable for booking.");
    return res.redirect(`/properties/${id}`);
  }

  if (!listing.owner) {
    req.flash("error", "This property does not have an assigned owner yet.");
    return res.redirect(`/properties/${id}`);
  }

  if (listing.owner.equals(req.user._id)) {
    req.flash("error", "You cannot send a booking request for your own listing.");
    return res.redirect(`/properties/${id}`);
  }

  const booking = new Booking({
    ...req.body.booking,
    listing: listing._id,
    requester: req.user._id,
    owner: listing.owner,
    status: "Pending",
  });

  await booking.save();
  req.flash("success", "Your request was sent to the owner! Track it in your Student Dashboard.");
  res.redirect(`/properties/${id}`);
};

module.exports.listBookings = async (req, res) => {
  if (req.user.role === "admin") return res.redirect("/admin/dashboard");
  const target = req.user.role === "owner" ? "/owner/dashboard#requests" : "/student/dashboard#bookings";
  return res.redirect(target);
};

module.exports.updateBookingStatus = async (req, res) => {
  const { bookingId } = req.params;
  const { status, ownerReply } = req.body;
  const fallbackRedirect = getDashboardPath(req.user);

  if (!mongoose.isValidObjectId(bookingId)) {
    req.flash("error", "Booking request not found!");
    return res.redirect(fallbackRedirect);
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    req.flash("error", "Booking request not found!");
    return res.redirect(fallbackRedirect);
  }

  const isOwner = req.user.role === "owner" && booking.owner.equals(req.user._id);
  const isRequester = req.user.role === "student" && booking.requester.equals(req.user._id);

  if (["Approved", "Rejected", "Declined", "Completed"].includes(status)) {
    if (!isOwner) {
      req.flash("error", "Only the authorized property owner can update this request.");
      return res.redirect(fallbackRedirect);
    }
    booking.status = status === "Declined" ? "Rejected" : status;
    if (ownerReply && String(ownerReply).trim()) {
      booking.ownerReply = String(ownerReply).trim().slice(0, 300);
    }
  } else if (status === "Cancelled") {
    if (!isRequester) {
      req.flash("error", "Only the student who sent this request can cancel it.");
      return res.redirect(fallbackRedirect);
    }
    if (booking.status !== "Pending") {
      req.flash("error", "Only pending requests can be cancelled.");
      return res.redirect("/student/dashboard#bookings");
    }
    booking.status = "Cancelled";
  } else {
    req.flash("error", "Invalid booking status update.");
    return res.redirect(fallbackRedirect);
  }

  await booking.save();
  req.flash("success", `Booking request marked as ${booking.status}.`);
  return res.redirect(req.user.role === "owner" ? "/owner/dashboard#requests" : "/student/dashboard#bookings");
};
