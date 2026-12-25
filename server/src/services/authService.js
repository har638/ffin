import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { signToken } from '../middleware/auth.js';
import { badRequest, unauthorized, tooMany } from '../helpers/errors.js';
import { isEmail, makeSlug } from '../helpers/slug.js';

const SALT_ROUNDS = 10;
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    currency: user.currency || 'USD',
    requestSlug: user.requestSlug,
    paymentDetails: user.paymentDetails || {},
    createdAt: user.createdAt,
  };
}

async function uniqueSlug(name) {
  for (let i = 0; i < 8; i += 1) {
    const slug = makeSlug(name);
    const existing = await User.findOne({ requestSlug: slug });
    if (!existing) return slug;
  }
  return makeSlug(`f-${Date.now()}`);
}

/** FR-1: Register Account. */
export async function register({ name, email, password }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();

  if (cleanName.length < 1 || cleanName.length > 100) {
    throw badRequest('Please enter your name (1–100 characters).');
  }
  if (!isEmail(cleanEmail)) {
    throw badRequest('Please enter a valid email address.');
  }
  if (typeof password !== 'string' || password.length < 8) {
    throw badRequest('Password must be at least 8 characters long.');
  }

  const existing = await User.findOne({ email: cleanEmail });
  if (existing) {
    // E1: do not reveal more than needed, but suggest logging in (SRS U1)
    throw badRequest('An account with this email already exists. Try logging in instead.');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const requestSlug = await uniqueSlug(cleanName);

  const user = await User.create({
    name: cleanName,
    email: cleanEmail,
    passwordHash,
    requestSlug,
    currency: 'USD',
    paymentDetails: {},
    loginAttempts: 0,
    lockUntil: null,
  });

  return { user: publicUser(user) };
}

/** FR-2: Login — generic errors, temporary lock after repeated failures (NFR-S5). */
export async function login({ email, password }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const user = await User.findOne({ email: cleanEmail });

  const generic = unauthorized('Invalid email or password.');

  if (user?.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) {
    const mins = Math.max(1, Math.ceil((new Date(user.lockUntil) - Date.now()) / 60000));
    throw tooMany(`Too many failed attempts. Please try again in ${mins} minute(s).`);
  }

  // Always run a bcrypt compare so timing does not reveal whether the
  // email exists (NFR-S3 / generic error rule).
  const hash = user?.passwordHash || '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinv';
  const ok = await bcrypt.compare(String(password || ''), hash);

  if (!user || !ok) {
    if (user) {
      const attempts = (user.loginAttempts || 0) + 1;
      const update = { loginAttempts: attempts, lockUntil: null };
      if (attempts >= MAX_ATTEMPTS) {
        update.lockUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
        update.loginAttempts = 0;
      }
      await User.updateOne({ _id: user._id }, { $set: update });
    }
    throw generic;
  }

  if (user.loginAttempts || user.lockUntil) {
    await User.updateOne({ _id: user._id }, { $set: { loginAttempts: 0, lockUntil: null } });
  }

  const token = signToken(user);
  return { token, user: publicUser(user) };
}

export { publicUser };
