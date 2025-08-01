const chai = require("chai");
const chaiHttp = require("chai-http");
const { app } = require("../app");
const mongoose = require("mongoose");
const OTP = require("../models/Otp");
const expect = chai.expect;
chai.use(chaiHttp);

let artisanToken, adminToken, artisanEmail, adminEmail;

describe("Analytics API", function () {
  this.timeout(15000);

  before(async () => {
    
    artisanEmail = `artisan_${Date.now()}@example.com`;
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

  it("should get admin analytics", async () => {
    const res = await chai
      .request(app)
      .get("/api/orders/admin/analytics")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("totalOrders");
  });

  it("should get artisan analytics", async () => {
    const res = await chai
      .request(app)
      .get("/api/orders/artisan/analytics")
      .set("Authorization", `Bearer ${artisanToken}`);
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("totalOrders");
  });

  after(async () => {
    
    const User = mongoose.model("User");
    await User.deleteOne({ email: artisanEmail });
    await User.deleteOne({ email: adminEmail });
    await OTP.deleteMany({ email: artisanEmail });
    await OTP.deleteMany({ email: adminEmail });
  });
});
