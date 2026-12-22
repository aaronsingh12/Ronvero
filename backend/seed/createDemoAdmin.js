import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';

const run = async () => {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const name = String(process.env.ADMIN_NAME || '').trim();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email || !name || password.length < 12) {
    throw new Error('Set ADMIN_NAME, ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters in backend/.env');
  }

  await connectDB();

  const admin = await User.findOne({ email }).select('+password');
  if (admin) {
    admin.name = name;
    admin.password = password;
    admin.role = 'admin';
    admin.isEmailVerified = true;
    admin.authVersion = (admin.authVersion || 0) + 1;
    await admin.save({ validateBeforeSave: false });
    console.log(`Updated admin account ${email}`);
  } else {
    const newAdmin = new User({ name, email, password, role: 'admin', isEmailVerified: true });
    await newAdmin.save({ validateBeforeSave: false });
    console.log(`Created admin account ${email}`);
  }

  await mongoose.connection.close();
};

run().catch(async (error) => {
  console.error('Could not create demo admin:', error);
  await mongoose.connection.close();
  process.exit(1);
});
