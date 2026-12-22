import jwt from 'jsonwebtoken';

export const generateAccessToken = (userId, authVersion = 0) =>
  jwt.sign({ id: userId, ver: authVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });

export const generateRefreshToken = (userId, authVersion = 0) =>
  jwt.sign({ id: userId, ver: authVersion }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  });

/**
 * Signs both tokens, sets the refresh token as an httpOnly cookie,
 * and returns the access token to be sent in the JSON body.
 */
export const issueTokens = (res, userId, authVersion = 0) => {
  const accessToken = generateAccessToken(userId, authVersion);
  const refreshToken = generateRefreshToken(userId, authVersion);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    path: '/api/auth',
  });

  return accessToken;
};
