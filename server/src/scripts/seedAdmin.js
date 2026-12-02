import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';

/**
 * Idempotent CLI script to initialize the first administrator account
 * from ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD environment variables.
 */
const seedAdmin = async () => {
  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    console.error('Seed error: ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set.');
    process.exit(1);
  }

  await connectDB();

  try {
    const existingAdmin = await User.findOne({ role: 'admin' });
    if (existingAdmin) {
      console.log('Admin account already exists. Skipping seed.');
      return;
    }

    const existingEmailUser = await User.findOne({ email });
    if (existingEmailUser) {
      console.error('Seed error: A non-admin account already uses ADMIN_EMAIL.');
      process.exitCode = 1;
      return;
    }

    await User.create({
      name,
      email,
      password,
      role: 'admin',
    });

    console.log(`Admin account created for ${email}.`);
  } finally {
    await mongoose.disconnect();
  }
};

seedAdmin().catch((error) => {
  console.error(`Admin seed failed: ${error.message}`);
  process.exit(1);
});
