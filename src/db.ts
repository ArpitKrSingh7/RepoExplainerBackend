import mongoose from 'mongoose';
import config from './config/config.js';

export async function connectMongoDB() {
  try {
    await mongoose.connect(config.mongoDBURL);
    console.log('MongoDB connected');
  } catch (error) {
    // Don't crash the process: requests will report the problem instead.
    console.error('MongoDB connection failed:', (error as Error).message);
  }
}
