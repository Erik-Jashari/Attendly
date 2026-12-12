import 'dotenv/config';

/**
 * @param {string} name
 * @returns {string}
 */
function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

export const env = Object.freeze({
  databaseUrl: required('DATABASE_URL'),
  port: Number(process.env.PORT ?? 3000),
  // Temporary auth stub (common/auth); never active in production.
  devStubs: process.env.DEV_STUBS === 'true' && process.env.NODE_ENV !== 'production',
  jwtSecret: required('JWT_SECRET'),
});
