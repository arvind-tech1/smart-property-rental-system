const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { isLoggedIn, isAdmin } = require("../middleware.js");
const adminController = require("../controllers/admin.js");

router.get("/admin/dashboard", isLoggedIn, isAdmin, wrapAsync(adminController.adminDashboard));
router.patch("/admin/users/:id/verify", isLoggedIn, isAdmin, wrapAsync(adminController.toggleVerifyOwner));
router.patch("/admin/users/:id/suspend", isLoggedIn, isAdmin, wrapAsync(adminController.toggleSuspendUser));
router.patch("/admin/users/:id/report", isLoggedIn, isAdmin, wrapAsync(adminController.toggleReportedUser));
router.patch("/admin/properties/:id/status", isLoggedIn, isAdmin, wrapAsync(adminController.updatePropertyApproval));
router.patch("/admin/properties/:id/clear-reports", isLoggedIn, isAdmin, wrapAsync(adminController.clearPropertyReports));
router.delete("/admin/properties/:id", isLoggedIn, isAdmin, wrapAsync(adminController.deletePropertyAsAdmin));
router.patch("/admin/messages/:id/read", isLoggedIn, isAdmin, wrapAsync(adminController.toggleContactMessageRead));
router.delete("/admin/messages/:id", isLoggedIn, isAdmin, wrapAsync(adminController.deleteContactMessage));

module.exports = router;
