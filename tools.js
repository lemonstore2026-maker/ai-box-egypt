/* AI BOX — 36 free browser-local tools. No network, no AI, no signup.
   Classic script + UMD guard: Node tests import the pure logic via require().
   User input is only ever written with textContent — never innerHTML. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AIBOX_TOOLS = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { api.mount(); });
    else api.mount();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ================= pure logic ================= */
  function err(msg) { throw new Error(msg); }
  function needText(v, what) {
    var s = String(v == null ? '' : v);
    if (!s.trim()) err('اكتب ' + (what || 'النص') + ' الأول.');
    return s;
  }
  function num(v, what) {
    var n = Number(String(v == null ? '' : v).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(',', '.'));
    if (!isFinite(n)) err('اكتب رقم صحيح في خانة «' + what + '».');
    return n;
  }
  function fmt(n, digits) {
    if (!isFinite(n)) return String(n);
    var d = digits == null ? 2 : digits;
    var r = Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
    return r.toLocaleString('en-US', { maximumFractionDigits: d });
  }
  function graphemes(s) {
    try {
      var seg = new Intl.Segmenter('ar', { granularity: 'grapheme' });
      return Array.from(seg.segment(s), function (x) { return x.segment; });
    } catch (e) { return Array.from(s); }
  }

  /* ---- text ---- */
  function wordCounter(text) {
    var s = String(text || '');
    var words;
    try {
      var seg = new Intl.Segmenter('ar', { granularity: 'word' });
      words = Array.from(seg.segment(s)).filter(function (x) { return x.isWordLike; }).length;
    } catch (e) { words = s.trim() ? s.trim().split(/\s+/).length : 0; }
    var sentences = s.split(/[.!؟?…]+/).filter(function (x) { return x.trim(); }).length;
    var paragraphs = s.split(/\n\s*\n/).filter(function (x) { return x.trim(); }).length;
    return {
      words: words,
      chars: graphemes(s).length,
      charsNoSpaces: graphemes(s.replace(/\s/g, '')).length,
      sentences: sentences,
      paragraphs: paragraphs,
      readingMinutes: words / 200
    };
  }
  function splitWords(s) {
    return String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .split(/[\s\-_]+/).filter(Boolean);
  }
  function caseConvert(text, mode) {
    var s = needText(text);
    var words = splitWords(s);
    var cap = function (w) { return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w; };
    switch (mode) {
      case 'upper': return s.toUpperCase();
      case 'lower': return s.toLowerCase();
      case 'title': return words.map(cap).join(' ');
      case 'sentence': return s.toLowerCase().replace(/(^\s*\S)|([.!؟?]\s+\S)/g, function (m) { return m.toUpperCase(); });
      case 'camel': return words.map(function (w, i) { return i === 0 ? w.toLowerCase() : cap(w); }).join('');
      case 'pascal': return words.map(cap).join('');
      case 'snake': return words.map(function (w) { return w.toLowerCase(); }).join('_');
      case 'kebab': return words.map(function (w) { return w.toLowerCase(); }).join('-');
      default: err('اختر نوع التحويل.');
    }
  }
  function reverseText(text, mode) {
    var s = needText(text);
    if (mode === 'words') return s.split('\n').map(function (l) { return l.split(/\s+/).filter(Boolean).reverse().join(' '); }).join('\n');
    if (mode === 'lines') return s.split('\n').reverse().join('\n');
    return s.split('\n').map(function (l) { return graphemes(l).reverse().join(''); }).join('\n');
  }
  function dedupeLines(text, opts) {
    opts = opts || {};
    var seen = {}, out = [], removed = 0;
    String(needText(text)).split('\n').forEach(function (line) {
      var v = opts.trim ? line.trim() : line;
      if (opts.removeEmpty && !v.trim()) { removed++; return; }
      var key = opts.caseInsensitive ? v.toLowerCase() : v;
      if (Object.prototype.hasOwnProperty.call(seen, key)) { removed++; return; }
      seen[key] = 1; out.push(v);
    });
    return { text: out.join('\n'), kept: out.length, removed: removed };
  }
  function sortLines(text, opts) {
    opts = opts || {};
    var lines = String(needText(text)).split('\n');
    if (opts.removeEmpty) lines = lines.filter(function (l) { return l.trim(); });
    lines.sort(function (a, b) {
      return a.localeCompare(b, 'ar', { numeric: !!opts.numeric, sensitivity: 'base' });
    });
    if (opts.desc) lines.reverse();
    return lines.join('\n');
  }
  function cleanWhitespace(text, opts) {
    opts = opts || {};
    var lines = String(needText(text)).split('\n');
    if (opts.trimLines) lines = lines.map(function (l) { return l.trim(); });
    if (opts.collapse) lines = lines.map(function (l) { return l.replace(/[ \t]+/g, ' '); });
    if (opts.removeEmpty) lines = lines.filter(function (l) { return l.trim(); });
    var out = lines.join('\n');
    if (opts.trimLines) out = out.replace(/\n{3,}/g, '\n\n').trim();
    return out;
  }
  var AR_MAP = { 'ا':'a','أ':'a','إ':'i','آ':'a','ب':'b','ت':'t','ث':'th','ج':'j','ح':'h','خ':'kh','د':'d','ذ':'dh','ر':'r','ز':'z','س':'s','ش':'sh','ص':'s','ض':'d','ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','و':'w','ي':'y','ة':'a','ى':'a','ؤ':'w','ئ':'y','ء':'','پ':'p','چ':'ch','گ':'g','ڤ':'v' };
  function slugify(text, separator) {
    var s = needText(text, 'العنوان').toLowerCase();
    s = s.replace(/[\u064B-\u0652\u0640]/g, ''); /* diacritics + tatweel */
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (AR_MAP[ch] != null) out += AR_MAP[ch];
      else out += ch;
    }
    out = out.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    var sep = separator === '_' ? '_' : '-';
    out = out.replace(/[^a-z0-9]+/g, sep).replace(new RegExp('^' + sep + '+|' + sep + '+$', 'g'), '');
    if (!out) err('مش قادر أطلع Slug من النص ده — جرّب عنوان فيه حروف أو أرقام.');
    return out;
  }

  /* ---- developer ---- */
  function jsonParseFriendly(text) {
    try { return JSON.parse(text); }
    catch (e) {
      var msg = e.message || '';
      var lc = /line (\d+) column (\d+)/i.exec(msg);
      if (lc) {
        err('JSON غير صالح — المشكلة حوالين السطر ' + lc[1] + '، عمود ' + lc[2] + '. راجع الفواصل والأقواس وعلامات التنصيص.');
      }
      var m = /position (\d+)/i.exec(msg);
      if (m) {
        var pos = Number(m[1]);
        var before = text.slice(0, pos);
        var line = before.split('\n').length;
        var col = pos - before.lastIndexOf('\n');
        err('JSON غير صالح — المشكلة حوالين السطر ' + line + '، عمود ' + col + '. راجع الفواصل والأقواس وعلامات التنصيص.');
      }
      err('JSON غير صالح — راجع الأقواس والفواصل وعلامات التنصيص المزدوجة.');
    }
  }
  function sortKeysDeep(v) {
    if (Array.isArray(v)) return v.map(sortKeysDeep);
    if (v && typeof v === 'object') {
      var out = {};
      Object.keys(v).sort().forEach(function (k) { out[k] = sortKeysDeep(v[k]); });
      return out;
    }
    return v;
  }
  function jsonFormat(text, mode, indent) {
    var data = jsonParseFriendly(needText(text, 'JSON'));
    if (mode === 'minify') return JSON.stringify(data);
    if (mode === 'sort') data = sortKeysDeep(data);
    var ind = indent === 'tab' ? '\t' : Number(indent || 2);
    return JSON.stringify(data, null, ind);
  }
  function csvCell(v) {
    var s = v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function jsonToCsv(text) {
    var data = jsonParseFriendly(needText(text, 'JSON'));
    if (!Array.isArray(data) || !data.length) err('لازم JSON يكون مصفوفة فيها عنصر واحد على الأقل، مثال: [{"name":"أحمد","age":30}]');
    var headers = [];
    data.forEach(function (row) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) err('كل عنصر في المصفوفة لازم يكون كائن { } عشان يتحول لصف CSV.');
      Object.keys(row).forEach(function (k) { if (headers.indexOf(k) < 0) headers.push(k); });
    });
    var lines = [headers.map(csvCell).join(',')];
    data.forEach(function (row) { lines.push(headers.map(function (h) { return csvCell(row[h]); }).join(',')); });
    return lines.join('\n');
  }
  function parseCsv(text) {
    var rows = [], row = [], cell = '', inQ = false, i, ch;
    var s = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (i = 0; i < s.length; i++) {
      ch = s[i];
      if (inQ) {
        if (ch === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; } else inQ = false;
        } else cell += ch;
      } else if (ch === '"') inQ = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (inQ) err('CSV غير صالح — فيه علامة تنصيص مفتوحة ومش مقفولة.');
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.length > 1 || (r[0] != null && String(r[0]).trim() !== ''); });
  }
  function csvValue(v) {
    var s = String(v).trim();
    if (s === '') return '';
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (s === 'null') return null;
    return v;
  }
  function csvToJson(text) {
    var rows = parseCsv(needText(text, 'CSV'));
    if (rows.length < 2) err('لازم CSV يكون فيه سطر عناوين وسطر بيانات واحد على الأقل.');
    var headers = rows[0].map(function (h) { return String(h).trim(); });
    var out = rows.slice(1).map(function (r) {
      var o = {};
      headers.forEach(function (h, idx) { o[h] = csvValue(r[idx] == null ? '' : r[idx]); });
      return o;
    });
    return JSON.stringify(out, null, 2);
  }
  function base64Encode(text) {
    var bytes = new TextEncoder().encode(needText(text));
    var bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  function base64Decode(text) {
    var s = needText(text, 'نص Base64').replace(/\s/g, '');
    var bin;
    try { bin = atob(s); } catch (e) { err('نص Base64 غير صالح — راجع الحروف والطول.'); }
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) { err('فك الترميز طلع بيانات مش نص UTF-8 صالح.'); }
  }
  function urlEncode(text, scope) {
    var s = needText(text, 'النص أو الرابط');
    return scope === 'full' ? encodeURI(s) : encodeURIComponent(s);
  }
  function urlDecode(text, scope) {
    var s = needText(text, 'النص المرمّز');
    try { return scope === 'full' ? decodeURI(s) : decodeURIComponent(s); }
    catch (e) { err('الترميز غير صالح — فيه % ناقصة أو تسلسل غلط.'); }
  }
  function htmlEntitiesEncode(text) {
    return needText(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function htmlEntitiesDecode(text) {
    var named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0' };
    return needText(text).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, function (m, body) {
      if (body[0] === '#') {
        var code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        return isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return named[body] != null ? named[body] : m;
    });
  }
  function b64urlDecode(part) {
    var s = part.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  function jwtDecode(token) {
    var parts = needText(token, 'توكن JWT').trim().split('.');
    if (parts.length !== 3) err('JWT لازم يكون 3 أجزاء مفصولة بنقط: header.payload.signature');
    var header, payload;
    try { header = JSON.parse(b64urlDecode(parts[0])); payload = JSON.parse(b64urlDecode(parts[1])); }
    catch (e) { err('مش قادر أفك التوكن — تأكد إنه JWT كامل وسليم.'); }
    var exp = typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : null;
    return { header: header, payload: payload, expiresAt: exp, expired: exp ? exp.getTime() < Date.now() : null };
  }
  function regexTest(pattern, flags, text) {
    var p = needText(pattern, 'النمط (Pattern)');
    if (p.length > 500) err('النمط طويل زيادة — الحد الأقصى 500 حرف.');
    var s = String(text || '');
    if (s.length > 20000) err('النص طويل زيادة — الحد الأقصى 20,000 حرف للاختبار الآمن.');
    var cleanFlags = String(flags || '').replace(/[^gimsuy]/g, '');
    cleanFlags = Array.from(new Set(cleanFlags.split(''))).join('');
    if (cleanFlags.indexOf('g') < 0) cleanFlags += 'g';
    var re;
    try { re = new RegExp(p, cleanFlags); }
    catch (e) { err('النمط غير صالح — راجع الأقواس والرموز الخاصة.'); }
    var matches = [], m, guard = 0;
    while ((m = re.exec(s)) !== null && matches.length < 200 && guard++ < 1000) {
      matches.push({ match: m[0], index: m.index, groups: Array.prototype.slice.call(m, 1) });
      if (m[0] === '') re.lastIndex++;
    }
    return matches;
  }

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

  /* ---- design ---- */
  function parseColor(input) {
    var s = String(input || '').trim().toLowerCase();
    var m;
    if ((m = /^#?([0-9a-f]{3})$/.exec(s))) {
      return { r: parseInt(m[1][0] + m[1][0], 16), g: parseInt(m[1][1] + m[1][1], 16), b: parseInt(m[1][2] + m[1][2], 16) };
    }
    if ((m = /^#?([0-9a-f]{6})$/.exec(s))) {
      return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16) };
    }
    if ((m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(s))) {
      return { r: +m[1], g: +m[2], b: +m[3] };
    }
    if ((m = /^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%/.exec(s))) {
      return hslToRgb(+m[1], +m[2] / 100, +m[3] / 100);
    }
    err('اللون غير مفهوم — اكتبه بصيغة #5B3B2A أو rgb(91,59,42) أو hsl(24,36%,29%).');
  }
  function rgbToHex(c) {
    return '#' + [c.r, c.g, c.b].map(function (v) {
      return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    }).join('').toUpperCase();
  }
  function rgbToHsl(c) {
    var r = c.r / 255, g = c.g / 255, b = c.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    function hue(t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    if (s === 0) { var v = Math.round(l * 255); return { r: v, g: v, b: v }; }
    return { r: Math.round(hue(h + 1 / 3) * 255), g: Math.round(hue(h) * 255), b: Math.round(hue(h - 1 / 3) * 255) };
  }
  function colorConvert(input) {
    var c = parseColor(input), hsl = rgbToHsl(c);
    return {
      hex: rgbToHex(c),
      rgb: 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')',
      hsl: 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)',
      r: c.r, g: c.g, b: c.b, h: hsl.h, s: hsl.s, l: hsl.l
    };
  }
  function paletteGenerate(input, scheme) {
    var c = parseColor(input), hsl = rgbToHsl(c);
    var s = hsl.s / 100, l = hsl.l / 100, colors = [];
    function add(h, ss, ll) { colors.push(rgbToHex(hslToRgb(h, Math.max(0, Math.min(1, ss)), Math.max(0.06, Math.min(0.94, ll))))); }
    if (scheme === 'complementary') { add(hsl.h, s, l); add(hsl.h, s, l + 0.22); add(hsl.h + 180, s, l); add(hsl.h + 180, s, l - 0.16); add(hsl.h, Math.max(0.08, s - 0.25), 0.92); }
    else if (scheme === 'triadic') { add(hsl.h, s, l); add(hsl.h + 120, s, l); add(hsl.h + 240, s, l); add(hsl.h + 120, s, l + 0.2); add(hsl.h + 240, s, l - 0.16); }
    else if (scheme === 'monochrome') { [0.16, 0.3, 0.45, 0.62, 0.8].forEach(function (ll) { add(hsl.h, s, ll); }); }
    else { add(hsl.h - 40, s, l); add(hsl.h - 20, s, l + 0.08); add(hsl.h, s, l); add(hsl.h + 20, s, l + 0.08); add(hsl.h + 40, s, l); }
    return colors;
  }
  function gradientCss(c1, c2, c3, angle, useThird) {
    var a = Math.round(num(angle, 'الزاوية'));
    var stops = [rgbToHex(parseColor(c1)), rgbToHex(parseColor(c2))];
    if (useThird) stops.push(rgbToHex(parseColor(c3)));
    return 'background: linear-gradient(' + a + 'deg, ' + stops.join(', ') + ');';
  }
  function shadowCss(x, y, blur, spread, color, opacity) {
    var c = parseColor(color);
    var o = Math.max(0, Math.min(100, num(opacity, 'الشفافية'))) / 100;
    return 'box-shadow: ' + Math.round(num(x, 'الإزاحة الأفقية')) + 'px ' + Math.round(num(y, 'الإزاحة الرأسية')) + 'px ' +
      Math.max(0, Math.round(num(blur, 'التمويه'))) + 'px ' + Math.round(num(spread, 'الانتشار')) + 'px rgba(' +
      c.r + ', ' + c.g + ', ' + c.b + ', ' + fmt(o) + ');';
  }

  /* ---- business / social ---- */
  function vatCalc(amount, rate, mode) {
    var a = num(amount, 'المبلغ'), r = num(rate, 'نسبة الضريبة');
    if (a < 0 || r < 0 || r > 100) err('المبلغ والنسبة لازم يكونوا أرقام موجبة، والنسبة لحد 100%.');
    if (mode === 'remove') {
      var net = a / (1 + r / 100);
      return { net: net, vat: a - net, gross: a, rate: r };
    }
    var vat = a * r / 100;
    return { net: a, vat: vat, gross: a + vat, rate: r };
  }
  function discountCalc(mode, price, percent) {
    var p = num(price, 'السعر'), pct = num(percent, 'نسبة الخصم');
    if (p < 0 || pct < 0 || pct >= 100) err('السعر موجب ونسبة الخصم بين 0 وأقل من 100%.');
    if (mode === 'reverse') {
      var original = p / (1 - pct / 100);
      return { original: original, final: p, saved: original - p, percent: pct };
    }
    var saved = p * pct / 100;
    return { original: p, final: p - saved, saved: saved, percent: pct };
  }
  function profitMargin(cost, price) {
    var c = num(cost, 'التكلفة'), p = num(price, 'سعر البيع');
    if (c < 0 || p <= 0) err('التكلفة موجبة وسعر البيع أكبر من صفر.');
    var profit = p - c;
    return { profit: profit, margin: profit / p * 100, markup: c === 0 ? Infinity : profit / c * 100 };
  }
  function installmentCalc(amount, months, annualRate) {
    var a = num(amount, 'المبلغ'), m = Math.round(num(months, 'عدد الشهور'));
    var rate = num(annualRate == null || annualRate === '' ? 0 : annualRate, 'الفائدة السنوية');
    if (a <= 0 || m < 1 || m > 360 || rate < 0 || rate > 100) err('راجع المبلغ والشهور (1–360) والفائدة.');
    var monthly;
    if (rate === 0) monthly = a / m;
    else {
      var i = rate / 100 / 12;
      monthly = a * i / (1 - Math.pow(1 + i, -m));
    }
    return { monthly: monthly, total: monthly * m, interest: monthly * m - a, months: m };
  }
  function utmBuild(url, params) {
    var u;
    try { u = new URL(needText(url, 'الرابط')); }
    catch (e) { err('الرابط غير صالح — اكتبه كاملًا ويبدأ بـ https://'); }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') err('الرابط لازم يبدأ بـ http:// أو https://');
    var added = 0;
    ['source', 'medium', 'campaign', 'term', 'content'].forEach(function (k) {
      var v = String((params || {})[k] || '').trim();
      if (v) { u.searchParams.set('utm_' + k, v); added++; }
    });
    if (!added) err('اكتب قيمة واحدة على الأقل من قيم UTM (المصدر مثلًا).');
    return u.toString();
  }
  function whatsappLink(phone, message) {
    var digits = needText(phone, 'رقم الواتساب').replace(/[^\d]/g, '');
    if (digits.indexOf('00') === 0) digits = digits.slice(2);
    if (digits.length < 7 || digits.length > 15) err('الرقم لازم يكون بصيغة دولية: كود الدولة + الرقم، مثال 2010xxxxxxxx (من 7 لـ15 رقم).');
    var link = 'https://wa.me/' + digits;
    var msg = String(message || '').trim();
    if (msg) link += '?text=' + encodeURIComponent(msg);
    return link;
  }
  var HASHTAG_FIELDS = {
    general: { ar: ['مصر', 'اونلاين', 'خدمات', 'جودة', 'ثقة'], en: ['Egypt', 'Online', 'Quality', 'Trusted'] },
    commerce: { ar: ['تسوق', 'عروض', 'خصومات', 'توصيل', 'متجر_اونلاين'], en: ['ShopOnline', 'Sale', 'Offers', 'Delivery'] },
    design: { ar: ['تصميم', 'جرافيك', 'هوية_بصرية', 'براندنج', 'سوشيال_ميديا'], en: ['Design', 'GraphicDesign', 'Branding', 'SocialMedia'] },
    education: { ar: ['تعليم', 'دروس', 'مذاكرة', 'طلاب', 'شرح'], en: ['Education', 'Learning', 'Students', 'Study'] },
    tech: { ar: ['تقنية', 'ذكاء_اصطناعي', 'برمجة', 'تكنولوجيا', 'ادوات'], en: ['Tech', 'AI', 'Programming', 'Tools'] }
  };
  function hashtagGenerate(topic, field) {
    var words = needText(topic, 'الموضوع').split(/[\s,،]+/).map(function (w) { return w.replace(/^#/, '').trim(); }).filter(Boolean);
    if (!words.length) err('اكتب كلمة أو أكتر عن الموضوع.');
    var arTags = [], enTags = [];
    words.forEach(function (w) {
      if (/[\u0600-\u06FF]/.test(w)) {
        arTags.push('#' + w.replace(/[^\u0600-\u06FF0-9_]/g, ''));
        try {
          var slug = slugify(w, '-').split('-').map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join('');
          if (slug) enTags.push('#' + slug);
        } catch (e) { /* skip */ }
      } else {
        enTags.push('#' + w.replace(/[^A-Za-z0-9_]/g, ''));
      }
    });
    if (words.length > 1) {
      var joined = words.join('_').replace(/[^\u0600-\u06FFA-Za-z0-9_]/g, '');
      if (joined) arTags.unshift('#' + joined);
    }
    var pack = HASHTAG_FIELDS[field] || HASHTAG_FIELDS.general;
    pack.ar.forEach(function (t) { arTags.push('#' + t); });
    pack.en.forEach(function (t) { enTags.push('#' + t); });
    function uniq(a) { return Array.from(new Set(a.filter(function (x) { return x.length > 1; }))); }
    return { arabic: uniq(arTags), english: uniq(enTags) };
  }

  /* ================= tool registry (UI) ================= */
  var CATEGORIES = [
    { id: 'all', name: 'الكل' },
    { id: 'text', name: 'نصوص' },
    { id: 'dev', name: 'مطوّر' },
    { id: 'util', name: 'مساعدة' },
    { id: 'design', name: 'تصميم وصور' },
    { id: 'biz', name: 'أعمال وسوشيال' }
  ];
  var CAT_NAME = { text: 'نصوص', dev: 'مطوّر', util: 'مساعدة', design: 'تصميم وصور', biz: 'أعمال وسوشيال' };
  var ICONS = {
    text: '<path d="M5 6h14M5 12h14M5 18h9" stroke="#12283A" stroke-width="2.2" stroke-linecap="round"/>',
    dev: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5" stroke="#12283A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
    util: '<circle cx="12" cy="12" r="3.2" stroke="#12283A" stroke-width="2.2" fill="none"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2" stroke="#12283A" stroke-width="2.2" stroke-linecap="round"/>',
    design: '<rect x="4" y="4" width="16" height="16" rx="2" stroke="#12283A" stroke-width="2.2" fill="none"/><circle cx="9" cy="9" r="1.8" fill="#12283A"/><path d="m5 19 5-5 3 3 3-4 3 4" stroke="#12283A" stroke-width="2.2" stroke-linejoin="round" fill="none"/>',
    biz: '<path d="M4 19V9M10 19V5M16 19v-8M21 19H3" stroke="#12283A" stroke-width="2.2" stroke-linecap="round"/>'
  };
  function icon(cat) {
    return '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[cat] + '</svg>';
  }
  function F(id, label, type, extra) {
    var f = { id: id, label: label, type: type || 'text' };
    if (extra) for (var k in extra) f[k] = extra[k];
    return f;
  }
  function SEL(id, label, options, value) {
    return F(id, label, 'select', { options: options, value: value });
  }
  function OPT(v, label) { return { value: v, label: label }; }

  var TOOLS = [
    /* ---------- text (7) ---------- */
    { id: 'word-counter', cat: 'text', name: 'عدّاد الكلمات والحروف', desc: 'كلمات وحروف وجمل وفقرات ووقت القراءة — بيفهم العربي.',
      keywords: 'word counter count characters reading time عد كلمات حروف جمل فقرات',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' })],
      run: function (v) {
        if (!String(v.text || '').trim()) return { text: '' };
        var r = wordCounter(v.text);
        return { text: 'الكلمات: ' + fmt(r.words, 0) + '\nالحروف (بالمسافات): ' + fmt(r.chars, 0) +
          '\nالحروف (من غير مسافات): ' + fmt(r.charsNoSpaces, 0) + '\nالجمل: ' + fmt(r.sentences, 0) +
          '\nالفقرات: ' + fmt(r.paragraphs, 0) + '\nوقت القراءة التقريبي: ' +
          (r.readingMinutes < 1 ? 'أقل من دقيقة' : fmt(r.readingMinutes, 1) + ' دقيقة') };
      } },
    { id: 'case-converter', cat: 'text', name: 'محول حالة الحروف', desc: 'كبير وصغير وTitle وcamelCase وsnake_case وغيرها.',
      keywords: 'case converter upper lower title camel snake kebab حالة حروف كبير صغير',
      fields: [F('text', 'النص', 'textarea', { wide: true, dir: 'ltr', placeholder: 'hello world from ai box' }),
        SEL('mode', 'التحويل', [OPT('upper', 'UPPER — كله كبير'), OPT('lower', 'lower — كله صغير'), OPT('title', 'Title Case'), OPT('sentence', 'Sentence case'), OPT('camel', 'camelCase'), OPT('pascal', 'PascalCase'), OPT('snake', 'snake_case'), OPT('kebab', 'kebab-case')], 'title')],
      run: function (v) { return { text: caseConvert(v.text, v.mode) }; } },
    { id: 'text-reverser', cat: 'text', name: 'عاكس النص', desc: 'اعكس الحروف أو الكلمات أو ترتيب الأسطر.',
      keywords: 'reverse text backwards عكس نص حروف كلمات اسطر',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'اكتب النص…' }),
        SEL('mode', 'طريقة العكس', [OPT('chars', 'عكس الحروف'), OPT('words', 'عكس الكلمات'), OPT('lines', 'عكس ترتيب الأسطر')], 'chars')],
      run: function (v) { return { text: reverseText(v.text, v.mode) }; } },
    { id: 'duplicate-line-remover', cat: 'text', name: 'إزالة الأسطر المكررة', desc: 'شيل التكرار من أي قائمة وخلي أول نسخة بس.',
      keywords: 'remove duplicate lines dedupe اسطر مكررة تكرار قائمة',
      fields: [F('text', 'الأسطر (كل عنصر في سطر)', 'textarea', { wide: true }),
        F('trim', 'تجاهل المسافات في أول وآخر السطر', 'checkbox', { value: true }),
        F('caseInsensitive', 'تجاهل حالة الحروف (A = a)', 'checkbox'),
        F('removeEmpty', 'إزالة الأسطر الفاضية', 'checkbox', { value: true })],
      run: function (v) {
        var r = dedupeLines(v.text, v);
        return { text: r.text, note: 'اتبقى ' + r.kept + ' سطر، واتشال ' + r.removed + ' سطر مكرر/فاضي.' };
      } },
    { id: 'line-sorter', cat: 'text', name: 'ترتيب الأسطر', desc: 'رتّب أي قائمة أبجديًا أو رقميًا، تصاعدي أو تنازلي.',
      keywords: 'sort lines alphabetical numeric ترتيب اسطر ابجدي قائمة',
      fields: [F('text', 'الأسطر', 'textarea', { wide: true }),
        SEL('order', 'الترتيب', [OPT('asc', 'تصاعدي (أ → ي)'), OPT('desc', 'تنازلي (ي → أ)')], 'asc'),
        F('numeric', 'ترتيب رقمي ذكي (2 قبل 10)', 'checkbox'),
        F('removeEmpty', 'إزالة الأسطر الفاضية', 'checkbox', { value: true })],
      run: function (v) { return { text: sortLines(v.text, { desc: v.order === 'desc', numeric: v.numeric, removeEmpty: v.removeEmpty }) }; } },
    { id: 'whitespace-cleaner', cat: 'text', name: 'تنظيف المسافات', desc: 'نضّف النصوص المنسوخة من المسافات الزيادة والأسطر الفاضية.',
      keywords: 'whitespace cleaner trim spaces تنظيف مسافات نص منسوخ',
      fields: [F('text', 'النص', 'textarea', { wide: true }),
        F('trimLines', 'قص مسافات أول وآخر كل سطر', 'checkbox', { value: true }),
        F('collapse', 'دمج المسافات المتكررة في مسافة واحدة', 'checkbox', { value: true }),
        F('removeEmpty', 'إزالة الأسطر الفاضية', 'checkbox') ],
      run: function (v) { return { text: cleanWhitespace(v.text, v) }; } },
    { id: 'slug-generator', cat: 'text', name: 'مولّد Slug للروابط', desc: 'حوّل أي عنوان عربي أو إنجليزي لرابط نظيف جاهز للنشر.',
      keywords: 'slug generator url permalink رابط عنوان سيو seo',
      fields: [F('text', 'العنوان', 'text', { wide: true, placeholder: 'مثال: أفضل أدوات الذكاء الاصطناعي 2026' }),
        SEL('separator', 'الفاصل', [OPT('-', 'شرطة  -'), OPT('_', 'شرطة سفلية  _')], '-')],
      run: function (v) { return { text: slugify(v.text, v.separator) }; } },

    /* ---------- developer (8) ---------- */
    { id: 'json-formatter', cat: 'dev', name: 'تنسيق JSON', desc: 'نسّق أو صغّر أو رتّب مفاتيح JSON مع رسالة خطأ واضحة.',
      keywords: 'json formatter validator minify sort تنسيق تحقق',
      fields: [F('text', 'JSON', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"name":"AI BOX","tools":36}' }),
        SEL('mode', 'العملية', [OPT('format', 'تنسيق'), OPT('minify', 'تصغير (سطر واحد)'), OPT('sort', 'ترتيب المفاتيح + تنسيق')], 'format'),
        SEL('indent', 'المسافة البادئة', [OPT('2', 'مسافتين'), OPT('4', '4 مسافات'), OPT('tab', 'Tab')], '2')],
      run: function (v) { return { text: jsonFormat(v.text, v.mode, v.indent), filename: 'result.json', mime: 'application/json' }; } },
    { id: 'json-to-csv', cat: 'dev', name: 'JSON إلى CSV', desc: 'حوّل مصفوفة كائنات JSON لجدول CSV يفتح في Excel.',
      keywords: 'json to csv convert excel تحويل جدول',
      fields: [F('text', 'JSON (مصفوفة كائنات)', 'textarea', { wide: true, dir: 'ltr', placeholder: '[{"name":"أحمد","age":30},{"name":"سارة","age":25}]' })],
      run: function (v) { return { text: jsonToCsv(v.text), filename: 'result.csv', mime: 'text/csv' }; } },
    { id: 'csv-to-json', cat: 'dev', name: 'CSV إلى JSON', desc: 'حوّل جدول CSV لـJSON جاهز للاستخدام في الكود.',
      keywords: 'csv to json convert تحويل جدول اكسل',
      fields: [F('text', 'CSV (أول سطر هو العناوين)', 'textarea', { wide: true, dir: 'ltr', placeholder: 'name,age\nأحمد,30\nسارة,25' })],
      run: function (v) { return { text: csvToJson(v.text), filename: 'result.json', mime: 'application/json' }; } },
    { id: 'base64', cat: 'dev', name: 'Base64 ترميز وفك', desc: 'رمّز أو فك أي نص — بيدعم العربي UTF-8 بالكامل.',
      keywords: 'base64 encode decode ترميز فك تشفير',
      fields: [F('text', 'النص', 'textarea', { wide: true, dir: 'ltr' }),
        SEL('mode', 'العملية', [OPT('encode', 'ترميز (Encode)'), OPT('decode', 'فك الترميز (Decode)')], 'encode')],
      run: function (v) { return { text: v.mode === 'decode' ? base64Decode(v.text) : base64Encode(v.text) }; } },
    { id: 'url-encoder', cat: 'dev', name: 'ترميز الروابط URL', desc: 'رمّز أو فك روابط ونصوص عربية بأمان.',
      keywords: 'url encode decode percent رابط ترميز فك',
      fields: [F('text', 'النص أو الرابط', 'textarea', { wide: true, dir: 'ltr', placeholder: 'https://example.com/بحث?q=ذكاء اصطناعي' }),
        SEL('mode', 'العملية', [OPT('encode', 'ترميز (Encode)'), OPT('decode', 'فك الترميز (Decode)')], 'encode'),
        SEL('scope', 'النطاق', [OPT('component', 'جزء من الرابط (Component)'), OPT('full', 'رابط كامل (يحافظ على : / ? &)')], 'component')],
      run: function (v) { return { text: v.mode === 'decode' ? urlDecode(v.text, v.scope) : urlEncode(v.text, v.scope) }; } },
    { id: 'html-entities', cat: 'dev', name: 'HTML Entities', desc: 'حوّل الرموز الخاصة لصيغة آمنة داخل صفحات الويب أو العكس.',
      keywords: 'html entities encode decode escape رموز',
      fields: [F('text', 'النص', 'textarea', { wide: true, dir: 'ltr', placeholder: '<p>أهلا & سهلا</p>' }),
        SEL('mode', 'العملية', [OPT('encode', 'ترميز (Encode)'), OPT('decode', 'فك الترميز (Decode)')], 'encode')],
      run: function (v) { return { text: v.mode === 'decode' ? htmlEntitiesDecode(v.text) : htmlEntitiesEncode(v.text) }; } },
    { id: 'jwt-decoder', cat: 'dev', name: 'فك توكن JWT', desc: 'شوف محتوى التوكن وتاريخ انتهائه — من غير ما يغادر جهازك.',
      keywords: 'jwt decoder token فك توكن انتهاء',
      fields: [F('text', 'توكن JWT', 'textarea', { wide: true, dir: 'ltr', placeholder: 'eyJhbGciOi…' })],
      run: function (v) {
        var r = jwtDecode(v.text);
        var lines = ['تحذير: دي قراءة للمحتوى فقط — التوقيع (Signature) مش متتحقق منه هنا، فمتثقش في التوكن بناءً على الأداة دي.',
          '', 'Header:', JSON.stringify(r.header, null, 2), '', 'Payload:', JSON.stringify(r.payload, null, 2)];
        if (r.expiresAt) lines.push('', 'ينتهي في: ' + r.expiresAt.toLocaleString('ar-EG') + (r.expired ? '  (منتهي بالفعل)' : '  (لسه صالح من ناحية الوقت)'));
        else lines.push('', 'مفيش تاريخ انتهاء (exp) في التوكن.');
        return { text: lines.join('\n'), filename: 'jwt.json', mime: 'application/json' };
      } },
    { id: 'regex-tester', cat: 'dev', name: 'اختبار Regex', desc: 'جرّب النمط على نص وشوف كل المطابقات والمجموعات.',
      keywords: 'regex tester regular expression pattern اختبار نمط',
      fields: [F('pattern', 'النمط (Pattern)', 'text', { dir: 'ltr', placeholder: '\\d+' }),
        F('flags', 'Flags', 'text', { dir: 'ltr', value: 'g', hint: 'g شامل · i تجاهل الحالة · m متعدد الأسطر · s النقطة تشمل السطر الجديد' }),
        F('text', 'النص للاختبار', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' })],
      run: function (v) {
        var matches = regexTest(v.pattern, v.flags, v.text);
        if (!matches.length) return { text: 'مفيش أي مطابقة في النص ده.' };
        var lines = ['عدد المطابقات: ' + matches.length, ''];
        matches.forEach(function (m, i) {
          lines.push((i + 1) + '. «' + m.match + '» — عند الموضع ' + m.index +
            (m.groups.length ? ' — المجموعات: ' + m.groups.map(function (g) { return g == null ? '(فاضية)' : '«' + g + '»'; }).join('، ') : ''));
        });
        return { text: lines.join('\n') };
      } },

    /* ---------- utility (7) ---------- */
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

    /* ---------- design (7) ---------- */
    { id: 'color-converter', cat: 'design', name: 'محول الألوان', desc: 'HEX وRGB وHSL لأي لون مع معاينة فورية.',
      keywords: 'color converter hex rgb hsl لون تحويل',
      fields: [F('color', 'اختر اللون', 'color', { value: '#5B3B2A' }),
        F('text', 'أو اكتبه (HEX / RGB / HSL)', 'text', { dir: 'ltr', placeholder: '#F2D98B أو rgb(242,217,139)' })],
      run: function (v) {
        var r = colorConvert(String(v.text || '').trim() || v.color);
        return { text: 'HEX: ' + r.hex + '\nRGB: ' + r.rgb + '\nHSL: ' + r.hsl,
          preview: { type: 'swatches', colors: [r.hex] } };
      } },
    { id: 'palette-generator', cat: 'design', name: 'مولّد لوحة ألوان', desc: 'لوحة متناسقة من لون أساسي — اضغط أي لون لنسخه.',
      keywords: 'color palette generator scheme لوحة الوان تناسق',
      fields: [F('color', 'اللون الأساسي', 'color', { value: '#12283A' }),
        SEL('scheme', 'نوع التناسق', [OPT('analogous', 'متجاورة'), OPT('complementary', 'مكملة'), OPT('triadic', 'ثلاثية'), OPT('monochrome', 'درجات لون واحد')], 'analogous')],
      run: function (v) {
        var colors = paletteGenerate(v.color, v.scheme);
        return { text: colors.join('\n'), preview: { type: 'swatches', colors: colors } };
      } },
    { id: 'gradient-generator', cat: 'design', name: 'مولّد تدرج CSS', desc: 'تدرج لوني بزاوية من اختيارك وكود CSS جاهز للنسخ.',
      keywords: 'gradient generator css linear تدرج الوان خلفية',
      fields: [F('c1', 'اللون الأول', 'color', { value: '#12283A' }),
        F('c2', 'اللون الثاني', 'color', { value: '#F2D98B' }),
        F('c3', 'اللون الثالث', 'color', { value: '#5B3B2A' }),
        F('useThird', 'استخدم اللون الثالث', 'checkbox'),
        F('angle', 'الزاوية (درجة)', 'range', { min: 0, max: 360, value: 135 })],
      run: function (v) {
        var css = gradientCss(v.c1, v.c2, v.c3, v.angle, v.useThird);
        return { text: css, filename: 'gradient.css', mime: 'text/css', preview: { type: 'gradient', css: css.replace('background: ', '').replace(/;$/, '') } };
      } },
    { id: 'shadow-generator', cat: 'design', name: 'مولّد ظل CSS', desc: 'ظل صندوقي بتحكم كامل وكود box-shadow جاهز.',
      keywords: 'box shadow generator css ظل تصميم',
      fields: [F('x', 'الإزاحة الأفقية', 'range', { min: -50, max: 50, value: 8 }),
        F('y', 'الإزاحة الرأسية', 'range', { min: -50, max: 50, value: 12 }),
        F('blur', 'التمويه (Blur)', 'range', { min: 0, max: 100, value: 24 }),
        F('spread', 'الانتشار (Spread)', 'range', { min: -30, max: 30, value: 0 }),
        F('color', 'لون الظل', 'color', { value: '#12283A' }),
        F('opacity', 'الشفافية %', 'range', { min: 0, max: 100, value: 30 })],
      run: function (v) {
        var css = shadowCss(v.x, v.y, v.blur, v.spread, v.color, v.opacity);
        return { text: css, filename: 'shadow.css', mime: 'text/css', preview: { type: 'shadow', css: css.replace('box-shadow: ', '').replace(/;$/, '') } };
      } },
    { id: 'favicon-generator', cat: 'design', name: 'مولّد Favicon', desc: 'أيقونة موقع من حرف أو نص بألوانك، بمقاسات 512 و192 و32.',
      keywords: 'favicon generator icon ايقونة موقع حرف',
      fields: [F('letter', 'الحرف أو النص القصير', 'text', { value: 'A', maxlength: 3 }),
        F('bg', 'لون الخلفية', 'color', { value: '#12283A' }),
        F('fg', 'لون الحرف', 'color', { value: '#F2D98B' }),
        SEL('shape', 'الشكل', [OPT('rounded', 'مربع بحواف دائرية'), OPT('square', 'مربع'), OPT('circle', 'دائرة')], 'rounded')],
      custom: 'favicon' },
    { id: 'image-filters', cat: 'design', name: 'فلاتر الصور', desc: 'سطوع وتباين وتشبع وأبيض وأسود وسيبيا — على جهازك.',
      keywords: 'image filters brightness contrast grayscale sepia فلاتر صورة تعديل',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('brightness', 'السطوع %', 'range', { min: 0, max: 200, value: 100 }),
        F('contrast', 'التباين %', 'range', { min: 0, max: 200, value: 100 }),
        F('saturate', 'التشبع %', 'range', { min: 0, max: 300, value: 100 }),
        F('grayscale', 'أبيض وأسود %', 'range', { min: 0, max: 100, value: 0 }),
        F('sepia', 'سيبيا %', 'range', { min: 0, max: 100, value: 0 }),
        F('invert', 'عكس الألوان %', 'range', { min: 0, max: 100, value: 0 }),
        F('blur', 'تمويه (px)', 'range', { min: 0, max: 20, value: 0 }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      custom: 'image-filters' },
    { id: 'image-rotator', cat: 'design', name: 'تدوير وعكس الصور', desc: 'دوّر الصورة 90 أو 180 أو 270 واعكسها أفقي أو رأسي.',
      keywords: 'rotate flip image تدوير عكس صورة',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('rotate', 'التدوير', [OPT('0', 'من غير تدوير'), OPT('90', '90 درجة'), OPT('180', '180 درجة'), OPT('270', '270 درجة')], '90'),
        F('flipH', 'عكس أفقي', 'checkbox'),
        F('flipV', 'عكس رأسي', 'checkbox'),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      custom: 'image-rotator' },

    /* ---------- business / social (7) ---------- */
    { id: 'vat-calculator', cat: 'biz', name: 'حاسبة ضريبة القيمة المضافة', desc: 'أضف الضريبة أو استخرجها — مصر 14% والسعودية 15% أو نسبة خاصة.',
      keywords: 'vat tax calculator ضريبة قيمة مضافة مصر سعودية',
      fields: [F('amount', 'المبلغ', 'number', { value: 1000, step: 'any' }),
        SEL('ratePreset', 'النسبة', [OPT('14', 'مصر 14%'), OPT('15', 'السعودية 15%'), OPT('custom', 'نسبة خاصة')], '14'),
        F('rateCustom', 'النسبة الخاصة %', 'number', { value: 14, step: 'any' }),
        SEL('mode', 'العملية', [OPT('add', 'إضافة الضريبة للمبلغ'), OPT('remove', 'استخراج الضريبة من مبلغ شامل')], 'add')],
      run: function (v) {
        var rate = v.ratePreset === 'custom' ? v.rateCustom : v.ratePreset;
        var r = vatCalc(v.amount, rate, v.mode);
        return { text: 'المبلغ قبل الضريبة: ' + fmt(r.net) + '\nالضريبة (' + fmt(r.rate) + '%): ' + fmt(r.vat) + '\nالإجمالي شامل الضريبة: ' + fmt(r.gross) };
      } },
    { id: 'discount-calculator', cat: 'biz', name: 'حاسبة الخصم', desc: 'السعر بعد الخصم وقيمة التوفير، أو السعر الأصلي من سعر نهائي.',
      keywords: 'discount calculator sale price خصم سعر تخفيض',
      fields: [SEL('mode', 'الاتجاه', [OPT('discount', 'عندي السعر الأصلي ونسبة الخصم'), OPT('reverse', 'عندي السعر النهائي ونسبة الخصم')], 'discount'),
        F('price', 'السعر', 'number', { value: 500, step: 'any' }),
        F('percent', 'نسبة الخصم %', 'number', { value: 20, step: 'any' })],
      run: function (v) {
        var r = discountCalc(v.mode, v.price, v.percent);
        return { text: 'السعر الأصلي: ' + fmt(r.original) + '\nالخصم (' + fmt(r.percent) + '%): -' + fmt(r.saved) + '\nالسعر النهائي: ' + fmt(r.final) };
      } },
    { id: 'profit-margin', cat: 'biz', name: 'حاسبة هامش الربح', desc: 'الربح وهامشه من سعر البيع ونسبة الزيادة على التكلفة.',
      keywords: 'profit margin markup ربح هامش تكلفة بيع',
      fields: [F('cost', 'التكلفة', 'number', { value: 80, step: 'any' }),
        F('price', 'سعر البيع', 'number', { value: 100, step: 'any' })],
      run: function (v) {
        var r = profitMargin(v.cost, v.price);
        return { text: 'الربح: ' + fmt(r.profit) + '\nهامش الربح (من سعر البيع): ' + fmt(r.margin) + '%\nالزيادة على التكلفة (Markup): ' +
          (isFinite(r.markup) ? fmt(r.markup) + '%' : 'غير محددة — التكلفة صفر') };
      } },
    { id: 'installment-calculator', cat: 'biz', name: 'حاسبة التقسيط', desc: 'القسط الشهري والإجمالي، بفائدة سنوية أو من غيرها.',
      keywords: 'installment loan monthly payment تقسيط قسط فائدة',
      fields: [F('amount', 'المبلغ', 'number', { value: 12000, step: 'any' }),
        F('months', 'عدد الشهور', 'number', { value: 12, min: 1, max: 360 }),
        F('rate', 'الفائدة السنوية % (0 لو من غير فائدة)', 'number', { value: 0, step: 'any' })],
      run: function (v) {
        var r = installmentCalc(v.amount, v.months, v.rate);
        return { text: 'القسط الشهري: ' + fmt(r.monthly) + '\nعدد الأقساط: ' + r.months +
          '\nإجمالي المدفوع: ' + fmt(r.total) + '\nإجمالي الفائدة: ' + fmt(r.interest) };
      } },
    { id: 'utm-builder', cat: 'biz', name: 'مولّد روابط UTM', desc: 'روابط تتبع الحملات التسويقية جاهزة للنسخ والمشاركة.',
      keywords: 'utm builder campaign tracking link تسويق حملة تتبع',
      fields: [F('url', 'رابط الصفحة', 'url', { wide: true, dir: 'ltr', placeholder: 'https://example.com/landing' }),
        F('source', 'المصدر utm_source', 'text', { dir: 'ltr', placeholder: 'facebook' }),
        F('medium', 'الوسيلة utm_medium', 'text', { dir: 'ltr', placeholder: 'cpc' }),
        F('campaign', 'الحملة utm_campaign', 'text', { dir: 'ltr', placeholder: 'ramadan_sale' }),
        F('term', 'الكلمة utm_term (اختياري)', 'text', { dir: 'ltr' }),
        F('content', 'المحتوى utm_content (اختياري)', 'text', { dir: 'ltr' })],
      run: function (v) { return { text: utmBuild(v.url, v) }; } },
    { id: 'whatsapp-link', cat: 'biz', name: 'مولّد رابط واتساب', desc: 'رابط wa.me برقمك ورسالة جاهزة لعملائك.',
      keywords: 'whatsapp link wa.me chat رابط واتساب رسالة',
      fields: [F('phone', 'رقم الواتساب بصيغة دولية', 'tel', { dir: 'ltr', placeholder: '2010xxxxxxxx' }),
        F('message', 'الرسالة الجاهزة (اختياري)', 'textarea', { wide: true, placeholder: 'أهلًا، عايز أستفسر عن…' })],
      run: function (v) { return { text: whatsappLink(v.phone, v.message) }; } },
    { id: 'hashtag-generator', cat: 'biz', name: 'مولّد هاشتاقات', desc: 'هاشتاقات عربي وإنجليزي من كلمات موضوعك ومجالك — بقوالب جاهزة.',
      keywords: 'hashtag generator instagram tags هاشتاق انستجرام سوشيال',
      fields: [F('topic', 'موضوع المنشور (كلمات مفصولة بمسافات)', 'text', { wide: true, placeholder: 'مثال: تصميم شعارات هوية بصرية' }),
        SEL('field', 'المجال', [OPT('general', 'عام'), OPT('commerce', 'تجارة ومتاجر'), OPT('design', 'تصميم'), OPT('education', 'تعليم'), OPT('tech', 'تقنية')], 'general')],
      run: function (v) {
        var r = hashtagGenerate(v.topic, v.field);
        return { text: 'عربي:\n' + r.arabic.join(' ') + '\n\nإنجليزي:\n' + r.english.join(' ') +
          '\n\nالكل:\n' + r.arabic.concat(r.english).join(' ') };
      } }
  ];

  /* ================= browser UI ================= */
  function normalizeSearch(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function mount() {
    var section = document.getElementById('tools');
    if (!section || section.dataset.mounted) return;
    section.dataset.mounted = '1';
    var grid = section.querySelector('[data-tools-grid]');
    var chipsWrap = section.querySelector('[data-tools-chips]');
    var searchInput = section.querySelector('[data-tools-search]');
    var countEl = section.querySelector('[data-tools-count]');
    var emptyEl = section.querySelector('[data-tools-empty]');
    var workspace = section.querySelector('[data-tools-workspace]');
    if (!grid || !workspace) return;

    var state = { cat: 'all', query: '', openId: null };

    /* category chips with counts */
    CATEGORIES.forEach(function (cat) {
      var n = cat.id === 'all' ? TOOLS.length : TOOLS.filter(function (t) { return t.cat === cat.id; }).length;
      var chip = el('button', 'tools-chip' + (cat.id === 'all' ? ' active' : ''));
      chip.type = 'button';
      chip.dataset.cat = cat.id;
      chip.appendChild(document.createTextNode(cat.name + ' '));
      var badge = el('span', 'n', '(' + n + ')');
      chip.appendChild(badge);
      chip.addEventListener('click', function () {
        state.cat = cat.id;
        chipsWrap.querySelectorAll('.tools-chip').forEach(function (c) {
          c.classList.toggle('active', c.dataset.cat === cat.id);
        });
        renderGrid();
      });
      chipsWrap.appendChild(chip);
    });

    function matches(tool) {
      if (state.cat !== 'all' && tool.cat !== state.cat) return false;
      if (!state.query) return true;
      var hay = normalizeSearch(tool.name + ' ' + tool.desc + ' ' + tool.keywords + ' ' + CAT_NAME[tool.cat]);
      return normalizeSearch(state.query).split(/\s+/).filter(Boolean).every(function (w) { return hay.indexOf(w) >= 0; });
    }
    function renderGrid() {
      grid.replaceChildren();
      var visible = TOOLS.filter(matches);
      visible.forEach(function (tool) {
        var card = el('button', 'tool-card');
        card.type = 'button';
        card.dataset.toolId = tool.id;
        card.setAttribute('aria-label', 'افتح أداة ' + tool.name);
        var iconWrap = el('span', 'ticon');
        iconWrap.innerHTML = icon(tool.cat); /* static trusted SVG */
        card.appendChild(iconWrap);
        card.appendChild(el('h3', null, tool.name));
        card.appendChild(el('p', null, tool.desc));
        card.appendChild(el('span', 'tcat', CAT_NAME[tool.cat] + ' · مجانية · محلية'));
        card.appendChild(el('span', 'topen', 'افتح الأداة ←'));
        card.addEventListener('click', function () { openTool(tool); });
        grid.appendChild(card);
      });
      if (countEl) {
        countEl.replaceChildren();
        countEl.appendChild(document.createTextNode('ظاهر دلوقتي: '));
        countEl.appendChild(el('b', null, String(visible.length)));
        countEl.appendChild(document.createTextNode(' من ' + TOOLS.length + ' أداة'));
      }
      if (emptyEl) emptyEl.hidden = visible.length > 0;
    }
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.query = searchInput.value;
        renderGrid();
      });
    }
    renderGrid();

    /* ---------- workspace ---------- */
    var current = null; /* {tool, values(), result} */
    function closeWorkspace() {
      workspace.hidden = true;
      workspace.replaceChildren();
      state.openId = null;
      current = null;
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.openId) closeWorkspace();
    });

    function buildField(field) {
      var wrap = el('div', 'tools-field' + (field.wide ? ' wide' : ''));
      var id = 'tool-field-' + field.id;
      var input;
      if (field.type === 'checkbox') {
        var label = el('label', 'tools-check');
        input = document.createElement('input');
        input.type = 'checkbox'; input.id = id; input.checked = !!field.value;
        label.appendChild(input);
        label.appendChild(document.createTextNode(field.label));
        wrap.appendChild(label);
        return { wrap: wrap, input: input };
      }
      var lab = el('label', null, field.label);
      lab.htmlFor = id;
      wrap.appendChild(lab);
      if (field.type === 'textarea') {
        input = document.createElement('textarea');
        input.rows = 5;
      } else if (field.type === 'select') {
        input = document.createElement('select');
        (field.options || []).forEach(function (o) {
          var opt = document.createElement('option');
          opt.value = o.value; opt.textContent = o.label;
          input.appendChild(opt);
        });
      } else if (field.type === 'file') {
        var fileBox = el('div', 'tools-file');
        input = document.createElement('input');
        input.type = 'file';
        if (field.accept) input.accept = field.accept;
        fileBox.appendChild(input);
        fileBox.appendChild(el('span', null, 'الصورة بتتعالج على جهازك بس — مش بتترفع لأي مكان.'));
        wrap.appendChild(fileBox);
        input.id = id;
        return { wrap: wrap, input: input };
      } else {
        input = document.createElement('input');
        input.type = field.type;
      }
      input.id = id;
      /* min/max/step BEFORE value, or a range value above the default max (100) gets clamped */
      if (field.min != null) input.min = field.min;
      if (field.max != null) input.max = field.max;
      if (field.step != null) input.step = field.step;
      if (field.value != null) input.value = field.value;
      if (field.placeholder) input.placeholder = field.placeholder;
      if (field.dir) input.dir = field.dir;
      if (field.maxlength != null) input.maxLength = field.maxlength;
      wrap.appendChild(input);
      if (field.type === 'range') {
        var val = el('span', 'range-val', String(input.value));
        input.addEventListener('input', function () { val.textContent = String(input.value); });
        wrap.appendChild(val);
      }
      if (field.hint) wrap.appendChild(el('span', 'hint', field.hint));
      return { wrap: wrap, input: input };
    }

    function openTool(tool) {
      state.openId = tool.id;
      workspace.replaceChildren();
      workspace.hidden = false;

      var head = el('div', 'tools-ws-head');
      var headText = el('div');
      headText.appendChild(el('h3', null, tool.name));
      headText.appendChild(el('p', null, tool.desc));
      var closeBtn = el('button', 'tools-close', '✕');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', 'إغلاق الأداة');
      closeBtn.addEventListener('click', closeWorkspace);
      head.appendChild(headText);
      head.appendChild(closeBtn);
      workspace.appendChild(head);

      var note = el('p', 'tools-local-note');
      note.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10V6l7-3Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="m9 12 2 2 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
      note.appendChild(document.createTextNode('مجانية · بتشتغل داخل متصفحك · ملفاتك لا تغادر جهازك · بدون تسجيل'));
      workspace.appendChild(note);

      var fieldsWrap = el('div', 'tools-fields');
      var inputs = {};
      tool.fields.forEach(function (field) {
        var built = buildField(field);
        inputs[field.id] = built.input;
        fieldsWrap.appendChild(built.wrap);
      });
      workspace.appendChild(fieldsWrap);

      var preview = el('div', 'tools-preview');
      workspace.appendChild(preview);

      var errorEl = el('p', 'tools-error');
      errorEl.hidden = true;
      errorEl.setAttribute('role', 'alert');
      workspace.appendChild(errorEl);

      var outWrap = el('div', 'tools-output-wrap');
      outWrap.appendChild(el('label', null, 'النتيجة'));
      var output = el('pre', 'tools-output');
      output.dir = 'auto';
      outWrap.appendChild(output);
      workspace.appendChild(outWrap);

      var actions = el('div', 'tools-actions');
      var copyBtn = el('button', 'btn', 'انسخ النتيجة');
      copyBtn.type = 'button';
      var downloadBtn = el('button', 'btn btn-ghost', 'حمّل النتيجة');
      downloadBtn.type = 'button';
      var clearBtn = el('button', 'btn btn-ghost', 'مسح');
      clearBtn.type = 'button';
      var copied = el('span', 'tools-copied');
      actions.appendChild(copyBtn);
      actions.appendChild(downloadBtn);
      actions.appendChild(clearBtn);
      actions.appendChild(copied);
      workspace.appendChild(actions);

      function values() {
        var v = {};
        tool.fields.forEach(function (field) {
          var input = inputs[field.id];
          v[field.id] = field.type === 'checkbox' ? input.checked
            : field.type === 'file' ? (input.files && input.files[0]) || null
            : input.value;
        });
        return v;
      }

      var result = { text: '', filename: tool.id + '.txt', mime: 'text/plain', blob: null };
      current = { tool: tool, values: values };

      function showError(message) {
        errorEl.textContent = message;
        errorEl.hidden = false;
      }
      function clearError() { errorEl.hidden = true; errorEl.textContent = ''; }

      function renderPreview(spec) {
        preview.replaceChildren();
        if (!spec) return;
        if (spec.type === 'swatches') {
          var row = el('div', 'tools-swatches');
          spec.colors.forEach(function (hex) {
            var sw = el('button', 'tools-swatch');
            sw.type = 'button';
            sw.title = 'انسخ ' + hex;
            var block = document.createElement('i');
            block.style.background = hex;
            sw.appendChild(block);
            sw.appendChild(el('span', null, hex));
            sw.addEventListener('click', function () {
              copyText(hex).then(function () { flashCopied('اتنسخ ' + hex); });
            });
            row.appendChild(sw);
          });
          preview.appendChild(row);
        } else if (spec.type === 'gradient') {
          var box = el('div', 'pv-box');
          box.style.background = spec.css;
          box.style.minHeight = '160px';
          preview.appendChild(box);
        } else if (spec.type === 'shadow') {
          var stage = el('div', 'tools-shadow-stage');
          var demo = el('div', 'tools-shadow-demo');
          demo.style.boxShadow = spec.css;
          stage.appendChild(demo);
          preview.appendChild(stage);
        } else if (spec.type === 'canvas') {
          var cbox = el('div', 'pv-box');
          cbox.appendChild(spec.canvas);
          preview.appendChild(cbox);
        } else if (spec.type === 'favicon') {
          var frow = el('div', 'tools-favicon-row');
          spec.items.forEach(function (item) {
            var wrapItem = el('div', 'tools-favicon-item');
            wrapItem.appendChild(item.canvas);
            wrapItem.appendChild(el('div', null, item.size + '×' + item.size));
            var dl = el('button', 'btn btn-ghost btn-sm', 'تحميل PNG');
            dl.type = 'button';
            dl.addEventListener('click', function () {
              item.canvas.toBlob(function (blob) { if (blob) downloadBlob(blob, 'favicon-' + item.size + '.png'); }, 'image/png');
            });
            wrapItem.appendChild(dl);
            frow.appendChild(wrapItem);
          });
          preview.appendChild(frow);
        }
      }

      function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
        return new Promise(function (resolve, reject) {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); resolve(); } catch (e) { reject(e); }
          ta.remove();
        });
      }
      var copiedTimer = null;
      function flashCopied(msg) {
        copied.textContent = msg || 'اتنسخت النتيجة';
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(function () { copied.textContent = ''; }, 2200);
      }

      copyBtn.addEventListener('click', function () {
        if (!result.text) { showError('مفيش نتيجة لسه — املأ الخانات الأول.'); return; }
        copyText(result.text).then(function () { flashCopied(); })
          .catch(function () { showError('تعذّر النسخ التلقائي — حدّد النتيجة وانسخها يدويًا.'); });
      });
      downloadBtn.addEventListener('click', function () {
        if (result.blob) { downloadBlob(result.blob, result.filename); return; }
        if (!result.text) { showError('مفيش نتيجة لسه — املأ الخانات الأول.'); return; }
        downloadBlob(new Blob([result.text], { type: result.mime + ';charset=utf-8' }), result.filename);
      });
      clearBtn.addEventListener('click', function () {
        tool.fields.forEach(function (field) {
          var input = inputs[field.id];
          if (field.type === 'checkbox') input.checked = !!field.value;
          else if (field.type === 'file') input.value = '';
          else input.value = field.value != null ? field.value : '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        update();
      });

      /* ---- custom (canvas) tools ---- */
      var imageState = { bitmap: null, name: 'image' };
      function loadImageFile(file, done) {
        if (!file) { showError('اختر صورة الأول.'); return; }
        if (file.size > 25 * 1024 * 1024) { showError('الصورة أكبر من 25MB — جرّب صورة أصغر.'); return; }
        if (!/^image\//.test(file.type)) { showError('الملف ده مش صورة — اختر صورة PNG أو JPEG أو WebP.'); return; }
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          imageState.bitmap = img;
          imageState.name = file.name.replace(/\.[^.]*$/, '') || 'image';
          URL.revokeObjectURL(url);
          done();
        };
        img.onerror = function () { URL.revokeObjectURL(url); showError('مش قادر أقرأ الصورة دي — جرّب صيغة تانية.'); };
        img.src = url;
      }
      function canvasToResult(canvas, format, suffix) {
        var ext = format === 'image/jpeg' ? 'jpg' : 'png';
        result.filename = imageState.name + suffix + '.' + ext;
        result.mime = format;
        canvas.toBlob(function (blob) { result.blob = blob; }, format, 0.92);
        result.text = 'الصورة جاهزة بمقاس ' + canvas.width + '×' + canvas.height + ' — اضغط «حمّل النتيجة» لحفظها بصيغة ' + ext.toUpperCase() + '.';
        output.textContent = result.text;
        renderPreview({ type: 'canvas', canvas: canvas });
      }
      function runCustom(v) {
        if (tool.custom === 'favicon') {
          var letter = String(v.letter || '').trim();
          if (!letter) { showError('اكتب حرف أو نص قصير للأيقونة.'); return; }
          clearError();
          var items = [512, 192, 32].map(function (size) {
            var canvas = document.createElement('canvas');
            canvas.width = size; canvas.height = size;
            canvas.style.width = Math.min(size, 128) + 'px';
            canvas.style.height = Math.min(size, 128) + 'px';
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = v.bg;
            if (v.shape === 'circle') {
              ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.fill();
            } else if (v.shape === 'rounded') {
              var r = size * 0.22;
              ctx.beginPath();
              ctx.moveTo(r, 0); ctx.lineTo(size - r, 0); ctx.quadraticCurveTo(size, 0, size, r);
              ctx.lineTo(size, size - r); ctx.quadraticCurveTo(size, size, size - r, size);
              ctx.lineTo(r, size); ctx.quadraticCurveTo(0, size, 0, size - r);
              ctx.lineTo(0, r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.closePath(); ctx.fill();
            } else ctx.fillRect(0, 0, size, size);
            ctx.fillStyle = v.fg;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = '800 ' + Math.round(size * (letter.length > 1 ? 0.42 : 0.58)) + 'px Cairo, sans-serif';
            ctx.fillText(letter, size / 2, size / 2 + size * 0.03);
            return { size: size, canvas: canvas };
          });
          renderPreview({ type: 'favicon', items: items });
          result.blob = null;
          result.text = 'الأيقونة جاهزة بثلاثة مقاسات — حمّل كل مقاس من زراره تحت المعاينة.';
          output.textContent = result.text;
          return;
        }
        if (tool.custom === 'image-filters' || tool.custom === 'image-rotator') {
          var draw = function () {
            var img = imageState.bitmap;
            if (!img) return;
            clearError();
            var canvas = document.createElement('canvas');
            var ctx;
            if (tool.custom === 'image-filters') {
              canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
              ctx = canvas.getContext('2d');
              ctx.filter = 'brightness(' + v.brightness + '%) contrast(' + v.contrast + '%) saturate(' + v.saturate +
                '%) grayscale(' + v.grayscale + '%) sepia(' + v.sepia + '%) invert(' + v.invert + '%) blur(' + v.blur + 'px)';
              ctx.drawImage(img, 0, 0);
              canvasToResult(canvas, v.format, '-filtered');
            } else {
              var deg = Number(v.rotate) || 0;
              var swap = deg === 90 || deg === 270;
              canvas.width = swap ? img.naturalHeight : img.naturalWidth;
              canvas.height = swap ? img.naturalWidth : img.naturalHeight;
              ctx = canvas.getContext('2d');
              ctx.translate(canvas.width / 2, canvas.height / 2);
              ctx.rotate(deg * Math.PI / 180);
              ctx.scale(v.flipH ? -1 : 1, v.flipV ? -1 : 1);
              ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
              canvasToResult(canvas, v.format, '-rotated');
            }
          };
          if (v.file && v.file !== imageState.file) {
            imageState.file = v.file;
            loadImageFile(v.file, draw);
          } else if (imageState.bitmap) draw();
          else { output.textContent = ''; renderPreview(null); }
        }
      }

      var debounceTimer = null;
      function update() {
        var v = values();
        if (tool.custom) { runCustom(v); return; }
        try {
          var r = tool.run(v) || {};
          clearError();
          result = {
            text: r.text || '',
            filename: r.filename || tool.id + '.txt',
            mime: r.mime || 'text/plain',
            blob: null
          };
          output.textContent = result.text;
          renderPreview(r.preview || null);
          if (r.note) flashCopied(r.note);
        } catch (e) {
          result = { text: '', filename: tool.id + '.txt', mime: 'text/plain', blob: null };
          output.textContent = '';
          renderPreview(null);
          /* stay quiet while the form is still empty */
          var anyValue = tool.fields.some(function (f) {
            var val = v[f.id];
            return typeof val === 'string' && val.trim() !== '' && String(f.value == null ? '' : f.value) !== val;
          });
          if (anyValue) showError(e.message); else clearError();
        }
      }
      function schedule() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(update, 120);
      }
      tool.fields.forEach(function (field) {
        inputs[field.id].addEventListener('input', schedule);
        inputs[field.id].addEventListener('change', schedule);
      });
      update();
      workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return {
    TOOLS: TOOLS,
    CATEGORIES: CATEGORIES,
    mount: mount,
    logic: {
      wordCounter: wordCounter, caseConvert: caseConvert, reverseText: reverseText,
      dedupeLines: dedupeLines, sortLines: sortLines, cleanWhitespace: cleanWhitespace,
      slugify: slugify, jsonFormat: jsonFormat, jsonToCsv: jsonToCsv, csvToJson: csvToJson,
      base64Encode: base64Encode, base64Decode: base64Decode, urlEncode: urlEncode,
      urlDecode: urlDecode, htmlEntitiesEncode: htmlEntitiesEncode,
      htmlEntitiesDecode: htmlEntitiesDecode, jwtDecode: jwtDecode, regexTest: regexTest,
      passwordGenerate: passwordGenerate, uuidGenerate: uuidGenerate,
      timestampToDate: timestampToDate, dateToTimestamp: dateToTimestamp,
      unitConvert: unitConvert, percentageCalc: percentageCalc, ageCalc: ageCalc,
      dateDiff: dateDiff, colorConvert: colorConvert, paletteGenerate: paletteGenerate,
      gradientCss: gradientCss, shadowCss: shadowCss, vatCalc: vatCalc,
      discountCalc: discountCalc, profitMargin: profitMargin,
      installmentCalc: installmentCalc, utmBuild: utmBuild, whatsappLink: whatsappLink,
      hashtagGenerate: hashtagGenerate
    }
  };
});
