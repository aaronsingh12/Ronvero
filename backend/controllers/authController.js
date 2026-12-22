import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import asyncHandler from '../middleware/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import User from '../models/User.js';
import EmailOtp from '../models/EmailOtp.js';
import { issueTokens, generateAccessToken } from '../utils/generateToken.js';
import { sendEmailOtp, sendPasswordResetEmail } from '../services/emailService.js';

const OTP_LIFETIME_MS = 10 * 60 * 1000;
const OTP_RESEND_DELAY_MS = 60 * 1000;
const GENERIC_OTP_MESSAGE = 'If this email can be used, a sign-in code has been sent.';
const normalizeEmail = (value) => String(value || '').trim().toLowerCase();
const hashOtp = (email, code) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${email}:${code}`).digest();
const safeEqual = (left, right) => left.length === right.length && crypto.timingSafeEqual(left, right);

// @route  POST /api/auth/request-otp
export const requestEmailOtp = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const mode = req.body.mode;
  const name = String(req.body.name || '').trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new ApiError('Enter a valid email address', 400);
  if (!['login', 'signup'].includes(mode)) throw new ApiError('Choose sign in or sign up', 400);
  if (mode === 'signup' && name.length < 2) throw new ApiError('Enter your full name', 400);

  const existingUser = await User.findOne({ email }).select('role');
  const eligible = existingUser?.role === 'user' || (mode === 'signup' && !existingUser);
  if (eligible) {
    const now = new Date();
    const activeChallenge = await EmailOtp.findOne({ email }).select('resendAfter');
    if (activeChallenge?.resendAfter > now) {
      return res.json({ success: true, message: GENERIC_OTP_MESSAGE, retryAfterSeconds: 60 });
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    const challenge = await EmailOtp.findOneAndUpdate(
      { email },
      {
        email,
        name: mode === 'signup' ? name : '',
        mode,
        otpHash: hashOtp(email, code).toString('hex'),
        attempts: 0,
        expiresAt: new Date(now.getTime() + OTP_LIFETIME_MS),
        resendAfter: new Date(now.getTime() + OTP_RESEND_DELAY_MS),
      },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );

    try {
      await sendEmailOtp(email, code);
    } catch (error) {
      await EmailOtp.deleteOne({ _id: challenge._id });
      console.error('Email OTP delivery failed:', error.message);
      throw new ApiError('Could not send your sign-in code. Check the email configuration and try again.', 503);
    }
  }

  res.json({ success: true, message: GENERIC_OTP_MESSAGE, retryAfterSeconds: 60 });
});

// @route  POST /api/auth/verify-otp
export const verifyEmailOtp = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const code = String(req.body.code || '').trim();
  if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(code)) {
    throw new ApiError('Enter a valid email and six-digit code', 400);
  }

  const challenge = await EmailOtp.findOneAndUpdate(
    { email, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } },
    { $inc: { attempts: 1 } },
    { new: true }
  ).select('+otpHash');
  if (!challenge) throw new ApiError('The code is invalid, expired, or has too many attempts', 400);

  const expectedHash = Buffer.from(challenge.otpHash, 'hex');
  if (!safeEqual(expectedHash, hashOtp(email, code))) {
    if (challenge.attempts >= 5) await EmailOtp.deleteOne({ _id: challenge._id });
    throw new ApiError('The code is invalid, expired, or has too many attempts', 400);
  }

  let user = await User.findOne({ email }).select('+password');
  if (user?.role === 'admin' || (challenge.mode === 'login' && !user)) {
    await EmailOtp.deleteOne({ _id: challenge._id });
    throw new ApiError('The code is invalid, expired, or has too many attempts', 400);
  }

  if (!user) {
    try {
      user = await User.create({
        name: challenge.name,
        email,
        password: crypto.randomBytes(32).toString('hex'),
        role: 'user',
        isEmailVerified: true,
        lastLoginAt: new Date(),
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      user = await User.findOne({ email }).select('+password');
      if (!user || user.role !== 'user') throw new ApiError('Unable to complete sign up', 409);
    }
  }

  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });
  await EmailOtp.deleteOne({ _id: challenge._id });

  const accessToken = issueTokens(res, user._id, user.authVersion);
  res.json({ success: true, accessToken, user: user.toSafeObject() });
});

// @route  POST /api/auth/login
export const login = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email || req.body.identifier);
  const { password } = req.body;
  if (!email || !password) throw new ApiError('Email and password are required', 400);

  const user = await User.findOne({ email }).select('+password');
  if (!user || user.role !== 'user' || !(await user.comparePassword(password))) {
    throw new ApiError('Invalid email or password', 401);
  }
  if (!user.isEmailVerified) throw new ApiError('Verify your email with a sign-in code before using a password', 403);

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const accessToken = issueTokens(res, user._id, user.authVersion);
  res.json({ success: true, accessToken, user: user.toSafeObject() });
});

// @route  POST /api/auth/admin/login
export const adminLogin = asyncHandler(async (req, res) => {
  const email = normalizeEmail(req.body.email);
  const { password } = req.body;
  const configuredAdminEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  if (!configuredAdminEmail || email !== configuredAdminEmail || !password) {
    throw new ApiError('Invalid admin credentials', 401);
  }

  const user = await User.findOne({ email }).select('+password');
  if (!user || user.role !== 'admin' || !user.isEmailVerified || !(await user.comparePassword(password))) {
    throw new ApiError('Invalid admin credentials', 401);
  }

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });
  const accessToken = issueTokens(res, user._id, user.authVersion);
  res.json({ success: true, accessToken, user: user.toSafeObject() });
});

// @route  POST /api/auth/logout
export const logout = asyncHandler(async (req, res) => {
  res.clearCookie('refreshToken', { path: '/api/auth' });
  res.json({ success: true, message: 'Logged out' });
});

// @route  POST /api/auth/refresh
export const refreshToken = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) throw new ApiError('No refresh token provided', 401);

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch (err) {
    throw new ApiError('Refresh token invalid or expired — please log in again', 401);
  }

  const user = await User.findById(decoded.id);
  if (!user) throw new ApiError('User no longer exists', 401);
  if ((decoded.ver || 0) !== user.authVersion) {
    res.clearCookie('refreshToken', { path: '/api/auth' });
    throw new ApiError('Refresh session expired — please log in again', 401);
  }

  const accessToken = generateAccessToken(user._id, user.authVersion);
  res.json({ success: true, accessToken });
});

// @route  GET /api/auth/me
export const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});

// @route  PUT /api/auth/update-password
export const updatePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.comparePassword(currentPassword))) {
    throw new ApiError('Current password is incorrect', 401);
  }
  user.password = newPassword;
  await user.save();
  res.json({ success: true, message: 'Password updated' });
});

// @route  POST /api/auth/forgot-password
export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: normalizeEmail(req.body.email), role: 'user' });
  // Always respond with success to avoid leaking which emails are registered
  if (!user) {
    return res.json({ success: true, message: 'If that email exists, a reset link has been sent' });
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  user.resetPasswordExpires = Date.now() + 30 * 60 * 1000;
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${process.env.CLIENT_URL}/reset-password/${resetToken}`;
  await sendPasswordResetEmail(user.email, user.name, resetUrl).catch((e) =>
    console.error('Failed to send reset email:', e.message)
  );

  res.json({ success: true, message: 'If that email exists, a reset link has been sent' });
});

// @route  PUT /api/auth/reset-password/:token
export const resetPassword = asyncHandler(async (req, res) => {
  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpires: { $gt: Date.now() },
    role: 'user',
  }).select('+password');

  if (!user) throw new ApiError('Reset link is invalid or has expired', 400);

  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  const accessToken = issueTokens(res, user._id, user.authVersion);
  res.json({
    success: true,
    accessToken,
    user: user.toSafeObject(),
    message: 'Password reset — you are now logged in',
  });
});

// @route  GET /api/auth/verify-email/:token
export const verifyEmail = asyncHandler(async (req, res) => {
  const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');

  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: Date.now() },
  });

  if (!user) throw new ApiError('Verification link is invalid or has expired', 400);

  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save({ validateBeforeSave: false });

  res.json({ success: true, message: 'Email verified' });
});
