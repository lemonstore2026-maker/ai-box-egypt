/* AI BOX tools — category module: util. Lazy-loaded by tools.js core on first use.
   Classic script; registers into AIBOX_TOOL_MODULES. No network, no AI, no signup.
   User input is only ever written with textContent — never innerHTML. */
(function (root, factory) {
  var api = factory(root && root.AIBOX_HELPERS);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.AIBOX_TOOL_MODULES = root.AIBOX_TOOL_MODULES || {};
    root.AIBOX_TOOL_MODULES['util'] = api;
  }
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var err = H.err, needText = H.needText, num = H.num, fmt = H.fmt, graphemes = H.graphemes;
  var F = H.F, SEL = H.SEL, OPT = H.OPT;
  var slugify = H.slugify, htmlEntitiesEncode = H.htmlEntitiesEncode, htmlEntitiesDecode = H.htmlEntitiesDecode;
  var parseCsv = H.parseCsv, csvCell = H.csvCell, jsonParseFriendly = H.jsonParseFriendly;
  var secureRandomInt = H.secureRandomInt, capText = H.capText;

  /* ---- utility ---- */
  function secureRandomInt(max) {
    var limit = Math.floor(4294967296 / max) * max;
    var buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
  }
  function passwordGenerate(opts) {
    opts = opts || {};
    var length = Math.round(num(opts.length == null ? 16 : opts.length, 'الطول'));
    var count = Math.round(num(opts.count == null ? 5 : opts.count, 'العدد'));
    if (length < 4 || length > 128) err('طول كلمة السر لازم يكون بين 4 و128.');
    if (count < 1 || count > 50) err('العدد لازم يكون بين 1 و50.');
    var sets = [];
    if (opts.lower) sets.push('abcdefghijkmnpqrstuvwxyz');
    if (opts.upper) sets.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
    if (opts.digits) sets.push('23456789');
    if (opts.symbols) sets.push('!@#$%^&*()-_=+[]{}<>?');
    if (!sets.length) err('اختر نوع حروف واحد على الأقل.');
    if (length < sets.length) err('الطول أقصر من عدد أنواع الحروف المختارة.');
    var pool = sets.join('');
    var passwords = [];
    for (var n = 0; n < count; n++) {
      var chars = sets.map(function (set) { return set[secureRandomInt(set.length)]; });
      while (chars.length < length) chars.push(pool[secureRandomInt(pool.length)]);
      for (var i = chars.length - 1; i > 0; i--) {
        var j = secureRandomInt(i + 1), tmp = chars[i]; chars[i] = chars[j]; chars[j] = tmp;
      }
      passwords.push(chars.join(''));
    }
    return { passwords: passwords, entropy: Math.round(length * Math.log2(pool.length)), poolSize: pool.length };
  }
  function uuidGenerate(count, uppercase, hyphens) {
    var c = Math.round(num(count == null ? 5 : count, 'العدد'));
    if (c < 1 || c > 100) err('العدد لازم يكون بين 1 و100.');
    var out = [];
    for (var i = 0; i < c; i++) {
      var id;
      if (crypto.randomUUID) id = crypto.randomUUID();
      else {
        var b = new Uint8Array(16); crypto.getRandomValues(b);
        b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
        var hex = Array.from(b, function (x) { return x.toString(16).padStart(2, '0'); }).join('');
        id = hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
      }
      if (!hyphens) id = id.replace(/-/g, '');
      if (uppercase) id = id.toUpperCase();
      out.push(id);
    }
    return out;
  }
  function timestampToDate(value, unit) {
    var v = num(value, 'الطابع الزمني');
    var ms = unit === 'ms' ? v : unit === 's' ? v * 1000 : (Math.abs(v) > 1e11 ? v : v * 1000);
    var d = new Date(ms);
    if (isNaN(d.getTime())) err('الطابع الزمني ده خارج النطاق المفهوم.');
    return d;
  }
  function dateToTimestamp(iso) {
    var s = needText(iso, 'التاريخ والوقت');
    var d = new Date(s);
    if (isNaN(d.getTime())) err('التاريخ غير صالح.');
    return { seconds: Math.floor(d.getTime() / 1000), milliseconds: d.getTime(), iso: d.toISOString() };
  }
  var UNITS = {
    length: { base: 'm', units: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 } },
    weight: { base: 'kg', units: { g: 0.001, kg: 1, t: 1000, lb: 0.45359237, oz: 0.028349523125 } },
    data: { base: 'B', units: { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 } }
  };
  function unitConvert(category, value, from, to) {
    var v = num(value, 'القيمة');
    if (category === 'temperature') {
      var c = from === 'c' ? v : from === 'f' ? (v - 32) * 5 / 9 : v - 273.15;
      return to === 'c' ? c : to === 'f' ? c * 9 / 5 + 32 : c + 273.15;
    }
    var table = UNITS[category];
    if (!table || table.units[from] == null || table.units[to] == null) err('اختر وحدات صحيحة من نفس الفئة.');
    return v * table.units[from] / table.units[to];
  }
  function percentageCalc(mode, a, b) {
    var x = num(a, 'القيمة الأولى'), y = num(b, 'القيمة الثانية');
    if (mode === 'of') return { result: x / 100 * y, label: fmt(x) + '% من ' + fmt(y) + ' = ' + fmt(x / 100 * y) };
    if (mode === 'what') {
      if (y === 0) err('مينفعش نقسم على صفر.');
      return { result: x / y * 100, label: fmt(x) + ' تساوي ' + fmt(x / y * 100) + '% من ' + fmt(y) };
    }
    if (mode === 'change') {
      if (x === 0) err('القيمة الأصلية مينفعش تكون صفر لحساب نسبة التغير.');
      var diff = y - x, pct = diff / Math.abs(x) * 100;
      return { result: pct, label: (diff >= 0 ? 'زيادة' : 'نقصان') + ' قدره ' + fmt(Math.abs(diff)) + ' (' + fmt(Math.abs(pct)) + '%) — من ' + fmt(x) + ' إلى ' + fmt(y) };
    }
    err('اختر نوع الحساب.');
  }
  function ageCalc(birthIso, today) {
    var birth = new Date(needText(birthIso, 'تاريخ الميلاد') + 'T00:00:00');
    var now = today ? new Date(today) : new Date();
    now = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (isNaN(birth.getTime())) err('تاريخ الميلاد غير صالح.');
    if (birth > now) err('تاريخ الميلاد في المستقبل — راجعه.');
    var years = now.getFullYear() - birth.getFullYear();
    var months = now.getMonth() - birth.getMonth();
    var days = now.getDate() - birth.getDate();
    if (days < 0) {
      months--;
      days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    }
    if (months < 0) { years--; months += 12; }
    var next = new Date(now.getFullYear(), birth.getMonth(), birth.getDate());
    if (next <= now) next = new Date(now.getFullYear() + 1, birth.getMonth(), birth.getDate());
    return {
      years: years, months: months, days: days,
      totalDays: Math.round((now - birth) / 86400000),
      nextBirthday: next,
      daysToBirthday: Math.round((next - now) / 86400000)
    };
  }
  function dateDiff(startIso, endIso) {
    var a = new Date(needText(startIso, 'تاريخ البداية') + 'T00:00:00');
    var b = new Date(needText(endIso, 'تاريخ النهاية') + 'T00:00:00');
    if (isNaN(a.getTime()) || isNaN(b.getTime())) err('راجع التواريخ.');
    var days = Math.round(Math.abs(b - a) / 86400000);
    return { days: days, weeks: days / 7, monthsApprox: days / 30.4375, yearsApprox: days / 365.25, direction: b >= a ? 'forward' : 'backward' };
  }

/* ---- utility batch 2: bmi / aspect / random / timezone / hijri / money / cooking / paper / bases / roman / primes / quadratic ---- */
function utilPad2(n) { return (n < 10 ? '0' : '') + n; }
function utilIsInt(n) { return isFinite(n) && Math.floor(n) === n; }
function utilFmtNum(n) {
  if (!isFinite(n)) return String(n);
  if (Math.abs(n) < 0.0000005) n = 0;
  return fmt(n, 6);
}
function utilGcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { var t = a % b; a = b; b = t; }
  return a;
}
function utilCheckRange(n, min, max, what) {
  if (!isFinite(n) || n < min || n > max) {
    err('خانة «' + what + '» لازم تكون بين ' + fmt(min, 6) + ' و' + fmt(max, 6) + '.');
  }
  return n;
}

/* ---- BMI ---- */
function bmiCalc(weightKg, heightCm) {
  var w = num(weightKg, 'الوزن بالكيلوجرام');
  var h = num(heightCm, 'الطول بالسنتيمتر');
  if (h > 0 && h <= 3) err('الطول هنا بالسنتيمتر — يعني 170 مش 1.70.');
  utilCheckRange(w, 1, 1000, 'الوزن بالكيلوجرام');
  utilCheckRange(h, 30, 300, 'الطول بالسنتيمتر');
  var hm = h / 100;
  var bmi = w / (hm * hm);
  var category;
  if (bmi < 18.5) category = 'نقص في الوزن';
  else if (bmi < 25) category = 'وزن صحي';
  else if (bmi < 30) category = 'زيادة في الوزن';
  else if (bmi < 35) category = 'سمنة من الدرجة الأولى';
  else if (bmi < 40) category = 'سمنة من الدرجة الثانية';
  else category = 'سمنة من الدرجة الثالثة';
  return {
    bmi: bmi, category: category, weightKg: w, heightCm: h,
    healthyMinKg: 18.5 * hm * hm, healthyMaxKg: 24.9 * hm * hm
  };
}

/* ---- aspect ratio ---- */
function aspectRatioCalc(width, height, targetWidth, targetHeight) {
  var w = num(width, 'العرض الأصلي');
  var h = num(height, 'الارتفاع الأصلي');
  utilCheckRange(w, 0.000001, 1000000000, 'العرض الأصلي');
  utilCheckRange(h, 0.000001, 1000000000, 'الارتفاع الأصلي');
  var hasTw = !(targetWidth == null || String(targetWidth).trim() === '');
  var hasTh = !(targetHeight == null || String(targetHeight).trim() === '');
  if (hasTw && hasTh) err('اكتب العرض المستهدف أو الارتفاع المستهدف — واحد بس، والتاني هيتحسب.');
  var simplifiedW, simplifiedH, ratioText;
  if (utilIsInt(w) && utilIsInt(h)) {
    var g = utilGcd(w, h);
    simplifiedW = w / g; simplifiedH = h / g;
    ratioText = fmt(simplifiedW, 0) + ' : ' + fmt(simplifiedH, 0);
  } else {
    simplifiedW = w / h; simplifiedH = 1;
    ratioText = fmt(simplifiedW, 4) + ' : 1';
  }
  var scaled = null;
  if (hasTw) {
    var tw = num(targetWidth, 'العرض المستهدف');
    utilCheckRange(tw, 0.000001, 1000000000, 'العرض المستهدف');
    scaled = { width: tw, height: tw * h / w };
  } else if (hasTh) {
    var th = num(targetHeight, 'الارتفاع المستهدف');
    utilCheckRange(th, 0.000001, 1000000000, 'الارتفاع المستهدف');
    scaled = { width: th * w / h, height: th };
  }
  return {
    width: w, height: h, ratio: w / h, ratioText: ratioText,
    simplifiedW: simplifiedW, simplifiedH: simplifiedH,
    orientation: w > h ? 'أفقي (Landscape)' : w < h ? 'رأسي (Portrait)' : 'مربع (Square)',
    scaled: scaled
  };
}

/* ---- random picker / numbers (crypto via secureRandomInt) ---- */
function randomPickWinner(text) {
  var s = needText(text, 'قائمة الأسماء');
  if (s.length > 100000) err('القائمة طويلة زيادة — الحد الأقصى 100,000 حرف.');
  var names = s.split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l !== ''; });
  if (!names.length) err('اكتب اسم واحد على الأقل، كل اسم في سطر.');
  if (names.length > 10000) err('عدد الأسماء كبير زيادة — الحد الأقصى 10,000 اسم.');
  var idx = secureRandomInt(names.length);
  return { winner: names[idx], index: idx, count: names.length };
}
function randomNumbers(count, min, max, unique) {
  var c = num(count, 'عدد الأرقام');
  var lo = num(min, 'أصغر رقم');
  var hi = num(max, 'أكبر رقم');
  if (!utilIsInt(c) || c < 1 || c > 1000) err('عدد الأرقام لازم يكون عددًا صحيحًا بين 1 و1,000.');
  if (!utilIsInt(lo) || !utilIsInt(hi)) err('أصغر وأكبر رقم لازم يكونوا أعدادًا صحيحة.');
  if (lo > hi) err('أصغر رقم لازم يكون أصغر من أو يساوي أكبر رقم.');
  var range = hi - lo + 1;
  if (range > 1000000000) err('النطاق واسع زيادة — الفرق بين أصغر وأكبر رقم بحد أقصى مليار.');
  if (unique && c > range) err('مش ممكن نطلع ' + c + ' رقم مختلف من نطاق فيه ' + fmt(range, 0) + ' رقم بس — وسّع النطاق أو قلّل العدد.');
  var out = [], i, j, tmp;
  if (unique && range <= 100000) {
    var pool = [];
    for (i = 0; i < range; i++) pool.push(lo + i);
    for (i = pool.length - 1; i > 0; i--) {
      j = secureRandomInt(i + 1); tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    out = pool.slice(0, c);
  } else if (unique) {
    var seen = {}, guard = 0;
    while (out.length < c) {
      if (++guard > 100000) err('تعذّر توليد أرقام مختلفة كفاية — جرّب نطاق أوسع.');
      var v = lo + secureRandomInt(range);
      if (!Object.prototype.hasOwnProperty.call(seen, v)) { seen[v] = 1; out.push(v); }
    }
  } else {
    for (i = 0; i < c; i++) out.push(lo + secureRandomInt(range));
  }
  return { numbers: out, count: c, min: lo, max: hi, unique: !!unique };
}

/* ---- timezone converter ---- */
var TIMEZONES = [
  { value: 'Africa/Cairo', label: 'القاهرة — Africa/Cairo' },
  { value: 'Asia/Riyadh', label: 'الرياض — Asia/Riyadh' },
  { value: 'Asia/Dubai', label: 'دبي — Asia/Dubai' },
  { value: 'Asia/Kuwait', label: 'الكويت — Asia/Kuwait' },
  { value: 'Asia/Qatar', label: 'الدوحة — Asia/Qatar' },
  { value: 'Asia/Beirut', label: 'بيروت — Asia/Beirut' },
  { value: 'Europe/Istanbul', label: 'إسطنبول — Europe/Istanbul' },
  { value: 'Europe/London', label: 'لندن — Europe/London' },
  { value: 'Europe/Paris', label: 'باريس — Europe/Paris' },
  { value: 'UTC', label: 'UTC — التوقيت العالمي' },
  { value: 'America/New_York', label: 'نيويورك — America/New_York' },
  { value: 'America/Chicago', label: 'شيكاغو — America/Chicago' },
  { value: 'America/Los_Angeles', label: 'لوس أنجلوس — America/Los_Angeles' },
  { value: 'Asia/Kolkata', label: 'الهند — Asia/Kolkata' },
  { value: 'Asia/Tokyo', label: 'طوكيو — Asia/Tokyo' },
  { value: 'Australia/Sydney', label: 'سيدني — Australia/Sydney' }
];
function tzLabel(zone) {
  for (var i = 0; i < TIMEZONES.length; i++) {
    if (TIMEZONES[i].value === zone) return TIMEZONES[i].label;
  }
  err('اختر منطقة زمنية من القائمة.');
}
function tzParts(date, zone) {
  var parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(date);
  var o = {};
  parts.forEach(function (p) { if (p.type !== 'literal') o[p.type] = Number(p.value); });
  o.hour = o.hour % 24;
  return o;
}
function tzOffsetMs(date, zone) {
  var p = tzParts(date, zone);
  var asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}
function tzFormat(date, zone) {
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: zone, weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
  }).format(date);
}
function timezoneConvert(value, fromZone, toZone) {
  tzLabel(fromZone); tzLabel(toZone);
  var s = needText(value, 'التاريخ والوقت').trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (!m) err('اكتب التاريخ والوقت بصيغة صحيحة من خانة التاريخ.');
  var y = +m[1], mo = +m[2], d = +m[3], hh = +m[4], mi = +m[5], ss = m[6] ? +m[6] : 0;
  if (y < 1970 || y > 2100) err('السنة لازم تكون بين 1970 و2100 عشان التحويل يكون موثوق.');
  var wallMs = Date.UTC(y, mo - 1, d, hh, mi, ss);
  var check = new Date(wallMs);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d ||
      hh > 23 || mi > 59 || ss > 59) {
    err('التاريخ أو الوقت غير صالح — راجع اليوم والشهر والساعة.');
  }
  /* interpret the input as wall-clock time in fromZone: find the UTC instant
     whose clock in fromZone reads exactly the entered wall time. */
  var utcMs = wallMs, i, next;
  for (i = 0; i < 4; i++) {
    next = wallMs - tzOffsetMs(new Date(utcMs), fromZone);
    if (next === utcMs) break;
    utcMs = next;
  }
  var instant = new Date(utcMs);
  var back = tzParts(instant, fromZone);
  if (back.year !== y || back.month !== mo || back.day !== d ||
      back.hour !== hh || back.minute !== mi || back.second !== ss) {
    err('الوقت ده مش موجود في المنطقة الزمنية دي — غالبًا ساعة اتلغت بسبب بداية التوقيت الصيفي. جرّب ساعة قبلها أو بعدها.');
  }
  /* ambiguous wall time (clocks go back): another instant 1h away reads the same */
  var ambiguous = false;
  [3600000, -3600000].forEach(function (delta) {
    var p = tzParts(new Date(utcMs + delta), fromZone);
    if (p.year === y && p.month === mo && p.day === d && p.hour === hh && p.minute === mi) ambiguous = true;
  });
  return {
    utc: instant, iso: instant.toISOString(),
    fromZone: fromZone, toZone: toZone,
    fromLabel: tzLabel(fromZone), toLabel: tzLabel(toZone),
    fromText: tzFormat(instant, fromZone),
    toText: tzFormat(instant, toZone),
    utcText: tzFormat(instant, 'UTC'),
    fromOffsetMinutes: tzOffsetMs(instant, fromZone) / 60000,
    toOffsetMinutes: tzOffsetMs(instant, toZone) / 60000,
    ambiguous: ambiguous
  };
}

/* ---- hijri <-> gregorian ---- */
function utilParseDate(iso, what) {
  var s = needText(iso, what || 'التاريخ').trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) err('اكتب التاريخ بصيغة صحيحة من خانة التاريخ.');
  var y = +m[1], mo = +m[2], d = +m[3];
  if (y < 1600 || y > 2600) err('السنة لازم تكون بين 1600 و2600.');
  var date = new Date(Date.UTC(y, mo - 1, d, 12, 0, 0));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) {
    err('التاريخ غير صالح — راجع اليوم والشهر (مثلًا 30 فبراير مش موجود).');
  }
  return { year: y, month: mo, day: d, date: date, iso: s };
}
function hijriParts(date) {
  var parts = new Intl.DateTimeFormat('en-u-ca-islamic', {
    timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric'
  }).formatToParts(date);
  var o = {};
  parts.forEach(function (p) { if (p.type !== 'literal' && p.type !== 'era') o[p.type] = Number(p.value); });
  return { year: o.year, month: o.month, day: o.day };
}
function hijriTupleCompare(a, b) {
  if (a.year !== b.year) return a.year < b.year ? -1 : 1;
  if (a.month !== b.month) return a.month < b.month ? -1 : 1;
  if (a.day !== b.day) return a.day < b.day ? -1 : 1;
  return 0;
}
function hijriFromGregorian(iso) {
  var g = utilParseDate(iso, 'التاريخ الميلادي');
  var h = hijriParts(g.date);
  var text = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(g.date);
  var gregText = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(g.date);
  return { hijri: h, text: text, gregorianIso: g.iso, gregorianText: gregText };
}
function gregorianFromHijri(year, month, day) {
  var hy = num(year, 'السنة الهجرية');
  var hm = num(month, 'الشهر الهجري');
  var hd = num(day, 'اليوم الهجري');
  if (!utilIsInt(hy) || hy < 1000 || hy > 2000) err('السنة الهجرية لازم تكون عددًا صحيحًا بين 1000 و2000.');
  if (!utilIsInt(hm) || hm < 1 || hm > 12) err('الشهر الهجري لازم يكون بين 1 و12.');
  if (!utilIsInt(hd) || hd < 1 || hd > 30) err('اليوم الهجري لازم يكون بين 1 و30.');
  var target = { year: hy, month: hm, day: hd };
  /* binary search over Gregorian days; hijriParts is monotonic in time */
  var lo = Math.floor(Date.UTC(1500, 0, 1) / 86400000);
  var hi = Math.floor(Date.UTC(2600, 0, 1) / 86400000);
  while (lo < hi) {
    var mid = Math.floor((lo + hi) / 2);
    var parts = hijriParts(new Date(mid * 86400000 + 43200000));
    if (hijriTupleCompare(parts, target) < 0) lo = mid + 1;
    else hi = mid;
  }
  var date = new Date(lo * 86400000 + 43200000);
  if (hijriTupleCompare(hijriParts(date), target) !== 0) {
    err('اليوم ده مش موجود في الشهر الهجري ده — الشهر ده 29 يوم بس على الأرجح. جرّب اليوم اللي قبله.');
  }
  var iso = date.getUTCFullYear() + '-' + utilPad2(date.getUTCMonth() + 1) + '-' + utilPad2(date.getUTCDate());
  var text = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(date);
  var hijriText = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(date);
  return { date: date, iso: iso, text: text, hijri: target, hijriText: hijriText };
}

/* ---- tip / fuel / electricity ---- */
function tipCalc(bill, tipPercent, people) {
  var b = num(bill, 'قيمة الفاتورة');
  var pct = num(tipPercent, 'نسبة الإكرامية');
  var p = num(people, 'عدد الأشخاص');
  utilCheckRange(b, 0, 1000000000, 'قيمة الفاتورة');
  utilCheckRange(pct, 0, 200, 'نسبة الإكرامية');
  if (!utilIsInt(p) || p < 1 || p > 1000) err('عدد الأشخاص لازم يكون عددًا صحيحًا بين 1 و1,000.');
  var tip = b * pct / 100;
  var total = b + tip;
  return { bill: b, tipPercent: pct, people: p, tip: tip, total: total, perPerson: total / p, tipPerPerson: tip / p };
}
function fuelCostCalc(distanceKm, consumptionPer100, pricePerLiter) {
  var d = num(distanceKm, 'المسافة بالكيلومتر');
  var cons = num(consumptionPer100, 'الاستهلاك (لتر لكل 100 كم)');
  var price = num(pricePerLiter, 'سعر اللتر');
  utilCheckRange(d, 0, 10000000, 'المسافة بالكيلومتر');
  if (!(cons > 0) || cons > 100) err('الاستهلاك لازم يكون أكبر من صفر وبحد أقصى 100 لتر لكل 100 كم.');
  utilCheckRange(price, 0, 1000000, 'سعر اللتر');
  var liters = d * cons / 100;
  return {
    distanceKm: d, consumptionPer100: cons, pricePerLiter: price,
    liters: liters, cost: liters * price,
    costPerKm: d > 0 ? liters * price / d : 0,
    kmPerLiter: 100 / cons
  };
}
function electricityCostCalc(watts, hoursPerDay, days, pricePerKwh) {
  var w = num(watts, 'قدرة الجهاز بالوات');
  var hrs = num(hoursPerDay, 'ساعات التشغيل في اليوم');
  var d = num(days, 'عدد الأيام');
  var price = num(pricePerKwh, 'سعر الكيلووات ساعة');
  utilCheckRange(w, 0, 1000000, 'قدرة الجهاز بالوات');
  utilCheckRange(hrs, 0, 24, 'ساعات التشغيل في اليوم');
  if (!utilIsInt(d) || d < 1 || d > 3660) err('عدد الأيام لازم يكون عددًا صحيحًا بين 1 و3,660.');
  utilCheckRange(price, 0, 1000000, 'سعر الكيلووات ساعة');
  var kwhPerDay = w * hrs / 1000;
  var kwh = kwhPerDay * d;
  return {
    watts: w, hoursPerDay: hrs, days: d, pricePerKwh: price,
    kwhPerDay: kwhPerDay, kwh: kwh, cost: kwh * price,
    costPerDay: kwhPerDay * price, costPer30Days: kwhPerDay * 30 * price
  };
}

/* ---- cooking converter ---- */
var COOKING_UNITS = { cup: 240, tbsp: 15, tsp: 5, ml: 1 };
var COOKING_UNIT_LABELS = { cup: 'كوب', tbsp: 'ملعقة كبيرة', tsp: 'ملعقة صغيرة', ml: 'ملليلتر' };
var COOKING_INGREDIENTS = {
  flour: { label: 'دقيق', gramsPerCup: 120 },
  sugar: { label: 'سكر', gramsPerCup: 200 },
  rice: { label: 'أرز (غير مطبوخ)', gramsPerCup: 185 },
  butter: { label: 'زبدة', gramsPerCup: 227 },
  water: { label: 'ماء', gramsPerCup: 240 }
};
function cookingConvert(amount, from, to, ingredient) {
  var a = num(amount, 'الكمية');
  if (!(a > 0) || a > 1000000) err('الكمية لازم تكون أكبر من صفر وبحد أقصى 1,000,000.');
  if (COOKING_UNITS[from] == null || COOKING_UNITS[to] == null) err('اختر وحدات صحيحة: كوب أو ملعقة كبيرة أو ملعقة صغيرة أو ملليلتر.');
  var ing = COOKING_INGREDIENTS[ingredient];
  if (!ing) err('اختر مكوّنًا من القائمة عشان نحسب الوزن التقريبي.');
  var ml = a * COOKING_UNITS[from];
  return {
    amount: a, from: from, to: to,
    fromLabel: COOKING_UNIT_LABELS[from], toLabel: COOKING_UNIT_LABELS[to],
    result: ml / COOKING_UNITS[to], ml: ml,
    ingredient: ingredient, ingredientLabel: ing.label,
    grams: ml / COOKING_UNITS.cup * ing.gramsPerCup,
    gramsPerCup: ing.gramsPerCup
  };
}

/* ---- paper sizes ---- */
var PAPER_SIZES = {
  A0: { label: 'A0', widthMm: 841, heightMm: 1189 },
  A1: { label: 'A1', widthMm: 594, heightMm: 841 },
  A2: { label: 'A2', widthMm: 420, heightMm: 594 },
  A3: { label: 'A3', widthMm: 297, heightMm: 420 },
  A4: { label: 'A4', widthMm: 210, heightMm: 297 },
  A5: { label: 'A5', widthMm: 148, heightMm: 210 },
  A6: { label: 'A6', widthMm: 105, heightMm: 148 },
  B4: { label: 'B4', widthMm: 250, heightMm: 353 },
  B5: { label: 'B5', widthMm: 176, heightMm: 250 },
  Letter: { label: 'Letter (أمريكي)', widthMm: 215.9, heightMm: 279.4 },
  Legal: { label: 'Legal (أمريكي)', widthMm: 215.9, heightMm: 355.6 }
};
function paperSizeCalc(size, orientation) {
  var s = PAPER_SIZES[size];
  if (!s) err('اختر مقاس ورق من القائمة (A4 أو Letter مثلًا).');
  var landscape = orientation === 'landscape';
  if (orientation != null && orientation !== '' && orientation !== 'portrait' && !landscape) {
    err('اختر الاتجاه: رأسي أو أفقي.');
  }
  var wMm = landscape ? s.heightMm : s.widthMm;
  var hMm = landscape ? s.widthMm : s.heightMm;
  function px(dpi) {
    return { dpi: dpi, width: Math.round(wMm / 25.4 * dpi), height: Math.round(hMm / 25.4 * dpi) };
  }
  return {
    size: size, label: s.label, orientation: landscape ? 'landscape' : 'portrait',
    widthMm: wMm, heightMm: hMm,
    widthCm: wMm / 10, heightCm: hMm / 10,
    widthInch: wMm / 25.4, heightInch: hMm / 25.4,
    pixels: [px(72), px(150), px(300)]
  };
}

/* ---- number bases ---- */
function baseConvert(value, fromBase) {
  var base = num(fromBase, 'نظام العد');
  if ([2, 8, 10, 16].indexOf(base) < 0) err('نظام العد لازم يكون 2 أو 8 أو 10 أو 16.');
  var s = needText(value, 'الرقم').trim().replace(/\s/g, '');
  if (s.length > 64) err('الرقم طويل زيادة — الحد الأقصى 64 خانة.');
  var negative = false;
  if (s.charAt(0) === '-' || s.charAt(0) === '+') { negative = s.charAt(0) === '-'; s = s.slice(1); }
  if (base === 16 && /^0[xX]/.test(s)) s = s.slice(2);
  if (base === 2 && /^0[bB]/.test(s)) s = s.slice(2);
  if (!s) err('اكتب الرقم نفسه بعد العلامة.');
  var digits = '0123456789ABCDEF';
  var dec = 0;
  for (var i = 0; i < s.length; i++) {
    var d = digits.indexOf(s.charAt(i).toUpperCase());
    if (d < 0 || d >= base) {
      err('الحرف «' + s.charAt(i) + '» مش صالح في نظام العد ' + base +
        (base === 2 ? ' — الثنائي فيه 0 و1 بس.' : base === 8 ? ' — الثماني أرقامه من 0 لـ7.' :
         base === 10 ? ' — العشري أرقامه من 0 لـ9.' : ' — الست عشري أرقامه 0-9 وحروف A-F.'));
    }
    dec = dec * base + d;
    if (dec > 9007199254740991) err('الرقم كبير زيادة على الحساب الدقيق — قلّل عدد الخانات.');
  }
  var sign = negative && dec !== 0 ? '-' : '';
  return {
    decimal: negative ? -dec : dec,
    binary: sign + dec.toString(2),
    octal: sign + dec.toString(8),
    hex: sign + dec.toString(16).toUpperCase(),
    fromBase: base
  };
}

