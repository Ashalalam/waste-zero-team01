const mongoose = require("mongoose");
const Opportunity = require("../models/Opportunity");

const connectDB = async () => {
  try {
    if (!process.env.MONGO_URI) {
      console.error("❌ FATAL: MongoDB URI not configured in .env file");
      console.error("Please set MONGO_URI in your .env file");
      process.exit(1);
    }
    
    console.log("🔗 Attempting to connect to MongoDB...");
    console.log("📍 URI:", process.env.MONGO_URI.substring(0, 50) + "...");
    
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      retryWrites: true,
      w: "majority",
      serverSelectionTimeoutMS: 5000,
    });
    
    console.log(`✅ MongoDB Connected Successfully: ${conn.connection.host}`);
    console.log("✅ Collections ready: Users, Opportunities");

    // Index verification (optional — development only)
    if (process.env.NODE_ENV === 'development') {
      const indexes = await Opportunity.collection.getIndexes();
      console.log("🔍 Opportunity Indexes:", Object.keys(indexes));
    }

  } catch (error) {
    console.error("❌ MongoDB Connection Failed:", error.message);
    console.error("💡 Troubleshooting steps:");
    console.error("   1. Check if MongoDB is running locally");
    console.error("   2. Verify MONGO_URI in .env file");
    console.error("   3. If using Atlas, ensure IP is whitelisted");
    console.error("   4. Check your internet connection");
    process.exit(1);
  }
};

module.exports = connectDB;