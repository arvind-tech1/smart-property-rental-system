require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const initData = require("./data.js");
const Listing = require("../models/listing.js");

const MONGO_URL = process.env.ATLASDB_URL || "mongodb://127.0.0.1:27017/wanderlust";

main()
  .then(() => {
    console.log("connected to DB");
    return initDB();
  })
  .then(() => mongoose.connection.close())
  .catch((err) => {
    console.log(err);
    process.exit(1);
  });

async function main() {
  await mongoose.connect(MONGO_URL);
}

const initDB = async () => {
  await Listing.deleteMany({});
  const seededData = initData.data.map((obj) => ({
    ...obj,
    owner: obj.owner || "6999485945facc540d83afa4",
    geometry: obj.geometry || {
      type: "Point",
      coordinates: [77.209, 28.6139],
    },
  }));
  await Listing.insertMany(seededData);
  console.log("data was initialized");
};
