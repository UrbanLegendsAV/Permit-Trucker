import rateLimit from "express-rate-limit";

export const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  // One screen makes several calls, and a food truck crew often shares one connection.
  max: Number(process.env.API_RATE_LIMIT_PER_15_MIN) > 0 ? Number(process.env.API_RATE_LIMIT_PER_15_MIN) : 900,
  message: {
    message: "Too many requests. Please slow down and try again.",
    retryAfter: 15
  },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  skip: (req) => !req.path.startsWith('/api'),
});

export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 requests per window
  message: { 
    message: "Too many AI requests. Please try again in 15 minutes.",
    retryAfter: 15 
  },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});

export const documentParseRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 document parses per window
  message: { 
    message: "Too many document parsing requests. Please try again later.",
    retryAfter: 15 
  },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});

export const researchRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 research requests per hour
  message: { 
    message: "Too many research requests. Please try again in an hour.",
    retryAfter: 60 
  },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});
