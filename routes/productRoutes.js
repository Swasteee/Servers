const express = require("express");
const router = express.Router();
const productController = require("../controllers/productController");
const publicProductController = require("../controllers/publicProductController");
const adminProductController = require("../controllers/adminProductController");
const { authenticateToken, authorizeRole } = require("../middleware/auth");
const upload = require("../middleware/upload");






router.get("/", publicProductController.getAllProducts);


router.get("/search/query", publicProductController.searchProducts);


router.get("/featured/list", publicProductController.getFeaturedProducts);


router.get(
  "/category/:category",
  publicProductController.getProductsByCategory
);






router.post(
  "/artisan/add",
  authenticateToken,
  authorizeRole("artisan"),
  upload.array("images", 10),
  productController.addProduct
);


router.get(
  "/artisan/my-products",
  authenticateToken,
  authorizeRole("artisan"),
  productController.getMyProducts
);


router.get(
  "/artisan/my-products/:id",
  authenticateToken,
  authorizeRole("artisan"),
  productController.getMyProductById
);


router.put(
  "/artisan/:id",
  authenticateToken,
  authorizeRole("artisan"),
  upload.array("images", 10),
  productController.updateProduct
);


router.delete(
  "/artisan/:id",
  authenticateToken,
  authorizeRole("artisan"),
  productController.deleteProduct
);


router.patch(
  "/artisan/:id/stock",
  authenticateToken,
  authorizeRole("artisan"),
  productController.updateStock
);


router.patch(
  "/artisan/:id/discount",
  authenticateToken,
  authorizeRole("artisan"),
  productController.updateDiscount
);


router.patch(
  "/artisan/:id/status",
  authenticateToken,
  authorizeRole("artisan"),
  productController.updateStatus
);






router.get("/artisan/:artisanId", publicProductController.getProductsByArtisan);


router.get("/:id", publicProductController.getProductById);






router.get(
  "/admin/pending",
  authenticateToken,
  authorizeRole("admin"),
  adminProductController.getPendingProducts
);


router.put(
  "/admin/:id/approve",
  authenticateToken,
  authorizeRole("admin"),
  adminProductController.approveProduct
);


router.get(
  "/admin/all",
  authenticateToken,
  authorizeRole("admin"),
  adminProductController.getAllProductsAdmin
);


router.delete(
  "/admin/:id",
  authenticateToken,
  authorizeRole("admin"),
  adminProductController.deleteProductAdmin
);


router.get(
  "/admin/analytics/overview",
  authenticateToken,
  authorizeRole("admin"),
  adminProductController.getProductAnalytics
);

module.exports = router;
