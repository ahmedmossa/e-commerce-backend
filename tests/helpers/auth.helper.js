import User from '../../models/User.model.js';
import generateToken from '../../utils/generateTokens.js';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key_for_jest';
process.env.JWT_EXPIRE = process.env.JWT_EXPIRE || '1d';

/**
 * Creates a persisted user in the test database, registers an active token
 * in user.tokens so Auth middleware accepts it, and returns { user, token }.
 */
export const createAuthenticatedUser = async (overrides = {}) => {
  const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const password = overrides.password || 'Password@123';

  const user = await User.create({
    username: overrides.username || `user_${unique}`,
    email: overrides.email || `user_${unique}@example.com`,
    password,
    phone: overrides.phone || '01012345678',
    role: overrides.role || 'customer',
    isVerified: overrides.isVerified ?? true,
    ...overrides,
  });

  const token = generateToken(user._id);
  user.tokens = [...(user.tokens || []), token];
  await user.save();

  return { user, token, plainPassword: password };
};