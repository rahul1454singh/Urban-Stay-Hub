const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      console.warn(' MONGODB_URI is not defined in the environment variables. Skipping database connection.');
      return;
    }

    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(` MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(` MongoDB Connection Error: ${error.message}`);
    // Do not exit process if DB fails, allow API to still start for health checks
    // process.exit(1); 
  }
};

module.exports = connectDB;
