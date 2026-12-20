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
  price: Number,
  location: String,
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
    enum: ["Room", "PG", "Hostel", "Flat / Apartment"],
    required: false
  },
  nearbyCollege: {
    type: String,
    required: false
  },
  genderPreference: {
    type: String,
    enum: ["Any", "Boys", "Girls", "Co-ed"],
    required: false
  },
  amenities: {
    type: [String],
    default: []
  },
  contactPhone: {
    type: String,
    trim: true,
    required: false
  },
  contactEmail: {
    type: String,
    trim: true,
    required: false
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