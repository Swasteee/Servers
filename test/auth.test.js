const chai = require("chai");
const chaiHttp = require("chai-http");
const { app } = require("../app");
const mongoose = require("mongoose");
const OTP = require("../models/Otp");
const expect = chai.expect;

chai.use(chaiHttp);

describe("Auth & User API", function () {
  this.timeout(15000);

  let buyerToken;
  
  const buyerEmail = `buyer_${Date.now()}@example.com`;
  const buyerPassword = "password";

  it("should register a buyer", async () => {
    const res = await chai.request(app).post("/api/auth/register").send({
      fullName: "Buyer User",
      email: buyerEmail,
      password: buyerPassword,
      role: "buyer",
    });
    expect(res).to.have.status(201);
    expect(res.body).to.have.property("message");
  });

  it("should verify buyer OTP", async () => {
    
    await new Promise((r) => setTimeout(r, 500));
    const otpDoc = await OTP.findOne({
      email: buyerEmail,
      purpose: "verification",
    });
    expect(otpDoc).to.exist;
    const otp = otpDoc.otp;
    const res = await chai
      .request(app)
      .post("/api/auth/verify")
      .send({ email: buyerEmail, otp });
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("message");
  });

  it("should login as buyer", async () => {
    const res = await chai
      .request(app)
      .post("/api/auth/login")
      .send({ email: buyerEmail, password: buyerPassword });
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("token");
    buyerToken = res.body.token;
  });

  it("should get buyer profile", async () => {
    const res = await chai
      .request(app)
      .get("/api/auth/profile")
      .set("Authorization", `Bearer ${buyerToken}`);
    expect(res).to.have.status(200);
    expect(res.body.user).to.have.property("email", buyerEmail);
  });

  it("should update buyer profile", async () => {
    const res = await chai
      .request(app)
      .put("/api/auth/update-profile")
      .set("Authorization", `Bearer ${buyerToken}`)
      .send({ fullName: "Buyer User Updated" });
    expect(res).to.have.status(200);
    expect(res.body).to.have.property("message");
  });

  after(async () => {
    
    const User = mongoose.model("User");
    await User.deleteOne({ email: buyerEmail });
    await OTP.deleteMany({ email: buyerEmail });
  });
});
