const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');
const { JWT_SECRET, WEB_ADMIN_USERNAMES } = require('../config/');

// Comma-separated allowlist from the environment (WEB_ADMIN_USERNAMES).
// Empty -> nobody is accepted; there is no hardcoded admin username.
const webAdminUsernames = String(WEB_ADMIN_USERNAMES || '')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean);

const verifyApp = catchAsync(async (req, res, next) => {
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    // eslint-disable-next-line prefer-destructuring
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next(new AppError('Access Denied ⁣⁣🔴', 401));
  }

  // Verify token and decode it
  const decoded = await promisify(jwt.verify)(token, JWT_SECRET);

  // If not in cache, fetch user from database
  const user = await User.findById(decoded._id);
  if (!user) {
    return next(
      new AppError(
        'The user belonging to this token does no longer exist.',
        401
      )
    );
  }

  // Optional: Check for active sessions if needed
  // const activeSessions = await Session.find({ user: user._id });
  // if (activeSessions.length > 0) {
  //   const currentActiveSessionToken = activeSessions.find(
  //     (session) => session.token === token && session.isActive === true
  //   );
  //   if (!currentActiveSessionToken) {
  //     return next(new AppError('The user belonging to this token does no longer exist.', 401));
  //   }
  // }

  req.user = user;
  return next();
});

const verifyWeb = catchAsync(async (req, res, next) => {
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    // eslint-disable-next-line prefer-destructuring
    token = req.headers.authorization.split(' ')[1];
  }
  if (!token) {
    return next(new AppError('Access Denied ⁣⁣🔴', 401));
  }

  const decoded = await promisify(jwt.verify)(token, JWT_SECRET);

  const user = decoded.admin;
  if (!user || !webAdminUsernames.includes(user)) {
    return next(
      new AppError(
        'The user belonging to this token does no longer exist.',
        401
      )
    );
  }
  req.user = user;
  return next();
});

module.exports = {
  verifyApp,
  verifyWeb,
};
