if (process.env.NODE_ENV !== "production") {
  require("dotenv").config();
}

const express = require("express");
const app = express();
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate = require("ejs-mate");
const ExpressError = require("./utils/expresserror.js");
const dbUrl = process.env.ATLASDB_URL;
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const flash = require("connect-flash");
const listingRouter = require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const User = require("./models/user.js");
const Listing = require("./models/listing.js");
const ContactMessage = require("./models/contactMessage.js");
const listingController = require("./controllers/listings.js");
const wrapAsync = require("./utils/wrapAsync.js");
const { createRateLimiter } = require("./utils/rateLimit.js");
const userRouter = require("./routes/user.js");
const aiRouter = require("./routes/ai.js");
const bookingRouter = require("./routes/booking.js");
const dashboardRouter = require("./routes/dashboard.js");
const adminRouter = require("./routes/admin.js");

if (!dbUrl) {
  console.error("Missing ATLASDB_URL environment variable");
  process.exit(1);
}

mongoose.set("bufferTimeoutMS", 30000);
const dbConnectPromise = mongoose
  .connect(dbUrl, {
    serverSelectionTimeoutMS: 30000,
  })
  .then((m) => {
    console.log("Connected to MongoDB Atlas");
    return m;
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB Atlas:", err.message);
    throw err;
  });

dbConnectPromise
  .then(() => {
    const port = process.env.PORT || 8080;
    app.listen(port, () => {
      console.log(`Server is listening on port ${port}`);
    });
  })
  .catch((err) => {
    console.error("Startup error:", err);
    process.exit(1);
  });

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride("_method"));
app.engine("ejs", ejsMate);
app.use(express.static(path.join(__dirname, "public")));

const sessionOptions = {
  store: MongoStore.create({
    clientPromise: dbConnectPromise.then((m) => m.connection.getClient()),
    touchAfter: 24 * 3600,
  }),
  secret: process.env.SECRET || "thisshouldbeabettersecret!",
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 * 7, // 1 week
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  },
};

app.use(session(sessionOptions));
app.use(flash());
app.use(passport.initialize());
app.use(passport.session());
passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      const cleanInput = username ? String(username).trim() : "";
      if (!cleanInput || !password) {
        return done(null, false, { message: "Please enter your username/email and password." });
      }
      const lowerInput = cleanInput.toLowerCase();
      let user = await User.findOne({
        $or: [{ username: cleanInput }, { email: lowerInput }],
      });
      if (!user) {
        const escaped = cleanInput.replace(/[-\\/\\^$*+?.()|[\]{}]/g, "\\$&");
        user = await User.findOne({ username: new RegExp(`^${escaped}$`, "i") });
      }
      if (!user) {
        return done(null, false, { message: "Invalid username/email or password." });
      }
      const isValid = await user.verifyPassword(password);
      if (!isValid) {
        return done(null, false, { message: "Invalid username/email or password." });
      }
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  })
);
passport.serializeUser(User.serializeUser());
passport.deserializeUser(async (key, done) => {
  try {
    const query = mongoose.isValidObjectId(key) ? { _id: key } : { username: key };
    const user = await User.findOne(query)
      .select("fullName username email phone role city collegeName isVerified isReported isSuspended")
      .lean();
    done(null, user || false);
  } catch (err) {
    done(err);
  }
});

app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.currentUser = req.user;
  res.locals.currentPath = req.path;
  next();
});

// Public Homepage & Info Pages (No Login Required)
app.get("/", wrapAsync(listingController.homePage));
app.get("/api/properties", wrapAsync(listingController.publicApiList));

app.get("/about", (req, res) => {
  res.render("pages/about.ejs", {
    pageTitle: "About Us - SmartRent",
    metaDescription: "Learn how SmartRent connects students relocating for college with verified PGs, hostels and rooms.",
  });
});

app.get("/how-it-works", (req, res) => {
  res.render("pages/how-it-works.ejs", {
    pageTitle: "How It Works - SmartRent",
    metaDescription: "Step-by-step guide for students and property owners on SmartRent.",
  });
});

