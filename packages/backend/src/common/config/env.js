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
  // Temporary auth and sessions stubs; never active in production.
  devStubs: process.env.DEV_STUBS === 'true' && process.env.NODE_ENV !== 'production',
});
