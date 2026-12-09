// AI BOX — مكتبة مشتركة: إعداد، قاعدة بيانات، مصادقة، عضويات، استخدام.
// لا أسرار في الكود: DATABASE_URL وSESSION_SECRET وADMIN_TOKEN ومفاتيح
// المزوّدين (GEMINI_API_KEY وOPENAI_API_KEY وANTHROPIC_API_KEY) من بيئة
// Vercel فقط. نفس نمط منصة futurerise (~/workspace/team/platform/api/_lib.js).
import crypto from 'node:crypto';

// ---------- ثوابت المنتج (أسعار وحدود اختبارية — تحتاج اعتماد محمود وحساب تكلفة) ----------
export const PLANS = ['free', 'plus', 'pro', 'creator'];
export const PLAN_PRICES = {
  eg: { currency: 'EGP', plans: { free: 0, plus: 149, pro: 349, creator: 699 }, credits: [50, 100, 250] },
  sa: { currency: 'SAR', plans: { free: 0, plus: 49, pro: 99, creator: 199 }, credits: [19, 39, 99] },
};
// حدود رسائل المساعد اليومية حسب الباقة — أرقام اختبارية قابلة للتعديل بعد حساب التكلفة الفعلية.
export const DAILY_LIMITS = { guest: 10, free: 10, plus: 100, pro: 300, creator: 600 };
// نماذج المساعد (ديمو). المتحقق حيًا على مفتاح محمود 2026-12-08:
// gemini-3.5-flash-lite يعمل، gemini-3.5-flash يعمل،
// gemini-3.1-pro-preview حصته صفر على الطبقة المجانية (يحتاج فوترة مدفوعة)
// فهو معروض «قريبًا» ومقفل — لا يدخل قائمة السماح ولا يُستدعى أبدًا.
export const MODELS = {
  fast: { provider: 'gemini', providerId: 'gemini-3.5-flash-lite', label: 'السريع', env: 'GEMINI_API_KEY', available: true },
  smart: { provider: 'gemini', providerId: 'gemini-3.5-flash', label: 'الذكي', env: 'GEMINI_API_KEY', available: true },
  // ChatGPT وClaude (2026-12-09 بطلب محمود): موديلات اقتصادية افتراضية
  // قابلة للضبط من البيئة بلا تعديل كود. التوفر الفعلي = وجود المفتاح.
  // Claude: الافتراضي السابق claude-3-5-haiku-20241022 تقاعد 2026-02-19
  // (طلباته ترجع 404 not_found_error — سبب خطأ محمود الحي 2026-12-09)،
  // فالافتراضي الآن أحدث Haiku نشط claude-haiku-5-5 (وثائق Anthropic،
  // تحقق 2026-12-09). ChatGPT: gpt-4o-mini ما زال صالحًا لكنه Deprecated
  // وإيقافه 2027-01-14 والبديل الرسمي gpt-6-luna — يُرحَّل قبلها (موديل
  // استدلالي: يحتاج مراجعة بارامترات، لا تبديل أعمى).
  chatgpt: { provider: 'openai', providerId: 'gpt-4o-mini', label: 'ChatGPT', env: 'OPENAI_API_KEY', available: true },
  claude: { provider: 'anthropic', providerId: 'claude-haiku-5-5', label: 'Claude', env: 'ANTHROPIC_API_KEY', available: true },
  pro: { provider: 'gemini', providerId: 'gemini-3.1-pro-preview', label: 'الاحترافي', env: 'GEMINI_API_KEY', available: false },
};
// قائمة سماح صريحة بالموديلات الشغالة فقط — أي موديل آخر يُرفض 400.
export const ALLOWED_MODELS = ['fast', 'smart', 'chatgpt', 'claude'];
// حد ديمو إضافي فوق حد الباقة العام للموديلات الأقوى/المدفوعة (الذكي
// وChatGPT وClaude — أرقام اختبارية بنفس منطق عدّاد الذكي): زائر 3،
// free ‏5، plus ‏20. pro/creator بلا سقف إضافي — ضمن حد باقتهم اليومي.
export const SMART_DAILY_LIMITS = { guest: 3, free: 5, plus: 20, pro: null, creator: null };
export const PREMIUM_MODELS = ['smart', 'chatgpt', 'claude'];
// توفر كل موديل وموديله الفعلي من الإعداد — بلا أي قيم مفاتيح أبدًا.
export function modelAvailability(cfg) {
  const keys = { gemini: cfg.geminiKey, openai: cfg.openaiKey, anthropic: cfg.anthropicKey };
  const overrides = { chatgpt: cfg.openaiModel, claude: cfg.anthropicModel };
  return ALLOWED_MODELS.map((id) => ({
    id,
    label: MODELS[id].label,
    provider: MODELS[id].provider,
    model: overrides[id] || MODELS[id].providerId,
    env: MODELS[id].env,
    available: Boolean(keys[MODELS[id].provider]),
  }));
}
// تقدير تكلفة تقريبي لكل رسالة (دولار) لسجل usage_log فقط — رقم مؤقت للمعايرة
// بعد قياس استهلاك Gemini الفعلي، وليس سعرًا معلنًا للعميل.
export const EST_COST_PER_MESSAGE = 0.001;
export const EST_COST_PER_MODEL = { fast: 0.001, smart: 0.004, chatgpt: 0.002, claude: 0.002 };
export const MEMBERSHIP_DAYS = 30;

