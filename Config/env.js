require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 1337,
  HOST: process.env.HOST || '0.0.0.0',
  NODE_ENV: process.env.NODE_ENV || 'development',
  
  // Database
  DATABASE_CLIENT: process.env.DATABASE_CLIENT || 'mongodb',
  DATABASE_URL: process.env.DATABASE_URL,
  DATABASE_HOST: process.env.DATABASE_HOST || 'localhost',
  DATABASE_PORT: process.env.DATABASE_PORT || 27017,
  DATABASE_NAME: process.env.DATABASE_NAME || 'shipping_db',
  DATABASE_USERNAME: process.env.DATABASE_USERNAME,
  DATABASE_PASSWORD: process.env.DATABASE_PASSWORD,
  
  // JWT
  JWT_SECRET: process.env.JWT_SECRET || 'your-secret-key',
  API_TOKEN_SALT: process.env.API_TOKEN_SALT,
  TRANSFER_TOKEN_SALT: process.env.TRANSFER_TOKEN_SALT,
  
  // Feature flags
  FLAG_NPS: process.env.FLAG_NPS !== 'false',
  FLAG_PROMOTE_EE: process.env.FLAG_PROMOTE_EE !== 'false',
  
  // API settings
  DEFAULT_LIMIT: parseInt(process.env.DEFAULT_LIMIT) || 25,
  MAX_LIMIT: parseInt(process.env.MAX_LIMIT) || 100,
  WITH_COUNT: process.env.WITH_COUNT !== 'false'
};