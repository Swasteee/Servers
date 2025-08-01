const Product = require("../models/Product");
const User = require("../models/User");
const ArtisanProfile = require("../models/ArtisanProfile");
const fs = require("fs");
const path = require("path");


const deleteImages = (images) => {
  images.forEach((imagePath) => {
    const fullPath = path.join("public", imagePath);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  });
};


exports.addProduct = async (req, res) => {
  const {
    title,
    description,
    price,
    discountPrice,
    category,
    tags,
    stock,
    isFairTrade,
    isEcoFriendly,
    materials,
    dimensions,
  } = req.body;

  try {
    
    const artisanProfile = await ArtisanProfile.findOne({
      userId: req.user._id,
      isApproved: true,
    });

    if (!artisanProfile) {
      return res.status(403).json({
        message: "Your artisan profile must be approved before adding products",
      });
    }

    
    const images = req.files ? req.files.map((file) => file.filename) : [];

    
    let parsedDimensions = {};
    if (dimensions) {
      try {
        parsedDimensions =
          typeof dimensions === "string" ? JSON.parse(dimensions) : dimensions;
      } catch (err) {
        parsedDimensions = {};
      }
    }

    
    const parsedTags = tags
      ? Array.isArray(tags)
        ? tags
        : tags.split(",").map((tag) => tag.trim())
      : [];
    const parsedMaterials = materials
      ? Array.isArray(materials)
        ? materials
        : materials.split(",").map((mat) => mat.trim())
      : [];

    const product = await Product.create({
      artisanId: req.user._id,
      title,
      description,
      images,
      price: parseFloat(price),
      discountPrice: discountPrice ? parseFloat(discountPrice) : 0,
      category,
      tags: parsedTags,
      stock: parseInt(stock),
      isFairTrade: isFairTrade === "true",
      isEcoFriendly: isEcoFriendly === "true",
      materials: parsedMaterials,
      dimensions: parsedDimensions,
    });

    const populatedProduct = await Product.findById(product._id).populate(
      "artisanId",
      "fullName email avatar"
    );

    res.status(201).json({
      message:
        "Product added successfully. It will be available after admin approval.",
      product: populatedProduct,
    });
  } catch (err) {
    
    if (req.files) {
      const imagePaths = req.files.map((file) => file.filename);
      deleteImages(imagePaths);
    }

    res.status(500).json({
      message: "Failed to add product",
      error: err.message,
    });
  }
};


exports.getMyProducts = async (req, res) => {
  const { page = 1, limit = 10, status, search } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  try {
    
    const filter = { artisanId: req.user._id };

    if (status) {
      filter.status = status;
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

    res.json({
      products,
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
      message: "Failed to retrieve products",
      error: err.message,
    });
  }
};


exports.getMyProductById = async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      artisanId: req.user._id,
    }).populate("artisanId", "fullName email avatar");

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);
  } catch (err) {
    res.status(500).json({
      message: "Failed to retrieve product",
      error: err.message,
    });
  }
};


