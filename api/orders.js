// AI BOX — /api/orders: طلبات شراء باقة/رصيد بدفع يدوي (لا دفع إلكتروني بعد).
// السعر يُحسب على الخادم من سوق المستخدم — العميل لا يحدد المبلغ أبدًا.
// إنشاء الطلب لا يفعّل شيئًا؛ التفعيل بعد تأكيد الإدارة للدفع اليدوي في /api/admin.
import {
  getConfig, sendJson, notConfigured, readBody, neonDb, ensureSchema, queryRows,
  sessionUserId, PLAN_PRICES, PLANS,
} from './_lib.js';

export function makeOrdersHandler({ config = getConfig, dbFactory = neonDb } = {}) {
  return async (req, res) => {
    const cfg = config();
    if (!cfg.databaseUrl || !cfg.sessionSecret) return notConfigured(res);
    try {
      const db = await dbFactory(cfg.databaseUrl);
      await ensureSchema(db);
      const uid = sessionUserId(req, cfg.sessionSecret);
      if (!uid) return sendJson(res, 401, { error: 'unauthorized', message: 'سجّل دخول أولًا.' });
      const users = await queryRows(db, 'SELECT * FROM users WHERE id=$1', [uid]);
      if (!users.length) return sendJson(res, 401, { error: 'unauthorized', message: 'سجّل دخول أولًا.' });
      const user = users[0];

      if (req.method === 'GET') {
        const rows = await queryRows(db,
          'SELECT * FROM orders WHERE user_id=$1 ORDER BY id DESC LIMIT 50', [uid]);
        return sendJson(res, 200, { items: rows });
      }

      if (req.method === 'POST') {
        const body = await readBody(req);
        if (!body) return sendJson(res, 400, { error: 'bad_json', message: 'طلب غير صالح.' });
        const market = PLAN_PRICES[user.market] ? user.market : 'eg';
        const pricing = PLAN_PRICES[market];
        let kind, plan = null, creditAmount = null, amount;
        if (body.kind === 'credit') {
          const idx = Number(body.credit_idx);
          if (!Number.isInteger(idx) || idx < 0 || idx >= pricing.credits.length) {
            return sendJson(res, 400, { error: 'validation', message: 'باقة رصيد غير صالحة.' });
          }
          kind = 'credit';
          creditAmount = pricing.credits[idx];
          amount = creditAmount;
        } else {
          plan = String(body.plan || '').toLowerCase();
          if (!PLANS.includes(plan) || plan === 'free') {
            return sendJson(res, 400, { error: 'validation', message: 'اختر باقة مدفوعة صالحة.' });
          }
          kind = 'plan';
          amount = pricing.plans[plan];
        }
        const rows = await queryRows(db,
          `INSERT INTO orders (user_id, kind, plan, credit_amount, amount, currency, method, status)
           VALUES ($1,$2,$3,$4,$5,$6,'manual','pending') RETURNING *`,
          [uid, kind, plan, creditAmount, amount, pricing.currency]);
        return sendJson(res, 201, {
          order: rows[0],
          message: 'اتسجل طلبك. كمّل الدفع اليدوي على واتساب برقم الطلب، والتفعيل بعد تأكيد الدفع.',
        });
      }

      return sendJson(res, 405, { error: 'method_not_allowed' });
    } catch (e) {
      console.error('api error orders', e?.message);
      return sendJson(res, 500, { error: 'server_error', message: 'حدث خطأ في الخادم — جرّب تاني.' });
    }
  };
}

export default makeOrdersHandler();
