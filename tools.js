/* AI BOX — 100 free browser-local tools. No network, no AI, no signup.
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

  /* ---- 100-tools batch logic (64 new) ---- */
  /* ---- text tools (batch 2) ---- */
  function txCapText(v, what) {
    var s = needText(v, what);
    if (s.length > 200000) err('النص طويل جدًا — الحد الأقصى 200 ألف حرف في المرة الواحدة. قسّمه على دفعات.');
    return s;
  }
  function txCapOptional(v, max, what) {
    var s = String(v == null ? '' : v);
    if (s.length > max) err('خانة «' + what + '» طويلة جدًا — الحد الأقصى ' + max + ' حرف.');
    return s;
  }
  function txPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  var TX_LOREM_AR = 'تصميم محتوى تجريبي نص فقرة كلمات جملة صفحة موقع تطبيق واجهة مستخدم تجربة قراءة كتابة نشر مقال قصة فكرة مشروع فريق عمل جودة سرعة بساطة وضوح تنسيق خط لون مساحة عنوان زر رابط صورة ملف بيانات بحث نتيجة خطوة بداية نهاية هدف خطة تطوير تحسين إطلاق نسخة تحديث دعم خدمة منتج سوق عميل سعر عرض طلب حجز تواصل رسالة بريد هاتف عنوان مدينة سفر تعليم صحة رياضة تقنية ذكاء اصطناعي بيانات أمان خصوصية'.split(' ');
  var TX_LOREM_EN = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum design content layout page text sample'.split(' ');
  function txLoremSentence(bank, lang) {
    var n = 5 + Math.floor(Math.random() * 8), words = [], i, w;
    for (i = 0; i < n; i++) {
      w = txPick(bank);
      if (words.length && words[words.length - 1] === w) w = txPick(bank);
      words.push(w);
    }
    if (lang === 'en') words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);
    return words.join(' ') + '.';
  }
  function loremGenerate(lang, unit, count) {
    if (lang !== 'ar' && lang !== 'en') err('اختر لغة النص التجريبي: عربي أو إنجليزي.');
    var c = Math.round(num(count == null || count === '' ? 3 : count, 'العدد'));
    var limits = { paragraphs: 50, sentences: 500, words: 10000 };
    if (!limits[unit]) err('اختر وحدة التوليد: فقرات أو جمل أو كلمات.');
    if (c < 1 || c > limits[unit]) err('العدد لازم يكون بين 1 و' + limits[unit] + ' للوحدة دي.');
    var bank = lang === 'ar' ? TX_LOREM_AR : TX_LOREM_EN, out = [], i, j, words;
    if (unit === 'words') {
      words = [];
      for (i = 0; i < c; i++) words.push(txPick(bank));
      if (lang === 'en') words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1);
      return words.join(' ') + '.';
    }
    if (unit === 'sentences') {
      for (i = 0; i < c; i++) out.push(txLoremSentence(bank, lang));
      return out.join(' ');
    }
    for (i = 0; i < c; i++) {
      var sents = [], n = 3 + Math.floor(Math.random() * 4);
      for (j = 0; j < n; j++) sents.push(txLoremSentence(bank, lang));
      out.push(sents.join(' '));
    }
    return out.join('\n\n');
  }

  function txEscapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function txExpandReplacement(template, match, groups, offset, whole) {
    return template.replace(/\$(\$|&|`|'|\d{1,2}|<[^>]+>)/g, function (m, token) {
      if (token === '$') return '$';
      if (token === '&') return match;
      if (token === '`') return whole.slice(0, offset);
      if (token === "'") return whole.slice(offset + match.length);
      if (token.charAt(0) === '<') {
        var name = token.slice(1, -1);
        return groups && groups[name] != null ? groups[name] : '';
      }
      var idx = Number(token);
      if (idx >= 1 && idx < groups.length && groups[idx] != null) return groups[idx];
      if (token.length === 2) {
        var first = Number(token.charAt(0));
        if (first >= 1 && first < groups.length && groups[first] != null) return groups[first] + token.charAt(1);
      }
      return m;
    });
  }
  function findReplaceText(text, find, replace, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var f = txCapOptional(find, 500, 'البحث عن');
    if (!f) err('اكتب النص أو النمط اللي بتدوّر عليه في خانة «البحث عن».');
    var r = txCapOptional(replace, 5000, 'الاستبدال بـ');
    var count = 0, out;
    if (!opts.regex && !opts.caseInsensitive) {
      var parts = s.split(f);
      count = parts.length - 1;
      out = parts.join(r);
      return { text: out, count: count };
    }
    var pattern = opts.regex ? f : txEscapeRegExp(f);
    var re;
    try { re = new RegExp(pattern, 'g' + (opts.caseInsensitive ? 'i' : '')); }
    catch (e) { err('نمط الـ Regex غير صالح: ' + e.message); }
    out = s.replace(re, function () {
      count++;
      if (!opts.regex) return r;
      var args = Array.prototype.slice.call(arguments);
      var whole = args[args.length - 1], offset = args[args.length - 2];
      var groups = args.slice(0, args.length - 2);
      if (typeof whole !== 'string') { /* named groups object present */
        var named = whole;
        whole = args[args.length - 2]; offset = args[args.length - 3];
        groups = args.slice(0, args.length - 3);
        groups.named = named;
        return txExpandReplacement(r, args[0], groups, offset, whole);
      }
      return txExpandReplacement(r, args[0], groups, offset, whole);
    });
    return { text: out, count: count };
  }

  function txTrimUrlTail(u) {
    var tail = '.,;:!?؟،؛»"\u201d\u2019';
    while (u.length) {
      var last = u.charAt(u.length - 1);
      if (tail.indexOf(last) >= 0) { u = u.slice(0, -1); continue; }
      if (last === ')' && u.split('(').length <= u.split(')').length - 1) { u = u.slice(0, -1); continue; }
      if (last === ']' && u.split('[').length <= u.split(']').length - 1) { u = u.slice(0, -1); continue; }
      break;
    }
    return u;
  }
  function extractContacts(text) {
    var s = txCapText(text);
    var emails = [], urls = [], phones = [], seenE = {}, seenU = {}, seenP = {}, m;
    var masked = s.split('');
    function mask(start, len) { for (var i = start; i < start + len && i < masked.length; i++) masked[i] = ' '; }
    var emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
    while ((m = emailRe.exec(s))) {
      var em = m[0].toLowerCase();
      if (!seenE[em]) { seenE[em] = 1; emails.push(em); }
      mask(m.index, m[0].length);
    }
    var urlRe = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;
    while ((m = urlRe.exec(s))) {
      var u = txTrimUrlTail(m[0]);
      if (!u) continue;
      var key = u.toLowerCase().replace(/\/$/, '');
      if (!seenU[key]) { seenU[key] = 1; urls.push(u); }
      mask(m.index, m[0].length);
    }
    var rest = masked.join('').replace(/[٠-٩۰-۹]/g, function (d) {
      var ar = '٠١٢٣٤٥٦٧٨٩'.indexOf(d);
      return ar >= 0 ? String(ar) : String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    });
    var phoneRe = /\+?\d(?:[\d\s\-()]*\d)?/g;
    while ((m = phoneRe.exec(rest))) {
      var cand = m[0].trim();
      if (/^\d{4}[- ]\d{1,2}[- ]\d{1,2}$/.test(cand)) continue; /* date, not a phone */
      var digits = cand.replace(/\D/g, '');
      if (digits.length < 7 || digits.length > 15) continue;
      if (cand.indexOf('(') >= 0 && cand.indexOf(')') < 0) continue;
      /* dedupe key: last 10 digits, so +20 128… and 0128… count as one number */
      var pkey = digits.length >= 10 ? digits.slice(-10) : digits.replace(/^00/, '');
      if (seenP[pkey]) continue;
      seenP[pkey] = 1;
      phones.push(cand.replace(/\s+/g, ' '));
    }
    return { emails: emails, urls: urls, phones: phones };
  }

  function removeDiacriticsText(text, normalize) {
    var s = txCapText(text);
    var removed = 0;
    var out = s.replace(/[\u0640\u064B-\u0655\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/g, function () { removed++; return ''; });
    if (normalize) out = out.replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    return { text: out, removed: removed };
  }

  function convertArabicDigits(text, direction) {
    var s = txCapText(text);
    var AR = '٠١٢٣٤٥٦٧٨٩', FA = '۰۱۲۳۴۵۶۷۸۹', count = 0, out;
    if (direction === 'toWestern') {
      out = s.replace(/[٠-٩۰-۹]/g, function (d) {
        count++;
        var i = AR.indexOf(d);
        return String(i >= 0 ? i : FA.indexOf(d));
      });
    } else if (direction === 'toArabic' || direction === 'toPersian') {
      var table = direction === 'toArabic' ? AR : FA;
      out = s.replace(/[0-9]/g, function (d) { count++; return table.charAt(Number(d)); });
    } else err('اختر اتجاه تحويل الأرقام.');
    return { text: out, count: count };
  }

  var TX_ONES = ['صفر', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  var TX_TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  var TX_HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
  function txGroupWords(n) { /* 1..999 */
    var parts = [], h = Math.floor(n / 100), rest = n % 100;
    if (h) parts.push(TX_HUNDREDS[h]);
    if (rest) {
      if (rest < 20) parts.push(TX_ONES[rest]);
      else {
        var o = rest % 10, t = Math.floor(rest / 10);
        if (o) parts.push(TX_ONES[o]);
        parts.push(TX_TENS[t]);
      }
    }
    return parts.join(' و');
  }
  function txScaleWords(group, forms) { /* forms: [singular, dual, plural, accusative] */
    if (group === 1) return forms[0];
    if (group === 2) return forms[1];
    if (group >= 3 && group <= 10) return txGroupWords(group) + ' ' + forms[2];
    if (group >= 11 && group <= 99) return txGroupWords(group) + ' ' + forms[3];
    var lastTwo = group % 100, suffix;
    if (lastTwo >= 3 && lastTwo <= 10) suffix = forms[2];
    else if (lastTwo >= 11) suffix = forms[3];
    else suffix = forms[0];
    var words = txGroupWords(group);
    if (group === 200) words = 'مائتا';
    return words + ' ' + suffix;
  }
  function numberToWordsAr(value, currency) {
    var raw = String(value == null ? '' : value).trim()
      .replace(/[٠-٩۰-۹]/g, function (d) {
        var i = '٠١٢٣٤٥٦٧٨٩'.indexOf(d);
        return String(i >= 0 ? i : '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
      })
      .replace(/[\s,٬_]/g, '');
    if (!raw) err('اكتب الرقم اللي عايز تحوّله لكلمات.');
    if (/^-?\d*[.٫]\d+$/.test(raw)) err('التفقيط هنا للأعداد الصحيحة بس — شيل الجزء العشري أو قرّب الرقم الأول.');
    if (!/^-?\d+$/.test(raw)) err('اكتب رقم صحيح بس (أرقام من غير حروف)، زي 12500.');
    var neg = raw.charAt(0) === '-';
    var n = Number(neg ? raw.slice(1) : raw);
    if (!isFinite(n) || n > 999999999999) err('الرقم أكبر من الحد المدعوم — لحد مئات المليارات (أقل من تريليون).');
    var cur = txCapOptional(currency, 50, 'العملة').trim();
    var words;
    if (n === 0) words = 'صفر';
    else {
      var scales = [
        [1000000000, ['مليار', 'ملياران', 'مليارات', 'مليارًا']],
        [1000000, ['مليون', 'مليونان', 'ملايين', 'مليونًا']],
        [1000, ['ألف', 'ألفان', 'آلاف', 'ألفًا']]
      ];
      var parts = [], rem = n;
      for (var i = 0; i < scales.length; i++) {
        var g = Math.floor(rem / scales[i][0]);
        if (g) { parts.push(txScaleWords(g, scales[i][1])); rem -= g * scales[i][0]; }
      }
      if (rem) parts.push(txGroupWords(rem));
      words = parts.join(' و');
    }
    if (neg && n !== 0) words = 'سالب ' + words;
    return cur ? words + ' ' + cur : words;
  }

  function txDiffLines(s) {
    var t = String(s == null ? '' : s).replace(/\r\n?/g, '\n');
    if (t.length > 200000) err('النص طويل جدًا — الحد الأقصى 200 ألف حرف لكل نص.');
    if (!t) return [];
    var lines = t.split('\n');
    if (lines.length && lines[lines.length - 1] === '') lines.pop();
    return lines;
  }
  function textDiffLines(a, b) {
    var A = txDiffLines(a), B = txDiffLines(b);
    if (!A.length && !B.length) err('اكتب النصين اللي عايز تقارن بينهم.');
    if (A.length > 1500 || B.length > 1500) err('المقارنة دي لحد 1500 سطر في كل نص — قسّم النصوص الأكبر على دفعات.');
    var n = A.length, m = B.length, i, j;
    var dp = [];
    for (i = 0; i <= n; i++) dp.push(new Uint32Array(m + 1));
    for (i = n - 1; i >= 0; i--) {
      for (j = m - 1; j >= 0; j--) {
        dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    var ops = [], added = 0, removed = 0, unchanged = 0;
    i = 0; j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { ops.push('  ' + A[i]); unchanged++; i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push('- ' + A[i]); removed++; i++; }
      else { ops.push('+ ' + B[j]); added++; j++; }
    }
    while (i < n) { ops.push('- ' + A[i]); removed++; i++; }
    while (j < m) { ops.push('+ ' + B[j]); added++; j++; }
    return { text: ops.join('\n'), added: added, removed: removed, unchanged: unchanged };
  }

  var TX_STOPWORDS = {};
  ('في من إلى على أن إن ما لا لم لن هو هي كان كانت يكون هذا هذه ذلك تلك مع عن بعد قبل عند لدى بين غير كل أي أيضا كما لكن بل أو ثم قد لقد تم ذات نحو عليه فيها منه بها له لها به وهي وهو التي الذي الذين الا إلا إذا إذ لو حتى منذ خلال ضد حول دون لدى أمام خلف تحت فوق ' +
   'the a an and or of to in is are was were for on with as by at from this that it be not but have has had will would can could should i you he she we they my your his her our their me him them us am do does did so if then than too very just')
    .split(/\s+/).forEach(function (w) { TX_STOPWORDS[w] = 1; });
  function keywordDensity(text) {
    var s = txCapText(text).toLowerCase()
      .replace(/[\u0640\u064B-\u0655\u0670]/g, '');
    var tokens = s.match(/[\u0621-\u064A\u066E-\u06D3a-z][\u0621-\u064A\u066E-\u06D3a-z0-9]*/g) || [];
    if (!tokens.length) err('مش لاقي كلمات في النص ده — اكتب نص فيه كلمات.');
    var counts = {}, order = {}, total = tokens.length, i, w;
    for (i = 0; i < tokens.length; i++) {
      w = tokens[i];
      if (graphemes(w).length < 3 || TX_STOPWORDS[w]) continue;
      if (!counts[w]) { counts[w] = 0; order[w] = i; }
      counts[w]++;
    }
    var rows = Object.keys(counts).map(function (word) {
      return { word: word, count: counts[word], pct: counts[word] / total * 100, first: order[word] };
    });
    if (!rows.length) err('كل كلمات النص قصيرة أو كلمات ربط — جرّب نص أطول بمحتوى حقيقي.');
    rows.sort(function (x, y) { return y.count - x.count || x.first - y.first; });
    return { total: total, rows: rows.slice(0, 15) };
  }

  function linePrefixSuffix(text, prefix, suffix, skipEmpty) {
    var s = txCapText(text);
    var pre = txCapOptional(prefix, 200, 'البادئة');
    var suf = txCapOptional(suffix, 200, 'اللاحقة');
    if (!pre && !suf) err('اكتب بادئة أو لاحقة واحدة على الأقل.');
    var changed = 0;
    var out = s.replace(/\r\n?/g, '\n').split('\n').map(function (line) {
      if (skipEmpty && !line.trim()) return line;
      changed++;
      return pre + line + suf;
    });
    return { text: out.join('\n'), changed: changed };
  }

  function wrapTextLines(text, width) {
    var s = txCapText(text);
    var w = Math.round(num(width == null || width === '' ? 60 : width, 'العرض'));
    if (w < 5 || w > 1000) err('العرض لازم يكون بين 5 و1000 حرف في السطر.');
    var out = [];
    s.replace(/\r\n?/g, '\n').split('\n').forEach(function (rawLine) {
      var line = rawLine.replace(/[ \t]+/g, ' ').trim();
      if (!line) { out.push(''); return; }
      var cur = '';
      line.split(' ').forEach(function (word) {
        while (graphemes(word).length > w) {
          if (cur) { out.push(cur); cur = ''; }
          var g = graphemes(word);
          out.push(g.slice(0, w).join(''));
          word = g.slice(w).join('');
        }
        if (!cur) cur = word;
        else if (graphemes(cur).length + 1 + graphemes(word).length <= w) cur += ' ' + word;
        else { out.push(cur); cur = word; }
      });
      if (cur) out.push(cur);
    });
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.join('\n');
  }

  var TX_MORSE = {
    a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---',
    k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-',
    u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..',
    '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
    '6': '-....', '7': '--...', '8': '---..', '9': '----.',
    '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.',
    '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-',
    '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '$': '...-..-', '@': '.--.-.'
  };
  function morseConvert(text, mode) {
    var s = txCapText(text, mode === 'decode' ? 'شفرة مورس' : 'النص');
    if (mode === 'encode') {
      var skipped = [], seenSkip = {}, words = [];
      s.trim().split(/\s+/).forEach(function (word) {
        var codes = [];
        graphemes(word.toLowerCase()).forEach(function (ch) {
          if (TX_MORSE[ch]) codes.push(TX_MORSE[ch]);
          else if (!seenSkip[ch]) { seenSkip[ch] = 1; skipped.push(ch); }
        });
        if (codes.length) words.push(codes.join(' '));
      });
      if (!words.length) err('مفيش حروف لاتينية أو أرقام تترمّز — مورس القياسي مش بيدعم العربي.');
      return { text: words.join(' / '), skipped: skipped };
    }
    if (mode === 'decode') {
      if (/[^\s.\/\-|]/.test(s)) err('شفرة مورس بتتكون من نقط وشرطات ومسافات بس (و / بين الكلمات).');
      var reverse = {};
      Object.keys(TX_MORSE).forEach(function (ch) { reverse[TX_MORSE[ch]] = ch; });
      var outWords = [], cur = [];
      s.trim().split(/\s+/).forEach(function (token) {
        if (token === '/' || token === '|') { if (cur.length) { outWords.push(cur.join('')); cur = []; } return; }
        var ch = reverse[token];
        if (!ch) err('الرمز «' + token + '» مش رمز مورس معروف — راجع النقط والشرطات.');
        cur.push(ch);
      });
      if (cur.length) outWords.push(cur.join(''));
      if (!outWords.length) err('اكتب شفرة مورس الأول.');
      return { text: outWords.join(' ').toUpperCase(), skipped: [] };
    }
    err('اختر العملية: ترميز أو فك الشفرة.');
  }

  function splitSentencesText(text, delimiter, numbered) {
    var s = txCapText(text);
    var delim = txCapOptional(delimiter, 20, 'الفاصل المخصص').trim();
    var parts;
    if (delim) {
      var literal = delim === '\\n' ? '\n' : delim === '\\t' ? '\t' : delim;
      parts = s.split(literal);
    } else {
      parts = s.match(/[^.!؟?…\n]+[.!؟?…]*/g) || [];
    }
    var sentences = parts.map(function (p) { return p.trim(); }).filter(function (p) { return p; });
    if (!sentences.length) err('مش لاقي جمل في النص ده بالفاصل ده — راجع النص أو الفاصل.');
    if (sentences.length > 5000) err('عدد الجمل أكبر من 5000 — قسّم النص على دفعات.');
    var out = numbered
      ? sentences.map(function (p, i) { return (i + 1) + '. ' + p; }).join('\n')
      : sentences.join('\n');
    return { text: out, count: sentences.length, sentences: sentences };
  }
  /* ---- developer (batch: cron / sql / xml / json-path / hash / network / web) ---- */
  function devCap(text, what, max) {
    var s = needText(text, what);
    var limit = max || 200000;
    if (s.length > limit) err('المدخل طويل زيادة — الحد الأقصى ' + fmt(limit, 0) + ' حرف للأداة دي.');
    return s;
  }
  function devPad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ---- cron ---- */
  var CRON_MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
  var CRON_DOWS = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
  var CRON_MONTH_NAMES_AR = ['', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var CRON_DOW_NAMES_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  function cronFieldValue(token, names, label) {
    var t = String(token).toUpperCase();
    if (names && Object.prototype.hasOwnProperty.call(names, t)) return names[t];
    if (/^\d+$/.test(t)) return Number(t);
    err('قيمة غير صالحة في خانة ' + label + ': «' + token + '».');
  }
  function parseCronField(text, min, max, names, label, sundaySeven) {
    var allowedMax = sundaySeven ? 7 : max;
    var seen = {}, values = [];
    String(text).split(',').forEach(function (part) {
      part = part.trim();
      if (!part) err('فيه فاصلة زيادة أو قيمة فاضية في خانة ' + label + '.');
      var stepParts = part.split('/');
      if (stepParts.length > 2) err('صيغة غير صالحة في خانة ' + label + ': «' + part + '».');
      var step = 1;
      if (stepParts.length === 2) {
        if (!/^\d+$/.test(stepParts[1]) || Number(stepParts[1]) < 1) {
          err('الخطوة بعد / لازم تكون رقم أكبر من صفر في خانة ' + label + ': «' + part + '».');
        }
        step = Number(stepParts[1]);
      }
      var base = stepParts[0], lo, hi;
      if (base === '*') { lo = min; hi = max; }
      else if (base.indexOf('-') >= 0) {
        var range = base.split('-');
        if (range.length !== 2 || !range[0] || !range[1]) err('مدى غير صالح في خانة ' + label + ': «' + part + '».');
        lo = cronFieldValue(range[0], names, label);
        hi = cronFieldValue(range[1], names, label);
        if (lo > hi) err('بداية المدى أكبر من نهايته في خانة ' + label + ': «' + part + '».');
      } else {
        lo = cronFieldValue(base, names, label);
        hi = stepParts.length === 2 ? max : lo;
      }
      if (lo < min || hi > allowedMax) {
        err('القيمة برّه المدى المسموح في خانة ' + label + ' (' + min + '–' + allowedMax + '): «' + part + '».');
      }
      for (var v = lo; v <= hi; v += step) {
        var norm = sundaySeven && v === 7 ? 0 : v;
        if (!seen[norm]) { seen[norm] = 1; values.push(norm); }
      }
    });
    values.sort(function (a, b) { return a - b; });
    if (!values.length) err('خانة ' + label + ' فاضية.');
    return { text: String(text), values: values, isStar: String(text).charAt(0) === '*' };
  }
  function parseCron(expr) {
    var s = devCap(expr, 'تعبير Cron', 200).trim().replace(/\s+/g, ' ');
    var parts = s.split(' ');
    if (parts.length !== 5) {
      err('تعبير Cron لازم يكون 5 خانات بالترتيب: دقيقة ساعة يوم-الشهر شهر يوم-الأسبوع — مثال: 0 9 * * 1-5');
    }
    return {
      expression: s,
      minute: parseCronField(parts[0], 0, 59, null, 'الدقيقة', false),
      hour: parseCronField(parts[1], 0, 23, null, 'الساعة', false),
      dom: parseCronField(parts[2], 1, 31, null, 'يوم الشهر', false),
      month: parseCronField(parts[3], 1, 12, CRON_MONTHS, 'الشهر', false),
      dow: parseCronField(parts[4], 0, 6, CRON_DOWS, 'يوم الأسبوع', true)
    };
  }
  function cronValueLabel(kind, v) {
    if (kind === 'month') return CRON_MONTH_NAMES_AR[v];
    if (kind === 'dow') return CRON_DOW_NAMES_AR[v];
    return String(v);
  }
  function cronDescribeField(field, kind) {
    var every = {
      minute: 'كل دقيقة', hour: 'كل ساعة', dom: 'كل يوم من الشهر',
      month: 'كل شهر', dow: 'كل يوم من الأسبوع'
    };
    var stepUnit = { minute: 'دقائق', hour: 'ساعات', dom: 'أيام', month: 'شهور', dow: 'أيام' };
    var listLabel = {
      minute: 'في الدقائق', hour: 'في الساعات', dom: 'في أيام الشهر',
      month: 'في شهور', dow: 'في أيام'
    };
    if (field.text === '*') return every[kind];
    var stepMatch = /^\*\/(\d+)$/.exec(field.text);
    if (stepMatch) return 'كل ' + stepMatch[1] + ' ' + stepUnit[kind];
    var vals = field.values;
    if (vals.length === 1) {
      if (kind === 'minute') return 'عند الدقيقة ' + vals[0];
      if (kind === 'hour') return 'عند الساعة ' + vals[0];
      if (kind === 'dom') return 'يوم ' + vals[0] + ' من الشهر';
      if (kind === 'month') return 'في شهر ' + cronValueLabel(kind, vals[0]);
      return 'يوم ' + cronValueLabel(kind, vals[0]);
    }
    if (field.text.indexOf(',') < 0 && field.text.indexOf('/') < 0 && field.text.indexOf('-') >= 0) {
      return 'من ' + cronValueLabel(kind, vals[0]) + ' إلى ' + cronValueLabel(kind, vals[vals.length - 1]);
    }
    return listLabel[kind] + ': ' + vals.map(function (v) { return cronValueLabel(kind, v); }).join('، ');
  }
  function cronDayMatches(cron, date) {
    if (cron.month.values.indexOf(date.getMonth() + 1) < 0) return false;
    var domMatch = cron.dom.values.indexOf(date.getDate()) >= 0;
    var dowMatch = cron.dow.values.indexOf(date.getDay()) >= 0;
    /* Vixie cron: if either day field starts with *, both must match;
       if both are restricted, either one matching is enough. */
    if (cron.dom.isStar || cron.dow.isStar) return domMatch && dowMatch;
    return domMatch || dowMatch;
  }
  function cronNextRuns(cron, now, count) {
    var out = [];
    for (var offset = 0; offset <= 366 * 9 && out.length < count; offset++) {
      var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      if (!cronDayMatches(cron, day)) continue;
      for (var h = 0; h < cron.hour.values.length && out.length < count; h++) {
        for (var m = 0; m < cron.minute.values.length && out.length < count; m++) {
          var candidate = new Date(day.getFullYear(), day.getMonth(), day.getDate(),
            cron.hour.values[h], cron.minute.values[m], 0, 0);
          if (candidate.getTime() > now.getTime()) out.push(candidate);
        }
      }
    }
    if (out.length < count) {
      err('مش لاقي مواعيد تشغيل جاية للتعبير ده — راجع تركيبة اليوم والشهر (زي 31 فبراير اللي مش موجود).');
    }
    return out;
  }
  function cronFormatDate(d) {
    return CRON_DOW_NAMES_AR[d.getDay()] + ' ' + d.getDate() + ' ' +
      CRON_MONTH_NAMES_AR[d.getMonth() + 1] + ' ' + d.getFullYear() +
      ' — الساعة ' + devPad2(d.getHours()) + ':' + devPad2(d.getMinutes());
  }
  function cronExplain(expr, now) {
    var cron = parseCron(expr);
    var base = now instanceof Date && isFinite(now.getTime()) ? now : new Date();
    var lines = [
      'الدقيقة: ' + cronDescribeField(cron.minute, 'minute'),
      'الساعة: ' + cronDescribeField(cron.hour, 'hour'),
      'يوم الشهر: ' + cronDescribeField(cron.dom, 'dom'),
      'الشهر: ' + cronDescribeField(cron.month, 'month'),
      'يوم الأسبوع: ' + cronDescribeField(cron.dow, 'dow')
    ];
    if (!cron.dom.isStar && !cron.dow.isStar) {
      lines.push('ملحوظة: يوم الشهر ويوم الأسبوع الاتنين مقيّدين، فالتشغيل بيحصل لو أي واحد فيهم اتحقق (قاعدة Cron المعروفة).');
    }
    return { expression: cron.expression, description: lines.join('\n'), fields: cron, next: cronNextRuns(cron, base, 5) };
  }

  /* ---- SQL (basic formatting only) ---- */
  function sqlFormat(text) {
    var s = devCap(text, 'استعلام SQL', 100000);
    var protectedParts = [];
    function protect(segment) {
      protectedParts.push(segment);
      return '\u0001' + (protectedParts.length - 1) + '\u0002';
    }
    var out = '', i = 0, ch, end;
    while (i < s.length) {
      ch = s[i];
      if (ch === '-' && s[i + 1] === '-' && (i + 2 >= s.length || /\s/.test(s[i + 2]))) {
        end = s.indexOf('\n', i);
        if (end < 0) end = s.length;
        out += protect(s.slice(i, end));
        i = end;
      } else if (ch === '/' && s[i + 1] === '*') {
        end = s.indexOf('*/', i + 2);
        if (end < 0) err('تعليق SQL /* مش مقفول — راجع الاستعلام.');
        out += protect(s.slice(i, end + 2));
        i = end + 2;
      } else if (ch === "'" || ch === '"' || ch === '`') {
        var j = i + 1, closed = false;
        while (j < s.length) {
          if (s[j] === '\\' && ch === "'") { j += 2; continue; }
          if (s[j] === ch) {
            if (s[j + 1] === ch) { j += 2; continue; }
            closed = true; j++; break;
          }
          j++;
        }
        if (!closed) err('فيه نص أو اسم مقتبس مش مقفول في SQL — راجع علامات التنصيص.');
        out += protect(s.slice(i, j));
        i = j;
      } else { out += ch; i++; }
    }
    var t = out.replace(/\s+/g, ' ').trim();
    if (!t) err('اكتب استعلام SQL الأول.');
    var keywords = 'SELECT|DISTINCT|FROM|WHERE|AND|OR|NOT|IN|IS|NULL|LIKE|BETWEEN|EXISTS|CASE|WHEN|THEN|ELSE|END|AS|ON|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|CROSS|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|UNION|ALL|INTERSECT|EXCEPT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|PRIMARY|KEY|FOREIGN|REFERENCES|ALTER|DROP|ADD|COLUMN|INDEX|VIEW|RETURNING|ASC|DESC|COUNT|SUM|AVG|MIN|MAX';
    t = t.replace(new RegExp('\\b(' + keywords + ')\\b', 'gi'), function (m) { return m.toUpperCase(); });
    t = t.replace(/\s*(>=|<=|<>|!=|=|>|<)\s*/g, ' $1 ');
    t = t.replace(/\s+\b(LEFT(?: OUTER)? JOIN|RIGHT(?: OUTER)? JOIN|FULL(?: OUTER)? JOIN|INNER JOIN|CROSS JOIN|JOIN|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|VALUES|SET|UNION(?: ALL)?|INTERSECT|EXCEPT|RETURNING)\b/g, '\n$1');
    t = t.replace(/\s+\b(AND|OR)\b/g, '\n  $1');
    t = t.replace(/\(\s*SELECT\b/g, '(\n  SELECT');
    t = t.replace(/,\s*/g, ',\n  ');
    t = t.replace(/\s*;\s*/g, ';\n');
    t = t.split('\n').map(function (line) { return line.replace(/\s+$/, ''); }).join('\n')
      .replace(/\n{3,}/g, '\n\n').trim();
    return t.replace(/\u0001(\d+)\u0002/g, function (m, idx) { return protectedParts[Number(idx)]; });
  }

  /* ---- XML ---- */
  function xmlFormat(text, indent) {
    var s = devCap(text, 'كود XML', 200000).trim();
    var indentStr;
    if (indent === 'tab') indentStr = '\t';
    else {
      var n = Number(indent == null || indent === '' ? 2 : indent);
      if (!isFinite(n) || n < 1 || n > 8) n = 2;
      indentStr = new Array(Math.floor(n) + 1).join(' ');
    }
    var tokenRe = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^>\[]|\[[\s\S]*?\])*>|<![^>]*>|<\/\s*([A-Za-z_][\w:.-]*)\s*>|<([A-Za-z_][\w:.-]*)((?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*?)?)(\/?)>|[^<]+|</g;
    var tokens = [], m, pos = 0;
    while ((m = tokenRe.exec(s)) !== null) {
      if (m.index > pos && s.slice(pos, m.index).trim()) err('فيه محتوى غير مفهوم في XML حوالين الموضع ' + pos + '.');
      pos = m.index + m[0].length;
      var raw = m[0];
      if (raw === '<') err('فيه علامة < مش مكتملة في XML — راجع الوسوم.');
      if (m[1]) tokens.push({ type: 'close', name: m[1], raw: '</' + m[1] + '>' });
      else if (m[2]) {
        var attrs = (m[3] || '').trim().replace(/\s+/g, ' ');
        var selfClosing = m[4] === '/';
        tokens.push({
          type: selfClosing ? 'self' : 'open', name: m[2],
          raw: '<' + m[2] + (attrs ? ' ' + attrs : '') + (selfClosing ? '/>' : '>')
        });
      } else if (raw.indexOf('<!--') === 0 || raw.indexOf('<![CDATA[') === 0 ||
                 raw.indexOf('<?') === 0 || raw.indexOf('<!') === 0) {
        tokens.push({ type: 'misc', raw: raw.trim() });
      } else {
        var value = raw.replace(/\s+/g, ' ').trim();
        if (value) tokens.push({ type: 'text', raw: value });
      }
    }
    if (!tokens.some(function (tok) { return tok.type === 'open' || tok.type === 'self' || tok.type === 'close'; })) {
      err('مفيش عناصر XML في المدخل — الصق كود XML فيه وسوم.');
    }
    var lines = [], stack = [], depth = 0;
    function pad(d) { var p = ''; for (var k = 0; k < d; k++) p += indentStr; return p; }
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (tok.type === 'close') {
        if (!stack.length) err('وسم الإغلاق </' + tok.name + '> مالوش وسم فتح قبله.');
        var expected = stack.pop();
        if (expected !== tok.name) {
          err('وسم الإغلاق </' + tok.name + '> مش مطابق لوسم الفتح <' + expected + '>.');
        }
        depth--;
        lines.push(pad(depth) + tok.raw);
      } else if (tok.type === 'open') {
        var next = tokens[i + 1], after = tokens[i + 2];
        if (next && next.type === 'close' && next.name === tok.name) {
          lines.push(pad(depth) + tok.raw + next.raw);
          i++;
        } else if (next && next.type === 'text' && after && after.type === 'close' && after.name === tok.name) {
          lines.push(pad(depth) + tok.raw + next.raw + after.raw);
          i += 2;
        } else {
          lines.push(pad(depth) + tok.raw);
          stack.push(tok.name);
          depth++;
        }
      } else {
        lines.push(pad(depth) + tok.raw);
      }
    }
    if (stack.length) {
      err('فيه وسوم مفتوحة ومش مقفولة: ' + stack.map(function (name) { return '<' + name + '>'; }).join('، '));
    }
    return lines.join('\n');
  }

  /* ---- JSON path ---- */
  function jsonPathQuery(text, path) {
    var data = jsonParseFriendly(devCap(text, 'JSON', 200000));
    var p = String(path == null ? '' : path).trim();
    if (p === '' || p === '$') return { value: data, path: '$', segments: [] };
    if (p.charAt(0) === '$') p = p.slice(1);
    var segments = [], i = 0, first = true;
    function readName() {
      var match = /^[A-Za-z_$][\w$-]*|^\d+/.exec(p.slice(i));
      if (!match) err('مسار JSON غير صالح حوالين الموضع ' + (i + 1) + ' — مثال صالح: user.address.city أو items[0].name');
      segments.push(match[0]);
      i += match[0].length;
    }
    while (i < p.length) {
      var ch = p[i];
      if (ch === '.') {
        i++;
        if (i >= p.length) err('مسار JSON بينتهي بنقطة — كمّل اسم المفتاح بعد النقطة.');
        readName();
      } else if (ch === '[') {
        var close = p.indexOf(']', i);
        if (close < 0) err('مسار JSON فيه قوس [ مش مقفول.');
        var inside = p.slice(i + 1, close).trim();
        if (/^\d+$/.test(inside)) segments.push(Number(inside));
        else if (/^"([^"\\]|\\.)*"$/.test(inside)) {
          try { segments.push(JSON.parse(inside)); }
          catch (e) { err('المفتاح المقتبس في مسار JSON غير صالح: ' + inside); }
        } else if (/^'([^'\\]|\\.)*'$/.test(inside)) {
          segments.push(inside.slice(1, -1).replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
        } else err('اللي جوه القوسين في مسار JSON لازم يكون رقم فهرس أو مفتاح مقتبس: [' + inside + ']');
        i = close + 1;
      } else if (first) readName();
      else err('مسار JSON غير صالح حوالين الموضع ' + (i + 1) + ' — استخدم النقطة أو القوسين بين الأجزاء.');
      first = false;
    }
    var current = data;
    for (var k = 0; k < segments.length; k++) {
      var seg = segments[k];
      if (current == null || typeof current !== 'object') {
        err('المسار مش موجود: القيمة قبل «' + seg + '» مش كائن ولا مصفوفة، فمفيش حاجة أكمل جواها.');
      }
      if (Array.isArray(current)) {
        var idx = typeof seg === 'number' ? seg : (/^\d+$/.test(String(seg)) ? Number(seg) : null);
        if (idx == null) err('المسار مش موجود: «' + seg + '» مش فهرس رقمي، والقيمة الحالية مصفوفة طولها ' + current.length + '.');
        if (idx >= current.length) err('المسار مش موجود: الفهرس ' + idx + ' برّه المصفوفة (طولها ' + current.length + ').');
        current = current[idx];
      } else if (Object.prototype.hasOwnProperty.call(current, String(seg))) {
        current = current[String(seg)];
      } else {
        var keys = Object.keys(current).slice(0, 10);
        err('المسار مش موجود: مفيش مفتاح «' + seg + '»' +
          (keys.length ? ' — المفاتيح المتاحة هنا: ' + keys.join('، ') : ' — الكائن فاضي.'));
      }
    }
    return { value: current, path: String(path).trim(), segments: segments };
  }

  /* ---- hash (Web Crypto, returns a Promise) ---- */
  function hashText(text, algo) {
    try {
      var s = devCap(text, 'النص', 200000);
      var a = String(algo || 'SHA-256').toUpperCase().replace(/_/g, '-');
      if (a === 'SHA256') a = 'SHA-256';
      if (a === 'SHA384') a = 'SHA-384';
      if (a === 'SHA512') a = 'SHA-512';
      if (['SHA-256', 'SHA-384', 'SHA-512'].indexOf(a) < 0) {
        err('اختر خوارزمية هاش من: SHA-256 أو SHA-384 أو SHA-512.');
      }
      var subtle = typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null;
      if (!subtle) err('المتصفح مش موفّر Web Crypto هنا — جرّب الأداة من رابط HTTPS على متصفح حديث.');
      return subtle.digest(a, new TextEncoder().encode(s)).then(function (buffer) {
        var bytes = new Uint8Array(buffer), hex = '';
        for (var i = 0; i < bytes.length; i++) {
          var byteHex = bytes[i].toString(16);
          hex += byteHex.length === 1 ? '0' + byteHex : byteHex;
        }
        return hex;
      });
    } catch (e) {
      return Promise.reject(e);
    }
  }

  /* ---- IP subnet ---- */
  function ipToInt(octets) {
    return (((octets[0] * 256 + octets[1]) * 256 + octets[2]) * 256 + octets[3]) >>> 0;
  }
  function intToIp(n) {
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }
  function parseIpv4(text, what) {
    var parts = String(text).split('.');
    if (parts.length !== 4 || parts.some(function (p) { return !/^\d{1,3}$/.test(p) || Number(p) > 255; })) {
      err(what + ' غير صالح — اكتبه بصيغة IPv4 زي 192.168.1.10 وكل جزء من 0 لـ255.');
    }
    return parts.map(function (p) { return Number(p); });
  }
  function ipSubnet(input) {
    var s = devCap(input, 'عنوان IP بصيغة CIDR', 100).trim();
    var ipPart, prefix = null;
    if (s.indexOf('/') >= 0) {
      var pieces = s.split('/');
      if (pieces.length !== 2) err('صيغة CIDR غير صالحة — مثال: 192.168.1.10/24');
      ipPart = pieces[0].trim();
      if (!/^\d{1,2}$/.test(pieces[1].trim())) err('رقم البادئة بعد / لازم يكون عدد صحيح من 0 لـ32.');
      prefix = Number(pieces[1].trim());
    } else if (/\s/.test(s)) {
      var spaced = s.split(/\s+/);
      if (spaced.length !== 2) err('اكتب العنوان بصيغة CIDR مثال 192.168.1.10/24، أو العنوان وقناع الشبكة مفصولين بمسافة.');
      ipPart = spaced[0];
      var maskOctets = parseIpv4(spaced[1], 'قناع الشبكة');
      var maskBits = ipToInt(maskOctets).toString(2);
      var padded = ('00000000000000000000000000000000' + maskBits).slice(-32);
      if (!/^1*0*$/.test(padded)) err('قناع الشبكة غير صالح — لازم يكون واحدات متصلة وبعدها أصفار.');
      prefix = padded.indexOf('0') < 0 ? 32 : padded.indexOf('0');
    } else {
      err('اكتب العنوان بصيغة CIDR فيها البادئة بعد شرطة مائلة — مثال: 192.168.1.10/24');
    }
    if (prefix < 0 || prefix > 32) err('رقم البادئة لازم يكون من 0 لـ32.');
    var octets = parseIpv4(ipPart, 'عنوان IP');
    var ip = ipToInt(octets);
    var mask = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
    var network = (ip & mask) >>> 0;
    var broadcast = (network | (~mask >>> 0)) >>> 0;
    var total = Math.pow(2, 32 - prefix);
    var firstHost, lastHost, usable;
    if (prefix === 32) { firstHost = ip; lastHost = ip; usable = 1; }
    else if (prefix === 31) { firstHost = network; lastHost = broadcast; usable = 2; }
    else { firstHost = (network + 1) >>> 0; lastHost = (broadcast - 1) >>> 0; usable = total - 2; }
    var kind = 'عام (Public)';
    if (octets[0] === 127) kind = 'محلي (Loopback)';
    else if (octets[0] === 10 || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
             (octets[0] === 192 && octets[1] === 168)) kind = 'خاص (Private)';
    else if (octets[0] === 169 && octets[1] === 254) kind = 'رابط محلي (Link-local)';
    else if (octets[0] >= 224 && octets[0] <= 239) kind = 'بث متعدد (Multicast)';
    else if (octets[0] >= 240) kind = 'محجوز (Reserved)';
    return {
      ip: intToIp(ip), prefix: prefix, cidr: intToIp(network) + '/' + prefix,
      network: intToIp(network), broadcast: intToIp(broadcast),
      mask: intToIp(mask), wildcard: intToIp((~mask) >>> 0),
      firstHost: intToIp(firstHost), lastHost: intToIp(lastHost),
      totalAddresses: total, usableHosts: usable, kind: kind
    };
  }

  /* ---- chmod ---- */
  function chmodSymbolicFromDigits(digits) {
    var special = digits[0], out = '';
    var specialChars = ['s', 's', 't'];
    var specialBits = [4, 2, 1];
    for (var c = 0; c < 3; c++) {
      var d = digits[c + 1];
      out += (d & 4) ? 'r' : '-';
      out += (d & 2) ? 'w' : '-';
      if (special & specialBits[c]) out += (d & 1) ? specialChars[c] : specialChars[c].toUpperCase();
      else out += (d & 1) ? 'x' : '-';
    }
    return out;
  }
  function chmodDescribeDigit(d) {
    var parts = [];
    if (d & 4) parts.push('قراءة');
    if (d & 2) parts.push('كتابة');
    if (d & 1) parts.push('تنفيذ');
    return parts.length ? parts.join(' + ') : 'من غير صلاحيات';
  }
  function chmodConvert(input, mode) {
    var s = devCap(input, 'صلاحيات chmod', 50).trim();
    var m = mode || (/^[0-7]{3,4}$/.test(s) ? 'octal' : 'symbolic');
    var digits;
    if (m === 'octal') {
      if (!/^[0-7]{3,4}$/.test(s)) {
        err('الصيغة الرقمية لازم تكون 3 أو 4 أرقام، وكل رقم من 0 لـ7 — مثال: 755 أو 4755.');
      }
      var padded = s.length === 3 ? '0' + s : s;
      digits = padded.split('').map(function (c) { return Number(c); });
    } else if (m === 'symbolic') {
      var sym = s;
      if (sym.length === 10 && '-dlbcps'.indexOf(sym.charAt(0)) >= 0) sym = sym.slice(1);
      if (sym.length !== 9) {
        err('الصيغة الرمزية لازم تكون 9 حروف زي rwxr-xr-x (وينفع حرف نوع الملف في الأول زي -rwxr-xr-x).');
      }
      digits = [0, 0, 0, 0];
      var specialBits = [4, 2, 1];
      for (var c = 0; c < 3; c++) {
        var r = sym[c * 3], w = sym[c * 3 + 1], x = sym[c * 3 + 2];
        if (r !== 'r' && r !== '-') err('الحرف رقم ' + (c * 3 + 1) + ' في الصلاحيات لازم يكون r أو -.');
        if (w !== 'w' && w !== '-') err('الحرف رقم ' + (c * 3 + 2) + ' في الصلاحيات لازم يكون w أو -.');
        var validX = c === 2 ? 'xtT-' : 'xsS-';
        if (validX.indexOf(x) < 0) {
          err('حرف التنفيذ رقم ' + (c * 3 + 3) + ' لازم يكون واحد من: ' + validX.split('').join(' '));
        }
        var d = (r === 'r' ? 4 : 0) + (w === 'w' ? 2 : 0) + ('xst'.indexOf(x) >= 0 ? 1 : 0);
        digits[c + 1] = d;
        if ('sStT'.indexOf(x) >= 0) digits[0] += specialBits[c];
      }
    } else err('اختر اتجاه التحويل: من رقمي لرمزي أو العكس.');
    return {
      octal: digits[0] ? digits.join('') : digits.slice(1).join(''),
      octal4: digits.join(''),
      symbolic: chmodSymbolicFromDigits(digits),
      digits: digits, special: digits[0],
      owner: digits[1], group: digits[2], others: digits[3]
    };
  }

  /* ---- HTTP status ---- */
  var HTTP_STATUS = {
    100: ['Continue', 'الخادم استلم بداية الطلب ومستني باقيه.'],
    101: ['Switching Protocols', 'الخادم وافق يبدّل البروتوكول زي الترقية لـWebSocket.'],
    200: ['OK', 'الطلب نجح والرد جاهز.'],
    201: ['Created', 'اتعمل مورد جديد بنجاح، زي إنشاء حساب أو منشور.'],
    202: ['Accepted', 'الطلب اتقبل بس لسه بيتنفذ في الخلفية.'],
    204: ['No Content', 'الطلب نجح ومفيش محتوى يرجع في الرد.'],
    206: ['Partial Content', 'رجع جزء من المحتوى بس، زي استكمال تحميل أو تشغيل فيديو.'],
    301: ['Moved Permanently', 'الصفحة اتنقلت نهائيًا لرابط جديد، ومحركات البحث بتحدّث فهرسها.'],
    302: ['Found', 'تحويل مؤقت لرابط تاني.'],
    303: ['See Other', 'حوّل لصفحة تانية بطلب GET، شائع بعد إرسال نموذج.'],
    304: ['Not Modified', 'المحتوى ما اتغيرش من آخر مرة، فاستخدم النسخة المخزنة في الكاش.'],
    307: ['Temporary Redirect', 'تحويل مؤقت مع الحفاظ على نفس طريقة الطلب وبياناته.'],
    308: ['Permanent Redirect', 'تحويل دائم مع الحفاظ على نفس طريقة الطلب وبياناته.'],
    400: ['Bad Request', 'الطلب نفسه غلط أو ناقص، والخادم مش قادر يفهمه.'],
    401: ['Unauthorized', 'لازم تسجيل دخول أو بيانات اعتماد صالحة الأول.'],
    403: ['Forbidden', 'الخادم فهم الطلب بس رافض ينفذه — مفيش صلاحية.'],
    404: ['Not Found', 'الصفحة أو المورد المطلوب مش موجود على الرابط ده.'],
    405: ['Method Not Allowed', 'طريقة الطلب (GET/POST…) مش مسموحة على الرابط ده.'],
    408: ['Request Timeout', 'الخادم استنى الطلب كتير والوقت خلص.'],
    409: ['Conflict', 'الطلب بيتعارض مع الحالة الحالية للمورد، زي تعديل نسخة قديمة.'],
    410: ['Gone', 'المورد كان موجود واتشال نهائيًا ومش هيرجع.'],
    413: ['Payload Too Large', 'حجم البيانات المرسلة أكبر من الحد المسموح.'],
    414: ['URI Too Long', 'الرابط نفسه أطول من الحد المسموح.'],
    415: ['Unsupported Media Type', 'نوع الملف أو البيانات المرسلة مش مدعوم.'],
    418: ["I'm a teapot", 'كود هزار تاريخي من مواصفة قديمة — الخادم بيقول إنه برّاد شاي.'],
    422: ['Unprocessable Content', 'البيانات مفهومة شكليًا بس فيها أخطاء تحقق، زي بريد غير صالح.'],
    429: ['Too Many Requests', 'طلبات كتير في وقت قصير — استنى شوية وجرّب تاني (Rate Limit).'],
    500: ['Internal Server Error', 'خطأ عام جوه الخادم نفسه، مش من طلبك.'],
    501: ['Not Implemented', 'الخادم مش منفذ الميزة أو الطريقة المطلوبة.'],
    502: ['Bad Gateway', 'خادم وسيط استلم رد غير صالح من خادم تاني وراه.'],
    503: ['Service Unavailable', 'الخدمة مش متاحة مؤقتًا، صيانة أو ضغط زايد.'],
    504: ['Gateway Timeout', 'خادم وسيط استنى رد الخادم اللي وراه والوقت خلص.'],
    511: ['Network Authentication Required', 'لازم تسجيل دخول على شبكة الواي فاي الأول (صفحة البوابة).']
  };
  function httpStatusInfo(input) {
    var s = devCap(input, 'كود HTTP', 50).trim();
    var match = /\b([1-5]\d\d)\b/.exec(s);
    if (!match) err('اكتب كود HTTP من 3 أرقام — مثال: 404');
    var code = Number(match[1]);
    var categories = {
      1: 'معلوماتي (1xx)', 2: 'نجاح (2xx)', 3: 'تحويل (3xx)',
      4: 'خطأ من العميل (4xx)', 5: 'خطأ من الخادم (5xx)'
    };
    var entry = HTTP_STATUS[code];
    return {
      code: code,
      name: entry ? entry[0] : 'غير معروف في الجدول المختصر',
      meaning: entry ? entry[1] : 'الكود ده مش من الأكواد الشائعة في جدولنا، بس تصنيفه العام معروف من أول رقم.',
      category: categories[Math.floor(code / 100)],
      known: !!entry
    };
  }

  /* ---- MIME types ---- */
  var MIME_TYPES = {
    html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript',
    mjs: 'text/javascript', json: 'application/json', xml: 'application/xml',
    txt: 'text/plain', csv: 'text/csv', md: 'text/markdown',
    pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
    gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', ico: 'image/x-icon',
    avif: 'image/avif', bmp: 'image/bmp', mp3: 'audio/mpeg', wav: 'audio/wav',
    ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
    zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
    tar: 'application/x-tar', gz: 'application/gzip',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
    wasm: 'application/wasm', yaml: 'application/yaml', yml: 'application/yaml',
    toml: 'application/toml', sql: 'application/sql', sh: 'application/x-sh',
    py: 'text/x-python', bin: 'application/octet-stream', exe: 'application/octet-stream'
  };
  function mimeLookup(query) {
    var s = devCap(query, 'الامتداد أو نوع MIME', 100).trim().toLowerCase();
    if (s.indexOf('/') >= 0) {
      var extensions = Object.keys(MIME_TYPES).filter(function (ext) { return MIME_TYPES[ext] === s; });
      if (!extensions.length) {
        err('نوع MIME «' + s + '» مش موجود في الجدول المختصر ده — تأكد من كتابته زي image/png.');
      }
      return { kind: 'mime', mime: s, extensions: extensions };
    }
    var ext = s.replace(/^\./, '');
    if (ext.indexOf('.') >= 0) ext = ext.split('.').pop();
    if (!/^[a-z0-9]+$/.test(ext)) err('اكتب امتداد ملف زي png أو .png، أو نوع MIME زي image/png.');
    var mime = MIME_TYPES[ext];
    if (!mime) err('الامتداد .' + ext + ' مش موجود في الجدول المختصر ده.');
    return {
      kind: 'extension', extension: ext, mime: mime,
      extensions: Object.keys(MIME_TYPES).filter(function (e) { return MIME_TYPES[e] === mime; })
    };
  }

  /* ---- User-Agent ---- */
  function userAgentParse(ua) {
    var s = devCap(ua, 'نص User-Agent', 2000).trim();
    var browser = 'غير معروف', browserVersion = '', match;
    function versionOf(re) { var mm = re.exec(s); return mm ? mm[1] : null; }
    if ((match = versionOf(/\bEdg(?:e|A|iOS)?\/([\d.]+)/))) { browser = 'Microsoft Edge'; browserVersion = match; }
    else if ((match = versionOf(/\bOPR\/([\d.]+)/)) || (match = versionOf(/\bOpera[\/ ]([\d.]+)/))) { browser = 'Opera'; browserVersion = match; }
    else if ((match = versionOf(/\bSamsungBrowser\/([\d.]+)/))) { browser = 'Samsung Internet'; browserVersion = match; }
    else if ((match = versionOf(/\bVivaldi\/([\d.]+)/))) { browser = 'Vivaldi'; browserVersion = match; }
    else if ((match = versionOf(/\bYaBrowser\/([\d.]+)/))) { browser = 'Yandex Browser'; browserVersion = match; }
    else if ((match = versionOf(/\bCriOS\/([\d.]+)/))) { browser = 'Google Chrome (iOS)'; browserVersion = match; }
    else if ((match = versionOf(/\bFxiOS\/([\d.]+)/))) { browser = 'Mozilla Firefox (iOS)'; browserVersion = match; }
    else if ((match = versionOf(/\bChrome\/([\d.]+)/)) || (match = versionOf(/\bChromium\/([\d.]+)/))) { browser = 'Google Chrome'; browserVersion = match; }
    else if ((match = versionOf(/\bFirefox\/([\d.]+)/))) { browser = 'Mozilla Firefox'; browserVersion = match; }
    else if ((match = versionOf(/\bMSIE ([\d.]+)/)) || (/\bTrident\//.test(s) && (match = versionOf(/\brv:([\d.]+)/)))) {
      browser = 'Internet Explorer'; browserVersion = match;
    } else if ((match = versionOf(/\bVersion\/([\d.]+)[^)]*Safari\//)) || (match = versionOf(/\bVersion\/([\d.]+)/)) && /\bSafari\//.test(s)) {
      browser = 'Apple Safari'; browserVersion = match;
    } else if (/\bSafari\//.test(s)) browser = 'Apple Safari';

    var os = 'غير معروف', osVersion = '';
    if ((match = versionOf(/\bWindows Phone(?: OS)? ([\d.]+)/))) { os = 'Windows Phone'; osVersion = match; }
    else if ((match = versionOf(/\bWindows NT ([\d.]+)/))) {
      var winNames = { '10.0': 'Windows 10 أو 11', '6.3': 'Windows 8.1', '6.2': 'Windows 8', '6.1': 'Windows 7', '6.0': 'Windows Vista', '5.1': 'Windows XP' };
      os = winNames[match] || 'Windows';
      osVersion = 'NT ' + match;
    } else if ((match = versionOf(/\bAndroid[ /]([\d.]+)/)) || /\bAndroid\b/.test(s)) {
      os = 'Android'; osVersion = match || '';
    } else if (/\b(iPhone|iPad|iPod)\b/.test(s)) {
      os = /\biPad\b/.test(s) ? 'iPadOS / iOS' : 'iOS';
      match = versionOf(/\bOS ([\d_]+) like Mac OS X/);
      osVersion = match ? match.replace(/_/g, '.') : '';
    } else if ((match = versionOf(/\bMac OS X ([\d_]+)/))) { os = 'macOS'; osVersion = match.replace(/_/g, '.'); }
    else if (/\bCrOS\b/.test(s)) os = 'ChromeOS';
    else if (/\bUbuntu\b/.test(s)) os = 'Ubuntu Linux';
    else if (/\bLinux\b/.test(s)) os = 'Linux';

    var isBot = /\b(bot|crawler|spider|slurp|headlesschrome)\b/i.test(s);
    var isTablet = /\biPad\b/.test(s) || /\bTablet\b/i.test(s) ||
      (/\bAndroid\b/.test(s) && !/\bMobile\b/.test(s));
    var isMobile = !isTablet && (/\biPhone\b|\biPod\b/.test(s) || /\bMobile\b/.test(s) ||
      /\bWindows Phone\b/.test(s) || /\bAndroid\b.*\bMobile\b/.test(s));
    var device = isBot ? 'بوت / زاحف' : isTablet ? 'تابلت' : isMobile ? 'موبايل' : 'كمبيوتر';

    var engine = 'غير معروف';
    if (/\bTrident\//.test(s)) engine = 'Trident';
    else if (/Firefox|FxiOS/.test(browser)) engine = 'Gecko';
    else if (/Chrome|Edge|Opera|Vivaldi|Samsung|Yandex/.test(browser)) engine = 'Blink';
    else if ((match = versionOf(/\bAppleWebKit\/([\d.]+)/))) engine = 'AppleWebKit ' + match;
    else if (/\bGecko\//.test(s)) engine = 'Gecko';

    return {
      browser: browser, browserVersion: browserVersion,
      os: os, osVersion: osVersion, device: device,
      isMobile: isMobile, isTablet: isTablet, isBot: isBot,
      engine: engine, raw: s
    };
  }

  /* ---- query string ---- */
  function queryStringParse(input) {
    var s = devCap(input, 'الرابط أو Query String', 10000).trim();
    var q = s;
    var hashIndex = q.indexOf('#');
    if (hashIndex >= 0) q = q.slice(0, hashIndex);
    var qIndex = q.indexOf('?');
    if (qIndex >= 0) q = q.slice(qIndex + 1);
    else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(q) || /^[^=&?]+\.[^=&?]+\//.test(q)) {
      err('الرابط ده مفيهوش Query String — مفيش علامة ؟ وباراميترز بعدها.');
    }
    if (!q.trim()) err('مفيش باراميترز — اكتب رابط فيه ؟ أو Query String زي page=2&sort=price.');
    var invalidEncoding = 0;
    function decodePart(part) {
      try { return decodeURIComponent(String(part).replace(/\+/g, ' ')); }
      catch (e) { invalidEncoding++; return String(part); }
    }
    var params = [], grouped = Object.create(null);
    q.split('&').forEach(function (pair) {
      if (pair === '') return;
      var eq = pair.indexOf('=');
      var rawKey = eq >= 0 ? pair.slice(0, eq) : pair;
      var rawValue = eq >= 0 ? pair.slice(eq + 1) : '';
      var key = decodePart(rawKey);
      if (!key) err('فيه باراميتر من غير اسم قبل علامة =.');
      var value = decodePart(rawValue);
      params.push({ key: key, value: value });
      if (Object.prototype.hasOwnProperty.call(grouped, key)) {
        if (Array.isArray(grouped[key])) grouped[key].push(value);
        else grouped[key] = [grouped[key], value];
      } else grouped[key] = value;
    });
    if (!params.length) err('مفيش باراميترز صالحة في المدخل ده.');
    return { params: params, count: params.length, grouped: grouped, invalidEncoding: invalidEncoding };
  }

  /* ---- CSV -> Markdown table ---- */
  function markdownTable(csv) {
    var rows = parseCsv(devCap(csv, 'CSV', 200000));
    if (!rows.length) err('اكتب CSV فيه سطر عناوين على الأقل.');
    if (rows.length > 5000) err('الجدول كبير زيادة — الحد الأقصى 5,000 سطر للأداة دي.');
    var width = 0;
    rows.forEach(function (row) { if (row.length > width) width = row.length; });
    if (!width) err('اكتب CSV فيه أعمدة وعناوين.');
    function cell(value) {
      return String(value == null ? '' : value).trim()
        .replace(/\r\n|\r|\n/g, '<br>').replace(/\|/g, '\\|');
    }
    function renderRow(row) {
      var cells = [];
      for (var i = 0; i < width; i++) cells.push(cell(row[i]));
      return '| ' + cells.join(' | ') + ' |';
    }
    var separator = [];
    for (var i = 0; i < width; i++) separator.push('---');
    var lines = [renderRow(rows[0]), '| ' + separator.join(' | ') + ' |'];
    rows.slice(1).forEach(function (row) { lines.push(renderRow(row)); });
    return lines.join('\n');
  }

  /* ---- HTML -> text (regex only, never rendered) ---- */
  var HTML_EXTRA_ENTITIES = {
    copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–',
    laquo: '«', raquo: '»', bull: '•', middot: '·', deg: '°', plusmn: '±',
    times: '×', divide: '÷', frac12: '½', sup2: '²', sup3: '³',
    lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', sbquo: '‚', bdquo: '„',
    euro: '€', pound: '£', yen: '¥', cent: '¢', curren: '¤',
    Tab: '\t', NewLine: '\n'
  };
  function htmlToText(html) {
    var s = devCap(html, 'كود HTML', 200000);
    s = s.replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ')
      .replace(/<script\b[^>]*>[\s\S]*$/i, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*$/i, ' ')
      .replace(/<head\b[^>]*>[\s\S]*?<\/head\s*>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<hr\s*\/?>/gi, '\n---\n')
      .replace(/<li\b[^>]*>/gi, '\n- ')
      .replace(/<\/li\s*>/gi, '\n')
      .replace(/<\/(?:td|th)\s*>/gi, '\t')
      .replace(/<\/tr\s*>/gi, '\n')
      .replace(/<\/?(?:p|div|h[1-6]|section|article|header|footer|main|blockquote|table|ul|ol|pre|figure|figcaption)\b[^>]*>/gi, '\n\n')
      .replace(/<\/?[A-Za-z][^>]*>/g, '')
      .replace(/<![^>]*>/g, '')
      .replace(/<\?[\s\S]*?\?>/g, '');
    s = s.replace(/&([A-Za-z]+);/g, function (m, name) {
      return Object.prototype.hasOwnProperty.call(HTML_EXTRA_ENTITIES, name) ? HTML_EXTRA_ENTITIES[name] : m;
    });
    if (s.trim()) s = htmlEntitiesDecode(s);
    s = s.replace(/\u00A0/g, ' ');
    var lines = s.split('\n').map(function (line) {
      return line.replace(/[ ]+/g, ' ').replace(/^\s+|\s+$/g, '');
    });
    var out = [], blankRun = 0;
    lines.forEach(function (line) {
      if (!line) { blankRun++; if (blankRun === 1 && out.length) out.push(''); }
      else { blankRun = 0; out.push(line); }
    });
    var result = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!result) err('ملقيتش نص ظاهر في كود HTML ده — ممكن يكون كله وسوم أو سكربتات.');
    return result;
  }

  /* ---- CSS minify / beautify ---- */
  function cssProtect(s, store, keepAllComments) {
    var out = '', i = 0;
    function protect(segment) {
      store.push(segment);
      return '\u0001' + (store.length - 1) + '\u0002';
    }
    while (i < s.length) {
      var ch = s[i];
      if (ch === '/' && s[i + 1] === '*') {
        var commentEnd = s.indexOf('*/', i + 2);
        if (commentEnd < 0) err('تعليق CSS /* مش مقفول — راجع الكود.');
        var comment = s.slice(i, commentEnd + 2);
        out += (keepAllComments || comment.indexOf('/*!') === 0) ? protect(comment) : ' ';
        i = commentEnd + 2;
      } else if (ch === '"' || ch === "'") {
        var j = i + 1, closed = false;
        while (j < s.length) {
          if (s[j] === '\\') { j += 2; continue; }
          if (s[j] === ch) { closed = true; j++; break; }
          if (s[j] === '\n') break;
          j++;
        }
        if (!closed) err('فيه نص مقتبس في CSS مش مقفول — راجع علامات التنصيص.');
        out += protect(s.slice(i, j));
        i = j;
      } else if ((ch === 'u' || ch === 'U') && /^url\s*\(/i.test(s.slice(i, i + 8)) &&
                 (i === 0 || !/[\w-]/.test(s[i - 1]))) {
        var k = s.indexOf('(', i) + 1, depth = 1, quote = '';
        while (k < s.length && depth > 0) {
          var c = s[k];
          if (quote) {
            if (c === '\\') k++;
            else if (c === quote) quote = '';
          } else if (c === '"' || c === "'") quote = c;
          else if (c === '\\') k++;
          else if (c === '(') depth++;
          else if (c === ')') depth--;
          k++;
        }
        if (depth > 0) err('فيه url( في CSS مش مقفولة — راجع الأقواس.');
        out += protect(s.slice(i, k));
        i = k;
      } else { out += ch; i++; }
    }
    return out;
  }
  function cssFormat(text, mode) {
    var s = devCap(text, 'كود CSS', 200000).replace(/[\u0001\u0002]/g, '');
    var m = mode || 'minify';
    if (m !== 'minify' && m !== 'beautify') err('اختر العملية: تصغير CSS أو تنسيقه.');
    var store = [];
    var t = cssProtect(s, store, m === 'beautify');
    var result;
    if (m === 'minify') {
      result = t.replace(/\s+/g, ' ')
        .replace(/\s*([{};,>~])\s*/g, '$1')
        .replace(/:\s+/g, ':')
        .replace(/\(\s+/g, '(')
        .replace(/\s+\)/g, ')')
        .replace(/\s+!important/g, '!important')
        .replace(/;}/g, '}')
        .trim();
    } else {
      t = t.replace(/\s+/g, ' ').trim()
        .replace(/\s*{\s*/g, ' {\n')
        .replace(/;\s*/g, ';\n')
        .replace(/\s*}\s*/g, '\n}\n');
      var depth = 0, lines = [];
      t.split('\n').forEach(function (rawLine) {
        var line = rawLine.trim();
        if (!line) return;
        if (line.charAt(0) === '}') depth = Math.max(0, depth - 1);
        var formatted = line;
        if (depth > 0 && line.charAt(line.length - 1) !== '{' && line.charAt(0) !== '@' &&
            line.indexOf(':') > 0 && line.indexOf('::') < 0) {
          formatted = line.replace(/^([^:]+):\s*/, '$1: ');
        }
        var pad = '';
        for (var p = 0; p < depth; p++) pad += '  ';
        lines.push(pad + formatted);
        if (line.charAt(line.length - 1) === '{') depth++;
      });
      result = lines.join('\n');
    }
    if (!result) err('اكتب كود CSS الأول.');
    return result.replace(/\u0001(\d+)\u0002/g, function (match, idx) { return store[Number(idx)]; });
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
  /* ---- design: contrast / radius / flex / mashrabiya / placeholder ---- */
  function relativeLuminance(c) {
    function channel(v) {
      var s = Math.max(0, Math.min(255, v)) / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
  }
  function contrastRatio(fg, bg) {
    var l1 = relativeLuminance(parseColor(fg));
    var l2 = relativeLuminance(parseColor(bg));
    var ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    return {
      ratio: Math.round(ratio * 100) / 100,
      aaNormal: ratio >= 4.5,
      aaLarge: ratio >= 3,
      aaaNormal: ratio >= 7,
      aaaLarge: ratio >= 4.5
    };
  }
  function clampPx(v, what, max) {
    return Math.max(0, Math.min(max, Math.round(num(v, what))));
  }
  function radiusCss(uniform, radius, tl, tr, br, bl) {
    if (uniform) return 'border-radius: ' + clampPx(radius, 'الانحناء', 200) + 'px;';
    return 'border-radius: ' + clampPx(tl, 'الزاوية العلوية اليسرى', 200) + 'px ' +
      clampPx(tr, 'الزاوية العلوية اليمنى', 200) + 'px ' +
      clampPx(br, 'الزاوية السفلية اليمنى', 200) + 'px ' +
      clampPx(bl, 'الزاوية السفلية اليسرى', 200) + 'px;';
  }
  function flexCss(direction, justify, align, wrap, gap) {
    var directions = ['row', 'row-reverse', 'column', 'column-reverse'];
    var justifies = ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'];
    var aligns = ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'];
    var wraps = ['nowrap', 'wrap', 'wrap-reverse'];
    if (directions.indexOf(direction) < 0) err('اختر اتجاه Flexbox صحيح.');
    if (justifies.indexOf(justify) < 0) err('اختر محاذاة أفقية (justify-content) صحيحة.');
    if (aligns.indexOf(align) < 0) err('اختر محاذاة رأسية (align-items) صحيحة.');
    if (wraps.indexOf(wrap) < 0) err('اختر طريقة الالتفاف (flex-wrap) صحيحة.');
    return [
      'display: flex;',
      'flex-direction: ' + direction + ';',
      'justify-content: ' + justify + ';',
      'align-items: ' + align + ';',
      'flex-wrap: ' + wrap + ';',
      'gap: ' + clampPx(gap, 'المسافة بين العناصر', 64) + 'px;'
    ].join('\n');
  }
  function mashrabiyaSvg(cell, bg, fg, accent, shape) {
    var c = Math.max(20, Math.min(120, Math.round(num(cell, 'حجم الخلية'))));
    var bgHex = rgbToHex(parseColor(bg));
    var fgHex = rgbToHex(parseColor(fg));
    var accentHex = rgbToHex(parseColor(accent));
    function n2(x) { return Math.round(x * 100) / 100; }
    var h = c / 2;
    var sw = Math.max(2, n2(c * 0.06));
    var inner = '';
    if (shape === 'squares') {
      var inset = n2(c * 0.09);
      var dInset = n2(c * 0.24);
      inner =
        '<rect x="' + inset + '" y="' + inset + '" width="' + n2(c - inset * 2) + '" height="' + n2(c - inset * 2) +
          '" fill="none" stroke="' + fgHex + '" stroke-width="' + sw + '"/>' +
        '<polygon points="' + h + ',' + dInset + ' ' + n2(c - dInset) + ',' + h + ' ' + h + ',' + n2(c - dInset) + ' ' + dInset + ',' + h +
          '" fill="' + accentHex + '"/>' +
        '<circle cx="' + h + '" cy="' + h + '" r="' + Math.max(2, n2(c * 0.08)) + '" fill="' + bgHex + '"/>';
    } else if (shape === 'diamonds') {
      var edge = Math.max(2, n2(c * 0.04));
      var iInset = n2(c * 0.27);
      inner =
        '<polygon points="' + h + ',' + edge + ' ' + n2(c - edge) + ',' + h + ' ' + h + ',' + n2(c - edge) + ' ' + edge + ',' + h +
          '" fill="none" stroke="' + fgHex + '" stroke-width="' + sw + '"/>' +
        '<polygon points="' + h + ',' + iInset + ' ' + n2(c - iInset) + ',' + h + ' ' + h + ',' + n2(c - iInset) + ' ' + iInset + ',' + h +
          '" fill="' + accentHex + '"/>' +
        '<circle cx="' + h + '" cy="' + h + '" r="' + Math.max(2, n2(c * 0.07)) + '" fill="' + fgHex + '"/>';
    } else if (shape === 'lattice') {
      var sq = n2(c * 0.16);
      inner =
        '<path d="M0 0L' + c + ' ' + c + 'M' + c + ' 0L0 ' + c + '" stroke="' + fgHex + '" stroke-width="' + sw + '"/>' +
        '<path d="M' + h + ' 0V' + c + 'M0 ' + h + 'H' + c + '" stroke="' + accentHex +
          '" stroke-width="' + Math.max(1.5, n2(c * 0.035)) + '"/>' +
        '<polygon points="' + h + ',' + n2(h - sq) + ' ' + n2(h + sq) + ',' + h + ' ' + h + ',' + n2(h + sq) + ' ' + n2(h - sq) + ',' + h +
          '" fill="' + accentHex + '"/>' +
        '<circle cx="0" cy="0" r="' + Math.max(2, n2(c * 0.09)) + '" fill="' + fgHex + '"/>' +
        '<circle cx="' + c + '" cy="0" r="' + Math.max(2, n2(c * 0.09)) + '" fill="' + fgHex + '"/>' +
        '<circle cx="0" cy="' + c + '" r="' + Math.max(2, n2(c * 0.09)) + '" fill="' + fgHex + '"/>' +
        '<circle cx="' + c + '" cy="' + c + '" r="' + Math.max(2, n2(c * 0.09)) + '" fill="' + fgHex + '"/>';
    } else {
      err('اختر شكل النمط: مربعات أو معيّنات أو شبكية.');
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">' +
      '<defs><pattern id="mashrabiya" width="' + c + '" height="' + c + '" patternUnits="userSpaceOnUse">' +
      '<rect width="' + c + '" height="' + c + '" fill="' + bgHex + '"/>' + inner +
      '</pattern></defs>' +
      '<rect width="480" height="480" fill="url(#mashrabiya)"/>' +
      '</svg>';
  }
  function placeholderDims(width, height) {
    var w = Math.round(num(width, 'العرض'));
    var h = Math.round(num(height, 'الارتفاع'));
    if (w < 1 || w > 4000 || h < 1 || h > 4000) {
      err('العرض والارتفاع لازم يكونوا بين 1 و4000 بكسل.');
    }
    return { width: w, height: h };
  }
  /* ---- business / social (new) ---- */
  function bizCapText(v, max, what, required) {
    var s = String(v == null ? '' : v).trim();
    if (required && !s) err('اكتب ' + what + ' الأول.');
    if (s.length > max) err(what + ' طويل زيادة — الحد الأقصى ' + fmt(max, 0) + ' حرف.');
    return s;
  }
  function bizNum(v, what) {
    if (v == null || String(v).trim() === '') err('اكتب رقم في خانة «' + what + '».');
    return num(v, what);
  }
  function bizOptNum(v, what, fallback) {
    if (v == null || String(v).trim() === '') return fallback;
    return num(v, what);
  }
  function bizRange(n, min, max, msg) {
    if (!isFinite(n) || n < min || n > max) err(msg);
    return n;
  }
  function bizEsc(s) {
    var t = String(s == null ? '' : s).trim();
    return t ? htmlEntitiesEncode(t) : '';
  }

  function invoiceGenerate(seller, buyer, itemsText, vatPercent, discountPercent) {
    var from = bizCapText(seller, 200, 'اسم البائع', true);
    var to = bizCapText(buyer, 200, 'اسم المشتري', true);
    var raw = String(itemsText == null ? '' : itemsText);
    if (!raw.trim()) err('اكتب بنود الفاتورة الأول — كل بند في سطر: الاسم, الكمية, السعر.');
    if (raw.length > 10000) err('بنود الفاتورة طويلة زيادة — الحد الأقصى 10,000 حرف.');
    var vat = bizRange(bizOptNum(vatPercent, 'نسبة الضريبة', 0), 0, 100, 'نسبة الضريبة لازم تكون بين 0 و100%.');
    var discount = bizRange(bizOptNum(discountPercent, 'نسبة الخصم', 0), 0, 100, 'نسبة الخصم لازم تكون بين 0 و100%.');
    var lines = raw.split('\n');
    if (lines.length > 100) err('عدد أسطر البنود كبير زيادة — الحد الأقصى 100 سطر.');
    var items = [], errors = [], subtotal = 0;
    lines.forEach(function (line, idx) {
      if (!line.trim()) return;
      var lineNo = idx + 1;
      var parts = line.split(/[,،]/);
      if (parts.length !== 3) {
        errors.push('السطر ' + lineNo + ': الصيغة لازم تكون «الاسم, الكمية, السعر» بالظبط.');
        return;
      }
      var name = parts[0].trim();
      if (!name || name.length > 200) {
        errors.push('السطر ' + lineNo + ': اسم البند فاضي أو أطول من 200 حرف.');
        return;
      }
      var qty, price;
      try {
        qty = bizNum(parts[1], 'الكمية');
        price = bizNum(parts[2], 'السعر');
      } catch (e) {
        errors.push('السطر ' + lineNo + ': الكمية والسعر لازم يكونوا أرقام، مثال: تصميم شعار, 1, 1500');
        return;
      }
      if (qty <= 0 || qty > 1000000) { errors.push('السطر ' + lineNo + ': الكمية لازم تكون أكبر من صفر ولحد 1,000,000.'); return; }
      if (price < 0 || price > 1000000000000) { errors.push('السطر ' + lineNo + ': السعر لازم يكون صفر أو أكتر.'); return; }
      var lineTotal = qty * price;
      subtotal += lineTotal;
      items.push({ name: name, qty: qty, price: price, total: lineTotal });
    });
    if (errors.length) err(errors.slice(0, 10).join('\n'));
    if (!items.length) err('اكتب بند واحد على الأقل: الاسم, الكمية, السعر.');
    var discountAmount = subtotal * discount / 100;
    var taxable = subtotal - discountAmount;
    var vatAmount = taxable * vat / 100;
    var total = taxable + vatAmount;
    var out = ['فاتورة', '========================', 'من: ' + from, 'إلى: ' + to, '------------------------'];
    items.forEach(function (it, i) {
      out.push((i + 1) + '. ' + it.name + ' — الكمية: ' + fmt(it.qty) + ' × السعر: ' + fmt(it.price) + ' = ' + fmt(it.total));
    });
    out.push('------------------------');
    out.push('المجموع الفرعي: ' + fmt(subtotal));
    out.push('الخصم (' + fmt(discount) + '%): -' + fmt(discountAmount));
    out.push('المبلغ قبل الضريبة: ' + fmt(taxable));
    out.push('ضريبة القيمة المضافة (' + fmt(vat) + '%): ' + fmt(vatAmount));
    out.push('========================');
    out.push('الإجمالي المستحق: ' + fmt(total));
    return {
      text: out.join('\n'), items: items, subtotal: subtotal,
      discountPercent: discount, discountAmount: discountAmount,
      taxable: taxable, vatPercent: vat, vatAmount: vatAmount, total: total
    };
  }

  function salaryCalc(amount, period, workDaysPerMonth, hoursPerDay) {
    var a = bizRange(bizNum(amount, 'المرتب'), 0.01, 1000000000000, 'المرتب لازم يكون أكبر من صفر.');
    if (period !== 'monthly' && period !== 'annual') err('اختر الفترة: شهري أو سنوي.');
    var days = bizRange(bizNum(workDaysPerMonth, 'أيام الشغل في الشهر'), 1, 31, 'أيام الشغل في الشهر لازم تكون بين 1 و31.');
    var hours = bizRange(bizNum(hoursPerDay, 'ساعات الشغل في اليوم'), 0.25, 24, 'ساعات الشغل في اليوم لازم تكون بين ربع ساعة و24 ساعة.');
    var monthly = period === 'annual' ? a / 12 : a;
    var annual = monthly * 12;
    var daily = monthly / days;
    return {
      annual: annual, monthly: monthly, weekly: annual / 52,
      daily: daily, hourly: daily / hours,
      workDaysPerMonth: days, hoursPerDay: hours, workDaysPerYear: days * 12
    };
  }

  function compoundSavings(principal, monthlyDeposit, annualRate, years) {
    var p = bizRange(bizNum(principal, 'المبلغ الابتدائي'), 0, 1000000000000, 'المبلغ الابتدائي لازم يكون صفر أو أكتر.');
    var dep = bizRange(bizNum(monthlyDeposit, 'الإيداع الشهري'), 0, 1000000000000, 'الإيداع الشهري لازم يكون صفر أو أكتر.');
    var rate = bizRange(bizNum(annualRate, 'العائد السنوي'), 0, 100, 'العائد السنوي لازم يكون بين 0 و100%.');
    var yrs = bizRange(bizNum(years, 'عدد السنين'), 0.01, 100, 'عدد السنين لازم يكون أكبر من صفر ولحد 100 سنة.');
    if (p === 0 && dep === 0) err('اكتب مبلغ ابتدائي أو إيداع شهري — الاتنين صفر مش هيدّوك حاجة.');
    var months = Math.round(yrs * 12);
    if (months < 1) err('المدة قصيرة زيادة — اكتب سنة على الأقل أو كسر سنة يعمل شهر كامل.');
    var r = rate / 100 / 12;
    var growth = Math.pow(1 + r, months);
    var finalAmount = p * growth + (r === 0 ? dep * months : dep * (growth - 1) / r);
    var deposits = p + dep * months;
    return {
      finalAmount: finalAmount, deposits: deposits,
      interest: finalAmount - deposits, months: months, rate: rate
    };
  }

  function breakEvenCalc(fixedCosts, pricePerUnit, variablePerUnit) {
    var fixed = bizRange(bizNum(fixedCosts, 'التكاليف الثابتة'), 0, 1000000000000, 'التكاليف الثابتة لازم تكون صفر أو أكتر.');
    var price = bizRange(bizNum(pricePerUnit, 'سعر بيع الوحدة'), 0.01, 1000000000000, 'سعر بيع الوحدة لازم يكون أكبر من صفر.');
    var variable = bizRange(bizNum(variablePerUnit, 'التكلفة المتغيرة للوحدة'), 0, 1000000000000, 'التكلفة المتغيرة للوحدة لازم تكون صفر أو أكتر.');
    if (price <= variable) err('سعر البيع لازم يكون أكبر من التكلفة المتغيرة للوحدة، وإلا كل وحدة هتخسّرك ومفيش نقطة تعادل.');
    var margin = price - variable;
    var unitsExact = fixed / margin;
    var units = Math.ceil(unitsExact);
    return {
      units: units, unitsExact: unitsExact, revenue: units * price,
      revenueExact: unitsExact * price, contributionMargin: margin,
      marginPercent: margin / price * 100
    };
  }

  function roiCalc(initial, finalAmount, years) {
    var start = bizRange(bizNum(initial, 'المبلغ الابتدائي'), 0.01, 1000000000000, 'المبلغ الابتدائي لازم يكون أكبر من صفر.');
    var end = bizRange(bizNum(finalAmount, 'المبلغ النهائي'), 0, 1000000000000, 'المبلغ النهائي لازم يكون صفر أو أكتر.');
    var yrs = bizRange(bizNum(years, 'عدد السنين'), 0.01, 100, 'عدد السنين لازم يكون أكبر من صفر ولحد 100 سنة.');
    var profit = end - start;
    return {
      profit: profit, roiPercent: profit / start * 100,
      annualizedPercent: (Math.pow(end / start, 1 / yrs) - 1) * 100, years: yrs
    };
  }

  function unitPriceCompare(priceA, qtyA, priceB, qtyB, unitLabel) {
    var pa = bizRange(bizNum(priceA, 'سعر المنتج الأول'), 0, 1000000000000, 'سعر المنتج الأول لازم يكون صفر أو أكتر.');
    var qa = bizRange(bizNum(qtyA, 'كمية المنتج الأول'), 0.0001, 1000000000, 'كمية المنتج الأول لازم تكون أكبر من صفر.');
    var pb = bizRange(bizNum(priceB, 'سعر المنتج الثاني'), 0, 1000000000000, 'سعر المنتج الثاني لازم يكون صفر أو أكتر.');
    var qb = bizRange(bizNum(qtyB, 'كمية المنتج الثاني'), 0.0001, 1000000000, 'كمية المنتج الثاني لازم تكون أكبر من صفر.');
    var unit = bizCapText(unitLabel, 30, 'اسم الوحدة', false) || 'وحدة';
    var perA = pa / qa, perB = pb / qb;
    var cheaper = perA === perB ? 'equal' : (perA < perB ? 'A' : 'B');
    var hi = Math.max(perA, perB), lo = Math.min(perA, perB);
    return {
      perUnitA: perA, perUnitB: perB, cheaper: cheaper, unit: unit,
      differencePerUnit: hi - lo,
      savingPercent: hi === 0 ? 0 : (hi - lo) / hi * 100
    };
  }

  function meetingCostCalc(people, avgHourly, durationMinutes) {
    var count = Math.round(bizRange(bizNum(people, 'عدد الحضور'), 1, 10000, 'عدد الحضور لازم يكون بين 1 و10,000.'));
    var hourly = bizRange(bizNum(avgHourly, 'متوسط تكلفة الساعة'), 0, 1000000000, 'متوسط تكلفة الساعة لازم يكون صفر أو أكتر.');
    var minutes = bizRange(bizNum(durationMinutes, 'مدة الاجتماع بالدقايق'), 1, 10080, 'مدة الاجتماع لازم تكون بين دقيقة و10,080 دقيقة (أسبوع).');
    var total = count * hourly * minutes / 60;
    return {
      total: total, perMinute: total / minutes, perPerson: total / count,
      people: count, minutes: minutes
    };
  }

  var CONTENT_PLATFORMS = {
    instagram: { name: 'إنستجرام', formats: ['ريل قصير', 'كاروسيل', 'ستوري تفاعلية', 'بوست صورة'] },
    tiktok: { name: 'تيك توك', formats: ['فيديو قصير بهوك أول 3 ثواني', 'فيديو شرح سريع', 'رد على تعليق بفيديو'] },
    facebook: { name: 'فيسبوك', formats: ['بوست مكتوب', 'فيديو قصير', 'لايف أسئلة وأجوبة', 'بوست صورة'] },
    linkedin: { name: 'لينكدإن', formats: ['بوست تجربة مهنية', 'مقال قصير', 'كاروسيل نصايح'] },
    x: { name: 'إكس (تويتر)', formats: ['ثريد قصير', 'تغريدة سؤال', 'تغريدة نصيحة واحدة'] },
    youtube: { name: 'يوتيوب', formats: ['شورتس', 'فيديو شرح', 'فيديو أسئلة وأجوبة'] }
  };
  function contentPlanGenerate(niche, platform, postsPerWeek) {
    var topic = bizCapText(niche, 120, 'مجالك أو موضوعك', true);
    var pack = CONTENT_PLATFORMS[platform];
    if (!pack) err('اختر المنصة الأول.');
    var posts = Math.round(bizRange(bizNum(postsPerWeek, 'عدد المنشورات في الأسبوع'), 1, 7, 'عدد المنشورات لازم يكون بين 1 و7 في الأسبوع.'));
    var days = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
    var ideas = [
      'علّم حاجة واحدة مفيدة في ' + topic + ' في خطوات بسيطة',
      'احكي تجربة أو غلطة حقيقية في ' + topic + ' واتعلمت منها إيه',
      'اسأل جمهورك سؤال واضح عن ' + topic + ' ورد على التعليقات',
      'ورّي كواليس شغلك في ' + topic + ' من غير تجميل زيادة',
      'اعرض خدمة أو منتج ليه علاقة بـ' + topic + ' بمثال عملي',
      'نصيحة سريعة واحدة في ' + topic + ' يقدر يطبقها النهاردة',
      'لخّص أهم ما نشرته الأسبوع ده عن ' + topic + ' وادعُ الناس للمشاركة'
    ];
    var chosen = {};
    for (var i = 0; i < posts; i++) chosen[Math.floor(i * 7 / posts)] = true;
    var lines = [
      'خطة محتوى أسبوعية — ' + topic + ' على ' + pack.name,
      'قالب جاهز مش AI: دي أفكار ثابتة بتتظبط على مجالك، عدّلها بصوتك قبل النشر.',
      'عدد المنشورات: ' + posts + ' في الأسبوع',
      '------------------------'
    ];
    var postNo = 0;
    days.forEach(function (day, idx) {
      if (!chosen[idx]) {
        lines.push(day + ': راحة — رد على التعليقات والرسايل وجهّز فكرة بكرة.');
        return;
      }
      postNo++;
      lines.push(day + ' (منشور ' + postNo + '): ' + ideas[idx] + ' — الشكل المقترح: ' + pack.formats[(postNo - 1) % pack.formats.length] + '.');
    });
    return { text: lines.join('\n'), platformName: pack.name, posts: posts };
  }

  function captionCounter(text) {
    var s = String(text == null ? '' : text);
    if (!s.trim()) err('اكتب الكابشن الأول.');
    if (s.length > 20000) err('الكابشن طويل زيادة — الحد الأقصى 20,000 حرف.');
    var chars = Array.from(s).length;
    var words = s.trim() ? s.trim().split(/\s+/).length : 0;
    var lines = s.split('\n').length;
    var hashtags = (s.match(/(^|\s)#[^\s#.,!?؟،؛:()\[\]{}<>"']+/g) || []).length;
    var mentions = (s.match(/(^|\s)@[^\s@.,!?؟،؛:()\[\]{}<>"']+/g) || []).length;
    var limits = [
      { platform: 'إكس X', limit: 280 },
      { platform: 'إنستجرام Instagram', limit: 2200 },
      { platform: 'تيك توك TikTok', limit: 2200 },
      { platform: 'لينكدإن LinkedIn', limit: 3000 }
    ].map(function (item) {
      return {
        platform: item.platform, limit: item.limit,
        ok: chars <= item.limit, remaining: item.limit - chars
      };
    });
    return {
      chars: chars, words: words, lines: lines,
      hashtags: hashtags, mentions: mentions, limits: limits
    };
  }

  function emailSignatureGenerate(name, title, company, phone, email, website) {
    var person = bizCapText(name, 100, 'الاسم', true);
    var job = bizCapText(title, 100, 'المسمى الوظيفي', false);
    var org = bizCapText(company, 100, 'الشركة', false);
    var tel = bizCapText(phone, 30, 'رقم التليفون', false);
    var mail = bizCapText(email, 254, 'البريد الإلكتروني', false);
    var site = bizCapText(website, 300, 'الموقع', false);
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) err('البريد الإلكتروني شكله مش مظبوط — اكتبه بصيغة name@example.com.');
    var siteUrl = '';
    if (site) {
      var candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(site) ? site : 'https://' + site;
      var parsed;
      try { parsed = new URL(candidate); } catch (e) { err('رابط الموقع مش مظبوط — اكتبه زي example.com أو https://example.com.'); }
      if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || parsed.hostname.indexOf('.') < 0) {
        err('رابط الموقع لازم يبدأ بـ http:// أو https:// ويكون دومين كامل زي example.com.');
      }
      siteUrl = parsed.toString();
    }
    var telHref = tel ? tel.replace(/[^+\d]/g, '') : '';
    var htmlLines = [
      '<table dir="rtl" cellpadding="0" cellspacing="0" style="font-family:Arial,sans-serif;color:#222222;">',
      '  <tr><td style="font-size:16px;font-weight:bold;">' + bizEsc(person) + '</td></tr>'
    ];
    if (job || org) {
      htmlLines.push('  <tr><td style="font-size:13px;color:#555555;">' +
        bizEsc(job) + (job && org ? ' — ' : '') + bizEsc(org) + '</td></tr>');
    }
    if (tel) htmlLines.push('  <tr><td style="font-size:13px;">التليفون: <a href="tel:' + bizEsc(telHref) + '" style="color:#075e63;text-decoration:none;">' + bizEsc(tel) + '</a></td></tr>');
    if (mail) htmlLines.push('  <tr><td style="font-size:13px;">البريد: <a href="mailto:' + bizEsc(mail) + '" style="color:#075e63;text-decoration:none;">' + bizEsc(mail) + '</a></td></tr>');
    if (siteUrl) htmlLines.push('  <tr><td style="font-size:13px;">الموقع: <a href="' + bizEsc(siteUrl) + '" style="color:#075e63;text-decoration:none;">' + bizEsc(site) + '</a></td></tr>');
    htmlLines.push('</table>');
    var plainLines = [person];
    if (job || org) plainLines.push(job + (job && org ? ' — ' : '') + org);
    if (tel) plainLines.push('التليفون: ' + tel);
    if (mail) plainLines.push('البريد: ' + mail);
    if (siteUrl) plainLines.push('الموقع: ' + siteUrl);
    var html = htmlLines.join('\n');
    var plain = plainLines.join('\n');
    return {
      html: html, plain: plain,
      text: 'كود HTML (انسخه زي ما هو في إعدادات التوقيع):\n' + html + '\n\n------------------------\nنسخة نصية عادية:\n' + plain
    };
  }

  function bizParseDate(v, what) {
    var s = bizCapText(v, 10, what, true);
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) err(what + ' لازم يكون تاريخ صحيح بصيغة سنة-شهر-يوم.');
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (y < 1900 || y > 2200) err(what + ' لازم تكون سنته بين 1900 و2200.');
    var date = new Date(Date.UTC(y, mo - 1, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) {
      err(what + ' مش تاريخ حقيقي — راجع اليوم والشهر.');
    }
    return date;
  }
  function workingDaysCalc(start, end, weekend) {
    var from = bizParseDate(start, 'تاريخ البداية');
    var to = bizParseDate(end, 'تاريخ النهاية');
    if (weekend !== 'fri-sat' && weekend !== 'sat-sun' && weekend !== 'none') err('اختر نظام الإجازة الأسبوعية الأول.');
    if (to.getTime() < from.getTime()) err('تاريخ النهاية لازم يكون بعد تاريخ البداية أو في نفس اليوم.');
    var total = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
    if (total > 7305) err('الفترة طويلة زيادة — الحد الأقصى حوالي 20 سنة.');
    var weekendDays = 0;
    for (var i = 0; i < total; i++) {
      var day = new Date(from.getTime() + i * 86400000).getUTCDay();
      var isWeekend = weekend === 'fri-sat' ? (day === 5 || day === 6)
        : weekend === 'sat-sun' ? (day === 6 || day === 0) : false;
      if (isWeekend) weekendDays++;
    }
    return { total: total, weekendDays: weekendDays, workingDays: total - weekendDays, weekend: weekend };
  }

  function overtimeCalc(hourlyRate, regularHours, overtimeHours, multiplierMode, customMultiplier) {
    var rate = bizRange(bizNum(hourlyRate, 'أجر الساعة'), 0, 1000000000, 'أجر الساعة لازم يكون صفر أو أكتر.');
    var regular = bizRange(bizNum(regularHours, 'ساعات الشغل العادية'), 0, 744, 'ساعات الشغل العادية لازم تكون بين 0 و744 ساعة.');
    var overtime = bizRange(bizNum(overtimeHours, 'ساعات الإضافي'), 0, 744, 'ساعات الإضافي لازم تكون بين 0 و744 ساعة.');
    var multiplier;
    if (multiplierMode === 'custom') {
      multiplier = bizRange(bizNum(customMultiplier, 'معامل الإضافي الخاص'), 0.01, 10, 'معامل الإضافي الخاص لازم يكون أكبر من صفر ولحد 10.');
    } else if (multiplierMode === '1.5' || multiplierMode === '2') {
      multiplier = Number(multiplierMode);
    } else {
      err('اختر معامل الإضافي: 1.5 أو 2 أو خاص.');
    }
    var regularPay = rate * regular;
    var overtimeRate = rate * multiplier;
    var overtimePay = overtimeRate * overtime;
    return {
      regularPay: regularPay, overtimeRate: overtimeRate,
      overtimePay: overtimePay, total: regularPay + overtimePay,
      totalHours: regular + overtime, multiplier: multiplier
    };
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
    /* ---------- text (19) ---------- */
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

    { id: 'lorem-ipsum-generator', cat: 'text', name: 'مولّد نص تجريبي Lorem Ipsum', desc: 'نص وهمي عربي أو إنجليزي لملء التصميمات — فقرات أو جمل أو كلمات بالعدد اللي تختاره.',
      keywords: 'lorem ipsum dummy placeholder text generator نص تجريبي وهمي فقرات تصميم',
      fields: [SEL('lang', 'اللغة', [OPT('ar', 'عربي'), OPT('en', 'English — Lorem Ipsum')], 'ar'),
        SEL('unit', 'الوحدة', [OPT('paragraphs', 'فقرات'), OPT('sentences', 'جمل'), OPT('words', 'كلمات')], 'paragraphs'),
        F('count', 'العدد', 'number', { value: 3, min: 1, max: 10000, hint: 'الحد: 50 فقرة، 500 جملة، 10000 كلمة.' })],
      run: function (v) { return { text: loremGenerate(v.lang, v.unit, v.count) }; } },
    { id: 'find-replace', cat: 'text', name: 'بحث واستبدال', desc: 'استبدل أي نص بنص تاني، أو استخدم Regex مع $1 للمجموعات — واعرف عدد مرات الاستبدال.',
      keywords: 'find replace search regex substitute بحث استبدال تغيير نص',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' }),
        F('find', 'البحث عن', 'text', { placeholder: 'الكلمة أو النمط' }),
        F('replace', 'الاستبدال بـ (ممكن تسيبه فاضي للحذف)', 'text', { placeholder: 'النص الجديد' }),
        F('regex', 'استخدام Regex (يدعم $1 و $&)', 'checkbox'),
        F('caseInsensitive', 'تجاهل حالة الحروف (A = a)', 'checkbox')],
      run: function (v) {
        var r = findReplaceText(v.text, v.find, v.replace, v);
        return { text: r.text, note: r.count ? 'تم الاستبدال في ' + fmt(r.count, 0) + ' موضع.' : 'مفيش أي موضع مطابق — النص زي ما هو.' };
      } },
    { id: 'extract-contacts', cat: 'text', name: 'استخراج الإيميلات والروابط والهواتف', desc: 'اسحب كل الإيميلات والروابط وأرقام الهواتف من أي نص، من غير تكرار ومرتبة في مجموعات.',
      keywords: 'extract emails urls phone numbers contacts استخراج ايميلات روابط ارقام هواتف',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص اللي فيه بيانات التواصل…' })],
      run: function (v) {
        var r = extractContacts(v.text);
        function group(title, arr) { return title + ' (' + arr.length + '):\n' + (arr.length ? arr.join('\n') : 'لا يوجد'); }
        return {
          text: [group('الإيميلات', r.emails), group('الروابط', r.urls), group('أرقام الهواتف', r.phones)].join('\n\n'),
          note: 'المجموع: ' + (r.emails.length + r.urls.length + r.phones.length) + ' عنصر من غير تكرار.'
        };
      } },
    { id: 'remove-diacritics', cat: 'text', name: 'إزالة التشكيل والتطويل', desc: 'شيل الحركات والشدة والتطويل (ـــ) من النص العربي، مع توحيد اختياري لـ ة/ه وى/ي.',
      keywords: 'remove diacritics tashkeel tatweel arabic ازالة تشكيل حركات تطويل',
      fields: [F('text', 'النص المشكّل', 'textarea', { wide: true, placeholder: 'مثال: بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' }),
        F('normalize', 'توحيد الحروف: ة ← ه وى ← ي', 'checkbox')],
      run: function (v) {
        var r = removeDiacriticsText(v.text, v.normalize);
        return { text: r.text, note: 'اتشال ' + fmt(r.removed, 0) + ' علامة تشكيل/تطويل.' };
      } },
    { id: 'arabic-digits-converter', cat: 'text', name: 'محول الأرقام العربية والإنجليزية', desc: 'حوّل بين الأرقام العربية ٠١٢٣ والإنجليزية 0123 والفارسية ۰۱۲۳ في أي نص.',
      keywords: 'arabic digits converter numerals ٠١٢ 012 persian تحويل ارقام عربية انجليزية فارسية',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'مثال: السعر ١٢٥٠ جنيه بتاريخ 2026' }),
        SEL('direction', 'اتجاه التحويل', [OPT('toWestern', '٠١٢٣ ← 0123 (لإنجليزية)'), OPT('toArabic', '0123 ← ٠١٢٣ (لعربية)'), OPT('toPersian', '0123 ← ۰۱۲۳ (لفارسية)')], 'toWestern')],
      run: function (v) {
        var r = convertArabicDigits(v.text, v.direction);
        return { text: r.text, note: r.count ? 'اتحوّل ' + fmt(r.count, 0) + ' رقم.' : 'مفيش أرقام من النوع ده في النص.' };
      } },
    { id: 'number-to-words-ar', cat: 'text', name: 'تحويل الرقم إلى كلمات (تفقيط)', desc: 'حوّل أي رقم صحيح لحد مئات المليارات لكلمات عربية للفواتير والشيكات، مع اسم عملة اختياري.',
      keywords: 'number to words arabic tafqeet amount invoice cheque تفقيط رقم كلمات فاتورة شيك مبلغ',
      fields: [F('value', 'الرقم', 'text', { dir: 'ltr', placeholder: '12500', hint: 'عدد صحيح بس، ويفهم الأرقام العربية ١٢٥٠٠ كمان.' }),
        F('currency', 'العملة (اختياري)', 'text', { placeholder: 'جنيه مصري' })],
      run: function (v) { return { text: numberToWordsAr(v.value, v.currency) }; } },
    { id: 'text-diff', cat: 'text', name: 'مقارنة نصين (الفرق)', desc: 'قارن نسختين سطر بسطر: الأسطر المضافة بـ + والمحذوفة بـ −، بترتيبها الحقيقي في النص.',
      keywords: 'text diff compare lines difference مقارنة نصين فرق اسطر مضافة محذوفة',
      fields: [F('a', 'النص الأول (القديم)', 'textarea', { wide: true, placeholder: 'الصق النسخة الأولى…' }),
        F('b', 'النص الثاني (الجديد)', 'textarea', { wide: true, placeholder: 'الصق النسخة الثانية…' })],
      run: function (v) {
        var r = textDiffLines(v.a, v.b);
        if (!r.added && !r.removed) return { text: r.text, note: 'النصان متطابقان سطر بسطر (' + r.unchanged + ' سطر).' };
        return { text: r.text, note: 'مضاف: ' + r.added + ' سطر (+)، محذوف: ' + r.removed + ' سطر (−)، ثابت: ' + r.unchanged + ' سطر.' };
      } },
    { id: 'keyword-density', cat: 'text', name: 'كثافة الكلمات المفتاحية', desc: 'أكتر 15 كلمة تكرارًا في مقالك مع عدد مراتها ونسبتها — مفيدة لمراجعة الـ SEO.',
      keywords: 'keyword density seo word frequency كثافة كلمات مفتاحية سيو تكرار',
      fields: [F('text', 'نص المقال', 'textarea', { wide: true, placeholder: 'الصق المقال هنا…' })],
      run: function (v) {
        var r = keywordDensity(v.text);
        var lines = r.rows.map(function (row, i) {
          return (i + 1) + '. ' + row.word + ' — ' + fmt(row.count, 0) + ' مرة (' + fmt(row.pct) + '%)';
        });
        return { text: lines.join('\n'), note: 'النسبة محسوبة من كل كلمات النص (' + fmt(r.total, 0) + ' كلمة)، وكلمات الربط والكلمات القصيرة مستبعدة من القائمة.' };
      } },
    { id: 'line-prefix-suffix', cat: 'text', name: 'بادئة ولاحقة لكل سطر', desc: 'ضيف نص قبل و/أو بعد كل سطر مرة واحدة — ترقيم، علامات تنصيص، فواصل، أي حاجة.',
      keywords: 'add prefix suffix each line بادئة لاحقة كل سطر اضافة قبل بعد',
      fields: [F('text', 'الأسطر', 'textarea', { wide: true, placeholder: 'كل عنصر في سطر…' }),
        F('prefix', 'البادئة (قبل السطر)', 'text', { placeholder: 'مثال: - ' }),
        F('suffix', 'اللاحقة (بعد السطر)', 'text', { placeholder: 'مثال: ،' }),
        F('skipEmpty', 'تخطي الأسطر الفاضية', 'checkbox', { value: true })],
      run: function (v) {
        var r = linePrefixSuffix(v.text, v.prefix, v.suffix, v.skipEmpty);
        return { text: r.text, note: 'اتعدّل ' + fmt(r.changed, 0) + ' سطر.' };
      } },
    { id: 'wrap-text', cat: 'text', name: 'لفّ النص على عرض محدد', desc: 'كسّر النص الطويل لأسطر بعرض ثابت بالحروف من غير ما تقطع الكلمات — ينفع للعربي والإنجليزي.',
      keywords: 'wrap text line width word wrap لف نص عرض سطر تكسير اسطر',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص الطويل هنا…' }),
        F('width', 'العرض الأقصى للسطر (حروف)', 'number', { value: 60, min: 5, max: 1000 })],
      run: function (v) { return { text: wrapTextLines(v.text, v.width) }; } },
    { id: 'morse-code', cat: 'text', name: 'شفرة مورس', desc: 'رمّز أو فك شفرة مورس للحروف اللاتينية والأرقام وعلامات الترقيم — الحروف العربية غير مدعومة في مورس القياسي.',
      keywords: 'morse code encode decode translator شفرة مورس ترميز فك',
      fields: [F('text', 'النص أو الشفرة', 'textarea', { wide: true, dir: 'ltr', placeholder: 'SOS  أو  ... --- ...' }),
        SEL('mode', 'العملية', [OPT('encode', 'ترميز (نص ← مورس)'), OPT('decode', 'فك الشفرة (مورس ← نص)')], 'encode')],
      run: function (v) {
        var r = morseConvert(v.text, v.mode);
        var res = { text: r.text };
        if (r.skipped.length) res.note = 'رموز غير مدعومة اتخطت: ' + r.skipped.join(' ');
        return res;
      } },
    { id: 'sentence-splitter', cat: 'text', name: 'تقسيم النص إلى جمل', desc: 'قسّم أي فقرة لجمل كل واحدة في سطر حسب علامات الترقيم، أو بفاصل مخصص من اختيارك.',
      keywords: 'sentence splitter split sentences تقسيم جمل فقرة اسطر فاصل',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق الفقرة هنا…' }),
        F('delimiter', 'فاصل مخصص (اختياري)', 'text', { placeholder: 'مثال: ؛ أو | أو \\n لسطر جديد', hint: 'سيبه فاضي للتقسيم بعلامات الترقيم . ! ؟ …' }),
        F('numbered', 'ترقيم الجمل', 'checkbox')],
      run: function (v) {
        var r = splitSentencesText(v.text, v.delimiter, v.numbered);
        return { text: r.text, note: 'طلع ' + fmt(r.count, 0) + ' جملة.' };
      } },

    /* ---------- developer (22) ---------- */
    { id: 'json-formatter', cat: 'dev', name: 'تنسيق JSON', desc: 'نسّق أو صغّر أو رتّب مفاتيح JSON مع رسالة خطأ واضحة.',
      keywords: 'json formatter validator minify sort تنسيق تحقق',
      fields: [F('text', 'JSON', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"name":"AI BOX","tools":100}' }),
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

    { id: 'cron-explainer', cat: 'dev', name: 'شرح Cron ومواعيد التشغيل', desc: 'اشرح تعبير Cron بالعربي وشوف أقرب 5 مواعيد تشغيل من دلوقتي.',
      keywords: 'cron explainer schedule crontab expression شرح جدولة مواعيد تشغيل',
      fields: [F('expr', 'تعبير Cron (5 خانات)', 'text', { wide: true, dir: 'ltr', value: '0 9 * * 1-5', placeholder: '0 9 * * MON-FRI', hint: 'الترتيب: دقيقة ساعة يوم-الشهر شهر يوم-الأسبوع — ويدعم */15 والمدى والقوائم وأسماء زي JAN وMON' })],
      run: function (v) {
        var r = cronExplain(v.expr);
        var lines = [r.description, '', 'أقرب 5 مواعيد تشغيل (بتوقيت جهازك):'];
        r.next.forEach(function (d, i) { lines.push((i + 1) + '. ' + cronFormatDate(d)); });
        return { text: lines.join('\n'), note: 'المواعيد محسوبة من لحظة التشغيل وبتوقيت جهازك.' };
      } },
    { id: 'sql-formatter', cat: 'dev', name: 'تنسيق SQL', desc: 'تنسيق أساسي لاستعلامات SQL: كلمات مفتاحية كبيرة وكل جزء في سطر.',
      keywords: 'sql formatter beautify query select تنسيق استعلام قاعدة بيانات',
      fields: [F('text', 'استعلام SQL', 'textarea', { wide: true, dir: 'ltr', placeholder: 'select id, name from users where age > 18 order by name;' })],
      run: function (v) {
        return { text: sqlFormat(v.text), filename: 'query.sql', mime: 'application/sql',
          note: 'تنسيق أساسي للقراءة — راجع الاستعلام قبل التنفيذ على قاعدة بيانات حقيقية.' };
      } },
    { id: 'xml-formatter', cat: 'dev', name: 'تنسيق XML والتحقق منه', desc: 'نسّق XML بمسافات بادئة، مع كشف الوسوم المفتوحة أو غير المتطابقة.',
      keywords: 'xml formatter validator beautify indent تنسيق تحقق وسوم',
      fields: [F('text', 'كود XML', 'textarea', { wide: true, dir: 'ltr', placeholder: '<root><item id="1">أهلا</item></root>' }),
        SEL('indent', 'المسافة البادئة', [OPT('2', 'مسافتين'), OPT('4', '4 مسافات'), OPT('tab', 'Tab')], '2')],
      run: function (v) { return { text: xmlFormat(v.text, v.indent), filename: 'result.xml', mime: 'application/xml' }; } },
    { id: 'json-path', cat: 'dev', name: 'استخراج قيمة بمسار JSON', desc: 'هات قيمة من جوه JSON بمسار زي user.address.city أو items[0].name.',
      keywords: 'json path query extract value مسار استخراج قيمة',
      fields: [F('text', 'JSON', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"user":{"name":"أحمد","tags":["a","b"]}}' }),
        F('path', 'المسار (Path)', 'text', { wide: true, dir: 'ltr', placeholder: 'user.tags[1]', hint: 'نقطة للمفاتيح وقوسين للفهارس — وينفع تبدأ بـ$' })],
      run: function (v) {
        var r = jsonPathQuery(v.text, v.path);
        var typeNames = { string: 'نص', number: 'رقم', boolean: 'قيمة منطقية' };
        var type = r.value === null ? 'قيمة فارغة (null)' : Array.isArray(r.value) ? 'مصفوفة' :
          typeof r.value === 'object' ? 'كائن' : (typeNames[typeof r.value] || typeof r.value);
        return { text: JSON.stringify(r.value, null, 2), filename: 'value.json', mime: 'application/json',
          note: 'نوع القيمة: ' + type + '.' };
      } },
    { id: 'hash-generator', cat: 'dev', name: 'مولّد هاش SHA', desc: 'احسب بصمة SHA-256 أو SHA-384 أو SHA-512 لأي نص على جهازك.',
      keywords: 'hash generator sha256 sha384 sha512 checksum fingerprint هاش بصمة تشفير',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'اكتب النص اللي عايز بصمته…' }),
        SEL('algo', 'الخوارزمية', [OPT('SHA-256', 'SHA-256'), OPT('SHA-384', 'SHA-384'), OPT('SHA-512', 'SHA-512')], 'SHA-256')],
      run: function (v) {
        return hashText(v.text, v.algo).then(function (hex) {
          return { text: hex, note: 'دي بصمة ' + v.algo + ' بصيغة Hex — الهاش اتجاه واحد ومبيتفكش للنص الأصلي.' };
        });
      } },
    { id: 'ip-subnet', cat: 'dev', name: 'حاسبة شبكات IP وCIDR', desc: 'من عنوان CIDR: الشبكة والبث وأول وآخر جهاز وعدد العناوين المتاحة.',
      keywords: 'ip subnet calculator cidr network broadcast hosts شبكة عناوين قناع',
      fields: [F('input', 'عنوان IP بصيغة CIDR', 'text', { wide: true, dir: 'ltr', value: '192.168.1.10/24', placeholder: '192.168.1.10/24' })],
      run: function (v) {
        var r = ipSubnet(v.input);
        var lines = [
          'العنوان: ' + r.ip + '/' + r.prefix + '  (' + r.kind + ')',
          'عنوان الشبكة (Network): ' + r.network,
          'عنوان البث (Broadcast): ' + r.broadcast,
          'قناع الشبكة (Subnet Mask): ' + r.mask,
          'القناع العكسي (Wildcard): ' + r.wildcard,
          'أول عنوان متاح: ' + r.firstHost,
          'آخر عنوان متاح: ' + r.lastHost,
          'إجمالي العناوين: ' + fmt(r.totalAddresses, 0),
          'العناوين المتاحة للأجهزة: ' + fmt(r.usableHosts, 0)
        ];
        if (r.prefix === 31) lines.push('ملحوظة: /31 شبكة نقطة لنقطة، والعنوانين الاتنين متاحين (RFC 3021).');
        if (r.prefix === 32) lines.push('ملحوظة: /32 عنوان جهاز واحد بس.');
        return { text: lines.join('\n') };
      } },
    { id: 'chmod-calculator', cat: 'dev', name: 'حاسبة صلاحيات chmod', desc: 'حوّل بين الصيغة الرقمية 755 والرمزية rwxr-xr-x مع شرح كل صلاحية.',
      keywords: 'chmod calculator permissions octal symbolic linux صلاحيات ملفات',
      fields: [SEL('mode', 'اتجاه التحويل', [OPT('octal', 'من رقمي لرمزي (755 ← rwxr-xr-x)'), OPT('symbolic', 'من رمزي لرقمي (rwxr-xr-x ← 755)')], 'octal'),
        F('input', 'الصلاحيات', 'text', { wide: true, dir: 'ltr', value: '755', placeholder: '755 أو rwxr-xr-x', hint: 'الرقمي 3 أو 4 أرقام من 0 لـ7، والرمزي 9 حروف rwx' })],
      run: function (v) {
        var r = chmodConvert(v.input, v.mode);
        var lines = [
          'الصيغة الرقمية: ' + r.octal + (r.special ? '' : '  (وبالخانة الخاصة: ' + r.octal4 + ')'),
          'الصيغة الرمزية: ' + r.symbolic,
          '',
          'المالك (Owner) — ' + r.owner + ': ' + chmodDescribeDigit(r.owner),
          'المجموعة (Group) — ' + r.group + ': ' + chmodDescribeDigit(r.group),
          'الآخرون (Others) — ' + r.others + ': ' + chmodDescribeDigit(r.others)
        ];
        if (r.special & 4) lines.push('بت خاص: setuid — الملف بيتنفذ بصلاحيات مالكه.');
        if (r.special & 2) lines.push('بت خاص: setgid — الملف بيتنفذ بصلاحيات مجموعته.');
        if (r.special & 1) lines.push('بت خاص: sticky — الحذف لمالك الملف بس (زي مجلد /tmp).');
        lines.push('', 'أمر جاهز: chmod ' + r.octal + ' اسم-الملف');
        return { text: lines.join('\n') };
      } },
    { id: 'http-status', cat: 'dev', name: 'معنى أكواد HTTP', desc: 'اكتب كود زي 404 أو 503 واعرف معناه وتصنيفه بالعربي.',
      keywords: 'http status code meaning 404 500 error اكواد حالة خطأ خادم',
      fields: [F('code', 'كود HTTP', 'text', { dir: 'ltr', value: '404', placeholder: '404' })],
      run: function (v) {
        var r = httpStatusInfo(v.code);
        return { text: r.code + ' ' + r.name + '\nالتصنيف: ' + r.category + '\nالمعنى: ' + r.meaning };
      } },
    { id: 'mime-lookup', cat: 'dev', name: 'بحث أنواع MIME', desc: 'من امتداد الملف لنوع MIME أو العكس — png أو image/png.',
      keywords: 'mime type lookup extension content-type امتداد ملف نوع',
      fields: [F('query', 'امتداد أو نوع MIME', 'text', { wide: true, dir: 'ltr', placeholder: 'png  أو  .pdf  أو  image/png' })],
      run: function (v) {
        var r = mimeLookup(v.query);
        var lines = r.kind === 'extension'
          ? ['الامتداد: .' + r.extension, 'نوع MIME: ' + r.mime]
          : ['نوع MIME: ' + r.mime, 'الامتدادات: ' + r.extensions.map(function (e) { return '.' + e; }).join('، ')];
        if (r.kind === 'extension' && r.extensions.length > 1) {
          lines.push('نفس النوع بيستخدم كمان مع: ' + r.extensions.map(function (e) { return '.' + e; }).join('، '));
        }
        if (/^(text\/|application\/json|application\/xml)/.test(r.mime)) {
          lines.push('ملحوظة: مع العربي غالبًا بتضيف charset=utf-8 في ترويسة Content-Type.');
        }
        return { text: lines.join('\n') };
      } },
    { id: 'user-agent-parser', cat: 'dev', name: 'تحليل User-Agent', desc: 'الصق نص User-Agent واعرف المتصفح ونظام التشغيل ونوع الجهاز.',
      keywords: 'user agent parser browser os device ua متصفح نظام تشغيل جهاز',
      fields: [F('text', 'نص User-Agent', 'textarea', { wide: true, dir: 'ltr', value: '', placeholder: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15…' })],
      run: function (v) {
        var r = userAgentParse(v.text);
        var lines = [
          'المتصفح: ' + r.browser + (r.browserVersion ? ' ' + r.browserVersion : ''),
          'نظام التشغيل: ' + r.os + (r.osVersion ? ' ' + r.osVersion : ''),
          'نوع الجهاز: ' + r.device,
          'موبايل؟ ' + (r.isMobile ? 'أيوه' : 'لا') + (r.isTablet ? ' (تابلت)' : ''),
          'محرك العرض: ' + r.engine
        ];
        return { text: lines.join('\n'), note: 'التعرف تقريبي من نص الـUA، وبعض المتصفحات بتجمّد أو بتخفي أجزاء منه للخصوصية.' };
      } },
    { id: 'query-string-parser', cat: 'dev', name: 'تحليل Query String', desc: 'فك باراميترز أي رابط أو Query String لأسطر واضحة مع فك الترميز.',
      keywords: 'query string parser url parameters params رابط باراميترز تحليل',
      fields: [F('input', 'الرابط أو Query String', 'textarea', { wide: true, dir: 'ltr', placeholder: 'https://example.com/search?q=ذكاء+اصطناعي&page=2' })],
      run: function (v) {
        var r = queryStringParse(v.input);
        var lines = ['عدد الباراميترز: ' + r.count, ''];
        r.params.forEach(function (p) { lines.push(p.key + ' = ' + p.value); });
        lines.push('', 'كـJSON:', JSON.stringify(r.grouped, null, 2));
        var note = r.invalidEncoding ? 'فيه ترميز % غير صالح في ' + r.invalidEncoding + ' موضع، فسيبته زي ما هو.' : null;
        return { text: lines.join('\n'), note: note, filename: 'params.json', mime: 'application/json' };
      } },
    { id: 'markdown-table', cat: 'dev', name: 'CSV إلى جدول Markdown', desc: 'حوّل جدول CSV لجدول Markdown جاهز للصق في README أو أي مستند.',
      keywords: 'csv to markdown table convert جدول ماركداون تحويل',
      fields: [F('text', 'CSV (أول سطر هو العناوين)', 'textarea', { wide: true, dir: 'ltr', placeholder: 'name,age\nأحمد,30\nسارة,25' })],
      run: function (v) {
        var table = markdownTable(v.text);
        var lineCount = table.split('\n').length;
        return { text: table, filename: 'table.md', mime: 'text/markdown',
          note: 'جدول من ' + Math.max(0, lineCount - 2) + ' صف بيانات.' };
      } },
    { id: 'html-to-text', cat: 'dev', name: 'استخراج النص من HTML', desc: 'شيل الوسوم والسكربتات والستايلات وخلي النص الظاهر بس، بأسطر مرتبة.',
      keywords: 'html to text strip tags extract plain text استخراج نص وسوم',
      fields: [F('text', 'كود HTML', 'textarea', { wide: true, dir: 'ltr', placeholder: '<h1>العنوان</h1><p>فقرة &amp; نص</p><ul><li>عنصر</li></ul>' })],
      run: function (v) { return { text: htmlToText(v.text), filename: 'result.txt', mime: 'text/plain' }; } },
    { id: 'css-minifier', cat: 'dev', name: 'تصغير وتنسيق CSS', desc: 'صغّر CSS للنشر أو نسّقه للقراءة، مع الحفاظ على النصوص وروابط url.',
      keywords: 'css minifier beautifier formatter compress تصغير تنسيق ضغط',
      fields: [F('text', 'كود CSS', 'textarea', { wide: true, dir: 'ltr', placeholder: '.card { color: #111; margin: 0 auto; }' }),
        SEL('mode', 'العملية', [OPT('minify', 'تصغير (Minify)'), OPT('beautify', 'تنسيق (Beautify)')], 'minify')],
      run: function (v) {
        var out = cssFormat(v.text, v.mode);
        var note = v.mode === 'minify'
          ? 'الحجم قبل: ' + fmt(String(v.text || '').length, 0) + ' حرف، بعد التصغير: ' + fmt(out.length, 0) + ' حرف.'
          : null;
        return { text: out, filename: v.mode === 'minify' ? 'style.min.css' : 'style.css', mime: 'text/css', note: note };
      } },

    /* ---------- utility (21) ---------- */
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

    /* ---------- design (19) ---------- */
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

    { id: 'image-compressor', cat: 'design', name: 'ضغط الصور', desc: 'صغّر حجم الصورة بجودة من اختيارك — وبيعرض الحجم قبل وبعد بصدق، ولو الناتج أكبر من الأصلي هيقولك كده من غير وعود وهمية. JPEG وWebP بيضغطوا فعليًا، وPNG غالبًا مش بيصغر.',
      keywords: 'image compressor compress reduce size optimize ضغط صورة تصغير حجم جودة',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        F('quality', 'الجودة %', 'range', { min: 10, max: 100, value: 80, hint: 'أقل = حجم أصغر وجودة أقل. بتأثر في JPEG وWebP بس.' }),
        SEL('format', 'صيغة الناتج', [OPT('image/jpeg', 'JPEG'), OPT('image/webp', 'WebP'), OPT('image/png', 'PNG')], 'image/jpeg')],
      custom: 'image-compressor' },
    { id: 'image-resizer', cat: 'design', name: 'تغيير مقاس الصور', desc: 'مقاسات جاهزة للسوشيال ميديا أو مقاس مخصص بالبكسل، مع خيار الحفاظ على نسبة العرض للارتفاع.',
      keywords: 'image resizer resize dimensions instagram story youtube facebook تغيير مقاس صورة ابعاد انستجرام ستوري',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        SEL('preset', 'المقاس الجاهز', [OPT('custom', 'مقاس مخصص (اكتب العرض والارتفاع)'), OPT('1080x1080', 'انستجرام 1080×1080'), OPT('1080x1920', 'ستوري 1080×1920'), OPT('1280x720', 'يوتيوب 1280×720'), OPT('1200x628', 'فيسبوك 1200×628'), OPT('1600x900', '1600×900')], 'custom'),
        F('width', 'العرض (px)', 'number', { min: 1, max: 8000, value: 1080 }),
        F('height', 'الارتفاع (px)', 'number', { min: 1, max: 8000, value: 1080 }),
        F('keepRatio', 'الحفاظ على نسبة العرض للارتفاع', 'checkbox', { value: true }),
        SEL('format', 'صيغة الناتج', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG'), OPT('image/webp', 'WebP')], 'image/png')],
      custom: 'image-resizer' },
    { id: 'image-converter', cat: 'design', name: 'تحويل صيغة الصور', desc: 'حوّل بين PNG وJPEG وWebP على جهازك. ملحوظة: JPEG مفيهوش شفافية، فالأجزاء الشفافة هتتلون بلون الخلفية اللي تختاره — PNG وWebP بيحافظوا على الشفافية.',
      keywords: 'image converter convert png jpeg jpg webp تحويل صيغة صورة شفافية',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        SEL('format', 'الصيغة المطلوبة', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG'), OPT('image/webp', 'WebP')], 'image/webp'),
        F('bg', 'لون خلفية JPEG (للأجزاء الشفافة)', 'color', { value: '#ffffff' })],
      custom: 'image-converter' },
    { id: 'image-cropper', cat: 'design', name: 'قص الصور بنسب جاهزة', desc: 'قص من المنتصف بنسب جاهزة للسوشيال ميديا من غير ما النسبة تتشوه — الصورة بتتظبط على النسبة المطلوبة والزيادة بتتقص من الأطراف بالتساوي.',
      keywords: 'image cropper crop aspect ratio instagram قص صورة نسبة انستجرام ستوري',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        SEL('aspect', 'نسبة القص', [OPT('1:1', '1:1 — مربع'), OPT('4:5', '4:5 — بورتريه انستجرام'), OPT('9:16', '9:16 — ستوري وريلز'), OPT('16:9', '16:9 — يوتيوب'), OPT('3:2', '3:2 — تصوير كلاسيك')], '1:1'),
        SEL('format', 'صيغة الناتج', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG'), OPT('image/webp', 'WebP')], 'image/jpeg')],
      custom: 'image-cropper' },
    { id: 'svg-to-png', cat: 'design', name: 'تحويل SVG إلى PNG', desc: 'الصق كود SVG أو ارفع ملف .svg وحوّله لصورة PNG بالعرض اللي تختاره. بننضّف الكود من السكربتات والروابط الخارجية قبل الرسم (Sanitize) عشان الأمان، فأي عناصر تفاعلية أو خارجية مش هتظهر في الناتج.',
      keywords: 'svg to png convert rasterize تحويل فيكتور صورة',
      fields: [F('svg', 'كود SVG (الصقه هنا أو ارفع ملف تحت)', 'textarea', { wide: true, dir: 'ltr', placeholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">…</svg>' }),
        F('file', 'أو ملف SVG', 'file', { wide: true, accept: '.svg,image/svg+xml' }),
        F('width', 'العرض المطلوب (px)', 'number', { min: 16, max: 4096, value: 512, hint: 'الارتفاع بيتحسب تلقائيًا من نسبة الـSVG.' }),
        F('bg', 'لون الخلفية', 'color', { value: '#ffffff' }),
        F('transparent', 'خلفية شفافة (تجاهل لون الخلفية)', 'checkbox', { value: true })],
      custom: 'svg-to-png' },
    { id: 'image-to-base64', cat: 'design', name: 'صورة إلى Base64', desc: 'حوّل الصورة لنص Base64 بصيغة Data URL جاهز للصق في HTML أو CSS. تنبيه: النص بيبقى أكبر من ملف الصورة بحوالي التلت، والصور الكبيرة بتتقّل الصفحة — استخدمه مع الصور الصغيرة والأيقونات بس.',
      keywords: 'image to base64 data url encode embed صورة نص ترميز تضمين',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' })],
      custom: 'image-to-base64' },
    { id: 'placeholder-image', cat: 'design', name: 'صورة مؤقتة Placeholder', desc: 'صورة مؤقتة بالمقاس والألوان والنص اللي تختاره — للنماذج الأولية وحجز أماكن الصور في التصميم.',
      keywords: 'placeholder image dummy mockup صورة مؤقتة نموذج مقاس',
      fields: [F('width', 'العرض (px)', 'number', { min: 1, max: 4000, value: 800 }),
        F('height', 'الارتفاع (px)', 'number', { min: 1, max: 4000, value: 600 }),
        F('bg', 'لون الخلفية', 'color', { value: '#D9DEE6' }),
        F('fg', 'لون النص', 'color', { value: '#12283A' }),
        F('text', 'النص اللي يظهر على الصورة', 'text', { wide: true, placeholder: 'مثال: 800×600', hint: 'سيبه فاضي وهنكتب المقاس تلقائيًا.' })],
      custom: 'placeholder-image' },
    { id: 'mashrabiya-pattern', cat: 'design', name: 'مولّد نمط مشربية', desc: 'نمط زخرفي بروح المشربية — مربعات أو معيّنات أو شبكية — كملف SVG وكود CSS جاهز للخلفية.',
      keywords: 'mashrabiya pattern svg css background islamic geometric نمط مشربية زخرفة خلفية اسلامي هندسي',
      fields: [F('cell', 'حجم الخلية (px)', 'range', { min: 20, max: 120, value: 60 }),
        F('bg', 'لون الخلفية', 'color', { value: '#12283A' }),
        F('fg', 'لون الخطوط', 'color', { value: '#F4EAD5' }),
        F('accent', 'اللون المميز', 'color', { value: '#D9A441' }),
        SEL('shape', 'شكل النمط', [OPT('squares', 'مربعات'), OPT('diamonds', 'معيّنات'), OPT('lattice', 'شبكية')], 'squares')],
      run: function (v) {
        var svg = mashrabiyaSvg(v.cell, v.bg, v.fg, v.accent, v.shape);
        var css = '.mashrabiya {\n  background-color: ' + rgbToHex(parseColor(v.bg)) + ';\n' +
          '  background-image: url("data:image/svg+xml,' + encodeURIComponent(svg) + '");\n' +
          '  background-size: 480px 480px;\n}';
        return { text: svg + '\n\n<!--\nCSS:\n' + css + '\n-->\n',
          note: 'الملف المنزّل SVG سليم، وكود الـCSS موجود في آخر النص داخل تعليق — انسخه من هناك لو عايز النمط كخلفية CSS.',
          filename: 'pattern.svg', mime: 'image/svg+xml',
          preview: { type: 'svgimg', svg: svg } };
      } },
    { id: 'border-radius-generator', cat: 'design', name: 'مولّد انحناء الحواف', desc: 'انحناء موحّد أو لكل زاوية لوحدها، وكود border-radius جاهز للنسخ مع معاينة فورية.',
      keywords: 'border radius generator css rounded corners انحناء حواف زوايا دائرية',
      fields: [F('uniform', 'انحناء موحّد لكل الزوايا', 'checkbox', { value: true }),
        F('radius', 'الانحناء الموحّد (px)', 'range', { min: 0, max: 200, value: 24 }),
        F('tl', 'الزاوية العلوية اليسرى TL (px)', 'range', { min: 0, max: 200, value: 40 }),
        F('tr', 'الزاوية العلوية اليمنى TR (px)', 'range', { min: 0, max: 200, value: 8 }),
        F('br', 'الزاوية السفلية اليمنى BR (px)', 'range', { min: 0, max: 200, value: 40 }),
        F('bl', 'الزاوية السفلية اليسرى BL (px)', 'range', { min: 0, max: 200, value: 8 })],
      run: function (v) {
        var css = radiusCss(v.uniform, v.radius, v.tl, v.tr, v.br, v.bl);
        return { text: css, filename: 'border-radius.css', mime: 'text/css',
          preview: { type: 'radius', css: css.replace('border-radius: ', '').replace(/;$/, '') } };
      } },
    { id: 'flexbox-generator', cat: 'design', name: 'مولّد Flexbox', desc: 'ظبّط الاتجاه والمحاذاة والالتفاف والمسافات، وخد كود CSS جاهز مع معاينة حية للعناصر.',
      keywords: 'flexbox generator css flex layout direction justify align فليكس تخطيط محاذاة',
      fields: [SEL('direction', 'الاتجاه (flex-direction)', [OPT('row', 'row — أفقي'), OPT('row-reverse', 'row-reverse — أفقي معكوس'), OPT('column', 'column — رأسي'), OPT('column-reverse', 'column-reverse — رأسي معكوس')], 'row'),
        SEL('justify', 'المحاذاة على المحور الأساسي (justify-content)', [OPT('flex-start', 'flex-start — البداية'), OPT('center', 'center — المنتصف'), OPT('flex-end', 'flex-end — النهاية'), OPT('space-between', 'space-between — توزيع بين العناصر'), OPT('space-around', 'space-around — مسافات حول العناصر'), OPT('space-evenly', 'space-evenly — مسافات متساوية')], 'flex-start'),
        SEL('align', 'المحاذاة على المحور الفرعي (align-items)', [OPT('stretch', 'stretch — تمدد'), OPT('flex-start', 'flex-start — البداية'), OPT('center', 'center — المنتصف'), OPT('flex-end', 'flex-end — النهاية'), OPT('baseline', 'baseline — خط الأساس')], 'stretch'),
        SEL('wrap', 'الالتفاف (flex-wrap)', [OPT('nowrap', 'nowrap — سطر واحد'), OPT('wrap', 'wrap — التفاف لأسطر جديدة'), OPT('wrap-reverse', 'wrap-reverse — التفاف معكوس')], 'nowrap'),
        F('gap', 'المسافة بين العناصر gap (px)', 'range', { min: 0, max: 64, value: 16 })],
      run: function (v) {
        var css = flexCss(v.direction, v.justify, v.align, v.wrap, v.gap);
        return { text: '.container {\n  ' + css.replace(/\n/g, '\n  ') + '\n}',
          filename: 'flexbox.css', mime: 'text/css',
          preview: { type: 'flex', css: css, items: 5 } };
      } },
    { id: 'contrast-checker', cat: 'design', name: 'فاحص تباين الألوان', desc: 'نسبة تباين لون النص مع الخلفية وحكم WCAG للنص العادي والكبير بمستويي AA وAAA.',
      keywords: 'contrast checker wcag accessibility ratio تباين الوان وصولية قراءة',
      fields: [F('fg', 'لون النص', 'color', { value: '#12283A' }),
        F('bg', 'لون الخلفية', 'color', { value: '#F4EAD5' })],
      run: function (v) {
        var r = contrastRatio(v.fg, v.bg);
        function verdict(label, min, pass) {
          return label + ' (الحد الأدنى ' + fmt(min, 1) + '): ' + (pass ? 'ناجح ✓' : 'غير كافٍ ✗');
        }
        return { text: 'نسبة التباين: ' + fmt(r.ratio) + ' : 1\n' +
            verdict('النص العادي — AA', 4.5, r.aaNormal) + '\n' +
            verdict('النص الكبير — AA', 3, r.aaLarge) + '\n' +
            verdict('النص العادي — AAA', 7, r.aaaNormal) + '\n' +
            verdict('النص الكبير — AAA', 4.5, r.aaaLarge),
          note: r.aaNormal ? 'التباين كافي للنص العادي حسب WCAG AA.' :
            'التباين ضعيف للنص العادي — جرّب تغمّق لون النص أو تفتّح الخلفية. النص الكبير (18pt+ أو 14pt عريض) حدّه أقل.',
          preview: { type: 'contrast', fg: rgbToHex(parseColor(v.fg)), bg: rgbToHex(parseColor(v.bg)) } };
      } },
    { id: 'exif-remover', cat: 'design', name: 'إزالة بيانات EXIF والموقع', desc: 'إعادة ترميز الصورة على Canvas بتشيل بيانات EXIF والموقع GPS وبيانات الكاميرا من النسخة المنزّلة قبل ما تشاركها. ملحوظة: إعادة الترميز ممكن تأثر تأثير بسيط على الجودة، خصوصًا مع JPEG.',
      keywords: 'exif remover metadata gps location privacy strip ازالة بيانات موقع خصوصية صورة',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        SEL('format', 'صيغة الناتج', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG')], 'image/jpeg')],
      custom: 'exif-remover' },

    /* ---------- business / social (19) ---------- */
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
      } },
    { id: 'invoice-generator', cat: 'biz', name: 'مولّد فاتورة بسيطة', desc: 'فاتورة نصية جاهزة للنسخ أو التحميل، بالخصم وضريبة القيمة المضافة.',
      keywords: 'invoice generator bill receipt فاتورة حساب خصم ضريبة قيمة مضافة بيع',
      fields: [F('seller', 'اسم البائع / الشركة', 'text', { maxlength: 200, placeholder: 'مثال: استوديو ليمون' }),
        F('buyer', 'اسم المشتري / العميل', 'text', { maxlength: 200, placeholder: 'مثال: شركة النور' }),
        F('items', 'البنود — كل بند في سطر: الاسم, الكمية, السعر', 'textarea', { wide: true, placeholder: 'تصميم شعار, 1, 1500\nطباعة كروت, 100, 2' }),
        F('discount', 'نسبة الخصم %', 'number', { value: 0, min: 0, max: 100, step: 'any' }),
        F('vat', 'ضريبة القيمة المضافة %', 'number', { value: 14, min: 0, max: 100, step: 'any' })],
      run: function (v) {
        var r = invoiceGenerate(v.seller, v.buyer, v.items, v.vat, v.discount);
        return { text: r.text, filename: 'invoice.txt', mime: 'text/plain', note: 'الإجمالي المستحق: ' + fmt(r.total) };
      } },
    { id: 'salary-calculator', cat: 'biz', name: 'حاسبة المرتب', desc: 'حوّل مرتبك الشهري أو السنوي لأسابيع وأيام وساعات شغل فعلية.',
      keywords: 'salary calculator hourly wage monthly annual مرتب راتب أجر ساعة يومي سنوي',
      fields: [F('amount', 'المرتب', 'number', { value: 12000, min: 0, step: 'any' }),
        SEL('period', 'الفترة', [OPT('monthly', 'شهري'), OPT('annual', 'سنوي')], 'monthly'),
        F('workDays', 'أيام الشغل في الشهر', 'number', { value: 22, min: 1, max: 31, step: 'any' }),
        F('hours', 'ساعات الشغل في اليوم', 'number', { value: 8, min: 0, max: 24, step: 'any' })],
      run: function (v) {
        var r = salaryCalc(v.amount, v.period, v.workDays, v.hours);
        return { text: 'المرتب السنوي: ' + fmt(r.annual) + '\nالمرتب الشهري: ' + fmt(r.monthly) +
          '\nالأسبوعي (السنوي ÷ 52): ' + fmt(r.weekly) + '\nاليومي (' + fmt(r.workDaysPerMonth, 0) + ' يوم شغل): ' + fmt(r.daily) +
          '\nأجر الساعة (' + fmt(r.hoursPerDay) + ' ساعة/يوم): ' + fmt(r.hourly) +
          '\nأيام الشغل في السنة: ' + fmt(r.workDaysPerYear, 0) };
      } },
    { id: 'compound-savings', cat: 'biz', name: 'حاسبة الادخار المركّب', desc: 'شوف مدخراتك هتكبر إزاي بإيداع شهري وعائد مركّب شهريًا.',
      keywords: 'compound savings interest investment ادخار توفير فائدة مركبة استثمار عائد',
      fields: [F('principal', 'المبلغ الابتدائي', 'number', { value: 10000, min: 0, step: 'any' }),
        F('monthly', 'الإيداع الشهري', 'number', { value: 1000, min: 0, step: 'any' }),
        F('rate', 'العائد السنوي %', 'number', { value: 10, min: 0, max: 100, step: 'any' }),
        F('years', 'عدد السنين', 'number', { value: 5, min: 0, max: 100, step: 'any' })],
      run: function (v) {
        var r = compoundSavings(v.principal, v.monthly, v.rate, v.years);
        return { text: 'القيمة النهائية: ' + fmt(r.finalAmount) + '\nإجمالي اللي دفعته من جيبك: ' + fmt(r.deposits) +
          '\nالعائد المركّب: ' + fmt(r.interest) + '\nالمدة: ' + fmt(r.months, 0) + ' شهر بعائد سنوي ' + fmt(r.rate) + '%',
          note: 'الحساب على تركيب شهري وإيداع في آخر كل شهر — تقدير مش ضمان عائد.' };
      } },
    { id: 'break-even', cat: 'biz', name: 'حاسبة نقطة التعادل', desc: 'لازم تبيع كام وحدة عشان تغطي تكاليفك وتبدأ تكسب؟',
      keywords: 'break even point fixed variable costs نقطة تعادل تكاليف ثابتة متغيرة مشروع',
      fields: [F('fixed', 'التكاليف الثابتة', 'number', { value: 10000, min: 0, step: 'any' }),
        F('price', 'سعر بيع الوحدة', 'number', { value: 100, min: 0, step: 'any' }),
        F('variable', 'التكلفة المتغيرة للوحدة', 'number', { value: 60, min: 0, step: 'any' })],
      run: function (v) {
        var r = breakEvenCalc(v.fixed, v.price, v.variable);
        return { text: 'نقطة التعادل: ' + fmt(r.units, 0) + ' وحدة' +
          (r.units !== r.unitsExact ? ' (بالظبط ' + fmt(r.unitsExact) + ' وحدة)' : '') +
          '\nالإيراد عند التعادل: ' + fmt(r.revenue) +
          '\nهامش المساهمة للوحدة: ' + fmt(r.contributionMargin) + ' (' + fmt(r.marginPercent) + '% من سعر البيع)' };
      } },
    { id: 'roi-calculator', cat: 'biz', name: 'حاسبة العائد على الاستثمار ROI', desc: 'الربح ونسبة العائد والعائد السنوي المركّب من مبلغ ابتدائي ونهائي.',
      keywords: 'roi return on investment profit annualized عائد استثمار ربح نسبة سنوي',
      fields: [F('initial', 'المبلغ الابتدائي', 'number', { value: 10000, min: 0, step: 'any' }),
        F('final', 'المبلغ النهائي', 'number', { value: 13000, min: 0, step: 'any' }),
        F('years', 'عدد السنين', 'number', { value: 2, min: 0, max: 100, step: 'any' })],
      run: function (v) {
        var r = roiCalc(v.initial, v.final, v.years);
        return { text: (r.profit >= 0 ? 'الربح: ' : 'الخسارة: ') + fmt(Math.abs(r.profit)) +
          '\nالعائد على الاستثمار ROI: ' + fmt(r.roiPercent) + '%' +
          '\nالعائد السنوي المركّب: ' + fmt(r.annualizedPercent) + '% في السنة على ' + fmt(r.years) + ' سنة' };
      } },
    { id: 'unit-price-compare', cat: 'biz', name: 'مقارنة سعر الوحدة', desc: 'قارن عبوتين بسعر الكيلو أو اللتر أو القطعة واعرف الأرخص بجد.',
      keywords: 'unit price compare cheaper per kg liter سعر وحدة مقارنة أرخص كيلو لتر عبوة',
      fields: [F('priceA', 'سعر المنتج الأول', 'number', { value: 100, min: 0, step: 'any' }),
        F('qtyA', 'كمية المنتج الأول', 'number', { value: 2, min: 0, step: 'any' }),
        F('priceB', 'سعر المنتج الثاني', 'number', { value: 180, min: 0, step: 'any' }),
        F('qtyB', 'كمية المنتج الثاني', 'number', { value: 4, min: 0, step: 'any' }),
        F('unit', 'اسم الوحدة', 'text', { value: 'كيلو', maxlength: 30, placeholder: 'كيلو / لتر / قطعة' })],
      run: function (v) {
        var r = unitPriceCompare(v.priceA, v.qtyA, v.priceB, v.qtyB, v.unit);
        var verdict = r.cheaper === 'equal' ? 'الاتنين نفس سعر الوحدة بالظبط.'
          : 'الأرخص: المنتج ' + (r.cheaper === 'A' ? 'الأول' : 'الثاني') + ' — توفير ' + fmt(r.savingPercent) + '% في سعر الوحدة.';
        return { text: 'المنتج الأول: ' + fmt(r.perUnitA) + ' لكل ' + r.unit +
          '\nالمنتج الثاني: ' + fmt(r.perUnitB) + ' لكل ' + r.unit +
          '\nالفرق: ' + fmt(r.differencePerUnit) + ' لكل ' + r.unit + '\n' + verdict };
      } },
    { id: 'meeting-cost', cat: 'biz', name: 'حاسبة تكلفة الاجتماع', desc: 'الاجتماع ده بيكلف الشركة كام فعلًا بعدد الحضور ووقتهم؟',
      keywords: 'meeting cost calculator time money تكلفة اجتماع وقت حضور شركة',
      fields: [F('people', 'عدد الحضور', 'number', { value: 5, min: 1, max: 10000 }),
        F('hourly', 'متوسط تكلفة ساعة الشخص', 'number', { value: 150, min: 0, step: 'any' }),
        F('minutes', 'مدة الاجتماع بالدقايق', 'number', { value: 60, min: 1, max: 10080, step: 'any' })],
      run: function (v) {
        var r = meetingCostCalc(v.people, v.hourly, v.minutes);
        return { text: 'تكلفة الاجتماع الكلية: ' + fmt(r.total) +
          '\nالتكلفة في الدقيقة: ' + fmt(r.perMinute) +
          '\nنصيب الشخص الواحد: ' + fmt(r.perPerson) +
          '\n(' + fmt(r.people, 0) + ' أشخاص × ' + fmt(r.minutes) + ' دقيقة)' };
      } },
    { id: 'content-plan', cat: 'biz', name: 'خطة محتوى أسبوعية', desc: 'قالب جاهز مش AI — خطة 7 أيام بأفكار ثابتة بتتظبط على مجالك ومنصتك.',
      keywords: 'content plan calendar social media template خطة محتوى سوشيال ميديا منشورات قالب أسبوع',
      fields: [F('niche', 'مجالك أو موضوعك', 'text', { wide: true, maxlength: 120, placeholder: 'مثال: تصميم شعارات للمشاريع الصغيرة' }),
        SEL('platform', 'المنصة', [OPT('instagram', 'إنستجرام'), OPT('tiktok', 'تيك توك'), OPT('facebook', 'فيسبوك'), OPT('linkedin', 'لينكدإن'), OPT('x', 'إكس (تويتر)'), OPT('youtube', 'يوتيوب')], 'instagram'),
        F('posts', 'عدد المنشورات في الأسبوع', 'number', { value: 3, min: 1, max: 7 })],
      run: function (v) {
        var r = contentPlanGenerate(v.niche, v.platform, v.posts);
        return { text: r.text, filename: 'content-plan.txt', mime: 'text/plain', note: 'قالب جاهز مش AI — عدّله بصوتك قبل النشر.' };
      } },
    { id: 'caption-counter', cat: 'biz', name: 'عدّاد الكابشن وحدود المنصات', desc: 'حروف وكلمات وهاشتاقات ومنشنات، وكابشنك ينفع على أي منصة؟',
      keywords: 'caption counter character limit instagram tiktok linkedin كابشن حروف حد منشور هاشتاق منشن',
      fields: [F('text', 'الكابشن', 'textarea', { wide: true, placeholder: 'الصق الكابشن هنا… #مثال @حساب' })],
      run: function (v) {
        var r = captionCounter(v.text);
        var lines = ['الحروف: ' + fmt(r.chars, 0) + '\nالكلمات: ' + fmt(r.words, 0) +
          '\nالأسطر: ' + fmt(r.lines, 0) + '\nالهاشتاقات: ' + fmt(r.hashtags, 0) +
          '\nالمنشنات: ' + fmt(r.mentions, 0), '------------------------', 'حدود المنصات:'];
        r.limits.forEach(function (item) {
          lines.push(item.platform + ' (الحد ' + fmt(item.limit, 0) + '): ' +
            (item.ok ? 'ينفع — فاضل ' + fmt(item.remaining, 0) + ' حرف' : 'طويل زيادة بـ' + fmt(-item.remaining, 0) + ' حرف'));
        });
        return { text: lines.join('\n'), note: 'عدّ إكس تقريبي — الروابط والإيموجي بتتحسب عندهم بطريقة مختلفة.' };
      } },
    { id: 'email-signature', cat: 'biz', name: 'مولّد توقيع بريد إلكتروني', desc: 'توقيع HTML بسيط ونسخة نصية عادية، جاهزين للنسخ في إعدادات بريدك.',
      keywords: 'email signature generator html توقيع بريد ايميل اسم شركة تليفون',
      fields: [F('name', 'الاسم', 'text', { maxlength: 100, placeholder: 'مثال: محمود زكريا' }),
        F('title', 'المسمى الوظيفي (اختياري)', 'text', { maxlength: 100, placeholder: 'مثال: مدير فني' }),
        F('company', 'الشركة (اختياري)', 'text', { maxlength: 100 }),
        F('phone', 'رقم التليفون (اختياري)', 'tel', { dir: 'ltr', maxlength: 30, placeholder: '+20 1xx xxx xxxx' }),
        F('email', 'البريد الإلكتروني (اختياري)', 'email', { dir: 'ltr', maxlength: 254, placeholder: 'name@example.com' }),
        F('website', 'الموقع (اختياري)', 'url', { dir: 'ltr', maxlength: 300, placeholder: 'example.com' })],
      run: function (v) {
        var r = emailSignatureGenerate(v.name, v.title, v.company, v.phone, v.email, v.website);
        return { text: r.text, filename: 'email-signature.txt', mime: 'text/plain' };
      } },
    { id: 'working-days', cat: 'biz', name: 'حاسبة أيام الشغل', desc: 'عدد أيام الشغل الفعلية بين تاريخين، من غير الإجازة الأسبوعية.',
      keywords: 'working days calculator business days weekend أيام شغل عمل إجازة أسبوعية تاريخ',
      fields: [F('start', 'تاريخ البداية', 'date'),
        F('end', 'تاريخ النهاية', 'date'),
        SEL('weekend', 'الإجازة الأسبوعية', [OPT('fri-sat', 'الجمعة والسبت'), OPT('sat-sun', 'السبت والأحد'), OPT('none', 'مفيش إجازة أسبوعية')], 'fri-sat')],
      run: function (v) {
        var r = workingDaysCalc(v.start, v.end, v.weekend);
        return { text: 'إجمالي الأيام (شامل يومي البداية والنهاية): ' + fmt(r.total, 0) +
          '\nأيام الإجازة الأسبوعية: ' + fmt(r.weekendDays, 0) +
          '\nأيام الشغل: ' + fmt(r.workingDays, 0),
          note: 'الإجازات الرسمية مش محسوبة — دي إجازة أسبوعية بس.' };
      } },
    { id: 'overtime-calculator', cat: 'biz', name: 'حاسبة الأجر الإضافي', desc: 'أجر الساعات العادية والإضافية بمعامل 1.5 أو 2 أو معامل خاص.',
      keywords: 'overtime calculator pay extra hours أجر إضافي ساعات زيادة مرتب معامل',
      fields: [F('rate', 'أجر الساعة', 'number', { value: 100, min: 0, step: 'any' }),
        F('regular', 'ساعات الشغل العادية', 'number', { value: 160, min: 0, max: 744, step: 'any' }),
        F('overtime', 'ساعات الإضافي', 'number', { value: 10, min: 0, max: 744, step: 'any' }),
        SEL('multiplier', 'معامل الإضافي', [OPT('1.5', '1.5×'), OPT('2', '2×'), OPT('custom', 'معامل خاص')], '1.5'),
        F('customMultiplier', 'المعامل الخاص (لو اخترته)', 'number', { value: 1.25, min: 0, max: 10, step: 'any' })],
      run: function (v) {
        var r = overtimeCalc(v.rate, v.regular, v.overtime, v.multiplier, v.customMultiplier);
        return { text: 'أجر الساعات العادية: ' + fmt(r.regularPay) +
          '\nأجر ساعة الإضافي (' + fmt(r.multiplier) + '×): ' + fmt(r.overtimeRate) +
          '\nأجر الإضافي: ' + fmt(r.overtimePay) +
          '\nالإجمالي: ' + fmt(r.total) + ' عن ' + fmt(r.totalHours) + ' ساعة' };
      } },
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
        } else if (spec.type === 'radius') {
          var rstage = el('div', 'tools-shadow-stage');
          var rdemo = el('div', 'tools-radius-demo');
          rdemo.style.borderRadius = spec.css;
          rstage.appendChild(rdemo);
          preview.appendChild(rstage);
        } else if (spec.type === 'flex') {
          var fbox = el('div', 'tools-flex-demo');
          fbox.style.cssText = spec.css;
          for (var fi = 1; fi <= (spec.items || 3); fi++) fbox.appendChild(el('span', null, String(fi)));
          preview.appendChild(fbox);
        } else if (spec.type === 'contrast') {
          var crow = el('div', 'tools-contrast-row');
          var c1 = el('div', 'tools-contrast-box', 'نص تجريبي Aa');
          c1.style.background = spec.bg; c1.style.color = spec.fg;
          var c2 = el('div', 'tools-contrast-box', 'نص تجريبي Aa');
          c2.style.background = spec.fg; c2.style.color = spec.bg;
          crow.appendChild(c1); crow.appendChild(c2);
          preview.appendChild(crow);
        } else if (spec.type === 'svgimg') {
          var sbox = el('div', 'pv-box');
          var simg = document.createElement('img');
          simg.alt = 'معاينة';
          simg.src = URL.createObjectURL(new Blob([spec.svg], { type: 'image/svg+xml' }));
          simg.addEventListener('load', function () { URL.revokeObjectURL(simg.src); }, { once: true });
          sbox.appendChild(simg);
          preview.appendChild(sbox);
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
          imageState.fileSize = file.size;
          URL.revokeObjectURL(url);
          done();
        };
        img.onerror = function () { URL.revokeObjectURL(url); showError('مش قادر أقرأ الصورة دي — جرّب صيغة تانية.'); };
        img.src = url;
      }
      function fmtBytes(n) {
        if (n == null) return '—';
        if (n < 1024) return n + ' بايت';
        if (n < 1024 * 1024) return fmt(n / 1024, 1) + ' KB';
        return fmt(n / 1024 / 1024, 2) + ' MB';
      }
      function canvasToResult(canvas, format, suffix, quality, extra) {
        var ext = format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';
        result.filename = imageState.name + suffix + '.' + ext;
        result.mime = format;
        var base = 'الصورة جاهزة بمقاس ' + canvas.width + '×' + canvas.height + ' — اضغط «حمّل النتيجة» لحفظها بصيغة ' + ext.toUpperCase() + '.';
        result.text = base;
        output.textContent = base;
        renderPreview({ type: 'canvas', canvas: canvas });
        canvas.toBlob(function (blob) {
          result.blob = blob;
          var lines = [base];
          if (imageState.fileSize != null) lines.push('الحجم الأصلي: ' + fmtBytes(imageState.fileSize));
          if (blob) lines.push('حجم النتيجة: ' + fmtBytes(blob.size) +
            (imageState.fileSize ? ' (' + (blob.size < imageState.fileSize
              ? 'أصغر بنسبة ' + fmt((1 - blob.size / imageState.fileSize) * 100, 0) + '%'
              : 'أكبر من الأصلي — جرّب جودة أقل أو صيغة تانية') + ')' : ''));
          if (extra) lines.push(extra);
          result.text = lines.join('\n');
          output.textContent = result.text;
        }, format, quality == null ? 0.92 : quality);
      }
      function drawToCanvas(img, w, h, bg, sx, sy, sw, sh) {
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w)); canvas.height = Math.max(1, Math.round(h));
        var ctx = canvas.getContext('2d');
        if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height); }
        ctx.drawImage(img, sx || 0, sy || 0, sw || img.naturalWidth, sh || img.naturalHeight, 0, 0, canvas.width, canvas.height);
        return canvas;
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
        if (tool.custom === 'placeholder-image') {
          var pw = Math.round(num(v.width, 'العرض')), ph = Math.round(num(v.height, 'الارتفاع'));
          if (pw < 1 || ph < 1 || pw > 4000 || ph > 4000) { showError('المقاس لازم يكون بين 1 و4000 بكسل.'); return; }
          clearError();
          imageState.name = 'placeholder'; imageState.fileSize = null;
          var pcanvas = document.createElement('canvas');
          pcanvas.width = pw; pcanvas.height = ph;
          var pctx = pcanvas.getContext('2d');
          pctx.fillStyle = v.bg; pctx.fillRect(0, 0, pw, ph);
          pctx.strokeStyle = v.fg; pctx.globalAlpha = 0.35; pctx.lineWidth = Math.max(2, pw / 200);
          pctx.strokeRect(pctx.lineWidth, pctx.lineWidth, pw - pctx.lineWidth * 2, ph - pctx.lineWidth * 2);
          pctx.globalAlpha = 1; pctx.fillStyle = v.fg;
          pctx.textAlign = 'center'; pctx.textBaseline = 'middle';
          var label = String(v.text || '').trim() || (pw + '×' + ph);
          pctx.font = '800 ' + Math.max(14, Math.min(pw, ph) / 8) + 'px Cairo, sans-serif';
          pctx.fillText(label, pw / 2, ph / 2, pw * 0.92);
          canvasToResult(pcanvas, 'image/png', '-' + pw + 'x' + ph);
          return;
        }
        if (tool.custom === 'image-to-base64') {
          if (!v.file) { output.textContent = ''; renderPreview(null); return; }
          if (v.file.size > 10 * 1024 * 1024) { showError('الصورة أكبر من 10MB — الـBase64 هيبقى ضخم جدًا. صغّرها الأول بأداة ضغط الصور.'); return; }
          if (!/^image\//.test(v.file.type)) { showError('الملف ده مش صورة.'); return; }
          if (imageState.b64File === v.file) return;
          imageState.b64File = v.file;
          clearError();
          var reader = new FileReader();
          reader.onload = function () {
            var dataUrl = String(reader.result || '');
            result.blob = null;
            result.filename = (v.file.name.replace(/\.[^.]*$/, '') || 'image') + '-base64.txt';
            result.mime = 'text/plain';
            result.text = dataUrl;
            output.textContent = dataUrl.slice(0, 600) + '…\n\n(المعاينة مختصرة — النسخ والتحميل بياخدوا النص كامل: ' +
              fmt(dataUrl.length, 0) + ' حرف، أكبر من الصورة الأصلية بحوالي الثلث.)';
            var img = document.createElement('img');
            img.alt = 'معاينة الصورة'; img.src = dataUrl;
            var box = el('div', 'pv-box'); box.appendChild(img);
            preview.replaceChildren(box);
          };
          reader.onerror = function () { showError('مش قادر أقرأ الملف ده.'); };
          reader.readAsDataURL(v.file);
          return;
        }
        if (tool.custom === 'svg-to-png') {
          var doSvg = function (svgText) {
            var clean = String(svgText || '')
              .replace(/<script[\s\S]*?<\/script\s*>/gi, '')
              .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, '')
              .replace(/(href|xlink:href)\s*=\s*("javascript:[^"]*"|'javascript:[^']*')/gi, '');
            if (!/<svg[\s>]/i.test(clean)) { showError('النص ده مش SVG صالح — الصق كود يبدأ بـ <svg.'); return; }
            var targetW = Math.round(num(v.width, 'العرض'));
            if (targetW < 1 || targetW > 4000) { showError('العرض لازم يكون بين 1 و4000 بكسل.'); return; }
            clearError();
            var url = URL.createObjectURL(new Blob([clean], { type: 'image/svg+xml' }));
            var simg = new Image();
            simg.onload = function () {
              var ratio = (simg.naturalHeight || targetW) / (simg.naturalWidth || targetW);
              var canvas = document.createElement('canvas');
              canvas.width = targetW; canvas.height = Math.max(1, Math.round(targetW * ratio));
              var ctx = canvas.getContext('2d');
              if (!v.transparent) { ctx.fillStyle = v.bg; ctx.fillRect(0, 0, canvas.width, canvas.height); }
              ctx.drawImage(simg, 0, 0, canvas.width, canvas.height);
              URL.revokeObjectURL(url);
              imageState.name = 'svg-image'; imageState.fileSize = null;
              canvasToResult(canvas, 'image/png', '-' + targetW, null, 'اتشالت أي سكربتات من الـSVG قبل التحويل، واتعالج كصورة بس.');
            };
            simg.onerror = function () { URL.revokeObjectURL(url); showError('مش قادر أقرأ الـSVG ده — تأكد إنه كود سليم وفيه أبعاد أو viewBox.'); };
            simg.src = url;
          };
          if (v.file) {
            if (v.file.size > 5 * 1024 * 1024) { showError('ملف الـSVG أكبر من 5MB.'); return; }
            v.file.text().then(doSvg).catch(function () { showError('مش قادر أقرأ الملف.'); });
          } else if (String(v.svg || '').trim()) doSvg(v.svg);
          else { output.textContent = ''; renderPreview(null); }
          return;
        }
        if (['image-filters', 'image-rotator', 'image-compressor', 'image-resizer', 'image-converter', 'image-cropper', 'exif-remover'].indexOf(tool.custom) >= 0) {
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
            } else if (tool.custom === 'image-compressor') {
              var ccanvas = drawToCanvas(img, img.naturalWidth, img.naturalHeight,
                v.format === 'image/jpeg' ? '#ffffff' : null);
              canvasToResult(ccanvas, v.format, '-compressed', Number(v.quality) / 100,
                v.format === 'image/png' ? 'ملحوظة: PNG ضغطه محدود — جرّب WebP أو JPEG لحجم أصغر بكتير.' : null);
            } else if (tool.custom === 'image-resizer') {
              var tw, th;
              if (v.preset && v.preset !== 'custom') {
                var parts = v.preset.split('x'); tw = Number(parts[0]); th = Number(parts[1]);
              } else {
                tw = Math.round(num(v.width, 'العرض')); th = Math.round(num(v.height, 'الارتفاع'));
                if (v.keepRatio) {
                  if (tw > 0 && !(th > 0)) th = Math.round(tw * img.naturalHeight / img.naturalWidth);
                  else if (th > 0 && !(tw > 0)) tw = Math.round(th * img.naturalWidth / img.naturalHeight);
                  else if (tw > 0 && th > 0) th = Math.round(tw * img.naturalHeight / img.naturalWidth);
                }
              }
              if (!(tw >= 1) || !(th >= 1) || tw > 8000 || th > 8000) { showError('المقاس لازم يكون بين 1 و8000 بكسل.'); return; }
              canvasToResult(drawToCanvas(img, tw, th, v.format === 'image/jpeg' ? '#ffffff' : null),
                v.format, '-' + tw + 'x' + th);
            } else if (tool.custom === 'image-converter') {
              canvasToResult(drawToCanvas(img, img.naturalWidth, img.naturalHeight,
                v.format === 'image/jpeg' ? v.bg : null), v.format, '-converted', null,
                v.format === 'image/jpeg' ? 'الشفافية اتملت بلون الخلفية اللي اخترته، لأن JPEG مبيعرفش الشفافية.' : null);
            } else if (tool.custom === 'image-cropper') {
              var ratioParts = String(v.aspect).split(':');
              var target = Number(ratioParts[0]) / Number(ratioParts[1]);
              var srcRatio = img.naturalWidth / img.naturalHeight;
              var sw, sh, sx, sy;
              if (srcRatio > target) { sh = img.naturalHeight; sw = Math.round(sh * target); sx = Math.round((img.naturalWidth - sw) / 2); sy = 0; }
              else { sw = img.naturalWidth; sh = Math.round(sw / target); sx = 0; sy = Math.round((img.naturalHeight - sh) / 2); }
              canvasToResult(drawToCanvas(img, sw, sh, v.format === 'image/jpeg' ? '#ffffff' : null, sx, sy, sw, sh),
                v.format, '-crop-' + String(v.aspect).replace(':', 'x'), null, 'قص من المنتصف بنسبة ' + v.aspect + '.');
            } else if (tool.custom === 'exif-remover') {
              canvasToResult(drawToCanvas(img, img.naturalWidth, img.naturalHeight,
                v.format === 'image/jpeg' ? '#ffffff' : null), v.format, '-clean', null,
                'اتعاد ترميز الصورة على canvas، فبيانات EXIF (الموقع، الكاميرا، الوقت) اتشالت. الأبعاد زي ما هي.');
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
      var updateToken = 0;
      async function update() {
        var token = ++updateToken;
        var v = values();
        if (tool.custom) { runCustom(v); return; }
        try {
          var r = (await tool.run(v)) || {};
          if (token !== updateToken) return;
          clearError();
          result = {
            text: r.text || '',
            filename: r.filename || tool.id + '.txt',
            mime: r.mime || 'text/plain',
            blob: null
          };
          output.textContent = result.text.length > 20000
            ? result.text.slice(0, 20000) + '\n… (المعاينة مختصرة — النسخ والتحميل كاملين)'
            : result.text;
          renderPreview(r.preview || null);
          if (r.note) flashCopied(r.note);
        } catch (e) {
          if (token !== updateToken) return;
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
      hashtagGenerate: hashtagGenerate,
      loremGenerate, findReplaceText, extractContacts, removeDiacriticsText, convertArabicDigits, numberToWordsAr, textDiffLines, keywordDensity, linePrefixSuffix, wrapTextLines, morseConvert, splitSentencesText, devCap, parseCron, cronExplain, cronFormatDate, sqlFormat, xmlFormat, jsonPathQuery, hashText, ipSubnet, chmodConvert, chmodDescribeDigit, httpStatusInfo, mimeLookup, userAgentParse, queryStringParse, markdownTable, htmlToText, cssFormat, utilPad2, utilIsInt, utilFmtNum, utilGcd, utilCheckRange, bmiCalc, aspectRatioCalc, randomPickWinner, randomNumbers, tzLabel, tzParts, tzOffsetMs, tzFormat, timezoneConvert, utilParseDate, hijriParts, hijriTupleCompare, hijriFromGregorian, gregorianFromHijri, tipCalc, fuelCostCalc, electricityCostCalc, cookingConvert, paperSizeCalc, baseConvert, toRoman, fromRoman, romanConvert, primeCheck, primesUpTo, quadraticSolve, quadraticRootText, contrastRatio, radiusCss, flexCss, mashrabiyaSvg, placeholderDims, invoiceGenerate, salaryCalc, compoundSavings, breakEvenCalc, roiCalc, unitPriceCompare, meetingCostCalc, contentPlanGenerate, captionCounter, emailSignatureGenerate, workingDaysCalc, overtimeCalc
    }
  };
});
