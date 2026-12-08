import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../index.js';
import connectDB from '../../config/db.js';
import Product from '../../models/Product.model.js';
import Cart from '../../models/Cart.model.js';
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
    description: overrides.description || 'Detailed description for test gadget product',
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

describe('Cart & Wishlist Integration Endpoints (/carts & /wishlists)', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  // --------------------------------------------------------------------------
  // 1. Cart Lifecycle, Stock & Coupons
  // --------------------------------------------------------------------------
  test('Cart flow -> add item deducts stock, update adjusts diff, coupon applies, remove restores stock', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer, token: userToken } = await createAuthenticatedUser({
      role: 'customer',
    });

    const product = await createTestProduct(admin._id, {
      price: 1000,
      stock: 10,
    });

    const addRes = await request(app)
      .post('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 2 });

    expect([200, 201]).toContain(addRes.status);
    expect(addRes.body.success).toBe(true);

    const prodAfterAdd = await Product.findById(product._id);
    expect(prodAfterAdd.stock).toBe(8);

    const updateRes = await request(app)
      .patch('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 4 });

    expect(updateRes.status).toBe(200);
    const prodAfterUpdate = await Product.findById(product._id);
    expect(prodAfterUpdate.stock).toBe(6);

    const couponRes = await request(app)
      .post('/carts/coupon')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: 'SAVE10' });

    expect(couponRes.status).toBe(200);
    expect(couponRes.body.cart.coupon.code).toBe('SAVE10');

    const removeRes = await request(app)
      .delete(`/carts/items/${product._id}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(removeRes.status).toBe(200);
    const prodAfterRemove = await Product.findById(product._id);
    expect(prodAfterRemove.stock).toBe(10);

    const cartDoc = await Cart.findOne({ user: customer._id });
    expect(cartDoc).toBeDefined();
  });

  test('DELETE /carts/clear -> clears items and restores stock', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { token: userToken } = await createAuthenticatedUser({ role: 'customer' });

    const product = await createTestProduct(admin._id, { price: 300, stock: 5 });

    await request(app)
      .post('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 3 });

    const clearRes = await request(app)
      .delete('/carts/clear')
      .set('Authorization', `Bearer ${userToken}`);

    expect(clearRes.status).toBe(200);

    const refreshedProduct = await Product.findById(product._id);
    expect(refreshedProduct.stock).toBe(5);
  });

  // --------------------------------------------------------------------------
  // 2. Wishlist Lifecycle
  // --------------------------------------------------------------------------
  test('Wishlist flow -> GET empty, POST add, GET populated, DELETE remove, DELETE clear', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { token: userToken } = await createAuthenticatedUser({ role: 'customer' });

    const product1 = await createTestProduct(admin._id, { name: 'Wishlist Item 1' });
    const product2 = await createTestProduct(admin._id, { name: 'Wishlist Item 2' });

    const emptyRes = await request(app)
      .get('/wishlists/my')
      .set('Authorization', `Bearer ${userToken}`);
    expect(emptyRes.status).toBe(200);

    const add1Res = await request(app)
      .post(`/wishlists/add/${product1._id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(add1Res.status).toBe(200);

    const add2Res = await request(app)
      .post(`/wishlists/add/${product2._id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(add2Res.status).toBe(200);

    const myRes = await request(app)
      .get('/wishlists/my')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myRes.status).toBe(200);
    expect(myRes.body.data.products.length).toBe(2);

    const removeRes = await request(app)
      .delete(`/wishlists/remove/${product1._id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(removeRes.status).toBe(200);

    const clearRes = await request(app)
      .delete('/wishlists/clear')
      .set('Authorization', `Bearer ${userToken}`);
    expect(clearRes.status).toBe(200);

    const doc = await Wishlist.findOne();
    expect(doc.products.length).toBe(0);
  });

  test('POST /wishlists/add/:productId -> returns 400 for invalid ObjectId', async () => {
    const { token: userToken } = await createAuthenticatedUser({ role: 'customer' });
    const res = await request(app)
      .post('/wishlists/add/invalid-id-123')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app)
      .post(`/wishlists/add/${missingId}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(notFoundRes.status).toBe(404);
  });
});