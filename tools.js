/* AI BOX — free browser-local tools core (index + UI engine).
   Category logic lives in tools-<cat>.js modules, lazy-loaded on first use
   (first open of a tool, or filtering by its category). No network calls for
   tool logic, no AI, no signup. User input is only ever written with
   textContent — never innerHTML. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.AIBOX_TOOLS = api; root.AIBOX_HELPERS = api.helpers; }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { api.mount(); });
    else api.mount();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ================= shared helpers (used by category modules) ================= */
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
  function csvCell(v) {
    var s = v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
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
  function secureRandomInt(max) {
    var limit = Math.floor(4294967296 / max) * max;
    var buf = new Uint32Array(1);
    do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
  }
  function capText(v, what, max) {
    var s = needText(v, what);
    var limit = max || 200000;
    if (s.length > limit) err('النص طويل زيادة — الحد الأقصى ' + fmt(limit, 0) + ' حرف للأداة دي.');
    return s;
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
  var HELPERS = {
    err: err, needText: needText, num: num, fmt: fmt, graphemes: graphemes,
    slugify: slugify, htmlEntitiesEncode: htmlEntitiesEncode,
    htmlEntitiesDecode: htmlEntitiesDecode, parseCsv: parseCsv, csvCell: csvCell,
    jsonParseFriendly: jsonParseFriendly, secureRandomInt: secureRandomInt,
    capText: capText, F: F, SEL: SEL, OPT: OPT
  };

  /* ================= categories + search index ================= */
  var CATEGORIES = [
    { id: 'all', name: 'الكل' },
    { id: 'text', name: 'نصوص' },
    { id: 'dev', name: 'مطوّر' },
    { id: 'util', name: 'مساعدة' },
    { id: 'design', name: 'تصميم وصور' },
    { id: 'biz', name: 'أعمال وسوشيال' },
    { id: 'edu', name: 'تعليم ودراسة' },
    { id: 'health', name: 'صحة وحياة' },
    { id: 'files', name: 'ملفات وبيانات' }
  ];
  var CAT_NAME = {};
  CATEGORIES.forEach(function (c) { if (c.id !== 'all') CAT_NAME[c.id] = c.name; });
  var ICONS = {
    text: '<path d="M5 6h14M5 12h14M5 18h9" stroke="#12283A" stroke-width="2.2" stroke-linecap="round"/>',
    dev: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5" stroke="#12283A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
    util: '<circle cx="12" cy="12" r="3.2" stroke="#12283A" stroke-width="2.2" fill="none"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2" stroke="#12283A" stroke-width="2.2" stroke-linecap="round"/>',
    design: '<rect x="4" y="4" width="16" height="16" rx="2" stroke="#12283A" stroke-width="2.2" fill="none"/><circle cx="9" cy="9" r="1.8" fill="#12283A"/><path d="m5 19 5-5 3 3 3-4 3 4" stroke="#12283A" stroke-width="2.2" stroke-linejoin="round" fill="none"/>',
    biz: '<path d="M4 19V9M10 19V5M16 19v-8M21 19H3" stroke="#12283A" stroke-width="2.2" stroke-linecap="round"/>',
    edu: '<path d="M12 5c-2-1.6-4.5-2-8-2v14c3.5 0 6 .4 8 2 2-1.6 4.5-2 8-2V3c-3.5 0-6 .4-8 2Z" stroke="#12283A" stroke-width="2.2" stroke-linejoin="round" fill="none"/><path d="M12 5v14" stroke="#12283A" stroke-width="2.2"/>',
    health: '<path d="M12 20s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.4-7 10-7 10Z" stroke="#12283A" stroke-width="2.2" stroke-linejoin="round" fill="none"/>',
    files: '<path d="M6 3h8l4 4v14H6Z" stroke="#12283A" stroke-width="2.2" stroke-linejoin="round" fill="none"/><path d="M14 3v4h4" stroke="#12283A" stroke-width="2.2" stroke-linejoin="round" fill="none"/>'
  };
  function icon(cat) {
    return '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[cat] + '</svg>';
  }

  /* [id, cat, name, desc, keywords] — generated from category modules;
     regenerate with the index script after adding tools. */
  var INDEX_RAW = [
/*__INDEX_START__*/
    ["word-counter","text","عدّاد الكلمات والحروف","كلمات وحروف وجمل وفقرات ووقت القراءة — بيفهم العربي.","word counter count characters reading time عد كلمات حروف جمل فقرات"],
    ["case-converter","text","محول حالة الحروف","كبير وصغير وTitle وcamelCase وsnake_case وغيرها.","case converter upper lower title camel snake kebab حالة حروف كبير صغير"],
    ["text-reverser","text","عاكس النص","اعكس الحروف أو الكلمات أو ترتيب الأسطر.","reverse text backwards عكس نص حروف كلمات اسطر"],
    ["duplicate-line-remover","text","إزالة الأسطر المكررة","شيل التكرار من أي قائمة وخلي أول نسخة بس.","remove duplicate lines dedupe اسطر مكررة تكرار قائمة"],
    ["line-sorter","text","ترتيب الأسطر","رتّب أي قائمة أبجديًا أو رقميًا، تصاعدي أو تنازلي.","sort lines alphabetical numeric ترتيب اسطر ابجدي قائمة"],
    ["whitespace-cleaner","text","تنظيف المسافات","نضّف النصوص المنسوخة من المسافات الزيادة والأسطر الفاضية.","whitespace cleaner trim spaces تنظيف مسافات نص منسوخ"],
    ["slug-generator","text","مولّد Slug للروابط","حوّل أي عنوان عربي أو إنجليزي لرابط نظيف جاهز للنشر.","slug generator url permalink رابط عنوان سيو seo"],
    ["lorem-ipsum-generator","text","مولّد نص تجريبي Lorem Ipsum","نص وهمي عربي أو إنجليزي لملء التصميمات — فقرات أو جمل أو كلمات بالعدد اللي تختاره.","lorem ipsum dummy placeholder text generator نص تجريبي وهمي فقرات تصميم"],
    ["find-replace","text","بحث واستبدال","استبدل أي نص بنص تاني، أو استخدم Regex مع $1 للمجموعات — واعرف عدد مرات الاستبدال.","find replace search regex substitute بحث استبدال تغيير نص"],
    ["extract-contacts","text","استخراج الإيميلات والروابط والهواتف","اسحب كل الإيميلات والروابط وأرقام الهواتف من أي نص، من غير تكرار ومرتبة في مجموعات.","extract emails urls phone numbers contacts استخراج ايميلات روابط ارقام هواتف"],
    ["remove-diacritics","text","إزالة التشكيل والتطويل","شيل الحركات والشدة والتطويل (ـــ) من النص العربي، مع توحيد اختياري لـ ة/ه وى/ي.","remove diacritics tashkeel tatweel arabic ازالة تشكيل حركات تطويل"],
    ["arabic-digits-converter","text","محول الأرقام العربية والإنجليزية","حوّل بين الأرقام العربية ٠١٢٣ والإنجليزية 0123 والفارسية ۰۱۲۳ في أي نص.","arabic digits converter numerals ٠١٢ 012 persian تحويل ارقام عربية انجليزية فارسية"],
    ["number-to-words-ar","text","تحويل الرقم إلى كلمات (تفقيط)","حوّل أي رقم صحيح لحد مئات المليارات لكلمات عربية للفواتير والشيكات، مع اسم عملة اختياري.","number to words arabic tafqeet amount invoice cheque تفقيط رقم كلمات فاتورة شيك مبلغ"],
    ["text-diff","text","مقارنة نصين (الفرق)","قارن نسختين سطر بسطر: الأسطر المضافة بـ + والمحذوفة بـ −، بترتيبها الحقيقي في النص.","text diff compare lines difference مقارنة نصين فرق اسطر مضافة محذوفة"],
    ["keyword-density","text","كثافة الكلمات المفتاحية","أكتر 15 كلمة تكرارًا في مقالك مع عدد مراتها ونسبتها — مفيدة لمراجعة الـ SEO.","keyword density seo word frequency كثافة كلمات مفتاحية سيو تكرار"],
    ["line-prefix-suffix","text","بادئة ولاحقة لكل سطر","ضيف نص قبل و/أو بعد كل سطر مرة واحدة — ترقيم، علامات تنصيص، فواصل، أي حاجة.","add prefix suffix each line بادئة لاحقة كل سطر اضافة قبل بعد"],
    ["wrap-text","text","لفّ النص على عرض محدد","كسّر النص الطويل لأسطر بعرض ثابت بالحروف من غير ما تقطع الكلمات — ينفع للعربي والإنجليزي.","wrap text line width word wrap لف نص عرض سطر تكسير اسطر"],
    ["morse-code","text","شفرة مورس","رمّز أو فك شفرة مورس للحروف اللاتينية والأرقام وعلامات الترقيم — الحروف العربية غير مدعومة في مورس القياسي.","morse code encode decode translator شفرة مورس ترميز فك"],
    ["sentence-splitter","text","تقسيم النص إلى جمل","قسّم أي فقرة لجمل كل واحدة في سطر حسب علامات الترقيم، أو بفاصل مخصص من اختيارك.","sentence splitter split sentences تقسيم جمل فقرة اسطر فاصل"],
    ["extractive-summarizer","text","تلخيص استخراجي للنصوص","يختار أهم جمل المقال كما هي بتكرار الكلمات — تلخيص استخراجي محلي، مش ذكاء اصطناعي ولا إعادة صياغة.","extractive summarizer summary tldr summarize article تلخيص ملخص مقال جمل مهمة استخراجي"],
    ["franco-to-arabic","text","تحويل الفرانكو إلى عربي","حوّل كلام الفرانكو (3arabizi) لحروف عربية: 3=ع، 7=ح، 5=خ، 2=ء وغيرها.","franco arabizi 3arabizi convert arabic فرانكو عربي تحويل شات"],
    ["arabic-transliteration","text","نقحرة العربي إلى حروف لاتينية","حوّل أي نص عربي كامل لحروف لاتينية مع الحفاظ على المسافات والترقيم — مفيدة للأسماء والبحث.","transliteration arabic latin romanization نقحرة عربي لاتيني اسماء تحويل حروف"],
    ["remove-emoji-links","text","إزالة الإيموجي والروابط والمنشن","نضّف أي نص من الإيموجي و/أو الروابط و/أو المنشن والهاشتاج، واعرف اتشال كام من كل نوع.","remove emoji links mentions hashtags clean text ازالة ايموجي روابط منشن هاشتاج تنظيف"],
    ["paragraph-formatter","text","إصلاح النص المكسور الأسطر","النص المنسوخ من PDF بيبقى متكسر أسطر قصيرة — الأداة تدمج أسطر كل فقرة وتحافظ على فواصل الفقرات.","paragraph formatter fix broken lines pdf copy merge lines اصلاح فقرات اسطر مكسورة نسخ"],
    ["markdown-stripper","text","إزالة تنسيق Markdown","شيل عناوين وروابط وعريض وقوائم الـ Markdown وخلي النص الصافي بس.","markdown stripper remove formatting plain text ازالة ماركداون تنسيق نص صافي"],
    ["duplicate-word-remover","text","إزالة الكلمات المكررة المتتالية","صلّح غلطة التكرار الشهيرة: «اللي اللي» ترجع «اللي» واحدة، مع عدّ اللي اتشال.","remove duplicate repeated words consecutive ازالة كلمات مكررة متتالية تكرار غلطة"],
    ["punctuation-fixer","text","إصلاح علامات الترقيم العربية","ظبّط مسافات ، و؛ و؟ و! (لا مسافة قبلها ومسافة بعدها)، ووحّد … وعلامات التنصيص «».","punctuation fixer arabic spacing quotes اصلاح ترقيم مسافات علامات تنصيص"],
    ["extract-numbers","text","استخراج الأرقام وحسابها","اسحب كل الأرقام من أي نص (عربية أو إنجليزية) مع مجموعها ومتوسطها وأكبر وأصغر قيمة.","extract numbers sum average min max statistics استخراج ارقام مجموع متوسط اكبر اصغر"],
    ["char-frequency","text","توزيع تكرار الحروف","أكتر 20 حرف تكرارًا في نصك مع عدد مرات كل حرف ونسبته — تنفع لتحليل النصوص والشفرات.","character frequency letter distribution analysis تكرار حروف توزيع تحليل نص"],
    ["palindrome-checker","text","فحص النص المتناظر (Palindrome)","هل النص بيتقرأ من الناحيتين زي بعض؟ مع تجاهل اختياري للمسافات والترقيم والتشكيل.","palindrome checker reverse same متناظر يقرا من الناحيتين باليندروم"],
    ["text-repeater","text","تكرار النص","كرر أي نص أو جملة عدد المرات اللي تختاره بفاصل من اختيارك — بحد أقصى لحجم الناتج.","text repeater repeat copy multiple times تكرار نص نسخ مرات"],
    ["platform-char-counter","text","عدّاد أحرف المنصات","اعرف طول منشورك وكم حرف باقي لك على X وإنستجرام وفيسبوك ولينكدإن وتيك توك بالحدود المعلنة لكل منصة.","social media character counter limit x twitter instagram facebook linkedin tiktok عد احرف منصات حد منشور كابشن باقي"],
    ["duplicate-paragraph-finder","text","كشف الفقرات المكررة","يلاقي الفقرات اللي اتكررت في نصك ويقولك كل واحدة اتكررت كام مرة — مفيد قبل نشر مقال طويل.","duplicate paragraphs finder repeated text كشف فقرات مكررة تكرار مقال"],
    ["headings-outline-extractor","text","استخراج هيكل العناوين","اسحب عناوين Markdown (# و##) والعناوين المرقمة (1. و1.1) من أي نص واعرضها كهيكل متدرج.","headings outline extractor markdown toc structure استخراج عناوين هيكل فهرس ماركداون مرقمة"],
    ["quote-formatter","text","تنسيق الاقتباس","نسّق أي اقتباس بصيغة Markdown (>) أو علامات «» العربية، مع اسم المصدر اختياريًا.","quote formatter markdown blockquote citation تنسيق اقتباس مصدر علامات تنصيص"],
    ["sentence-length-analyzer","text","محلّل طول الجمل","متوسط طول جملك بالكلمات، وأطول وأقصر جملة، ومؤشر قراءة تقريبي مبني على طول الجملة بس.","sentence length analyzer readability average longest shortest تحليل طول جمل قراءة متوسط اطول اقصر"],
    ["extract-hashtags-mentions","text","استخراج الهاشتاج والمنشن","اسحب كل الهاشتاجات والمنشن من أي منشور مع عدد مرات كل واحد، من غير تكرار في القائمة.","extract hashtags mentions social post استخراج هاشتاج منشن منشور تكرار"],
    ["shuffle-lines","text","خلط الأسطر عشوائيًا","اخلط ترتيب أي قائمة عشوائيًا — سحب على جوائز أو ترتيب أسماء. ببذرة ثابتة النتيجة بتتكرر زي ما هي كل مرة.","shuffle lines randomize list draw seed خلط اسطر عشوائي قائمة سحب بذرة اسماء"],
    ["repeated-phrase-finder","text","كشف العبارات المكررة","يلاقي العبارات اللي بتتكرر في نصك بعدد كلمات تختاره (2 لحد 8) — عشان تقلل التكرار الأسلوبي.","repeated phrases ngram finder duplicate expressions كشف عبارات مكررة تكرار اسلوب n-gram"],
    ["arabic-hamza-fixer","text","إصلاح الهمزات الشائعة (تقريبي)","يصلّح همزات كلمات شائعة زي «انا» و«الى» و«مسئول» و«انشاء الله» بقواعد ثابتة معلنة — تقريبي، ومش مدقق إملائي.","arabic hamza fixer spelling common words اصلاح همزات همزة املاء عربي تقريبي"],
    ["unicode-inspector","text","فاحص حروف يونيكود","شوف كل حرف في نصك وكوده U+ وتصنيفه ونطاقه — مفيد لتشخيص الحروف الغريبة والخفية في النصوص المنسوخة.","unicode inspector code points characters U+ فاحص يونيكود حروف اكواد تصنيف خفية"],
    ["invisible-characters-remover","text","إزالة الحروف الخفية","شيل حروف zero-width والـ BOM وعلامات الاتجاه الخفية من النصوص المنسوخة، واعرف اتشال كام من كل نوع.","remove invisible characters zero width BOM direction marks ازالة حروف خفية صفرية اتجاه نسخ"],
    ["tabs-spaces-converter","text","تحويل التابات والمسافات","حوّل التابات لمسافات بمحاذاة لأقرب مضاعف للعرض، أو مسافات أول السطر لتابات — بعرض تختاره.","tabs spaces converter indentation convert تحويل تابات مسافات ازاحة كود"],
    ["caesar-cipher","text","شفرة قيصر","رمّز أو فك شفرة قيصر بإزاحة تختارها — بتدعم الحروف العربية الـ 28 والإنجليزية مع الحفاظ على حالة الحروف.","caesar cipher encode decode shift rot شفرة قيصر ترميز فك ازاحة عربي انجليزي"],
    ["punctuation-auditor","text","مدقق علامات الترقيم (تقرير)","يكشف أخطاء الترقيم من غير ما يعدّل نصك: مسافة قبل العلامة، تكرار العلامات، أقواس غير متوازنة، وعلامات لاتينية في نص عربي — تقرير بأرقام الأسطر تراجعه بنفسك.","punctuation audit checker report brackets مدقق ترقيم علامات اقواس اخطاء تقرير"],
    ["headline-template-generator","text","مولّد عناوين قالبية","عناوين جاهزة من قوالب عربية ثابتة حوالين موضوعك (معلوماتي، فضول، قوائم، ازاي، أسئلة) — قوالب معلنة مش ذكاء اصطناعي، عدّلها على ذوقك.","headline title generator templates blog عناوين قالبية مولد مقال مدونة قوالب"],
    ["poetry-meter-estimator","text","عدّاد مقاطع الشعر (تقريبي)","يقدّر عدد المقاطع الصوتية في كل بيت أو شطر ويقارن الأسطر ببعضها عشان تشوف انتظام الوزن — تقدير تقريبي بقاعدة بسيطة، مش تحديد بحر شعري.","poetry meter syllables verse arabic شعر مقاطع وزن بحر ابيات تفعيلات تقريبي"],
    ["text-to-speech-reader","text","قارئ نصوص بصوت الجهاز","يقرأ أي نص بصوت جهازك نفسه (Web Speech) بالعربي أو الإنجليزي مع تحكم في السرعة وزر تشغيل وإيقاف — جودة الصوت ووجود صوت عربي بيعتمدوا على جهازك ومتصفحك.","text to speech tts read aloud voice قارئ نصوص صوت نطق قراءة صوتية"],
    ["username-generator","text","مولّد أسماء مستخدمين","اقتراحات أسماء مستخدمين من اسمك العربي أو الإنجليزي بصيغ مختلفة (نقط، شرطات سفلية، أرقام، لاحقات) — التوفر على المنصات مش بيتفحص هنا.","username generator handle suggestions instagram اسم مستخدم يوزر نيم اقتراحات حساب"],
    ["list-formatter","text","منسّق القوائم","حوّل أي قائمة بين الأسطر والفواصل والفاصلة العربية وJSON والنقط والترقيم، مع حذف تكرار وترتيب اختياريين — وكشف تلقائي لفاصل الإدخال.","list formatter convert comma lines json bullets منسق قائمة فواصل اسطر تحويل ترقيم"],
    ["keyword-sentences-extractor","text","كلمات مفتاحية بجملها","يطلّع أكثر الكلمات تكرارًا في نصك (من غير كلمات الربط) وكل كلمة مع أول جملة ظهرت فيها — مفيد لمراجعة محاور مقال أو ملخص سريع.","keywords extractor sentences frequency كلمات مفتاحية جمل تكرار محاور مقال"],
    ["text-to-markdown-table","text","نص إلى جدول Markdown","حوّل أسطر مفصولة بشرطة عمودية أو فاصلة أو تاب أو فاصلة منقوطة لجدول Markdown جاهز للصق في GitHub أو Notion، مع تكميل الصفوف الناقصة.","markdown table generator convert text جدول ماركداون تحويل اسطر اعمدة"],
    ["sentence-opener-repetition","text","فاحص تكرار بداية الجمل","يكشف لو جمل كتير بتبدأ بنفس الكلمة أو الكلمتين (زي «وبعدين…» المتكررة) ويريك نسبتها وأمثلة عليها — عشان تنوّع أسلوبك.","sentence opener repetition style writing تكرار بداية الجمل اسلوب كتابة تنويع"],
    ["formal-letter-generator","text","مولّد خطاب رسمي (قالب)","خطاب رسمي جاهز من قالب ثابت (طلب، شكوى، اعتذار، شكر، استقالة): اكتب الجهة والموضوع ونقاطك، وخد صياغة رسمية مرتبة تعدّلها قبل الإرسال.","formal letter generator template request complaint خطاب رسمي قالب طلب شكوى اعتذار استقالة شكر"],
    ["presentation-timing","text","عدّاد زمن الإلقاء والعرض","احسب زمن إلقاء نصك أو عرضك التقديمي من عدد كلماته وسرعة كلامك، مع نطاق بطيء/سريع ونصيب كل شريحة وعدد شرائح مقترح.","presentation timing speaking time speech duration زمن القاء عرض تقديمي مدة كلام شرائح"],
    ["ocr-text-cleaner","text","منقّح نصوص OCR (تقريبي)","ينضّف النصوص المستخرجة من صور ومستندات ممسوحة: يجمع الحروف العربية المتفرقة، يظبط مسافات الترقيم، ويشيل رموز غريبة — إصلاحات تقريبية لازم تراجعها.","ocr text cleaner fix scanned منقح نصوص ممسوحة اصلاح حروف متفرقة ترقيم"],
    ["table-of-contents-generator","text","مولّد فهرس محتويات","حوّل عناوين مرقمة (1. / 1.1) أو Markdown (#) لفهرس محتويات متدرج بروابط Markdown أو نص عادي، مع ترقيم تلقائي للعناوين غير المرقمة.","table of contents toc generator headings index فهرس محتويات عناوين ترقيم روابط"],
    ["reading-speed-calculator","text","حاسبة سرعة القراءة","الصق نصًا قرأته واكتب الزمن اللي خدته بالدقائق والثواني، واحسب سرعتك بالكلمات في الدقيقة ومستواها ووقت قراءة 1000 كلمة.","reading speed calculator wpm words per minute حاسبة سرعة قراءة كلمات دقيقة زمن"],
    ["arabic-readability-estimator","text","مقدّر سهولة القراءة العربية (تقريبي)","تقدير تقريبي لسهولة قراءة نص عربي من طول الجمل والكلمات ونسبة الكلمات الطويلة، مع درجة من 100 ومستوى مقترح للجمهور.","arabic readability estimator score سهولة قراءة عربي تقدير مستوى نص صعوبة"],
    ["keyword-clusterer","text","مجمّع الكلمات المفتاحية","جمّع قائمة كلمات مفتاحية (SEO أو بحث) في مجموعات متشابهة بتشابه الكلمات المشتركة، مع تجاهل الهمزات والتاء المربوطة وأل التعريف وحذف التكرار.","keyword clusterer grouping seo similarity تجميع كلمات مفتاحية مجموعات تشابه سيو"],
    ["email-subject-checker","text","فاحص عنوان الإيميل (تقريبي)","افحص عنوان إيميل تسويقي قبل الإرسال: الطول المناسب للموبايل، كلمات ممكن تثير فلاتر الإزعاج، الحروف الكبيرة وعلامات التعجب والإيموجي — درجة وملاحظات.","email subject checker spam score headline فاحص عنوان ايميل ازعاج سبام تسويق"],
    ["sms-segment-calculator","text","حاسبة مقاطع رسائل SMS","اعرف رسالتك هتتقسم كام مقطع SMS قبل ما تبعتها: إنجليزي GSM-7 (160/153) أو عربي/يونيكود (70/67)، مع الحروف المتبقية في آخر مقطع.","sms segment calculator gsm unicode characters حاسبة مقاطع رسائل نصية حروف عربي انجليزي"],
    ["whatsapp-formatting-helper","text","مساعد تنسيق واتساب","نسّق رسالة واتساب جاهزة للنسخ: عريض ومائل ومشطوب وخط ثابت، مع قوائم نقطية/مرقمة أو اقتباس — كل سطر بيتنسق لوحده.","whatsapp formatting bold italic strikethrough list تنسيق واتساب عريض مائل مشطوب قائمة اقتباس"],
    ["acronym-generator","text","مولّد الاختصارات","طلّع اختصار من أول حرف في كل كلمة لعبارة عربية أو إنجليزية (أو قائمة عبارات)، عادي أو بنقط أو بمسافات، مع خيار تجاهل كلمات الربط.","acronym generator abbreviation initials مولد اختصارات حروف اولى عبارة اسم"],
    ["arabic-password-phrase-generator","text","مولّد عبارة مرور عربية","عبارات مرور من كلمات عربية عشوائية آمنة (سهلة الحفظ وصعبة التخمين) بفاصل تختاره، مع تقدير قوة الإنتروبيا بالبت.","arabic passphrase password generator secure عبارة مرور كلمة سر عربية امنة عشوائية"],
    ["text-binary-hex-converter","text","محول النص والثنائي والست عشري","حوّل نصًا (عربي أو إنجليزي) لثنائي أو ست عشري بترميز UTF-8 والعكس، مع فحص صارم للمجموعات والأخطاء.","text binary hex converter utf8 encode decode محول نص ثنائي ست عشري ترميز"],
    ["base32-converter","text","محول Base32","شفّر نصًا إلى Base32 (RFC 4648) أو فك تشفيره، بترميز UTF-8 وحشو = القياسي — مفيد لمفاتيح التحقق والأنظمة اللي بتفضل حروفًا وأرقامًا بس.","base32 converter encode decode rfc4648 محول تشفير فك ترميز"],
    ["arabic-lorem-generator","text","نص عربي تجريبي بموضوعات","نص عربي تجريبي جاهز للتصميمات حسب الموضوع (عام/تقنية/تعليم/تجارة) وبأشكال فقرات أو عناوين مع فقرات أو قائمة — جمل عربية سليمة مش كلمات عشوائية.","arabic lorem placeholder dummy themed text نص عربي تجريبي موضوعات تصميم فقرات عناوين قائمة"],
    ["meeting-action-items-extractor","text","مستخرج مهام الاجتماع","الصق محضر اجتماع واستخرج أسطر المهام والمسؤوليات (بكلمات مثل: مطلوب، سيقوم، مهمة) مع المسؤول @ والموعد لو مكتوبين.","meeting action items extractor tasks minutes مستخرج مهام اجتماع محضر مسؤوليات مواعيد"],
    ["cover-letter-template-ar","text","خطاب تقديم وظيفي (قالب عربي)","خطاب تقديم (Cover Letter) عربي من قالب ثابت: الوظيفة والشركة وسنوات الخبرة ومهاراتك وأبرز إنجاز — عدّله على حالتك قبل الإرسال.","cover letter template arabic job application خطاب تقديم وظيفي قالب عربي توظيف"],
    ["json-formatter","dev","تنسيق JSON","نسّق أو صغّر أو رتّب مفاتيح JSON مع رسالة خطأ واضحة.","json formatter validator minify sort تنسيق تحقق"],
    ["json-to-csv","dev","JSON إلى CSV","حوّل مصفوفة كائنات JSON لجدول CSV يفتح في Excel.","json to csv convert excel تحويل جدول"],
    ["csv-to-json","dev","CSV إلى JSON","حوّل جدول CSV لـJSON جاهز للاستخدام في الكود.","csv to json convert تحويل جدول اكسل"],
    ["base64","dev","Base64 ترميز وفك","رمّز أو فك أي نص — بيدعم العربي UTF-8 بالكامل.","base64 encode decode ترميز فك تشفير"],
    ["url-encoder","dev","ترميز الروابط URL","رمّز أو فك روابط ونصوص عربية بأمان.","url encode decode percent رابط ترميز فك"],
    ["html-entities","dev","HTML Entities","حوّل الرموز الخاصة لصيغة آمنة داخل صفحات الويب أو العكس.","html entities encode decode escape رموز"],
    ["jwt-decoder","dev","فك توكن JWT","شوف محتوى التوكن وتاريخ انتهائه — من غير ما يغادر جهازك.","jwt decoder token فك توكن انتهاء"],
    ["regex-tester","dev","اختبار Regex","جرّب النمط على نص وشوف كل المطابقات والمجموعات.","regex tester regular expression pattern اختبار نمط"],
    ["cron-explainer","dev","شرح Cron ومواعيد التشغيل","اشرح تعبير Cron بالعربي وشوف أقرب 5 مواعيد تشغيل من دلوقتي.","cron explainer schedule crontab expression شرح جدولة مواعيد تشغيل"],
    ["sql-formatter","dev","تنسيق SQL","تنسيق أساسي لاستعلامات SQL: كلمات مفتاحية كبيرة وكل جزء في سطر.","sql formatter beautify query select تنسيق استعلام قاعدة بيانات"],
    ["xml-formatter","dev","تنسيق XML والتحقق منه","نسّق XML بمسافات بادئة، مع كشف الوسوم المفتوحة أو غير المتطابقة.","xml formatter validator beautify indent تنسيق تحقق وسوم"],
    ["json-path","dev","استخراج قيمة بمسار JSON","هات قيمة من جوه JSON بمسار زي user.address.city أو items[0].name.","json path query extract value مسار استخراج قيمة"],
    ["hash-generator","dev","مولّد هاش SHA","احسب بصمة SHA-256 أو SHA-384 أو SHA-512 لأي نص على جهازك.","hash generator sha256 sha384 sha512 checksum fingerprint هاش بصمة تشفير"],
    ["ip-subnet","dev","حاسبة شبكات IP وCIDR","من عنوان CIDR: الشبكة والبث وأول وآخر جهاز وعدد العناوين المتاحة.","ip subnet calculator cidr network broadcast hosts شبكة عناوين قناع"],
    ["chmod-calculator","dev","حاسبة صلاحيات chmod","حوّل بين الصيغة الرقمية 755 والرمزية rwxr-xr-x مع شرح كل صلاحية.","chmod calculator permissions octal symbolic linux صلاحيات ملفات"],
    ["http-status","dev","معنى أكواد HTTP","اكتب كود زي 404 أو 503 واعرف معناه وتصنيفه بالعربي.","http status code meaning 404 500 error اكواد حالة خطأ خادم"],
    ["mime-lookup","dev","بحث أنواع MIME","من امتداد الملف لنوع MIME أو العكس — png أو image/png.","mime type lookup extension content-type امتداد ملف نوع"],
    ["user-agent-parser","dev","تحليل User-Agent","الصق نص User-Agent واعرف المتصفح ونظام التشغيل ونوع الجهاز.","user agent parser browser os device ua متصفح نظام تشغيل جهاز"],
    ["query-string-parser","dev","تحليل Query String","فك باراميترز أي رابط أو Query String لأسطر واضحة مع فك الترميز.","query string parser url parameters params رابط باراميترز تحليل"],
    ["markdown-table","dev","CSV إلى جدول Markdown","حوّل جدول CSV لجدول Markdown جاهز للصق في README أو أي مستند.","csv to markdown table convert جدول ماركداون تحويل"],
    ["html-to-text","dev","استخراج النص من HTML","شيل الوسوم والسكربتات والستايلات وخلي النص الظاهر بس، بأسطر مرتبة.","html to text strip tags extract plain text استخراج نص وسوم"],
    ["css-minifier","dev","تصغير وتنسيق CSS","صغّر CSS للنشر أو نسّقه للقراءة، مع الحفاظ على النصوص وروابط url.","css minifier beautifier formatter compress تصغير تنسيق ضغط"],
    ["curl-to-fetch","dev","تحويل cURL إلى fetch","حوّل أمر cURL لكود fetch JavaScript جاهز — تحليل نصي بس، من غير تنفيذ أي حاجة.","curl to fetch javascript convert api request تحويل طلب"],
    ["gitignore-generator","dev","توليد .gitignore","ابني ملف .gitignore من قوالب جاهزة لمشروعك من غير تكرار أسطر.","gitignore generator node python react laravel vscode macos قالب تجاهل"],
    ["password-strength-checker","dev","فحص قوة كلمة السر","قيّم قوة كلمة سر على جهازك بس — ما بتتبعتش لأي مكان، والتقييم إرشادي.","password strength checker strong weak security كلمة سر قوة امان"],
    ["arabic-fake-data","dev","بيانات تجريبية عربية","ولّد أسماء ومدن وشركات وإيميلات وهواتف مصرية وهمية للتجربة، JSON أو CSV.","fake data generator arabic egyptian names test بيانات وهمية تجريبية اسماء"],
    ["readme-generator","dev","توليد README","ابني ملف README.md من قالب واضح: اسم ووصف ومميزات وتثبيت واستخدام وترخيص.","readme generator markdown github project توليد ملف مشروع توثيق"],
    ["css-unit-converter","dev","تحويل وحدات CSS","حوّل بين px وrem وem و% وvw وvh وpt بحجم خط أساس وأبعاد شاشة من عندك.","css unit converter px rem em vw vh pt تحويل وحدات مقاسات"],
    ["json-schema-checker","dev","فحص JSON Schema (مبسّط)","افحص JSON ضد Schema مبسّط: النوع والحقول المطلوبة والقيم المسموحة والحدود، بتقرير بالمسار.","json schema validator check required type enum تحقق مخطط فحص"],
    ["meta-tags-generator","dev","توليد وسوم Meta وSEO","ولّد وسوم SEO وOpen Graph وTwitter Card جاهزة للصق في head الصفحة.","meta tags generator seo open graph twitter card og وسوم مشاركة بحث"],
    ["duplicate-url-checker","dev","كشف الروابط المكررة","اكتشف الروابط المكررة في قائمة مع توحيد www والشرطة الأخيرة والبروتوكول.","duplicate url checker dedupe links repeated روابط مكررة تكرار قائمة"],
    ["env-to-json","dev","تحويل .env وJSON","حوّل ملف .env لـJSON والعكس، مع تجاهل التعليقات والتعامل مع علامات التنصيص.","env to json dotenv convert variables environment تحويل متغيرات بيئة"],
    ["semver-compare","dev","مقارنة إصدارات SemVer","قارن إصدارين بصيغة SemVer واعرف مين الأحدث وأي جزء اختلف بالظبط.","semver compare version major minor patch prerelease مقارنة اصدار نسخة"],
    ["cron-builder","dev","بناء تعبير Cron","ابني تعبير Cron من اختيارات بسيطة بدل ما تكتبه بإيدك، مع شرح وأقرب مواعيد.","cron builder generator schedule expression crontab بناء جدولة تعبير"],
    ["regex-escape","dev","هروب نص لـRegex","حوّل أي نص عادي لصيغة آمنة تُستخدم حرفيًا جوه Regex من غير ما رموزه تتفسر.","regex escape literal special characters هروب رموز نص حرفي"],
    ["json-diff","dev","مقارنة JSON (Diff)","قارن JSONين وشوف اللي اتضاف واتحذف واتغير، كل فرق بمساره.","json diff compare difference changes مقارنة فروق اختلاف"],
    ["json-flatten","dev","تسطيح JSON وفكّه","سطّح JSON متداخل لمفاتيح بنقط زي user.address.city، أو اعكس العملية.","json flatten unflatten nested dot keys تسطيح متداخل مفاتيح"],
    ["typescript-from-json","dev","توليد TypeScript من JSON","استنتج واجهات TypeScript من عينة JSON: أنواع ومصفوفات وحقول اختيارية.","typescript from json interface types generate توليد واجهات انواع"],
    ["robots-txt-generator","dev","توليد robots.txt","ابني ملف robots.txt بقواعد سماح ومنع ورابط Sitemap ومهلة زحف اختيارية.","robots txt generator disallow allow sitemap crawl زحف منع سماح محركات بحث"],
    ["sitemap-generator","dev","توليد sitemap.xml","حوّل قائمة روابط لملف sitemap.xml مع تاريخ تعديل وتكرار وأولوية اختيارية.","sitemap xml generator urls seo خريطة موقع روابط محركات بحث"],
    ["mock-api-json-generator","dev","توليد بيانات Mock JSON","ولّد سجلات JSON وهمية من قالب حقول تحدده بنفسك، ببذرة اختيارية لنتائج ثابتة.","mock api json generator fake data seed test بيانات وهمية تجريبية قالب بذرة"],
    ["regex-explainer","dev","شرح Regex (مبسّط)","اشرح نمط Regex جزء جزء بالعربي — شرح مبسّط معلن، مش مرجع كامل لمواصفة المحرك.","regex explainer explain pattern regular expression شرح نمط تعبير منتظم"],
    ["html-to-jsx","dev","تحويل HTML إلى JSX","حوّل HTML لـJSX: class تبقى className، الوسوم المفردة تتقفل، وstyle يبقى كائن.","html to jsx convert react class classname تحويل رياكت وسوم"],
    ["css-to-tailwind-approx","dev","CSS إلى Tailwind (تقريبي)","حوّل خصائص CSS الشائعة لكلاسات Tailwind — تحويل تقريبي معلن مع قائمة باللي ما اتحوّلش.","css to tailwind convert classes utility تحويل كلاسات تقريبي"],
    ["docker-compose-generator","dev","توليد docker-compose","ابني ملف docker-compose.yml لخدمة واحدة: صورة ومنافذ وبيئة وأحجام واعتماديات.","docker compose generator yaml service container توليد حاوية خدمة منافذ"],
    ["sql-to-json-schema","dev","SQL إلى JSON Schema (مبسّط)","حوّل CREATE TABLE مبسّط لـJSON Schema: أنواع وحقول مطلوبة وقيم افتراضية، بحدود معلنة.","sql create table to json schema convert مخطط جدول تحويل اعمدة"],
    ["uuid-v7-ulid-generator","dev","توليد UUID v7 وULID","ولّد معرّفات UUID v7 أو ULID مرتبة بالوقت، بعدد تختاره وعشوائية آمنة من جهازك.","uuid v7 ulid generator id sortable معرّف توليد مرتب وقت"],
    ["graphql-formatter","dev","تنسيق GraphQL (مبسّط)","نسّق استعلام GraphQL بمسافات بادئة واضحة — تنسيق مبسّط معلن، مش تحقق من الـSchema.","graphql formatter beautify query mutation fragment تنسيق استعلام"],
    ["jwt-builder","dev","إنشاء JWT (HS256)","ابني توكن JWT موقّع HS256 بسر محلي على جهازك — للتجربة والتطوير بس.","jwt builder create sign hs256 token انشاء توكن توقيع سر"],
    ["css-variables-extractor","dev","استخراج متغيرات CSS","طلّع كل متغيرات CSS (--name) وقيمها والمحدد اللي اتعرفت فيه، مع تنبيه بالمكرر.","css variables extract custom properties root استخراج متغيرات قيم"],
    ["url-parser","dev","تفكيك رابط URL","فكّك أي رابط: البروتوكول والمضيف والمسار والباراميترات والهاش، مفكوكة الترميز.","url parser parse link protocol host path params query تفكيك رابط باراميترات"],
    ["git-commit-message-builder","dev","بناء رسالة Git Commit","ابني رسالة Conventional Commits: نوع ونطاق ووصف وجسم وتغيير كاسر وتذييل.","git commit message conventional builder feat fix رسالة التزام نوع نطاق"],
    ["nginx-config-generator","dev","توليد إعدادات nginx","ابني قالب server block لموقع ثابت أو Reverse Proxy، مع خيار SPA وWebSocket.","nginx config generator server block reverse proxy static توليد اعدادات خادم بروكسي"],
    ["markdown-to-html","dev","Markdown إلى HTML (مبسّط)","حوّل Markdown مبسّط معلن لـHTML آمن: عناوين وقوائم وروابط وكود، والإدخال دايمًا مهروب.","markdown to html convert md headings lists تحويل عناوين قوائم"],
    ["xml-to-json","dev","XML إلى JSON","حوّل XML لـJSON بقواعد معلنة: الخصائص في @attributes والنص المختلط في #text والمكرر مصفوفة.","xml to json convert attributes cdata تحويل خصائص عناصر"],
    ["csv-to-sql-insert","dev","CSV إلى SQL INSERT","حوّل جدول CSV لعبارات INSERT باسم جدول، بهروب آمن للنصوص وNULL للخلايا الفاضية.","csv to sql insert statements table import تحويل عبارات ادخال جدول"],
    ["http-headers-analyzer","dev","تحليل هيدرز HTTP","الصق هيدرز استجابة وحلّلها: أمان وكاش ونوع محتوى وكوكيز وتنبيهات عملية.","http headers analyzer security cache content-type cookies تحليل هيدرز امان كاش"],
    ["css-specificity-calculator","dev","حاسبة خصوصية CSS","احسب خصوصية محدد CSS بصيغة a-b-c مع شرح كل جزء — وبيدعم :is و:not و:where.","css specificity calculator selector a b c خصوصية محدد حساب"],
    ["dns-record-generator","dev","توليد سجلات DNS للإيميل","ولّد سجلات SPF وDMARC وقالب DKIM لدومينك، مع تنبيهات إعداد عملية.","dns spf dmarc dkim txt records email domain سجلات دومين ايميل حماية"],
    ["csp-header-generator","dev","توليد هيدر CSP","ابني Content-Security-Policy من قالب صارم أو متوازن ومصادر إضافية تختارها.","csp content security policy header generator xss هيدر امان سياسة محتوى"],
    ["cors-headers-checker","dev","فحص هيدرز CORS","الصق هيدرز رد وافحص نصيًا: هل الـOrigin والطريقة وبيانات الاعتماد هيعدّوا من المتصفح؟","cors checker access-control allow origin credentials preflight فحص هيدرز اصل متصفح"],
    ["openapi-endpoints-list","dev","قائمة نقاط OpenAPI (مبسّط)","حوّل مواصفة OpenAPI/Swagger بصيغة JSON لقائمة Endpoints مرتبة بالطريقة والمسار والباراميترات.","openapi swagger endpoints list paths operations api قائمة نقاط نهاية مواصفة"],
    ["json-structure-analyzer","dev","تحليل بنية وحجم JSON","حجم وعمق وعدد العناصر والمفاتيح الأكثر تكرارًا وتنبيهات بنيوية لأي JSON.","json structure analyzer size depth keys performance تحليل بنية حجم عمق اداء"],
    ["protobuf-to-typescript","dev","Protobuf إلى TypeScript (مبسّط)","حوّل رسائل وحقول .proto لواجهات TypeScript، والـenums لأنواع اتحادية.","protobuf proto to typescript interface message enum تحويل مخطط انواع"],
    ["css-compatibility-checker","dev","فحص توافق CSS (قائمة معلنة)","اكتشف خصائص CSS حديثة في كودك مع ملحوظة دعم وبديل عملي لكل واحدة.","css compatibility checker modern features fallback has container فحص توافق خصائص حديثة بدائل"],
    ["htaccess-redirect-generator","dev","توليد تحويلات .htaccess","حوّل قائمة مسارات قديمة وجديدة لقواعد Redirect، مع فرض HTTPS وwww اختياريًا.","htaccess redirect generator apache 301 rewrite تحويلات روابط قديمة اباتشي"],
    ["yaml-toml-converter","dev","YAML وTOML (مبسّط)","حوّل إعدادات YAML لـTOML أو العكس: مفاتيح وأقسام متداخلة ومصفوفات بسيطة.","yaml to toml converter config convert تحويل اعدادات"],
    ["broken-internal-links-checker","dev","فحص روابط داخلية مكسورة","قارن قائمة روابط بقائمة الصفحات الموجودة وطلّع المكسور والمكرر، مع توحيد المسارات.","broken internal links checker 404 sitemap فحص روابط مكسورة صفحات"],
    ["uuid-v5-generator","dev","توليد UUID v5","ولّد UUID حتمي من نطاق واسم بـSHA-1 — نفس المدخلات تدي نفس النتيجة دايمًا.","uuid v5 generator namespace deterministic sha1 توليد معرّف حتمي نطاق"],
    ["ansi-color-converter","dev","ألوان ANSI للطرفية","حوّل اسم لون أو Hex لأكواد ANSI، أو شيل الأكواد من نص، أو حلّل أكواد موجودة.","ansi color terminal escape codes strip parse الوان طرفية اكواد هروب"],
    ["regex-redos-checker","dev","فحص خطر ReDoS (تقريبي)","فحص ثابت تقريبي لأنماط التراجع الكارثي في Regex: كمّيات متداخلة وبدائل متداخلة.","regex redos checker catastrophic backtracking safety فحص خطر نمط تراجع امان"],
    ["graphql-schema-from-json","dev","GraphQL Schema من JSON (مبسّط)","استنتج أنواع GraphQL من عينة JSON: كائنات متداخلة ومصفوفات وحقول مطلوبة.","graphql schema from json infer types generate توليد مخطط انواع عينة"],
    ["sql-to-prisma-model","dev","SQL إلى Prisma Model (مبسّط)","حوّل CREATE TABLE لنموذج Prisma: أنواع ومفتاح أساسي وقيم افتراضية و@@map.","sql to prisma model schema create table convert تحويل نموذج جدول"],
    ["nginx-config-checker","dev","فحص إعدادات nginx (أساسي)","افحص إعدادات nginx نصيًا: أقواس وSSL وProxy وهيدرز أمان وتنبيهات شائعة.","nginx config checker validate server block ssl proxy فحص اعدادات خادم"],
    ["dockerfile-generator","dev","توليد Dockerfile","قوالب Dockerfile جاهزة: Node وPython وGo وPHP ومواقع ثابتة، بإصدار ومنفذ من عندك.","dockerfile generator docker node python go php container توليد حاوية قالب"],
    ["postman-collection-to-requests","dev","Postman Collection لقائمة طلبات","حوّل مجموعة Postman (JSON) لقائمة طلبات مقروءة بالمجلدات والهيدرز والمتغيرات.","postman collection requests list export api تحويل مجموعة طلبات قائمة"],
    ["cache-control-header-builder","dev","توليد هيدر Cache-Control","ابني Cache-Control من قوالب جاهزة: ملفات ثابتة وHTML وAPI وبيانات خاصة وحساسة.","cache-control header builder http caching immutable هيدر كاش تخزين مؤقت"],
    ["css-box-model-calculator","dev","حاسبة نموذج صندوق CSS","احسب أبعاد المحتوى والصندوق الكلي مع الحشو والحدود والهامش، بـcontent-box أو border-box.","css box model calculator padding border margin content-box border-box نموذج الصندوق حشو حدود هامش"],
    ["sql-in-clause-generator","dev","توليد قائمة SQL IN","حوّل قائمة قيم (كل قيمة في سطر) لعبارة IN جاهزة، بهروب آمن لعلامات التنصيص وحذف المكرر.","sql in clause generator list values quote escape قائمة قيم استعلام"],
    ["json-schema-from-json","dev","JSON Schema من عينة JSON","استنتج JSON Schema (Draft 2020-12) من عينة JSON: أنواع وحقول مطلوبة وصيغ معروفة زي الإيميل.","json schema infer generate from sample draft استنتاج مخطط عينة"],
    ["zod-schema-from-json","dev","Zod Schema من JSON","ولّد كود Zod Schema ونوع TypeScript مستنتج من عينة JSON، مع حقول اختيارية وقابلة لـnull.","zod schema typescript infer validation generate تحقق أنواع استنتاج"],
    ["env-example-generator","dev","توليد .env.example (إخفاء القيم)","حوّل ملف .env لنسخة .env.example آمنة للمشاركة: المفاتيح والتعليقات بس، والقيم كلها مخفية.","env example generator hide secrets dotenv template إخفاء أسرار قالب متغيرات بيئة"],
    ["semver-range-checker","dev","فحص نطاق SemVer","اتأكد إن إصدار معين جوه نطاق زي ^1.2.3 أو >=2.0.0 <3.0.0 أو 1.2.x — بصيغة npm الشائعة.","semver range check satisfies caret tilde npm version نطاق إصدار توافق"],
    ["cron-next-runs","dev","مواعيد Cron الجاية","احسب أقرب مواعيد تشغيل (لحد 50) من تعبير Cron بسيط 5 خانات، من دلوقتي أو من تاريخ تختاره.","cron next runs schedule times calculator مواعيد تشغيل جدولة تعبير"],
    ["base58-converter","dev","ترميز وفك Base58","رمّز أو فك نصوص Base58 بأبجدية بيتكوين — بيدعم العربي UTF-8 وبيكشف الحروف الممنوعة.","base58 encode decode bitcoin alphabet ترميز فك أبجدية"],
    ["html-table-from-csv","dev","جدول HTML من CSV","حوّل CSV لجدول HTML جاهز للصق، مع عناوين أعمدة وكل الخلايا مهروبة بأمان من الحقن.","html table csv convert thead tbody escape جدول تحويل"],
    ["svg-optimizer-simple","dev","تصغير وتنضيف SVG (مبسّط)","صغّر SVG بشيل التعليقات والبيانات الوصفية والمسافات الزايدة، ونضّفه من السكربتات والأحداث الخطرة.","svg optimize minify clean sanitize remove script تصغير تنضيف أيقونة"],
    ["tailwind-class-sorter","dev","ترتيب كلاسات Tailwind","رتّب كلاسات Tailwind بترتيب منطقي ثابت: تخطيط ثم مسافات ثم ألوان، مع حذف المكرر.","tailwind class sorter order prettier plugin ترتيب كلاسات تنسيق"],
    ["pagination-calculator","dev","حاسبة ترقيم الصفحات","من إجمالي العناصر وحجم الصفحة: عدد الصفحات والإزاحة ومدى العناصر وشريط صفحات بنقط حذف.","pagination calculator pages offset limit window ترقيم صفحات إزاحة"],
    ["rate-limit-token-bucket-calculator","dev","حاسبة Token Bucket لحد الطلبات","احسب أقصى دفعة طلبات والمعدل المستدام ووقت الانتظار من سعة الدلو ومعدل تعبئته.","rate limit token bucket calculator burst refill throttle حد طلبات دلو معدل"],
    ["uuid-inspector","dev","فحص وتحليل UUID","اعرف إصدار أي UUID ونوعه، وطلّع الوقت المضمّن فيه لو كان v1 أو v6 أو v7.","uuid inspector version variant timestamp decode v1 v4 v7 تحليل إصدار وقت"],
    ["mac-address-formatter","dev","تنسيق عنوان MAC","حوّل عنوان MAC بين صيغ النقطتين والشرطة وCisco والمتصلة، واعرف نوعه وبادئة الشركة OUI.","mac address formatter converter oui multicast cisco عنوان شبكة تنسيق"],
    ["ipv6-expander-compressor","dev","توسيع وضغط IPv6","وسّع عنوان IPv6 لصورته الكاملة 8 مجموعات أو اضغطه بقاعدة RFC 5952، مع تصنيف نوعه.","ipv6 expand compress rfc5952 address canonical توسيع ضغط عنوان"],
    ["cidr-splitter","dev","تقسيم شبكة CIDR لشبكات فرعية","قسّم شبكة IPv4 لبادئة أطول وطلّع كل الشبكات الفرعية بعناوينها وعدد الأجهزة المتاحة.","cidr splitter subnet split ipv4 subnets تقسيم شبكة فرعية عناوين"],
    ["pwa-manifest-generator","dev","توليد PWA Manifest (قالب)","ابني ملف manifest.webmanifest لتطبيق ويب قابل للتثبيت: اسم وأيقونات وألوان ووضع عرض.","pwa manifest webmanifest generator installable template قالب تطبيق ويب تثبيت"],
    ["password-generator","util","مولّد كلمات سر قوية","كلمات سر عشوائية آمنة من متصفحك، مع تقدير قوتها.","password generator strong secure كلمة سر قوية عشوائي"],
    ["uuid-generator","util","مولّد UUID","معرفات فريدة v4 بعشوائية آمنة من المتصفح.","uuid guid generator unique معرف فريد"],
    ["timestamp-converter","util","محول الطابع الزمني","حوّل Unix Timestamp لتاريخ مفهوم والعكس.","unix timestamp epoch convert date وقت تاريخ"],
    ["unit-converter","util","محول الوحدات","طول ووزن وحرارة وبيانات — تحويل فوري دقيق.","unit converter length weight temperature data تحويل وحدات متر كيلو"],
    ["percentage-calculator","util","حاسبة النسبة المئوية","نسبة من قيمة، أو قيمة تساوي كام %، أو نسبة الزيادة والنقصان.","percentage calculator percent نسبة مئوية زيادة خصم"],
    ["age-calculator","util","حاسبة العمر","عمرك بالسنين والشهور والأيام، وميعاد عيد ميلادك الجاي.","age calculator birthday عمر سن عيد ميلاد"],
    ["date-difference","util","فرق التواريخ","الفرق بين تاريخين بالأيام والأسابيع والشهور التقريبية.","date difference days between فرق تواريخ ايام"],
    ["bmi-calculator","util","حاسبة مؤشر كتلة الجسم BMI","مؤشر كتلة الجسم وتصنيفه ونطاق الوزن الصحي لطولك.","bmi body mass index weight height مؤشر كتلة الجسم وزن طول سمنة نحافة"],
    ["aspect-ratio","util","حاسبة نسبة الأبعاد","بسّط نسبة العرض للارتفاع (16:9 مثلًا) واحسب المقاس الجديد بنفس النسبة.","aspect ratio resize scale dimensions نسبة ابعاد مقاس فيديو صورة تصغير تكبير"],
    ["random-picker","util","الاختيار العشوائي والقرعة","اختر فائزًا من قائمة أسماء أو ولّد أرقامًا عشوائية — بعشوائية آمنة من المتصفح.","random picker winner draw raffle numbers قرعة فائز اختيار عشوائي سحب ارقام"],
    ["timezone-converter","util","محول المناطق الزمنية","حوّل أي وقت بين القاهرة والرياض ولندن ونيويورك وغيرها — مع مراعاة التوقيت الصيفي.","timezone converter world clock time zone تحويل وقت منطقة زمنية توقيت القاهرة الرياض لندن نيويورك"],
    ["hijri-converter","util","محول التاريخ الهجري والميلادي","حوّل بين التاريخ الميلادي والهجري في الاتجاهين.","hijri gregorian islamic date converter هجري ميلادي تحويل تاريخ رمضان"],
    ["tip-calculator","util","حاسبة الإكرامية وتقسيم الفاتورة","الإكرامية والإجمالي ونصيب كل شخص من الفاتورة.","tip calculator split bill restaurant اكرامية بقشيش تقسيم فاتورة مطعم"],
    ["fuel-cost","util","حاسبة تكلفة البنزين والرحلة","كام لتر وكام تكلفة لأي مشوار من استهلاك عربيتك وسعر اللتر.","fuel cost calculator trip petrol gas mileage بنزين تكلفة رحلة مشوار استهلاك لتر"],
    ["electricity-cost","util","حاسبة استهلاك وتكلفة الكهرباء","استهلاك أي جهاز بالكيلووات ساعة وتكلفته في اليوم والشهر.","electricity cost calculator kwh watts power كهرباء استهلاك وات كيلووات فاتورة جهاز تكييف"],
    ["cooking-converter","util","محول مقادير الطبخ","حوّل بين الكوب والملعقة والملليلتر، مع الوزن التقريبي بالجرام حسب المكوّن.","cooking converter cup tablespoon teaspoon ml grams طبخ مقادير كوب ملعقة جرام دقيق سكر وصفة"],
    ["paper-size","util","مقاسات الورق A4 وLetter","أبعاد A0 لحد A6 وB4 وB5 وLetter وLegal بالمليمتر والبوصة والبكسل.","paper size a4 letter legal dimensions dpi pixels مقاس ورق ابعاد طباعة بكسل"],
    ["base-converter","util","محول أنظمة العد","حوّل بين الثنائي والثماني والعشري والست عشري.","base converter binary octal decimal hex أنظمة عد ثنائي ثماني عشري ست عشري هيكس"],
    ["roman-numerals","util","محول الأرقام الرومانية","حوّل الأرقام العادية لرومانية والعكس — من 1 لـ3,999.","roman numerals converter أرقام رومانية تحويل"],
    ["prime-tools","util","الأعداد الأولية وعوامل العدد","اعرف العدد أولي ولا لأ وحلّله لعوامله، أو ولّد كل الأعداد الأولية لحد حد معين.","prime numbers checker factorization sieve عدد اولي عوامل تحليل اولية"],
    ["quadratic-solver","util","حل المعادلة التربيعية","حل ax² + bx + c = 0: المميز والجذور الحقيقية أو المركبة ورأس المنحنى.","quadratic equation solver roots discriminant معادلة تربيعية جذور مميز حل"],
    ["loan-amortization","util","جدول سداد القرض الشهري","جدول سداد كامل شهر بشهر: القسط والأصل والفائدة والرصيد المتبقي — جاهز للتحميل CSV وفتحه في Excel.","loan amortization schedule monthly payment interest balance جدول سداد قرض اقساط فائدة رصيد csv"],
    ["savings-goal-calculator","util","حاسبة هدف الادخار","عايز تجمع مبلغ معين في مدة معينة؟ اعرف تدخر كام كل شهر، مع عائد اختياري ومدخر حالي.","savings goal calculator monthly save target ادخار هدف توفير شهري تجميع مبلغ"],
    ["shape-geometry-calculator","util","حاسبة مساحة وحجم الأشكال","مساحة ومحيط وحجم ومساحة سطح: دائرة ومثلث ومستطيل وأسطوانة وكرة ومخروط.","geometry calculator area perimeter volume circle triangle cylinder sphere cone مساحة محيط حجم اشكال هندسية دائرة مثلث اسطوانة كرة مخروط"],
    ["triangle-calculator","util","حاسبة حل المثلث","ادخل 3 عناصر (أضلاع و/أو زوايا) واحسب الباقي بقوانين الجيب وجيب التمام، مع المساحة والمحيط.","triangle calculator solve sides angles sine cosine law مثلث اضلاع زوايا جيب جيب تمام حل"],
    ["manual-currency-converter","util","محول عملة بسعر يدوي","حوّل بين أي عملتين بسعر صرف تكتبه بنفسك — الأداة مش بتجيب أسعار لحظية من الإنترنت.","currency converter manual exchange rate convert money تحويل عملة سعر صرف دولار جنيه يدوي"],
    ["zakat-calculator","util","حاسبة زكاة المال","زكاة المال 2.5% لو المبلغ بلغ النصاب ومرّ عليه حول كامل — النصاب تقريبي وانت بتحدده بعملتك.","zakat calculator islamic money nisab زكاة مال نصاب حساب شرعي"],
    ["time-duration-calculator","util","حاسبة المدد الزمنية","اجمع أو اطرح مدد بصيغة ساعات:دقائق:ثوانٍ، أو احسب الفرق بين مدتين.","time duration calculator add subtract hours minutes seconds مدة زمنية جمع طرح ساعات دقائق فرق وقت"],
    ["dice-coin-tools","util","رمي النرد وقلب العملة","ارمِ نرد بأي عدد جوانب أو اقلب عملة — بعشوائية آمنة من المتصفح مع إحصاء النتائج.","dice roller coin flip random نرد زهر عملة صورة كتابة عشوائي رمي"],
    ["screen-ppi-calculator","util","حاسبة كثافة بكسل الشاشة PPI","كثافة البكسل والأبعاد الفيزيائية لأي شاشة من قطرها بالبوصة ودقتها بالبكسل.","ppi dpi screen pixel density calculator resolution كثافة بكسل شاشة دقة قطر ابعاد"],
    ["clothing-shoe-sizes","util","محول مقاسات الأحذية والملابس","حوّل مقاسات الأحذية والملابس بين الأوروبي EU والأمريكي US والبريطاني UK، رجالي ونسائي.","shoe size converter clothing sizes eu us uk مقاسات احذية ملابس تحويل اوروبي امريكي بريطاني"],
    ["date-add-subtract","util","إضافة وطرح من تاريخ","ضيف أو اطرح أيام وأسابيع وشهور وسنين من أي تاريخ واعرف التاريخ الناتج بيومه.","date add subtract days weeks months years calculator اضافة طرح تاريخ ايام شهور سنين"],
    ["rent-vs-buy-calculator","util","مقارنة الإيجار مقابل الشراء","مقارنة مبسطة على مدة سنين: إجمالي الإيجار مقابل صافي تكلفة الشراء والتمويل وقيمة الشقة بعدين.","rent vs buy calculator mortgage home ايجار شراء شقة تمويل عقاري مقارنة"],
    ["barcode-generator","util","مولّد باركود Code 39","ولّد باركود Code 39 كملف SVG قابل للتحميل والطباعة، مع معاينة فورية ورقم تحقق اختياري.","barcode generator code 39 svg label print باركود توليد ملصق طباعة كود"],
    ["hijri-age-calculator","util","حاسبة العمر بالهجري","عمرك بالسنين والشهور والأيام الهجرية وتاريخ ميلادك الهجري القادم — بالتقويم الهجري الحسابي التقريبي، وقد يختلف يومًا عن الرؤية الشرعية.","hijri age calculator islamic birthday عمر هجري سنين شهور تاريخ ميلاد هجري تقويم حسابي"],
    ["countdown-to-date","util","العدّاد التنازلي لمناسبة","كام يوم وساعة ودقيقة فاضلين على أي مناسبة أو موعد — ولو عدى، بيقولك عدى من قد إيه.","countdown to date timer event days left عد تنازلي مناسبة موعد فاضل كام يوم"],
    ["seeded-random-generator","util","أرقام عشوائية ببذرة قابلة للتكرار","ولّد أرقامًا عشوائية بمدى وعدد وبذرة (Seed) — نفس البذرة بتطلع نفس الأرقام كل مرة، مفيدة للاختبار وإعادة النتائج.","seeded random generator seed reproducible prng عشوائي بذرة ارقام قابلة للتكرار اختبار"],
    ["restaurant-bill-splitter","util","تقسيم فاتورة مطعم بالضريبة والبقشيش","قسّم فاتورة المطعم على الأشخاص مع ضريبة وبقشيش اختياريين، ونصيب كل شخص بالتفصيل والتقريب لأقرب جنيه.","restaurant bill splitter tip tax split تقسيم فاتورة مطعم بقشيش ضريبة نصيب شخص"],
    ["multi-stop-fuel-trip","util","وقود رحلة بمحطات متعددة","رحلة على كذا محطة: لترات وتكلفة كل محطة والإجمالي التراكمي من مسافاتها واستهلاك عربيتك وسعر اللتر.","multi stop fuel trip cost legs stations وقود رحلة محطات بنزين مسافة استهلاك تكلفة"],
    ["distance-between-coordinates","util","المسافة بين إحداثيين","المسافة المستقيمة على سطح الأرض بين نقطتين بخطوط العرض والطول (Haversine) بالكيلومتر والميل، مع اتجاه البوصلة.","distance between coordinates haversine gps lat lon مسافة احداثيات خط عرض طول بوصلة"],
    ["coordinates-converter","util","محول الإحداثيات DMS والعشري","حوّل خط العرض أو الطول بين الدرجات العشرية وصيغة الدرجات والدقائق والثواني (DMS) في الاتجاهين.","coordinates converter dms decimal degrees minutes seconds احداثيات تحويل درجات دقائق ثواني عشري"],
    ["meeting-time-planner","util","مخطط وقت اجتماع بين مدينتين","ساعات العمل المشتركة بين مدينتين أو منطقتين زمنيتين في تاريخ معين، مع مراعاة التوقيت الصيفي تلقائيًا.","meeting time planner timezone overlap working hours اجتماع مدينتين مناطق زمنية ساعات عمل مشتركة توقيت"],
    ["date-info-explorer","util","مستكشف معلومات التاريخ","كل معلومات أي تاريخ: يوم الأسبوع، رقم الأسبوع ISO، يوم السنة، الربع، وهل السنة كبيسة.","date info explorer iso week day of year quarter leap year معلومات تاريخ رقم اسبوع يوم السنة ربع كبيسة"],
    ["recipe-scaler","util","تحجيم مقادير وصفة","كبّر أو صغّر مقادير أي وصفة من عدد حصص لعدد حصص تاني بنفس النسب.","recipe scaler servings ingredients scale تحجيم وصفة مقادير حصص كمية طبخ"],
    ["paint-tile-calculator","util","حاسبة الدهان والبلاط","عدد علب الدهان أو البلاطات والكراتين لأي مساحة، مع الوشوش ونسبة هالك للقص والكسر.","paint tile calculator coverage waste cans boxes دهان بلاط مساحة تغطية هالك علب كراتين سيراميك"],
    ["statistics-calculator","util","حاسبة الإحصاء الوصفي","متوسط ووسيط ومنوال وانحراف معياري ومدى وربيعيات لأي قائمة أرقام.","statistics calculator mean median mode standard deviation range احصاء متوسط وسيط منوال انحراف معياري مدى"],
    ["electricity-tier-bill","util","فاتورة كهرباء بشرائح يدوية","احسب فاتورتك بشرائح أسعار تكتبها بنفسك من فاتورتك أو تعريفة شركتك، مع الرسوم الثابتة والضريبة — مفيش أسعار رسمية مدمجة هنا.","electricity tier bill kwh slab tariff فاتورة كهرباء شرائح استهلاك كيلووات تعريفة"],
    ["travel-budget-planner","util","مخطط ميزانية سفر","ميزانية رحلة كاملة: مواصلات وإقامة وأكل وأنشطة واحتياطي، بالإجمالي وللفرد ولليوم، ومقارنتها بميزانيتك القصوى.","travel budget planner trip cost per person سفر ميزانية رحلة تكلفة فرد إقامة طيران"],
    ["shared-housing-split","util","تقسيم مصاريف سكن مشترك","قسّم الإيجار على السكان بمساحة الأوضة أو بالتساوي، والمرافق بالتساوي، واعرف نصيب كل واحد بالظبط.","shared housing rent split roommates utilities سكن مشترك تقسيم ايجار مرافق زملاء سكن"],
    ["vehicle-speed-consumption-converter","util","محوّل سرعة واستهلاك مركبات","حوّل السرعة بين كم/ساعة وميل/ساعة ومتر/ثانية وعقدة، والاستهلاك بين لتر/100كم وكم/لتر وميل/جالون، مع تكلفة ووقت رحلة.","vehicle speed consumption converter mpg l/100km kmh mph knots سرعة استهلاك وقود تحويل ميل جالون عقدة"],
    ["pet-age-human-years","util","عمر الحيوان الأليف بسنوات بشرية","عمر كلبك أو قطتك بما يعادله تقريبًا من سنين البشر، بمعادلات شائعة تراعي حجم الكلب — مش «اضرب في 7».","pet age human years dog cat calculator عمر كلب قطة سنوات بشرية حيوان اليف"],
    ["car-maintenance-schedule","util","مخطط صيانة سيارة بالكيلومترات","إمتى الصيانة الجاية: زيت وصيانة شاملة وكاوتش، من عدادك الحالي وفواصل تكتبها بنفسك، مع تاريخ تقريبي من مشيك اليومي.","car maintenance schedule oil change km due صيانة سيارة زيت عداد كيلومتر موعد تغيير"],
    ["screen-size-from-diagonal","util","أبعاد شاشة من القطر والنسبة","عرض وارتفاع ومساحة أي شاشة أو تلفزيون من قطرها ونسبة أبعادها، بالبوصة والسم — عشان تعرف هتليق في مكانها ولا لأ.","screen size diagonal aspect ratio width height tv dimensions ابعاد شاشة قطر عرض ارتفاع تلفزيون"],
    ["map-coordinates-links","util","روابط خرائط من الإحداثيات","حوّل خط العرض والطول لروابط جاهزة: خرائط جوجل واتجاهاتها وOpenStreetMap وApple Maps ورابط geo للموبايل.","map coordinates links google maps osm apple geo latitude longitude روابط خرائط احداثيات موقع اتجاهات"],
    ["oven-temperature-time-converter","util","محوّل درجات ووقت الفرن","حوّل حرارة الفرن بين مئوية وفهرنهايت وGas Mark، مع حرارة الفرن المروحة ووقت بدء فحص التسوية.","oven temperature converter gas mark fahrenheit celsius fan فرن درجة حرارة غاز مارك فهرنهايت مروحة تسوية"],
    ["work-shift-schedule-generator","util","مولّد جدول ورديات عمل","جدول ورديات متكرر من تاريخ بداية ونمط ورديات، مع توزيع الفريق بالتناوب وعدّ كل وردية.","work shift schedule generator roster rotation ورديات جدول عمل تناوب فريق مواعيد"],
    ["air-conditioner-cost-estimate","util","تكلفة تشغيل التكييف التقريبية","استهلاك وتكلفة تكييفك من قدرته وكفاءته EER وساعات التشغيل وسعر الكيلووات، مع نسبة شغل الكمبروسر.","air conditioner cost estimate btu eer kwh تكييف تكلفة تشغيل استهلاك كهرباء قدرة حصان"],
    ["bakers-percentage-calculator","util","حاسبة نسب العجين Baker's Percentage","نسب مكونات العجين كنسبة من وزن الدقيق (الدقيق دايمًا 100%)، ونسبة الترطيب، وتكبير الوصفة لوزن عجين مستهدف.","bakers percentage dough hydration flour bread عجين خبز نسبة دقيق ترطيب مكونات مخبوزات"],
    ["ramadan-countdown-manual","util","عدّاد تنازلي لتاريخ تدخله بنفسك","عدّ تنازلي بالأيام والأسابيع لتاريخ تكتبه انت بنفسك (زي بداية رمضان حسب مصدرك) — الأداة مش بتخترع أي تاريخ ديني.","ramadan countdown manual date days عد تنازلي رمضان تاريخ يدوي ايام باقي"],
    ["imsakia-template-manual","util","قالب إمساكية بمواقيت يدوية","جدول إمساكية منظم قابل للنسخ والتحميل، بمواقيت صلاة تكتبها انت بنفسك لكل يوم أو سطر واحد يتكرر — الأداة مش بتحسب مواقيت ولا بتخترع تواريخ.","imsakia template manual prayer times ramadan timetable إمساكية مواقيت صلاة رمضان جدول يدوي فجر مغرب"],
    ["fitr-zakat-manual-calculator","util","حاسبة زكاة الفطر بقيمة يدوية","اضرب عدد الأفراد في قيمة للفرد تكتبها انت بنفسك من مصدرك المحلي، مع زيادة اختيارية — الأداة مش بتحدد القيمة ولا الحكم.","fitr zakat manual calculator per person زكاة الفطر قيمة يدوية عدد افراد حساب"],
    ["sadaqah-budget-planner","util","مخطط ميزانية الصدقة","خطط صدقتك الشهرية كنسبة من دخلك أو مبلغ ثابت، مع توزيعها على بنود بنسب تكتبها انت وهدف إجمالي اختياري.","sadaqah charity budget planner monthly percent صدقة ميزانية تخطيط نسبة دخل توزيع هدف"],
    ["household-chores-schedule","util","جدول مهام البيت بالتناوب","وزّع مهام البيت على أفراد الأسرة بالتناوب طول الأسبوع، من قائمة أمثلة جاهزة قابلة للتعديل أو مهامك انت، قابل للنسخ والتحميل.","household chores schedule rotation family tasks جدول مهام بيت تناوب اسرة تنضيف توزيع"],
    ["newborn-checklist-template","util","قائمة تجهيزات المولود الجديد","قائمة تجهيزات مولود منظمة بالأقسام قابلة للنسخ والتحميل، اختر الأقسام اللي تناسبك وزوّد بنودك — البنود أمثلة قابلة للتعديل.","newborn checklist template baby essentials قائمة مولود تجهيزات رضيع بيبي مستلزمات"],
    ["travel-packing-checklist","util","قائمة تجهيز شنطة السفر","قائمة شنطة سفر بكميات ملابس محسوبة على عدد الأيام ونوع الرحلة، قابلة للنسخ والتحميل — البنود أمثلة قابلة للتعديل.","travel packing checklist suitcase trip شنطة سفر تجهيز قائمة ملابس رحلة حقيبة"],
    ["school-supplies-checklist","util","قائمة مستلزمات المدرسة","مستلزمات مدرسية حسب المرحلة وعدد الطلاب بكميات إجمالية وميزانية اختيارية منك، قابلة للنسخ والتحميل — البنود أمثلة قابلة للتعديل.","school supplies checklist stationery students مستلزمات مدرسة ادوات كراسات اقلام شنطة طلاب"],
    ["pocket-money-planner","util","مخطط مصروف الأولاد","خطط مصروف الأولاد الأسبوعي أو الشهري مع نسبة ادخار وهدف ادخار لكل طفل وإجمالي الخطة والسنة.","pocket money planner kids allowance saving مصروف اولاد اطفال ادخار اسبوعي شهري هدف"],
    ["car-ownership-cost-calculator","util","حاسبة تكلفة امتلاك عربية","التكلفة الحقيقية لامتلاك عربيتك: فرق سعر الشراء والبيع زائد البنزين والصيانة والتأمين والترخيص — بالسنة والشهر والكيلومتر.","car ownership cost calculator total depreciation fuel maintenance تكلفة امتلاك عربية سيارة بنزين صيانة تأمين اهلاك"],
    ["home-maintenance-planner","util","مخطط صيانة البيت الدورية","جدول صيانة بيت بمواعيد استحقاق محسوبة من تكرار كل مهمة، من أمثلة جاهزة قابلة للتعديل أو مهامك بآخر مرة اتعملت، قابل للنسخ والتحميل.","home maintenance planner schedule tasks reminder صيانة بيت دورية جدول مهام تكييف فلاتر مواعيد"],
    ["grocery-list-budget-planner","util","قائمة مشتريات بميزانية","قائمة بقالة بأسعار تكتبها انت، بإجمالي ومجاميع أقسام وباقي الميزانية، قابلة للنسخ والتحميل CSV.","grocery list budget planner shopping prices قائمة مشتريات بقالة ميزانية اسعار سوبر ماركت طلبات"],
    ["color-converter","design","محول الألوان","HEX وRGB وHSL لأي لون مع معاينة فورية.","color converter hex rgb hsl لون تحويل"],
    ["palette-generator","design","مولّد لوحة ألوان","لوحة متناسقة من لون أساسي — اضغط أي لون لنسخه.","color palette generator scheme لوحة الوان تناسق"],
    ["gradient-generator","design","مولّد تدرج CSS","تدرج لوني بزاوية من اختيارك وكود CSS جاهز للنسخ.","gradient generator css linear تدرج الوان خلفية"],
    ["shadow-generator","design","مولّد ظل CSS","ظل صندوقي بتحكم كامل وكود box-shadow جاهز.","box shadow generator css ظل تصميم"],
    ["favicon-generator","design","مولّد Favicon","أيقونة موقع من حرف أو نص بألوانك، بمقاسات 512 و192 و32.","favicon generator icon ايقونة موقع حرف"],
    ["image-filters","design","فلاتر الصور","سطوع وتباين وتشبع وأبيض وأسود وسيبيا — على جهازك.","image filters brightness contrast grayscale sepia فلاتر صورة تعديل"],
    ["image-rotator","design","تدوير وعكس الصور","دوّر الصورة 90 أو 180 أو 270 واعكسها أفقي أو رأسي.","rotate flip image تدوير عكس صورة"],
    ["image-compressor","design","ضغط الصور","صغّر حجم الصورة بجودة من اختيارك — وبيعرض الحجم قبل وبعد بصدق، ولو الناتج أكبر من الأصلي هيقولك كده من غير وعود وهمية. JPEG وWebP بيضغطوا فعليًا، وPNG غالبًا مش بيصغر.","image compressor compress reduce size optimize ضغط صورة تصغير حجم جودة"],
    ["image-resizer","design","تغيير مقاس الصور","مقاسات جاهزة للسوشيال ميديا أو مقاس مخصص بالبكسل، مع خيار الحفاظ على نسبة العرض للارتفاع.","image resizer resize dimensions instagram story youtube facebook تغيير مقاس صورة ابعاد انستجرام ستوري"],
    ["image-converter","design","تحويل صيغة الصور","حوّل بين PNG وJPEG وWebP على جهازك. ملحوظة: JPEG مفيهوش شفافية، فالأجزاء الشفافة هتتلون بلون الخلفية اللي تختاره — PNG وWebP بيحافظوا على الشفافية.","image converter convert png jpeg jpg webp تحويل صيغة صورة شفافية"],
    ["image-cropper","design","قص الصور بنسب جاهزة","قص من المنتصف بنسب جاهزة للسوشيال ميديا من غير ما النسبة تتشوه — الصورة بتتظبط على النسبة المطلوبة والزيادة بتتقص من الأطراف بالتساوي.","image cropper crop aspect ratio instagram قص صورة نسبة انستجرام ستوري"],
    ["svg-to-png","design","تحويل SVG إلى PNG","الصق كود SVG أو ارفع ملف .svg وحوّله لصورة PNG بالعرض اللي تختاره. بننضّف الكود من السكربتات والروابط الخارجية قبل الرسم (Sanitize) عشان الأمان، فأي عناصر تفاعلية أو خارجية مش هتظهر في الناتج.","svg to png convert rasterize تحويل فيكتور صورة"],
    ["image-to-base64","design","صورة إلى Base64","حوّل الصورة لنص Base64 بصيغة Data URL جاهز للصق في HTML أو CSS. تنبيه: النص بيبقى أكبر من ملف الصورة بحوالي التلت، والصور الكبيرة بتتقّل الصفحة — استخدمه مع الصور الصغيرة والأيقونات بس.","image to base64 data url encode embed صورة نص ترميز تضمين"],
    ["placeholder-image","design","صورة مؤقتة Placeholder","صورة مؤقتة بالمقاس والألوان والنص اللي تختاره — للنماذج الأولية وحجز أماكن الصور في التصميم.","placeholder image dummy mockup صورة مؤقتة نموذج مقاس"],
    ["mashrabiya-pattern","design","مولّد نمط مشربية","نمط زخرفي بروح المشربية — مربعات أو معيّنات أو شبكية — كملف SVG وكود CSS جاهز للخلفية.","mashrabiya pattern svg css background islamic geometric نمط مشربية زخرفة خلفية اسلامي هندسي"],
    ["border-radius-generator","design","مولّد انحناء الحواف","انحناء موحّد أو لكل زاوية لوحدها، وكود border-radius جاهز للنسخ مع معاينة فورية.","border radius generator css rounded corners انحناء حواف زوايا دائرية"],
    ["flexbox-generator","design","مولّد Flexbox","ظبّط الاتجاه والمحاذاة والالتفاف والمسافات، وخد كود CSS جاهز مع معاينة حية للعناصر.","flexbox generator css flex layout direction justify align فليكس تخطيط محاذاة"],
    ["contrast-checker","design","فاحص تباين الألوان","نسبة تباين لون النص مع الخلفية وحكم WCAG للنص العادي والكبير بمستويي AA وAAA.","contrast checker wcag accessibility ratio تباين الوان وصولية قراءة"],
    ["exif-remover","design","إزالة بيانات EXIF والموقع","إعادة ترميز الصورة على Canvas بتشيل بيانات EXIF والموقع GPS وبيانات الكاميرا من النسخة المنزّلة قبل ما تشاركها. ملحوظة: إعادة الترميز ممكن تأثر تأثير بسيط على الجودة، خصوصًا مع JPEG.","exif remover metadata gps location privacy strip ازالة بيانات موقع خصوصية صورة"],
    ["watermark-image","design","علامة مائية على صورة","حط اسمك أو شعارك النصي على الصورة بموضع وشفافية وحجم من اختيارك، أو كررها قطريًا على الصورة كلها.","watermark image text logo copyright علامة مائية صورة حقوق اسم شعار"],
    ["image-collage","design","تجميع صور في شبكة","اجمع حتى 30 صورة في لوحة واحدة بأعمدة وفجوات ولون خلفية من اختيارك، مع الحفاظ على نسبة كل صورة.","image collage grid photos montage تجميع صور شبكة كولاج لوحة"],
    ["remove-background-color","design","إزالة خلفية بلون واحد","حوّل لون خلفية سادة (من زاوية الصورة أو لون تختاره) لشفافية في PNG. تنبيه صريح: دي للخلفيات السادة بس — مش إزالة خلفية ذكية، ولو الخلفية فيها تدرج أو تفاصيل النتيجة هتبقى ناقصة.","remove background color transparent chroma key ازالة خلفية شفافية لون واحد png"],
    ["batch-image-compressor","design","ضغط صور دفعة واحدة","اضغط حتى 30 صورة مرة واحدة بجودة وصيغة من اختيارك، وكل صورة ليها زرار تحميل وحجمها قبل وبعد. PNG غالبًا مش بيصغر — JPEG وWebP هما اللي بيضغطوا فعليًا.","batch image compressor multiple compress ضغط صور دفعة جماعي تصغير حجم"],
    ["image-frame","design","إطار وحدود للصورة","ضيف إطار بلون وسمك من اختيارك مع زوايا دائرية وظل داخلي بسيط يدي عمق للصورة.","image frame border rounded shadow اطار صورة حدود زوايا ظل"],
    ["quote-card-generator","design","بطاقة اقتباس","حوّل أي اقتباس لبطاقة جاهزة للنشر بمقاس مربع أو ستوري أو أفقي، بألوانك واسم صاحب الاقتباس.","quote card generator instagram story اقتباس بطاقة حكمة مقولة نشر"],
    ["social-size-cropper","design","قص لمقاسات المنصات","قصّ صورتك من المنتصف وظبّطها على مقاس منصة جاهز بالظبط — إنستجرام وفيسبوك وX ويوتيوب ولينكدإن. الزيادة بتتقص من الأطراف بالتساوي.","social media size crop instagram facebook youtube linkedin قص مقاس منصة انستجرام يوتيوب"],
    ["social-sizes-reference","design","مرجع مقاسات السوشيال ميديا","جدول مقاسات صور كل منصة جاهز للنسخ أو التحميل — إنستجرام وفيسبوك وX ويوتيوب ولينكدإن وتيك توك.","social media image sizes reference dimensions مقاسات صور منصات انستجرام فيسبوك يوتيوب مرجع"],
    ["youtube-thumbnail-generator","design","صورة مصغرة ليوتيوب","مصغرة يوتيوب 1280×720 بعنوان كبير واضح وشارة اختيارية، على لون خلفية أو صورة خلفية من عندك.","youtube thumbnail generator 1280x720 صورة مصغرة يوتيوب عنوان فيديو"],
    ["css-pattern-generator","design","أنماط خلفيات CSS","خلفيات منقوشة بكود CSS بس من غير صور: نقط وشبكة وخطوط قطرية ومربعات شطرنج، مع معاينة فورية.","css pattern generator background dots grid diagonal checker نمط خلفية نقط شبكة"],
    ["svg-shape-generator","design","مولّد أشكال SVG","نجمة وقلب وموجة وسداسي وفقاعة كلام كملفات SVG خفيفة، بكود جاهز للنسخ أو التحميل.","svg shape generator star heart wave hexagon bubble شكل نجمة قلب موجة سداسي فقاعة"],
    ["color-shades-generator","design","درجات لون واحد","تدرج كامل من الأفتح للأغمق لنفس اللون، بأكواد HEX جاهزة — اضغط أي درجة لنسخها.","color shades tints generator lighten darken درجات لون تفتيح تغميق"],
    ["image-info-viewer","design","معلومات الصورة","اعرف أبعاد أي صورة وحجمها ونوعها ونسبتها واتجاهها — من غير أي تعديل عليها.","image info viewer dimensions size type معلومات صورة ابعاد حجم نوع"],
    ["pixelate-image","design","تمويه بكسلات الصورة","موّه الصورة كلها أو منطقة منها بالبكسلات لإخفاء وجه أو بيانات حساسة قبل النشر. كل ما كبرت البكسلات الإخفاء بقى أقوى.","pixelate image blur censor hide face تمويه بكسل اخفاء وجه بيانات خصوصية"],
    ["meme-generator","design","مولّد ميم","صورة ونص علوي وسفلي بخط عريض وحدود واضحة — الميم الكلاسيكي في ثواني.","meme generator top bottom text ميم صورة نص علوي سفلي كوميدي"],
    ["svg-icon-customizer","design","مخصّص أيقونات SVG","مكتبة أيقونات بسيطة مرسومة بمسارات أصلية — اختر الأيقونة واللون والحجم وسمك الخط، وانسخ كود SVG أو حمّله ملفًا.","svg icon customizer library stroke ايقونة ايقونات مكتبة نسخ تحميل"],
    ["business-card-generator","design","مولّد بطاقة أعمال","بطاقة أعمال 1050×600 (مقاس طباعة شائع) باسمك ومسمّاك وبيانات التواصل، بثلاثة قوالب وألوانك — تحميل PNG.","business card generator name card print بطاقة اعمال كارت شخصي اسم تواصل طباعة"],
    ["book-cover-generator","design","مولّد غلاف كتاب ومنشور","غلاف كتاب 1600×2400 أو منشور سوشيال بعنوان ومؤلف وعنوان فرعي، بثلاثة قوالب بسيطة وألوانك — تحميل PNG.","book cover generator post cover title author غلاف كتاب منشور عنوان مؤلف تصميم"],
    ["image-sharpen","design","تحسين حدة الصورة","فلتر حدة بسيط (Convolution) بقوة من اختيارك يبرز التفاصيل والحواف. تنبيه: القوة العالية ممكن تعمل هالات حوالين الحواف وتبرز الضوضاء.","image sharpen convolution enhance details حدة صورة تحسين تفاصيل وضوح"],
    ["image-denoise","design","تقليل ضوضاء الصورة (بسيط)","تقليل ضوضاء بسيط بفلتر وسيط (Median) أو تمويه خفيف 3×3 — مش إزالة ضوضاء ذكية، وبيخفف التفاصيل الدقيقة مع الضوضاء.","image denoise noise reduction median blur تقليل ضوضاء تنعيم صورة حبيبات"],
    ["selective-color-image","design","لون واحد في صورة أبيض وأسود","حوّل الصورة لأبيض وأسود وسيب لون واحد بس زي ما هو — بتسامح وتنعيم انتقال من اختيارك.","selective color black white keep color splash ابيض اسود لون واحد ابقاء لون"],
    ["image-histogram","design","هيستوجرام الصورة","رسم توزيع الأحمر والأخضر والأزرق والسطوع في صورتك مع متوسط كل قناة — وحمّل الرسم PNG.","image histogram rgb luminance distribution هيستوجرام توزيع الوان سطوع صورة"],
    ["dominant-color-extractor","design","استخراج الألوان المهيمنة","أكتر ألوان مسيطرة على صورتك بعدد من اختيارك مع أكواد HEX ونسبة كل لون تقريبًا — ومعاينة وحمّل لوحة الألوان PNG.","dominant colors extractor palette from image الوان مهيمنة استخراج لوحة صورة hex"],
    ["css-grid-generator","design","مولّد CSS Grid","شبكة أعمدة وصفوف وفجوات من اختيارك مع معاينة حية وكود CSS جاهز للنسخ.","css grid generator columns rows gap شبكة اعمدة صفوف فجوات تخطيط"],
    ["css-animation-generator","design","مولّد حركات CSS","حركات جاهزة: ظهور وانزلاق وقفز وتكبير، بمدة وتكرار وتوقيت من اختيارك مع معاينة حية وكود keyframes.","css animation generator keyframes fade slide bounce zoom حركة انيميشن ظهور قفز"],
    ["css-clip-path-generator","design","مولّد قص CSS Clip-Path","أشكال قص جاهزة: مثلث وسداسي ونجمة وموجة ومعيّن ودائرة، مع معاينة وكود clip-path للنسخ.","css clip-path generator triangle hexagon star wave قص شكل مثلث سداسي نجمة موجة"],
    ["glassmorphism-generator","design","مولّد التأثير الزجاجي","بطاقة زجاجية شفافة بتمويه خلفية وحدود وانحناء من اختيارك، مع معاينة على خلفية ملونة وكود CSS.","glassmorphism generator glass blur transparent زجاجي شفافية تمويه بطاقة"],
    ["gradient-text-generator","design","مولّد نص بتدرج لوني","عنوان بتدرج لوني من لونين أو تلاتة بزاوية وحجم من اختيارك، مع معاينة حية وكود CSS.","gradient text generator css heading نص تدرج لوني عنوان الوان"],
    ["color-blindness-simulator","design","محاكاة عمى الألوان","شوف لوحة ألوانك زي ما ممكن يشوفها مصاب بأنواع عمى الألوان الشائعة — محاكاة تقريبية بمصفوفات تحويل معلنة، مش تشخيص طبي.","color blindness simulator protanopia deuteranopia tritanopia accessibility عمى الوان محاكاة لوحة"],
    ["typography-scale-generator","design","مولّد سلم أحجام الخطوط","سلم خطوط متناسق من حجم أساسي ونسبة، بقيم px وrem ومتغيرات CSS جاهزة — مع معاينة لكل درجة.","typography scale generator font sizes rem modular scale سلم خطوط احجام نصوص"],
    ["video-frame-extractor","design","استخراج إطار من فيديو","طلّع صورة ثابتة من أي لحظة في فيديو عندك (حتى 100MB) واحفظها PNG أو JPEG. الدعم حسب متصفحك: MP4 وWebM غالبًا شغالين، وHEVC/MKV ممكن يرفضوا.","video frame extractor capture still thumbnail استخراج اطار صورة من فيديو لقطة مصغرة"],
    ["video-to-gif","design","فيديو قصير إلى GIF","حوّل مقطعًا قصيرًا لـGIF متحرك على جهازك. حدود صريحة: حتى 4 ثواني و40 إطار، عرض حتى 320 بكسل، و256 لون بس من غير تنعيم — يعني تدرجات ممكن تبان مقطعة والحجم ممكن يبقى كبير نسبيًا. من غير صوت طبعًا.","video to gif maker animated convert فيديو جيف متحرك تحويل مقطع قصير"],
    ["sticker-maker","design","صانع ملصق وستيكر","ملصق 1024×1024 بخلفية شفافة ونص وحدود بيضاء سميكة زي الستيكرات الجاهزة — مناسب لواتساب وتيليجرام بعد ما تحفظه PNG.","sticker maker text whatsapp telegram ملصق ستيكر نص حدود شفاف واتساب"],
    ["phone-wallpaper-generator","design","مولّد خلفية هاتف","خلفية هاتف بتدرج لوني ونمط خفيف ونص اختياري في المنتصف — بمقاسات 1080×1920 و1080×2400.","phone wallpaper generator gradient pattern خلفية هاتف موبايل تدرج نمط شاشة"],
    ["before-after-image","design","صورة قبل وبعد","حط صورتين جنبًا لجنب أو فوق بعض مع تسميات «قبل/بعد» — الصورتين بيتقصّوا من المنتصف لنفس الخلية، فالأحسن يكونوا بنفس زاوية التصوير.","before after comparison side by side قبل بعد مقارنة صورتين جنب بعض"],
    ["profile-frame-generator","design","إطار بروفايل دائري","صورتك في دائرة بإطار ملوّن أو متدرج وشارة نص اختيارية تحت — خلفية شفافة جاهزة لأي منصة.","profile picture frame circle avatar اطار بروفايل دائري صورة شخصية شارة"],
    ["duotone-image","design","إعادة تلوين Duotone","حوّل صورتك لدرجتين لون بس: لون للظلال ولون للإضاءة، بقوة من اختيارك — ستايل بوسترات وهويات بصرية.","duotone image two color recolor إعادة تلوين درجتين ظلال اضاءة بوستر هوية"],
    ["image-mirror-effect","design","تأثير مرآة وانعكاس","اعكس نص الصورة على النص التاني لعمل تناظر، أو ضيف انعكاس باهت تحتها زي سطح مية أو زجاج.","mirror effect reflection symmetry flip half مرآة انعكاس تناظر صورة مية"],
    ["instagram-grid-splitter","design","تقسيم صورة لشبكة إنستجرام 3×3","قطّع صورة مربعة لـ9 بلاطات لبروفايل إنستجرام، كل واحدة بزر تحميل ومرقّمة. انشر من آخر بلاطة (9) لأول واحدة (1) عشان الشبكة تتركب صح في البروفايل.","instagram grid splitter 3x3 tiles profile تقسيم صورة شبكة انستجرام بلاطات بروفايل"],
    ["image-caption-bar","design","شريط نص تحت صورة","ضيف شريط تعليق أو عنوان تحت صورتك أو فوقها من تحت، بلون وخلفية من اختيارك — للمنشورات والشروحات.","caption bar text strip bottom title شريط نص تعليق عنوان تحت صورة منشور"],
    ["signature-generator","design","مولّد توقيع من نص","حوّل اسمك لتوقيع شفاف بخطوط يدوية من نظام جهازك. تنبيه صريح: الخطوط المتاحة بتختلف من جهاز لجهاز، والعربي غالبًا هيظهر بخط عادي مايل مش خط يدوي حقيقي.","signature generator handwriting font transparent توقيع خط يدوي اسم شفاف"],
    ["app-icon-generator","design","صانع أيقونة تطبيق","أيقونة تطبيق 1024×1024 من حرف أو رمز، بتدرج أو لون ثابت وشكل Squircle أو دائري — مع أزرار تحميل 512 و192.","app icon generator 1024 letter symbol squircle أيقونة تطبيق حرف رمز متجر"],
    ["svg-pattern-generator","design","مولّد نمط SVG","نمط متكرر SVG حقيقي: نقط وخطوط وشبكة وقطري وصلبان وحلقات — حمّل ملف SVG أو انسخ كود CSS بخلفية Data URI.","svg pattern generator tile dots lines grid repeat نمط متكرر خلفية بلاطة"],
    ["brand-color-checker","design","فاحص ألوان الهوية","الصق ألوان هويتك (كل لون في سطر باسمه) وهنفحص التكرار والألوان الشبه بعض وتوازن الغامق والفاتح والمحايد وتباين النص فوق كل لون — مع متغيرات CSS جاهزة.","brand color checker palette consistency identity audit فاحص الوان هوية اتساق لوحة تباين"],
    ["price-card-generator","design","بطاقة سعر وعرض لمتجر","بطاقة عرض 1080×1080 باسم المنتج والسعر قبل وبعد ونسبة خصم محسوبة تلقائيًا، مع صورة منتج اختيارية فوق — الأسعار اللي تكتبها هي اللي هتظهر، راجعها قبل النشر.","price card sale offer discount shop product بطاقة سعر عرض خصم متجر منتج تخفيض"],
    ["image-edge-sketch","design","تحويل صورة لرسم خطي تقريبي","استخراج حواف بسيط (Sobel) يحوّل صورتك لخطوط سوداء على أبيض أو العكس. تنبيه: ده تقريبي وبيبرز كل التفاصيل والضوضاء — مش رسم فني ولا تتبع فيكتور.","edge detection sketch line art sobel outline رسم خطي حواف سكتش خطوط صورة"],
    ["reels-cover-template","design","غلاف ريلز 1080×1920","غلاف ريلز طولي بعنوان كبير وفرعي، بتدرج أو صورة خلفية اختيارية — العنوان محطوط بعيد عن مناطق واجهة المنصة فوق وتحت.","reels cover template thumbnail vertical غلاف ريلز صورة مصغرة طولي عنوان انستجرام تيك توك"],
    ["story-template-generator","design","قالب ستوري","قالب ستوري 1080×1920 بتلاتة أنماط: اقتباس أو إعلان أو عرض، مع زر دعوة اختياري وصورة خلفية اختيارية.","story template generator instagram quote offer announce قالب ستوري انستجرام اقتباس عرض اعلان"],
    ["carousel-slides-template","design","شريحة كاروسيل","شريحة واحدة من كاروسيل تعليمي أو تسويقي، برقم الشريحة وشريط تقدم — غيّر الرقم والنص وولّد كل شريحة لوحدها (حتى 20 شريحة).","carousel slide template instagram swipe شريحة كاروسيل انستجرام شرائح تعليمي تقدم"],
    ["podcast-cover-generator","design","غلاف بودكاست","غلاف بودكاست مربع 1400 أو 3000 بكسل باسم البرنامج والمقدّم والحلقة، بتدرج أو صورة خلفية اختيارية.","podcast cover art generator square غلاف بودكاست مربع حلقة برنامج صوتي"],
    ["event-poster-template","design","ملصق فعالية","ملصق فعالية باسمها وتاريخها ومكانها بمقاس طولي أو ستوري أو مربع — التاريخ نص حر زي ما تكتبه بالظبط.","event poster template flyer date place ملصق فعالية بوستر حدث تاريخ مكان دعوة"],
    ["menu-template-generator","design","قالب قائمة طعام","قائمة أصناف وأسعار بصورة واحدة عرضها 1080 وارتفاعها حسب عدد الأصناف — حتى 12 صنف، كل صنف في سطر بصيغة الاسم | السعر.","menu template generator restaurant price list قالب قائمة طعام مطعم منيو اسعار اصناف"],
    ["testimonial-card-generator","design","بطاقة رأي عميل","بطاقة مربعة 1080×1080 لرأي عميل مع نجوم واسمه ووصفه — النص زي ما تكتبه، ومسؤولية صدقه عليك.","testimonial card review stars customer بطاقة رأي عميل تقييم نجوم شهادة"],
    ["photo-strip-generator","design","شريط صور","شريط صور زي كابينة التصوير: من صورتين لـ4 صور مربعة رأسي أو أفقي مع تعليق تحت — الصور بتتقص من المنتصف لمربعات.","photo strip booth collage vertical horizontal شريط صور كابينة تصوير صور متتالية"],
    ["polaroid-frame-generator","design","إطار بولارويد","صورتك في إطار بولارويد أبيض بحافة سفلية واسعة وتعليق اختياري — الصورة بتتصغر لحد 1200 بكسل كحد أقصى.","polaroid frame instant photo caption white border اطار بولارويد صورة فورية تعليق ابيض"],
    ["rounded-image-corners","design","زوايا صورة مدوّرة شفافة","دوّر زوايا صورتك وخلي اللي برّه الانحناء شفاف — الناتج PNG بس عشان الشفافية، والصورة بتتصغر لحد 2400 بكسل.","rounded corners transparent png radius image زوايا مدورة شفافة صورة انحناء"],
    ["blur-background-fill","design","ملء الخلفية بتمويه","حط صورتك كاملة في مقاس جديد والفراغ حواليها يتملى بنسخة مموهة منها — بدل القص أو الأشرطة السوداء.","blur background fill fit portrait story no crop تمويه خلفية ملء فراغ صورة كاملة بدون قص"],
    ["tiled-watermark-image","design","علامة مائية متكررة","علامة مائية نصية مكررة ومائلة على كل الصورة لحماية المعاينات — الصورة بتتصغر لحد 2400 بكسل، والعلامة مش حماية قانونية.","tiled watermark repeated diagonal protect preview علامة مائية متكررة مائلة حماية معاينة"],
    ["css-scrollbar-generator","design","مولّد شريط تمرير CSS","شريط تمرير مخصص بعرض وألوان وانحناء من اختيارك — كود WebKit لمتصفحات كروم وسفاري والقياسي لفايرفوكس.","css scrollbar generator webkit custom thumb track شريط تمرير مخصص سكرول بار"],
    ["css-loading-spinner-generator","design","مولّد مؤشر تحميل CSS","مؤشر تحميل CSS خالص: حلقة أو نقط أو أعمدة أو نبض، بحجم ولون وسرعة من اختيارك — مع كود HTML للاستخدام.","css loading spinner generator loader animation مؤشر تحميل لودر انتظار حركة"],
    ["font-pairing-suggester","design","مقترح مزاوجة خطوط","اقتراحات مزاوجة خط عناوين مع خط نص حسب الاستخدام — قائمة ذوقية معلنة، والخطوط لازم تضيفها لمشروعك بنفسك.","font pairing suggester typography heading body مزاوجة خطوط خط عناوين نص تايبوجرافي"],
    ["vat-calculator","biz","حاسبة ضريبة القيمة المضافة","أضف الضريبة أو استخرجها — مصر 14% والسعودية 15% أو نسبة خاصة.","vat tax calculator ضريبة قيمة مضافة مصر سعودية"],
    ["discount-calculator","biz","حاسبة الخصم","السعر بعد الخصم وقيمة التوفير، أو السعر الأصلي من سعر نهائي.","discount calculator sale price خصم سعر تخفيض"],
    ["profit-margin","biz","حاسبة هامش الربح","الربح وهامشه من سعر البيع ونسبة الزيادة على التكلفة.","profit margin markup ربح هامش تكلفة بيع"],
    ["installment-calculator","biz","حاسبة التقسيط","القسط الشهري والإجمالي، بفائدة سنوية أو من غيرها.","installment loan monthly payment تقسيط قسط فائدة"],
    ["utm-builder","biz","مولّد روابط UTM","روابط تتبع الحملات التسويقية جاهزة للنسخ والمشاركة.","utm builder campaign tracking link تسويق حملة تتبع"],
    ["whatsapp-link","biz","مولّد رابط واتساب","رابط wa.me برقمك ورسالة جاهزة لعملائك.","whatsapp link wa.me chat رابط واتساب رسالة"],
    ["hashtag-generator","biz","مولّد هاشتاقات","هاشتاقات عربي وإنجليزي من كلمات موضوعك ومجالك — بقوالب جاهزة.","hashtag generator instagram tags هاشتاق انستجرام سوشيال"],
    ["invoice-generator","biz","مولّد فاتورة بسيطة","فاتورة نصية جاهزة للنسخ أو التحميل، بالخصم وضريبة القيمة المضافة.","invoice generator bill receipt فاتورة حساب خصم ضريبة قيمة مضافة بيع"],
    ["salary-calculator","biz","حاسبة المرتب","حوّل مرتبك الشهري أو السنوي لأسابيع وأيام وساعات شغل فعلية.","salary calculator hourly wage monthly annual مرتب راتب أجر ساعة يومي سنوي"],
    ["compound-savings","biz","حاسبة الادخار المركّب","شوف مدخراتك هتكبر إزاي بإيداع شهري وعائد مركّب شهريًا.","compound savings interest investment ادخار توفير فائدة مركبة استثمار عائد"],
    ["break-even","biz","حاسبة نقطة التعادل","لازم تبيع كام وحدة عشان تغطي تكاليفك وتبدأ تكسب؟","break even point fixed variable costs نقطة تعادل تكاليف ثابتة متغيرة مشروع"],
    ["roi-calculator","biz","حاسبة العائد على الاستثمار ROI","الربح ونسبة العائد والعائد السنوي المركّب من مبلغ ابتدائي ونهائي.","roi return on investment profit annualized عائد استثمار ربح نسبة سنوي"],
    ["unit-price-compare","biz","مقارنة سعر الوحدة","قارن عبوتين بسعر الكيلو أو اللتر أو القطعة واعرف الأرخص بجد.","unit price compare cheaper per kg liter سعر وحدة مقارنة أرخص كيلو لتر عبوة"],
    ["meeting-cost","biz","حاسبة تكلفة الاجتماع","الاجتماع ده بيكلف الشركة كام فعلًا بعدد الحضور ووقتهم؟","meeting cost calculator time money تكلفة اجتماع وقت حضور شركة"],
    ["content-plan","biz","خطة محتوى أسبوعية","قالب جاهز مش AI — خطة 7 أيام بأفكار ثابتة بتتظبط على مجالك ومنصتك.","content plan calendar social media template خطة محتوى سوشيال ميديا منشورات قالب أسبوع"],
    ["caption-counter","biz","عدّاد الكابشن وحدود المنصات","حروف وكلمات وهاشتاقات ومنشنات، وكابشنك ينفع على أي منصة؟","caption counter character limit instagram tiktok linkedin كابشن حروف حد منشور هاشتاق منشن"],
    ["email-signature","biz","مولّد توقيع بريد إلكتروني","توقيع HTML بسيط ونسخة نصية عادية، جاهزين للنسخ في إعدادات بريدك.","email signature generator html توقيع بريد ايميل اسم شركة تليفون"],
    ["working-days","biz","حاسبة أيام الشغل","عدد أيام الشغل الفعلية بين تاريخين، من غير الإجازة الأسبوعية.","working days calculator business days weekend أيام شغل عمل إجازة أسبوعية تاريخ"],
    ["overtime-calculator","biz","حاسبة الأجر الإضافي","أجر الساعات العادية والإضافية بمعامل 1.5 أو 2 أو معامل خاص.","overtime calculator pay extra hours أجر إضافي ساعات زيادة مرتب معامل"],
    ["quotation-generator","biz","مولّد عرض سعر","عرض سعر نصي للعميل قبل التنفيذ، بالبنود ومدة الصلاحية والشروط — مختلف عن الفاتورة.","quotation quote estimate proposal عرض سعر تسعير عميل بنود صلاحية شروط"],
    ["receipt-generator","biz","مولّد إيصال استلام مبلغ","إيصال استلام نصي جاهز للطباعة والتوقيع، مع تفقيط اختياري بتكتبه بنفسك.","receipt payment received voucher إيصال استلام مبلغ دفع تفقيط توقيع"],
    ["freelance-pricing","biz","تسعير خدمة فريلانس","سعر ساعة مقترح من دخلك المستهدف، وسعر مشروع من الساعات والمصاريف والهامش والضريبة.","freelance pricing hourly rate quote تسعير فريلانس سعر ساعة خدمة مشروع هامش"],
    ["platform-commission-calculator","biz","حاسبة عمولة المنصات","صافي اللي هيوصلك بعد عمولة المنصة والرسم الثابت، وسعر البيع اللازم لصافي مستهدف.","platform commission fee marketplace net عمولة منصة رسم صافي بيع عمل حر متجر"],
    ["client-reply-templates","biz","قوالب ردود للعملاء","قوالب جاهزة معلنة مش AI — اعتذار تأخير ومتابعة دفع وشكر ورفض بأدب، باسم العميل والمشروع.","client reply templates email message apology payment follow up قوالب ردود عملاء اعتذار متابعة دفع شكر رفض"],
    ["compound-discount-calculator","biz","حاسبة الخصومات المتتالية","خصم 20% وبعده 10% مش 30% — احسب السعر النهائي والخصم الفعلي الكلي خطوة بخطوة.","compound stacked sequential discount خصومات متتالية مركبة خصم إضافي سعر نهائي"],
    ["psychological-pricing","biz","اقتراح أسعار نفسية","أسعار قريبة من سعرك المستهدف بخاتمة 99 أو 95 أو 9، مرتبة بالأقرب لسعرك.","psychological charm pricing 99 95 price ending سعر نفسي تسعير خاتمة تسعة"],
    ["cashflow-forecast","biz","توقع التدفق النقدي","رصيدك شهر بشهر من الدخل والمصروف ونموهما، مع تحذير لو السيولة هتنزل تحت الصفر.","cashflow forecast projection liquidity تدفق نقدي سيولة توقع دخل مصروف رصيد"],
    ["contract-template","biz","قالب عقد خدمة مبسط","قالب استرشادي مبسط مش استشارة قانونية — راجع محامي قبل التوقيع، خصوصًا لو المبلغ كبير.","contract template service agreement قالب عقد خدمة اتفاق بنود توقيع"],
    ["product-margin-analyzer","biz","تحليل هامش المنتجات","هامش ربح كل منتج مرتب من الأعلى للأقل، في ملف CSV جاهز للتحميل.","product margin analyzer csv profit products تحليل هامش منتجات ربحية ترتيب"],
    ["reorder-point-calculator","biz","حاسبة نقطة إعادة الطلب","امتى تطلب مخزون جديد من استهلاكك اليومي ومهلة التوريد ومخزون الأمان.","reorder point inventory safety stock lead time نقطة إعادة طلب مخزون أمان مهلة توريد"],
    ["customer-ltv-calculator","biz","حاسبة قيمة العميل LTV","العميل الواحد بيجيب كام على مدار علاقته بيك، وتكلفة استحواذه نسبتها كام منها.","customer lifetime value ltv cac قيمة عميل مدى الحياة استحواذ متوسط طلب تكرار"],
    ["conversion-funnel-calculator","biz","حاسبة قمع التحويل","نسبة تحويل كل مرحلة في قمعك وأضعف مرحلة بتخسر عندها أكتر ناس.","conversion funnel stages drop off قمع تحويل مراحل نسبة تسرب زوار عملاء"],
    ["ad-budget-planner","biz","مخطط ميزانية الإعلان","نقرات وعملاء وROAS متوقعين من ميزانيتك وCPC أو CPM، ونقطة تعادل العائد.","ad budget planner cpc cpm roas conversion ميزانية إعلان نقرة ظهور تحويل عائد تعادل"],
    ["ecommerce-product-pricing","biz","تسعير منتج متجر إلكتروني","سعر البيع اللازم من التكلفة ورسوم المنصة والشحن واحتياطي المرتجعات وهامش ربح مستهدف.","ecommerce product pricing margin platform fee returns تسعير منتج متجر رسوم منصة شحن مرتجعات هامش ربح"],
    ["ads-cpc-roas-calculator","biz","حاسبة CPC وCPM وCTR وROAS","من الإنفاق والظهور والنقرات والإيراد: تكلفة النقرة والألف ظهور ونسبة النقر والعائد على الإنفاق.","ads cpc cpm ctr roas calculator إعلانات تكلفة نقرة ظهور نسبة نقر عائد إنفاق تحويل"],
    ["monthly-marketing-plan-template","biz","قالب خطة تسويق شهرية","قالب جاهز مش AI — خطة 4 أسابيع (وصول، ثقة، عرض، مراجعة) على قنواتك وميزانيتك، عدّلها على مشروعك.","monthly marketing plan template channels budget قالب خطة تسويق شهرية قنوات ميزانية أسابيع محتوى"],
    ["arabic-business-name-generator","biz","مولّد أسماء مشاريع عربية (تركيبي)","اقتراحات أسماء تركيبية معلنة مش AI: بنركّب كلمات مجالك مع كلماتك بتركيبات ثابتة — وتأكد بنفسك من توفر الاسم.","arabic business name generator brand naming أسماء مشاريع عربية اسم براند متجر شركة اقتراحات"],
    ["competitor-analysis-template","biz","قالب تحليل المنافسين","قالب جدول مقارنة جاهز بين مشروعك ومنافسيك بمعايير تختارها — انت اللي بتملا الخانات بمعلومات حقيقية.","competitor analysis template comparison table قالب تحليل منافسين مقارنة جدول نقاط قوة ضعف"],
    ["inventory-turnover-calculator","biz","حاسبة دوران المخزون","مخزونك بيلف كام مرة في السنة وبيقعد كام يوم، من تكلفة البضاعة المباعة ومتوسط المخزون.","inventory turnover days in inventory stock دوران مخزون أيام بقاء بضاعة تكلفة مباعة"],
    ["customer-acquisition-cost","biz","حاسبة تكلفة اكتساب العميل CAC","العميل الجديد بيكلفك كام من مصاريف التسويق والمبيعات، وبياخد كام شهر عشان يغطي تكلفته.","customer acquisition cost cac payback period تكلفة اكتساب عميل استحواذ استرداد تسويق"],
    ["churn-rate-calculator","biz","حاسبة معدل فقد العملاء","نسبة العملاء اللي بتفقدهم كل شهر وسنة، ونسبة الاحتفاظ ومتوسط عمر العميل عندك.","churn rate retention customer loss معدل فقد عملاء تسرب احتفاظ اشتراكات إلغاء"],
    ["nps-calculator","biz","حاسبة مؤشر NPS","صافي نقاط الترويج من المروجين والمحايدين والمنتقدين في استبيان «هتوصي بينا قد إيه؟».","nps net promoter score survey promoters detractors مؤشر ترويج رضا عملاء استبيان مروجين منتقدين"],
    ["ab-test-significance","biz","حاسبة دلالة اختبار A/B (تقريبية)","هل فرق التحويل بين نسختين حقيقي ولا صدفة؟ اختبار z تقريبي لنسبتين مع تحذير حجم العينة.","ab test significance z test p value conversion دلالة اختبار مقارنة نسختين تحويل إحصاء عينة"],
    ["social-engagement-rate","biz","حاسبة معدل تفاعل السوشيال","معدل تفاعل منشورك من الإعجاب والتعليقات والمشاركات والحفظ، بالنسبة للمتابعين والوصول.","social engagement rate followers reach likes comments معدل تفاعل سوشيال متابعين وصول إعجاب تعليقات مشاركات"],
    ["whatsapp-broadcast-template","biz","قالب رسائل واتساب أعمال","قالب رسالة جاهز بمتغيرات {{1}} لمدير قوالب واتساب — قالب للنسخ بس، مش أداة إرسال.","whatsapp business broadcast template message variables قالب رسائل واتساب أعمال بث متغيرات عرض ترحيب تذكير"],
    ["shipping-cost-calculator","biz","حاسبة تكلفة الشحن بالمناطق","تكلفة شحن شحنتك لكل منطقة من أسعارك انت: سعر أساسي ووزن مشمول وسعر الكيلو الإضافي.","shipping cost calculator zones weight delivery تكلفة شحن مناطق وزن كيلو توصيل أسعار"],
    ["project-timeline-estimator","biz","تقدير مدة مشروع PERT","مدة كل مهمة من تقدير متفائل ومحتمل ومتشائم، وإجمالي المشروع مع نطاق ثقة تقريبي.","project timeline estimator pert optimistic pessimistic تقدير مدة مشروع مهام متفائل متشائم جدول زمني"],
    ["qr-code-generator","biz","مولّد QR Code حقيقي محلي","اعمل QR لرابط أو واتساب أو واي فاي أو نص، وحمّله PNG — بيتولّد على جهازك من غير أي موقع خارجي.","qr code generator wifi whatsapp url مولد كيو ار باركود رابط واتساب واي فاي تحميل png"],
    ["saas-pricing-calculator","biz","تسعير اشتراكات SaaS وخططها","خطط بأسعار ومشتركين وتكلفة خدمة — MRR وARR وهامش إجمالي وسعر سنوي بخصم.","saas pricing plans mrr arr subscription تسعير اشتراكات خطط إيراد شهري هامش برمجيات"],
    ["ltv-cac-advanced","biz","قيمة العميل LTV مقابل CAC متقدم","قيمة العميل بهامش الربح الإجمالي ومعدل الفقد والخصم الزمني، ونسبتها لتكلفة الاستحواذ وفترة الاسترداد.","ltv cac advanced gross margin churn discount lifetime value قيمة عميل استحواذ هامش فقد خصم استرداد"],
    ["feasibility-study-template","biz","قالب دراسة جدوى مبسطة","قالب دراسة جدوى سريعة من أرقامك: نقطة تعادل وربح شهري وفترة استرداد وأسئلة لازم تجاوبها.","feasibility study template break even payback دراسة جدوى قالب مشروع نقطة تعادل استرداد"],
    ["income-tax-brackets-calculator","biz","حاسبة ضريبة دخل بشرائح يدوية","احسب ضريبة بشرائح ونسب انت اللي بتدخلها بنفسك — مش حساب قانوني حالي ولا بديل عن محاسب.","income tax brackets calculator manual ضريبة دخل شرائح نسب إعفاء صافي دخل"],
    ["restaurant-food-cost-calculator","biz","حاسبة تكلفة طبق وهامش مطعم","تكلفة مكونات الطبق ونسبة Food Cost وسعر مقترح بهدفك — من أسعار شرائك انت.","restaurant food cost dish margin menu pricing تكلفة طبق مطعم هامش مكونات سعر قائمة"],
    ["product-launch-plan-template","biz","قالب خطة إطلاق منتج","قالب خطة إطلاق بمراحل من قبل الإطلاق بـ4 أسابيع لبعده بأسبوعين، بتواريخ محسوبة من يوم الإطلاق.","product launch plan template checklist إطلاق منتج خطة تسويق مراحل قائمة مهام"],
    ["retention-repeat-purchase-calculator","biz","حاسبة الاحتفاظ وتكرار الشراء","معدل الاحتفاظ بالعملاء ومعدل الفقد ونسبة تكرار الشراء ومتوسط طلبات المشتري من أرقام فترة واحدة.","retention rate repeat purchase churn customers احتفاظ عملاء تكرار شراء فقد ولاء"],
    ["product-description-template","biz","مولّد وصف منتج (قالب)","قالب وصف منتج بثلاث صيغ: قصير ومفصّل ومنشور سوشيال، من مميزاتك انت — مش AI ومش كتابة تسويقية جاهزة للنشر من غير مراجعة.","product description generator template copy وصف منتج قالب تسويق متجر منشور"],
    ["sales-commission-calculator","biz","حاسبة عمولة مبيعات بشرائح","عمولة مبيعات بشرائح تصاعدية انت بتدخلها، فوق مرتب أساسي اختياري.","sales commission tiers calculator عمولة مبيعات شرائح مرتب نسبة بائع"],
    ["meeting-minutes-template","biz","قالب محضر اجتماع","قالب محضر اجتماع منظم: حضور وجدول أعمال وقرارات ومهام متابعة بمسؤول وموعد.","meeting minutes template agenda decisions actions محضر اجتماع قالب قرارات مهام متابعة"],
    ["hiring-cost-calculator","biz","حاسبة تكلفة التوظيف","التكلفة الحقيقية للموظف في أول سنة: مرتب محمّل بأعباء بتدخلها بنفسك + توظيف وتأهيل ومعدات.","hiring cost calculator employee loaded cost تكلفة توظيف موظف مرتب أعباء تأهيل"],
    ["swot-analysis-template","biz","قالب تحليل SWOT تفاعلي","قالب تحليل SWOT: قوة وضعف وفرص وتهديدات، مع أسئلة بتربطهم ببعض لتحويلهم لخطة.","swot analysis template strengths weaknesses opportunities threats تحليل سوات قالب قوة ضعف فرص تهديدات"],
    ["consultant-hourly-rate-calculator","biz","حاسبة سعر ساعة استشاري","سعر ساعة ويوم استشاري من دخلك المستهدف وساعاتك القابلة للفوترة ومصاريفك واحتياطي ضرائب تقديري.","consultant hourly rate day rate calculator سعر ساعة استشاري يوم دخل مستهدف فوترة"],
    ["youtube-content-plan-template","biz","قالب خطة محتوى يوتيوب","قالب خطة فيديوهات يوتيوب لأسابيع: محاور محتوى وصيغ متنوعة وقائمة تجهيز لكل فيديو.","youtube content plan template calendar videos channel خطة محتوى يوتيوب قالب فيديوهات قناة تقويم"],
    ["reels-content-calendar-template","biz","قالب تقويم محتوى ريلز","قالب تقويم ريلز يومي لحد 30 يوم: محاور متناوبة وأفكار بدايات جاذبة وقواعد تنفيذ.","reels content calendar template instagram short video تقويم ريلز قالب محتوى انستجرام فيديو قصير"],
    ["adsense-earnings-estimator-manual","biz","مقدّر أرباح AdSense (إدخال يدوي)","تقدير شهري ويومي وسنوي من مشاهدات وRPM انت بتدخلهم بنفسك — تقديري بإدخال يدوي، من غير أي وعد بأرباح.","adsense earnings estimator rpm manual revenue calculator أرباح ادسنس تقدير مشاهدات يوتيوب موقع"],
    ["video-description-template","biz","قالب وصف فيديو","قالب وصف فيديو منظم: ملخص وفصول زمنية وروابط وهاشتاجات ودعوة إجراء.","video description template youtube chapters hashtags وصف فيديو قالب يوتيوب فصول هاشتاج"],
    ["interview-questions-template","biz","قالب أسئلة مقابلة عمل","قالب أسئلة مقابلة حسب المسمى والمستوى والمهارات، مع نموذج تقييم سريع للمرشح.","interview questions template hiring candidate evaluation أسئلة مقابلة قالب توظيف مرشح تقييم"],
    ["job-description-template","biz","قالب وصف وظيفي وإعلان توظيف","قالب إعلان وظيفة كامل: الدور والمسؤوليات والمتطلبات والمزايا وطريقة التقديم.","job description template posting hiring vacancy وصف وظيفي قالب إعلان توظيف وظيفة شاغرة"],
    ["employee-onboarding-checklist","biz","قائمة تأهيل موظف جديد (قالب)","قالب قائمة تأهيل من قبل أول يوم لحد 90 يوم، بتواريخ محسوبة من تاريخ البدء وأدوات مطلوبة.","employee onboarding checklist template new hire 30 60 90 تأهيل موظف جديد قائمة قالب استقبال"],
    ["ecommerce-return-rate-calculator","biz","حاسبة معدل مرتجعات التجارة الإلكترونية","معدل المرتجعات بالطلبات وبالقيمة وصافي المبيعات بعد المرتجعات لنفس الفترة.","ecommerce return rate calculator refunds orders معدل مرتجعات متجر إلكتروني استرجاع طلبات"],
    ["cart-abandonment-calculator","biz","حاسبة معدل ترك سلة الشراء","معدل ترك السلة ومعدل إكمال الشراء وقيمة السلال المتروكة بمتوسط قيمة سلة بتدخله.","cart abandonment rate calculator checkout ecommerce ترك سلة شراء متجر إكمال طلب"],
    ["average-order-value-calculator","biz","حاسبة متوسط قيمة الطلب AOV","متوسط قيمة الطلب من الإيراد وعدد الطلبات، والفجوة لهدف بتحدده وعدد المنتجات لكل طلب.","average order value aov calculator ecommerce متوسط قيمة الطلب متجر مبيعات"],
    ["stock-days-cover-calculator","biz","حاسبة أيام تغطية المخزون","المخزون الحالي يكفي كام يوم بمتوسط بيعك اليومي، ونقطة إعادة الطلب وكمية مقترحة لهدف تغطية.","stock days cover inventory reorder point calculator أيام تغطية مخزون إعادة طلب بيع يومي"],
    ["supplier-comparison-template","biz","قالب مقارنة موردين","قالب مقارنة موردين بتكلفة الوحدة شاملة الشحن عند الحد الأدنى، والأرخص والأسرع وأسئلة قبل القرار.","supplier comparison template landed cost sourcing مقارنة موردين قالب تكلفة وحدة شحن توريد"],
    ["email-campaign-metrics-calculator","biz","حاسبة مؤشرات حملة بريد إلكتروني","معدلات الارتداد والفتح والنقر والتحويل وعائد الحملة من أرقام منصتك.","email campaign metrics open rate ctr ctor conversion roi حملة بريد مؤشرات فتح نقر تحويل"],
    ["press-release-template","biz","قالب بيان صحفي","قالب بيان صحفي منظم: عنوان وملخص وتفاصيل وتصريح وتعريف بالجهة وتواصل إعلامي.","press release template media announcement بيان صحفي قالب إعلام إعلان خبر"],
    ["grade-percentage","edu","حاسبة المجموع والنسبة والتقدير","اكتب درجات موادك سطر لكل مادة، وخد المجموع والنسبة المئوية والتقدير العام وتقدير كل مادة.","grade percentage total marks result مجموع نسبة مئوية تقدير درجات نتيجة امتحان"],
    ["gpa-calculator","edu","حاسبة المعدل التراكمي GPA","معدل الفصل من المواد وساعاتها المعتمدة ونقاطها على نظام 4.0، مع المعدل التراكمي لو كتبت السابق.","gpa calculator cumulative credit hours معدل تراكمي ساعات معتمدة نقاط جامعة فصل"],
    ["study-schedule-generator","edu","مولّد جدول مذاكرة أسبوعي","جدول أسبوعي بيوزع ساعاتك المتاحة على المواد حسب صعوبة أو أولوية كل مادة — توزيع حسابي تقدر تعدّله.","study schedule planner timetable weekly جدول مذاكرة خطة اسبوعي تنظيم وقت مواد"],
    ["pomodoro-timer","edu","مؤقّت بومودورو للتركيز","جلسات تركيز وراحة بمؤقّت شغال في الصفحة: ابدأ، وقّف مؤقتًا، صفّر، وعدّ الجلسات المنجزة.","pomodoro timer focus study concentration بومودورو مؤقت تركيز مذاكرة جلسات راحة"],
    ["flashcards-generator","edu","مولّد بطاقات مراجعة (فلاش كاردز)","حوّل أسئلتك وأجوبتك لبطاقات مراجعة منظمة، مع نسخة طباعة الأسئلة والأجوبة منفصلين وخلط اختياري.","flashcards generator study cards revision بطاقات مراجعة فلاش كارد اسئلة اجوبة حفظ"],
    ["arabic-typing-test","edu","اختبار سرعة الكتابة بالعربي","اكتب نصًا عربيًا جاهزًا في 60 ثانية وخد سرعتك بالكلمات في الدقيقة ودقتك — اللصق مقفول.","arabic typing test speed wpm accuracy اختبار سرعة كتابة عربي كلمات دقيقة دقة لوحة مفاتيح"],
    ["multiplication-trainer","edu","تدريب جدول الضرب وتمارينه","تمارين جدول ضرب بعدد ومستوى تختارهم، مع مفتاح إجابات منفصل في آخر النتيجة للمعلم أو ولي الأمر.","multiplication trainer times table practice جدول الضرب تمارين تدريب اطفال رياضيات"],
    ["grade-converter","edu","محوّل الدرجات والتقديرات","حوّل بين النسبة المئوية وحروف A لـF ونقاط GPA والتقدير العربي (امتياز، جيد جدًا…).","grade converter percent letter gpa points تحويل درجات تقدير نسبة حروف نقاط امتياز"],
    ["exam-revision-plan","edu","خطة مراجعة قبل الامتحان (قالب)","قالب خطة من تاريخ الامتحان وموادك وعدد الأيام: أيام مراجعة موزعة، اختبارات تجريبية، ويوم راحة قبل الامتحان.","exam revision plan study planner countdown خطة مراجعة امتحان مذاكرة اختبار تجريبي"],
    ["exam-countdown","edu","عدّاد تنازلي للامتحان","كام يوم وساعة فاضلين على امتحانك بالظبط، مع رسالة على قد الوقت المتبقي.","exam countdown days left timer عد تنازلي امتحان باقي ايام ساعات تحفيز"],
    ["mcq-generator","edu","منظّم أسئلة اختيار من متعدد (قالب)","قالب تنسيق وخلط لأسئلة انت كاتبها: بيخلط الاختيارات ويطلع مفتاح إجابة — مش توليد ذكاء اصطناعي ومبيخترعش أسئلة.","mcq generator multiple choice quiz questions template اسئلة اختيار من متعدد اختبار قالب مفتاح اجابة معلم"],
    ["absence-allowance-calculator","edu","حاسبة الغياب المسموح","من إجمالي المحاضرات ونسبة الغياب المسموحة وغيابك الحالي، اعرف تقدر تغيب كام محاضرة كمان من غير ما تعدي الحد.","absence allowance attendance calculator lectures غياب مسموح محاضرات حضور نسبة حرمان"],
    ["gpa-scale-converter","edu","محوّل مقاييس المعدل GPA (تقريبي)","حوّل معدلك تقريبيًا بين مقياس 4 ومقياس 5 والنسبة المئوية — تحويل خطي تقريبي معلن، مش معادلة رسمية.","gpa scale converter 4.0 5.0 percent تحويل معدل تراكمي مقياس نسبة مئوية تقريبي جامعة"],
    ["class-timetable-generator","edu","مولّد جدول حصص أسبوعي","وزّع حصص موادك الأسبوعية على أيام الدراسة وحصص اليوم في جدول جاهز للنسخ والطباعة.","class timetable generator school schedule periods جدول حصص أسبوعي مدرسة مواد توزيع"],
    ["arabic-dictation-test","edu","اختبار إملاء عربي","كلمات من قائمة جاهزة بمستويات أو كلمات يدخلها المعلم: اعرضها، اخفيها، اكتبها من ذاكرتك، وتصحيح فوري.","arabic dictation test spelling words إملاء عربي اختبار كلمات همزة تاء مربوطة معلم"],
    ["arithmetic-drill","edu","تدريب عمليات حسابية","أسئلة جمع وطرح وضرب وقسمة بمستويات سهل ومتوسط وصعب، سؤال سؤال مع تصحيح فوري ونتيجة.","arithmetic drill math practice addition subtraction multiplication division تدريب عمليات حسابية جمع طرح ضرب قسمة رياضيات اطفال"],
    ["cumulative-grade-estimator","edu","مقدّر المعدل التراكمي","قدّر معدلك التراكمي الجديد من معدلك السابق ومواد متوقعة بساعاتها، واعرف متوسط النقاط اللازم لهدفك.","cumulative gpa estimator target credits تقدير معدل تراكمي مواد ساعات نقاط هدف جامعة"],
    ["spaced-repetition-scheduler","edu","جدولة مراجعة متباعدة (قالب)","قالب مواعيد مراجعة متباعدة لدرس واحد: مذاكرة أولى ثم مراجعات بعد أيام متزايدة بتواريخ حقيقية.","spaced repetition scheduler review schedule template مراجعة متباعدة جدولة حفظ ذاكرة قالب تواريخ"],
    ["english-verb-forms","edu","مرجع تصريفات أفعال إنجليزية","جدول بحث في أفعال إنجليزية شائعة: المصدر والماضي والتصريف الثالث والمعنى بالعربي.","english verb forms irregular past participle reference تصريفات أفعال إنجليزية ماضي تصريف ثالث قاموس"],
    ["multiplication-table-generator","edu","مولّد جدول الضرب الكامل","جدول ضرب رقم معين أو كل الجداول من 1 لـ12، جاهز للنسخ أو التحميل والطباعة.","multiplication table generator times tables جدول ضرب كامل طباعة اطفال رياضيات حفظ"],
    ["fraction-visualizer","edu","مبسّط وممثّل الكسور بصريًا","بسّط أي كسر وشوفه مرسومًا كشريط ملوّن، مع قيمته العشرية ونسبته وكسور مكافئة وعدد كسري.","fraction visualizer simplify equivalent mixed number كسر تبسيط مكافئ عدد كسري تمثيل بصري بسط مقام"],
    ["exam-score-needed","edu","حاسبة الدرجة المطلوبة في النهائي","محتاج كام في الامتحان النهائي عشان توصل لنسبتك المستهدفة، وهل الهدف ممكن أصلًا؟","exam score needed final grade target calculator درجة مطلوبة امتحان نهائي هدف نسبة أعمال سنة"],
    ["quran-memorization-scheduler","edu","مخطط جدول حفظ القرآن","خطة حفظ بعدد صفحات أو آيات يوميًا وأيام حفظ أسبوعيًا وتاريخ إتمام متوقع — خطة ومواعيد فقط، بدون نص قرآني.","quran memorization scheduler plan pages ayahs جدول حفظ قرآن خطة صفحات آيات تاريخ إتمام"],
    ["international-grade-converter","edu","محوّل درجات دولي (تقريبي)","حوّل درجتك تقريبيًا بين النسبة وGPA والفرنسي من 20 والألماني والشرف البريطاني — تحويل تقريبي معلن، مش معادلة رسمية.","international grade converter gpa french german uk honours تحويل درجات دولي تقريبي فرنسي ألماني بريطاني معادلة"],
    ["english-vocabulary-quiz","edu","اختبار مفردات إنجليزية تفاعلي","اختبار مفردات إنجليزية تفاعلي بثلاث مستويات وتصحيح فوري — أسئلة مدمجة في الأداة.","english vocabulary quiz words test مفردات إنجليزية اختبار كلمات معاني مستوى"],
    ["arabic-grammar-quiz","edu","تدريب نحو عربي تفاعلي","تدريب نحو عربي تفاعلي بأسئلة إعراب مدمجة وتصحيح فوري مع شرح الإجابة.","arabic grammar quiz nahw irab نحو عربي إعراب تدريب اختبار قواعد شرح"],
    ["university-admission-estimator","edu","تقدير قبول جامعي بإدخال يدوي","قارن نسبتك بحد أدنى انت بتدخله بنفسك ومقاعد وترتيب اختياريين — من غير أي ادعاء بحدود رسمية.","university admission chance cutoff seats rank قبول جامعة تنسيق حد أدنى مقاعد ترتيب تقدير"],
    ["graduation-project-plan-template","edu","قالب مخطط مشروع تخرج","قالب مخطط مشروع تخرج بمراحل ومهام موزعة على أسابيع مدة مشروعك.","graduation project plan template phases مشروع تخرج مخطط قالب مراحل خطة فريق"],
    ["certificate-generator","edu","مولّد شهادة تقدير (قالب)","شهادة تقدير بقالب جاهز على كانفس وتحميل PNG — قالب تقديري، مش مستند رسمي معتمد.","certificate generator template appreciation award شهادة تقدير قالب تحميل png تكريم"],
    ["high-school-total-calculator","edu","حاسبة مجموع ثانوية بأوزان يدوية","مجموع ونسبة ثانوية بمواد وأوزان انت بتدخلها بنفسك — من غير افتراض نظام رسمي معين.","high school total weighted percent subjects مجموع ثانوية أوزان مواد نسبة تنسيق"],
    ["book-reading-planner","edu","مخطط قراءة كتاب","خطة قراءة كتاب بصفحات يومية وأيام قراءة أسبوعية وتاريخ انتهاء ومحطات، وهدف تاريخ اختياري.","book reading planner pages finish date plan قراءة كتاب صفحات خطة انتهاء هدف"],
    ["fractions-percent-drill","edu","تدريب كسور ونسب مئوية تفاعلي","تدريب تفاعلي على تبسيط الكسور وجمعها وتحويلها لنسب مئوية وحساب نسبة من عدد، بتصحيح فوري وشرح.","fractions percent drill simplify practice كسور نسب مئوية تدريب تبسيط جمع تحويل"],
    ["student-id-card-template","edu","مولّد بطاقة تعريف طالب (قالب)","بطاقة تعريف طالب بقالب كانفس وتحميل PNG ومكان فاضي للصورة — قالب، مش بطاقة رسمية.","student id card template generator بطاقة تعريف طالب قالب مدرسة تحميل"],
    ["study-days-remaining-planner","edu","حاسبة أيام دراسة متبقية وهدف يومي","كام يوم فاضل على الامتحان وكام درس أو صفحة لازم تخلصها في يوم المذاكرة والساعة.","study days remaining daily goal exam countdown plan أيام متبقية هدف يومي مذاكرة امتحان خطة"],
    ["parent-teacher-meeting-template","edu","قالب اجتماع ولي أمر ومعلم","قالب اجتماع ولي أمر: جدول أعمال ونقاط قوة ومتابعة وأهداف وجدول خطوات بمسؤول وموعد.","parent teacher meeting template conference قالب اجتماع ولي أمر معلم طالب متابعة"],
    ["student-progress-report-template","edu","قالب تقرير تقدم طالب","قالب تقرير تقدم: درجات المواد ونسبها والمجموع العام ونقاط القوة وخطوات التحسين — قالب، مش مستند رسمي.","student progress report template grades قالب تقرير تقدم طالب درجات مستوى"],
    ["lesson-plan-template","edu","قالب خطة درس","قالب خطة درس بأهداف ووسائل وسير درس موزع بالدقائق على مدة الحصة وتقويم وتكليف.","lesson plan template teacher objectives قالب خطة درس تحضير معلم أهداف حصة"],
    ["classroom-seating-planner","edu","مخطط جلوس فصل دراسي","أسماء الطلاب تتحول لشبكة جلوس صفوف ومقاعد، بنفس الترتيب أو بتوزيع عشوائي.","classroom seating planner chart grid students مخطط جلوس فصل مقاعد صفوف طلاب"],
    ["random-student-picker","edu","اختيار طالب عشوائي","اختيار طالب أو أكتر عشوائيًا من قائمة الأسماء، من غير تكرار أو بتكرار مسموح.","random student picker name selector classroom اختيار طالب عشوائي أسماء فصل قرعة"],
    ["homework-tracker-template","edu","قالب متابع واجبات منزلية","قالب جدول متابعة واجبات أسبوعي بالمواد وأيام الأسبوع لحد 8 أسابيع.","homework tracker template checklist weekly قالب متابع واجبات منزلية جدول أسبوعي"],
    ["reading-log-template","edu","قالب سجل قراءة","قالب سجل قراءة يومي بهدف دقائق وتواريخ اختيارية وخانات للكتاب والصفحات وتوقيع ولي الأمر.","reading log template tracker minutes books قالب سجل قراءة متابعة كتب دقائق"],
    ["exam-day-checklist","edu","قائمة يوم الامتحان","قائمة تجهيز ليوم الامتحان: الليلة اللي قبلها والصباح وداخل اللجنة وبعدها، مع إضافاتك الخاصة.","exam day checklist preparation test قائمة يوم الامتحان تجهيز اختبار مذاكرة"],
    ["arabic-handwriting-practice-generator","edu","مولّد تدريب خط عربي","تدريب خط عربي على حرف أو كلمة أو جملة: نموذج وتفكيك حروف وسطور تتبع أو نسخ أو إملاء.","arabic handwriting practice generator tracing letters تدريب خط عربي كتابة حروف تتبع إملاء"],
    ["math-worksheet-generator","edu","مولّد ورقة تدريبات رياضيات","ورقة مسائل حسابية بمفتاح إجابات: جمع وطرح وضرب وقسمة أو مختلط، ببذرة اختيارية لتكرار نفس الورقة.","math worksheet generator problems answers seed ورقة تدريبات رياضيات مسائل إجابات حساب"],
    ["attendance-register-analyzer","edu","محلّل سجل حضور الطلاب","تحليل سجل حضور: نسبة الفصل وترتيب الطلاب والحضور الكامل ومين تحت حد الحضور المطلوب.","attendance register analyzer report absence late تحليل سجل حضور غياب تأخير طلاب"],
    ["tdee-calorie-calculator","health","حاسبة السعرات اليومية TDEE","سعرات الحفاظ على وزنك بمعادلة Mifflin-St Jeor وسعرات نقص أو زيادة معتدلة. حساب تقريبي إرشادي، مش نصيحة طبية.","tdee calorie calculator bmr mifflin maintenance deficit سعرات حرارية حرق وزن نشاط حفاظ نقص زيادة"],
    ["ideal-weight-calculator","health","حاسبة الوزن المثالي","وزنك المثالي التقريبي بمعادلات Devine وRobinson وMiller ونطاق BMI الصحي. حساب تقريبي إرشادي، مش نصيحة طبية.","ideal weight calculator devine robinson miller bmi وزن مثالي طول نطاق صحي"],
    ["daily-water-intake","health","حاسبة احتياج الماء اليومي","مية يومية تقريبية من وزنك ومجهودك والجو. حساب تقريبي إرشادي، مش نصيحة طبية.","daily water intake hydration liters احتياج ماء مياه شرب ترطيب لتر وزن"],
    ["sleep-schedule-calculator","health","حاسبة مواعيد النوم","نام أو اصحى إمتى على دورات نوم 90 دقيقة. حساب تقريبي إرشادي، مش نصيحة طبية.","sleep schedule calculator cycles wake bedtime مواعيد نوم استيقاظ دورات نوم صحيان"],
    ["target-heart-rate","health","حاسبة نطاق النبض المستهدف","نطاقات نبض التمرين بمعادلة Karvonen من عمرك ونبض راحتك. حساب تقريبي إرشادي، مش نصيحة طبية.","target heart rate karvonen zones max hr نبض مستهدف تمرين قلب مناطق شدة"],
    ["body-fat-estimate","health","تقدير نسبة دهون الجسم","نسبة دهون تقريبية جدًا من محيطات الرقبة والوسط (والأرداف للستات) بطريقة البحرية الأمريكية. حساب تقريبي إرشادي، مش نصيحة طبية.","body fat percentage navy method circumference نسبة دهون جسم محيط وسط رقبة أرداف"],
    ["steps-calorie-estimate","health","تقدير سعرات المشي من الخطوات","سعرات ومسافة ومدة مشيك التقريبية من الخطوات والوزن والسرعة. حساب تقريبي إرشادي، مش نصيحة طبية.","steps calories walking distance estimate خطوات سعرات مشي مسافة حرق وزن"],
    ["workout-interval-timer","health","مؤقّت تمارين الفترات","جولات شغل وراحة بعدّاد وتنبيه بصري عند كل مرحلة — بيبدأ بس لما تضغط بدء. حساب تقريبي إرشادي، مش نصيحة طبية.","workout interval timer hiit tabata rounds rest مؤقت تمارين فترات جولات راحة عدّاد"],
    ["sleep-cycle-calculator","health","حاسبة دورات النوم","مواعيد نوم أو استيقاظ مقترحة على دورات نوم 90 دقيقة تقريبية، من 3 لـ6 دورات. حساب تقريبي إرشادي، مش نصيحة طبية.","sleep cycle calculator 90 minutes wake up bedtime دورات نوم مواعيد استيقاظ نوم تسعين دقيقة"],
    ["food-calories-reference","health","مرجع سعرات أكلات شائعة","سعرات أكلات شائعة بقيم إرشادية تقريبية لكل 100 جرام أو للحصة المعتادة. حساب تقريبي إرشادي، مش نصيحة طبية.","food calories reference kcal egyptian food سعرات اكل اكلات فول طعمية ارز مرجع حرارية"],
    ["breathing-timer","health","مؤقّت تنفس مهدئ","جلسة تنفس موجّهة بأنماط Box و4-7-8 والهادئ — بيبدأ بس لما تضغط بدء. حساب تقريبي إرشادي، مش نصيحة طبية.","breathing timer box breathing 4-7-8 calm relax مؤقت تنفس تهدئة استرخاء شهيق زفير"],
    ["caffeine-calculator","health","حاسبة الكافيين اليومي","كافيين مشروبات شائعة بقيم تقريبية ومقارنته بالحد الإرشادي اليومي الشائع للبالغين. حساب تقريبي إرشادي، مش نصيحة طبية.","caffeine calculator coffee tea mg daily limit كافيين قهوة شاي حد يومي مجم"],
    ["steps-distance-converter","health","محول الخطوات والمسافة","حوّل خطواتك لمسافة أو مسافة لعدد خطوات بطول خطوتك. حساب تقريبي إرشادي، مش نصيحة طبية.","steps distance converter stride km خطوات مسافة طول خطوة تحويل مشي"],
    ["protein-intake-calculator","health","حاسبة البروتين اليومي","بروتينك اليومي التقريبي بالجرام حسب وزنك وهدفك. حساب تقريبي إرشادي، مش نصيحة طبية.","protein intake calculator grams goal muscle بروتين يومي جرام وزن هدف عضلات"],
    ["macro-split-calculator","health","حاسبة توزيع الماكروز","وزّع سعراتك اليومية على بروتين وكربوهيدرات ودهون بالجرام، بتوزيع جاهز أو نسبك الخاصة. حساب تقريبي إرشادي، مش نصيحة طبية.","macro split calculator protein carbs fat grams ماكروز توزيع بروتين كربوهيدرات دهون سعرات جرام"],
    ["one-rep-max-calculator","health","حاسبة أقصى وزن لتكرار واحد 1RM","قدّر أقصى وزن تقدر ترفعه مرة واحدة بمعادلة Epley التقريبية، مع أوزان نسب التدريب. حساب تقريبي إرشادي، مش نصيحة طبية.","one rep max calculator 1rm epley strength training اقصى وزن تكرار واحد قوة تدريب نسب"],
    ["running-pace-calculator","health","حاسبة سرعة الجري Pace","سرعتك بالدقيقة لكل كيلومتر من مسافة ووقت جريك، مع توقعات تقريبية لمسافات السباقات. حساب تقريبي إرشادي، مش نصيحة طبية.","running pace calculator speed race prediction marathon جري سرعة بيس مسافة وقت ماراثون توقع"],
    ["hiit-interval-timer","health","مؤقّت HIIT بفترات جاهزة","تمرين فترات عالية الشدة بأنماط جاهزة (تاباتا وكلاسيك ومبتدئ) أو مخصص، مع إحماء وتهدئة وعدّاد بصري. حساب تقريبي إرشادي، مش نصيحة طبية.","hiit interval timer tabata workout high intensity مؤقت هيت فترات تاباتا تمرين شدة عالية"],
    ["daily-fiber-calculator","health","حاسبة الألياف اليومية","هدف الألياف اليومي التقريبي حسب عمرك وجنسك وسعراتك (14 جم لكل 1,000 سعرة)، والفجوة بينه وبين أكلك الحالي. حساب تقريبي إرشادي، مش نصيحة طبية.","daily fiber calculator grams intake الياف يومية جرام هدف غذاء هضم"],
    ["added-sugar-calculator","health","حاسبة السكر المضاف","سكرك المضاف اليومي بالجرام والمعلقة ونسبته من سعراتك، ومقارنته بإرشاد منظمة الصحة العالمية (أقل من 10%، والمثالي 5%). حساب تقريبي إرشادي، مش نصيحة طبية.","added sugar calculator grams teaspoons who limit سكر مضاف جرام معلقة حد يومي منظمة الصحة"],
    ["habit-tracker-local","health","تتبع عادة يومية (محلي)","سجّل عادة واحدة كل يوم وشوف سلسلتك الحالية وأطول سلسلة — البيانات على جهازك بس (localStorage) ومبتتبعتش لأي مكان. حساب تقريبي إرشادي، مش نصيحة طبية.","habit tracker streak daily local عادة تتبع سلسلة يومي التزام محلي"],
    ["resting-heart-rate-check","health","تقييم نبض الراحة الإرشادي","نبض راحتك في أي نطاق إرشادي عام للبالغين، مع أقصى نبض متوقع واحتياطي النبض — من غير أي تشخيص. حساب تقريبي إرشادي، مش نصيحة طبية.","resting heart rate check bpm band fitness نبض راحة تقييم قلب لياقة نبضة"],
    ["meal-plan-template","health","قالب وجبات بسعرات يدوية","قسّم سعراتك اليومية اللي تكتبها بنفسك على وجبات قالب جاهز، مع جرامات البروتين والكربوهيدرات والدهون لكل وجبة. حساب تقريبي إرشادي، مش نصيحة طبية.","meal plan template calories meals macros قالب وجبات سعرات تقسيم فطار غدا عشا سناك"],
    ["vo2-max-cooper-test","health","تقدير VO2 Max باختبار كوبر","قدّر أقصى استهلاك أكسجين VO2 Max من المسافة اللي جريتها في 12 دقيقة بمعادلة كوبر التقريبية. حساب تقريبي إرشادي، مش نصيحة طبية.","vo2 max cooper test 12 minute run fitness اكسجين كوبر اختبار جري لياقة قلبية"],
    ["backpack-load-check","health","وزن الشنطة والحمل الآمن الإرشادي","وزن شنطتك كنسبة من وزن جسمك ومقارنته بنطاقات إرشادية شائعة لشنط المدرسة واليومية والمشي الطويل. حساب تقريبي إرشادي، مش نصيحة طبية.","backpack load weight safe percent body شنطة وزن حمل امن مدرسة ظهر نسبة جسم"],
    ["eye-break-20-20-20","health","استراحات عين ووضعية 20-20-20","مؤقّت قاعدة 20-20-20: كل 20 دقيقة شغل بص 20 ثانية لحاجة على بعد 20 قدم (6 متر)، مع تذكير بالوضعية والحركة. حساب تقريبي إرشادي، مش نصيحة طبية.","eye break 20-20-20 posture screen timer استراحة عين وضعية جلوس شاشة مؤقت حركة"],
    ["fasting-hours-calculator-manual","health","حاسبة ساعات الصيام بمواقيت يدوية","احسب مدة الصيام وفترة الإفطار من وقتي فجر ومغرب تكتبهما انت بنفسك من مصدرك المحلي — الأداة مش بتحسب مواقيت. حساب تقريبي إرشادي، مش نصيحة طبية.","fasting hours calculator manual fajr maghrib ساعات صيام فجر مغرب يدوي مدة افطار"],
    ["medication-schedule-template","health","قالب جدول مواعيد الأدوية","رتّب أدويتك وجرعاتك ومواعيدها زي ما هي مكتوبة في روشتتك بالظبط في جدول يومي قابل للنسخ والتحميل — الأداة مش بتقترح دواء ولا جرعة. حساب تقريبي إرشادي، مش نصيحة طبية.","medication schedule template doses reminder جدول ادوية مواعيد جرعات روشتة تنظيم"],
    ["blood-pressure-log-analyzer","health","تحليل سجل قراءات الضغط (متوسطات فقط)","متوسطات وصفية لقراءات ضغطك اللي تكتبها: متوسط الانقباضي والانبساطي والنبض وأقل وأعلى قراءة — من غير أي تصنيف أو تشخيص. حساب تقريبي إرشادي، مش نصيحة طبية.","blood pressure log analyzer average systolic diastolic سجل ضغط قراءات متوسط انقباضي انبساطي نبض"],
    ["blood-sugar-log-analyzer","health","تحليل سجل قراءات السكر (متوسطات فقط)","متوسطات وصفية لقراءات سكرك اللي تكتبها، إجمالًا وحسب وصفك انت لكل قراءة — من غير أي تصنيف أو تشخيص. حساب تقريبي إرشادي، مش نصيحة طبية.","blood sugar glucose log analyzer average سجل سكر قراءات متوسط جلوكوز صايم بعد الاكل"],
    ["weight-trend-analyzer","health","تحليل اتجاه الوزن","اتجاه وزنك من قراءات مؤرخة تكتبها: التغير الكلي ومعدل الأسبوع بخط اتجاه حسابي وتوقع حسابي لأربع أسابيع. حساب تقريبي إرشادي، مش نصيحة طبية.","weight trend analyzer log slope weekly change اتجاه وزن سجل تغير معدل اسبوعي ميزان"],
    ["menstrual-cycle-estimator","health","تقدير مواعيد الدورة الشهرية","مواعيد دورات جاية بتقدير حسابي من تاريخ آخر دورة وطول دورتك المعتاد اللي تدخليهما بنفسك. حساب تقريبي إرشادي، مش نصيحة طبية.","menstrual cycle estimator period tracker dates دورة شهرية تقدير مواعيد حيض تقويم"],
    ["child-height-predictor","health","تقدير طول الطفل المتوقع","تقدير حسابي تقريبي لطول الطفل البالغ من طولي الأب والأم بمعادلة منتصف الوالدين، مع نطاق واسع. حساب تقريبي إرشادي، مش نصيحة طبية.","child height predictor mid parental adult height طول طفل متوقع والدين نمو قامة"],
    ["calorie-deficit-planner","health","مخطط عجز السعرات اليدوي","خطط عجز سعرات من سعرات حفاظ تكتبها انت بنفسك، مع معدل نزول حسابي تقريبي ووزن نهاية متوقع. حساب تقريبي إرشادي، مش نصيحة طبية.","calorie deficit planner manual maintenance target عجز سعرات حفاظ هدف نزول وزن تخطيط"],
    ["weekly-workout-volume-calculator","health","حاسبة حجم التمرين الأسبوعي","اجمع مجموعات وتكرارات وحجم أوزان تمرينك الأسبوعي من تمارين تكتبها انت، إجمالًا وحسب العضلة. حساب تقريبي إرشادي، مش نصيحة طبية.","weekly workout volume calculator sets reps tonnage حجم تمرين اسبوعي مجموعات تكرارات اوزان عضلات"],
    ["images-to-pdf","files","صور إلى PDF","اجمع حتى 30 صورة في ملف PDF واحد، كل صورة في صفحة — بيتبني على جهازك من غير أي مكتبات أو رفع. الصور بتتعاد ترميزها JPEG جوه الـPDF، فالشفافية بتتملّى أبيض ومفيش طبقة نص قابلة للبحث.","images to pdf convert jpg png pdf صور تحويل ملف صفحات"],
    ["csv-tsv-converter","files","تحويل CSV وTSV","حوّل الجداول بين فواصل الفاصلة (CSV) وفواصل التاب (TSV) مع الحفاظ على الخلايا المقتبسة اللي فيها فواصل أو أسطر.","csv tsv converter tab comma spreadsheet تحويل جدول فواصل تاب اكسل"],
    ["merge-text-files","files","دمج ملفات نصية","ادمج حتى 30 ملفًا نصيًا (txt وmd وcsv وlog) في ملف واحد، بعناوين بأسماء الملفات أو فواصل أو من غير فواصل.","merge text files combine join txt دمج ملفات نصية تجميع"],
    ["document-word-count","files","عدّ كلمات مستند","ارفع ملفًا نصيًا (txt أو md أو csv) واعرف عدد كلماته وحروفه وأسطره وفقراته ووقت قراءته التقريبي.","document word count txt md file عد كلمات مستند ملف حروف اسطر قراءة"],
    ["json-yaml-converter","files","تحويل JSON وYAML","حوّل بين JSON وYAML للخرائط والقوائم والقيم البسيطة. تنبيه صريح: قارئ YAML هنا مبسّط ومش بيغطي كل مواصفة YAML — الـAnchors والـTags والنصوص متعددة الأسطر (| و>) مش مدعومة.","json yaml converter convert config تحويل اعدادات"],
    ["extract-from-file","files","استخراج روابط وإيميلات من ملف","ارفع ملفًا نصيًا وطلّع منه كل الروابط والإيميلات من غير تكرار، جاهزة للنسخ أو التحميل.","extract urls emails links from file استخراج روابط ايميلات ملف نصي"],
    ["bulk-rename-list","files","إعادة تسمية جماعية","الصق قائمة أسماء ملفات وطبّق بادئة أو لاحقة أو استبدال نص أو ترقيم متسلسل، وخد قائمة قبل/بعد بصيغة CSV. دي قائمة أسماء بس — مش بتعيد تسمية ملفات على جهازك فعليًا.","bulk rename files list prefix numbering csv اعادة تسمية جماعية ملفات ترقيم بادئة"],
    ["file-info-checker","files","فاحص معلومات ملف","اعرف اسم أي ملف وحجمه ونوعه وامتداده وآخر تعديل عليه — من غير ما يترفع لأي مكان.","file info checker size type extension modified فاحص ملف حجم نوع امتداد تعديل"],
    ["pdf-info-reader","files","قارئ معلومات PDF (مبسّط)","اعرف حجم ملف PDF وعدد صفحاته التقريبي وعنوانه ومؤلفه من بنية الملف نفسه — قارئ مبسّط على جهازك، من غير رفع لأي مكان.","pdf info reader metadata pages title author معلومات ملف صفحات عنوان مؤلف بيانات وصفية"],
    ["merge-csv-files","files","دمج ملفات CSV","ادمج ملفات CSV كتير في ملف واحد بنفس الأعمدة — ولو الأعمدة اختلفت، بتتوحد مع تحذير واضح بدل ما البيانات تضيع.","merge csv files combine spreadsheet union columns دمج ملفات جدول اعمدة اكسل"],
    ["split-text-file","files","تقسيم ملف نصي","قسّم ملفًا نصيًا كبيرًا لأجزاء بعدد أسطر أو بحجم بالكيلوبايت، وكل جزء معنون باسمه وعدد أسطره في نتيجة واحدة قابلة للتحميل.","split text file parts lines size chunk تقسيم ملف نصي اجزاء اسطر حجم"],
    ["json-to-excel-csv","files","JSON متداخل إلى CSV لإكسل","سطّح JSON المتداخل لأعمدة بنقاط (user.name) وحوّله CSV بـ BOM عشان Excel يفتحه والعربي يبان صح.","json to csv excel flatten nested convert تحويل جيسون جدول اكسل متداخل تسطيح عربي"],
    ["duplicate-lines-in-file","files","الأسطر المكررة في ملف","ارفع ملفًا نصيًا واعرف أسطره المكررة وكل سطر اتكرر كام مرة، مرتبة من الأكثر تكرارًا.","duplicate lines in file repeated find اسطر مكررة ملف تكرار كشف"],
    ["file-hash-checker","files","بصمة ملف SHA-256","احسب بصمة SHA-256 لأي ملف على جهازك، وقارنها اختياريًا ببصمة متوقعة للتأكد إن الملف سليم ومش متعدّل.","file hash sha256 checksum verify integrity بصمة ملف تحقق سلامة مقارنة"],
    ["subtitle-srt-shifter","files","إزاحة توقيت ترجمة SRT","قدّم أو أخّر كل توقيتات ملف ترجمة SRT بثوانٍ موجبة أو سالبة (بكسور كمان) عشان تظبطها مع الفيديو.","subtitle srt shift timing delay sync ترجمة ازاحة توقيت تقديم تاخير مزامنة"],
    ["vcf-contacts-parser","files","تحويل جهات اتصال vCard إلى جدول","حوّل ملف vCard (.vcf) لجدول CSV بالأسماء والهواتف والإيميلات والجهة — جاهز يفتح في Excel والعربي مظبوط.","vcf vcard contacts parser csv phone email جهات اتصال تحويل جدول هواتف ايميلات اسماء"],
    ["srt-to-plain-text","files","ترجمة SRT إلى نص صافي","حوّل ملف ترجمة SRT أو VTT لنص صافي من غير توقيتات وترقيم ووسوم تنسيق، مع خيار إبقاء وقت البداية ودمج الأسطر المكررة المتتالية.","srt vtt subtitles to text plain extract ترجمة نص صافي توقيتات استخراج"],
    ["csv-error-checker","files","فاحص أخطاء CSV","افحص ملف CSV قبل ما تستورده: أعمدة غير متسقة بين الصفوف، خانات فاضية لكل عمود، مفاتيح مكررة في أول عمود، عناوين مكررة وأسطر فاضية — تقرير واضح بأرقام الأسطر.","csv checker validator errors audit duplicate فاحص اخطاء جدول اعمدة مفاتيح مكررة خانات فاضية"],
    ["json-to-xml-converter","files","تحويل JSON إلى XML","حوّل JSON لـ XML منسّق بعنصر جذري تختاره: القوائم بتبقى عناصر مكررة، والمفاتيح غير الصالحة كأسماء XML بتتعدّل تلقائيًا مع تقرير بعددها.","json to xml converter convert تحويل جيسون اكس ام ال عناصر"],
    ["html-file-text-extractor","files","استخراج نص من ملف HTML","ارفع ملف HTML وخد نصه الصافي من غير وسوم وسكربتات وستايلات، مع عنوان الصفحة وعدد الروابط — مستخرج مبسّط، والمحتوى اللي بيتبني بـ JavaScript مش هيظهر.","html to text extractor strip tags استخراج نص ملف وسوم صفحة"],
    ["text-file-shrinker","files","تقليص ملف نصي بإزالة الفراغات","قلّص حجم ملف نصي بإزالة الفراغات الزائدة (مسافات آخر الأسطر، أسطر فاضية مكررة، نهايات CRLF) مع تقرير قبل/بعد ونسبة التوفير — ده مش ضغط ZIP، إزالة فراغات بس.","shrink text file whitespace minify reduce size تقليص ملف نصي فراغات حجم تصغير"],
    ["csv-splitter","files","تقسيم CSV لأجزاء","قسّم ملف CSV كبير لأجزاء بعدد صفوف تختاره، وصف العناوين بيتكرر في أول كل جزء عشان كل جزء يفتح لوحده في Excel — الناتج ملف واحد فيه الأجزاء معنونة (مش ZIP).","split csv parts chunks rows تقسيم جدول اجزاء صفوف اكسل"],
    ["csv-column-extractor","files","استخراج أعمدة من CSV","ارفع ملف CSV واستخرج أعمدة معينة بس بأسمائها أو أرقامها (بالترتيب اللي تكتبه) في ملف CSV جديد جاهز لـ Excel.","csv column extractor select columns pick استخراج اعمدة جدول اختيار اكسل"],
    ["csv-row-filter","files","فلترة صفوف CSV بشرط","ارفع ملف CSV وفلتر صفوفه بشرط على عمود واحد: يحتوي، يساوي، يبدأ بـ، أكبر/أصغر رقميًا، فاضي/مش فاضي — والناتج CSV بالعناوين.","csv row filter condition where search فلترة صفوف جدول شرط بحث تصفية"],
    ["json-keys-paths-extractor","files","مستخرج مفاتيح ومسارات JSON","ارفع ملف JSON وطلّع خريطة كاملة بمساراته ($.user.name) وأنواع قيمها، عشان تفهم بنية أي API أو ملف إعدادات بسرعة.","json keys paths extractor structure map مستخرج مفاتيح مسارات بنية جيسون خريطة"],
    ["srt-vtt-converter","files","محول ترجمة SRT وVTT","حوّل ملف ترجمة بين SRT وVTT في الاتجاهين (أو كشف تلقائي من الملف): توقيتات مظبوطة، ترقيم SRT، وترويسة WEBVTT.","srt vtt converter subtitles convert محول ترجمة تحويل توقيتات فيديو"],
    ["ini-json-converter","files","محول INI وJSON","حوّل ملف إعدادات INI لأقسام ومفاتيح في JSON والعكس، مع تقرير بالأقسام والمفاتيح والمكرر والمتجاهل.","ini json converter config settings محول اعدادات اقسام مفاتيح تحويل"],
    ["log-file-analyzer","files","محلّل ملفات السجل Log","ارفع ملف سجل وحلّله: عدد الأخطاء والتحذيرات والمعلومات، النطاق الزمني، أكثر الرسائل تكرارًا، وعيّنة من أسطر الأخطاء.","log file analyzer errors warnings parse محلل ملفات سجل اخطاء تحذيرات تكرار"],
    ["eml-headers-parser","files","قارئ ترويسات إيميل EML (مبسّط)","ارفع ملف إيميل .eml واقرأ ترويساته: من، إلى، الموضوع (حتى لو مشفر MIME)، التاريخ وعدد محطات الاستلام — من غير جسم الرسالة أو المرفقات.","eml headers parser email mime subject قارئ ترويسات ايميل موضوع مرسل ملف"],
    ["ics-events-parser","files","قارئ أحداث تقويم ICS","ارفع ملف تقويم .ics واعرض أحداثه مرتبة بالتاريخ: العنوان والبداية والنهاية والمكان والوصف، مع تنبيه للأحداث المتكررة.","ics calendar events parser ical قارئ احداث تقويم مواعيد اجتماعات"],
/*__INDEX_END__*/
  ];
  var INDEX = INDEX_RAW.map(function (r) {
    return { id: r[0], cat: r[1], name: r[2], desc: r[3], keywords: r[4] };
  });

  /* ================= browser UI ================= */
  function normalizeSearch(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  }
  /* Arabic colloquial search synonyms: searching بالعامية يوصل للأداة
     (e.g. مرتب -> راتب, تصغير -> ضغط, لينك -> رابط). Groups are
     bidirectional; every term is normalized the same way as the query. */
  var SYNONYM_GROUPS = [
    ['صورة','صور','صوره','فوتو'], ['فاتورة','فواتير'], ['راتب','مرتب','رواتب','مرتبات'],
    ['ضغط','تصغير','ضاغط','مضغوط'], ['حاسبة','حساب','احسب','حاسبه'],
    ['تحويل','محول','حول','تحويلات'], ['مولد','انشاء','صانع','توليد'],
    ['قالب','قوالب','نموذج','نماذج'], ['جدول','جداول'], ['دراسة','مذاكرة','تعليم','دراسه'],
    ['امتحان','اختبار','امتحانات'], ['صحة','صحي','صحه'], ['وزن','تخسيس','دايت','رجيم'],
    ['سعرات','كالوري','كالورى'], ['فلوس','مصاريف','ميزانية','مصروفات'],
    ['متجر','تسوق','بيع','محل'], ['فيديو','ريلز','يوتيوب','فيديوهات'],
    ['باسورد','password','سرية'], ['رابط','لينك','url','روابط'],
    ['ملف','ملفات'], ['نص','نصوص','كتابة','كتابه'], ['لون','الوان','ألوان'],
    ['خط','فونت','خطوط'], ['طفل','اطفال','أطفال','ابني','رضيع'],
    ['معلم','مدرس','استاذ','أستاذ'], ['طالب','طلاب','تلميذ','تلاميذ'],
    ['رمضان','صيام','فطار','سحور','إمساكية','امساكية'], ['قرآن','قران','حفظ','مصحف'],
    ['سيارة','عربية','عربيه','سيارات'], ['بيت','منزل','شقة','شقه'],
    ['سفر','رحلة','اجازة','إجازة','رحله'], ['شغل','عمل','وظيفة','وظيفه'],
    ['اجتماع','ميتينج','اجتماعات'], ['عميل','عملاء','زبون','زباين'],
    ['سعر','تسعير','اسعار','أسعار'], ['خصم','تخفيض','عرض','عروض'],
    ['ضريبة','ضرايب','ضرائب'], ['هاتف','موبايل','جوال','تليفون'],
    ['برمجة','كود','مطور','برمجه'], ['تصميم','ديزاين'], ['تسويق','اعلان','إعلان','اعلانات'],
    ['محتوى','بوست','منشور','محتوي'], ['صوت','اوديو','صوتيات'],
    ['ترجمة','ترجم','ترجمه'], ['وقت','زمن','موعد','مواعيد'],
    ['عمر','سن','أعمار'], ['اكل','طعام','وصفة','مطبخ','أكل'],
    ['نوم','ارق','أرق'], ['رياضة','تمرين','جيم','رياضه','تمارين'],
    ['ماء','مياه','شرب','ميه'], ['دواء','علاج','ادوية','أدوية'],
    ['مدرسة','مدرسه','مدارس'], ['جامعة','جامعه','كلية','كليه'],
    ['شهادة','شهاده','تقدير'], ['بطاقة','بطاقه','كارت'],
    ['هدية','هديه','هدايا'], ['عيد','اعياد','أعياد'],
    ['زكاة','زكاه','صدقة','صدقه','فطرة','فطره'],
    ['قائمة','قائمه','قوائم','لستة','لسته'], ['مصروف','مصاريف الجيب'],
    ['أدسنس','ادسنس','adsense','ارباح','أرباح'], ['قناة','قناه','قنوات']
  ];
  var SYNONYMS = {};
  SYNONYM_GROUPS.forEach(function (group) {
    var norm = group.map(normalizeSearch);
    norm.forEach(function (term) { SYNONYMS[term] = norm; });
  });
  function expandSearchWord(word) {
    var w = normalizeSearch(word);
    return SYNONYMS[w] ? SYNONYMS[w].slice() : [w];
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

    /* favorites + recently used (localStorage, on-device only) */
    var store = {
      get: function (k) { try { var v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } },
      set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
    };
    var favorites = store.get('aibox-tools-favorites');
    var recents = store.get('aibox-tools-recents');
    /* usage counter for «الأكثر استخدامًا عندك» — localStorage only,
       on-device, never sent anywhere. */
    var usage = (function () {
      try {
        var v = JSON.parse(localStorage.getItem('aibox-tools-usage') || '{}');
        return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
      } catch (e) { return {}; }
    })();
    function usageCount(id) { return Number(usage[id]) || 0; }
    function topUsedIds() {
      return Object.keys(usage).filter(function (id) { return usageCount(id) > 0; })
        .sort(function (a, b) { return usageCount(b) - usageCount(a); });
    }
    function isFav(id) { return favorites.indexOf(id) >= 0; }
    function toggleFav(id) {
      if (isFav(id)) favorites = favorites.filter(function (x) { return x !== id; });
      else favorites.unshift(id);
      store.set('aibox-tools-favorites', favorites);
      renderChips(); renderGrid();
    }
    function pushRecent(id) {
      recents = [id].concat(recents.filter(function (x) { return x !== id; })).slice(0, 12);
      store.set('aibox-tools-recents', recents);
      usage[id] = usageCount(id) + 1;
      try { localStorage.setItem('aibox-tools-usage', JSON.stringify(usage)); } catch (e) {}
      renderChips();
    }

    /* lazy category modules: tools-<cat>.js loads on first open/filter */
    var modulePromises = {};
    function loadCategory(cat) {
      var mods = (typeof self !== 'undefined' && self.AIBOX_TOOL_MODULES) || {};
      if (mods[cat]) return Promise.resolve(mods[cat]);
      if (modulePromises[cat]) return modulePromises[cat];
      modulePromises[cat] = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = 'tools-' + cat + '.js';
        s.onload = function () {
          var m = (self.AIBOX_TOOL_MODULES || {})[cat];
          if (m) resolve(m); else reject(new Error('module missing'));
        };
        s.onerror = function () { delete modulePromises[cat]; reject(new Error('module load failed')); };
        document.head.appendChild(s);
      });
      return modulePromises[cat];
    }

    /* single source for every counter on the page */
    section.ownerDocument.querySelectorAll('[data-tools-total]').forEach(function (n) {
      n.textContent = String(INDEX.length);
    });

    /* category chips with counts (+ favorites/recents when non-empty) */
    function renderChips() {
      chipsWrap.replaceChildren();
      var cats = CATEGORIES.slice();
      if (favorites.length) cats.push({ id: 'fav', name: 'المفضلة ★' });
      if (recents.length) cats.push({ id: 'recent', name: 'استخدمتها مؤخرًا' });
      if (topUsedIds().length) cats.push({ id: 'top', name: 'الأكثر استخدامًا عندك' });
      cats.forEach(function (cat) {
        var n = cat.id === 'all' ? INDEX.length
          : cat.id === 'fav' ? favorites.length
          : cat.id === 'recent' ? recents.length
          : cat.id === 'top' ? topUsedIds().length
          : INDEX.filter(function (t) { return t.cat === cat.id; }).length;
        var chip = el('button', 'tools-chip' + (state.cat === cat.id ? ' active' : ''));
        chip.type = 'button';
        chip.dataset.cat = cat.id;
        chip.appendChild(document.createTextNode(cat.name + ' '));
        chip.appendChild(el('span', 'n', '(' + n + ')'));
        chip.addEventListener('click', function () {
          state.cat = cat.id;
          /* shareable category link: #tools?cat=<id> (real categories only) */
          if (CATEGORIES.some(function (c) { return c.id === cat.id; })) {
            history.replaceState(null, '', location.pathname + location.search +
              (cat.id === 'all' ? '#tools' : '#tools?cat=' + cat.id));
          }
          if (CATEGORIES.some(function (c) { return c.id === cat.id; }) && cat.id !== 'all') {
            loadCategory(cat.id).catch(function () {}); /* warm the module on filter */
          }
          renderChips();
          renderGrid();
        });
        chipsWrap.appendChild(chip);
      });
      if (topUsedIds().length) {
        var resetBtn = el('button', 'tools-chip tools-reset-usage', 'صفّر عدّاد الاستخدام');
        resetBtn.type = 'button';
        resetBtn.setAttribute('aria-label', 'تصفير عدّاد الأكثر استخدامًا على هذا الجهاز');
        resetBtn.addEventListener('click', function () {
          usage = {};
          try { localStorage.removeItem('aibox-tools-usage'); } catch (e) {}
          if (state.cat === 'top') state.cat = 'all';
          renderChips(); renderGrid();
        });
        chipsWrap.appendChild(resetBtn);
      }
    }
    renderChips();
    function matches(tool) {
      if (state.cat === 'fav' && !isFav(tool.id)) return false;
      if (state.cat === 'recent' && recents.indexOf(tool.id) < 0) return false;
      if (state.cat === 'top' && usageCount(tool.id) <= 0) return false;
      if (state.cat !== 'all' && state.cat !== 'fav' && state.cat !== 'recent' && state.cat !== 'top' && tool.cat !== state.cat) return false;
      if (!state.query) return true;
      var hay = normalizeSearch(tool.name + ' ' + tool.desc + ' ' + tool.keywords + ' ' + CAT_NAME[tool.cat]);
      var hayTokens = hay.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      return normalizeSearch(state.query).split(/\s+/).filter(Boolean).every(function (w) {
        var syns = expandSearchWord(w);
        if (syns.length > 1) {
          /* synonym words match whole tokens only, so مرتب does not
             drag in مرتبة/مرتبط, while راتب/مرتب keywords still hit */
          return syns.some(function (syn) { return hayTokens.indexOf(syn) >= 0; });
        }
        return hay.indexOf(w) >= 0;
      });
    }
    function renderGrid() {
      grid.replaceChildren();
      var visible = INDEX.filter(matches);
      if (state.cat === 'recent') {
        visible.sort(function (a, b) { return recents.indexOf(a.id) - recents.indexOf(b.id); });
      }
      if (state.cat === 'top') {
        visible.sort(function (a, b) { return usageCount(b.id) - usageCount(a.id); });
      }
      visible.forEach(function (tool) {
        var card = el('div', 'tool-card');
        card.dataset.toolId = tool.id;
        var main = el('button', 'tool-card-main');
        main.type = 'button';
        main.setAttribute('aria-label', 'افتح أداة ' + tool.name);
        var iconWrap = el('span', 'ticon');
        iconWrap.innerHTML = icon(tool.cat); /* static trusted SVG */
        main.appendChild(iconWrap);
        main.appendChild(el('h3', null, tool.name));
        main.appendChild(el('p', null, tool.desc));
        main.appendChild(el('span', 'tcat', CAT_NAME[tool.cat] + ' · مجانية · محلية'));
        main.appendChild(el('span', 'topen', 'افتح الأداة ←'));
        main.addEventListener('click', function () { openTool(tool); });
        card.appendChild(main);
        var star = el('button', 'tool-star' + (isFav(tool.id) ? ' active' : ''), isFav(tool.id) ? '★' : '☆');
        star.type = 'button';
        star.setAttribute('aria-label', (isFav(tool.id) ? 'شيل من المفضلة: ' : 'ضيف للمفضلة: ') + tool.name);
        star.setAttribute('aria-pressed', isFav(tool.id) ? 'true' : 'false');
        star.addEventListener('click', function () { toggleFav(tool.id); });
        card.appendChild(star);
        grid.appendChild(card);
      });
      if (countEl) {
        countEl.replaceChildren();
        countEl.appendChild(document.createTextNode('ظاهر دلوقتي: '));
        countEl.appendChild(el('b', null, String(visible.length)));
        countEl.appendChild(document.createTextNode(' من ' + INDEX.length + ' أداة'));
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

    /* copy shareable link for the current category/section */
    var copySectionBtn = section.querySelector('[data-tools-copy-section]');
    if (copySectionBtn) {
      copySectionBtn.addEventListener('click', function () {
        var isRealCat = CATEGORIES.some(function (c) { return c.id === state.cat; }) && state.cat !== 'all';
        var link = location.origin + location.pathname + (isRealCat ? '#tools?cat=' + state.cat : '#tools');
        var original = copySectionBtn.textContent;
        function done(ok) {
          copySectionBtn.textContent = ok ? 'اتنسخ الرابط ✓' : link;
          setTimeout(function () { copySectionBtn.textContent = original; }, 2200);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).then(function () { done(true); }, function () { done(false); });
        } else done(false);
      });
    }

    /* ---------- workspace ---------- */
    var current = null; /* {tool, values(), result} */
    var cleanups = [];
    function runCleanups() {
      cleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
      cleanups = [];
    }
    function closeWorkspace() {
      runCleanups();
      workspace.hidden = true;
      workspace.replaceChildren();
      state.openId = null;
      current = null;
      if (/^#tools\//.test(location.hash)) {
        var keepCat = CATEGORIES.some(function (c) { return c.id === state.cat; }) && state.cat !== 'all';
        history.replaceState(null, '', location.pathname + location.search +
          (keepCat ? '#tools?cat=' + state.cat : '#tools'));
      }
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
        if (field.multiple) input.multiple = true;
        fileBox.appendChild(input);
        fileBox.appendChild(el('span', null, field.fileNote || 'الملف بيتعالج على جهازك بس — مش بيترفع لأي مكان.'));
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

    function openTool(meta) {
      loadCategory(meta.cat).then(function (mod) {
        var tool = mod.TOOLS.filter(function (t) { return t.id === meta.id; })[0];
        if (tool) openWorkspace(tool);
      }).catch(function () {
        workspace.hidden = false;
        workspace.replaceChildren(el('p', 'tools-error', 'تعذّر تحميل الأداة — تأكد من اتصالك وجرّب تاني.'));
      });
    }
    function openWorkspace(tool) {
      runCleanups();
      state.openId = tool.id;
      pushRecent(tool.id);
      history.replaceState(null, '', location.pathname + location.search + '#tools/' + tool.id);
      workspace.replaceChildren();
      workspace.hidden = false;

      var head = el('div', 'tools-ws-head');
      var headText = el('div');
      headText.appendChild(el('h3', null, tool.name));
      headText.appendChild(el('p', null, tool.desc));
      var headActions = el('div', 'tools-ws-actions');
      var favBtn = el('button', 'tools-fav-btn' + (isFav(tool.id) ? ' active' : ''),
        isFav(tool.id) ? '★ في المفضلة' : '☆ ضيف للمفضلة');
      favBtn.type = 'button';
      favBtn.addEventListener('click', function () {
        toggleFav(tool.id);
        favBtn.textContent = isFav(tool.id) ? '★ في المفضلة' : '☆ ضيف للمفضلة';
        favBtn.classList.toggle('active', isFav(tool.id));
      });
      var linkBtn = el('button', 'tools-fav-btn', 'انسخ رابط الأداة');
      linkBtn.type = 'button';
      linkBtn.addEventListener('click', function () {
        var url = location.origin + location.pathname + '#tools/' + tool.id;
        copyText(url).then(function () { flashCopied('اتنسخ رابط الأداة'); })
          .catch(function () { showError('تعذّر النسخ التلقائي — الرابط: ' + url); });
      });
      var closeBtn = el('button', 'tools-close', '✕');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', 'إغلاق الأداة');
      closeBtn.addEventListener('click', closeWorkspace);
      headActions.appendChild(favBtn);
      headActions.appendChild(linkBtn);
      headActions.appendChild(closeBtn);
      head.appendChild(headText);
      head.appendChild(headActions);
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
            : field.type === 'file' ? (field.multiple
                ? Array.prototype.slice.call(input.files || [])
                : (input.files && input.files[0]) || null)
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
      var ctx = {
        tool: tool, values: values, inputs: inputs, el: el,
        previewEl: preview, outputEl: output,
        showError: showError, clearError: clearError, flashCopied: flashCopied,
        renderPreview: renderPreview, downloadBlob: downloadBlob,
        loadImageFile: loadImageFile, canvasToResult: canvasToResult,
        drawToCanvas: drawToCanvas, fmtBytes: fmtBytes, imageState: imageState,
        onCleanup: function (fn) { cleanups.push(fn); },
        setResult: function (r) {
          result = {
            text: r.text || '',
            filename: r.filename || tool.id + '.txt',
            mime: r.mime || 'text/plain',
            blob: r.blob || null
          };
          output.textContent = result.text.length > 20000
            ? result.text.slice(0, 20000) + '\n… (المعاينة مختصرة — النسخ والتحميل كاملين)'
            : result.text;
          if (r.preview) renderPreview(r.preview);
          if (r.note) flashCopied(r.note);
        }
      };
      async function update() {
        var token = ++updateToken;
        var v = values();
        if (tool.customRun) {
          try { clearError(); await tool.customRun(ctx, v); }
          catch (e) { if (token === updateToken) showError(e.message); }
          return;
        }
        if (tool.custom) { runCustom(v); return; }
        try {
          var r = (await tool.run(v)) || {};
          if (token !== updateToken) return;
          clearError();
          result = {
            text: r.text || '',
            filename: r.filename || tool.id + '.txt',
            mime: r.mime || 'text/plain',
            blob: r.blob || null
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

    /* deep links: #tools/<id> opens the tool directly; #tools stays the section */
    function openFromHash() {
      var hash = location.hash || '';
      var m = /^#tools\/(.+)$/.exec(hash);
      if (m) {
        var meta = INDEX.filter(function (t) { return t.id === decodeURIComponent(m[1]); })[0];
        if (!meta) return false;
        if (state.openId !== meta.id) openTool(meta);
        return true;
      }
      var cm = /^#tools\?cat=([a-z]+)$/.exec(hash);
      if (cm && CATEGORIES.some(function (c) { return c.id === cm[1]; })) {
        state.cat = cm[1];
        if (cm[1] !== 'all') loadCategory(cm[1]).catch(function () {});
        renderChips(); renderGrid();
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      }
      return false;
    }
    window.addEventListener('hashchange', function () {
      if (!openFromHash() && location.hash === '#tools' && state.openId) closeWorkspace();
    });
    openFromHash();
  }


  return { INDEX: INDEX, CATEGORIES: CATEGORIES, CAT_NAME: CAT_NAME, helpers: HELPERS, mount: mount,
    normalizeSearch: normalizeSearch, expandSearchWord: expandSearchWord, SYNONYM_GROUPS: SYNONYM_GROUPS };
});
