// AI BOX مصر — /api/generate (Vercel serverless function).
// المساعد التجريبي في صفحة الهبوط. نفس نمط MAZ Creative Hub الآمن:
// المتصفح لا يتصل بـ Google مباشرة ولا يحمل أي مفتاح أبدًا.
//
// - ثلاثة مزوّدين من الخادم فقط بمفاتيح البيئة (لوحة Vercel، لا في الكود
//   ولا السجلات ولا الردود): Gemini وChatGPT (OPENAI_API_KEY، افتراضي
//   gpt-4o-mini — صالح لكن إيقافه 2027-01-14) وClaude (ANTHROPIC_API_KEY،
//   افتراضي claude-haiku-5-5؛ السابق claude-3-5-haiku-20241022 تقاعد
//   2026-02-19 فكان يرجع 404). التجاوز بـOPENAI_MODEL/ANTHROPIC_MODEL.
//   غياب مفتاح الموديل المختار = 503 يسمّي المتغير.
//   أخطاء المزوّد مصنّفة للمستخدم: فوترة/رصيد، موديل غير متاح، تفعيل،
//   ضغط، مؤقت — من code/type/status فقط بلا تسريب نص المزوّد.
//   GET يعيد توفر الموديلات للواجهة بلا أي قيم مفاتيح.
// - POST { message, history?, model? } فقط. حد الرسالة 2000 حرف، والتاريخ
//   الاختياري آخر 8 رسائل كحد أقصى وكل واحدة ≤2000 حرف.
// - النماذج (ديمو، متحقق حيًا 2026-12-08): fast = gemini-3.5-flash-lite
//   وsmart = gemini-3.5-flash يعملان؛ pro (gemini-3.1-pro-preview) حصته
//   صفر على الطبقة المجانية فيُعرض «قريبًا» ولا يدخل قائمة السماح أبدًا.
//   أي model خارج ALLOWED_MODELS = 400. غياب model = fast (توافق خلفي).
//   لا تستخدم نماذج 2.5 ولا أسماء -latest: ترجع 404.
//   المصادقة بترويسة x-goog-api-key. maxOutputTokens مقيد ~600.
// - الحد اليومي العام: زائر 10/IP بذاكرة العملية؛ مسجّل دخول حسب الباقة
//   (free 10، plus 100، pro 300، creator 600 — أرقام اختبارية في _lib.js)
//   والعدّاد في usage_log. كل رسالة (سريع أو ذكي) تُحسب من الحد العام.
// - حد ديمو «الذكي» الإضافي بعدّاد منفصل (subject لاحقته :smart، وللزائر
//   مفتاح IP منفصل بنفس النمط): زائر 3، free ‏5، plus ‏20 يوميًا؛
//   pro/creator الذكي ضمن حد باقتهم بلا سقف إضافي.
//   فشل المزوّد لا يخصم من أي عدّاد.
// - الرد يحمل model المستخدم وmodels بالمتبقي/الحد لكل موديل.
// - السجلات: الحالة والأحجام فقط — لا المفتاح ولا محتوى الرسائل أبدًا.
import {
  getConfig, neonDb, ensureSchema, queryRows, sessionUserId, getMembership,
  usageToday, bumpUsage, DAILY_LIMITS, SMART_DAILY_LIMITS, MODELS,
  ALLOWED_MODELS, PREMIUM_MODELS, EST_COST_PER_MODEL, clientIp,
  modelAvailability,
} from './_lib.js';

