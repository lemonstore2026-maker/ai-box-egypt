/* AI BOX tools — category module: biz. Lazy-loaded by tools.js core on first use.
   Classic script; registers into AIBOX_TOOL_MODULES. No network, no AI, no signup.
   User input is only ever written with textContent — never innerHTML. */
(function (root, factory) {
  var api = factory(root && root.AIBOX_HELPERS);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.AIBOX_TOOL_MODULES = root.AIBOX_TOOL_MODULES || {};
    root.AIBOX_TOOL_MODULES['biz'] = api;
  }
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var err = H.err, needText = H.needText, num = H.num, fmt = H.fmt, graphemes = H.graphemes;
  var F = H.F, SEL = H.SEL, OPT = H.OPT;
  var slugify = H.slugify, htmlEntitiesEncode = H.htmlEntitiesEncode, htmlEntitiesDecode = H.htmlEntitiesDecode;
  var parseCsv = H.parseCsv, csvCell = H.csvCell, jsonParseFriendly = H.jsonParseFriendly;
  var secureRandomInt = H.secureRandomInt, capText = H.capText;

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
  /* ---- business / social (tools200) ---- */
  function bizParsePricedItems(itemsText, label) {
    var raw = String(itemsText == null ? '' : itemsText);
    if (!raw.trim()) err('اكتب ' + label + ' الأول — كل بند في سطر: الاسم, الكمية, السعر.');
    if (raw.length > 10000) err(label + ' طويلة زيادة — الحد الأقصى 10,000 حرف.');
    var lines = raw.split('\n');
    if (lines.length > 100) err('عدد أسطر البنود كبير زيادة — الحد الأقصى 100 سطر.');
    var items = [], errors = [], subtotal = 0;
    lines.forEach(function (line, idx) {
      if (!line.trim()) return;
      var lineNo = idx + 1;
      var parts = line.split(/[,،]/);
      if (parts.length !== 3) { errors.push('السطر ' + lineNo + ': الصيغة لازم تكون «الاسم, الكمية, السعر» بالظبط.'); return; }
      var name = parts[0].trim();
      if (!name || name.length > 200) { errors.push('السطر ' + lineNo + ': اسم البند فاضي أو أطول من 200 حرف.'); return; }
      var qty, price;
      try { qty = bizNum(parts[1], 'الكمية'); price = bizNum(parts[2], 'السعر'); }
      catch (e) { errors.push('السطر ' + lineNo + ': الكمية والسعر لازم يكونوا أرقام، مثال: تصميم شعار, 1, 1500'); return; }
      if (qty <= 0 || qty > 1000000) { errors.push('السطر ' + lineNo + ': الكمية لازم تكون أكبر من صفر ولحد 1,000,000.'); return; }
      if (price < 0 || price > 1000000000000) { errors.push('السطر ' + lineNo + ': السعر لازم يكون صفر أو أكتر.'); return; }
      subtotal += qty * price;
      items.push({ name: name, qty: qty, price: price, total: qty * price });
    });
    if (errors.length) err(errors.slice(0, 10).join('\n'));
    if (!items.length) err('اكتب بند واحد على الأقل: الاسم, الكمية, السعر.');
    return { items: items, subtotal: subtotal };
  }

  function quotationGenerate(seller, client, itemsText, validityDays, terms, currency) {
    var from = bizCapText(seller, 200, 'اسم مقدم العرض', true);
    var to = bizCapText(client, 200, 'اسم العميل', true);
    var parsed = bizParsePricedItems(itemsText, 'بنود عرض السعر');
    var validity = Math.round(bizRange(bizOptNum(validityDays, 'مدة صلاحية العرض', 14), 1, 365,
      'مدة صلاحية العرض لازم تكون من يوم واحد لـ365 يوم.'));
    var conditions = bizCapText(terms, 2000, 'الشروط', false);
    var cur = bizCapText(currency, 20, 'العملة', false) || 'جنيه';
    var out = ['عرض سعر', '========================', 'من: ' + from, 'إلى: ' + to,
      'صلاحية العرض: ' + validity + ' يوم من تاريخ إرساله', '------------------------'];
    parsed.items.forEach(function (it, i) {
      out.push((i + 1) + '. ' + it.name + ' — الكمية: ' + fmt(it.qty) + ' × السعر: ' + fmt(it.price) + ' ' + cur + ' = ' + fmt(it.total) + ' ' + cur);
    });
    out.push('------------------------');
    out.push('الإجمالي المعروض: ' + fmt(parsed.subtotal) + ' ' + cur);
    out.push('الشروط: ' + (conditions || 'يُتفق على موعد التنفيذ وطريقة الدفع قبل بدء الشغل.'));
    out.push('ملحوظة: ده عرض سعر لاعتماد العميل قبل التنفيذ، ومش فاتورة ولا مطالبة بدفع.');
    return { text: out.join('\n'), items: parsed.items, total: parsed.subtotal, validityDays: validity, currency: cur };
  }

  function receiptGenerate(receivedFrom, receivedBy, amount, reason, dateText, currency, amountWords) {
    var from = bizCapText(receivedFrom, 200, 'اسم اللي دفع', true);
    var by = bizCapText(receivedBy, 200, 'اسم اللي استلم', true);
    var amt = bizRange(bizNum(amount, 'المبلغ'), 0.01, 1000000000000, 'المبلغ لازم يكون أكبر من صفر.');
    var why = bizCapText(reason, 500, 'سبب الاستلام', true);
    var cur = bizCapText(currency, 20, 'العملة', false) || 'جنيه';
    var words = bizCapText(amountWords, 300, 'المبلغ بالحروف (التفقيط)', false);
    var dateLabel = 'غير مكتوب — اكتبه قبل التوقيع';
    if (String(dateText == null ? '' : dateText).trim()) {
      bizParseDate(dateText, 'تاريخ الإيصال');
      dateLabel = String(dateText).trim();
    }
    var out = ['إيصال استلام مبلغ', '========================',
      'استلمت أنا: ' + by,
      'من: ' + from,
      'مبلغ وقدره: ' + fmt(amt) + ' ' + cur];
    if (words) out.push('فقط وقدره: ' + words);
    out.push('وذلك مقابل: ' + why);
    out.push('التاريخ: ' + dateLabel);
    out.push('------------------------');
    out.push('توقيع المستلم: ____________________');
    return { text: out.join('\n'), amount: amt, currency: cur, hasAmountWords: !!words };
  }

  function freelancePricing(monthlyTarget, billableHours, projectHours, expenses, marginPercent, taxPercent) {
    var target = bizRange(bizNum(monthlyTarget, 'الدخل الشهري المستهدف'), 0.01, 1000000000000, 'الدخل الشهري المستهدف لازم يكون أكبر من صفر.');
    var billable = bizRange(bizNum(billableHours, 'ساعات الشغل القابلة للفوترة في الشهر'), 1, 744, 'ساعات الفوترة الشهرية لازم تكون بين ساعة و744 ساعة.');
    var hours = bizRange(bizNum(projectHours, 'ساعات المشروع'), 0.25, 10000, 'ساعات المشروع لازم تكون أكبر من صفر ولحد 10,000 ساعة.');
    var exp = bizRange(bizOptNum(expenses, 'المصاريف', 0), 0, 1000000000000, 'المصاريف لازم تكون صفر أو أكتر.');
    var margin = bizRange(bizOptNum(marginPercent, 'هامش الربح', 0), 0, 500, 'هامش الربح لازم يكون بين 0 و500%.');
    var tax = bizRange(bizOptNum(taxPercent, 'نسبة الضريبة', 0), 0, 100, 'نسبة الضريبة لازم تكون بين 0 و100%.');
    var baseHourly = target / billable;
    var labor = baseHourly * hours;
    var subtotal = labor + exp;
    var marginAmount = subtotal * margin / 100;
    var beforeTax = subtotal + marginAmount;
    var taxAmount = beforeTax * tax / 100;
    var total = beforeTax + taxAmount;
    return {
      baseHourly: baseHourly, labor: labor, expenses: exp, subtotal: subtotal,
      marginPercent: margin, marginAmount: marginAmount, beforeTax: beforeTax,
      taxPercent: tax, taxAmount: taxAmount, total: total,
      effectiveHourly: total / hours, projectHours: hours
    };
  }

  function platformCommissionCalc(salePrice, commissionPercent, fixedFee, targetNet) {
    var price = bizRange(bizNum(salePrice, 'سعر البيع'), 0.01, 1000000000000, 'سعر البيع لازم يكون أكبر من صفر.');
    var pct = bizRange(bizNum(commissionPercent, 'نسبة عمولة المنصة'), 0, 99.99, 'نسبة العمولة لازم تكون بين 0 وأقل من 100%.');
    var fixed = bizRange(bizOptNum(fixedFee, 'الرسم الثابت', 0), 0, 1000000000000, 'الرسم الثابت لازم يكون صفر أو أكتر.');
    var target = bizRange(bizOptNum(targetNet, 'الصافي المستهدف', 0), 0, 1000000000000, 'الصافي المستهدف لازم يكون صفر أو أكتر.');
    var commission = price * pct / 100;
    var net = price - commission - fixed;
    var requiredPrice = target > 0 ? (target + fixed) / (1 - pct / 100) : null;
    return {
      price: price, commissionPercent: pct, commission: commission, fixedFee: fixed,
      totalFees: commission + fixed, net: net, targetNet: target, requiredPrice: requiredPrice
    };
  }
  var CLIENT_REPLY_TEMPLATES = {
    'delay-apology': function (name, project, detail) {
      return 'أهلًا ' + name + '،\n\nبعتذر عن التأخير في تسليم «' + project + '». التأخير من عندي وأنا مسؤول عنه، وشغال عليه دلوقتي بأولوية.' +
        (detail ? '\nالموعد الجديد المتوقع: ' + detail + '.' : '') +
        '\nهبعتلك تحديث أول ما يجهز، ولو التأخير ده مسببلك مشكلة قولي ونلاقي حل مع بعض.\n\nشكرًا لصبرك.';
    },
    'payment-followup': function (name, project, detail) {
      return 'أهلًا ' + name + '،\n\nتذكير ودي بخصوص مستحقات «' + project + '»' +
        (detail ? ' (' + detail + ')' : '') +
        '.\nلو الدفع تم بالفعل تجاهل الرسالة دي، ولو محتاج الفاتورة أو بيانات التحويل تاني أبعتها لك على طول.\n\nشكرًا ليك.';
    },
    'thank-you': function (name, project, detail) {
      return 'أهلًا ' + name + '،\n\nشكرًا جدًا لثقتك في شغل «' + project + '»' +
        (detail ? ' — ' + detail : '') +
        '.\nسعيد إننا اشتغلنا مع بعض، ولو احتجت أي تعديل أو شغل جديد أنا موجود.\n\nيومك سعيد.';
    },
    'polite-decline': function (name, project, detail) {
      return 'أهلًا ' + name + '،\n\nشكرًا إنك فكرت فيّا بخصوص «' + project + '». للأسف مش هقدر آخد المشروع ده دلوقتي' +
        (detail ? ' (' + detail + ')' : '') +
        '، ومش عايز أوعدك بحاجة مش هقدر أنفذها بالجودة اللي تستحقها.\nلو حابب، أقدر أرشحلك حد مناسب، أو نرجع نتكلم لما الظروف تتغير.\n\nكل التوفيق ليك.';
    }
  };
  function clientReplyTemplate(kind, clientName, project, detail) {
    var build = CLIENT_REPLY_TEMPLATES[kind];
    if (!build) err('اختر نوع الرد الأول: اعتذار تأخير، متابعة دفع، شكر، أو رفض بأدب.');
    var name = bizCapText(clientName, 100, 'اسم العميل', false) || 'حضرتك';
    var proj = bizCapText(project, 200, 'اسم المشروع', false) || 'المشروع';
    var extra = bizCapText(detail, 300, 'التفصيلة الإضافية', false);
    return { text: build(name, proj, extra), kind: kind };
  }

  function compoundDiscountCalc(price, discountsText) {
    var start = bizRange(bizNum(price, 'السعر قبل الخصم'), 0.01, 1000000000000, 'السعر لازم يكون أكبر من صفر.');
    var raw = String(discountsText == null ? '' : discountsText).trim();
    if (!raw) err('اكتب نسب الخصم المتتالية مفصولة بفواصل، مثال: 20,10');
    if (raw.length > 200) err('قائمة الخصومات طويلة زيادة — الحد الأقصى 200 حرف.');
    var parts = raw.split(/[,،\s]+/).filter(Boolean);
    if (!parts.length || parts.length > 10) err('اكتب من خصم واحد لـ10 خصومات متتالية، مثال: 20,10');
    var steps = [], current = start;
    parts.forEach(function (part, i) {
      var pct;
      try { pct = bizNum(part.replace('%', ''), 'نسبة الخصم'); }
      catch (e) { err('الخصم رقم ' + (i + 1) + ' مش رقم صحيح — اكتبه كنسبة بس، مثال: 20,10'); }
      if (pct < 0 || pct >= 100) err('كل خصم لازم يكون بين 0 وأقل من 100% — راجع الخصم رقم ' + (i + 1) + '.');
      var saved = current * pct / 100;
      current -= saved;
      steps.push({ percent: pct, saved: saved, priceAfter: current });
    });
    return {
      original: start, final: current, saved: start - current,
      effectivePercent: (start - current) / start * 100, steps: steps
    };
  }

  function psychologicalPricing(targetPrice) {
    var target = bizRange(bizNum(targetPrice, 'السعر المستهدف'), 0.01, 1000000000000, 'السعر المستهدف لازم يكون أكبر من صفر.');
    var patterns = [
      { modulus: 100, ending: 99, label: 'خاتمة 99' },
      { modulus: 100, ending: 95, label: 'خاتمة 95' },
      { modulus: 10, ending: 9, label: 'خاتمة 9' },
      { modulus: 100, ending: 90, label: 'خاتمة 90' }
    ];
    if (target >= 1000) patterns.push({ modulus: 1000, ending: 900, label: 'خاتمة 900' });
    if (target < 100) patterns.push({ modulus: 1, ending: 0.99, label: 'خاتمة .99' });
    var seen = {}, candidates = [];
    patterns.forEach(function (p) {
      var base = Math.floor(target / p.modulus) * p.modulus;
      [base + p.ending - p.modulus, base + p.ending, base + p.ending + p.modulus].forEach(function (price) {
        price = Math.round(price * 100) / 100;
        if (price <= 0 || seen[price]) return;
        seen[price] = true;
        candidates.push({
          price: price, label: p.label, diff: price - target,
          diffPercent: (price - target) / target * 100
        });
      });
    });
    candidates.sort(function (a, b) { return Math.abs(a.diff) - Math.abs(b.diff); });
    return { target: target, candidates: candidates.slice(0, 6) };
  }

  function cashflowForecast(startingBalance, monthlyIncome, monthlyExpenses, months, incomeGrowth, expenseGrowth) {
    var balance = bizRange(bizNum(startingBalance, 'الرصيد الابتدائي'), -1000000000000, 1000000000000, 'الرصيد الابتدائي رقم كبير زيادة.');
    var income = bizRange(bizNum(monthlyIncome, 'الدخل الشهري'), 0, 1000000000000, 'الدخل الشهري لازم يكون صفر أو أكتر.');
    var expenses = bizRange(bizNum(monthlyExpenses, 'المصروف الشهري'), 0, 1000000000000, 'المصروف الشهري لازم يكون صفر أو أكتر.');
    var count = Math.round(bizRange(bizNum(months, 'عدد الشهور'), 1, 60, 'عدد الشهور لازم يكون بين شهر و60 شهر.'));
    var incGrowth = bizRange(bizOptNum(incomeGrowth, 'نمو الدخل الشهري', 0), -50, 100, 'نمو الدخل الشهري لازم يكون بين -50 و100%.');
    var expGrowth = bizRange(bizOptNum(expenseGrowth, 'نمو المصروف الشهري', 0), -50, 100, 'نمو المصروف الشهري لازم يكون بين -50 و100%.');
    var rows = [], negativeMonths = [], minBalance = balance, totalNet = 0;
    for (var m = 1; m <= count; m++) {
      var net = income - expenses;
      balance += net;
      totalNet += net;
      if (balance < minBalance) minBalance = balance;
      if (balance < 0) negativeMonths.push(m);
      rows.push({ month: m, income: income, expenses: expenses, net: net, balance: balance });
      income *= (1 + incGrowth / 100);
      expenses *= (1 + expGrowth / 100);
    }
    return {
      rows: rows, endingBalance: balance, minBalance: minBalance, totalNet: totalNet,
      negativeMonths: negativeMonths, months: count
    };
  }

  function contractTemplateGenerate(provider, client, service, amount, currency, durationDays, paymentTerms) {
    var first = bizCapText(provider, 200, 'اسم مقدم الخدمة', true);
    var second = bizCapText(client, 200, 'اسم العميل', true);
    var scope = bizCapText(service, 2000, 'وصف الخدمة', true);
    var amt = bizRange(bizNum(amount, 'قيمة التعاقد'), 0.01, 1000000000000, 'قيمة التعاقد لازم تكون أكبر من صفر.');
    var cur = bizCapText(currency, 20, 'العملة', false) || 'جنيه';
    var days = Math.round(bizRange(bizOptNum(durationDays, 'مدة التنفيذ', 30), 1, 3650, 'مدة التنفيذ لازم تكون بين يوم و3,650 يوم.'));
    var payment = bizCapText(paymentTerms, 1000, 'شروط الدفع', false) || 'يُتفق على دفعات الدفع ومواعيدها كتابةً قبل بدء التنفيذ.';
    var out = [
      '⚠️ تنبيه مهم: ده قالب عقد استرشادي مبسط، مش استشارة قانونية. راجع محامي قبل التوقيع أو الاعتماد عليه، خصوصًا لو المبلغ كبير.',
      '========================',
      'عقد تقديم خدمة (قالب مبسط)',
      'الطرف الأول (مقدم الخدمة): ' + first,
      'الطرف الثاني (العميل): ' + second,
      '------------------------',
      '1) نطاق الخدمة: ' + scope,
      '2) قيمة التعاقد: ' + fmt(amt) + ' ' + cur + '.',
      '3) شروط الدفع: ' + payment,
      '4) مدة التنفيذ: ' + days + ' يوم من اعتماد العميل لبدء الشغل وتسليم كل المواد اللازمة.',
      '5) أي تعديل خارج نطاق الخدمة المكتوب فوق يُتفق عليه كتابةً قبل تنفيذه، وقد يغيّر القيمة أو المدة.',
      '6) يلتزم كل طرف بالحفاظ على سرية المعلومات اللي توصله من الطرف التاني بسبب الشغل ده.',
      '7) لو حصل خلاف، يبدأ الطرفان بالتفاوض الودي قبل أي خطوة تانية.',
      '------------------------',
      'توقيع الطرف الأول: ____________________    التاريخ: ____________',
      'توقيع الطرف الثاني: ____________________    التاريخ: ____________'
    ];
    return { text: out.join('\n'), amount: amt, currency: cur, durationDays: days };
  }
  function productMarginAnalyze(productsText) {
    var raw = String(productsText == null ? '' : productsText);
    if (!raw.trim()) err('اكتب المنتجات الأول — كل منتج في سطر: الاسم, التكلفة, سعر البيع.');
    if (raw.length > 10000) err('قائمة المنتجات طويلة زيادة — الحد الأقصى 10,000 حرف.');
    var lines = raw.split('\n');
    if (lines.length > 100) err('عدد أسطر المنتجات كبير زيادة — الحد الأقصى 100 سطر.');
    var products = [], errors = [];
    lines.forEach(function (line, idx) {
      if (!line.trim()) return;
      var lineNo = idx + 1;
      var parts = line.split(/[,،]/);
      if (parts.length !== 3) { errors.push('السطر ' + lineNo + ': الصيغة لازم تكون «الاسم, التكلفة, سعر البيع» بالظبط.'); return; }
      var name = parts[0].trim();
      if (!name || name.length > 200) { errors.push('السطر ' + lineNo + ': اسم المنتج فاضي أو أطول من 200 حرف.'); return; }
      var cost, price;
      try { cost = bizNum(parts[1], 'التكلفة'); price = bizNum(parts[2], 'سعر البيع'); }
      catch (e) { errors.push('السطر ' + lineNo + ': التكلفة وسعر البيع لازم يكونوا أرقام، مثال: كوب, 40, 100'); return; }
      if (cost < 0 || cost > 1000000000000) { errors.push('السطر ' + lineNo + ': التكلفة لازم تكون صفر أو أكتر.'); return; }
      if (price <= 0 || price > 1000000000000) { errors.push('السطر ' + lineNo + ': سعر البيع لازم يكون أكبر من صفر.'); return; }
      var profit = price - cost;
      products.push({
        name: name, cost: cost, price: price, profit: profit,
        marginPercent: profit / price * 100,
        markupPercent: cost === 0 ? null : profit / cost * 100
      });
    });
    if (errors.length) err(errors.slice(0, 10).join('\n'));
    if (!products.length) err('اكتب منتج واحد على الأقل: الاسم, التكلفة, سعر البيع.');
    products.sort(function (a, b) { return b.marginPercent - a.marginPercent; });
    var csvLines = ['المنتج,التكلفة,سعر البيع,الربح,هامش الربح %,الزيادة على التكلفة %'];
    products.forEach(function (p) {
      csvLines.push([csvCell(p.name), fmt(p.cost), fmt(p.price), fmt(p.profit),
        fmt(p.marginPercent), p.markupPercent == null ? '' : fmt(p.markupPercent)].join(','));
    });
    var avg = products.reduce(function (s, p) { return s + p.marginPercent; }, 0) / products.length;
    return {
      text: csvLines.join('\n'), products: products,
      best: products[0], worst: products[products.length - 1], averageMarginPercent: avg
    };
  }

  function reorderPointCalc(dailyUsage, leadTimeDays, safetyStock, currentStock) {
    var daily = bizRange(bizNum(dailyUsage, 'الاستهلاك اليومي'), 0.0001, 1000000000, 'الاستهلاك اليومي لازم يكون أكبر من صفر.');
    var lead = bizRange(bizNum(leadTimeDays, 'مهلة التوريد بالأيام'), 0, 365, 'مهلة التوريد لازم تكون بين 0 و365 يوم.');
    var safety = bizRange(bizOptNum(safetyStock, 'مخزون الأمان', 0), 0, 1000000000, 'مخزون الأمان لازم يكون صفر أو أكتر.');
    var hasCurrent = !(currentStock == null || String(currentStock).trim() === '');
    var current = hasCurrent ? bizRange(bizNum(currentStock, 'المخزون الحالي'), 0, 1000000000, 'المخزون الحالي لازم يكون صفر أو أكتر.') : null;
    var demandDuringLead = daily * lead;
    var reorderPoint = Math.ceil(demandDuringLead + safety);
    return {
      dailyUsage: daily, leadTimeDays: lead, safetyStock: safety,
      demandDuringLead: demandDuringLead, reorderPoint: reorderPoint,
      currentStock: current,
      daysOfStockLeft: current == null ? null : current / daily,
      shouldReorderNow: current == null ? null : current <= reorderPoint,
      shortfallVsReorderPoint: current == null ? null : Math.max(0, reorderPoint - current)
    };
  }

  function customerLtvCalc(avgOrderValue, ordersPerYear, years, grossMarginPercent, acquisitionCost) {
    var avg = bizRange(bizNum(avgOrderValue, 'متوسط قيمة الطلب'), 0.01, 1000000000000, 'متوسط قيمة الطلب لازم يكون أكبر من صفر.');
    var freq = bizRange(bizNum(ordersPerYear, 'عدد الطلبات في السنة'), 0.01, 10000, 'عدد الطلبات في السنة لازم يكون أكبر من صفر.');
    var yrs = bizRange(bizNum(years, 'مدة بقاء العميل بالسنين'), 0.01, 100, 'مدة بقاء العميل لازم تكون أكبر من صفر ولحد 100 سنة.');
    var hasMargin = !(grossMarginPercent == null || String(grossMarginPercent).trim() === '');
    var margin = hasMargin ? bizRange(bizNum(grossMarginPercent, 'هامش الربح الإجمالي'), 0, 100, 'هامش الربح الإجمالي لازم يكون بين 0 و100%.') : null;
    var hasCac = !(acquisitionCost == null || String(acquisitionCost).trim() === '');
    var cac = hasCac ? bizRange(bizNum(acquisitionCost, 'تكلفة الاستحواذ على العميل'), 0, 1000000000000, 'تكلفة الاستحواذ لازم تكون صفر أو أكتر.') : null;
    var revenueLtv = avg * freq * yrs;
    var profitLtv = margin == null ? null : revenueLtv * margin / 100;
    var basis = profitLtv == null ? revenueLtv : profitLtv;
    return {
      revenueLtv: revenueLtv, profitLtv: profitLtv, grossMarginPercent: margin,
      acquisitionCost: cac, years: yrs, totalOrders: freq * yrs,
      cacPercentOfLtv: cac == null || basis === 0 ? null : cac / basis * 100,
      ltvToCacRatio: cac == null || cac === 0 ? null : basis / cac,
      basisIsProfit: profitLtv != null
    };
  }

  function conversionFunnelCalc(stagesText) {
    var raw = String(stagesText == null ? '' : stagesText);
    if (!raw.trim()) err('اكتب مراحل القمع الأول — كل مرحلة في سطر: الاسم, العدد.');
    if (raw.length > 5000) err('مراحل القمع طويلة زيادة — الحد الأقصى 5,000 حرف.');
    var lines = raw.split('\n');
    if (lines.length > 20) err('عدد المراحل كبير زيادة — الحد الأقصى 20 مرحلة.');
    var stages = [], errors = [];
    lines.forEach(function (line, idx) {
      if (!line.trim()) return;
      var lineNo = idx + 1;
      var parts = line.split(/[,،]/);
      if (parts.length !== 2) { errors.push('السطر ' + lineNo + ': الصيغة لازم تكون «الاسم, العدد» بالظبط.'); return; }
      var name = parts[0].trim();
      if (!name || name.length > 100) { errors.push('السطر ' + lineNo + ': اسم المرحلة فاضي أو أطول من 100 حرف.'); return; }
      var count;
      try { count = bizNum(parts[1], 'عدد المرحلة'); }
      catch (e) { errors.push('السطر ' + lineNo + ': العدد لازم يكون رقم، مثال: زوار, 1000'); return; }
      if (count < 0 || count > 1000000000000) { errors.push('السطر ' + lineNo + ': العدد لازم يكون صفر أو أكتر.'); return; }
      stages.push({ name: name, count: count });
    });
    if (errors.length) err(errors.slice(0, 10).join('\n'));
    if (stages.length < 2) err('اكتب مرحلتين على الأقل عشان يبقى فيه قمع تحويل.');
    if (stages[0].count <= 0) err('عدد أول مرحلة لازم يكون أكبر من صفر.');
    var weakest = null;
    stages.forEach(function (stage, i) {
      if (i === 0) {
        stage.conversionFromPrevious = null;
        stage.dropFromPrevious = 0;
      } else {
        var prev = stages[i - 1];
        if (stage.count > prev.count) {
          err('مرحلة «' + stage.name + '» عددها أكبر من المرحلة اللي قبلها «' + prev.name + '» — في القمع العدد بيقل أو يثبت، راجع الأرقام.');
        }
        stage.conversionFromPrevious = prev.count === 0 ? 0 : stage.count / prev.count * 100;
        stage.dropFromPrevious = prev.count - stage.count;
        if (!weakest || stage.conversionFromPrevious < weakest.conversionFromPrevious) {
          weakest = { name: stage.name, fromName: prev.name, conversionFromPrevious: stage.conversionFromPrevious };
        }
      }
      stage.percentOfStart = stage.count / stages[0].count * 100;
    });
    return {
      stages: stages, weakest: weakest,
      overallConversionPercent: stages[stages.length - 1].count / stages[0].count * 100
    };
  }

  function adBudgetPlan(budget, mode, cpc, cpm, ctrPercent, conversionRatePercent, customerValue, grossMarginPercent) {
    var spend = bizRange(bizNum(budget, 'ميزانية الإعلان'), 0.01, 1000000000000, 'ميزانية الإعلان لازم تكون أكبر من صفر.');
    if (mode !== 'cpc' && mode !== 'cpm') err('اختر طريقة الشراء: CPC (سعر النقرة) أو CPM (سعر الألف ظهور).');
    var convRate = bizRange(bizNum(conversionRatePercent, 'نسبة تحويل النقرة لعميل'), 0, 100, 'نسبة التحويل لازم تكون بين 0 و100%.');
    var value = bizRange(bizNum(customerValue, 'قيمة العميل'), 0.01, 1000000000000, 'قيمة العميل لازم تكون أكبر من صفر.');
    var hasMargin = !(grossMarginPercent == null || String(grossMarginPercent).trim() === '');
    var margin = hasMargin ? bizRange(bizNum(grossMarginPercent, 'هامش الربح الإجمالي'), 0.01, 100, 'هامش الربح الإجمالي لازم يكون أكبر من صفر ولحد 100%.') : null;
    var hasCtr = !(ctrPercent == null || String(ctrPercent).trim() === '');
    var ctr = hasCtr ? bizRange(bizNum(ctrPercent, 'نسبة النقر CTR'), 0, 100, 'نسبة النقر CTR لازم تكون بين 0 و100%.') : null;
    var impressions = null, clicks, unitCost;
    if (mode === 'cpc') {
      unitCost = bizRange(bizNum(cpc, 'سعر النقرة CPC'), 0.0001, 1000000000, 'سعر النقرة CPC لازم يكون أكبر من صفر.');
      clicks = spend / unitCost;
      if (ctr != null && ctr > 0) impressions = clicks / (ctr / 100);
    } else {
      unitCost = bizRange(bizNum(cpm, 'سعر الألف ظهور CPM'), 0.0001, 1000000000, 'سعر الألف ظهور CPM لازم يكون أكبر من صفر.');
      if (ctr == null || ctr <= 0) err('في وضع CPM لازم تكتب نسبة النقر CTR أكبر من صفر عشان نحسب النقرات.');
      impressions = spend / unitCost * 1000;
      clicks = impressions * ctr / 100;
    }
    var conversions = clicks * convRate / 100;
    var revenue = conversions * value;
    var grossProfit = margin == null ? null : revenue * margin / 100;
    return {
      budget: spend, mode: mode, unitCost: unitCost, ctrPercent: ctr,
      impressions: impressions, clicks: clicks, conversions: conversions,
      conversionRatePercent: convRate, customerValue: value, revenue: revenue,
      roas: revenue / spend,
      grossMarginPercent: margin, grossProfit: grossProfit,
      profitAfterAds: grossProfit == null ? null : grossProfit - spend,
      breakEvenRoas: margin == null ? 1 : 1 / (margin / 100),
      breakEvenIsRevenueOnly: margin == null,
      costPerCustomer: conversions > 0 ? spend / conversions : null,
      maxBreakEvenCpc: value * convRate / 100 * (margin == null ? 1 : margin / 100)
    };
  }
  /* ---- 300 batch: business calculators & templates ---- */
  function ecommerceProductPricing(cost, platformFeePercent, shippingCost, returnsPercent, targetMarginPercent) {
    var c = bizRange(bizNum(cost, 'تكلفة المنتج'), 0.01, 1000000000000, 'تكلفة المنتج لازم تكون أكبر من صفر.');
    var fee = bizRange(bizOptNum(platformFeePercent, 'رسوم المنصة', 0), 0, 99, 'رسوم المنصة لازم تكون بين 0 وأقل من 100%.');
    var ship = bizRange(bizOptNum(shippingCost, 'تكلفة الشحن'), 0, 1000000000000, 'تكلفة الشحن لازم تكون صفر أو أكتر.');
    var ret = bizRange(bizOptNum(returnsPercent, 'احتياطي المرتجعات', 0), 0, 99, 'احتياطي المرتجعات لازم يكون بين 0 وأقل من 100%.');
    var margin = bizRange(bizNum(targetMarginPercent, 'الهامش المستهدف'), 0, 99, 'الهامش المستهدف لازم يكون بين 0 وأقل من 100%.');
    var variable = fee + ret + margin;
    if (variable >= 100) err('مجموع رسوم المنصة (' + fmt(fee) + '%) واحتياطي المرتجعات (' + fmt(ret) + '%) والهامش المستهدف (' + fmt(margin) + '%) لازم يكون أقل من 100% من سعر البيع — قلّل واحدة منهم.');
    var fixed = c + ship;
    var price = fixed / (1 - variable / 100);
    return {
      cost: c, shippingCost: ship, fixedCosts: fixed,
      platformFeePercent: fee, platformFeeAmount: price * fee / 100,
      returnsPercent: ret, returnsReserveAmount: price * ret / 100,
      targetMarginPercent: margin, profit: price * margin / 100,
      price: price, markupPercent: (price - c) / c * 100
    };
  }

  function adsMetricsCalc(spend, impressions, clicks, conversions, revenue) {
    var s = bizRange(bizNum(spend, 'الإنفاق الإعلاني'), 0.01, 1000000000000, 'الإنفاق الإعلاني لازم يكون أكبر من صفر.');
    var imp = bizRange(bizNum(impressions, 'عدد مرات الظهور'), 0, 1000000000000, 'عدد مرات الظهور لازم يكون صفر أو أكتر.');
    var clk = bizRange(bizNum(clicks, 'عدد النقرات'), 0, 1000000000000, 'عدد النقرات لازم يكون صفر أو أكتر.');
    if (imp > 0 && clk > imp) err('النقرات (' + fmt(clk, 0) + ') أكبر من مرات الظهور (' + fmt(imp, 0) + ') — راجع الأرقام.');
    var hasConv = !(conversions == null || String(conversions).trim() === '');
    var conv = hasConv ? bizRange(bizNum(conversions, 'عدد التحويلات'), 0, 1000000000000, 'عدد التحويلات لازم يكون صفر أو أكتر.') : null;
    if (conv != null && clk > 0 && conv > clk) err('التحويلات (' + fmt(conv, 0) + ') أكبر من النقرات (' + fmt(clk, 0) + ') — راجع الأرقام.');
    var hasRev = !(revenue == null || String(revenue).trim() === '');
    var rev = hasRev ? bizRange(bizNum(revenue, 'الإيراد'), 0, 1000000000000, 'الإيراد لازم يكون صفر أو أكتر.') : null;
    return {
      spend: s, impressions: imp, clicks: clk, conversions: conv, revenue: rev,
      cpc: clk > 0 ? s / clk : null,
      cpm: imp > 0 ? s / imp * 1000 : null,
      ctrPercent: imp > 0 ? clk / imp * 100 : null,
      conversionRatePercent: conv != null && clk > 0 ? conv / clk * 100 : null,
      costPerConversion: conv != null && conv > 0 ? s / conv : null,
      roas: rev != null ? rev / s : null,
      revenuePerClick: rev != null && clk > 0 ? rev / clk : null
    };
  }

  var BIZ_MARKETING_WEEKS = [
    { title: 'التعريف والوصول', focus: 'عرّف الناس بالمشكلة اللي بتحلها وبمنتجك أو خدمتك، من غير بيع مباشر تقيل.',
      tasks: ['منشور تعريفي: انت مين وبتحل إيه ولمين', 'محتوى تعليمي قصير يجاوب سؤال شائع عند عملائك', 'إعلان أو منشور ممول صغير لاختبار رسالتين مختلفتين'] },
    { title: 'الثقة والدليل', focus: 'ابنِ ثقة: آراء عملاء، نتائج، وكواليس الشغل.',
      tasks: ['انشر رأي عميل أو قصة نتيجة حقيقية (بإذنه)', 'اعرض كواليس التصنيع أو تنفيذ الخدمة', 'جاوب الاعتراضات الشائعة في منشور أسئلة وأجوبة'] },
    { title: 'العرض والتحويل', focus: 'حوّل المهتمين لعملاء بعرض واضح وخطوة شراء سهلة.',
      tasks: ['أعلن عرض الشهر بموعد انتهاء واضح وصادق', 'ذكّر المهتمين اللي سألوا قبل كده برسالة مهذبة', 'بسّط خطوة الطلب: رابط أو رقم واحد واضح في كل منشور'] },
    { title: 'المراجعة والاحتفاظ', focus: 'راجع أرقام الشهر وحافظ على عملائك الحاليين.',
      tasks: ['راجع: أي قناة جابت مبيعات فعلية مش بس تفاعل؟', 'اشكر عملاء الشهر واطلب رأيهم وتقييمهم', 'خطط للشهر الجاي بناءً على أفضل محتوى وأفضل قناة'] }
  ];
  function monthlyMarketingPlanTemplate(business, goal, channelsText, monthlyBudget) {
    var biz = bizCapText(business, 200, 'اسم المشروع أو المنتج', true);
    var gl = bizCapText(goal, 300, 'هدف الشهر', false) || 'زيادة المبيعات والوصول لعملاء جدد';
    var raw = String(channelsText == null ? '' : channelsText);
    if (raw.length > 1000) err('قائمة القنوات طويلة زيادة — الحد الأقصى 1,000 حرف.');
    var channels = raw.split(/[,،\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!channels.length) err('اكتب قناة تسويق واحدة على الأقل، مثال: فيسبوك، إنستجرام، واتساب.');
    if (channels.length > 10) err('عدد القنوات كبير زيادة — الحد الأقصى 10 قنوات في الخطة.');
    channels.forEach(function (ch) { if (ch.length > 60) err('اسم القناة «' + ch.slice(0, 40) + '…» طويل زيادة — الحد الأقصى 60 حرف.'); });
    var hasBudget = !(monthlyBudget == null || String(monthlyBudget).trim() === '');
    var budget = hasBudget ? bizRange(bizNum(monthlyBudget, 'ميزانية التسويق الشهرية'), 0, 1000000000000, 'الميزانية لازم تكون صفر أو أكتر.') : null;
    var weeks = BIZ_MARKETING_WEEKS.map(function (w, i) {
      return {
        week: i + 1, title: w.title, focus: w.focus, tasks: w.tasks.slice(),
        channels: channels.slice(),
        weeklyBudget: budget == null ? null : budget / 4
      };
    });
    var lines = ['قالب خطة تسويق شهرية — ' + biz,
      'هدف الشهر: ' + gl,
      'القنوات: ' + channels.join('، ')];
    if (budget != null) lines.push('الميزانية الشهرية: ' + fmt(budget) + ' (حوالي ' + fmt(budget / 4) + ' كل أسبوع)');
    weeks.forEach(function (w) {
      lines.push('', 'الأسبوع ' + w.week + ': ' + w.title, w.focus);
      w.tasks.forEach(function (t) { lines.push('- [ ] ' + t); });
      lines.push('- [ ] انشر على: ' + w.channels.join('، ') + ' — ودوّن النتيجة آخر الأسبوع');
    });
    lines.push('', 'مؤشرات تتابعها كل أسبوع: الوصول، النقرات أو الرسائل، الطلبات، وتكلفة العميل الواحد.');
    return { business: biz, goal: gl, channels: channels, monthlyBudget: budget, weeks: weeks, text: lines.join('\n') };
  }

  var BIZ_NAME_BANKS = {
    general: { label: 'عام', roots: ['نور', 'أفق', 'ركن', 'دار', 'بيت', 'لمسة', 'خطوة', 'باب'] },
    commerce: { label: 'تجارة ومتجر', roots: ['سوق', 'متجر', 'رف', 'سلّة', 'طلب', 'وصل', 'باب السوق', 'رفوف'] },
    food: { label: 'أكل ومطاعم', roots: ['مذاق', 'لقمة', 'فرن', 'طاجن', 'سفرة', 'نَفَس', 'حلة', 'مطبخ'] },
    design: { label: 'تصميم وإبداع', roots: ['خط', 'لون', 'ظل', 'مساحة', 'حبر', 'نقطة', 'إطار', 'بصمة'] },
    tech: { label: 'تقنية وبرمجة', roots: ['كود', 'سحابة', 'منصة', 'نبض', 'مدار', 'شبكة', 'بيانات', 'زر'] },
    education: { label: 'تعليم وتدريب', roots: ['علم', 'درس', 'منهج', 'قلم', 'كتاب', 'نور المعرفة', 'سبورة', 'فصل'] },
    services: { label: 'خدمات', roots: ['إنجاز', 'ثقة', 'سرعة', 'حلول', 'سند', 'عون', 'أمانة', 'خدمة'] }
  };
  var BIZ_NAME_PREFIXES = ['', 'بيت ', 'دار ', 'ركن ', 'عالم ', 'لمسة '];
  var BIZ_NAME_SUFFIXES = ['', ' بلس', ' هَب', ' ستور', ' برو', ' لاين', ' وركس'];
  function arabicBusinessNameGenerate(field, keywordsText, count) {
    var bank = BIZ_NAME_BANKS[field];
    if (!bank) err('اختر مجال المشروع من القائمة.');
    var raw = String(keywordsText == null ? '' : keywordsText);
    if (raw.length > 500) err('الكلمات طويلة زيادة — الحد الأقصى 500 حرف.');
    var words = raw.split(/[,،\s]+/).map(function (w) { return w.trim(); }).filter(Boolean);
    words.forEach(function (w) { if (w.length > 30) err('الكلمة «' + w.slice(0, 30) + '…» طويلة زيادة — الحد الأقصى 30 حرف للكلمة.'); });
    if (words.length > 10) err('اكتب لحد 10 كلمات بس عشان التركيبات تفضل مركزة.');
    var n = (count == null || String(count).trim() === '') ? 24
      : Math.round(bizRange(bizNum(count, 'عدد الاقتراحات'), 4, 60, 'عدد الاقتراحات لازم يكون بين 4 و60.'));
    var cores = bank.roots.concat(words);
    var seen = {}, names = [];
    function push(name) {
      var clean = name.replace(/\s+/g, ' ').trim();
      if (!clean || seen[clean] || names.length >= n) return;
      seen[clean] = 1; names.push(clean);
    }
    /* deterministic combinatorial order: word-led, root-led, then prefixed/suffixed */
    words.forEach(function (w) { bank.roots.forEach(function (r) { push(w + ' ' + r); push(r + ' ' + w); }); });
    bank.roots.forEach(function (r) { push(r); });
    BIZ_NAME_PREFIXES.forEach(function (p) {
      if (!p) return;
      cores.forEach(function (c) { push(p + c); });
    });
    BIZ_NAME_SUFFIXES.forEach(function (s) {
      if (!s) return;
      cores.forEach(function (c) { push(c + s); });
    });
    if (!names.length) err('مفيش تركيبات طلعت — جرّب كلمات مختلفة.');
    return { field: field, fieldLabel: bank.label, keywords: words, names: names, count: names.length };
  }

  function competitorAnalysisTemplate(myBusiness, competitorsText, criteriaText) {
    var mine = bizCapText(myBusiness, 200, 'اسم مشروعك', true);
    var rawComp = String(competitorsText == null ? '' : competitorsText);
    if (rawComp.length > 2000) err('قائمة المنافسين طويلة زيادة — الحد الأقصى 2,000 حرف.');
    var competitors = rawComp.split(/[,،\n]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!competitors.length) err('اكتب منافس واحد على الأقل — كل منافس في سطر أو مفصول بفاصلة.');
    if (competitors.length > 8) err('عدد المنافسين كبير زيادة — الحد الأقصى 8 منافسين في الجدول.');
    competitors.forEach(function (c) { if (c.length > 80) err('اسم المنافس «' + c.slice(0, 40) + '…» طويل زيادة — الحد الأقصى 80 حرف.'); });
    var defaultCriteria = ['السعر', 'الجودة', 'سرعة التوصيل أو التنفيذ', 'خدمة العملاء', 'الحضور على السوشيال', 'نقطة القوة الأبرز', 'أضعف نقطة'];
    var rawCrit = String(criteriaText == null ? '' : criteriaText);
    if (rawCrit.length > 2000) err('قائمة معايير المقارنة طويلة زيادة — الحد الأقصى 2,000 حرف.');
    var criteria = rawCrit.trim()
      ? rawCrit.split(/[,،\n]+/).map(function (x) { return x.trim(); }).filter(Boolean)
      : defaultCriteria.slice();
    if (!criteria.length) err('اكتب معيار مقارنة واحد على الأقل أو سيب الخانة فاضية للمعايير الجاهزة.');
    if (criteria.length > 15) err('عدد المعايير كبير زيادة — الحد الأقصى 15 معيارًا.');
    criteria.forEach(function (c) { if (c.length > 80) err('المعيار «' + c.slice(0, 40) + '…» طويل زيادة — الحد الأقصى 80 حرف.'); });
    var columns = [mine].concat(competitors);
    function cell(s) { return String(s).replace(/\|/g, '¦'); }
    var lines = ['قالب تحليل منافسين — ' + mine, '',
      '| المعيار | ' + columns.map(cell).join(' | ') + ' |',
      '| --- | ' + columns.map(function () { return '---'; }).join(' | ') + ' |'];
    criteria.forEach(function (c) {
      lines.push('| ' + cell(c) + ' | ' + columns.map(function () { return '____'; }).join(' | ') + ' |');
    });
    lines.push('', 'أسئلة تساعدك تملا الجدول بصدق:',
      '- العميل بيختار المنافس ده ليه؟ وإيه اللي يخليه يسيبه؟',
      '- فين تقدر تتميز من غير ما تنافس على السعر بس؟',
      '- إيه الحاجة اللي المنافسين كلهم مقصرين فيها؟ دي فرصتك.');
    return { myBusiness: mine, competitors: competitors, criteria: criteria, columns: columns, text: lines.join('\n') };
  }

  function inventoryTurnoverCalc(costOfGoodsSold, beginningInventory, endingInventory) {
    var cogs = bizRange(bizNum(costOfGoodsSold, 'تكلفة البضاعة المباعة'), 0.01, 1000000000000, 'تكلفة البضاعة المباعة لازم تكون أكبر من صفر.');
    var begin = bizRange(bizNum(beginningInventory, 'مخزون أول الفترة'), 0, 1000000000000, 'مخزون أول الفترة لازم يكون صفر أو أكتر.');
    var hasEnd = !(endingInventory == null || String(endingInventory).trim() === '');
    var end = hasEnd ? bizRange(bizNum(endingInventory, 'مخزون آخر الفترة'), 0, 1000000000000, 'مخزون آخر الفترة لازم يكون صفر أو أكتر.') : begin;
    var avg = (begin + end) / 2;
    if (avg <= 0) err('متوسط المخزون صفر — اكتب قيمة مخزون أكبر من صفر عشان نحسب الدوران.');
    var turnover = cogs / avg;
    return {
      costOfGoodsSold: cogs, beginningInventory: begin, endingInventory: end,
      averageInventory: avg, turnover: turnover,
      daysInInventory: 365 / turnover, monthsInInventory: 12 / turnover
    };
  }

  function customerAcquisitionCostCalc(totalSpend, newCustomers, monthlyRevenuePerCustomer, grossMarginPercent) {
    var spend = bizRange(bizNum(totalSpend, 'إجمالي مصاريف التسويق والمبيعات'), 0, 1000000000000, 'المصاريف لازم تكون صفر أو أكتر.');
    var customers = bizRange(bizNum(newCustomers, 'عدد العملاء الجدد'), 0.01, 1000000000, 'عدد العملاء الجدد لازم يكون أكبر من صفر.');
    var cac = spend / customers;
    var hasRev = !(monthlyRevenuePerCustomer == null || String(monthlyRevenuePerCustomer).trim() === '');
    var rev = hasRev ? bizRange(bizNum(monthlyRevenuePerCustomer, 'إيراد العميل الشهري'), 0.01, 1000000000000, 'إيراد العميل الشهري لازم يكون أكبر من صفر.') : null;
    var hasMargin = !(grossMarginPercent == null || String(grossMarginPercent).trim() === '');
    var margin = hasMargin ? bizRange(bizNum(grossMarginPercent, 'هامش الربح الإجمالي'), 0.01, 100, 'هامش الربح الإجمالي لازم يكون أكبر من صفر ولحد 100%.') : null;
    var monthlyProfit = rev == null ? null : rev * (margin == null ? 1 : margin / 100);
    return {
      totalSpend: spend, newCustomers: customers, cac: cac,
      monthlyRevenuePerCustomer: rev, grossMarginPercent: margin,
      monthlyProfitPerCustomer: monthlyProfit,
      paybackMonths: monthlyProfit == null ? null : cac / monthlyProfit,
      paybackIsRevenueOnly: rev != null && margin == null
    };
  }

  function churnRateCalc(startCustomers, lostCustomers, gainedCustomers) {
    var start = bizRange(bizNum(startCustomers, 'عملاء أول الشهر'), 0.01, 1000000000, 'عملاء أول الشهر لازم يكونوا أكبر من صفر.');
    var lost = bizRange(bizNum(lostCustomers, 'العملاء اللي فقدتهم'), 0, 1000000000, 'العملاء المفقودين لازم يكونوا صفر أو أكتر.');
    if (lost > start) err('العملاء المفقودين (' + fmt(lost, 0) + ') أكتر من عملاء أول الشهر (' + fmt(start, 0) + ') — راجع الأرقام.');
    var hasGained = !(gainedCustomers == null || String(gainedCustomers).trim() === '');
    var gained = hasGained ? bizRange(bizNum(gainedCustomers, 'العملاء الجدد'), 0, 1000000000, 'العملاء الجدد لازم يكونوا صفر أو أكتر.') : null;
    var monthly = lost / start;
    return {
      startCustomers: start, lostCustomers: lost, gainedCustomers: gained,
      endCustomers: gained == null ? start - lost : start - lost + gained,
      monthlyChurnPercent: monthly * 100,
      retentionPercent: (1 - monthly) * 100,
      annualChurnPercent: (1 - Math.pow(1 - monthly, 12)) * 100,
      avgLifetimeMonths: monthly > 0 ? 1 / monthly : null
    };
  }

  function npsCalc(promoters, passives, detractors) {
    var pro = bizRange(bizNum(promoters, 'المروجون (9–10)'), 0, 1000000000, 'عدد المروجين لازم يكون صفر أو أكتر.');
    var pas = bizRange(bizNum(passives, 'المحايدون (7–8)'), 0, 1000000000, 'عدد المحايدين لازم يكون صفر أو أكتر.');
    var det = bizRange(bizNum(detractors, 'المنتقدون (0–6)'), 0, 1000000000, 'عدد المنتقدين لازم يكون صفر أو أكتر.');
    var total = pro + pas + det;
    if (total <= 0) err('اكتب رد واحد على الأقل في أي فئة عشان نحسب NPS.');
    var nps = (pro - det) / total * 100;
    var label = nps < 0 ? 'تحت الصفر — المنتقدون أكتر من المروجين، فيه مشكلة تستاهل تحقيق'
      : nps < 20 ? 'مقبول — فيه رضا بس مساحة تحسين كبيرة'
      : nps < 50 ? 'جيد — عملاء راضين وبيوصوا بيك'
      : nps < 70 ? 'ممتاز — ولاء عالي'
      : 'استثنائي — من أعلى النتائج المعتادة';
    return {
      promoters: pro, passives: pas, detractors: det, total: total,
      promotersPercent: pro / total * 100, passivesPercent: pas / total * 100,
      detractorsPercent: det / total * 100, nps: nps, label: label,
      smallSample: total < 30
    };
  }

  function bizNormalCdf(z) {
    /* Abramowitz–Stegun 7.1.26 erf approximation — good to ~1e-7 */
    var sign = z < 0 ? -1 : 1;
    var x = Math.abs(z) / Math.SQRT2;
    var t = 1 / (1 + 0.3275911 * x);
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return 0.5 * (1 + sign * y);
  }
  function abTestSignificance(visitorsA, conversionsA, visitorsB, conversionsB) {
    var nA = bizRange(bizNum(visitorsA, 'زوار النسخة A'), 1, 1000000000, 'زوار النسخة A لازم يكونوا واحد على الأقل.');
    var xA = bizRange(bizNum(conversionsA, 'تحويلات النسخة A'), 0, 1000000000, 'تحويلات النسخة A لازم تكون صفر أو أكتر.');
    var nB = bizRange(bizNum(visitorsB, 'زوار النسخة B'), 1, 1000000000, 'زوار النسخة B لازم يكونوا واحد على الأقل.');
    var xB = bizRange(bizNum(conversionsB, 'تحويلات النسخة B'), 0, 1000000000, 'تحويلات النسخة B لازم تكون صفر أو أكتر.');
    if (xA > nA) err('تحويلات A (' + fmt(xA, 0) + ') أكبر من زوار A (' + fmt(nA, 0) + ') — راجع الأرقام.');
    if (xB > nB) err('تحويلات B (' + fmt(xB, 0) + ') أكبر من زوار B (' + fmt(nB, 0) + ') — راجع الأرقام.');
    var pA = xA / nA, pB = xB / nB;
    var pooled = (xA + xB) / (nA + nB);
    var se = Math.sqrt(pooled * (1 - pooled) * (1 / nA + 1 / nB));
    var z = se === 0 ? 0 : (pB - pA) / se;
    var pValue = 2 * (1 - bizNormalCdf(Math.abs(z)));
    var minExpected = Math.min(nA * pooled, nA * (1 - pooled), nB * pooled, nB * (1 - pooled));
    return {
      visitorsA: nA, conversionsA: xA, visitorsB: nB, conversionsB: xB,
      rateAPercent: pA * 100, rateBPercent: pB * 100,
      absoluteDiffPercent: (pB - pA) * 100,
      relativeUpliftPercent: pA > 0 ? (pB - pA) / pA * 100 : null,
      zScore: z, pValue: pValue, confidencePercent: (1 - pValue) * 100,
      significant95: pValue < 0.05,
      winner: pB > pA ? 'B' : pA > pB ? 'A' : 'تعادل',
      smallSample: minExpected < 5 || nA < 100 || nB < 100
    };
  }

  function socialEngagementRate(likes, comments, shares, saves, followers, reach) {
    function count(v, what) { return bizRange(bizOptNum(v, what, 0), 0, 1000000000000, what + ' لازم يكون صفر أو أكتر.'); }
    var total = count(likes, 'الإعجاب') + count(comments, 'التعليقات') +
      count(shares, 'المشاركات') + count(saves, 'الحفظ');
    var fol = bizRange(bizNum(followers, 'عدد المتابعين'), 0.01, 1000000000000, 'عدد المتابعين لازم يكون أكبر من صفر.');
    var hasReach = !(reach == null || String(reach).trim() === '');
    var rch = hasReach ? bizRange(bizNum(reach, 'الوصول'), 0.01, 1000000000000, 'الوصول لازم يكون أكبر من صفر.') : null;
    return {
      totalEngagements: total, followers: fol, reach: rch,
      rateByFollowersPercent: total / fol * 100,
      rateByReachPercent: rch == null ? null : total / rch * 100
    };
  }

  var BIZ_WHATSAPP_TEMPLATES = {
    offer: { label: 'عرض خاص',
      body: 'أهلًا {{1}} 👋\nعندنا في {{2}} عرض خاص ليك: {{3}}.\nالعرض ساري لحد {{4}} — لو حابب تطلب أو تستفسر رد على الرسالة دي.',
      vars: ['اسم العميل', 'اسم مشروعك', 'تفاصيل العرض', 'تاريخ انتهاء العرض'] },
    welcome: { label: 'ترحيب بعميل جديد',
      body: 'أهلًا بيك يا {{1}} في {{2}} 🌿\nشكرًا لثقتك فينا. لو احتجت أي حاجة أو عندك استفسار، رد على الرسالة دي وهنرد عليك في أسرع وقت.',
      vars: ['اسم العميل', 'اسم مشروعك'] },
    reminder: { label: 'تذكير بموعد أو طلب',
      body: 'أهلًا {{1}}،\nبنذكّرك بـ{{2}} يوم {{3}}.\nلو الموعد مش مناسبك أو حابب تعدّله، رد علينا وهنظبطه معاك. شكرًا ليك.',
      vars: ['اسم العميل', 'الموعد أو الطلب', 'التاريخ'] },
    abandoned: { label: 'متابعة سلة أو طلب غير مكتمل',
      body: 'أهلًا {{1}}،\nلاحظنا إنك بدأت طلب {{2}} ولسه مكملتوش.\nلو واجهتك مشكلة أو عندك سؤال عن المنتج، احنا موجودين نساعدك — رد على الرسالة دي.',
      vars: ['اسم العميل', 'المنتج أو الطلب'] },
    newProduct: { label: 'إعلان منتج أو خدمة جديدة',
      body: 'أهلًا {{1}} ✨\nجديد عندنا في {{2}}: {{3}}.\nلو حابب تعرف التفاصيل أو الأسعار، رد على الرسالة دي وهنبعتلك كل حاجة.',
      vars: ['اسم العميل', 'اسم مشروعك', 'المنتج أو الخدمة الجديدة'] }
  };
  function whatsappBroadcastTemplate(kind, businessName, detail, extra) {
    var tpl = BIZ_WHATSAPP_TEMPLATES[kind];
    if (!tpl) err('اختر نوع قالب الرسالة من القائمة.');
    var biz = bizCapText(businessName, 200, 'اسم مشروعك', false);
    var det = bizCapText(detail, 300, 'التفصيلة الأساسية', false);
    var ext = bizCapText(extra, 200, 'التفصيلة الإضافية', false);
    var exampleValues = { '{{1}}': 'أحمد', '{{2}}': biz || 'مشروعنا', '{{3}}': det || '…', '{{4}}': ext || '…' };
    if (kind === 'reminder') exampleValues = { '{{1}}': 'أحمد', '{{2}}': det || 'موعدك', '{{3}}': ext || '…' };
    if (kind === 'abandoned') exampleValues = { '{{1}}': 'أحمد', '{{2}}': det || 'طلبك' };
    var example = tpl.body;
    Object.keys(exampleValues).forEach(function (k) { example = example.split(k).join(exampleValues[k]); });
    var lines = ['قالب رسالة واتساب أعمال — ' + tpl.label, '',
      'نص القالب بالمتغيرات (للنسخ في مدير قوالب واتساب):', tpl.body, '',
      'المتغيرات:'];
    tpl.vars.forEach(function (v, i) { lines.push('{{' + (i + 1) + '}} = ' + v); });
    lines.push('', 'مثال بعد ملء المتغيرات:', example);
    return { kind: kind, label: tpl.label, body: tpl.body, variables: tpl.vars.slice(), example: example, text: lines.join('\n') };
  }

  function shippingCostCalc(weightKg, zonesText) {
    var weight = bizRange(bizNum(weightKg, 'وزن الشحنة بالكيلو'), 0.01, 100000, 'وزن الشحنة لازم يكون أكبر من صفر ولحد 100,000 كيلو.');
    var raw = String(zonesText == null ? '' : zonesText);
    if (!raw.trim()) err('اكتب منطقة شحن واحدة على الأقل — كل منطقة في سطر: المنطقة, السعر الأساسي, وزن مشمول, سعر الكيلو الإضافي.');
    if (raw.length > 5000) err('قائمة المناطق طويلة زيادة — الحد الأقصى 5,000 حرف.');
    var linesIn = raw.split('\n');
    if (linesIn.length > 50) err('عدد المناطق كبير زيادة — الحد الأقصى 50 منطقة.');
    var zones = [], errors = [];
    linesIn.forEach(function (line, idx) {
      if (!line.trim()) return;
      var lineNo = idx + 1;
      var parts = line.split(/[,،]/);
      if (parts.length < 2 || parts.length > 4) {
        errors.push('السطر ' + lineNo + ': الصيغة «المنطقة, السعر الأساسي, وزن مشمول, سعر الكيلو الإضافي» — آخر خانتين اختياريين.');
        return;
      }
      var name = parts[0].trim();
      if (!name || name.length > 100) { errors.push('السطر ' + lineNo + ': اسم المنطقة فاضي أو أطول من 100 حرف.'); return; }
      var base, included = 1, perKg = 0;
      try {
        base = bizNum(parts[1], 'السعر الأساسي');
        if (parts.length >= 3 && parts[2].trim() !== '') included = bizNum(parts[2], 'الوزن المشمول');
        if (parts.length >= 4 && parts[3].trim() !== '') perKg = bizNum(parts[3], 'سعر الكيلو الإضافي');
      } catch (e) {
        errors.push('السطر ' + lineNo + ': الأسعار والأوزان لازم تكون أرقام، مثال: القاهرة, 60, 1, 10');
        return;
      }
      if (base < 0 || base > 1000000000) { errors.push('السطر ' + lineNo + ': السعر الأساسي لازم يكون صفر أو أكتر.'); return; }
      if (included < 0 || included > 100000) { errors.push('السطر ' + lineNo + ': الوزن المشمول لازم يكون صفر أو أكتر.'); return; }
      if (perKg < 0 || perKg > 1000000000) { errors.push('السطر ' + lineNo + ': سعر الكيلو الإضافي لازم يكون صفر أو أكتر.'); return; }
      var extraKg = Math.max(0, Math.ceil(weight - included));
      zones.push({
        name: name, basePrice: base, includedKg: included, perExtraKg: perKg,
        extraKg: extraKg, extraCost: extraKg * perKg, total: base + extraKg * perKg
      });
    });
    if (errors.length) err(errors.slice(0, 10).join('\n'));
    if (!zones.length) err('اكتب منطقة شحن واحدة على الأقل: المنطقة, السعر الأساسي.');
    zones.sort(function (a, b) { return a.total - b.total; });
    return { weightKg: weight, zones: zones, cheapest: zones[0], priciest: zones[zones.length - 1] };
  }

  function projectTimelinePert(tasksText) {
    var raw = String(tasksText == null ? '' : tasksText);
    if (!raw.trim()) err('اكتب مهمة واحدة على الأقل — كل مهمة في سطر: الاسم, متفائل, محتمل, متشائم (بالأيام).');
    if (raw.length > 10000) err('قائمة المهام طويلة زيادة — الحد الأقصى 10,000 حرف.');
    var linesIn = raw.split('\n');
    if (linesIn.length > 100) err('عدد المهام كبير زيادة — الحد الأقصى 100 مهمة.');
    var tasks = [], errors = [];
    linesIn.forEach(function (line, idx) {
      if (!line.trim()) return;
      var lineNo = idx + 1;
      var parts = line.split(/[,،]/);
      if (parts.length !== 4) {
        errors.push('السطر ' + lineNo + ': الصيغة «الاسم, متفائل, محتمل, متشائم» بالأيام، مثال: التصميم, 3, 5, 9');
        return;
      }
      var name = parts[0].trim();
      if (!name || name.length > 150) { errors.push('السطر ' + lineNo + ': اسم المهمة فاضي أو أطول من 150 حرف.'); return; }
      var o, m, p;
      try {
        o = bizNum(parts[1], 'المتفائل'); m = bizNum(parts[2], 'المحتمل'); p = bizNum(parts[3], 'المتشائم');
      } catch (e) {
        errors.push('السطر ' + lineNo + ': التقديرات لازم تكون أرقام أيام، مثال: التصميم, 3, 5, 9');
        return;
      }
      if (o < 0 || m < 0 || p < 0 || p > 3650) { errors.push('السطر ' + lineNo + ': التقديرات لازم تكون صفر أو أكتر وبحد أقصى 3,650 يوم.'); return; }
      if (!(o <= m && m <= p)) { errors.push('السطر ' + lineNo + ': الترتيب لازم يكون متفائل ≤ محتمل ≤ متشائم — راجع أرقام «' + name + '».'); return; }
      var expected = (o + 4 * m + p) / 6;
      var sd = (p - o) / 6;
      tasks.push({ name: name, optimistic: o, mostLikely: m, pessimistic: p, expected: expected, stdDev: sd, variance: sd * sd });
    });
    if (errors.length) err(errors.slice(0, 10).join('\n'));
    if (!tasks.length) err('اكتب مهمة واحدة على الأقل: الاسم, متفائل, محتمل, متشائم.');
    var totalExpected = tasks.reduce(function (s, t) { return s + t.expected; }, 0);
    var totalVariance = tasks.reduce(function (s, t) { return s + t.variance; }, 0);
    var totalSd = Math.sqrt(totalVariance);
    return {
      tasks: tasks, totalExpected: totalExpected, totalStdDev: totalSd,
      optimisticTotal: tasks.reduce(function (s, t) { return s + t.optimistic; }, 0),
      pessimisticTotal: tasks.reduce(function (s, t) { return s + t.pessimistic; }, 0),
      range68: [Math.max(0, totalExpected - totalSd), totalExpected + totalSd],
      range95: [Math.max(0, totalExpected - 2 * totalSd), totalExpected + 2 * totalSd]
    };
  }
  /*__MORE_LOGIC__*/

  var TOOLS = [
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
    { id: 'quotation-generator', cat: 'biz', name: 'مولّد عرض سعر', desc: 'عرض سعر نصي للعميل قبل التنفيذ، بالبنود ومدة الصلاحية والشروط — مختلف عن الفاتورة.',
      keywords: 'quotation quote estimate proposal عرض سعر تسعير عميل بنود صلاحية شروط',
      fields: [F('seller', 'اسم مقدم العرض / الشركة', 'text', { maxlength: 200, placeholder: 'مثال: استوديو ليمون' }),
        F('client', 'اسم العميل', 'text', { maxlength: 200, placeholder: 'مثال: شركة النور' }),
        F('items', 'البنود — كل بند في سطر: الاسم, الكمية, السعر', 'textarea', { wide: true, placeholder: 'تصميم هوية, 1, 5000\nتصميم سوشيال ميديا, 10, 300' }),
        F('validity', 'صلاحية العرض بالأيام', 'number', { value: 14, min: 1, max: 365 }),
        F('currency', 'العملة', 'text', { value: 'جنيه', maxlength: 20 }),
        F('terms', 'الشروط (اختياري)', 'textarea', { wide: true, maxlength: 2000, placeholder: 'مثال: 50% مقدمًا والباقي عند التسليم' })],
      run: function (v) {
        var r = quotationGenerate(v.seller, v.client, v.items, v.validity, v.terms, v.currency);
        return { text: r.text, filename: 'quotation.txt', mime: 'text/plain', note: 'ده عرض سعر مش فاتورة — الإجمالي المعروض: ' + fmt(r.total) + ' ' + r.currency };
      } },
    { id: 'receipt-generator', cat: 'biz', name: 'مولّد إيصال استلام مبلغ', desc: 'إيصال استلام نصي جاهز للطباعة والتوقيع، مع تفقيط اختياري بتكتبه بنفسك.',
      keywords: 'receipt payment received voucher إيصال استلام مبلغ دفع تفقيط توقيع',
      fields: [F('receivedFrom', 'استلمت من', 'text', { maxlength: 200, placeholder: 'اسم اللي دفع' }),
        F('receivedBy', 'المستلم', 'text', { maxlength: 200, placeholder: 'اسم اللي استلم' }),
        F('amount', 'المبلغ', 'number', { value: 1000, min: 0, step: 'any' }),
        F('currency', 'العملة', 'text', { value: 'جنيه', maxlength: 20 }),
        F('amountWords', 'المبلغ بالحروف — التفقيط (اختياري)', 'text', { wide: true, maxlength: 300, placeholder: 'مثال: ألف جنيه فقط لا غير' }),
        F('reason', 'مقابل / سبب الاستلام', 'text', { wide: true, maxlength: 500, placeholder: 'مثال: دفعة أولى من تصميم هوية' }),
        F('date', 'التاريخ (اختياري)', 'date')],
      run: function (v) {
        var r = receiptGenerate(v.receivedFrom, v.receivedBy, v.amount, v.reason, v.date, v.currency, v.amountWords);
        return { text: r.text, filename: 'receipt.txt', mime: 'text/plain',
          note: r.hasAmountWords ? 'راجع التفقيط بنفسك قبل التوقيع.' : 'من غير تفقيط — لو عايزه اكتبه بنفسك في خانة المبلغ بالحروف.' };
      } },
    { id: 'freelance-pricing', cat: 'biz', name: 'تسعير خدمة فريلانس', desc: 'سعر ساعة مقترح من دخلك المستهدف، وسعر مشروع من الساعات والمصاريف والهامش والضريبة.',
      keywords: 'freelance pricing hourly rate quote تسعير فريلانس سعر ساعة خدمة مشروع هامش',
      fields: [F('monthlyTarget', 'الدخل الشهري المستهدف', 'number', { value: 20000, min: 0, step: 'any' }),
        F('billableHours', 'ساعات قابلة للفوترة في الشهر', 'number', { value: 80, min: 1, max: 744, step: 'any' }),
        F('projectHours', 'ساعات المشروع', 'number', { value: 20, min: 0, step: 'any' }),
        F('expenses', 'مصاريف المشروع', 'number', { value: 0, min: 0, step: 'any' }),
        F('margin', 'هامش ربح إضافي %', 'number', { value: 20, min: 0, max: 500, step: 'any' }),
        F('tax', 'ضريبة % (اختياري)', 'number', { value: 0, min: 0, max: 100, step: 'any' })],
      run: function (v) {
        var r = freelancePricing(v.monthlyTarget, v.billableHours, v.projectHours, v.expenses, v.margin, v.tax);
        return { text: 'سعر الساعة الأساسي المقترح: ' + fmt(r.baseHourly) +
          '\nأجر شغل المشروع (' + fmt(r.projectHours) + ' ساعة): ' + fmt(r.labor) +
          '\nالمصاريف: ' + fmt(r.expenses) +
          '\nهامش الربح (' + fmt(r.marginPercent) + '%): ' + fmt(r.marginAmount) +
          '\nقبل الضريبة: ' + fmt(r.beforeTax) +
          '\nالضريبة (' + fmt(r.taxPercent) + '%): ' + fmt(r.taxAmount) +
          '\nسعر المشروع النهائي: ' + fmt(r.total) +
          '\nسعر الساعة الفعلي في السعر ده: ' + fmt(r.effectiveHourly),
          note: 'سعر مقترح من أرقامك — راجع السوق وخبرتك قبل ما تبعته للعميل.' };
      } },
    { id: 'platform-commission-calculator', cat: 'biz', name: 'حاسبة عمولة المنصات', desc: 'صافي اللي هيوصلك بعد عمولة المنصة والرسم الثابت، وسعر البيع اللازم لصافي مستهدف.',
      keywords: 'platform commission fee marketplace net عمولة منصة رسم صافي بيع عمل حر متجر',
      fields: [F('price', 'سعر البيع', 'number', { value: 1000, min: 0, step: 'any' }),
        F('percent', 'عمولة المنصة %', 'number', { value: 15, min: 0, max: 99.99, step: 'any' }),
        F('fixed', 'رسم ثابت لكل عملية', 'number', { value: 0, min: 0, step: 'any' }),
        F('targetNet', 'صافي مستهدف عايز توصله (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 850' })],
      run: function (v) {
        var r = platformCommissionCalc(v.price, v.percent, v.fixed, v.targetNet);
        var text = 'سعر البيع: ' + fmt(r.price) +
          '\nعمولة المنصة (' + fmt(r.commissionPercent) + '%): -' + fmt(r.commission) +
          '\nالرسم الثابت: -' + fmt(r.fixedFee) +
          '\nإجمالي الرسوم: ' + fmt(r.totalFees) +
          '\nالصافي اللي هيوصلك: ' + fmt(r.net);
        if (r.requiredPrice != null) {
          text += '\n------------------------\nعشان يوصلك صافي ' + fmt(r.targetNet) + ' لازم تبيع بـ: ' + fmt(r.requiredPrice);
        }
        return { text: text, note: r.net < 0 ? 'تحذير: الرسوم أكبر من سعر البيع والصافي سالب.' : 'راجع شروط المنصة — ممكن يكون فيه رسوم تانية زي تحويل أو ضريبة.' };
      } },
    { id: 'client-reply-templates', cat: 'biz', name: 'قوالب ردود للعملاء', desc: 'قوالب جاهزة معلنة مش AI — اعتذار تأخير ومتابعة دفع وشكر ورفض بأدب، باسم العميل والمشروع.',
      keywords: 'client reply templates email message apology payment follow up قوالب ردود عملاء اعتذار متابعة دفع شكر رفض',
      fields: [SEL('kind', 'نوع الرد', [OPT('delay-apology', 'اعتذار عن تأخير'), OPT('payment-followup', 'متابعة دفع'), OPT('thank-you', 'شكر بعد الشغل'), OPT('polite-decline', 'رفض مشروع بأدب')], 'delay-apology'),
        F('clientName', 'اسم العميل (اختياري)', 'text', { maxlength: 100, placeholder: 'مثال: أستاذ أحمد' }),
        F('project', 'اسم المشروع (اختياري)', 'text', { maxlength: 200, placeholder: 'مثال: تصميم الهوية' }),
        F('detail', 'تفصيلة إضافية (اختياري)', 'text', { wide: true, maxlength: 300, placeholder: 'موعد جديد / مبلغ / سبب — حسب نوع الرد' })],
      run: function (v) {
        var r = clientReplyTemplate(v.kind, v.clientName, v.project, v.detail);
        return { text: r.text, note: 'قالب جاهز مش AI — عدّله بصوتك وراجع التفاصيل قبل الإرسال.' };
      } },
    { id: 'compound-discount-calculator', cat: 'biz', name: 'حاسبة الخصومات المتتالية', desc: 'خصم 20% وبعده 10% مش 30% — احسب السعر النهائي والخصم الفعلي الكلي خطوة بخطوة.',
      keywords: 'compound stacked sequential discount خصومات متتالية مركبة خصم إضافي سعر نهائي',
      fields: [F('price', 'السعر قبل أي خصم', 'number', { value: 1000, min: 0, step: 'any' }),
        F('discounts', 'نسب الخصم بالترتيب مفصولة بفواصل', 'text', { dir: 'ltr', maxlength: 200, placeholder: '20,10' })],
      run: function (v) {
        var r = compoundDiscountCalc(v.price, v.discounts);
        var lines = ['السعر الأصلي: ' + fmt(r.original)];
        r.steps.forEach(function (s, i) {
          lines.push('بعد الخصم ' + (i + 1) + ' (' + fmt(s.percent) + '%): ' + fmt(s.priceAfter) + ' — وفّرت ' + fmt(s.saved));
        });
        lines.push('------------------------');
        lines.push('السعر النهائي: ' + fmt(r.final));
        lines.push('إجمالي التوفير: ' + fmt(r.saved));
        lines.push('الخصم الفعلي الكلي: ' + fmt(r.effectivePercent) + '%');
        return { text: lines.join('\n') };
      } },
    { id: 'psychological-pricing', cat: 'biz', name: 'اقتراح أسعار نفسية', desc: 'أسعار قريبة من سعرك المستهدف بخاتمة 99 أو 95 أو 9، مرتبة بالأقرب لسعرك.',
      keywords: 'psychological charm pricing 99 95 price ending سعر نفسي تسعير خاتمة تسعة',
      fields: [F('target', 'السعر المستهدف', 'number', { value: 500, min: 0, step: 'any' })],
      run: function (v) {
        var r = psychologicalPricing(v.target);
        var lines = ['سعرك المستهدف: ' + fmt(r.target), '------------------------', 'اقتراحات مرتبة بالأقرب:'];
        r.candidates.forEach(function (c) {
          lines.push(fmt(c.price) + ' (' + c.label + ') — ' +
            (c.diff === 0 ? 'نفس سعرك بالظبط' : (c.diff > 0 ? 'أعلى بـ' : 'أقل بـ') + fmt(Math.abs(c.diff)) + ' (' + fmt(Math.abs(c.diffPercent)) + '%)'));
        });
        return { text: lines.join('\n'), note: 'الأسعار النفسية حيلة عرض معروفة، مش ضمان مبيعات — جرّب وقارن.' };
      } },
    { id: 'cashflow-forecast', cat: 'biz', name: 'توقع التدفق النقدي', desc: 'رصيدك شهر بشهر من الدخل والمصروف ونموهما، مع تحذير لو السيولة هتنزل تحت الصفر.',
      keywords: 'cashflow forecast projection liquidity تدفق نقدي سيولة توقع دخل مصروف رصيد',
      fields: [F('starting', 'الرصيد الابتدائي', 'number', { value: 10000, step: 'any' }),
        F('income', 'الدخل الشهري', 'number', { value: 15000, min: 0, step: 'any' }),
        F('expenses', 'المصروف الشهري', 'number', { value: 12000, min: 0, step: 'any' }),
        F('months', 'عدد الشهور', 'number', { value: 6, min: 1, max: 60 }),
        F('incomeGrowth', 'نمو الدخل شهريًا %', 'number', { value: 0, min: -50, max: 100, step: 'any' }),
        F('expenseGrowth', 'نمو المصروف شهريًا %', 'number', { value: 0, min: -50, max: 100, step: 'any' })],
      run: function (v) {
        var r = cashflowForecast(v.starting, v.income, v.expenses, v.months, v.incomeGrowth, v.expenseGrowth);
        var lines = r.rows.map(function (row) {
          return 'الشهر ' + row.month + ': دخل ' + fmt(row.income) + ' — مصروف ' + fmt(row.expenses) +
            ' — صافي ' + fmt(row.net) + ' — الرصيد ' + fmt(row.balance);
        });
        lines.push('------------------------');
        lines.push('الرصيد في آخر الفترة: ' + fmt(r.endingBalance));
        lines.push('أقل رصيد وصلتله: ' + fmt(r.minBalance));
        if (r.negativeMonths.length) {
          lines.push('⚠️ تحذير سيولة: الرصيد سالب في الشهور: ' + r.negativeMonths.join(', ') + ' — هتحتاج تمويل أو تأجيل مصاريف قبلها.');
        }
        return { text: lines.join('\n'), note: 'توقع بسيط بأرقام ثابتة النمو — مش حساب محاسبي كامل ولا بديل عن متابعة فعلية.' };
      } },
    { id: 'contract-template', cat: 'biz', name: 'قالب عقد خدمة مبسط', desc: 'قالب استرشادي مبسط مش استشارة قانونية — راجع محامي قبل التوقيع، خصوصًا لو المبلغ كبير.',
      keywords: 'contract template service agreement قالب عقد خدمة اتفاق بنود توقيع',
      fields: [F('provider', 'اسم مقدم الخدمة', 'text', { maxlength: 200 }),
        F('client', 'اسم العميل', 'text', { maxlength: 200 }),
        F('service', 'وصف الخدمة / نطاق الشغل', 'textarea', { wide: true, maxlength: 2000, placeholder: 'مثال: تصميم هوية بصرية كاملة وتسليم الملفات النهائية' }),
        F('amount', 'قيمة التعاقد', 'number', { value: 10000, min: 0, step: 'any' }),
        F('currency', 'العملة', 'text', { value: 'جنيه', maxlength: 20 }),
        F('duration', 'مدة التنفيذ بالأيام', 'number', { value: 30, min: 1, max: 3650 }),
        F('paymentTerms', 'شروط الدفع (اختياري)', 'textarea', { wide: true, maxlength: 1000, placeholder: 'مثال: 50% عند التوقيع و50% عند التسليم النهائي' })],
      run: function (v) {
        var r = contractTemplateGenerate(v.provider, v.client, v.service, v.amount, v.currency, v.duration, v.paymentTerms);
        return { text: r.text, filename: 'contract-template.txt', mime: 'text/plain',
          note: 'قالب استرشادي مش استشارة قانونية — راجع محامي قبل التوقيع.' };
      } },
    { id: 'product-margin-analyzer', cat: 'biz', name: 'تحليل هامش المنتجات', desc: 'هامش ربح كل منتج مرتب من الأعلى للأقل، في ملف CSV جاهز للتحميل.',
      keywords: 'product margin analyzer csv profit products تحليل هامش منتجات ربحية ترتيب',
      fields: [F('products', 'المنتجات — كل منتج في سطر: الاسم, التكلفة, سعر البيع', 'textarea',
        { wide: true, placeholder: 'كوب, 40, 100\nشنطة, 200, 350\nتيشيرت, 150, 300' })],
      run: function (v) {
        var r = productMarginAnalyze(v.products);
        return { text: r.text, filename: 'product-margins.csv', mime: 'text/csv',
          note: 'الأعلى هامشًا: ' + r.best.name + ' (' + fmt(r.best.marginPercent) + '%) — الأقل: ' + r.worst.name +
            ' (' + fmt(r.worst.marginPercent) + '%) — المتوسط: ' + fmt(r.averageMarginPercent) + '%' };
      } },
    { id: 'reorder-point-calculator', cat: 'biz', name: 'حاسبة نقطة إعادة الطلب', desc: 'امتى تطلب مخزون جديد من استهلاكك اليومي ومهلة التوريد ومخزون الأمان.',
      keywords: 'reorder point inventory safety stock lead time نقطة إعادة طلب مخزون أمان مهلة توريد',
      fields: [F('dailyUsage', 'الاستهلاك اليومي (وحدة/يوم)', 'number', { value: 20, min: 0, step: 'any' }),
        F('leadTime', 'مهلة التوريد بالأيام', 'number', { value: 5, min: 0, max: 365, step: 'any' }),
        F('safetyStock', 'مخزون الأمان (وحدة)', 'number', { value: 30, min: 0, step: 'any' }),
        F('currentStock', 'المخزون الحالي (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 120' })],
      run: function (v) {
        var r = reorderPointCalc(v.dailyUsage, v.leadTime, v.safetyStock, v.currentStock);
        var text = 'الاستهلاك أثناء مهلة التوريد: ' + fmt(r.demandDuringLead) + ' وحدة' +
          '\nمخزون الأمان: ' + fmt(r.safetyStock) + ' وحدة' +
          '\nنقطة إعادة الطلب: ' + fmt(r.reorderPoint, 0) + ' وحدة — اطلب أول ما مخزونك يوصل للرقم ده أو أقل';
        if (r.currentStock != null) {
          text += '\n------------------------\nالمخزون الحالي: ' + fmt(r.currentStock) + ' وحدة (يكفي حوالي ' + fmt(r.daysOfStockLeft, 1) + ' يوم)' +
            '\n' + (r.shouldReorderNow
              ? '⚠️ اطلب دلوقتي — مخزونك عند نقطة إعادة الطلب أو تحتها' +
                (r.shortfallVsReorderPoint > 0 ? ' وبعيد عنها بـ' + fmt(r.shortfallVsReorderPoint, 0) + ' وحدة' : '') + '.'
              : 'لسه بدري على الطلب — مخزونك فوق نقطة إعادة الطلب.');
        }
        return { text: text };
      } },
    { id: 'customer-ltv-calculator', cat: 'biz', name: 'حاسبة قيمة العميل LTV', desc: 'العميل الواحد بيجيب كام على مدار علاقته بيك، وتكلفة استحواذه نسبتها كام منها.',
      keywords: 'customer lifetime value ltv cac قيمة عميل مدى الحياة استحواذ متوسط طلب تكرار',
      fields: [F('avgOrder', 'متوسط قيمة الطلب', 'number', { value: 500, min: 0, step: 'any' }),
        F('ordersPerYear', 'عدد الطلبات في السنة', 'number', { value: 4, min: 0, step: 'any' }),
        F('years', 'مدة بقاء العميل بالسنين', 'number', { value: 3, min: 0, max: 100, step: 'any' }),
        F('margin', 'هامش الربح الإجمالي % (اختياري)', 'number', { min: 0, max: 100, step: 'any', placeholder: 'مثال: 40' }),
        F('cac', 'تكلفة الاستحواذ على العميل CAC (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 300' })],
      run: function (v) {
        var r = customerLtvCalc(v.avgOrder, v.ordersPerYear, v.years, v.margin, v.cac);
        var text = 'إجمالي طلبات العميل المتوقعة: ' + fmt(r.totalOrders, 1) + ' طلب على ' + fmt(r.years) + ' سنة' +
          '\nقيمة العميل من الإيراد (LTV): ' + fmt(r.revenueLtv);
        if (r.profitLtv != null) {
          text += '\nقيمة العميل من الربح الإجمالي (' + fmt(r.grossMarginPercent) + '%): ' + fmt(r.profitLtv);
        }
        if (r.acquisitionCost != null) {
          text += '\n------------------------\nتكلفة الاستحواذ CAC: ' + fmt(r.acquisitionCost) +
            '\nنسبتها من ' + (r.basisIsProfit ? 'قيمة الربح' : 'قيمة الإيراد') + ': ' + fmt(r.cacPercentOfLtv) + '%' +
            (r.ltvToCacRatio != null ? '\nنسبة LTV إلى CAC: ' + fmt(r.ltvToCacRatio) + ' : 1' : '');
        }
        return { text: text, note: r.profitLtv == null
          ? 'دي قيمة إيراد مش ربح — اكتب هامش الربح الإجمالي عشان تشوف قيمة الربح الحقيقية.'
          : 'تقدير من متوسطاتك — العميل الفعلي ممكن يختلف.' };
      } },
    { id: 'conversion-funnel-calculator', cat: 'biz', name: 'حاسبة قمع التحويل', desc: 'نسبة تحويل كل مرحلة في قمعك وأضعف مرحلة بتخسر عندها أكتر ناس.',
      keywords: 'conversion funnel stages drop off قمع تحويل مراحل نسبة تسرب زوار عملاء',
      fields: [F('stages', 'المراحل — كل مرحلة في سطر: الاسم, العدد', 'textarea',
        { wide: true, placeholder: 'زوار, 10000\nسلة الشراء, 800\nإتمام الطلب, 240' })],
      run: function (v) {
        var r = conversionFunnelCalc(v.stages);
        var lines = r.stages.map(function (s, i) {
          return (i + 1) + '. ' + s.name + ': ' + fmt(s.count, 0) +
            ' (' + fmt(s.percentOfStart) + '% من البداية)' +
            (s.conversionFromPrevious == null ? '' :
              ' — تحويل من المرحلة اللي قبلها: ' + fmt(s.conversionFromPrevious) + '% — خسرت ' + fmt(s.dropFromPrevious, 0));
        });
        lines.push('------------------------');
        lines.push('التحويل الكلي من أول لآخر مرحلة: ' + fmt(r.overallConversionPercent) + '%');
        if (r.weakest) {
          lines.push('أضعف مرحلة: من «' + r.weakest.fromName + '» لـ«' + r.weakest.name + '» بتحويل ' +
            fmt(r.weakest.conversionFromPrevious) + '% بس — دي أول حتة تصلحها.');
        }
        return { text: lines.join('\n') };
      } },
    { id: 'ad-budget-planner', cat: 'biz', name: 'مخطط ميزانية الإعلان', desc: 'نقرات وعملاء وROAS متوقعين من ميزانيتك وCPC أو CPM، ونقطة تعادل العائد.',
      keywords: 'ad budget planner cpc cpm roas conversion ميزانية إعلان نقرة ظهور تحويل عائد تعادل',
      fields: [F('budget', 'ميزانية الإعلان', 'number', { value: 5000, min: 0, step: 'any' }),
        SEL('mode', 'طريقة الشراء', [OPT('cpc', 'CPC — سعر النقرة'), OPT('cpm', 'CPM — سعر الألف ظهور')], 'cpc'),
        F('cpc', 'سعر النقرة CPC', 'number', { value: 5, min: 0, step: 'any' }),
        F('cpm', 'سعر الألف ظهور CPM', 'number', { value: 50, min: 0, step: 'any' }),
        F('ctr', 'نسبة النقر CTR % (لازمة مع CPM)', 'number', { min: 0, max: 100, step: 'any', placeholder: 'مثال: 1.5' }),
        F('conversionRate', 'نسبة تحويل النقرة لعميل %', 'number', { value: 3, min: 0, max: 100, step: 'any' }),
        F('customerValue', 'قيمة العميل (إيراد)', 'number', { value: 800, min: 0, step: 'any' }),
        F('margin', 'هامش الربح الإجمالي % (اختياري)', 'number', { min: 0, max: 100, step: 'any', placeholder: 'مثال: 40' })],
      run: function (v) {
        var r = adBudgetPlan(v.budget, v.mode, v.cpc, v.cpm, v.ctr, v.conversionRate, v.customerValue, v.margin);
        var lines = ['الميزانية: ' + fmt(r.budget) + ' — الشراء بـ' + (r.mode === 'cpc' ? 'CPC' : 'CPM') + ' = ' + fmt(r.unitCost)];
        if (r.impressions != null) lines.push('الظهور المتوقع: ' + fmt(r.impressions, 0));
        lines.push('النقرات المتوقعة: ' + fmt(r.clicks, 0));
        lines.push('العملاء المتوقعين (' + fmt(r.conversionRatePercent) + '% تحويل): ' + fmt(r.conversions, 1));
        lines.push('الإيراد المتوقع: ' + fmt(r.revenue));
        lines.push('العائد على الإنفاق ROAS: ' + fmt(r.roas) + '×');
        if (r.costPerCustomer != null) lines.push('تكلفة العميل الواحد: ' + fmt(r.costPerCustomer));
        lines.push('------------------------');
        lines.push('نقطة تعادل ROAS: ' + fmt(r.breakEvenRoas) + '×' +
          (r.breakEvenIsRevenueOnly ? ' (تعادل إيراد بس — اكتب هامش الربح عشان تعادل الربح الحقيقي)' : ' (على أساس هامش ربح ' + fmt(r.grossMarginPercent) + '%)'));
        lines.push('أعلى سعر نقرة يكسر التعادل: ' + fmt(r.maxBreakEvenCpc));
        if (r.profitAfterAds != null) {
          lines.push('الربح الإجمالي بعد تكلفة الإعلان: ' + fmt(r.profitAfterAds) +
            (r.profitAfterAds < 0 ? ' — خسارة متوقعة بالأرقام دي.' : ''));
        }
        return { text: lines.join('\n'), note: 'توقع من نسبك المدخلة — النتائج الفعلية بتتغير حسب الاستهداف والإعلان نفسه.' };
      } },
    { id: 'ecommerce-product-pricing', cat: 'biz', name: 'تسعير منتج متجر إلكتروني', desc: 'سعر البيع اللازم من التكلفة ورسوم المنصة والشحن واحتياطي المرتجعات وهامش ربح مستهدف.',
      keywords: 'ecommerce product pricing margin platform fee returns تسعير منتج متجر رسوم منصة شحن مرتجعات هامش ربح',
      fields: [F('cost', 'تكلفة المنتج', 'number', { value: 200, min: 0, step: 'any' }),
        F('fee', 'رسوم المنصة % من سعر البيع', 'number', { value: 10, min: 0, max: 99, step: 'any' }),
        F('shipping', 'تكلفة الشحن عليك', 'number', { value: 50, min: 0, step: 'any' }),
        F('returns', 'احتياطي المرتجعات % من سعر البيع', 'number', { value: 5, min: 0, max: 99, step: 'any', hint: 'نسبة من السعر بتحجزها لتغطية تكلفة المرتجعات المتوقعة' }),
        F('margin', 'هامش الربح المستهدف % من سعر البيع', 'number', { value: 25, min: 0, max: 99, step: 'any' })],
      run: function (v) {
        var r = ecommerceProductPricing(v.cost, v.fee, v.shipping, v.returns, v.margin);
        return { text: 'سعر البيع المقترح: ' + fmt(r.price) + '\n------------------------' +
          '\nتكلفة المنتج: ' + fmt(r.cost) +
          '\nالشحن: ' + fmt(r.shippingCost) +
          '\nرسوم المنصة (' + fmt(r.platformFeePercent) + '%): ' + fmt(r.platformFeeAmount) +
          '\nاحتياطي المرتجعات (' + fmt(r.returnsPercent) + '%): ' + fmt(r.returnsReserveAmount) +
          '\n------------------------\nربحك المستهدف (' + fmt(r.targetMarginPercent) + '% من السعر): ' + fmt(r.profit) +
          '\nالزيادة على تكلفة المنتج وحدها: ' + fmt(r.markupPercent) + '%',
          filename: 'ecommerce-pricing.txt',
          note: 'احتياطي المرتجعات هنا نسبة من سعر البيع بتحجزها مقدمًا — عدّلها حسب نسبة مرتجعاتك الفعلية وتكلفتها.' };
      } },
    { id: 'ads-cpc-roas-calculator', cat: 'biz', name: 'حاسبة CPC وCPM وCTR وROAS', desc: 'من الإنفاق والظهور والنقرات والإيراد: تكلفة النقرة والألف ظهور ونسبة النقر والعائد على الإنفاق.',
      keywords: 'ads cpc cpm ctr roas calculator إعلانات تكلفة نقرة ظهور نسبة نقر عائد إنفاق تحويل',
      fields: [F('spend', 'الإنفاق الإعلاني', 'number', { value: 5000, min: 0, step: 'any' }),
        F('impressions', 'عدد مرات الظهور', 'number', { value: 100000, min: 0, step: 'any' }),
        F('clicks', 'عدد النقرات', 'number', { value: 2000, min: 0, step: 'any' }),
        F('conversions', 'عدد التحويلات / الطلبات (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 80' }),
        F('revenue', 'الإيراد من الإعلان (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 20000' })],
      run: function (v) {
        var r = adsMetricsCalc(v.spend, v.impressions, v.clicks, v.conversions, v.revenue);
        var lines = ['الإنفاق: ' + fmt(r.spend) + ' · الظهور: ' + fmt(r.impressions, 0) + ' · النقرات: ' + fmt(r.clicks, 0), '------------------------'];
        lines.push('تكلفة النقرة CPC: ' + (r.cpc == null ? '— (مفيش نقرات)' : fmt(r.cpc)));
        lines.push('تكلفة الألف ظهور CPM: ' + (r.cpm == null ? '— (مفيش ظهور)' : fmt(r.cpm)));
        lines.push('نسبة النقر CTR: ' + (r.ctrPercent == null ? '—' : fmt(r.ctrPercent) + '%'));
        if (r.conversions != null) {
          lines.push('التحويلات: ' + fmt(r.conversions, 0) +
            (r.conversionRatePercent != null ? ' — نسبة تحويل النقرة: ' + fmt(r.conversionRatePercent) + '%' : '') +
            (r.costPerConversion != null ? ' — تكلفة التحويل الواحد: ' + fmt(r.costPerConversion) : ''));
        }
        if (r.revenue != null) {
          lines.push('الإيراد: ' + fmt(r.revenue) + ' — العائد على الإنفاق ROAS: ' + fmt(r.roas) + '×' +
            (r.revenuePerClick != null ? ' — إيراد كل نقرة: ' + fmt(r.revenuePerClick) : ''));
        }
        return { text: lines.join('\n'), filename: 'ads-metrics.txt',
          note: r.roas == null ? 'اكتب الإيراد عشان يظهر ROAS، وعدد التحويلات عشان تكلفة العميل.' : 'ROAS بيقيس الإيراد مش الربح — قارنه بهامش ربحك عشان تعرف الإعلان بيكسب فعلًا ولا لأ.' };
      } },
    { id: 'monthly-marketing-plan-template', cat: 'biz', name: 'قالب خطة تسويق شهرية', desc: 'قالب جاهز مش AI — خطة 4 أسابيع (وصول، ثقة، عرض، مراجعة) على قنواتك وميزانيتك، عدّلها على مشروعك.',
      keywords: 'monthly marketing plan template channels budget قالب خطة تسويق شهرية قنوات ميزانية أسابيع محتوى',
      fields: [F('business', 'اسم المشروع أو المنتج', 'text', { placeholder: 'مثال: متجر ملابس أطفال' }),
        F('goal', 'هدف الشهر (اختياري)', 'text', { placeholder: 'مثال: 100 طلب جديد' }),
        F('channels', 'قنوات التسويق (مفصولة بفواصل)', 'text', { value: 'فيسبوك، إنستجرام، واتساب', wide: true }),
        F('budget', 'ميزانية التسويق الشهرية (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 4000' })],
      run: function (v) {
        var r = monthlyMarketingPlanTemplate(v.business, v.goal, v.channels, v.budget);
        return { text: r.text, filename: 'monthly-marketing-plan.txt',
          note: 'ده قالب ثابت بأربع مراحل شهرية — مش خطة ذكاء اصطناعي. عدّل المهام على منتجك وجمهورك قبل التنفيذ.' };
      } },
    { id: 'arabic-business-name-generator', cat: 'biz', name: 'مولّد أسماء مشاريع عربية (تركيبي)', desc: 'اقتراحات أسماء تركيبية معلنة مش AI: بنركّب كلمات مجالك مع كلماتك بتركيبات ثابتة — وتأكد بنفسك من توفر الاسم.',
      keywords: 'arabic business name generator brand naming أسماء مشاريع عربية اسم براند متجر شركة اقتراحات',
      fields: [SEL('field', 'مجال المشروع', [OPT('general', 'عام'), OPT('commerce', 'تجارة ومتجر'),
          OPT('food', 'أكل ومطاعم'), OPT('design', 'تصميم وإبداع'), OPT('tech', 'تقنية وبرمجة'),
          OPT('education', 'تعليم وتدريب'), OPT('services', 'خدمات')], 'commerce'),
        F('keywords', 'كلمات من عندك (اختياري، مفصولة بمسافات أو فواصل)', 'text', { wide: true, placeholder: 'مثال: ليمون زقازيق' }),
        F('count', 'عدد الاقتراحات', 'number', { value: 24, min: 4, max: 60 })],
      run: function (v) {
        var r = arabicBusinessNameGenerate(v.field, v.keywords, v.count);
        return { text: 'اقتراحات أسماء — مجال ' + r.fieldLabel + ' (' + r.count + ' اسم):\n\n' +
            r.names.map(function (n, i) { return (i + 1) + '. ' + n; }).join('\n'),
          filename: 'business-names.txt',
          note: 'دي تركيبات حسابية من بنك كلمات ثابت وكلماتك — مش توليد ذكاء اصطناعي. قبل ما تعتمد اسم، تأكد إنه مش مستخدم: سجل تجاري، علامة تجارية، ودومين وحسابات سوشيال.' };
      } },
    { id: 'competitor-analysis-template', cat: 'biz', name: 'قالب تحليل المنافسين', desc: 'قالب جدول مقارنة جاهز بين مشروعك ومنافسيك بمعايير تختارها — انت اللي بتملا الخانات بمعلومات حقيقية.',
      keywords: 'competitor analysis template comparison table قالب تحليل منافسين مقارنة جدول نقاط قوة ضعف',
      fields: [F('mine', 'اسم مشروعك', 'text', { placeholder: 'مثال: متجري' }),
        F('competitors', 'المنافسون (كل واحد في سطر أو مفصول بفاصلة)', 'textarea', { wide: true, placeholder: 'منافس أ\nمنافس ب\nمنافس ج' }),
        F('criteria', 'معايير المقارنة (اختياري — فاضي يعني معايير جاهزة)', 'textarea', { wide: true, placeholder: 'السعر\nالجودة\nسرعة التوصيل' })],
      run: function (v) {
        var r = competitorAnalysisTemplate(v.mine, v.competitors, v.criteria);
        return { text: r.text, filename: 'competitor-analysis.txt',
          note: 'ده قالب جدول فاضي — الأداة مبتعرفش منافسيك ومبتخترعش بيانات عنهم. املا الخانات من بحثك الحقيقي (أسعارهم المعلنة، تقييمات عملائهم، تجربتك).' };
      } },
    { id: 'inventory-turnover-calculator', cat: 'biz', name: 'حاسبة دوران المخزون', desc: 'مخزونك بيلف كام مرة في السنة وبيقعد كام يوم، من تكلفة البضاعة المباعة ومتوسط المخزون.',
      keywords: 'inventory turnover days in inventory stock دوران مخزون أيام بقاء بضاعة تكلفة مباعة',
      fields: [F('cogs', 'تكلفة البضاعة المباعة في السنة', 'number', { value: 600000, min: 0, step: 'any' }),
        F('begin', 'قيمة مخزون أول الفترة', 'number', { value: 120000, min: 0, step: 'any' }),
        F('end', 'قيمة مخزون آخر الفترة (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'فاضي يعني زي أول الفترة' })],
      run: function (v) {
        var r = inventoryTurnoverCalc(v.cogs, v.begin, v.end);
        return { text: 'متوسط المخزون: ' + fmt(r.averageInventory) +
          '\nمعدل دوران المخزون: ' + fmt(r.turnover) + ' مرة في السنة' +
          '\nأيام بقاء المخزون: حوالي ' + fmt(r.daysInInventory, 0) + ' يوم (' + fmt(r.monthsInInventory, 1) + ' شهر)',
          filename: 'inventory-turnover.txt',
          note: 'الدوران الأعلى يعني بضاعتك بتتحرك أسرع وفلوسك مش محبوسة في المخزن — قارنه بمتوسط مجالك مش برقم عام.' };
      } },
    { id: 'customer-acquisition-cost', cat: 'biz', name: 'حاسبة تكلفة اكتساب العميل CAC', desc: 'العميل الجديد بيكلفك كام من مصاريف التسويق والمبيعات، وبياخد كام شهر عشان يغطي تكلفته.',
      keywords: 'customer acquisition cost cac payback period تكلفة اكتساب عميل استحواذ استرداد تسويق',
      fields: [F('spend', 'إجمالي مصاريف التسويق والمبيعات في الفترة', 'number', { value: 30000, min: 0, step: 'any' }),
        F('customers', 'عدد العملاء الجدد في نفس الفترة', 'number', { value: 100, min: 0, step: 'any' }),
        F('revenue', 'إيراد العميل الواحد شهريًا (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 200' }),
        F('margin', 'هامش الربح الإجمالي % (اختياري)', 'number', { min: 0, max: 100, step: 'any', placeholder: 'مثال: 40' })],
      run: function (v) {
        var r = customerAcquisitionCostCalc(v.spend, v.customers, v.revenue, v.margin);
        var text = 'تكلفة اكتساب العميل CAC: ' + fmt(r.cac) +
          '\n(من ' + fmt(r.totalSpend) + ' مصاريف جابت ' + fmt(r.newCustomers, 0) + ' عميل جديد)';
        if (r.paybackMonths != null) {
          text += '\n------------------------\nفترة الاسترداد: حوالي ' + fmt(r.paybackMonths, 1) + ' شهر' +
            (r.paybackIsRevenueOnly ? ' (على أساس الإيراد — اكتب هامش الربح عشان فترة استرداد الربح الحقيقية)' :
              ' (على أساس ربح شهري ' + fmt(r.monthlyProfitPerCustomer) + ' من العميل)');
        }
        return { text: text, filename: 'cac.txt',
          note: r.paybackMonths == null ? 'اكتب إيراد العميل الشهري عشان نحسب فترة الاسترداد.' : 'قارن فترة الاسترداد بعمر العميل المتوقع عندك — لو العميل بيمشي قبل ما يغطي تكلفته، فيه خسارة.' };
      } },
    { id: 'churn-rate-calculator', cat: 'biz', name: 'حاسبة معدل فقد العملاء', desc: 'نسبة العملاء اللي بتفقدهم كل شهر وسنة، ونسبة الاحتفاظ ومتوسط عمر العميل عندك.',
      keywords: 'churn rate retention customer loss معدل فقد عملاء تسرب احتفاظ اشتراكات إلغاء',
      fields: [F('start', 'عدد العملاء أول الشهر', 'number', { value: 1000, min: 0, step: 'any' }),
        F('lost', 'العملاء اللي فقدتهم خلال الشهر', 'number', { value: 50, min: 0, step: 'any' }),
        F('gained', 'العملاء الجدد خلال الشهر (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 80' })],
      run: function (v) {
        var r = churnRateCalc(v.start, v.lost, v.gained);
        var text = 'معدل الفقد الشهري: ' + fmt(r.monthlyChurnPercent) + '%' +
          '\nنسبة الاحتفاظ: ' + fmt(r.retentionPercent) + '%' +
          '\nمعدل الفقد السنوي (لو استمر نفس المعدل): ' + fmt(r.annualChurnPercent) + '%' +
          '\nعملاء آخر الشهر: ' + fmt(r.endCustomers, 0);
        if (r.avgLifetimeMonths != null) text += '\nمتوسط عمر العميل المتوقع: حوالي ' + fmt(r.avgLifetimeMonths, 1) + ' شهر';
        return { text: text, filename: 'churn-rate.txt',
          note: 'المعدل السنوي مركّب من الشهري (مش الشهري × 12) — فقد 5% شهريًا يعني حوالي 46% سنويًا.' };
      } },
    { id: 'nps-calculator', cat: 'biz', name: 'حاسبة مؤشر NPS', desc: 'صافي نقاط الترويج من المروجين والمحايدين والمنتقدين في استبيان «هتوصي بينا قد إيه؟».',
      keywords: 'nps net promoter score survey promoters detractors مؤشر ترويج رضا عملاء استبيان مروجين منتقدين',
      fields: [F('promoters', 'المروجون (قيّموا 9 أو 10)', 'number', { value: 120, min: 0, step: 'any' }),
        F('passives', 'المحايدون (قيّموا 7 أو 8)', 'number', { value: 50, min: 0, step: 'any' }),
        F('detractors', 'المنتقدون (قيّموا من 0 لـ6)', 'number', { value: 30, min: 0, step: 'any' })],
      run: function (v) {
        var r = npsCalc(v.promoters, v.passives, v.detractors);
        return { text: 'إجمالي الردود: ' + fmt(r.total, 0) +
          '\nالمروجون: ' + fmt(r.promotersPercent, 1) + '% · المحايدون: ' + fmt(r.passivesPercent, 1) + '% · المنتقدون: ' + fmt(r.detractorsPercent, 1) + '%' +
          '\n------------------------\nNPS = ' + fmt(r.nps, 0) + ' (من -100 لـ+100)\n' + r.label,
          filename: 'nps.txt',
          note: r.smallSample ? 'عدد الردود أقل من 30 — النتيجة مؤشر أولي بس وبتتأثر جدًا بكل رد جديد.' : 'NPS بيقيس نية التوصية بس — اقرأ تعليقات المنتقدين عشان تعرف تصلح إيه فعلًا.' };
      } },
    { id: 'ab-test-significance', cat: 'biz', name: 'حاسبة دلالة اختبار A/B (تقريبية)', desc: 'هل فرق التحويل بين نسختين حقيقي ولا صدفة؟ اختبار z تقريبي لنسبتين مع تحذير حجم العينة.',
      keywords: 'ab test significance z test p value conversion دلالة اختبار مقارنة نسختين تحويل إحصاء عينة',
      fields: [F('visitorsA', 'زوار النسخة A', 'number', { value: 2000, min: 0, step: 'any' }),
        F('conversionsA', 'تحويلات النسخة A', 'number', { value: 200, min: 0, step: 'any' }),
        F('visitorsB', 'زوار النسخة B', 'number', { value: 2000, min: 0, step: 'any' }),
        F('conversionsB', 'تحويلات النسخة B', 'number', { value: 250, min: 0, step: 'any' })],
      run: function (v) {
        var r = abTestSignificance(v.visitorsA, v.conversionsA, v.visitorsB, v.conversionsB);
        var lines = ['نسبة تحويل A: ' + fmt(r.rateAPercent) + '% (' + fmt(r.conversionsA, 0) + ' من ' + fmt(r.visitorsA, 0) + ')',
          'نسبة تحويل B: ' + fmt(r.rateBPercent) + '% (' + fmt(r.conversionsB, 0) + ' من ' + fmt(r.visitorsB, 0) + ')',
          'الفرق: ' + fmt(r.absoluteDiffPercent) + ' نقطة مئوية' +
            (r.relativeUpliftPercent != null ? ' (تغيّر نسبي ' + fmt(r.relativeUpliftPercent, 1) + '%)' : ''),
          '------------------------',
          'قيمة z: ' + fmt(r.zScore) + ' · قيمة p التقريبية: ' + fmt(r.pValue, 4) +
            ' · الثقة التقريبية: ' + fmt(r.confidencePercent, 1) + '%'];
        lines.push(r.significant95
          ? 'النتيجة دالة إحصائيًا عند مستوى 95% تقريبًا — النسخة ' + r.winner + ' متفوقة والفرق غالبًا مش صدفة.'
          : 'الفرق مش دال إحصائيًا عند 95% — كمّل الاختبار بعينة أكبر قبل ما تحكم.');
        return { text: lines.join('\n'), filename: 'ab-test.txt',
          note: 'ده اختبار z تقريبي لنسبتين بافتراض عينات كبيرة وتوزيع عشوائي سليم' +
            (r.smallSample ? ' — وحجم عينتك صغير، فالنتيجة إرشادية بس وممكن تتقلب بسرعة.' : '.') +
            ' متوقفش الاختبار بدري أول ما النتيجة تعجبك.' };
      } },
    { id: 'social-engagement-rate', cat: 'biz', name: 'حاسبة معدل تفاعل السوشيال', desc: 'معدل تفاعل منشورك من الإعجاب والتعليقات والمشاركات والحفظ، بالنسبة للمتابعين والوصول.',
      keywords: 'social engagement rate followers reach likes comments معدل تفاعل سوشيال متابعين وصول إعجاب تعليقات مشاركات',
      fields: [F('likes', 'الإعجاب', 'number', { value: 800, min: 0, step: 'any' }),
        F('comments', 'التعليقات', 'number', { value: 60, min: 0, step: 'any' }),
        F('shares', 'المشاركات', 'number', { value: 40, min: 0, step: 'any' }),
        F('saves', 'الحفظ', 'number', { value: 100, min: 0, step: 'any' }),
        F('followers', 'عدد المتابعين', 'number', { value: 20000, min: 0, step: 'any' }),
        F('reach', 'وصول المنشور (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 15000' })],
      run: function (v) {
        var r = socialEngagementRate(v.likes, v.comments, v.shares, v.saves, v.followers, v.reach);
        var text = 'إجمالي التفاعل: ' + fmt(r.totalEngagements, 0) +
          '\nمعدل التفاعل بالنسبة للمتابعين: ' + fmt(r.rateByFollowersPercent) + '%';
        if (r.rateByReachPercent != null) text += '\nمعدل التفاعل بالنسبة للوصول: ' + fmt(r.rateByReachPercent) + '%';
        return { text: text, filename: 'engagement-rate.txt',
          note: r.rateByReachPercent == null ? 'اكتب وصول المنشور عشان معدل أدق — معدل المتابعين بيقل كل ما حسابك يكبر حتى لو المحتوى ثابت.' : 'معدل الوصول أدق لمقارنة منشوراتك ببعضها، ومعدل المتابعين أنسب لمقارنة حسابات مختلفة.' };
      } },
    { id: 'whatsapp-broadcast-template', cat: 'biz', name: 'قالب رسائل واتساب أعمال', desc: 'قالب رسالة جاهز بمتغيرات {{1}} لمدير قوالب واتساب — قالب للنسخ بس، مش أداة إرسال.',
      keywords: 'whatsapp business broadcast template message variables قالب رسائل واتساب أعمال بث متغيرات عرض ترحيب تذكير',
      fields: [SEL('kind', 'نوع الرسالة', [OPT('offer', 'عرض خاص'), OPT('welcome', 'ترحيب بعميل جديد'),
          OPT('reminder', 'تذكير بموعد أو طلب'), OPT('abandoned', 'متابعة طلب غير مكتمل'),
          OPT('newProduct', 'إعلان منتج أو خدمة جديدة')], 'offer'),
        F('business', 'اسم مشروعك (للمثال)', 'text', { placeholder: 'مثال: متجر النور' }),
        F('detail', 'التفصيلة الأساسية (العرض / المنتج / الموعد)', 'text', { wide: true, placeholder: 'مثال: خصم 20% على كل التشكيلة' }),
        F('extra', 'تفصيلة إضافية (تاريخ الانتهاء / الموعد)', 'text', { placeholder: 'مثال: آخر الشهر' })],
      run: function (v) {
        var r = whatsappBroadcastTemplate(v.kind, v.business, v.detail, v.extra);
        return { text: r.text, filename: 'whatsapp-template.txt',
          note: 'ده قالب نصي للنسخ بس — الأداة مبتبعتش رسائل لأي حد. رسائل واتساب التسويقية محتاجة قالب معتمد من واتساب وموافقة مسبقة من العميل على استقبالها.' };
      } },
    { id: 'shipping-cost-calculator', cat: 'biz', name: 'حاسبة تكلفة الشحن بالمناطق', desc: 'تكلفة شحن شحنتك لكل منطقة من أسعارك انت: سعر أساسي ووزن مشمول وسعر الكيلو الإضافي.',
      keywords: 'shipping cost calculator zones weight delivery تكلفة شحن مناطق وزن كيلو توصيل أسعار',
      fields: [F('weight', 'وزن الشحنة بالكيلو', 'number', { value: 2.5, min: 0, step: 'any' }),
        F('zones', 'المناطق — كل منطقة في سطر: المنطقة, السعر الأساسي, وزن مشمول, سعر الكيلو الإضافي', 'textarea',
          { wide: true, value: 'القاهرة, 60, 1, 10\nالإسكندرية, 75, 1, 12\nالصعيد, 95, 1, 15',
            hint: 'الوزن المشمول وسعر الكيلو الإضافي اختياريين — الافتراضي كيلو واحد مشمول' })],
      run: function (v) {
        var r = shippingCostCalc(v.weight, v.zones);
        var lines = ['وزن الشحنة: ' + fmt(r.weightKg) + ' كيلو', '------------------------'];
        r.zones.forEach(function (z) {
          lines.push(z.name + ': ' + fmt(z.total) +
            ' (أساسي ' + fmt(z.basePrice) + ' يشمل ' + fmt(z.includedKg) + ' كيلو' +
            (z.extraKg > 0 ? ' + ' + fmt(z.extraKg, 0) + ' كيلو إضافي × ' + fmt(z.perExtraKg) + ' = ' + fmt(z.extraCost) : ' — من غير وزن إضافي') + ')');
        });
        lines.push('------------------------', 'أرخص منطقة: ' + r.cheapest.name + ' بـ' + fmt(r.cheapest.total));
        return { text: lines.join('\n'), filename: 'shipping-cost.txt',
          note: 'الوزن الإضافي بيتحسب مقربًا لأقرب كيلو كامل لفوق، والأسعار من إدخالك انت — راجعها مع شركة الشحن قبل ما تعلنها للعملاء.' };
      } },
    { id: 'project-timeline-estimator', cat: 'biz', name: 'تقدير مدة مشروع PERT', desc: 'مدة كل مهمة من تقدير متفائل ومحتمل ومتشائم، وإجمالي المشروع مع نطاق ثقة تقريبي.',
      keywords: 'project timeline estimator pert optimistic pessimistic تقدير مدة مشروع مهام متفائل متشائم جدول زمني',
      fields: [F('tasks', 'المهام — كل مهمة في سطر: الاسم, متفائل, محتمل, متشائم (بالأيام)', 'textarea',
        { wide: true, value: 'التصميم, 3, 5, 9\nالتطوير, 7, 10, 18\nالمراجعة والتسليم, 2, 3, 6',
          hint: 'مثال: التصميم, 3, 5, 9 — يعني أسرع حاجة 3 أيام وغالبًا 5 وأسوأ حاجة 9' })],
      run: function (v) {
        var r = projectTimelinePert(v.tasks);
        var lines = r.tasks.map(function (t) {
          return t.name + ': متوقع ' + fmt(t.expected, 1) + ' يوم (متفائل ' + fmt(t.optimistic) +
            ' · محتمل ' + fmt(t.mostLikely) + ' · متشائم ' + fmt(t.pessimistic) + ')';
        });
        lines.push('------------------------',
          'المدة المتوقعة للمشروع كله: حوالي ' + fmt(r.totalExpected, 1) + ' يوم',
          'نطاق تقريبي بثقة 68%: من ' + fmt(r.range68[0], 1) + ' لـ' + fmt(r.range68[1], 1) + ' يوم',
          'نطاق تقريبي بثقة 95%: من ' + fmt(r.range95[0], 1) + ' لـ' + fmt(r.range95[1], 1) + ' يوم',
          'أسرع سيناريو كلي: ' + fmt(r.optimisticTotal) + ' يوم · أسوأ سيناريو كلي: ' + fmt(r.pessimisticTotal) + ' يوم');
        return { text: lines.join('\n'), filename: 'project-timeline.txt',
          note: 'التقدير ده بيفترض المهام ماشية ورا بعضها بالتسلسل — لو مهام بتتنفذ بالتوازي، المدة الفعلية أقل. النطاقات تقريبية بمعادلة PERT.' };
      } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'biz', TOOLS: TOOLS, logic: {
    vatCalc, discountCalc, profitMargin, installmentCalc, utmBuild, whatsappLink, hashtagGenerate, invoiceGenerate, salaryCalc, compoundSavings, breakEvenCalc, roiCalc, unitPriceCompare, meetingCostCalc, contentPlanGenerate, captionCounter, emailSignatureGenerate, workingDaysCalc, overtimeCalc
    , quotationGenerate, receiptGenerate, freelancePricing, platformCommissionCalc, clientReplyTemplate, compoundDiscountCalc, psychologicalPricing, cashflowForecast, contractTemplateGenerate, productMarginAnalyze, reorderPointCalc, customerLtvCalc, conversionFunnelCalc, adBudgetPlan
, ecommerceProductPricing, adsMetricsCalc, monthlyMarketingPlanTemplate, arabicBusinessNameGenerate, competitorAnalysisTemplate, inventoryTurnoverCalc, customerAcquisitionCostCalc, churnRateCalc, npsCalc, abTestSignificance, socialEngagementRate, whatsappBroadcastTemplate, shippingCostCalc, projectTimelinePert
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
