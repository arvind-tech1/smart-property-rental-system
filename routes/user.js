const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const passport = require("passport");
const {
  isLoggedIn,
  saveRedirectTo,
  validateSignup,
  validatePasswordChange,
} = require("../middleware.js");
const { createRateLimiter } = require("../utils/rateLimit.js");
const userController = require("../controllers/users.js");

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: "Too many authentication attempts. Please try again in a few minutes.",
});

router
  .route("/signup")
  .get(userController.renderSignupForm)
  .post(
    authLimiter,
    validateSignup,
    wrapAsync(userController.registerUser)
  );

router
  .route("/login")
  .get(userController.renderLoginForm)
  .post(
    authLimiter,
    saveRedirectTo,
    passport.authenticate("local", {
      failureFlash: true,
      failureRedirect: "/login",
    }),
    userController.loginUser
  );

router.post(
  "/account/password",
  isLoggedIn,
  authLimiter,
  validatePasswordChange,
  wrapAsync(userController.changePassword)
);

router.get("/logout", userController.logoutUser);

module.exports = router;
