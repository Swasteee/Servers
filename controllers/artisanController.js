const ArtisanProfile = require("../models/ArtisanProfile");
const fs = require("fs");
const path = require("path");


exports.getAllApprovedArtisans = async (req, res) => {
  const { page = 1, limit = 12, search, specialty, location } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  try {
    
    const filter = { isApproved: true };

    
    if (search) {
      filter.$or = [
        { shopName: { $regex: search, $options: "i" } },
        { artisanStory: { $regex: search, $options: "i" } },
        { specialty: { $regex: search, $options: "i" } },
        { location: { $regex: search, $options: "i" } },
      ];
    }

    
    if (specialty) {
      filter.specialty = { $regex: specialty, $options: "i" };
    }

    
    if (location) {
      filter.location = { $regex: location, $options: "i" };
    }

    const artisans = await ArtisanProfile.find(filter)
      .populate("userId", "fullName email avatar createdAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await ArtisanProfile.countDocuments(filter);

    res.json({
      artisans,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(total / limitNum),
        totalArtisans: total,
        hasNext: pageNum < Math.ceil(total / limitNum),
        hasPrev: pageNum > 1,
      },
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve artisans",
      error: err.message,
    });
  }
};


exports.getArtisanById = async (req, res) => {
  try {
    const artisan = await ArtisanProfile.findOne({
      _id: req.params.id,
      isApproved: true, 
    }).populate("userId", "fullName email avatar createdAt");

    if (!artisan) {
      return res.status(404).json({ message: "Artisan not found" });
    }

    res.json(artisan);
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve artisan",
      error: err.message,
    });
  }
};


exports.getArtisanProducts = async (req, res) => {
  const { page = 1, limit = 12 } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  try {
    
    const artisan = await ArtisanProfile.findOne({
      _id: req.params.id,
      isApproved: true,
    }).populate("userId", "_id");

    if (!artisan) {
      return res.status(404).json({ message: "Artisan not found" });
    }

    const Product = require("../models/Product");

    
    const products = await Product.find({
      artisanId: artisan.userId._id,
      status: "approved",
    })
      .populate("artisanId", "fullName email avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Product.countDocuments({
      artisanId: artisan.userId._id,
      status: "approved",
    });

    res.json({
      products,
      artisan: {
        _id: artisan._id,
        shopName: artisan.shopName,
        userId: artisan.userId,
      },
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(total / limitNum),
        totalProducts: total,
        hasNext: pageNum < Math.ceil(total / limitNum),
        hasPrev: pageNum > 1,
      },
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve artisan products",
      error: err.message,
    });
  }
};

exports.upsertArtisanProfile = async (req, res) => {
  const {
    shopName,
    artisanStory,
    location,
    specialty,
    facebook,
    instagram,
    website,
  } = req.body;

  try {
    
    let profile = await ArtisanProfile.findOne({ userId: req.user._id });

    
    let coverImagePath = profile ? profile.coverImage : "";
    if (req.file) {
      
      if (
        profile &&
        profile.coverImage &&
        fs.existsSync(path.join("public", profile.coverImage))
      ) {
        fs.unlinkSync(path.join("public", profile.coverImage));
      }
      coverImagePath = req.file.filename;
    }

    
    const updatedProfile = await ArtisanProfile.findOneAndUpdate(
      { userId: req.user._id },
      {
        shopName,
        artisanStory,
        location,
        specialty: specialty || "",
        coverImage: coverImagePath,
        socialLinks: {
          facebook: facebook || "",
          instagram: instagram || "",
          website: website || "",
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.json({
      message: "Profile updated successfully",
      profile: updatedProfile,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to save profile", error: err.message });
  }
};

exports.getMyProfile = async (req, res) => {
  try {
    const profile = await ArtisanProfile.findOne({
      userId: req.user._id,
    }).populate("userId", "fullName email avatar");

    if (!profile) return res.status(404).json({ message: "Profile not found" });
    res.json(profile);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to retrieve profile", error: err.message });
  }
};

exports.getAllArtisans = async (req, res) => {
  try {
    const profiles = await ArtisanProfile.find().populate(
      "userId",
      "fullName email"
    );
    res.json(profiles);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to retrieve artisans", error: err.message });
  }
};

exports.approveArtisan = async (req, res) => {
  const { id } = req.params; 
  const { approved, rejectionReason } = req.body;

  try {
    const updateData = {
      isApproved: !!approved,
    };

    
    if (!approved && rejectionReason) {
      updateData.rejectionReason = rejectionReason;
    } else if (approved) {
      updateData.rejectionReason = ""; 
    }

    const profile = await ArtisanProfile.findByIdAndUpdate(id, updateData, {
      new: true,
    }).populate("userId", "fullName email");

    if (!profile) return res.status(404).json({ message: "Profile not found" });

    res.json({
      message: profile.isApproved ? "Artisan approved" : "Artisan rejected",
      profile,
    });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Approval action failed", error: err.message });
  }
};
