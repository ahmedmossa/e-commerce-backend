import bcryptjs from "bcryptjs";
import User from "../models/User.model.js";
import generateToken from "../utils/generateTokens.js";
import { generateOTP, hashOTP } from "../utils/generateOTP.js";
import sendEmail from "../utils/sendEmail.js";
import OTP from "../models/OTP.model.js";
import ApiError from "../utils/apiError.js";
import asyncHandler from "../utils/asyncHandler.js";

const OTP_EXPIRE_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 3;

// Register
export const Register = asyncHandler(async (req, res, next) => {
    const { username, email, password, phone } = req.body;

    const normalizedEmail = email.toLowerCase().trim();
    const tempUser = new User({
        username,
        email: normalizedEmail,
        password,
        phone,
    });

    const userIsExisted = await User.findOne({ email: normalizedEmail });
    if (userIsExisted) {
        return next(new ApiError("Email already exists. Please use another email.", 409));
    }

    await tempUser.validate();
    const passwordHash = await bcryptjs.hash(password, 10);

    const otp = generateOTP();
    const otpHash = hashOTP(otp);

    await OTP.findOneAndReplace(
        { email: normalizedEmail, purpose: "register" },
        {
            purpose: "register",
            email: normalizedEmail,
            otp: otpHash,
            expiresAt: new Date(Date.now() + OTP_EXPIRE_MS),
            attempts: 0,
            userData: { ...tempUser.toObject(), password: passwordHash }
        },
        { upsert: true, returnDocument: true }
    );

    await sendEmail({
        to: normalizedEmail,
        subject: "Verify your email",
        text: `Your verification code is ${otp}. It expires in 5 minutes.`
    });

    return res.status(201).json({
        success: true,
        message: "OTP sent successfully. Please check your email."
    });
});

// Verify OTP
export const Verify_OTP = asyncHandler(async (req, res, next) => {
    const { email, otp } = req.body;

    const pending = await OTP.findOne({
        email: email.toLowerCase().trim(),
        purpose: "register",
    });

    if (!pending) {
        return next(new ApiError("No pending registration found or it expired. Please register again.", 400));
    }

    if (pending.expiresAt < new Date()) {
        await OTP.deleteOne({ _id: pending._id });

        return next(new ApiError("OTP expired. Please register again.", 400));
    }

    if (pending.attempts >= MAX_ATTEMPTS) {
        await OTP.deleteOne({ _id: pending._id });
        return next(new ApiError("Too many attempts. Please register again.", 429));
    }

    if (pending.otp !== hashOTP(otp)) {
        pending.attempts += 1;
        await pending.save();
        return next(new ApiError("Invalid OTP", 400));
    }

    const user = new User({
        ...pending.userData,
        isVerified: true,
    });

    user.$locals.passwordAlreadyHashed = true;
    await user.save();

    await OTP.deleteOne({ _id: pending._id });

    return res.status(201).json({
        success: true,
        message: "Email verified. Account created successfully."
    });
});

// Login Function
export const Login = asyncHandler(async (req, res, next) => {
    const { email, password } = req.body;

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
        return next(new ApiError('Email or password invalid', 401));
    }

    if (!user.isVerified) {
        return next(new ApiError('User is not verified', 403));
    }

    const isPasswordMatch = await user.comparePassword(password);
    if (!isPasswordMatch) {
        return next(new ApiError('Invalid email or password', 401));
    }

    const token = generateToken(user._id);
    user.tokens = user.tokens.concat(token);
    await user.save();

    return res.status(200).json({
        success: true,
        message: 'Login successful',
        token
    });
});

// GET / me
export const GET_me = asyncHandler(async (req, res, next) => {
    if (!req.user?._id) {
        return next(new ApiError("Unauthorized", 401));
    }

    const user = await User.findById(req.user._id);
    if (!user) {
        return next(new ApiError("User not found", 404));
    }

    return res.status(200).json({
        success: true,
        user
    });
});

// logOut function
export const LogOut = asyncHandler(async (req, res, next) => {
    const user = req.user;
    if (!user) {
        return next(new ApiError("Unauthorized", 401));
    }
    user.tokens = user.tokens.filter((token) => token !== req.token);
    await user.save();
    return res.status(200).json({
        success: true,
        message: "Success LogOut"
    });
});