const geminiUrl = (providerId) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${providerId}:generateContent`;

const MAX_MESSAGE_CHARS = 2000;
const MAX_HISTORY_ITEMS = 8;
const MAX_OUTPUT_TOKENS = 600;
const UPSTREAM_TIMEOUT_MS = 55000;

const SYSTEM_INSTRUCTION = [
  'أنت «مساعد AI BOX» التجريبي في صفحة هبوط AI BOX مصر.',
  'تساعد بالعربية (مصرية خفيفة مفهومة) المصممين وصناع المحتوى والفريلانسرز وأصحاب الأعمال الصغيرة: أفكار محتوى وتصميم، كتابة، عروض أسعار، تسويق، وتنظيم شغل.',
  'ردودك عملية ومختصرة ومباشرة، بأمثلة جاهزة للتطبيق عند الحاجة، من غير إطالة.',
  'لو سُئلت عن AI BOX أو الباقات أو الاشتراكات، اشرح بصدق: AI BOX عضوية محتوى وقوالب وتدريب ودعم بالعربي، مع مساعد ذكاء اصطناعي داخل المنصة برصيد استخدام يُشترى مقدمًا بالجنيه. هي ليست اشتراك ChatGPT Plus أو Claude Pro، ولا تبيع حسابات مشتركة أو كلمات مرور؛ من يريد اشتراكًا خارجيًا يشتريه بنفسه من مزوّده. الباقات التجريبية: FREE وPLUS 149 وPRO 349 وCREATOR 699 جنيهًا شهريًا، ورصيد الاستخدام منفصل.',
  'أنت نسخة تجريبية بحد يومي محدود من الرسائل؛ لو احتاج المستخدم أكثر، وجّهه بلطف لقائمة الانتظار أو واتساب في الصفحة.',
  'النماذج في الديمو: «السريع» و«الذكي» من Gemini، وChatGPT وClaude — كلها داخل منصة AI BOX برصيد/حدود المنصة وليست اشتراكات خارجية. الموديلات الأقوى لها حد تجريبي يومي أصغر (أوسع مع الباقات الأعلى)، و«الاحترافي» قريبًا وغير متاح بعد — لا تدّعِ أنه شغال ولا أنك موديل آخر غير موديلك الحالي.',
  'لا تخترع أسعارًا أو مواعيد أو وعودًا غير ما سبق. لو لا تعرف، قل ذلك واقترح التواصل عبر واتساب.',
].join('\n');

// عدّاد زائر بذاكرة العملية: مفتاحه IP وتاريخ اليوم (UTC).
// عدّاد «الذكي» المنفصل مفتاحه IP + '#smart' بنفس النمط.
const dailyCounts = new Map();

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function guestUsedToday(key) {
  const entry = dailyCounts.get(key);
  if (!entry || entry.day !== todayKey()) return 0;
  return entry.count;
}

function guestBump(key, delta) {
  const day = todayKey();
  const entry = dailyCounts.get(key);
  if (!entry || entry.day !== day) {
    dailyCounts.set(key, { day, count: Math.max(0, delta) });
  } else {
    entry.count = Math.max(0, entry.count + delta);
  }
  if (dailyCounts.size > 10000) {
    for (const [k, value] of dailyCounts) {
      if (value.day !== day) dailyCounts.delete(k);
    }
  }
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function validateBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'invalid', message: 'طلب غير صالح.' };
  }
  const { message, history, model } = body;
  // قائمة سماح صريحة: fast/smart فقط. الاحترافي (pro) مقفل في الديمو
  // لأنه يحتاج فوترة مدفوعة — لا يُستدعى ولا يُعدّ متاحًا.
  if (model !== undefined && !ALLOWED_MODELS.includes(model)) {
    return {
      ok: false, error: 'model_not_allowed',
      message: model === 'pro'
        ? 'الموديل الاحترافي لسه «قريبًا» ومش متاح في الديمو — جرّب السريع أو الذكي.'
        : 'موديل غير متاح — اختر من الموديلات المعروضة في المساعد.',
    };
  }
  if (typeof message !== 'string' || !message.trim()) {
    return { ok: false, error: 'invalid', message: 'اكتب رسالة الأول.' };
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return { ok: false, error: 'too_long', message: `الرسالة طويلة — الحد الأقصى ${MAX_MESSAGE_CHARS} حرف.` };
  }
  if (history !== undefined) {
    if (!Array.isArray(history) || history.length > MAX_HISTORY_ITEMS) {
      return { ok: false, error: 'invalid', message: 'طلب غير صالح.' };
    }
    for (const item of history) {
      if (!item || typeof item !== 'object') return { ok: false, error: 'invalid', message: 'طلب غير صالح.' };
      if (item.role !== 'user' && item.role !== 'model') return { ok: false, error: 'invalid', message: 'طلب غير صالح.' };
      if (typeof item.text !== 'string' || !item.text.trim() || item.text.length > MAX_MESSAGE_CHARS) {
        return { ok: false, error: 'invalid', message: 'طلب غير صالح.' };
      }
    }
  }
  return { ok: true };
}

function extractText(data) {
  const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
  const parts = candidates[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((p) => typeof p?.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();
}


// نداء مزوّد واحد بنفس الشخصية والتاريخ. المفاتيح في ترويسات المصادقة
// فقط، ولا تظهر في الجسم أو السجلات أو الردود.
async function callProvider({ modelKey, cfg, history, message, doFetch, signal }) {
  const info = modelAvailability(cfg).find((m) => m.id === modelKey);
  const turns = [...(history || []).map((h) => ({
    role: h.role === 'model' ? 'assistant' : 'user', text: h.text,
  })), { role: 'user', text: message }];
  if (info.provider === 'gemini') {
    const upstream = await doFetch(geminiUrl(info.model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.geminiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: turns.map((t) => ({
          role: t.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: t.text }],
        })),
        generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS },
      }),
      signal,
    });
    return { upstream, extract: extractText };
  }
  if (info.provider === 'openai') {
    const upstream = await doFetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.openaiKey}` },
      body: JSON.stringify({
        model: info.model,
        messages: [
          { role: 'system', content: SYSTEM_INSTRUCTION },
          ...turns.map((t) => ({ role: t.role, content: t.text })),
        ],
        max_tokens: MAX_OUTPUT_TOKENS,
      }),
      signal,
    });
    return { upstream, extract: (d) => String(d?.choices?.[0]?.message?.content || '').trim() };
  }
  // anthropic: system حقل علوي، والأدوار تتناوب بادئة بـuser — ادمج المتتالي.
  // Haiku 5.5 تفكيره التكيفي شغال افتراضيًا وتوكنز التفكير تُحسب من
  // max_tokens، فالسقف أعلى حتى لا يرجع الرد فاضيًا بعد التفكير.
  // الجسم نظيف عمدًا: لا temperature/top_p/top_k (قيم غير افتراضية =
  // 400 على Haiku 5.5) ولا thinking/budget_tokens (التفكير اليدوي مرفوض،
  // والتكيفي افتراضي) ولا output_config (حتى يبقى الطلب صالحًا لو ضُبط
  // ANTHROPIC_MODEL على موديل أقدم) ولا prefill مساعد (آخر دور user دائمًا).
  const merged = [];
  for (const t of turns) {
    const last = merged[merged.length - 1];
    if (last && last.role === t.role) last.content += '\n' + t.text;
    else merged.push({ role: t.role, content: t.text });
  }
  while (merged.length && merged[0].role !== 'user') merged.shift();
  const upstream = await doFetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': cfg.anthropicKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: info.model, system: SYSTEM_INSTRUCTION, messages: merged,
      max_tokens: MAX_OUTPUT_TOKENS * 3,
    }),
    signal,
  });
  return {
    upstream,
    extract: (d) => (Array.isArray(d?.content) ? d.content : [])
      .filter((b) => b?.type === 'text').map((b) => b.text || '').join('').trim(),
  };
}

