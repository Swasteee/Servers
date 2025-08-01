const Cart = require("../models/Cart");
const Product = require("../models/Product");
const mongoose = require("mongoose");


exports.addToCart = async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;
    const userId = req.user.id;

    
    if (!productId || !quantity || quantity < 1) {
      return res.status(400).json({ 
        message: "Product ID and valid quantity are required" 
      });
    }

    
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (!product.isApproved) {
      return res.status(400).json({ message: "Product is not approved" });
    }

    if (product.status !== "active") {
      return res.status(400).json({ message: "Product is not available" });
    }

    if (product.stock < quantity) {
      return res.status(400).json({ 
        message: `Only ${product.stock} items available in stock` 
      });
    }

    
    let cart = await Cart.findOne({ userId });
    
    if (!cart) {
      cart = new Cart({ 
        userId, 
        items: [],
        totalItems: 0,
        totalPrice: 0,
        totalDiscountPrice: 0
      });
    }

    
    const existingItemIndex = cart.items.findIndex(
      item => item.productId.toString() === productId
    );

    if (existingItemIndex > -1) {
      
      const existingItem = cart.items[existingItemIndex];
      const newQuantity = existingItem.quantity + quantity;
      
      
      if (newQuantity > product.stock) {
        return res.status(400).json({ 
          message: `Cannot add ${quantity} more items. Only ${product.stock - existingItem.quantity} more available` 
        });
      }
      
      cart.items[existingItemIndex].quantity = newQuantity;
    } else {
      
      cart.items.push({
        productId,
        quantity,
        price: product.price,
        discountPrice: product.discountPrice || 0
      });
    }

    
    await calculateCartTotals(cart);
    
    await cart.save();

    
    await cart.populate({
      path: 'items.productId',
      select: 'title images price discountPrice stock status'
    });

    res.status(200).json({
      message: "Item added to cart successfully",
      cart
    });

  } catch (error) {
    console.error("Add to cart error:", error);
    res.status(500).json({ 
      message: "Failed to add item to cart", 
      error: error.message 
    });
  }
};


exports.getCart = async (req, res) => {
  try {
    const userId = req.user.id;

    let cart = await Cart.findOne({ userId }).populate({
      path: 'items.productId',
      select: 'title images price discountPrice stock status isApproved artisanId',
      populate: {
        path: 'artisanId',
        select: 'fullName'
      }
    });

    if (!cart) {
      cart = new Cart({ 
        userId, 
        items: [],
        totalItems: 0,
        totalPrice: 0,
        totalDiscountPrice: 0
      });
      await cart.save();
    }

    
    const validItems = cart.items.filter(item => 
      item.productId && 
      item.productId.isApproved && 
      item.productId.status === 'active'
    );

    
    if (validItems.length !== cart.items.length) {
      cart.items = validItems;
      await calculateCartTotals(cart);
      await cart.save();
    }

    res.status(200).json({ cart });

  } catch (error) {
    console.error("Get cart error:", error);
    res.status(500).json({ 
      message: "Failed to retrieve cart", 
      error: error.message 
    });
  }
};


exports.updateCartItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { quantity } = req.body;
    const userId = req.user.id;

    
    if (!quantity || quantity < 1) {
      return res.status(400).json({ 
        message: "Valid quantity is required" 
      });
    }

    const cart = await Cart.findOne({ userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    
    const itemIndex = cart.items.findIndex(
      item => item._id.toString() === itemId
    );

    if (itemIndex === -1) {
      return res.status(404).json({ message: "Item not found in cart" });
    }

    const cartItem = cart.items[itemIndex];
    
    
    const product = await Product.findById(cartItem.productId);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (quantity > product.stock) {
      return res.status(400).json({ 
        message: `Only ${product.stock} items available in stock` 
      });
    }

    
    cart.items[itemIndex].quantity = quantity;

    
    await calculateCartTotals(cart);
    
    await cart.save();

    
    await cart.populate({
      path: 'items.productId',
      select: 'title images price discountPrice stock status'
    });

    res.status(200).json({
      message: "Cart item updated successfully",
      cart
    });

  } catch (error) {
    console.error("Update cart item error:", error);
    res.status(500).json({ 
      message: "Failed to update cart item", 
      error: error.message 
    });
  }
};


