const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const {
  isLoggedIn,
  isStudent,
  isOwnerRole,
  validateStudentProfile,
  validateOwnerProfile,
} = require("../middleware.js");
const dashboardController = require("../controllers/dashboards.js");

// Student-only routes
router.get("/student/dashboard", isLoggedIn, isStudent, wrapAsync(dashboardController.studentDashboard));
router.post("/student/favourites/:listingId", isLoggedIn, isStudent, wrapAsync(dashboardController.toggleFavourite));
router.post(
  "/student/profile",
  isLoggedIn,
  isStudent,
  validateStudentProfile,
  wrapAsync(dashboardController.updateStudentProfile)
);

// Owner-only routes
router.get("/owner/dashboard", isLoggedIn, isOwnerRole, wrapAsync(dashboardController.ownerDashboard));
router.post(
  "/owner/profile",
  isLoggedIn,
  isOwnerRole,
  validateOwnerProfile,
  wrapAsync(dashboardController.updateOwnerProfile)
);

module.exports = router;
