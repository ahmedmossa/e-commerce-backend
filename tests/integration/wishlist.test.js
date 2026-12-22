/**
 * ============================================================================
 * File: tests/integration/wishlist.test.js
 * Track: Track 07 - Wishlist
 * Owner: Batoul Ahmed / Ahmed Ibrahim Mossa (QA)
 * Description: Integration tests for /wishlists endpoints covering retrieval,
 *              populated products, duplicate & inactive product guards, removal,
 *              clearing, and auth/ObjectId/404 edge cases.
 * ============================================================================
 */
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../index.js';
import connectDB, { disconnectDB } from '../../config/db.js';
import Product from '../../models/Product.model.js';
import Wishlist from '../../models/Wishlist.model.js';
import Category from '../../models/category.model.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';

const createTestProduct = async (ownerId, overrides = {}) => {
  let category = await Category.findOne({ name: 'General' });
  if (!category) {
    category = await Category.create({
      name: 'General',
      image: { url: 'https://example.com/gen.png', public_id: 'gen_pid' },
    });
  }

  return Product.create({
    name: overrides.name || 'Test Gadget',
    description:
      overrides.description || 'Detailed description for test gadget product',
    price: overrides.price ?? 500,
    discountPrice: overrides.discountPrice,
    stock: overrides.stock ?? 20,
    imageCover: 'https://example.com/gadget.jpg',
    images: [{ public_id: 'gadget_1', url: 'https://example.com/gadget.jpg' }],
    category: category._id,
    isActive: overrides.isActive ?? true,
    createdBy: ownerId,
  });
};

describe('Wishlist Integration Endpoints (/wishlists)', () => {
  beforeAll(async () => {
    await connectDB();
  }, 30000);

  beforeEach(async () => {
    await clearDatabase();
  }, 30000);

  afterAll(async () => {
    if (typeof disconnectDB === 'function') {
      await disconnectDB();
    } else if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }, 30000);

  test(
    'GET /wishlists/my -> rejects unauthenticated requests (401) and returns empty array before creation',
    async () => {
      const unauthRes = await request(app).get('/wishlists/my');
      expect(unauthRes.status).toBe(401);

      const { token: userToken } = await createAuthenticatedUser({ role: 'customer' });

      const emptyRes = await request(app)
        .get('/wishlists/my')
        .set('Authorization', `Bearer ${userToken}`);

      expect(emptyRes.status).toBe(200);
      expect(emptyRes.body.success).toBe(true);
      expect(emptyRes.body.data.products).toEqual([]);
    },
    30000
  );

  test(
    'Wishlist lifecycle -> add populated products, prevent duplicates (400), remove single item, and clear wishlist',
    async () => {
      const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
      const { user: customer, token: userToken } = await createAuthenticatedUser({
        role: 'customer',
      });

      const product1 = await createTestProduct(admin._id, {
        name: 'Wishlist Item 1',
        price: 750,
      });
      const product2 = await createTestProduct(admin._id, {
        name: 'Wishlist Item 2',
        price: 1200,
      });

      // Add first product -> 200 with populated product
      const add1Res = await request(app)
        .post(`/wishlists/add/${product1._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(add1Res.status).toBe(200);
      expect(add1Res.body.success).toBe(true);
      expect(add1Res.body.data.products).toHaveLength(1);
      expect(add1Res.body.data.products[0].name).toBe('Wishlist Item 1');

      // Duplicate add -> 400
      const dupRes = await request(app)
        .post(`/wishlists/add/${product1._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(dupRes.status).toBe(400);
      expect(dupRes.body.success).toBe(false);

      // Add second product -> 200 with 2 populated products
      const add2Res = await request(app)
        .post(`/wishlists/add/${product2._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(add2Res.status).toBe(200);
      expect(add2Res.body.data.products).toHaveLength(2);

      // GET /wishlists/my -> auto-populated products
      const myRes = await request(app)
        .get('/wishlists/my')
        .set('Authorization', `Bearer ${userToken}`);
      expect(myRes.status).toBe(200);
      expect(myRes.body.data.products).toHaveLength(2);
      expect(myRes.body.data.products[1].name).toBe('Wishlist Item 2');

      // Remove product1 -> 200 and remaining product stays populated
      const removeRes = await request(app)
        .delete(`/wishlists/remove/${product1._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(removeRes.status).toBe(200);
      expect(removeRes.body.data.products).toHaveLength(1);
      expect(removeRes.body.data.products[0].name).toBe('Wishlist Item 2');

      // Removing product1 again -> 404 (not in wishlist)
      const removeAgainRes = await request(app)
        .delete(`/wishlists/remove/${product1._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(removeAgainRes.status).toBe(404);

      // Clear wishlist -> 200 and empty products array
      const clearRes = await request(app)
        .delete('/wishlists/clear')
        .set('Authorization', `Bearer ${userToken}`);
      expect(clearRes.status).toBe(200);
      expect(clearRes.body.data.products).toEqual([]);

      const doc = await Wishlist.findOne({ user: customer._id });
      expect(doc.products).toHaveLength(0);
    },
    45000
  );

  test(
    'Wishlist validation & 404 guards -> invalid ObjectId, missing/inactive product, and missing wishlist on remove/clear',
    async () => {
      const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
      const { token: userToken } = await createAuthenticatedUser({ role: 'customer' });

      const inactiveProduct = await createTestProduct(admin._id, {
        name: 'Inactive Wishlist Product',
        isActive: false,
      });

      const missingId = new mongoose.Types.ObjectId().toString();

      // Invalid ObjectId on add & remove -> 400
      const badAddRes = await request(app)
        .post('/wishlists/add/invalid-id-123')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badAddRes.status).toBe(400);

      const badRemoveRes = await request(app)
        .delete('/wishlists/remove/invalid-id-123')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badRemoveRes.status).toBe(400);

      // Missing or inactive product on add -> 404
      const notFoundAddRes = await request(app)
        .post(`/wishlists/add/${missingId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(notFoundAddRes.status).toBe(404);

      const inactiveAddRes = await request(app)
        .post(`/wishlists/add/${inactiveProduct._id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(inactiveAddRes.status).toBe(404);

      // Remove or clear when user has no wishlist yet -> 404
      const noWishlistRemoveRes = await request(app)
        .delete(`/wishlists/remove/${missingId}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(noWishlistRemoveRes.status).toBe(404);

      const noWishlistClearRes = await request(app)
        .delete('/wishlists/clear')
        .set('Authorization', `Bearer ${userToken}`);
      expect(noWishlistClearRes.status).toBe(404);
    },
    60000
  );
});