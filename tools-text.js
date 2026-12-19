/* AI BOX tools — category module: text. Lazy-loaded by tools.js core on first use.
   Classic script; registers into AIBOX_TOOL_MODULES. No network, no AI, no signup.
   User input is only ever written with textContent — never innerHTML. */
(function (root, factory) {
  var api = factory(root && root.AIBOX_HELPERS);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.AIBOX_TOOL_MODULES = root.AIBOX_TOOL_MODULES || {};
    root.AIBOX_TOOL_MODULES['text'] = api;
  }
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var err = H.err, needText = H.needText, num = H.num, fmt = H.fmt, graphemes = H.graphemes;
  var F = H.F, SEL = H.SEL, OPT = H.OPT;
  var slugify = H.slugify, htmlEntitiesEncode = H.htmlEntitiesEncode, htmlEntitiesDecode = H.htmlEntitiesDecode;
  var parseCsv = H.parseCsv, csvCell = H.csvCell, jsonParseFriendly = H.jsonParseFriendly;
  var secureRandomInt = H.secureRandomInt, capText = H.capText;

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
  /* ---- text tools (batch 3) ---- */
  function txTokens(s) {
    return String(s).toLowerCase().replace(/[\u0640\u064B-\u0655\u0670]/g, '')
      .match(/[\u0621-\u064A\u066E-\u06D3a-z][\u0621-\u064A\u066E-\u06D3a-z0-9]*/g) || [];
  }
  function extractiveSummarize(text, count) {
    var s = txCapText(text, 'النص المراد تلخيصه');
    var c = Math.round(num(count == null || count === '' ? 3 : count, 'عدد جمل الملخص'));
    if (c < 1 || c > 20) err('عدد جمل الملخص لازم يكون بين 1 و20.');
    var sentences = (s.replace(/\s+/g, ' ').match(/[^.!؟?…]+[.!؟?…]*/g) || [])
      .map(function (x) { return x.trim(); }).filter(function (x) { return txTokens(x).length >= 2; });
    if (sentences.length < 2) err('التلخيص محتاج نص فيه جملتين على الأقل — الصق فقرة أو مقال أطول.');
    if (c >= sentences.length) {
      return { text: sentences.join(' '), total: sentences.length, selected: sentences.length, all: true };
    }
    var freq = {}, maxFreq = 1;
    sentences.forEach(function (sent) {
      txTokens(sent).forEach(function (w) {
        if (w.length < 3 || TX_STOPWORDS[w]) return;
        freq[w] = (freq[w] || 0) + 1;
        if (freq[w] > maxFreq) maxFreq = freq[w];
      });
    });
    var scored = sentences.map(function (sent, idx) {
      var words = txTokens(sent).filter(function (w) { return w.length >= 3 && !TX_STOPWORDS[w]; });
      var score = 0;
      words.forEach(function (w) { score += (freq[w] || 0) / maxFreq; });
      score = words.length ? score / Math.sqrt(words.length) : 0;
      if (idx === 0) score *= 1.15; /* lead sentence usually carries the topic */
      return { sent: sent, idx: idx, score: score };
    });
    var picked = scored.slice().sort(function (a, b) { return b.score - a.score || a.idx - b.idx; })
      .slice(0, c).sort(function (a, b) { return a.idx - b.idx; });
    return {
      text: picked.map(function (p) { return p.sent; }).join(' '),
      total: sentences.length, selected: c, all: false
    };
  }

  var TX_FRANCO_DIGRAPHS = { sh: 'ش', kh: 'خ', th: 'ث', dh: 'ذ', gh: 'غ', ch: 'تش' };
  var TX_FRANCO_MAP = {
    a: 'ا', b: 'ب', c: 'ك', d: 'د', e: 'ي', f: 'ف', g: 'ج', h: 'ه', i: 'ي', j: 'ج',
    k: 'ك', l: 'ل', m: 'م', n: 'ن', o: 'و', p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت',
    u: 'و', v: 'ف', w: 'و', x: 'كس', y: 'ي', z: 'ز',
    '2': 'ء', '3': 'ع', '5': 'خ', '6': 'ط', '7': 'ح', '8': 'غ', '9': 'ص'
  };
  var TX_FRANCO_APOS = { '3': 'غ', '6': 'ظ', '7': 'خ', '9': 'ض' };
  function francoToArabic(text) {
    var s = txCapText(text, 'نص الفرانكو');
    if (!/[a-zA-Z235-9]/.test(s)) err('اكتب نص فرانكو بحروف لاتينية وأرقام زي: ana raye7 el madrasa bokra.');
    var out = '', i = 0, ch, pair;
    while (i < s.length) {
      ch = s.charAt(i);
      if (TX_FRANCO_APOS[ch] && (s.charAt(i + 1) === "'" || s.charAt(i + 1) === '’')) {
        out += TX_FRANCO_APOS[ch]; i += 2; continue;
      }
      pair = s.slice(i, i + 2).toLowerCase();
      var atWordStart = i === 0 || /\s/.test(s.charAt(i - 1));
      if (pair === 'el' && atWordStart && !/[a-zA-Z]/.test(s.charAt(i + 2))) {
        out += 'ال'; i += 2; continue;
      }
      if (TX_FRANCO_DIGRAPHS[pair]) { out += TX_FRANCO_DIGRAPHS[pair]; i += 2; continue; }
      var lower = ch.toLowerCase();
      if (/[aeiou]/.test(lower) && s.charAt(i + 1).toLowerCase() === lower) {
        out += TX_FRANCO_MAP[lower]; i += 2; continue; /* doubled vowel = one long vowel */
      }
      if (lower === 'e') { out += atWordStart ? 'ا' : ''; i++; continue; } /* kasra, usually unwritten */
      if (TX_FRANCO_MAP[lower] != null && /[a-z235-9]/.test(lower)) out += TX_FRANCO_MAP[lower];
      else out += ch;
      i++;
    }
    return out;
  }

  var TX_TRANSLIT_MAP = {
    'ا': 'a', 'أ': 'a', 'إ': 'i', 'آ': 'a', 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j',
    'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh',
    'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': "'", 'غ': 'gh', 'ف': 'f', 'ق': 'q',
    'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'y', 'ة': 'a',
    'ى': 'a', 'ؤ': 'w', 'ئ': 'y', 'ء': "'", 'پ': 'p', 'چ': 'ch', 'گ': 'g', 'ڤ': 'v',
    '\u064B': 'an', '\u064C': 'un', '\u064D': 'in', '\u064E': 'a', '\u064F': 'u',
    '\u0650': 'i', '\u0652': '', '\u0670': 'a', '\u0640': ''
  };
  function arabicTransliterate(text) {
    var s = txCapText(text, 'النص العربي');
    if (!/[\u0621-\u064A\u066E-\u06D3]/.test(s)) err('اكتب نص عربي عشان نحوّله لحروف لاتينية — مثال: السلام عليكم.');
    var out = '', lastChunk = '';
    graphemes(s).forEach(function (g) {
      var chars = Array.from(g), chunk = '';
      chars.forEach(function (ch) {
        if (ch === '\u0651') chunk += lastChunk; /* shadda doubles the previous consonant */
        else if (TX_TRANSLIT_MAP[ch] != null) chunk += TX_TRANSLIT_MAP[ch];
        else if (/[\u064B-\u0655\u06D6-\u06ED]/.test(ch)) chunk += '';
        else chunk += ch;
      });
      out += chunk;
      if (/^[a-z']+$/.test(chunk)) lastChunk = chunk;
    });
    return out;
  }

  function removeEmojiLinks(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    if (!opts.emoji && !opts.links && !opts.mentions && !opts.hashtags) {
      err('علّم على حاجة واحدة على الأقل عايز تشيلها: إيموجي أو روابط أو منشن أو هاشتاج.');
    }
    var counts = { emoji: 0, links: 0, mentions: 0, hashtags: 0 };
    var out = s;
    if (opts.links) {
      out = out.replace(/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi, function () { counts.links++; return ' '; });
    }
    if (opts.mentions) {
      out = out.replace(/(?<![\p{L}\p{N}_.])@[\p{L}\p{N}_]+/gu, function () { counts.mentions++; return ' '; });
    }
    if (opts.hashtags) {
      out = out.replace(/#[\p{L}\p{N}_]+/gu, function () { counts.hashtags++; return ' '; });
    }
    if (opts.emoji) {
      var emojiRe = /(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;
      out = out.replace(emojiRe, function () { counts.emoji++; return ' '; });
      out = out.replace(/[\uFE0F\u200D]/g, '');
    }
    out = out.split('\n').map(function (line) {
      return line.replace(/[ \t]{2,}/g, ' ').replace(/ ([،؛؟!.:…»)\]])/g, '$1').trim();
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    counts.total = counts.emoji + counts.links + counts.mentions + counts.hashtags;
    return { text: out, counts: counts };
  }

  function paragraphFormat(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var paragraphs = s.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/);
    var merged = 0, outParas = [];
    paragraphs.forEach(function (para) {
      var lines = para.split('\n').map(function (l) { return l.replace(/[ \t]+/g, ' ').trim(); })
        .filter(function (l) { return l; });
      if (!lines.length) return;
      merged += lines.length - 1;
      var joined = lines[0];
      for (var i = 1; i < lines.length; i++) {
        if (opts.removeHyphenation !== false && /[a-zA-Z]-$/.test(joined) && /^[a-z]/.test(lines[i])) {
          joined = joined.slice(0, -1) + lines[i]; /* word split by PDF hyphenation */
        } else {
          joined += ' ' + lines[i];
        }
      }
      outParas.push(joined);
    });
    if (!outParas.length) err('اكتب النص المكسور الأسطر الأول.');
    return { text: outParas.join('\n\n'), paragraphs: outParas.length, linesMerged: merged };
  }

  function markdownStrip(text) {
    var s = txCapText(text, 'نص الـ Markdown');
    var out = s.replace(/\r\n?/g, '\n');
    out = out.replace(/^```[^\n]*\n([\s\S]*?)^```[ \t]*$/gm, '$1'); /* fenced code keeps its content */
    out = out.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1'); /* image -> alt text */
    out = out.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'); /* link -> its text */
    out = out.replace(/\[([^\]]+)\]\[[^\]]*\]/g, '$1'); /* reference link */
    out = out.replace(/`([^`]+)`/g, '$1'); /* inline code */
    out = out.replace(/(\*\*|__)([\s\S]+?)\1/g, '$2');
    out = out.replace(/~~([\s\S]+?)~~/g, '$1');
    out = out.replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1$2');
    out = out.replace(/(^|[^_\w])_([^_\n]+)_/g, '$1$2');
    out = out.replace(/^#{1,6}(?:[ \t]+|$)/gm, '');
    out = out.replace(/^>[ \t]?/gm, '');
    out = out.replace(/^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, ''); /* horizontal rule */
    out = out.replace(/^[ \t]*[-*+][ \t]+/gm, '');
    out = out.replace(/^[ \t]*\d+[.)][ \t]+/gm, '');
    out = out.replace(/^[ \t]*\|?[\s:|-]+\|[\s:|-]*$/gm, ''); /* table separator row */
    out = out.split('\n').map(function (line) {
      if (line.indexOf('|') >= 0 && /^\s*\|/.test(line)) {
        return line.replace(/^\s*\||\|\s*$/g, '').split('|')
          .map(function (c) { return c.trim(); }).join(' — ');
      }
      return line;
    }).join('\n');
    out = out.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
    out = out.replace(/\\([\\`*_{}[\]()#+\-.!|>])/g, '$1');
    out = out.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (!out) err('بعد إزالة التنسيق مفيش نص صافي فاضل — راجع المدخلات.');
    return out;
  }

  function txNormalizeWord(w, caseInsensitive) {
    var n = w.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '')
      .replace(/[\u0640\u064B-\u0655\u0670]/g, '');
    return caseInsensitive ? n.toLowerCase() : n;
  }
  function duplicateWordRemove(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var parts = s.split(/(\s+)/); /* odd indexes are separators */
    var out = [], removed = 0, prevKey = null;
    for (var i = 0; i < parts.length; i += 2) {
      var word = parts[i], sep = i > 0 ? parts[i - 1] : '';
      var key = txNormalizeWord(word, opts.caseInsensitive !== false);
      if (key && prevKey === key && sep.indexOf('\n') < 0) { removed++; continue; }
      if (out.length) out.push(sep);
      out.push(word);
      if (key) prevKey = key;
    }
    return { text: out.join(''), removed: removed };
  }

  function punctuationFix(text) {
    var s = txCapText(text);
    var changes = 0;
    function rep(re, replacement) {
      s = s.replace(re, function () {
        changes++;
        var args = Array.prototype.slice.call(arguments);
        if (typeof replacement === 'function') return replacement.apply(null, args);
        return replacement.replace(/\$(\d)/g, function (m, d) { return args[Number(d)] || ''; });
      });
    }
    rep(/\.{3,}/g, '…');
    rep(/"([^"\n]+)"/g, '«$1»');
    rep(/([^\s«])«/g, '$1 «');
    rep(/«[ \t]+/g, '«');
    rep(/[ \t]+»/g, '»');
    rep(/»(?=[\u0621-\u064Aa-zA-Z])/g, '» ');
    rep(/([\u0621-\u064A])[ \t]*,[ \t]*/g, '$1، ');
    rep(/([\u0621-\u064A])[ \t]*;[ \t]*/g, '$1؛ ');
    rep(/[ \t]+([،؛؟!.:…»)\]])/g, '$1');
    rep(/([،؛؟!…])(?=[\u0621-\u064Aa-zA-Z])/g, '$1 ');
    rep(/([.:])(?=[\u0621-\u064Aa-zA-Z])/g, '$1 ');
    rep(/[ \t]{2,}/g, ' ');
    s = s.split('\n').map(function (l) { return l.trim(); }).join('\n').trim();
    return { text: s, changes: changes };
  }

  function extractNumbersStats(text) {
    var s = txCapText(text);
    var normalized = s.replace(/[٠-٩۰-۹]/g, function (d) {
      var i = '٠١٢٣٤٥٦٧٨٩'.indexOf(d);
      return String(i >= 0 ? i : '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    }).replace(/٫/g, '.').replace(/٬/g, ',');
    var re = /(?<![\d.])-?(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\d+,\d+)/g;
    var numbers = [], m;
    while ((m = re.exec(normalized))) {
      var raw = m[0], value;
      if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) value = Number(raw.replace(/,/g, ''));
      else value = Number(raw.replace(',', '.'));
      if (isFinite(value)) numbers.push(value);
      if (numbers.length > 10000) err('الأرقام في النص أكتر من 10,000 رقم — قسّم النص على دفعات.');
    }
    if (!numbers.length) err('مش لاقي أي أرقام في النص ده.');
    var sum = numbers.reduce(function (a, b) { return a + b; }, 0);
    return {
      numbers: numbers, count: numbers.length, sum: sum,
      average: sum / numbers.length,
      min: Math.min.apply(null, numbers), max: Math.max.apply(null, numbers)
    };
  }

  function charFrequency(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var counts = {}, order = {}, total = 0, seq = 0;
    graphemes(s).forEach(function (g) {
      if (!opts.includeSpaces && /^\s+$/.test(g)) return;
      var key = opts.caseInsensitive === false ? g : g.toLowerCase();
      if (!counts[key]) { counts[key] = 0; order[key] = seq++; }
      counts[key]++; total++;
    });
    if (!total) err('مفيش حروف تتحسب — اكتب نص فيه حروف (المسافات مستبعدة افتراضيًا).');
    var rows = Object.keys(counts).map(function (ch) {
      return { char: ch, count: counts[ch], pct: counts[ch] / total * 100, first: order[ch] };
    }).sort(function (a, b) { return b.count - a.count || a.first - b.first; });
    return { rows: rows.slice(0, 20), total: total, distinct: rows.length };
  }

  function palindromeCheck(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var normalized = s;
    if (opts.ignoreDiacritics !== false) {
      normalized = normalized.replace(/[\u0640\u064B-\u0655\u0670\u06D6-\u06ED]/g, '');
    }
    if (opts.ignorePunctuation !== false) {
      normalized = normalized.replace(/[^\p{L}\p{N}]/gu, '');
    } else {
      normalized = normalized.replace(/\s+/g, '');
    }
    if (opts.caseInsensitive !== false) normalized = normalized.toLowerCase();
    if (!normalized) err('بعد تجاهل المسافات والترقيم مفيش حروف فاضلة للفحص — اكتب نص فيه حروف.');
    var reversed = graphemes(normalized).reverse().join('');
    return { isPalindrome: normalized === reversed, normalized: normalized, reversed: reversed };
  }

  function textRepeat(text, count, separator) {
    var s = String(text == null ? '' : text);
    if (!s) err('اكتب النص اللي عايز تكرره الأول.');
    if (s.length > 10000) err('النص نفسه طويل زيادة — الحد الأقصى 10,000 حرف قبل التكرار.');
    var c = Math.round(num(count == null || count === '' ? 5 : count, 'عدد مرات التكرار'));
    if (c < 1 || c > 10000) err('عدد مرات التكرار لازم يكون بين 1 و10,000.');
    var sep = separator == null ? '\n' : String(separator);
    if (sep.length > 100) err('الفاصل طويل زيادة — الحد الأقصى 100 حرف.');
    var outputLength = s.length * c + sep.length * (c - 1);
    if (outputLength > 200000) {
      err('الناتج هيبقى ' + fmt(outputLength, 0) + ' حرف — أكبر من الحد الأقصى 200,000 حرف. قلّل العدد أو قصّر النص.');
    }
    var parts = [];
    for (var i = 0; i < c; i++) parts.push(s);
    return { text: parts.join(sep), count: c, outputLength: outputLength };
  }
  /* ---- text tools (batch 300) ---- */
  var TX_PLATFORMS = [
    { id: 'x', label: 'X (تويتر)', limit: 280 },
    { id: 'instagram', label: 'إنستجرام (كابشن)', limit: 2200 },
    { id: 'facebook', label: 'فيسبوك (منشور)', limit: 63206 },
    { id: 'linkedin', label: 'لينكدإن (منشور)', limit: 3000 },
    { id: 'tiktok', label: 'تيك توك (كابشن)', limit: 2200 }
  ];
  function platformCharCount(text) {
    var s = txCapText(text);
    var count = graphemes(s).length;
    return {
      count: count,
      rows: TX_PLATFORMS.map(function (p) {
        return { id: p.id, label: p.label, limit: p.limit,
          remaining: p.limit - count, over: Math.max(0, count - p.limit), ok: count <= p.limit };
      })
    };
  }

  function duplicateParagraphs(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var paras = s.split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean);
    if (!paras.length) err('اكتب نص فيه فقرات الأول.');
    var counts = {}, order = {}, display = {};
    paras.forEach(function (p, i) {
      var norm = p.replace(/\s+/g, ' ');
      var key = opts.ignoreCase ? norm.toLowerCase() : norm;
      if (!Object.prototype.hasOwnProperty.call(counts, key)) {
        counts[key] = 0; order[key] = i; display[key] = norm;
      }
      counts[key]++;
    });
    var duplicates = Object.keys(counts).filter(function (k) { return counts[k] > 1; })
      .map(function (k) { return { text: display[k], count: counts[k], firstIndex: order[k] }; })
      .sort(function (a, b) { return b.count - a.count || a.firstIndex - b.firstIndex; });
    return { total: paras.length, unique: Object.keys(counts).length, duplicates: duplicates };
  }

  function headingsOutline(text) {
    var s = txCapText(text);
    var lines = s.split('\n');
    var headings = [];
    function clean(t) {
      return t.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
    }
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var md = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
      if (md) { headings.push({ level: md[1].length, text: clean(md[2]), line: i + 1 }); continue; }
      var next = i + 1 < lines.length ? lines[i + 1].trim() : '';
      if (/^=+$/.test(next) || /^-{3,}$/.test(next)) {
        if (!/^[-*+>]\s/.test(line)) {
          headings.push({ level: next[0] === '=' ? 1 : 2, text: clean(line), line: i + 1 });
          i++; continue;
        }
      }
      var numd = /^(\d+(?:\.\d+)*)([.)\-:])?\s+(.+)$/.exec(line);
      if (numd && !numd[2] && numd[1].indexOf('.') < 0 && numd[1].length > 2) numd = null;
      if (numd && numd[3].trim().length >= 2 && numd[3].trim().length <= 120 &&
          !/[.!؟?…]$/.test(numd[3].trim())) {
        headings.push({ level: Math.min(6, numd[1].split('.').length),
          text: clean(numd[1] + '. ' + numd[3]), line: i + 1 });
      }
    }
    if (!headings.length) {
      err('مفيش عناوين واضحة في النص — الأداة بتلقط عناوين Markdown (#) والعناوين المرقمة زي «1. مقدمة» و«1.1 تفاصيل».');
    }
    var outline = headings.map(function (h) {
      var pad = '';
      for (var j = 1; j < h.level; j++) pad += '  ';
      return pad + '- ' + h.text;
    }).join('\n');
    return { headings: headings, outline: outline, count: headings.length };
  }

  function quoteFormat(text, style, source) {
    var s = txCapText(text, 'نص الاقتباس').trim();
    var src = txCapOptional(source, 300, 'المصدر').trim();
    if (style === 'markdown') {
      var quoted = s.split('\n').map(function (l) { return l.trim() ? '> ' + l.trim() : '>'; }).join('\n');
      if (src) quoted += '\n>\n> — ' + src;
      return { text: quoted };
    }
    if (style === 'guillemets') {
      var out = '«' + s + '»';
      if (src) out += '\n— ' + src;
      return { text: out };
    }
    err('اختر تنسيق الاقتباس: Markdown أو علامات «».');
  }

  function sentenceLengthAnalyze(text) {
    var s = txCapText(text);
    var raw = s.match(/[^.!؟?…\n]+[.!؟?…]*/g) || [];
    var sentences = raw.map(function (x) { return x.trim(); })
      .filter(function (x) { return /[\p{L}\p{N}]/u.test(x); })
      .map(function (x) {
        return { text: x, words: (x.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) || []).length,
          chars: graphemes(x).length };
      });
    if (!sentences.length) err('اكتب نص فيه جمل كاملة الأول عشان أحلّل طولها.');
    var totalWords = sentences.reduce(function (a, x) { return a + x.words; }, 0);
    var totalChars = sentences.reduce(function (a, x) { return a + x.chars; }, 0);
    var longest = sentences[0], shortest = sentences[0];
    sentences.forEach(function (x) {
      if (x.words > longest.words) longest = x;
      if (x.words < shortest.words) shortest = x;
    });
    var avgWords = totalWords / sentences.length;
    var label = avgWords <= 12 ? 'سهلة القراءة غالبًا' :
      avgWords <= 20 ? 'متوسطة — مناسبة لمعظم القراء' :
      avgWords <= 28 ? 'تقيلة شوية — فكّر تقصّر بعض الجمل' :
      'صعبة — الجمل طويلة زيادة، قصّرها لو تقدر';
    return { count: sentences.length, totalWords: totalWords, avgWords: avgWords,
      avgChars: totalChars / sentences.length, longest: longest, shortest: shortest, label: label };
  }

  function extractHashtagsMentions(text) {
    var s = txCapText(text);
    function collect(re, isTag) {
      var map = {}, order = [], total = 0, m;
      while ((m = re.exec(s)) !== null) {
        var value = m[1].replace(/\.+$/, '');
        if (!value) continue;
        if (isTag && !/[\p{L}_]/u.test(value)) continue; /* #123 is not a hashtag */
        total++;
        var key = value.toLowerCase();
        if (!Object.prototype.hasOwnProperty.call(map, key)) {
          map[key] = { value: value, count: 0 }; order.push(key);
        }
        map[key].count++;
      }
      return { items: order.map(function (k) { return map[k]; }), total: total };
    }
    var tags = collect(/#([\p{L}\p{N}_]+)/gu, true);
    var mentions = collect(/(?:^|[^\p{L}\p{N}_.])@([\p{L}\p{N}_.]+)/gu, false);
    return { hashtags: tags.items, mentions: mentions.items,
      totalHashtags: tags.total, totalMentions: mentions.total };
  }

  function shuffleLines(text, seed, opts) {
    opts = opts || {};
    var s = txCapText(text, 'الأسطر');
    var lines = s.split('\n');
    if (opts.removeEmpty) lines = lines.filter(function (l) { return l.trim(); });
    if (lines.length < 2) err('محتاج سطرين على الأقل عشان أخلطهم.');
    if (lines.length > 50000) err('الأسطر كتير زيادة — الحد الأقصى 50,000 سطر.');
    var seedStr = seed == null ? '' : String(seed).trim();
    if (seedStr.length > 100) err('البذرة طويلة زيادة — الحد الأقصى 100 حرف.');
    var rand;
    if (seedStr) {
      var h = 2166136261;
      for (var i = 0; i < seedStr.length; i++) {
        h ^= seedStr.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      var state = h >>> 0;
      rand = function (max) {
        state = (state + 0x6D2B79F5) >>> 0;
        var t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * max);
      };
    } else {
      rand = function (max) { return secureRandomInt(max); };
    }
    var out = lines.slice();
    for (var j = out.length - 1; j > 0; j--) {
      var k = rand(j + 1), tmp = out[j]; out[j] = out[k]; out[k] = tmp;
    }
    return { text: out.join('\n'), count: out.length, seeded: !!seedStr };
  }

  function repeatedPhrases(text, n) {
    var s = txCapText(text);
    var size = Math.round(num(n == null || n === '' ? 3 : n, 'عدد كلمات العبارة'));
    if (size < 2 || size > 8) err('عدد كلمات العبارة لازم يكون بين 2 و8.');
    var segments = s.split(/[.!؟?…\n]+/);
    var counts = {}, order = {}, totalWords = 0, seq = 0;
    segments.forEach(function (seg) {
      var words = (seg.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) || []).map(function (w) { return w.toLowerCase(); });
      totalWords += words.length;
      for (var i = 0; i + size <= words.length; i++) {
        var phrase = words.slice(i, i + size).join(' ');
        if (!Object.prototype.hasOwnProperty.call(counts, phrase)) {
          counts[phrase] = 0; order[phrase] = seq++;
        }
        counts[phrase]++;
      }
    });
    if (totalWords < size) err('النص أقصر من عدد كلمات العبارة اللي اخترته.');
    var rows = Object.keys(counts).filter(function (k) { return counts[k] > 1; })
      .map(function (k) { return { phrase: k, count: counts[k], first: order[k] }; })
      .sort(function (a, b) { return b.count - a.count || a.first - b.first; });
    return { rows: rows.slice(0, 30), distinctRepeated: rows.length,
      totalWords: totalWords, n: size };
  }

  /* Approximate hamza fixes for very common words only — NOT a spellchecker. */
  var TX_HAMZA_DICT = {
    'انا': 'أنا', 'انت': 'أنت', 'انتم': 'أنتم', 'الى': 'إلى', 'ايضا': 'أيضًا',
    'ابدا': 'أبدًا', 'اولا': 'أولًا', 'اخيرا': 'أخيرًا', 'اذا': 'إذا', 'اول': 'أول',
    'اخر': 'آخر', 'اسئلة': 'أسئلة', 'اجابة': 'إجابة', 'ادارة': 'إدارة', 'اعلام': 'إعلام',
    'انسان': 'إنسان', 'اسلام': 'إسلام', 'ايمان': 'إيمان', 'انشاء': 'إنشاء', 'ارسال': 'إرسال',
    'اعلان': 'إعلان', 'اشارة': 'إشارة', 'اضافة': 'إضافة', 'اقامة': 'إقامة', 'امكان': 'إمكان',
    'انتاج': 'إنتاج', 'انشطة': 'أنشطة', 'اهداف': 'أهداف', 'اعمال': 'أعمال', 'اخبار': 'أخبار',
    'اسعار': 'أسعار', 'اشخاص': 'أشخاص', 'اطفال': 'أطفال', 'اوقات': 'أوقات', 'ايام': 'أيام',
    'اشياء': 'أشياء', 'اسماء': 'أسماء', 'اعضاء': 'أعضاء', 'اصدقاء': 'أصدقاء', 'اقارب': 'أقارب',
    'اماكن': 'أماكن', 'اسباب': 'أسباب', 'افكار': 'أفكار', 'احلام': 'أحلام', 'اوراق': 'أوراق',
    'اسواق': 'أسواق', 'الوان': 'ألوان', 'اصوات': 'أصوات', 'احوال': 'أحوال', 'اوضاع': 'أوضاع',
    'مسئول': 'مسؤول', 'مسئولة': 'مسؤولة', 'مسئولية': 'مسؤولية', 'مسئلة': 'مسألة',
    'شئ': 'شيء', 'شئون': 'شؤون', 'راس': 'رأس', 'قران': 'قرآن', 'امراة': 'امرأة',
    'مبدا': 'مبدأ', 'منشا': 'منشأ', 'ملجا': 'ملجأ', 'خطا': 'خطأ', 'نبا': 'نبأ'
  };
  function arabicHamzaFix(text) {
    var s = txCapText(text);
    var changes = {}, total = 0;
    function note(from, to) {
      var key = from + '→' + to;
      changes[key] = (changes[key] || 0) + 1; total++;
    }
    var out = s.replace(/انشاء\s+الله/g, function () { note('انشاء الله', 'إن شاء الله'); return 'إن شاء الله'; });
    var prefixes = ['وال', 'فال', 'بال', 'لل', 'ال', 'و', 'ف', 'ب', 'ل'];
    out = out.replace(/[\u0621-\u064A]+/g, function (word) {
      if (TX_HAMZA_DICT[word]) { note(word, TX_HAMZA_DICT[word]); return TX_HAMZA_DICT[word]; }
      for (var i = 0; i < prefixes.length; i++) {
        var prefix = prefixes[i];
        if (word.length > prefix.length && word.indexOf(prefix) === 0 &&
            TX_HAMZA_DICT[word.slice(prefix.length)]) {
          var fixed = prefix + TX_HAMZA_DICT[word.slice(prefix.length)];
          note(word, fixed);
          return fixed;
        }
      }
      return word;
    });
    return { text: out, totalChanges: total,
      changes: Object.keys(changes).map(function (k) {
        var parts = k.split('→');
        return { from: parts[0], to: parts[1], count: changes[k] };
      }) };
  }

  function unicodeInspect(text) {
    var s = txCapText(text);
    var chars = Array.from(s);
    var limit = 1000;
    function category(ch) {
      if (/\p{L}/u.test(ch)) return 'حرف';
      if (/\p{N}/u.test(ch)) return 'رقم';
      if (/\p{M}/u.test(ch)) return 'علامة تشكيل/دمج';
      if (/\p{P}/u.test(ch)) return 'علامة ترقيم';
      if (/\p{Z}/u.test(ch)) return 'مسافة/فاصل';
      if (/\p{S}/u.test(ch)) return 'رمز';
      return 'تحكم/غير مرئي';
    }
    function block(cp) {
      if (cp >= 0x0600 && cp <= 0x06FF) return 'عربي';
      if (cp >= 0x0750 && cp <= 0x077F) return 'عربي ممتد';
      if (cp >= 0xFB50 && cp <= 0xFDFF) return 'عربي تقديمي';
      if (cp >= 0x0041 && cp <= 0x005A || cp >= 0x0061 && cp <= 0x007A) return 'لاتيني أساسي';
      if (cp >= 0x0030 && cp <= 0x0039) return 'أرقام لاتينية';
      if (cp >= 0x0660 && cp <= 0x0669) return 'أرقام عربية مشرقية';
      if (cp >= 0x1F300) return 'إيموجي/رموز مصورة غالبًا';
      if (cp < 0x0080) return 'ASCII';
      return 'يونيكود عام';
    }
    var rows = chars.slice(0, limit).map(function (ch) {
      var cp = ch.codePointAt(0);
      var display = ch === ' ' ? '(مسافة)' : ch === '\n' ? '(سطر جديد)' :
        ch === '\t' ? '(تاب)' : /\p{C}/u.test(ch) ? '(غير مرئي)' : ch;
      return { char: ch, display: display,
        code: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'),
        decimal: cp, category: category(ch), block: block(cp) };
    });
    return { rows: rows, total: chars.length, truncated: chars.length > limit, limit: limit };
  }

  var TX_INVISIBLE = {
    '\u200B': 'مسافة صفرية العرض', '\u200C': 'مانع وصل صفري', '\u200D': 'رابط صفري',
    '\u200E': 'علامة اتجاه يسار-ليمين', '\u200F': 'علامة اتجاه يمين-ليسار',
    '\u202A': 'تضمين اتجاه', '\u202B': 'تضمين اتجاه', '\u202C': 'إنهاء اتجاه',
    '\u202D': 'تجاوز اتجاه', '\u202E': 'تجاوز اتجاه',
    '\u2060': 'رابط كلمات صفري', '\u2061': 'دالة غير مرئية', '\u2062': 'ضرب غير مرئي',
    '\u2063': 'فاصل غير مرئي', '\u2064': 'زائد غير مرئي',
    '\u2066': 'عزل اتجاه', '\u2067': 'عزل اتجاه', '\u2068': 'عزل اتجاه', '\u2069': 'إنهاء عزل',
    '\uFEFF': 'BOM / مسافة صفرية', '\u00AD': 'شرطة لينة خفية',
    '\u061C': 'علامة حرف عربي', '\u180E': 'فاصل منغولي'
  };
  function invisibleCharsRemove(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var counts = {}, removed = 0, out = '';
    Array.from(s).forEach(function (ch) {
      var isInvisible = Object.prototype.hasOwnProperty.call(TX_INVISIBLE, ch);
      var keepJoiner = opts.keepJoiners && (ch === '\u200C' || ch === '\u200D');
      if (isInvisible && !keepJoiner) {
        var code = 'U+' + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0');
        if (!counts[code]) counts[code] = { name: TX_INVISIBLE[ch], code: code, count: 0 };
        counts[code].count++; removed++;
      } else out += ch;
    });
    return { text: out, removed: removed,
      breakdown: Object.keys(counts).map(function (k) { return counts[k]; }) };
  }

  function tabsSpacesConvert(text, mode, width) {
    var s = txCapText(text);
    var w = Math.round(num(width == null || width === '' ? 4 : width, 'عرض التاب'));
    if (w < 1 || w > 16) err('عرض التاب لازم يكون بين 1 و16 مسافة.');
    var changed = 0;
    if (mode === 'tabs-to-spaces') {
      var out = s.split('\n').map(function (line) {
        var col = 0, res = '';
        Array.from(line).forEach(function (ch) {
          if (ch === '\t') {
            var spaces = w - (col % w);
            res += ' '.repeat(spaces); col += spaces; changed++;
          } else { res += ch; col++; }
        });
        return res;
      }).join('\n');
      return { text: out, changed: changed, width: w };
    }
    if (mode === 'spaces-to-tabs') {
      var out2 = s.split('\n').map(function (line) {
        var m = /^ +/.exec(line);
        if (!m) return line;
        var tabs = Math.floor(m[0].length / w);
        if (!tabs) return line;
        changed += tabs;
        return '\t'.repeat(tabs) + ' '.repeat(m[0].length - tabs * w) + line.slice(m[0].length);
      }).join('\n');
      return { text: out2, changed: changed, width: w };
    }
    err('اختر اتجاه التحويل: تابات إلى مسافات أو العكس.');
  }

  var TX_AR_ALPHABET = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
  function caesarCipher(text, shift, mode) {
    var s = txCapText(text);
    if (mode !== 'encode' && mode !== 'decode') err('اختر العملية: ترميز أو فك الشفرة.');
    var raw = num(shift == null || shift === '' ? 3 : shift, 'الإزاحة');
    if (!Number.isInteger(raw) || Math.abs(raw) > 1000) {
      err('الإزاحة لازم تكون عددًا صحيحًا بين -1000 و1000.');
    }
    var effective = mode === 'decode' ? -raw : raw;
    function shiftIn(alphabet, ch) {
      var idx = alphabet.indexOf(ch);
      if (idx < 0) return null;
      var n = alphabet.length;
      return alphabet[(((idx + effective) % n) + n) % n];
    }
    var changed = 0;
    var out = Array.from(s).map(function (ch) {
      var ar = shiftIn(TX_AR_ALPHABET, ch);
      if (ar != null) { changed++; return ar; }
      if (ch >= 'a' && ch <= 'z') { changed++; return shiftIn('abcdefghijklmnopqrstuvwxyz', ch); }
      if (ch >= 'A' && ch <= 'Z') { changed++; return shiftIn('ABCDEFGHIJKLMNOPQRSTUVWXYZ', ch); }
      return ch;
    }).join('');
    return { text: out, shift: raw, changed: changed };
  }
    /* ---- text tools (batch 400) ---- */
  function tx4Lines(s) { return String(s).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n'); }
  function tx4StripPunct(w) {
    return String(w).replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  }
  function tx4NormWord(w) {
    return tx4StripPunct(w).toLowerCase()
      .replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  }

  /* 1. Punctuation auditor: report only, never rewrites the text. */
  function punctuationAudit(text) {
    var s = txCapText(text);
    var lines = tx4Lines(s);
    var issues = [], counts = {};
    function add(type, line, excerpt, message) {
      counts[type] = (counts[type] || 0) + 1;
      if (issues.length < 100) {
        issues.push({ type: type, line: line, excerpt: String(excerpt || '').trim().slice(0, 80), message: message });
      }
    }
    lines.forEach(function (line, idx) {
      var ln = idx + 1, m;
      var reSpaceBefore = /[ \t]+([،؛.!؟?…:])/g;
      while ((m = reSpaceBefore.exec(line))) {
        add('space-before', ln, line, 'مسافة قبل علامة «' + m[1] + '» — العلامة بتلزق في الكلمة اللي قبلها.');
      }
      var reRepeat = /([!؟،؛:])\1+|\.{2,}/g;
      while ((m = reRepeat.exec(line))) {
        if (m[0] === '...') continue; /* proper ellipsis */
        add('repeated', ln, line, 'تكرار علامة الترقيم «' + m[0] + '» — غالبًا علامة واحدة تكفي (أو … للنقط).');
      }
      var reNoSpace = /([،؛.!؟?])(?=[\p{L}])/gu;
      while ((m = reNoSpace.exec(line))) {
        add('no-space-after', ln, line, 'مفيش مسافة بعد «' + m[1] + '» قبل الكلمة اللي بعدها.');
      }
      if (/ {2,}/.test(line.trim())) {
        add('double-space', ln, line, 'مسافات مزدوجة أو أكتر جوه السطر.');
      }
      if (/[\u0621-\u064A]/.test(line)) {
        var latin = line.match(/[,;?]/g);
        if (latin) {
          add('latin-punct', ln, line, 'علامات لاتينية (' + latin.join(' ') + ') في نص عربي — الأصح عربيًا: ، ؛ ؟.');
        }
      }
    });
    /* Bracket balance over the whole text, with line numbers. */
    var pairs = { '(': ')', '[': ']', '{': '}', '«': '»', '“': '”' };
    var closers = { ')': '(', ']': '[', '}': '{', '»': '«', '”': '“' };
    var stack = [], lineNo = 1;
    Array.from(s).forEach(function (ch) {
      if (ch === '\n') lineNo++;
      else if (pairs[ch]) stack.push({ ch: ch, line: lineNo });
      else if (closers[ch]) {
        if (!stack.length) {
          add('unbalanced', lineNo, lines[lineNo - 1], 'علامة إغلاق «' + ch + '» من غير فتح مقابل ليها.');
        } else if (stack[stack.length - 1].ch !== closers[ch]) {
          add('unbalanced', lineNo, lines[lineNo - 1],
            'إغلاق «' + ch + '» مش مطابق لآخر فتح «' + stack[stack.length - 1].ch + '» في السطر ' + stack[stack.length - 1].line + '.');
          stack.pop();
        } else stack.pop();
      }
    });
    stack.forEach(function (open) {
      add('unbalanced', open.line, lines[open.line - 1],
        'فتح «' + open.ch + '» من غير إغلاق «' + pairs[open.ch] + '» مقابل.');
    });
    var total = Object.keys(counts).reduce(function (a, k) { return a + counts[k]; }, 0);
    return { issues: issues, counts: counts, total: total, clean: total === 0,
      lines: lines.filter(function (l) { return l.trim(); }).length,
      chars: graphemes(s).length, truncated: total > issues.length };
  }

  /* 2. Headline templates: fixed Arabic formulas, explicitly not AI. */
  var TX4_HEADLINES = {
    informative: ['{t}: كل اللي محتاج تعرفه', 'دليلك الكامل إلى {t}', '{t} من الصفر: شرح مبسّط خطوة بخطوة',
      'ما هو {t}؟ ولماذا يهمّك؟', '{t}: المفاهيم الأساسية قبل ما تبدأ', 'خريطة طريق عملية لفهم {t}'],
    curiosity: ['السر اللي محدش بيقولهولك عن {t}', 'ليه {t} أهم مما تتصور؟', 'الحقيقة الكاملة وراء {t}',
      'ما لا تعرفه عن {t} وقد يغيّر نظرتك', 'قبل ما تبدأ في {t}… اقرأ ده الأول', 'أشهر خرافات {t} والحقيقة وراها'],
    list: ['{n} أخطاء شائعة في {t} وازاي تتجنبها', '{n} نصائح عملية لتتقن {t}', '{n} أدوات هتسهّل عليك {t}',
      '{n} أسئلة لازم تسألها قبل {t}', '{n} خطوات بسيطة للبدء في {t}', '{n} علامات إنك ماشي صح في {t}'],
    how: ['ازاي تبدأ في {t} من غير ما تتوه', 'ازاي تتقن {t} في وقت أقل', 'ازاي تختار الأنسب ليك في {t}',
      'ازاي تتجنب أكبر أخطاء {t}', 'ازاي تقيس تقدمك في {t}', 'ازاي تحوّل {t} لعادة يومية'],
    question: ['هل {t} مناسب ليك فعلًا؟', 'إمتى يكون الوقت الصح لبدء {t}؟', 'ليه ناس كتير بتفشل في {t}؟',
      'إيه أول خطوة حقيقية في {t}؟', 'هل تحتاج أدوات غالية عشان {t}؟', 'إيه الفرق بين المبتدئ والمحترف في {t}؟']
  };
  function headlineTemplates(topic, style, count) {
    var t = txCapOptional(topic, 120, 'الموضوع').trim();
    if (!t) err('اكتب الموضوع اللي عايز عناوين عنه.');
    var st = style == null || style === '' ? 'all' : String(style);
    if (st !== 'all' && !TX4_HEADLINES[st]) err('اختر أسلوب العناوين من القائمة.');
    var c = Math.round(num(count == null || count === '' ? 10 : count, 'عدد العناوين'));
    if (c < 1 || c > 30) err('عدد العناوين لازم يكون بين 1 و30.');
    var styles = st === 'all' ? Object.keys(TX4_HEADLINES) : [st];
    var nums = [5, 7, 10, 3, 9, 12], out = [], seen = {}, round = 0;
    while (out.length < c && round < 12) {
      for (var i = 0; i < styles.length && out.length < c; i++) {
        var bank = TX4_HEADLINES[styles[i]];
        var tpl = bank[(round + i) % bank.length];
        var head = tpl.replace('{t}', t).replace('{n}', String(nums[(round + i) % nums.length]));
        if (!seen[head]) { seen[head] = 1; out.push(head); }
      }
      round++;
    }
    return { headlines: out, count: out.length, topic: t, style: st };
  }

  /* 3. Poetry syllable estimate: a disclosed heuristic, not بحر identification. */
  function tx4WordSyllables(word) {
    var w = String(word);
    if (/[a-zA-Z]/.test(w) && !/[\u0621-\u064A]/.test(w)) {
      var groups = w.toLowerCase().replace(/[^a-z]/g, '').replace(/e$/, '').match(/[aeiouy]+/g);
      return Math.max(1, groups ? groups.length : 1);
    }
    var letters = (w.match(/[\u0621-\u064A]/g) || []).length;
    if (!letters) return 0;
    var shortVowels = (w.match(/[\u064B-\u0650\u0670]/g) || []).length;
    var longVowels = (w.match(/[اويى]/g) || []).length;
    var est = shortVowels > 0 ? shortVowels + Math.floor(longVowels / 2) : longVowels;
    /* a syllable rarely spans more than ~3 letters, so letters/3 floors it */
    est = Math.max(est, Math.ceil(letters / 3));
    return Math.max(1, Math.min(letters, est));
  }
  function poetryMeterEstimate(text) {
    var s = txCapText(text);
    var lines = tx4Lines(s).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) err('اكتب بيتًا واحدًا على الأقل (كل بيت أو شطر في سطر).');
    if (lines.length > 200) err('الحد الأقصى 200 سطر في المرة الواحدة.');
    var rows = lines.map(function (line, i) {
      var words = line.split(/\s+/).filter(Boolean);
      var syllables = words.reduce(function (a, w) { return a + tx4WordSyllables(w); }, 0);
      return { line: i + 1, text: line, words: words.length,
        letters: (line.match(/\p{L}/gu) || []).length, syllables: syllables };
    });
    var counts = rows.map(function (r) { return r.syllables; });
    var min = Math.min.apply(null, counts), max = Math.max.apply(null, counts);
    var avg = counts.reduce(function (a, b) { return a + b; }, 0) / counts.length;
    return { rows: rows, lines: rows.length, avgSyllables: Math.round(avg * 10) / 10,
      minSyllables: min, maxSyllables: max, spread: max - min,
      consistent: rows.length > 1 && (max - min) <= 2 };
  }

  /* 4. Speech chunking (pure, testable) for the Web Speech reader. */
  function speechChunks(text, maxLen) {
    var s = needText(text, 'النص');
    if (s.length > 50000) err('النص طويل زيادة للقراءة الصوتية — الحد الأقصى 50 ألف حرف. قسّمه على دفعات.');
    var max = Math.round(num(maxLen == null || maxLen === '' ? 180 : maxLen, 'طول المقطع'));
    if (max < 50 || max > 500) err('طول المقطع الصوتي لازم يكون بين 50 و500 حرف.');
    var clean = s.replace(/\s+/g, ' ').trim();
    var sentences = clean.match(/[^.!؟?…\n]+[.!؟?…]*/g) || [clean];
    var chunks = [], current = '';
    function pushChunk(c) { if (c && c.trim()) chunks.push(c.trim()); }
    sentences.forEach(function (raw) {
      var sent = raw.trim();
      if (!sent) return;
      while (sent.length > max) {
        var cut = sent.lastIndexOf(' ', max);
        if (cut < max * 0.4) cut = max;
        var piece = sent.slice(0, cut).trim();
        if (current) { pushChunk(current); current = ''; }
        pushChunk(piece);
        sent = sent.slice(cut).trim();
      }
      if (!current) current = sent;
      else if ((current + ' ' + sent).length <= max) current += ' ' + sent;
      else { pushChunk(current); current = sent; }
    });
    pushChunk(current);
    if (!chunks.length) err('مفيش نص قابل للقراءة الصوتية.');
    var words = clean.split(/\s+/).filter(Boolean).length;
    return { chunks: chunks, count: chunks.length, chars: clean.length, words: words,
      estMinutes: Math.round((words / 130) * 10) / 10 };
  }

  /* 5. Username suggestions from a name (availability is NOT checked). */
  function usernameGenerate(name, opts) {
    opts = opts || {};
    var raw = txCapOptional(name, 80, 'الاسم').trim();
    if (!raw) err('اكتب الاسم اللي عايز تولّد منه أسماء مستخدمين.');
    var suffix = opts.suffix == null ? 'none' : String(opts.suffix);
    if (['none', 'dev', 'design', 'pro', 'official', 'eg'].indexOf(suffix) < 0) {
      err('اختر اللاحقة من القائمة.');
    }
    var count = Math.round(num(opts.count == null || opts.count === '' ? 20 : opts.count, 'العدد'));
    if (count < 5 || count > 30) err('عدد الاقتراحات لازم يكون بين 5 و30.');
    var parts = slugify(raw, '_').split('_').filter(Boolean);
    if (!parts.length) err('مش قادر أطلع أسماء مستخدمين من الاسم ده — جرّب اسمًا فيه حروف.');
    var first = parts[0], last = parts.length > 1 ? parts[parts.length - 1] : '';
    var joined = parts.join(''), dot = parts.join('.'), under = parts.join('_');
    var cands = [joined, dot, under];
    if (last) {
      cands.push(first + '.' + last.charAt(0), first.charAt(0) + '.' + last,
        first + '_' + last.charAt(0), first.charAt(0) + '_' + last,
        last + '.' + first, last + '_' + first, first + last.charAt(0), first.charAt(0) + last);
    }
    if (suffix !== 'none') {
      cands.push(joined + '.' + suffix, joined + '_' + suffix, first + '.' + suffix,
        first + '_' + suffix, suffix + '.' + joined);
    }
    [1, 7, 10, 99, 123, 2024, 2025].forEach(function (n) {
      cands.push(joined + n, dot + n, under + '.' + n);
      if (suffix !== 'none') cands.push(joined + '.' + suffix + n);
    });
    var seen = {}, out = [];
    cands.forEach(function (u) {
      u = u.replace(/\.{2,}/g, '.').replace(/^\.+|\.+$/g, '');
      if (u.length < 3 || u.length > 30 || seen[u]) return;
      if (!/^[a-z0-9._]+$/.test(u)) return;
      seen[u] = 1; out.push(u);
    });
    if (!out.length) err('مش قادر أطلع أسماء مستخدمين صالحة من الاسم ده.');
    return { usernames: out.slice(0, count), count: Math.min(count, out.length), base: joined };
  }

  /* 6. List formatter: lines/commas/semicolons/pipes in, many shapes out. */
  function listFormat(text, opts) {
    opts = opts || {};
    var s = txCapText(text, 'القائمة');
    var inSep = opts.inputSep == null ? 'auto' : String(opts.inputSep);
    var outFmt = opts.output == null ? 'lines' : String(opts.output);
    if (['auto', 'lines', 'comma', 'semicolon', 'pipe', 'tab'].indexOf(inSep) < 0) err('اختر فاصل الإدخال من القائمة.');
    if (['lines', 'comma', 'arabic-comma', 'json', 'bullets', 'numbered', 'quoted'].indexOf(outFmt) < 0) err('اختر شكل الإخراج من القائمة.');
    if (inSep === 'auto') {
      var nonEmpty = tx4Lines(s).filter(function (l) { return l.trim(); });
      if (nonEmpty.length >= 2) inSep = 'lines';
      else {
        var counts = { comma: (s.match(/[,،]/g) || []).length, semicolon: (s.match(/[;؛]/g) || []).length,
          pipe: (s.match(/\|/g) || []).length, tab: (s.match(/\t/g) || []).length };
        inSep = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
        if (!counts[inSep]) inSep = 'lines';
      }
    }
    var rawItems;
    if (inSep === 'lines') rawItems = tx4Lines(s);
    else if (inSep === 'comma') rawItems = s.split(/[,،]/);
    else if (inSep === 'semicolon') rawItems = s.split(/[;؛]/);
    else if (inSep === 'pipe') rawItems = s.split('|');
    else rawItems = s.split('\t');
    var items = rawItems.map(function (x) { return x.trim(); }).filter(Boolean);
    if (!items.length) err('القائمة فاضية — اكتب عناصر مفصولة بأسطر أو فواصل.');
    if (items.length > 5000) err('الحد الأقصى 5,000 عنصر في القائمة الواحدة.');
    var removed = 0;
    if (opts.dedupe) {
      var seen = {};
      items = items.filter(function (x) {
        var k = x.toLowerCase();
        if (seen[k]) { removed++; return false; }
        seen[k] = 1; return true;
      });
    }
    if (opts.sort) items.sort(function (a, b) { return a.localeCompare(b, 'ar', { numeric: true, sensitivity: 'base' }); });
    var out;
    if (outFmt === 'lines') out = items.join('\n');
    else if (outFmt === 'comma') out = items.join(', ');
    else if (outFmt === 'arabic-comma') out = items.join('، ');
    else if (outFmt === 'json') out = JSON.stringify(items, null, 2);
    else if (outFmt === 'bullets') out = items.map(function (x) { return '- ' + x; }).join('\n');
    else if (outFmt === 'numbered') out = items.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n');
    else out = items.map(function (x) { return '"' + x.replace(/"/g, '""') + '"'; }).join(', ');
    return { text: out, count: items.length, removedDuplicates: removed, inputSep: inSep };
  }

  /* 7. Top keywords, each with the first sentence that contains it. */
  var TX4_STOP = {};
  ('في من إلى على عن أن إن ما لا لم لن هو هي كان كانت يكون تكون هذا هذه ذلك تلك الذي التي مع بعد قبل عند لدى بين غير كل أي أيضا كما لقد قد ' +
   'the a an and or of to in is are was were for on with as by at from that this it be not have has').split(' ')
    .forEach(function (w) { TX4_STOP[tx4NormWord(w)] = 1; });
  function keywordSentences(text, count) {
    var s = txCapText(text);
    var c = Math.round(num(count == null || count === '' ? 10 : count, 'عدد الكلمات المفتاحية'));
    if (c < 1 || c > 30) err('عدد الكلمات المفتاحية لازم يكون بين 1 و30.');
    var sentences = (s.replace(/\s+/g, ' ').match(/[^.!؟?…]+[.!؟?…]*/g) || [])
      .map(function (x) { return x.trim(); }).filter(Boolean);
    if (!sentences.length) err('مفيش جمل في النص ده.');
    var freq = {}, display = {}, total = 0;
    sentences.forEach(function (sent) {
      sent.split(/\s+/).forEach(function (raw) {
        var w = tx4NormWord(raw);
        if (w.length < 3 || TX4_STOP[w] || /^\d+$/.test(w)) return;
        total++;
        freq[w] = (freq[w] || 0) + 1;
        if (!display[w]) display[w] = tx4StripPunct(raw);
      });
    });
    var keys = Object.keys(freq);
    if (!keys.length) err('مفيش كلمات مفتاحية كفاية في النص — جرّب نصًا أطول.');
    keys.sort(function (a, b) { return freq[b] - freq[a] || a.localeCompare(b, 'ar'); });
    var rows = keys.slice(0, c).map(function (w) {
      var sent = '';
      for (var i = 0; i < sentences.length; i++) {
        var words = sentences[i].split(/\s+/).map(tx4NormWord);
        if (words.indexOf(w) >= 0) { sent = sentences[i]; break; }
      }
      return { word: display[w], count: freq[w],
        pct: total ? Math.round((freq[w] / total) * 1000) / 10 : 0, sentence: sent };
    });
    return { rows: rows, totalWords: total, uniqueWords: keys.length, sentences: sentences.length };
  }

  /* 8. Delimited lines -> Markdown table. */
  function textToMarkdownTable(text, opts) {
    opts = opts || {};
    var s = txCapText(text, 'البيانات');
    var delim = opts.delimiter == null ? 'pipe' : String(opts.delimiter);
    if (['pipe', 'comma', 'tab', 'semicolon'].indexOf(delim) < 0) err('اختر الفاصل بين الأعمدة من القائمة.');
    var rows;
    if (delim === 'comma') rows = parseCsv(s);
    else {
      var ch = delim === 'pipe' ? '|' : delim === 'tab' ? '\t' : ';';
      rows = tx4Lines(s).filter(function (l) { return l.trim(); })
        .map(function (l) { return l.split(ch).map(function (c) { return c.trim(); }); });
    }
    rows = rows.filter(function (r) { return r.some(function (c) { return String(c).trim(); }); });
    if (!rows.length) err('مفيش صفوف بيانات — اكتب كل صف في سطر والأعمدة مفصولة بالفاصل اللي اخترته.');
    if (rows.length > 1000) err('الحد الأقصى 1,000 صف في الجدول الواحد.');
    var cols = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    if (cols > 50) err('الحد الأقصى 50 عمودًا في الجدول الواحد.');
    var padded = 0;
    rows = rows.map(function (r) {
      if (r.length < cols) padded++;
      var copy = r.slice();
      while (copy.length < cols) copy.push('');
      return copy.map(function (c) { return String(c).trim().replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' '); });
    });
    var header, body;
    if (opts.header === false) {
      header = [];
      for (var i = 0; i < cols; i++) header.push('عمود ' + (i + 1));
      body = rows;
    } else {
      header = rows[0].map(function (h, i) { return h || 'عمود ' + (i + 1); });
      body = rows.slice(1);
    }
    var lines = ['| ' + header.join(' | ') + ' |',
      '| ' + header.map(function () { return '---'; }).join(' | ') + ' |'];
    body.forEach(function (r) { lines.push('| ' + r.join(' | ') + ' |'); });
    return { text: lines.join('\n'), rows: body.length, cols: cols, paddedRows: padded };
  }

  /* 9. Repeated sentence openers (first N words). */
  function sentenceOpenerRepetition(text, wordsPerOpener) {
    var s = txCapText(text);
    var n = Math.round(num(wordsPerOpener == null || wordsPerOpener === '' ? 2 : wordsPerOpener, 'عدد كلمات البداية'));
    if (n < 1 || n > 4) err('عدد كلمات بداية الجملة لازم يكون بين 1 و4.');
    var sentences = (s.replace(/\s+/g, ' ').match(/[^.!؟?…]+[.!؟?…]*/g) || [])
      .map(function (x) { return x.trim(); }).filter(function (x) { return /[\p{L}\p{N}]/u.test(x); });
    if (sentences.length < 2) err('محتاج جملتين على الأقل عشان أفحص تكرار البدايات.');
    var groups = {};
    sentences.forEach(function (sent) {
      var words = sent.split(/\s+/).filter(Boolean);
      var openerWords = words.slice(0, n);
      var key = openerWords.map(tx4NormWord).join(' ');
      if (!key) return;
      if (!groups[key]) {
        groups[key] = { opener: openerWords.map(tx4StripPunct).join(' '), count: 0, examples: [] };
      }
      groups[key].count++;
      if (groups[key].examples.length < 2) groups[key].examples.push(sent.slice(0, 120));
    });
    var rows = Object.keys(groups).map(function (k) { return groups[k]; })
      .filter(function (g) { return g.count >= 2; })
      .sort(function (a, b) { return b.count - a.count; })
      .map(function (g) {
        return { opener: g.opener, count: g.count,
          pct: Math.round((g.count / sentences.length) * 1000) / 10, examples: g.examples };
      });
    return { rows: rows, totalSentences: sentences.length,
      uniqueOpeners: Object.keys(groups).length, repeatedGroups: rows.length };
  }

  /* 10. Formal letter from a fixed template (declared as such). */
  var TX4_LETTERS = {
    request: { label: 'طلب', opening: 'أتقدم إلى سيادتكم بهذا الطلب راجيًا التفضل بالنظر فيه، وذلك على النحو التالي:',
      closing: 'وتفضلوا بقبول فائق الاحترام والتقدير.' },
    complaint: { label: 'شكوى', opening: 'أتقدم إلى سيادتكم بهذه الشكوى، آملًا اتخاذ ما يلزم حيال ما يلي:',
      closing: 'وأرجو التفضل بدراسة الموضوع واتخاذ الإجراء المناسب، وتفضلوا بقبول فائق الاحترام.' },
    apology: { label: 'اعتذار', opening: 'أتقدم إلى سيادتكم بخالص الاعتذار عمّا يلي:',
      closing: 'وأكرر اعتذاري، مؤكدًا حرصي على عدم تكرار ذلك، وتفضلوا بقبول فائق الاحترام.' },
    thanks: { label: 'شكر وتقدير', opening: 'يسرّني أن أتقدم إلى سيادتكم بخالص الشكر والتقدير على ما يلي:',
      closing: 'سائلًا الله لكم دوام التوفيق، وتفضلوا بقبول فائق الاحترام والتقدير.' },
    resignation: { label: 'استقالة', opening: 'أتقدم إلى سيادتكم بطلب قبول استقالتي، وذلك للأسباب التالية:',
      closing: 'وأشكركم على فترة العمل وما اكتسبته فيها من خبرة، وتفضلوا بقبول فائق الاحترام.' }
  };
  function formalLetterGenerate(opts) {
    opts = opts || {};
    var type = opts.type == null ? 'request' : String(opts.type);
    var tpl = TX4_LETTERS[type];
    if (!tpl) err('اختر نوع الخطاب من القائمة.');
    var recipient = txCapOptional(opts.recipient, 120, 'الجهة المرسل إليها').trim();
    var sender = txCapOptional(opts.sender, 120, 'اسم المرسل').trim();
    var subject = txCapOptional(opts.subject, 200, 'الموضوع').trim();
    var date = txCapOptional(opts.date, 60, 'التاريخ').trim();
    var bodyRaw = txCapOptional(opts.body, 10000, 'نقاط الخطاب');
    if (!recipient) err('اكتب الجهة أو الشخص المرسل إليه الخطاب.');
    if (!sender) err('اكتب اسمك (المرسل) عشان يظهر في آخر الخطاب.');
    if (!subject) err('اكتب موضوع الخطاب في سطر واحد.');
    var points = tx4Lines(bodyRaw).map(function (l) { return l.trim().replace(/^[-•*]\s*/, ''); }).filter(Boolean);
    if (!points.length) err('اكتب نقاط الخطاب — كل نقطة أو فقرة في سطر.');
    if (points.length > 50) err('الحد الأقصى 50 نقطة في الخطاب الواحد.');
    var parts = [];
    if (date) parts.push('التاريخ: ' + date, '');
    parts.push('إلى: ' + recipient, 'تحية طيبة وبعد،', '',
      'الموضوع: ' + subject, '', tpl.opening, '');
    if (points.length === 1) parts.push(points[0]);
    else points.forEach(function (p, i) { parts.push((i + 1) + '. ' + p); });
    parts.push('', tpl.closing, '', 'مقدمه لسيادتكم،', sender);
    return { text: parts.join('\n'), type: type, label: tpl.label, points: points.length };
  }

  /* 11. Speaking / presentation timing estimate. */
  function presentationTiming(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var wpm = Math.round(num(opts.wpm == null || opts.wpm === '' ? 130 : opts.wpm, 'سرعة الإلقاء'));
    if (wpm < 60 || wpm > 220) err('سرعة الإلقاء لازم تكون بين 60 و220 كلمة في الدقيقة (المعتاد 120–150).');
    var slides = Math.round(num(opts.slides == null || opts.slides === '' ? 0 : opts.slides, 'عدد الشرائح'));
    if (slides < 0 || slides > 200) err('عدد الشرائح لازم يكون بين 0 و200 (0 = من غير شرائح).');
    var words = (s.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || []).length;
    if (!words) err('مفيش كلمات في النص ده.');
    var minutes = words / wpm;
    function r1(x) { return Math.round(x * 10) / 10; }
    return { words: words, wpm: wpm, minutes: r1(minutes),
      totalSeconds: Math.round(minutes * 60),
      slowMinutes: r1(words / (wpm * 0.85)), fastMinutes: r1(words / (wpm * 1.15)),
      slides: slides,
      perSlideMinutes: slides ? r1(minutes / slides) : null,
      recommendedSlidesMin: Math.max(1, Math.floor(minutes / 2)),
      recommendedSlidesMax: Math.max(1, Math.ceil(minutes / 1.5)) };
  }

  /* 12. OCR text cleanup: disclosed approximations, review before use. */
  function ocrTextClean(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var changes = { joinedLetters: 0, punctuation: 0, straySymbols: 0, tatweel: 0 };
    var out = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (opts.straySymbols !== false) {
      out = out.replace(/�/g, function () { changes.straySymbols++; return ''; });
      out = out.replace(/([\u0621-\u064A])\|([\u0621-\u064A])/g, function (m, a, b) {
        changes.straySymbols++; return a + 'ا' + b;
      });
      out = out.replace(/[□■▪▫]/g, function () { changes.straySymbols++; return ''; });
    }
    out = out.replace(/\u0640/g, function () { changes.tatweel++; return ''; });
    if (opts.joinSpaced !== false) {
      out = tx4Lines(out).map(function (line) {
        var tokens = line.split(/(\s+)/), result = '', run = [];
        function flush() {
          if (!run.length) return;
          var piece;
          if (run.length >= 3) { changes.joinedLetters += run.length; piece = run.join(''); }
          else piece = run.join(' ');
          result += (result && !/\s$/.test(result) ? ' ' : '') + piece;
          run = [];
        }
        tokens.forEach(function (tok) {
          if (/^[\u0621-\u064A]$/.test(tok)) run.push(tok);
          else if (/^\s+$/.test(tok)) { /* separator inside a possible run */ }
          else { flush(); result += (result && !/\s$/.test(result) ? ' ' : '') + tok; }
        });
        flush();
        return result;
      }).join('\n');
    }
    if (opts.fixPunctuation !== false) {
      out = out.replace(/[ \t]+([،؛.!؟?…:])/g, function (m, p) { changes.punctuation++; return p; });
      out = out.replace(/([،؛])(?=[\p{L}])/gu, function (m, p) { changes.punctuation++; return p + ' '; });
      out = out.replace(/([.!؟?])(?=[\p{L}])/gu, function (m, p) { changes.punctuation++; return p + ' '; });
      out = out.replace(/([،؛])\1+/g, function (m, p) { changes.punctuation++; return p; });
      out = out.replace(/[ \t]{2,}/g, ' ');
      out = tx4Lines(out).map(function (l) { return l.trim(); }).join('\n').replace(/\n{3,}/g, '\n\n');
    }
    out = out.trim();
    if (!out) err('النص بقى فاضي بعد التنقيح — راجع النص الأصلي.');
    var total = changes.joinedLetters + changes.punctuation + changes.straySymbols + changes.tatweel;
    return { text: out, changes: changes, totalChanges: total };
  }

  /* 13. Table of contents from numbered / Markdown headings. */
  function tocGenerate(text, opts) {
    opts = opts || {};
    var s = txCapText(text, 'العناوين');
    var format = opts.format == null ? 'markdown' : String(opts.format);
    if (['markdown', 'plain'].indexOf(format) < 0) err('اختر شكل الفهرس من القائمة.');
    var rawLines = tx4Lines(s).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!rawLines.length) err('اكتب العناوين — كل عنوان في سطر، مرقم (1. / 1.1) أو Markdown (#).');
    if (rawLines.length > 500) err('الحد الأقصى 500 عنوان في الفهرس الواحد.');
    var items = rawLines.map(function (line) {
      var md = /^(#{1,6})\s+(.+)$/.exec(line);
      if (md) return { level: md[1].length, title: md[2].trim(), number: '' };
      var numMatch = /^(\d+(?:\.\d+)*)[.)\-]?\s+(.+)$/.exec(line);
      if (numMatch) {
        return { level: Math.min(6, numMatch[1].split('.').length), title: numMatch[2].trim(), number: numMatch[1] };
      }
      return { level: 1, title: line, number: '' };
    });
    var counters = [0, 0, 0, 0, 0, 0, 0], anchors = {};
    var lines = items.map(function (item) {
      counters[item.level]++;
      for (var i = item.level + 1; i <= 6; i++) counters[i] = 0;
      var autoNumber = counters.slice(1, item.level + 1).join('.');
      var shownNumber = item.number || autoNumber;
      var label = (opts.includeNumbers === false ? '' : shownNumber + ' ') + item.title;
      var indent = '';
      for (var j = 1; j < item.level; j++) indent += '  ';
      if (format === 'plain') return indent + label;
      var anchor;
      try { anchor = slugify(item.title, '-'); } catch (e) { anchor = 'section-' + autoNumber.replace(/\./g, '-'); }
      if (anchors[anchor]) { anchors[anchor]++; anchor = anchor + '-' + anchors[anchor]; }
      else anchors[anchor] = 1;
      return indent + '- [' + label + '](#' + anchor + ')';
    });
    return { text: lines.join('\n'), count: items.length,
      maxLevel: Math.max.apply(null, items.map(function (i) { return i.level; })) };
  }
  /* ---- text tools (batch 500) ---- */
  function tx5Words(s) {
    return String(s).match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || [];
  }
  function tx5Round1(x) { return Math.round(x * 10) / 10; }

  /* 1. Reading speed from a manually timed read. */
  function readingSpeedCalc(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var words = tx5Words(s).length;
    if (!words) err('مفيش كلمات في النص ده — الصق النص اللي قرأته فعلًا.');
    var minutes = num(opts.minutes == null || opts.minutes === '' ? 0 : opts.minutes, 'الدقائق');
    var seconds = num(opts.seconds == null || opts.seconds === '' ? 0 : opts.seconds, 'الثواني');
    if (minutes < 0 || minutes > 1440) err('الدقائق لازم تكون بين 0 و1440.');
    if (seconds < 0 || seconds > 3599) err('الثواني لازم تكون بين 0 و3599.');
    var total = minutes * 60 + seconds;
    if (total < 5) err('الزمن قصير جدًا لحساب سرعة موثوقة — اقرأ 5 ثوانٍ على الأقل وسجّل الزمن.');
    if (total > 86400) err('الزمن أكبر من يوم كامل — راجع الدقائق والثواني.');
    var wpm = words / (total / 60);
    var level = wpm < 150 ? 'هادية (قراءة متأنية أو نص صعب)'
      : wpm < 220 ? 'متوسطة (قراءة عادية للفهم)'
      : wpm < 320 ? 'سريعة (قراءة نشيطة)'
      : 'سريعة جدًا (مسح/تصفح سريع غالبًا، راجع مستوى الفهم)';
    return { words: words, chars: graphemes(s).length, seconds: total,
      wpm: Math.round(wpm), wordsPerSecond: tx5Round1(words / total),
      minutesPer1000Words: tx5Round1(1000 / wpm), level: level };
  }

  /* 2. Arabic readability — disclosed heuristic estimate, not a standard. */
  function arabicReadabilityEstimate(text) {
    var s = txCapText(text);
    var words = tx5Words(s);
    if (words.length < 20) err('النص قصير جدًا للتقدير — محتاج 20 كلمة على الأقل، وكل ما النص يطول التقدير يبقى أصدق.');
    var sentences = s.split(/[.!؟?…\n]+/).filter(function (x) { return tx5Words(x).length; }).length || 1;
    var letters = words.reduce(function (a, w) { return a + graphemes(w).length; }, 0);
    var longWords = words.filter(function (w) { return graphemes(w).length >= 7; }).length;
    var avgSentence = words.length / sentences;
    var avgWord = letters / words.length;
    var longPct = (longWords / words.length) * 100;
    /* Heuristic: longer sentences/words and more long words = harder. */
    var score = 100 - (avgSentence - 10) * 2.2 - (avgWord - 4.5) * 9 - longPct * 0.7;
    score = Math.max(0, Math.min(100, Math.round(score)));
    var level = score >= 80 ? 'سهل جدًا — مناسب لجمهور عام وأطفال أكبر سنًا'
      : score >= 65 ? 'سهل — مناسب لمعظم القراء'
      : score >= 50 ? 'متوسط — يحتاج قارئًا منتبهًا'
      : score >= 35 ? 'صعب نسبيًا — نص متخصص أو أكاديمي'
      : 'صعب — جمل طويلة وكلمات ثقيلة، فكّر في التبسيط';
    return { words: words.length, sentences: sentences,
      avgWordsPerSentence: tx5Round1(avgSentence), avgLettersPerWord: tx5Round1(avgWord),
      longWords: longWords, longWordsPct: tx5Round1(longPct), score: score, level: level };
  }

  /* 3. Keyword clustering by token similarity (greedy, representative-based). */
  function tx5NormKeyword(k) {
    var norm = String(k).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    /* Light Arabic stemming for matching: drop ال التعريف and plural ات. */
    return norm.split(' ').map(function (tok) {
      var t = tok;
      if (t.length >= 5 && t.indexOf('ال') === 0) t = t.slice(2);
      if (t.length >= 5 && /ات$/.test(t)) t = t.slice(0, -2);
      return t;
    }).join(' ');
  }
  function keywordCluster(text, opts) {
    opts = opts || {};
    var s = capText(text, 'الكلمات المفتاحية', 100000);
    var threshold = num(opts.threshold == null || opts.threshold === '' ? 0.5 : opts.threshold, 'درجة التشابه');
    if (threshold < 0.2 || threshold > 0.95) err('درجة التشابه لازم تكون بين 0.2 و0.95 (المعتاد 0.4–0.6).');
    var raw = s.split(/[\n,،;؛]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (raw.length < 2) err('اكتب كلمتين مفتاحيتين على الأقل — كل واحدة في سطر أو مفصولة بفاصلة.');
    if (raw.length > 500) err('الحد الأقصى 500 كلمة مفتاحية في المرة الواحدة.');
    var seen = {}, items = [];
    raw.forEach(function (k) {
      var norm = tx5NormKeyword(k);
      if (!norm || seen[norm]) return;
      seen[norm] = 1;
      items.push({ label: k, tokens: norm.split(' ') });
    });
    if (items.length < 2) err('بعد حذف التكرار فاضل أقل من كلمتين — ضيف كلمات مختلفة.');
    function similarity(a, b) {
      var setB = {}; b.forEach(function (t) { setB[t] = 1; });
      var inter = a.filter(function (t) { return setB[t]; }).length;
      var union = a.length + b.length - inter;
      var jaccard = union ? inter / union : 0;
      var containment = inter / Math.min(a.length, b.length);
      return Math.max(jaccard, containment * 0.9);
    }
    var clusters = [];
    items.forEach(function (item) {
      var best = null, bestScore = 0;
      clusters.forEach(function (c) {
        var sc = similarity(item.tokens, c.rep.tokens);
        if (sc > bestScore) { bestScore = sc; best = c; }
      });
      if (best && bestScore >= threshold) best.items.push(item.label);
      else clusters.push({ rep: item, items: [item.label] });
    });
    clusters.sort(function (a, b) { return b.items.length - a.items.length; });
    return { total: items.length, duplicatesRemoved: raw.length - items.length,
      clusterCount: clusters.length,
      singletons: clusters.filter(function (c) { return c.items.length === 1; }).length,
      threshold: threshold,
      clusters: clusters.map(function (c) { return { label: c.rep.label, items: c.items }; }) };
  }

  /* 4. Email subject checker — length + spammy-word heuristics (estimate). */
  var TX5_SPAM_WORDS = ['مجاني', 'مجانا', 'اربح', 'ربح', 'جائزة', 'عاجل', 'حصري', 'خصم', 'عرض خاص',
    'اضغط هنا', 'اشتري الآن', 'لفترة محدودة', 'مضمون', 'كسب', 'هدية', 'free', 'winner', 'win',
    'prize', 'urgent', 'guaranteed', 'click here', 'buy now', 'limited time', 'cash', 'bonus',
    'offer', 'discount', 'cheap', 'risk-free', 'act now', 'congratulations'];
  function emailSubjectCheck(subject) {
    var s = needText(subject, 'عنوان الإيميل').trim();
    if (s.length > 500) err('العنوان طويل جدًا — الحد الأقصى 500 حرف للفحص.');
    var chars = graphemes(s).length;
    var words = tx5Words(s).length;
    var lower = s.toLowerCase();
    var spam = TX5_SPAM_WORDS.filter(function (w) { return lower.indexOf(w) >= 0; });
    var latin = s.replace(/[^A-Za-z]/g, '');
    var capsRatio = latin.length >= 4
      ? Math.round((latin.replace(/[^A-Z]/g, '').length / latin.length) * 100) : 0;
    var exclamations = (s.match(/!/g) || []).length;
    var questions = (s.match(/[؟?]/g) || []).length;
    var emojis = (s.match(/\p{Extended_Pictographic}/gu) || []).length;
    var issues = [], score = 100;
    if (chars > 60) { issues.push('العنوان طويل (' + chars + ' حرف) — أغلب صناديق البريد والموبايل بتقص بعد حوالي 40–60 حرف، فالمهم يبقى في الأول.'); score -= chars > 90 ? 25 : 12; }
    else if (chars < 10) { issues.push('العنوان قصير جدًا (' + chars + ' حرف) — ممكن يبان غامض أو مزعج.'); score -= 10; }
    if (spam.length) { issues.push('كلمات ممكن تثير فلاتر الإزعاج: ' + spam.join('، ') + '.'); score -= Math.min(40, spam.length * 12); }
    if (capsRatio >= 60) { issues.push('أغلب الحروف اللاتينية كبيرة (' + capsRatio + '%) — ده بيبان كصراخ وبيزوّد احتمال الإزعاج.'); score -= 15; }
    if (exclamations > 1) { issues.push('علامات تعجب كتير (' + exclamations + ') — واحدة تكفي.'); score -= 10; }
    if (questions > 1) { issues.push('علامات استفهام كتير (' + questions + ').'); score -= 5; }
    if (emojis > 2) { issues.push('إيموجي كتير (' + emojis + ') — واحد أو اتنين بالكتير.'); score -= 8; }
    if (/\$\$|\b100%\b|!!!/.test(s)) { issues.push('رموز ترويجية صارخة ($$ أو 100% أو !!!).'); score -= 10; }
    score = Math.max(0, score);
    var verdict = score >= 85 ? 'عنوان سليم غالبًا'
      : score >= 65 ? 'مقبول مع ملاحظات'
      : score >= 45 ? 'محتاج تعديل قبل الإرسال'
      : 'خطر إزعاج عالي — أعد صياغته';
    return { chars: chars, words: words, spamWords: spam, capsRatio: capsRatio,
      exclamations: exclamations, questions: questions, emojis: emojis,
      score: score, verdict: verdict, issues: issues };
  }

  /* 5. SMS segments: GSM 03.38 (160/153) vs Unicode UCS-2 (70/67). */
  var TX5_GSM_BASIC = '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\u001BÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
  var TX5_GSM_EXT = '^{}\\[]~|€\f';
  function smsSegmentCalc(text) {
    var s = capText(text, 'نص الرسالة', 10000);
    var basic = {}, ext = {}, i;
    for (i = 0; i < TX5_GSM_BASIC.length; i++) basic[TX5_GSM_BASIC[i]] = 1;
    for (i = 0; i < TX5_GSM_EXT.length; i++) ext[TX5_GSM_EXT[i]] = 1;
    var gsm = true, units = 0, extCount = 0;
    for (i = 0; i < s.length; i++) {
      if (basic[s[i]]) units += 1;
      else if (ext[s[i]]) { units += 2; extCount++; }
      else { gsm = false; break; }
    }
    var encoding, single, concat;
    if (gsm) { encoding = 'GSM-7'; single = 160; concat = 153; }
    else { encoding = 'Unicode (UCS-2)'; units = s.length; single = 70; concat = 67; }
    var segments = units <= single ? 1 : Math.ceil(units / concat);
    var capacity = segments === 1 ? single : segments * concat;
    return { encoding: encoding, chars: graphemes(s).length, units: units,
      extChars: gsm ? extCount : 0, segments: segments,
      perSegment: segments === 1 ? single : concat,
      remainingInLast: capacity - units };
  }

  /* 6. WhatsApp formatting helper. */
  function whatsappFormat(text, opts) {
    opts = opts || {};
    var s = txCapText(text);
    var style = opts.style == null ? 'bold' : String(opts.style);
    var list = opts.list == null ? 'none' : String(opts.list);
    var markers = { none: '', bold: '*', italic: '_', strike: '~', 'bold-italic': '*_' };
    if (style !== 'mono' && !(style in markers)) err('اختر تنسيق النص من القائمة.');
    if (['none', 'bullets', 'numbered', 'quote'].indexOf(list) < 0) err('اختر شكل القائمة من القائمة.');
    if (style === 'none' && list === 'none') err('اختر تنسيقًا واحدًا على الأقل (عريض/مائل/قائمة…) عشان يبقى فيه تغيير.');
    var lines = tx4Lines(s);
    var out, styled = 0;
    if (style === 'mono') {
      out = '```\n' + s.trim() + '\n```';
      styled = 1;
    } else {
      var m = markers[style];
      var close = style === 'bold-italic' ? '_*' : m;
      var n = 0;
      out = lines.map(function (line) {
        var t = line.trim();
        if (!t) return '';
        var body = m ? m + t + close : t;
        if (m) styled++;
        if (list === 'bullets') return '- ' + body;
        if (list === 'numbered') { n++; return n + '. ' + body; }
        if (list === 'quote') return '> ' + body;
        return body;
      }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    if (!out) err('النص بقى فاضي بعد التنسيق — راجع المدخل.');
    return { text: out, style: style, list: list, styledLines: styled };
  }

  /* 7. Acronym generator (Arabic + Latin phrases, one per line). */
  var TX5_STOP = { 'في': 1, 'من': 1, 'إلى': 1, 'الى': 1, 'على': 1, 'و': 1, 'أو': 1, 'او': 1,
    'the': 1, 'of': 1, 'and': 1, 'for': 1, 'to': 1, 'in': 1, 'a': 1, 'an': 1 };
  function acronymGenerate(text, opts) {
    opts = opts || {};
    var s = capText(text, 'العبارة', 10000);
    var style = opts.style == null ? 'plain' : String(opts.style);
    if (['plain', 'dotted', 'spaced'].indexOf(style) < 0) err('اختر شكل الاختصار من القائمة.');
    var phrases = tx4Lines(s).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!phrases.length) err('اكتب عبارة واحدة على الأقل.');
    if (phrases.length > 100) err('الحد الأقصى 100 عبارة في المرة الواحدة.');
    var rows = [], skipped = 0;
    phrases.forEach(function (phrase) {
      var words = tx5Words(phrase).filter(function (w) {
        return !(opts.skipStopwords && TX5_STOP[w.toLowerCase()]);
      });
      if (words.length < 2) { skipped++; return; }
      var letters = words.map(function (w) {
        var first = graphemes(w)[0] || '';
        return /[A-Za-z]/.test(first) ? first.toUpperCase() : first;
      });
      var acronym = style === 'dotted' ? letters.join('.') + '.'
        : style === 'spaced' ? letters.join(' ') : letters.join('');
      rows.push({ phrase: phrase, acronym: acronym, words: words.length });
    });
    if (!rows.length) err('كل عبارة محتاجة كلمتين على الأقل عشان يطلع منها اختصار.');
    return { rows: rows, count: rows.length, skipped: skipped, style: style,
      text: rows.map(function (r) { return r.acronym + ' — ' + r.phrase; }).join('\n') };
  }

  /* 8. Arabic passphrase generator (secure random, entropy disclosed). */
  var TX5_PASS_WORDS = ['قمر', 'نهر', 'جبل', 'بحر', 'نجم', 'شمس', 'ورد', 'نخل', 'رمل', 'مطر',
    'ريح', 'سحاب', 'فجر', 'ليل', 'نور', 'باب', 'دار', 'طريق', 'جسر', 'برج', 'حصن', 'قصر',
    'سوق', 'حقل', 'بستان', 'عين', 'قلب', 'روح', 'حلم', 'أمل', 'سلام', 'حب', 'فرح', 'قوة',
    'حكمة', 'علم', 'كتاب', 'قلم', 'ورق', 'حبر', 'ذهب', 'فضة', 'لؤلؤ', 'مرجان', 'عنبر', 'مسك',
    'زعفران', 'قهوة', 'تمر', 'زيتون', 'ليمون', 'برتقال', 'تفاح', 'عنب', 'رمان', 'تين', 'خوخ',
    'حصان', 'صقر', 'نسر', 'غزال', 'أسد', 'ذئب', 'ثعلب', 'أرنب', 'سلحفاة', 'فراشة', 'نحلة', 'حمامة'];
  function arabicPassphraseGenerate(opts) {
    opts = opts || {};
    var words = Math.round(num(opts.words == null || opts.words === '' ? 4 : opts.words, 'عدد الكلمات'));
    var count = Math.round(num(opts.count == null || opts.count === '' ? 5 : opts.count, 'عدد الاقتراحات'));
    var separator = opts.separator == null ? '-' : String(opts.separator);
    if (words < 3 || words > 10) err('عدد الكلمات لازم يكون بين 3 و10 (4 فأكثر أقوى).');
    if (count < 1 || count > 20) err('عدد الاقتراحات لازم يكون بين 1 و20.');
    if (['-', '_', ' ', '.'].indexOf(separator) < 0) err('اختر الفاصل بين الكلمات من القائمة.');
    var bank = TX5_PASS_WORDS, phrases = [], guard = 0;
    while (phrases.length < count && guard++ < count * 50) {
      var parts = [], used = {};
      while (parts.length < words) {
        var w = bank[secureRandomInt(bank.length)];
        if (used[w]) continue;
        used[w] = 1; parts.push(w);
      }
      var phrase = parts.join(separator);
      if (opts.addNumber) phrase += separator + (10 + secureRandomInt(90));
      if (phrases.indexOf(phrase) < 0) phrases.push(phrase);
    }
    var entropy = Math.round(words * (Math.log(bank.length) / Math.LN2) +
      (opts.addNumber ? Math.log(90) / Math.LN2 : 0));
    return { phrases: phrases, count: phrases.length, wordsPerPhrase: words,
      bankSize: bank.length, entropyBits: entropy };
  }

  /* 9. Text <-> binary / hex (UTF-8 bytes). */
  function textBinaryHexConvert(text, opts) {
    opts = opts || {};
    var mode = opts.mode == null ? 'to-binary' : String(opts.mode);
    if (['to-binary', 'from-binary', 'to-hex', 'from-hex'].indexOf(mode) < 0) err('اختر نوع التحويل من القائمة.');
    var s = capText(text, 'النص', mode.indexOf('from') === 0 ? 400000 : 20000);
    var bytes, i;
    if (mode === 'to-binary' || mode === 'to-hex') {
      bytes = new TextEncoder().encode(s);
      var parts = [];
      for (i = 0; i < bytes.length; i++) {
        parts.push(mode === 'to-binary'
          ? bytes[i].toString(2).padStart(8, '0')
          : bytes[i].toString(16).padStart(2, '0'));
      }
      return { text: parts.join(' '), mode: mode, bytes: bytes.length };
    }
    var cleaned = s.replace(/0x/gi, ' ').replace(/[\s,;|_-]+/g, ' ').trim();
    if (!cleaned) err('الصق البيانات الثنائية/الست عشرية الأول.');
    var groups = cleaned.split(' ');
    if (mode === 'from-binary') {
      var badBin = groups.filter(function (g) { return !/^[01]{8}$/.test(g); });
      if (badBin.length) err('كل مجموعة ثنائية لازم تكون 8 خانات من 0 و1 بس — أول مجموعة غلط: «' + badBin[0].slice(0, 20) + '».');
      bytes = new Uint8Array(groups.map(function (g) { return parseInt(g, 2); }));
    } else {
      var joined = groups.join('');
      if (!/^[0-9a-fA-F]+$/.test(joined)) err('البيانات الست عشرية فيها حروف غير صالحة — المسموح 0-9 وa-f بس.');
      if (joined.length % 2) err('عدد الخانات الست عشرية لازم يكون زوجي (كل بايت خانتين).');
      bytes = new Uint8Array(joined.length / 2);
      for (i = 0; i < bytes.length; i++) bytes[i] = parseInt(joined.substr(i * 2, 2), 16);
    }
    var decoded;
    try { decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) { err('البيانات دي مش نص UTF-8 صالح بعد فكها — راجع النسخ أو نوع التحويل.'); }
    return { text: decoded, mode: mode, bytes: bytes.length };
  }

  /* 10. Base32 (RFC 4648) encode/decode. */
  var TX5_B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function base32Convert(text, opts) {
    opts = opts || {};
    var mode = opts.mode == null ? 'encode' : String(opts.mode);
    if (mode !== 'encode' && mode !== 'decode') err('اختر التشفير أو فك التشفير.');
    var s = capText(text, mode === 'encode' ? 'النص' : 'بيانات Base32', mode === 'encode' ? 50000 : 200000);
    var i;
    if (mode === 'encode') {
      var bytes = new TextEncoder().encode(s), out = '';
      for (i = 0; i < bytes.length; i += 5) {
        var chunk = bytes.slice(i, i + 5), bits = 0, bitCount = 0, enc = '';
        for (var j = 0; j < chunk.length; j++) {
          bits = (bits << 8) | chunk[j]; bitCount += 8;
          while (bitCount >= 5) { bitCount -= 5; enc += TX5_B32[(bits >> bitCount) & 31]; }
        }
        if (bitCount > 0) enc += TX5_B32[(bits << (5 - bitCount)) & 31];
        while (enc.length < 8) enc += '=';
        out += enc;
      }
      return { text: out, mode: mode, bytes: bytes.length };
    }
    var cleaned = s.replace(/\s+/g, '').toUpperCase();
    if (!cleaned) err('الصق بيانات Base32 الأول.');
    if (!/^[A-Z2-7]+={0,6}$/.test(cleaned)) err('Base32 صالح حروفه A-Z و2-7 بس، والحشو = في الآخر — راجع البيانات.');
    if (cleaned.length % 8) err('طول Base32 لازم يكون مضاعفات 8 (شامل الحشو =) — ممكن يكون ناقص حروف.');
    var body = cleaned.replace(/=+$/, '');
    var rem = body.length % 8;
    if ([1, 3, 6].indexOf(rem) >= 0) err('طول البيانات من غير الحشو غير صالح في Base32 — راجع النسخ.');
    var decBytes = [], buffer = 0, bitsLeft = 0;
    for (i = 0; i < body.length; i++) {
      buffer = (buffer << 5) | TX5_B32.indexOf(body[i]); bitsLeft += 5;
      if (bitsLeft >= 8) { bitsLeft -= 8; decBytes.push((buffer >> bitsLeft) & 255); }
    }
    var decoded;
    try { decoded = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(decBytes)); }
    catch (e) { err('البيانات بعد فكها مش نص UTF-8 صالح — ممكن تكون بيانات ثنائية أو منسوخة غلط.'); }
    return { text: decoded, mode: mode, bytes: decBytes.length };
  }

  /* 11. Themed Arabic placeholder text (distinct from generic lorem). */
  var TX5_LOREM_THEMES = {
    general: { label: 'عام', titles: ['نظرة عامة', 'أهم النقاط', 'التفاصيل الكاملة', 'خطوات البداية', 'أسئلة شائعة'],
      sentences: ['هذا نص تجريبي لعرض شكل المحتوى قبل كتابة النص النهائي.', 'يمكنك استبدال هذه الفقرات بنصك الحقيقي في أي وقت.', 'الهدف هنا اختبار التباعد وحجم الخط وطول الأسطر على الشاشة.', 'جرّب تغيير عدد الفقرات لترى كيف يتوزع المحتوى في الصفحة.', 'النص التجريبي يساعد المصمم على ضبط التخطيط قبل وصول المحتوى.'] },
    tech: { label: 'تقنية', titles: ['نظرة تقنية', 'المزايا الرئيسية', 'طريقة العمل', 'الأداء والأمان', 'ابدأ الآن'],
      sentences: ['توفر المنصة تجربة سريعة وآمنة تعمل مباشرة من المتصفح دون تثبيت.', 'تتم معالجة البيانات محليًا على جهاز المستخدم حفاظًا على الخصوصية.', 'صُممت الواجهة لتكون واضحة على الهاتف والحاسوب على حد سواء.', 'يمكنك تصدير نتائجك أو نسخها بضغطة واحدة في أي لحظة.', 'تحديثات مستمرة تضيف أدوات جديدة بناءً على ملاحظات المستخدمين.'] },
    education: { label: 'تعليم', titles: ['أهداف الدرس', 'الشرح المبسط', 'أمثلة تطبيقية', 'تدريبات سريعة', 'ملخص الدرس'],
      sentences: ['في هذا الدرس نتعرف على الفكرة الأساسية خطوة بخطوة وبأمثلة قريبة.', 'ابدأ بالمثال الأسهل ثم انتقل تدريجيًا إلى التمارين الأصعب.', 'راجع الملخص في نهاية الدرس لتثبيت أهم النقاط في ذهنك.', 'التدريب اليومي القصير أفضل من جلسة طويلة واحدة كل أسبوع.', 'لا تتردد في إعادة قراءة الشرح إذا بدت أي خطوة غير واضحة.'] },
    business: { label: 'تجارة وأعمال', titles: ['عن الشركة', 'خدماتنا', 'لماذا نحن؟', 'خطط الأسعار', 'تواصل معنا'],
      sentences: ['نقدم حلولًا عملية تساعد الشركات الصغيرة على النمو بثقة.', 'فريقنا يرافقك من أول استشارة حتى تسليم المشروع بالكامل.', 'أسعار واضحة من البداية دون أي رسوم خفية أو مفاجآت.', 'مئات العملاء يثقون بنا لإدارة أعمالهم اليومية بكفاءة.', 'احجز مكالمة تعريفية مجانية لاكتشاف الخطة المناسبة لك.'] }
  };
  function arabicLoremThemed(opts) {
    opts = opts || {};
    var theme = opts.theme == null ? 'general' : String(opts.theme);
    var format = opts.format == null ? 'paragraphs' : String(opts.format);
    if (!TX5_LOREM_THEMES[theme]) err('اختر موضوع النص التجريبي من القائمة.');
    if (['paragraphs', 'headings', 'list'].indexOf(format) < 0) err('اختر شكل النص التجريبي من القائمة.');
    var count = Math.round(num(opts.count == null || opts.count === '' ? 3 : opts.count, 'العدد'));
    var max = format === 'list' ? 50 : 20;
    if (count < 1 || count > max) err('العدد لازم يكون بين 1 و' + max + ' للشكل ده.');
    var bank = TX5_LOREM_THEMES[theme];
    function pick(arr) { return arr[secureRandomInt(arr.length)]; }
    function paragraph() {
      var n = 3 + secureRandomInt(3), parts = [], last = '';
      for (var i = 0; i < n; i++) { var sent = pick(bank.sentences); if (sent === last) sent = pick(bank.sentences); last = sent; parts.push(sent); }
      return parts.join(' ');
    }
    var out = [], i;
    if (format === 'paragraphs') { for (i = 0; i < count; i++) out.push(paragraph()); }
    else if (format === 'headings') {
      for (i = 0; i < count; i++) out.push(bank.titles[i % bank.titles.length] + '\n' + paragraph());
    } else { for (i = 0; i < count; i++) out.push('- ' + pick(bank.sentences)); }
    return { text: out.join(format === 'list' ? '\n' : '\n\n'), theme: theme,
      themeLabel: bank.label, format: format, count: count };
  }

  /* 12. Meeting action-items extractor (keyword heuristics, review needed). */
  var TX5_ACTION_RE = /(سوف|سيقوم|ستقوم|مطلوب|مهمة|مهام|يجب|لازم|مسؤول عن|مسئول عن|يتولى|تتولى|يرسل|ترسل|يجهز|تجهز|تجهيز|إعداد|اعداد|تحضير|يراجع|تراجع|يتابع|تتابع|ينفذ|تنفذ|يعدّ|يعد |تعد |action|todo|to do|task|assign|follow up|deadline)/i;
  function meetingActionItems(text) {
    var s = txCapText(text, 'محضر الاجتماع');
    var lines = tx4Lines(s).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) err('الصق محضر الاجتماع أو ملاحظاته الأول.');
    if (lines.length > 2000) err('المحضر طويل جدًا — الحد الأقصى 2000 سطر في المرة الواحدة.');
    var items = [];
    lines.forEach(function (line) {
      var clean = line.replace(/^[-•*\d.)\s]+/, '').trim();
      if (!TX5_ACTION_RE.test(clean)) return;
      var owner = '';
      var mention = /@([\p{L}\p{N}_-]+)/u.exec(clean);
      if (mention) owner = mention[1];
      else {
        var named = /^([\p{L}][\p{L}\s]{1,30}?)\s*[:：]\s*/u.exec(clean);
        if (named && tx5Words(named[1]).length <= 3) owner = named[1].trim();
      }
      var due = '';
      var dueMatch = /(?:بحلول|قبل|يوم|بتاريخ|deadline[:\s]*|by)\s+([^\n،,؛;]{2,40})/i.exec(clean);
      if (dueMatch) due = dueMatch[1].trim().replace(/[.。]+$/, '');
      else {
        var dateMatch = /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/.exec(clean);
        if (dateMatch) due = dateMatch[1];
      }
      items.push({ text: clean, owner: owner, due: due });
    });
    return { items: items, count: items.length, scannedLines: lines.length,
      withOwner: items.filter(function (i) { return i.owner; }).length,
      withDue: items.filter(function (i) { return i.due; }).length };
  }

  /* 13. Arabic cover-letter template (fixed template, edit before sending). */
  function coverLetterTemplateAr(opts) {
    opts = opts || {};
    function field(v, what, max) {
      var val = needText(v, what).trim();
      if (val.length > max) err('خانة «' + what + '» طويلة جدًا — الحد الأقصى ' + max + ' حرف.');
      return val;
    }
    var name = field(opts.name, 'اسمك', 100);
    var job = field(opts.job, 'المسمى الوظيفي', 120);
    var company = field(opts.company, 'اسم الشركة', 120);
    var years = opts.years == null || opts.years === '' ? null
      : Math.round(num(opts.years, 'سنوات الخبرة'));
    if (years != null && (years < 0 || years > 60)) err('سنوات الخبرة لازم تكون بين 0 و60.');
    var skillsRaw = txCapOptional(opts.skills, 2000, 'المهارات');
    var skills = skillsRaw.split(/[\n,،;؛]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (skills.length > 12) err('الحد الأقصى 12 مهارة — اختر الأقرب للوظيفة.');
    var achievement = txCapOptional(opts.achievement, 600, 'أبرز إنجاز').trim();
    var recipient = txCapOptional(opts.recipient, 120, 'المخاطَب').trim() || 'السيد/ة مسؤول التوظيف';
    var expLine = years == null ? ''
      : years === 0 ? ' وأنا في بداية مسيرتي المهنية، متحمس لتطبيق ما تعلمته عمليًا'
      : ' ولديّ خبرة عملية تمتد إلى ' + years + (years === 1 ? ' سنة' : years === 2 ? ' سنتين' : ' سنوات') + ' في هذا المجال';
    var parts = [
      'تحية طيبة وبعد،',
      'أتقدم إليكم بطلب شغل وظيفة «' + job + '» المعلن عنها لدى ' + company + '،' +
        expLine + '، وأرى أن خلفيتي ومهاراتي تتناسب مع متطلبات الدور وطبيعة عمل فريقكم.'
    ];
    if (skills.length) {
      parts.push('من أبرز ما أقدمه: ' + skills.join('، ') +
        '. أحرص في عملي على الجودة والالتزام بالمواعيد والتعاون مع الفريق لتحقيق أهداف واضحة وقابلة للقياس.');
    }
    if (achievement) parts.push('ومن أبرز إنجازاتي: ' + achievement.replace(/[.。]+$/, '') + '.');
    parts.push('يسعدني فرصة مناقشة كيف يمكنني الإسهام في نجاح ' + company +
      ' خلال مقابلة شخصية في الوقت المناسب لكم. شاكرًا لكم حسن اهتمامكم، وأتطلع إلى ردكم الكريم.');
    parts.push('مع خالص التقدير،\n' + name);
    return { text: recipient + ' في ' + company + ' المحترم،\n\n' + parts.join('\n\n'),
      name: name, job: job, company: company, skills: skills.length };
  }
  /*__MORE_LOGIC__*/

  var TOOLS = [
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

    { id: 'extractive-summarizer', cat: 'text', name: 'تلخيص استخراجي للنصوص', desc: 'يختار أهم جمل المقال كما هي بتكرار الكلمات — تلخيص استخراجي محلي، مش ذكاء اصطناعي ولا إعادة صياغة.',
      keywords: 'extractive summarizer summary tldr summarize article تلخيص ملخص مقال جمل مهمة استخراجي',
      fields: [F('text', 'النص أو المقال', 'textarea', { wide: true, placeholder: 'الصق المقال هنا…' }),
        F('count', 'عدد جمل الملخص', 'number', { value: 3, min: 1, max: 20 })],
      run: function (v) {
        var r = extractiveSummarize(v.text, v.count);
        return { text: r.text, note: r.all
          ? 'النص كله ' + r.total + ' جملة بس، فالملخص هو النص كاملًا. ده تلخيص استخراجي (اختيار جمل أصلية) مش AI.'
          : 'اتختار ' + r.selected + ' جملة من أصل ' + r.total + ' بتكرار الكلمات المهمة، وبترتيبها الأصلي. ده تلخيص استخراجي محلي مش ذكاء اصطناعي — راجعه قبل النشر.' };
      } },
    { id: 'franco-to-arabic', cat: 'text', name: 'تحويل الفرانكو إلى عربي', desc: 'حوّل كلام الفرانكو (3arabizi) لحروف عربية: 3=ع، 7=ح، 5=خ، 2=ء وغيرها.',
      keywords: 'franco arabizi 3arabizi convert arabic فرانكو عربي تحويل شات',
      fields: [F('text', 'نص الفرانكو', 'textarea', { wide: true, dir: 'ltr', placeholder: 'ana raye7 el madrasa bokra' })],
      run: function (v) {
        return { text: francoToArabic(v.text),
          note: 'تحويل تقريبي بقواعد ثابتة (3=ع، 7=ح، 5=خ، 2=ء، 8=غ، 9=ص، و sh=ش) — الفرانكو ملوش إملاء موحد، فراجع الناتج وعدّل اللي يحتاج.' };
      } },
    { id: 'arabic-transliteration', cat: 'text', name: 'نقحرة العربي إلى حروف لاتينية', desc: 'حوّل أي نص عربي كامل لحروف لاتينية مع الحفاظ على المسافات والترقيم — مفيدة للأسماء والبحث.',
      keywords: 'transliteration arabic latin romanization نقحرة عربي لاتيني اسماء تحويل حروف',
      fields: [F('text', 'النص العربي', 'textarea', { wide: true, placeholder: 'مثال: السلام عليكم، أنا من القاهرة' })],
      run: function (v) {
        return { text: arabicTransliterate(v.text),
          note: 'النقحرة حرفية تقريبية: من غير تشكيل النطق ممكن يختلف عن المقصود (مثلًا ص وس الاتنين s).' };
      } },
    { id: 'remove-emoji-links', cat: 'text', name: 'إزالة الإيموجي والروابط والمنشن', desc: 'نضّف أي نص من الإيموجي و/أو الروابط و/أو المنشن والهاشتاج، واعرف اتشال كام من كل نوع.',
      keywords: 'remove emoji links mentions hashtags clean text ازالة ايموجي روابط منشن هاشتاج تنظيف',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' }),
        F('emoji', 'إزالة الإيموجي', 'checkbox', { value: true }),
        F('links', 'إزالة الروابط', 'checkbox', { value: true }),
        F('mentions', 'إزالة المنشن @', 'checkbox'),
        F('hashtags', 'إزالة الهاشتاج #', 'checkbox')],
      run: function (v) {
        var r = removeEmojiLinks(v.text, v);
        return { text: r.text, note: 'اتشال: ' + r.counts.emoji + ' إيموجي، ' + r.counts.links +
          ' رابط، ' + r.counts.mentions + ' منشن، ' + r.counts.hashtags + ' هاشتاج (المجموع ' + r.counts.total + ').' };
      } },
    { id: 'paragraph-formatter', cat: 'text', name: 'إصلاح النص المكسور الأسطر', desc: 'النص المنسوخ من PDF بيبقى متكسر أسطر قصيرة — الأداة تدمج أسطر كل فقرة وتحافظ على فواصل الفقرات.',
      keywords: 'paragraph formatter fix broken lines pdf copy merge lines اصلاح فقرات اسطر مكسورة نسخ',
      fields: [F('text', 'النص المنسوخ', 'textarea', { wide: true, placeholder: 'الصق النص المكسور الأسطر هنا…' }),
        F('removeHyphenation', 'دمج الكلمات المقطوعة بشرطة في آخر السطر (إنجليزي)', 'checkbox', { value: true })],
      run: function (v) {
        var r = paragraphFormat(v.text, v);
        return { text: r.text, note: 'طلع ' + r.paragraphs + ' فقرة، واتدمج ' + fmt(r.linesMerged, 0) + ' كسر سطر داخل الفقرات.' };
      } },
    { id: 'markdown-stripper', cat: 'text', name: 'إزالة تنسيق Markdown', desc: 'شيل عناوين وروابط وعريض وقوائم الـ Markdown وخلي النص الصافي بس.',
      keywords: 'markdown stripper remove formatting plain text ازالة ماركداون تنسيق نص صافي',
      fields: [F('text', 'نص الـ Markdown', 'textarea', { wide: true, dir: 'ltr', placeholder: '# Title\n\n**Bold** and [a link](https://example.com)' })],
      run: function (v) { return { text: markdownStrip(v.text) }; } },
    { id: 'duplicate-word-remover', cat: 'text', name: 'إزالة الكلمات المكررة المتتالية', desc: 'صلّح غلطة التكرار الشهيرة: «اللي اللي» ترجع «اللي» واحدة، مع عدّ اللي اتشال.',
      keywords: 'remove duplicate repeated words consecutive ازالة كلمات مكررة متتالية تكرار غلطة',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' }),
        F('caseInsensitive', 'تجاهل حالة الحروف (The = the)', 'checkbox', { value: true })],
      run: function (v) {
        var r = duplicateWordRemove(v.text, v);
        return { text: r.text, note: r.removed ? 'اتشال ' + fmt(r.removed, 0) + ' تكرار متتالي.' : 'مفيش كلمات مكررة متتالية في النص.' };
      } },
    { id: 'punctuation-fixer', cat: 'text', name: 'إصلاح علامات الترقيم العربية', desc: 'ظبّط مسافات ، و؛ و؟ و! (لا مسافة قبلها ومسافة بعدها)، ووحّد … وعلامات التنصيص «».',
      keywords: 'punctuation fixer arabic spacing quotes اصلاح ترقيم مسافات علامات تنصيص',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'مثال: ازيك ؟ عامل ايه... قال "تمام" ، الحمد لله' })],
      run: function (v) {
        var r = punctuationFix(v.text);
        return { text: r.text, note: r.changes ? 'اتعمل ' + fmt(r.changes, 0) + ' إصلاح في الترقيم والمسافات.' : 'الترقيم مظبوط أصلًا — مفيش إصلاحات.' };
      } },
    { id: 'extract-numbers', cat: 'text', name: 'استخراج الأرقام وحسابها', desc: 'اسحب كل الأرقام من أي نص (عربية أو إنجليزية) مع مجموعها ومتوسطها وأكبر وأصغر قيمة.',
      keywords: 'extract numbers sum average min max statistics استخراج ارقام مجموع متوسط اكبر اصغر',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'مثال: اشتريت 3 كتب بـ ١٥٠ جنيه وكراسة بـ 25.5' })],
      run: function (v) {
        var r = extractNumbersStats(v.text);
        return { text: 'الأرقام المستخرجة (' + fmt(r.count, 0) + '): ' + r.numbers.map(function (n) { return fmt(n, 4); }).join('، ') +
          '\nالمجموع: ' + fmt(r.sum, 4) + '\nالمتوسط: ' + fmt(r.average, 4) +
          '\nأكبر رقم: ' + fmt(r.max, 4) + '\nأصغر رقم: ' + fmt(r.min, 4) };
      } },
    { id: 'char-frequency', cat: 'text', name: 'توزيع تكرار الحروف', desc: 'أكتر 20 حرف تكرارًا في نصك مع عدد مرات كل حرف ونسبته — تنفع لتحليل النصوص والشفرات.',
      keywords: 'character frequency letter distribution analysis تكرار حروف توزيع تحليل نص',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' }),
        F('includeSpaces', 'حساب المسافات كمان', 'checkbox'),
        F('caseInsensitive', 'دمج الحروف الكبيرة والصغيرة (A = a)', 'checkbox', { value: true })],
      run: function (v) {
        var r = charFrequency(v.text, { includeSpaces: v.includeSpaces, caseInsensitive: v.caseInsensitive });
        var lines = r.rows.map(function (row, i) {
          return (i + 1) + '. ' + (row.char === ' ' ? '(مسافة)' : row.char) + ' — ' +
            fmt(row.count, 0) + ' مرة (' + fmt(row.pct) + '%)';
        });
        return { text: lines.join('\n'),
          note: 'النسبة من إجمالي ' + fmt(r.total, 0) + ' حرف محسوب، وعدد الحروف المختلفة ' + fmt(r.distinct, 0) + '.' };
      } },
    { id: 'palindrome-checker', cat: 'text', name: 'فحص النص المتناظر (Palindrome)', desc: 'هل النص بيتقرأ من الناحيتين زي بعض؟ مع تجاهل اختياري للمسافات والترقيم والتشكيل.',
      keywords: 'palindrome checker reverse same متناظر يقرا من الناحيتين باليندروم',
      fields: [F('text', 'النص', 'text', { wide: true, placeholder: 'مثال: كل في فلك' }),
        F('ignorePunctuation', 'تجاهل المسافات وعلامات الترقيم', 'checkbox', { value: true }),
        F('ignoreDiacritics', 'تجاهل التشكيل والتطويل', 'checkbox', { value: true }),
        F('caseInsensitive', 'تجاهل حالة الحروف (A = a)', 'checkbox', { value: true })],
      run: function (v) {
        var r = palindromeCheck(v.text, v);
        return { text: r.isPalindrome ? 'أيوه — النص متناظر، بيتقرأ من الناحيتين زي بعض.' : 'لأ — النص مش متناظر.',
          note: 'بعد التنظيف: «' + r.normalized + '» ومعكوسه: «' + r.reversed + '».' };
      } },
    { id: 'text-repeater', cat: 'text', name: 'تكرار النص', desc: 'كرر أي نص أو جملة عدد المرات اللي تختاره بفاصل من اختيارك — بحد أقصى لحجم الناتج.',
      keywords: 'text repeater repeat copy multiple times تكرار نص نسخ مرات',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'النص اللي هيتكرر…' }),
        F('count', 'عدد مرات التكرار', 'number', { value: 5, min: 1, max: 10000 }),
        SEL('separator', 'الفاصل بين النسخ', [OPT('newline', 'سطر جديد'), OPT('space', 'مسافة'), OPT('comma', 'فاصلة ومسافة'), OPT('none', 'من غير فاصل'), OPT('custom', 'فاصل مخصص تحت')], 'newline'),
        F('customSeparator', 'الفاصل المخصص', 'text', { placeholder: 'مثال: — أو |' })],
      run: function (v) {
        var sep = v.separator === 'newline' ? '\n' : v.separator === 'space' ? ' ' :
          v.separator === 'comma' ? '، ' : v.separator === 'none' ? '' : String(v.customSeparator || '');
        var r = textRepeat(v.text, v.count, sep);
        return { text: r.text, note: 'اتكرر ' + fmt(r.count, 0) + ' مرة، وحجم الناتج ' + fmt(r.outputLength, 0) + ' حرف.' };
      } },
    { id: 'platform-char-counter', cat: 'text', name: 'عدّاد أحرف المنصات', desc: 'اعرف طول منشورك وكم حرف باقي لك على X وإنستجرام وفيسبوك ولينكدإن وتيك توك بالحدود المعلنة لكل منصة.',
      keywords: 'social media character counter limit x twitter instagram facebook linkedin tiktok عد احرف منصات حد منشور كابشن باقي',
      fields: [F('text', 'نص المنشور', 'textarea', { wide: true, placeholder: 'الصق المنشور هنا…' })],
      run: function (v) {
        if (!String(v.text || '').trim()) return { text: '' };
        var r = platformCharCount(v.text);
        var lines = ['طول النص: ' + fmt(r.count, 0) + ' حرف'];
        r.rows.forEach(function (row) {
          lines.push(row.label + ': الحد ' + fmt(row.limit, 0) + ' — ' +
            (row.ok ? 'باقي لك ' + fmt(row.remaining, 0) + ' حرف ✓' :
              'زايد عن الحد بـ ' + fmt(row.over, 0) + ' حرف ✗'));
        });
        return { text: lines.join('\n'),
          note: 'العدّ بالحروف الظاهرة (Graphemes). تنبيه: X بيحسب الروابط بطول ثابت وبعض الحروف الآسيوية والإيموجي بوزن مضاعف، فعدّ X هنا تقريبي لو نصك فيه روابط أو إيموجي كتير.' };
      } },
    { id: 'duplicate-paragraph-finder', cat: 'text', name: 'كشف الفقرات المكررة', desc: 'يلاقي الفقرات اللي اتكررت في نصك ويقولك كل واحدة اتكررت كام مرة — مفيد قبل نشر مقال طويل.',
      keywords: 'duplicate paragraphs finder repeated text كشف فقرات مكررة تكرار مقال',
      fields: [F('text', 'النص (الفقرات مفصولة بسطر فاضي)', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' }),
        F('ignoreCase', 'تجاهل حالة الحروف (A = a)', 'checkbox', { value: true })],
      run: function (v) {
        var r = duplicateParagraphs(v.text, { ignoreCase: v.ignoreCase });
        if (!r.duplicates.length) {
          return { text: 'مفيش فقرات مكررة — كل فقرة من الـ ' + fmt(r.total, 0) + ' مختلفة عن الباقي.' };
        }
        var lines = r.duplicates.map(function (d, i) {
          var preview = d.text.length > 160 ? d.text.slice(0, 160) + '…' : d.text;
          return (i + 1) + '. اتكررت ' + fmt(d.count, 0) + ' مرات (أول مرة: فقرة رقم ' +
            fmt(d.firstIndex + 1, 0) + '):\n' + preview;
        });
        return { text: lines.join('\n\n'),
          note: 'إجمالي الفقرات ' + fmt(r.total, 0) + '، والمختلف منها ' + fmt(r.unique, 0) +
            '، والمكرر ' + fmt(r.duplicates.length, 0) + ' فقرة. المقارنة بتتجاهل فروق المسافات.' };
      } },
    { id: 'headings-outline-extractor', cat: 'text', name: 'استخراج هيكل العناوين', desc: 'اسحب عناوين Markdown (# و##) والعناوين المرقمة (1. و1.1) من أي نص واعرضها كهيكل متدرج.',
      keywords: 'headings outline extractor markdown toc structure استخراج عناوين هيكل فهرس ماركداون مرقمة',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: '# المقدمة\nنص…\n## أول نقطة\n1.1 تفاصيل' })],
      run: function (v) {
        var r = headingsOutline(v.text);
        return { text: r.outline,
          note: 'اتلقط ' + fmt(r.count, 0) + ' عنوان. الأسطر المرقمة اللي بتنتهي بنقطة جملة بتتستبعد عشان ما تتلخبطش مع القوائم.' };
      } },
    { id: 'quote-formatter', cat: 'text', name: 'تنسيق الاقتباس', desc: 'نسّق أي اقتباس بصيغة Markdown (>) أو علامات «» العربية، مع اسم المصدر اختياريًا.',
      keywords: 'quote formatter markdown blockquote citation تنسيق اقتباس مصدر علامات تنصيص',
      fields: [F('text', 'نص الاقتباس', 'textarea', { wide: true, placeholder: 'اكتب الاقتباس…' }),
        SEL('style', 'التنسيق', [OPT('markdown', 'Markdown — يبدأ بـ >'), OPT('guillemets', 'علامات عربية «»')], 'guillemets'),
        F('source', 'المصدر (اختياري)', 'text', { placeholder: 'مثال: نجيب محفوظ' })],
      run: function (v) { return { text: quoteFormat(v.text, v.style, v.source).text }; } },
    { id: 'sentence-length-analyzer', cat: 'text', name: 'محلّل طول الجمل', desc: 'متوسط طول جملك بالكلمات، وأطول وأقصر جملة، ومؤشر قراءة تقريبي مبني على طول الجملة بس.',
      keywords: 'sentence length analyzer readability average longest shortest تحليل طول جمل قراءة متوسط اطول اقصر',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' })],
      run: function (v) {
        var r = sentenceLengthAnalyze(v.text);
        return { text: 'عدد الجمل: ' + fmt(r.count, 0) +
            '\nمتوسط طول الجملة: ' + fmt(r.avgWords, 1) + ' كلمة (' + fmt(r.avgChars, 0) + ' حرف)' +
            '\nأطول جملة (' + fmt(r.longest.words, 0) + ' كلمة): ' + r.longest.text +
            '\nأقصر جملة (' + fmt(r.shortest.words, 0) + ' كلمة): ' + r.shortest.text +
            '\nمؤشر القراءة التقريبي: ' + r.label,
          note: 'المؤشر تقريبي ومبني على متوسط طول الجملة فقط — مش مقياس قراءة علمي، وصعوبة الكلمات نفسها مش محسوبة.' };
      } },
    { id: 'extract-hashtags-mentions', cat: 'text', name: 'استخراج الهاشتاج والمنشن', desc: 'اسحب كل الهاشتاجات والمنشن من أي منشور مع عدد مرات كل واحد، من غير تكرار في القائمة.',
      keywords: 'extract hashtags mentions social post استخراج هاشتاج منشن منشور تكرار',
      fields: [F('text', 'نص المنشور', 'textarea', { wide: true, placeholder: 'مثال: أهلا @ahmed شوف #تصميم و #AI_BOX' })],
      run: function (v) {
        var r = extractHashtagsMentions(v.text);
        function group(title, items, prefix) {
          if (!items.length) return title + ': لا يوجد';
          return title + ' (' + items.length + ' مختلف):\n' + items.map(function (it) {
            return prefix + it.value + (it.count > 1 ? ' — ' + it.count + ' مرات' : '');
          }).join('\n');
        }
        return { text: group('الهاشتاجات', r.hashtags, '#') + '\n\n' + group('المنشن', r.mentions, '@'),
          note: 'إجمالي الظهور: ' + r.totalHashtags + ' هاشتاج و' + r.totalMentions +
            ' منشن. الإيميلات مش بتتحسب منشن، و#123 الرقمي الصرف مش هاشتاج.' };
      } },
    { id: 'shuffle-lines', cat: 'text', name: 'خلط الأسطر عشوائيًا', desc: 'اخلط ترتيب أي قائمة عشوائيًا — سحب على جوائز أو ترتيب أسماء. ببذرة ثابتة النتيجة بتتكرر زي ما هي كل مرة.',
      keywords: 'shuffle lines randomize list draw seed خلط اسطر عشوائي قائمة سحب بذرة اسماء',
      fields: [F('text', 'الأسطر (كل عنصر في سطر)', 'textarea', { wide: true, placeholder: 'أحمد\nسارة\nمحمد\nنور' }),
        F('seed', 'بذرة ثابتة (اختياري)', 'text', { placeholder: 'مثال: سحب-2026 — نفس البذرة = نفس الترتيب' }),
        F('removeEmpty', 'إزالة الأسطر الفاضية قبل الخلط', 'checkbox', { value: true })],
      run: function (v) {
        var r = shuffleLines(v.text, v.seed, { removeEmpty: v.removeEmpty });
        return { text: r.text,
          note: 'اتخلط ' + fmt(r.count, 0) + ' سطر' + (r.seeded ?
            ' ببذرة ثابتة — نفس الأسطر ونفس البذرة هيدّوك نفس الترتيب دايمًا (قابل للتحقق).' :
            ' عشوائيًا بمولّد آمن من المتصفح — كل مرة ترتيب جديد.') };
      } },
    { id: 'repeated-phrase-finder', cat: 'text', name: 'كشف العبارات المكررة', desc: 'يلاقي العبارات اللي بتتكرر في نصك بعدد كلمات تختاره (2 لحد 8) — عشان تقلل التكرار الأسلوبي.',
      keywords: 'repeated phrases ngram finder duplicate expressions كشف عبارات مكررة تكرار اسلوب n-gram',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' }),
        F('n', 'عدد كلمات العبارة', 'number', { value: 3, min: 2, max: 8 })],
      run: function (v) {
        var r = repeatedPhrases(v.text, v.n);
        if (!r.rows.length) {
          return { text: 'مفيش عبارة من ' + r.n + ' كلمات اتكررت في النص ده.' };
        }
        return { text: r.rows.map(function (row, i) {
            return (i + 1) + '. «' + row.phrase + '» — ' + fmt(row.count, 0) + ' مرات';
          }).join('\n'),
          note: 'اتلاقى ' + fmt(r.distinctRepeated, 0) + ' عبارة مكررة من أصل ' +
            fmt(r.totalWords, 0) + ' كلمة (بيعرض أول 30 بس). العبارات مش بتعدّي حدود الجمل.' };
      } },
    { id: 'arabic-hamza-fixer', cat: 'text', name: 'إصلاح الهمزات الشائعة (تقريبي)', desc: 'يصلّح همزات كلمات شائعة زي «انا» و«الى» و«مسئول» و«انشاء الله» بقواعد ثابتة معلنة — تقريبي، ومش مدقق إملائي.',
      keywords: 'arabic hamza fixer spelling common words اصلاح همزات همزة املاء عربي تقريبي',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'مثال: انا رايح الى المدرسة، والمسئول عن انشاء الله…' })],
      run: function (v) {
        var r = arabicHamzaFix(v.text);
        return { text: r.text,
          note: r.totalChanges ?
            'اتعمل ' + fmt(r.totalChanges, 0) + ' إصلاح: ' + r.changes.map(function (c) {
              return c.from + ' ← ' + c.to + (c.count > 1 ? ' (' + c.count + ')' : '');
            }).join('، ') + '. دي قواعد تقريبية لكلمات شائعة بس — مش مدقق إملائي، راجع الناتج قبل النشر.' :
            'مفيش همزات شائعة محتاجة إصلاح في النص ده. ملحوظة: دي قواعد تقريبية لكلمات محددة — مش مدقق إملائي شامل.' };
      } },
    { id: 'unicode-inspector', cat: 'text', name: 'فاحص حروف يونيكود', desc: 'شوف كل حرف في نصك وكوده U+ وتصنيفه ونطاقه — مفيد لتشخيص الحروف الغريبة والخفية في النصوص المنسوخة.',
      keywords: 'unicode inspector code points characters U+ فاحص يونيكود حروف اكواد تصنيف خفية',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص أو الحروف الغريبة هنا…' })],
      run: function (v) {
        var r = unicodeInspect(v.text);
        return { text: r.rows.map(function (row) {
            return row.display + '  ' + row.code + '  (' + fmt(row.decimal, 0) + ')  ' +
              row.category + ' — ' + row.block;
          }).join('\n'),
          note: 'إجمالي الحروف ' + fmt(r.total, 0) + (r.truncated ?
            '، وبيعرض أول ' + fmt(r.limit, 0) + ' بس عشان الناتج ما يبقاش ضخم.' : '.') +
            ' تصنيف النطاق تقريبي لبعض الرموز.' };
      } },
    { id: 'invisible-characters-remover', cat: 'text', name: 'إزالة الحروف الخفية', desc: 'شيل حروف zero-width والـ BOM وعلامات الاتجاه الخفية من النصوص المنسوخة، واعرف اتشال كام من كل نوع.',
      keywords: 'remove invisible characters zero width BOM direction marks ازالة حروف خفية صفرية اتجاه نسخ',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص المنسوخ هنا…' }),
        F('keepJoiners', 'الحفاظ على روابط الوصل ZWJ/ZWNJ (مهمة لبعض الإيموجي واللغات)', 'checkbox')] ,
      run: function (v) {
        var r = invisibleCharsRemove(v.text, { keepJoiners: v.keepJoiners });
        return { text: r.text,
          note: r.removed ?
            'اتشال ' + fmt(r.removed, 0) + ' حرف خفي: ' + r.breakdown.map(function (b) {
              return b.name + ' ' + b.code + ' (' + b.count + ')';
            }).join('، ') + '. تنبيه: إزالة روابط الوصل ممكن تفكّ إيموجي مركبة.' :
            'النص نضيف — مفيش حروف خفية من الأنواع المعروفة دي.' };
      } },
    { id: 'tabs-spaces-converter', cat: 'text', name: 'تحويل التابات والمسافات', desc: 'حوّل التابات لمسافات بمحاذاة لأقرب مضاعف للعرض، أو مسافات أول السطر لتابات — بعرض تختاره.',
      keywords: 'tabs spaces converter indentation convert تحويل تابات مسافات ازاحة كود',
      fields: [F('text', 'النص أو الكود', 'textarea', { wide: true, dir: 'ltr', placeholder: 'الصق النص هنا…' }),
        SEL('mode', 'الاتجاه', [OPT('tabs-to-spaces', 'تابات ← مسافات'), OPT('spaces-to-tabs', 'مسافات أول السطر ← تابات')], 'tabs-to-spaces'),
        F('width', 'عرض التاب (مسافات)', 'number', { value: 4, min: 1, max: 16 })],
      run: function (v) {
        var r = tabsSpacesConvert(v.text, v.mode, v.width);
        return { text: r.text,
          note: v.mode === 'tabs-to-spaces' ?
            'اتحوّل ' + fmt(r.changed, 0) + ' تاب لمسافات بمحاذاة لأقرب مضاعف لـ ' + r.width + '.' :
            'اتعمل ' + fmt(r.changed, 0) + ' تاب من مسافات أول الأسطر بس (المسافات اللي في نص السطر ما بتتلمسش).' };
      } },
    { id: 'caesar-cipher', cat: 'text', name: 'شفرة قيصر', desc: 'رمّز أو فك شفرة قيصر بإزاحة تختارها — بتدعم الحروف العربية الـ 28 والإنجليزية مع الحفاظ على حالة الحروف.',
      keywords: 'caesar cipher encode decode shift rot شفرة قيصر ترميز فك ازاحة عربي انجليزي',
      fields: [F('text', 'النص أو الشفرة', 'textarea', { wide: true, placeholder: 'مثال: أهلا بالعالم أو Hello' }),
        F('shift', 'الإزاحة', 'number', { value: 3, min: -1000, max: 1000 }),
        SEL('mode', 'العملية', [OPT('encode', 'ترميز'), OPT('decode', 'فك الشفرة')], 'encode')],
      run: function (v) {
        var r = caesarCipher(v.text, v.shift, v.mode);
        return { text: r.text,
          note: 'اتحوّل ' + fmt(r.changed, 0) + ' حرف بإزاحة ' + r.shift +
            '. الهمزات والتاء المربوطة والألف المقصورة والأرقام والترقيم بتفضل زي ما هي. شفرة قيصر للعب والتعليم — مش حماية حقيقية.' };
      } },
        { id: 'punctuation-auditor', cat: 'text', name: 'مدقق علامات الترقيم (تقرير)', desc: 'يكشف أخطاء الترقيم من غير ما يعدّل نصك: مسافة قبل العلامة، تكرار العلامات، أقواس غير متوازنة، وعلامات لاتينية في نص عربي — تقرير بأرقام الأسطر تراجعه بنفسك.',
      keywords: 'punctuation audit checker report brackets مدقق ترقيم علامات اقواس اخطاء تقرير',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' })],
      run: function (v) {
        var r = punctuationAudit(v.text);
        if (r.clean) {
          return { text: 'مفيش ملاحظات ترقيم في النص ده (' + fmt(r.lines, 0) + ' سطر، ' + fmt(r.chars, 0) + ' حرف).',
            note: 'فحص آلي بقواعد ثابتة — ممكن يفوّت أخطاء أسلوبية أو ينبّه على حاجة مقصودة.' };
        }
        var lines = ['الملاحظات: ' + fmt(r.total, 0) + ' في ' + fmt(r.lines, 0) + ' سطر', ''];
        r.issues.forEach(function (issue, i) {
          lines.push((i + 1) + '. سطر ' + issue.line + ': ' + issue.message);
          if (issue.excerpt) lines.push('   «' + issue.excerpt + '»');
        });
        if (r.truncated) lines.push('', '… وملاحظات تانية (العرض واقف عند أول 100).');
        return { text: lines.join('\n'),
          note: 'ده تقرير بس — النص الأصلي ما اتعدّلش. لو عايز إصلاح تلقائي جرّب أداة «إصلاح علامات الترقيم».' };
      } },
    { id: 'headline-template-generator', cat: 'text', name: 'مولّد عناوين قالبية', desc: 'عناوين جاهزة من قوالب عربية ثابتة حوالين موضوعك (معلوماتي، فضول، قوائم، ازاي، أسئلة) — قوالب معلنة مش ذكاء اصطناعي، عدّلها على ذوقك.',
      keywords: 'headline title generator templates blog عناوين قالبية مولد مقال مدونة قوالب',
      fields: [F('topic', 'الموضوع', 'text', { wide: true, placeholder: 'مثال: تعلّم التصميم الجرافيكي' }),
        SEL('style', 'أسلوب العناوين', [OPT('all', 'كل الأساليب'), OPT('informative', 'معلوماتي / دليل'),
          OPT('curiosity', 'فضول وتشويق'), OPT('list', 'قوائم مرقمة'), OPT('how', 'ازاي…'),
          OPT('question', 'أسئلة')], 'all'),
        F('count', 'عدد العناوين', 'number', { value: 10, min: 1, max: 30 })],
      run: function (v) {
        var r = headlineTemplates(v.topic, v.style, v.count);
        return { text: r.headlines.map(function (h, i) { return (i + 1) + '. ' + h; }).join('\n'),
          note: 'دي قوالب ثابتة اتركّب عليها موضوعك — مش عناوين مولّدة بذكاء اصطناعي.' +
            (r.count < Number(v.count) ? ' طلع ' + r.count + ' عنوان بس لأن قوالب الأسلوب ده خلصت — جرّب «كل الأساليب».' : '') };
      } },
    { id: 'poetry-meter-estimator', cat: 'text', name: 'عدّاد مقاطع الشعر (تقريبي)', desc: 'يقدّر عدد المقاطع الصوتية في كل بيت أو شطر ويقارن الأسطر ببعضها عشان تشوف انتظام الوزن — تقدير تقريبي بقاعدة بسيطة، مش تحديد بحر شعري.',
      keywords: 'poetry meter syllables verse arabic شعر مقاطع وزن بحر ابيات تفعيلات تقريبي',
      fields: [F('text', 'الأبيات (كل بيت أو شطر في سطر)', 'textarea', { wide: true,
        placeholder: 'قفا نبك من ذكرى حبيب ومنزل\nبسقط اللوى بين الدخول فحومل' })],
      run: function (v) {
        var r = poetryMeterEstimate(v.text);
        var lines = r.rows.map(function (row) {
          return 'سطر ' + row.line + ': ~' + row.syllables + ' مقطع، ' + row.words + ' كلمة، ' +
            row.letters + ' حرف — ' + row.text;
        });
        lines.push('', 'المتوسط: ~' + r.avgSyllables + ' مقطع للسطر (من ' + r.minSyllables +
          ' لـ' + r.maxSyllables + ').');
        return { text: lines.join('\n'),
          note: 'تقدير تقريبي من حروف المد والتشكيل لو موجود — مش عروض حقيقي ومش بيحدد البحر. ' +
            (r.lines > 1 ? (r.consistent ? 'الأسطر متقاربة في عدد المقاطع (فرق ' + r.spread + ')، وده مؤشر انتظام مبدئي.'
              : 'فيه فرق ' + r.spread + ' مقطع بين أطول وأقصر سطر — راجع الوزن.') : '') };
      } },
    { id: 'text-to-speech-reader', cat: 'text', name: 'قارئ نصوص بصوت الجهاز', desc: 'يقرأ أي نص بصوت جهازك نفسه (Web Speech) بالعربي أو الإنجليزي مع تحكم في السرعة وزر تشغيل وإيقاف — جودة الصوت ووجود صوت عربي بيعتمدوا على جهازك ومتصفحك.',
      keywords: 'text to speech tts read aloud voice قارئ نصوص صوت نطق قراءة صوتية',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص اللي عايز تسمعه…' }),
        SEL('lang', 'لغة القراءة', [OPT('ar-EG', 'عربي (مصر)'), OPT('ar-SA', 'عربي (السعودية)'),
          OPT('ar', 'عربي (عام)'), OPT('en-US', 'English (US)'), OPT('en-GB', 'English (UK)')], 'ar-EG'),
        F('ratePct', 'سرعة القراءة %', 'range', { min: 50, max: 200, step: 10, value: 100 })],
      customRun: function (ctx, v) {
        var synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
        function stop() { if (synth) synth.cancel(); }
        ctx.onCleanup(stop);
        if (!String(v.text || '').trim()) {
          stop();
          ctx.renderPreview(null);
          ctx.setResult({ text: '', blob: null, filename: 'speech-text.txt', mime: 'text/plain' });
          return;
        }
        var r = speechChunks(v.text, 180);
        var box = ctx.el('div', 'tools-interactive');
        var status = ctx.el('p', null, 'جاهز: ' + r.count + ' مقطع صوتي، حوالي ' + r.estMinutes +
          ' دقيقة قراءة. الصوت من جهازك — لو مفيش صوت عربي مثبّت، المتصفح هيستخدم أقرب صوت متاح.');
        var row = ctx.el('div', 'row');
        var playBtn = ctx.el('button', 'btn', '▶ تشغيل'); playBtn.type = 'button';
        var stopBtn = ctx.el('button', 'btn btn-ghost', '■ إيقاف'); stopBtn.type = 'button';
        playBtn.addEventListener('click', function () {
          try {
            ctx.clearError();
            if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
              ctx.showError('متصفحك مش بيدعم قراءة النصوص صوتيًا (Web Speech). جرّب Chrome أو Edge أو Safari حديث.');
              return;
            }
            var val = ctx.values();
            var fresh = speechChunks(val.text, 180);
            synth.cancel();
            var voices = synth.getVoices() || [];
            var voice = null;
            for (var i = 0; i < voices.length; i++) {
              if (voices[i].lang && voices[i].lang.toLowerCase().indexOf(String(val.lang).toLowerCase()) === 0) { voice = voices[i]; break; }
            }
            if (!voice) {
              for (var j = 0; j < voices.length; j++) {
                if (voices[j].lang && voices[j].lang.toLowerCase().indexOf(String(val.lang).slice(0, 2)) === 0) { voice = voices[j]; break; }
              }
            }
            fresh.chunks.forEach(function (chunk, idx) {
              var u = new SpeechSynthesisUtterance(chunk);
              u.lang = val.lang;
              u.rate = Math.min(2, Math.max(0.5, Number(val.ratePct) / 100 || 1));
              if (voice) u.voice = voice;
              if (idx === fresh.chunks.length - 1) {
                u.onend = function () { status.textContent = 'خلصت القراءة.'; };
              }
              synth.speak(u);
            });
            status.textContent = 'بيقرأ دلوقتي (' + fresh.count + ' مقطع)… اضغط «إيقاف» في أي وقت.';
          } catch (e) { ctx.showError(e.message); }
        });
        stopBtn.addEventListener('click', function () {
          stop();
          status.textContent = 'وقفت القراءة.';
        });
        row.appendChild(playBtn); row.appendChild(stopBtn);
        box.appendChild(status); box.appendChild(row);
        ctx.previewEl.replaceChildren(box);
        ctx.setResult({ text: r.chunks.join('\n\n'), blob: null,
          filename: 'speech-text.txt', mime: 'text/plain',
          note: 'النص اتقسم ' + r.count + ' مقطع للقراءة. مفيش ملف صوتي بيتحمّل — القراءة حية بصوت جهازك بس.' });
      } },
    { id: 'username-generator', cat: 'text', name: 'مولّد أسماء مستخدمين', desc: 'اقتراحات أسماء مستخدمين من اسمك العربي أو الإنجليزي بصيغ مختلفة (نقط، شرطات سفلية، أرقام، لاحقات) — التوفر على المنصات مش بيتفحص هنا.',
      keywords: 'username generator handle suggestions instagram اسم مستخدم يوزر نيم اقتراحات حساب',
      fields: [F('name', 'الاسم', 'text', { wide: true, placeholder: 'مثال: محمود زكريا أو Mahmoud Zakria' }),
        SEL('suffix', 'لاحقة اختيارية', [OPT('none', 'من غير لاحقة'), OPT('dev', 'dev — مطوّر'),
          OPT('design', 'design — مصمم'), OPT('pro', 'pro'), OPT('official', 'official — رسمي'),
          OPT('eg', 'eg — مصر')], 'none'),
        F('count', 'عدد الاقتراحات', 'number', { value: 20, min: 5, max: 30 })],
      run: function (v) {
        var r = usernameGenerate(v.name, { suffix: v.suffix, count: v.count });
        return { text: r.usernames.join('\n'),
          note: r.count + ' اقتراح من «' + r.base + '». دي اقتراحات بس — مش بنفحص إن الاسم متاح على أي منصة (مفيش اتصال بالشبكة).' };
      } },
    { id: 'list-formatter', cat: 'text', name: 'منسّق القوائم', desc: 'حوّل أي قائمة بين الأسطر والفواصل والفاصلة العربية وJSON والنقط والترقيم، مع حذف تكرار وترتيب اختياريين — وكشف تلقائي لفاصل الإدخال.',
      keywords: 'list formatter convert comma lines json bullets منسق قائمة فواصل اسطر تحويل ترقيم',
      fields: [F('text', 'القائمة', 'textarea', { wide: true, placeholder: 'تفاح، موز، برتقال\nأو كل عنصر في سطر' }),
        SEL('inputSep', 'فاصل الإدخال', [OPT('auto', 'كشف تلقائي'), OPT('lines', 'أسطر'),
          OPT('comma', 'فاصلة ,'), OPT('semicolon', 'فاصلة منقوطة ; أو ؛'),
          OPT('pipe', 'شرطة عمودية |'), OPT('tab', 'تاب')], 'auto'),
        SEL('output', 'شكل الإخراج', [OPT('lines', 'أسطر'), OPT('comma', 'فواصل ,'),
          OPT('arabic-comma', 'فاصلة عربية ،'), OPT('json', 'JSON Array'),
          OPT('bullets', 'نقط Markdown'), OPT('numbered', 'مرقمة'),
          OPT('quoted', 'مقتبسة "…" بفواصل')], 'lines'),
        F('dedupe', 'حذف العناصر المكررة', 'checkbox'),
        F('sort', 'ترتيب أبجدي/رقمي', 'checkbox')],
      run: function (v) {
        var r = listFormat(v.text, v);
        return { text: r.text,
          note: r.count + ' عنصر' + (r.removedDuplicates ? '، واتشال ' + r.removedDuplicates + ' مكرر' : '') +
            '. فاصل الإدخال: ' + r.inputSep + '.' };
      } },
    { id: 'keyword-sentences-extractor', cat: 'text', name: 'كلمات مفتاحية بجملها', desc: 'يطلّع أكثر الكلمات تكرارًا في نصك (من غير كلمات الربط) وكل كلمة مع أول جملة ظهرت فيها — مفيد لمراجعة محاور مقال أو ملخص سريع.',
      keywords: 'keywords extractor sentences frequency كلمات مفتاحية جمل تكرار محاور مقال',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق المقال أو النص هنا…' }),
        F('count', 'عدد الكلمات المفتاحية', 'number', { value: 10, min: 1, max: 30 })],
      run: function (v) {
        var r = keywordSentences(v.text, v.count);
        var lines = r.rows.map(function (row, i) {
          return (i + 1) + '. ' + row.word + ' — اتكررت ' + fmt(row.count, 0) + ' مرة (' + row.pct + '%)' +
            (row.sentence ? '\n   «' + row.sentence + '»' : '');
        });
        return { text: lines.join('\n'),
          note: 'من ' + fmt(r.totalWords, 0) + ' كلمة معتبرة و' + fmt(r.uniqueWords, 0) +
            ' كلمة مختلفة في ' + fmt(r.sentences, 0) + ' جملة. الترتيب بالتكرار بس — مش تحليل دلالي.' };
      } },
    { id: 'text-to-markdown-table', cat: 'text', name: 'نص إلى جدول Markdown', desc: 'حوّل أسطر مفصولة بشرطة عمودية أو فاصلة أو تاب أو فاصلة منقوطة لجدول Markdown جاهز للصق في GitHub أو Notion، مع تكميل الصفوف الناقصة.',
      keywords: 'markdown table generator convert text جدول ماركداون تحويل اسطر اعمدة',
      fields: [F('text', 'البيانات (كل صف في سطر)', 'textarea', { wide: true, dir: 'auto',
          placeholder: 'الاسم | العمر | المدينة\nأحمد | 30 | القاهرة\nسارة | 25 | الجيزة' }),
        SEL('delimiter', 'الفاصل بين الأعمدة', [OPT('pipe', 'شرطة عمودية |'), OPT('comma', 'فاصلة , (CSV)'),
          OPT('tab', 'تاب'), OPT('semicolon', 'فاصلة منقوطة ;')], 'pipe'),
        F('header', 'أول سطر هو عناوين الأعمدة', 'checkbox', { value: true })],
      run: function (v) {
        var r = textToMarkdownTable(v.text, v);
        return { text: r.text, filename: 'table.md', mime: 'text/markdown',
          note: 'جدول ' + fmt(r.rows, 0) + ' صف × ' + r.cols + ' عمود.' +
            (r.paddedRows ? ' اتكمّل ' + r.paddedRows + ' صف ناقص بخانات فاضية.' : '') +
            ' علامة | جوه الخانات اتهرّبت تلقائيًا.' };
      } },
    { id: 'sentence-opener-repetition', cat: 'text', name: 'فاحص تكرار بداية الجمل', desc: 'يكشف لو جمل كتير بتبدأ بنفس الكلمة أو الكلمتين (زي «وبعدين…» المتكررة) ويريك نسبتها وأمثلة عليها — عشان تنوّع أسلوبك.',
      keywords: 'sentence opener repetition style writing تكرار بداية الجمل اسلوب كتابة تنويع',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' }),
        F('words', 'عدد كلمات البداية', 'number', { value: 2, min: 1, max: 4 })],
      run: function (v) {
        var r = sentenceOpenerRepetition(v.text, v.words);
        if (!r.rows.length) {
          return { text: 'مفيش بداية جملة مكررة في ' + fmt(r.totalSentences, 0) + ' جملة — البدايات متنوعة.',
            note: 'المقارنة بتتجاهل الهمزات وحالة الحروف وعلامات الترقيم في أول الجملة.' };
        }
        var lines = r.rows.map(function (row, i) {
          return (i + 1) + '. «' + row.opener + '…» — ' + fmt(row.count, 0) + ' جملة (' + row.pct + '%)' +
            row.examples.map(function (ex) { return '\n   • ' + ex; }).join('');
        });
        return { text: lines.join('\n'),
          note: fmt(r.totalSentences, 0) + ' جملة، ' + fmt(r.uniqueOpeners, 0) + ' بداية مختلفة، و' +
            r.repeatedGroups + ' بداية مكررة. التكرار ممكن يكون مقصود أسلوبيًا — الحكم ليك.' };
      } },
    { id: 'formal-letter-generator', cat: 'text', name: 'مولّد خطاب رسمي (قالب)', desc: 'خطاب رسمي جاهز من قالب ثابت (طلب، شكوى، اعتذار، شكر، استقالة): اكتب الجهة والموضوع ونقاطك، وخد صياغة رسمية مرتبة تعدّلها قبل الإرسال.',
      keywords: 'formal letter generator template request complaint خطاب رسمي قالب طلب شكوى اعتذار استقالة شكر',
      fields: [SEL('type', 'نوع الخطاب', [OPT('request', 'طلب'), OPT('complaint', 'شكوى'),
          OPT('apology', 'اعتذار'), OPT('thanks', 'شكر وتقدير'), OPT('resignation', 'استقالة')], 'request'),
        F('recipient', 'الجهة / الشخص المرسل إليه', 'text', { placeholder: 'مثال: السيد مدير إدارة الموارد البشرية' }),
        F('subject', 'الموضوع', 'text', { placeholder: 'مثال: طلب إجازة سنوية' }),
        F('body', 'نقاط الخطاب (كل نقطة في سطر)', 'textarea', { wide: true,
          placeholder: 'أطلب إجازة من يوم… إلى يوم…\nسأسلّم مهامي لزميلي قبل الإجازة' }),
        F('sender', 'اسمك (المرسل)', 'text', { placeholder: 'مثال: محمود زكريا' }),
        F('date', 'التاريخ (اختياري)', 'text', { placeholder: 'مثال: 19 ديسمبر 2026' })],
      run: function (v) {
        var r = formalLetterGenerate(v);
        return { text: r.text, filename: 'formal-letter.txt', mime: 'text/plain',
          note: 'خطاب «' + r.label + '» من قالب ثابت بـ' + r.points + ' نقطة — راجعه وعدّل الصياغة على حالتك قبل ما تبعته.' };
      } },
    { id: 'presentation-timing', cat: 'text', name: 'عدّاد زمن الإلقاء والعرض', desc: 'احسب زمن إلقاء نصك أو عرضك التقديمي من عدد كلماته وسرعة كلامك، مع نطاق بطيء/سريع ونصيب كل شريحة وعدد شرائح مقترح.',
      keywords: 'presentation timing speaking time speech duration زمن القاء عرض تقديمي مدة كلام شرائح',
      fields: [F('text', 'نص الإلقاء / ملاحظات العرض', 'textarea', { wide: true, placeholder: 'الصق النص اللي هتقوله…' }),
        F('wpm', 'سرعة الإلقاء (كلمة/دقيقة)', 'number', { value: 130, min: 60, max: 220,
          hint: 'المعتاد: عرض تقديمي 120–150، قراءة هادية 100–120.' }),
        F('slides', 'عدد الشرائح (0 = من غير شرائح)', 'number', { value: 0, min: 0, max: 200 })],
      run: function (v) {
        var r = presentationTiming(v.text, v);
        var lines = ['الكلمات: ' + fmt(r.words, 0),
          'الزمن المتوقع: ' + r.minutes + ' دقيقة (' + fmt(r.totalSeconds, 0) + ' ثانية) بسرعة ' + r.wpm + ' كلمة/دقيقة',
          'نطاق واقعي: من ' + r.fastMinutes + ' دقيقة (سريع) لـ' + r.slowMinutes + ' دقيقة (هادي)'];
        if (r.slides) lines.push('نصيب الشريحة: ' + r.perSlideMinutes + ' دقيقة من ' + r.slides + ' شريحة');
        lines.push('عدد شرائح مقترح للزمن ده: ' + r.recommendedSlidesMin + '–' + r.recommendedSlidesMax +
          ' شريحة (شريحة كل دقيقة ونص لدقيقتين)');
        return { text: lines.join('\n'),
          note: 'تقدير من عدد الكلمات بس — الوقفات والتفاعل والأسئلة هتزود الزمن الفعلي.' };
      } },
    { id: 'ocr-text-cleaner', cat: 'text', name: 'منقّح نصوص OCR (تقريبي)', desc: 'ينضّف النصوص المستخرجة من صور ومستندات ممسوحة: يجمع الحروف العربية المتفرقة، يظبط مسافات الترقيم، ويشيل رموز غريبة — إصلاحات تقريبية لازم تراجعها.',
      keywords: 'ocr text cleaner fix scanned منقح نصوص ممسوحة اصلاح حروف متفرقة ترقيم',
      fields: [F('text', 'نص OCR', 'textarea', { wide: true, placeholder: 'الصق النص المستخرج من الصورة أو المستند…' }),
        F('joinSpaced', 'جمع الحروف العربية المتفرقة (ا ل س ل ا م ← السلام)', 'checkbox', { value: true }),
        F('fixPunctuation', 'تظبيط مسافات علامات الترقيم', 'checkbox', { value: true }),
        F('straySymbols', 'إزالة الرموز الغريبة (� □ | بين الحروف)', 'checkbox', { value: true })],
      run: function (v) {
        var r = ocrTextClean(v.text, v);
        return { text: r.text,
          note: 'اتعمل حوالي ' + fmt(r.totalChanges, 0) + ' إصلاح (حروف متجمعة: ' + r.changes.joinedLetters +
            '، ترقيم: ' + r.changes.punctuation + '، رموز: ' + r.changes.straySymbols +
            '، تطويل: ' + r.changes.tatweel + '). دي قواعد تقريبية — راجع النص كلمة كلمة قبل الاستخدام، خصوصًا الأسماء والأرقام.' };
      } },
    { id: 'table-of-contents-generator', cat: 'text', name: 'مولّد فهرس محتويات', desc: 'حوّل عناوين مرقمة (1. / 1.1) أو Markdown (#) لفهرس محتويات متدرج بروابط Markdown أو نص عادي، مع ترقيم تلقائي للعناوين غير المرقمة.',
      keywords: 'table of contents toc generator headings index فهرس محتويات عناوين ترقيم روابط',
      fields: [F('text', 'العناوين (كل عنوان في سطر)', 'textarea', { wide: true,
          placeholder: '1. المقدمة\n1.1 الهدف\n1.2 النطاق\n2. الأساسيات\n# أو عناوين Markdown' }),
        SEL('format', 'شكل الفهرس', [OPT('markdown', 'Markdown بروابط'), OPT('plain', 'نص عادي متدرج')], 'markdown'),
        F('includeNumbers', 'إظهار الترقيم قبل العنوان', 'checkbox', { value: true })],
      run: function (v) {
        var r = tocGenerate(v.text, v);
        return { text: r.text, filename: 'table-of-contents.md', mime: 'text/markdown',
          note: 'فهرس من ' + fmt(r.count, 0) + ' عنوان حتى المستوى ' + r.maxLevel +
            '. روابط Markdown مبنية من العنوان نفسه — لو منصتك بتولّد روابط مختلفة، عدّلها.' };
      } },
    { id: 'reading-speed-calculator', cat: 'text', name: 'حاسبة سرعة القراءة', desc: 'الصق نصًا قرأته واكتب الزمن اللي خدته بالدقائق والثواني، واحسب سرعتك بالكلمات في الدقيقة ومستواها ووقت قراءة 1000 كلمة.',
      keywords: 'reading speed calculator wpm words per minute حاسبة سرعة قراءة كلمات دقيقة زمن',
      fields: [F('text', 'النص اللي قرأته', 'textarea', { wide: true, placeholder: 'الصق النص كاملًا هنا…' }),
        F('minutes', 'زمن القراءة — دقائق', 'number', { value: 1, min: 0, max: 1440 }),
        F('seconds', 'زمن القراءة — ثوانٍ إضافية', 'number', { value: 0, min: 0, max: 3599 })],
      run: function (v) {
        var r = readingSpeedCalc(v.text, v);
        return { text: 'الكلمات: ' + fmt(r.words, 0) + ' كلمة في ' + fmt(r.seconds, 0) + ' ثانية\n' +
          'سرعتك: ' + fmt(r.wpm, 0) + ' كلمة/دقيقة (' + r.wordsPerSecond + ' كلمة/ثانية)\n' +
          'المستوى: ' + r.level + '\n' +
          'بنفس السرعة، 1000 كلمة تاخد حوالي ' + r.minutesPer1000Words + ' دقيقة.',
          note: 'اقرأ النص كاملًا بصوت داخلي طبيعي ووقّت نفسك من أول كلمة لآخر كلمة. السرعة بتختلف حسب صعوبة النص والهدف (فهم عميق ولا تصفح).' };
      } },
    { id: 'arabic-readability-estimator', cat: 'text', name: 'مقدّر سهولة القراءة العربية (تقريبي)', desc: 'تقدير تقريبي لسهولة قراءة نص عربي من طول الجمل والكلمات ونسبة الكلمات الطويلة، مع درجة من 100 ومستوى مقترح للجمهور.',
      keywords: 'arabic readability estimator score سهولة قراءة عربي تقدير مستوى نص صعوبة',
      fields: [F('text', 'النص العربي', 'textarea', { wide: true, placeholder: 'الصق النص هنا (20 كلمة على الأقل، والأطول أصدق)…' })],
      run: function (v) {
        var r = arabicReadabilityEstimate(v.text);
        return { text: 'درجة السهولة التقديرية: ' + r.score + ' من 100\nالمستوى: ' + r.level + '\n' +
          'الكلمات: ' + fmt(r.words, 0) + ' في ' + fmt(r.sentences, 0) + ' جملة\n' +
          'متوسط طول الجملة: ' + r.avgWordsPerSentence + ' كلمة\n' +
          'متوسط طول الكلمة: ' + r.avgLettersPerWord + ' حرف\n' +
          'الكلمات الطويلة (7 حروف فأكثر): ' + fmt(r.longWords, 0) + ' (' + r.longWordsPct + '%)',
          note: 'ده تقدير تقريبي بمعادلة بسيطة على طول الجمل والكلمات — مش مقياس عربي معتمد ولا بيقيس وضوح الأفكار. استخدمه كمؤشر مقارنة بين نسخ نصك بس.' };
      } },
    { id: 'keyword-clusterer', cat: 'text', name: 'مجمّع الكلمات المفتاحية', desc: 'جمّع قائمة كلمات مفتاحية (SEO أو بحث) في مجموعات متشابهة بتشابه الكلمات المشتركة، مع تجاهل الهمزات والتاء المربوطة وأل التعريف وحذف التكرار.',
      keywords: 'keyword clusterer grouping seo similarity تجميع كلمات مفتاحية مجموعات تشابه سيو',
      fields: [F('text', 'الكلمات المفتاحية (كل واحدة في سطر أو بفواصل)', 'textarea', { wide: true,
          placeholder: 'تصميم شعارات\nتصميم شعار احترافي\nاسعار تصميم الشعارات\nتسويق الكتروني\nخدمات التسويق الالكتروني' }),
        F('threshold', 'درجة التشابه المطلوبة (0.2–0.95)', 'number', { value: 0.5, min: 0.2, max: 0.95,
          hint: 'أعلى = مجموعات أضيق وأدق، أقل = مجموعات أوسع. جرّب 0.4–0.6.' })],
      run: function (v) {
        var r = keywordCluster(v.text, v);
        var lines = r.clusters.map(function (c, i) {
          return 'مجموعة ' + (i + 1) + ' (' + c.items.length + '): ' + c.label + '\n' +
            c.items.map(function (k) { return '  - ' + k; }).join('\n');
        });
        return { text: lines.join('\n\n'),
          note: fmt(r.total, 0) + ' كلمة مفتاحية اتقسمت على ' + r.clusterCount + ' مجموعة (' +
            r.singletons + ' منفردة) بدرجة تشابه ' + r.threshold +
            (r.duplicatesRemoved ? '، واتشال ' + r.duplicatesRemoved + ' تكرار' : '') +
            '. التشابه لفظي (كلمات مشتركة) مش دلالي — راجع المجموعات قبل اعتمادها لخطة محتوى.' };
      } },
    { id: 'email-subject-checker', cat: 'text', name: 'فاحص عنوان الإيميل (تقريبي)', desc: 'افحص عنوان إيميل تسويقي قبل الإرسال: الطول المناسب للموبايل، كلمات ممكن تثير فلاتر الإزعاج، الحروف الكبيرة وعلامات التعجب والإيموجي — درجة وملاحظات.',
      keywords: 'email subject checker spam score headline فاحص عنوان ايميل ازعاج سبام تسويق',
      fields: [F('subject', 'عنوان الإيميل', 'text', { wide: true, placeholder: 'مثال: خصم 50% على التصميم — لفترة محدودة!!' })],
      run: function (v) {
        var r = emailSubjectCheck(v.subject);
        var lines = ['الدرجة التقديرية: ' + r.score + ' من 100 — ' + r.verdict,
          'الطول: ' + r.chars + ' حرف، ' + r.words + ' كلمة' +
            (r.capsRatio ? '، حروف لاتينية كبيرة: ' + r.capsRatio + '%' : '') +
            '، تعجب: ' + r.exclamations + '، استفهام: ' + r.questions + '، إيموجي: ' + r.emojis];
        if (r.issues.length) lines.push('', 'الملاحظات:', r.issues.map(function (i) { return '- ' + i; }).join('\n'));
        else lines.push('', 'مفيش ملاحظات — الطول مناسب ومفيش كلمات مزعجة معروفة.');
        return { text: lines.join('\n'),
          note: 'فحص تقريبي بقواعد عامة وقائمة كلمات شائعة — فلاتر الإزعاج الحقيقية بتعتمد كمان على سمعة المرسل والمحتوى والروابط، فالنتيجة مؤشر مش ضمان وصول.' };
      } },
    { id: 'sms-segment-calculator', cat: 'text', name: 'حاسبة مقاطع رسائل SMS', desc: 'اعرف رسالتك هتتقسم كام مقطع SMS قبل ما تبعتها: إنجليزي GSM-7 (160/153) أو عربي/يونيكود (70/67)، مع الحروف المتبقية في آخر مقطع.',
      keywords: 'sms segment calculator gsm unicode characters حاسبة مقاطع رسائل نصية حروف عربي انجليزي',
      fields: [F('text', 'نص الرسالة', 'textarea', { wide: true, placeholder: 'اكتب الرسالة زي ما هتتبعت بالظبط…' })],
      run: function (v) {
        var r = smsSegmentCalc(v.text);
        return { text: 'الترميز: ' + r.encoding + '\n' +
          'الحروف: ' + fmt(r.chars, 0) + ' (' + fmt(r.units, 0) + ' وحدة ترميز' +
            (r.extChars ? '، منها ' + r.extChars + ' حرف ممتد بيتحسب باتنين' : '') + ')\n' +
          'عدد المقاطع: ' + r.segments + ' (سعة المقطع ' + r.perSegment + ')\n' +
          'المتبقي في آخر مقطع: ' + r.remainingInLast + ' وحدة قبل ما يزيد مقطع جديد.',
          note: 'حرف عربي واحد بيحوّل الرسالة كلها ليونيكود (70 حرف للمقطع). الحساب قياسي GSM 03.38/UCS-2، لكن بعض شركات الاتصالات أو بوابات الإرسال ممكن تحسب أو تسعّر بشكل مختلف — تأكد من مزودك.' };
      } },
    { id: 'whatsapp-formatting-helper', cat: 'text', name: 'مساعد تنسيق واتساب', desc: 'نسّق رسالة واتساب جاهزة للنسخ: عريض ومائل ومشطوب وخط ثابت، مع قوائم نقطية/مرقمة أو اقتباس — كل سطر بيتنسق لوحده.',
      keywords: 'whatsapp formatting bold italic strikethrough list تنسيق واتساب عريض مائل مشطوب قائمة اقتباس',
      fields: [F('text', 'نص الرسالة (كل سطر عنصر)', 'textarea', { wide: true, placeholder: 'عرض اليوم\nخصم على كل التصميمات\nاطلب دلوقتي' }),
        SEL('style', 'تنسيق النص', [OPT('bold', 'عريض *نص*'), OPT('italic', 'مائل _نص_'),
          OPT('bold-italic', 'عريض ومائل *_نص_*'), OPT('strike', 'مشطوب ~نص~'),
          OPT('mono', 'خط ثابت ```نص``` (للكود/الأرقام)'), OPT('none', 'من غير تنسيق نص')], 'bold'),
        SEL('list', 'شكل الأسطر', [OPT('none', 'أسطر عادية'), OPT('bullets', 'قائمة نقطية -'),
          OPT('numbered', 'قائمة مرقمة 1.'), OPT('quote', 'اقتباس >')], 'none')],
      run: function (v) {
        var r = whatsappFormat(v.text, v);
        return { text: r.text,
          note: 'انسخ الناتج والصقه في واتساب زي ما هو — الرموز (* _ ~) هتختفي ويظهر التنسيق. لو النص الأصلي فيه نفس الرموز ممكن تتداخل، راجع قبل الإرسال.' };
      } },
    { id: 'acronym-generator', cat: 'text', name: 'مولّد الاختصارات', desc: 'طلّع اختصار من أول حرف في كل كلمة لعبارة عربية أو إنجليزية (أو قائمة عبارات)، عادي أو بنقط أو بمسافات، مع خيار تجاهل كلمات الربط.',
      keywords: 'acronym generator abbreviation initials مولد اختصارات حروف اولى عبارة اسم',
      fields: [F('text', 'العبارة (أو عبارات، كل واحدة في سطر)', 'textarea', { wide: true,
          placeholder: 'منصة مدار للتعليم الذكي\nArtificial Intelligence Box' }),
        SEL('style', 'شكل الاختصار', [OPT('plain', 'متصل — ABC'), OPT('dotted', 'بنقط — A.B.C.'),
          OPT('spaced', 'بمسافات — A B C')], 'plain'),
        F('skipStopwords', 'تجاهل كلمات الربط (في، من، the، of…)', 'checkbox', { value: true })],
      run: function (v) {
        var r = acronymGenerate(v.text, v);
        return { text: r.text,
          note: r.count + ' اختصار من أول حرف في كل كلمة' +
            (r.skipped ? '، واتجاهل ' + r.skipped + ' عبارة أقل من كلمتين' : '') +
            '. الاختصار العربي بيجمع الحروف الأولى بس ومش بيكوّن كلمة منطوقة بالضرورة.' };
      } },
    { id: 'arabic-password-phrase-generator', cat: 'text', name: 'مولّد عبارة مرور عربية', desc: 'عبارات مرور من كلمات عربية عشوائية آمنة (سهلة الحفظ وصعبة التخمين) بفاصل تختاره، مع تقدير قوة الإنتروبيا بالبت.',
      keywords: 'arabic passphrase password generator secure عبارة مرور كلمة سر عربية امنة عشوائية',
      fields: [F('words', 'عدد الكلمات في العبارة', 'number', { value: 4, min: 3, max: 10,
          hint: '4 كلمات فأكثر أقوى بكتير من كلمة سر قصيرة معقدة.' }),
        F('count', 'عدد الاقتراحات', 'number', { value: 5, min: 1, max: 20 }),
        SEL('separator', 'الفاصل بين الكلمات', [OPT('-', 'شرطة -'), OPT('_', 'شرطة سفلية _'),
          OPT(' ', 'مسافة'), OPT('.', 'نقطة .')], '-'),
        F('addNumber', 'إضافة رقم عشوائي من خانتين في الآخر', 'checkbox', { value: true })],
      run: function (v) {
        var r = arabicPassphraseGenerate(v);
        return { text: r.phrases.join('\n'),
          note: 'قوة تقديرية حوالي ' + r.entropyBits + ' بت (بنك ' + r.bankSize +
            ' كلمة، اختيار عشوائي آمن على جهازك ومش بيتبعت لأي مكان). تنبيه: بعض المواقع بترفض الحروف العربية في كلمات السر أو بتغيّر شكلها — جرّب تسجيل الدخول بعد الحفظ، واحفظها في مدير كلمات سر.' };
      } },
    { id: 'text-binary-hex-converter', cat: 'text', name: 'محول النص والثنائي والست عشري', desc: 'حوّل نصًا (عربي أو إنجليزي) لثنائي أو ست عشري بترميز UTF-8 والعكس، مع فحص صارم للمجموعات والأخطاء.',
      keywords: 'text binary hex converter utf8 encode decode محول نص ثنائي ست عشري ترميز',
      fields: [F('text', 'النص أو البيانات', 'textarea', { wide: true, dir: 'auto', placeholder: 'مثال: مرحبا أو 01001101 01100101…' }),
        SEL('mode', 'نوع التحويل', [OPT('to-binary', 'نص ← ثنائي (مجموعات 8)'),
          OPT('from-binary', 'ثنائي ← نص'), OPT('to-hex', 'نص ← ست عشري'),
          OPT('from-hex', 'ست عشري ← نص')], 'to-binary')],
      run: function (v) {
        var r = textBinaryHexConvert(v.text, v);
        return { text: r.text, note: fmt(r.bytes, 0) + ' بايت بترميز UTF-8 — الحرف العربي بياخد بايتين غالبًا، فعدد المجموعات أكبر من عدد الحروف.' };
      } },
    { id: 'base32-converter', cat: 'text', name: 'محول Base32', desc: 'شفّر نصًا إلى Base32 (RFC 4648) أو فك تشفيره، بترميز UTF-8 وحشو = القياسي — مفيد لمفاتيح التحقق والأنظمة اللي بتفضل حروفًا وأرقامًا بس.',
      keywords: 'base32 converter encode decode rfc4648 محول تشفير فك ترميز',
      fields: [F('text', 'النص أو بيانات Base32', 'textarea', { wide: true, dir: 'auto', placeholder: 'مثال: AI BOX أو IFBAE3DF…' }),
        SEL('mode', 'الاتجاه', [OPT('encode', 'نص ← Base32'), OPT('decode', 'Base32 ← نص')], 'encode')],
      run: function (v) {
        var r = base32Convert(v.text, v);
        return { text: r.text, note: fmt(r.bytes, 0) + ' بايت UTF-8. Base32 ترميز مش تشفير حماية — أي حد يقدر يفكه، فمتستخدموش لإخفاء أسرار.' };
      } },
    { id: 'arabic-lorem-generator', cat: 'text', name: 'نص عربي تجريبي بموضوعات', desc: 'نص عربي تجريبي جاهز للتصميمات حسب الموضوع (عام/تقنية/تعليم/تجارة) وبأشكال فقرات أو عناوين مع فقرات أو قائمة — جمل عربية سليمة مش كلمات عشوائية.',
      keywords: 'arabic lorem placeholder dummy themed text نص عربي تجريبي موضوعات تصميم فقرات عناوين قائمة',
      fields: [SEL('theme', 'الموضوع', [OPT('general', 'عام'), OPT('tech', 'تقنية'),
          OPT('education', 'تعليم'), OPT('business', 'تجارة وأعمال')], 'general'),
        SEL('format', 'الشكل', [OPT('paragraphs', 'فقرات'), OPT('headings', 'عناوين + فقرات'),
          OPT('list', 'قائمة نقطية')], 'paragraphs'),
        F('count', 'العدد', 'number', { value: 3, min: 1, max: 50, hint: 'الحد: 20 فقرة/قسم، 50 عنصر قائمة.' })],
      run: function (v) {
        var r = arabicLoremThemed(v);
        return { text: r.text,
          note: r.count + ' من نص تجريبي بموضوع «' + r.themeLabel + '» — استبدله بالمحتوى الحقيقي قبل النشر. للكلمات/الجمل العشوائية العامة استخدم مولّد Lorem Ipsum.' };
      } },
    { id: 'meeting-action-items-extractor', cat: 'text', name: 'مستخرج مهام الاجتماع', desc: 'الصق محضر اجتماع واستخرج أسطر المهام والمسؤوليات (بكلمات مثل: مطلوب، سيقوم، مهمة) مع المسؤول @ والموعد لو مكتوبين.',
      keywords: 'meeting action items extractor tasks minutes مستخرج مهام اجتماع محضر مسؤوليات مواعيد',
      fields: [F('text', 'محضر الاجتماع أو ملاحظاته', 'textarea', { wide: true,
          placeholder: 'ناقشنا خطة الإطلاق\n@سارة: تجهيز التصميمات بحلول يوم الخميس\nمطلوب مراجعة الميزانية قبل 2026-12-25' })],
      run: function (v) {
        var r = meetingActionItems(v.text);
        if (!r.count) {
          return { text: 'مفيش أسطر مهام واضحة في ' + fmt(r.scannedLines, 0) + ' سطر.',
            note: 'الاستخراج بكلمات مفتاحية (مطلوب، سيقوم، مهمة، يجب…) — لو المهام مكتوبة بصياغة تانية مش هتتلقط. جرّب كتابة كل مهمة في سطر يبدأ بالمسؤول أو «مطلوب».' };
        }
        var lines = r.items.map(function (item, i) {
          return (i + 1) + '. ' + item.text +
            (item.owner ? '\n   المسؤول: ' + item.owner : '') +
            (item.due ? '\n   الموعد: ' + item.due : '');
        });
        return { text: lines.join('\n'), filename: 'action-items.txt', mime: 'text/plain',
          note: r.count + ' مهمة من ' + fmt(r.scannedLines, 0) + ' سطر (' + r.withOwner +
            ' بمسؤول واضح، ' + r.withDue + ' بموعد). استخراج تقريبي بالكلمات المفتاحية — راجع المحضر الأصلي عشان متضيعش مهمة بصياغة مختلفة.' };
      } },
    { id: 'cover-letter-template-ar', cat: 'text', name: 'خطاب تقديم وظيفي (قالب عربي)', desc: 'خطاب تقديم (Cover Letter) عربي من قالب ثابت: الوظيفة والشركة وسنوات الخبرة ومهاراتك وأبرز إنجاز — عدّله على حالتك قبل الإرسال.',
      keywords: 'cover letter template arabic job application خطاب تقديم وظيفي قالب عربي توظيف',
      fields: [F('name', 'اسمك', 'text', { placeholder: 'مثال: محمود زكريا' }),
        F('job', 'المسمى الوظيفي', 'text', { placeholder: 'مثال: مدير فني / Art Director' }),
        F('company', 'اسم الشركة', 'text', { placeholder: 'مثال: شركة الأفق للإعلام' }),
        F('recipient', 'المخاطَب (اختياري)', 'text', { placeholder: 'السيد/ة مسؤول التوظيف' }),
        F('years', 'سنوات الخبرة (اختياري)', 'number', { min: 0, max: 60 }),
        F('skills', 'أهم المهارات (بفواصل أو أسطر، حتى 12)', 'textarea', { wide: true,
          placeholder: 'إدارة الهويات البصرية، تصميم السوشيال ميديا، مونتاج الفيديو' }),
        F('achievement', 'أبرز إنجاز (اختياري)', 'textarea', { wide: true,
          placeholder: 'مثال: قيادة إعادة تصميم هوية زادت تفاعل المنصات بنسبة واضحة' })],
      run: function (v) {
        var r = coverLetterTemplateAr(v);
        return { text: r.text, filename: 'cover-letter.txt', mime: 'text/plain',
          note: 'خطاب من قالب ثابت لوظيفة «' + r.job + '» في ' + r.company +
            (r.skills ? ' بـ' + r.skills + ' مهارة' : '') +
            ' — خصّصه بإنجازات وأرقام حقيقية من خبرتك وراجعه قبل الإرسال، ومتسيبش أي صياغة عامة مش شبهك.' };
      } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'text', TOOLS: TOOLS, logic: {
    wordCounter, caseConvert, reverseText, dedupeLines, sortLines, cleanWhitespace, slugify, loremGenerate, findReplaceText, extractContacts, removeDiacriticsText, convertArabicDigits, numberToWordsAr, textDiffLines, keywordDensity, linePrefixSuffix, wrapTextLines, morseConvert, splitSentencesText
, extractiveSummarize, francoToArabic, arabicTransliterate, removeEmojiLinks, paragraphFormat, markdownStrip, duplicateWordRemove, punctuationFix, extractNumbersStats, charFrequency, palindromeCheck, textRepeat
, platformCharCount, duplicateParagraphs, headingsOutline, quoteFormat, sentenceLengthAnalyze, extractHashtagsMentions, shuffleLines, repeatedPhrases, arabicHamzaFix, unicodeInspect, invisibleCharsRemove, tabsSpacesConvert, caesarCipher
    , punctuationAudit, headlineTemplates, poetryMeterEstimate, speechChunks, usernameGenerate, listFormat, keywordSentences, textToMarkdownTable, sentenceOpenerRepetition, formalLetterGenerate, presentationTiming, ocrTextClean, tocGenerate
    , readingSpeedCalc, arabicReadabilityEstimate, keywordCluster, emailSubjectCheck, smsSegmentCalc, whatsappFormat, acronymGenerate, arabicPassphraseGenerate, textBinaryHexConvert, base32Convert, arabicLoremThemed, meetingActionItems, coverLetterTemplateAr
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
