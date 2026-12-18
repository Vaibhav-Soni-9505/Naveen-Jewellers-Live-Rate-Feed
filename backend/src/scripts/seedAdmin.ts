import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { createRepositoryFromEnv } from '../repositories/index.js';

async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD?.trim();
  const name = process.env.ADMIN_NAME?.trim() || 'Naveen Jewellers Admin';

  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env before seeding.');
  }
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters long.');
  }

  const repo = createRepositoryFromEnv();
  if (repo.kind === 'memory') {
    throw new Error(
      'Cannot seed persistent admin into memory store. Set DATABASE_URL in backend/.env and run `npm run db:push` first.'
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await repo.upsertAdminUser({ email, name, passwordHash });
  await repo.getSettings();

  console.log(`Seeded admin user: ${admin.email} (${admin.name})`);
}

main().catch((err) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
