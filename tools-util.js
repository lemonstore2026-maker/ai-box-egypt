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
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'util', TOOLS: TOOLS, logic: {
    passwordGenerate, uuidGenerate, timestampToDate, dateToTimestamp, unitConvert, percentageCalc, ageCalc, dateDiff, utilPad2, utilIsInt, utilFmtNum, utilGcd, utilCheckRange, bmiCalc, aspectRatioCalc, randomPickWinner, randomNumbers, tzLabel, tzParts, tzOffsetMs, tzFormat, timezoneConvert, utilParseDate, hijriParts, hijriTupleCompare, hijriFromGregorian, gregorianFromHijri, tipCalc, fuelCostCalc, electricityCostCalc, cookingConvert, paperSizeCalc, baseConvert, toRoman, fromRoman, romanConvert, primeCheck, primesUpTo, quadraticSolve, quadraticRootText
, loanAmortization, savingsGoalCalc, shapeGeometryCalc, triangleSolve, manualCurrencyConvert, zakatCalc, parseDuration, timeDurationCalc, diceCoinRoll, screenPpiCalc, clothingShoeConvert, dateAddSubtract, rentVsBuyCalc, barcodeCode39
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
