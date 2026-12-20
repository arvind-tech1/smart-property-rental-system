const express = require("express");
const router = express.Router();
const Listing = require("../models/listing.js");
const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn, isOwnerRole, isOwner, validateListing } = require("../middleware.js");

const listingcontroller = require("../controllers/listings.js");

const multer  = require('multer')
const { storage } = require("../cloudConfig.js");
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

function handleUpload(req, res, next) {
  upload.single("listing[image]")(req, res, (err) => {
    if (err) {
      console.error("Image upload error:", err.message || err);
      req.flash("error", err.message || "Image upload failed. Please try a JPG, PNG, or WEBP image under 10MB.");
      const fallbackUrl = req.params.id ? `/listings/${req.params.id}/edit` : "/listings/new";
      return res.redirect(fallbackUrl);
    }
    next();
  });
}

//Index Route and create route
router.route("/")
.get(wrapAsync (listingcontroller.index))
.post(isLoggedIn, isOwnerRole, handleUpload, validateListing, wrapAsync(listingcontroller.createListing))

//New Route  
router.get("/new", isLoggedIn, isOwnerRole, listingcontroller.renderNewForm);

//Show Route, Update Route and Delete Route
router.route("/:id") 
.get(wrapAsync(listingcontroller.showListing))
.put(isLoggedIn, isOwnerRole, isOwner, handleUpload, validateListing, wrapAsync(listingcontroller.updateListing))
.delete(isLoggedIn, isOwnerRole, isOwner, wrapAsync(listingcontroller.destroyListing));

//edit route
router.get("/:id/edit", isLoggedIn, isOwnerRole, isOwner, wrapAsync(listingcontroller.renderEditForm));

module.exports = router;