// تصنيف خطأ المزوّد من الحالة وحقول code/type/status، مع فحص داخلي
// محدود لنص message لالتقاط حالة Anthropic المعروفة: نفاد الرصيد يرجع
// 400 invalid_request_error ورسالته «credit balance too low» (وحدود
// إنفاق المنظمة/مساحة العمل ترجع 400 كذلك) — النص نفسه لا يصل للمستخدم
// ولا للسجلات أبدًا (قد يحمل تفاصيل حساب)، والسجل يحمل فقط code/type
// منقّى بصيغة آمنة. الفئات: billing (رصيد/حصة/حد إنفاق المزوّد) /
// model_unavailable / provider_auth / invalid_request (بارامتر غير
// متوافق عندنا) / rate_limited / upstream.
const BILLING_MESSAGE = /credit balance (is )?too low|insufficient (credit|balance|quota)|purchase credits|reached your specified (api|workspace api) usage limits|billing (error|issue|problem)/i;

function classifyUpstream(status, data) {
  const err = data?.error && typeof data.error === 'object' ? data.error : {};
  const tag = [err.code, err.type, err.status]
    .filter((v) => typeof v === 'string').join(' ').toLowerCase();
  const message = typeof err.message === 'string' ? err.message : '';
  if (status === 402 || /insufficient_quota|billing|credit|payment_required|quota_exceeded/.test(tag)
      || BILLING_MESSAGE.test(message)) {
    return 'billing';
  }
  if (status === 404 || /model_not_found|not_found|model.*(retired|deprecated|unavailable)/.test(tag)) {
    return 'model_unavailable';
  }
  if (status === 401 || status === 403 || /authentication|permission|invalid_api_key|api_key_invalid/.test(tag)) {
    return 'provider_auth';
  }
  if (status === 429 || /rate_limit|resource_exhausted|overloaded/.test(tag)) {
    return 'rate_limited';
  }
  if (status === 400 || /invalid_request/.test(tag)) {
    return 'invalid_request';
  }
  return 'upstream';
}

