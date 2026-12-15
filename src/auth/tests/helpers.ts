import { createRepositories } from '../../database/index.ts';
import { createTestDatabase } from '../../database/tests/test-database.ts';
import { createLogger } from '../../logger/index.ts';
import { createAuthService } from '../auth.ts';
import { hashPassword } from '../password/index.ts';

export const setupAuth = async () => {
  const logger = createLogger('silent');
  const repositories = createRepositories(createTestDatabase(), logger);
  repositories.admins.syncEnvAdmin('anton', await hashPassword('secret'));
  const auth = createAuthService({ ...repositories, logger });
  return { auth, repositories };
};
