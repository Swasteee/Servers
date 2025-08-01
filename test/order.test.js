const chai = require("chai");
const chaiHttp = require("chai-http");
const { app } = require("../app");
const mongoose = require("mongoose");
const OTP = require("../models/Otp");
const Product = require("../models/Product");
const ArtisanProfile = require("../models/ArtisanProfile");
const Cart = require("../models/Cart");
const expect = chai.expect;
chai.use(chaiHttp);

let buyerToken,
  artisanToken,
  adminToken,
  orderId,
  buyerEmail,
  buyerId,
  artisanTokenVal,
  artisanId,
  artisanProfileId,
  productId,
  adminEmail;

describe("Order & Cart API", function () {
  this.timeout(20000);

  before(async () => {
    
    buyerEmail = `buyer_${Date.now()}@example.com`;
    const buyerPassword = "password";
    await chai
      .request(app)
      .post("/api/auth/register")
      .send({
        fullName: "Buyer User",
        email: buyerEmail,
        password: buyerPassword,
        role: "buyer",
      });
    await new Promise((r) => setTimeout(r, 500));
    const otpDoc = await OTP.findOne({
      email: buyerEmail,
      purpose: "verification",
    });
    const otp = otpDoc.otp;
    await chai
      .request(app)
      .post("/api/auth/verify")
      .send({ email: buyerEmail, otp });
    const loginRes = await chai
      .request(app)
      .post("/api/auth/login")
      .send({ email: buyerEmail, password: buyerPassword });
    expect(loginRes).to.have.status(200);
    buyerToken = loginRes.body.token;
    buyerId = loginRes.body._id || loginRes.body.user?._id;

    
    const artisanEmail = `artisan_${Date.now()}@example.com`;
    const artisanPassword = "password";
    await chai
      .request(app)
      .post("/api/auth/register")
      .send({
        fullName: "Artisan User",
        email: artisanEmail,
        password: artisanPassword,
        role: "artisan",
      });
    await new Promise((r) => setTimeout(r, 500));
    const artisanOtpDoc = await OTP.findOne({
      email: artisanEmail,
      purpose: "verification",
    });
    const artisanOtp = artisanOtpDoc.otp;
    await chai
      .request(app)
      .post("/api/auth/verify")
      .send({ email: artisanEmail, otp: artisanOtp });
    const artisanLoginRes = await chai
      .request(app)
      .post("/api/auth/login")
      .send({ email: artisanEmail, password: artisanPassword });
    expect(artisanLoginRes).to.have.status(200);
    artisanToken = artisanLoginRes.body.token;
    artisanId = artisanLoginRes.body._id || artisanLoginRes.body.user?._id;
    
    const profile = await ArtisanProfile.create({
      userId: artisanId,
      shopName: "Test Shop",
      artisanStory: "My story",
      location: "Test City",
      isApproved: true,
    });
    artisanProfileId = profile._id;
    
    const productRes = await chai
      .request(app)
      .post("/api/products/artisan/add")
      .set("Authorization", `Bearer ${artisanToken}`)
      .send({
        title: "Order Test Product",
        description: "Desc",
        price: 100,
        category: "Sculptures",
        stock: 10,
      });
    expect(productRes).to.have.status(201);
    productId = productRes.body.product._id;
    
    await Product.findByIdAndUpdate(productId, {
      isApproved: true,
      status: "active",
    });
    
    await chai
      .request(app)
      .post("/api/cart/add")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({ productId, quantity: 1 });

    
    adminEmail = `admin_${Date.now()}@example.com`;
    const adminPassword = "password";
    await chai
      .request(app)
      .post("/api/auth/register")
      .send({
        fullName: "Admin User",
        email: adminEmail,
        password: adminPassword,
        role: "admin",
      });
    await new Promise((r) => setTimeout(r, 500));
    const adminOtpDoc = await OTP.findOne({
      email: adminEmail,
      purpose: "verification",
    });
    const adminOtp = adminOtpDoc.otp;
    await chai
      .request(app)
      .post("/api/auth/verify")
      .send({ email: adminEmail, otp: adminOtp });
    const adminLoginRes = await chai
      .request(app)
      .post("/api/auth/login")
      .send({ email: adminEmail, password: adminPassword });
    expect(adminLoginRes).to.have.status(200);
    adminToken = adminLoginRes.body.token;
  });

  it("should create an order", async () => {
    const res = await chai
      .request(app)
      .post("/api/orders/create")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({
        shippingAddress: {
          fullName: "Buyer",
          phone: "1234567890",
          address: "Test Address",
        },
      });
    expect(res).to.have.status(201);
    expect(res.body).to.have.property("orders");
    orderId = res.body.orders[0]._id;
  });

  it("should get buyer orders", async () => {
    const res = await chai
      .request(app)
      .get("/api/orders/my-orders")
      .set("Authorization", `Bearer ${buyerToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("orders");
  });

  it("should cancel an order", async () => {
    const res = await chai
      .request(app)
      .put(`/api/orders/${orderId}/cancel`)
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({ reason: "Changed mind" });
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("order");
  });

  it("should get artisan orders", async () => {
    const res = await chai
      .request(app)
      .get("/api/orders/artisan/orders")
      .set("Authorization", `Bearer ${artisanToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("orders");
  });



  it("should get admin orders", async () => {
    const res = await chai
      .request(app)
      .get("/api/orders/admin/orders")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("orders");
  });
  after(async () => {
    const User = mongoose.model("User");
    const Order = mongoose.model("Order");
    await Product.deleteMany({ _id: productId });
    await ArtisanProfile.deleteOne({ _id: artisanProfileId });
    await User.deleteOne({ email: buyerEmail });
    await User.deleteOne({ email: adminEmail });
    await OTP.deleteMany({ email: buyerEmail });
    await OTP.deleteMany({ email: adminEmail });
    await Cart.deleteMany({ userId: buyerId });
    await Order.deleteMany({ _id: orderId });
  });
});
