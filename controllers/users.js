const User = require("../models/user.js");
const { getDashboardPath } = require("../middleware.js");
const { CITIES, COLLEGES } = require("../utils/colleges.js");

module.exports.renderSignupForm = (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect(getDashboardPath(req.user));
  }
  res.render("users/signup.ejs", { cities: CITIES, colleges: COLLEGES });
};

module.exports.renderLoginForm = (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect(getDashboardPath(req.user));
  }
  res.render("users/login.ejs");
};

module.exports.registerUser = async (req, res, next) => {
  try {
    const { role, fullName, username, email, phone, password, city, collegeName } = req.body;
    const normalizedRole = role === "owner" ? "owner" : "student";

    const existing = await User.findOne({
      $or: [{ username }, { email: email.toLowerCase() }],
    }).select("username email");

    if (existing) {
      const msg =
        existing.email === email.toLowerCase()
          ? "An account with this email already exists."
          : "Username already taken. Please choose another.";
      req.flash("error", msg);
      return res.redirect("/signup");
    }

    const newUser = new User({
      fullName,
      username,
      email: email.toLowerCase(),
      phone,
      role: normalizedRole,
      city,
      collegeName: normalizedRole === "student" ? collegeName || "" : "",
    });

    await newUser.setPasswordBcrypt(password);
    await newUser.save();

    req.login(newUser, (err) => {
      if (err) {
        return next(err);
      }
      req.flash(
        "success",
        normalizedRole === "owner"
          ? `Welcome, ${newUser.fullName || newUser.username}! Your Owner Dashboard is ready.`
          : `Welcome, ${newUser.fullName || newUser.username}! Explore stays near your campus.`
      );
      return res.redirect(getDashboardPath(newUser));
    });
  } catch (err) {
    if (err.code === 11000) {
      const field = err.keyPattern && err.keyPattern.email ? "email" : "username";
      req.flash("error", `An account with this ${field} already exists.`);
      return res.redirect("/signup");
    }
    req.flash("error", err.message || "Registration failed. Please try again.");
    return res.redirect("/signup");
  }
};

module.exports.loginUser = async (req, res) => {
  req.flash("success", `Welcome back, ${req.user.fullName || "@" + req.user.username}!`);
  const dashboard = getDashboardPath(req.user);
  const returnTo = res.locals.returnTo;

  // Never redirect a user into the opposite role's restricted dashboard
  if (
    returnTo &&
    !(req.user.role === "student" && returnTo.startsWith("/owner")) &&
    !(req.user.role === "owner" && returnTo.startsWith("/student"))
  ) {
    return res.redirect(returnTo);
  }
  return res.redirect(dashboard);
};

module.exports.logoutUser = (req, res) => {
  req.logout((err) => {
    if (err) {
      req.flash("error", "Error logging out. Please try again.");
      return res.redirect("/listings");
    }
    req.flash("success", "You have been logged out.");
    res.redirect("/listings");
  });
};
