
exports.getAdminAnalytics = async (req, res) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const [
      totalOrders,
      totalSales,
      ordersThisMonth,
      salesThisMonth,
      statusCounts,
      topArtisans,
      topProducts,
      recentOrders,
      totalBuyers,
      totalArtisans,
    ] = await Promise.all([
      Order.countDocuments(),
      Order.aggregate([
        { $match: { paymentStatus: "paid" } },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
      Order.countDocuments({ orderDate: { $gte: startOfMonth } }),
      Order.aggregate([
        {
          $match: { paymentStatus: "paid", orderDate: { $gte: startOfMonth } },
        },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
      Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: { paymentStatus: "paid" } },
        { $group: { _id: "$artisanId", sales: { $sum: "$totalAmount" } } },
        { $sort: { sales: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "artisan",
          },
        },
        { $unwind: "$artisan" },
      ]),
      Order.aggregate([
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productId",
            sales: { $sum: "$items.subtotal" },
            quantity: { $sum: "$items.quantity" },
          },
        },
        { $sort: { sales: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: "products",
            localField: "_id",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
      ]),
      Order.find()
        .sort({ orderDate: -1 })
        .limit(10)
        .populate("artisanId", "fullName")
        .populate("buyerId", "fullName")
        .populate("items.productId", "title images"),
      User.countDocuments({ role: "buyer" }),
      User.countDocuments({ role: "artisan" }),
    ]);

    res.json({
      totalOrders,
      totalSales: totalSales[0]?.total || 0,
      ordersThisMonth,
      salesThisMonth: salesThisMonth[0]?.total || 0,
      statusCounts,
      topArtisans,
      topProducts,
      recentOrders,
      totalBuyers,
      totalArtisans,
    });
  } catch (err) {
    console.error("Admin analytics error:", err);
    res
      .status(500)
      .json({ message: "Failed to get analytics", error: err.message });
  }
};


