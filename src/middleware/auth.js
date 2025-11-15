const AppError = require('../utils/AppError');
const jwt = require('jsonwebtoken');

const authenticate = (req, res, next) => {
  try {
    const accessToken = req.cookies?.accessToken;
    if (!accessToken) {
      return next(new AppError('Access denied. Login required.', 403));
    }

    const user = jwt.verify(accessToken, process.env.ACCESS_TOKEN_SECRET);
    req.user = user;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return next(new AppError("Access token expired", 401));
    }
    if (err.name === "JsonWebTokenError") {
      return next(new AppError("Invalid token", 401));
    }
    next(err);
  }
};

const authorization = (...roles) => {
  return (req, _, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError('Access denied.', 403));
    }
    next();
  };
};

module.exports = { authenticate, authorization };
