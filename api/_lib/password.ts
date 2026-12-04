import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;

/**
 * Valid bcryptjs cost-12 dummy hash used when a login email is not found,
 * equalizing response timing to prevent user enumeration via timing attacks.
 */
const DUMMY_PASSWORD_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKxGhu6c3p7mS2lQ/2V4F8o5yK6q8xT1nV3eW';

export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

export async function verifyDummyPassword(plainPassword: string): Promise<void> {
  await bcrypt.compare(plainPassword, DUMMY_PASSWORD_HASH);
}
