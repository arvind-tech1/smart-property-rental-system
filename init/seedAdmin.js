require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const User = require("../models/user.js");

// Usage: set ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD in environment, then run: node init/seedAdmin.js
async function createOrPromoteAdmin() {
  const dbUrl = process.env.ATLASDB_URL;
  const username = process.env.ADMIN_USERNAME;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!dbUrl || !username || !email || !password) {
    console.error("Missing ATLASDB_URL, ADMIN_USERNAME, ADMIN_EMAIL, or ADMIN_PASSWORD environment variables.");
    process.exit(1);
  }

  await mongoose.connect(dbUrl);
  let admin = await User.findOne({ $or: [{ username }, { email: email.toLowerCase() }] });
  if (!admin) {
    admin = new User({
      fullName: "SmartRent Administrator",
      username,
      email: email.toLowerCase(),
      role: "admin",
      city: "Indore",
      isVerified: true,
    });
  } else {
    admin.role = "admin";
    admin.isVerified = true;
  }
  await admin.setPasswordBcrypt(password);
  await admin.save();

  console.log(`Admin account ready: @${admin.username}`);
  await mongoose.connection.close();
}

createOrPromoteAdmin().catch((err) => {
  console.error("Admin seed error:", err);
  process.exit(1);
});