/* ---- roman numerals ---- */
var ROMAN_TABLE = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
  [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
  [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
];
function toRoman(value) {
  var n = num(value, 'الرقم');
  if (!utilIsInt(n) || n < 1 || n > 3999) err('الأرقام الرومانية هنا من 1 لـ3,999 بس — اكتب عددًا صحيحًا في النطاق ده.');
  var out = '', rest = n;
  ROMAN_TABLE.forEach(function (pair) {
    while (rest >= pair[0]) { out += pair[1]; rest -= pair[0]; }
  });
  return out;
}
function fromRoman(text) {
  var s = needText(text, 'الرقم الروماني').trim().toUpperCase();
  if (s.length > 32) err('الرقم الروماني طويل زيادة.');
  if (!/^[IVXLCDM]+$/.test(s)) err('الرقم الروماني حروفه I V X L C D M بس — راجع الحروف.');
  var values = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  var total = 0;
  for (var i = 0; i < s.length; i++) {
    var cur = values[s.charAt(i)];
    var next = i + 1 < s.length ? values[s.charAt(i + 1)] : 0;
    total += cur < next ? -cur : cur;
  }
  if (total < 1 || total > 3999 || toRoman(total) !== s) {
    err('الصيغة دي مش رقم روماني قياسي — مثلًا 4 بتتكتب IV مش IIII، و49 بتتكتب XLIX.');
  }
  return total;
}
function romanConvert(mode, value) {
  if (mode === 'toRoman') {
    var n = num(value, 'الرقم');
    return { number: n, roman: toRoman(n) };
  }
  if (mode === 'fromRoman') {
    var num2 = fromRoman(value);
    return { number: num2, roman: toRoman(num2) };
  }
  err('اختر اتجاه التحويل.');
}

/* ---- primes ---- */
function primeCheck(value) {
  var n = num(value, 'العدد');
  if (!utilIsInt(n) || n < 0 || n > 1000000000000) {
    err('اكتب عددًا صحيحًا بين 0 و1,000,000,000,000 (تريليون).');
  }
  if (n < 2) return { n: n, isPrime: false, factors: [], note: n === 0 ? 'الصفر مش عدد أولي.' : 'الواحد مش عدد أولي ولا مركّب.' };
  var rest = n, factors = [];
  function divideBy(p) {
    var count = 0;
    while (rest % p === 0) { rest = rest / p; count++; }
    if (count) factors.push({ prime: p, exponent: count });
  }
  divideBy(2);
  for (var p = 3; p * p <= rest; p += 2) divideBy(p);
  if (rest > 1) factors.push({ prime: rest, exponent: 1 });
  var isPrime = factors.length === 1 && factors[0].prime === n && factors[0].exponent === 1;
  return { n: n, isPrime: isPrime, factors: factors, note: '' };
}
function primesUpTo(limit) {
  var n = num(limit, 'الحد الأقصى');
  if (!utilIsInt(n) || n < 2 || n > 100000) err('الحد الأقصى لازم يكون عددًا صحيحًا بين 2 و100,000.');
  var sieve = [], i, j;
  for (i = 0; i <= n; i++) sieve.push(true);
  sieve[0] = false; sieve[1] = false;
  for (i = 2; i * i <= n; i++) {
    if (sieve[i]) for (j = i * i; j <= n; j += i) sieve[j] = false;
  }
  var primes = [];
  for (i = 2; i <= n; i++) if (sieve[i]) primes.push(i);
  return { limit: n, count: primes.length, primes: primes };
}

/* ---- quadratic solver ---- */
function quadraticSolve(a, b, c) {
  var A = num(a, 'المعامل a');
  var B = num(b, 'المعامل b');
  var C = num(c, 'الحد الثابت c');
  [A, B, C].forEach(function (v) {
    if (Math.abs(v) > 1000000000) err('المعاملات كبيرة زيادة — الحد الأقصى مليار في القيمة المطلقة.');
  });
  if (A === 0) {
    if (B === 0) err('دي مش معادلة — a وb بصفر. اكتب معاملًا غير صفري على الأقل.');
    return {
      a: A, b: B, c: C, kind: 'linear', discriminant: null,
      roots: [{ real: -C / B, imag: 0 }], vertex: null
    };
  }
  var disc = B * B - 4 * A * C;
  var vertexX = -B / (2 * A);
  var vertex = { x: vertexX, y: A * vertexX * vertexX + B * vertexX + C };
  var roots, kind;
  if (disc > 0) {
    var sq = Math.sqrt(disc);
    roots = [{ real: (-B + sq) / (2 * A), imag: 0 }, { real: (-B - sq) / (2 * A), imag: 0 }];
    kind = 'two-real';
  } else if (disc === 0) {
    roots = [{ real: vertexX, imag: 0 }];
    kind = 'double-real';
  } else {
    var real = -B / (2 * A);
    var imag = Math.sqrt(-disc) / Math.abs(2 * A);
    roots = [{ real: real, imag: imag }, { real: real, imag: -imag }];
    kind = 'complex';
  }
  return { a: A, b: B, c: C, kind: kind, discriminant: disc, roots: roots, vertex: vertex };
}
function quadraticRootText(root) {
  if (!root.imag) return utilFmtNum(root.real);
  var sign = root.imag > 0 ? ' + ' : ' - ';
  var mag = Math.abs(root.imag);
  return utilFmtNum(root.real) + sign + (mag === 1 ? 'i' : utilFmtNum(mag) + 'i');
}
/* ---- utility batch 3 ---- */
function ut2OptionalNum(v, what) {
  if (v == null || String(v).trim() === '') return null;
  return num(v, what);
}
function ut2Money(n) { return Math.round(n * 100) / 100; }

function loanAmortization(principal, annualRate, months) {
  var P = num(principal, 'مبلغ القرض');
  var rate = num(annualRate == null || annualRate === '' ? 0 : annualRate, 'الفائدة السنوية %');
  var n = Math.round(num(months, 'عدد الشهور'));
  if (!(P > 0) || P > 1000000000) err('مبلغ القرض لازم يكون أكبر من صفر وبحد أقصى مليار.');
  utilCheckRange(rate, 0, 100, 'الفائدة السنوية %');
  if (n < 1 || n > 600) err('عدد الشهور لازم يكون بين 1 و600 (50 سنة).');
  var r = rate / 100 / 12;
  var payment = r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
  payment = ut2Money(payment);
  var balance = P, rows = [], totalInterest = 0, totalPaid = 0;
  for (var i = 1; i <= n; i++) {
    var interest = ut2Money(balance * r);
    var principalPart = ut2Money(payment - interest);
    var pay = payment;
    if (i === n || principalPart >= balance) {
      principalPart = ut2Money(balance);
      pay = ut2Money(principalPart + interest);
    }
    balance = ut2Money(balance - principalPart);
    if (balance < 0) balance = 0;
    totalInterest = ut2Money(totalInterest + interest);
    totalPaid = ut2Money(totalPaid + pay);
    rows.push({ month: i, payment: pay, principal: principalPart, interest: interest, balance: balance });
    if (balance === 0) break;
  }
  var csvLines = ['الشهر,القسط,الأصل,الفائدة,الرصيد المتبقي'];
  rows.forEach(function (row) {
    csvLines.push([row.month, row.payment.toFixed(2), row.principal.toFixed(2),
      row.interest.toFixed(2), row.balance.toFixed(2)].map(csvCell).join(','));
  });
  return {
    principal: P, annualRate: rate, months: rows.length, monthlyPayment: payment,
    totalInterest: totalInterest, totalPaid: totalPaid, rows: rows,
    csv: '\uFEFF' + csvLines.join('\n')
  };
}

function savingsGoalCalc(goal, months, annualReturn, currentSaved) {
  var G = num(goal, 'المبلغ المستهدف');
  var n = Math.round(num(months, 'عدد الشهور'));
  var ret = num(annualReturn == null || annualReturn === '' ? 0 : annualReturn, 'العائد السنوي %');
  var current = num(currentSaved == null || currentSaved === '' ? 0 : currentSaved, 'المدخر الحالي');
  if (!(G > 0) || G > 1000000000) err('المبلغ المستهدف لازم يكون أكبر من صفر وبحد أقصى مليار.');
  if (n < 1 || n > 600) err('المدة لازم تكون بين 1 و600 شهر.');
  utilCheckRange(ret, 0, 100, 'العائد السنوي %');
  if (current < 0 || current > 1000000000) err('المدخر الحالي لازم يكون صفر أو أكتر.');
  var r = ret / 100 / 12;
  var futureCurrent = current * Math.pow(1 + r, n);
  var remaining = G - futureCurrent;
  var monthly = 0;
  if (remaining > 0) {
    monthly = r === 0 ? remaining / n : remaining * r / (Math.pow(1 + r, n) - 1);
  }
  var totalDeposits = current + monthly * n;
  return {
    goal: G, months: n, annualReturn: ret, currentSaved: current,
    monthly: monthly, totalDeposits: totalDeposits,
    interestEarned: Math.max(0, G - totalDeposits),
    alreadyEnough: remaining <= 0, futureCurrent: futureCurrent
  };
}

var UT2_SHAPES = {
  circle: 'دائرة', triangle: 'مثلث', rectangle: 'مستطيل',
  cylinder: 'أسطوانة', sphere: 'كرة', cone: 'مخروط'
};
function ut2Dim(v, what, required) {
  var n = ut2OptionalNum(v, what);
  if (n == null) {
    if (required) err('اكتب «' + what + '» — الشكل ده محتاجه.');
    return null;
  }
  if (!(n > 0) || n > 1000000) err('خانة «' + what + '» لازم تكون أكبر من صفر وبحد أقصى 1,000,000.');
  return n;
}
function shapeGeometryCalc(shape, a, b, c) {
  if (!UT2_SHAPES[shape]) err('اختر الشكل: دائرة أو مثلث أو مستطيل أو أسطوانة أو كرة أو مخروط.');
  var A = ut2Dim(a, 'البعد الأول (أ)', true);
  var B = ut2Dim(b, 'البعد الثاني (ب)', shape !== 'circle' && shape !== 'sphere');
  var C = ut2Dim(c, 'البعد الثالث (ج)', shape === 'triangle');
  var res = { shape: shape, label: UT2_SHAPES[shape], area: null, perimeter: null,
    volume: null, surfaceArea: null, extra: [] };
  if (shape === 'circle') {
    res.area = Math.PI * A * A;
    res.perimeter = 2 * Math.PI * A;
    res.extra.push(['القطر', 2 * A]);
  } else if (shape === 'rectangle') {
    res.area = A * B;
    res.perimeter = 2 * (A + B);
    res.extra.push(['القطر', Math.sqrt(A * A + B * B)]);
  } else if (shape === 'triangle') {
    if (A + B <= C || A + C <= B || B + C <= A) {
      err('الأضلاع دي مش بتعمل مثلث — مجموع أي ضلعين لازم يكون أكبر من الضلع التالت.');
    }
    var s = (A + B + C) / 2;
    res.area = Math.sqrt(s * (s - A) * (s - B) * (s - C));
    res.perimeter = A + B + C;
    res.extra.push(['الارتفاع على الضلع (أ)', 2 * res.area / A]);
  } else if (shape === 'cylinder') {
    res.volume = Math.PI * A * A * B;
    res.surfaceArea = 2 * Math.PI * A * (A + B);
    res.area = Math.PI * A * A;
    res.extra.push(['مساحة السطح الجانبي', 2 * Math.PI * A * B]);
  } else if (shape === 'sphere') {
    res.volume = 4 / 3 * Math.PI * A * A * A;
    res.surfaceArea = 4 * Math.PI * A * A;
    res.perimeter = 2 * Math.PI * A;
    res.extra.push(['القطر', 2 * A]);
  } else if (shape === 'cone') {
    var slant = Math.sqrt(A * A + B * B);
    res.volume = Math.PI * A * A * B / 3;
    res.surfaceArea = Math.PI * A * (A + slant);
    res.area = Math.PI * A * A;
    res.extra.push(['طول الراسم (المائل)', slant]);
    res.extra.push(['مساحة السطح الجانبي', Math.PI * A * slant]);
  }
  return res;
}

function ut2ClampCos(x) { return Math.max(-1, Math.min(1, x)); }
function ut2TriangleFromSides(sides) {
  var a = sides[0], b = sides[1], c = sides[2];
  var A = Math.acos(ut2ClampCos((b * b + c * c - a * a) / (2 * b * c))) * 180 / Math.PI;
  var B = Math.acos(ut2ClampCos((a * a + c * c - b * b) / (2 * a * c))) * 180 / Math.PI;
  var C = 180 - A - B;
  var s = (a + b + c) / 2;
  return { a: a, b: b, c: c, A: A, B: B, C: C,
    area: Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c))), perimeter: a + b + c };
}
function triangleSolve(input) {
  input = input || {};
  var sides = [ut2OptionalNum(input.a, 'الضلع a'), ut2OptionalNum(input.b, 'الضلع b'),
    ut2OptionalNum(input.c, 'الضلع c')];
  var angles = [ut2OptionalNum(input.A, 'الزاوية A'), ut2OptionalNum(input.B, 'الزاوية B'),
    ut2OptionalNum(input.C, 'الزاوية C')];
  var sideNames = ['a', 'b', 'c'], angleNames = ['A', 'B', 'C'];
  sides.forEach(function (v, i) {
    if (v != null && (!(v > 0) || v > 1000000)) err('الضلع ' + sideNames[i] + ' لازم يكون أكبر من صفر.');
  });
  angles.forEach(function (v, i) {
    if (v != null && (!(v > 0) || v >= 180)) err('الزاوية ' + angleNames[i] + ' لازم تكون بين 0 و180 درجة (مش شاملة).');
  });
  var knownSides = sides.filter(function (v) { return v != null; }).length;
  var knownAngles = angles.filter(function (v) { return v != null; }).length;
  if (knownSides + knownAngles !== 3) {
    err('ادخل 3 عناصر بالظبط من الأضلاع والزوايا وسيب الباقي فاضي — دلوقتي مدخل ' +
      (knownSides + knownAngles) + '.');
  }
  if (knownSides === 0) err('الزوايا لوحدها مش بتحدد حجم المثلث — لازم ضلع واحد على الأقل.');
  var solutions = [];
  if (knownSides === 3) {
    if (sides[0] + sides[1] <= sides[2] || sides[0] + sides[2] <= sides[1] ||
        sides[1] + sides[2] <= sides[0]) {
      err('الأضلاع دي مش بتعمل مثلث — مجموع أي ضلعين لازم يكون أكبر من الضلع التالت.');
    }
    solutions.push(ut2TriangleFromSides(sides));
  } else if (knownAngles === 2) {
    var sum = angles.reduce(function (x, y) { return x + (y || 0); }, 0);
    if (sum >= 180) err('مجموع الزاويتين لازم يكون أقل من 180 درجة.');
    var fullAngles = angles.slice();
    var missing = fullAngles.indexOf(null);
    fullAngles[missing] = 180 - sum;
    var knownSideIdx = sides.findIndex(function (v) { return v != null; });
    var ratio = sides[knownSideIdx] / Math.sin(fullAngles[knownSideIdx] * Math.PI / 180);
    var fullSides = fullAngles.map(function (ang) { return ratio * Math.sin(ang * Math.PI / 180); });
    solutions.push(ut2TriangleFromSides(fullSides));
  } else { /* 2 sides + 1 angle */
    var angleIdx = angles.findIndex(function (v) { return v != null; });
    var knownSideIdxs = [0, 1, 2].filter(function (i) { return sides[i] != null; });
    if (sides[angleIdx] == null) {
      /* SAS: angle between the two known sides */
      var x = sides[knownSideIdxs[0]], y = sides[knownSideIdxs[1]];
      var opp = Math.sqrt(x * x + y * y - 2 * x * y * Math.cos(angles[angleIdx] * Math.PI / 180));
      var full = sides.slice(); full[angleIdx] = opp;
      solutions.push(ut2TriangleFromSides(full));
    } else {
      /* SSA: known angle opposite a known side — may have 0, 1 or 2 solutions */
      var otherIdx = knownSideIdxs.filter(function (i) { return i !== angleIdx; })[0];
      var thirdIdx = [0, 1, 2].filter(function (i) { return i !== angleIdx && i !== otherIdx; })[0];
      var sinOther = sides[otherIdx] * Math.sin(angles[angleIdx] * Math.PI / 180) / sides[angleIdx];
      if (sinOther > 1) err('مفيش مثلث بالعناصر دي — الضلع المقابل للزاوية أقصر من اللازم.');
      var baseAngle = Math.asin(Math.min(1, sinOther)) * 180 / Math.PI;
      [baseAngle, 180 - baseAngle].forEach(function (otherAngle) {
        var thirdAngle = 180 - angles[angleIdx] - otherAngle;
        if (thirdAngle <= 0.000001) return;
        if (solutions.length && Math.abs(otherAngle - (180 - otherAngle)) < 0.000001) return;
        var fullAngles2 = [];
        fullAngles2[angleIdx] = angles[angleIdx];
        fullAngles2[otherIdx] = otherAngle;
        fullAngles2[thirdIdx] = thirdAngle;
        var ratio2 = sides[angleIdx] / Math.sin(angles[angleIdx] * Math.PI / 180);
        var fullSides2 = fullAngles2.map(function (ang) { return ratio2 * Math.sin(ang * Math.PI / 180); });
        solutions.push(ut2TriangleFromSides(fullSides2));
      });
      if (!solutions.length) err('مفيش مثلث صالح بالعناصر دي — راجع الأضلاع والزاوية.');
    }
  }
  return { solutions: solutions, ambiguous: solutions.length > 1 };
}

function manualCurrencyConvert(amount, rate, fromLabel, toLabel) {
  var a = num(amount, 'المبلغ');
  var r = num(rate, 'سعر الصرف');
  if (a < 0 || a > 1000000000000) err('المبلغ لازم يكون صفر أو أكتر.');
  if (!(r > 0) || r > 1000000000) err('سعر الصرف لازم يكون أكبر من صفر — اكتب سعر الوحدة الواحدة من العملة الأولى بالعملة التانية.');
  var from = String(fromLabel == null ? '' : fromLabel).trim().slice(0, 30) || 'العملة الأولى';
  var to = String(toLabel == null ? '' : toLabel).trim().slice(0, 30) || 'العملة التانية';
  return { amount: a, rate: r, from: from, to: to, converted: a * r, inverseRate: 1 / r };
}

function zakatCalc(amount, nisab, hawlPassed) {
  var a = num(amount, 'المال الخاضع للزكاة');
  var n = ut2OptionalNum(nisab, 'النصاب');
  if (a < 0 || a > 1000000000000) err('المبلغ لازم يكون صفر أو أكتر.');
  if (n == null) err('اكتب النصاب بعملتك — وهو قيمة 85 جرام ذهب بسعر اليوم تقريبًا، وانت اللي بتحدده.');
  if (!(n > 0)) err('النصاب لازم يكون أكبر من صفر.');
  var aboveNisab = a >= n;
  var due = aboveNisab && hawlPassed !== false;
  return {
    amount: a, nisab: n, rate: 2.5, aboveNisab: aboveNisab,
    hawlPassed: hawlPassed !== false,
    zakat: due ? a * 0.025 : 0,
    remaining: a - (due ? a * 0.025 : 0)
  };
}

function parseDuration(value, what) {
  var s = needText(value, what || 'المدة').trim()
    .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  var m = /^(-)?(\d+)(?::([0-5]?\d))?(?::([0-5]?\d))?$/.exec(s);
  if (!m) err('اكتب ' + (what || 'المدة') + ' بصيغة ساعات:دقائق:ثوانٍ زي 1:30:00 — والدقائق والثواني أقل من 60.');
  var seconds = Number(m[2]) * 3600 + Number(m[3] || 0) * 60 + Number(m[4] || 0);
  if (seconds > 3600 * 24 * 365) err('المدة ضخمة زيادة — الحد الأقصى سنة.');
  return m[1] ? -seconds : seconds;
}
function ut2FormatDuration(totalSeconds) {
  var sign = totalSeconds < 0 ? '-' : '';
  var abs = Math.abs(Math.round(totalSeconds));
  var h = Math.floor(abs / 3600), min = Math.floor(abs % 3600 / 60), sec = abs % 60;
  return sign + h + ':' + utilPad2(min) + ':' + utilPad2(sec);
}
function timeDurationCalc(mode, a, b) {
  if (['add', 'subtract', 'diff'].indexOf(mode) < 0) err('اختر العملية: جمع أو طرح أو الفرق بين مدتين.');
  var sa = parseDuration(a, 'المدة الأولى');
  var sb = parseDuration(b, 'المدة التانية');
  var result = mode === 'add' ? sa + sb : mode === 'subtract' ? sa - sb : Math.abs(sa - sb);
  return {
    mode: mode, aSeconds: sa, bSeconds: sb, seconds: result,
    formatted: ut2FormatDuration(result),
    aFormatted: ut2FormatDuration(sa), bFormatted: ut2FormatDuration(sb),
    bigger: sa === sb ? 'equal' : sa > sb ? 'a' : 'b',
    totalMinutes: result / 60, totalHours: result / 3600
  };
}

function diceCoinRoll(mode, count, sides) {
  var c = Math.round(num(count == null || count === '' ? 1 : count, 'العدد'));
  if (mode === 'coin') {
    if (c < 1 || c > 10000) err('عدد مرات قلب العملة لازم يكون بين 1 و10,000.');
    var heads = 0, flips = [];
    for (var i = 0; i < c; i++) {
      var isHead = secureRandomInt(2) === 0;
      if (isHead) heads++;
      flips.push(isHead ? 'صورة' : 'كتابة');
    }
    return { mode: mode, count: c, flips: flips, heads: heads, tails: c - heads,
      headsPct: heads / c * 100 };
  }
  if (mode !== 'dice') err('اختر: رمي نرد أو قلب عملة.');
  var s = Math.round(num(sides == null || sides === '' ? 6 : sides, 'عدد جوانب النرد'));
  if (c < 1 || c > 1000) err('عدد النرد لازم يكون بين 1 و1,000.');
  if (s < 2 || s > 1000) err('عدد جوانب النرد لازم يكون بين 2 و1,000.');
  var rolls = [], counts = {}, sum = 0;
  for (var j = 0; j < c; j++) {
    var roll = secureRandomInt(s) + 1;
    rolls.push(roll); sum += roll;
    counts[roll] = (counts[roll] || 0) + 1;
  }
  return { mode: mode, count: c, sides: s, rolls: rolls, sum: sum,
    average: sum / c, min: Math.min.apply(null, rolls),
    max: Math.max.apply(null, rolls), counts: counts };
}

function screenPpiCalc(diagonalInch, widthPx, heightPx) {
  var diag = num(diagonalInch, 'قطر الشاشة بالبوصة');
  var w = Math.round(num(widthPx, 'العرض بالبكسل'));
  var h = Math.round(num(heightPx, 'الارتفاع بالبكسل'));
  if (!(diag > 0) || diag > 500) err('قطر الشاشة لازم يكون أكبر من صفر وبحد أقصى 500 بوصة.');
  if (w < 1 || w > 100000 || h < 1 || h > 100000) err('الدقة لازم تكون أرقام بكسل صحيحة بين 1 و100,000.');
  var diagonalPx = Math.sqrt(w * w + h * h);
  var ppi = diagonalPx / diag;
  var g = utilGcd(w, h);
  return {
    diagonalInch: diag, widthPx: w, heightPx: h, ppi: ppi,
    widthInch: w / ppi, heightInch: h / ppi,
    widthCm: w / ppi * 2.54, heightCm: h / ppi * 2.54,
    aspectText: (w / g) + ' : ' + (h / g), totalPixels: w * h
  };
}

/* shoe anchors: [EU, US, UK] — approximate standard charts, interpolated */
var UT2_SHOE_MEN = [[38, 6, 5.5], [39, 6.5, 6], [40, 7, 6.5], [41, 8, 7.5], [42, 8.5, 8],
  [43, 9.5, 9], [44, 10, 9.5], [45, 11, 10.5], [46, 12, 11.5], [47, 12.5, 12], [48, 13.5, 13]];
var UT2_SHOE_WOMEN = [[35, 4.5, 2.5], [36, 5.5, 3.5], [37, 6.5, 4.5], [38, 7.5, 5.5],
  [39, 8.5, 6.5], [40, 9, 7], [41, 10, 8], [42, 11, 9]];
function ut2Interp(table, fromIdx, toIdx, value) {
  if (value <= table[0][fromIdx]) {
    var slope0 = (table[1][toIdx] - table[0][toIdx]) / (table[1][fromIdx] - table[0][fromIdx]);
    return table[0][toIdx] + (value - table[0][fromIdx]) * slope0;
  }
  for (var i = 1; i < table.length; i++) {
    if (value <= table[i][fromIdx]) {
      var t = (value - table[i - 1][fromIdx]) / (table[i][fromIdx] - table[i - 1][fromIdx]);
      return table[i - 1][toIdx] + t * (table[i][toIdx] - table[i - 1][toIdx]);
    }
  }
  var last = table.length - 1;
  var slope = (table[last][toIdx] - table[last - 1][toIdx]) / (table[last][fromIdx] - table[last - 1][fromIdx]);
  return table[last][toIdx] + (value - table[last][fromIdx]) * slope;
}
function ut2RoundHalf(n) { return Math.round(n * 2) / 2; }
function clothingShoeConvert(type, gender, system, value) {
  if (type !== 'shoes' && type !== 'clothing') err('اختر نوع المقاس: أحذية أو ملابس.');
  if (gender !== 'men' && gender !== 'women') err('اختر: رجالي أو نسائي.');
  var sysIdx = { eu: 0, us: 1, uk: 2 }[system];
  if (sysIdx == null) err('اختر نظام المقاس: أوروبي EU أو أمريكي US أو بريطاني UK.');
  var v = num(value, 'المقاس');
  if (type === 'shoes') {
    var table = gender === 'men' ? UT2_SHOE_MEN : UT2_SHOE_WOMEN;
    var lo = table[0][sysIdx] - 2, hi = table[table.length - 1][sysIdx] + 2;
    if (v < lo || v > hi) {
      err('المقاس ده بره النطاق المعروف للأحذية ' + (gender === 'men' ? 'الرجالي' : 'النسائي') +
        ' في النظام ده (من ' + lo + ' لـ' + hi + ' تقريبًا).');
    }
    var eu = ut2Interp(table, sysIdx, 0, v);
    return { type: type, gender: gender,
      eu: ut2RoundHalf(eu),
      us: ut2RoundHalf(ut2Interp(table, 0, 1, eu)),
      uk: ut2RoundHalf(ut2Interp(table, 0, 2, eu)),
      letter: null };
  }
  /* clothing: women EU = US + 32 = UK + 28; men suit EU = US + 10 = UK + 10 */
  var euSize;
  if (gender === 'women') {
    euSize = system === 'eu' ? v : system === 'us' ? v + 32 : v + 28;
    if (euSize < 30 || euSize > 60) err('مقاس الملابس النسائي بره النطاق المعروف (أوروبي من 30 لـ60 تقريبًا).');
    return { type: type, gender: gender, eu: euSize, us: euSize - 32, uk: euSize - 28,
      letter: euSize <= 34 ? 'XS' : euSize <= 36 ? 'S' : euSize <= 40 ? 'M' :
        euSize <= 42 ? 'L' : euSize <= 46 ? 'XL' : 'XXL' };
  }
  euSize = system === 'eu' ? v : v + 10;
  if (euSize < 40 || euSize > 70) err('مقاس الملابس الرجالي بره النطاق المعروف (أوروبي من 40 لـ70 تقريبًا).');
  return { type: type, gender: gender, eu: euSize, us: euSize - 10, uk: euSize - 10,
    letter: euSize <= 44 ? 'XS' : euSize <= 46 ? 'S' : euSize <= 50 ? 'M' :
      euSize <= 52 ? 'L' : euSize <= 56 ? 'XL' : 'XXL' };
}

function dateAddSubtract(iso, amount, unit, direction) {
  var base = utilParseDate(iso, 'التاريخ');
  var n = num(amount, 'العدد');
  if (!utilIsInt(n) || n < 0 || n > 100000) err('العدد لازم يكون عددًا صحيحًا بين 0 و100,000.');
  if (['days', 'weeks', 'months', 'years'].indexOf(unit) < 0) err('اختر الوحدة: أيام أو أسابيع أو شهور أو سنين.');
  if (direction !== 'add' && direction !== 'subtract') err('اختر: إضافة أو طرح.');
  var signed = direction === 'add' ? n : -n;
  var y = base.year, mo = base.month, d = base.day;
  if (unit === 'days' || unit === 'weeks') {
    var shifted = new Date(Date.UTC(y, mo - 1, d + signed * (unit === 'weeks' ? 7 : 1), 12));
    y = shifted.getUTCFullYear(); mo = shifted.getUTCMonth() + 1; d = shifted.getUTCDate();
  } else {
    var totalMonths = (y * 12 + (mo - 1)) + signed * (unit === 'years' ? 12 : 1);
    y = Math.floor(totalMonths / 12);
    mo = totalMonths - y * 12 + 1;
    var lastDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    if (d > lastDay) d = lastDay; /* Jan 31 + 1 month -> Feb 28/29 */
  }
  if (y < 1600 || y > 2600) err('التاريخ الناتج بره النطاق المدعوم (1600–2600) — قلّل العدد.');
  var result = new Date(Date.UTC(y, mo - 1, d, 12));
  var outIso = y + '-' + utilPad2(mo) + '-' + utilPad2(d);
  var text = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(result);
  return { iso: outIso, text: text, originalIso: base.iso,
    diffDays: Math.round((result - base.date) / 86400000) };
}

function rentVsBuyCalc(input) {
  input = input || {};
  var rent = num(input.rentMonthly, 'الإيجار الشهري');
  var years = Math.round(num(input.years, 'عدد السنين'));
  var price = num(input.homePrice, 'سعر الشقة');
  var downPct = num(input.downPaymentPct == null || input.downPaymentPct === '' ? 20 : input.downPaymentPct, 'نسبة المقدم %');
  var rate = num(input.mortgageRate == null || input.mortgageRate === '' ? 0 : input.mortgageRate, 'فائدة التمويل السنوية %');
  var appreciation = num(input.appreciation == null || input.appreciation === '' ? 0 : input.appreciation, 'زيادة سعر الشقة السنوية %');
  var rentIncrease = num(input.rentIncrease == null || input.rentIncrease === '' ? 0 : input.rentIncrease, 'زيادة الإيجار السنوية %');
  var loanYears = Math.round(num(input.loanYears == null || input.loanYears === '' ? 25 : input.loanYears, 'مدة التمويل بالسنين'));
  if (!(rent > 0) || rent > 10000000) err('الإيجار الشهري لازم يكون أكبر من صفر.');
  if (years < 1 || years > 50) err('عدد السنين لازم يكون بين 1 و50.');
  if (!(price > 0) || price > 1000000000) err('سعر الشقة لازم يكون أكبر من صفر.');
  utilCheckRange(downPct, 0, 100, 'نسبة المقدم %');
  utilCheckRange(rate, 0, 60, 'فائدة التمويل السنوية %');
  utilCheckRange(appreciation, -20, 50, 'زيادة سعر الشقة السنوية %');
  utilCheckRange(rentIncrease, 0, 50, 'زيادة الإيجار السنوية %');
  if (loanYears < 1 || loanYears > 40) err('مدة التمويل لازم تكون بين 1 و40 سنة.');
  var totalRent = 0, currentRent = rent, y;
  for (y = 0; y < years; y++) {
    totalRent += currentRent * 12;
    currentRent *= 1 + rentIncrease / 100;
  }
  var down = price * downPct / 100;
  var loan = price - down;
  var monthsTotal = loanYears * 12;
  var monthsPaid = Math.min(years * 12, monthsTotal);
  var r = rate / 100 / 12;
  var monthly = loan === 0 ? 0 : r === 0 ? loan / monthsTotal : loan * r / (1 - Math.pow(1 + r, -monthsTotal));
  var balance = loan, totalMortgagePaid = 0;
  for (var i = 0; i < monthsPaid; i++) {
    var interest = balance * r;
    var principalPart = Math.min(balance, monthly - interest);
    balance -= principalPart;
    totalMortgagePaid += interest + principalPart;
  }
  var maintenance = price * 0.01 * years; /* simplified: 1% of price per year */
  var homeValue = price * Math.pow(1 + appreciation / 100, years);
  var equity = homeValue - Math.max(0, balance);
  var netBuyCost = down + totalMortgagePaid + maintenance - equity;
  return {
    years: years, totalRent: totalRent, downPayment: down, loanAmount: loan,
    monthlyPayment: monthly, totalMortgagePaid: totalMortgagePaid,
    maintenance: maintenance, homeValue: homeValue,
    remainingBalance: Math.max(0, balance), equity: equity,
    netBuyCost: netBuyCost,
    difference: totalRent - netBuyCost,
    cheaper: Math.abs(totalRent - netBuyCost) < 0.01 ? 'equal' :
      netBuyCost < totalRent ? 'buy' : 'rent'
  };
}

/* Code 39: 9 elements per character (bar/space alternating, n=narrow, w=wide) */
var UT2_CODE39 = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn',
  'A': 'wnnnnwnnw', 'B': 'nnwnnwnnw', 'C': 'wnwnnwnnn', 'D': 'nnnnwwnnw',
  'E': 'wnnnwwnnn', 'F': 'nnwnwwnnn', 'G': 'nnnnnwwnw', 'H': 'wnnnnwwnn',
  'I': 'nnwnnwwnn', 'J': 'nnnnwwwnn', 'K': 'wnnnnnnww', 'L': 'nnwnnnnww',
  'M': 'wnwnnnnwn', 'N': 'nnnnwnnww', 'O': 'wnnnwnnwn', 'P': 'nnwnwnnwn',
  'Q': 'nnnnnnwww', 'R': 'wnnnnnwwn', 'S': 'nnwnnnwwn', 'T': 'nnnnwnwwn',
  'U': 'wwnnnnnnw', 'V': 'nwwnnnnnw', 'W': 'wwwnnnnnn', 'X': 'nwnnwnnnw',
  'Y': 'wwnnwnnnn', 'Z': 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '$': 'nwnwnwnnn',
  '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '*': 'nwnnwnwnn'
};
var UT2_CODE39_VALUES = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
function ut2XmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function barcodeCode39(text, opts) {
  opts = opts || {};
  var s = needText(text, 'نص الباركود').toUpperCase();
  if (s.length > 50) err('نص الباركود طويل زيادة — الحد الأقصى 50 حرفًا.');
  for (var i = 0; i < s.length; i++) {
    if (!UT2_CODE39[s.charAt(i)] || s.charAt(i) === '*') {
      err('الحرف «' + s.charAt(i) + '» مش مدعوم في Code 39 — المدعوم: أرقام وحروف إنجليزية كبيرة والرموز - . مسافة $ / + % بس.');
    }
  }
  var height = Math.round(num(opts.height == null || opts.height === '' ? 80 : opts.height, 'ارتفاع الباركود'));
  if (height < 30 || height > 300) err('ارتفاع الباركود لازم يكون بين 30 و300 بكسل.');
  var checksumChar = null, payload = s;
  if (opts.checksum) {
    var sum = 0;
    for (var j = 0; j < s.length; j++) sum += UT2_CODE39_VALUES.indexOf(s.charAt(j));
    checksumChar = UT2_CODE39_VALUES.charAt(sum % 43);
    payload = s + checksumChar;
  }
  var encoded = '*' + payload + '*';
  var narrow = 2, wide = 5, quiet = 10 * narrow, gap = narrow;
  var x = quiet, rects = [];
  for (var k = 0; k < encoded.length; k++) {
    var pattern = UT2_CODE39[encoded.charAt(k)];
    for (var e = 0; e < 9; e++) {
      var w = pattern.charAt(e) === 'w' ? wide : narrow;
      if (e % 2 === 0) rects.push('<rect x="' + x + '" y="0" width="' + w + '" height="' + height + '" fill="#000"/>');
      x += w;
    }
    x += gap;
  }
  var width = x - gap + quiet;
  var showText = opts.showText !== false;
  var totalHeight = height + (showText ? 24 : 0);
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + totalHeight +
    '" viewBox="0 0 ' + width + ' ' + totalHeight + '">' +
    '<rect x="0" y="0" width="' + width + '" height="' + totalHeight + '" fill="#fff"/>' +
    rects.join('') +
    (showText ? '<text x="' + (width / 2) + '" y="' + (height + 18) +
      '" font-family="monospace" font-size="16" text-anchor="middle" fill="#000">' +
      ut2XmlEscape(s) + '</text>' : '') +
    '</svg>';
  return { svg: svg, text: s, payload: payload, encoded: encoded,
    checksumChar: checksumChar, width: width, height: totalHeight };
}
/* ---- tools300 util: hijri age / countdown / seeded random / bill / fuel stops / coords ---- */
function ut3OptNum(v, what, fallback) {
  if (v == null || String(v).trim() === '') return fallback;
  return num(v, what);
}
function ut3HijriDayNumber(year, month, day) {
  var target = { year: year, month: month, day: day };
  var lo = Math.floor(Date.UTC(1500, 0, 1) / 86400000);
  var hi = Math.floor(Date.UTC(2600, 0, 1) / 86400000);
  while (lo < hi) {
    var mid = Math.floor((lo + hi) / 2);
    if (hijriTupleCompare(hijriParts(new Date(mid * 86400000 + 43200000)), target) < 0) lo = mid + 1;
    else hi = mid;
  }
  if (hijriTupleCompare(hijriParts(new Date(lo * 86400000 + 43200000)), target) !== 0) return null;
  return lo;
}
function hijriAgeCalc(birthIso, todayIso) {
  var birth = utilParseDate(birthIso, 'تاريخ الميلاد');
  var today;
  if (todayIso == null || String(todayIso).trim() === '') {
    var now = new Date();
    today = utilParseDate(now.getFullYear() + '-' + utilPad2(now.getMonth() + 1) + '-' + utilPad2(now.getDate()), 'تاريخ اليوم');
  } else {
    today = utilParseDate(todayIso, 'تاريخ اليوم');
  }
  if (birth.date > today.date) err('تاريخ الميلاد في المستقبل — راجعه.');
  var totalDays = Math.round((today.date - birth.date) / 86400000);
  if (totalDays > 150 * 366) err('العمر ده أكبر من 150 سنة — راجع تاريخ الميلاد.');
  var hb = hijriParts(birth.date);
  var ht = hijriParts(today.date);
  var years = ht.year - hb.year;
  var months = ht.month - hb.month;
  var days = ht.day - hb.day;
  if (days < 0) {
    months--;
    var prevMonth = ht.month === 1 ? 12 : ht.month - 1;
    var prevYear = ht.month === 1 ? ht.year - 1 : ht.year;
    var nextMonth = prevMonth === 12 ? 1 : prevMonth + 1;
    var nextYear = prevMonth === 12 ? prevYear + 1 : prevYear;
    var monthLen = ut3HijriDayNumber(nextYear, nextMonth, 1) - ut3HijriDayNumber(prevYear, prevMonth, 1);
    days += monthLen;
  }
  if (months < 0) { years--; months += 12; }
  /* next hijri birthday (clamp day 30 to 29 when that month is short) */
  var nbYear = ht.year;
  var nbDayNum = ut3HijriDayNumber(nbYear, hb.month, hb.day);
  var todayDayNum = Math.floor(today.date.getTime() / 86400000);
  if (nbDayNum == null) nbDayNum = ut3HijriDayNumber(nbYear, hb.month, 29);
  if (nbDayNum <= todayDayNum) {
    nbYear++;
    nbDayNum = ut3HijriDayNumber(nbYear, hb.month, hb.day);
    if (nbDayNum == null) nbDayNum = ut3HijriDayNumber(nbYear, hb.month, 29);
  }
  var nbDate = new Date(nbDayNum * 86400000 + 43200000);
  var nbIso = nbDate.getUTCFullYear() + '-' + utilPad2(nbDate.getUTCMonth() + 1) + '-' + utilPad2(nbDate.getUTCDate());
  function hText(date) {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
      timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(date);
  }
  return {
    years: years, months: months, days: days, totalDays: totalDays,
    birthHijri: hb, todayHijri: ht,
    birthHijriText: hText(birth.date), todayHijriText: hText(today.date),
    gregorianYearsApprox: totalDays / 365.2425,
    nextBirthdayHijriYear: nbYear, nextBirthdayIso: nbIso,
    nextBirthdayText: new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(nbDate),
    daysToNextBirthday: nbDayNum - todayDayNum,
    approximate: true
  };
}

function countdownToDate(targetValue, nowValue) {
  var s = needText(targetValue, 'تاريخ ووقت المناسبة').trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (!m) err('اكتب تاريخ المناسبة ووقتها بصيغة صحيحة من خانة التاريخ.');
  var y = +m[1], mo = +m[2], d = +m[3];
  var hh = m[4] ? +m[4] : 0, mi = m[5] ? +m[5] : 0, ss = m[6] ? +m[6] : 0;
  if (y < 1970 || y > 2200) err('السنة لازم تكون بين 1970 و2200.');
  var target = new Date(y, mo - 1, d, hh, mi, ss);
  if (target.getFullYear() !== y || target.getMonth() !== mo - 1 || target.getDate() !== d ||
      hh > 23 || mi > 59 || ss > 59) {
    err('التاريخ أو الوقت غير صالح — راجع اليوم والشهر والساعة.');
  }
  var now;
  if (nowValue == null || nowValue === '') now = new Date();
  else if (nowValue instanceof Date) now = nowValue;
  else if (typeof nowValue === 'number') now = new Date(nowValue);
  else now = new Date(nowValue);
  if (isNaN(now.getTime())) err('وقت «دلوقتي» غير صالح.');
  var diffMs = target.getTime() - now.getTime();
  var absSec = Math.floor(Math.abs(diffMs) / 1000);
  var days = Math.floor(absSec / 86400);
  var hours = Math.floor((absSec % 86400) / 3600);
  var minutes = Math.floor((absSec % 3600) / 60);
  var seconds = absSec % 60;
  return {
    target: target, isPast: diffMs < 0, isNow: Math.abs(diffMs) < 1000,
    diffMs: diffMs, totalSeconds: absSec,
    totalMinutes: absSec / 60, totalHours: absSec / 3600, totalDays: absSec / 86400,
    days: days, hours: hours, minutes: minutes, seconds: seconds,
    targetText: new Intl.DateTimeFormat('ar-EG', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      hour: 'numeric', minute: '2-digit', hourCycle: 'h23'
    }).format(target)
  };
}

