const path = require('path');

const config = {
  port: process.env.PORT || 5001,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'default-secret-key',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  mongoURI: process.env.MONGO_URI || 'mongodb://localhost:27017/portfolio',
  clientURL: process.env.CLIENT_URL || 'http://localhost:3000',
  cloudinaryUrl: process.env.CLOUDINARY_URL || '',
  redisUrl: process.env.REDIS_URL || '',
  mail: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true', // true = TLS on connect (465), false = STARTTLS (587)
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Himalaya Online Shop <no-reply@himalayaonlineshop.com>',
  },
};

module.exports = { config };
