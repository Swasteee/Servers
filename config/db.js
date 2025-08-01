const mongoose = require("mongoose");
const connectDB = async () => {
  try {
    const dbUri =
      process.env.NODE_ENV === "test"
        ? process.env.TEST_MONGODB_URI
        : process.env.MONGODB_URI;
    await mongoose.connect(dbUri);
    console.log("Database connected: " + dbUri);
  } catch (e) {
    console.error("Error connecting database:", e.message);
  }
};

module.exports = connectDB;
