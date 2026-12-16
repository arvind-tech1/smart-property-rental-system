const mongoose = require("mongoose");
const Listing = require("../models/listing.js");
const Booking = require("../models/booking.js");

module.exports.createBooking = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Listing not found!");
    return res.redirect("/listings");
  }

  const listing = await Listing.findById(id);
  if (!listing) {
    req.flash("error", "Listing not found!");
    return res.redirect("/listings");
  }

  if (!listing.owner) {
    req.flash("error", "This listing does not have an assigned owner yet.");
    return res.redirect(`/listings/${id}`);
  }

  if (listing.owner.equals(req.user._id)) {
    req.flash("error", "You cannot send a booking request for your own listing.");
    return res.redirect(`/listings/${id}`);
  }

  const booking = new Booking({
    ...req.body.booking,
    listing: listing._id,
    requester: req.user._id,
    owner: listing.owner,
    status: "Pending",
  });

  await booking.save();
  req.flash("success", "Your request was sent to the owner! Track it under My Bookings.");
  res.redirect(`/listings/${id}`);
};

module.exports.listBookings = async (req, res) => {
  const userId = req.user._id;

  const [sentBookings, receivedBookings] = await Promise.all([
    Booking.find({ requester: userId })
      .populate("listing", "title location price stayType nearbyCollege contactPhone contactEmail")
      .populate("owner", "username email")
      .sort({ createdAt: -1 }),
    Booking.find({ owner: userId })
      .populate("listing", "title location price stayType nearbyCollege")
      .populate("requester", "username email")
      .sort({ createdAt: -1 }),
  ]);

  res.render("bookings/index.ejs", { sentBookings, receivedBookings });
};

module.exports.updateBookingStatus = async (req, res) => {
  const { bookingId } = req.params;
  const { status } = req.body;

  if (!mongoose.isValidObjectId(bookingId)) {
    req.flash("error", "Booking request not found!");
    return res.redirect("/bookings");
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    req.flash("error", "Booking request not found!");
    return res.redirect("/bookings");
  }

  const isOwner = booking.owner.equals(req.user._id);
  const isRequester = booking.requester.equals(req.user._id);

  if (["Approved", "Declined"].includes(status)) {
    if (!isOwner) {
      req.flash("error", "Only the property owner can approve or decline requests.");
      return res.redirect("/bookings");
    }
    booking.status = status;
  } else if (status === "Cancelled") {
    if (!isRequester) {
      req.flash("error", "Only the requester can cancel this request.");
      return res.redirect("/bookings");
    }
    if (booking.status !== "Pending") {
      req.flash("error", "Only pending requests can be cancelled.");
      return res.redirect("/bookings");
    }
    booking.status = "Cancelled";
  } else {
    req.flash("error", "Invalid booking status update.");
    return res.redirect("/bookings");
  }

  await booking.save();
  req.flash("success", `Booking request marked as ${booking.status}.`);
  res.redirect("/bookings");
};
