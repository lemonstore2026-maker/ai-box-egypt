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
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'text', TOOLS: TOOLS, logic: {
    wordCounter, caseConvert, reverseText, dedupeLines, sortLines, cleanWhitespace, slugify, loremGenerate, findReplaceText, extractContacts, removeDiacriticsText, convertArabicDigits, numberToWordsAr, textDiffLines, keywordDensity, linePrefixSuffix, wrapTextLines, morseConvert, splitSentencesText
, extractiveSummarize, francoToArabic, arabicTransliterate, removeEmojiLinks, paragraphFormat, markdownStrip, duplicateWordRemove, punctuationFix, extractNumbersStats, charFrequency, palindromeCheck, textRepeat
, platformCharCount, duplicateParagraphs, headingsOutline, quoteFormat, sentenceLengthAnalyze, extractHashtagsMentions, shuffleLines, repeatedPhrases, arabicHamzaFix, unicodeInspect, invisibleCharsRemove, tabsSpacesConvert, caesarCipher
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
