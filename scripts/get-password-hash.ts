import { hashPassword } from '../src/auth/index.ts';

const password = process.argv[2];
if (!password) {
  process.stderr.write("Usage: npm run getPasswordHash -- '<password>'\n");
  process.exit(1);
}

const hash = await hashPassword(password);
// Compose interpolates `$`, so every `$` must be doubled there; single quotes keep .env literal.
const composeHash = hash.replaceAll('$', () => '$$');

process.stdout.write(
  `.env:\nADMIN_PASSWORD_HASH='${hash}'\n\ndocker-compose.yml:\nADMIN_PASSWORD_HASH: "${composeHash}"\n`,
);
