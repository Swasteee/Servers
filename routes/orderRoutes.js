const express = require("express");
const router = express.Router();
const orderController = require("../controllers/orderController");
const { authenticateToken, authorizeRole } = require("../middleware/auth");


router.get("/khalti/callback", orderController.handleKhaltiCallback);
router.post("/khalti/verify", orderController.verifyPayment);


router.post(
  "/create",
  authenticateToken,
  authorizeRole("buyer"),
  orderController.createOrder
);
router.get(
  "/my-orders",
  authenticateToken,
  authorizeRole("buyer"),
  orderController.getBuyerOrders
);
router.get(
  "/:orderId",
  authenticateToken,
  authorizeRole("buyer"),
  orderController.getOrderById
);
router.put(
  "/:orderId/cancel",
  authenticateToken,
  authorizeRole("buyer"),
  orderController.cancelOrder
);


router.get(
  "/artisan/orders",
  authenticateToken,
  authorizeRole("artisan"),
  orderController.getArtisanOrders
);
router.put(
  "/artisan/orders/:orderId/status",
  authenticateToken,
  authorizeRole("artisan"),
  orderController.updateOrderStatus
);


router.get(
  "/admin/orders",
  authenticateToken,
  authorizeRole("admin"),
  orderController.getAllOrders
);


router.get(
  "/artisan/analytics",
  authenticateToken,
  authorizeRole("artisan"),
  orderController.getArtisanAnalytics
);


router.get(
  "/admin/analytics",
  authenticateToken,
  authorizeRole("admin"),
  orderController.getAdminAnalytics
);

module.exports = router;
