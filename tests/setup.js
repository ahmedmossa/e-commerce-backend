/**
 * ============================================================================
 * File: tests/setup.js
 * Track: Track Testing & Quality Assurance
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Global Jest setup for test environment isolation, test DB
 *              enforcement, and clean Mongoose teardown.
 * ============================================================================
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { disconnectDB } from '../config/db.js';

dotenv.config({ path: '.env.test', override: false, quiet: true });
if (!process.env.MONGO_URI) {
  dotenv.config({ path: '.env', quiet: true });
}

process.env.NODE_ENV = 'test';

if (
  process.env.MONGO_URI &&
  !process.env.MONGO_URI.toLowerCase().includes('test')
) {
  const separator = process.env.MONGO_URI.includes('?') ? '?' : '';
  const [baseUri, query] = process.env.MONGO_URI.split('?');
  const normalizedBase = baseUri.replace(/\/[^/]*$/, '/ecommerce_test');
  process.env.MONGO_URI = query
    ? `${normalizedBase}${separator}${query}`
    : normalizedBase;
}

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await disconnectDB();
  }
});