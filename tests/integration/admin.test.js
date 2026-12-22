/**
 * ============================================================================
 * File: tests/integration/admin.test.js
 * Track: Track 10 - Admin Dashboard & Oversight
 * Owner: Eithar Ahmed / Ahmed Ibrahim Mossa (QA)
 * Description: Integration tests for /admin endpoints covering role guards
 *              (401/403), dashboard metrics, user/order/cart/wishlist
 *              management, filters, pagination, and self-action guards.
 * ============================================================================
 */
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../index.js';
import connectDB from '../../config/db.js';
import User from '../../models/User.model.js';
import Category from '../../models/category.model.js';
import Product from '../../models/Product.model.js';
import Order from '../../models/Order.model.js';
import Cart from '../../models/Cart.model.js';
import Wishlist from '../../models/Wishlist.model.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';

const validShippingAddress = {
  fullName: 'Ahmed Mossa',
  phone: '01012345678',
  country: 'Saudi Arabia',
  city: 'Jeddah',
  address: 'Prince Sultan St, Al Rawdah',
  postalCode: '23434',
};

const createSampleProduct = async (ownerId, overrides = {}) => {
  let category = await Category.findOne({ name: 'AdminCategory' });
  if (!category) {
    category = await Category.create({
      name: 'AdminCategory',
      image: { url: 'https://example.com/adm-cat.png', public_id: 'adm_cat_pid' },
    });
  }

  return Product.create({
    name: overrides.name || 'Admin Oversight Product',
    description: overrides.description || 'Detailed description for admin oversight product',
    price: overrides.price ?? 1000,
    stock: overrides.stock ?? 20,
    imageCover: 'https://example.com/adm-prod.jpg',
    images: [{ public_id: 'adm_prod_1', url: 'https://example.com/adm-prod.jpg' }],
    category: category._id,
    isActive: overrides.isActive ?? true,
    createdBy: ownerId,
  });
};

const createSampleOrder = async (userId, product, overrides = {}) =>
  Order.create({
    user: userId,
    items: [
      {
        product: product._id,
        name: product.name,
        image: product.imageCover,
        price: product.price,
        quantity: overrides.quantity ?? 1,
      },
    ],
    shippingAddress: validShippingAddress,
    paymentMethod: overrides.paymentMethod ?? 'cash',
    paymentStatus: overrides.paymentStatus ?? 'pending',
    status: overrides.status ?? 'pending',
    subtotal: 1000,
    shippingFee: 0,
    tax: 140,
    discount: 0,
    totalPrice: 1140,
  });