exports.removeCartItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const userId = req.user.id;

    const cart = await Cart.findOne({ userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    
    const itemIndex = cart.items.findIndex(
      item => item._id.toString() === itemId
    );

    if (itemIndex === -1) {
      return res.status(404).json({ message: "Item not found in cart" });
    }

    cart.items.splice(itemIndex, 1);

    
    await calculateCartTotals(cart);
    
    await cart.save();

    
    await cart.populate({
      path: 'items.productId',
      select: 'title images price discountPrice stock status'
    });

    res.status(200).json({
      message: "Item removed from cart successfully",
      cart
    });

  } catch (error) {
    console.error("Remove cart item error:", error);
    res.status(500).json({ 
      message: "Failed to remove cart item", 
      error: error.message 
    });
  }
};


exports.clearCart = async (req, res) => {
  try {
    const userId = req.user.id;

    const cart = await Cart.findOne({ userId });
    if (!cart) {
      return res.status(404).json({ message: "Cart not found" });
    }

    cart.items = [];
    cart.totalItems = 0;
    cart.totalPrice = 0;
    cart.totalDiscountPrice = 0;

    await cart.save();

    res.status(200).json({
      message: "Cart cleared successfully",
      cart
    });

  } catch (error) {
    console.error("Clear cart error:", error);
    res.status(500).json({ 
      message: "Failed to clear cart", 
      error: error.message 
    });
  }
};


exports.getCartCount = async (req, res) => {
  try {
    const userId = req.user.id;

    const cart = await Cart.findOne({ userId });
    const totalItems = cart ? cart.totalItems : 0;

    res.status(200).json({ totalItems });

  } catch (error) {
    console.error("Get cart count error:", error);
    res.status(500).json({ 
      message: "Failed to get cart count", 
      error: error.message 
    });
  }
};


exports.validateCart = async (req, res) => {
  try {
    const userId = req.user.id;

    const cart = await Cart.findOne({ userId }).populate({
      path: 'items.productId',
      select: 'title stock status isApproved'
    });

    if (!cart || cart.items.length === 0) {
      return res.status(200).json({ 
        isValid: true, 
        message: "Cart is empty",
        issues: []
      });
    }

    const issues = [];
    let isValid = true;

    
    for (let item of cart.items) {
      const product = item.productId;
      
      if (!product) {
        issues.push({
          itemId: item._id,
          issue: "Product no longer exists",
          action: "remove"
        });
        isValid = false;
        continue;
      }

      if (!product.isApproved) {
        issues.push({
          itemId: item._id,
          productTitle: product.title,
          issue: "Product is no longer approved",
          action: "remove"
        });
        isValid = false;
        continue;
      }

      if (product.status !== 'active') {
        issues.push({
          itemId: item._id,
          productTitle: product.title,
          issue: "Product is no longer available",
          action: "remove"
        });
        isValid = false;
        continue;
      }

      if (item.quantity > product.stock) {
        issues.push({
          itemId: item._id,
          productTitle: product.title,
          requestedQuantity: item.quantity,
          availableStock: product.stock,
          issue: `Only ${product.stock} items available`,
          action: "reduce_quantity"
        });
        isValid = false;
      }
    }

    res.status(200).json({
      isValid,
      message: isValid ? "Cart is valid" : "Cart has issues that need attention",
      issues,
      totalIssues: issues.length
    });

  } catch (error) {
    console.error("Validate cart error:", error);
    res.status(500).json({ 
      message: "Failed to validate cart", 
      error: error.message 
    });
  }
};


async function calculateCartTotals(cart) {
  let totalItems = 0;
  let totalPrice = 0;
  let totalDiscountPrice = 0;

  cart.items.forEach(item => {
    totalItems += item.quantity;
    
    const itemPrice = item.discountPrice > 0 ? item.discountPrice : item.price;
    totalPrice += item.price * item.quantity;
    totalDiscountPrice += itemPrice * item.quantity;
  });

  cart.totalItems = totalItems;
  cart.totalPrice = totalPrice;
  cart.totalDiscountPrice = totalDiscountPrice;
}