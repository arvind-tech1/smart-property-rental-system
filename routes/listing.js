const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn, isOwnerRole, isOwner, validateListing } = require("../middleware.js");
const listingcontroller = require("../controllers/listings.js");
const multer = require("multer");
const { storage } = require("../cloudConfig.js");

const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });
const uploadFields = upload.fields([
  { name: "listing[image]", maxCount: 1 },
  { name: "listing[images]", maxCount: 5 },
]);

function handleUpload(req, res, next) {
  uploadFields(req, res, (err) => {
    if (err) {
      console.error("Image upload error:", err.message || err);
      req.flash("error", err.message || "Image upload failed. Please try JPG, PNG, or WEBP images under 10MB.");
      const fallbackUrl = req.params.id ? `/properties/${req.params.id}/edit` : "/owner/dashboard#add-property";
      return res.redirect(fallbackUrl);
    }
    next();
  });
}

// Index & Create
router
  .route("/")
  .get(wrapAsync(listingcontroller.index))
  .post(isLoggedIn, isOwnerRole, handleUpload, validateListing, wrapAsync(listingcontroller.createListing));

// New Property Form (Owner only)
router.get("/new", isLoggedIn, isOwnerRole, listingcontroller.renderNewForm);

// Show, Update, Delete
router
  .route("/:id")
  .get(wrapAsync(listingcontroller.showListing))
  .put(isLoggedIn, isOwnerRole, isOwner, handleUpload, validateListing, wrapAsync(listingcontroller.updateListing))
  .delete(isLoggedIn, isOwnerRole, isOwner, wrapAsync(listingcontroller.destroyListing));

// Edit Form, Availability Toggle, Report Listing
router.get("/:id/edit", isLoggedIn, isOwnerRole, isOwner, wrapAsync(listingcontroller.renderEditForm));
router.patch("/:id/availability", isLoggedIn, isOwnerRole, isOwner, wrapAsync(listingcontroller.toggleAvailability));
router.post("/:id/report", isLoggedIn, wrapAsync(listingcontroller.reportListing));

module.exports = router;
