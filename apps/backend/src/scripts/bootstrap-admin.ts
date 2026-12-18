/**
 * CLI Bootstrap Script: Creates the first `super_admin` safely.
 * Usage:
 *   npm run bootstrap:admin
 * Env vars:
 *   BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_PASSWORD
 */
import { Pool } from 'pg';
import { env } from '../config/env';
import { encryptSecret, hashPassword } from '../common/utils/crypto';
import { buildOtpAuthUri, generateBase32Secret } from '../common/utils/totp';

async function main() {
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL ?? 'admin@homepulse.app';
  const fullName = process.env.BOOTSTRAP_ADMIN_NAME ?? 'Founder Super Admin';
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!password || password.length < 12) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be set and at least 12 characters long.');
  }

  const pool = new Pool({ connectionString: env.databaseUrl });
  try {
    const roleRes = await pool.query<{ id: string }>(
      `SELECT id FROM roles WHERE key = 'super_admin'`,
    );
    if (!roleRes.rows[0]) {
      throw new Error('Role super_admin not found. Run 001_rbac_and_flags_seed.sql first.');
    }

    const totpSecret = generateBase32Secret();
    const passwordHash = hashPassword(password);
    const mfaEnc = encryptSecret(totpSecret);

    const userRes = await pool.query<{ id: string }>(
      `INSERT INTO admin_users (email, full_name, password_hash, mfa_secret_enc, mfa_enabled, status)
       VALUES ($1, $2, $3, $4, true, 'active')
       ON CONFLICT (email) DO UPDATE SET updated_at = now()
       RETURNING id`,
      [email.toLowerCase(), fullName, passwordHash, mfaEnc],
    );

    const adminId = userRes.rows[0].id;
    await pool.query(
      `INSERT INTO admin_user_roles (admin_user_id, role_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [adminId, roleRes.rows[0].id],
    );

    console.log('✅ Super Admin bootstrapped successfully!');
    console.log('   Admin ID   :', adminId);
    console.log('   Email      :', email.toLowerCase());
    console.log('   TOTP Secret:', totpSecret);
    console.log('   OTPAuth URI:', buildOtpAuthUri(email.toLowerCase(), totpSecret));
    console.log('   (Scan or enter this secret into Google Authenticator / Authy.)');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('❌ Bootstrap failed:', err.message);
  process.exit(1);
});
