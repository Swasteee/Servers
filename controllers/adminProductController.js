const Product = require("../models/Product");


exports.getPendingProducts = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const products = await Product.find({ isApproved: false })
      .populate("artisanId", "fullName email avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Product.countDocuments({ isApproved: false });

    res.json({
      products,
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
      message: "Failed to retrieve pending products",
      error: err.message,
    });
  }
};


exports.approveProduct = async (req, res) => {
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

    const product = await Product.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
    }).populate("artisanId", "fullName email");

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json({
      message: product.isApproved
        ? "Product approved successfully"
        : "Product rejected",
      product,
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to update product approval status",
      error: err.message,
    });
  }
};


exports.getAllProductsAdmin = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      approved,
      category,
      artisanId,
      search,
    } = req.query;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    
    const filter = {};

    if (status) {
      filter.status = status;
    }

    if (approved !== undefined) {
      filter.isApproved = approved === "true";
    }

    if (category) {
      filter.category = category;
    }

    if (artisanId) {
      filter.artisanId = artisanId;
    }

    if (search) {
      filter.$text = { $search: search };
    }

    const products = await Product.find(filter)
      .populate("artisanId", "fullName email avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Product.countDocuments(filter);

    
    const stats = await Product.aggregate([
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          approvedProducts: { $sum: { $cond: ["$isApproved", 1, 0] } },
          pendingProducts: { $sum: { $cond: ["$isApproved", 0, 1] } },
          activeProducts: {
            $sum: { $cond: [{ $eq: ["$status", "active"] }, 1, 0] },
          },
          outOfStockProducts: {
            $sum: { $cond: [{ $eq: ["$stock", 0] }, 1, 0] },
          },
        },
      },
    ]);

    res.json({
      products,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(total / limitNum),
        totalProducts: total,
        hasNext: pageNum < Math.ceil(total / limitNum),
        hasPrev: pageNum > 1,
        limit: limitNum,
      },
      statistics: stats[0] || {
        totalProducts: 0,
        approvedProducts: 0,
        pendingProducts: 0,
        activeProducts: 0,
        outOfStockProducts: 0,
      },
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve products",
      error: err.message,
    });
  }
};


exports.deleteProductAdmin = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    
    const fs = require("fs");
    const path = require("path");

    product.images.forEach((imagePath) => {
      const fullPath = path.join("public", imagePath);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    });

    await Product.findByIdAndDelete(req.params.id);

    res.json({ message: "Product deleted successfully by admin" });
  } catch (err) {
    res.status(500).json({
      message: "Failed to delete product",
      error: err.message,
    });
  }
};


exports.getProductAnalytics = async (req, res) => {
  try {
    
    const overallStats = await Product.aggregate([
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalViews: { $sum: "$views" },
          totalSales: { $sum: "$sales" },
          averagePrice: { $avg: "$price" },
          totalStock: { $sum: "$stock" },
        },
      },
    ]);

    
    const categoryStats = await Product.aggregate([
      { $match: { isApproved: true } },
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          averagePrice: { $avg: "$price" },
          totalViews: { $sum: "$views" },
          totalSales: { $sum: "$sales" },
        },
      },
      { $sort: { count: -1 } },
    ]);

    
    const topProducts = await Product.find({ isApproved: true })
      .populate("artisanId", "fullName email")
      .sort({ sales: -1, views: -1 })
      .limit(10)
      .select("title category price sales views artisanId");

    
    const monthlyTrends = await Product.aggregate([
      {
        $match: {
          createdAt: { $gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          productsAdded: { $sum: 1 },
          totalViews: { $sum: "$views" },
          totalSales: { $sum: "$sales" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    res.json({
      overall: overallStats[0] || {
        totalProducts: 0,
        totalViews: 0,
        totalSales: 0,
        averagePrice: 0,
        totalStock: 0,
      },
      categoryBreakdown: categoryStats,
      topProducts,
      monthlyTrends,
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve analytics",
      error: err.message,
    });
  }
};

module.exports = {
  getPendingProducts: exports.getPendingProducts,
  approveProduct: exports.approveProduct,
  getAllProductsAdmin: exports.getAllProductsAdmin,
  deleteProductAdmin: exports.deleteProductAdmin,
  getProductAnalytics: exports.getProductAnalytics,
};
