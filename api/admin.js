// AI BOX — /api/admin: إدارة الطلبات والمستخدمين بمفتاح ADMIN_TOKEN.
//   GET  ?resource=orders|users|resets
//   POST {action:'confirm'|'reject', order_id}  تأكيد دفع يدوي يفعّل العضوية شهرًا
//   POST {action:'reset-token', user_id}        توليد رمز إعادة تعيين يُعرض مرة واحدة للإدارة
// المفتاح من البيئة فقط، ولا يُسجَّل ولا يظهر في أي رد.
import crypto from 'node:crypto';
import {
  getConfig, sendJson, notConfigured, readBody, neonDb, ensureSchema, queryRows,
  adminTokenMatches, MEMBERSHIP_DAYS,
} from './_lib.js';

export function makeAdminHandler({ config = getConfig, dbFactory = neonDb } = {}) {
  return async (req, res) => {
    const cfg = config();
    if (!cfg.databaseUrl || !cfg.adminToken) return notConfigured(res);
    if (!adminTokenMatches(req, cfg.adminToken)) {
      return sendJson(res, 401, { error: 'unauthorized', message: 'غير مصرح.' });
    }
    try {
      const db = await dbFactory(cfg.databaseUrl);
      await ensureSchema(db);
      const url = new URL(req.url || '/', 'http://localhost');

      if (req.method === 'GET') {
        const resource = url.searchParams.get('resource') || 'orders';
        if (resource === 'orders') {
          const rows = await queryRows(db,
            `SELECT o.*, u.name AS user_name, u.email AS user_email, u.market AS user_market
             FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.id DESC LIMIT 100`);
          return sendJson(res, 200, { items: rows });
        }
        if (resource === 'users') {
          const rows = await queryRows(db,
            `SELECT u.id, u.name, u.email, u.market, u.created_at,
                    m.plan, m.status AS membership_status, m.ends_at
             FROM users u
             LEFT JOIN memberships m ON m.id = (
               SELECT id FROM memberships WHERE user_id = u.id ORDER BY id DESC LIMIT 1)
             ORDER BY u.id DESC LIMIT 200`);
          return sendJson(res, 200, { items: rows });
        }
        if (resource === 'resets') {
          const rows = await queryRows(db,
            `SELECT r.id, r.user_id, r.created_at, u.name AS user_name, u.email AS user_email
             FROM password_resets r JOIN users u ON u.id = r.user_id
             WHERE r.token_hash IS NULL AND r.used_at IS NULL ORDER BY r.id DESC LIMIT 50`);
          return sendJson(res, 200, { items: rows });
        }
        return sendJson(res, 400, { error: 'unknown_resource' });
      }

      if (req.method === 'POST') {
        const body = await readBody(req);
        if (!body) return sendJson(res, 400, { error: 'bad_json' });

        if (body.action === 'confirm' || body.action === 'reject') {
          const orderId = Number(body.order_id);
          if (!Number.isInteger(orderId)) return sendJson(res, 400, { error: 'validation', message: 'رقم طلب غير صالح.' });
          const orders = await queryRows(db, 'SELECT * FROM orders WHERE id=$1', [orderId]);
          if (!orders.length) return sendJson(res, 404, { error: 'not_found', message: 'الطلب غير موجود.' });
          const order = orders[0];
          if (order.status !== 'pending') {
            return sendJson(res, 409, { error: 'already_decided', message: 'الطلب ده اتحسم قبل كده.', order });
          }
          const newStatus = body.action === 'confirm' ? 'confirmed' : 'rejected';
          const updated = await queryRows(db,
            'UPDATE orders SET status=$1, decided_at=now() WHERE id=$2 RETURNING *',
            [newStatus, orderId]);
          let membership = null;
          if (newStatus === 'confirmed' && order.kind === 'plan') {
            // تفعيل شهر من الآن؛ لو فيه عضوية نشطة سارية تُمدَّد من تاريخ انتهائها.
            const current = await queryRows(db,
              `SELECT * FROM memberships WHERE user_id=$1 AND status='active'
                 AND (ends_at IS NULL OR ends_at > now()) ORDER BY id DESC LIMIT 1`,
              [order.user_id]);
            const base = current.length && current[0].ends_at && current[0].plan !== 'free'
              ? new Date(current[0].ends_at) : new Date();
            const endsAt = new Date(base.getTime() + MEMBERSHIP_DAYS * 24 * 3600 * 1000);
            const rows = await queryRows(db,
              `INSERT INTO memberships (user_id, plan, status, starts_at, ends_at)
               VALUES ($1,$2,'active',now(),$3) RETURNING *`,
              [order.user_id, order.plan, endsAt.toISOString()]);
            membership = rows[0];
          }
          return sendJson(res, 200, { order: updated[0], membership });
        }

        if (body.action === 'reset-token') {
          const userId = Number(body.user_id);
          if (!Number.isInteger(userId)) return sendJson(res, 400, { error: 'validation', message: 'مستخدم غير صالح.' });
          const users = await queryRows(db, 'SELECT id FROM users WHERE id=$1', [userId]);
          if (!users.length) return sendJson(res, 404, { error: 'not_found', message: 'المستخدم غير موجود.' });
          const token = crypto.randomBytes(18).toString('base64url');
          const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
          const expiresAt = new Date(Date.now() + 3600 * 1000).toISOString();
          await queryRows(db,
            'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1,$2,$3)',
            [userId, tokenHash, expiresAt]);
          // الرمز يظهر مرة واحدة هنا للإدارة فقط لتوصيله واتساب؛ المخزن بصمته فقط.
          return sendJson(res, 200, { token, expires_at: expiresAt });
        }

        return sendJson(res, 400, { error: 'unknown_action' });
      }

      return sendJson(res, 405, { error: 'method_not_allowed' });
    } catch (e) {
      console.error('api error admin', e?.message);
      return sendJson(res, 500, { error: 'server_error', message: 'حدث خطأ في الخادم.' });
    }
  };
}

export default makeAdminHandler();
