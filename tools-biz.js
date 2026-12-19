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
  /* ================= batch 400: biz ================= */

  /* ---- QR code generator: byte-mode encoder written from scratch ----
     Versions 1-10, EC levels L/M/Q/H, UTF-8 payload, mask chosen by the
     four standard penalty rules. Everything runs locally; the payload
     (including a Wi-Fi password) never leaves the device. */
  var QR_EC_TABLE = {
    /* version -> level -> [ecCodewordsPerBlock, [[blocks, dataCwPerBlock], ...]] */
    1: { L: [7, [[1, 19]]], M: [10, [[1, 16]]], Q: [13, [[1, 13]]], H: [17, [[1, 9]]] },
    2: { L: [10, [[1, 34]]], M: [16, [[1, 28]]], Q: [22, [[1, 22]]], H: [28, [[1, 16]]] },
    3: { L: [15, [[1, 55]]], M: [26, [[1, 44]]], Q: [18, [[2, 17]]], H: [22, [[2, 13]]] },
    4: { L: [20, [[1, 80]]], M: [18, [[2, 32]]], Q: [26, [[2, 24]]], H: [16, [[4, 9]]] },
    5: { L: [26, [[1, 108]]], M: [24, [[2, 43]]], Q: [18, [[2, 15], [2, 16]]], H: [22, [[2, 11], [2, 12]]] },
    6: { L: [18, [[2, 68]]], M: [16, [[4, 27]]], Q: [24, [[4, 19]]], H: [28, [[4, 15]]] },
    7: { L: [20, [[2, 78]]], M: [18, [[4, 31]]], Q: [18, [[2, 14], [4, 15]]], H: [26, [[4, 13], [1, 14]]] },
    8: { L: [24, [[2, 97]]], M: [22, [[2, 38], [2, 39]]], Q: [22, [[4, 18], [2, 19]]], H: [26, [[4, 14], [2, 15]]] },
    9: { L: [30, [[2, 116]]], M: [22, [[3, 36], [2, 37]]], Q: [20, [[4, 16], [4, 17]]], H: [24, [[4, 12], [4, 13]]] },
    10: { L: [18, [[2, 68], [2, 69]]], M: [26, [[4, 43], [1, 44]]], Q: [24, [[6, 19], [2, 20]]], H: [28, [[6, 15], [2, 16]]] }
  };
  var QR_ALIGN_CENTERS = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34],
    7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50]
  };
  var QR_REMAINDER_BITS = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 0, 8: 0, 9: 0, 10: 0 };
  var QR_FORMAT_EC_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  var QR_GF_EXP = [], QR_GF_LOG = [];
  (function qrInitGf() {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      QR_GF_EXP[i] = x; QR_GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) QR_GF_EXP[j] = QR_GF_EXP[j - 255];
  })();
  function qrGfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]];
  }
  function qrRsGenerator(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = new Array(poly.length + 1).fill(0);
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= qrGfMul(poly[j], QR_GF_EXP[i]); /* multiply by (x - a^i) */
        next[j + 1] ^= poly[j];
      }
      poly = next;
    }
    return poly; /* coefficients low-degree first, leading 1 last */
  }
  function qrRsRemainder(data, ecLen) {
    var gen = qrRsGenerator(ecLen); /* gen[ecLen] === 1 */
    var rem = new Array(ecLen).fill(0);
    data.forEach(function (byte) {
      var factor = byte ^ rem.shift();
      rem.push(0);
      if (factor !== 0) {
        for (var i = 0; i < ecLen; i++) rem[i] ^= qrGfMul(gen[ecLen - 1 - i], factor);
      }
    });
    return rem;
  }
  function qrUtf8Bytes(text) {
    var bytes = [];
    for (var i = 0; i < text.length; i++) {
      var cp = text.codePointAt(i);
      if (cp > 0xffff) i++;
      if (cp < 0x80) bytes.push(cp);
      else if (cp < 0x800) bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
      else if (cp < 0x10000) bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      else bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    }
    return bytes;
  }
  function qrDataCapacity(version, ecLevel) {
    var groups = QR_EC_TABLE[version][ecLevel][1];
    return groups.reduce(function (s, g) { return s + g[0] * g[1]; }, 0);
  }
  function qrEncodeCodewords(bytes, version, ecLevel) {
    var capacity = qrDataCapacity(version, ecLevel);
    var bits = [];
    function pushBits(value, length) {
      for (var i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    }
    pushBits(0x4, 4); /* byte mode */
    pushBits(bytes.length, version >= 10 ? 16 : 8);
    bytes.forEach(function (b) { pushBits(b, 8); });
    var capBits = capacity * 8;
    var terminator = Math.min(4, capBits - bits.length);
    for (var t = 0; t < terminator; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var data = [];
    for (var i = 0; i < bits.length; i += 8) {
      var byte = 0;
      for (var j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      data.push(byte);
    }
    var padBytes = [0xec, 0x11], p = 0;
    while (data.length < capacity) data.push(padBytes[p++ % 2]);
    /* split into blocks, compute EC per block, interleave */
    var spec = QR_EC_TABLE[version][ecLevel];
    var ecLen = spec[0], blocks = [], offset = 0;
    spec[1].forEach(function (group) {
      for (var b = 0; b < group[0]; b++) {
        var blockData = data.slice(offset, offset + group[1]);
        offset += group[1];
        blocks.push({ data: blockData, ec: qrRsRemainder(blockData, ecLen) });
      }
    });
    var out = [];
    var maxData = Math.max.apply(null, blocks.map(function (b) { return b.data.length; }));
    for (var d = 0; d < maxData; d++) {
      blocks.forEach(function (b) { if (d < b.data.length) out.push(b.data[d]); });
    }
    for (var e = 0; e < ecLen; e++) {
      blocks.forEach(function (b) { out.push(b.ec[e]); });
    }
    return out;
  }
  function qrFormatBits(ecLevel, mask) {
    var data = (QR_FORMAT_EC_BITS[ecLevel] << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }
  function qrVersionBits(version) {
    var rem = version;
    for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    return (version << 12) | rem;
  }
  function qrMaskBit(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return (r * c) % 2 + (r * c) % 3 === 0;
      case 6: return ((r * c) % 2 + (r * c) % 3) % 2 === 0;
      case 7: return ((r + c) % 2 + (r * c) % 3) % 2 === 0;
    }
    return false;
  }
  function qrPenalty(m) {
    var size = m.length, penalty = 0, r, c, run, color;
    function linePenalty(line) {
      var p = 0, runLen = 1;
      for (var i = 1; i < line.length; i++) {
        if (line[i] === line[i - 1]) runLen++;
        else { if (runLen >= 5) p += runLen - 2; runLen = 1; }
      }
      if (runLen >= 5) p += runLen - 2;
      return p;
    }
    for (r = 0; r < size; r++) {
      penalty += linePenalty(m[r]);
      var col = [];
      for (c = 0; c < size; c++) col.push(m[c][r]);
      penalty += linePenalty(col);
    }
    for (r = 0; r < size - 1; r++) {
      for (c = 0; c < size - 1; c++) {
        if (m[r][c] === m[r][c + 1] && m[r][c] === m[r + 1][c] && m[r][c] === m[r + 1][c + 1]) penalty += 3;
      }
    }
    var patA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    var patB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    function matchesAt(line, i, pat) {
      for (var k = 0; k < 11; k++) if (line[i + k] !== pat[k]) return false;
      return true;
    }
    for (r = 0; r < size; r++) {
      var colLine = [];
      for (c = 0; c < size; c++) colLine.push(m[c][r]);
      for (c = 0; c + 11 <= size; c++) {
        if (matchesAt(m[r], c, patA) || matchesAt(m[r], c, patB)) penalty += 40;
        if (matchesAt(colLine, c, patA) || matchesAt(colLine, c, patB)) penalty += 40;
      }
    }
    var dark = 0;
    m.forEach(function (row) { row.forEach(function (v) { dark += v; }); });
    var percent = dark * 100 / (size * size);
    penalty += Math.floor(Math.abs(percent - 50) / 5) * 10;
    return penalty;
  }
  function qrBuildMatrix(codewords, version, ecLevel, mask) {
    var size = version * 4 + 17;
    var m = [], reserved = [];
    for (var i = 0; i < size; i++) {
      m.push(new Array(size).fill(0));
      reserved.push(new Array(size).fill(false));
    }
    function set(r, c, v) { m[r][c] = v; reserved[r][c] = true; }
    function finder(top, left) {
      for (var dr = -1; dr <= 7; dr++) {
        for (var dc = -1; dc <= 7; dc++) {
          var r = top + dr, c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          var dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          set(r, c, dist !== 2 && dist !== 4 ? 1 : 0);
        }
      }
    }
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    for (var t = 8; t < size - 8; t++) {
      set(6, t, t % 2 === 0 ? 1 : 0);
      set(t, 6, t % 2 === 0 ? 1 : 0);
    }
    var centers = QR_ALIGN_CENTERS[version];
    centers.forEach(function (cr) {
      centers.forEach(function (cc) {
        var first = centers[0], last = centers[centers.length - 1];
        if ((cr === first && cc === first) || (cr === first && cc === last) ||
            (cr === last && cc === first)) return; /* overlaps a finder pattern */
        for (var dr = -2; dr <= 2; dr++) {
          for (var dc = -2; dc <= 2; dc++) {
            set(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1 ? 1 : 0);
          }
        }
      });
    });
    /* reserve format-info cells (values written after masking) */
    for (var f = 0; f < 9; f++) {
      if (!reserved[8][f]) set(8, f, 0);
      if (!reserved[f][8]) set(f, 8, 0);
    }
    for (var f2 = 0; f2 < 8; f2++) {
      set(8, size - 1 - f2, 0);
      set(size - 1 - f2, 8, 0);
    }
    set(size - 8, 8, 1); /* dark module */
    if (version >= 7) {
      var vbits = qrVersionBits(version);
      for (var vb = 0; vb < 18; vb++) {
        var bit = (vbits >>> vb) & 1;
        set(Math.floor(vb / 3), size - 11 + (vb % 3), bit);
        set(size - 11 + (vb % 3), Math.floor(vb / 3), bit);
      }
    }
    /* data placement: two-column zigzag from bottom-right, skipping column 6 */
    var bits = [];
    codewords.forEach(function (byte) {
      for (var b = 7; b >= 0; b--) bits.push((byte >>> b) & 1);
    });
    for (var rb = 0; rb < QR_REMAINDER_BITS[version]; rb++) bits.push(0);
    var idx = 0, upward = true;
    for (var col = size - 1; col > 0; col -= 2) {
      if (col === 6) col = 5;
      for (var step = 0; step < size; step++) {
        var row = upward ? size - 1 - step : step;
        for (var dc2 = 0; dc2 < 2; dc2++) {
          var c2 = col - dc2;
          if (reserved[row][c2]) continue;
          var bit2 = idx < bits.length ? bits[idx++] : 0;
          if (qrMaskBit(mask, row, c2)) bit2 ^= 1;
          m[row][c2] = bit2;
        }
      }
      upward = !upward;
    }
    /* format information, both copies */
    var fmtBits = qrFormatBits(ecLevel, mask);
    function fmtBit(i) { return (fmtBits >>> i) & 1; }
    var positionsA = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
    positionsA.forEach(function (pos, i) { m[pos[0]][pos[1]] = fmtBit(14 - i); });
    for (var fb = 0; fb < 7; fb++) m[size - 1 - fb][8] = fmtBit(14 - fb);
    for (var fb2 = 0; fb2 < 8; fb2++) m[8][size - 8 + fb2] = fmtBit(7 - fb2);
    m[size - 8][8] = 1; /* dark module stays dark */
    return m;
  }
  function qrEncodeMatrix(text, ecLevel) {
    var payload = String(text == null ? '' : text);
    if (!payload) err('اكتب المحتوى اللي هيتحول لـQR الأول.');
    var level = String(ecLevel || 'M').toUpperCase();
    if (!QR_FORMAT_EC_BITS.hasOwnProperty(level)) err('اختر مستوى تصحيح الخطأ من القائمة (L أو M أو Q أو H).');
    var bytes = qrUtf8Bytes(payload);
    var version = 0;
    for (var v = 1; v <= 10; v++) {
      var headerBits = 4 + (v >= 10 ? 16 : 8);
      if (headerBits + bytes.length * 8 <= qrDataCapacity(v, level) * 8) { version = v; break; }
    }
    if (!version) {
      var maxBytes = Math.floor((qrDataCapacity(10, level) * 8 - 20) / 8);
      err('المحتوى طويل زيادة على QR بمستوى تصحيح ' + level + ' — الحد الأقصى هنا حوالي ' +
        fmt(maxBytes, 0) + ' بايت (الحرف العربي بياخد بايتين). قصّر النص أو اختر مستوى تصحيح أقل.');
    }
    var codewords = qrEncodeCodewords(bytes, version, level);
    var best = null;
    for (var mask = 0; mask < 8; mask++) {
      var matrix = qrBuildMatrix(codewords, version, level, mask);
      var score = qrPenalty(matrix);
      if (!best || score < best.score) best = { matrix: matrix, mask: mask, score: score };
    }
    return {
      payload: payload, ecLevel: level, version: version, mask: best.mask,
      size: version * 4 + 17, modules: best.matrix, byteLength: bytes.length
    };
  }
  function qrEscapeWifi(value) {
    return String(value).replace(/([\\;,:"'])/g, '\\$1');
  }
  function qrPayloadBuild(type, fields) {
    var f = fields || {};
    if (type === 'url') {
      var url = bizCapText(f.url, 1000, 'الرابط', true);
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'https://' + url;
      var parsed;
      try { parsed = new URL(url); } catch (e) { err('الرابط مش صالح — اكتبه بصيغة زي example.com أو https://example.com/page'); }
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        err('الرابط لازم يبدأ بـ http أو https.');
      }
      return parsed.href;
    }
    if (type === 'whatsapp') {
      var digits = String(f.phone || '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
        .replace(/\D/g, '');
      if (digits.length < 8 || digits.length > 15) {
        err('اكتب رقم واتساب دولي صحيح من 8 لـ15 رقم — بكود الدولة ومن غير + أو صفر في الأول، مثال: 201012345678');
      }
      var msg = bizCapText(f.message, 500, 'نص الرسالة', false);
      return 'https://wa.me/' + digits + (msg ? '?text=' + encodeURIComponent(msg) : '');
    }
    if (type === 'wifi') {
      var ssid = bizCapText(f.ssid, 64, 'اسم شبكة الواي فاي', true);
      var security = String(f.security || 'WPA').toUpperCase();
      if (['WPA', 'WEP', 'NOPASS'].indexOf(security) < 0) err('اختر نوع حماية الواي فاي من القائمة.');
      var password = bizCapText(f.password, 128, 'باسورد الواي فاي', false);
      if (security !== 'NOPASS' && !password) err('اكتب باسورد الواي فاي، أو اختر «من غير باسورد» لو الشبكة مفتوحة.');
      var payload = 'WIFI:T:' + security + ';S:' + qrEscapeWifi(ssid) + ';';
      if (security !== 'NOPASS') payload += 'P:' + qrEscapeWifi(password) + ';';
      if (f.hidden) payload += 'H:true;';
      return payload + ';';
    }
    if (type === 'text') return bizCapText(f.text, 2000, 'النص', true);
    err('اختر نوع محتوى الـQR من القائمة.');
  }
  function qrCustomRun(ctx, v) {
    var payload = qrPayloadBuild(v.type, v);
    var qr = qrEncodeMatrix(payload, v.ecLevel);
    var quiet = 4, scale = Math.max(4, Math.floor(760 / (qr.size + quiet * 2)));
    var px = (qr.size + quiet * 2) * scale;
    var canvas = document.createElement('canvas');
    canvas.width = px; canvas.height = px;
    var c = canvas.getContext('2d');
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, px, px);
    c.fillStyle = '#000000';
    for (var r = 0; r < qr.size; r++) {
      for (var col = 0; col < qr.size; col++) {
        if (qr.modules[r][col]) c.fillRect((col + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
    ctx.canvasToResult(canvas, 'image/png', '-qr', null,
      'المحتوى: ' + payload + '\nإصدار QR رقم ' + qr.version + ' (' + qr.size + '×' + qr.size +
      ' مربع) بمستوى تصحيح خطأ ' + qr.ecLevel + '. اتولّد محليًا على جهازك — جرّب مسحه بكاميرا الموبايل قبل الطباعة أو النشر.');
  }


  function bizLines(text, what, maxLines, example) {
    var raw = String(text == null ? '' : text);
    if (!raw.trim()) err('اكتب ' + what + ' الأول — كل عنصر في سطر. مثال: ' + example);
    if (raw.length > 20000) err(what + ' طويل زيادة — الحد الأقصى 20,000 حرف.');
    var lines = raw.split(/\r?\n/).map(function (l) { return l.trim(); })
      .filter(function (l) { return l !== ''; });
    if (lines.length > (maxLines || 50)) err('عدد الأسطر كبير زيادة — الحد الأقصى ' + (maxLines || 50) + ' سطر.');
    return lines;
  }
  function bizSplitLine(line) {
    return line.split(/[,،|؛;\t]/).map(function (p) { return p.trim(); });
  }
  function bizMoney(v, what, min) {
    return bizRange(bizNum(v, what), min == null ? 0 : min, 1000000000000,
      'خانة «' + what + '» لازم تكون رقمًا ' + ((min || 0) > 0 ? 'أكبر من صفر' : 'صفر أو أكتر') + '.');
  }
  function bizPct(v, what, max) {
    return bizRange(bizNum(v, what), 0, max == null ? 100 : max,
      'خانة «' + what + '» لازم تكون بين 0 و' + (max == null ? 100 : max) + '%.');
  }

  function saasPricingCalc(plansText, fixedMonthlyCosts, annualDiscountPercent) {
    var lines = bizLines(plansText, 'خطط الاشتراك', 20, 'الأساسية, 99, 500, 20');
    var fixed = bizRange(bizOptNum(fixedMonthlyCosts, 'التكاليف الثابتة الشهرية', 0), 0, 1000000000000,
      'التكاليف الثابتة الشهرية لازم تكون صفر أو أكتر.');
    var annualDiscount = bizRange(bizOptNum(annualDiscountPercent, 'خصم الدفع السنوي', 0), 0, 90,
      'خصم الدفع السنوي لازم يكون بين 0 و90%.');
    var plans = lines.map(function (line, idx) {
      var parts = bizSplitLine(line);
      if (parts.length !== 4) {
        err('السطر ' + (idx + 1) + ': الصيغة «اسم الخطة, السعر الشهري, عدد المشتركين, تكلفة خدمة المشترك شهريًا». مثال: الأساسية, 99, 500, 20');
      }
      var name = bizCapText(parts[0], 80, 'اسم الخطة في السطر ' + (idx + 1), true);
      var price = bizMoney(parts[1], 'سعر خطة «' + name + '»', 0.01);
      var subscribers = bizRange(bizNum(parts[2], 'مشتركو خطة «' + name + '»'), 0, 100000000,
        'عدد مشتركي «' + name + '» لازم يكون صفر أو أكتر.');
      var costPerUser = bizMoney(parts[3], 'تكلفة خدمة مشترك «' + name + '»');
      var mrr = price * subscribers;
      var variableCost = costPerUser * subscribers;
      var grossProfit = mrr - variableCost;
      return {
        name: name, price: price, subscribers: subscribers, costPerUser: costPerUser,
        mrr: mrr, variableCost: variableCost, grossProfit: grossProfit,
        grossMarginPercent: mrr > 0 ? grossProfit / mrr * 100 : null,
        annualPrice: price * 12 * (1 - annualDiscount / 100),
        annualSaving: price * 12 * annualDiscount / 100
      };
    });
    var totalSubscribers = plans.reduce(function (s, p) { return s + p.subscribers; }, 0);
    var mrr = plans.reduce(function (s, p) { return s + p.mrr; }, 0);
    var grossProfit = plans.reduce(function (s, p) { return s + p.grossProfit; }, 0);
    return {
      plans: plans, fixedMonthlyCosts: fixed, annualDiscountPercent: annualDiscount,
      totalSubscribers: totalSubscribers, mrr: mrr, arr: mrr * 12,
      grossProfit: grossProfit,
      grossMarginPercent: mrr > 0 ? grossProfit / mrr * 100 : null,
      operatingProfit: grossProfit - fixed,
      arpu: totalSubscribers > 0 ? mrr / totalSubscribers : null,
      breakEvenSubscribers: null
    };
  }

  function ltvCacAdvanced(monthlyRevenue, grossMarginPercent, monthlyChurnPercent, cac, annualDiscountPercent) {
    var revenue = bizMoney(monthlyRevenue, 'الإيراد الشهري من العميل', 0.01);
    var margin = bizPct(grossMarginPercent, 'هامش الربح الإجمالي');
    if (margin <= 0) err('هامش الربح الإجمالي لازم يكون أكبر من صفر عشان قيمة العميل تبقى ليها معنى.');
    var churn = bizPct(monthlyChurnPercent, 'معدل فقد العملاء الشهري');
    if (churn <= 0) err('معدل فقد العملاء لازم يكون أكبر من صفر — لو صفر، عمر العميل نظريًا بلا نهاية وقيمة LTV مش هتتحسب.');
    var acquisition = bizMoney(cac, 'تكلفة استحواذ العميل CAC');
    var discountAnnual = bizRange(bizOptNum(annualDiscountPercent, 'معدل الخصم السنوي', 0), 0, 100,
      'معدل الخصم السنوي لازم يكون بين 0 و100%.');
    var monthlyGrossProfit = revenue * margin / 100;
    var lifetimeMonths = 1 / (churn / 100);
    var ltv = monthlyGrossProfit * lifetimeMonths;
    var monthlyDiscount = Math.pow(1 + discountAnnual / 100, 1 / 12) - 1;
    var survival = 1 - churn / 100;
    var q = survival / (1 + monthlyDiscount);
    var discountedLtv = monthlyGrossProfit / (1 - q) * (1 / (1 + monthlyDiscount));
    /* first month's profit discounted one month, then geometric survival */
    return {
      monthlyRevenue: revenue, grossMarginPercent: margin, monthlyChurnPercent: churn,
      cac: acquisition, annualDiscountPercent: discountAnnual,
      monthlyGrossProfit: monthlyGrossProfit, lifetimeMonths: lifetimeMonths,
      ltv: ltv, discountedLtv: discountedLtv,
      ratio: acquisition > 0 ? discountedLtv / acquisition : null,
      simpleRatio: acquisition > 0 ? ltv / acquisition : null,
      paybackMonths: monthlyGrossProfit > 0 ? acquisition / monthlyGrossProfit : null
    };
  }

  function feasibilityTemplate(projectName, idea, targetCustomer, startupCost, monthlyFixed,
      pricePerUnit, variableCostPerUnit, expectedUnitsMonthly) {
    var name = bizCapText(projectName, 120, 'اسم المشروع', true);
    var ideaText = bizCapText(idea, 1000, 'فكرة المشروع', true);
    var customer = bizCapText(targetCustomer, 300, 'العميل المستهدف', true);
    var startup = bizMoney(startupCost, 'تكلفة التأسيس');
    var fixed = bizMoney(monthlyFixed, 'التكاليف الثابتة الشهرية');
    var price = bizMoney(pricePerUnit, 'سعر بيع الوحدة', 0.01);
    var variable = bizMoney(variableCostPerUnit, 'التكلفة المتغيرة للوحدة');
    var units = bizRange(bizNum(expectedUnitsMonthly, 'المبيعات المتوقعة شهريًا'), 0, 100000000,
      'المبيعات المتوقعة شهريًا لازم تكون صفر أو أكتر.');
    var contribution = price - variable;
    var breakEvenUnits = contribution > 0 ? fixed / contribution : null;
    var monthlyRevenue = price * units;
    var monthlyProfit = contribution * units - fixed;
    var paybackMonths = monthlyProfit > 0 ? startup / monthlyProfit : null;
    var lines = [
      'دراسة جدوى مبسطة (قالب) — ' + name, '',
      '1) الفكرة:', ideaText, '',
      '2) العميل المستهدف:', customer, '',
      '3) الأرقام الأساسية (من إدخالك):',
      '- تكلفة التأسيس: ' + fmt(startup),
      '- تكاليف ثابتة شهرية: ' + fmt(fixed),
      '- سعر بيع الوحدة: ' + fmt(price) + ' · تكلفتها المتغيرة: ' + fmt(variable) +
        ' · هامش مساهمة الوحدة: ' + fmt(contribution),
      '- مبيعات متوقعة: ' + fmt(units, 0) + ' وحدة شهريًا', '',
      '4) مؤشرات سريعة:',
      breakEvenUnits == null
        ? '- نقطة التعادل: مش بتتحقق — سعر البيع أقل من أو يساوي التكلفة المتغيرة، راجع التسعير الأول.'
        : '- نقطة التعادل: حوالي ' + fmt(Math.ceil(breakEvenUnits), 0) + ' وحدة شهريًا لتغطية التكاليف الثابتة.',
      '- إيراد شهري متوقع: ' + fmt(monthlyRevenue),
      '- ربح/خسارة شهرية متوقعة قبل الضرائب: ' + fmt(monthlyProfit),
      paybackMonths == null
        ? '- استرداد تكلفة التأسيس: مش بيحصل بالأرقام الحالية لأن الربح الشهري مش موجب.'
        : '- استرداد تكلفة التأسيس: حوالي ' + fmt(paybackMonths, 1) + ' شهر لو الأرقام اتحققت.', '',
      '5) أسئلة لازم تجاوبها قبل ما تبدأ:',
      '- مين المنافسين، وإيه اللي هيميزك عنهم فعلًا؟',
      '- هتوصل للعميل إزاي، وتكلفة الوصول للعميل الواحد كام؟',
      '- إيه التراخيص والاشتراطات القانونية للنشاط ده؟',
      '- أسوأ سيناريو: لو المبيعات نص المتوقع، هتستحمل كام شهر؟',
      '- إيه أول تجربة صغيرة تقدر تختبر بيها الفكرة قبل ما تصرف الكل؟'
    ];
    return {
      name: name, startupCost: startup, monthlyFixed: fixed, price: price,
      variableCost: variable, expectedUnits: units, contribution: contribution,
      breakEvenUnits: breakEvenUnits, monthlyRevenue: monthlyRevenue,
      monthlyProfit: monthlyProfit, paybackMonths: paybackMonths, text: lines.join('\n')
    };
  }

  function bizParseBrackets(text, what, example) {
    var lines = bizLines(text, what, 30, example);
    var brackets = lines.map(function (line, idx) {
      var parts = bizSplitLine(line);
      if (parts.length !== 2) {
        err('السطر ' + (idx + 1) + ': الصيغة «الحد الأعلى للشريحة, النسبة%» — واكتب * بدل الحد لآخر شريحة. مثال: ' + example);
      }
      var limitText = parts[0].trim();
      var limit = (limitText === '*' || limitText === '∞') ? Infinity
        : bizRange(bizNum(limitText, 'حد الشريحة في السطر ' + (idx + 1)), 0.01, 1000000000000,
          'حد الشريحة في السطر ' + (idx + 1) + ' لازم يكون أكبر من صفر، أو * لآخر شريحة.');
      var rate = bizPct(parts[1], 'نسبة الشريحة في السطر ' + (idx + 1));
      return { limit: limit, rate: rate };
    });
    for (var i = 1; i < brackets.length; i++) {
      if (!(brackets[i].limit > brackets[i - 1].limit)) {
        err('حدود الشرائح لازم تكون مرتبة تصاعديًا، وشريحة «*» تكون الأخيرة بس — راجع السطر ' + (i + 1) + '.');
      }
    }
    return brackets;
  }
  function bizApplyBrackets(amount, brackets) {
    var rows = [], prev = 0, total = 0;
    brackets.forEach(function (b) {
      var taxable = Math.max(0, Math.min(amount, b.limit) - prev);
      var due = taxable * b.rate / 100;
      rows.push({ from: prev, to: b.limit, rate: b.rate, taxable: taxable, due: due });
      total += due;
      prev = b.limit;
    });
    return { rows: rows, total: total, uncovered: Math.max(0, amount - prev) };
  }
  function incomeTaxBracketsCalc(annualIncome, bracketsText, exemption) {
    var income = bizMoney(annualIncome, 'الدخل السنوي');
    var exempt = bizRange(bizOptNum(exemption, 'الإعفاء السنوي', 0), 0, 1000000000000,
      'الإعفاء السنوي لازم يكون صفر أو أكتر.');
    var brackets = bizParseBrackets(bracketsText, 'شرائح الضريبة', '15000, 0');
    var taxableIncome = Math.max(0, income - exempt);
    var applied = bizApplyBrackets(taxableIncome, brackets);
    return {
      income: income, exemption: exempt, taxableIncome: taxableIncome,
      rows: applied.rows, tax: applied.total, uncovered: applied.uncovered,
      netIncome: income - applied.total,
      effectiveRatePercent: income > 0 ? applied.total / income * 100 : 0
    };
  }

  function restaurantFoodCostCalc(ingredientsText, portions, sellingPrice, targetFoodCostPercent) {
    var lines = bizLines(ingredientsText, 'مكونات الطبق', 60, 'لحم, 0.25, 320');
    var items = lines.map(function (line, idx) {
      var parts = bizSplitLine(line);
      if (parts.length !== 3) {
        err('السطر ' + (idx + 1) + ': الصيغة «المكوّن, الكمية المستخدمة, سعر وحدة الشراء». مثال: لحم, 0.25, 320 (ربع كيلو وسعر الكيلو 320)');
      }
      var name = bizCapText(parts[0], 80, 'اسم المكوّن في السطر ' + (idx + 1), true);
      var qty = bizRange(bizNum(parts[1], 'كمية «' + name + '»'), 0.0001, 1000000,
        'كمية «' + name + '» لازم تكون أكبر من صفر.');
      var unitPrice = bizMoney(parts[2], 'سعر وحدة «' + name + '»');
      return { name: name, qty: qty, unitPrice: unitPrice, cost: qty * unitPrice };
    });
    var portionCount = bizRange(bizNum(portions, 'عدد الحصص'), 1, 100000,
      'عدد الحصص لازم يكون 1 أو أكتر.');
    if (Math.floor(portionCount) !== portionCount) err('عدد الحصص لازم يكون عددًا صحيحًا.');
    var price = bizMoney(sellingPrice, 'سعر بيع الطبق', 0.01);
    var target = bizRange(bizOptNum(targetFoodCostPercent, 'نسبة تكلفة الطعام المستهدفة', 30), 1, 95,
      'نسبة تكلفة الطعام المستهدفة لازم تكون بين 1 و95%.');
    var batchCost = items.reduce(function (s, it) { return s + it.cost; }, 0);
    var costPerPortion = batchCost / portionCount;
    return {
      items: items, portions: portionCount, sellingPrice: price,
      targetFoodCostPercent: target, batchCost: batchCost,
      costPerPortion: costPerPortion,
      foodCostPercent: costPerPortion / price * 100,
      grossProfitPerPortion: price - costPerPortion,
      grossMarginPercent: (price - costPerPortion) / price * 100,
      suggestedPrice: costPerPortion / (target / 100)
    };
  }

  function productLaunchPlanTemplate(productName, audience, launchDateIso, channels, budget, goal) {
    var name = bizCapText(productName, 120, 'اسم المنتج', true);
    var aud = bizCapText(audience, 300, 'الجمهور المستهدف', true);
    var chans = bizCapText(channels, 300, 'قنوات الإطلاق', false);
    var budgetText = bizCapText(budget, 100, 'ميزانية الإطلاق', false);
    var goalText = bizCapText(goal, 300, 'هدف الإطلاق', false);
    var launch = null;
    if (String(launchDateIso || '').trim()) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(launchDateIso).trim());
      if (!m) err('اكتب تاريخ الإطلاق من خانة التاريخ بصيغة صحيحة.');
      launch = new Date(+m[1], +m[2] - 1, +m[3]);
      if (launch.getFullYear() !== +m[1] || launch.getMonth() !== +m[2] - 1 || launch.getDate() !== +m[3]) {
        err('تاريخ الإطلاق غير صالح — راجع اليوم والشهر.');
      }
    }
    function dateAt(offsetDays) {
      if (!launch) return '';
      var d = new Date(launch.getFullYear(), launch.getMonth(), launch.getDate() + offsetDays);
      return ' (' + d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear() + ')';
    }
    var phases = [
      { offset: -28, title: 'قبل الإطلاق بـ4 أسابيع — التجهيز', tasks: [
        'تثبيت مواصفات المنتج والسعر والعرض الأساسي', 'تجهيز صور ووصف المنتج وصفحة البيع',
        'تحديد مؤشر نجاح واحد واضح للإطلاق'] },
      { offset: -21, title: 'قبل الإطلاق بـ3 أسابيع — التشويق', tasks: [
        'محتوى تشويقي: المشكلة اللي المنتج بيحلها من غير ما تكشف كل حاجة',
        'جمع قائمة انتظار أو مهتمين (واتساب/بريد/متابعين)', 'تجهيز ردود على الأسئلة المتوقعة'] },
      { offset: -14, title: 'قبل الإطلاق بأسبوعين — الإثبات', tasks: [
        'تجربة المنتج على مجموعة صغيرة وجمع آرائهم', 'تجهيز إثباتات: تجارب، مقارنات، أسئلة شائعة',
        'مراجعة المخزون وطريقة الطلب والدفع والتوصيل'] },
      { offset: -7, title: 'قبل الإطلاق بأسبوع — العد التنازلي', tasks: [
        'إعلان موعد الإطلاق والعرض الافتتاحي إن وجد', 'جدولة منشورات أسبوع الإطلاق',
        'تجربة عملية الشراء كاملة بنفسك من أول ضغطة لحد التأكيد'] },
      { offset: 0, title: 'يوم الإطلاق', tasks: [
        'نشر الإعلان الرئيسي وتثبيته', 'الرد السريع على الاستفسارات والطلبات',
        'متابعة أي عطل في الطلب أو الدفع لحظة بلحظة'] },
      { offset: 7, title: 'بعد الإطلاق بأسبوع — المتابعة', tasks: [
        'جمع آراء أول العملاء والتعامل مع أي مشكلة', 'نشر محتوى من تجارب العملاء الأوائل',
        'قياس النتيجة مقابل الهدف وتعديل الرسالة أو العرض'] },
      { offset: 14, title: 'بعد الإطلاق بأسبوعين — التحسين', tasks: [
        'تحليل: أنهي قناة جابت مبيعات فعلًا؟', 'قرار: تكبير اللي نجح وإيقاف اللي منجحش',
        'خطة المحتوى والعروض للشهر اللي بعده'] }
    ];
    var lines = ['خطة إطلاق منتج (قالب) — ' + name, '',
      'الجمهور المستهدف: ' + aud];
    if (chans) lines.push('قنوات الإطلاق: ' + chans);
    if (budgetText) lines.push('ميزانية الإطلاق: ' + budgetText);
    if (goalText) lines.push('هدف الإطلاق: ' + goalText);
    if (launch) lines.push('تاريخ الإطلاق: ' + launch.getDate() + '/' + (launch.getMonth() + 1) + '/' + launch.getFullYear());
    phases.forEach(function (phase) {
      lines.push('', '## ' + phase.title + dateAt(phase.offset));
      phase.tasks.forEach(function (task) { lines.push('- [ ] ' + task); });
    });
    return { name: name, audience: aud, phases: phases, hasDate: !!launch, text: lines.join('\n') };
  }

  function retentionRepeatCalc(startCustomers, endCustomers, newCustomers, totalBuyers, repeatBuyers, totalOrders) {
    var start = bizRange(bizNum(startCustomers, 'عملاء أول الفترة'), 1, 1000000000,
      'عملاء أول الفترة لازم يكونوا 1 أو أكتر.');
    var end = bizRange(bizNum(endCustomers, 'عملاء آخر الفترة'), 0, 1000000000,
      'عملاء آخر الفترة لازم يكونوا صفر أو أكتر.');
    var fresh = bizRange(bizNum(newCustomers, 'العملاء الجدد'), 0, 1000000000,
      'العملاء الجدد لازم يكونوا صفر أو أكتر.');
    var retained = end - fresh;
    if (retained < 0) err('العملاء الجدد أكبر من عملاء آخر الفترة — راجع الأرقام، المحتفظ بيهم مينفعش يبقوا بالسالب.');
    if (retained > start) err('المحتفظ بيهم (آخر الفترة ناقص الجدد) أكبر من عملاء أول الفترة — راجع الأرقام.');
    var buyers = bizRange(bizOptNum(totalBuyers, 'إجمالي المشترين', 0), 0, 1000000000,
      'إجمالي المشترين لازم يكون صفر أو أكتر.');
    var repeat = bizRange(bizOptNum(repeatBuyers, 'مشترون كرروا الشراء', 0), 0, 1000000000,
      'مشترون كرروا الشراء لازم يكونوا صفر أو أكتر.');
    if (repeat > buyers) err('اللي كرروا الشراء مينفعش يبقوا أكتر من إجمالي المشترين.');
    var orders = bizRange(bizOptNum(totalOrders, 'إجمالي الطلبات', 0), 0, 10000000000,
      'إجمالي الطلبات لازم يكون صفر أو أكتر.');
    var retention = retained / start * 100;
    return {
      startCustomers: start, endCustomers: end, newCustomers: fresh, retained: retained,
      retentionPercent: retention, churnPercent: 100 - retention,
      totalBuyers: buyers, repeatBuyers: repeat, totalOrders: orders,
      repeatRatePercent: buyers > 0 ? repeat / buyers * 100 : null,
      ordersPerBuyer: buyers > 0 && orders > 0 ? orders / buyers : null
    };
  }

  function productDescriptionTemplate(productName, category, featuresText, audience, tone, priceText, callToAction) {
    var name = bizCapText(productName, 150, 'اسم المنتج', true);
    var cat = bizCapText(category, 100, 'تصنيف المنتج', false);
    var features = bizLines(featuresText, 'مميزات المنتج', 15, 'خامة قطن طبيعية');
    features = features.map(function (f) { return bizCapText(f.replace(/^[-•*]\s*/, ''), 200, 'ميزة', true); });
    var aud = bizCapText(audience, 200, 'الجمهور المستهدف', false);
    var toneKey = String(tone || 'friendly');
    if (['friendly', 'formal', 'sales'].indexOf(toneKey) < 0) err('اختر نبرة الوصف من القائمة.');
    var price = bizCapText(priceText, 80, 'السعر', false);
    var cta = bizCapText(callToAction, 150, 'دعوة الإجراء', false) || 'اطلب دلوقتي من الرسائل أو الموقع';
    var featureList = features.map(function (f) { return '- ' + f; }).join('\n');
    var first = features[0];
    var variants;
    if (toneKey === 'formal') {
      variants = {
        short: name + (cat ? ' — ' + cat : '') + '. ' + first + '.' +
          (aud ? ' مصمم خصيصًا لـ' + aud + '.' : ''),
        detailed: name + '\n\n' + (aud ? 'صُمم هذا المنتج ليناسب ' + aud + '، ' : '') +
          'ويجمع بين الجودة والعملية في الاستخدام اليومي.\n\nأبرز المميزات:\n' + featureList +
          (price ? '\n\nالسعر: ' + price : '') + '\n\n' + cta + '.',
        social: name + ' وصل أخيرًا.\n' + featureList + (price ? '\nالسعر: ' + price : '') + '\n' + cta + '.'
      };
    } else if (toneKey === 'sales') {
      variants = {
        short: 'لو بتدور على ' + (cat || 'منتج عملي') + ' يستاهل، ' + name + ' هو اختيارك: ' + first + '.',
        detailed: name + ' — ليه هتحبه؟\n\n' + featureList +
          '\n\n' + (aud ? 'مثالي لـ' + aud + '. ' : '') + (price ? 'وكل ده بـ' + price + ' بس. ' : '') + cta + ' قبل ما يخلص.',
        social: 'جديدنا: ' + name + '\n' + featureList + (price ? '\nبـ' + price + ' بس' : '') + '\n' + cta + '.'
      };
    } else {
      variants = {
        short: name + (cat ? ' (' + cat + ')' : '') + ' — ' + first + (aud ? '، مناسب جدًا لـ' + aud : '') + '.',
        detailed: 'تعرف على ' + name + ':\n\n' + featureList +
          (aud ? '\n\nمناسب لـ' + aud + '.' : '') + (price ? '\nالسعر: ' + price : '') + '\n\n' + cta + '.',
        social: name + '\n' + featureList + (price ? '\nالسعر: ' + price : '') + '\n' + cta + '.'
      };
    }
    var text = 'وصف منتج (قالب جاهز للتعديل) — ' + name + '\n\n' +
      '== وصف قصير ==\n' + variants.short + '\n\n' +
      '== وصف مفصّل ==\n' + variants.detailed + '\n\n' +
      '== منشور سوشيال ==\n' + variants.social;
    return { name: name, features: features, tone: toneKey, variants: variants, text: text };
  }

  function salesCommissionCalc(salesAmount, tiersText, baseSalary) {
    var sales = bizMoney(salesAmount, 'إجمالي المبيعات');
    var base = bizRange(bizOptNum(baseSalary, 'المرتب الأساسي', 0), 0, 1000000000000,
      'المرتب الأساسي لازم يكون صفر أو أكتر.');
    var tiers = bizParseBrackets(tiersText, 'شرائح العمولة', '50000, 2');
    var applied = bizApplyBrackets(sales, tiers);
    return {
      sales: sales, baseSalary: base, rows: applied.rows, commission: applied.total,
      uncovered: applied.uncovered, totalPay: base + applied.total,
      effectiveRatePercent: sales > 0 ? applied.total / sales * 100 : 0
    };
  }

  function meetingMinutesTemplate(title, dateText, attendeesText, agendaText, decisionsText, actionsText) {
    var meetingTitle = bizCapText(title, 200, 'عنوان الاجتماع', true);
    var when = bizCapText(dateText, 100, 'تاريخ ووقت الاجتماع', false);
    var attendees = bizLines(attendeesText, 'الحضور', 50, 'أحمد — مدير المشروع');
    var agenda = String(agendaText || '').trim()
      ? bizLines(agendaText, 'جدول الأعمال', 30, 'مراجعة تقدم المشروع') : [];
    var decisions = String(decisionsText || '').trim()
      ? bizLines(decisionsText, 'القرارات', 30, 'اعتماد الخطة') : [];
    var actions = [];
    if (String(actionsText || '').trim()) {
      actions = bizLines(actionsText, 'مهام المتابعة', 50, 'إرسال العرض | أحمد | الخميس')
        .map(function (line, idx) {
          var parts = line.split('|').map(function (p) { return p.trim(); });
          if (!parts[0]) err('السطر ' + (idx + 1) + ' في مهام المتابعة: اكتب المهمة على الأقل. الصيغة: المهمة | المسؤول | الموعد');
          return { task: parts[0], owner: parts[1] || '—', due: parts[2] || '—' };
        });
    }
    var lines = ['محضر اجتماع (قالب) — ' + meetingTitle];
    if (when) lines.push('التاريخ/الوقت: ' + when);
    lines.push('', 'الحضور:');
    attendees.forEach(function (a) { lines.push('- ' + a); });
    if (agenda.length) {
      lines.push('', 'جدول الأعمال:');
      agenda.forEach(function (a, i) { lines.push((i + 1) + '. ' + a); });
    }
    lines.push('', 'القرارات:');
    if (decisions.length) decisions.forEach(function (d, i) { lines.push((i + 1) + '. ' + d); });
    else lines.push('- (لسه ما اتسجلتش قرارات)');
    lines.push('', 'مهام المتابعة:');
    if (actions.length) {
      actions.forEach(function (a, i) {
        lines.push((i + 1) + '. ' + a.task + ' — المسؤول: ' + a.owner + ' — الموعد: ' + a.due);
      });
    } else lines.push('- (لسه ما اتسجلتش مهام)');
    return {
      title: meetingTitle, attendees: attendees, agenda: agenda,
      decisions: decisions, actions: actions, text: lines.join('\n')
    };
  }

  function hiringCostCalc(monthlySalary, hires, recruitmentCostPerHire, onboardingCostPerHire,
      equipmentCostPerHire, employerChargesPercent) {
    var salary = bizMoney(monthlySalary, 'المرتب الشهري', 0.01);
    var count = bizRange(bizNum(hires, 'عدد التعيينات'), 1, 10000,
      'عدد التعيينات لازم يكون بين 1 و10,000.');
    if (Math.floor(count) !== count) err('عدد التعيينات لازم يكون عددًا صحيحًا.');
    var recruitment = bizRange(bizOptNum(recruitmentCostPerHire, 'تكلفة التوظيف للفرد', 0), 0, 1000000000000,
      'تكلفة التوظيف للفرد لازم تكون صفر أو أكتر.');
    var onboarding = bizRange(bizOptNum(onboardingCostPerHire, 'تكلفة التأهيل والتدريب للفرد', 0), 0, 1000000000000,
      'تكلفة التأهيل والتدريب للفرد لازم تكون صفر أو أكتر.');
    var equipment = bizRange(bizOptNum(equipmentCostPerHire, 'تكلفة المعدات للفرد', 0), 0, 1000000000000,
      'تكلفة المعدات للفرد لازم تكون صفر أو أكتر.');
    var charges = bizRange(bizOptNum(employerChargesPercent, 'أعباء صاحب العمل الإضافية', 0), 0, 200,
      'نسبة أعباء صاحب العمل لازم تكون بين 0 و200% — ودي نسبة انت بتدخلها، مش رقم قانوني جاهز.');
    var monthlyLoaded = salary * (1 + charges / 100);
    var oneTimePerHire = recruitment + onboarding + equipment;
    var firstYearPerHire = monthlyLoaded * 12 + oneTimePerHire;
    return {
      monthlySalary: salary, hires: count, recruitmentPerHire: recruitment,
      onboardingPerHire: onboarding, equipmentPerHire: equipment,
      employerChargesPercent: charges, monthlyLoadedCost: monthlyLoaded,
      oneTimePerHire: oneTimePerHire, firstYearPerHire: firstYearPerHire,
      firstYearTotal: firstYearPerHire * count,
      annualSalaryOnly: salary * 12,
      extraOverSalaryPercent: (firstYearPerHire / (salary * 12) - 1) * 100
    };
  }

  function swotTemplate(businessName, strengthsText, weaknessesText, opportunitiesText, threatsText) {
    var name = bizCapText(businessName, 150, 'اسم النشاط أو المشروع', true);
    function items(text, what) {
      return bizLines(text, what, 20, 'مثال على عنصر').map(function (l) {
        return bizCapText(l.replace(/^[-•*]\s*/, ''), 250, what, true);
      });
    }
    var strengths = items(strengthsText, 'نقاط القوة');
    var weaknesses = items(weaknessesText, 'نقاط الضعف');
    var opportunities = items(opportunitiesText, 'الفرص');
    var threats = items(threatsText, 'التهديدات');
    function block(title, list) {
      return title + ':\n' + list.map(function (x) { return '- ' + x; }).join('\n');
    }
    var lines = [
      'تحليل SWOT (قالب) — ' + name, '',
      block('نقاط القوة (داخلية)', strengths), '',
      block('نقاط الضعف (داخلية)', weaknesses), '',
      block('الفرص (خارجية)', opportunities), '',
      block('التهديدات (خارجية)', threats), '',
      'أسئلة تحويل التحليل لخطة:',
      '- قوة × فرصة: إزاي تستغل «' + strengths[0] + '» عشان تكسب من «' + opportunities[0] + '»؟',
      '- ضعف × فرصة: إيه اللي لازم تصلّحه في «' + weaknesses[0] + '» عشان ما تفوتكش «' + opportunities[0] + '»؟',
      '- قوة × تهديد: إزاي «' + strengths[0] + '» تحميك من «' + threats[0] + '»؟',
      '- ضعف × تهديد: أخطر تركيبة عندك «' + weaknesses[0] + '» مع «' + threats[0] + '» — خطتك لتقليلها إيه؟'
    ];
    return {
      name: name, strengths: strengths, weaknesses: weaknesses,
      opportunities: opportunities, threats: threats, text: lines.join('\n')
    };
  }

  function consultantRateCalc(targetAnnualIncome, billableHoursPerWeek, weeksPerYear,
      annualExpenses, taxReservePercent) {
    var income = bizMoney(targetAnnualIncome, 'الدخل السنوي المستهدف', 0.01);
    var hoursWeek = bizRange(bizNum(billableHoursPerWeek, 'ساعات قابلة للفوترة أسبوعيًا'), 0.5, 80,
      'الساعات القابلة للفوترة أسبوعيًا لازم تكون بين نص ساعة و80 ساعة.');
    var weeks = bizRange(bizOptNum(weeksPerYear, 'أسابيع الشغل في السنة', 48), 1, 52,
      'أسابيع الشغل في السنة لازم تكون بين 1 و52.');
    var expenses = bizRange(bizOptNum(annualExpenses, 'المصاريف السنوية', 0), 0, 1000000000000,
      'المصاريف السنوية لازم تكون صفر أو أكتر.');
    var taxReserve = bizRange(bizOptNum(taxReservePercent, 'احتياطي الضرائب والرسوم', 0), 0, 90,
      'احتياطي الضرائب لازم يكون بين 0 و90% — نسبة تقديرية منك، مش حساب ضريبي رسمي.');
    var billableHoursYear = hoursWeek * weeks;
    var neededRevenue = (income + expenses) / (1 - taxReserve / 100);
    var hourly = neededRevenue / billableHoursYear;
    return {
      targetAnnualIncome: income, billableHoursPerWeek: hoursWeek, weeksPerYear: weeks,
      annualExpenses: expenses, taxReservePercent: taxReserve,
      billableHoursYear: billableHoursYear, neededRevenue: neededRevenue,
      hourlyRate: hourly, dayRate: hourly * 8, halfDayRate: hourly * 4,
      monthlyRevenueNeeded: neededRevenue / 12
    };
  }
  /* ================= batch 500: biz ================= */

  function biz500Int(v, what, min, max) {
    var n = bizNum(v, what);
    if (Math.floor(n) !== n) err('خانة «' + what + '» لازم تكون عددًا صحيحًا من غير كسور.');
    return bizRange(n, min, max, 'خانة «' + what + '» لازم تكون بين ' + fmt(min, 0) + ' و' + fmt(max, 0) + '.');
  }
  function biz500OptLines(text, what, maxLines, example) {
    if (!String(text == null ? '' : text).trim()) return [];
    return bizLines(text, what, maxLines, example).map(function (l) {
      return bizCapText(l.replace(/^[-•*]\s*/, ''), 300, what, true);
    });
  }
  function biz500Lines(text, what, maxLines, example) {
    return bizLines(text, what, maxLines, example).map(function (l) {
      return bizCapText(l.replace(/^[-•*]\s*/, ''), 300, what, true);
    });
  }

  function youtubeContentPlanTemplate(channel, niche, audience, videosPerWeek, weeks, pillarsText, goal) {
    var chan = bizCapText(channel, 120, 'اسم القناة', true);
    var topic = bizCapText(niche, 200, 'مجال القناة', true);
    var aud = bizCapText(audience, 200, 'الجمهور المستهدف', false);
    var perWeek = biz500Int(videosPerWeek, 'عدد الفيديوهات أسبوعيًا', 1, 7);
    var weekCount = biz500Int(weeks, 'عدد أسابيع الخطة', 1, 12);
    var pillars = biz500Lines(pillarsText, 'محاور المحتوى', 8, 'شروحات للمبتدئين');
    var goalText = bizCapText(goal, 300, 'هدف الفترة', false);
    var formats = ['شرح خطوة بخطوة', 'أخطاء شائعة وحلولها', 'تجربة أو قصة عملية',
      'مقارنة بين بديلين', 'إجابة عن أسئلة الجمهور', 'تحدي أو تطبيق عملي', 'ملخص وأهم الدروس'];
    var rows = [], n = 0;
    for (var w = 1; w <= weekCount; w++) {
      for (var d = 0; d < perWeek; d++) {
        n++;
        rows.push({ number: n, week: w, pillar: pillars[(n - 1) % pillars.length],
          format: formats[(n - 1) % formats.length] });
      }
    }
    var lines = ['خطة محتوى يوتيوب (قالب) — ' + chan, '',
      'المجال: ' + topic];
    if (aud) lines.push('الجمهور المستهدف: ' + aud);
    if (goalText) lines.push('هدف الفترة: ' + goalText);
    lines.push('إيقاع النشر: ' + fmt(perWeek, 0) + ' فيديو أسبوعيًا لمدة ' + fmt(weekCount, 0) +
      ' أسبوع = ' + fmt(rows.length, 0) + ' فيديو', '',
      'محاور المحتوى: ' + pillars.join(' · '), '');
    var currentWeek = 0;
    rows.forEach(function (r) {
      if (r.week !== currentWeek) { currentWeek = r.week; lines.push('## الأسبوع ' + r.week); }
      lines.push('- فيديو ' + r.number + ': [' + r.pillar + '] بصيغة «' + r.format +
        '» — العنوان المقترح: __________ | الصورة المصغرة: __________ | موعد النشر: __________');
    });
    lines.push('', 'قائمة تجهيز كل فيديو:',
      '- [ ] فكرة واحدة واضحة وعنوان يعبّر عن فايدة المشاهد',
      '- [ ] أول 30 ثانية: المشكلة والنتيجة اللي هيوصلها المشاهد',
      '- [ ] صورة مصغرة مقروءة على الموبايل ووصف وفصول زمنية',
      '- [ ] دعوة إجراء واحدة بس (اشتراك/تعليق/فيديو تالي)',
      '- [ ] بعد النشر: رد على التعليقات وسجّل المشاهدات والاحتفاظ بعد 48 ساعة');
    return { channel: chan, pillars: pillars, rows: rows, totalVideos: rows.length,
      text: lines.join('\n') };
  }

  function reelsContentCalendarTemplate(account, niche, days, pillarsText, cta) {
    var acc = bizCapText(account, 120, 'اسم الحساب أو النشاط', true);
    var topic = bizCapText(niche, 200, 'مجال المحتوى', true);
    var dayCount = biz500Int(days, 'عدد أيام التقويم', 3, 30);
    var pillars = biz500Lines(pillarsText, 'محاور الريلز', 8, 'نصائح سريعة');
    var ctaText = bizCapText(cta, 200, 'دعوة الإجراء', false);
    var hooks = ['ابدأ بالمشكلة في أول ثانيتين', 'ابدأ بالنتيجة قبل الشرح',
      'سؤال مباشر للجمهور', 'رقم أو خطأ شائع في أول جملة',
      'قبل/بعد في أول لقطة', 'اعتراف أو تجربة شخصية قصيرة',
      '«لو بتعمل كذا، وقّف» — تحذير مفيد'];
    var rows = [];
    for (var d = 1; d <= dayCount; d++) {
      rows.push({ day: d, pillar: pillars[(d - 1) % pillars.length],
        hook: hooks[(d - 1) % hooks.length] });
    }
    var lines = ['تقويم محتوى ريلز (قالب) — ' + acc, '',
      'المجال: ' + topic,
      'المدة: ' + fmt(dayCount, 0) + ' يوم · المحاور: ' + pillars.join(' · ') + ''];
    if (ctaText) lines.push('دعوة الإجراء الثابتة: ' + ctaText);
    lines.push('');
    rows.forEach(function (r) {
      lines.push('اليوم ' + r.day + ': [' + r.pillar + '] — ' + r.hook +
        ' | الفكرة: __________ | النص على الشاشة: __________ | موعد النشر: ______');
    });
    lines.push('', 'قواعد تنفيذ سريعة:',
      '- فيديو عمودي، إضاءة واضحة، ونص مقروء من غير ما يغطي وش المتكلم',
      '- ترجمة أو نص على الشاشة لأن ناس كتير بتتفرج من غير صوت',
      '- صوّر كذا ريل في جلسة واحدة وجدولهم بدل التصوير اليومي',
      '- سجّل بعد النشر: المشاهدات، الحفظ، المشاركات، والتعليقات — وكرر اللي نجح بصيغة جديدة');
    return { account: acc, pillars: pillars, rows: rows, totalDays: dayCount,
      text: lines.join('\n') };
  }

  function adsenseEarningsEstimatorManual(monthlyViews, rpm, monetizedPercent, currency) {
    var views = bizRange(bizNum(monthlyViews, 'المشاهدات الشهرية'), 0, 100000000000,
      'المشاهدات الشهرية لازم تكون صفر أو أكتر.');
    var rpmValue = bizRange(bizNum(rpm, 'RPM بإدخالك اليدوي'), 0, 100000,
      'الـRPM لازم يكون صفر أو أكتر — ودي قيمة انت بتدخلها بنفسك من حسابك أو تقديرك.');
    var pct = bizRange(bizOptNum(monetizedPercent, 'نسبة المشاهدات المؤهلة للإعلانات', 100), 0, 100,
      'نسبة المشاهدات المؤهلة لازم تكون بين 0 و100%.');
    var curr = bizCapText(currency, 30, 'العملة', false) || 'وحدة عملة';
    var eligibleViews = views * pct / 100;
    var monthly = eligibleViews / 1000 * rpmValue;
    return { monthlyViews: views, rpm: rpmValue, monetizedPercent: pct, currency: curr,
      eligibleViews: eligibleViews, monthlyEstimate: monthly,
      dailyEstimate: monthly / 30, annualEstimate: monthly * 12,
      lowScenario: monthly * 0.7, highScenario: monthly * 1.3 };
  }

  function videoDescriptionTemplate(title, summary, chaptersText, linksText, hashtagsText, cta) {
    var videoTitle = bizCapText(title, 200, 'عنوان الفيديو', true);
    var sum = bizCapText(summary, 1000, 'ملخص الفيديو', true);
    var chapters = biz500OptLines(chaptersText, 'الفصول الزمنية', 30, '00:00 المقدمة');
    chapters.forEach(function (c, i) {
      if (!/^\d{1,2}:\d{2}(:\d{2})?\s+\S/.test(c)) {
        err('السطر ' + (i + 1) + ' في الفصول الزمنية: الصيغة «00:00 عنوان الفصل».');
      }
    });
    var links = biz500OptLines(linksText, 'الروابط', 20, 'الموقع | https://example.com');
    var tagsRaw = bizCapText(hashtagsText, 500, 'الهاشتاجات', false);
    var tags = tagsRaw ? tagsRaw.split(/[\s,،]+/).filter(Boolean).map(function (t) {
      return t.charAt(0) === '#' ? t : '#' + t;
    }) : [];
    if (tags.length > 30) err('الهاشتاجات كتير زيادة — الحد الأقصى 30 هاشتاج.');
    var ctaText = bizCapText(cta, 300, 'دعوة الإجراء', false);
    var lines = [videoTitle, '', sum];
    if (ctaText) lines.push('', ctaText);
    if (chapters.length) {
      lines.push('', 'فصول الفيديو:');
      chapters.forEach(function (c) { lines.push(c); });
    }
    if (links.length) {
      lines.push('', 'روابط مفيدة:');
      links.forEach(function (l) { lines.push('- ' + l); });
    }
    if (tags.length) lines.push('', tags.join(' '));
    return { title: videoTitle, chapters: chapters, links: links, hashtags: tags,
      text: lines.join('\n') };
  }

  function interviewQuestionsTemplate(role, level, skillsText, company) {
    var job = bizCapText(role, 150, 'المسمى الوظيفي', true);
    var levels = { junior: 'مبتدئ', mid: 'متوسط الخبرة', senior: 'خبير/قيادي' };
    if (!levels[level]) err('اختر مستوى الوظيفة: مبتدئ أو متوسط الخبرة أو خبير.');
    var skills = biz500Lines(skillsText, 'المهارات المطلوبة', 12, 'إدارة الوقت');
    var comp = bizCapText(company, 150, 'اسم الشركة', false);
    var depth = level === 'junior'
      ? 'ركّز على الأساسيات وقابلية التعلم بأمثلة من الدراسة أو التدريب.'
      : level === 'senior'
        ? 'ركّز على القرارات الصعبة، الأثر القابل للقياس، وقيادة الآخرين.'
        : 'ركّز على الخبرة العملية والاستقلالية في تنفيذ المهام.';
    var lines = ['أسئلة مقابلة (قالب) — ' + job + ' (' + levels[level] + ')' +
      (comp ? ' في ' + comp : ''), '', depth, '',
      '## أسئلة عامة',
      '1. عرّف بنفسك في دقيقتين من زاوية علاقتك بالوظيفة دي.',
      '2. إيه أكتر إنجاز مهني فخور بيه؟ وإيه كان دورك الشخصي فيه بالظبط؟',
      '3. ليه عايز الوظيفة دي عندنا تحديدًا؟', '',
      '## أسئلة حسب المهارة'];
    var n = 3;
    skills.forEach(function (s) {
      lines.push(++n + '. [' + s + '] احكي عن موقف استخدمت فيه «' + s +
        '» وحققت نتيجة — إيه كانت المشكلة، عملت إيه، والنتيجة كانت إيه؟');
      lines.push(++n + '. [' + s + '] لو واجهتك مشكلة صعبة في «' + s +
        '» ومفيش حد يساعدك، هتبدأ منين؟');
    });
    lines.push('', '## أسئلة موقف وسلوك',
      ++n + '. احكي عن خلاف مع زميل أو مدير — اتعاملت معاه إزاي وطلعت بإيه؟',
      ++n + '. احكي عن مرة فشلت أو غلطت في الشغل — اتعلمت إيه وغيّرت إيه بعدها؟',
      ++n + '. لو اتطلب منك مهمتين عاجلين في نفس الوقت، هترتب أولوياتك إزاي؟',
      '', '## ختام المقابلة',
      '- إيه أسئلتك لينا عن الفريق وطبيعة الشغل؟',
      '- توقعاتك للمرتب وموعد إمكانية البدء؟',
      '- الخطوة الجاية وموعد الرد المتوقع (قولها بوضوح للمرشح).',
      '', '## نموذج تقييم سريع (لكل مرشح)',
      'المهارة/المعيار | الدرجة من 5 | دليل من إجابات المرشح');
    skills.forEach(function (s) { lines.push(s + ' |   | '); });
    lines.push('التواصل |   | ', 'حل المشكلات |   | ', 'الملاءمة للفريق |   | ',
      'القرار المبدئي: قبول / مقابلة تانية / اعتذار — والسبب: __________');
    return { role: job, level: level, skills: skills, questionCount: n,
      text: lines.join('\n') };
  }

  function jobDescriptionTemplate(title, company, location, jobType, responsibilitiesText,
      requirementsText, benefitsText) {
    var job = bizCapText(title, 150, 'المسمى الوظيفي', true);
    var comp = bizCapText(company, 150, 'اسم الشركة', false);
    var loc = bizCapText(location, 150, 'مكان العمل', false);
    var types = { full: 'دوام كامل', part: 'دوام جزئي', remote: 'عن بُعد',
      hybrid: 'هجين (مكتب + عن بُعد)', freelance: 'عمل حر/مشروع' };
    if (!types[jobType]) err('اختر نوع الوظيفة: دوام كامل أو جزئي أو عن بُعد أو هجين أو عمل حر.');
    var responsibilities = biz500Lines(responsibilitiesText, 'المسؤوليات', 20,
      'تنفيذ المهام اليومية للقسم');
    var requirements = biz500Lines(requirementsText, 'المتطلبات', 20,
      'خبرة سنتين في مجال مشابه');
    var benefits = biz500OptLines(benefitsText, 'المزايا', 15, 'تأمين طبي');
    var lines = ['إعلان وظيفة (قالب): ' + job];
    if (comp) lines.push('الشركة: ' + comp);
    lines.push('نوع العمل: ' + types[jobType] + (loc ? ' · المكان: ' + loc : ''), '',
      '## عن الدور',
      'بندور على «' + job + '»' + (comp ? ' ينضم لفريق ' + comp : '') +
      ' — [اكتب سطرين عن هدف الدور وأهميته للفريق].', '',
      '## المسؤوليات');
    responsibilities.forEach(function (r) { lines.push('- ' + r); });
    lines.push('', '## المتطلبات');
    requirements.forEach(function (r) { lines.push('- ' + r); });
    if (benefits.length) {
      lines.push('', '## المزايا');
      benefits.forEach(function (b) { lines.push('- ' + b); });
    }
    lines.push('', '## طريقة التقديم',
      '[اكتب وسيلة التقديم: رابط نموذج أو بريد إلكتروني، وآخر موعد للتقديم إن وجد.]',
      'سيتم التواصل مع المرشحين المطابقين للمتطلبات فقط.');
    return { title: job, jobType: jobType, responsibilities: responsibilities,
      requirements: requirements, benefits: benefits, text: lines.join('\n') };
  }

  function employeeOnboardingChecklist(employee, role, startDateIso, manager, toolsText) {
    var name = bizCapText(employee, 120, 'اسم الموظف الجديد', false);
    var job = bizCapText(role, 150, 'المسمى الوظيفي', true);
    var mgr = bizCapText(manager, 120, 'المدير المباشر', false);
    var tools = biz500OptLines(toolsText, 'الأدوات والحسابات', 20, 'بريد الشركة');
    var start = null;
    if (String(startDateIso || '').trim()) start = bizParseDate(startDateIso, 'تاريخ بدء العمل');
    function dateAt(offset) {
      if (!start) return '';
      var d = new Date(start.getTime() + offset * 86400000);
      return ' (' + d.getUTCDate() + '/' + (d.getUTCMonth() + 1) + '/' + d.getUTCFullYear() + ')';
    }
    var phases = [
      { offset: -3, title: 'قبل أول يوم', tasks: [
        'تجهيز العقد والأوراق المطلوبة وإبلاغ الموظف بيها',
        'تجهيز مكان العمل والمعدات والحسابات الأساسية',
        'تعيين زميل مرافق (Buddy) لأول أسبوعين',
        'إرسال رسالة ترحيب فيها: موعد الحضور، المكان، ومين هيستقبله'] },
      { offset: 0, title: 'اليوم الأول', tasks: [
        'استقبال وجولة تعريفية بالمكان والفريق',
        'تسليم المعدات وتفعيل الحسابات وتجربة الدخول',
        'شرح هيكل الفريق وقنوات التواصل ومواعيد الاجتماعات',
        'اتفاق على مهمة أولى صغيرة واضحة لليوم التاني'] },
      { offset: 7, title: 'نهاية الأسبوع الأول', tasks: [
        'مراجعة: إيه اللي واضح وإيه اللي لسه ملخبط؟',
        'التعريف بأهداف القسم ومؤشرات قياس الدور',
        'إتمام أي تدريبات إلزامية (سياسات، أمان، أدوات)'] },
      { offset: 30, title: 'أول 30 يوم — تعلّم', tasks: [
        'إنهاء خطة التدريب الأساسية على مهام الدور',
        'تنفيذ مهام حقيقية بمراجعة المدير أو الزميل المرافق',
        'اجتماع تقييم أول: نقاط قوة + أولويات للشهر الجاي'] },
      { offset: 60, title: 'أول 60 يوم — مساهمة', tasks: [
        'تولّي مهام كاملة باستقلالية متزايدة',
        'المشاركة في اجتماعات الفريق واقتراح تحسين واحد على الأقل',
        'مراجعة التقدم مقابل أهداف أول 30 يوم'] },
      { offset: 90, title: 'أول 90 يوم — اندماج', tasks: [
        'تقييم شامل لفترة التجربة حسب سياسة الشركة',
        'الاتفاق على أهداف الربع الجاي وخطة تطوير',
        'تأكيد كل الصلاحيات والأدوات اللازمة للدور'] }
    ];
    var lines = ['قائمة تأهيل موظف جديد (قالب) — ' + job];
    if (name) lines.push('الموظف: ' + name);
    if (mgr) lines.push('المدير المباشر: ' + mgr);
    if (start) lines.push('تاريخ بدء العمل:' + dateAt(0));
    if (tools.length) {
      lines.push('', 'الأدوات والحسابات المطلوب تجهيزها:');
      tools.forEach(function (t) { lines.push('- [ ] ' + t); });
    }
    phases.forEach(function (p) {
      lines.push('', '## ' + p.title + dateAt(p.offset));
      p.tasks.forEach(function (t) { lines.push('- [ ] ' + t); });
    });
    return { role: job, phases: phases, tools: tools, hasDate: !!start,
      text: lines.join('\n') };
  }

  function ecommerceReturnRateCalc(orders, returns, returnedValue, grossRevenue) {
    var orderCount = biz500Int(orders, 'إجمالي الطلبات', 1, 1000000000);
    var returnCount = biz500Int(returns, 'الطلبات المرتجعة', 0, 1000000000);
    if (returnCount > orderCount) {
      err('المرتجعات أكبر من إجمالي الطلبات — الأرقام لازم تكون لنفس الفترة، راجع الإدخال.');
    }
    var retValue = bizRange(bizOptNum(returnedValue, 'قيمة المرتجعات', 0), 0, 1000000000000,
      'قيمة المرتجعات لازم تكون صفر أو أكتر.');
    var revenue = bizRange(bizOptNum(grossRevenue, 'إجمالي المبيعات قبل المرتجعات', 0), 0, 1000000000000,
      'إجمالي المبيعات لازم يكون صفر أو أكتر.');
    if (revenue > 0 && retValue > revenue) {
      err('قيمة المرتجعات أكبر من إجمالي المبيعات — راجع الأرقام ونفس الفترة.');
    }
    return { orders: orderCount, returns: returnCount,
      returnRatePercent: returnCount / orderCount * 100,
      keptOrders: orderCount - returnCount,
      keptRatePercent: (orderCount - returnCount) / orderCount * 100,
      returnedValue: retValue, grossRevenue: revenue,
      valueReturnRatePercent: revenue > 0 ? retValue / revenue * 100 : null,
      netRevenue: revenue > 0 ? revenue - retValue : null,
      avgReturnedOrderValue: returnCount > 0 && retValue > 0 ? retValue / returnCount : null };
  }

  function cartAbandonmentCalc(cartsCreated, completedOrders, avgCartValue) {
    var carts = biz500Int(cartsCreated, 'السلال المنشأة أو بدايات الدفع', 1, 1000000000);
    var completed = biz500Int(completedOrders, 'الطلبات المكتملة', 0, 1000000000);
    if (completed > carts) {
      err('الطلبات المكتملة أكبر من السلال — الأرقام لازم تكون لنفس الفترة ونفس تعريف «سلة».');
    }
    var avg = bizRange(bizOptNum(avgCartValue, 'متوسط قيمة السلة', 0), 0, 1000000000000,
      'متوسط قيمة السلة لازم يكون صفر أو أكتر.');
    var abandoned = carts - completed;
    return { carts: carts, completed: completed, abandoned: abandoned,
      abandonmentRatePercent: abandoned / carts * 100,
      completionRatePercent: completed / carts * 100,
      avgCartValue: avg,
      abandonedValue: avg > 0 ? abandoned * avg : null,
      recoveredValueAt10Percent: avg > 0 ? abandoned * 0.1 * avg : null };
  }

  function averageOrderValueCalc(totalRevenue, orders, targetAov, itemsSold) {
    var revenue = bizMoney(totalRevenue, 'إجمالي إيراد الطلبات', 0.01);
    var orderCount = biz500Int(orders, 'عدد الطلبات', 1, 1000000000);
    var target = bizRange(bizOptNum(targetAov, 'متوسط قيمة الطلب المستهدف', 0), 0, 1000000000000,
      'المتوسط المستهدف لازم يكون صفر أو أكتر.');
    var items = bizRange(bizOptNum(itemsSold, 'عدد المنتجات المباعة', 0), 0, 1000000000,
      'عدد المنتجات المباعة لازم يكون صفر أو أكتر.');
    var aov = revenue / orderCount;
    return { revenue: revenue, orders: orderCount, aov: aov,
      targetAov: target > 0 ? target : null,
      gapPerOrder: target > 0 ? target - aov : null,
      revenueAtTarget: target > 0 ? target * orderCount : null,
      extraRevenueNeeded: target > 0 ? Math.max(0, target * orderCount - revenue) : null,
      itemsSold: items > 0 ? items : null,
      itemsPerOrder: items > 0 ? items / orderCount : null,
      revenuePerItem: items > 0 ? revenue / items : null };
  }

  function stockDaysCoverCalc(currentStock, avgDailySales, leadTimeDays, safetyDays, targetCoverDays) {
    var stock = bizRange(bizNum(currentStock, 'المخزون الحالي'), 0, 1000000000,
      'المخزون الحالي لازم يكون صفر أو أكتر.');
    var daily = bizRange(bizNum(avgDailySales, 'متوسط البيع اليومي'), 0.0001, 1000000000,
      'متوسط البيع اليومي لازم يكون أكبر من صفر عشان نحسب أيام التغطية.');
    var lead = bizRange(bizOptNum(leadTimeDays, 'مدة توريد المورد بالأيام', 0), 0, 365,
      'مدة التوريد لازم تكون بين 0 و365 يوم.');
    var safety = bizRange(bizOptNum(safetyDays, 'أيام مخزون الأمان', 0), 0, 365,
      'أيام مخزون الأمان لازم تكون بين 0 و365 يوم.');
    var target = bizRange(bizOptNum(targetCoverDays, 'أيام التغطية المستهدفة بعد الطلب', 0), 0, 730,
      'أيام التغطية المستهدفة لازم تكون بين 0 و730 يوم.');
    var daysCover = stock / daily;
    var reorderPoint = daily * (lead + safety);
    var suggestedOrder = target > 0 ? Math.max(0, Math.ceil(daily * target - stock)) : null;
    return { stock: stock, avgDailySales: daily, daysCover: daysCover,
      weeksCover: daysCover / 7, leadTimeDays: lead, safetyDays: safety,
      reorderPoint: reorderPoint, needsReorder: stock <= reorderPoint,
      stockAfterLeadTime: stock - daily * lead,
      targetCoverDays: target > 0 ? target : null,
      suggestedOrderQty: suggestedOrder };
  }

  function supplierComparisonTemplate(product, suppliersText) {
    var item = bizCapText(product, 200, 'المنتج أو الخامة', true);
    var linesIn = bizLines(suppliersText, 'بيانات الموردين', 20,
      'مورد أ, 50, 500, 7, 100, 4');
    if (linesIn.length < 2) err('اكتب موردين على الأقل عشان المقارنة يبقى ليها معنى.');
    var suppliers = linesIn.map(function (line, idx) {
      var parts = bizSplitLine(line);
      if (parts.length < 5 || parts.length > 6) {
        err('السطر ' + (idx + 1) + ': الصيغة «اسم المورد, سعر الوحدة, الشحن الإجمالي, مدة التوريد بالأيام, الحد الأدنى للطلب» ' +
          'وتقييم الجودة من 5 اختياري في الآخر. مثال: مورد أ, 50, 500, 7, 100, 4');
      }
      var name = bizCapText(parts[0], 100, 'اسم المورد في السطر ' + (idx + 1), true);
      var unitPrice = bizMoney(parts[1], 'سعر وحدة «' + name + '»', 0.01);
      var shipping = bizMoney(parts[2], 'شحن «' + name + '»');
      var leadDays = bizRange(bizNum(parts[3], 'مدة توريد «' + name + '»'), 0, 365,
        'مدة توريد «' + name + '» لازم تكون بين 0 و365 يوم.');
      var minOrder = bizRange(bizNum(parts[4], 'الحد الأدنى لطلب «' + name + '»'), 1, 1000000000,
        'الحد الأدنى لطلب «' + name + '» لازم يكون 1 على الأقل.');
      var quality = null;
      if (parts.length === 6 && String(parts[5]).trim() !== '') {
        quality = bizRange(bizNum(parts[5], 'تقييم جودة «' + name + '»'), 0, 5,
          'تقييم جودة «' + name + '» لازم يكون بين 0 و5 — وهو تقييمك انت.');
      }
      var minOrderTotal = unitPrice * minOrder + shipping;
      return { name: name, unitPrice: unitPrice, shipping: shipping, leadDays: leadDays,
        minOrder: minOrder, quality: quality, minOrderTotal: minOrderTotal,
        landedUnitCost: minOrderTotal / minOrder };
    });
    var byCost = suppliers.slice().sort(function (a, b) { return a.landedUnitCost - b.landedUnitCost; });
    var bySpeed = suppliers.slice().sort(function (a, b) { return a.leadDays - b.leadDays; });
    var out = ['مقارنة موردين (قالب) — ' + item, '',
      'المورد | سعر الوحدة | الشحن | مدة التوريد | الحد الأدنى | إجمالي الحد الأدنى | تكلفة الوحدة بالشحن | الجودة (تقييمك)'];
    suppliers.forEach(function (s) {
      out.push(s.name + ' | ' + fmt(s.unitPrice) + ' | ' + fmt(s.shipping) + ' | ' +
        fmt(s.leadDays, 0) + ' يوم | ' + fmt(s.minOrder, 0) + ' | ' + fmt(s.minOrderTotal) +
        ' | ' + fmt(s.landedUnitCost) + ' | ' + (s.quality == null ? '—' : fmt(s.quality, 1) + '/5'));
    });
    out.push('', 'الأرخص بتكلفة الوحدة شاملة الشحن: ' + byCost[0].name +
      ' (' + fmt(byCost[0].landedUnitCost) + ' للوحدة عند الحد الأدنى)',
      'الأسرع في التوريد: ' + bySpeed[0].name + ' (' + fmt(bySpeed[0].leadDays, 0) + ' يوم)',
      '', 'أسئلة قبل ما تقرر:',
      '- شروط الدفع والضمان وسياسة الاستبدال عند كل مورد؟',
      '- عينة أو طلب تجريبي صغير قبل الالتزام بكمية كبيرة؟',
      '- السعر ثابت لحد إمتى؟ وبيتغير مع الكمية الأكبر إزاي؟');
    return { product: item, suppliers: suppliers,
      cheapest: byCost[0].name, fastest: bySpeed[0].name, text: out.join('\n') };
  }

  function emailCampaignMetricsCalc(sent, bounced, opened, clicked, conversions, revenue, cost) {
    var sentCount = biz500Int(sent, 'الرسائل المرسلة', 1, 1000000000);
    var bouncedCount = bizRange(bizOptNum(bounced, 'الرسائل المرتدة', 0), 0, 1000000000,
      'الرسائل المرتدة لازم تكون صفر أو أكتر.');
    if (Math.floor(bouncedCount) !== bouncedCount) err('الرسائل المرتدة لازم تكون عددًا صحيحًا.');
    if (bouncedCount > sentCount) err('المرتدة أكبر من المرسلة — راجع الأرقام.');
    var delivered = sentCount - bouncedCount;
    if (delivered <= 0) err('مفيش رسائل وصلت فعلًا (المرتدة = المرسلة) — مفيش معدلات تتحسب.');
    var openedCount = biz500Int(opened, 'مرات الفتح الفريدة', 0, 1000000000);
    var clickedCount = biz500Int(clicked, 'النقرات الفريدة', 0, 1000000000);
    if (openedCount > delivered) err('الفتح أكبر من الرسائل اللي وصلت — استخدم الفتح الفريد لنفس الحملة.');
    if (clickedCount > delivered) err('النقرات أكبر من الرسائل اللي وصلت — استخدم النقرات الفريدة لنفس الحملة.');
    var conv = bizRange(bizOptNum(conversions, 'التحويلات', 0), 0, 1000000000,
      'التحويلات لازم تكون صفر أو أكتر.');
    var rev = bizRange(bizOptNum(revenue, 'الإيراد من الحملة', 0), 0, 1000000000000,
      'الإيراد لازم يكون صفر أو أكتر.');
    var campaignCost = bizRange(bizOptNum(cost, 'تكلفة الحملة', 0), 0, 1000000000000,
      'تكلفة الحملة لازم تكون صفر أو أكتر.');
    return { sent: sentCount, bounced: bouncedCount, delivered: delivered,
      bounceRatePercent: bouncedCount / sentCount * 100,
      opened: openedCount, clicked: clickedCount,
      openRatePercent: openedCount / delivered * 100,
      ctrPercent: clickedCount / delivered * 100,
      ctorPercent: openedCount > 0 ? clickedCount / openedCount * 100 : null,
      conversions: conv > 0 ? conv : null,
      conversionRatePercent: conv > 0 && clickedCount > 0 ? conv / clickedCount * 100 : null,
      revenue: rev > 0 ? rev : null,
      revenuePerDelivered: rev > 0 ? rev / delivered : null,
      cost: campaignCost > 0 ? campaignCost : null,
      roiPercent: campaignCost > 0 && rev > 0 ? (rev - campaignCost) / campaignCost * 100 : null };
  }

  function pressReleaseTemplate(company, headline, cityDate, summary, pointsText, quote,
      spokesperson, contact) {
    var comp = bizCapText(company, 150, 'اسم الجهة أو الشركة', true);
    var head = bizCapText(headline, 250, 'عنوان البيان', true);
    var place = bizCapText(cityDate, 150, 'المدينة والتاريخ', false);
    var sum = bizCapText(summary, 1000, 'ملخص الخبر', true);
    var points = biz500OptLines(pointsText, 'نقاط التفاصيل', 15, 'تفصيلة مهمة عن الخبر');
    var quoteText = bizCapText(quote, 600, 'التصريح المقتبس', false);
    var speaker = bizCapText(spokesperson, 150, 'صاحب التصريح ومنصبه', false);
    var contactText = bizCapText(contact, 300, 'بيانات التواصل الإعلامي', false);
    var lines = ['بيان صحفي (قالب)', '', head, ''];
    if (place) lines.push(place + ' —');
    lines.push(sum);
    if (points.length) {
      lines.push('');
      points.forEach(function (p) { lines.push(p); });
    }
    if (quoteText) {
      lines.push('', '«' + quoteText + '»' + (speaker ? ' — ' + speaker + '.' : ''));
    }
    lines.push('', 'عن ' + comp + ':',
      '[اكتب فقرة تعريفية قصيرة: الجهة بتعمل إيه، من إمتى، وبتخدم مين.]',
      '', 'للتواصل الإعلامي:',
      contactText || '[الاسم — البريد الإلكتروني — رقم الهاتف]',
      '', '###', '(نهاية البيان)');
    return { company: comp, headline: head, points: points, text: lines.join('\n') };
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
    { id: 'qr-code-generator', cat: 'biz', name: 'مولّد QR Code حقيقي محلي', desc: 'اعمل QR لرابط أو واتساب أو واي فاي أو نص، وحمّله PNG — بيتولّد على جهازك من غير أي موقع خارجي.',
      keywords: 'qr code generator wifi whatsapp url مولد كيو ار باركود رابط واتساب واي فاي تحميل png',
      fields: [SEL('type', 'نوع المحتوى', [OPT('url', 'رابط موقع'), OPT('whatsapp', 'واتساب'), OPT('wifi', 'شبكة واي فاي'), OPT('text', 'نص حر')], 'url'),
        F('url', 'الرابط (لنوع «رابط موقع»)', 'text', { wide: true, value: 'https://example.com' }),
        F('phone', 'رقم واتساب الدولي (لنوع «واتساب»)', 'text', { value: '201012345678', hint: 'بكود الدولة ومن غير + أو صفر في الأول' }),
        F('message', 'رسالة واتساب جاهزة (اختياري)', 'text', { wide: true, value: '' }),
        F('ssid', 'اسم شبكة الواي فاي SSID (لنوع «واي فاي»)', 'text', { value: '' }),
        F('password', 'باسورد الواي فاي', 'text', { value: '' }),
        SEL('security', 'حماية الواي فاي', [OPT('WPA', 'WPA/WPA2'), OPT('WEP', 'WEP'), OPT('NOPASS', 'من غير باسورد')], 'WPA'),
        F('hidden', 'الشبكة مخفية', 'checkbox'),
        F('text', 'النص الحر (لنوع «نص حر»)', 'textarea', { wide: true, value: '' }),
        SEL('ecLevel', 'مستوى تصحيح الخطأ', [OPT('L', 'L — أخف، محتوى أطول'), OPT('M', 'M — متوازن (مقترح)'), OPT('Q', 'Q — أقوى'), OPT('H', 'H — الأقوى، محتوى أقصر')], 'M')],
      customRun: qrCustomRun },
    { id: 'saas-pricing-calculator', cat: 'biz', name: 'تسعير اشتراكات SaaS وخططها', desc: 'خطط بأسعار ومشتركين وتكلفة خدمة — MRR وARR وهامش إجمالي وسعر سنوي بخصم.',
      keywords: 'saas pricing plans mrr arr subscription تسعير اشتراكات خطط إيراد شهري هامش برمجيات',
      fields: [F('plans', 'الخطط — كل خطة في سطر: الاسم, السعر الشهري, المشتركون, تكلفة خدمة المشترك', 'textarea',
          { wide: true, value: 'الأساسية, 99, 500, 20\nالاحترافية, 249, 180, 45\nالأعمال, 599, 40, 120',
            hint: 'مثال: الأساسية, 99, 500, 20 — سعر 99 و500 مشترك وتكلفة خدمة 20 للمشترك' }),
        F('fixed', 'تكاليف ثابتة شهرية (سيرفرات، فريق…)', 'number', { value: 30000, min: 0, step: 'any' }),
        F('annualDiscount', 'خصم الدفع السنوي %', 'number', { value: 20, min: 0, max: 90, step: 'any' })],
      run: function (v) {
        var r = saasPricingCalc(v.plans, v.fixed, v.annualDiscount);
        var lines = r.plans.map(function (p) {
          return p.name + ': ' + fmt(p.subscribers, 0) + ' مشترك × ' + fmt(p.price) + ' = MRR ' + fmt(p.mrr) +
            ' · هامش إجمالي ' + (p.grossMarginPercent == null ? '—' : fmt(p.grossMarginPercent, 1) + '%') +
            ' · السعر السنوي بخصم ' + fmt(r.annualDiscountPercent, 0) + '%: ' + fmt(p.annualPrice) +
            ' (توفير ' + fmt(p.annualSaving) + ')';
        });
        lines.push('------------------------',
          'إجمالي المشتركين: ' + fmt(r.totalSubscribers, 0) + ' · متوسط إيراد المشترك ARPU: ' + (r.arpu == null ? '—' : fmt(r.arpu)),
          'MRR الكلي: ' + fmt(r.mrr) + ' · ARR المتوقع: ' + fmt(r.arr),
          'ربح إجمالي شهري: ' + fmt(r.grossProfit) + (r.grossMarginPercent == null ? '' : ' (هامش ' + fmt(r.grossMarginPercent, 1) + '%)'),
          'ربح تشغيلي بعد التكاليف الثابتة: ' + fmt(r.operatingProfit));
        return { text: lines.join('\n'), filename: 'saas-pricing.txt',
          note: 'الأرقام على افتراض ثبات عدد المشتركين والأسعار — معدل فقد العملاء والنمو هيغيروا النتيجة الفعلية.' };
      } },
    { id: 'ltv-cac-advanced', cat: 'biz', name: 'قيمة العميل LTV مقابل CAC متقدم', desc: 'قيمة العميل بهامش الربح الإجمالي ومعدل الفقد والخصم الزمني، ونسبتها لتكلفة الاستحواذ وفترة الاسترداد.',
      keywords: 'ltv cac advanced gross margin churn discount lifetime value قيمة عميل استحواذ هامش فقد خصم استرداد',
      fields: [F('revenue', 'الإيراد الشهري من العميل الواحد', 'number', { value: 300, min: 0, step: 'any' }),
        F('margin', 'هامش الربح الإجمالي %', 'number', { value: 70, min: 0, max: 100, step: 'any' }),
        F('churn', 'معدل فقد العملاء شهريًا %', 'number', { value: 5, min: 0, max: 100, step: 'any' }),
        F('cac', 'تكلفة استحواذ العميل CAC', 'number', { value: 900, min: 0, step: 'any' }),
        F('discount', 'معدل خصم سنوي % (اختياري، صفر يعني من غير خصم)', 'number', { value: 10, min: 0, max: 100, step: 'any' })],
      run: function (v) {
        var r = ltvCacAdvanced(v.revenue, v.margin, v.churn, v.cac, v.discount);
        var lines = [
          'ربح إجمالي شهري من العميل: ' + fmt(r.monthlyGrossProfit),
          'متوسط عمر العميل: حوالي ' + fmt(r.lifetimeMonths, 1) + ' شهر',
          'قيمة العميل LTV (من غير خصم زمني): ' + fmt(r.ltv),
          'قيمة العميل LTV (بالخصم الزمني ' + fmt(r.annualDiscountPercent, 0) + '% سنويًا): ' + fmt(r.discountedLtv)];
        if (r.ratio != null) {
          lines.push('نسبة LTV/CAC: ' + fmt(r.ratio, 2) + ' : 1',
            'فترة استرداد تكلفة الاستحواذ: حوالي ' + fmt(r.paybackMonths, 1) + ' شهر');
          lines.push(r.ratio >= 3 ? 'النسبة دي فوق 3:1 — مؤشر صحي شائع في نماذج الاشتراكات.' :
            r.ratio >= 1 ? 'النسبة بين 1 و3 — الاستحواذ بيغطي نفسه بس الهامش ضيق، راجع CAC أو الفقد.' :
            'النسبة أقل من 1 — بتخسر في كل عميل جديد بالأرقام دي، راجع التسعير أو تكلفة الاستحواذ.');
        }
        return { text: lines.join('\n'), filename: 'ltv-cac.txt',
          note: 'الحساب بيفترض ثبات الإيراد والهامش ومعدل الفقد طول عمر العميل — تقدير للتخطيط، مش رقم محاسبي نهائي.' };
      } },
    { id: 'feasibility-study-template', cat: 'biz', name: 'قالب دراسة جدوى مبسطة', desc: 'قالب دراسة جدوى سريعة من أرقامك: نقطة تعادل وربح شهري وفترة استرداد وأسئلة لازم تجاوبها.',
      keywords: 'feasibility study template break even payback دراسة جدوى قالب مشروع نقطة تعادل استرداد',
      fields: [F('name', 'اسم المشروع', 'text', { wide: true, value: 'محل قهوة مختصة' }),
        F('idea', 'فكرة المشروع باختصار', 'textarea', { wide: true, value: 'محل قهوة مختصة صغير جنب جامعة، بيع مشروبات وحبوب مطحونة.' }),
        F('customer', 'العميل المستهدف', 'text', { wide: true, value: 'طلاب وموظفون في المنطقة، 18-35 سنة' }),
        F('startup', 'تكلفة التأسيس', 'number', { value: 350000, min: 0, step: 'any' }),
        F('fixed', 'تكاليف ثابتة شهرية', 'number', { value: 45000, min: 0, step: 'any' }),
        F('price', 'سعر بيع الوحدة', 'number', { value: 80, min: 0, step: 'any' }),
        F('variable', 'التكلفة المتغيرة للوحدة', 'number', { value: 35, min: 0, step: 'any' }),
        F('units', 'مبيعات متوقعة (وحدة شهريًا)', 'number', { value: 1500, min: 0, step: 'any' })],
      run: function (v) {
        var r = feasibilityTemplate(v.name, v.idea, v.customer, v.startup, v.fixed, v.price, v.variable, v.units);
        return { text: r.text, filename: 'feasibility-study.txt',
          note: 'دي دراسة مبسطة من أرقامك انت — مش بديل عن دراسة جدوى مهنية ولا استشارة قانونية أو ضريبية قبل ما تستثمر.' };
      } },
    { id: 'income-tax-brackets-calculator', cat: 'biz', name: 'حاسبة ضريبة دخل بشرائح يدوية', desc: 'احسب ضريبة بشرائح ونسب انت اللي بتدخلها بنفسك — مش حساب قانوني حالي ولا بديل عن محاسب.',
      keywords: 'income tax brackets calculator manual ضريبة دخل شرائح نسب إعفاء صافي دخل',
      fields: [F('income', 'الدخل السنوي', 'number', { value: 300000, min: 0, step: 'any' }),
        F('exemption', 'إعفاء سنوي (اختياري)', 'number', { value: 0, min: 0, step: 'any' }),
        F('brackets', 'الشرائح — كل شريحة في سطر: الحد الأعلى, النسبة% (و* لآخر شريحة)', 'textarea',
          { wide: true, value: '40000, 0\n55000, 10\n70000, 15\n200000, 20\n400000, 22.5\n*, 25',
            hint: 'مثال توضيحي بس — عدّل الشرائح والنسب حسب ما ينطبق عليك، دي مش شرائح رسمية معتمدة هنا' })],
      run: function (v) {
        var r = incomeTaxBracketsCalc(v.income, v.brackets, v.exemption);
        var lines = ['الدخل السنوي: ' + fmt(r.income) +
          (r.exemption ? ' · إعفاء: ' + fmt(r.exemption) + ' · الخاضع للضريبة: ' + fmt(r.taxableIncome) : '')];
        r.rows.forEach(function (row) {
          if (row.taxable <= 0) return;
          lines.push('شريحة ' + fmt(row.from, 0) + ' – ' + (row.to === Infinity ? 'فأكثر' : fmt(row.to, 0)) +
            ' بنسبة ' + fmt(row.rate) + '%: خاضع ' + fmt(row.taxable) + ' ← ضريبة ' + fmt(row.due));
        });
        if (r.uncovered > 0) lines.push('تنبيه: فيه ' + fmt(r.uncovered) + ' من الدخل فوق آخر شريحة دخلتها وماتحسبش عليها ضريبة — ضيف شريحة أخيرة بـ* لو عايز تغطي الكل.');
        lines.push('------------------------',
          'إجمالي الضريبة: ' + fmt(r.tax) + ' (معدل فعلي ' + fmt(r.effectiveRatePercent, 2) + '% من الدخل)',
          'صافي الدخل بعد الضريبة: ' + fmt(r.netIncome));
        return { text: lines.join('\n'), filename: 'income-tax.txt',
          note: 'الحساب ده بالشرائح اللي انت دخلتها بإيدك — مش حساب قانوني حالي، والشرائح الافتراضية مثال توضيحي مش معتمد. راجع محاسب أو الجهة الرسمية قبل أي قرار.' };
      } },
    { id: 'restaurant-food-cost-calculator', cat: 'biz', name: 'حاسبة تكلفة طبق وهامش مطعم', desc: 'تكلفة مكونات الطبق ونسبة Food Cost وسعر مقترح بهدفك — من أسعار شرائك انت.',
      keywords: 'restaurant food cost dish margin menu pricing تكلفة طبق مطعم هامش مكونات سعر قائمة',
      fields: [F('ingredients', 'المكونات — كل مكوّن في سطر: الاسم, الكمية المستخدمة, سعر وحدة الشراء', 'textarea',
          { wide: true, value: 'لحم, 0.25, 320\nأرز, 0.15, 40\nخضار, 0.1, 60\nزيت وتوابل, 1, 4',
            hint: 'مثال: لحم, 0.25, 320 — يعني ربع كيلو وسعر الكيلو 320' }),
        F('portions', 'عدد الحصص من الكمية دي', 'number', { value: 1, min: 1, step: 1 }),
        F('price', 'سعر بيع الطبق', 'number', { value: 260, min: 0, step: 'any' }),
        F('target', 'نسبة Food Cost المستهدفة %', 'number', { value: 30, min: 1, max: 95, step: 'any' })],
      run: function (v) {
        var r = restaurantFoodCostCalc(v.ingredients, v.portions, v.price, v.target);
        var lines = r.items.map(function (it) {
          return it.name + ': ' + fmt(it.qty, 3) + ' × ' + fmt(it.unitPrice) + ' = ' + fmt(it.cost);
        });
        lines.push('------------------------',
          'تكلفة الكمية كلها: ' + fmt(r.batchCost) + ' · تكلفة الحصة الواحدة: ' + fmt(r.costPerPortion),
          'سعر البيع: ' + fmt(r.sellingPrice) + ' · ربح إجمالي للحصة: ' + fmt(r.grossProfitPerPortion) +
            ' (هامش ' + fmt(r.grossMarginPercent, 1) + '%)',
          'نسبة Food Cost الحالية: ' + fmt(r.foodCostPercent, 1) + '%',
          'سعر مقترح عند هدف ' + fmt(r.targetFoodCostPercent, 0) + '%: ' + fmt(r.suggestedPrice));
        return { text: lines.join('\n'), filename: 'food-cost.txt',
          note: 'الحساب على تكلفة المكونات بس — مش شامل عمالة وإيجار وهالك وتغليف، فالهامش الصافي الفعلي أقل.' };
      } },
    { id: 'product-launch-plan-template', cat: 'biz', name: 'قالب خطة إطلاق منتج', desc: 'قالب خطة إطلاق بمراحل من قبل الإطلاق بـ4 أسابيع لبعده بأسبوعين، بتواريخ محسوبة من يوم الإطلاق.',
      keywords: 'product launch plan template checklist إطلاق منتج خطة تسويق مراحل قائمة مهام',
      fields: [F('name', 'اسم المنتج', 'text', { wide: true, value: 'منتج جديد' }),
        F('audience', 'الجمهور المستهدف', 'text', { wide: true, value: 'أصحاب مشاريع صغيرة' }),
        F('launchDate', 'تاريخ الإطلاق (اختياري)', 'date'),
        F('channels', 'قنوات الإطلاق (اختياري)', 'text', { wide: true, value: 'إنستجرام، واتساب، الموقع' }),
        F('budget', 'ميزانية الإطلاق (اختياري)', 'text', { value: '' }),
        F('goal', 'هدف الإطلاق (اختياري)', 'text', { wide: true, value: 'أول 100 طلب في أسبوع الإطلاق' })],
      run: function (v) {
        var r = productLaunchPlanTemplate(v.name, v.audience, v.launchDate, v.channels, v.budget, v.goal);
        return { text: r.text, filename: 'product-launch-plan.txt',
          note: 'ده قالب خطة عام — عدّل المهام والمواعيد على طبيعة منتجك وقنواتك.' };
      } },
    { id: 'retention-repeat-purchase-calculator', cat: 'biz', name: 'حاسبة الاحتفاظ وتكرار الشراء', desc: 'معدل الاحتفاظ بالعملاء ومعدل الفقد ونسبة تكرار الشراء ومتوسط طلبات المشتري من أرقام فترة واحدة.',
      keywords: 'retention rate repeat purchase churn customers احتفاظ عملاء تكرار شراء فقد ولاء',
      fields: [F('start', 'عملاء أول الفترة', 'number', { value: 1000, min: 0, step: 'any' }),
        F('end', 'عملاء آخر الفترة', 'number', { value: 1050, min: 0, step: 'any' }),
        F('fresh', 'عملاء جدد في الفترة', 'number', { value: 200, min: 0, step: 'any' }),
        F('buyers', 'إجمالي المشترين (اختياري)', 'number', { value: 800, min: 0, step: 'any' }),
        F('repeat', 'مشترون كرروا الشراء (اختياري)', 'number', { value: 320, min: 0, step: 'any' }),
        F('orders', 'إجمالي الطلبات (اختياري)', 'number', { value: 1400, min: 0, step: 'any' })],
      run: function (v) {
        var r = retentionRepeatCalc(v.start, v.end, v.fresh, v.buyers, v.repeat, v.orders);
        var lines = [
          'عملاء محتفظ بيهم: ' + fmt(r.retained, 0) + ' من ' + fmt(r.startCustomers, 0),
          'معدل الاحتفاظ: ' + fmt(r.retentionPercent, 1) + '% · معدل الفقد: ' + fmt(r.churnPercent, 1) + '%'];
        if (r.repeatRatePercent != null) lines.push('نسبة تكرار الشراء: ' + fmt(r.repeatRatePercent, 1) + '% من المشترين');
        if (r.ordersPerBuyer != null) lines.push('متوسط الطلبات لكل مشتري: ' + fmt(r.ordersPerBuyer, 2));
        return { text: lines.join('\n'), filename: 'retention.txt',
          note: 'معدل الاحتفاظ = (عملاء آخر الفترة − الجدد) ÷ عملاء أول الفترة، لنفس تعريف «عميل نشط» في الطرفين.' };
      } },
    { id: 'product-description-template', cat: 'biz', name: 'مولّد وصف منتج (قالب)', desc: 'قالب وصف منتج بثلاث صيغ: قصير ومفصّل ومنشور سوشيال، من مميزاتك انت — مش AI ومش كتابة تسويقية جاهزة للنشر من غير مراجعة.',
      keywords: 'product description generator template copy وصف منتج قالب تسويق متجر منشور',
      fields: [F('name', 'اسم المنتج', 'text', { wide: true, value: 'حقيبة ظهر عصرية' }),
        F('category', 'تصنيف المنتج (اختياري)', 'text', { value: 'حقائب' }),
        F('features', 'المميزات — كل ميزة في سطر', 'textarea',
          { wide: true, value: 'خامة مقاومة للمياه\nجيب مبطن للابتوب 15 بوصة\nضمان سنة ضد عيوب الصناعة' }),
        F('audience', 'الجمهور المستهدف (اختياري)', 'text', { wide: true, value: 'طلاب وموظفين بيتنقلوا يوميًا' }),
        SEL('tone', 'نبرة الوصف', [OPT('friendly', 'ودودة بسيطة'), OPT('formal', 'رسمية'), OPT('sales', 'بيعية حماسية')], 'friendly'),
        F('price', 'السعر كنص (اختياري)', 'text', { value: '899 جنيه' }),
        F('cta', 'دعوة الإجراء (اختياري)', 'text', { wide: true, value: 'اطلب دلوقتي والدفع عند الاستلام' })],
      run: function (v) {
        var r = productDescriptionTemplate(v.name, v.category, v.features, v.audience, v.tone, v.price, v.cta);
        return { text: r.text, filename: 'product-description.txt',
          note: 'ده قالب بيتركب من كلامك — راجع الصياغة والادعاءات قبل النشر، ومتكتبش ميزة مش موجودة فعلًا في المنتج.' };
      } },
    { id: 'sales-commission-calculator', cat: 'biz', name: 'حاسبة عمولة مبيعات بشرائح', desc: 'عمولة مبيعات بشرائح تصاعدية انت بتدخلها، فوق مرتب أساسي اختياري.',
      keywords: 'sales commission tiers calculator عمولة مبيعات شرائح مرتب نسبة بائع',
      fields: [F('sales', 'إجمالي المبيعات في الفترة', 'number', { value: 180000, min: 0, step: 'any' }),
        F('base', 'مرتب أساسي (اختياري)', 'number', { value: 8000, min: 0, step: 'any' }),
        F('tiers', 'شرائح العمولة — كل شريحة في سطر: الحد الأعلى, النسبة% (و* لآخر شريحة)', 'textarea',
          { wide: true, value: '50000, 2\n100000, 3\n*, 5',
            hint: 'مثال: أول 50 ألف بـ2%، واللي بعده لحد 100 ألف بـ3%، والباقي بـ5%' })],
      run: function (v) {
        var r = salesCommissionCalc(v.sales, v.tiers, v.base);
        var lines = ['مبيعات الفترة: ' + fmt(r.sales)];
        r.rows.forEach(function (row) {
          if (row.taxable <= 0) return;
          lines.push('شريحة ' + fmt(row.from, 0) + ' – ' + (row.to === Infinity ? 'فأكثر' : fmt(row.to, 0)) +
            ' بنسبة ' + fmt(row.rate) + '%: ' + fmt(row.taxable) + ' ← عمولة ' + fmt(row.due));
        });
        if (r.uncovered > 0) lines.push('تنبيه: فيه ' + fmt(r.uncovered) + ' مبيعات فوق آخر شريحة من غير عمولة — ضيف شريحة أخيرة بـ*.');
        lines.push('------------------------',
          'إجمالي العمولة: ' + fmt(r.commission) + ' (معدل فعلي ' + fmt(r.effectiveRatePercent, 2) + '% من المبيعات)',
          'إجمالي المستحق مع الأساسي: ' + fmt(r.totalPay));
        return { text: lines.join('\n'), filename: 'sales-commission.txt',
          note: 'الشرائح بتتحسب تصاعديًا على الجزء اللي جوه كل شريحة بس، مش على إجمالي المبيعات كله.' };
      } },
    { id: 'meeting-minutes-template', cat: 'biz', name: 'قالب محضر اجتماع', desc: 'قالب محضر اجتماع منظم: حضور وجدول أعمال وقرارات ومهام متابعة بمسؤول وموعد.',
      keywords: 'meeting minutes template agenda decisions actions محضر اجتماع قالب قرارات مهام متابعة',
      fields: [F('title', 'عنوان الاجتماع', 'text', { wide: true, value: 'اجتماع متابعة المشروع الأسبوعي' }),
        F('when', 'التاريخ والوقت (اختياري)', 'text', { value: '' }),
        F('attendees', 'الحضور — كل شخص في سطر', 'textarea', { wide: true, value: 'أحمد — مدير المشروع\nسارة — التصميم\nمحمد — التطوير' }),
        F('agenda', 'جدول الأعمال — كل بند في سطر (اختياري)', 'textarea', { wide: true, value: 'مراجعة تقدم الأسبوع\nمشاكل التشغيل\nخطة الأسبوع الجاي' }),
        F('decisions', 'القرارات — كل قرار في سطر (اختياري)', 'textarea', { wide: true, value: 'اعتماد موعد الإطلاق التجريبي' }),
        F('actions', 'مهام المتابعة — كل مهمة في سطر: المهمة | المسؤول | الموعد (اختياري)', 'textarea',
          { wide: true, value: 'إرسال العرض النهائي | أحمد | الخميس\nمراجعة التصميمات | سارة | الأحد' })],
      run: function (v) {
        var r = meetingMinutesTemplate(v.title, v.when, v.attendees, v.agenda, v.decisions, v.actions);
        return { text: r.text, filename: 'meeting-minutes.txt',
          note: 'قالب تنسيق بس — المحضر الرسمي محتاج مراجعة واعتماد الحضور حسب نظام شركتك.' };
      } },
    { id: 'hiring-cost-calculator', cat: 'biz', name: 'حاسبة تكلفة التوظيف', desc: 'التكلفة الحقيقية للموظف في أول سنة: مرتب محمّل بأعباء بتدخلها بنفسك + توظيف وتأهيل ومعدات.',
      keywords: 'hiring cost calculator employee loaded cost تكلفة توظيف موظف مرتب أعباء تأهيل',
      fields: [F('salary', 'المرتب الشهري للموظف', 'number', { value: 15000, min: 0, step: 'any' }),
        F('hires', 'عدد التعيينات', 'number', { value: 3, min: 1, step: 1 }),
        F('recruitment', 'تكلفة التوظيف للفرد (إعلانات، مقابلات…)', 'number', { value: 5000, min: 0, step: 'any' }),
        F('onboarding', 'تكلفة التأهيل والتدريب للفرد', 'number', { value: 8000, min: 0, step: 'any' }),
        F('equipment', 'تكلفة المعدات للفرد', 'number', { value: 25000, min: 0, step: 'any' }),
        F('charges', 'أعباء إضافية على المرتب % (تأمينات ومزايا — نسبتك انت)', 'number', { value: 25, min: 0, max: 200, step: 'any' })],
      run: function (v) {
        var r = hiringCostCalc(v.salary, v.hires, v.recruitment, v.onboarding, v.equipment, v.charges);
        var lines = [
          'مرتب شهري: ' + fmt(r.monthlySalary) + ' · تكلفة شهرية محمّلة بأعباء ' + fmt(r.employerChargesPercent, 0) + '%: ' + fmt(r.monthlyLoadedCost),
          'تكاليف مرة واحدة للفرد: توظيف ' + fmt(r.recruitmentPerHire) + ' + تأهيل ' + fmt(r.onboardingPerHire) +
            ' + معدات ' + fmt(r.equipmentPerHire) + ' = ' + fmt(r.oneTimePerHire),
          'تكلفة أول سنة للفرد الواحد: ' + fmt(r.firstYearPerHire) +
            ' (أعلى من المرتب السنوي وحده بـ' + fmt(r.extraOverSalaryPercent, 1) + '%)',
          'تكلفة أول سنة لـ' + fmt(r.hires, 0) + ' تعيينات: ' + fmt(r.firstYearTotal)];
        return { text: lines.join('\n'), filename: 'hiring-cost.txt',
          note: 'نسبة الأعباء من إدخالك انت — مش رقم قانوني جاهز؛ التأمينات والمزايا الفعلية بتختلف حسب البلد والعقد، راجع المحاسبة والموارد البشرية.' };
      } },
    { id: 'swot-analysis-template', cat: 'biz', name: 'قالب تحليل SWOT تفاعلي', desc: 'قالب تحليل SWOT: قوة وضعف وفرص وتهديدات، مع أسئلة بتربطهم ببعض لتحويلهم لخطة.',
      keywords: 'swot analysis template strengths weaknesses opportunities threats تحليل سوات قالب قوة ضعف فرص تهديدات',
      fields: [F('name', 'اسم النشاط أو المشروع', 'text', { wide: true, value: 'متجر إلكتروني للملابس' }),
        F('strengths', 'نقاط القوة — كل نقطة في سطر', 'textarea', { wide: true, value: 'تشكيلة مميزة مش عند المنافسين\nتوصيل سريع داخل المدينة' }),
        F('weaknesses', 'نقاط الضعف — كل نقطة في سطر', 'textarea', { wide: true, value: 'فريق صغير وكل الشغل على شخصين\nميزانية تسويق محدودة' }),
        F('opportunities', 'الفرص — كل فرصة في سطر', 'textarea', { wide: true, value: 'نمو الشراء أونلاين في المحافظات\nموسم أعياد قريب' }),
        F('threats', 'التهديدات — كل تهديد في سطر', 'textarea', { wide: true, value: 'منافسون بيخفضوا الأسعار\nارتفاع تكلفة الإعلانات' })],
      run: function (v) {
        var r = swotTemplate(v.name, v.strengths, v.weaknesses, v.opportunities, v.threats);
        return { text: r.text, filename: 'swot-analysis.txt',
          note: 'قالب تفكير منظم — قيمته في صدق النقاط اللي بتكتبها، خصوصًا نقاط الضعف.' };
      } },
    { id: 'consultant-hourly-rate-calculator', cat: 'biz', name: 'حاسبة سعر ساعة استشاري', desc: 'سعر ساعة ويوم استشاري من دخلك المستهدف وساعاتك القابلة للفوترة ومصاريفك واحتياطي ضرائب تقديري.',
      keywords: 'consultant hourly rate day rate calculator سعر ساعة استشاري يوم دخل مستهدف فوترة',
      fields: [F('income', 'الدخل السنوي المستهدف', 'number', { value: 600000, min: 0, step: 'any' }),
        F('hoursWeek', 'ساعات قابلة للفوترة أسبوعيًا', 'number', { value: 20, min: 0, step: 'any',
          hint: 'مش كل ساعات الشغل قابلة للفوترة — الاجتماعات والتسويق والإدارة بره الحساب' }),
        F('weeks', 'أسابيع شغل في السنة', 'number', { value: 46, min: 1, max: 52, step: 'any' }),
        F('expenses', 'مصاريف سنوية (أدوات، مكتب، تأمين…)', 'number', { value: 60000, min: 0, step: 'any' }),
        F('taxReserve', 'احتياطي ضرائب ورسوم % (تقديري منك)', 'number', { value: 15, min: 0, max: 90, step: 'any' })],
      run: function (v) {
        var r = consultantRateCalc(v.income, v.hoursWeek, v.weeks, v.expenses, v.taxReserve);
        var lines = [
          'ساعات قابلة للفوترة سنويًا: ' + fmt(r.billableHoursYear, 0) + ' ساعة',
          'إيراد سنوي لازم تحققه: ' + fmt(r.neededRevenue) + ' (حوالي ' + fmt(r.monthlyRevenueNeeded) + ' شهريًا)',
          'سعر الساعة المقترح: ' + fmt(r.hourlyRate),
          'سعر نص يوم (4 ساعات): ' + fmt(r.halfDayRate) + ' · سعر اليوم (8 ساعات): ' + fmt(r.dayRate)];
        return { text: lines.join('\n'), filename: 'consultant-rate.txt',
          note: 'احتياطي الضرائب نسبة تقديرية منك — مش حساب ضريبي رسمي. السعر النهائي بيتأثر بالسوق وخبرتك ونوع العميل.' };
      } },
    { id: 'youtube-content-plan-template', cat: 'biz', name: 'قالب خطة محتوى يوتيوب', desc: 'قالب خطة فيديوهات يوتيوب لأسابيع: محاور محتوى وصيغ متنوعة وقائمة تجهيز لكل فيديو.',
      keywords: 'youtube content plan template calendar videos channel خطة محتوى يوتيوب قالب فيديوهات قناة تقويم',
      fields: [F('channel', 'اسم القناة', 'text', { wide: true, value: 'قناة تعليم التصميم' }),
        F('niche', 'مجال القناة', 'text', { wide: true, value: 'تعليم التصميم للمبتدئين' }),
        F('audience', 'الجمهور المستهدف (اختياري)', 'text', { wide: true, value: 'مبتدئين عايزين يشتغلوا فريلانس' }),
        F('perWeek', 'فيديوهات أسبوعيًا', 'number', { value: 2, min: 1, max: 7, step: 1 }),
        F('weeks', 'عدد أسابيع الخطة', 'number', { value: 4, min: 1, max: 12, step: 1 }),
        F('pillars', 'محاور المحتوى — كل محور في سطر', 'textarea',
          { wide: true, value: 'شروحات أساسية\nأخطاء المبتدئين\nمشاريع تطبيقية' }),
        F('goal', 'هدف الفترة (اختياري)', 'text', { wide: true, value: 'الوصول لأول 1000 مشترك' })],
      run: function (v) {
        var r = youtubeContentPlanTemplate(v.channel, v.niche, v.audience, v.perWeek, v.weeks, v.pillars, v.goal);
        return { text: r.text, filename: 'youtube-content-plan.txt',
          note: 'ده قالب تخطيط — العناوين والأفكار النهائية منك، والانتظام أهم من كمال أول فيديوهات.' };
      } },
    { id: 'reels-content-calendar-template', cat: 'biz', name: 'قالب تقويم محتوى ريلز', desc: 'قالب تقويم ريلز يومي لحد 30 يوم: محاور متناوبة وأفكار بدايات جاذبة وقواعد تنفيذ.',
      keywords: 'reels content calendar template instagram short video تقويم ريلز قالب محتوى انستجرام فيديو قصير',
      fields: [F('account', 'اسم الحساب أو النشاط', 'text', { wide: true, value: 'متجر ملابس أونلاين' }),
        F('niche', 'مجال المحتوى', 'text', { wide: true, value: 'تنسيق ملابس وعروض المتجر' }),
        F('days', 'عدد أيام التقويم', 'number', { value: 14, min: 3, max: 30, step: 1 }),
        F('pillars', 'محاور الريلز — كل محور في سطر', 'textarea',
          { wide: true, value: 'نصائح تنسيق\nمنتجات جديدة\nآراء عملاء\nعروض وخصومات' }),
        F('cta', 'دعوة إجراء ثابتة (اختياري)', 'text', { wide: true, value: 'اطلب من رابط البايو — الدفع عند الاستلام' })],
      run: function (v) {
        var r = reelsContentCalendarTemplate(v.account, v.niche, v.days, v.pillars, v.cta);
        return { text: r.text, filename: 'reels-calendar.txt',
          note: 'قالب تنظيم بس — راجع أي صوت أو مادة بتستخدمها من ناحية حقوق النشر قبل الرفع.' };
      } },
    { id: 'adsense-earnings-estimator-manual', cat: 'biz', name: 'مقدّر أرباح AdSense (إدخال يدوي)', desc: 'تقدير شهري ويومي وسنوي من مشاهدات وRPM انت بتدخلهم بنفسك — تقديري بإدخال يدوي، من غير أي وعد بأرباح.',
      keywords: 'adsense earnings estimator rpm manual revenue calculator أرباح ادسنس تقدير مشاهدات يوتيوب موقع',
      fields: [F('views', 'المشاهدات الشهرية', 'number', { value: 100000, min: 0, step: 'any' }),
        F('rpm', 'RPM — إيراد كل 1000 مشاهدة (بإدخالك اليدوي)', 'number', { value: 30, min: 0, step: 'any',
          hint: 'خده من حسابك في AdSense أو حط تقديرك — الأداة مش بتجيب أرقام من بره' }),
        F('pct', 'نسبة المشاهدات المؤهلة للإعلانات %', 'number', { value: 80, min: 0, max: 100, step: 'any' }),
        F('currency', 'العملة (اختياري)', 'text', { value: 'جنيه' })],
      run: function (v) {
        var r = adsenseEarningsEstimatorManual(v.views, v.rpm, v.pct, v.currency);
        var lines = [
          'مشاهدات مؤهلة للإعلانات: ' + fmt(r.eligibleViews, 0) + ' من ' + fmt(r.monthlyViews, 0) +
            ' (' + fmt(r.monetizedPercent, 0) + '%)',
          'تقدير شهري: ' + fmt(r.monthlyEstimate) + ' ' + r.currency +
            ' · يومي: ' + fmt(r.dailyEstimate) + ' · سنوي: ' + fmt(r.annualEstimate),
          'سيناريو أقل بـ30%: ' + fmt(r.lowScenario) + ' شهريًا · سيناريو أعلى بـ30%: ' +
            fmt(r.highScenario) + ' شهريًا'];
        return { text: lines.join('\n'), filename: 'adsense-estimate.txt',
          note: 'ده تقدير حسابي بإدخال يدوي منك للـRPM والمشاهدات — مش وعد بأرباح. الأرباح الفعلية بتتغير حسب البلد والموسم ونوع المحتوى وسياسات المنصة.' };
      } },
    { id: 'video-description-template', cat: 'biz', name: 'قالب وصف فيديو', desc: 'قالب وصف فيديو منظم: ملخص وفصول زمنية وروابط وهاشتاجات ودعوة إجراء.',
      keywords: 'video description template youtube chapters hashtags وصف فيديو قالب يوتيوب فصول هاشتاج',
      fields: [F('title', 'عنوان الفيديو', 'text', { wide: true, value: 'إزاي تبدأ التصميم من الصفر' }),
        F('summary', 'ملخص الفيديو في سطرين', 'textarea',
          { wide: true, value: 'في الفيديو ده هنمشي خطوة بخطوة من اختيار الأدوات لحد أول تصميم كامل.' }),
        F('chapters', 'الفصول الزمنية — كل فصل في سطر (اختياري)', 'textarea',
          { wide: true, value: '00:00 المقدمة\n01:20 اختيار الأدوات\n05:40 أول تطبيق عملي' }),
        F('links', 'روابط مفيدة — كل رابط في سطر (اختياري)', 'textarea',
          { wide: true, value: 'قائمة تشغيل للمبتدئين | https://example.com/playlist' }),
        F('hashtags', 'الهاشتاجات (اختياري)', 'text', { wide: true, value: 'تصميم تعليم_التصميم فريلانس' }),
        F('cta', 'دعوة الإجراء (اختياري)', 'text', { wide: true, value: 'اشترك في القناة وفعّل الجرس عشان يوصلك الدرس الجاي' })],
      run: function (v) {
        var r = videoDescriptionTemplate(v.title, v.summary, v.chapters, v.links, v.hashtags, v.cta);
        return { text: r.text, filename: 'video-description.txt',
          note: 'قالب تنسيق — راجع الروابط والفصول الزمنية على الفيديو الفعلي قبل النشر.' };
      } },
    { id: 'interview-questions-template', cat: 'biz', name: 'قالب أسئلة مقابلة عمل', desc: 'قالب أسئلة مقابلة حسب المسمى والمستوى والمهارات، مع نموذج تقييم سريع للمرشح.',
      keywords: 'interview questions template hiring candidate evaluation أسئلة مقابلة قالب توظيف مرشح تقييم',
      fields: [F('role', 'المسمى الوظيفي', 'text', { wide: true, value: 'مصمم جرافيك' }),
        SEL('level', 'مستوى الوظيفة', [OPT('junior', 'مبتدئ'), OPT('mid', 'متوسط الخبرة'),
          OPT('senior', 'خبير/قيادي')], 'mid'),
        F('skills', 'المهارات المطلوبة — كل مهارة في سطر', 'textarea',
          { wide: true, value: 'فوتوشوب وإليستريتور\nالهوية البصرية\nإدارة الوقت وتسليم المواعيد' }),
        F('company', 'اسم الشركة (اختياري)', 'text', { value: '' })],
      run: function (v) {
        var r = interviewQuestionsTemplate(v.role, v.level, v.skills, v.company);
        return { text: r.text, filename: 'interview-questions.txt',
          note: 'قالب أسئلة عام — تجنّب الأسئلة الشخصية غير المرتبطة بالوظيفة، وقيّم كل المرشحين بنفس المعايير.' };
      } },
    { id: 'job-description-template', cat: 'biz', name: 'قالب وصف وظيفي وإعلان توظيف', desc: 'قالب إعلان وظيفة كامل: الدور والمسؤوليات والمتطلبات والمزايا وطريقة التقديم.',
      keywords: 'job description template posting hiring vacancy وصف وظيفي قالب إعلان توظيف وظيفة شاغرة',
      fields: [F('title', 'المسمى الوظيفي', 'text', { wide: true, value: 'مسؤول خدمة عملاء' }),
        F('company', 'اسم الشركة (اختياري)', 'text', { value: 'شركة تسويق رقمي' }),
        F('location', 'مكان العمل (اختياري)', 'text', { value: 'القاهرة' }),
        SEL('type', 'نوع العمل', [OPT('full', 'دوام كامل'), OPT('part', 'دوام جزئي'),
          OPT('remote', 'عن بُعد'), OPT('hybrid', 'هجين'), OPT('freelance', 'عمل حر/مشروع')], 'full'),
        F('responsibilities', 'المسؤوليات — كل مسؤولية في سطر', 'textarea',
          { wide: true, value: 'الرد على استفسارات العملاء على واتساب والبريد\nمتابعة الطلبات لحد التسليم\nتسجيل الملاحظات المتكررة ورفعها للإدارة' }),
        F('requirements', 'المتطلبات — كل متطلب في سطر', 'textarea',
          { wide: true, value: 'خبرة سنة على الأقل في خدمة العملاء\nكتابة عربية سليمة وسرعة رد\nإجادة أساسيات إكسل' }),
        F('benefits', 'المزايا — كل ميزة في سطر (اختياري)', 'textarea',
          { wide: true, value: 'تأمين طبي\nإجازة أسبوعية يومين' })],
      run: function (v) {
        var r = jobDescriptionTemplate(v.title, v.company, v.location, v.type,
          v.responsibilities, v.requirements, v.benefits);
        return { text: r.text, filename: 'job-description.txt',
          note: 'قالب إعلان — املأ الأماكن بين الأقواس، وراجع أي متطلبات قانونية أو تمييزية قبل النشر.' };
      } },
    { id: 'employee-onboarding-checklist', cat: 'biz', name: 'قائمة تأهيل موظف جديد (قالب)', desc: 'قالب قائمة تأهيل من قبل أول يوم لحد 90 يوم، بتواريخ محسوبة من تاريخ البدء وأدوات مطلوبة.',
      keywords: 'employee onboarding checklist template new hire 30 60 90 تأهيل موظف جديد قائمة قالب استقبال',
      fields: [F('employee', 'اسم الموظف الجديد (اختياري)', 'text', { value: '' }),
        F('role', 'المسمى الوظيفي', 'text', { wide: true, value: 'محاسب' }),
        F('startDate', 'تاريخ بدء العمل (اختياري)', 'date'),
        F('manager', 'المدير المباشر (اختياري)', 'text', { value: '' }),
        F('tools', 'الأدوات والحسابات — كل أداة في سطر (اختياري)', 'textarea',
          { wide: true, value: 'بريد الشركة\nحساب النظام المحاسبي\nلابتوب وشاشة إضافية' })],
      run: function (v) {
        var r = employeeOnboardingChecklist(v.employee, v.role, v.startDate, v.manager, v.tools);
        return { text: r.text, filename: 'employee-onboarding.txt',
          note: 'قالب عام — عدّل المهام على طبيعة الدور وسياسات شركتك، خصوصًا فترة التجربة والتقييم.' };
      } },
    { id: 'ecommerce-return-rate-calculator', cat: 'biz', name: 'حاسبة معدل مرتجعات التجارة الإلكترونية', desc: 'معدل المرتجعات بالطلبات وبالقيمة وصافي المبيعات بعد المرتجعات لنفس الفترة.',
      keywords: 'ecommerce return rate calculator refunds orders معدل مرتجعات متجر إلكتروني استرجاع طلبات',
      fields: [F('orders', 'إجمالي الطلبات في الفترة', 'number', { value: 2000, min: 1, step: 1 }),
        F('returns', 'الطلبات المرتجعة في نفس الفترة', 'number', { value: 160, min: 0, step: 1 }),
        F('returnedValue', 'قيمة المرتجعات (اختياري)', 'number', { value: 72000, min: 0, step: 'any' }),
        F('revenue', 'إجمالي المبيعات قبل المرتجعات (اختياري)', 'number', { value: 900000, min: 0, step: 'any' })],
      run: function (v) {
        var r = ecommerceReturnRateCalc(v.orders, v.returns, v.returnedValue, v.revenue);
        var lines = [
          'معدل المرتجعات: ' + fmt(r.returnRatePercent, 2) + '% (' + fmt(r.returns, 0) +
            ' من ' + fmt(r.orders, 0) + ' طلب) · طلبات مستقرة: ' + fmt(r.keptOrders, 0) +
            ' (' + fmt(r.keptRatePercent, 2) + '%)'];
        if (r.valueReturnRatePercent != null) {
          lines.push('معدل المرتجعات بالقيمة: ' + fmt(r.valueReturnRatePercent, 2) +
            '% · صافي المبيعات بعد المرتجعات: ' + fmt(r.netRevenue));
        }
        if (r.avgReturnedOrderValue != null) {
          lines.push('متوسط قيمة الطلب المرتجع: ' + fmt(r.avgReturnedOrderValue));
        }
        return { text: lines.join('\n'), filename: 'return-rate.txt',
          note: 'الأرقام لازم تكون لنفس الفترة — مرتجعات الشهر ده ممكن تكون من طلبات شهر فات، فالأدق تربط المرتجع بطلباته الأصلية.' };
      } },
    { id: 'cart-abandonment-calculator', cat: 'biz', name: 'حاسبة معدل ترك سلة الشراء', desc: 'معدل ترك السلة ومعدل إكمال الشراء وقيمة السلال المتروكة بمتوسط قيمة سلة بتدخله.',
      keywords: 'cart abandonment rate calculator checkout ecommerce ترك سلة شراء متجر إكمال طلب',
      fields: [F('carts', 'السلال المنشأة أو بدايات الدفع', 'number', { value: 5000, min: 1, step: 1 }),
        F('completed', 'الطلبات المكتملة', 'number', { value: 1500, min: 0, step: 1 }),
        F('avgValue', 'متوسط قيمة السلة (اختياري)', 'number', { value: 650, min: 0, step: 'any' })],
      run: function (v) {
        var r = cartAbandonmentCalc(v.carts, v.completed, v.avgValue);
        var lines = [
          'سلال متروكة: ' + fmt(r.abandoned, 0) + ' من ' + fmt(r.carts, 0) +
            ' · معدل الترك: ' + fmt(r.abandonmentRatePercent, 2) +
            '% · معدل الإكمال: ' + fmt(r.completionRatePercent, 2) + '%'];
        if (r.abandonedValue != null) {
          lines.push('قيمة السلال المتروكة بمتوسط ' + fmt(r.avgCartValue) + ': ' + fmt(r.abandonedValue),
            'لو استرجعت 10% منها بس: حوالي ' + fmt(r.recoveredValueAt10Percent) + ' مبيعات إضافية محتملة');
        }
        return { text: lines.join('\n'), filename: 'cart-abandonment.txt',
          note: 'قيمة السلال المتروكة قيمة محتملة مش خسارة مؤكدة — جزء من المتسوقين كان بيقارن أسعار بس. حدّد تعريف «سلة» واحد وثبّته كل فترة.' };
      } },
    { id: 'average-order-value-calculator', cat: 'biz', name: 'حاسبة متوسط قيمة الطلب AOV', desc: 'متوسط قيمة الطلب من الإيراد وعدد الطلبات، والفجوة لهدف بتحدده وعدد المنتجات لكل طلب.',
      keywords: 'average order value aov calculator ecommerce متوسط قيمة الطلب متجر مبيعات',
      fields: [F('revenue', 'إجمالي إيراد الطلبات في الفترة', 'number', { value: 450000, min: 0, step: 'any' }),
        F('orders', 'عدد الطلبات', 'number', { value: 1000, min: 1, step: 1 }),
        F('target', 'متوسط قيمة طلب مستهدف (اختياري)', 'number', { value: 550, min: 0, step: 'any' }),
        F('items', 'عدد المنتجات المباعة (اختياري)', 'number', { value: 2400, min: 0, step: 'any' })],
      run: function (v) {
        var r = averageOrderValueCalc(v.revenue, v.orders, v.target, v.items);
        var lines = ['متوسط قيمة الطلب (AOV): ' + fmt(r.aov) +
          ' (' + fmt(r.revenue) + ' ÷ ' + fmt(r.orders, 0) + ' طلب)'];
        if (r.targetAov != null) {
          lines.push(r.gapPerOrder > 0
            ? 'الفجوة للهدف ' + fmt(r.targetAov) + ': ' + fmt(r.gapPerOrder) +
              ' لكل طلب — إيراد إضافي مطلوب لنفس عدد الطلبات: ' + fmt(r.extraRevenueNeeded)
            : 'انت فوق الهدف ' + fmt(r.targetAov) + ' بـ' + fmt(-r.gapPerOrder) + ' لكل طلب.');
        }
        if (r.itemsPerOrder != null) {
          lines.push('منتجات لكل طلب: ' + fmt(r.itemsPerOrder, 2) +
            ' · إيراد لكل منتج: ' + fmt(r.revenuePerItem));
        }
        return { text: lines.join('\n'), filename: 'average-order-value.txt',
          note: 'حدّد هل الإيراد شامل الشحن والضرائب والمرتجعات ولا لا، وثبّت نفس التعريف كل فترة عشان المقارنة تبقى صح.' };
      } },
    { id: 'stock-days-cover-calculator', cat: 'biz', name: 'حاسبة أيام تغطية المخزون', desc: 'المخزون الحالي يكفي كام يوم بمتوسط بيعك اليومي، ونقطة إعادة الطلب وكمية مقترحة لهدف تغطية.',
      keywords: 'stock days cover inventory reorder point calculator أيام تغطية مخزون إعادة طلب بيع يومي',
      fields: [F('stock', 'المخزون الحالي (وحدة)', 'number', { value: 850, min: 0, step: 'any' }),
        F('daily', 'متوسط البيع اليومي (وحدة)', 'number', { value: 40, min: 0, step: 'any' }),
        F('lead', 'مدة توريد المورد بالأيام (اختياري)', 'number', { value: 7, min: 0, max: 365, step: 'any' }),
        F('safety', 'أيام مخزون أمان (اختياري)', 'number', { value: 3, min: 0, max: 365, step: 'any' }),
        F('target', 'أيام تغطية مستهدفة بعد الطلب (اختياري)', 'number', { value: 30, min: 0, max: 730, step: 'any' })],
      run: function (v) {
        var r = stockDaysCoverCalc(v.stock, v.daily, v.lead, v.safety, v.target);
        var lines = [
          'أيام التغطية: ' + fmt(r.daysCover, 1) + ' يوم (حوالي ' + fmt(r.weeksCover, 1) +
            ' أسبوع) بمعدل ' + fmt(r.avgDailySales) + ' وحدة يوميًا',
          'نقطة إعادة الطلب: ' + fmt(r.reorderPoint, 0) + ' وحدة (توريد ' + fmt(r.leadTimeDays, 0) +
            ' يوم + أمان ' + fmt(r.safetyDays, 0) + ' يوم) — ' +
            (r.needsReorder ? 'المخزون الحالي عند النقطة دي أو تحتها: اطلب دلوقتي.'
              : 'المخزون الحالي فوق النقطة دي.'),
          'المخزون المتوقع بعد مدة التوريد: ' + fmt(r.stockAfterLeadTime, 0) + ' وحدة'];
        if (r.suggestedOrderQty != null) {
          lines.push('كمية طلب مقترحة لتغطية ' + fmt(r.targetCoverDays, 0) + ' يوم: ' +
            fmt(r.suggestedOrderQty, 0) + ' وحدة');
        }
        return { text: lines.join('\n'), filename: 'stock-days-cover.txt',
          note: 'الحساب على متوسط بيع ثابت — المواسم والعروض بتغيّر المعدل، فراجع المتوسط على فترة قريبة وممثلة.' };
      } },
    { id: 'supplier-comparison-template', cat: 'biz', name: 'قالب مقارنة موردين', desc: 'قالب مقارنة موردين بتكلفة الوحدة شاملة الشحن عند الحد الأدنى، والأرخص والأسرع وأسئلة قبل القرار.',
      keywords: 'supplier comparison template landed cost sourcing مقارنة موردين قالب تكلفة وحدة شحن توريد',
      fields: [F('product', 'المنتج أو الخامة', 'text', { wide: true, value: 'علب تغليف كرتون' }),
        F('suppliers', 'الموردون — كل مورد في سطر: الاسم, سعر الوحدة, الشحن الإجمالي, مدة التوريد بالأيام, الحد الأدنى, تقييم الجودة من 5 (اختياري)', 'textarea',
          { wide: true, value: 'مورد أ, 50, 500, 7, 100, 4\nمورد ب, 46, 900, 12, 200, 4.5\nمورد ج, 53, 0, 3, 50, 3.5',
            hint: 'تكلفة الوحدة بالشحن بتتحسب عند الحد الأدنى للطلب' })],
      run: function (v) {
        var r = supplierComparisonTemplate(v.product, v.suppliers);
        return { text: r.text, filename: 'supplier-comparison.txt',
          note: 'قالب مقارنة بالأرقام اللي بتدخلها — تقييم الجودة تقييمك انت، والأرخص مش دايمًا الأفضل لو الجودة أو الالتزام أضعف.' };
      } },
    { id: 'email-campaign-metrics-calculator', cat: 'biz', name: 'حاسبة مؤشرات حملة بريد إلكتروني', desc: 'معدلات الارتداد والفتح والنقر والتحويل وعائد الحملة من أرقام منصتك.',
      keywords: 'email campaign metrics open rate ctr ctor conversion roi حملة بريد مؤشرات فتح نقر تحويل',
      fields: [F('sent', 'الرسائل المرسلة', 'number', { value: 10000, min: 1, step: 1 }),
        F('bounced', 'الرسائل المرتدة (اختياري)', 'number', { value: 200, min: 0, step: 1 }),
        F('opened', 'الفتح الفريد', 'number', { value: 2450, min: 0, step: 1 }),
        F('clicked', 'النقرات الفريدة', 'number', { value: 490, min: 0, step: 1 }),
        F('conversions', 'التحويلات (اختياري)', 'number', { value: 98, min: 0, step: 'any' }),
        F('revenue', 'الإيراد من الحملة (اختياري)', 'number', { value: 49000, min: 0, step: 'any' }),
        F('cost', 'تكلفة الحملة (اختياري)', 'number', { value: 3000, min: 0, step: 'any' })],
      run: function (v) {
        var r = emailCampaignMetricsCalc(v.sent, v.bounced, v.opened, v.clicked,
          v.conversions, v.revenue, v.cost);
        var lines = [
          'وصلت فعلًا: ' + fmt(r.delivered, 0) + ' من ' + fmt(r.sent, 0) +
            ' · معدل الارتداد: ' + fmt(r.bounceRatePercent, 2) + '%',
          'معدل الفتح: ' + fmt(r.openRatePercent, 2) + '% · معدل النقر CTR: ' + fmt(r.ctrPercent, 2) + '%' +
            (r.ctorPercent != null ? ' · النقر من الفتح CTOR: ' + fmt(r.ctorPercent, 2) + '%' : '')];
        if (r.conversionRatePercent != null) {
          lines.push('معدل التحويل من النقرات: ' + fmt(r.conversionRatePercent, 2) + '%');
        }
        if (r.revenuePerDelivered != null) {
          lines.push('إيراد لكل رسالة وصلت: ' + fmt(r.revenuePerDelivered));
        }
        if (r.roiPercent != null) lines.push('عائد الحملة ROI: ' + fmt(r.roiPercent, 1) + '%');
        return { text: lines.join('\n'), filename: 'email-campaign-metrics.txt',
          note: 'استخدم الفتح والنقر الفريد. معدل الفتح بقى أقل دقة مع حماية خصوصية البريد في بعض الأجهزة، فاعتمد على النقر والتحويل أكتر.' };
      } },
    { id: 'press-release-template', cat: 'biz', name: 'قالب بيان صحفي', desc: 'قالب بيان صحفي منظم: عنوان وملخص وتفاصيل وتصريح وتعريف بالجهة وتواصل إعلامي.',
      keywords: 'press release template media announcement بيان صحفي قالب إعلام إعلان خبر',
      fields: [F('company', 'اسم الجهة أو الشركة', 'text', { wide: true, value: 'منصة ليمون' }),
        F('headline', 'عنوان البيان', 'text', { wide: true, value: 'إطلاق خدمة توصيل جديدة في الزقازيق' }),
        F('cityDate', 'المدينة والتاريخ (اختياري)', 'text', { value: 'الزقازيق — 19 ديسمبر 2026' }),
        F('summary', 'ملخص الخبر — مين عمل إيه وإمتى وليه', 'textarea',
          { wide: true, value: 'أعلنت المنصة إطلاق خدمة توصيل طلبات داخل المدينة، بهدف تقليل وقت الانتظار ودعم المتاجر المحلية.' }),
        F('points', 'نقاط التفاصيل — كل نقطة في سطر (اختياري)', 'textarea',
          { wide: true, value: 'الخدمة تبدأ بتغطية أحياء وسط المدينة\nالطلب من خلال التطبيق أو واتساب' }),
        F('quote', 'تصريح مقتبس (اختياري)', 'textarea',
          { wide: true, value: 'هدفنا نوصل طلبات أهل المدينة لباب البيت بسرعة واعتمادية.' }),
        F('spokesperson', 'صاحب التصريح ومنصبه (اختياري)', 'text', { value: 'مدير العمليات بالمنصة' }),
        F('contact', 'بيانات التواصل الإعلامي (اختياري)', 'text', { wide: true, value: '' })],
      run: function (v) {
        var r = pressReleaseTemplate(v.company, v.headline, v.cityDate, v.summary,
          v.points, v.quote, v.spokesperson, v.contact);
        return { text: r.text, filename: 'press-release.txt',
          note: 'قالب صياغة — تأكد من دقة كل معلومة وتصريح وموافقة صاحبه قبل الإرسال لأي وسيلة إعلام.' };
      } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'biz', TOOLS: TOOLS, logic: {
    vatCalc, discountCalc, profitMargin, installmentCalc, utmBuild, whatsappLink, hashtagGenerate, invoiceGenerate, salaryCalc, compoundSavings, breakEvenCalc, roiCalc, unitPriceCompare, meetingCostCalc, contentPlanGenerate, captionCounter, emailSignatureGenerate, workingDaysCalc, overtimeCalc
    , quotationGenerate, receiptGenerate, freelancePricing, platformCommissionCalc, clientReplyTemplate, compoundDiscountCalc, psychologicalPricing, cashflowForecast, contractTemplateGenerate, productMarginAnalyze, reorderPointCalc, customerLtvCalc, conversionFunnelCalc, adBudgetPlan
, ecommerceProductPricing, adsMetricsCalc, monthlyMarketingPlanTemplate, arabicBusinessNameGenerate, competitorAnalysisTemplate, inventoryTurnoverCalc, customerAcquisitionCostCalc, churnRateCalc, npsCalc, abTestSignificance, socialEngagementRate, whatsappBroadcastTemplate, shippingCostCalc, projectTimelinePert
    , qrEncodeMatrix, qrPayloadBuild, saasPricingCalc, ltvCacAdvanced, feasibilityTemplate,
    incomeTaxBracketsCalc, restaurantFoodCostCalc, productLaunchPlanTemplate, retentionRepeatCalc,
    productDescriptionTemplate, salesCommissionCalc, meetingMinutesTemplate, hiringCostCalc,
    swotTemplate, consultantRateCalc,
    youtubeContentPlanTemplate, reelsContentCalendarTemplate, adsenseEarningsEstimatorManual,
    videoDescriptionTemplate, interviewQuestionsTemplate, jobDescriptionTemplate,
    employeeOnboardingChecklist, ecommerceReturnRateCalc, cartAbandonmentCalc,
    averageOrderValueCalc, stockDaysCoverCalc, supplierComparisonTemplate,
    emailCampaignMetricsCalc, pressReleaseTemplate,
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
