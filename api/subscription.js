// AI BOX — GET /api/subscription: ملخص اشتراك المشترك المسجل من جلسته فقط.
// لا يقبل أي معرّف مستخدم من العميل — الهوية من كوكي الجلسة حصرًا،
// فلا يرى أي مشترك بيانات غيره. بلا جلسة = 401.
import {
  getConfig, sendJson, notConfigured, neonDb, ensureSchema, queryRows,
  sessionUserId, getMembership, usageToday, publicUser,
  DAILY_LIMITS, SMART_DAILY_LIMITS, PREMIUM_MODELS, ALLOWED_MODELS, MODELS,
  PLAN_PRICES,
} from './_lib.js';

export function makeSubscriptionHandler({ config = getConfig, dbFactory = neonDb } = {}) {
  return async (req, res) => {
    const cfg = config();
    if (!cfg.databaseUrl || !cfg.sessionSecret) return notConfigured(res);
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'method_not_allowed' });
    try {
      const db = await dbFactory(cfg.databaseUrl);
      await ensureSchema(db);
      const uid = sessionUserId(req, cfg.sessionSecret);
      if (!uid) return sendJson(res, 401, { error: 'unauthorized', message: 'سجّل دخول أولًا.' });
      const users = await queryRows(db, 'SELECT * FROM users WHERE id=$1', [uid]);
      if (!users.length) return sendJson(res, 401, { error: 'unauthorized', message: 'سجّل دخول أولًا.' });
      const user = users[0];

      const { membership, plan, status } = await getMembership(db, uid);
      const endsAt = membership?.ends_at ? new Date(membership.ends_at) : null;
      // أيام متبقية: null للباقة المجانية بلا انتهاء، و0 للمنتهية.
      const daysRemaining = !endsAt ? null
        : Math.max(0, Math.ceil((endsAt - Date.now()) / 86400000));

      const dailyLimit = DAILY_LIMITS[plan];
      const usedToday = await usageToday(db, 'u' + uid);
      const smartLimit = SMART_DAILY_LIMITS[plan];
      // نفس حساب generate.js: السريع من الحد العام، وكل موديل أقوى من
      // الأصغر بين سقفه التجريبي والمتبقي العام.
      const models = [];
      for (const id of ALLOWED_MODELS) {
        if (id === 'fast') {
          models.push({
            id, label: MODELS[id].label, limit: dailyLimit,
            used: usedToday, remaining: Math.max(0, dailyLimit - usedToday),
          });
        } else {
          const used = await usageToday(db, 'u' + uid + ':' + id);
          const limit = smartLimit === null ? dailyLimit : smartLimit;
          models.push({
            id, label: MODELS[id].label, limit, used,
            remaining: Math.max(0, Math.min(
              smartLimit === null ? dailyLimit : smartLimit - used,
              dailyLimit - usedToday)),
          });
        }
      }

      const orders = await queryRows(db,
        `SELECT id, kind, plan, credit_amount, amount, currency, status, created_at, decided_at
         FROM orders WHERE user_id=$1 ORDER BY id DESC LIMIT 50`, [uid]);
      const market = PLAN_PRICES[user.market] ? user.market : 'eg';

      return sendJson(res, 200, {
        user: publicUser(user),
        plan,
        membership: {
          plan: membership?.plan || 'free',
          status,
          starts_at: membership?.starts_at || null,
          ends_at: membership?.ends_at || null,
          days_remaining: daysRemaining,
        },
        usage: {
          daily_limit: dailyLimit,
          used_today: usedToday,
          remaining_today: Math.max(0, dailyLimit - usedToday),
          models,
        },
        orders,
        pending_orders: orders.filter((o) => o.status === 'pending').length,
        pricing: { market, ...PLAN_PRICES[market] },
      });
    } catch (e) {
      console.error('api error subscription', e?.message);
      return sendJson(res, 500, { error: 'server_error', message: 'حدث خطأ في الخادم — جرّب تاني.' });
    }
  };
}

export default makeSubscriptionHandler();
