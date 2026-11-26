import 'server-only';
import {createHash, randomBytes, timingSafeEqual} from 'node:crypto';
import bcrypt from 'bcryptjs';
import {sql} from './db';
import {ApiError, fail} from './http';

export const SESSION_COOKIE = 'PORTFOLIO_SESSION';
export const CSRF_HEADER = 'X-CSRF-TOKEN';
const IDLE_MS = 30 * 60 * 1000;

export type Session = {idHash: string; userId: string | null; email: string | null; csrf: string; isNew: boolean; cookie?: string};

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('base64url');

function readCookie(request: Request) {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) return rest.join('=');
  }
  return null;
}

export function sessionCookie(value: string) {
  const secure = (process.env.SESSION_COOKIE_SECURE ?? 'true') !== 'false';
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`;
}
export const clearedCookie = () => `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

/** Loads the caller's session and slides its idle timeout. */
export async function loadSession(request: Request): Promise<Session | null> {
  const raw = readCookie(request);
  if (!raw || raw.length > 100) return null;
  const idHash = hash(raw);
  const [row] = await sql`
    SELECT s.user_id, s.csrf_token, u.email, u.active
    FROM web_session s LEFT JOIN admin_user u ON u.id = s.user_id
    WHERE s.id_hash = ${idHash} AND s.expires_at > now()`;
  if (!row) return null;
  if (row.user_id && !row.active) return null;
  await sql`UPDATE web_session SET expires_at = ${new Date(Date.now() + IDLE_MS)} WHERE id_hash = ${idHash} AND expires_at < ${new Date(Date.now() + IDLE_MS - 60_000)}`;
  return {idHash, userId: row.user_id, email: row.email, csrf: row.csrf_token, isNew: false};
}

async function createSession(userId: string | null): Promise<Session> {
  const value = token();
  const csrf = token();
  const idHash = hash(value);
  if (Math.random() < 0.05) await sql`DELETE FROM web_session WHERE expires_at < now()`;
  await sql`INSERT INTO web_session(id_hash, user_id, csrf_token, expires_at) VALUES (${idHash}, ${userId}, ${csrf}, ${new Date(Date.now() + IDLE_MS)})`;
  return {idHash, userId, email: null, csrf, isNew: true, cookie: value};
}

/** GET /auth/csrf: returns the session's token, creating an anonymous session when needed. */
export async function csrfFor(request: Request) {
  return (await loadSession(request)) ?? createSession(null);
}

export function checkCsrf(request: Request, session: Session | null) {
  const sent = request.headers.get(CSRF_HEADER) ?? '';
  if (!session || !sent) fail(403);
  const a = Buffer.from(sent), b = Buffer.from(session!.csrf);
  if (a.length !== b.length || !timingSafeEqual(a, b)) fail(403);
}

export function requireOwner(session: Session | null): {userId: string; email: string} {
  if (!session?.userId || !session.email) throw new ApiError(401);
  return {userId: session.userId, email: session.email};
}

// ---------------------------------------------------------------- login

type Attempt = {count: number; until: number};
const globalForAuth = globalThis as unknown as {loginAttempts?: Map<string, Attempt>; dummyHash?: string};
const attempts = (globalForAuth.loginAttempts ??= new Map());
const dummyHash = (globalForAuth.dummyHash ??= bcrypt.hashSync(randomBytes(16).toString('hex'), 12));

const blocked = (key: string, now: number) => { const a = attempts.get(key); return !!a && a.count >= 5 && a.until > now; };
function failed(key: string, now: number) {
  const a = attempts.get(key);
  attempts.set(key, !a || a.until < now ? {count: 1, until: now + 900_000} : {count: a.count + 1, until: a.until});
}

/** Same rules as before: 5 failures per IP or account lock for 15 minutes; constant-time-ish when the user is unknown. */
export async function login(previous: Session, emailInput: string, password: string, ip: string): Promise<Session | 'invalid' | 'limited'> {
  const email = emailInput.trim().toLowerCase();
  const ipKey = 'ip:' + ip, accountKey = 'account:' + email, now = Date.now();
  for (const [key, value] of attempts) if (value.until < now) attempts.delete(key);
  if (attempts.size >= 10000 && (!attempts.has(ipKey) || !attempts.has(accountKey))) return 'limited';
  if (blocked(ipKey, now) || blocked(accountKey, now)) return 'limited';
  const [user] = await sql`SELECT id, password_hash, active FROM admin_user WHERE email = ${email}`;
  const matches = await bcrypt.compare(password, user ? normalizeHash(user.password_hash) : dummyHash);
  const valid = matches && Buffer.byteLength(password, 'utf8') <= 72 && !!user && user.active;
  if (!valid) { failed(ipKey, now); failed(accountKey, now); return 'invalid'; }
  attempts.delete(ipKey); attempts.delete(accountKey);
  // Rotate the session id on login (session fixation protection).
  await sql`DELETE FROM web_session WHERE id_hash = ${previous.idHash}`;
  const session = await createSession(user.id);
  return {...session, email};
}

/** Existing $2a$ bcrypt hashes are read directly; a "{bcrypt}" prefix, if present, is stripped. */
const normalizeHash = (value: string) => value.replace(/^\{bcrypt\}/, '');

export async function logout(session: Session) {
  await sql`DELETE FROM web_session WHERE id_hash = ${session.idHash}`;
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}
