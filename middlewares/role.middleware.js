import ApiError from "../utils/apiError.js";

export const adminOnly = (req, _res, next) => {
    if (req.user?.role !== 'admin') {
        return next(new ApiError('You are not allowed to access this resource.', 403));
    }
    return next();
};