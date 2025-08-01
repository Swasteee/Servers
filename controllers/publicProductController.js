const Product = require("../models/Product");
const ArtisanProfile = require("../models/ArtisanProfile");


exports.getAllProducts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      search,
      category,
      minPrice,
      maxPrice,
      artisanId,
      isFairTrade,
      isEcoFriendly,
      sortBy = "createdAt",
      sortOrder = "desc",
      tags,
    } = req.query;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    
    const filter = {
      isApproved: true,
      status: "active",
      stock: { $gt: 0 },
    };

    
    if (search) {
      filter.$text = { $search: search };
    }

    
    if (category) {
      filter.category = category;
    }

    
    if (minPrice || maxPrice) {
      filter.$expr = {
        $and: [],
      };

      if (minPrice) {
        filter.$expr.$and.push({
          $gte: [
            {
              $cond: [
                { $gt: ["$discountPrice", 0] },
                "$discountPrice",
                "$price",
              ],
            },
            parseFloat(minPrice),
          ],
        });
      }

      if (maxPrice) {
        filter.$expr.$and.push({
          $lte: [
            {
              $cond: [
                { $gt: ["$discountPrice", 0] },
                "$discountPrice",
                "$price",
              ],
            },
            parseFloat(maxPrice),
          ],
        });
      }
    }

    
    if (artisanId) {
      filter.artisanId = artisanId;
    }

    
    if (isFairTrade === "true") {
      filter.isFairTrade = true;
    }

    
    if (isEcoFriendly === "true") {
      filter.isEcoFriendly = true;
    }

    
    if (tags) {
      const tagArray = Array.isArray(tags)
        ? tags
        : tags.split(",").map((tag) => tag.trim());
      filter.tags = { $in: tagArray };
    }

    
    const sortObj = {};
    const validSortFields = ["createdAt", "price", "views", "sales", "title"];
    const sortField = validSortFields.includes(sortBy) ? sortBy : "createdAt";
    const order = sortOrder === "asc" ? 1 : -1;

    if (sortBy === "price") {
      
      sortObj.$expr = {
        $cond: [{ $gt: ["$discountPrice", 0] }, "$discountPrice", "$price"],
      };
    } else {
      sortObj[sortField] = order;
    }

    
    const products = await Product.find(filter)
      .populate("artisanId", "fullName email avatar")
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum)
      .lean();

    
    const artisanIds = products.map((p) => p.artisanId._id);
    const artisanProfiles = await ArtisanProfile.find({
      userId: { $in: artisanIds },
    }).lean();

    
    const enrichedProducts = products.map((product) => {
      const artisanProfile = artisanProfiles.find(
        (profile) =>
          profile.userId.toString() === product.artisanId._id.toString()
      );

      return {
        ...product,
        artisanProfile: artisanProfile
          ? {
              shopName: artisanProfile.shopName,
              location: artisanProfile.location,
              specialty: artisanProfile.specialty,
            }
          : null,
      };
    });

    
    const total = await Product.countDocuments(filter);

    
    const aggregations = await Product.aggregate([
      { $match: { isApproved: true, status: "active", stock: { $gt: 0 } } },
      {
        $group: {
          _id: null,
          categories: { $addToSet: "$category" },
          minPrice: {
            $min: {
              $cond: [
                { $gt: ["$discountPrice", 0] },
                "$discountPrice",
                "$price",
              ],
            },
          },
          maxPrice: {
            $max: {
              $cond: [
                { $gt: ["$discountPrice", 0] },
                "$discountPrice",
                "$price",
              ],
            },
          },
          totalProducts: { $sum: 1 },
          fairTradeCount: { $sum: { $cond: ["$isFairTrade", 1, 0] } },
          ecoFriendlyCount: { $sum: { $cond: ["$isEcoFriendly", 1, 0] } },
        },
      },
    ]);

    res.json({
      products: enrichedProducts,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(total / limitNum),
        totalProducts: total,
        hasNext: pageNum < Math.ceil(total / limitNum),
        hasPrev: pageNum > 1,
        limit: limitNum,
      },
      filters: aggregations[0] || {
        categories: [],
        minPrice: 0,
        maxPrice: 0,
        totalProducts: 0,
        fairTradeCount: 0,
        ecoFriendlyCount: 0,
      },
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve products",
      error: err.message,
    });
  }
};


exports.getProductById = async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      isApproved: true,
      status: "active",
    })
      .populate("artisanId", "fullName email avatar")
      .lean();

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    
    const artisanProfile = await ArtisanProfile.findOne({
      userId: product.artisanId._id,
    }).lean();

    
    await Product.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } });

    
    const enrichedProduct = {
      ...product,
      artisanProfile: artisanProfile
        ? {
            shopName: artisanProfile.shopName,
            location: artisanProfile.location,
            specialty: artisanProfile.specialty,
            artisanStory: artisanProfile.artisanStory,
            socialLinks: artisanProfile.socialLinks,
            coverImage: artisanProfile.coverImage,
          }
        : null,
    };

    res.json(enrichedProduct);
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve product",
      error: err.message,
    });
  }
};


