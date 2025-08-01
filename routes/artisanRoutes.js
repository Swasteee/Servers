const express = require("express");
const router = express.Router();
const artisan = require("../controllers/artisanController");
const { authenticateToken, authorizeRole } = require("../middleware/auth");
const upload = require("../middleware/upload");


router.get("/", artisan.getAllApprovedArtisans);


router.get(
  "/my-profile",
  authenticateToken,
  authorizeRole("artisan"),
  artisan.getMyProfile
);

router.post(
  "/profile",
  authenticateToken,
  authorizeRole("artisan"),
  upload.single("coverImage"),
  artisan.upsertArtisanProfile
);


router.get("/:id", artisan.getArtisanById);
router.get("/:id/products", artisan.getArtisanProducts);


router.get(
  "/admin/all",
  authenticateToken,
  authorizeRole("admin"),
  artisan.getAllArtisans
);
router.put(
  "/admin/approve/:id",
  authenticateToken,
  authorizeRole("admin"),
  artisan.approveArtisan
);

module.exports = router;
