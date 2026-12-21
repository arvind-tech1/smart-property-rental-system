const mongoose = require("mongoose");
const Listing = require("./models/listing");
const Review = require("./models/review.js");
const ExpressError = require("./utils/expresserror.js");
const {
  listingSchema,
  reviewSchema,
  bookingSchema,
  signupSchema,
  studentProfileSchema,
  ownerProfileSchema,
  changePasswordSchema,
} = require("./schema.js");

function getDashboardPath(user) {
  if (user && user.role === "admin") return "/admin/dashboard";
  if (user && user.role === "owner") return "/owner/dashboard";
  return "/student/dashboard";
}
module.exports.getDashboardPath = getDashboardPath;

module.exports.isLoggedIn = (req, res, next) => {
  if (!req.isAuthenticated()) {
    if (req.originalUrl.startsWith("/api/") || req.xhr) {
      return res.status(401).json({ error: "Please log in to continue." });
    }
    if (req.method === "GET") {
      req.session.returnTo = req.originalUrl;
    }
    req.flash("error", "You must be signed in to do that.");
    return res.redirect("/login");
  }
  if (req.user && req.user.isSuspended) {
    return req.logout(() => {
      req.flash("error", "Your account has been suspended by an administrator.");
      res.redirect("/login");
    });
  }
  next();
};

module.exports.saveRedirectTo = (req, res, next) => {
  if (req.session.returnTo) {
    res.locals.returnTo = req.session.returnTo;
    delete req.session.returnTo;
  }
  next();
};

// Always enforces req.user.role from the authenticated DB session (never trusts frontend role input)
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.isAuthenticated() || !req.user) {
      if (req.originalUrl.startsWith("/api/") || req.xhr) {
        return res.status(401).json({ error: "Authentication required." });
      }
      req.flash("error", "You must be signed in to do that.");
      return res.redirect("/login");
    }

    const userRole = ["admin", "owner", "student"].includes(req.user.role)
      ? req.user.role
      : "student";
    if (!allowedRoles.includes(userRole)) {
      if (req.originalUrl.startsWith("/api/") || req.xhr) {
        return res.status(403).json({ error: "Forbidden: insufficient role permissions." });
      }
      req.flash(
        "error",
        `Access restricted: that page is only available for ${allowedRoles.join("/")} accounts.`
      );
      return res.redirect(getDashboardPath(req.user));
    }

    next();
  };
}

module.exports.requireRole = requireRole;
module.exports.isStudent = requireRole("student");
module.exports.isOwnerRole = requireRole("owner");
module.exports.isAdmin = requireRole("admin");

module.exports.isOwner = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Listing not found!");
    return res.redirect("/listings");
  }

  if (!req.user || req.user.role !== "owner") {
    req.flash("error", "Only property owners can modify listings.");
    return res.redirect(`/listings/${id}`);
  }

  const listing = await Listing.findById(id);

  if (!listing) {
    req.flash("error", "Listing not found!");
    return res.redirect("/listings");
  }

  if (!listing.owner || !listing.owner.equals(req.user._id)) {
    req.flash("error", "You don't have permission to modify someone else's property!");
    return res.redirect(`/listings/${id}`);
  }

  next();
};

module.exports.isReviewOwner = async (req, res, next) => {
  const { id, reviewId } = req.params;
  if (!mongoose.isValidObjectId(reviewId)) {
    req.flash("error", "Review not found!");
    return res.redirect(`/listings/${id}`);
  }

  const review = await Review.findById(reviewId);
  if (!review) {
    req.flash("error", "Review not found!");
    return res.redirect(`/listings/${id}`);
  }

  if (!review.author || !review.author.equals(req.user._id)) {
    req.flash("error", "You don't have permission to do that!");
    return res.redirect(`/listings/${id}`);
  }
  next();
};

module.exports.validateListing = (req, res, next) => {
  const { error } = listingSchema.validate(req.body);
  if (error) {
    const errMsg = error.details.map((el) => el.message).join(", ");
    throw new ExpressError(400, errMsg);
  }
  next();
};

module.exports.validateReview = (req, res, next) => {
  const { error } = reviewSchema.validate(req.body);
  if (error) {
    const errMsg = error.details.map((el) => el.message).join(", ");
    throw new ExpressError(400, errMsg);
  }
  next();
};

module.exports.validateBooking = (req, res, next) => {
  const { error } = bookingSchema.validate(req.body);
  if (error) {
    const errMsg = error.details.map((el) => el.message).join(", ");
    throw new ExpressError(400, errMsg);
  }
  next();
};

module.exports.validateSignup = (req, res, next) => {
  const { error, value } = signupSchema.validate(req.body);
  if (error) {
    const errMsg = error.details.map((el) => el.message).join(", ");
    req.flash("error", errMsg);
    return res.redirect("/signup");
  }
  req.body = value;
  next();
};

module.exports.validateStudentProfile = (req, res, next) => {
  const { error, value } = studentProfileSchema.validate(req.body);
  if (error) {
    const errMsg = error.details.map((el) => el.message).join(", ");
    req.flash("error", errMsg);
    return res.redirect("/student/dashboard#profile");
  }
  req.body = value;
  next();
};

module.exports.validateOwnerProfile = (req, res, next) => {
  const { error, value } = ownerProfileSchema.validate(req.body);
  if (error) {
    const errMsg = error.details.map((el) => el.message).join(", ");
    req.flash("error", errMsg);
    return res.redirect("/owner/dashboard#profile");
  }
  req.body = value;
  next();
};

module.exports.validatePasswordChange = (req, res, next) => {
  const { error, value } = changePasswordSchema.validate(req.body);
  if (error) {
    const errMsg = error.details.map((el) => el.message).join(", ");
    req.flash("error", errMsg);
    return res.redirect(getDashboardPath(req.user) + "#profile");
  }
  req.body = value;
  next();
};

module.exports.isReviewAuthor = async (req, res, next) => {
  const { id, reviewId } = req.params;
  if (!mongoose.isValidObjectId(reviewId)) {
    req.flash("error", "Review not found!");
    return res.redirect(`/listings/${id}`);
  }

  const review = await Review.findById(reviewId);
  if (!review || !review.author || !review.author.equals(req.user._id)) {
    req.flash("error", "You don't have permission to do that!");
    return res.redirect(`/listings/${id}`);
  }
  next();
};
