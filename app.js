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
const userRouter = require("./routes/user.js");
const aiRouter = require("./routes/ai.js");
const bookingRouter = require("./routes/booking.js");
const dashboardRouter = require("./routes/dashboard.js");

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
      const cleanUsername = username ? String(username).trim() : "";
      const user = await User.findOne({ username: cleanUsername });
      if (!user) {
        return done(null, false, { message: "Invalid username or password." });
      }
      const isValid = await user.verifyPassword(password);
      if (!isValid) {
        return done(null, false, { message: "Invalid username or password." });
      }
      return done(null, user);
    } catch (err) {
      return done(err);
    }
  })
);
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
  res.locals.currentUser = req.user;
  next();
});

app.get("/", (req, res) => {
  res.redirect("/listings");
});

app.get("/favicon.ico", (req, res) => {
  res.status(204).end();
});

app.get("/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({ status: dbReady ? "ok" : "degraded" });
});

app.get("/privacy", (req, res) => {
  res.render("info.ejs", {
    title: "Privacy Policy",
    heading: "Privacy Policy",
    body: "Wanderlust stores only the account, listing, and review information needed to provide the platform.",
  });
});

app.get("/terms", (req, res) => {
  res.render("info.ejs", {
    title: "Terms of Service",
    heading: "Terms of Service",
    body: "By using Wanderlust, you agree to post accurate property details and respectful community reviews.",
  });
});

app.use("/listings", listingRouter);
app.use("/", reviewRouter);
app.use("/", userRouter);
app.use("/", bookingRouter);
app.use("/", dashboardRouter);
app.use("/api/ai", aiRouter);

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