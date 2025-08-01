const chai = require("chai");
const chaiHttp = require("chai-http");
const { app } = require("../app");
const mongoose = require("mongoose");
const OTP = require("../models/Otp");
const ArtisanProfile = require("../models/ArtisanProfile");
const expect = chai.expect;
chai.use(chaiHttp);

let artisanToken, artisanEmail, artisanId, artisanProfileId;

describe("Artisan Profile API", function () {
  this.timeout(15000);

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
  });

  it("should create artisan profile", async () => {
    const res = await chai
      .request(app)
      .post("/api/artisan/profile")
      .set("Authorization", `Bearer ${artisanToken}`)
      .send({
        shopName: "Test Shop",
        artisanStory: "Story",
        location: "City",
        specialty: "Crafts",
      });
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("profile");
    artisanProfileId = res.body.profile._id;
  });

  it("should get my artisan profile", async () => {
    const res = await chai
      .request(app)
      .get("/api/artisan/my-profile")
      .set("Authorization", `Bearer ${artisanToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("shopName", "Test Shop");
  });

  it("should update artisan profile", async () => {
    const res = await chai
      .request(app)
      .post("/api/artisan/profile")
      .set("Authorization", `Bearer ${artisanToken}`)
      .send({
        shopName: "Updated Shop",
        artisanStory: "Updated",
        location: "New City",
        specialty: "New Crafts",
      });
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("profile");
  });

  it("should get all approved artisans (public)", async () => {
    const res = await chai.request(app).get("/api/artisan");
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("artisans");
  });

  after(async () => {
    const User = mongoose.model("User");
    await ArtisanProfile.deleteOne({ _id: artisanProfileId });
    await User.deleteOne({ email: artisanEmail });
    await OTP.deleteMany({ email: artisanEmail });
  });
});
