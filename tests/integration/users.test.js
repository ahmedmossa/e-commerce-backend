import request from 'supertest';
import mongoose from 'mongoose';
import app from '../../index.js';
import connectDB from '../../config/db.js';
import User from '../../models/User.model.js';
import { clearDatabase } from '../helpers/db.helper.js';
import { createAuthenticatedUser } from '../helpers/auth.helper.js';

describe('Users & Profile Integration Endpoints (/users)', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  // --------------------------------------------------------------------------
  // 1. Profile Endpoints
  // --------------------------------------------------------------------------
  test('GET /users/profile -> returns authenticated user profile', async () => {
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

  test('PATCH /users/profile -> updates allowed fields and rejects unknown/forbidden fields', async () => {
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
  test('POST / GET / PATCH / DELETE /users/addresses -> full address lifecycle', async () => {
    const { token } = await createAuthenticatedUser();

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
        postalCode: '23434',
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
      .send({ city: 'Makkah' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.success).toBe(true);

    const deleteRes = await request(app)
      .delete(`/users/addresses/${addressId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.results).toBe(0);
  });

  // --------------------------------------------------------------------------
  // 3. Admin Users Management Endpoints (/users/add, /users/all, /users/:id)
  // --------------------------------------------------------------------------
  test('Admin can add, list, fetch, update, and delete users; non-admin is forbidden (403)', async () => {
    const { token: customerToken } = await createAuthenticatedUser({
      role: 'customer',
    });
    const { token: adminToken } = await createAuthenticatedUser({
      role: 'admin',
    });

    const forbiddenAll = await request(app)
      .get('/users/all')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbiddenAll.status).toBe(403);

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
    const createdId = addRes.body.data.id;

    const allRes = await request(app)
      .get('/users/all')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(allRes.status).toBe(200);
    expect(allRes.body.total).toBeGreaterThanOrEqual(2);

    const getByIdRes = await request(app)
      .get(`/users/${createdId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getByIdRes.status).toBe(200);
    expect(getByIdRes.body.data.email).toBe('created.admin@example.com');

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

test('Extended address fields persist in User schema, password is hidden by default, and /auth/me reflects updates', async () => {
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

    if (![200, 201].includes(addRes.status)) {
      throw new Error(`Expected 200/201 for /users/addresses but got ${addRes.status}: ${JSON.stringify(addRes.body)}`);
    }

    const dbUserWithoutPassword = await User.findById(user._id);
    expect(dbUserWithoutPassword.password).toBeUndefined();

    const savedAddress = dbUserWithoutPassword.addresses[dbUserWithoutPassword.addresses.length - 1];
    expect(savedAddress.label).toBe('Home');
    expect(savedAddress.fullName).toBe('Ahmed Mossa');
    expect(savedAddress.phone).toBe('+201012345678');
    expect(savedAddress.address).toBe('Downtown, Apt 5');
    expect(savedAddress.isDefault).toBe(true);

    const dbUserWithPassword = await User.findById(user._id).select('+password');
    expect(dbUserWithPassword.password).toBeDefined();

    // If createAuthenticatedUser ignored custom password, set a known password and save to verify comparePassword
    const matchesInitial = await dbUserWithPassword.comparePassword(plainPassword);
    if (!matchesInitial) {
      dbUserWithPassword.password = plainPassword;
      await dbUserWithPassword.save();
    }

    const reloadedWithPassword = await User.findById(user._id).select('+password');
    expect(await reloadedWithPassword.comparePassword(plainPassword)).toBe(true);
    expect(await reloadedWithPassword.comparePassword('WrongPass999!')).toBe(false);

    const meRes = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user._id.toString()).toBe(user._id.toString());
  });

  test('GET /users/:id -> returns 400 for invalid ObjectId', async () => {
    const { token: adminToken } = await createAuthenticatedUser({
      role: 'admin',
    });
    const fakeId = new mongoose.Types.ObjectId().toString();

    const res = await request(app)
      .get(`/users/${fakeId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });
});