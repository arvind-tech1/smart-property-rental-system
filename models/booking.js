const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const bookingSchema = new Schema({
  listing: {
    type: Schema.Types.ObjectId,
    ref: "Listing",
    required: true,
  },
  requester: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  owner: {
    type: Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  requestType: {
    type: String,
    enum: ["Book Stay", "Schedule Visit"],
    default: "Book Stay",
  },
  moveInDate: {
    type: Date,
    required: true,
  },
  durationMonths: {
    type: Number,
    min: 1,
    max: 36,
    default: 1,
  },
  phone: {
    type: String,
    required: true,
    trim: true,
  },
  message: {
    type: String,
    trim: true,
    default: "",
  },
  ownerReply: {
    type: String,
    trim: true,
    default: "",
  },
  status: {
    type: String,
    enum: ["Pending", "Approved", "Rejected", "Declined", "Cancelled", "Completed"],
    default: "Pending",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Booking", bookingSchema);
