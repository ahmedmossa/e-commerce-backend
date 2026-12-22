/**
 * ============================================================================
 * File: tests/integration/users.test.js
 * Track: Track 01 (Infra smoke) & Track 03 (Users, Profile & Address Book)
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * ============================================================================
 */

import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../index.js';
import connectDB, { disconnectDB } from '../../config/db.js';
import User from '../../models/User.model.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';

describe('Infra & Users Integration Endpoints (/, /health, /api-docs & /users)', () => {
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

  // --------------------------------------------------------------------------
  // 0. Core Infra & OpenAPI/Swagger Endpoints (Track 01 Smoke)
  // --------------------------------------------------------------------------
  test('0.1 GET /, GET /health, GET /openapi.json, GET /api-docs & 404 handler', async () => {
    const rootRes = await request(app).get('/');
    expect(rootRes.status).toBe(200);
    expect(rootRes.body.success).toBe(true);

    const healthRes = await request(app).get('/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const specRes = await request(app).get('/openapi.json');
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe('3.0.3');

    const docsRes = await request(app).get('/api-docs');
    expect(docsRes.status).toBe(200);
    expect(docsRes.text).toContain('swagger-ui');

    const notFoundRes = await request(app).get('/non-existent-route-check');
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.success).toBe(false);
  });

  // --------------------------------------------------------------------------
  // 1. Profile Endpoints
  // --------------------------------------------------------------------------
  test('1.1 GET /users/profile -> rejects unauthenticated request (401) and returns authenticated user profile', async () => {
    const unauthRes = await request(app).get('/users/profile');
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.success).toBe(false);

    const { user, token } = await createAuthenticatedUser({
      username: 'profile_user',
    });

    const res = await request(app)
      .get('/users/profile')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(user.email);
    expect(res.body.data.username).toBe('profile_user');
  });

  test('1.2 PATCH /users/profile -> updates allowed fields and rejects unknown/forbidden fields', async () => {
    const { token } = await createAuthenticatedUser();

    const validRes = await request(app)
      .patch('/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        username: 'updated_name',
        phone: '01099998888',
      });

    expect(validRes.status).toBe(200);
    expect(validRes.body.success).toBe(true);
    expect(validRes.body.data.username).toBe('updated_name');
    expect(validRes.body.data.phone).toBe('01099998888');

    const forbiddenRes = await request(app)
      .patch('/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'admin' });

    expect(forbiddenRes.status).toBe(400);
    expect(forbiddenRes.body.success).toBe(false);
  });

  // --------------------------------------------------------------------------
  // 2. Address Book Endpoints
  // --------------------------------------------------------------------------
  test('2.1 POST / GET / PATCH / DELETE /users/addresses -> full address lifecycle & validation', async () => {
    const { token } = await createAuthenticatedUser();

    const missingAddress = await request(app)
      .post('/users/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        label: 'Home',
        fullName: 'Ahmed Mossa',
        phone: '01012345678',
        country: 'Saudi Arabia',
        city: 'Jeddah',
        street: 'Prince Sultan St',
      });
    expect(missingAddress.status).toBe(400);

    const createRes = await request(app)
      .post('/users/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        label: 'Home',
        fullName: 'Ahmed Mossa',
        phone: '01012345678',
        country: 'Saudi Arabia',
        city: 'Jeddah',
        street: 'Prince Sultan St',
        address: 'Al Rawdah District',
        postalCode: '',
        isDefault: true,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);

    const listRes = await request(app)
      .get('/users/addresses')
      .set('Authorization', `Bearer ${token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.results).toBe(1);

    const addressId = listRes.body.data[0]._id;

    const patchRes = await request(app)
      .patch(`/users/addresses/${addressId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ city: 'Makkah', postalCode: null });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.success).toBe(true);

    const deleteRes = await request(app)
      .delete(`/users/addresses/${addressId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.results).toBe(0);
  });

  test('2.2 DELETE /users/addresses/:addressId -> promotes remaining address to default when default address is deleted', async () => {
    const { token } = await createAuthenticatedUser();

    const firstRes = await request(app)
      .post('/users/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        label: 'Home',
        fullName: 'Ahmed Mossa',
        phone: '01012345678',
        country: 'Saudi Arabia',
        city: 'Jeddah',
        street: 'Prince Sultan St',
        address: 'Al Rawdah District',
        isDefault: true,
      });
    expect(firstRes.status).toBe(201);
    const firstId = firstRes.body.data._id;

    const secondRes = await request(app)
      .post('/users/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        label: 'Work',
        fullName: 'Ahmed Mossa',
        phone: '01012345678',
        country: 'Saudi Arabia',
        city: 'Jeddah',
        address: 'King Abdulaziz Rd',
        isDefault: false,
      });
    expect(secondRes.status).toBe(201);
    expect(secondRes.body.data.isDefault).toBe(false);

    const deleteDefaultRes = await request(app)
      .delete(`/users/addresses/${firstId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteDefaultRes.status).toBe(200);
    expect(deleteDefaultRes.body.results).toBe(1);
    expect(deleteDefaultRes.body.data[0].label).toBe('Work');
    expect(deleteDefaultRes.body.data[0].isDefault).toBe(true);
  });

  test('2.3 Concurrent POST /users/addresses with isDefault: true keeps exactly one default address', async () => {
    const { token } = await createAuthenticatedUser();

    const [resA, resB] = await Promise.all([
      request(app)
        .post('/users/addresses')
        .set('Authorization', `Bearer ${token}`)
        .send({
          label: 'Home',
          fullName: 'Ahmed Mossa',
          phone: '01012345678',
          country: 'Saudi Arabia',
          city: 'Jeddah',
          address: 'Al Rawdah District',
          isDefault: true,
        }),
      request(app)
        .post('/users/addresses')
        .set('Authorization', `Bearer ${token}`)
        .send({
          label: 'Work',
          fullName: 'Ahmed Mossa',
          phone: '01012345678',
          country: 'Saudi Arabia',
          city: 'Jeddah',
          address: 'King Abdulaziz Rd',
          isDefault: true,
        }),
    ]);

    expect([resA.status, resB.status]).toEqual([201, 201]);

    const listRes = await request(app)
      .get('/users/addresses')
      .set('Authorization', `Bearer ${token}`);

    const defaultsCount = listRes.body.data.filter((a) => a.isDefault === true).length;
    expect(defaultsCount).toBe(1);
  });

  // --------------------------------------------------------------------------
  // 3. Admin & Owner Users Management Endpoints (/users/add, /users/all, /users/:id)
  // --------------------------------------------------------------------------
  test('3.1 Admin can add, list/search, fetch, update, and delete users; role, ownership, duplicate & self-action guards hold', async () => {
    const { user: customer, token: customerToken } = await createAuthenticatedUser({
      role: 'customer',
    });
    const { user: otherCustomer } = await createAuthenticatedUser({
      role: 'customer',
    });
    const { user: admin, token: adminToken } = await createAuthenticatedUser({
      role: 'admin',
    });

    const forbiddenAll = await request(app)
      .get('/users/all')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbiddenAll.status).toBe(403);

    const forbiddenOtherPatch = await request(app)
      .patch(`/users/${otherCustomer._id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ username: 'unauthorized_edit' });
    expect(forbiddenOtherPatch.status).toBe(403);

    const addRes = await request(app)
      .post('/users/add')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'created_by_admin',
        email: 'created.admin@example.com',
        password: 'Password@123',
        phone: '01055556666',
        role: 'customer',
      });

    expect(addRes.status).toBe(201);
    const createdId = addRes.body.data._id;

    const duplicateAddRes = await request(app)
      .post('/users/add')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'duplicate_user',
        email: 'created.admin@example.com',
        password: 'Password@123',
      });
    expect(duplicateAddRes.status).toBe(409);

    const allRes = await request(app)
      .get('/users/all?search=created_by_admin&role=customer')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allRes.status).toBe(200);
    expect(allRes.body.total).toBe(1);

    const getByIdRes = await request(app)
      .get(`/users/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getByIdRes.status).toBe(200);
    expect(getByIdRes.body.data.email).toBe('created.admin@example.com');

    const ownerPatchRes = await request(app)
      .patch(`/users/${customer._id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ username: 'customer_self_updated' });
    expect(ownerPatchRes.status).toBe(200);

    const passwordPatchBlocked = await request(app)
      .patch(`/users/${customer._id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ password: 'NewPassword@123' });
    expect(passwordPatchBlocked.status).toBe(400);

    const selfRoleChangeRes = await request(app)
      .patch(`/users/${admin._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'customer' });
    expect(selfRoleChangeRes.status).toBe(400);

    const selfDeleteRes = await request(app)
      .delete(`/users/${admin._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(selfDeleteRes.status).toBe(400);

    const patchByIdRes = await request(app)
      .patch(`/users/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: 'renamed_by_admin' });
    expect(patchByIdRes.status).toBe(200);
    expect(patchByIdRes.body.data.username).toBe('renamed_by_admin');

    const deleteByIdRes = await request(app)
      .delete(`/users/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteByIdRes.status).toBe(200);

    const missingUser = await User.findById(createdId);
    expect(missingUser).toBeNull();
  });

  test('3.2 Extended address fields persist in User schema, password is hidden by default, and /auth/me reflects updates', async () => {
    const plainPassword = 'Password123!';
    const { user, token } = await createAuthenticatedUser({
      role: 'customer',
      password: plainPassword,
    });

    const addressPayload = {
      label: 'Home',
      fullName: 'Ahmed Mossa',
      phone: '+201012345678',
      country: 'Egypt',
      city: 'Cairo',
      street: 'Tahrir St',
      address: 'Downtown, Apt 5',
      postalCode: '11511',
      isDefault: true,
    };

    const addRes = await request(app)
      .post('/users/addresses')
      .set('Authorization', `Bearer ${token}`)
      .send(addressPayload);

    expect([200, 201]).toContain(addRes.status);

    const dbUserWithoutPassword = await User.findById(user._id);
    expect(dbUserWithoutPassword.password).toBeUndefined();

    const savedAddress = dbUserWithoutPassword.addresses[dbUserWithoutPassword.addresses.length - 1];
    expect(savedAddress.label).toBe('Home');
    expect(savedAddress.fullName).toBe('Ahmed Mossa');
    expect(savedAddress.phone).toBe('+201012345678');
    expect(savedAddress.address).toBe('Downtown, Apt 5');
    expect(savedAddress.isDefault).toBe(true);

    const reloadedWithPassword = await User.findById(user._id).select('+password');
    expect(reloadedWithPassword.password).toBeDefined();
    expect(await reloadedWithPassword.comparePassword(plainPassword)).toBe(true);
    expect(await reloadedWithPassword.comparePassword('WrongPass999!')).toBe(false);

    const meRes = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user._id.toString()).toBe(user._id.toString());
  });

  test('3.3 GET /users/:id -> returns 400 for invalid ObjectId and 404 for non-existent ObjectId', async () => {
    const { token: adminToken } = await createAuthenticatedUser({
      role: 'admin',
    });

    const invalidRes = await request(app)
      .get('/users/not-a-valid-id')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidRes.status).toBe(400);

    const fakeId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await request(app)
      .get(`/users/${fakeId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(notFoundRes.status).toBe(404);
  });
});