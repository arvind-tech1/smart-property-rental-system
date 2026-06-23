if(process.env.NODE_ENV !== "production"){
  require("dotenv").config();
}


console.log(process.env.SECRET);

const express = require("express");
const app = express();
const mongoose = require("mongoose");
const path = require("path");
const methodOverride = require("method-override");
const ejsMate= require("ejs-mate");
const ExpressError = require("./utils/expresserror.js");
const dbUrl = process.env.ATLASDB_URL;
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const flash = require("connect-flash");
const listingRouter= require("./routes/listing.js");
const reviewRouter = require("./routes/review.js");
const passport = require("passport");
const LocalStrategy = require("passport-local");
const User = require("./models/user.js");
const userRouter = require("./routes/user.js");

main()
  .then(() => {
    console.log("connected to DB");
    // start the server only after DB connection is established
    app.listen(8080, () => {
      console.log("server is listening to port 8080");
    });
  })
  .catch((err) => {
    console.log(err);
  });

async function main() {
  if (!dbUrl) {
    console.error("Missing ATLASDB_URL environment variable");
    process.exit(1);
  }
  // increase buffer timeout and ensure modern parser/topology
  mongoose.set("bufferTimeoutMS", 30000);
  try {
    await mongoose.connect(dbUrl, {
      // keep selection timeout modest; driver defaults are safe
      serverSelectionTimeoutMS: 30000
    });
  } catch (err) {
    console.error("Failed to connect to MongoDB Atlas:", err.message);
    console.error("Common causes: Atlas IP access list blocks your IP, or the connection string is incorrect.");
    console.error("1) In Atlas Console -> Network Access, add your current IP or 0.0.0.0/0 for testing.");
    console.error("2) Ensure `ATLASDB_URL` includes the correct user, password, and database name (e.g. /wanderlust?retryWrites=true&w=majority).");
    throw err;
  }
}
app.use(express.static('public'));
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride("_method"));
app.engine("ejs",ejsMate);
app.use(express.static(path.join(__dirname, "/public")));//for css frontended files k liye 

const sessionOptions = {
  store: new MongoStore({
    mongoUrl: dbUrl,
    touchAfter: 24 * 3600 // lazy session update (in seconds)
  }),
  secret: process.env.SECRET || "thisshouldbeabettersecret!",
  resave: false,
  saveUninitialized: true,
  cookie: {
    expires: Date.now() + 1000 * 60 * 60 * 24 * 7, // 1 week
    maxAge: 1000 * 60 * 60 * 24 * 7, // 1 week
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" // HTTPS only in production
  }
};

// //Root Route
// app.get("/", (req, res) => {
//   res.send("Hi, I am root");
// });

app.use(session(sessionOptions));
app.use(flash());
app.use(passport.initialize());
app.use(passport.session());
passport.use(new LocalStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

app.use((req, res, next) => {
  res.locals.success = req.flash("success");
  res.locals.error = req.flash("error");
    res.locals.currentUser = req.user;
  next();
});


app.get("/demouser",async (req,res)=>{
 let fakeuser = new User({
  username:"demouser",
  email:"demouser@gmail.com"
  });
  let registeredUser = await User.register(fakeuser,"demopassword");
  res.send(registeredUser);
}
);
// app.use("/reviews", reviewRouter);


app.use("/listings",listingRouter);
app.use("/", reviewRouter);
app.use("/", userRouter);



// Handle 404 errors
app.use((req, res, next) => {
  next(new ExpressError(404, "Page Not Found!"));
});

// Error handling middleware
app.use((err, req, res, next) => {
  let {statusCode = 500, message = "Something went wrong!"} = err;
  res.status(statusCode).render("error.ejs",{message});
});


// server is started after DB connection (see above)