function ut3SeedHash(seedText) {
  var h = 2166136261 >>> 0;
  for (var i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function seededRandomGenerate(seed, count, min, max, mode) {
  var seedText = String(seed == null ? '' : seed).trim();
  if (!seedText) err('اكتب بذرة (Seed) — أي رقم أو كلمة، ونفس البذرة هتطلع نفس الأرقام كل مرة.');
  if (seedText.length > 200) err('البذرة طويلة زيادة — الحد الأقصى 200 حرف.');
  var c = num(count, 'عدد الأرقام');
  var lo = num(min, 'أصغر رقم');
  var hi = num(max, 'أكبر رقم');
  if (!utilIsInt(c) || c < 1 || c > 1000) err('عدد الأرقام لازم يكون عددًا صحيحًا بين 1 و1,000.');
  if (!(lo < hi)) err('أصغر رقم لازم يكون أصغر من أكبر رقم.');
  if (Math.abs(lo) > 1e12 || Math.abs(hi) > 1e12) err('النطاق واسع زيادة — الأرقام بحد أقصى تريليون.');
  var kind = mode == null || mode === '' ? 'integer' : mode;
  if (kind !== 'integer' && kind !== 'decimal') err('اختر نوع الأرقام: صحيحة أو عشرية.');
  if (kind === 'integer' && (!utilIsInt(lo) || !utilIsInt(hi))) {
    err('للأرقام الصحيحة، أصغر وأكبر رقم لازم يكونوا أعدادًا صحيحة.');
  }
  /* mulberry32: small deterministic PRNG — same seed, same sequence.
     NOT cryptographic; never use for passwords or draws that need fairness proof. */
  var state = ut3SeedHash(seedText);
  function nextFloat() {
    state = (state + 0x6D2B79F5) >>> 0;
    var t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  var out = [];
  for (var i = 0; i < c; i++) {
    var f = nextFloat();
    if (kind === 'integer') out.push(lo + Math.floor(f * (hi - lo + 1)));
    else out.push(Math.round((lo + f * (hi - lo)) * 10000) / 10000);
  }
  return { numbers: out, seed: seedText, count: c, min: lo, max: hi, mode: kind };
}

function restaurantBillSplit(bill, people, tipPercent, taxPercent) {
  var b = num(bill, 'قيمة الفاتورة قبل الضريبة والبقشيش');
  var p = num(people, 'عدد الأشخاص');
  var tipPct = ut3OptNum(tipPercent, 'نسبة البقشيش %', 0);
  var taxPct = ut3OptNum(taxPercent, 'نسبة الضريبة %', 0);
  if (!(b > 0) || b > 1000000000) err('قيمة الفاتورة لازم تكون أكبر من صفر.');
  if (!utilIsInt(p) || p < 1 || p > 1000) err('عدد الأشخاص لازم يكون عددًا صحيحًا بين 1 و1,000.');
  utilCheckRange(tipPct, 0, 200, 'نسبة البقشيش %');
  utilCheckRange(taxPct, 0, 100, 'نسبة الضريبة %');
  /* both percentages are taken on the base bill — declared in the tool note */
  var tax = b * taxPct / 100;
  var tip = b * tipPct / 100;
  var total = b + tax + tip;
  var perPerson = total / p;
  var roundedPerPerson = Math.ceil(perPerson);
  return {
    bill: b, people: p, tipPercent: tipPct, taxPercent: taxPct,
    tax: tax, tip: tip, total: total, perPerson: perPerson,
    perPersonBill: b / p, perPersonTax: tax / p, perPersonTip: tip / p,
    roundedPerPerson: roundedPerPerson,
    roundingExtra: roundedPerPerson * p - total
  };
}

function multiStopFuelTrip(legsText, consumptionPer100, pricePerLiter) {
  var s = capText(legsText, 'محطات الرحلة', 20000);
  var cons = num(consumptionPer100, 'الاستهلاك (لتر لكل 100 كم)');
  var price = num(pricePerLiter, 'سعر اللتر');
  if (!(cons > 0) || cons > 100) err('الاستهلاك لازم يكون أكبر من صفر وبحد أقصى 100 لتر لكل 100 كم.');
  utilCheckRange(price, 0, 1000000, 'سعر اللتر');
  var lines = s.split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l !== ''; });
  if (!lines.length) err('اكتب محطة واحدة على الأقل — كل محطة في سطر: الاسم، المسافة بالكيلومتر.');
  if (lines.length > 50) err('عدد المحطات كبير زيادة — الحد الأقصى 50 محطة.');
  var legs = [], totalKm = 0, totalLiters = 0, totalCost = 0;
  lines.forEach(function (line, idx) {
    var name = null, distText = line;
    var parts = line.split(/[,،\t]/).map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; });
    if (parts.length >= 2) { name = parts[0]; distText = parts[parts.length - 1]; }
    else if (/:/.test(line)) {
      var colon = line.split(':');
      name = colon.slice(0, -1).join(':').trim();
      distText = colon[colon.length - 1].trim();
    }
    var dist = num(distText, 'مسافة المحطة رقم ' + (idx + 1));
    if (!(dist > 0) || dist > 100000) {
      err('مسافة المحطة رقم ' + (idx + 1) + ' لازم تكون أكبر من صفر وبحد أقصى 100,000 كم.');
    }
    var liters = dist * cons / 100;
    var cost = liters * price;
    totalKm += dist; totalLiters += liters; totalCost += cost;
    legs.push({
      name: name || ('محطة ' + (idx + 1)), distanceKm: dist,
      liters: liters, cost: cost,
      cumulativeKm: totalKm, cumulativeLiters: totalLiters, cumulativeCost: totalCost
    });
  });
  return {
    legs: legs, legCount: legs.length,
    consumptionPer100: cons, pricePerLiter: price,
    totalKm: totalKm, totalLiters: totalLiters, totalCost: totalCost,
    costPerKm: totalKm > 0 ? totalCost / totalKm : 0,
    kmPerLiter: 100 / cons
  };
}

function ut3CompassLabel(bearing) {
  var labels = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'];
  return labels[Math.round(((bearing % 360) + 360) % 360 / 45) % 8];
}
function coordinatesDistance(lat1, lon1, lat2, lon2) {
  var la1 = num(lat1, 'خط عرض النقطة الأولى');
  var lo1 = num(lon1, 'خط طول النقطة الأولى');
  var la2 = num(lat2, 'خط عرض النقطة الثانية');
  var lo2 = num(lon2, 'خط طول النقطة الثانية');
  utilCheckRange(la1, -90, 90, 'خط عرض النقطة الأولى');
  utilCheckRange(la2, -90, 90, 'خط عرض النقطة الثانية');
  utilCheckRange(lo1, -180, 180, 'خط طول النقطة الأولى');
  utilCheckRange(lo2, -180, 180, 'خط طول النقطة الثانية');
  var R = 6371.0088; /* mean Earth radius, km */
  var rad = Math.PI / 180;
  var dLat = (la2 - la1) * rad;
  var dLon = (lo2 - lo1) * rad;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  var km = 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  var y = Math.sin(dLon) * Math.cos(la2 * rad);
  var x = Math.cos(la1 * rad) * Math.sin(la2 * rad) -
    Math.sin(la1 * rad) * Math.cos(la2 * rad) * Math.cos(dLon);
  var bearing = (Math.atan2(y, x) / rad + 360) % 360;
  return {
    km: km, miles: km * 0.621371192, meters: km * 1000,
    nauticalMiles: km / 1.852,
    bearing: km === 0 ? null : bearing,
    compass: km === 0 ? null : ut3CompassLabel(bearing),
    samePoint: km === 0
  };
}

function coordinatesConvert(input) {
  input = input || {};
  var mode = input.mode;
  var axis = input.axis;
  if (mode !== 'decimal-to-dms' && mode !== 'dms-to-decimal') {
    err('اختر اتجاه التحويل: من عشري لدرجات ودقائق وثوانٍ، أو العكس.');
  }
  if (axis !== 'lat' && axis !== 'lon') err('اختر نوع الإحداثي: خط عرض أو خط طول.');
  var limit = axis === 'lat' ? 90 : 180;
  var posHemi = axis === 'lat' ? 'N' : 'E';
  var negHemi = axis === 'lat' ? 'S' : 'W';
  var hemiLabels = { N: 'شمال N', S: 'جنوب S', E: 'شرق E', W: 'غرب W' };
  var decimal;
  if (mode === 'decimal-to-dms') {
    decimal = num(input.decimal, 'الإحداثي العشري');
    utilCheckRange(decimal, -limit, limit, axis === 'lat' ? 'خط العرض' : 'خط الطول');
  } else {
    var deg = num(input.degrees, 'الدرجات');
    var min = ut3OptNum(input.minutes, 'الدقائق', 0);
    var sec = ut3OptNum(input.seconds, 'الثواني', 0);
    if (!utilIsInt(deg) || deg < 0 || deg > limit) {
      err('الدرجات لازم تكون عددًا صحيحًا بين 0 و' + limit + ' (الاتجاه بييجي من اختيار شمال/جنوب أو شرق/غرب).');
    }
    if (!(min >= 0) || min >= 60) err('الدقائق لازم تكون من 0 لأقل من 60.');
    if (!(sec >= 0) || sec >= 60) err('الثواني لازم تكون من 0 لأقل من 60.');
    var hemi = input.hemisphere;
    if (hemi !== posHemi && hemi !== negHemi) {
      err(axis === 'lat' ? 'اختر الاتجاه: شمال N أو جنوب S.' : 'اختر الاتجاه: شرق E أو غرب W.');
    }
    if (deg === limit && (min > 0 || sec > 0)) {
      err('الإحداثي ده بره الحد الأقصى (' + limit + ' درجة) — راجع الدقائق والثواني.');
    }
    decimal = deg + min / 60 + sec / 3600;
    if (hemi === negHemi) decimal = -decimal;
  }
  var abs = Math.abs(decimal);
  var d = Math.floor(abs);
  var minFloat = (abs - d) * 60;
  var mi = Math.floor(minFloat);
  var secOut = Math.round((minFloat - mi) * 60 * 100) / 100;
  if (secOut >= 60) { secOut -= 60; mi++; }
  if (mi >= 60) { mi -= 60; d++; }
  var hemiOut = decimal < 0 ? negHemi : posHemi;
  return {
    mode: mode, axis: axis, decimal: decimal,
    degrees: d, minutes: mi, seconds: secOut, hemisphere: hemiOut,
    hemisphereLabel: hemiLabels[hemiOut],
    dmsText: d + '° ' + mi + '′ ' + fmt(secOut) + '″ ' + hemiOut,
    decimalText: fmt(decimal, 6)
  };
}
/* ---- tools300 util: meeting planner / date info / recipe / paint-tile / statistics ---- */
function ut3ParseClock(v, what) {
  var s = String(v == null ? '' : v).trim();
  var m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) err('اكتب ' + what + ' بصيغة ساعة:دقيقة، مثال 09:00.');
  var hh = Number(m[1]), mm = Number(m[2]);
  if (hh > 23 || mm > 59) err(what + ' مش وقت صحيح — الساعة من 0 لـ23 والدقايق من 0 لـ59.');
  return hh * 60 + mm;
}
function ut3ClockText(minutes) {
  var dayOffset = Math.floor(minutes / 1440);
  var within = ((minutes % 1440) + 1440) % 1440;
  var hh = Math.floor(within / 60), mm = within % 60;
  return {
    time: utilPad2(hh) + ':' + utilPad2(mm), dayOffset: dayOffset,
    text: utilPad2(hh) + ':' + utilPad2(mm) +
      (dayOffset === 0 ? '' : dayOffset > 0 ? ' (اليوم اللي بعده)' : ' (اليوم اللي قبله)')
  };
}
function meetingTimePlanner(input) {
  input = input || {};
  var date = utilParseDate(input.date, 'تاريخ الاجتماع');
  var zoneA = input.zoneA, zoneB = input.zoneB;
  var labelA = tzLabel(zoneA), labelB = tzLabel(zoneB);
  var startA = ut3ParseClock(input.startA, 'بداية عمل المدينة الأولى');
  var endA = ut3ParseClock(input.endA, 'نهاية عمل المدينة الأولى');
  var startB = ut3ParseClock(input.startB, 'بداية عمل المدينة الثانية');
  var endB = ut3ParseClock(input.endB, 'نهاية عمل المدينة الثانية');
  if (endA <= startA) err('نهاية عمل المدينة الأولى لازم تكون بعد بدايتها في نفس اليوم (الأداة مش بتحسب ورديات ليلية).');
  if (endB <= startB) err('نهاية عمل المدينة الثانية لازم تكون بعد بدايتها في نفس اليوم (الأداة مش بتحسب ورديات ليلية).');
  /* offsets on that date (noon UTC reference) — Intl handles DST */
  var ref = new Date(Date.UTC(date.year, date.month - 1, date.day, 12, 0, 0));
  var offA = tzOffsetMs(ref, zoneA) / 60000;
  var offB = tzOffsetMs(ref, zoneB) / 60000;
  var aStartUtc = startA - offA, aEndUtc = endA - offA;
  /* B's window may sit on the neighbouring UTC day: try shifts, keep best overlap */
  var best = null;
  [-1440, 0, 1440].forEach(function (shift) {
    var bStartUtc = startB - offB + shift, bEndUtc = endB - offB + shift;
    var oStart = Math.max(aStartUtc, bStartUtc);
    var oEnd = Math.min(aEndUtc, bEndUtc);
    var overlap = Math.max(0, oEnd - oStart);
    if (!best || overlap > best.overlapMinutes) {
      best = { shift: shift, bStartUtc: bStartUtc, bEndUtc: bEndUtc,
        overlapStartUtc: oStart, overlapEndUtc: oEnd, overlapMinutes: overlap };
    }
  });
  var hasOverlap = best.overlapMinutes > 0;
  return {
    dateIso: date.iso, zoneA: zoneA, zoneB: zoneB, labelA: labelA, labelB: labelB,
    offsetAMinutes: offA, offsetBMinutes: offB,
    differenceMinutes: offB - offA,
    workA: { start: ut3ClockText(startA).time, end: ut3ClockText(endA).time },
    workB: { start: ut3ClockText(startB).time, end: ut3ClockText(endB).time },
    hasOverlap: hasOverlap, overlapMinutes: best.overlapMinutes,
    overlapA: hasOverlap ? {
      start: ut3ClockText(best.overlapStartUtc + offA),
      end: ut3ClockText(best.overlapEndUtc + offA)
    } : null,
    overlapB: hasOverlap ? {
      start: ut3ClockText(best.overlapStartUtc + offB),
      end: ut3ClockText(best.overlapEndUtc + offB)
    } : null,
    suggestedA: hasOverlap ? ut3ClockText(best.overlapStartUtc + offA) : null,
    suggestedB: hasOverlap ? ut3ClockText(best.overlapStartUtc + offB) : null
  };
}

function dateInfoExplorer(iso) {
  var p = utilParseDate(iso, 'التاريخ');
  var date = p.date;
  var leap = (p.year % 4 === 0 && p.year % 100 !== 0) || p.year % 400 === 0;
  var startOfYear = Date.UTC(p.year, 0, 1, 12);
  var dayOfYear = Math.round((date.getTime() - startOfYear) / 86400000) + 1;
  var daysInYear = leap ? 366 : 365;
  var daysInMonth = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
  /* ISO 8601 week: weeks start Monday; week 1 holds the year's first Thursday */
  var dow = date.getUTCDay(); /* 0 Sun .. 6 Sat */
  var isoDow = dow === 0 ? 7 : dow;
  var thursday = new Date(date.getTime() + (4 - isoDow) * 86400000);
  var isoYear = thursday.getUTCFullYear();
  var isoWeek = Math.ceil(((thursday.getTime() - Date.UTC(isoYear, 0, 1, 12)) / 86400000 + 1) / 7);
  var weekdayText = new Intl.DateTimeFormat('ar-EG', { timeZone: 'UTC', weekday: 'long' }).format(date);
  var monthText = new Intl.DateTimeFormat('ar-EG', { timeZone: 'UTC', month: 'long' }).format(date);
  var fullText = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  }).format(date);
  return {
    iso: p.iso, year: p.year, month: p.month, day: p.day,
    weekday: weekdayText, isoWeekday: isoDow, monthName: monthText, fullText: fullText,
    dayOfYear: dayOfYear, daysInYear: daysInYear, daysLeftInYear: daysInYear - dayOfYear,
    isLeapYear: leap, quarter: Math.floor((p.month - 1) / 3) + 1,
    daysInMonth: daysInMonth, isoWeek: isoWeek, isoYear: isoYear,
    isWeekendEgypt: dow === 5 || dow === 6 /* Fri/Sat */
  };
}

function recipeScale(ingredientsText, fromServings, toServings) {
  var s = capText(ingredientsText, 'مقادير الوصفة', 20000);
  var from = num(fromServings, 'عدد الحصص الأصلي');
  var to = num(toServings, 'عدد الحصص المطلوب');
  if (!(from > 0) || from > 10000) err('عدد الحصص الأصلي لازم يكون أكبر من صفر وبحد أقصى 10,000.');
  if (!(to > 0) || to > 10000) err('عدد الحصص المطلوب لازم يكون أكبر من صفر وبحد أقصى 10,000.');
  var factor = to / from;
  var lines = s.split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l !== ''; });
  if (!lines.length) err('اكتب مكوّنًا واحدًا على الأقل — كل مكوّن في سطر: الاسم، الكمية، الوحدة.');
  if (lines.length > 100) err('عدد المكونات كبير زيادة — الحد الأقصى 100 مكوّن.');
  var items = lines.map(function (line, idx) {
    var parts = line.split(/[,،\t]/).map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; });
    if (parts.length < 2) {
      err('السطر رقم ' + (idx + 1) + ' مش مفهوم — اكتبه كده: الاسم، الكمية، الوحدة (مثال: دقيق، 2، كوب).');
    }
    var name = parts[0];
    var qty = num(parts[1], 'كمية «' + name + '»');
    if (!(qty > 0) || qty > 1000000) err('كمية «' + name + '» لازم تكون أكبر من صفر.');
    var unit = parts.slice(2).join(' ');
    return { name: name, quantity: qty, unit: unit, scaled: qty * factor };
  });
  return { items: items, fromServings: from, toServings: to, factor: factor };
}

function paintTileCalc(input) {
  input = input || {};
  var mode = input.mode;
  if (mode !== 'paint' && mode !== 'tile') err('اختر نوع الحساب: دهان أو بلاط.');
  var length = num(input.length, 'طول المساحة بالمتر');
  var width = num(input.width, 'عرض المساحة بالمتر');
  if (!(length > 0) || length > 10000) err('طول المساحة لازم يكون أكبر من صفر وبحد أقصى 10,000 متر.');
  if (!(width > 0) || width > 10000) err('عرض المساحة لازم يكون أكبر من صفر وبحد أقصى 10,000 متر.');
  var wastePct = ut3OptNum(input.wastePercent, 'نسبة الهالك %', 10);
  utilCheckRange(wastePct, 0, 100, 'نسبة الهالك %');
  var area = length * width;
  var areaWithWaste = area * (1 + wastePct / 100);
  if (mode === 'paint') {
    var coverage = num(input.coveragePerCan, 'تغطية العلبة الواحدة بالمتر المربع');
    if (!(coverage > 0) || coverage > 100000) err('تغطية العلبة لازم تكون أكبر من صفر متر مربع (مكتوبة على العلبة).');
    var coats = Math.round(ut3OptNum(input.coats, 'عدد الوشوش', 2));
    if (coats < 1 || coats > 10) err('عدد الوشوش لازم يكون بين 1 و10.');
    var paintArea = area * coats * (1 + wastePct / 100);
    return {
      mode: mode, length: length, width: width, area: area,
      wastePercent: wastePct, coats: coats, coveragePerCan: coverage,
      paintAreaWithWaste: paintArea,
      cansExact: paintArea / coverage, cans: Math.ceil(paintArea / coverage)
    };
  }
  var tileLengthCm = num(input.tileLengthCm, 'طول البلاطة بالسم');
  var tileWidthCm = num(input.tileWidthCm, 'عرض البلاطة بالسم');
  if (!(tileLengthCm > 0) || tileLengthCm > 1000) err('طول البلاطة لازم يكون أكبر من صفر وبحد أقصى 1,000 سم.');
  if (!(tileWidthCm > 0) || tileWidthCm > 1000) err('عرض البلاطة لازم يكون أكبر من صفر وبحد أقصى 1,000 سم.');
  var perBox = Math.round(ut3OptNum(input.tilesPerBox, 'عدد البلاطات في الكرتونة', 0));
  if (perBox < 0 || perBox > 10000) err('عدد البلاطات في الكرتونة لازم يكون بين 0 و10,000 (سيبه صفر لو مش عارف).');
  var tileArea = tileLengthCm * tileWidthCm / 10000;
  var tilesExact = areaWithWaste / tileArea;
  var tiles = Math.ceil(tilesExact);
  return {
    mode: mode, length: length, width: width, area: area,
    wastePercent: wastePct, areaWithWaste: areaWithWaste,
    tileLengthCm: tileLengthCm, tileWidthCm: tileWidthCm, tileArea: tileArea,
    tilesExact: tilesExact, tiles: tiles,
    tilesPerBox: perBox, boxes: perBox > 0 ? Math.ceil(tiles / perBox) : null
  };
}

