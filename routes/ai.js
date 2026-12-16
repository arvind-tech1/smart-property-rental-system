const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const aiController = require("../controllers/ai.js");

function isLoggedInApi(req, res, next) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: "Please log in to use AI generation." });
  }
  next();
}

router.post("/describe", isLoggedInApi, wrapAsync(aiController.generateDescription));
router.post("/recommend", wrapAsync(aiController.recommendListings));

module.exports = router;