app.get("/contact", (req, res) => {
  res.render("pages/contact.ejs", {
    pageTitle: "Contact Us - SmartRent",
    metaDescription: "Get in touch with SmartRent support for student accommodation or owner onboarding help.",
  });
});

const apiLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 120 });

app.post(
  "/contact",
  apiLimiter,
  wrapAsync(async (req, res) => {
    const cleanName = String(req.body?.name || "").trim();
    const cleanEmail = String(req.body?.email || "").trim().toLowerCase();
    const cleanMessage = String(req.body?.message || "").trim();

    if (!cleanName || !cleanEmail || !cleanMessage) {
      req.flash("error", "Please fill in your name, email, and message.");
      return res.redirect("/contact");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      req.flash("error", "Please enter a valid email address.");
      return res.redirect("/contact");
    }
    if (cleanName.length > 120 || cleanEmail.length > 180 || cleanMessage.length > 2000) {
      req.flash("error", "Message exceeds maximum allowed length.");
      return res.redirect("/contact");
    }

    await ContactMessage.create({
      name: cleanName,
      email: cleanEmail,
      message: cleanMessage,
      user: req.user ? req.user._id : null,
    });

    req.flash("success", "Thanks for reaching out! Your message has been received by our SmartRent team.");
    return res.redirect("/contact");
  })
);

app.get("/favicon.ico", (req, res) => {
  res.status(204).end();
});

app.get("/robots.txt", (req, res) => {
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  res.type("text/plain").send(
    `User-agent: *\nAllow: /\nAllow: /properties\nDisallow: /student/\nDisallow: /owner/\nDisallow: /admin/\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

app.get(
  "/sitemap.xml",
  wrapAsync(async (req, res) => {
    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const props = await Listing.find({
      availability: { $ne: false },
      $or: [{ approvalStatus: "Approved" }, { approvalStatus: { $exists: false } }],
    })
      .select("_id")
      .limit(200)
      .lean();

    const staticUrls = ["/", "/properties", "/about", "/how-it-works", "/contact"];
    const urls = [
      ...staticUrls.map((p) => `<url><loc>${baseUrl}${p}</loc></url>`),
      ...props.map((p) => `<url><loc>${baseUrl}/properties/${p._id}</loc></url>`),
    ];

    res
      .type("application/xml")
      .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`);
  })
);

app.get("/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({ status: dbReady ? "ok" : "degraded" });
});

app.get("/privacy", (req, res) => {
  res.render("info.ejs", {
    title: "Privacy Policy",
    heading: "Privacy Policy",
    body: "SmartRent stores only the account, property, booking, and review information needed to provide a safe student rental marketplace.",
    pageTitle: "Privacy Policy - SmartRent",
  });
});

app.get("/terms", (req, res) => {
  res.render("info.ejs", {
    title: "Terms of Service",
    heading: "Terms of Service",
    body: "By using SmartRent, owners agree to list accurate property details and pricing, and tenants agree to respectful community conduct.",
    pageTitle: "Terms of Service - SmartRent",
  });
});

// Public & API routes

app.use("/properties", listingRouter);
app.use("/listings", listingRouter);
app.use("/", reviewRouter);
app.use("/", userRouter);
app.use("/", bookingRouter);
app.use("/", dashboardRouter);
app.use("/", adminRouter);
app.use("/api/ai", apiLimiter, aiRouter);

// Handle 404 errors
app.use((req, res, next) => {
  next(new ExpressError(404, "Page Not Found!"));
});

// Error handling middleware
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  const { statusCode = 500, message = "Something went wrong!" } = err;
  if (statusCode >= 500) {
    console.error("Unhandled server error:", err);
  }
  if (req.originalUrl.startsWith("/api/")) {
    return res.status(statusCode).json({ error: message });
  }
  res.status(statusCode).render("error.ejs", { message });
});