exports.getArtisanAnalytics = async (req, res) => {
  try {
    const artisanId = req.user.id;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const [
      totalOrders,
      totalSales,
      ordersThisMonth,
      salesThisMonth,
      statusCounts,
      topProducts,
      recentOrders,
      lowStockProducts,
    ] = await Promise.all([
      Order.countDocuments({ artisanId }),
      Order.aggregate([
        {
          $match: {
            artisanId: new mongoose.Types.ObjectId(artisanId),
            paymentStatus: "paid",
          },
        },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
      Order.countDocuments({ artisanId, orderDate: { $gte: startOfMonth } }),
      Order.aggregate([
        {
          $match: {
            artisanId: new mongoose.Types.ObjectId(artisanId),
            paymentStatus: "paid",
            orderDate: { $gte: startOfMonth },
          },
        },
        { $group: { _id: null, total: { $sum: "$totalAmount" } } },
      ]),
      Order.aggregate([
        { $match: { artisanId: new mongoose.Types.ObjectId(artisanId) } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Order.aggregate([
        { $match: { artisanId: new mongoose.Types.ObjectId(artisanId) } },
        { $unwind: "$items" },
        {
          $group: {
            _id: "$items.productId",
            sales: { $sum: "$items.subtotal" },
            quantity: { $sum: "$items.quantity" },
          },
        },
        { $sort: { sales: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: "products",
            localField: "_id",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
      ]),
      Order.find({ artisanId })
        .sort({ orderDate: -1 })
        .limit(10)
        .populate("buyerId", "fullName")
        .populate("items.productId", "title images"),
      Product.find({ artisanId, stock: { $lte: 5 } }).select("title stock"),
    ]);

    res.json({
      totalOrders,
      totalSales: totalSales[0]?.total || 0,
      ordersThisMonth,
      salesThisMonth: salesThisMonth[0]?.total || 0,
      statusCounts,
      topProducts,
      recentOrders,
      lowStockProducts,
    });
  } catch (err) {
    console.error("Artisan analytics error:", err);
    res
      .status(500)
      .json({ message: "Failed to get analytics", error: err.message });
  }
};

const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const User = require("../models/User");
const mongoose = require("mongoose");
const axios = require("axios");


function generateOrderNumber() {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 5);
  return `FC${timestamp}${random}`.toUpperCase();
}


function groupItemsByArtisan(cartItems) {
  const groupedItems = {};

  cartItems.forEach((item) => {
    
    const artisanId = item.productId.artisanId._id || item.productId.artisanId;
    const artisanIdString = artisanId.toString();

    if (!groupedItems[artisanIdString]) {
      groupedItems[artisanIdString] = {
        artisanId: artisanId, 
        artisanInfo: item.productId.artisanId,
        items: [],
        subtotal: 0,
        discountAmount: 0,
      };
    }

    const itemSubtotal =
      (item.discountPrice > 0 ? item.discountPrice : item.price) *
      item.quantity;
    const itemDiscount =
      item.discountPrice > 0
        ? (item.price - item.discountPrice) * item.quantity
        : 0;

    groupedItems[artisanIdString].items.push({
      productId: item.productId._id,
      title: item.productId.title,
      images: item.productId.images,
      quantity: item.quantity,
      price: item.price,
      discountPrice: item.discountPrice,
      subtotal: itemSubtotal,
    });

    groupedItems[artisanIdString].subtotal += itemSubtotal;
    groupedItems[artisanIdString].discountAmount += itemDiscount;
  });

  return Object.values(groupedItems);
}


exports.createOrder = async (req, res) => {
  try {
    const { shippingAddress, buyerNotes, paymentMethod = "khalti" } = req.body;
    const userId = req.user.id;

    
    if (
      !shippingAddress ||
      !shippingAddress.fullName ||
      !shippingAddress.phone ||
      !shippingAddress.address
    ) {
      return res.status(400).json({
        message: "Complete shipping address is required",
      });
    }

    
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    
    const cart = await Cart.findOne({ userId }).populate({
      path: "items.productId",
      select:
        "title images price discountPrice stock status isApproved artisanId",
      populate: {
        path: "artisanId",
        select: "fullName email",
      },
    });

    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ message: "Cart is empty" });
    }

    
    for (let item of cart.items) {
      const product = item.productId;

      if (!product || !product.isApproved || product.status !== "active") {
        return res.status(400).json({
          message: `Product "${
            product?.title || "Unknown"
          }" is no longer available`,
        });
      }

      if (item.quantity > product.stock) {
        return res.status(400).json({
          message: `Only ${product.stock} items available for "${product.title}"`,
        });
      }
    }

    
    const artisanGroups = groupItemsByArtisan(cart.items);
    const createdOrders = [];

    
    for (let group of artisanGroups) {
      const shippingCost = 100; 
      const totalAmount = group.subtotal + shippingCost;

      const order = new Order({
        orderNumber: generateOrderNumber(),
        buyerId: userId,
        artisanId: group.artisanId, 
        items: group.items,
        subtotal: group.subtotal,
        discountAmount: group.discountAmount,
        shippingCost,
        totalAmount,
        shippingAddress,
        buyerNotes,
        paymentMethod,
        status: "pending",
        paymentStatus: "pending",
      });

      const savedOrder = await order.save();
      createdOrders.push(savedOrder);

      
      for (let item of group.items) {
        await Product.findByIdAndUpdate(item.productId, {
          $inc: { stock: -item.quantity },
        });
      }
    }

    
    await Cart.findOneAndUpdate(
      { userId },
      {
        items: [],
        totalItems: 0,
        totalPrice: 0,
        totalDiscountPrice: 0,
      }
    );

    
    const totalPaymentAmount = createdOrders.reduce(
      (sum, order) => sum + order.totalAmount,
      0
    );

    
    if (paymentMethod === "cash_on_delivery") {
      
      await Order.updateMany(
        { _id: { $in: createdOrders.map((o) => o._id) } },
        { $set: { status: "confirmed", paymentStatus: "pending" } }
      );

      return res.status(201).json({
        message: "Orders created successfully",
        orders: createdOrders,
        totalOrders: createdOrders.length,
        totalAmount: totalPaymentAmount,
        paymentRequired: false,
      });
    }

    
    if (paymentMethod === "khalti") {
      try {
        const purchase_order_id = createdOrders
          .map((o) => o.orderNumber)
          .join("-");

        
        const product_details = [];
        createdOrders.forEach((order) => {
          order.items.forEach((item) => {
            product_details.push({
              identity: item.productId.toString(),
              name: item.title,
              total_price: item.subtotal * 100, 
              quantity: item.quantity,
              unit_price:
                (item.discountPrice > 0 ? item.discountPrice : item.price) *
                100,
            });
          });
        });

        
        const amount_breakdown = [
          {
            label: "Products Total",
            amount:
              createdOrders.reduce((sum, order) => sum + order.subtotal, 0) *
              100,
          },
          {
            label: "Shipping Cost",
            amount:
              createdOrders.reduce(
                (sum, order) => sum + order.shippingCost,
                0
              ) * 100,
          },
        ];

        const khaltiPayload = {
          return_url: `${process.env.FRONTEND_URL}/payment/success`,
          website_url: process.env.FRONTEND_URL,
          amount: totalPaymentAmount * 100, 
          purchase_order_id: purchase_order_id,
          purchase_order_name: `FairCircle Order${
            createdOrders.length > 1 ? "s" : ""
          } - ${createdOrders.length} item${
            createdOrders.length > 1 ? "s" : ""
          }`,
          customer_info: {
            name: user.fullName,
            email: user.email,
            phone: user.phone || shippingAddress.phone,
          },
          amount_breakdown: amount_breakdown,
          product_details: product_details,
          merchant_username: "faircircle",
          merchant_extra: JSON.stringify({
            orderIds: createdOrders.map((o) => o._id),
            userId: userId,
          }),
        };

        
        const khaltiResponse = await axios.post(
          "https://a.khalti.com/api/v2/epayment/initiate/",
          khaltiPayload,
          {
            headers: {
              Authorization: `Key ${process.env.KHALTI_SECRET_KEY}`,
              "Content-Type": "application/json",
            },
          }
        );

        
        await Order.updateMany(
          { _id: { $in: createdOrders.map((o) => o._id) } },
          {
            $set: {
              "paymentDetails.pidx": khaltiResponse.data.pidx,
              "paymentDetails.purchase_order_id": purchase_order_id,
            },
          }
        );

        res.status(201).json({
          message: "Orders created successfully. Proceed to payment.",
          orders: createdOrders,
          totalOrders: createdOrders.length,
          totalAmount: totalPaymentAmount,
          paymentRequired: true,
          khaltiPayment: {
            pidx: khaltiResponse.data.pidx,
            payment_url: khaltiResponse.data.payment_url,
            expires_at: khaltiResponse.data.expires_at,
            expires_in: khaltiResponse.data.expires_in,
          },
        });
      } catch (khaltiError) {
        console.error(
          "Khalti initiate payment error:",
          khaltiError.response?.data || khaltiError.message
        );

        
        await Order.updateMany(
          { _id: { $in: createdOrders.map((o) => o._id) } },
          { $set: { paymentStatus: "failed" } }
        );

        
        for (let order of createdOrders) {
          for (let item of order.items) {
            await Product.findByIdAndUpdate(item.productId, {
              $inc: { stock: item.quantity },
            });
          }
        }

        return res.status(500).json({
          message: "Orders created but payment initiation failed",
          error: khaltiError.response?.data || khaltiError.message,
          orders: createdOrders,
        });
      }
    }
  } catch (error) {
    console.error("Create order error:", error);
    res.status(500).json({
      message: "Failed to create order",
      error: error.message,
    });
  }
};


exports.handleKhaltiCallback = async (req, res) => {
  try {
    const {
      pidx,
      status,
      transaction_id,
      tidx,
      amount,
      mobile,
      purchase_order_id,
      purchase_order_name,
      total_amount,
    } = req.query;

    console.log("Khalti callback received:", req.query);

    if (status === "Completed") {
      
      const lookupResponse = await axios.post(
        "https://a.khalti.com/api/v2/epayment/lookup/",
        { pidx: pidx },
        {
          headers: {
            Authorization: `Key ${process.env.KHALTI_SECRET_KEY}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (lookupResponse.data.status === "Completed") {
        
        const orderNumbers = purchase_order_id.split("-");

        const updatedOrders = await Order.updateMany(
          { orderNumber: { $in: orderNumbers } },
          {
            $set: {
              paymentStatus: "paid",
              status: "confirmed",
              "paymentDetails.transaction_id": transaction_id,
              "paymentDetails.tidx": tidx,
              "paymentDetails.amount": amount,
              "paymentDetails.mobile": mobile,
              "paymentDetails.status": status,
            },
          }
        );

        
        return res.redirect(
          `${process.env.FRONTEND_URL}/payment/success?pidx=${pidx}&status=completed`
        );
      }
    }

    
    if (status === "User canceled" || status === "Expired") {
      
      const orderNumbers = purchase_order_id.split("-");

      const orders = await Order.find({ orderNumber: { $in: orderNumbers } });

      
      for (let order of orders) {
        for (let item of order.items) {
          await Product.findByIdAndUpdate(item.productId, {
            $inc: { stock: item.quantity },
          });
        }
      }

      
      await Order.updateMany(
        { orderNumber: { $in: orderNumbers } },
        { $set: { paymentStatus: "failed", status: "cancelled" } }
      );

      
      return res.redirect(
        `${process.env.FRONTEND_URL}/payment/failed?pidx=${pidx}&status=${status}`
      );
    }

    
    res.redirect(`${process.env.FRONTEND_URL}/orders?status=${status}`);
  } catch (error) {
    console.error("Khalti callback error:", error);
    res.redirect(`${process.env.FRONTEND_URL}/payment/error`);
  }
};


exports.verifyPayment = async (req, res) => {
  try {
    const { pidx } = req.body;

    if (!pidx) {
      return res.status(400).json({ message: "pidx is required" });
    }

    
    const lookupResponse = await axios.post(
      "https://a.khalti.com/api/v2/epayment/lookup/",
      { pidx: pidx },
      {
        headers: {
          Authorization: `Key ${process.env.KHALTI_SECRET_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    const paymentData = lookupResponse.data;

    
    const orders = await Order.find({
      "paymentDetails.pidx": pidx,
    });

    if (orders.length === 0) {
      return res
        .status(404)
        .json({ message: "Orders not found for this payment" });
    }

    
    if (paymentData.status === "Completed") {
      await Order.updateMany(
        { "paymentDetails.pidx": pidx },
        {
          $set: {
            paymentStatus: "paid",
            status: "confirmed",
            "paymentDetails.transaction_id": paymentData.transaction_id,
            "paymentDetails.status": paymentData.status,
          },
        }
      );
    }

    res.status(200).json({
      message: "Payment status verified",
      paymentStatus: paymentData.status,
      orders: orders.map((o) => ({
        orderNumber: o.orderNumber,
        status: o.status,
        paymentStatus: o.paymentStatus,
      })),
    });
  } catch (error) {
    console.error("Payment verification error:", error);
    res.status(500).json({
      message: "Payment verification failed",
      error: error.response?.data || error.message,
    });
  }
};


exports.getBuyerOrders = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10, status } = req.query;

    const query = { buyerId: userId };
    if (status) {
      query.status = status;
    }

    const orders = await Order.find(query)
      .populate("artisanId", "fullName email")
      .populate("items.productId", "title images")
      .sort({ orderDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Order.countDocuments(query);

    res.status(200).json({
      orders,
      totalOrders: total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1,
    });
  } catch (error) {
    console.error("Get buyer orders error:", error);
    res.status(500).json({
      message: "Failed to retrieve orders",
      error: error.message,
    });
  }
};


exports.getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;

    const order = await Order.findOne({
      _id: orderId,
      buyerId: userId,
    })
      .populate("artisanId", "fullName email phone")
      .populate("items.productId", "title images");

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    res.status(200).json({ order });
  } catch (error) {
    console.error("Get order by ID error:", error);
    res.status(500).json({
      message: "Failed to retrieve order",
      error: error.message,
    });
  }
};


exports.cancelOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const userId = req.user.id;
    const { reason } = req.body;

    const order = await Order.findOne({
      _id: orderId,
      buyerId: userId,
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    
    if (!["pending", "confirmed"].includes(order.status)) {
      return res.status(400).json({
        message: "Order cannot be cancelled at this stage",
      });
    }

    
    order.status = "cancelled";
    if (reason) {
      order.buyerNotes =
        (order.buyerNotes || "") + `\nCancellation reason: ${reason}`;
    }

    await order.save();

    
    for (let item of order.items) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: item.quantity },
      });
    }

    res.status(200).json({
      message: "Order cancelled successfully",
      order,
    });
  } catch (error) {
    console.error("Cancel order error:", error);
    res.status(500).json({
      message: "Failed to cancel order",
      error: error.message,
    });
  }
};


exports.getArtisanOrders = async (req, res) => {
  try {
    const artisanId = req.user.id;
    const { page = 1, limit = 10, status } = req.query;
    const query = { artisanId };
    if (status) query.status = status;

    const orders = await Order.find(query)
      .populate("buyerId", "fullName email phone")
      .populate("items.productId", "title images")
      .sort({ orderDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    const total = await Order.countDocuments(query);

    res.status(200).json({
      orders,
      totalOrders: total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1,
    });
  } catch (error) {
    console.error("Get artisan orders error:", error);
    res.status(500).json({
      message: "Failed to retrieve orders",
      error: error.message,
    });
  }
};


exports.updateOrderStatus = async (req, res) => {
  try {
    const artisanId = req.user.id;
    const { orderId } = req.params;
    const { status } = req.body;
    const allowedStatuses = ["processing", "shipped", "delivered", "cancelled"];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }
    const order = await Order.findOne({ _id: orderId, artisanId });
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
    
    if (
      !["confirmed", "processing", "shipped"].includes(order.status) &&
      status !== "cancelled"
    ) {
      return res
        .status(400)
        .json({ message: "Order cannot be updated at this stage" });
    }
    order.status = status;
    await order.save();
    res.status(200).json({ message: "Order status updated", order });
  } catch (error) {
    console.error("Update order status error:", error);
    res.status(500).json({
      message: "Failed to update order status",
      error: error.message,
    });
  }
};


exports.getAllOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, artisanId, buyerId } = req.query;
    const query = {};
    if (status) query.status = status;
    if (artisanId) query.artisanId = artisanId;
    if (buyerId) query.buyerId = buyerId;

    const orders = await Order.find(query)
      .populate("artisanId", "fullName email")
      .populate("buyerId", "fullName email")
      .populate("items.productId", "title images")
      .sort({ orderDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    const total = await Order.countDocuments(query);

    res.status(200).json({
      orders,
      totalOrders: total,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      hasNext: page < Math.ceil(total / limit),
      hasPrev: page > 1,
    });
  } catch (error) {
    console.error("Get all orders error:", error);
    res.status(500).json({
      message: "Failed to retrieve orders",
      error: error.message,
    });
  }
};
