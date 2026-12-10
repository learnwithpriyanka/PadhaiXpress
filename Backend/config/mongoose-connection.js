const mongoose = require("mongoose");

async function connectDB() {
  if (!process.env.MONGO_URL) {
    console.error(
      'MONGO_URL is not set. Copy .env.example to .env and set MONGO_URL ' +
      '(MongoDB Atlas -> your cluster -> Connect -> Drivers).'
    );
    process.exit(1); // Exit: the server must not listen while the DB is down
  }
  try {
    await mongoose.connect(process.env.MONGO_URL);
    console.log("Connected to MongoDB");
  } catch (err) {
    console.error("MongoDB connection error:", err);
    process.exit(1); // Exit the process if the connection fails
  }
}

module.exports = connectDB; // Export the connectDB function
