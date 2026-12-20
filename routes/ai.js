const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const aiController = require("../controllers/ai.js");

function isOwnerApi(req, res, next) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: "Please log in to use AI generation." });
  }
  if (req.user.role !== "owner") {
    return res.status(403).json({ error: "Only property owner accounts can generate listing descriptions." });
  }
  next();
}

router.post("/describe", isOwnerApi, wrapAsync(aiController.generateDescription));
router.post("/recommend", wrapAsync(aiController.recommendListings));

module.exports = router;
