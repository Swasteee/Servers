const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");


const fileExists = (filePath) => {
  return new Promise((resolve) => {
    fs.access(filePath, fs.constants.F_OK, (err) => {
      resolve(!err);
    });
  });
};


router.get("/:filename", async (req, res) => {
  const filename = req.params.filename;
  const imagePath = path.join("public", "uploads", filename);

  
  if (
    filename.includes("..") ||
    filename.includes("/") ||
    filename.includes("\\")
  ) {
    return res.status(400).json({ message: "Invalid filename" });
  }

  try {
    const exists = await fileExists(imagePath);
    if (!exists) {
      return res.status(404).json({ message: "Image not found" });
    }

    
    res.setHeader("Cache-Control", "public, max-age=86400"); 
    res.sendFile(path.resolve(imagePath));
  } catch (err) {
    console.error("Error serving image:", err);
    res.status(500).json({ message: "Failed to serve image" });
  }
});


router.get("/avatar/:userId", async (req, res) => {
  try {
    const User = require("../models/User");
    const userId = req.params.userId;

    const user = await User.findById(userId).select("avatar");
    if (!user || !user.avatar) {
      return res.status(404).json({ message: "Avatar not found" });
    }

    const avatarPath = path.join("public", user.avatar);
    const exists = await fileExists(avatarPath);

    if (!exists) {
      return res.status(404).json({ message: "Avatar file not found" });
    }

    
    res.setHeader("Cache-Control", "public, max-age=86400"); 
    res.sendFile(path.resolve(avatarPath));
  } catch (err) {
    console.error("Error serving avatar:", err);
    res.status(500).json({ message: "Failed to serve avatar" });
  }
});


router.get("/cover/:profileId", async (req, res) => {
  try {
    const ArtisanProfile = require("../models/ArtisanProfile");
    const profileId = req.params.profileId;

    const profile = await ArtisanProfile.findById(profileId).select(
      "coverImage"
    );
    if (!profile || !profile.coverImage) {
      return res.status(404).json({ message: "Cover image not found" });
    }

    const coverPath = path.join("public", profile.coverImage);
    const exists = await fileExists(coverPath);

    if (!exists) {
      return res.status(404).json({ message: "Cover image file not found" });
    }

    
    res.setHeader("Cache-Control", "public, max-age=86400"); 
    res.sendFile(path.resolve(coverPath));
  } catch (err) {
    console.error("Error serving cover image:", err);
    res.status(500).json({ message: "Failed to serve cover image" });
  }
});

module.exports = router;
