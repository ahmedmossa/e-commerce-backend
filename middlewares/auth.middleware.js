import jwt from "jsonwebtoken"
import User from "../models/User.model.js"
import ApiError from "../utils/apiError.js"

const Auth = async (req, res, next) => {
    try {
        const authHeader = req.header('Authorization')
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new ApiError('Authorization token is required', 401)
        }

        const token = authHeader.replace('Bearer ', "")

        const decode = jwt.verify(token, process.env.JWT_SECRET)

        const user = await User.findOne({ tokens: token, _id: decode._id })
        if (!user) {
            throw new ApiError("Unauthorized", 401)
        }

        req.token = token
        req.user = user
        next()
    } catch (error) {
        if (error instanceof ApiError) {
            return next(error);
        }
        return next(new ApiError('Require Auth', 401));
    }
}

export const protect = Auth;

export const allowedTo = (...roles) => (req, res, next) => {
    const userRole = req.user?.role;
    if (!userRole || !roles.includes(userRole)) {
        return next(
            new ApiError('You do not have permission to perform this action', 403)
        );
    }
    return next();
};

export { Auth };

export default Auth;