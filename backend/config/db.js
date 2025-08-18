const mongoose = require('mongoose');

const connectDb = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/splitways';
    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ MongoDB connected to:', mongoUri);
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    console.log('💡 Try using a local MongoDB or check your connection string');
    process.exit(1);
  }
};

module.exports = connectDb;
