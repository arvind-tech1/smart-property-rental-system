const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn, isStudent, isOwnerRole, validateBooking } = require("../middleware.js");
const bookingController = require("../controllers/bookings.js");

router.get("/my-listings", isLoggedIn, isOwnerRole, (req, res) => res.redirect("/owner/dashboard#properties"));
router.get("/bookings", isLoggedIn, wrapAsync(bookingController.listBookings));
router.post("/listings/:id/bookings", isLoggedIn, isStudent, validateBooking, wrapAsync(bookingController.createBooking));
router.post("/properties/:id/bookings", isLoggedIn, isStudent, validateBooking, wrapAsync(bookingController.createBooking));
router.patch("/bookings/:bookingId/status", isLoggedIn, wrapAsync(bookingController.updateBookingStatus));

module.exports = router;
