import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { env } from '../config/env.js';

/**
 * Singleton (design pattern): one PrismaClient (and one connection pool) for the whole app.
 * Only classes in the `data` layer may import this.
 */
export class Database {
  /** @type {PrismaClient | undefined} */
  static #instance;

  constructor() {
    throw new Error('Database is a Singleton: use Database.getClient() instead of new Database().');
  }

  /** @returns {PrismaClient} */
  static getClient() {
    if (!Database.#instance) {
      const adapter = new PrismaPg({ connectionString: env.databaseUrl });
      Database.#instance = new PrismaClient({ adapter });
    }
    return Database.#instance;
  }

  /** @returns {Promise<void>} */
  static async disconnect() {
    await Database.#instance?.$disconnect();
    Database.#instance = undefined;
  }
}