describe('Admin Integration Endpoints (/admin)', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  test('Admin routes reject unauthenticated (401) and non-admin customer (403) requests', async () => {
    const unauthRes = await request(app).get('/admin/dashboard');
    expect(unauthRes.status).toBe(401);

    const { token: customerToken } = await createAuthenticatedUser({ role: 'customer' });
    const dummyId = new mongoose.Types.ObjectId().toString();

    for (const [method, route] of [
      ['get', '/admin/dashboard'],
      ['get', '/admin/users'],
      ['get', `/admin/users/${dummyId}`],
      ['patch', `/admin/users/${dummyId}`],
      ['delete', `/admin/users/${dummyId}`],
      ['get', '/admin/orders'],
      ['get', `/admin/orders/${dummyId}`],
      ['patch', `/admin/orders/${dummyId}/status`],
      ['delete', `/admin/orders/${dummyId}`],
      ['get', '/admin/carts'],
      ['get', '/admin/wishlists'],
    ]) {
      const res = await request(app)[method](route).set(
        'Authorization',
        `Bearer ${customerToken}`
      );
      expect(res.status).toBe(403);
    }
  });

  test('GET /admin/dashboard, /admin/users, /admin/orders, /admin/carts & /admin/wishlists -> return paginated & aggregated data for admin', async () => {
    const { user: admin, token: adminToken } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer } = await createAuthenticatedUser({ role: 'customer' });
    const product = await createSampleProduct(admin._id);
    await createSampleOrder(customer._id, product, { status: 'delivered', paymentStatus: 'paid' });

    await Cart.create({
      user: customer._id,
      items: [
        {
          product: product._id,
          name: product.name,
          image: product.imageCover,
          price: product.price,
          quantity: 1,
        },
      ],
    });

    await Wishlist.create({
      user: customer._id,
      products: [product._id],
    });

    const dashRes = await request(app)
      .get('/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.success).toBe(true);
    expect(dashRes.body).toHaveProperty('dashboard');
    expect(dashRes.body.dashboard).toHaveProperty('orders');
    expect(dashRes.body.dashboard.orders).toMatchObject({
      total: 1,
      delivered: 1,
    });
    expect(dashRes.body.dashboard).toHaveProperty('revenue');
    expect(dashRes.body.dashboard.revenue).toMatchObject({
      total: 1140,
      thisMonth: 1140,
    });
    expect(dashRes.body.dashboard).toHaveProperty('recentOrders');
    expect(dashRes.body.dashboard).toHaveProperty('topProducts');
    expect(dashRes.body.dashboard).toHaveProperty('ordersByStatus');
    expect(dashRes.body.dashboard).toHaveProperty('dailyRevenue');
    expect(dashRes.body.dashboard).toHaveProperty('totalCustomers', 1);

    const usersRes = await request(app)
      .get('/admin/users?page=1&limit=10&role=customer')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.data.length).toBe(1);
    expect(usersRes.body.data[0]._id).toBe(customer._id.toString());
    expect(usersRes.body).toHaveProperty('page', 1);
    expect(usersRes.body).toHaveProperty('pages', 1);

    const ordersRes = await request(app)
      .get('/admin/orders?page=1&limit=10&status=delivered')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ordersRes.status).toBe(200);
    expect(ordersRes.body.data.length).toBe(1);
    expect(ordersRes.body).toHaveProperty('total', 1);

    const cartsRes = await request(app)
      .get('/admin/carts?page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(cartsRes.status).toBe(200);
    expect(cartsRes.body.data.length).toBe(1);
    expect(cartsRes.body).toHaveProperty('total', 1);

    const wishlistsRes = await request(app)
      .get('/admin/wishlists?page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(wishlistsRes.status).toBe(200);
    expect(wishlistsRes.body.data.length).toBe(1);
    expect(wishlistsRes.body).toHaveProperty('total', 1);
  });

  test('Admin user & order management -> get/update/delete user with self-guards and get/update status/note/delete order', async () => {
    const { user: admin, token: adminToken } = await createAuthenticatedUser({ role: 'admin' });
    const { user: customer } = await createAuthenticatedUser({ role: 'customer' });
    const product = await createSampleProduct(admin._id);
    const order = await createSampleOrder(customer._id, product, { status: 'pending' });

    // Self role update & self delete blocked (400)
    const selfRoleRes = await request(app)
      .patch(`/admin/users/${admin._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'customer' });
    expect(selfRoleRes.status).toBe(400);

    const selfDeleteRes = await request(app)
      .delete(`/admin/users/${admin._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(selfDeleteRes.status).toBe(400);

    // Get single user & update role
    const getUserRes = await request(app)
      .get(`/admin/users/${customer._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getUserRes.status).toBe(200);
    expect(getUserRes.body.data._id).toBe(customer._id.toString());

    const promoteRes = await request(app)
      .patch(`/admin/users/${customer._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'admin' });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.role).toBe('admin');

    // Get single order, update adminNote & status
    const getOrderRes = await request(app)
      .get(`/admin/orders/${order._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getOrderRes.status).toBe(200);

    const updateOrderRes = await request(app)
      .patch(`/admin/orders/${order._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'confirmed', adminNote: 'Verified by admin' });
    expect(updateOrderRes.status).toBe(200);
    expect(updateOrderRes.body.data.status).toBe('confirmed');
    expect(updateOrderRes.body.data.adminNote).toBe('Verified by admin');

    // Delete order & delete customer
    const deleteOrderRes = await request(app)
      .delete(`/admin/orders/${order._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteOrderRes.status).toBe(200);
    expect(await Order.findById(order._id)).toBeNull();

    const deleteUserRes = await request(app)
      .delete(`/admin/users/${customer._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteUserRes.status).toBe(200);
    expect(await User.findById(customer._id)).toBeNull();
  }, 60000);
});