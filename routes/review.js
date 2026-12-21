const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const Review = require("../models/review.js");
const Listing = require("../models/listing.js");
const { validateReview, isLoggedIn, isReviewOwner } = require("../middleware.js");

const reviewController = require("../controllers/reviews.js");
//reviews post route
router.post("/listings/:id/reviews", isLoggedIn, validateReview, wrapAsync(reviewController.createReview));
router.post("/properties/:id/reviews", isLoggedIn, validateReview, wrapAsync(reviewController.createReview));
//reviews delete route
router.delete("/listings/:id/reviews/:reviewId", isLoggedIn, isReviewOwner, wrapAsync(reviewController.deleteReview));
router.delete("/properties/:id/reviews/:reviewId", isLoggedIn, isReviewOwner, wrapAsync(reviewController.deleteReview));

module.exports = router;