function statisticsCalc(text) {
  var s = capText(text, 'قائمة الأرقام', 200000);
  var normalized = s.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  var tokens = normalized.split(/[\s,،;؛]+/).filter(function (t) { return t !== ''; });
  if (!tokens.length) err('اكتب رقمًا واحدًا على الأقل.');
  if (tokens.length > 10000) err('عدد الأرقام كبير زيادة — الحد الأقصى 10,000 رقم.');
  var values = tokens.map(function (t, idx) {
    var n = Number(t);
    if (!isFinite(n)) err('القيمة رقم ' + (idx + 1) + ' («' + t + '») مش رقم صحيح — افصل الأرقام بفاصلة أو مسافة أو سطر.');
    if (Math.abs(n) > 1e15) err('فيه رقم ضخم زيادة عن الحد المدعوم (كوادريليون).');
    return n;
  });
  var sorted = values.slice().sort(function (a, b) { return a - b; });
  var count = values.length;
  var sum = values.reduce(function (a, b) { return a + b; }, 0);
  var mean = sum / count;
  function quantile(q) {
    var pos = (count - 1) * q;
    var base = Math.floor(pos);
    var rest = pos - base;
    return sorted[base + 1] != null ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
  }
  var median = quantile(0.5);
  var freq = {}, maxFreq = 0;
  values.forEach(function (v) {
    var k = String(v);
    freq[k] = (freq[k] || 0) + 1;
    if (freq[k] > maxFreq) maxFreq = freq[k];
  });
  var modes = maxFreq > 1
    ? Object.keys(freq).filter(function (k) { return freq[k] === maxFreq; }).map(Number).sort(function (a, b) { return a - b; })
    : [];
  var sqSum = values.reduce(function (a, v) { return a + (v - mean) * (v - mean); }, 0);
  var variancePop = sqSum / count;
  var varianceSample = count > 1 ? sqSum / (count - 1) : null;
  return {
    count: count, sum: sum, mean: mean, median: median,
    modes: modes, modeFrequency: maxFreq,
    min: sorted[0], max: sorted[count - 1], range: sorted[count - 1] - sorted[0],
    q1: quantile(0.25), q3: quantile(0.75),
    variancePopulation: variancePop, stdPopulation: Math.sqrt(variancePop),
    varianceSample: varianceSample,
    stdSample: varianceSample == null ? null : Math.sqrt(varianceSample),
    sorted: sorted
  };
}
  /* ---- tools400 util: tiers / travel / housing / vehicle / pet / car ---- */
  function u4Num(v, what, min, max) {
    if (v == null || String(v).trim() === '') err('اكتب رقم في خانة «' + what + '».');
    var n = num(v, what);
    if (!isFinite(n) || n < min || n > max) {
      err('خانة «' + what + '» لازم تكون بين ' + fmt(min, 4) + ' و' + fmt(max, 4) + '.');
    }
    return n;
  }
  function u4OptNum(v, what, fallback, min, max) {
    if (v == null || String(v).trim() === '') return fallback;
    return u4Num(v, what, min, max);
  }
  function u4Lines(text, what, maxLines) {
    var s = capText(text, what, 20000);
    var lines = s.split(/\r?\n/).map(function (x) { return x.trim(); })
      .filter(function (x) { return x !== ''; });
    if (!lines.length) err('اكتب ' + what + ' الأول — كل بند في سطر.');
    if (lines.length > maxLines) err('عدد البنود كبير زيادة — الحد الأقصى ' + maxLines + ' بند.');
    return lines;
  }
  function u4SplitLine(line) {
    return line.split(/[,،;\t]/).map(function (x) { return x.trim(); })
      .filter(function (x) { return x !== ''; });
  }

  /* Manual tiers only: the user types the tiers from their own bill.
     Each line: cumulative upper limit in kWh, price per kWh.
     Last line may use * (or «مفتوح») for an open-ended tier. */
  function electricityTierBillCalc(input) {
    input = input || {};
    var kwh = u4Num(input.kwh, 'الاستهلاك بالكيلووات ساعة', 0, 1000000);
    var fixedFee = u4OptNum(input.fixedFee, 'رسوم ثابتة / خدمة عملاء', 0, 0, 1000000);
    var taxPercent = u4OptNum(input.taxPercent, 'ضريبة أو رسوم %', 0, 0, 100);
    var lines = u4Lines(input.tiers, 'الشرائح اليدوية', 20);
    var tiers = [], prevLimit = 0;
    lines.forEach(function (line, idx) {
      var parts = u4SplitLine(line);
      if (parts.length !== 2) {
        err('سطر الشريحة رقم ' + (idx + 1) + ' مش مفهوم — اكتبه كده: حد الشريحة، السعر (مثال: 50، 0.68) وآخر شريحة مفتوحة اكتب: *، السعر.');
      }
      var open = parts[0] === '*' || parts[0] === 'مفتوح' || /^inf(inity)?$/i.test(parts[0]);
      var limit = open ? Infinity : u4Num(parts[0], 'حد الشريحة رقم ' + (idx + 1), 0.01, 1000000);
      var price = u4Num(parts[1], 'سعر الشريحة رقم ' + (idx + 1), 0, 1000);
      if (open && idx !== lines.length - 1) err('الشريحة المفتوحة (*) لازم تكون آخر سطر بس.');
      if (!open && limit <= prevLimit) {
        err('حدود الشرائح لازم تزيد كل سطر — حد السطر رقم ' + (idx + 1) + ' مش أكبر من اللي قبله.');
      }
      tiers.push({ limit: limit, price: price, open: open });
      if (!open) prevLimit = limit;
    });
    if (kwh > prevLimit && !tiers[tiers.length - 1].open) {
      err('استهلاكك أكبر من حد آخر شريحة كتبتها — زوّد شريحة أخيرة مفتوحة بصيغة: *، السعر.');
    }
    var remaining = kwh, lower = 0, energyCost = 0, breakdown = [];
    tiers.forEach(function (tier, idx) {
      var width = tier.open ? remaining : Math.min(remaining, tier.limit - lower);
      if (width > 0) {
        var cost = width * tier.price;
        energyCost += cost;
        breakdown.push({
          tier: idx + 1, fromKwh: lower, toKwh: tier.open ? null : tier.limit,
          kwh: width, price: tier.price, cost: cost
        });
        remaining -= width;
      }
      if (!tier.open) lower = tier.limit;
    });
    var subtotal = energyCost + fixedFee;
    var tax = subtotal * taxPercent / 100;
    return {
      kwh: kwh, tiers: tiers, breakdown: breakdown,
      energyCost: energyCost, fixedFee: fixedFee,
      subtotal: subtotal, taxPercent: taxPercent, tax: tax,
      total: subtotal + tax,
      averagePricePerKwh: kwh > 0 ? (subtotal + tax) / kwh : 0
    };
  }

  function travelBudgetCalc(input) {
    input = input || {};
    var days = Math.round(u4Num(input.days, 'عدد أيام الرحلة', 1, 365));
    var nights = Math.round(u4OptNum(input.nights, 'عدد الليالي', Math.max(0, days - 1), 0, 365));
    var travelers = Math.round(u4Num(input.travelers, 'عدد المسافرين', 1, 100));
    var transport = u4OptNum(input.transport, 'المواصلات / الطيران (إجمالي)', 0, 0, 100000000);
    var lodgingPerNight = u4OptNum(input.lodgingPerNight, 'الإقامة في الليلة (إجمالي)', 0, 0, 10000000);
    var foodPerDay = u4OptNum(input.foodPerDayPerPerson, 'أكل وشرب للفرد في اليوم', 0, 0, 1000000);
    var activitiesPerDay = u4OptNum(input.activitiesPerDayPerPerson, 'أنشطة وخروجات للفرد في اليوم', 0, 0, 1000000);
    var miscPercent = u4OptNum(input.miscPercent, 'احتياطي / مصاريف إضافية %', 10, 0, 100);
    var budgetCap = u4OptNum(input.budgetCap, 'ميزانيتك القصوى (اختياري)', 0, 0, 1000000000);
    var lodging = lodgingPerNight * nights;
    var food = foodPerDay * days * travelers;
    var activities = activitiesPerDay * days * travelers;
    var subtotal = transport + lodging + food + activities;
    if (subtotal <= 0) err('اكتب تكلفة واحدة على الأقل — مواصلات أو إقامة أو أكل أو أنشطة.');
    var misc = subtotal * miscPercent / 100;
    var total = subtotal + misc;
    return {
      days: days, nights: nights, travelers: travelers,
      transport: transport, lodgingPerNight: lodgingPerNight, lodging: lodging,
      foodPerDayPerPerson: foodPerDay, food: food,
      activitiesPerDayPerPerson: activitiesPerDay, activities: activities,
      subtotal: subtotal, miscPercent: miscPercent, misc: misc, total: total,
      perPerson: total / travelers, perDay: total / days,
      perPersonPerDay: total / travelers / days,
      budgetCap: budgetCap,
      remainingVsCap: budgetCap > 0 ? budgetCap - total : null,
      withinCap: budgetCap > 0 ? total <= budgetCap : null
    };
  }

  /* Rent split by room-area weight (or equal), utilities split equally.
     Lines: name [, weight] */
  function sharedHousingSplitCalc(input) {
    input = input || {};
    var rent = u4Num(input.rent, 'الإيجار الشهري', 0, 100000000);
    var utilities = u4OptNum(input.utilities, 'مرافق وخدمات شهرية', 0, 0, 100000000);
    if (rent + utilities <= 0) err('اكتب إيجارًا أو مرافق أكبر من صفر.');
    var lines = u4Lines(input.people, 'السكان', 50);
    var people = lines.map(function (line, idx) {
      var parts = u4SplitLine(line);
      if (!parts.length || parts.length > 2) {
        err('سطر الساكن رقم ' + (idx + 1) + ' مش مفهوم — اكتبه كده: الاسم، مساحة الأوضة أو الوزن (مثال: أحمد، 14).');
      }
      var weight = parts.length === 2
        ? u4Num(parts[1], 'وزن / مساحة «' + parts[0] + '»', 0.01, 10000) : 1;
      return { name: parts[0].slice(0, 60), weight: weight };
    });
    var totalWeight = people.reduce(function (s, p) { return s + p.weight; }, 0);
    people.forEach(function (p) {
      p.rentShare = rent * p.weight / totalWeight;
      p.utilitiesShare = utilities / people.length;
      p.total = p.rentShare + p.utilitiesShare;
      p.percentOfRent = rent > 0 ? p.rentShare / rent * 100 : 0;
    });
    return {
      rent: rent, utilities: utilities, total: rent + utilities,
      peopleCount: people.length, totalWeight: totalWeight, people: people
    };
  }

  function vehicleSpeedConsumptionCalc(input) {
    input = input || {};
    var speed = u4Num(input.speed, 'السرعة', 0.01, 1000);
    var speedFactors = { kmh: 1, mph: 1.609344, ms: 3.6, knots: 1.852 };
    if (speedFactors[input.speedUnit] == null) err('اختر وحدة السرعة: كم/ساعة أو ميل/ساعة أو متر/ثانية أو عقدة.');
    var kmh = speed * speedFactors[input.speedUnit];
    if (kmh > 500) err('السرعة دي عالية زيادة عن المعقول لمركبة — راجع الرقم والوحدة.');
    var consumption = u4Num(input.consumption, 'الاستهلاك', 0.01, 10000);
    var litersPer100;
    if (input.consumptionUnit === 'l100') litersPer100 = consumption;
    else if (input.consumptionUnit === 'kml') litersPer100 = 100 / consumption;
    else if (input.consumptionUnit === 'mpg-us') litersPer100 = 235.214583 / consumption;
    else if (input.consumptionUnit === 'mpg-uk') litersPer100 = 282.480936 / consumption;
    else err('اختر وحدة الاستهلاك: لتر/100كم أو كم/لتر أو ميل/جالون.');
    if (litersPer100 < 0.5 || litersPer100 > 100) {
      err('الاستهلاك المحوّل (' + fmt(litersPer100, 1) + ' لتر/100كم) خارج النطاق المعقول — راجع الرقم والوحدة.');
    }
    var distanceKm = u4OptNum(input.distanceKm, 'مسافة الرحلة بالكيلومتر (اختياري)', 0, 0, 100000);
    var fuelPrice = u4OptNum(input.fuelPrice, 'سعر لتر الوقود (اختياري)', 0, 0, 10000);
    var tripLiters = distanceKm > 0 ? distanceKm * litersPer100 / 100 : null;
    return {
      kmh: kmh, mph: kmh / 1.609344, ms: kmh / 3.6, knots: kmh / 1.852,
      litersPer100Km: litersPer100, kmPerLiter: 100 / litersPer100,
      mpgUs: 235.214583 / litersPer100, mpgUk: 282.480936 / litersPer100,
      distanceKm: distanceKm, fuelPrice: fuelPrice,
      tripLiters: tripLiters,
      tripCost: tripLiters != null && fuelPrice > 0 ? tripLiters * fuelPrice : null,
      tripHours: distanceKm > 0 ? distanceKm / kmh : null
    };
  }

  /* Rough, commonly published approximations — declared as such.
     Dog: year 1 ≈ 15, year 2 ≈ +9, then +5/+6/+7 by size.
     Cat: year 1 ≈ 15, year 2 ≈ +9, then +4. Fractional years prorated. */
  function petAgeCalc(species, ageYears, dogSize) {
    if (species !== 'dog' && species !== 'cat') err('اختر نوع الحيوان: كلب أو قطة.');
    var age = u4Num(ageYears, 'عمر الحيوان بالسنين', 0.05, species === 'dog' ? 30 : 40);
    var perYearAfterTwo;
    if (species === 'cat') perYearAfterTwo = 4;
    else if (dogSize === 'small') perYearAfterTwo = 5;
    else if (dogSize === 'medium') perYearAfterTwo = 6;
    else if (dogSize === 'large') perYearAfterTwo = 7;
    else err('اختر حجم الكلب: صغير أو متوسط أو كبير — الكلاب الكبيرة بتعجّز أسرع.');
    var humanYears;
    if (age <= 1) humanYears = 15 * age;
    else if (age <= 2) humanYears = 15 + 9 * (age - 1);
    else humanYears = 24 + perYearAfterTwo * (age - 2);
    var stage = age < 1 ? 'لسه صغير (جرو / قطة صغيرة)'
      : age < 3 ? 'شاب في عز نشاطه'
      : humanYears < 50 ? 'بالغ ناضج'
      : humanYears < 70 ? 'بيقرب من مرحلة الكبر — زيارات بيطرية منتظمة أهم'
      : 'كبير في السن — رعاية ومتابعة بيطرية أقرب';
    return {
      species: species, ageYears: age, dogSize: species === 'dog' ? dogSize : null,
      humanYears: humanYears, perYearAfterTwo: perYearAfterTwo, stage: stage
    };
  }

  function carMaintenanceCalc(input, todayIso) {
    input = input || {};
    var currentKm = u4Num(input.currentKm, 'عداد العربية الحالي بالكيلومتر', 0, 5000000);
    var dailyKm = u4OptNum(input.dailyKm, 'مشيك اليومي التقريبي بالكيلومتر', 0, 0, 5000);
    var specs = [
      { key: 'oil', label: 'زيت المحرك والفلتر', last: input.oilLastKm, interval: input.oilIntervalKm, defInterval: 10000 },
      { key: 'major', label: 'صيانة دورية شاملة (فلاتر وبوجيهات وفحص)', last: input.majorLastKm, interval: input.majorIntervalKm, defInterval: 40000 },
      { key: 'tires', label: 'تدوير / فحص الكاوتش والزوايا', last: input.tireLastKm, interval: input.tireIntervalKm, defInterval: 10000 }
    ];
    var today = null;
    if (todayIso != null && String(todayIso).trim() !== '') today = utilParseDate(todayIso, 'تاريخ اليوم').date;
    else { var now = new Date(); today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12)); }
    var items = specs.map(function (spec) {
      var last = u4OptNum(spec.last, 'آخر ' + spec.label + ' عند كم', 0, 0, 5000000);
      var interval = u4OptNum(spec.interval, 'فاصل ' + spec.label + ' بالكيلومتر', spec.defInterval, 500, 500000);
      if (last > currentKm) {
        err('آخر ' + spec.label + ' مكتوب عند ' + fmt(last, 0) + ' كم وده أكبر من عداد العربية الحالي — راجع الأرقام.');
      }
      var nextKm = last + interval;
      var remainingKm = nextKm - currentKm;
      var estDays = dailyKm > 0 && remainingKm > 0 ? Math.ceil(remainingKm / dailyKm) : null;
      var estDateIso = null;
      if (estDays != null) {
        var d = new Date(today.getTime() + estDays * 86400000);
        estDateIso = d.getUTCFullYear() + '-' + utilPad2(d.getUTCMonth() + 1) + '-' + utilPad2(d.getUTCDate());
      }
      return {
        key: spec.key, label: spec.label, lastKm: last, intervalKm: interval,
        nextKm: nextKm, remainingKm: remainingKm,
        overdue: remainingKm < 0, dueSoon: remainingKm >= 0 && remainingKm <= 1000,
        usedDefaultInterval: spec.interval == null || String(spec.interval).trim() === '',
        estimatedDays: estDays, estimatedDateIso: estDateIso
      };
    });
    items.sort(function (a, b) { return a.remainingKm - b.remainingKm; });
    return { currentKm: currentKm, dailyKm: dailyKm, items: items, nextDue: items[0] };
  }

  function screenSizeCalc(input) {
    input = input || {};
    var diagonal = u4Num(input.diagonal, 'قطر الشاشة', 0.1, 10000);
    if (input.unit !== 'inch' && input.unit !== 'cm') err('اختر وحدة القطر: بوصة أو سم.');
    var ratioW = u4Num(input.ratioW, 'نسبة العرض', 0.1, 100);
    var ratioH = u4Num(input.ratioH, 'نسبة الارتفاع', 0.1, 100);
    var diagonalInch = input.unit === 'inch' ? diagonal : diagonal / 2.54;
    if (diagonalInch > 500) err('القطر ده أكبر من أي شاشة معروفة — راجع الرقم والوحدة.');
    var unit = diagonalInch / Math.sqrt(ratioW * ratioW + ratioH * ratioH);
    var widthInch = ratioW * unit, heightInch = ratioH * unit;
    return {
      diagonalInch: diagonalInch, diagonalCm: diagonalInch * 2.54,
      ratioW: ratioW, ratioH: ratioH,
      widthInch: widthInch, heightInch: heightInch,
      widthCm: widthInch * 2.54, heightCm: heightInch * 2.54,
      areaSqInch: widthInch * heightInch,
      areaSqCm: widthInch * heightInch * 2.54 * 2.54,
      perimeterCm: 2 * (widthInch + heightInch) * 2.54
    };
  }

  function mapLinksCalc(input) {
    input = input || {};
    var lat = u4Num(input.lat, 'خط العرض Latitude', -90, 90);
    var lon = u4Num(input.lon, 'خط الطول Longitude', -180, 180);
    var zoom = Math.round(u4OptNum(input.zoom, 'مستوى التقريب Zoom', 16, 1, 21));
    var label = String(input.label == null ? '' : input.label).trim().slice(0, 80);
    var coords = lat.toFixed(6) + ',' + lon.toFixed(6);
    var query = label ? encodeURIComponent(label) + '+' + coords : coords;
    return {
      lat: lat, lon: lon, zoom: zoom, label: label, coordsText: coords,
      googleMaps: 'https://www.google.com/maps/search/?api=1&query=' + query,
      googleDirections: 'https://www.google.com/maps/dir/?api=1&destination=' + coords,
      openStreetMap: 'https://www.openstreetmap.org/?mlat=' + lat.toFixed(6) +
        '&mlon=' + lon.toFixed(6) + '#map=' + zoom + '/' + lat.toFixed(6) + '/' + lon.toFixed(6),
      appleMaps: 'https://maps.apple.com/?ll=' + coords + '&z=' + zoom +
        (label ? '&q=' + encodeURIComponent(label) : ''),
      geoUri: 'geo:' + coords + '?z=' + zoom +
        (label ? '&q=' + coords + '(' + encodeURIComponent(label) + ')' : '')
    };
  }

  /* Gas Mark table (common published equivalents, approximate). */
  var U4_GAS_MARKS = [
    { gas: 0.25, celsius: 110 }, { gas: 0.5, celsius: 120 },
    { gas: 1, celsius: 140 }, { gas: 2, celsius: 150 },
    { gas: 3, celsius: 165 }, { gas: 4, celsius: 180 },
    { gas: 5, celsius: 190 }, { gas: 6, celsius: 200 },
    { gas: 7, celsius: 220 }, { gas: 8, celsius: 230 },
    { gas: 9, celsius: 245 }
  ];
  function ovenTempTimeCalc(input) {
    input = input || {};
    var temp = u4Num(input.temp, 'درجة الحرارة', 0.1, 1000);
    var minutes = u4OptNum(input.minutes, 'وقت التسوية بالدقايق (اختياري)', 0, 0, 10000);
    var celsius, gasMark = null, gasExact = false;
    if (input.unit === 'celsius') celsius = temp;
    else if (input.unit === 'fahrenheit') celsius = (temp - 32) * 5 / 9;
    else if (input.unit === 'gas') {
      if (temp < 0.25 || temp > 9) err('درجة الغاز Gas Mark لازم تكون بين 0.25 و9.');
      var lower = U4_GAS_MARKS[0], upper = U4_GAS_MARKS[U4_GAS_MARKS.length - 1];
      U4_GAS_MARKS.forEach(function (row) {
        if (row.gas <= temp) lower = row;
        if (row.gas >= temp && upper.gas > row.gas) upper = row;
        if (row.gas === temp) { lower = row; upper = row; }
      });
      celsius = lower === upper ? lower.celsius
        : lower.celsius + (upper.celsius - lower.celsius) * (temp - lower.gas) / (upper.gas - lower.gas);
      gasMark = temp; gasExact = true;
    } else err('اختر وحدة الحرارة: مئوية أو فهرنهايت أو Gas Mark.');
    if (celsius < 40 || celsius > 350) {
      err('الحرارة المحوّلة (' + fmt(celsius, 0) + '°م) خارج نطاق أفران البيت المعتاد (40–350°م) — راجع الرقم والوحدة.');
    }
    if (gasMark == null) {
      var nearest = U4_GAS_MARKS[0];
      U4_GAS_MARKS.forEach(function (row) {
        if (Math.abs(row.celsius - celsius) < Math.abs(nearest.celsius - celsius)) nearest = row;
      });
      gasMark = nearest.gas;
      gasExact = Math.abs(nearest.celsius - celsius) <= 2;
    }
    var description = celsius < 140 ? 'هادية جدًا (تسوية بطيئة)'
      : celsius < 165 ? 'هادية'
      : celsius < 190 ? 'متوسطة'
      : celsius < 220 ? 'سخنة'
      : 'سخنة جدًا (تحمير سريع)';
    return {
      celsius: celsius, fahrenheit: celsius * 9 / 5 + 32,
      gasMark: gasMark, gasExact: gasExact, description: description,
      fanCelsius: celsius - 20, fanFahrenheit: (celsius - 20) * 9 / 5 + 32,
      minutes: minutes,
      checkFromMinutes: minutes > 0 ? Math.round(minutes * 0.85) : null
    };
  }

  function workShiftScheduleCalc(input) {
    input = input || {};
    var start = utilParseDate(input.startDate, 'تاريخ بداية الجدول');
    var days = Math.round(u4Num(input.days, 'عدد أيام الجدول', 1, 92));
    var patternText = capText(input.pattern, 'نمط الورديات', 2000);
    var pattern = patternText.split(/[,،;\n]/).map(function (x) { return x.trim(); })
      .filter(function (x) { return x !== ''; });
    if (!pattern.length) err('اكتب نمط الورديات — مثال: صباحي، صباحي، ليلي، إجازة.');
    if (pattern.length > 31) err('نمط الورديات أطول من 31 وردية — قصّره.');
    pattern = pattern.map(function (x) { return x.slice(0, 40); });
    var people = [];
    if (input.people != null && String(input.people).trim() !== '') {
      people = capText(input.people, 'أسماء الفريق', 5000)
        .split(/[,،;\n]/).map(function (x) { return x.trim().slice(0, 60); })
        .filter(function (x) { return x !== ''; });
      if (people.length > 100) err('عدد أسماء الفريق أكبر من 100 اسم.');
    }
    var weekdayNames = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    var entries = [], counts = {};
    for (var i = 0; i < days; i++) {
      var d = new Date(start.date.getTime() + i * 86400000);
      var iso = d.getUTCFullYear() + '-' + utilPad2(d.getUTCMonth() + 1) + '-' + utilPad2(d.getUTCDate());
      var shift = pattern[i % pattern.length];
      counts[shift] = (counts[shift] || 0) + 1;
      entries.push({
        iso: iso, weekday: weekdayNames[d.getUTCDay()], shift: shift,
        person: people.length ? people[i % people.length] : null
      });
    }
    return {
      startIso: start.iso, days: days, pattern: pattern, people: people,
      entries: entries, counts: counts
    };
  }

  /* Cooling capacity -> electrical draw via EER (BTU per watt-hour),
     with a compressor duty-cycle factor. All factors user-editable. */
  function airConditionerCostCalc(input) {
    input = input || {};
    var capacity = u4Num(input.capacity, 'قدرة التكييف', 0.1, 1000000);
    var btu;
    if (input.capacityUnit === 'btu') btu = capacity;
    else if (input.capacityUnit === 'hp') btu = capacity * 9000;
    else err('اختر وحدة القدرة: BTU أو حصان.');
    if (btu < 3000 || btu > 300000) {
      err('القدرة المحوّلة (' + fmt(btu, 0) + ' BTU) خارج النطاق المعتاد — راجع الرقم والوحدة (الحصان الواحد حوالي 9,000 BTU تقريبًا).');
    }
    var eer = u4OptNum(input.eer, 'كفاءة الطاقة EER', 11, 5, 25);
    var hoursPerDay = u4Num(input.hoursPerDay, 'ساعات التشغيل في اليوم', 0.1, 24);
    var days = Math.round(u4OptNum(input.days, 'عدد الأيام', 30, 1, 366));
    var pricePerKwh = u4Num(input.pricePerKwh, 'سعر الكيلووات ساعة', 0, 1000);
    var dutyPercent = u4OptNum(input.dutyPercent, 'نسبة شغل الكمبروسر %', 70, 10, 100);
    var wattsFull = btu / eer;
    var wattsAverage = wattsFull * dutyPercent / 100;
    var kwhPerDay = wattsAverage * hoursPerDay / 1000;
    var kwhTotal = kwhPerDay * days;
    return {
      btu: btu, hpApprox: btu / 9000, eer: eer,
      wattsFull: wattsFull, wattsAverage: wattsAverage,
      dutyPercent: dutyPercent, hoursPerDay: hoursPerDay, days: days,
      pricePerKwh: pricePerKwh,
      kwhPerDay: kwhPerDay, kwhTotal: kwhTotal,
      costPerDay: kwhPerDay * pricePerKwh, costTotal: kwhTotal * pricePerKwh
    };
  }

  /* Baker's percentage: every ingredient as % of flour weight.
     Mode grams: lines name, grams. Mode percent: lines name, percent
     (flour itself is always 100% and need not be listed). */
  function bakersPercentageCalc(input) {
    input = input || {};
    if (input.mode !== 'grams' && input.mode !== 'percent') {
      err('اختر وضع الحساب: من الجرامات للنسب، أو من النسب للجرامات.');
    }
    var flourGrams = u4Num(input.flourGrams, 'وزن الدقيق بالجرام', 1, 1000000);
    var targetDough = u4OptNum(input.targetDoughGrams, 'وزن عجين مستهدف بالجرام (اختياري)', 0, 0, 10000000);
    var lines = u4Lines(input.ingredients, 'المكونات', 50);
    var items = lines.map(function (line, idx) {
      var parts = u4SplitLine(line);
      if (parts.length !== 2) {
        err('سطر المكوّن رقم ' + (idx + 1) + ' مش مفهوم — اكتبه كده: الاسم، ' +
          (input.mode === 'grams' ? 'الجرامات (مثال: ماء، 350)' : 'النسبة % (مثال: ماء، 70)') + '.');
      }
      var name = parts[0].slice(0, 60);
      var value = u4Num(parts[1], 'قيمة «' + name + '»', 0, input.mode === 'grams' ? 1000000 : 1000);
      var grams = input.mode === 'grams' ? value : flourGrams * value / 100;
      var percent = input.mode === 'grams' ? grams / flourGrams * 100 : value;
      return { name: name, grams: grams, percent: percent };
    });
    var totalGrams = flourGrams + items.reduce(function (s, x) { return s + x.grams; }, 0);
    var totalPercent = 100 + items.reduce(function (s, x) { return s + x.percent; }, 0);
    var water = items.filter(function (x) { return /ماء|مياه|مية|water/i.test(x.name); })[0];
    var scale = targetDough > 0 ? targetDough / totalGrams : null;
    return {
      mode: input.mode, flourGrams: flourGrams, items: items,
      totalGrams: totalGrams, totalPercent: totalPercent,
      hydrationPercent: water ? water.percent : null,
      targetDoughGrams: targetDough, scaleFactor: scale,
      scaledFlourGrams: scale ? flourGrams * scale : null,
      scaledItems: scale ? items.map(function (x) {
        return { name: x.name, grams: x.grams * scale, percent: x.percent };
      }) : null
    };
  }
  /* ---- tools500 util: manual religious templates / home / family / car / grocery ----
     Religious dates, prayer times and amounts are NEVER invented here:
     every such value is typed by the user and must be verified with the
     local authority / people of knowledge. Preset checklists are declared
     editable examples, not requirements. */
  var U5_RELIGIOUS_NOTE = 'تنبيه: الأداة دي مش بتحدد تاريخًا أو موعدًا أو مبلغًا دينيًا ومش فتوى — كل القيم من إدخالك اليدوي، راجعها مع الجهة المحلية المختصة أو أهل العلم قبل ما تعتمدها.';
  function u5Int(v, what, min, max) {
    var n = u4Num(v, what, min, max);
    if (Math.floor(n) !== n) err('خانة «' + what + '» لازم تكون رقمًا صحيحًا من غير كسور.');
    return n;
  }
  function u5OptInt(v, what, fallback, min, max) {
    if (v == null || String(v).trim() === '') return fallback;
    return u5Int(v, what, min, max);
  }
  function u5OptLines(text, what, maxLines) {
    if (text == null || String(text).trim() === '') return [];
    return u4Lines(text, what, maxLines);
  }
  function u5Text(v, what, maxLen) {
    var s = String(v == null ? '' : v).trim();
    if (s.length > (maxLen || 80)) err('خانة «' + what + '» أطول من الحد المسموح (' + (maxLen || 80) + ' حرف).');
    return s;
  }
  function u5IsoOf(date) {
    return date.getUTCFullYear() + '-' + utilPad2(date.getUTCMonth() + 1) + '-' + utilPad2(date.getUTCDate());
  }
  function u5AddDays(date, days) { return new Date(date.getTime() + days * 86400000); }
  var U5_WEEKDAYS = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function u5Weekday(date) { return U5_WEEKDAYS[date.getUTCDay()]; }
  function u5ParseTime(v, what) {
    var s = String(v == null ? '' : v).trim();
    var m = /^(\d{1,2}):(\d{2})$/.exec(s);
    if (!m) err('اكتب ' + what + ' بصيغة ساعة:دقيقة من إدخالك اليدوي، مثال للصيغة بس: 04:30.');
    var hh = Number(m[1]), mm = Number(m[2]);
    if (hh > 23 || mm > 59) err(what + ' مش وقت صحيح — الساعة من 0 لـ23 والدقايق من 0 لـ59.');
    return { minutes: hh * 60 + mm, text: utilPad2(hh) + ':' + utilPad2(mm) };
  }

  /* Manual countdown: the target date is typed by the user only. */
  function ramadanCountdownManualCalc(input, todayIso) {
    input = input || {};
    if (input.targetDate == null || String(input.targetDate).trim() === '') {
      err('اكتب التاريخ اللي عايز تعدّ له بنفسك — الأداة مش بتخترع تاريخ رمضان ولا أي تاريخ ديني.');
    }
    var target = utilParseDate(input.targetDate, 'التاريخ اليدوي اللي كتبته');
    var today;
    if (todayIso != null && String(todayIso).trim() !== '') today = utilParseDate(todayIso, 'تاريخ اليوم');
    else {
      var now = new Date();
      today = utilParseDate(now.getFullYear() + '-' + utilPad2(now.getMonth() + 1) + '-' + utilPad2(now.getDate()), 'تاريخ اليوم');
    }
    var label = u5Text(input.label, 'اسم المناسبة', 60) || 'التاريخ اللي كتبته';
    var diffDays = Math.round((target.date - today.date) / 86400000);
    return {
      label: label, targetIso: target.iso, targetWeekday: u5Weekday(target.date),
      todayIso: today.iso, diffDays: diffDays,
      status: diffDays > 0 ? 'future' : diffDays === 0 ? 'today' : 'past',
      weeks: Math.floor(Math.abs(diffDays) / 7), extraDays: Math.abs(diffDays) % 7
    };
  }

  /* Manual imsakia template: every prayer time is typed by the user.
     One line = same manual times repeated for every day (declared);
     otherwise exactly one line per day. */
  function imsakiaTemplateManualCalc(input) {
    input = input || {};
    if (input.startDate == null || String(input.startDate).trim() === '') {
      err('اكتب تاريخ بداية الجدول بنفسك — الأداة مش بتخترع بداية رمضان ولا أي تاريخ ديني.');
    }
    var start = utilParseDate(input.startDate, 'تاريخ بداية الجدول اليدوي');
    var days = u5Int(input.days, 'عدد أيام الجدول', 1, 31);
    var city = u5Text(input.city, 'المدينة أو المكان', 60);
    var names = ['الفجر', 'الشروق', 'الظهر', 'العصر', 'المغرب', 'العشاء'];
    var lines = u4Lines(input.times, 'المواقيت اليدوية', 31);
    if (lines.length !== 1 && lines.length !== days) {
      err('عدد سطور المواقيت لازم يكون سطر واحد يتكرر كل الأيام، أو سطر لكل يوم (' + days + ' سطر) — انت كتبت ' + lines.length + ' سطر.');
    }
    var parsed = lines.map(function (line, idx) {
      var parts = u4SplitLine(line);
      if (parts.length !== 6) {
        err('سطر المواقيت رقم ' + (idx + 1) + ' لازم يكون 6 مواقيت بالترتيب: فجر، شروق، ظهر، عصر، مغرب، عشاء — كلها من إدخالك اليدوي.');
      }
      var times = parts.map(function (p, i) { return u5ParseTime(p, names[i] + ' في السطر رقم ' + (idx + 1)); });
      for (var i = 1; i < times.length; i++) {
        if (times[i].minutes <= times[i - 1].minutes) {
          err('مواقيت السطر رقم ' + (idx + 1) + ' مش مترتبة: ' + names[i] + ' لازم يكون بعد ' + names[i - 1] + ' — راجع إدخالك اليدوي.');
        }
      }
      return times;
    });
    var entries = [];
    for (var d = 0; d < days; d++) {
      var date = u5AddDays(start.date, d);
      var times = parsed[parsed.length === 1 ? 0 : d];
      var fastingMinutes = times[4].minutes - times[0].minutes;
      entries.push({
        day: d + 1, iso: u5IsoOf(date), weekday: u5Weekday(date),
        fajr: times[0].text, sunrise: times[1].text, dhuhr: times[2].text,
        asr: times[3].text, maghrib: times[4].text, isha: times[5].text,
        fastingMinutes: fastingMinutes, fastingHours: fastingMinutes / 60
      });
    }
    var csvLines = [['اليوم', 'التاريخ', 'اليوم الأسبوعي'].concat(names).map(csvCell).join(',')];
    entries.forEach(function (e) {
      csvLines.push([e.day, e.iso, e.weekday, e.fajr, e.sunrise, e.dhuhr, e.asr, e.maghrib, e.isha].map(csvCell).join(','));
    });
    return {
      city: city, startIso: start.iso, days: days,
      repeatedSameTimes: parsed.length === 1 && days > 1,
      entries: entries, csv: csvLines.join('\n')
    };
  }

  /* Manual fitr zakat arithmetic only: people x a value the user typed.
     The tool sets no amount and gives no ruling. */
  function fitrZakatManualCalc(input) {
    input = input || {};
    var people = u5Int(input.people, 'عدد الأفراد', 1, 1000);
    if (input.valuePerPerson == null || String(input.valuePerPerson).trim() === '') {
      err('اكتب قيمة الفرد بنفسك من مصدرك المحلي الموثوق — الأداة مش بتحدد قيمة زكاة الفطر.');
    }
    var valuePerPerson = u4Num(input.valuePerPerson, 'قيمة الفرد اليدوية', 0.01, 10000000);
    var extra = u4OptNum(input.extra, 'زيادة اختيارية من عندك', 0, 0, 100000000);
    var currency = u5Text(input.currency, 'العملة', 20) || 'جنيه';
    var base = people * valuePerPerson;
    return {
      people: people, valuePerPerson: valuePerPerson, extra: extra,
      currency: currency, base: base, total: base + extra
    };
  }

  function sadaqahBudgetPlannerCalc(input) {
    input = input || {};
    var income = u4Num(input.monthlyIncome, 'الدخل الشهري', 0.01, 1000000000);
    var percent = u4OptNum(input.percent, 'نسبة الصدقة من الدخل %', 0, 0, 100);
    var fixed = u4OptNum(input.fixedAmount, 'مبلغ شهري ثابت (اختياري)', 0, 0, 1000000000);
    if (percent <= 0 && fixed <= 0) err('اكتب نسبة من الدخل أو مبلغًا شهريًا ثابتًا — واحد منهم على الأقل.');
    if (fixed > income) err('المبلغ الثابت أكبر من دخلك الشهري — راجع الأرقام.');
    var months = u5OptInt(input.months, 'عدد شهور الخطة', 12, 1, 120);
    var goal = u4OptNum(input.goalAmount, 'هدف إجمالي (اختياري)', 0, 0, 10000000000);
    var monthly = fixed > 0 ? fixed : income * percent / 100;
    var allocLines = u5OptLines(input.allocations, 'توزيع الصدقة', 20);
    var allocations = allocLines.map(function (line, idx) {
      var parts = u4SplitLine(line);
      if (parts.length !== 2) err('سطر التوزيع رقم ' + (idx + 1) + ' اكتبه كده: البند، النسبة % (مثال: أسر محتاجة، 50).');
      var pct = u4Num(parts[1], 'نسبة «' + parts[0] + '»', 0.01, 100);
      return { name: parts[0].slice(0, 60), percent: pct, amount: monthly * pct / 100 };
    });
    var allocTotal = allocations.reduce(function (s, a) { return s + a.percent; }, 0);
    if (allocations.length && Math.abs(allocTotal - 100) > 0.01) {
      err('نسب توزيع الصدقة مجموعها ' + fmt(allocTotal) + '% ولازم تكمل 100% بالظبط.');
    }
    return {
      monthlyIncome: income, percent: percent, fixedAmount: fixed,
      monthly: monthly, percentOfIncome: monthly / income * 100,
      remainingIncome: income - monthly, months: months,
      totalPlan: monthly * months, yearly: monthly * 12,
      goalAmount: goal,
      monthsToGoal: goal > 0 ? Math.ceil(goal / monthly) : null,
      allocations: allocations
    };
  }

  var U5_CHORE_PRESETS = {
    none: [],
    basic: [
      { name: 'غسيل الأطباق وترتيب المطبخ', perWeek: 7 },
      { name: 'كنس ومسح الأرضيات', perWeek: 2 },
      { name: 'تنضيف الحمام', perWeek: 2 },
      { name: 'الغسيل ونشره وطيّه', perWeek: 2 },
      { name: 'إخراج القمامة', perWeek: 3 },
      { name: 'ترتيب غرف النوم والمعيشة', perWeek: 3 }
    ],
    full: [
      { name: 'غسيل الأطباق وترتيب المطبخ', perWeek: 7 },
      { name: 'كنس ومسح الأرضيات', perWeek: 3 },
      { name: 'تنضيف الحمام', perWeek: 3 },
      { name: 'الغسيل ونشره وطيّه', perWeek: 3 },
      { name: 'كي الملابس', perWeek: 1 },
      { name: 'إخراج القمامة', perWeek: 4 },
      { name: 'ترتيب غرف النوم والمعيشة', perWeek: 4 },
      { name: 'تنضيف التلاجة ومراجعة الأكل', perWeek: 1 },
      { name: 'مسح الأسطح والتراب', perWeek: 2 },
      { name: 'شراء طلبات البيت', perWeek: 2 }
    ]
  };
  function householdChoresScheduleCalc(input) {
    input = input || {};
    var peopleText = capText(input.people, 'أسماء أفراد البيت', 5000);
    var people = peopleText.split(/[,،;\n]/).map(function (x) { return x.trim().slice(0, 40); })
      .filter(function (x) { return x !== ''; });
    if (!people.length) err('اكتب اسم واحد على الأقل من أفراد البيت.');
    if (people.length > 20) err('عدد الأفراد أكبر من 20 — الحد الأقصى للأداة دي.');
    var preset = U5_CHORE_PRESETS[input.preset];
    if (!preset) err('اختر قائمة مهام: أساسية، شاملة، أو من غير جاهز (مهامك انت بس).');
    var chores = preset.map(function (c) { return { name: c.name, perWeek: c.perWeek, source: 'مثال جاهز قابل للتعديل' }; });
    u5OptLines(input.customChores, 'مهامك الإضافية', 40).forEach(function (line, idx) {
      var parts = u4SplitLine(line);
      if (parts.length > 2) err('سطر المهمة رقم ' + (idx + 1) + ' اكتبه كده: المهمة، كام مرة في الأسبوع (مثال: سقي الزرع، 3).');
      var perWeek = parts.length === 2 ? u5Int(parts[1], 'مرات «' + parts[0] + '» في الأسبوع', 1, 7) : 1;
      chores.push({ name: parts[0].slice(0, 80), perWeek: perWeek, source: 'من إدخالك' });
    });
    if (!chores.length) err('مفيش مهام — اختر قائمة جاهزة أو اكتب مهامك بنفسك.');
    if (chores.length > 50) err('عدد المهام أكبر من 50 — قلّلها.');
    var weeks = u5OptInt(input.weeks, 'عدد الأسابيع في الجدول', 1, 1, 8);
    var days = [U5_WEEKDAYS[6]].concat(U5_WEEKDAYS.slice(0, 6)); /* السبت..الجمعة */
    var schedule = days.map(function (day) { return { day: day, tasks: [] }; });
    var counts = {};
    people.forEach(function (p) { counts[p] = 0; });
    var turn = 0;
    chores.forEach(function (chore) {
      for (var k = 0; k < chore.perWeek; k++) {
        var dayIdx = Math.floor(k * 7 / chore.perWeek);
        var person = people[turn % people.length];
        turn++;
        counts[person]++;
        schedule[dayIdx].tasks.push({ chore: chore.name, person: person, source: chore.source });
      }
    });
    return {
      people: people, preset: input.preset, chores: chores, weeks: weeks,
      schedule: schedule, counts: counts,
      totalTasksPerWeek: chores.reduce(function (s, c) { return s + c.perWeek; }, 0)
    };
  }

  var U5_NEWBORN_SECTIONS = {
    clothing: { label: 'ملابس', items: ['أطقم داخلية قطنية (5–7)', 'أطقم خارجية (4–6)', 'جوارب وقفازات خفيفة', 'قبعة قطنية', 'بطانية خفيفة وبطانية تقيلة حسب الجو'] },
    feeding: { label: 'رضاعة وتغذية', items: ['فوط قماش للتجشؤ (6)', 'وسادة رضاعة (اختيارية)', 'لو هتستخدمي ببرونة: ببرونات وفرشة تنضيف — النوع والكمية حسب إرشاد الطبيب', 'كريم عناية حسب إرشاد الطبيب أو الصيدلي'] },
    sleep: { label: 'نوم', items: ['سرير أو مهد آمن بمرتبة ثابتة', 'ملايات قطنية (2–3)', 'كيس نوم للرضع أو بطانية مناسبة للجو', 'إضاءة ليلية خفيفة'] },
    hygiene: { label: 'نضافة وعناية', items: ['حفاضات مقاس حديثي الولادة (كمية بداية)', 'مناديل مبللة أو قطن ومية', 'كريم حفاض حسب إرشاد الطبيب أو الصيدلي', 'حوض استحمام صغير وفوطة ناعمة', 'مقص أظافر أطفال وشفاط أنف'] },
    documents: { label: 'أوراق ومشاوير', items: ['شنطة خروج فيها غيار وحفاضات', 'ملف لأوراق المولود والتطعيمات', 'كرسي عربية للرضع لو بتسافروا بالعربية', 'قائمة أرقام مهمة: الطبيب وأقرب مستشفى'] }
  };
  function newbornChecklistCalc(input) {
    input = input || {};
    var keys = Object.keys(U5_NEWBORN_SECTIONS).filter(function (k) { return !!input[k]; });
    var extra = u5OptLines(input.extraItems, 'بنودك الإضافية', 50)
      .map(function (x) { return x.slice(0, 100); });
    if (!keys.length && !extra.length) err('اختر قسم واحد على الأقل من القائمة أو اكتب بنودك بنفسك.');
    var sections = keys.map(function (k) {
      return { key: k, label: U5_NEWBORN_SECTIONS[k].label, items: U5_NEWBORN_SECTIONS[k].items.slice() };
    });
    if (extra.length) sections.push({ key: 'extra', label: 'بنودك الإضافية', items: extra });
    return {
      sections: sections,
      totalItems: sections.reduce(function (s, x) { return s + x.items.length; }, 0)
    };
  }

  var U5_TRIP_TYPES = {
    general: { label: 'سفر عام', extras: ['شاحن موبايل وباور بانك', 'سماعات', 'كيس للملابس المتسخة'] },
    beach: { label: 'بحر ومصيف', extras: ['ملابس سباحة وفوطة بحر', 'واقي شمس ونضارة شمس', 'شبشب بحر', 'كيس ضد المية للموبايل'] },
    business: { label: 'شغل ومؤتمرات', extras: ['ملابس رسمية وجزمة رسمية', 'لاب توب وشاحنه', 'أوراق الشغل وبطاقات تعريف', 'مكواة سفر صغيرة (اختيارية)'] },
    family: { label: 'عائلي مع أطفال', extras: ['غيار إضافي لكل طفل في شنطة اليد', 'سناكس ومية للأطفال', 'ألعاب صغيرة أو كتاب تلوين', 'أدوية الأطفال الموصوفة من طبيبهم'] }
  };
  function travelPackingChecklistCalc(input) {
    input = input || {};
    var days = u5Int(input.days, 'عدد أيام السفر', 1, 90);
    var travelers = u5OptInt(input.travelers, 'عدد المسافرين', 1, 1, 20);
    var trip = U5_TRIP_TYPES[input.tripType];
    if (!trip) err('اختر نوع الرحلة: عام، بحر، شغل، أو عائلي.');
    var perPerson = Math.min(days + 1, 14);
    var sections = [
      { label: 'أوراق وفلوس', items: ['بطاقة شخصية / جواز سفر حسب وجهتك', 'تذاكر وحجوزات (نسخة على الموبايل ونسخة ورقية)', 'كارت بنكي وكاش بسيط', 'عنوان مكان الإقامة مكتوب'] },
      { label: 'ملابس (للفرد الواحد)', items: [
        'ملابس داخلية × ' + perPerson, 'تيشيرتات / قمصان × ' + Math.min(days, 10),
        'بنطلونات أو جيبات × ' + Math.max(1, Math.ceil(days / 3)),
        'بيجامة × ' + Math.max(1, Math.ceil(days / 4)),
        'جاكيت خفيف حسب جو وجهتك', 'جزمة مريحة للمشي وجزمة إضافية'] },
      { label: 'عناية شخصية', items: ['فرشة ومعجون أسنان', 'شامبو وصابون أو بدائل سفر', 'مزيل عرق وعطر صغير', 'أدويتك الموصوفة من طبيبك بكمية تكفي الرحلة وزيادة يومين'] },
      { label: 'إلكترونيات', items: ['شاحن موبايل وكابل', 'باور بانك مشحون', 'محول فيشة لو مسافر بره بلدك'] },
      { label: 'خاص بنوع رحلتك: ' + trip.label, items: trip.extras.slice() }
    ];
    var extra = u5OptLines(input.extraItems, 'بنودك الإضافية', 50)
      .map(function (x) { return x.slice(0, 100); });
    if (extra.length) sections.push({ label: 'بنودك الإضافية', items: extra });
    return {
      days: days, travelers: travelers, tripType: input.tripType, tripLabel: trip.label,
      sections: sections,
      totalItems: sections.reduce(function (s, x) { return s + x.items.length; }, 0)
    };
  }

  var U5_SCHOOL_STAGES = {
    primary: { label: 'ابتدائي', items: [
      ['شنطة مدرسة خفيفة بحزامين', 1], ['كراسات مسطرة ومربعات', 6], ['أقلام رصاص', 6],
      ['أستيكة وبراية', 2], ['مسطرة 20 سم', 1], ['ألوان خشب', 1], ['مقلمة', 1],
      ['زمزمية مية ولانش بوكس', 1], ['ملف أو حافظة أوراق', 1]] },
    prep: { label: 'إعدادي', items: [
      ['شنطة مدرسة', 1], ['كشاكيل للمواد', 8], ['أقلام جاف أزرق وأسود', 6],
      ['أقلام رصاص وأستيكة وبراية', 3], ['مسطرة ومثلث ومنقلة وبرجل', 1],
      ['آلة حاسبة حسب ما تسمح بيه المدرسة', 1], ['مقلمة وملف أوراق', 1], ['زمزمية مية', 1]] },
    secondary: { label: 'ثانوي', items: [
      ['شنطة أو حقيبة كتب', 1], ['كشاكيل أو ملازم للمواد', 8], ['أقلام جاف', 6],
      ['أقلام رصاص وأستيكة', 3], ['أدوات هندسية كاملة', 1],
      ['آلة حاسبة علمية حسب ما تسمح بيه المدرسة', 1], ['ملف أو منظم أوراق', 1], ['زمزمية مية', 1]] }
  };
  function schoolSuppliesChecklistCalc(input) {
    input = input || {};
    var stage = U5_SCHOOL_STAGES[input.stage];
    if (!stage) err('اختر المرحلة: ابتدائي، إعدادي، أو ثانوي.');
    var students = u5OptInt(input.students, 'عدد الطلاب', 1, 1, 50);
    var budgetPerStudent = u4OptNum(input.budgetPerStudent, 'ميزانية تقديرية للطالب (اختياري)', 0, 0, 10000000);
    var items = stage.items.map(function (pair) {
      return { name: pair[0], perStudent: pair[1], total: pair[1] * students };
    });
    u5OptLines(input.extraItems, 'بنودك الإضافية', 50).forEach(function (line, idx) {
      var parts = u4SplitLine(line);
      if (parts.length > 2) err('سطر البند رقم ' + (idx + 1) + ' اكتبه كده: البند، الكمية للطالب (مثال: كراسة رسم، 2).');
      var qty = parts.length === 2 ? u5Int(parts[1], 'كمية «' + parts[0] + '» للطالب', 1, 1000) : 1;
      items.push({ name: parts[0].slice(0, 100), perStudent: qty, total: qty * students });
    });
    return {
      stage: input.stage, stageLabel: stage.label, students: students, items: items,
      totalPieces: items.reduce(function (s, x) { return s + x.total; }, 0),
      budgetPerStudent: budgetPerStudent,
      budgetTotal: budgetPerStudent > 0 ? budgetPerStudent * students : null
    };
  }

  function pocketMoneyPlannerCalc(input) {
    input = input || {};
    var amount = u4Num(input.amountPerChild, 'المصروف للطفل في المرة', 0.01, 1000000);
    if (input.period !== 'weekly' && input.period !== 'monthly') err('اختر المصروف أسبوعي ولا شهري.');
    var children = u5OptInt(input.children, 'عدد الأطفال', 1, 1, 50);
    var periods = u5OptInt(input.periods, 'عدد المرات في الخطة', input.period === 'weekly' ? 12 : 6, 1, 260);
    var savePercent = u4OptNum(input.savePercent, 'نسبة الادخار من المصروف %', 0, 0, 100);
    var goalPerChild = u4OptNum(input.goalPerChild, 'هدف ادخار للطفل (اختياري)', 0, 0, 100000000);
    var savePerPeriod = amount * savePercent / 100;
    var perYearPeriods = input.period === 'weekly' ? 52 : 12;
    return {
      amountPerChild: amount, period: input.period,
      periodLabel: input.period === 'weekly' ? 'أسبوع' : 'شهر',
      children: children, periods: periods, savePercent: savePercent,
      savePerPeriod: savePerPeriod, spendPerPeriod: amount - savePerPeriod,
      totalPerPeriodAllChildren: amount * children,
      totalPlan: amount * children * periods,
      savedPerChildPlan: savePerPeriod * periods,
      yearlyAllChildren: amount * children * perYearPeriods,
      goalPerChild: goalPerChild,
      periodsToGoal: goalPerChild > 0 && savePerPeriod > 0 ? Math.ceil(goalPerChild / savePerPeriod) : null
    };
  }

  function carOwnershipCostCalc(input) {
    input = input || {};
    var price = u4Num(input.purchasePrice, 'سعر شراء العربية', 0.01, 10000000000);
    var years = u4Num(input.years, 'عدد سنين الاستخدام', 0.25, 50);
    var resale = u4OptNum(input.resaleValue, 'قيمة البيع المتوقعة بعد المدة (اختياري)', 0, 0, 10000000000);
    if (resale > price) err('قيمة البيع المتوقعة أكبر من سعر الشراء — راجع الأرقام.');
    var fuelMonthly = u4OptNum(input.fuelMonthly, 'بنزين / شحن شهريًا', 0, 0, 10000000);
    var parkingMonthly = u4OptNum(input.parkingMonthly, 'جراج / ركن شهريًا', 0, 0, 10000000);
    var otherMonthly = u4OptNum(input.otherMonthly, 'مصاريف شهرية أخرى', 0, 0, 10000000);
    var maintenanceYearly = u4OptNum(input.maintenanceYearly, 'صيانة وكاوتش سنويًا', 0, 0, 100000000);
    var insuranceYearly = u4OptNum(input.insuranceYearly, 'تأمين سنويًا', 0, 0, 100000000);
    var registrationYearly = u4OptNum(input.registrationYearly, 'ترخيص وضرائب ورسوم سنويًا', 0, 0, 100000000);
    var kmPerYear = u4OptNum(input.kmPerYear, 'كيلومتراتك في السنة (اختياري)', 0, 0, 1000000);
    var depreciation = price - resale;
    var runningYearly = (fuelMonthly + parkingMonthly + otherMonthly) * 12 +
      maintenanceYearly + insuranceYearly + registrationYearly;
    var totalCost = depreciation + runningYearly * years;
    return {
      purchasePrice: price, years: years, resaleValue: resale,
      depreciation: depreciation, depreciationPerYear: depreciation / years,
      runningYearly: runningYearly, runningMonthly: runningYearly / 12,
      totalCost: totalCost, costPerYear: totalCost / years,
      costPerMonth: totalCost / (years * 12),
      kmPerYear: kmPerYear,
      costPerKm: kmPerYear > 0 ? totalCost / (kmPerYear * years) : null
    };
  }

  var U5_HOME_PRESET = [
    { name: 'تنضيف فلاتر التكييف', everyMonths: 1 },
    { name: 'مراجعة كاوتش العربية وضغطه (لو عندك عربية)', everyMonths: 1 },
    { name: 'تنضيف فلتر الغسالة', everyMonths: 3 },
    { name: 'مراجعة تسريبات الحنفيات والسيفونات', everyMonths: 3 },
    { name: 'تنضيف شفاط المطبخ والفلاتر', everyMonths: 3 },
    { name: 'مراجعة بطاريات كاشف الدخان (لو موجود)', everyMonths: 6 },
    { name: 'صيانة التكييف الشاملة', everyMonths: 12 },
    { name: 'دهان وترميمات بسيطة', everyMonths: 12 }
  ];
  function homeMaintenancePlannerCalc(input) {
    input = input || {};
    var start = input.startDate && String(input.startDate).trim() !== ''
      ? utilParseDate(input.startDate, 'تاريخ بداية الخطة')
      : null;
    if (!start) {
      var now = new Date();
      start = utilParseDate(now.getFullYear() + '-' + utilPad2(now.getMonth() + 1) + '-' + utilPad2(now.getDate()), 'تاريخ بداية الخطة');
    }
    var horizon = u5OptInt(input.horizonMonths, 'مدة الخطة بالشهور', 12, 1, 36);
    var tasks = [];
    if (input.includePreset) {
      U5_HOME_PRESET.forEach(function (t) {
        tasks.push({ name: t.name, everyMonths: t.everyMonths, lastIso: null, source: 'مثال جاهز قابل للتعديل' });
      });
    }
    u5OptLines(input.customTasks, 'مهامك الإضافية', 50).forEach(function (line, idx) {
      var parts = u4SplitLine(line);
      if (parts.length < 2 || parts.length > 3) {
        err('سطر المهمة رقم ' + (idx + 1) + ' اكتبه كده: المهمة، كل كام شهر، واختياريًا آخر مرة اتعملت YYYY-MM-DD (مثال: تنضيف الخزان، 6).');
      }
      var every = u5Int(parts[1], 'تكرار «' + parts[0] + '» بالشهور', 1, 60);
      var lastIso = null;
      if (parts.length === 3) lastIso = utilParseDate(parts[2], 'آخر مرة اتعملت «' + parts[0] + '»').iso;
      tasks.push({ name: parts[0].slice(0, 100), everyMonths: every, lastIso: lastIso, source: 'من إدخالك' });
    });
    if (!tasks.length) err('فعّل القائمة الجاهزة أو اكتب مهامك بنفسك — مفيش مهام لحد دلوقتي.');
    if (tasks.length > 60) err('عدد المهام أكبر من 60 — قلّلها.');
    function addMonths(date, months) {
      var d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate(), 12));
      return d;
    }
    var horizonEnd = addMonths(start.date, horizon);
    var occurrences = [];
    tasks.forEach(function (task) {
      var base = task.lastIso ? utilParseDate(task.lastIso, 'آخر مرة').date : start.date;
      var due = addMonths(base, task.everyMonths);
      var guard = 0;
      while (due <= horizonEnd && guard < 100) {
        if (due >= start.date) {
          occurrences.push({
            name: task.name, everyMonths: task.everyMonths, source: task.source,
            dueIso: u5IsoOf(due), weekday: u5Weekday(due),
            overdueAtStart: false
          });
        }
        due = addMonths(due, task.everyMonths);
        guard++;
      }
      if (task.lastIso && addMonths(base, task.everyMonths) < start.date) {
        occurrences.push({
          name: task.name, everyMonths: task.everyMonths, source: task.source,
          dueIso: u5IsoOf(addMonths(base, task.everyMonths)),
          weekday: u5Weekday(addMonths(base, task.everyMonths)),
          overdueAtStart: true
        });
      }
    });
    occurrences.sort(function (a, b) { return a.dueIso < b.dueIso ? -1 : a.dueIso > b.dueIso ? 1 : 0; });
    return {
      startIso: start.iso, horizonMonths: horizon, horizonEndIso: u5IsoOf(horizonEnd),
      tasks: tasks, occurrences: occurrences,
      overdueCount: occurrences.filter(function (o) { return o.overdueAtStart; }).length
    };
  }

  function groceryListBudgetCalc(input) {
    input = input || {};
    var budget = u4OptNum(input.budget, 'ميزانيتك (اختياري — 0 لو من غير ميزانية)', 0, 0, 1000000000);
    var lines = u4Lines(input.items, 'قائمة المشتريات', 200);
    var items = lines.map(function (line, idx) {
      var parts = u4SplitLine(line);
      if (parts.length < 1 || parts.length > 4) {
        err('سطر الصنف رقم ' + (idx + 1) + ' اكتبه كده: الصنف، الكمية، سعر الوحدة، القسم (اختياري) — مثال: أرز، 2، 35، بقوليات وحبوب.');
      }
      var qty = parts.length >= 2 ? u4Num(parts[1], 'كمية «' + parts[0] + '»', 0.01, 100000) : 1;
      var unitPrice = null;
      if (parts.length >= 3 && parts[2] !== '-' && parts[2] !== '') {
        unitPrice = u4Num(parts[2], 'سعر وحدة «' + parts[0] + '»', 0, 10000000);
      }
      var category = parts.length === 4 ? parts[3].slice(0, 40) : 'من غير قسم';
      return {
        name: parts[0].slice(0, 100), qty: qty, unitPrice: unitPrice,
        category: category, lineTotal: unitPrice == null ? null : qty * unitPrice
      };
    });
    var pricedTotal = items.reduce(function (s, x) { return s + (x.lineTotal || 0); }, 0);
    var unpricedCount = items.filter(function (x) { return x.unitPrice == null; }).length;
    var byCategory = {};
    items.forEach(function (x) {
      if (!byCategory[x.category]) byCategory[x.category] = { category: x.category, items: 0, total: 0 };
      byCategory[x.category].items++;
      byCategory[x.category].total += x.lineTotal || 0;
    });
    var csvLines = [['الصنف', 'الكمية', 'سعر الوحدة', 'الإجمالي', 'القسم'].map(csvCell).join(',')];
    items.forEach(function (x) {
      csvLines.push([x.name, x.qty, x.unitPrice == null ? '' : x.unitPrice,
        x.lineTotal == null ? '' : x.lineTotal, x.category].map(csvCell).join(','));
    });
    return {
      budget: budget, items: items, pricedTotal: pricedTotal,
      unpricedCount: unpricedCount,
      categories: Object.keys(byCategory).map(function (k) { return byCategory[k]; }),
      remaining: budget > 0 ? budget - pricedTotal : null,
      overBudget: budget > 0 && pricedTotal > budget,
      csv: csvLines.join('\n')
    };
  }
  /*__MORE_LOGIC__*/

  var TOOLS = [
    { id: 'password-generator', cat: 'util', name: 'مولّد كلمات سر قوية', desc: 'كلمات سر عشوائية آمنة من متصفحك، مع تقدير قوتها.',
      keywords: 'password generator strong secure كلمة سر قوية عشوائي',
      fields: [F('length', 'الطول', 'range', { min: 6, max: 64, value: 16 }),
        F('count', 'العدد', 'number', { min: 1, max: 50, value: 5 }),
        F('lower', 'حروف صغيرة a-z', 'checkbox', { value: true }),
        F('upper', 'حروف كبيرة A-Z', 'checkbox', { value: true }),
        F('digits', 'أرقام 0-9', 'checkbox', { value: true }),
        F('symbols', 'رموز !@#$', 'checkbox', { value: true })],
      run: function (v) {
        var r = passwordGenerate(v);
        var strength = r.entropy >= 100 ? 'قوية جدًا' : r.entropy >= 70 ? 'قوية' : r.entropy >= 45 ? 'متوسطة' : 'ضعيفة — زوّد الطول';
        return { text: r.passwords.join('\n'), note: 'قوة التخمين التقريبية: ' + r.entropy + ' بت (' + strength + '). متشاركش كلمة السر مع حد.' };
      } },
    { id: 'uuid-generator', cat: 'util', name: 'مولّد UUID', desc: 'معرفات فريدة v4 بعشوائية آمنة من المتصفح.',
      keywords: 'uuid guid generator unique معرف فريد',
      fields: [F('count', 'العدد', 'number', { min: 1, max: 100, value: 5 }),
        F('uppercase', 'حروف كبيرة', 'checkbox'),
        F('hyphens', 'إظهار الشرطات', 'checkbox', { value: true })],
      run: function (v) { return { text: uuidGenerate(v.count, v.uppercase, v.hyphens).join('\n') }; } },
    { id: 'timestamp-converter', cat: 'util', name: 'محول الطابع الزمني', desc: 'حوّل Unix Timestamp لتاريخ مفهوم والعكس.',
      keywords: 'unix timestamp epoch convert date وقت تاريخ',
      fields: [SEL('mode', 'الاتجاه', [OPT('toDate', 'طابع زمني ← تاريخ'), OPT('toUnix', 'تاريخ ← طابع زمني')], 'toDate'),
        F('value', 'الطابع الزمني', 'text', { dir: 'ltr', placeholder: 'مثال: 1766131200' }),
        SEL('unit', 'الوحدة', [OPT('auto', 'تلقائي'), OPT('s', 'ثوانٍ'), OPT('ms', 'مللي ثانية')], 'auto'),
        F('date', 'التاريخ والوقت', 'datetime-local')],
      run: function (v) {
        if (v.mode === 'toUnix') {
          var r = dateToTimestamp(v.date);
          return { text: 'بالثواني: ' + r.seconds + '\nبالمللي ثانية: ' + r.milliseconds + '\nISO: ' + r.iso };
        }
        var d = timestampToDate(v.value, v.unit);
        return { text: 'بالتوقيت المحلي: ' + d.toLocaleString('ar-EG') + '\nUTC: ' + d.toUTCString() + '\nISO: ' + d.toISOString() };
      } },
    { id: 'unit-converter', cat: 'util', name: 'محول الوحدات', desc: 'طول ووزن وحرارة وبيانات — تحويل فوري دقيق.',
      keywords: 'unit converter length weight temperature data تحويل وحدات متر كيلو',
      fields: [SEL('category', 'الفئة', [OPT('length', 'طول'), OPT('weight', 'وزن'), OPT('temperature', 'حرارة'), OPT('data', 'بيانات')], 'length'),
        F('value', 'القيمة', 'number', { value: 1, step: 'any' }),
        F('from', 'من (اكتب رمز الوحدة)', 'text', { dir: 'ltr', value: 'm', hint: 'طول: mm cm m km in ft yd mi · وزن: g kg t lb oz · حرارة: c f k · بيانات: B KB MB GB TB' }),
        F('to', 'إلى (اكتب رمز الوحدة)', 'text', { dir: 'ltr', value: 'cm' })],
      run: function (v) {
        var r = unitConvert(v.category, v.value, String(v.from).trim(), String(v.to).trim());
        return { text: fmt(num(v.value, 'القيمة'), 6) + ' ' + v.from + ' = ' + fmt(r, 6) + ' ' + v.to };
      } },
    { id: 'percentage-calculator', cat: 'util', name: 'حاسبة النسبة المئوية', desc: 'نسبة من قيمة، أو قيمة تساوي كام %، أو نسبة الزيادة والنقصان.',
      keywords: 'percentage calculator percent نسبة مئوية زيادة خصم',
      fields: [SEL('mode', 'نوع الحساب', [OPT('of', 'كام % من قيمة؟'), OPT('what', 'قيمة تساوي كام % من قيمة؟'), OPT('change', 'نسبة الزيادة / النقصان')], 'of'),
        F('a', 'القيمة الأولى', 'number', { value: 15, step: 'any', hint: 'في «كام % من»: النسبة · في الباقي: القيمة الأصلية' }),
        F('b', 'القيمة الثانية', 'number', { value: 200, step: 'any' })],
      run: function (v) { return { text: percentageCalc(v.mode, v.a, v.b).label }; } },
    { id: 'age-calculator', cat: 'util', name: 'حاسبة العمر', desc: 'عمرك بالسنين والشهور والأيام، وميعاد عيد ميلادك الجاي.',
      keywords: 'age calculator birthday عمر سن عيد ميلاد',
      fields: [F('birth', 'تاريخ الميلاد', 'date', { wide: true })],
      run: function (v) {
        var r = ageCalc(v.birth);
        return { text: 'العمر: ' + r.years + ' سنة و' + r.months + ' شهر و' + r.days + ' يوم\n' +
          'إجمالي الأيام: ' + fmt(r.totalDays, 0) + ' يوم\n' +
          'عيد الميلاد الجاي: ' + r.nextBirthday.toLocaleDateString('ar-EG') + ' (بعد ' + r.daysToBirthday + ' يوم)' };
      } },
    { id: 'date-difference', cat: 'util', name: 'فرق التواريخ', desc: 'الفرق بين تاريخين بالأيام والأسابيع والشهور التقريبية.',
      keywords: 'date difference days between فرق تواريخ ايام',
      fields: [F('start', 'تاريخ البداية', 'date'), F('end', 'تاريخ النهاية', 'date')],
      run: function (v) {
        var r = dateDiff(v.start, v.end);
        return { text: 'الفرق: ' + fmt(r.days, 0) + ' يوم\n= ' + fmt(r.weeks, 1) + ' أسبوع\n≈ ' +
          fmt(r.monthsApprox, 1) + ' شهر (تقريبي)\n≈ ' + fmt(r.yearsApprox, 2) + ' سنة (تقريبي)' };
      } },

{ id: 'bmi-calculator', cat: 'util', name: 'حاسبة مؤشر كتلة الجسم BMI', desc: 'مؤشر كتلة الجسم وتصنيفه ونطاق الوزن الصحي لطولك.',
  keywords: 'bmi body mass index weight height مؤشر كتلة الجسم وزن طول سمنة نحافة',
  fields: [F('weight', 'الوزن (كيلوجرام)', 'number', { value: 70, step: 'any', min: 1, max: 1000 }),
    F('height', 'الطول (سنتيمتر)', 'number', { value: 170, step: 'any', min: 30, max: 300, hint: 'بالسنتيمتر — يعني 170 مش 1.70' })],
  run: function (v) {
    var r = bmiCalc(v.weight, v.height);
    return { text: 'مؤشر كتلة الجسم (BMI): ' + fmt(r.bmi, 1) + '\nالتصنيف: ' + r.category +
      '\nنطاق الوزن الصحي لطولك (' + fmt(r.heightCm, 0) + ' سم): من ' + fmt(r.healthyMinKg, 1) +
      ' إلى ' + fmt(r.healthyMaxKg, 1) + ' كيلوجرام',
      note: 'دي معلومة عامة للاسترشاد فقط ومش نصيحة طبية — المؤشر مش بيفرّق بين العضلات والدهون. لو قلقان على صحتك كلّم طبيب.' };
  } },
{ id: 'aspect-ratio', cat: 'util', name: 'حاسبة نسبة الأبعاد', desc: 'بسّط نسبة العرض للارتفاع (16:9 مثلًا) واحسب المقاس الجديد بنفس النسبة.',
  keywords: 'aspect ratio resize scale dimensions نسبة ابعاد مقاس فيديو صورة تصغير تكبير',
  fields: [F('width', 'العرض الأصلي', 'number', { value: 1920, step: 'any' }),
    F('height', 'الارتفاع الأصلي', 'number', { value: 1080, step: 'any' }),
    F('targetWidth', 'العرض المستهدف (اختياري)', 'number', { value: 1280, step: 'any', hint: 'اكتب العرض أو الارتفاع المستهدف — واحد بس' }),
    F('targetHeight', 'الارتفاع المستهدف (اختياري)', 'number', { step: 'any' })],
  run: function (v) {
    var r = aspectRatioCalc(v.width, v.height, v.targetWidth, v.targetHeight);
    var lines = ['النسبة المبسطة: ' + r.ratioText,
      'النسبة العشرية: ' + fmt(r.ratio, 4) + ' : 1',
      'الاتجاه: ' + r.orientation];
    if (r.scaled) {
      lines.push('', 'المقاس الجديد بنفس النسبة: ' + fmt(r.scaled.width, 2) + ' × ' + fmt(r.scaled.height, 2) +
        '  (مقرّب: ' + fmt(Math.round(r.scaled.width), 0) + ' × ' + fmt(Math.round(r.scaled.height), 0) + ')');
    }
    return { text: lines.join('\n') };
  } },
{ id: 'random-picker', cat: 'util', name: 'الاختيار العشوائي والقرعة', desc: 'اختر فائزًا من قائمة أسماء أو ولّد أرقامًا عشوائية — بعشوائية آمنة من المتصفح.',
  keywords: 'random picker winner draw raffle numbers قرعة فائز اختيار عشوائي سحب ارقام',
  fields: [SEL('mode', 'نوع القرعة', [OPT('winner', 'اختيار فائز من قائمة'), OPT('numbers', 'أرقام عشوائية')], 'winner'),
    F('names', 'الأسماء (كل اسم في سطر)', 'textarea', { wide: true, value: 'أحمد\nسارة\nمحمود\nنور', hint: 'تُستخدم في وضع اختيار الفائز' }),
    F('count', 'عدد الأرقام', 'number', { value: 5, min: 1, max: 1000 }),
    F('min', 'أصغر رقم', 'number', { value: 1, step: '1' }),
    F('max', 'أكبر رقم', 'number', { value: 100, step: '1' }),
    F('unique', 'أرقام مختلفة من غير تكرار', 'checkbox', { value: true })],
  run: function (v) {
    if (v.mode === 'numbers') {
      var r = randomNumbers(v.count, v.min, v.max, v.unique);
      return { text: r.numbers.join('\n'),
        note: 'اتولّد ' + r.count + ' رقم بين ' + fmt(r.min, 0) + ' و' + fmt(r.max, 0) + (r.unique ? ' من غير تكرار.' : '.') };
    }
    var w = randomPickWinner(v.names);
    return { text: 'الفائز: ' + w.winner, note: 'اتختار عشوائيًا من ' + w.count + ' اسم بعشوائية آمنة (Crypto).' };
  } },
{ id: 'timezone-converter', cat: 'util', name: 'محول المناطق الزمنية', desc: 'حوّل أي وقت بين القاهرة والرياض ولندن ونيويورك وغيرها — مع مراعاة التوقيت الصيفي.',
  keywords: 'timezone converter world clock time zone تحويل وقت منطقة زمنية توقيت القاهرة الرياض لندن نيويورك',
  fields: [F('datetime', 'التاريخ والوقت', 'datetime-local', { wide: true, value: '2026-12-19T12:00' }),
    SEL('from', 'من المنطقة الزمنية', TIMEZONES.map(function (z) { return OPT(z.value, z.label); }), 'Africa/Cairo'),
    SEL('to', 'إلى المنطقة الزمنية', TIMEZONES.map(function (z) { return OPT(z.value, z.label); }), 'UTC')],
  run: function (v) {
    var r = timezoneConvert(v.datetime, v.from, v.to);
    function off(mins) {
      var sign = mins < 0 ? '-' : '+';
      var abs = Math.abs(mins);
      return 'UTC' + sign + utilPad2(Math.floor(abs / 60)) + ':' + utilPad2(abs % 60);
    }
    var lines = [r.fromLabel + ' (' + off(r.fromOffsetMinutes) + '):', r.fromText, '',
      r.toLabel + ' (' + off(r.toOffsetMinutes) + '):', r.toText, '',
      'UTC:', r.utcText, 'ISO: ' + r.iso];
    if (r.ambiguous) lines.push('', 'تنبيه: الوقت ده بيحصل مرتين في اليوم ده بسبب نهاية التوقيت الصيفي — المعروض هو المرة الأولى.');
    return { text: lines.join('\n') };
  } },
{ id: 'hijri-converter', cat: 'util', name: 'محول التاريخ الهجري والميلادي', desc: 'حوّل بين التاريخ الميلادي والهجري في الاتجاهين.',
  keywords: 'hijri gregorian islamic date converter هجري ميلادي تحويل تاريخ رمضان',
  fields: [SEL('mode', 'الاتجاه', [OPT('toHijri', 'ميلادي ← هجري'), OPT('toGregorian', 'هجري ← ميلادي')], 'toHijri'),
    F('date', 'التاريخ الميلادي', 'date', { value: '2026-12-19', hint: 'يُستخدم في اتجاه ميلادي ← هجري' }),
    F('hy', 'السنة الهجرية', 'number', { value: 1448, min: 1000, max: 2000 }),
    F('hm', 'الشهر الهجري (1-12)', 'number', { value: 7, min: 1, max: 12 }),
    F('hd', 'اليوم الهجري (1-30)', 'number', { value: 10, min: 1, max: 30 })],
  run: function (v) {
    var note = 'التحويل حسابي (تقويم إسلامي حسابي في المتصفح) وقد يختلف يومًا واحدًا عن رؤية الهلال أو التقويم الرسمي في بلدك — للمناسبات الدينية اعتمد الإعلان الرسمي.';
    if (v.mode === 'toGregorian') {
      var g = gregorianFromHijri(v.hy, v.hm, v.hd);
      return { text: 'الهجري: ' + g.hijriText + '\nالميلادي: ' + g.text + '\nISO: ' + g.iso, note: note };
    }
    var h = hijriFromGregorian(v.date);
    return { text: 'الميلادي: ' + h.gregorianText + '\nالهجري: ' + h.text, note: note };
  } },
{ id: 'tip-calculator', cat: 'util', name: 'حاسبة الإكرامية وتقسيم الفاتورة', desc: 'الإكرامية والإجمالي ونصيب كل شخص من الفاتورة.',
  keywords: 'tip calculator split bill restaurant اكرامية بقشيش تقسيم فاتورة مطعم',
  fields: [F('bill', 'قيمة الفاتورة', 'number', { value: 500, step: 'any' }),
    F('tipPercent', 'نسبة الإكرامية %', 'number', { value: 10, step: 'any' }),
    F('people', 'عدد الأشخاص', 'number', { value: 4, min: 1, max: 1000 })],
  run: function (v) {
    var r = tipCalc(v.bill, v.tipPercent, v.people);
    return { text: 'الفاتورة: ' + fmt(r.bill) + '\nالإكرامية (' + fmt(r.tipPercent) + '%): ' + fmt(r.tip) +
      '\nالإجمالي: ' + fmt(r.total) + '\nنصيب كل شخص (' + r.people + ' أشخاص): ' + fmt(r.perPerson) };
  } },
{ id: 'fuel-cost', cat: 'util', name: 'حاسبة تكلفة البنزين والرحلة', desc: 'كام لتر وكام تكلفة لأي مشوار من استهلاك عربيتك وسعر اللتر.',
  keywords: 'fuel cost calculator trip petrol gas mileage بنزين تكلفة رحلة مشوار استهلاك لتر',
  fields: [F('distance', 'المسافة (كيلومتر)', 'number', { value: 300, step: 'any' }),
    F('consumption', 'الاستهلاك (لتر لكل 100 كم)', 'number', { value: 8, step: 'any', hint: 'مثال: عربية بتاكل 8 لتر كل 100 كم' }),
    F('price', 'سعر اللتر', 'number', { value: 20, step: 'any' })],
  run: function (v) {
    var r = fuelCostCalc(v.distance, v.consumption, v.price);
    return { text: 'البنزين المطلوب: ' + fmt(r.liters) + ' لتر\nالتكلفة: ' + fmt(r.cost) +
      '\nالتكلفة لكل كيلومتر: ' + fmt(r.costPerKm) + '\nكفاءة الاستهلاك: ' + fmt(r.kmPerLiter, 1) + ' كم لكل لتر' };
  } },
{ id: 'electricity-cost', cat: 'util', name: 'حاسبة استهلاك وتكلفة الكهرباء', desc: 'استهلاك أي جهاز بالكيلووات ساعة وتكلفته في اليوم والشهر.',
  keywords: 'electricity cost calculator kwh watts power كهرباء استهلاك وات كيلووات فاتورة جهاز تكييف',
  fields: [F('watts', 'قدرة الجهاز (وات)', 'number', { value: 1500, step: 'any', hint: 'مكتوبة على الجهاز أو في كتالوجه' }),
    F('hours', 'ساعات التشغيل في اليوم', 'number', { value: 8, step: 'any', min: 0, max: 24 }),
    F('days', 'عدد الأيام', 'number', { value: 30, min: 1, max: 3660 }),
    F('price', 'سعر الكيلووات ساعة', 'number', { value: 2, step: 'any', hint: 'من فاتورة الكهرباء — بيختلف حسب الشريحة' })],
  run: function (v) {
    var r = electricityCostCalc(v.watts, v.hours, v.days, v.price);
    return { text: 'الاستهلاك في اليوم: ' + fmt(r.kwhPerDay) + ' كيلووات ساعة\nالاستهلاك في ' + r.days + ' يوم: ' +
      fmt(r.kwh) + ' كيلووات ساعة\nالتكلفة الإجمالية: ' + fmt(r.cost) +
      '\nالتكلفة في اليوم: ' + fmt(r.costPerDay) + '\nالتكلفة التقريبية في 30 يوم: ' + fmt(r.costPer30Days),
      note: 'تقدير تقريبي — الأجهزة بتفصل وتشتغل، وسعر الشريحة بيغيّر الفاتورة الفعلية.' };
  } },
{ id: 'cooking-converter', cat: 'util', name: 'محول مقادير الطبخ', desc: 'حوّل بين الكوب والملعقة والملليلتر، مع الوزن التقريبي بالجرام حسب المكوّن.',
  keywords: 'cooking converter cup tablespoon teaspoon ml grams طبخ مقادير كوب ملعقة جرام دقيق سكر وصفة',
  fields: [F('amount', 'الكمية', 'number', { value: 1, step: 'any' }),
    SEL('from', 'من', [OPT('cup', 'كوب'), OPT('tbsp', 'ملعقة كبيرة'), OPT('tsp', 'ملعقة صغيرة'), OPT('ml', 'ملليلتر')], 'cup'),
    SEL('to', 'إلى', [OPT('cup', 'كوب'), OPT('tbsp', 'ملعقة كبيرة'), OPT('tsp', 'ملعقة صغيرة'), OPT('ml', 'ملليلتر')], 'tbsp'),
    SEL('ingredient', 'المكوّن (لحساب الجرام)', [OPT('flour', 'دقيق'), OPT('sugar', 'سكر'), OPT('rice', 'أرز (غير مطبوخ)'), OPT('butter', 'زبدة'), OPT('water', 'ماء')], 'flour')],
  run: function (v) {
    var r = cookingConvert(v.amount, v.from, v.to, v.ingredient);
    return { text: fmt(r.amount, 4) + ' ' + r.fromLabel + ' = ' + fmt(r.result, 4) + ' ' + r.toLabel +
      '\n= ' + fmt(r.ml, 1) + ' ملليلتر\nالوزن التقريبي (' + r.ingredientLabel + '): ≈ ' + fmt(r.grams, 1) + ' جرام',
      note: 'الكوب هنا 240 مل والملعقة الكبيرة 15 مل والصغيرة 5 مل. الوزن بالجرام تقريبي وبيختلف حسب نوع المكوّن وطريقة تعبئة الكوب.' };
  } },
{ id: 'paper-size', cat: 'util', name: 'مقاسات الورق A4 وLetter', desc: 'أبعاد A0 لحد A6 وB4 وB5 وLetter وLegal بالمليمتر والبوصة والبكسل.',
  keywords: 'paper size a4 letter legal dimensions dpi pixels مقاس ورق ابعاد طباعة بكسل',
  fields: [SEL('size', 'المقاس', [OPT('A0', 'A0'), OPT('A1', 'A1'), OPT('A2', 'A2'), OPT('A3', 'A3'), OPT('A4', 'A4'), OPT('A5', 'A5'), OPT('A6', 'A6'), OPT('B4', 'B4'), OPT('B5', 'B5'), OPT('Letter', 'Letter (أمريكي)'), OPT('Legal', 'Legal (أمريكي)')], 'A4'),
    SEL('orientation', 'الاتجاه', [OPT('portrait', 'رأسي (Portrait)'), OPT('landscape', 'أفقي (Landscape)')], 'portrait')],
  run: function (v) {
    var r = paperSizeCalc(v.size, v.orientation);
    var lines = ['المقاس: ' + r.label + ' — ' + (r.orientation === 'landscape' ? 'أفقي' : 'رأسي'),
      'بالمليمتر: ' + fmt(r.widthMm, 1) + ' × ' + fmt(r.heightMm, 1) + ' مم',
      'بالسنتيمتر: ' + fmt(r.widthCm, 2) + ' × ' + fmt(r.heightCm, 2) + ' سم',
      'بالبوصة: ' + fmt(r.widthInch, 2) + ' × ' + fmt(r.heightInch, 2) + ' بوصة', ''];
    r.pixels.forEach(function (p) {
      lines.push('بالبكسل عند ' + p.dpi + ' DPI: ' + fmt(p.width, 0) + ' × ' + fmt(p.height, 0) + ' بكسل');
    });
    return { text: lines.join('\n'), note: '72 DPI للشاشة، 150 للطباعة الخفيفة، 300 لطباعة عالية الجودة.' };
  } },
{ id: 'base-converter', cat: 'util', name: 'محول أنظمة العد', desc: 'حوّل بين الثنائي والثماني والعشري والست عشري.',
  keywords: 'base converter binary octal decimal hex أنظمة عد ثنائي ثماني عشري ست عشري هيكس',
  fields: [F('value', 'الرقم', 'text', { dir: 'ltr', value: '255', placeholder: 'مثال: 255 أو FF أو 11111111' }),
    SEL('fromBase', 'نظام العد الحالي', [OPT('2', 'ثنائي (Binary)'), OPT('8', 'ثماني (Octal)'), OPT('10', 'عشري (Decimal)'), OPT('16', 'ست عشري (Hex)')], '10')],
  run: function (v) {
    var r = baseConvert(v.value, v.fromBase);
    return { text: 'عشري (Decimal): ' + r.decimal + '\nثنائي (Binary): ' + r.binary +
      '\nثماني (Octal): ' + r.octal + '\nست عشري (Hex): ' + r.hex };
  } },
{ id: 'roman-numerals', cat: 'util', name: 'محول الأرقام الرومانية', desc: 'حوّل الأرقام العادية لرومانية والعكس — من 1 لـ3,999.',
  keywords: 'roman numerals converter أرقام رومانية تحويل',
  fields: [SEL('mode', 'الاتجاه', [OPT('toRoman', 'رقم عادي ← روماني'), OPT('fromRoman', 'روماني ← رقم عادي')], 'toRoman'),
    F('number', 'الرقم العادي (1-3999)', 'number', { value: 2026, min: 1, max: 3999 }),
    F('roman', 'الرقم الروماني', 'text', { dir: 'ltr', value: 'MMXXVI', placeholder: 'مثال: MMXXVI' })],
  run: function (v) {
    var r = romanConvert(v.mode, v.mode === 'fromRoman' ? v.roman : v.number);
    return { text: r.number + ' = ' + r.roman };
  } },
{ id: 'prime-tools', cat: 'util', name: 'الأعداد الأولية وعوامل العدد', desc: 'اعرف العدد أولي ولا لأ وحلّله لعوامله، أو ولّد كل الأعداد الأولية لحد حد معين.',
  keywords: 'prime numbers checker factorization sieve عدد اولي عوامل تحليل اولية',
  fields: [SEL('mode', 'العملية', [OPT('check', 'فحص عدد وتحليله لعوامل'), OPT('list', 'الأعداد الأولية حتى حد معين')], 'check'),
    F('n', 'العدد للفحص', 'number', { value: 97, min: 0, step: '1' }),
    F('limit', 'الحد الأقصى للقائمة (حتى 100,000)', 'number', { value: 100, min: 2, max: 100000, step: '1', hint: 'يُستخدم في وضع القائمة' })],
  run: function (v) {
    if (v.mode === 'list') {
      var r = primesUpTo(v.limit);
      var shown = r.primes.slice(0, 500);
      var text = 'عدد الأعداد الأولية حتى ' + fmt(r.limit, 0) + ': ' + fmt(r.count, 0) + '\n\n' + shown.join('، ');
      if (r.count > shown.length) text += ' …';
      return { text: text, note: r.count > shown.length ? 'معروض أول 500 عدد بس من ' + fmt(r.count, 0) + ' عشان النتيجة متبقاش ضخمة.' : '' };
    }
    var c = primeCheck(v.n);
    if (c.note) return { text: fmt(c.n, 0) + ': ' + c.note };
    var factorText = c.factors.map(function (f) {
      return fmt(f.prime, 0) + (f.exponent > 1 ? '^' + f.exponent : '');
    }).join(' × ');
    return { text: fmt(c.n, 0) + (c.isPrime ? ' عدد أولي.' : ' مش عدد أولي (عدد مركّب).') +
      '\nالتحليل لعوامل أولية: ' + fmt(c.n, 0) + ' = ' + factorText };
  } },
{ id: 'quadratic-solver', cat: 'util', name: 'حل المعادلة التربيعية', desc: 'حل ax² + bx + c = 0: المميز والجذور الحقيقية أو المركبة ورأس المنحنى.',
  keywords: 'quadratic equation solver roots discriminant معادلة تربيعية جذور مميز حل',
  fields: [F('a', 'المعامل a (معامل x²)', 'number', { value: 1, step: 'any' }),
    F('b', 'المعامل b (معامل x)', 'number', { value: -5, step: 'any' }),
    F('c', 'الحد الثابت c', 'number', { value: 6, step: 'any' })],
  run: function (v) {
    var r = quadraticSolve(v.a, v.b, v.c);
    function signed(n) { return (n < 0 ? ' - ' + utilFmtNum(-n) : ' + ' + utilFmtNum(n)); }
    var eq = utilFmtNum(r.a) + 'x²' + signed(r.b) + 'x' + signed(r.c) + ' = 0';
    if (r.kind === 'linear') {
      return { text: 'a بصفر، فدي معادلة خطية مش تربيعية.\n' + utilFmtNum(r.b) + 'x' + signed(r.c) +
        ' = 0\nالحل: x = ' + quadraticRootText(r.roots[0]) };
    }
    var lines = ['المعادلة: ' + eq, 'المميز (b² - 4ac): ' + utilFmtNum(r.discriminant)];
    if (r.kind === 'two-real') {
      lines.push('المميز موجب — جذران حقيقيان مختلفان:',
        'x₁ = ' + quadraticRootText(r.roots[0]), 'x₂ = ' + quadraticRootText(r.roots[1]));
    } else if (r.kind === 'double-real') {
      lines.push('المميز بصفر — جذر حقيقي مكرر:', 'x = ' + quadraticRootText(r.roots[0]));
    } else {
      lines.push('المميز سالب — جذران مركبان (Complex) مترافقان:',
        'x₁ = ' + quadraticRootText(r.roots[0]), 'x₂ = ' + quadraticRootText(r.roots[1]));
    }
    lines.push('رأس المنحنى (Vertex): (' + utilFmtNum(r.vertex.x) + '، ' + utilFmtNum(r.vertex.y) + ')');
    return { text: lines.join('\n') };
  } },

{ id: 'loan-amortization', cat: 'util', name: 'جدول سداد القرض الشهري', desc: 'جدول سداد كامل شهر بشهر: القسط والأصل والفائدة والرصيد المتبقي — جاهز للتحميل CSV وفتحه في Excel.',
  keywords: 'loan amortization schedule monthly payment interest balance جدول سداد قرض اقساط فائدة رصيد csv',
  fields: [F('principal', 'مبلغ القرض', 'number', { value: 100000, step: 'any' }),
    F('annualRate', 'الفائدة السنوية %', 'number', { value: 15, step: 'any', hint: 'نسبة سنوية على الرصيد المتناقص' }),
    F('months', 'عدد الشهور', 'number', { value: 24, min: 1, max: 600 })],
  run: function (v) {
    var r = loanAmortization(v.principal, v.annualRate, v.months);
    return { text: r.csv, filename: 'loan-amortization.csv', mime: 'text/csv',
      note: 'القسط الشهري: ' + fmt(r.monthlyPayment) + ' · إجمالي الفائدة: ' + fmt(r.totalInterest) +
        ' · إجمالي المدفوع: ' + fmt(r.totalPaid) + ' على ' + r.months + ' شهر. النتيجة تحت هي جدول CSV — حمّله وافتحه في Excel. دي حسبة رياضية على رصيد متناقص، وشروط البنك الفعلية (رسوم وتأمين) ممكن تختلف.' };
  } },
{ id: 'savings-goal-calculator', cat: 'util', name: 'حاسبة هدف الادخار', desc: 'عايز تجمع مبلغ معين في مدة معينة؟ اعرف تدخر كام كل شهر، مع عائد اختياري ومدخر حالي.',
  keywords: 'savings goal calculator monthly save target ادخار هدف توفير شهري تجميع مبلغ',
  fields: [F('goal', 'المبلغ المستهدف', 'number', { value: 100000, step: 'any' }),
    F('months', 'المدة (شهور)', 'number', { value: 24, min: 1, max: 600 }),
    F('annualReturn', 'العائد السنوي % (اختياري)', 'number', { value: 0, step: 'any', hint: 'سيبه صفر لو الادخار من غير عائد' }),
    F('currentSaved', 'المدخر الحالي (اختياري)', 'number', { value: 0, step: 'any' })],
  run: function (v) {
    var r = savingsGoalCalc(v.goal, v.months, v.annualReturn, v.currentSaved);
    if (r.alreadyEnough) {
      return { text: 'مدخرك الحالي (' + fmt(r.currentSaved) + ') هيوصل لـ' + fmt(r.futureCurrent) +
        ' بالعائد ده بعد ' + r.months + ' شهر — يعني الهدف (' + fmt(r.goal) + ') متحقق من غير ادخار إضافي.' };
    }
    return { text: 'ادخر شهريًا: ' + fmt(r.monthly) + '\nالمدة: ' + r.months + ' شهر\nإجمالي ما هتدفعه من جيبك: ' +
      fmt(r.totalDeposits) + '\nالعائد المتوقع بيكمل: ' + fmt(r.interestEarned) + '\nالهدف: ' + fmt(r.goal),
      note: 'افتراض: إيداع ثابت آخر كل شهر وعائد ثابت — العائد الفعلي بيختلف.' };
  } },
{ id: 'shape-geometry-calculator', cat: 'util', name: 'حاسبة مساحة وحجم الأشكال', desc: 'مساحة ومحيط وحجم ومساحة سطح: دائرة ومثلث ومستطيل وأسطوانة وكرة ومخروط.',
  keywords: 'geometry calculator area perimeter volume circle triangle cylinder sphere cone مساحة محيط حجم اشكال هندسية دائرة مثلث اسطوانة كرة مخروط',
  fields: [SEL('shape', 'الشكل', [OPT('circle', 'دائرة'), OPT('triangle', 'مثلث'), OPT('rectangle', 'مستطيل'), OPT('cylinder', 'أسطوانة'), OPT('sphere', 'كرة'), OPT('cone', 'مخروط')], 'circle'),
    F('a', 'البعد الأول (أ)', 'number', { value: 5, step: 'any', hint: 'دائرة/كرة/أسطوانة/مخروط: نصف القطر · مستطيل: الطول · مثلث: الضلع الأول' }),
    F('b', 'البعد الثاني (ب)', 'number', { step: 'any', hint: 'مستطيل: العرض · أسطوانة/مخروط: الارتفاع · مثلث: الضلع الثاني · دائرة/كرة: سيبه فاضي' }),
    F('c', 'البعد الثالث (ج)', 'number', { step: 'any', hint: 'للمثلث بس: الضلع الثالث' })],
  run: function (v) {
    var r = shapeGeometryCalc(v.shape, v.a, v.b, v.c);
    var lines = ['الشكل: ' + r.label];
    if (r.area != null) lines.push((r.shape === 'cylinder' || r.shape === 'cone' ? 'مساحة القاعدة' : 'المساحة') + ': ' + fmt(r.area, 4));
    if (r.perimeter != null) lines.push((r.shape === 'circle' || r.shape === 'sphere' ? 'المحيط' : 'المحيط') + ': ' + fmt(r.perimeter, 4));
    if (r.volume != null) lines.push('الحجم: ' + fmt(r.volume, 4));
    if (r.surfaceArea != null) lines.push('مساحة السطح الكلية: ' + fmt(r.surfaceArea, 4));
    r.extra.forEach(function (pair) { lines.push(pair[0] + ': ' + fmt(pair[1], 4)); });
    return { text: lines.join('\n'), note: 'الأبعاد بوحدة واحدة من اختيارك (سم أو متر) — المساحة بوحدتها المربعة والحجم بالمكعبة.' };
  } },
{ id: 'triangle-calculator', cat: 'util', name: 'حاسبة حل المثلث', desc: 'ادخل 3 عناصر (أضلاع و/أو زوايا) واحسب الباقي بقوانين الجيب وجيب التمام، مع المساحة والمحيط.',
  keywords: 'triangle calculator solve sides angles sine cosine law مثلث اضلاع زوايا جيب جيب تمام حل',
  fields: [F('a', 'الضلع a (مقابل الزاوية A)', 'number', { step: 'any', value: 3 }),
    F('b', 'الضلع b (مقابل الزاوية B)', 'number', { step: 'any', value: 4 }),
    F('c', 'الضلع c (مقابل الزاوية C)', 'number', { step: 'any', value: 5 }),
    F('A', 'الزاوية A (درجة)', 'number', { step: 'any', hint: 'ادخل 3 عناصر بالظبط وسيب الباقي فاضي — ولازم ضلع واحد على الأقل' }),
    F('B', 'الزاوية B (درجة)', 'number', { step: 'any' }),
    F('C', 'الزاوية C (درجة)', 'number', { step: 'any' })],
  run: function (v) {
    var r = triangleSolve(v);
    var blocks = r.solutions.map(function (sol, i) {
      var head = r.ambiguous ? 'الحل ' + (i + 1) + ':\n' : '';
      return head + 'الأضلاع: a = ' + fmt(sol.a, 4) + '، b = ' + fmt(sol.b, 4) + '، c = ' + fmt(sol.c, 4) +
        '\nالزوايا: A = ' + fmt(sol.A, 2) + '°، B = ' + fmt(sol.B, 2) + '°، C = ' + fmt(sol.C, 2) + '°' +
        '\nالمساحة: ' + fmt(sol.area, 4) + '\nالمحيط: ' + fmt(sol.perimeter, 4);
    });
    return { text: blocks.join('\n\n'),
      note: r.ambiguous ? 'العناصر دي (ضلعان وزاوية غير محصورة) ليها حلان ممكنان — الاتنين معروضين.' : '' };
  } },
{ id: 'manual-currency-converter', cat: 'util', name: 'محول عملة بسعر يدوي', desc: 'حوّل بين أي عملتين بسعر صرف تكتبه بنفسك — الأداة مش بتجيب أسعار لحظية من الإنترنت.',
  keywords: 'currency converter manual exchange rate convert money تحويل عملة سعر صرف دولار جنيه يدوي',
  fields: [F('amount', 'المبلغ', 'number', { value: 100, step: 'any' }),
    F('rate', 'سعر الصرف (1 من الأولى = كام من التانية)', 'number', { step: 'any', placeholder: 'مثال: 48.5', hint: 'اكتب السعر بنفسك من مصدر تثق فيه — مفيش سعر لحظي هنا' }),
    F('from', 'العملة الأولى', 'text', { value: 'دولار', placeholder: 'مثال: دولار' }),
    F('to', 'العملة التانية', 'text', { value: 'جنيه', placeholder: 'مثال: جنيه مصري' })],
  run: function (v) {
    var r = manualCurrencyConvert(v.amount, v.rate, v.from, v.to);
    return { text: fmt(r.amount, 4) + ' ' + r.from + ' = ' + fmt(r.converted, 4) + ' ' + r.to +
      '\nالسعر المستخدم: 1 ' + r.from + ' = ' + fmt(r.rate, 6) + ' ' + r.to +
      '\nوالعكس: 1 ' + r.to + ' = ' + fmt(r.inverseRate, 6) + ' ' + r.from,
      note: 'تنبيه: ده مش سعر لحظي — الحساب بالسعر اللي كتبته انت بنفسك، والأسعار بتتغير. راجع السعر الحالي قبل أي تعامل.' };
  } },
{ id: 'zakat-calculator', cat: 'util', name: 'حاسبة زكاة المال', desc: 'زكاة المال 2.5% لو المبلغ بلغ النصاب ومرّ عليه حول كامل — النصاب تقريبي وانت بتحدده بعملتك.',
  keywords: 'zakat calculator islamic money nisab زكاة مال نصاب حساب شرعي',
  fields: [F('amount', 'المال الخاضع للزكاة', 'number', { step: 'any', placeholder: 'مثال: 500000' }),
    F('nisab', 'النصاب بعملتك', 'number', { step: 'any', placeholder: 'قيمة 85 جرام ذهب تقريبًا', hint: 'النصاب = قيمة 85 جرام ذهب بسعر اليوم في عملتك — اكتبه بنفسك لأنه بيتغير' }),
    F('hawl', 'مرّ حول كامل (سنة هجرية) على المال', 'checkbox', { value: true })],
  run: function (v) {
    var r = zakatCalc(v.amount, v.nisab, v.hawl);
    var note = 'حساب تقريبي مبسط لزكاة المال النقدي فقط (2.5%) — لا يشمل الذهب والفضة وعروض التجارة والديون وغيرها. راجع أهل العلم في حالتك قبل الإخراج.';
    if (!r.aboveNisab) {
      return { text: 'المبلغ (' + fmt(r.amount) + ') أقل من النصاب اللي حددته (' + fmt(r.nisab) + ') — فلا زكاة واجبة عليه بهذا الحساب.', note: note };
    }
    if (!r.hawlPassed) {
      return { text: 'المبلغ بلغ النصاب، لكن الحول لسه ماكملش — الزكاة تُخرج بعد مرور حول كامل على بلوغ النصاب.', note: note };
    }
    return { text: 'الزكاة المستحقة (2.5%): ' + fmt(r.zakat) +
      '\nالمال: ' + fmt(r.amount) + '\nالنصاب المستخدم: ' + fmt(r.nisab) +
      '\nالمتبقي بعد الزكاة: ' + fmt(r.remaining), note: note };
  } },
{ id: 'time-duration-calculator', cat: 'util', name: 'حاسبة المدد الزمنية', desc: 'اجمع أو اطرح مدد بصيغة ساعات:دقائق:ثوانٍ، أو احسب الفرق بين مدتين.',
  keywords: 'time duration calculator add subtract hours minutes seconds مدة زمنية جمع طرح ساعات دقائق فرق وقت',
  fields: [SEL('mode', 'العملية', [OPT('add', 'جمع مدتين'), OPT('subtract', 'طرح (الأولى − التانية)'), OPT('diff', 'الفرق بين المدتين')], 'add'),
    F('a', 'المدة الأولى (ساعات:دقائق:ثوانٍ)', 'text', { dir: 'ltr', value: '1:30:00', placeholder: '1:30:00' }),
    F('b', 'المدة التانية (ساعات:دقائق:ثوانٍ)', 'text', { dir: 'ltr', value: '0:45:30', placeholder: '0:45:30' })],
  run: function (v) {
    var r = timeDurationCalc(v.mode, v.a, v.b);
    var op = v.mode === 'add' ? '+' : v.mode === 'subtract' ? '−' : 'الفرق بين';
    var lines = [r.aFormatted + ' ' + op + ' ' + r.bFormatted + ' = ' + r.formatted,
      'بالدقائق: ' + fmt(r.totalMinutes, 2) + ' دقيقة',
      'بالساعات: ' + fmt(r.totalHours, 4) + ' ساعة',
      'بالثواني: ' + fmt(r.seconds, 0) + ' ثانية'];
    var note = '';
    if (Math.abs(r.seconds) >= 86400) {
      note = 'الناتج يعادل ' + fmt(Math.abs(r.seconds) / 86400, 2) + ' يوم.';
    }
    if (v.mode === 'diff' && r.bigger !== 'equal') {
      note = (note ? note + ' ' : '') + 'المدة ' + (r.bigger === 'a' ? 'الأولى' : 'التانية') + ' هي الأكبر.';
    }
    return { text: lines.join('\n'), note: note };
  } },
{ id: 'dice-coin-tools', cat: 'util', name: 'رمي النرد وقلب العملة', desc: 'ارمِ نرد بأي عدد جوانب أو اقلب عملة — بعشوائية آمنة من المتصفح مع إحصاء النتائج.',
  keywords: 'dice roller coin flip random نرد زهر عملة صورة كتابة عشوائي رمي',
  fields: [SEL('mode', 'النوع', [OPT('dice', 'رمي نرد'), OPT('coin', 'قلب عملة (صورة/كتابة)')], 'dice'),
    F('count', 'العدد', 'number', { value: 2, min: 1, max: 10000, hint: 'عدد النرد (لحد 1,000) أو عدد مرات قلب العملة (لحد 10,000)' }),
    F('sides', 'عدد جوانب النرد', 'number', { value: 6, min: 2, max: 1000, hint: 'يُستخدم في وضع النرد بس — 6 هو النرد العادي' })],
  run: function (v) {
    var r = diceCoinRoll(v.mode, v.count, v.sides);
    if (r.mode === 'coin') {
      var shown = r.flips.slice(0, 200);
      return { text: shown.join('، ') + (r.count > shown.length ? ' …' : '') +
        '\n\nصورة: ' + fmt(r.heads, 0) + ' مرة (' + fmt(r.headsPct, 1) + '%)' +
        '\nكتابة: ' + fmt(r.tails, 0) + ' مرة (' + fmt(100 - r.headsPct, 1) + '%)',
        note: 'عشوائية آمنة (Crypto) من متصفحك.' + (r.count > shown.length ? ' معروض أول 200 قلبة بس.' : '') };
    }
    var freq = Object.keys(r.counts).map(Number).sort(function (x, y) { return x - y; })
      .map(function (face) { return face + ': ' + r.counts[face] + ' مرة'; }).join('، ');
    return { text: 'النتائج: ' + r.rolls.join('، ') +
      '\nالمجموع: ' + fmt(r.sum, 0) + '\nالمتوسط: ' + fmt(r.average, 2) +
      '\nأصغر: ' + r.min + ' · أكبر: ' + r.max + '\nتكرار كل وجه: ' + freq,
      note: 'عشوائية آمنة (Crypto) من متصفحك.' };
  } },
{ id: 'screen-ppi-calculator', cat: 'util', name: 'حاسبة كثافة بكسل الشاشة PPI', desc: 'كثافة البكسل والأبعاد الفيزيائية لأي شاشة من قطرها بالبوصة ودقتها بالبكسل.',
  keywords: 'ppi dpi screen pixel density calculator resolution كثافة بكسل شاشة دقة قطر ابعاد',
  fields: [F('diagonal', 'قطر الشاشة (بوصة)', 'number', { value: 6.7, step: 'any', hint: 'مثال: موبايل 6.7 بوصة، لابتوب 15.6، شاشة 27' }),
    F('width', 'العرض بالبكسل', 'number', { value: 1080, min: 1 }),
    F('height', 'الارتفاع بالبكسل', 'number', { value: 2400, min: 1 })],
  run: function (v) {
    var r = screenPpiCalc(v.diagonal, v.width, v.height);
    return { text: 'كثافة البكسل: ' + fmt(r.ppi, 1) + ' PPI' +
      '\nالأبعاد الفيزيائية: ' + fmt(r.widthCm, 1) + ' × ' + fmt(r.heightCm, 1) + ' سم' +
      ' (' + fmt(r.widthInch, 2) + ' × ' + fmt(r.heightInch, 2) + ' بوصة)' +
      '\nنسبة الأبعاد: ' + r.aspectText +
      '\nإجمالي البكسلات: ' + fmt(r.totalPixels, 0) + ' بكسل',
      note: 'الأبعاد دي لمنطقة العرض نفسها من غير إطار الشاشة.' };
  } },
{ id: 'clothing-shoe-sizes', cat: 'util', name: 'محول مقاسات الأحذية والملابس', desc: 'حوّل مقاسات الأحذية والملابس بين الأوروبي EU والأمريكي US والبريطاني UK، رجالي ونسائي.',
  keywords: 'shoe size converter clothing sizes eu us uk مقاسات احذية ملابس تحويل اوروبي امريكي بريطاني',
  fields: [SEL('type', 'نوع المقاس', [OPT('shoes', 'أحذية'), OPT('clothing', 'ملابس')], 'shoes'),
    SEL('gender', 'رجالي / نسائي', [OPT('men', 'رجالي'), OPT('women', 'نسائي')], 'men'),
    SEL('system', 'نظام المقاس اللي معاك', [OPT('eu', 'أوروبي EU'), OPT('us', 'أمريكي US'), OPT('uk', 'بريطاني UK')], 'eu'),
    F('value', 'المقاس', 'number', { value: 42, step: 'any' })],
  run: function (v) {
    var r = clothingShoeConvert(v.type, v.gender, v.system, v.value);
    var lines = [(r.type === 'shoes' ? 'مقاس الحذاء' : 'مقاس الملابس') + ' (' + (r.gender === 'men' ? 'رجالي' : 'نسائي') + '):',
      'أوروبي EU: ' + fmt(r.eu, 1), 'أمريكي US: ' + fmt(r.us, 1), 'بريطاني UK: ' + fmt(r.uk, 1)];
    if (r.letter) lines.push('المقاس الحرفي التقريبي: ' + r.letter);
    return { text: lines.join('\n'),
      note: 'المقاسات دي تقريبية وبتختلف من مصنّع للتاني — راجع جدول مقاسات البراند نفسه قبل الشراء، خصوصًا أونلاين.' };
  } },
{ id: 'date-add-subtract', cat: 'util', name: 'إضافة وطرح من تاريخ', desc: 'ضيف أو اطرح أيام وأسابيع وشهور وسنين من أي تاريخ واعرف التاريخ الناتج بيومه.',
  keywords: 'date add subtract days weeks months years calculator اضافة طرح تاريخ ايام شهور سنين',
  fields: [F('date', 'التاريخ', 'date', { value: '2026-12-19' }),
    SEL('direction', 'العملية', [OPT('add', 'إضافة'), OPT('subtract', 'طرح')], 'add'),
    F('amount', 'العدد', 'number', { value: 30, min: 0 }),
    SEL('unit', 'الوحدة', [OPT('days', 'أيام'), OPT('weeks', 'أسابيع'), OPT('months', 'شهور'), OPT('years', 'سنين')], 'days')],
  run: function (v) {
    var r = dateAddSubtract(v.date, v.amount, v.unit, v.direction);
    return { text: 'التاريخ الناتج: ' + r.text + '\nISO: ' + r.iso,
      note: 'الفرق الفعلي عن التاريخ الأصلي: ' + fmt(Math.abs(r.diffDays), 0) + ' يوم' +
        (v.unit === 'months' || v.unit === 'years' ? ' (الشهور بتتحسب تقويميًا، وآخر الشهر بيتظبط تلقائيًا).' : '.') };
  } },
{ id: 'rent-vs-buy-calculator', cat: 'util', name: 'مقارنة الإيجار مقابل الشراء', desc: 'مقارنة مبسطة على مدة سنين: إجمالي الإيجار مقابل صافي تكلفة الشراء والتمويل وقيمة الشقة بعدين.',
  keywords: 'rent vs buy calculator mortgage home ايجار شراء شقة تمويل عقاري مقارنة',
  fields: [F('rentMonthly', 'الإيجار الشهري الحالي', 'number', { value: 8000, step: 'any' }),
    F('years', 'مدة المقارنة (سنين)', 'number', { value: 10, min: 1, max: 50 }),
    F('homePrice', 'سعر الشقة', 'number', { value: 3000000, step: 'any' }),
    F('downPaymentPct', 'المقدم %', 'number', { value: 20, step: 'any' }),
    F('mortgageRate', 'فائدة التمويل السنوية %', 'number', { value: 15, step: 'any' }),
    F('loanYears', 'مدة التمويل (سنين)', 'number', { value: 25, min: 1, max: 40 }),
    F('appreciation', 'زيادة سعر الشقة السنوية % (تقديرك)', 'number', { value: 5, step: 'any' }),
    F('rentIncrease', 'زيادة الإيجار السنوية %', 'number', { value: 5, step: 'any' })],
  run: function (v) {
    var r = rentVsBuyCalc(v);
    var verdict = r.cheaper === 'equal' ? 'التكلفتان متقاربتان جدًا في الحساب المبسط ده.' :
      r.cheaper === 'buy' ? 'الشراء أوفر بحوالي ' + fmt(Math.abs(r.difference)) + ' على ' + r.years + ' سنة في الحساب المبسط ده.' :
      'الإيجار أوفر بحوالي ' + fmt(Math.abs(r.difference)) + ' على ' + r.years + ' سنة في الحساب المبسط ده.';
    return { text: 'إجمالي الإيجار في ' + r.years + ' سنة: ' + fmt(r.totalRent) +
      '\n\nالشراء:\nالمقدم: ' + fmt(r.downPayment) + '\nالتمويل: ' + fmt(r.loanAmount) +
      ' بقسط شهري ' + fmt(r.monthlyPayment) +
      '\nإجمالي أقساط مدفوعة في المدة: ' + fmt(r.totalMortgagePaid) +
      '\nصيانة تقديرية (1% سنويًا): ' + fmt(r.maintenance) +
      '\nقيمة الشقة المتوقعة بعد ' + r.years + ' سنة: ' + fmt(r.homeValue) +
      '\nالرصيد المتبقي من التمويل: ' + fmt(r.remainingBalance) +
      '\nصافي تكلفة الشراء (بعد خصم قيمة الملكية): ' + fmt(r.netBuyCost) +
      '\n\n' + verdict,
      note: 'مقارنة مبسطة جدًا للاسترشاد: بتتجاهل الضرائب ورسوم التسجيل والتشطيب وتكلفة الفرصة البديلة لاستثمار المقدم، وبتفترض نسب الزيادة اللي كتبتها. القرار الحقيقي أكبر من حسبة.' };
  } },
{ id: 'barcode-generator', cat: 'util', name: 'مولّد باركود Code 39', desc: 'ولّد باركود Code 39 كملف SVG قابل للتحميل والطباعة، مع معاينة فورية ورقم تحقق اختياري.',
  keywords: 'barcode generator code 39 svg label print باركود توليد ملصق طباعة كود',
  fields: [F('text', 'نص الباركود', 'text', { wide: true, dir: 'ltr', value: 'AIBOX-2026', placeholder: 'AIBOX-2026', hint: 'حروف إنجليزية وأرقام والرموز - . مسافة $ / + % بس (Code 39)' }),
    F('height', 'ارتفاع الباركود (بكسل)', 'number', { value: 80, min: 30, max: 300 }),
    F('checksum', 'إضافة رقم تحقق (Mod 43)', 'checkbox'),
    F('showText', 'إظهار النص تحت الباركود', 'checkbox', { value: true })],
  run: function (v) {
    var r = barcodeCode39(v.text, { height: v.height, checksum: v.checksum, showText: v.showText });
    return { text: r.svg, filename: 'barcode-' + r.text.replace(/[^A-Za-z0-9]+/g, '-') + '.svg',
      mime: 'image/svg+xml', preview: { type: 'svgimg', svg: r.svg },
      note: 'الباركود Code 39 للنص «' + r.text + '»' +
        (r.checksumChar ? ' مع رقم تحقق «' + r.checksumChar + '»' : '') +
        ' — حمّله SVG واطبعه بأي مقاس من غير ما يفقد جودته. جرّب مسحه بماسح قبل الطباعة بكميات.' };
  } },
{ id: 'hijri-age-calculator', cat: 'util', name: 'حاسبة العمر بالهجري',
  desc: 'عمرك بالسنين والشهور والأيام الهجرية وتاريخ ميلادك الهجري القادم — بالتقويم الهجري الحسابي التقريبي، وقد يختلف يومًا عن الرؤية الشرعية.',
  keywords: 'hijri age calculator islamic birthday عمر هجري سنين شهور تاريخ ميلاد هجري تقويم حسابي',
  fields: [F('birth', 'تاريخ الميلاد بالميلادي', 'date', { wide: true, value: '1990-01-01' })],
  run: function (v) {
    var r = hijriAgeCalc(v.birth);
    return { text: 'عمرك بالهجري: ' + fmt(r.years, 0) + ' سنة و' + fmt(r.months, 0) + ' شهر و' + fmt(r.days, 0) + ' يوم\n' +
      'تاريخ ميلادك هجريًا: ' + r.birthHijriText + '\n' +
      'النهارده هجريًا: ' + r.todayHijriText + '\n' +
      'إجمالي أيام عمرك: ' + fmt(r.totalDays, 0) + ' يوم (حوالي ' + fmt(r.gregorianYearsApprox, 1) + ' سنة ميلادية)\n' +
      '------------------------\n' +
      'عيد ميلادك الهجري الجاي: ' + r.nextBirthdayText + ' (' + r.nextBirthdayIso + ') — بعد ' + fmt(r.daysToNextBirthday, 0) + ' يوم',
      note: 'الحساب بالتقويم الهجري الحسابي (Intl) وهو تقريبي — بداية الشهور بالرؤية الشرعية ممكن تختلف يومًا واحدًا، فمتعتمدش عليه وحده في مواعيد دينية أو رسمية.' };
  } },
{ id: 'countdown-to-date', cat: 'util', name: 'العدّاد التنازلي لمناسبة',
  desc: 'كام يوم وساعة ودقيقة فاضلين على أي مناسبة أو موعد — ولو عدى، بيقولك عدى من قد إيه.',
  keywords: 'countdown to date timer event days left عد تنازلي مناسبة موعد فاضل كام يوم',
  fields: [F('label', 'اسم المناسبة (اختياري)', 'text', { wide: true, placeholder: 'مثال: فرح أختي' }),
    F('target', 'تاريخ ووقت المناسبة', 'datetime-local', { wide: true, value: '2027-01-01T00:00' })],
  run: function (v) {
    var r = countdownToDate(v.target);
    var name = String(v.label || '').trim();
    var head = r.isNow ? 'الموعد وصل دلوقتي!'
      : r.isPast ? 'الموعد عدى من:' : 'فاضل على الموعد:';
    return { text: (name ? name + '\n' : '') + head + '\n' +
      fmt(r.days, 0) + ' يوم و' + fmt(r.hours, 0) + ' ساعة و' + fmt(r.minutes, 0) + ' دقيقة و' + fmt(r.seconds, 0) + ' ثانية\n' +
      '------------------------\n' +
      'بالإجمالي: ' + fmt(r.totalDays, 2) + ' يوم = ' + fmt(r.totalHours, 1) + ' ساعة = ' + fmt(r.totalMinutes, 0) + ' دقيقة\n' +
      'الموعد: ' + r.targetText,
      note: 'العدّاد بيتحسب لحظة الضغط على «احسب» بتوقيت جهازك المحلي — اضغط تاني عشان تحدّثه.' };
  } },
{ id: 'seeded-random-generator', cat: 'util', name: 'أرقام عشوائية ببذرة قابلة للتكرار',
  desc: 'ولّد أرقامًا عشوائية بمدى وعدد وبذرة (Seed) — نفس البذرة بتطلع نفس الأرقام كل مرة، مفيدة للاختبار وإعادة النتائج.',
  keywords: 'seeded random generator seed reproducible prng عشوائي بذرة ارقام قابلة للتكرار اختبار',
  fields: [F('seed', 'البذرة Seed (رقم أو كلمة)', 'text', { wide: true, dir: 'ltr', value: 'lemon-2026', hint: 'نفس البذرة = نفس الأرقام كل مرة' }),
    F('count', 'عدد الأرقام', 'number', { value: 10, min: 1, max: 1000 }),
    F('min', 'أصغر رقم', 'number', { value: 1, step: 'any' }),
    F('max', 'أكبر رقم', 'number', { value: 100, step: 'any' }),
    SEL('mode', 'نوع الأرقام', [OPT('integer', 'أعداد صحيحة'), OPT('decimal', 'أعداد عشرية')], 'integer')],
  run: function (v) {
    var r = seededRandomGenerate(v.seed, v.count, v.min, v.max, v.mode);
    return { text: r.numbers.join('، ') + '\n------------------------\n' +
      'البذرة: ' + r.seed + ' — العدد: ' + fmt(r.count, 0) + ' — المدى: من ' + fmt(r.min) + ' لـ' + fmt(r.max),
      note: 'دي عشوائية حسابية قابلة للتكرار (mulberry32) — ممتازة للاختبار والمحاكاة، لكنها مش آمنة تشفيريًا: متستخدمهاش في كلمات سر أو قرعة محتاجة إثبات عدالة. للقرعة استخدم أداة الاختيار العشوائي.' };
  } },
{ id: 'restaurant-bill-splitter', cat: 'util', name: 'تقسيم فاتورة مطعم بالضريبة والبقشيش',
  desc: 'قسّم فاتورة المطعم على الأشخاص مع ضريبة وبقشيش اختياريين، ونصيب كل شخص بالتفصيل والتقريب لأقرب جنيه.',
  keywords: 'restaurant bill splitter tip tax split تقسيم فاتورة مطعم بقشيش ضريبة نصيب شخص',
  fields: [F('bill', 'قيمة الفاتورة قبل الضريبة والبقشيش', 'number', { value: 600, step: 'any' }),
    F('people', 'عدد الأشخاص', 'number', { value: 4, min: 1, max: 1000 }),
    F('taxPercent', 'الضريبة % (اختياري)', 'number', { value: 14, step: 'any' }),
    F('tipPercent', 'البقشيش % (اختياري)', 'number', { value: 10, step: 'any' })],
  run: function (v) {
    var r = restaurantBillSplit(v.bill, v.people, v.tipPercent, v.taxPercent);
    return { text: 'الفاتورة الأساسية: ' + fmt(r.bill) + '\n' +
      'الضريبة (' + fmt(r.taxPercent) + '%): +' + fmt(r.tax) + '\n' +
      'البقشيش (' + fmt(r.tipPercent) + '%): +' + fmt(r.tip) + '\n' +
      'الإجمالي: ' + fmt(r.total) + '\n' +
      '------------------------\n' +
      'نصيب كل شخص (' + fmt(r.people, 0) + ' أشخاص): ' + fmt(r.perPerson) +
      ' (أكل ' + fmt(r.perPersonBill) + ' + ضريبة ' + fmt(r.perPersonTax) + ' + بقشيش ' + fmt(r.perPersonTip) + ')\n' +
      'بالتقريب لأعلى لأقرب وحدة: ' + fmt(r.roundedPerPerson, 0) + ' من كل شخص' +
      (r.roundingExtra > 0.005 ? ' (زيادة تقريب إجمالية ' + fmt(r.roundingExtra) + ')' : ''),
      note: 'الضريبة والبقشيش هنا بيتحسبوا الاتنين على قيمة الفاتورة الأساسية. لو المطعم بيحسب البقشيش بعد الضريبة أو فيه رسوم خدمة، عدّل النسب على حسب الفاتورة.' };
  } },
{ id: 'multi-stop-fuel-trip', cat: 'util', name: 'وقود رحلة بمحطات متعددة',
  desc: 'رحلة على كذا محطة: لترات وتكلفة كل محطة والإجمالي التراكمي من مسافاتها واستهلاك عربيتك وسعر اللتر.',
  keywords: 'multi stop fuel trip cost legs stations وقود رحلة محطات بنزين مسافة استهلاك تكلفة',
  fields: [F('legs', 'المحطات (كل محطة في سطر: الاسم، المسافة بالكم)', 'textarea', { wide: true, rows: 5, value: 'الزقازيق - القاهرة، 85\nالقاهرة - الإسكندرية، 220\nالإسكندرية - الزقازيق، 290' }),
    F('consumption', 'الاستهلاك (لتر لكل 100 كم)', 'number', { value: 8, step: 'any' }),
    F('price', 'سعر اللتر', 'number', { value: 15, step: 'any' })],
  run: function (v) {
    var r = multiStopFuelTrip(v.legs, v.consumption, v.price);
    var lines = r.legs.map(function (leg, i) {
      return (i + 1) + ') ' + leg.name + ': ' + fmt(leg.distanceKm) + ' كم — ' +
        fmt(leg.liters) + ' لتر — ' + fmt(leg.cost) +
        ' (تراكمي: ' + fmt(leg.cumulativeKm) + ' كم، ' + fmt(leg.cumulativeCost) + ')';
    });
    lines.push('------------------------');
    lines.push('إجمالي الرحلة: ' + fmt(r.totalKm) + ' كم — ' + fmt(r.totalLiters) + ' لتر — تكلفة ' + fmt(r.totalCost));
    lines.push('متوسط تكلفة الكيلومتر: ' + fmt(r.costPerKm) + ' — العربية بتعمل حوالي ' + fmt(r.kmPerLiter, 1) + ' كم/لتر');
    return { text: lines.join('\n'),
      note: 'الحساب على استهلاك ثابت كتبته بنفسك — الاستهلاك الحقيقي بيختلف بالسرعة والحمولة والتكييف والزحمة.' };
  } },
{ id: 'distance-between-coordinates', cat: 'util', name: 'المسافة بين إحداثيين',
  desc: 'المسافة المستقيمة على سطح الأرض بين نقطتين بخطوط العرض والطول (Haversine) بالكيلومتر والميل، مع اتجاه البوصلة.',
  keywords: 'distance between coordinates haversine gps lat lon مسافة احداثيات خط عرض طول بوصلة',
  fields: [F('lat1', 'خط عرض النقطة الأولى', 'number', { value: 30.0444, step: 'any', hint: 'مثال القاهرة: 30.0444، 31.2357' }),
    F('lon1', 'خط طول النقطة الأولى', 'number', { value: 31.2357, step: 'any' }),
    F('lat2', 'خط عرض النقطة الثانية', 'number', { value: 31.2001, step: 'any', hint: 'مثال الإسكندرية: 31.2001، 29.9187' }),
    F('lon2', 'خط طول النقطة الثانية', 'number', { value: 29.9187, step: 'any' })],
  run: function (v) {
    var r = coordinatesDistance(v.lat1, v.lon1, v.lat2, v.lon2);
    if (r.samePoint) return { text: 'النقطتان نفس المكان — المسافة صفر.' };
    return { text: 'المسافة: ' + fmt(r.km) + ' كم (' + fmt(r.miles) + ' ميل — ' + fmt(r.nauticalMiles) + ' ميل بحري)\n' +
      'الاتجاه الابتدائي من النقطة الأولى للتانية: ' + fmt(r.bearing, 0) + '° (' + r.compass + ')',
      note: 'دي مسافة خط مستقيم على سطح الأرض (Haversine)، مش مسافة طريق — الطريق الفعلي أطول دايمًا تقريبًا.' };
  } },
{ id: 'coordinates-converter', cat: 'util', name: 'محول الإحداثيات DMS والعشري',
  desc: 'حوّل خط العرض أو الطول بين الدرجات العشرية وصيغة الدرجات والدقائق والثواني (DMS) في الاتجاهين.',
  keywords: 'coordinates converter dms decimal degrees minutes seconds احداثيات تحويل درجات دقائق ثواني عشري',
  fields: [SEL('mode', 'اتجاه التحويل', [
      OPT('decimal-to-dms', 'عشري ← درجات/دقائق/ثواني'),
      OPT('dms-to-decimal', 'درجات/دقائق/ثواني ← عشري')], 'decimal-to-dms'),
    SEL('axis', 'نوع الإحداثي', [OPT('lat', 'خط عرض'), OPT('lon', 'خط طول')], 'lat'),
    F('decimal', 'الإحداثي العشري (للاتجاه الأول)', 'number', { value: 30.0444, step: 'any', hint: 'السالب = جنوب أو غرب' }),
    F('degrees', 'الدرجات (للاتجاه التاني)', 'number', { value: 30, min: 0 }),
    F('minutes', 'الدقائق', 'number', { value: 2, step: 'any' }),
    F('seconds', 'الثواني', 'number', { value: 39.84, step: 'any' }),
    SEL('hemisphere', 'الاتجاه (للاتجاه التاني)', [
      OPT('N', 'شمال N'), OPT('S', 'جنوب S'), OPT('E', 'شرق E'), OPT('W', 'غرب W')], 'N')],
  run: function (v) {
    var r = coordinatesConvert(v);
    return { text: (r.axis === 'lat' ? 'خط العرض' : 'خط الطول') + ':\n' +
      'عشري: ' + r.decimalText + '°\n' +
      'DMS: ' + r.dmsText + ' (' + r.hemisphereLabel + ')\n' +
      '------------------------\n' +
      'الدرجات: ' + fmt(r.degrees, 0) + ' — الدقائق: ' + fmt(r.minutes, 0) + ' — الثواني: ' + fmt(r.seconds) };
  } },
{ id: 'meeting-time-planner', cat: 'util', name: 'مخطط وقت اجتماع بين مدينتين',
  desc: 'ساعات العمل المشتركة بين مدينتين أو منطقتين زمنيتين في تاريخ معين، مع مراعاة التوقيت الصيفي تلقائيًا.',
  keywords: 'meeting time planner timezone overlap working hours اجتماع مدينتين مناطق زمنية ساعات عمل مشتركة توقيت',
  fields: [F('date', 'تاريخ الاجتماع', 'date', { value: '2026-12-21' }),
    SEL('zoneA', 'المدينة الأولى', TIMEZONES.map(function (z) { return OPT(z.value, z.label); }), 'Africa/Cairo'),
    F('startA', 'بداية عمل الأولى', 'time', { value: '09:00' }),
    F('endA', 'نهاية عمل الأولى', 'time', { value: '17:00' }),
    SEL('zoneB', 'المدينة الثانية', TIMEZONES.map(function (z) { return OPT(z.value, z.label); }), 'Europe/London'),
    F('startB', 'بداية عمل الثانية', 'time', { value: '09:00' }),
    F('endB', 'نهاية عمل الثانية', 'time', { value: '17:00' })],
  run: function (v) {
    var r = meetingTimePlanner(v);
    var diffH = Math.abs(r.differenceMinutes) / 60;
    var head = r.labelA + ' (UTC' + (r.offsetAMinutes >= 0 ? '+' : '') + fmt(r.offsetAMinutes / 60, 2).replace(/\.?0+$/, '') + ') عمل ' +
      r.workA.start + '–' + r.workA.end + '\n' +
      r.labelB + ' (UTC' + (r.offsetBMinutes >= 0 ? '+' : '') + fmt(r.offsetBMinutes / 60, 2).replace(/\.?0+$/, '') + ') عمل ' +
      r.workB.start + '–' + r.workB.end + '\n' +
      'فرق التوقيت في التاريخ ده: ' + fmt(diffH, 2).replace(/\.?0+$/, '') + ' ساعة' +
      (r.differenceMinutes === 0 ? ' (نفس التوقيت)' : r.differenceMinutes > 0 ? ' — الثانية متقدمة' : ' — الأولى متقدمة') + '\n' +
      '------------------------\n';
    if (!r.hasOverlap) {
      return { text: head + 'مفيش ساعات عمل مشتركة بين المدينتين في اليوم ده بساعات العمل دي — جرّب توسّع ساعات العمل أو يوم تاني.',
        note: 'الحساب بفروق التوقيت الفعلية في التاريخ المختار (بما فيها التوقيت الصيفي)، وساعات العمل في نفس اليوم المحلي من غير ورديات ليلية.' };
    }
    return { text: head +
      'الساعات المشتركة: ' + fmt(Math.floor(r.overlapMinutes / 60), 0) + ' ساعة و' + fmt(r.overlapMinutes % 60, 0) + ' دقيقة\n' +
      'في ' + r.labelA + ': من ' + r.overlapA.start.text + ' لـ' + r.overlapA.end.text + '\n' +
      'في ' + r.labelB + ': من ' + r.overlapB.start.text + ' لـ' + r.overlapB.end.text + '\n' +
      'أقرب موعد مقترح: ' + r.suggestedA.text + ' عند الأولى = ' + r.suggestedB.text + ' عند الثانية',
      note: 'الحساب بفروق التوقيت الفعلية في التاريخ المختار (بما فيها التوقيت الصيفي)، وساعات العمل في نفس اليوم المحلي من غير ورديات ليلية.' };
  } },
{ id: 'date-info-explorer', cat: 'util', name: 'مستكشف معلومات التاريخ',
  desc: 'كل معلومات أي تاريخ: يوم الأسبوع، رقم الأسبوع ISO، يوم السنة، الربع، وهل السنة كبيسة.',
  keywords: 'date info explorer iso week day of year quarter leap year معلومات تاريخ رقم اسبوع يوم السنة ربع كبيسة',
  fields: [F('date', 'التاريخ', 'date', { wide: true, value: '2026-12-19' })],
  run: function (v) {
    var r = dateInfoExplorer(v.date);
    return { text: r.fullText + '\n' +
      '------------------------\n' +
      'يوم الأسبوع: ' + r.weekday + ' (رقم ' + r.isoWeekday + ' في ترتيب ISO، الاتنين = 1)\n' +
      'رقم الأسبوع ISO: ' + fmt(r.isoWeek, 0) + ' من سنة ISO ' + fmt(r.isoYear, 0) + '\n' +
      'يوم السنة: ' + fmt(r.dayOfYear, 0) + ' من ' + fmt(r.daysInYear, 0) + ' (فاضل ' + fmt(r.daysLeftInYear, 0) + ' يوم بعد اليوم ده)\n' +
      'الربع: ' + fmt(r.quarter, 0) + ' — الشهر: ' + r.monthName + ' (' + fmt(r.daysInMonth, 0) + ' يوم)\n' +
      'السنة ' + fmt(r.year, 0) + ': ' + (r.isLeapYear ? 'كبيسة (366 يوم)' : 'مش كبيسة (365 يوم)') + '\n' +
      'إجازة نهاية أسبوع في مصر (جمعة/سبت): ' + (r.isWeekendEgypt ? 'أيوه' : 'لأ') };
  } },
{ id: 'recipe-scaler', cat: 'util', name: 'تحجيم مقادير وصفة',
  desc: 'كبّر أو صغّر مقادير أي وصفة من عدد حصص لعدد حصص تاني بنفس النسب.',
  keywords: 'recipe scaler servings ingredients scale تحجيم وصفة مقادير حصص كمية طبخ',
  fields: [F('ingredients', 'المقادير (كل مكوّن في سطر: الاسم، الكمية، الوحدة)', 'textarea', { wide: true, rows: 6, value: 'دقيق، 2، كوب\nسكر، 1، كوب\nبيض، 3، حبة\nلبن، 200، مل' }),
    F('fromServings', 'الوصفة الأصلية تكفي (حصص)', 'number', { value: 4, step: 'any' }),
    F('toServings', 'عايزها تكفي (حصص)', 'number', { value: 6, step: 'any' })],
  run: function (v) {
    var r = recipeScale(v.ingredients, v.fromServings, v.toServings);
    var lines = ['المقادير لـ' + fmt(r.toServings) + ' حصص (معامل التحجيم ×' + fmt(r.factor, 3).replace(/\.?0+$/, '') + '):'];
    r.items.forEach(function (item) {
      lines.push('• ' + item.name + ': ' + fmt(item.scaled, 2).replace(/\.?0+$/, '') +
        (item.unit ? ' ' + item.unit : '') + ' (كانت ' + fmt(item.quantity) + (item.unit ? ' ' + item.unit : '') + ')');
    });
    return { text: lines.join('\n'),
      note: 'التحجيم خطي بنفس النسب — التوابل والملح والخميرة ووقت التسوية مش دايمًا بيزيدوا بنفس النسبة، ذوق وظبط بنفسك.' };
  } },
{ id: 'paint-tile-calculator', cat: 'util', name: 'حاسبة الدهان والبلاط',
  desc: 'عدد علب الدهان أو البلاطات والكراتين لأي مساحة، مع الوشوش ونسبة هالك للقص والكسر.',
  keywords: 'paint tile calculator coverage waste cans boxes دهان بلاط مساحة تغطية هالك علب كراتين سيراميك',
  fields: [SEL('mode', 'نوع الحساب', [OPT('paint', 'دهان'), OPT('tile', 'بلاط / سيراميك')], 'paint'),
    F('length', 'طول المساحة بالمتر', 'number', { value: 5, step: 'any' }),
    F('width', 'عرض المساحة بالمتر', 'number', { value: 4, step: 'any' }),
    F('wastePercent', 'نسبة الهالك %', 'number', { value: 10, step: 'any', hint: 'قص وكسر وزيادات — 10% بداية معقولة' }),
    F('coveragePerCan', 'تغطية علبة الدهان (م²/علبة)', 'number', { value: 10, step: 'any', hint: 'للدهان بس — مكتوبة على العلبة' }),
    F('coats', 'عدد وشوش الدهان', 'number', { value: 2, min: 1, max: 10 }),
    F('tileLengthCm', 'طول البلاطة بالسم', 'number', { value: 60, step: 'any', hint: 'للبلاط بس' }),
    F('tileWidthCm', 'عرض البلاطة بالسم', 'number', { value: 60, step: 'any' }),
    F('tilesPerBox', 'بلاطات في الكرتونة (0 لو مش عارف)', 'number', { value: 0, min: 0 })],
  run: function (v) {
    var r = paintTileCalc(v);
    if (r.mode === 'paint') {
      return { text: 'المساحة: ' + fmt(r.area) + ' م² × ' + fmt(r.coats, 0) + ' وشوش + هالك ' + fmt(r.wastePercent) + '% = ' + fmt(r.paintAreaWithWaste) + ' م² دهان\n' +
        'تغطية العلبة: ' + fmt(r.coveragePerCan) + ' م²\n' +
        '------------------------\n' +
        'محتاج: ' + fmt(r.cans, 0) + ' علبة (الحساب الدقيق ' + fmt(r.cansExact) + ' علبة، متقرب لأعلى)',
        note: 'التغطية الحقيقية بتختلف بحالة الحيطة واللون والبرايمر — اسأل بتاع الدهانات وخد علبة زيادة للرتوش لو اللون مخلوط مخصوص.' };
    }
    return { text: 'المساحة: ' + fmt(r.area) + ' م² + هالك ' + fmt(r.wastePercent) + '% = ' + fmt(r.areaWithWaste) + ' م²\n' +
      'مساحة البلاطة (' + fmt(r.tileLengthCm) + '×' + fmt(r.tileWidthCm) + ' سم): ' + fmt(r.tileArea, 4) + ' م²\n' +
      '------------------------\n' +
      'محتاج: ' + fmt(r.tiles, 0) + ' بلاطة (الحساب الدقيق ' + fmt(r.tilesExact, 1) + '، متقرب لأعلى)' +
      (r.boxes != null ? '\nيعني ' + fmt(r.boxes, 0) + ' كرتونة (الكرتونة ' + fmt(r.tilesPerBox, 0) + ' بلاطة)' : ''),
      note: 'الهالك بيزيد مع القصات الكتير والتركيب المائل — وخلّي بلاطات احتياطي من نفس التشغيلة للكسر بعدين.' };
  } },
{ id: 'statistics-calculator', cat: 'util', name: 'حاسبة الإحصاء الوصفي',
  desc: 'متوسط ووسيط ومنوال وانحراف معياري ومدى وربيعيات لأي قائمة أرقام.',
  keywords: 'statistics calculator mean median mode standard deviation range احصاء متوسط وسيط منوال انحراف معياري مدى',
  fields: [F('numbers', 'الأرقام (افصلها بفاصلة أو مسافة أو سطر)', 'textarea', { wide: true, rows: 4, dir: 'ltr', value: '12, 15, 15, 18, 21, 24, 30' })],
  run: function (v) {
    var r = statisticsCalc(v.numbers);
    return { text: 'العدد: ' + fmt(r.count, 0) + ' — المجموع: ' + fmt(r.sum, 4).replace(/\.?0+$/, '') + '\n' +
      'المتوسط الحسابي: ' + fmt(r.mean, 4).replace(/\.?0+$/, '') + '\n' +
      'الوسيط: ' + fmt(r.median, 4).replace(/\.?0+$/, '') + '\n' +
      'المنوال: ' + (r.modes.length ? r.modes.map(function (x) { return fmt(x, 4).replace(/\.?0+$/, ''); }).join('، ') +
        ' (اتكرر ' + fmt(r.modeFrequency, 0) + ' مرات)' : 'مفيش منوال — مفيش رقم اتكرر') + '\n' +
      '------------------------\n' +
      'الأصغر: ' + fmt(r.min, 4).replace(/\.?0+$/, '') + ' — الأكبر: ' + fmt(r.max, 4).replace(/\.?0+$/, '') +
      ' — المدى: ' + fmt(r.range, 4).replace(/\.?0+$/, '') + '\n' +
      'الربيع الأول Q1: ' + fmt(r.q1, 4).replace(/\.?0+$/, '') + ' — الربيع التالت Q3: ' + fmt(r.q3, 4).replace(/\.?0+$/, '') + '\n' +
      'الانحراف المعياري (مجتمع): ' + fmt(r.stdPopulation, 4).replace(/\.?0+$/, '') +
      ' — التباين: ' + fmt(r.variancePopulation, 4).replace(/\.?0+$/, '') +
      (r.stdSample != null ? '\nالانحراف المعياري (عيّنة): ' + fmt(r.stdSample, 4).replace(/\.?0+$/, '') +
        ' — التباين: ' + fmt(r.varianceSample, 4).replace(/\.?0+$/, '') : ''),
      note: '«مجتمع» لو الأرقام دي هي كل البيانات، و«عيّنة» لو هي جزء من بيانات أكبر وعايز تقدّر تشتتها.' };
  } },
{ id: 'electricity-tier-bill', cat: 'util', name: 'فاتورة كهرباء بشرائح يدوية',
  desc: 'احسب فاتورتك بشرائح أسعار تكتبها بنفسك من فاتورتك أو تعريفة شركتك، مع الرسوم الثابتة والضريبة — مفيش أسعار رسمية مدمجة هنا.',
  keywords: 'electricity tier bill kwh slab tariff فاتورة كهرباء شرائح استهلاك كيلووات تعريفة',
  fields: [F('kwh', 'الاستهلاك بالكيلووات ساعة', 'number', { value: 350, step: 'any' }),
    F('tiers', 'الشرائح (كل سطر: حد الشريحة التراكمي، السعر — وآخر شريحة مفتوحة: *، السعر)', 'textarea',
      { wide: true, rows: 5, dir: 'ltr', value: '50, 0.68\n100, 0.78\n200, 0.95\n350, 1.55\n*, 1.95',
        hint: 'دي أرقام مثال للتوضيح بس، مش تعريفة رسمية — بدّلها بأرقام فاتورتك' }),
    F('fixedFee', 'رسوم ثابتة / خدمة عملاء (اختياري)', 'number', { value: 0, step: 'any' }),
    F('taxPercent', 'ضريبة أو رسوم إضافية % (اختياري)', 'number', { value: 0, step: 'any' })],
  run: function (v) {
    var r = electricityTierBillCalc(v);
    var lines = ['استهلاكك: ' + fmt(r.kwh) + ' كيلووات ساعة'];
    r.breakdown.forEach(function (b) {
      lines.push('الشريحة ' + b.tier + ' (' + fmt(b.fromKwh, 0) + '–' +
        (b.toKwh == null ? 'مفتوح' : fmt(b.toKwh, 0)) + '): ' + fmt(b.kwh) +
        ' ك.و.س × ' + fmt(b.price, 4) + ' = ' + fmt(b.cost));
    });
    lines.push('------------------------');
    lines.push('تكلفة الطاقة: ' + fmt(r.energyCost));
    if (r.fixedFee > 0) lines.push('رسوم ثابتة: ' + fmt(r.fixedFee));
    if (r.tax > 0) lines.push('ضريبة/رسوم ' + fmt(r.taxPercent) + '%: ' + fmt(r.tax));
    lines.push('الإجمالي التقريبي: ' + fmt(r.total) +
      (r.kwh > 0 ? ' (متوسط ' + fmt(r.averagePricePerKwh, 4) + ' لكل كيلووات ساعة)' : ''));
    return { text: lines.join('\n'),
      note: 'الحساب على الشرائح اللي كتبتها بنفسك بس — راجع تعريفة شركتك الحالية وفاتورتك الفعلية، لأن الأسعار والرسوم بتتغير ومش مدمجة هنا.' };
  } },
{ id: 'travel-budget-planner', cat: 'util', name: 'مخطط ميزانية سفر',
  desc: 'ميزانية رحلة كاملة: مواصلات وإقامة وأكل وأنشطة واحتياطي، بالإجمالي وللفرد ولليوم، ومقارنتها بميزانيتك القصوى.',
  keywords: 'travel budget planner trip cost per person سفر ميزانية رحلة تكلفة فرد إقامة طيران',
  fields: [F('days', 'عدد أيام الرحلة', 'number', { value: 5, min: 1, max: 365 }),
    F('nights', 'عدد الليالي', 'number', { value: 4, min: 0, max: 365 }),
    F('travelers', 'عدد المسافرين', 'number', { value: 2, min: 1, max: 100 }),
    F('transport', 'مواصلات / طيران (إجمالي الكل)', 'number', { value: 8000, step: 'any' }),
    F('lodgingPerNight', 'الإقامة في الليلة (إجمالي)', 'number', { value: 1500, step: 'any' }),
    F('foodPerDayPerPerson', 'أكل وشرب للفرد في اليوم', 'number', { value: 500, step: 'any' }),
    F('activitiesPerDayPerPerson', 'أنشطة وخروجات للفرد في اليوم', 'number', { value: 300, step: 'any' }),
    F('miscPercent', 'احتياطي / مصاريف إضافية %', 'number', { value: 10, step: 'any' }),
    F('budgetCap', 'ميزانيتك القصوى (اختياري — 0 لو مفيش)', 'number', { value: 0, step: 'any' })],
  run: function (v) {
    var r = travelBudgetCalc(v);
    var lines = [
      'رحلة ' + fmt(r.days, 0) + ' أيام / ' + fmt(r.nights, 0) + ' ليالي لـ' + fmt(r.travelers, 0) + ' مسافرين',
      'مواصلات: ' + fmt(r.transport),
      'إقامة (' + fmt(r.lodgingPerNight) + ' × ' + fmt(r.nights, 0) + ' ليالي): ' + fmt(r.lodging),
      'أكل وشرب: ' + fmt(r.food),
      'أنشطة وخروجات: ' + fmt(r.activities),
      'احتياطي ' + fmt(r.miscPercent) + '%: ' + fmt(r.misc),
      '------------------------',
      'الإجمالي: ' + fmt(r.total),
      'للفرد: ' + fmt(r.perPerson) + ' — لليوم (للكل): ' + fmt(r.perDay) +
        ' — للفرد في اليوم: ' + fmt(r.perPersonPerDay)
    ];
    if (r.budgetCap > 0) {
      lines.push(r.withinCap
        ? 'جوه ميزانيتك (' + fmt(r.budgetCap) + ') — فاضل ' + fmt(r.remainingVsCap)
        : 'عدّيت ميزانيتك (' + fmt(r.budgetCap) + ') بزيادة ' + fmt(-r.remainingVsCap));
    }
    return { text: lines.join('\n'),
      note: 'كل الأرقام منك — الأسعار بتتغير بالموسم والحجز المبكر، فخلي الاحتياطي موجود ومتشيلوش.' };
  } },
{ id: 'shared-housing-split', cat: 'util', name: 'تقسيم مصاريف سكن مشترك',
  desc: 'قسّم الإيجار على السكان بمساحة الأوضة أو بالتساوي، والمرافق بالتساوي، واعرف نصيب كل واحد بالظبط.',
  keywords: 'shared housing rent split roommates utilities سكن مشترك تقسيم ايجار مرافق زملاء سكن',
  fields: [F('rent', 'الإيجار الشهري', 'number', { value: 9000, step: 'any' }),
    F('utilities', 'مرافق وخدمات شهرية (كهرباء ومية ونت…)', 'number', { value: 1200, step: 'any' }),
    F('people', 'السكان (كل سطر: الاسم، مساحة الأوضة بالمتر — أو الاسم بس للتقسيم بالتساوي)', 'textarea',
      { wide: true, rows: 4, value: 'أحمد، 16\nمحمد، 12\nكريم، 12' })],
  run: function (v) {
    var r = sharedHousingSplitCalc(v);
    var lines = ['إيجار ' + fmt(r.rent) + ' + مرافق ' + fmt(r.utilities) +
      ' = ' + fmt(r.total) + ' على ' + fmt(r.peopleCount, 0) + ' سكان', '------------------------'];
    r.people.forEach(function (p) {
      lines.push(p.name + ': إيجار ' + fmt(p.rentShare) + ' (' + fmt(p.percentOfRent, 1) +
        '% من الإيجار) + مرافق ' + fmt(p.utilitiesShare) + ' = ' + fmt(p.total));
    });
    return { text: lines.join('\n'),
      note: 'الإيجار اتقسم بنسبة مساحة/وزن كل واحد، والمرافق بالتساوي. لو حد بيستهلك أكتر (تكييف مثلًا) اتفقوا على وزن مختلف وحطوه مكان المساحة.' };
  } },
{ id: 'vehicle-speed-consumption-converter', cat: 'util', name: 'محوّل سرعة واستهلاك مركبات',
  desc: 'حوّل السرعة بين كم/ساعة وميل/ساعة ومتر/ثانية وعقدة، والاستهلاك بين لتر/100كم وكم/لتر وميل/جالون، مع تكلفة ووقت رحلة.',
  keywords: 'vehicle speed consumption converter mpg l/100km kmh mph knots سرعة استهلاك وقود تحويل ميل جالون عقدة',
  fields: [F('speed', 'السرعة', 'number', { value: 90, step: 'any' }),
    SEL('speedUnit', 'وحدة السرعة', [
      OPT('kmh', 'كم/ساعة'), OPT('mph', 'ميل/ساعة'),
      OPT('ms', 'متر/ثانية'), OPT('knots', 'عقدة')], 'kmh'),
    F('consumption', 'استهلاك الوقود', 'number', { value: 8, step: 'any' }),
    SEL('consumptionUnit', 'وحدة الاستهلاك', [
      OPT('l100', 'لتر / 100 كم'), OPT('kml', 'كم / لتر'),
      OPT('mpg-us', 'ميل / جالون أمريكي'), OPT('mpg-uk', 'ميل / جالون إنجليزي')], 'l100'),
    F('distanceKm', 'مسافة رحلة بالكيلومتر (اختياري)', 'number', { value: 300, step: 'any' }),
    F('fuelPrice', 'سعر لتر الوقود (اختياري)', 'number', { value: 15, step: 'any' })],
  run: function (v) {
    var r = vehicleSpeedConsumptionCalc(v);
    var lines = [
      'السرعة: ' + fmt(r.kmh, 1) + ' كم/ساعة = ' + fmt(r.mph, 1) + ' ميل/ساعة = ' +
        fmt(r.ms, 1) + ' متر/ثانية = ' + fmt(r.knots, 1) + ' عقدة',
      'الاستهلاك: ' + fmt(r.litersPer100Km) + ' لتر/100كم = ' + fmt(r.kmPerLiter, 1) +
        ' كم/لتر = ' + fmt(r.mpgUs, 1) + ' ميل/جالون أمريكي (' + fmt(r.mpgUk, 1) + ' إنجليزي)'
    ];
    if (r.tripLiters != null) {
      lines.push('------------------------');
      lines.push('رحلة ' + fmt(r.distanceKm) + ' كم: حوالي ' + fmt(r.tripLiters, 1) + ' لتر' +
        (r.tripCost != null ? ' بتكلفة ' + fmt(r.tripCost) : '') +
        '، ووقتها بسرعة ثابتة حوالي ' + fmt(r.tripHours, 1) + ' ساعة');
    }
    return { text: lines.join('\n'),
      note: 'الاستهلاك الحقيقي بيختلف بالزحمة والتكييف والحمولة وأسلوب السواقة — والوقت من غير وقفات.' };
  } },
{ id: 'pet-age-human-years', cat: 'util', name: 'عمر الحيوان الأليف بسنوات بشرية',
  desc: 'عمر كلبك أو قطتك بما يعادله تقريبًا من سنين البشر، بمعادلات شائعة تراعي حجم الكلب — مش «اضرب في 7».',
  keywords: 'pet age human years dog cat calculator عمر كلب قطة سنوات بشرية حيوان اليف',
  fields: [SEL('species', 'نوع الحيوان', [OPT('dog', 'كلب'), OPT('cat', 'قطة')], 'dog'),
    F('ageYears', 'عمره بالسنين (ممكن كسور، مثال 0.5)', 'number', { value: 5, step: 'any' }),
    SEL('dogSize', 'حجم الكلب (للكلاب بس)', [
      OPT('small', 'صغير'), OPT('medium', 'متوسط'), OPT('large', 'كبير')], 'medium')],
  run: function (v) {
    var r = petAgeCalc(v.species, v.ageYears, v.dogSize);
    return { text: (r.species === 'dog' ? 'كلبك' : 'قطتك') + ' عمره ' + fmt(r.ageYears, 1) +
      ' سنة ≈ ' + fmt(r.humanYears, 0) + ' سنة بشرية تقريبًا\n' +
      'المرحلة: ' + r.stage,
      note: 'معادلة تقريبية شائعة (أول سنة ≈ 15، التانية +9، وبعدها +' +
        fmt(r.perYearAfterTwo, 0) + ' كل سنة) — العمر الصحي الحقيقي بيختلف بالسلالة والوزن والرعاية، والبيطري هو المرجع.' };
  } },
{ id: 'car-maintenance-schedule', cat: 'util', name: 'مخطط صيانة سيارة بالكيلومترات',
  desc: 'إمتى الصيانة الجاية: زيت وصيانة شاملة وكاوتش، من عدادك الحالي وفواصل تكتبها بنفسك، مع تاريخ تقريبي من مشيك اليومي.',
  keywords: 'car maintenance schedule oil change km due صيانة سيارة زيت عداد كيلومتر موعد تغيير',
  fields: [F('currentKm', 'عداد العربية الحالي (كم)', 'number', { value: 85000, step: 'any' }),
    F('dailyKm', 'مشيك اليومي التقريبي (كم/يوم، اختياري)', 'number', { value: 40, step: 'any' }),
    F('oilLastKm', 'آخر تغيير زيت عند (كم)', 'number', { value: 80000, step: 'any' }),
    F('oilIntervalKm', 'فاصل تغيير الزيت (كم)', 'number', { value: 10000, step: 'any', hint: 'حسب كتالوج عربيتك ونوع الزيت' }),
    F('majorLastKm', 'آخر صيانة شاملة عند (كم)', 'number', { value: 60000, step: 'any' }),
    F('majorIntervalKm', 'فاصل الصيانة الشاملة (كم)', 'number', { value: 40000, step: 'any' }),
    F('tireLastKm', 'آخر تدوير/فحص كاوتش عند (كم)', 'number', { value: 80000, step: 'any' }),
    F('tireIntervalKm', 'فاصل تدوير الكاوتش (كم)', 'number', { value: 10000, step: 'any' })],
  run: function (v) {
    var r = carMaintenanceCalc(v);
    var lines = ['عدادك الحالي: ' + fmt(r.currentKm, 0) + ' كم', '------------------------'];
    r.items.forEach(function (item) {
      lines.push(item.label + ': الجاية عند ' + fmt(item.nextKm, 0) + ' كم — ' +
        (item.overdue ? 'متأخرة بـ' + fmt(-item.remainingKm, 0) + ' كم!'
          : item.dueSoon ? 'قربت — فاضل ' + fmt(item.remainingKm, 0) + ' كم بس'
          : 'فاضل ' + fmt(item.remainingKm, 0) + ' كم') +
        (item.estimatedDateIso ? ' (حوالي ' + item.estimatedDateIso + ' بمشيك اليومي)' : ''));
    });
    return { text: lines.join('\n'),
      note: 'الفواصل اللي كتبتها هي المرجع — كتالوج العربية والوكيل بيحددوا الفواصل الرسمية، وبعض الصيانات مرتبطة بالزمن كمان مش بالكيلومترات بس.' };
  } },
{ id: 'screen-size-from-diagonal', cat: 'util', name: 'أبعاد شاشة من القطر والنسبة',
  desc: 'عرض وارتفاع ومساحة أي شاشة أو تلفزيون من قطرها ونسبة أبعادها، بالبوصة والسم — عشان تعرف هتليق في مكانها ولا لأ.',
  keywords: 'screen size diagonal aspect ratio width height tv dimensions ابعاد شاشة قطر عرض ارتفاع تلفزيون',
  fields: [F('diagonal', 'قطر الشاشة', 'number', { value: 55, step: 'any' }),
    SEL('unit', 'وحدة القطر', [OPT('inch', 'بوصة'), OPT('cm', 'سم')], 'inch'),
    F('ratioW', 'نسبة العرض', 'number', { value: 16, step: 'any' }),
    F('ratioH', 'نسبة الارتفاع', 'number', { value: 9, step: 'any' })],
  run: function (v) {
    var r = screenSizeCalc(v);
    return { text: 'شاشة ' + fmt(r.diagonalInch, 1) + ' بوصة (' + fmt(r.diagonalCm, 1) +
      ' سم) بنسبة ' + fmt(r.ratioW) + ':' + fmt(r.ratioH) + '\n' +
      '------------------------\n' +
      'العرض: ' + fmt(r.widthCm, 1) + ' سم (' + fmt(r.widthInch, 1) + ' بوصة)\n' +
      'الارتفاع: ' + fmt(r.heightCm, 1) + ' سم (' + fmt(r.heightInch, 1) + ' بوصة)\n' +
      'مساحة الشاشة: ' + fmt(r.areaSqCm, 0) + ' سم² (' + fmt(r.areaSqInch, 0) + ' بوصة²)\n' +
      'المحيط: ' + fmt(r.perimeterCm, 1) + ' سم',
      note: 'دي أبعاد منطقة العرض نفسها من غير إطار أو قاعدة — زوّد كام سم للإطار وانت بتقيس المكان.' };
  } },
{ id: 'map-coordinates-links', cat: 'util', name: 'روابط خرائط من الإحداثيات',
  desc: 'حوّل خط العرض والطول لروابط جاهزة: خرائط جوجل واتجاهاتها وOpenStreetMap وApple Maps ورابط geo للموبايل.',
  keywords: 'map coordinates links google maps osm apple geo latitude longitude روابط خرائط احداثيات موقع اتجاهات',
  fields: [F('lat', 'خط العرض Latitude', 'number', { value: 30.0444, step: 'any', dir: 'ltr' }),
    F('lon', 'خط الطول Longitude', 'number', { value: 31.2357, step: 'any', dir: 'ltr' }),
    F('label', 'اسم المكان (اختياري)', 'text', { placeholder: 'مثال: ميدان التحرير' }),
    F('zoom', 'مستوى التقريب Zoom (1–21)', 'number', { value: 16, min: 1, max: 21 })],
  run: function (v) {
    var r = mapLinksCalc(v);
    return { text: 'الإحداثيات: ' + r.coordsText + (r.label ? ' — ' + r.label : '') + '\n' +
      '------------------------\n' +
      'خرائط جوجل:\n' + r.googleMaps + '\n' +
      'اتجاهات جوجل للمكان:\n' + r.googleDirections + '\n' +
      'OpenStreetMap:\n' + r.openStreetMap + '\n' +
      'Apple Maps:\n' + r.appleMaps + '\n' +
      'رابط geo (بيفتح تطبيق الخرائط في الموبايل):\n' + r.geoUri,
      note: 'الروابط بتتولد هنا بس ومفيش حاجة بتتبعت لأي مكان — الموقع بيظهر للي تبعتله الرابط، فمتشاركش إحداثيات مكان خاص مع حد مش واثق فيه.' };
  } },
{ id: 'oven-temperature-time-converter', cat: 'util', name: 'محوّل درجات ووقت الفرن',
  desc: 'حوّل حرارة الفرن بين مئوية وفهرنهايت وGas Mark، مع حرارة الفرن المروحة ووقت بدء فحص التسوية.',
  keywords: 'oven temperature converter gas mark fahrenheit celsius fan فرن درجة حرارة غاز مارك فهرنهايت مروحة تسوية',
  fields: [F('temp', 'درجة الحرارة', 'number', { value: 180, step: 'any' }),
    SEL('unit', 'الوحدة', [
      OPT('celsius', 'مئوية °C'), OPT('fahrenheit', 'فهرنهايت °F'),
      OPT('gas', 'Gas Mark')], 'celsius'),
    F('minutes', 'وقت التسوية بالدقايق (اختياري)', 'number', { value: 45, step: 'any' })],
  run: function (v) {
    var r = ovenTempTimeCalc(v);
    var lines = [
      'الحرارة: ' + fmt(r.celsius, 0) + '°م = ' + fmt(r.fahrenheit, 0) + '°ف = Gas Mark ' +
        fmt(r.gasMark) + (r.gasExact ? '' : ' (أقرب درجة)') + ' — فرن ' + r.description,
      'فرن بمروحة (Fan): حوالي ' + fmt(r.fanCelsius, 0) + '°م (' + fmt(r.fanFahrenheit, 0) + '°ف)'
    ];
    if (r.minutes > 0) {
      lines.push('وقت التسوية: ' + fmt(r.minutes, 0) + ' دقيقة — ابدأ افحص من الدقيقة ' +
        fmt(r.checkFromMinutes, 0) + ' تقريبًا');
    }
    return { text: lines.join('\n'),
      note: 'تحويلات Gas Mark والمروحة تقريبية وبتختلف من فرن لفرن — ترمومتر فرن وعلامات النضج (لون، خلة، حرارة داخلية) أصدق من أي جدول.' };
  } },
{ id: 'work-shift-schedule-generator', cat: 'util', name: 'مولّد جدول ورديات عمل',
  desc: 'جدول ورديات متكرر من تاريخ بداية ونمط ورديات، مع توزيع الفريق بالتناوب وعدّ كل وردية.',
  keywords: 'work shift schedule generator roster rotation ورديات جدول عمل تناوب فريق مواعيد',
  fields: [F('startDate', 'تاريخ بداية الجدول', 'date', { value: '2026-12-21' }),
    F('days', 'عدد أيام الجدول', 'number', { value: 14, min: 1, max: 92 }),
    F('pattern', 'نمط الورديات بالترتيب (افصل بفاصلة)', 'text',
      { wide: true, value: 'صباحي، صباحي، ليلي، ليلي، إجازة، إجازة' }),
    F('people', 'أسماء الفريق بالتناوب (اختياري — افصل بفاصلة أو سطر)', 'textarea',
      { wide: true, rows: 3, value: 'أحمد\nمحمد\nكريم' })],
  run: function (v) {
    var r = workShiftScheduleCalc(v);
    var lines = ['جدول ' + fmt(r.days, 0) + ' يوم من ' + r.startIso +
      ' — النمط: ' + r.pattern.join(' ← '), '------------------------'];
    r.entries.forEach(function (e) {
      lines.push(e.iso + ' (' + e.weekday + '): ' + e.shift +
        (e.person ? ' — ' + e.person : ''));
    });
    lines.push('------------------------');
    lines.push('عدّ الورديات: ' + Object.keys(r.counts).map(function (k) {
      return k + ' × ' + r.counts[k];
    }).join('، '));
    return { text: lines.join('\n'),
      note: 'التناوب هنا واحد كل يوم بالترتيب — راجع قوانين الشغل عندك في ساعات الراحة والورديات الليلية قبل ما تعتمد أي جدول.' };
  } },
{ id: 'air-conditioner-cost-estimate', cat: 'util', name: 'تكلفة تشغيل التكييف التقريبية',
  desc: 'استهلاك وتكلفة تكييفك من قدرته وكفاءته EER وساعات التشغيل وسعر الكيلووات، مع نسبة شغل الكمبروسر.',
  keywords: 'air conditioner cost estimate btu eer kwh تكييف تكلفة تشغيل استهلاك كهرباء قدرة حصان',
  fields: [F('capacity', 'قدرة التكييف', 'number', { value: 1.5, step: 'any' }),
    SEL('capacityUnit', 'وحدة القدرة', [OPT('hp', 'حصان'), OPT('btu', 'BTU')], 'hp'),
    F('eer', 'كفاءة الطاقة EER (من ملصق الجهاز)', 'number', { value: 11, step: 'any', hint: 'لو مش عارفها سيب 11 كتقدير متوسط' }),
    F('hoursPerDay', 'ساعات التشغيل في اليوم', 'number', { value: 8, step: 'any' }),
    F('days', 'عدد الأيام', 'number', { value: 30, min: 1, max: 366 }),
    F('pricePerKwh', 'سعر الكيلووات ساعة', 'number', { value: 1.5, step: 'any', hint: 'من فاتورتك — السعر الفعلي بيختلف بالشريحة' }),
    F('dutyPercent', 'نسبة شغل الكمبروسر %', 'number', { value: 70, step: 'any', hint: 'الإنفرتر والعزل الكويس بيقللوها' })],
  run: function (v) {
    var r = airConditionerCostCalc(v);
    return { text: 'تكييف حوالي ' + fmt(r.btu, 0) + ' BTU (' + fmt(r.hpApprox, 1) +
      ' حصان) بكفاءة EER ' + fmt(r.eer, 1) + '\n' +
      'سحب الكهرباء وقت شغل الكمبروسر: حوالي ' + fmt(r.wattsFull, 0) + ' وات' +
      ' — والمتوسط بنسبة شغل ' + fmt(r.dutyPercent, 0) + '%: ' + fmt(r.wattsAverage, 0) + ' وات\n' +
      '------------------------\n' +
      'استهلاك اليوم (' + fmt(r.hoursPerDay, 1) + ' ساعة): ' + fmt(r.kwhPerDay, 1) +
      ' كيلووات ساعة بتكلفة ' + fmt(r.costPerDay) + '\n' +
      'إجمالي ' + fmt(r.days, 0) + ' يوم: ' + fmt(r.kwhTotal, 0) +
      ' كيلووات ساعة بتكلفة تقريبية ' + fmt(r.costTotal),
      note: 'تقدير تقريبي: الحرارة بره والعزل ودرجة التبريد وحالة الفلاتر بيفرقوا جامد، وسعر الكيلووات بيزيد مع الشرائح الأعلى.' };
  } },
{ id: 'bakers-percentage-calculator', cat: 'util', name: 'حاسبة نسب العجين Baker\'s Percentage',
  desc: 'نسب مكونات العجين كنسبة من وزن الدقيق (الدقيق دايمًا 100%)، ونسبة الترطيب، وتكبير الوصفة لوزن عجين مستهدف.',
  keywords: 'bakers percentage dough hydration flour bread عجين خبز نسبة دقيق ترطيب مكونات مخبوزات',
  fields: [SEL('mode', 'وضع الحساب', [
      OPT('grams', 'من الجرامات ← النسب %'),
      OPT('percent', 'من النسب % ← الجرامات')], 'grams'),
    F('flourGrams', 'وزن الدقيق بالجرام', 'number', { value: 500, step: 'any' }),
    F('ingredients', 'المكونات من غير الدقيق (كل سطر: الاسم، الجرامات أو النسبة حسب الوضع)', 'textarea',
      { wide: true, rows: 5, value: 'ماء، 350\nملح، 10\nخميرة، 5\nزيت، 15' }),
    F('targetDoughGrams', 'وزن عجين مستهدف بالجرام (اختياري — 0 لو مش عايز تكبير)', 'number', { value: 0, step: 'any' })],
  run: function (v) {
    var r = bakersPercentageCalc(v);
    var lines = ['دقيق: ' + fmt(r.flourGrams) + ' جم (100%)'];
    r.items.forEach(function (item) {
      lines.push(item.name + ': ' + fmt(item.grams, 1) + ' جم (' + fmt(item.percent, 1) + '%)');
    });
    lines.push('------------------------');
    lines.push('إجمالي العجين: ' + fmt(r.totalGrams, 1) + ' جم — مجموع النسب ' + fmt(r.totalPercent, 1) + '%');
    if (r.hydrationPercent != null) {
      lines.push('نسبة الترطيب (الماء/الدقيق): ' + fmt(r.hydrationPercent, 1) + '%');
    }
    if (r.scaledItems) {
      lines.push('------------------------');
      lines.push('لوزن عجين ' + fmt(r.targetDoughGrams) + ' جم (معامل ×' + fmt(r.scaleFactor, 3) + '):');
      lines.push('دقيق: ' + fmt(r.scaledFlourGrams, 1) + ' جم');
      r.scaledItems.forEach(function (item) {
        lines.push(item.name + ': ' + fmt(item.grams, 1) + ' جم (' + fmt(item.percent, 1) + '%)');
      });
    }
    return { text: lines.join('\n'),
      note: 'نسب المخبوزات مرجعها الدقيق دايمًا — امتصاص الدقيق للمية بيختلف بنوعه، فزوّد المية بالتدريج وراقب قوام العجين.' };
  } },
{ id: 'ramadan-countdown-manual', cat: 'util', name: 'عدّاد تنازلي لتاريخ تدخله بنفسك',
  desc: 'عدّ تنازلي بالأيام والأسابيع لتاريخ تكتبه انت بنفسك (زي بداية رمضان حسب مصدرك) — الأداة مش بتخترع أي تاريخ ديني.',
  keywords: 'ramadan countdown manual date days عد تنازلي رمضان تاريخ يدوي ايام باقي',
  fields: [F('targetDate', 'التاريخ اللي عايز تعدّ له (من مصدرك انت)', 'date', {}),
    F('label', 'اسم المناسبة (اختياري)', 'text', { placeholder: 'مثال: بداية رمضان حسب تقويم بلدي' })],
  run: function (v) {
    var r = ramadanCountdownManualCalc(v);
    var head = r.status === 'future'
      ? 'باقي ' + fmt(r.diffDays, 0) + ' يوم على «' + r.label + '» (' + r.targetIso + '، ' + r.targetWeekday + ')' +
        (r.weeks > 0 ? ' — يعني ' + fmt(r.weeks, 0) + ' أسبوع و' + fmt(r.extraDays, 0) + ' يوم' : '')
      : r.status === 'today'
        ? 'النهارده (' + r.todayIso + ') هو نفس التاريخ اللي كتبته لـ«' + r.label + '».'
        : 'التاريخ اللي كتبته لـ«' + r.label + '» (' + r.targetIso + ') عدّى من ' + fmt(-r.diffDays, 0) + ' يوم.';
    return { text: head + '\nاليوم: ' + r.todayIso + ' — التاريخ المستهدف من إدخالك اليدوي: ' + r.targetIso,
      note: U5_RELIGIOUS_NOTE };
  } },
{ id: 'imsakia-template-manual', cat: 'util', name: 'قالب إمساكية بمواقيت يدوية',
  desc: 'جدول إمساكية منظم قابل للنسخ والتحميل، بمواقيت صلاة تكتبها انت بنفسك لكل يوم أو سطر واحد يتكرر — الأداة مش بتحسب مواقيت ولا بتخترع تواريخ.',
  keywords: 'imsakia template manual prayer times ramadan timetable إمساكية مواقيت صلاة رمضان جدول يدوي فجر مغرب',
  fields: [F('startDate', 'تاريخ بداية الجدول (من مصدرك انت)', 'date', {}),
    F('days', 'عدد أيام الجدول (1–31)', 'number', { min: 1, max: 31, hint: 'عدّله حسب مصدرك — الأداة مش بتحدد طول الشهر' }),
    F('city', 'المدينة أو المكان (اختياري)', 'text', { placeholder: 'مثال: الزقازيق' }),
    F('times', 'المواقيت اليدوية — كل سطر: فجر، شروق، ظهر، عصر، مغرب، عشاء (سطر واحد يتكرر، أو سطر لكل يوم)', 'textarea',
      { wide: true, rows: 6, placeholder: 'صيغة السطر: HH:MM، HH:MM، HH:MM، HH:MM، HH:MM، HH:MM — اكتب مواقيت مدينتك من مصدرك المحلي' })],
  run: function (v) {
    var r = imsakiaTemplateManualCalc(v);
    var lines = ['إمساكية يدوية' + (r.city ? ' — ' + r.city : '') + ' — من ' + r.startIso + ' لمدة ' + fmt(r.days, 0) + ' يوم',
      'كل المواقيت والتواريخ من إدخال المستخدم اليدوي.',
      'اليوم | التاريخ | فجر | شروق | ظهر | عصر | مغرب | عشاء | مدة الصيام من مواقيتك',
      '------------------------'];
    r.entries.forEach(function (e) {
      lines.push(e.day + ' | ' + e.iso + ' (' + e.weekday + ') | ' + e.fajr + ' | ' + e.sunrise + ' | ' +
        e.dhuhr + ' | ' + e.asr + ' | ' + e.maghrib + ' | ' + e.isha + ' | ' +
        fmt(Math.floor(e.fastingMinutes / 60), 0) + ' ساعة و' + fmt(e.fastingMinutes % 60, 0) + ' دقيقة');
    });
    if (r.repeatedSameTimes) {
      lines.push('------------------------');
      lines.push('ملحوظة: كتبت سطر مواقيت واحد فاتكرر زي ما هو كل الأيام — المواقيت الحقيقية بتتغير من يوم ليوم، فالأدق تكتب سطر لكل يوم من مصدرك.');
    }
    return { text: lines.join('\n'), filename: 'imsakia-manual.csv', mime: 'text/csv',
      note: U5_RELIGIOUS_NOTE + ' الملف اللي بيتحمل CSV من نفس مواقيتك اليدوية.' };
  } },
{ id: 'fitr-zakat-manual-calculator', cat: 'util', name: 'حاسبة زكاة الفطر بقيمة يدوية',
  desc: 'اضرب عدد الأفراد في قيمة للفرد تكتبها انت بنفسك من مصدرك المحلي، مع زيادة اختيارية — الأداة مش بتحدد القيمة ولا الحكم.',
  keywords: 'fitr zakat manual calculator per person زكاة الفطر قيمة يدوية عدد افراد حساب',
  fields: [F('people', 'عدد الأفراد', 'number', { min: 1, max: 1000 }),
    F('valuePerPerson', 'قيمة الفرد (من مصدرك المحلي الموثوق)', 'number', { step: 'any', hint: 'الأداة مش بتقترح قيمة — اكتبها انت' }),
    F('extra', 'زيادة اختيارية من عندك', 'number', { step: 'any', value: 0 }),
    F('currency', 'العملة', 'text', { value: 'جنيه' })],
  run: function (v) {
    var r = fitrZakatManualCalc(v);
    var lines = [fmt(r.people, 0) + ' فرد × ' + fmt(r.valuePerPerson) + ' ' + r.currency + ' (قيمة يدوية منك) = ' + fmt(r.base) + ' ' + r.currency];
    if (r.extra > 0) lines.push('زيادة اختيارية منك: ' + fmt(r.extra) + ' ' + r.currency);
    lines.push('الإجمالي: ' + fmt(r.total) + ' ' + r.currency);
    return { text: lines.join('\n'), note: U5_RELIGIOUS_NOTE };
  } },
{ id: 'sadaqah-budget-planner', cat: 'util', name: 'مخطط ميزانية الصدقة',
  desc: 'خطط صدقتك الشهرية كنسبة من دخلك أو مبلغ ثابت، مع توزيعها على بنود بنسب تكتبها انت وهدف إجمالي اختياري.',
  keywords: 'sadaqah charity budget planner monthly percent صدقة ميزانية تخطيط نسبة دخل توزيع هدف',
  fields: [F('monthlyIncome', 'الدخل الشهري', 'number', { step: 'any' }),
    F('percent', 'نسبة الصدقة من الدخل % (أو سيبها واكتب مبلغ ثابت)', 'number', { step: 'any', value: 0 }),
    F('fixedAmount', 'مبلغ شهري ثابت (اختياري — بيتلغي النسبة لو كتبته)', 'number', { step: 'any', value: 0 }),
    F('months', 'عدد شهور الخطة', 'number', { value: 12, min: 1, max: 120 }),
    F('goalAmount', 'هدف إجمالي عايز توصله (اختياري)', 'number', { step: 'any', value: 0 }),
    F('allocations', 'توزيع الصدقة (اختياري — كل سطر: البند، النسبة % والمجموع 100)', 'textarea',
      { wide: true, rows: 4, placeholder: 'مثال للصيغة:\nأسر محتاجة، 50\nأيتام، 30\nمسجد أو مشروع خيري، 20' })],
  run: function (v) {
    var r = sadaqahBudgetPlannerCalc(v);
    var lines = ['صدقتك الشهرية المخططة: ' + fmt(r.monthly) + ' (' + fmt(r.percentOfIncome, 1) + '% من دخلك ' + fmt(r.monthlyIncome) + ')',
      'الباقي من الدخل بعدها: ' + fmt(r.remainingIncome),
      'إجمالي ' + fmt(r.months, 0) + ' شهر: ' + fmt(r.totalPlan) + ' — وفي السنة: ' + fmt(r.yearly)];
    if (r.allocations.length) {
      lines.push('------------------------');
      lines.push('التوزيع الشهري حسب نسبك:');
      r.allocations.forEach(function (a) {
        lines.push('• ' + a.name + ': ' + fmt(a.percent, 1) + '% = ' + fmt(a.amount));
      });
    }
    if (r.monthsToGoal != null) {
      lines.push('------------------------');
      lines.push('هدفك ' + fmt(r.goalAmount) + ' هيتحقق بعد حوالي ' + fmt(r.monthsToGoal, 0) + ' شهر بالمعدل ده.');
    }
    return { text: lines.join('\n'),
      note: 'دي خطة ميزانية حسابية بس على أرقامك انت — مش تحديد لمبلغ أو حكم شرعي. ' + U5_RELIGIOUS_NOTE };
  } },
{ id: 'household-chores-schedule', cat: 'util', name: 'جدول مهام البيت بالتناوب',
  desc: 'وزّع مهام البيت على أفراد الأسرة بالتناوب طول الأسبوع، من قائمة أمثلة جاهزة قابلة للتعديل أو مهامك انت، قابل للنسخ والتحميل.',
  keywords: 'household chores schedule rotation family tasks جدول مهام بيت تناوب اسرة تنضيف توزيع',
  fields: [F('people', 'أسماء أفراد البيت (افصل بفاصلة أو سطر)', 'textarea',
      { wide: true, rows: 3, placeholder: 'مثال:\nمحمود\nأم زكريا' }),
    SEL('preset', 'قائمة المهام الجاهزة (أمثلة قابلة للتعديل)', [
      OPT('basic', 'أساسية (6 مهام)'), OPT('full', 'شاملة (10 مهام)'),
      OPT('none', 'من غير جاهز — مهامي أنا بس')], 'basic'),
    F('customChores', 'مهامك الإضافية (اختياري — كل سطر: المهمة، كام مرة في الأسبوع)', 'textarea',
      { wide: true, rows: 4, placeholder: 'مثال للصيغة:\nسقي الزرع، 3\nتنضيف البلكونة، 1' }),
    F('weeks', 'عدد الأسابيع اللي الجدول يغطيها (نفس التناوب بيتكرر)', 'number', { value: 1, min: 1, max: 8 })],
  run: function (v) {
    var r = householdChoresScheduleCalc(v);
    var lines = ['جدول مهام البيت — ' + fmt(r.totalTasksPerWeek, 0) + ' مهمة في الأسبوع على ' +
      fmt(r.people.length, 0) + ' فرد بالتناوب' + (r.weeks > 1 ? ' (بيتكرر ' + fmt(r.weeks, 0) + ' أسابيع)' : ''),
      'القوائم الجاهزة أمثلة قابلة للتعديل — عدّلها على بيتك.', '------------------------'];
    r.schedule.forEach(function (d) {
      lines.push(d.day + ':');
      if (!d.tasks.length) lines.push('  • يوم هادي — مفيش مهام مجدولة');
      d.tasks.forEach(function (t) { lines.push('  • ' + t.chore + ' — ' + t.person); });
    });
    lines.push('------------------------');
    lines.push('نصيب كل فرد في الأسبوع: ' + r.people.map(function (p) {
      return p + ' × ' + r.counts[p];
    }).join('، '));
    return { text: lines.join('\n'), filename: 'household-chores.txt', mime: 'text/plain',
      note: 'التناوب حسابي بالترتيب — بدّل بين الأفراد حسب ظروف كل واحد وسنه وقدرته، وعدّل القائمة الجاهزة على احتياج بيتك.' };
  } },
{ id: 'newborn-checklist-template', cat: 'util', name: 'قائمة تجهيزات المولود الجديد',
  desc: 'قائمة تجهيزات مولود منظمة بالأقسام قابلة للنسخ والتحميل، اختر الأقسام اللي تناسبك وزوّد بنودك — البنود أمثلة قابلة للتعديل.',
  keywords: 'newborn checklist template baby essentials قائمة مولود تجهيزات رضيع بيبي مستلزمات',
  fields: [F('clothing', 'قسم الملابس', 'checkbox', { value: true }),
    F('feeding', 'قسم الرضاعة والتغذية', 'checkbox', { value: true }),
    F('sleep', 'قسم النوم', 'checkbox', { value: true }),
    F('hygiene', 'قسم النضافة والعناية', 'checkbox', { value: true }),
    F('documents', 'قسم الأوراق والمشاوير', 'checkbox', { value: true }),
    F('extraItems', 'بنودك الإضافية (اختياري — كل بند في سطر)', 'textarea',
      { wide: true, rows: 4, placeholder: 'اكتب أي بند خاص بيك، كل بند في سطر' })],
  run: function (v) {
    var r = newbornChecklistCalc(v);
    var lines = ['قائمة تجهيزات المولود — ' + fmt(r.totalItems, 0) + ' بند (أمثلة قابلة للتعديل على ظروفك والجو)',
      '------------------------'];
    r.sections.forEach(function (s) {
      lines.push(s.label + ':');
      s.items.forEach(function (item) { lines.push('  ☐ ' + item); });
    });
    return { text: lines.join('\n'), filename: 'newborn-checklist.txt', mime: 'text/plain',
      note: 'دي قائمة تنظيمية بأمثلة عامة قابلة للتعديل، مش إرشاد طبي — أي حاجة تخص صحة المولود أو الرضاعة أو الأدوية اسأل طبيب الأطفال.' };
  } },
{ id: 'travel-packing-checklist', cat: 'util', name: 'قائمة تجهيز شنطة السفر',
  desc: 'قائمة شنطة سفر بكميات ملابس محسوبة على عدد الأيام ونوع الرحلة، قابلة للنسخ والتحميل — البنود أمثلة قابلة للتعديل.',
  keywords: 'travel packing checklist suitcase trip شنطة سفر تجهيز قائمة ملابس رحلة حقيبة',
  fields: [F('days', 'عدد أيام السفر', 'number', { value: 4, min: 1, max: 90 }),
    F('travelers', 'عدد المسافرين', 'number', { value: 1, min: 1, max: 20 }),
    SEL('tripType', 'نوع الرحلة', [
      OPT('general', 'سفر عام'), OPT('beach', 'بحر ومصيف'),
      OPT('business', 'شغل ومؤتمرات'), OPT('family', 'عائلي مع أطفال')], 'general'),
    F('extraItems', 'بنودك الإضافية (اختياري — كل بند في سطر)', 'textarea',
      { wide: true, rows: 4, placeholder: 'اكتب أي بند خاص برحلتك، كل بند في سطر' })],
  run: function (v) {
    var r = travelPackingChecklistCalc(v);
    var lines = ['قائمة شنطة السفر — ' + r.tripLabel + '، ' + fmt(r.days, 0) + ' يوم، ' +
      fmt(r.travelers, 0) + ' مسافر — ' + fmt(r.totalItems, 0) + ' بند (أمثلة قابلة للتعديل)',
      '------------------------'];
    r.sections.forEach(function (s) {
      lines.push(s.label + ':');
      s.items.forEach(function (item) { lines.push('  ☐ ' + item); });
    });
    return { text: lines.join('\n'), filename: 'travel-packing-checklist.txt', mime: 'text/plain',
      note: 'كميات الملابس تقدير تنظيمي على عدد الأيام — عدّلها على جو وجهتك وإمكانية الغسيل هناك، وراجع قواعد شركة الطيران في السوائل والوزن.' };
  } },
{ id: 'school-supplies-checklist', cat: 'util', name: 'قائمة مستلزمات المدرسة',
  desc: 'مستلزمات مدرسية حسب المرحلة وعدد الطلاب بكميات إجمالية وميزانية اختيارية منك، قابلة للنسخ والتحميل — البنود أمثلة قابلة للتعديل.',
  keywords: 'school supplies checklist stationery students مستلزمات مدرسة ادوات كراسات اقلام شنطة طلاب',
  fields: [SEL('stage', 'المرحلة الدراسية', [
      OPT('primary', 'ابتدائي'), OPT('prep', 'إعدادي'), OPT('secondary', 'ثانوي')], 'primary'),
    F('students', 'عدد الطلاب', 'number', { value: 1, min: 1, max: 50 }),
    F('budgetPerStudent', 'ميزانية تقديرية للطالب (اختياري — منك انت، الأداة مش بتسعّر)', 'number', { step: 'any', value: 0 }),
    F('extraItems', 'بنودك الإضافية (اختياري — كل سطر: البند، الكمية للطالب)', 'textarea',
      { wide: true, rows: 4, placeholder: 'مثال للصيغة:\nكراسة رسم، 2\nعلبة ألوان مية، 1' })],
  run: function (v) {
    var r = schoolSuppliesChecklistCalc(v);
    var lines = ['مستلزمات ' + r.stageLabel + ' — ' + fmt(r.students, 0) + ' طالب — إجمالي ' +
      fmt(r.totalPieces, 0) + ' قطعة (أمثلة قابلة للتعديل على طلبات مدرستك)',
      '------------------------'];
    r.items.forEach(function (item) {
      lines.push('☐ ' + item.name + ' — للطالب × ' + fmt(item.perStudent, 0) +
        (r.students > 1 ? ' — الإجمالي × ' + fmt(item.total, 0) : ''));
    });
    if (r.budgetTotal != null) {
      lines.push('------------------------');
      lines.push('ميزانيتك التقديرية: ' + fmt(r.budgetPerStudent) + ' للطالب × ' +
        fmt(r.students, 0) + ' = ' + fmt(r.budgetTotal));
    }
    return { text: lines.join('\n'), filename: 'school-supplies-checklist.txt', mime: 'text/plain',
      note: 'طلبات كل مدرسة بتختلف — راجع قائمة المدرسة الرسمية قبل الشراء، والأسعار والميزانية منك انت.' };
  } },
{ id: 'pocket-money-planner', cat: 'util', name: 'مخطط مصروف الأولاد',
  desc: 'خطط مصروف الأولاد الأسبوعي أو الشهري مع نسبة ادخار وهدف ادخار لكل طفل وإجمالي الخطة والسنة.',
  keywords: 'pocket money planner kids allowance saving مصروف اولاد اطفال ادخار اسبوعي شهري هدف',
  fields: [F('amountPerChild', 'المصروف للطفل في المرة', 'number', { step: 'any' }),
    SEL('period', 'المصروف كل', [OPT('weekly', 'أسبوع'), OPT('monthly', 'شهر')], 'weekly'),
    F('children', 'عدد الأطفال', 'number', { value: 1, min: 1, max: 50 }),
    F('periods', 'عدد المرات في الخطة', 'number', { value: 12, min: 1, max: 260 }),
    F('savePercent', 'نسبة الادخار من المصروف %', 'number', { step: 'any', value: 20 }),
    F('goalPerChild', 'هدف ادخار للطفل الواحد (اختياري)', 'number', { step: 'any', value: 0 })],
  run: function (v) {
    var r = pocketMoneyPlannerCalc(v);
    var lines = ['مصروف الطفل: ' + fmt(r.amountPerChild) + ' كل ' + r.periodLabel +
      ' — منها ادخار ' + fmt(r.savePerPeriod) + ' (' + fmt(r.savePercent, 1) + '%) ومصروف حر ' + fmt(r.spendPerPeriod),
      'إجمالي كل ' + r.periodLabel + ' لـ' + fmt(r.children, 0) + ' طفل: ' + fmt(r.totalPerPeriodAllChildren),
      'إجمالي الخطة (' + fmt(r.periods, 0) + ' مرة): ' + fmt(r.totalPlan) +
      ' — ادخار الطفل الواحد فيها: ' + fmt(r.savedPerChildPlan),
      'تقدير السنة الكاملة: ' + fmt(r.yearlyAllChildren)];
    if (r.periodsToGoal != null) {
      lines.push('هدف ادخار الطفل ' + fmt(r.goalPerChild) + ' هيتحقق بعد حوالي ' +
        fmt(r.periodsToGoal, 0) + ' مرة بالمعدل ده.');
    } else if (r.goalPerChild > 0) {
      lines.push('عشان الهدف يتحقق لازم نسبة ادخار أكبر من صفر.');
    }
    return { text: lines.join('\n'),
      note: 'المبلغ المناسب بيختلف بالسن والأسعار حوالين الطفل — اتفق معاه على قاعدة واضحة للادخار والمصروف وخلي الهدف حاجة هو مختارها.' };
  } },
{ id: 'car-ownership-cost-calculator', cat: 'util', name: 'حاسبة تكلفة امتلاك عربية',
  desc: 'التكلفة الحقيقية لامتلاك عربيتك: فرق سعر الشراء والبيع زائد البنزين والصيانة والتأمين والترخيص — بالسنة والشهر والكيلومتر.',
  keywords: 'car ownership cost calculator total depreciation fuel maintenance تكلفة امتلاك عربية سيارة بنزين صيانة تأمين اهلاك',
  fields: [F('purchasePrice', 'سعر شراء العربية', 'number', { step: 'any' }),
    F('years', 'عدد سنين الاستخدام', 'number', { step: 'any', value: 5 }),
    F('resaleValue', 'قيمة البيع المتوقعة بعد المدة (اختياري)', 'number', { step: 'any', value: 0 }),
    F('fuelMonthly', 'بنزين / شحن شهريًا', 'number', { step: 'any', value: 0 }),
    F('maintenanceYearly', 'صيانة وكاوتش سنويًا', 'number', { step: 'any', value: 0 }),
    F('insuranceYearly', 'تأمين سنويًا', 'number', { step: 'any', value: 0 }),
    F('registrationYearly', 'ترخيص وضرائب ورسوم سنويًا', 'number', { step: 'any', value: 0 }),
    F('parkingMonthly', 'جراج / ركن شهريًا', 'number', { step: 'any', value: 0 }),
    F('otherMonthly', 'مصاريف شهرية أخرى (غسيل، مخالفات متوقعة...)', 'number', { step: 'any', value: 0 }),
    F('kmPerYear', 'كيلومتراتك في السنة (اختياري — لحساب تكلفة الكيلومتر)', 'number', { step: 'any', value: 0 })],
  run: function (v) {
    var r = carOwnershipCostCalc(v);
    var lines = ['فرق الشراء والبيع (الإهلاك): ' + fmt(r.depreciation) +
      ' على ' + fmt(r.years, 1) + ' سنة — يعني ' + fmt(r.depreciationPerYear) + ' في السنة',
      'مصاريف التشغيل: ' + fmt(r.runningYearly) + ' في السنة (' + fmt(r.runningMonthly) + ' في الشهر)',
      '------------------------',
      'التكلفة الكلية للامتلاك: ' + fmt(r.totalCost),
      'يعني: ' + fmt(r.costPerYear) + ' في السنة — ' + fmt(r.costPerMonth) + ' في الشهر'];
    if (r.costPerKm != null) lines.push('وتكلفة الكيلومتر الواحد: حوالي ' + fmt(r.costPerKm));
    return { text: lines.join('\n'),
      note: 'كل الأرقام من تقديرك انت — قيمة البيع والصيانة المفاجئة وأسعار البنزين بتتغير، فزوّد هامش أمان وانت بتقارن بين عربية والتانية.' };
  } },
{ id: 'home-maintenance-planner', cat: 'util', name: 'مخطط صيانة البيت الدورية',
  desc: 'جدول صيانة بيت بمواعيد استحقاق محسوبة من تكرار كل مهمة، من أمثلة جاهزة قابلة للتعديل أو مهامك بآخر مرة اتعملت، قابل للنسخ والتحميل.',
  keywords: 'home maintenance planner schedule tasks reminder صيانة بيت دورية جدول مهام تكييف فلاتر مواعيد',
  fields: [F('startDate', 'تاريخ بداية الخطة (سيبه فاضي لليوم)', 'date', {}),
    F('horizonMonths', 'مدة الخطة بالشهور', 'number', { value: 12, min: 1, max: 36 }),
    F('includePreset', 'ضمّن أمثلة مهام جاهزة (قابلة للتعديل)', 'checkbox', { value: true }),
    F('customTasks', 'مهامك الإضافية (اختياري — كل سطر: المهمة، كل كام شهر، واختياريًا آخر مرة YYYY-MM-DD)', 'textarea',
      { wide: true, rows: 4, placeholder: 'مثال للصيغة:\nتنضيف خزان المية، 6\nمراجعة السخان، 12، 2026-01-15' })],
  run: function (v) {
    var r = homeMaintenancePlannerCalc(v);
    var lines = ['خطة صيانة البيت من ' + r.startIso + ' لحد ' + r.horizonEndIso +
      ' (' + fmt(r.horizonMonths, 0) + ' شهر) — ' + fmt(r.occurrences.length, 0) + ' استحقاق',
      'المهام الجاهزة أمثلة قابلة للتعديل على بيتك وأجهزتك.', '------------------------'];
    if (!r.occurrences.length) lines.push('مفيش استحقاقات جوه مدة الخطة دي — زوّد المدة أو قلّل تكرار المهام.');
    r.occurrences.forEach(function (o) {
      lines.push((o.overdueAtStart ? '⚠ متأخرة من ' : '') + o.dueIso + ' (' + o.weekday + '): ' +
        o.name + ' — كل ' + fmt(o.everyMonths, 0) + ' شهر');
    });
    return { text: lines.join('\n'), filename: 'home-maintenance-plan.txt', mime: 'text/plain',
      note: 'فترات الصيانة الصح بتختلف بالموديل والاستخدام — راجع كتيب كل جهاز، والمهام اللي فيها كهرباء أو غاز خليها لفني مختص.' };
  } },
{ id: 'grocery-list-budget-planner', cat: 'util', name: 'قائمة مشتريات بميزانية',
  desc: 'قائمة بقالة بأسعار تكتبها انت، بإجمالي ومجاميع أقسام وباقي الميزانية، قابلة للنسخ والتحميل CSV.',
  keywords: 'grocery list budget planner shopping prices قائمة مشتريات بقالة ميزانية اسعار سوبر ماركت طلبات',
  fields: [F('budget', 'ميزانيتك (اختياري — 0 لو من غير ميزانية)', 'number', { step: 'any', value: 0 }),
    F('items', 'الأصناف — كل سطر: الصنف، الكمية، سعر الوحدة، القسم (اختياري)', 'textarea',
      { wide: true, rows: 8, placeholder: 'مثال للصيغة:\nأرز، 2، 35، حبوب وبقوليات\nلبن، 3، 40، ألبان\nبيض، 1، -، ألبان' })],
  run: function (v) {
    var r = groceryListBudgetCalc(v);
    var lines = ['قائمة مشتريات — ' + fmt(r.items.length, 0) + ' صنف', '------------------------'];
    r.items.forEach(function (x) {
      lines.push('☐ ' + x.name + ' × ' + fmt(x.qty) +
        (x.unitPrice == null ? ' — من غير سعر' : ' × ' + fmt(x.unitPrice) + ' = ' + fmt(x.lineTotal)) +
        ' (' + x.category + ')');
    });
    lines.push('------------------------');
    r.categories.forEach(function (c) {
      lines.push(c.category + ': ' + fmt(c.items, 0) + ' صنف — ' + fmt(c.total));
    });
    lines.push('إجمالي المسعّر: ' + fmt(r.pricedTotal) +
      (r.unpricedCount ? ' — ولسه ' + fmt(r.unpricedCount, 0) + ' صنف من غير سعر' : ''));
    if (r.remaining != null) {
      lines.push(r.overBudget
        ? 'عدّيت ميزانيتك ' + fmt(r.budget) + ' بمقدار ' + fmt(-r.remaining)
        : 'باقي من ميزانيتك ' + fmt(r.budget) + ': ' + fmt(r.remaining));
    }
    return { text: lines.join('\n'), filename: 'grocery-list.csv', mime: 'text/csv',
      note: 'الأسعار منك انت وبتتغير من مكان لمكان — حدّثها من آخر فاتورة عشان الميزانية تطلع واقعية.' };
  } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'util', TOOLS: TOOLS, logic: {
    passwordGenerate, uuidGenerate, timestampToDate, dateToTimestamp, unitConvert, percentageCalc, ageCalc, dateDiff, utilPad2, utilIsInt, utilFmtNum, utilGcd, utilCheckRange, bmiCalc, aspectRatioCalc, randomPickWinner, randomNumbers, tzLabel, tzParts, tzOffsetMs, tzFormat, timezoneConvert, utilParseDate, hijriParts, hijriTupleCompare, hijriFromGregorian, gregorianFromHijri, tipCalc, fuelCostCalc, electricityCostCalc, cookingConvert, paperSizeCalc, baseConvert, toRoman, fromRoman, romanConvert, primeCheck, primesUpTo, quadraticSolve, quadraticRootText
, loanAmortization, savingsGoalCalc, shapeGeometryCalc, triangleSolve, manualCurrencyConvert, zakatCalc, parseDuration, timeDurationCalc, diceCoinRoll, screenPpiCalc, clothingShoeConvert, dateAddSubtract, rentVsBuyCalc, barcodeCode39
, hijriAgeCalc, countdownToDate, seededRandomGenerate, restaurantBillSplit, multiStopFuelTrip, coordinatesDistance, coordinatesConvert, meetingTimePlanner, dateInfoExplorer, recipeScale, paintTileCalc, statisticsCalc
, electricityTierBillCalc, travelBudgetCalc, sharedHousingSplitCalc, vehicleSpeedConsumptionCalc, petAgeCalc, carMaintenanceCalc, screenSizeCalc, mapLinksCalc, ovenTempTimeCalc, workShiftScheduleCalc, airConditionerCostCalc, bakersPercentageCalc
, ramadanCountdownManualCalc, imsakiaTemplateManualCalc, fitrZakatManualCalc, sadaqahBudgetPlannerCalc, householdChoresScheduleCalc, newbornChecklistCalc, travelPackingChecklistCalc, schoolSuppliesChecklistCalc, pocketMoneyPlannerCalc, carOwnershipCostCalc, homeMaintenancePlannerCalc, groceryListBudgetCalc
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