exports.updateProduct = async (req, res) => {
  const {
    title,
    description,
    price,
    discountPrice,
    category,
    tags,
    stock,
    isFairTrade,
    isEcoFriendly,
    materials,
    dimensions,
    removeImages,
  } = req.body;

  try {
    const product = await Product.findOne({
      _id: req.params.id,
      artisanId: req.user._id,
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    
    let updatedImages = [...product.images];

    
    if (removeImages) {
      const imagesToRemove = Array.isArray(removeImages)
        ? removeImages
        : [removeImages];
      imagesToRemove.forEach((imageToRemove) => {
        const index = updatedImages.indexOf(imageToRemove);
        if (index > -1) {
          updatedImages.splice(index, 1);
          
          const fullPath = path.join("public", imageToRemove);
          if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
          }
        }
      });
    }

    
    if (req.files && req.files.length > 0) {
      const newImages = req.files.map((file) => file.filename);
      updatedImages = [...updatedImages, ...newImages];

      
      if (updatedImages.length > 10) {
        
        deleteImages(newImages);
        return res
          .status(400)
          .json({ message: "Maximum 10 images allowed per product" });
      }
    }

    
    let parsedDimensions = product.dimensions;
    if (dimensions) {
      try {
        parsedDimensions =
          typeof dimensions === "string" ? JSON.parse(dimensions) : dimensions;
      } catch (err) {
        
      }
    }

    
    const parsedTags = tags
      ? Array.isArray(tags)
        ? tags
        : tags.split(",").map((tag) => tag.trim())
      : product.tags;
    const parsedMaterials = materials
      ? Array.isArray(materials)
        ? materials
        : materials.split(",").map((mat) => mat.trim())
      : product.materials;

    
    console.log(
      "[UpdateProduct] Incoming price:",
      price,
      "discountPrice:",
      discountPrice
    );
    console.log(
      "[UpdateProduct] Existing price:",
      product.price,
      "discountPrice:",
      product.discountPrice
    );

    
    let newPrice = product.price;
    let newDiscountPrice = product.discountPrice;
    if (price !== undefined) newPrice = parseFloat(price);
    if (discountPrice !== undefined)
      newDiscountPrice = parseFloat(discountPrice);

    console.log(
      "[UpdateProduct] Will update to price:",
      newPrice,
      "discountPrice:",
      newDiscountPrice
    );

    
    if (newDiscountPrice >= newPrice) {
      console.log("[UpdateProduct] Validation failed: discountPrice >= price");
      return res.status(400).json({
        message: "Discount price must be less than original price",
        debug: {
          price: newPrice,
          discountPrice: newDiscountPrice,
        },
      });
    }

    
    const updateObj = {
      title: title || product.title,
      description: description || product.description,
      images: updatedImages,
      price: newPrice, 
      discountPrice: newDiscountPrice, 
      category: category || product.category,
      tags: parsedTags,
      stock: stock !== undefined ? parseInt(stock) : product.stock,
      isFairTrade:
        isFairTrade !== undefined
          ? isFairTrade === "true"
          : product.isFairTrade,
      isEcoFriendly:
        isEcoFriendly !== undefined
          ? isEcoFriendly === "true"
          : product.isEcoFriendly,
      materials: parsedMaterials,
      dimensions: parsedDimensions,
      isApproved:product.isApproved,
      rejectionReason:
        title || description || price || category
          ? ""
          : product.rejectionReason,
    };
    console.log("[UpdateProduct] Update object:", updateObj);

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      updateObj,
      { new: true, runValidators: true }
    ).populate("artisanId", "fullName email avatar");

    res.json({
      message: "Product updated successfully",
      product: updatedProduct,
    });
  } catch (err) {
    
    if (req.files) {
      const imagePaths = req.files.map((file) => file.filename);
      deleteImages(imagePaths);
    }

    console.error("[UpdateProduct] Error:", err);
    res.status(500).json({
      message: "Failed to update product",
      error: err.message,
    });
  }
};


exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      artisanId: req.user._id,
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    
    deleteImages(product.images);

    await Product.findByIdAndDelete(req.params.id);

    res.json({ message: "Product deleted successfully" });
  } catch (err) {
    res.status(500).json({
      message: "Failed to delete product",
      error: err.message,
    });
  }
};


exports.updateStock = async (req, res) => {
  const { stock, operation = "set" } = req.body;

  try {
    const product = await Product.findOne({
      _id: req.params.id,
      artisanId: req.user._id,
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    let newStock;
    switch (operation) {
      case "add":
        newStock = product.stock + parseInt(stock);
        break;
      case "subtract":
        newStock = Math.max(0, product.stock - parseInt(stock));
        break;
      case "set":
      default:
        newStock = parseInt(stock);
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { stock: newStock },
      { new: true, runValidators: true }
    ).populate("artisanId", "fullName email avatar");

    res.json({
      message: "Stock updated successfully",
      product: updatedProduct,
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to update stock",
      error: err.message,
    });
  }
};


exports.updateDiscount = async (req, res) => {
  const { discountPrice, discountType, discountValue } = req.body;

  try {
    const product = await Product.findOne({
      _id: req.params.id,
      artisanId: req.user._id,
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    let newDiscountPrice = 0;

    if (discountPrice !== undefined) {
      newDiscountPrice = parseFloat(discountPrice);
    } else if (discountType && discountValue) {
      if (discountType === "percentage") {
        const percentage = parseFloat(discountValue);
        newDiscountPrice = product.price - (product.price * percentage) / 100;
      } else if (discountType === "fixed") {
        newDiscountPrice = product.price - parseFloat(discountValue);
      }
      newDiscountPrice = Math.max(0, newDiscountPrice);
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { discountPrice: newDiscountPrice },
      { new: true, runValidators: true }
    ).populate("artisanId", "fullName email avatar");

    res.json({
      message:
        newDiscountPrice > 0
          ? "Discount applied successfully"
          : "Discount removed successfully",
      product: updatedProduct,
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to update discount",
      error: err.message,
    });
  }
};


exports.updateStatus = async (req, res) => {
  const { status } = req.body;

  try {
    const product = await Product.findOne({
      _id: req.params.id,
      artisanId: req.user._id,
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    ).populate("artisanId", "fullName email avatar");

    res.json({
      message: "Product status updated successfully",
      product: updatedProduct,
    });
  } catch (err) {
    res.status(500).json({
      message: "Failed to update status",
      error: err.message,
    });
  }
};

module.exports = {
  addProduct: exports.addProduct,
  getMyProducts: exports.getMyProducts,
  getMyProductById: exports.getMyProductById,
  updateProduct: exports.updateProduct,
  deleteProduct: exports.deleteProduct,
  updateStock: exports.updateStock,
  updateDiscount: exports.updateDiscount,
  updateStatus: exports.updateStatus,
};
