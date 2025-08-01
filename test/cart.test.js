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

describe("Cart API", function () {
  this.timeout(20000);

  let buyerToken,
    buyerEmail,
    buyerId,
    productId,
    artisanToken,
    artisanId,
    artisanProfileId;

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
        title: "Cart Test Product",
        description: "Desc",
        price: 50,
        category: "Sculptures",
        stock: 100,
      });
    expect(productRes).to.have.status(201);
    productId = productRes.body.product._id;
    
    await Product.findByIdAndUpdate(productId, {
      isApproved: true,
      status: "active",
    });
  });

  it("should add a product to cart", async () => {
    const res = await chai
      .request(app)
      .post("/api/cart/add")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({ productId, quantity: 2 });
    if (res.status !== 200) {
      console.error("Add to cart failed:", res.body);
    }
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("cart");
    expect(res.body.cart.items[0].productId).to.exist;
  });

  it("should get the cart", async () => {
    const res = await chai
      .request(app)
      .get("/api/cart/")
      .set("Authorization", `Bearer ${buyerToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("cart");
    expect(res.body.cart.items.length).to.be.greaterThan(0);
  });

  it("should update cart item quantity", async () => {
    
    const cart = await Cart.findOne({ userId: buyerId });
    const itemId = cart.items[0]._id;
    const res = await chai
      .request(app)
      .put(`/api/cart/item/${itemId}`)
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({ quantity: 5 });
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("cart");
    expect(res.body.cart.items[0].quantity).to.equal(5);
  });

  it("should get cart count", async () => {
    const res = await chai
      .request(app)
      .get("/api/cart/count")
      .set("Authorization", `Bearer ${buyerToken}`);
    expect(res).to.have.status(200);
    
    const count =
      res.body.count !== undefined ? res.body.count : res.body.totalItems;
    expect(count).to.be.greaterThan(0);
  });

  it("should remove a cart item", async () => {
    
    const cart = await Cart.findOne({ userId: buyerId });
    const itemId = cart.items[0]._id;
    const res = await chai
      .request(app)
      .delete(`/api/cart/item/${itemId}`)
      .set("Authorization", `Bearer ${buyerToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("cart");
    expect(res.body.cart.items.length).to.equal(0);
  });

  it("should clear the cart", async () => {
    
    await chai
      .request(app)
      .post("/api/cart/add")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({ productId, quantity: 1 });
    const res = await chai
      .request(app)
      .delete("/api/cart/clear")
      .set("Authorization", `Bearer ${buyerToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("cart");
    expect(res.body.cart.items.length).to.equal(0);
  });

  after(async () => {
    
    const User = mongoose.model("User");
    await Product.deleteMany({ _id: productId });
    await ArtisanProfile.deleteOne({ _id: artisanProfileId });
    await User.deleteOne({ email: buyerEmail });
    await OTP.deleteMany({ email: buyerEmail });
    await Cart.deleteMany({ userId: buyerId });
  });
});
