import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/** @param {{id: string, role: string}} user @returns {string} a JWT valid for 8 hours */
export function createToken({ id, role }) {
  return jwt.sign({ id, role }, env.jwtSecret, { expiresIn: '8h' });
}

/** @returns {{id: string, role: string} | null} null if the token is missing, forged or expired */
export function readToken(token) {
  try {
    const { id, role } = jwt.verify(token, env.jwtSecret);
    return { id, role };
  } catch {
    return null;
  }
}
