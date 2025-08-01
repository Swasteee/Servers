const chai = require("chai");
const chaiHttp = require("chai-http");
const { app } = require("../app");
const mongoose = require("mongoose");
const OTP = require("../models/Otp");
const ArtisanProfile = require("../models/ArtisanProfile");
const Product = require("../models/Product");
const expect = chai.expect;
chai.use(chaiHttp);

let artisanToken, productId, artisanEmail, artisanId, artisanProfileId;

describe("Product API", function () {
  this.timeout(20000);

  before(async () => {
    artisanEmail = `artisan_${Date.now()}@example.com`;
    const password = "password";
    await chai
      .request(app)
      .post("/api/auth/register")
      .send({
        fullName: "Artisan User",
        email: artisanEmail,
        password,
        role: "artisan",
      });

    await new Promise((r) => setTimeout(r, 500));
    const otpDoc = await OTP.findOne({
      email: artisanEmail,
      purpose: "verification",
    });
    const otp = otpDoc.otp;
    await chai
      .request(app)
      .post("/api/auth/verify")
      .send({ email: artisanEmail, otp });

    const loginRes = await chai
      .request(app)
      .post("/api/auth/login")
      .send({ email: artisanEmail, password });
    expect(loginRes).to.have.status(200);
    artisanToken = loginRes.body.token;
    artisanId = loginRes.body._id || loginRes.body.user?._id;

    const profile = await ArtisanProfile.create({
      userId: artisanId,
      shopName: "Test Shop",
      artisanStory: "My story",
      location: "Test City",
      isApproved: true,
    });
    artisanProfileId = profile._id;
  });

  it("should add a product", async () => {
    const res = await chai
      .request(app)
      .post("/api/products/artisan/add")
      .set("Authorization", `Bearer ${artisanToken}`)
      .send({
        title: "Test Product",
        description: "Desc",
        price: 100,
        category: "Sculptures",
        stock: 10,
      });
    expect(res).to.have.status(201);
    expect(res.body).to.have.property("product");
    productId = res.body.product._id;
  });

  it("should get my products", async () => {
    const res = await chai
      .request(app)
      .get("/api/products/artisan/my-products")
      .set("Authorization", `Bearer ${artisanToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("products");
  });

  it("should update a product", async () => {
    const res = await chai
      .request(app)
      .put(`/api/products/artisan/${productId}`)
      .set("Authorization", `Bearer ${artisanToken}`)
      .send({ title: "Updated Product" });
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("product");
  });

  it("should delete a product", async () => {
    const res = await chai
      .request(app)
      .delete(`/api/products/artisan/${productId}`)
      .set("Authorization", `Bearer ${artisanToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("message");
  });

  it("should get all products (public)", async () => {
    const res = await chai.request(app).get("/api/products");
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("products");
  });

  after(async () => {
    const User = mongoose.model("User");
    await Product.deleteMany({ artisanId });
    await ArtisanProfile.deleteOne({ _id: artisanProfileId });
    await User.deleteOne({ email: artisanEmail });
    await OTP.deleteMany({ email: artisanEmail });
  });
});