export function getConfig(env = process.env) {
  return {
    databaseUrl: env.DATABASE_URL || '',
    sessionSecret: env.SESSION_SECRET || '',
    adminToken: env.ADMIN_TOKEN || '',
    geminiKey: env.GEMINI_API_KEY || '',
    openaiKey: env.OPENAI_API_KEY || '',
    openaiModel: env.OPENAI_MODEL || '',
    anthropicKey: env.ANTHROPIC_API_KEY || '',
    anthropicModel: env.ANTHROPIC_MODEL || '',
  };
}

export function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export function notConfigured(res) {
  sendJson(res, 503, {
    error: 'not_configured',
    message: 'الحسابات لسه ما اتفعّلتش — كلمنا واتساب وهنساعدك.',
  });
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return {};
  try { return JSON.parse(text); } catch { return null; }
}

// ---------- قاعدة البيانات ----------
// sql.query في @neondatabase/serverless ترجع مصفوفة الصفوف مباشرة
// (fullResults=false افتراضيًا)، بينما pg/pg-mem يرجعان { rows }.
// التطبيع في مكان واحد حتى لا يهتم أي موضع استدعاء بشكل الدرايفر.
export function normalizeRows(result) {
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  return [];
}

export async function queryRows(db, text, params) {
  return normalizeRows(await db.query(text, params));
}

export async function neonDb(databaseUrl) {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(databaseUrl);
  return { query: (text, params) => sql.query(text, params) };
}

let schemaReady = null;
export function ensureSchema(db) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await queryRows(db, `CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL, market TEXT NOT NULL DEFAULT 'eg',
        created_at TIMESTAMPTZ DEFAULT now())`);
      await queryRows(db, `CREATE TABLE IF NOT EXISTS memberships (
        id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
        plan TEXT NOT NULL DEFAULT 'free', status TEXT NOT NULL DEFAULT 'active',
        starts_at TIMESTAMPTZ DEFAULT now(), ends_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT now())`);
      await queryRows(db, `CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
        kind TEXT NOT NULL DEFAULT 'plan', plan TEXT, credit_amount INT,
        amount INT NOT NULL, currency TEXT NOT NULL, method TEXT NOT NULL DEFAULT 'manual',
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT now(), decided_at TIMESTAMPTZ)`);
      await queryRows(db, `CREATE TABLE IF NOT EXISTS usage_log (
        id SERIAL PRIMARY KEY, user_id INT, subject TEXT NOT NULL,
        day DATE NOT NULL, messages INT NOT NULL DEFAULT 0,
        est_cost NUMERIC NOT NULL DEFAULT 0,
        UNIQUE (subject, day))`);
      await queryRows(db, `CREATE TABLE IF NOT EXISTS password_resets (
        id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES users(id),
        token_hash TEXT, expires_at TIMESTAMPTZ, used_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT now())`);
    })().catch((e) => { schemaReady = null; throw e; });
  }
  return schemaReady;
}
// للاختبارات: تصفير وعد المخطط عند تبديل قاعدة البيانات الوهمية.
export function resetSchemaCache() { schemaReady = null; }

// ---------- كلمات السر: scrypt من Node crypto، بلا تبعيات ----------
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64);
  return `scrypt:${salt.toString('base64url')}:${hash.toString('base64url')}`;
}

export function verifyPassword(password, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const salt = Buffer.from(parts[1], 'base64url');
  const expected = Buffer.from(parts[2], 'base64url');
  if (!salt.length || !expected.length) return false;
  const given = crypto.scryptSync(String(password), salt, expected.length);
  return crypto.timingSafeEqual(given, expected);
}

// ---------- جلسة: كوكي httpOnly موقعة HMAC بـ SESSION_SECRET ----------
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const SESSION_DAYS = 30;

