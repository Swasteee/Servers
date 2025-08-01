const express = require("express");
const router = express.Router();
const cartController = require("../controllers/cartController");
const { authenticateToken, authorizeRole } = require("../middleware/auth");


router.post(
  "/add",
  authenticateToken,
  authorizeRole("buyer"),
  cartController.addToCart
);
router.get(
  "/",
  authenticateToken,
  authorizeRole("buyer"),
  cartController.getCart
);
router.put(
  "/item/:itemId",
  authenticateToken,
  authorizeRole("buyer"),
  cartController.updateCartItem
);
router.delete(
  "/item/:itemId",
  authenticateToken,
  authorizeRole("buyer"),
  cartController.removeCartItem
);
router.delete(
  "/clear",
  authenticateToken,
  authorizeRole("buyer"),
  cartController.clearCart
);
router.get(
  "/count",
  authenticateToken,
  authorizeRole("buyer"),
  cartController.getCartCount
);
router.post(
  "/validate",
  authenticateToken,
  authorizeRole("buyer"),
  cartController.validateCart
);

module.exports = router;
