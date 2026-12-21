const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const Review = require("./review.js");

const listingSchema = new Schema({
  title: {
    type: String,
    required: true,
  },
  description: String,
  
  
  image: {
    url: String,
    filename: String,
  },
  images: [
    {
      url: String,
      filename: String,
    },
  ],
  price: Number,
  securityDeposit: {
    type: Number,
    min: 0,
    default: 0,
  },
  location: String,
  address: {
    type: String,
    trim: true,
    default: "",
  },
  country: String,
  geometry: {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point'
    },
    coordinates: {
      type: [Number],
      required: true
    }
  },
  reviews: [
    {
      type: Schema.Types.ObjectId,
      ref: "Review"
    },
  ],

  owner: {
    type: Schema.Types.ObjectId,
    ref: "User"
  },
  category: {
    type: String,
    enum: ["Rooms", "Iconic Cities", "Top Rated", "Pet Friendly"],
    required: false
  },
  stayType: {
    type: String,
    enum: ["Room", "PG", "Hostel", "Flat / Apartment", "Flat"],
    required: false
  },
  nearbyCollege: {
    type: String,
    required: false
  },
  genderPreference: {
    type: String,
    enum: ["Any", "Boys", "Girls", "Co-ed", "Unisex"],
    required: false
  },
  amenities: {
    type: [String],
    default: []
  },
  foodAvailable: {
    type: Boolean,
    default: false,
  },
  furnishing: {
    type: String,
    enum: ["Fully Furnished", "Semi-Furnished", "Unfurnished", ""],
    default: "Semi-Furnished",
  },
  availableRooms: {
    type: Number,
    min: 0,
    default: 1,
  },
  rules: {
    type: String,
    trim: true,
    default: "",
  },
  availability: {
    type: Boolean,
    default: true,
  },
  approvalStatus: {
    type: String,
    enum: ["Pending", "Approved", "Rejected"],
    default: "Approved",
  },
  views: {
    type: Number,
    default: 0,
  },
  reports: [
    {
      reporter: { type: Schema.Types.ObjectId, ref: "User" },
      reason: { type: String, trim: true },
      createdAt: { type: Date, default: Date.now },
    },
  ],
  contactPhone: {
    type: String,
    trim: true,
    required: false
  },
  contactEmail: {
    type: String,
    trim: true,
    required: false
  },
  createdAt: {
    type: Date,
    default: Date.now,
  }

});
listingSchema.post("findOneAndDelete", async function (doc) {
  if (doc) {
    await Review.deleteMany({ _id: { $in: doc.reviews } });
    const Booking = require("./booking.js");
    const Favourite = require("./favourite.js");
    await Promise.all([
      Booking.deleteMany({ listing: doc._id }),
      Favourite.deleteMany({ property: doc._id }),
    ]);
  }
});


const Listing = mongoose.model("Listing", listingSchema);
module.exports = Listing;