// رمز/نوع خطأ المزوّد للسجل فقط، منقّى: حروف وأرقام و_.- بحد 64 حرفًا،
// وإلا يُحذف — لا نص رسالة ولا تفاصيل حساب في السجل أبدًا.
function sanitizedErrorTag(data) {
  const err = data?.error && typeof data.error === 'object' ? data.error : {};
  const clean = (v) => (typeof v === 'string' && /^[a-z0-9_.-]{1,64}$/i.test(v) ? v : undefined);
  return { provider_error_code: clean(err.code), provider_error_type: clean(err.type) };
}

const UPSTREAM_MESSAGES = {
  billing: (label) => `موديل ${label} واقف دلوقتي عشان رصيد/حصة المزوّد عندنا خلصت — جرّب موديلًا آخر، وهنرجّعه أول ما يتشحن.`,
  model_unavailable: (label) => `موديل ${label} مش متاح عند المزوّد دلوقتي (يمكن اتحدّث أو تقاعد) — جرّب موديلًا آخر وبلّغنا عشان نصلّحه.`,
  provider_auth: (label) => `موديل ${label} مش مفعّل صح من ناحيتنا دلوقتي — جرّب موديلًا آخر وبلّغنا عشان نراجع التفعيل.`,
  invalid_request: (label) => `إعداد موديل ${label} عندنا محتاج مراجعة دلوقتي — جرّب موديلًا آخر وبلّغنا عشان نصلّحه.`,
  rate_limited: () => 'المساعد مضغوط دلوقتي — استنى دقيقة وجرّب تاني.',
  upstream: () => 'حصلت مشكلة مؤقتة عند مزوّد الذكاء الاصطناعي — جرّب تاني بعد شوية.',
};