exports.getProductsByArtisan = async (req, res) => {
  try {
    const { page = 1, limit = 12 } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    
    const artisanProfile = await ArtisanProfile.findById(req.params.artisanId)
      .populate("userId", "fullName email avatar")
      .lean();

    if (!artisanProfile) {
      return res.status(404).json({ message: "Artisan not found" });
    }

    
    if (!artisanProfile.isApproved) {
      return res.status(404).json({ message: "Artisan not found" });
    }

    const filter = {
      artisanId: artisanProfile.userId._id,
      isApproved: true,
      status: { $in: ["active", "out_of_stock"] }, 
    };

    const products = await Product.find(filter)
      .populate("artisanId", "fullName email avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean();

    const total = await Product.countDocuments(filter);

    res.json({
      products,
      artisanProfile,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(total / limitNum),
        totalProducts: total,
        hasNext: pageNum < Math.ceil(total / limitNum),
        hasPrev: pageNum > 1,
        limit: limitNum,
      },
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve artisan products",
      error: err.message,
    });
  }
};


exports.getProductsByCategory = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const filter = {
      category: req.params.category,
      isApproved: true,
      status: "active",
      stock: { $gt: 0 },
    };

    
    const sortObj = {};
    const validSortFields = ["createdAt", "price", "views", "sales", "title"];
    const sortField = validSortFields.includes(sortBy) ? sortBy : "createdAt";
    const order = sortOrder === "asc" ? 1 : -1;
    sortObj[sortField] = order;

    const products = await Product.find(filter)
      .populate("artisanId", "fullName email avatar")
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum)
      .lean();

    const total = await Product.countDocuments(filter);

    res.json({
      products,
      category: req.params.category,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(total / limitNum),
        totalProducts: total,
        hasNext: pageNum < Math.ceil(total / limitNum),
        hasPrev: pageNum > 1,
        limit: limitNum,
      },
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve category products",
      error: err.message,
    });
  }
};


exports.searchProducts = async (req, res) => {
  try {
    const {
      q: searchQuery,
      page = 1,
      limit = 12,
      category,
      minPrice,
      maxPrice,
      isFairTrade,
      isEcoFriendly,
      sortBy = "relevance",
      sortOrder = "desc",
    } = req.query;

    if (!searchQuery) {
      return res.status(400).json({ message: "Search query is required" });
    }

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    
    const filter = {
      $text: { $search: searchQuery },
      isApproved: true,
      status: "active",
      stock: { $gt: 0 },
    };

    
    if (category) filter.category = category;
    if (isFairTrade === "true") filter.isFairTrade = true;
    if (isEcoFriendly === "true") filter.isEcoFriendly = true;

    
    if (minPrice || maxPrice) {
      filter.$expr = { $and: [] };

      if (minPrice) {
        filter.$expr.$and.push({
          $gte: [
            {
              $cond: [
                { $gt: ["$discountPrice", 0] },
                "$discountPrice",
                "$price",
              ],
            },
            parseFloat(minPrice),
          ],
        });
      }

      if (maxPrice) {
        filter.$expr.$and.push({
          $lte: [
            {
              $cond: [
                { $gt: ["$discountPrice", 0] },
                "$discountPrice",
                "$price",
              ],
            },
            parseFloat(maxPrice),
          ],
        });
      }
    }

    
    let sortObj = {};
    if (sortBy === "relevance") {
      sortObj = { score: { $meta: "textScore" } };
    } else {
      const validSortFields = ["createdAt", "price", "views", "sales"];
      const sortField = validSortFields.includes(sortBy) ? sortBy : "createdAt";
      const order = sortOrder === "asc" ? 1 : -1;
      sortObj[sortField] = order;
    }

    const products = await Product.find(
      filter,
      sortBy === "relevance" ? { score: { $meta: "textScore" } } : {}
    )
      .populate("artisanId", "fullName email avatar")
      .sort(sortObj)
      .skip(skip)
      .limit(limitNum)
      .lean();

    const total = await Product.countDocuments(filter);

    res.json({
      products,
      searchQuery,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(total / limitNum),
        totalProducts: total,
        hasNext: pageNum < Math.ceil(total / limitNum),
        hasPrev: pageNum > 1,
        limit: limitNum,
      },
    });
  } catch (err) {
    res.status(500).json({
      message: "Search failed",
      error: err.message,
    });
  }
};


exports.getFeaturedProducts = async (req, res) => {
  try {
    const { limit = 8 } = req.query;
    const limitNum = parseInt(limit);

    
    const products = await Product.find({
      isApproved: true,
      status: "active",
      stock: { $gt: 0 },
      $or: [
        { isFairTrade: true },
        { views: { $gte: 10 } },
        { sales: { $gte: 5 } },
      ],
    })
      .populate("artisanId", "fullName email avatar")
      .sort({ views: -1, sales: -1, createdAt: -1 })
      .limit(limitNum)
      .lean();

    res.json({ products });
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve featured products",
      error: err.message,
    });
  }
};

module.exports = {
  getAllProducts: exports.getAllProducts,
  getProductById: exports.getProductById,
  getProductsByArtisan: exports.getProductsByArtisan,
  getProductsByCategory: exports.getProductsByCategory,
  searchProducts: exports.searchProducts,
  getFeaturedProducts: exports.getFeaturedProducts,
};
