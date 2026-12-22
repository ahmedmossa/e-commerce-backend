import express from 'express'
import { changePassword_sendOTP, changePassword_verifyOTP, forgotPassword_sendOTP, forgotPassword_verifyOTP, GET_me, Login, LogOut, Register, Verify_OTP } from '../controllers/auth.controller.js';
import Auth from '../middlewares/auth.middleware.js';
import { changePassword_OTP_Validation, changePasswordValidation, forgotPasswordValidation, forgotPasswordValidation_verifyOTP, loginValidation, registerValidation, validate, verifyOTP_register_Validation } from '../validations/auth.validation.js';
import rateLimit from "express-rate-limit";

// OTP Limit
const otpSendLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many OTP requests. Please try again after 15 minutes."
    }
});


const authRoutes = express.Router();
// REGISTER
authRoutes.post('/register/send-otp',validate(registerValidation), otpSendLimiter,  Register)

// OTP 
authRoutes.post('/verify-otp', validate(verifyOTP_register_Validation), Verify_OTP);

// login
authRoutes.post('/login', validate(loginValidation), Login)

// Me
authRoutes.get("/me", Auth, GET_me)

// logOut
authRoutes.post("/logout", Auth, LogOut)

// forgetPassword
authRoutes.post("/forgot-password/send-otp",validate(forgotPasswordValidation), otpSendLimiter,  forgotPassword_sendOTP)

// set a new password
authRoutes.post("/forgot-password/verify-otp", validate(forgotPasswordValidation_verifyOTP), forgotPassword_verifyOTP)

// changePassword - sendOTP
authRoutes.post("/change-password/send-otp",Auth, validate(changePasswordValidation), otpSendLimiter, changePassword_sendOTP)

// changePassword - verifyOTP
authRoutes.patch("/change-password/verify-otp",Auth, validate(changePassword_OTP_Validation), changePassword_verifyOTP)


export default authRoutes;