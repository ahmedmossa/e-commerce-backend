import { jest } from '@jest/globals';
import request from 'supertest';
import connectDB from '../../config/db.js';
import { clearDatabase } from '../helpers/db.helper.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key_for_jest';
process.env.JWT_EXPIRE = process.env.JWT_EXPIRE || '1d';
process.env.OTP_SECRET = process.env.OTP_SECRET || 'test_otp_secret_key_for_jest';

const sendEmailMock = jest.fn().mockResolvedValue(true);
let blockOtpRequests = false;

jest.unstable_mockModule('../../utils/sendEmail.js', () => ({
  default: sendEmailMock,
}));

jest.unstable_mockModule('express-rate-limit', () => ({
  default: jest.fn(() => (_req, res, next) => {
    if (blockOtpRequests) {
      return res.status(429).json({
        success: false,
        message: 'Too many OTP requests. Please try again after 15 minutes.',
      });
    }
    return next();
  }),
}));

const { default: app } = await import('../../index.js');
const { default: OTP } = await import('../../models/OTP.model.js');
const { default: User } = await import('../../models/User.model.js');
const { hashOTP } = await import('../../utils/generateOTP.js');

const baseUser = {
  username: 'ahmed_mossa',
  email: 'ahmed.mossa@example.com',
  password: 'Password@123',
  phone: '01012345678',
};