export function makeGenerateHandler({ config = getConfig, dbFactory = neonDb, fetchImpl = null } = {}) {
  return async (req, res) => {
    const cfg = config();
    if (req.method === 'GET') {
      // توفر الموديلات للواجهة: أسماء وحالة فقط، بلا قيم مفاتيح أبدًا.
      send(res, 200, { models: modelAvailability(cfg) });
      return;
    }
    if (req.method !== 'POST') {
      send(res, 405, { error: 'invalid', message: 'طلب غير صالح.' });
      return;
    }

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { body = null; }
    }
    const validation = validateBody(body);
    if (!validation.ok) {
      send(res, 400, { error: validation.error, message: validation.message });
      return;
    }

    const modelKey = body.model || 'fast';
    const modelInfo = modelAvailability(cfg).find((m) => m.id === modelKey);
    if (!modelInfo.available) {
      console.log(JSON.stringify({ api: 'aibox-generate', status: 'not_configured', model: modelKey }));
      send(res, 503, {
        error: 'not_configured',
        message: `موديل ${modelInfo.label} لسه ما اتفعّلش — اختر موديلًا آخر أو سيب بياناتك في قائمة الانتظار.`,
        env: modelInfo.env,
        model: modelKey,
      });
      return;
    }
    const isSmart = PREMIUM_MODELS.includes(modelKey);

    // تحديد الحد: حساب مسجّل (قاعدة بيانات) أو زائر (IP بذاكرة العملية).
    const ip = clientIp(req);
    let account = null; // { db, userId, plan, limit, used, smartUsed }
    if (cfg.databaseUrl && cfg.sessionSecret) {
      const uid = sessionUserId(req, cfg.sessionSecret);
      if (uid) {
        try {
          const db = await dbFactory(cfg.databaseUrl);
          await ensureSchema(db);
          const users = await queryRows(db, 'SELECT id FROM users WHERE id=$1', [uid]);
          if (users.length) {
            const { plan } = await getMembership(db, uid);
            account = {
              db, userId: uid, plan,
              limit: DAILY_LIMITS[plan],
              used: await usageToday(db, 'u' + uid),
              premiumUsed: Object.fromEntries(await Promise.all(
                PREMIUM_MODELS.map(async (m) => [m, await usageToday(db, 'u' + uid + ':' + m)]))),
            };
          }
        } catch (e) {
          // عطل قاعدة البيانات لا يكسر التجربة: نرجع لحد الزائر ونوثّق.
          console.log(JSON.stringify({ api: 'aibox-generate', status: 'db_fallback', kind: e?.name || 'db' }));
          account = null;
        }
      }
    }

    const plan = account ? account.plan : 'guest';
    const limit = account ? account.limit : DAILY_LIMITS.guest;
    const used = account ? account.used : guestUsedToday(ip);
    // حد ديمو الذكي: null يعني ضمن حد الباقة اليومي بلا سقف إضافي (pro/creator).
    const smartLimit = SMART_DAILY_LIMITS[plan];
    const premiumUsed = account
      ? account.premiumUsed
      : Object.fromEntries(PREMIUM_MODELS.map((m) => [m, guestUsedToday(ip + '#' + m)]));
    const smartUsed = premiumUsed[modelKey] || 0;

    // المتبقي لكل موديل: السريع من الحد العام المشترك، وكل موديل أقوى
    // من الأصغر بين سقفه التجريبي والمتبقي العام (أو العام وحده عند غياب السقف).
    const modelsState = (usedNow, premiumUsedNow) => {
      const state = { fast: { remaining: Math.max(0, limit - usedNow), limit } };
      for (const m of PREMIUM_MODELS) {
        state[m] = {
          remaining: Math.max(0, Math.min(
            smartLimit === null ? limit : smartLimit - (premiumUsedNow[m] || 0),
            limit - usedNow)),
          limit: smartLimit === null ? limit : smartLimit,
        };
      }
      return state;
    };

    if (used >= limit) {
      send(res, 429, {
        error: 'daily_limit',
        message: account
          ? `خلصت حد رسائل باقتك النهاردة (${limit} رسالة). رقّي باقتك أو كلمنا واتساب عشان تكمل.`
          : `خلصت رسائل التجربة النهاردة (${limit} رسائل). انضم لقائمة الانتظار أو كلمنا واتساب عشان تكمل من غير حدود.`,
        model: modelKey,
        remaining: 0,
        limit,
        models: modelsState(used, premiumUsed),
        plan,
      });
      return;
    }
    if (isSmart && smartLimit !== null && smartUsed >= smartLimit) {
      send(res, 429, {
        error: 'smart_daily_limit',
        message: `خلصت رسائل «${MODELS[modelKey].label}» التجريبية النهاردة (${smartLimit} رسائل) — «السريع» لسه متاح، أو رقّي باقتك لحد أوسع.`,
        model: modelKey,
        remaining: 0,
        limit: smartLimit,
        models: modelsState(used, premiumUsed),
        plan,
      });
      return;
    }

    const { message, history } = body;

    // احجز الرسالة من الحد العام (وعدّاد الذكي المنفصل إن كان الموديل ذكيًا)
    // قبل النداء حتى لا تُستغل الأخطاء للتجاوز، وأعدها لو فشل المزوّد
    // حتى لا يخسر المستخدم تجربته بسبب عطل عندنا.
    const costPerMessage = EST_COST_PER_MODEL[modelKey];
    let usedAfter = used + 1;
    const premiumUsedAfter = { ...premiumUsed };
    if (isSmart) premiumUsedAfter[modelKey] = smartUsed + 1;
    if (account) {
      usedAfter = await bumpUsage(account.db, {
        userId: account.userId, subject: 'u' + account.userId, delta: 1, costPerMessage,
      });
      if (isSmart) {
        premiumUsedAfter[modelKey] = await bumpUsage(account.db, {
          userId: account.userId, subject: 'u' + account.userId + ':' + modelKey, delta: 1, costPerMessage: 0,
        });
      }
    } else {
      guestBump(ip, 1);
      if (isSmart) guestBump(ip + '#' + modelKey, 1);
    }
    const refund = async () => {
      if (account) {
        await bumpUsage(account.db, {
          userId: account.userId, subject: 'u' + account.userId, delta: -1, costPerMessage,
        }).catch(() => {});
        if (isSmart) {
          await bumpUsage(account.db, {
            userId: account.userId, subject: 'u' + account.userId + ':' + modelKey, delta: -1, costPerMessage: 0,
          }).catch(() => {});
        }
      } else {
        guestBump(ip, -1);
        if (isSmart) guestBump(ip + '#' + modelKey, -1);
      }
    };

    const doFetch = fetchImpl || fetch;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    let upstream, extract;
    try {
      ({ upstream, extract } = await callProvider({
        modelKey, cfg, history, message, doFetch, signal: controller.signal,
      }));
    } catch (err) {
      clearTimeout(timer);
      await refund();
      console.log(JSON.stringify({ api: 'aibox-generate', status: 'upstream_error', kind: err?.name || 'fetch' }));
      send(res, 502, { error: 'upstream', message: 'حصلت مشكلة مؤقتة عند مزوّد الذكاء الاصطناعي — جرّب تاني بعد شوية.' });
      return;
    }
    clearTimeout(timer);

    if (!upstream.ok) {
      await refund();
      // نقرأ الجسم للتصنيف فقط (code/type/status) — لا يُعاد ولا يُسجَّل.
      let errData = null;
      try { errData = await upstream.json(); } catch { errData = null; }
      const category = classifyUpstream(upstream.status, errData);
      console.log(JSON.stringify({
        api: 'aibox-generate', status: category, http: upstream.status, model: modelKey,
        ...sanitizedErrorTag(errData),
      }));
      const httpOut = category === 'rate_limited' ? 429
        : category === 'upstream' ? 502 : 503;
      const errorCode = {
        billing: 'provider_billing',
        model_unavailable: 'provider_model_unavailable',
        provider_auth: 'provider_auth',
        invalid_request: 'provider_request_error',
        rate_limited: 'rate_limited',
        upstream: 'upstream',
      }[category];
      send(res, httpOut, {
        error: errorCode,
        message: UPSTREAM_MESSAGES[category](modelInfo.label),
        model: modelKey,
      });
      return;
    }

    let data;
    try {
      data = await upstream.json();
    } catch {
      await refund();
      send(res, 502, { error: 'upstream', message: 'حصلت مشكلة مؤقتة — جرّب تاني بعد شوية.' });
      return;
    }
    if (data?.stop_reason === 'refusal') {
      await refund();
      console.log(JSON.stringify({ api: 'aibox-generate', status: 'refusal', model: modelKey }));
      send(res, 502, {
        error: 'refusal',
        message: 'المساعد مقدرش يرد على الطلب ده — جرّب تصيغه بشكل مختلف أو اختر موديلًا آخر.',
        model: modelKey,
      });
      return;
    }
    const text = extract(data);
    if (!text) {
      await refund();
      console.log(JSON.stringify({ api: 'aibox-generate', status: 'empty_upstream' }));
      send(res, 502, { error: 'upstream', message: 'المساعد ما ردش المرة دي — جرّب تصيغ سؤالك بشكل مختلف.' });
      return;
    }

    const models = modelsState(usedAfter, premiumUsedAfter);
    console.log(JSON.stringify({ api: 'aibox-generate', status: 'ok', plan, model: modelKey, msgChars: message.length, outChars: text.length }));
    send(res, 200, {
      text,
      model: modelKey,
      model_label: MODELS[modelKey].label,
      provider: modelInfo.provider,
      provider_model: modelInfo.model,
      // remaining/limit للموديل المستخدم (توافق مع الواجهة القديمة).
      remaining: models[modelKey].remaining,
      limit: models[modelKey].limit,
      models,
      plan,
    });
  };
}

export default makeGenerateHandler();