// forgotpassword - sendOTP
export const forgotPassword_sendOTP = asyncHandler(async (req, res) => {
    const { email } = req.body;

    const normalizedEmail = email.toLowerCase().trim();

    const userIsExisted = await User.findOne({ email: normalizedEmail });
    if (!userIsExisted) {
        return res.status(200).json({
            success: true,
            message: "If the email exists, a password reset OTP will be sent."
        });
    }

    const otp = generateOTP();
    const otpHash = hashOTP(otp);

    await OTP.findOneAndReplace(
        { email: normalizedEmail, purpose: "forgotPassword" },
        {
            email: normalizedEmail,
            otp: otpHash,
            expiresAt: new Date(Date.now() + OTP_EXPIRE_MS),
            attempts: 0,
            purpose: "forgotPassword",
            userData: { email: normalizedEmail }
        },
        { upsert: true, returnDocument: true }
    );

    await sendEmail({
        to: normalizedEmail,
        subject: "Password Reset Verification Code",
        text: `Your password reset verification code is ${otp}. This code will expire in 5 minutes. If you didn't request a password reset, please ignore this email.`
    });

    return res.status(200).json({
        success: true,
        message: "If the email exists, a password reset OTP will be sent."
    });
});

// forgetPassword - verifyOTP
export const forgotPassword_verifyOTP = asyncHandler(async (req, res, next) => {
    const { email, newPassword, otp } = req.body;

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
        return next(new ApiError('Email or password invalid', 401));
    }

    const pending = await OTP.findOne({ email: normalizedEmail, purpose: "forgotPassword" });
    if (!pending) {
        return next(new ApiError("No pending password reset request found or it expired. Please request a new OTP.", 400));
    }

    if (pending.expiresAt < new Date()) {
        await OTP.deleteOne({ _id: pending._id });

        return next(new ApiError("OTP expired. Please request a new OTP.", 400));
    }

    if (pending.attempts >= MAX_ATTEMPTS) {
        await OTP.deleteOne({ _id: pending._id });
        return next(new ApiError("Maximum OTP verification attempts exceeded. Please request a new OTP.", 429));
    }

    if (pending.otp !== hashOTP(otp)) {
        pending.attempts += 1;
        await pending.save();
        return next(new ApiError("Invalid OTP", 400));
    }

    user.password = newPassword;
    user.tokens = [];
    await user.save();

    await OTP.deleteOne({ _id: pending._id });
    return res.status(200).json({
        success: true,
        message: "Password has been reset successfully. You can now log in with your new password."
    });
});

// changePassword - sendOTP
export const changePassword_sendOTP = asyncHandler(async (req, res, next) => {
    const { currentPassword } = req.body;
    const { email } = req.user;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
        return next(new ApiError("Email not found", 404));
    }

    const isPasswordMatch = await user.comparePassword(currentPassword);
    if (!isPasswordMatch) {
        return next(new ApiError("Current password is incorrect", 401));
    }

    const otp = generateOTP();
    const otpHash = hashOTP(otp);

    await OTP.findOneAndReplace(
        { email, purpose: "changePassword" },
        {
            email,
            otp: otpHash,
            expiresAt: new Date(Date.now() + OTP_EXPIRE_MS),
            attempts: 0,
            purpose: "changePassword",
            userData: { email }
        },
        { upsert: true, returnDocument: true }
    );

    await sendEmail({
        to: email,
        subject: "Change Password Verification Code",
        text: `Your password change verification code is ${otp}. This code will expire in 5 minutes. If you didn't request this password change, please ignore this email and secure your account immediately.`
    });

    // ============== THE END ===============
    return res.status(200).json({
        success: true,
        message: "OTP sent successfully. Please check your email."
    });
});

// changePassword - verifyOTP
export const changePassword_verifyOTP = asyncHandler(async (req, res, next) => {
    const { otp, newPassword } = req.body;
    const { email } = req.user;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
        return next(new ApiError('Email or password invalid', 401));
    }

    const isPasswordMatch = await user.comparePassword(newPassword);
    if (isPasswordMatch) {
        return next(new ApiError("New password must be different from the current password.", 400));
    }

    const pending = await OTP.findOne({ email, purpose: "changePassword" });
    if (!pending) {
        return next(new ApiError("No pending password change request found. Please request a new OTP.", 400));
    }

    if (pending.expiresAt < new Date()) {
        await OTP.deleteOne({ _id: pending._id });
        return next(new ApiError("OTP expired. Please request a new OTP.", 400));
    }

    if (pending.attempts >= MAX_ATTEMPTS) {
        await OTP.deleteOne({ _id: pending._id });
        return next(new ApiError("Maximum OTP verification attempts exceeded. Please request a new OTP.", 429));
    }

    if (pending.otp !== hashOTP(otp)) {
        pending.attempts += 1;
        await pending.save();
        return next(new ApiError("Invalid OTP", 400));
    }

    user.password = newPassword;
    user.tokens = [];

    await user.save();

    await OTP.deleteOne({ _id: pending._id });

    return res.status(200).json({
        success: true,
        message: "Password has been changed successfully. Please log in again with your new password."
    });
});