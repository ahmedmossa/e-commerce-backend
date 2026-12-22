import jwt from 'jsonwebtoken';

const generateToken = (_id) => {
    const secret = process.env.JWT_SECRET;
    if (!secret || typeof secret !== 'string' || !secret.trim()) {
        throw new Error('JWT_SECRET is not configured');
    }

    return jwt.sign(
        { _id },
        secret.trim(),
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );
};

export default generateToken;