function signingKey(secret) {
  return crypto.createHash('sha256').update('ai-box-session:' + secret).digest();
}

export function makeSessionToken(userId, secret, now = Date.now()) {
  const payload = b64u(JSON.stringify({ uid: userId, exp: now + SESSION_DAYS * 24 * 3600 * 1000 }));
  const sig = crypto.createHmac('sha256', signingKey(secret)).update(payload).digest();
  return payload + '.' + b64u(sig);
}

export function verifySessionToken(token, secret, now = Date.now()) {
  if (!token || !secret) return null;
  const [payload, sig] = String(token).split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', signingKey(secret)).update(payload).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data.exp !== 'number' || data.exp <= now) return null;
    return Number.isInteger(data.uid) ? data.uid : null;
  } catch { return null; }
}

export function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers?.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function sessionCookie(req, token) {
  const proto = req.headers?.['x-forwarded-proto'] || '';
  const secure = proto === 'https' ? '; Secure' : '';
  return `aibox_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 24 * 3600}${secure}`;
}
export const clearSessionCookie = 'aibox_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0';

export function sessionUserId(req, secret) {
  return verifySessionToken(parseCookies(req).aibox_session, secret);
}

// مفتاح إدارة: Authorization: Bearer <ADMIN_TOKEN> — لا يسجّل دخولًا ولا يصدر كوكي.
export function adminTokenMatches(req, adminToken) {
  if (!adminToken) return false;
  const m = /^Bearer\s+(.+)$/i.exec(String(req.headers?.authorization || '').trim());
  if (!m) return false;
  const a = crypto.createHash('sha256').update(m[1].trim()).digest();
  const b = crypto.createHash('sha256').update(String(adminToken)).digest();
  return crypto.timingSafeEqual(a, b);
}

// ---------- عضوية واستخدام ----------
export function todayKey(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

// أحدث عضوية للمستخدم، وباقته الفعلية: منتهية/موقوفة/ملغاة = free.
export async function getMembership(db, userId, now = new Date()) {
  const rows = await queryRows(db,
    'SELECT * FROM memberships WHERE user_id=$1 ORDER BY id DESC LIMIT 1', [userId]);
  const m = rows[0] || null;
  let effectivePlan = 'free';
  let status = m ? m.status : 'active';
  if (m && m.status === 'active') {
    if (m.ends_at && new Date(m.ends_at) <= now) status = 'expired';
    else effectivePlan = PLANS.includes(m.plan) ? m.plan : 'free';
  }
  return { membership: m, plan: effectivePlan, status };
}

export async function usageToday(db, subject, day = todayKey()) {
  const rows = await queryRows(db,
    'SELECT messages FROM usage_log WHERE subject=$1 AND day=$2', [subject, day]);
  return rows[0] ? Number(rows[0].messages) : 0;
}

// زيادة/إنقاص عدّاد اليوم مع تسجيل التكلفة التقديرية. يرجع العدد بعد التعديل.
// costPerMessage يسمح بتقدير مختلف لكل موديل (السريع/الذكي).
export async function bumpUsage(db, { userId = null, subject, delta, day = todayKey(), costPerMessage = EST_COST_PER_MESSAGE }) {
  const costDelta = delta > 0 ? costPerMessage : -costPerMessage;
  const updated = await queryRows(db,
    `UPDATE usage_log SET messages = GREATEST(0, messages + $3),
       est_cost = GREATEST(0, est_cost + $4)
     WHERE subject=$1 AND day=$2 RETURNING messages`,
    [subject, day, delta, costDelta]);
  if (updated.length) return Number(updated[0].messages);
  if (delta <= 0) return 0;
  try {
    const inserted = await queryRows(db,
      `INSERT INTO usage_log (user_id, subject, day, messages, est_cost)
       VALUES ($1,$2,$3,$4,$5) RETURNING messages`,
      [userId, subject, day, delta, costPerMessage * delta]);
    return Number(inserted[0].messages);
  } catch {
    // سباق إدراج متزامن: الصف صار موجودًا، حدّثه.
    const retry = await queryRows(db,
      `UPDATE usage_log SET messages = messages + $3, est_cost = est_cost + $4
       WHERE subject=$1 AND day=$2 RETURNING messages`,
      [subject, day, delta, costDelta]);
    return retry.length ? Number(retry[0].messages) : 0;
  }
}

export function publicUser(row) {
  if (!row) return null;
  return { id: row.id, name: row.name, email: row.email, market: row.market, created_at: row.created_at };
}

export function clientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}
