import { MemoryRepository } from './memoryRepository.js';
import { PrismaRepository } from './prismaRepository.js';
import type { AppRepository } from './types.js';

export function createRepositoryFromEnv(env: NodeJS.ProcessEnv = process.env): AppRepository {
  const forceMemory = env.USE_IN_MEMORY_STORE?.trim().toLowerCase() === 'true';
  const hasDatabaseUrl = Boolean(env.DATABASE_URL?.trim());

  if (!forceMemory && hasDatabaseUrl) {
    return new PrismaRepository();
  }

  return new MemoryRepository();
}
