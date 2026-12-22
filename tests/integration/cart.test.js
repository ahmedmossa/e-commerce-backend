import request from 'supertest';
import app from '../../index.js';
import connectDB from '../../config/db.js';
import Product from '../../models/Product.model.js';
import Cart from '../../models/Cart.model.js';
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

describe('Cart Integration Endpoints (/carts)', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  test('GET /carts -> initializes empty cart with zeroed virtual totals', async () => {
    const { token: userToken } = await createAuthenticatedUser({ role: 'customer' });

    const res = await request(app)
      .get('/carts')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.cart).toBeDefined();
    expect(res.body.cart.items).toEqual([]);
    expect(res.body.cart.subtotal).toBe(0);
    expect(res.body.cart.discountAmount).toBe(0);
    expect(res.body.cart.total).toBe(0);
    expect(res.body.cart.itemCount).toBe(0);
  });

  test('Cart flow -> add item deducts stock, update adjusts diff, coupon applies, remove restores stock & clears coupon when empty', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer, token: userToken } = await createAuthenticatedUser({
      role: 'customer',
    });

    const product = await createTestProduct(admin._id, {
      price: 1000,
      discountPrice: 800,
      stock: 10,
    });

    const addRes = await request(app)
      .post('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 2 });

    expect([200, 201]).toContain(addRes.status);
    expect(addRes.body.success).toBe(true);
    expect(addRes.body.cart.items[0].price).toBe(800);
    expect(addRes.body.cart.subtotal).toBe(1600);
    expect(addRes.body.cart.itemCount).toBe(2);

    const prodAfterAdd = await Product.findById(product._id);
    expect(prodAfterAdd.stock).toBe(8);

    const updateRes = await request(app)
      .patch('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 4 });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.cart.subtotal).toBe(3200);
    expect(updateRes.body.cart.itemCount).toBe(4);

    const prodAfterUpdate = await Product.findById(product._id);
    expect(prodAfterUpdate.stock).toBe(6);

    const couponRes = await request(app)
      .post('/carts/coupon')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: 'save10' });

    expect(couponRes.status).toBe(200);
    expect(couponRes.body.cart.coupon.code).toBe('SAVE10');
    expect(couponRes.body.cart.discountAmount).toBe(320);
    expect(couponRes.body.cart.total).toBe(2880);

    const removeCouponRes = await request(app)
      .delete('/carts/coupon')
      .set('Authorization', `Bearer ${userToken}`);

    expect(removeCouponRes.status).toBe(200);
    expect(removeCouponRes.body.cart.coupon).toBeUndefined();
    expect(removeCouponRes.body.cart.discountAmount).toBe(0);
    expect(removeCouponRes.body.cart.total).toBe(3200);

    await request(app)
      .post('/carts/coupon')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: 'OFF50' });

    const removeRes = await request(app)
      .delete(`/carts/items/${product._id}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(removeRes.status).toBe(200);
    expect(removeRes.body.cart.items.length).toBe(0);
    expect(removeRes.body.cart.coupon).toBeUndefined();
    expect(removeRes.body.cart.total).toBe(0);

    const prodAfterRemove = await Product.findById(product._id);
    expect(prodAfterRemove.stock).toBe(10);

    const cartDoc = await Cart.findOne({ user: customer._id });
    expect(cartDoc).toBeDefined();
  });

  test('Cart validation & edge cases -> rejects insufficient stock, inactive product, unknown fields & invalid/empty coupon', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { token: userToken } = await createAuthenticatedUser({ role: 'customer' });

    const lowStockProduct = await createTestProduct(admin._id, {
      name: 'Low Stock Item',
      price: 200,
      stock: 2,
    });

    const inactiveProduct = await createTestProduct(admin._id, {
      name: 'Inactive Item',
      price: 200,
      stock: 10,
      isActive: false,
    });

    const emptyCartCouponRes = await request(app)
      .post('/carts/coupon')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: 'SAVE10' });
    expect(emptyCartCouponRes.status).toBe(400);

    const invalidCouponRes = await request(app)
      .post('/carts/coupon')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: 'INVALID99' });
    expect(invalidCouponRes.status).toBe(400);

    const unknownFieldRes = await request(app)
      .post('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        productId: lowStockProduct._id.toString(),
        quantity: 1,
        extra: true,
      });
    expect(unknownFieldRes.status).toBe(400);

    const overStockRes = await request(app)
      .post('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: lowStockProduct._id.toString(), quantity: 3 });
    expect(overStockRes.status).toBe(400);

    const inactiveRes = await request(app)
      .post('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: inactiveProduct._id.toString(), quantity: 1 });
    expect(inactiveRes.status).toBe(404);
  });

  test('PATCH /carts/items -> restores stock on quantity decrease (diff < 0), rejects over-stock delta, and caps fixed discount at subtotal', async () => {
    const { user: admin } = await createAuthenticatedUser({ role: 'admin' });
    const { token: userToken } = await createAuthenticatedUser({ role: 'customer' });

    const product = await createTestProduct(admin._id, {
      name: 'Budget Cable',
      price: 30,
      stock: 5,
    });

    await request(app)
      .post('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 4 });

    let dbProd = await Product.findById(product._id);
    expect(dbProd.stock).toBe(1);

    // Increase beyond remaining stock (needs +2, only 1 left) -> 400
    const overUpdateRes = await request(app)
      .patch('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 6 });
    expect(overUpdateRes.status).toBe(400);

    // Decrease from 4 to 1 (diff = -3) -> restores 3 units to stock (1 + 3 = 4)
    const decreaseRes = await request(app)
      .patch('/carts/items')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ productId: product._id.toString(), quantity: 1 });

    expect(decreaseRes.status).toBe(200);
    expect(decreaseRes.body.cart.subtotal).toBe(30);
    expect(decreaseRes.body.cart.itemCount).toBe(1);

    dbProd = await Product.findById(product._id);
    expect(dbProd.stock).toBe(4);

    // Apply OFF50 (50 fixed) on 30 subtotal -> discountAmount capped at 30, total = 0
    const couponRes = await request(app)
      .post('/carts/coupon')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ code: 'OFF50' });

    expect(couponRes.status).toBe(200);
    expect(couponRes.body.cart.discountAmount).toBe(30);
    expect(couponRes.body.cart.total).toBe(0);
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
});