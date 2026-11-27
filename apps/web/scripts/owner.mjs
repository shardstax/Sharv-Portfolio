#!/usr/bin/env node
// Studio owner management. Run interactively:
//   node scripts/owner.mjs create   – create the first owner (refuses if one exists)
//   node scripts/owner.mjs reset    – set a new password for an owner and sign out all sessions
import { createInterface } from 'node:readline';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import bcrypt from 'bcryptjs';

const command = process.argv[2];
if (!['create', 'reset'].includes(command)) {
  console.error('Usage: node scripts/owner.mjs <create|reset>');
  process.exit(2);
}
if (!process.stdin.isTTY) {
  console.error('An interactive terminal is required.');
  process.exit(1);
}

function connection() {
  const url = new URL(
    (process.env.DATABASE_URL || 'postgres://localhost:5432/portfolio').replace(/^postgresql:/, 'postgres:'),
  );
  if (process.env.DATABASE_USER) url.username = encodeURIComponent(process.env.DATABASE_USER);
  if (process.env.DATABASE_PASSWORD) url.password = encodeURIComponent(process.env.DATABASE_PASSWORD);
  return url.toString();
}

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden)
      rl._writeToOutput = (text) => {
        if (text.includes(question)) process.stdout.write(text);
      };
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
  });
}

const sql = postgres(connection(), { max: 1, onnotice: () => {} });
try {
  const [{ exists }] = await sql`SELECT to_regclass('public.admin_user') IS NOT NULL AS exists`;
  if (!exists)
    throw new Error(
      'The database is not initialized yet. Start the web app once so it can apply migrations.',
    );
  if (command === 'create') {
    const [{ count }] = await sql`SELECT count(*)::int AS count FROM admin_user`;
    if (count > 0) throw new Error('An owner already exists; use "reset" to change the password.');
  }
  const email = (await ask('Owner email: ')).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
    throw new Error('Invalid email address.');
  const password = await ask(
    command === 'create'
      ? 'Owner password (at least 12 characters): '
      : 'New password (at least 12 characters): ',
    { hidden: true },
  );
  const confirm = await ask('Confirm password: ', { hidden: true });
  if (password.length < 12 || Buffer.byteLength(password, 'utf8') > 72 || password !== confirm)
    throw new Error('Passwords must match and be 12-72 bytes long.');
  const hash = await bcrypt.hash(password, 12);
  if (command === 'create') {
    await sql`INSERT INTO admin_user(id, email, password_hash) VALUES (${randomUUID()}, ${email}, ${hash})`;
    console.log('Owner created.');
  } else {
    await sql.begin(async (tx) => {
      const result =
        await tx`UPDATE admin_user SET password_hash = ${hash} WHERE email = ${email} AND active = true`;
      if (result.count !== 1) throw new Error('Active owner not found.');
      await tx`DELETE FROM web_session`;
    });
    console.log('Password changed; all sessions were signed out.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