describe('Auth Integration Endpoints (/auth)', () => {
  beforeAll(async () => {
    await connectDB();
  });

  beforeEach(async () => {
    await clearDatabase();
    sendEmailMock.mockClear();
    blockOtpRequests = false;
  });

  // --------------------------------------------------------------------------
  // 1. Register & Verify OTP
  // --------------------------------------------------------------------------
  test('POST /auth/register/send-otp -> creates pending OTP and sends email', async () => {
    const res = await request(app).post('/auth/register/send-otp').send(baseUser);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(sendEmailMock).toHaveBeenCalledTimes(1);

    const pending = await OTP.findOne({
      email: baseUser.email,
      purpose: 'register',
    });
    expect(pending).not.toBeNull();
    expect(pending.attempts).toBe(0);
  });

  test('POST /auth/register/send-otp -> rejects duplicate email with 409', async () => {
    await User.create({ ...baseUser, isVerified: true });

    const res = await request(app).post('/auth/register/send-otp').send(baseUser);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('POST /auth/verify-otp -> activates verified user and deletes OTP doc', async () => {
    await request(app).post('/auth/register/send-otp').send(baseUser);

    const plainOtp = '123456';
    await OTP.findOneAndUpdate(
      { email: baseUser.email, purpose: 'register' },
      { otp: hashOTP(plainOtp), expiresAt: new Date(Date.now() + 5 * 60 * 1000) }
    );

    const res = await request(app).post('/auth/verify-otp').send({
      email: baseUser.email,
      otp: plainOtp,
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    const createdUser = await User.findOne({ email: baseUser.email });
    expect(createdUser).not.toBeNull();
    expect(createdUser.isVerified).toBe(true);

    const remainingOtp = await OTP.findOne({
      email: baseUser.email,
      purpose: 'register',
    });
    expect(remainingOtp).toBeNull();
  });

  test('POST /auth/verify-otp -> increments attempts on wrong OTP and locks with 429 after max attempts', async () => {
    await request(app).post('/auth/register/send-otp').send(baseUser);

    for (let i = 1; i <= 3; i += 1) {
      const res = await request(app).post('/auth/verify-otp').send({
        email: baseUser.email,
        otp: '999999',
      });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    }

    const lockedRes = await request(app).post('/auth/verify-otp').send({
      email: baseUser.email,
      otp: '999999',
    });
    expect(lockedRes.status).toBe(429);
    expect(lockedRes.body.success).toBe(false);

    const remainingOtp = await OTP.findOne({
      email: baseUser.email,
      purpose: 'register',
    });
    expect(remainingOtp).toBeNull();
  });

  test('POST /auth/verify-otp -> rejects expired OTP with 400 and cleans up', async () => {
    await request(app).post('/auth/register/send-otp').send(baseUser);

    const plainOtp = '123456';
    await OTP.findOneAndUpdate(
      { email: baseUser.email, purpose: 'register' },
      { otp: hashOTP(plainOtp), expiresAt: new Date(Date.now() - 1000) }
    );

    const res = await request(app).post('/auth/verify-otp').send({
      email: baseUser.email,
      otp: plainOtp,
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);

    const remainingOtp = await OTP.findOne({
      email: baseUser.email,
      purpose: 'register',
    });
    expect(remainingOtp).toBeNull();
  });

  // --------------------------------------------------------------------------
  // 2. Login, Me & Logout
  // --------------------------------------------------------------------------
  test('POST /auth/login -> blocks unverified user with 403', async () => {
    await User.create({ ...baseUser, isVerified: false });

    const res = await request(app).post('/auth/login').send({
      email: baseUser.email,
      password: baseUser.password,
    });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  test('POST /auth/login -> rejects wrong password with 401', async () => {
    await User.create({ ...baseUser, isVerified: true });

    const res = await request(app).post('/auth/login').send({
      email: baseUser.email,
      password: 'WrongPassword@999',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('POST /auth/login -> GET /auth/me -> POST /auth/logout lifecycle', async () => {
    await User.create({ ...baseUser, isVerified: true });

    const loginRes = await request(app).post('/auth/login').send({
      email: baseUser.email,
      password: baseUser.password,
    });
    expect(loginRes.status).toBe(200);
    const { token } = loginRes.body;
    expect(token).toBeTruthy();

    const meRes = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(baseUser.email);

    const logoutRes = await request(app)
      .post('/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(afterLogoutMe.status).toBe(401);
  });

  // --------------------------------------------------------------------------
  // 3. Forgot Password Flow
  // --------------------------------------------------------------------------
  test('POST /auth/forgot-password/send-otp -> returns generic 200 without sending email for unknown email', async () => {
    const res = await request(app)
      .post('/auth/forgot-password/send-otp')
      .send({ email: 'nonexistent.user@example.com' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(sendEmailMock).not.toHaveBeenCalled();
  });

  test('POST /auth/forgot-password/send-otp & verify-otp -> resets password and invalidates old tokens & password', async () => {
    const user = await User.create({ ...baseUser, isVerified: true });

    const loginBefore = await request(app).post('/auth/login').send({
      email: baseUser.email,
      password: baseUser.password,
    });
    const oldToken = loginBefore.body.token;

    const sendRes = await request(app)
      .post('/auth/forgot-password/send-otp')
      .send({ email: baseUser.email });
    expect(sendRes.status).toBe(200);

    const resetOtp = '654321';
    await OTP.findOneAndUpdate(
      { email: baseUser.email, purpose: 'forgotPassword' },
      { otp: hashOTP(resetOtp), expiresAt: new Date(Date.now() + 5 * 60 * 1000) }
    );

    const newPassword = 'NewStrongPassword@456';
    const verifyRes = await request(app)
      .post('/auth/forgot-password/verify-otp')
      .send({
        email: baseUser.email,
        otp: resetOtp,
        newPassword,
      });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.success).toBe(true);

    const oldTokenCheck = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${oldToken}`);
    expect(oldTokenCheck.status).toBe(401);

    const oldPasswordLogin = await request(app).post('/auth/login').send({
      email: baseUser.email,
      password: baseUser.password,
    });
    expect(oldPasswordLogin.status).toBe(401);
    expect(oldPasswordLogin.body.success).toBe(false);

    const loginAfter = await request(app).post('/auth/login').send({
      email: baseUser.email,
      password: newPassword,
    });
    expect(loginAfter.status).toBe(200);
    expect(loginAfter.body.success).toBe(true);
    expect(loginAfter.body.token).toBeTruthy();

    const updatedUser = await User.findById(user._id);
    expect(updatedUser).not.toBeNull();
  });

  // --------------------------------------------------------------------------
  // 4. Change Password Flow
  // --------------------------------------------------------------------------
  test('POST /auth/change-password/send-otp & PATCH /auth/change-password/verify-otp -> validates guards, updates password & revokes active tokens', async () => {
    await User.create({ ...baseUser, isVerified: true });

    const loginRes = await request(app).post('/auth/login').send({
      email: baseUser.email,
      password: baseUser.password,
    });
    const { token } = loginRes.body;

    // Rejects wrong currentPassword with 401
    const wrongCurrentRes = await request(app)
      .post('/auth/change-password/send-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'WrongCurrent@123' });
    expect(wrongCurrentRes.status).toBe(401);

    const sendOtpRes = await request(app)
      .post('/auth/change-password/send-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: baseUser.password });
    expect(sendOtpRes.status).toBe(200);

    const changeOtp = '112233';
    await OTP.findOneAndUpdate(
      { email: baseUser.email, purpose: 'changePassword' },
      { otp: hashOTP(changeOtp), expiresAt: new Date(Date.now() + 5 * 60 * 1000) }
    );

    // Rejects reusing the same password with 400
    const samePassRes = await request(app)
      .patch('/auth/change-password/verify-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({
        otp: changeOtp,
        newPassword: baseUser.password,
      });
    expect(samePassRes.status).toBe(400);

    const newPassword = 'ChangedPass@789';
    const verifyChangeRes = await request(app)
      .patch('/auth/change-password/verify-otp')
      .set('Authorization', `Bearer ${token}`)
      .send({
        otp: changeOtp,
        newPassword,
      });

    expect(verifyChangeRes.status).toBe(200);
    expect(verifyChangeRes.body.success).toBe(true);

    // Old session token must be revoked after password change
    const oldTokenAfterChange = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(oldTokenAfterChange.status).toBe(401);

    const reloginRes = await request(app).post('/auth/login').send({
      email: baseUser.email,
      password: newPassword,
    });
    expect(reloginRes.status).toBe(200);
  });

  // --------------------------------------------------------------------------
  // 5. Rate Limiting on OTP Send
  // --------------------------------------------------------------------------
  test('POST /auth/register/send-otp -> returns 429 when rate limit is triggered', async () => {
    blockOtpRequests = true;

    const res = await request(app)
      .post('/auth/register/send-otp')
      .send(baseUser);

    expect(res.status).toBe(429);
    expect(res.body.success).toBe(false);
  });
});