const mongoose = require("mongoose");
const User = require("../models/user.js");
const Listing = require("../models/listing.js");
const Booking = require("../models/booking.js");
const ContactMessage = require("../models/contactMessage.js");

module.exports.adminDashboard = async (req, res) => {
  const [users, properties, bookings, contactMessages] = await Promise.all([
    User.find({})
      .select("fullName username email phone role city collegeName isVerified isReported isSuspended createdAt")
      .sort({ createdAt: -1 })
      .lean(),
    Listing.find({})
      .populate("owner", "username fullName isVerified")
      .sort({ _id: -1 })
      .lean(),
    Booking.find({})
      .populate("listing", "title location")
      .populate("requester", "username fullName phone")
      .populate("owner", "username fullName")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
    ContactMessage.find({})
      .populate("user", "username role")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
  ]);

  const reportedProperties = properties.filter((p) => Array.isArray(p.reports) && p.reports.length > 0);
  const owners = users.filter((u) => u.role === "owner");
  const students = users.filter((u) => u.role === "student");
  const unreadMessages = contactMessages.filter((m) => !m.isRead).length;

  const stats = {
    totalUsers: users.length,
    totalStudents: students.length,
    totalOwners: owners.length,
    totalProperties: properties.length,
    approvedProperties: properties.filter((p) => p.approvalStatus !== "Rejected" && p.approvalStatus !== "Pending").length,
    pendingProperties: properties.filter((p) => p.approvalStatus === "Pending").length,
    reportedCount: reportedProperties.length,
    totalBookings: bookings.length,
    unreadMessages,
    totalMessages: contactMessages.length,
  };

  res.render("dashboards/admin.ejs", {
    admin: req.user,
    stats,
    users,
    owners,
    properties,
    reportedProperties,
    bookings,
    contactMessages,
    pageTitle: "Admin Dashboard - SmartRent",
  });
};

module.exports.toggleVerifyOwner = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "User not found.");
    return res.redirect("/admin/dashboard");
  }
  const user = await User.findById(id);
  if (!user || user.role !== "owner") {
    req.flash("error", "Owner account not found.");
    return res.redirect("/admin/dashboard");
  }
  user.isVerified = !user.isVerified;
  await user.save();
  req.flash("success", `Owner @${user.username} is now ${user.isVerified ? "Verified" : "Unverified"}.`);
  return res.redirect("/admin/dashboard#owners");
};

module.exports.toggleSuspendUser = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "User not found.");
    return res.redirect("/admin/dashboard");
  }
  if (String(req.user._id) === String(id)) {
    req.flash("error", "You cannot suspend your own admin account.");
    return res.redirect("/admin/dashboard#users");
  }
  const user = await User.findById(id);
  if (!user) {
    req.flash("error", "User not found.");
    return res.redirect("/admin/dashboard");
  }
  user.isSuspended = !user.isSuspended;
  await user.save();
  req.flash("success", `Account @${user.username} ${user.isSuspended ? "suspended" : "reinstated"}.`);
  return res.redirect("/admin/dashboard#users");
};

module.exports.toggleReportedUser = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "User not found.");
    return res.redirect("/admin/dashboard");
  }
  const user = await User.findById(id);
  if (!user) {
    req.flash("error", "User not found.");
    return res.redirect("/admin/dashboard");
  }
  user.isReported = !user.isReported;
  await user.save();
  req.flash("success", `Updated report flag for @${user.username}.`);
  return res.redirect("/admin/dashboard#users");
};

module.exports.updatePropertyApproval = async (req, res) => {
  const { id } = req.params;
  const { approvalStatus } = req.body;
  if (!mongoose.isValidObjectId(id) || !["Approved", "Rejected", "Pending"].includes(approvalStatus)) {
    req.flash("error", "Invalid property moderation request.");
    return res.redirect("/admin/dashboard#properties");
  }
  const listing = await Listing.findByIdAndUpdate(id, { $set: { approvalStatus } }, { new: true });
  if (!listing) {
    req.flash("error", "Property not found.");
    return res.redirect("/admin/dashboard#properties");
  }
  req.flash("success", `"${listing.title}" marked as ${approvalStatus}.`);
  return res.redirect("/admin/dashboard#properties");
};

module.exports.clearPropertyReports = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Property not found.");
    return res.redirect("/admin/dashboard#reports");
  }
  await Listing.findByIdAndUpdate(id, { $set: { reports: [] } });
  req.flash("success", "Reports cleared for property.");
  return res.redirect("/admin/dashboard#reports");
};

module.exports.deletePropertyAsAdmin = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Property not found.");
    return res.redirect("/admin/dashboard#properties");
  }
  await Listing.findByIdAndDelete(id);
  req.flash("success", "Property deleted by admin.");
  return res.redirect("/admin/dashboard#properties");
};

module.exports.toggleContactMessageRead = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Message not found.");
    return res.redirect("/admin/dashboard#messages");
  }
  const msg = await ContactMessage.findById(id);
  if (!msg) {
    req.flash("error", "Message not found.");
    return res.redirect("/admin/dashboard#messages");
  }
  msg.isRead = !msg.isRead;
  await msg.save();
  req.flash("success", `Inquiry marked as ${msg.isRead ? "Read" : "Unread"}.`);
  return res.redirect("/admin/dashboard#messages");
};

module.exports.deleteContactMessage = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    req.flash("error", "Message not found.");
    return res.redirect("/admin/dashboard#messages");
  }
  await ContactMessage.findByIdAndDelete(id);
  req.flash("success", "Contact inquiry deleted.");
  return res.redirect("/admin/dashboard#messages");
};
