// AI BOX — /api/auth?action=register|login|logout|me|reset-request|reset-confirm
// حسابات حقيقية: كلمات سر scrypt، كوكي جلسة httpOnly موقعة HMAC.
// استعادة كلمة السر في MVP بلا بريد: طلب الاستعادة يُسجَّل، والإدارة تولّد
// رمزًا من /api/admin وتوصله للعميل واتساب (قيد موثق في BUILD-DECISION.md).
import crypto from 'node:crypto';
import {
  getConfig, sendJson, notConfigured, readBody, neonDb, ensureSchema, queryRows,
  hashPassword, verifyPassword, makeSessionToken, sessionCookie, clearSessionCookie,
  sessionUserId, getMembership, usageToday, todayKey, publicUser, DAILY_LIMITS,
} from './_lib.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function accountPayload(db, user) {
  const { membership, plan, status } = await getMembership(db, user.id);
  const used = await usageToday(db, 'u' + user.id);
  return {
    user: publicUser(user),
    plan,
    membership_status: status,
    membership_ends_at: membership?.ends_at || null,
    usage_today: used,
    daily_limit: DAILY_LIMITS[plan],
  };
}

export function makeAuthHandler({ config = getConfig, dbFactory = neonDb } = {}) {
  return async (req, res) => {
    const cfg = config();
    if (!cfg.databaseUrl || !cfg.sessionSecret) return notConfigured(res);
    const action = new URL(req.url || '/', 'http://localhost').searchParams.get('action') || '';
    try {
      const db = await dbFactory(cfg.databaseUrl);
      await ensureSchema(db);

      if (action === 'me' && req.method === 'GET') {
        const uid = sessionUserId(req, cfg.sessionSecret);
        if (!uid) return sendJson(res, 200, { authed: false });
        const rows = await queryRows(db, 'SELECT * FROM users WHERE id=$1', [uid]);
        if (!rows.length) return sendJson(res, 200, { authed: false });
        return sendJson(res, 200, { authed: true, ...(await accountPayload(db, rows[0])) });
      }

      if (action === 'logout' && req.method === 'POST') {
        res.setHeader('Set-Cookie', clearSessionCookie);
        return sendJson(res, 200, { ok: true });
      }

      if (req.method !== 'POST') return sendJson(res, 405, { error: 'method_not_allowed' });
      const body = await readBody(req);
      if (!body) return sendJson(res, 400, { error: 'bad_json', message: 'طلب غير صالح.' });

      if (action === 'register') {
        const name = String(body.name || '').trim().slice(0, 100);
        const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
        const password = String(body.password || '');
        const market = body.market === 'sa' ? 'sa' : 'eg';
        if (!name) return sendJson(res, 400, { error: 'validation', message: 'اكتب اسمك.' });
        if (!EMAIL_RE.test(email)) return sendJson(res, 400, { error: 'validation', message: 'بريد إلكتروني غير صالح.' });
        if (password.length < 8) return sendJson(res, 400, { error: 'validation', message: 'كلمة السر 8 حروف على الأقل.' });
        const existing = await queryRows(db, 'SELECT id FROM users WHERE email=$1', [email]);
        if (existing.length) return sendJson(res, 409, { error: 'email_taken', message: 'البريد ده مسجل قبل كده — سجّل دخول.' });
        const rows = await queryRows(db,
          'INSERT INTO users (name, email, password_hash, market) VALUES ($1,$2,$3,$4) RETURNING *',
          [name, email, hashPassword(password), market]);
        const user = rows[0];
        await queryRows(db,
          `INSERT INTO memberships (user_id, plan, status, starts_at, ends_at)
           VALUES ($1,'free','active',now(),NULL)`, [user.id]);
        res.setHeader('Set-Cookie', sessionCookie(req, makeSessionToken(user.id, cfg.sessionSecret)));
        return sendJson(res, 201, { authed: true, ...(await accountPayload(db, user)) });
      }

      if (action === 'login') {
        const email = String(body.email || '').trim().toLowerCase();
        const rows = await queryRows(db, 'SELECT * FROM users WHERE email=$1', [email]);
        const user = rows[0];
        if (!user || !verifyPassword(String(body.password || ''), user.password_hash)) {
          return sendJson(res, 401, { error: 'bad_credentials', message: 'البريد أو كلمة السر غير صحيحة.' });
        }
        res.setHeader('Set-Cookie', sessionCookie(req, makeSessionToken(user.id, cfg.sessionSecret)));
        return sendJson(res, 200, { authed: true, ...(await accountPayload(db, user)) });
      }

      if (action === 'change-password') {
        // تغيير كلمة المرور للمشترك المسجل: جلسته + كلمته الحالية شرط.
        const uid = sessionUserId(req, cfg.sessionSecret);
        if (!uid) return sendJson(res, 401, { error: 'unauthorized', message: 'سجّل دخول أولًا.' });
        const rows = await queryRows(db, 'SELECT * FROM users WHERE id=$1', [uid]);
        const user = rows[0];
        if (!user || !verifyPassword(String(body.current_password || ''), user.password_hash)) {
          return sendJson(res, 401, { error: 'bad_credentials', message: 'كلمة السر الحالية غير صحيحة.' });
        }
        const password = String(body.password || '');
        if (password.length < 8) return sendJson(res, 400, { error: 'validation', message: 'كلمة السر الجديدة 8 حروف على الأقل.' });
        await queryRows(db, 'UPDATE users SET password_hash=$1 WHERE id=$2',
          [hashPassword(password), uid]);
        return sendJson(res, 200, { ok: true, message: 'اتغيرت كلمة السر.' });
      }

      if (action === 'reset-request') {
        // رد عام دائمًا حتى لا نكشف هل البريد مسجل. لا بريد في MVP:
        // الطلب يُسجَّل والإدارة تولّد الرمز وتوصله واتساب.
        const email = String(body.email || '').trim().toLowerCase();
        const rows = await queryRows(db, 'SELECT id FROM users WHERE email=$1', [email]);
        if (rows.length) {
          await queryRows(db, 'INSERT INTO password_resets (user_id) VALUES ($1)', [rows[0].id]);
        }
        return sendJson(res, 200, {
          ok: true,
          message: 'لو البريد مسجل عندنا، هنبعتلك رمز إعادة التعيين على واتساب قريبًا.',
        });
      }

      if (action === 'reset-confirm') {
        const token = String(body.token || '').trim();
        const password = String(body.password || '');
        if (password.length < 8) return sendJson(res, 400, { error: 'validation', message: 'كلمة السر 8 حروف على الأقل.' });
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const rows = await queryRows(db,
          `SELECT * FROM password_resets WHERE token_hash=$1 AND used_at IS NULL
             AND expires_at > now() ORDER BY id DESC LIMIT 1`, [tokenHash]);
        if (!token || !rows.length) {
          return sendJson(res, 400, { error: 'bad_token', message: 'رمز إعادة التعيين غير صالح أو منتهي — اطلب رمزًا جديدًا.' });
        }
        const reset = rows[0];
        await queryRows(db, 'UPDATE users SET password_hash=$1 WHERE id=$2',
          [hashPassword(password), reset.user_id]);
        await queryRows(db, 'UPDATE password_resets SET used_at=now() WHERE id=$1', [reset.id]);
        return sendJson(res, 200, { ok: true, message: 'اتغيرت كلمة السر — سجّل دخول بالجديدة.' });
      }

      return sendJson(res, 400, { error: 'unknown_action', message: 'طلب غير صالح.' });
    } catch (e) {
      console.error('api error auth', e?.message);
      return sendJson(res, 500, { error: 'server_error', message: 'حدث خطأ في الخادم — جرّب تاني.' });
    }
  };
}

export default makeAuthHandler();
