const User = require("../models/user.js");
const { getDashboardPath } = require("../middleware.js");
const { CITIES, COLLEGES } = require("../utils/colleges.js");

function getSafeReturnTo(candidate, role) {
  if (!candidate || typeof candidate !== "string") return null;
  const trimmed = candidate.trim();
  // Only allow relative internal paths, never protocol-relative // or external URLs
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (role === "student" && (trimmed.startsWith("/owner") || trimmed.startsWith("/admin"))) return null;
  if (role === "owner" && (trimmed.startsWith("/student") || trimmed.startsWith("/admin"))) return null;
  if (role === "admin" && (trimmed.startsWith("/student") || trimmed.startsWith("/owner"))) return null;
  return trimmed;
}

module.exports.renderSignupForm = (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect(getDashboardPath(req.user));
  }
  const returnTo = getSafeReturnTo(req.query.returnTo || req.session.returnTo, "student") || "";
  res.render("users/signup.ejs", {
    cities: CITIES,
    colleges: COLLEGES,
    returnTo,
    pageTitle: "Register - SmartRent",
    metaDescription: "Create a Student or Property Owner account on SmartRent.",
  });
};

module.exports.renderLoginForm = (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect(getDashboardPath(req.user));
  }
  const returnTo = getSafeReturnTo(req.query.returnTo || req.session.returnTo, "student") || "";
  res.render("users/login.ejs", {
    returnTo,
    pageTitle: "Login - SmartRent",
    metaDescription: "Sign in to your SmartRent Student, Owner, or Admin account.",
  });
};

module.exports.registerUser = async (req, res, next) => {
  try {
    const requestedReturnTo = req.body.returnTo;
    const { role, fullName, username, email, phone, password, city, collegeName } = req.body;
    // Public registration strictly permits student or owner only (never admin)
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
          : `Welcome, ${newUser.fullName || newUser.username}! Your Student account is active.`
      );
      const safeReturn = getSafeReturnTo(requestedReturnTo || req.session.returnTo, normalizedRole);
      delete req.session.returnTo;
      return res.redirect(safeReturn || getDashboardPath(newUser));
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
  if (req.user && req.user.isSuspended) {
    return req.logout(() => {
      req.flash("error", "Your account has been suspended by an administrator.");
      res.redirect("/login");
    });
  }

  req.flash("success", `Welcome back, ${req.user.fullName || "@" + req.user.username}!`);
  const dashboard = getDashboardPath(req.user);
  const candidate = req.body.returnTo || res.locals.returnTo;
  const safeReturn = getSafeReturnTo(candidate, req.user.role);
  return res.redirect(safeReturn || dashboard);
};

module.exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) {
    req.flash("error", "Account not found.");
    return res.redirect("/login");
  }

  const isMatch = await user.verifyPassword(currentPassword);
  if (!isMatch) {
    req.flash("error", "Current password is incorrect.");
    return res.redirect(getDashboardPath(user) + "#profile");
  }

  await user.setPasswordBcrypt(newPassword);
  await user.save();

  req.flash("success", "Password updated successfully.");
  return res.redirect(getDashboardPath(user) + "#profile");
};

module.exports.logoutUser = (req, res) => {
  req.logout((err) => {
    if (err) {
      req.flash("error", "Error logging out. Please try again.");
      return res.redirect("/listings");
    }
    req.flash("success", "You have been logged out.");
    res.redirect("/");
  });
};
