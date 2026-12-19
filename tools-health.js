/* AI BOX tools — category module: health. Lazy-loaded by tools.js core on first use.
   Classic script; registers into AIBOX_TOOL_MODULES. No network, no AI, no signup.
   User input is only ever written with textContent — never innerHTML. */
(function (root, factory) {
  var api = factory(root && root.AIBOX_HELPERS);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.AIBOX_TOOL_MODULES = root.AIBOX_TOOL_MODULES || {};
    root.AIBOX_TOOL_MODULES['health'] = api;
  }
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var err = H.err, needText = H.needText, num = H.num, fmt = H.fmt, graphemes = H.graphemes;
  var F = H.F, SEL = H.SEL, OPT = H.OPT;
  var slugify = H.slugify, htmlEntitiesEncode = H.htmlEntitiesEncode, htmlEntitiesDecode = H.htmlEntitiesDecode;
  var parseCsv = H.parseCsv, csvCell = H.csvCell, jsonParseFriendly = H.jsonParseFriendly;
  var secureRandomInt = H.secureRandomInt, capText = H.capText;

  /* ---- health / life (tools200) — every result is a rough estimate ---- */
  var HEALTH_NOTE = 'حساب تقريبي إرشادي، مش نصيحة طبية — لو عندك حالة صحية أو هدف علاجي راجع طبيب أو مختص.';
  function hNum(v, what) {
    if (v == null || String(v).trim() === '') err('اكتب رقم في خانة «' + what + '».');
    return num(v, what);
  }
  function hOptNum(v, what, fallback) {
    if (v == null || String(v).trim() === '') return fallback;
    return num(v, what);
  }
  function hRange(n, min, max, msg) {
    if (!isFinite(n) || n < min || n > max) err(msg);
    return n;
  }
  function hSex(v) {
    if (v !== 'male' && v !== 'female') err('اختر الجنس الأول — المعادلات بتختلف بين الرجالة والستات.');
    return v;
  }

  var ACTIVITY_LEVELS = {
    sedentary: { factor: 1.2, label: 'قليل الحركة (مكتب وقعدة أغلب اليوم)' },
    light: { factor: 1.375, label: 'نشاط خفيف (تمرين 1–3 أيام/أسبوع)' },
    moderate: { factor: 1.55, label: 'نشاط متوسط (تمرين 3–5 أيام/أسبوع)' },
    active: { factor: 1.725, label: 'نشاط عالي (تمرين 6–7 أيام/أسبوع)' },
    athlete: { factor: 1.9, label: 'نشاط شديد جدًا (رياضي أو شغل بدني تقيل)' }
  };
  function tdeeCalc(sex, age, weightKg, heightCm, activity) {
    var s = hSex(sex);
    var a = hRange(hNum(age, 'العمر'), 18, 100, 'العمر لازم يكون بين 18 و100 سنة — المعادلة دي للبالغين.');
    var w = hRange(hNum(weightKg, 'الوزن بالكيلو'), 30, 300, 'الوزن لازم يكون بين 30 و300 كيلو.');
    var h = hRange(hNum(heightCm, 'الطول بالسم'), 120, 230, 'الطول لازم يكون بين 120 و230 سم.');
    var level = ACTIVITY_LEVELS[activity];
    if (!level) err('اختر مستوى نشاطك اليومي الأول.');
    var bmr = 10 * w + 6.25 * h - 5 * a + (s === 'male' ? 5 : -161);
    var tdee = bmr * level.factor;
    var bmi = w / Math.pow(h / 100, 2);
    return {
      bmr: bmr, tdee: tdee, activityFactor: level.factor, activityLabel: level.label,
      bmi: bmi,
      mildDeficit: tdee - 250, deficit: tdee - 500,
      mildSurplus: tdee + 250, surplus: tdee + 500,
      lowDeficitWarning: tdee - 500 < 1200
    };
  }

  function idealWeightCalc(sex, heightCm) {
    var s = hSex(sex);
    var h = hRange(hNum(heightCm, 'الطول بالسم'), 120, 230, 'الطول لازم يكون بين 120 و230 سم.');
    var inchesOver5ft = h / 2.54 - 60;
    var devine = (s === 'male' ? 50 : 45.5) + 2.3 * inchesOver5ft;
    var robinson = (s === 'male' ? 52 : 49) + (s === 'male' ? 1.9 : 1.7) * inchesOver5ft;
    var miller = (s === 'male' ? 56.2 : 53.1) + (s === 'male' ? 1.41 : 1.36) * inchesOver5ft;
    var meters2 = Math.pow(h / 100, 2);
    return {
      heightCm: h, devine: devine, robinson: robinson, miller: miller,
      average: (devine + robinson + miller) / 3,
      bmiHealthyLow: 18.5 * meters2, bmiHealthyHigh: 24.9 * meters2
    };
  }

  function dailyWaterCalc(weightKg, exerciseMinutes, climate) {
    var w = hRange(hNum(weightKg, 'الوزن بالكيلو'), 30, 300, 'الوزن لازم يكون بين 30 و300 كيلو.');
    var exercise = hRange(hOptNum(exerciseMinutes, 'دقايق التمرين أو المجهود', 0), 0, 600, 'دقايق التمرين لازم تكون بين 0 و600 دقيقة.');
    var climateAdd = { normal: 0, hot: 0.5, veryHot: 1 };
    if (climateAdd[climate] == null) err('اختر الجو: عادي، حر، أو حر شديد.');
    var baseLiters = w * 35 / 1000;
    var exerciseLiters = exercise / 30 * 0.35;
    var totalLiters = baseLiters + exerciseLiters + climateAdd[climate];
    return {
      weightKg: w, baseLiters: baseLiters, exerciseMinutes: exercise,
      exerciseLiters: exerciseLiters, climate: climate, climateLiters: climateAdd[climate],
      totalLiters: totalLiters, totalMl: totalLiters * 1000,
      glasses: totalLiters * 1000 / 250
    };
  }

  function hParseTime(v, what) {
    var s = String(v == null ? '' : v).trim();
    var m = /^(\d{1,2}):(\d{2})$/.exec(s);
    if (!m) err('اكتب ' + what + ' بصيغة ساعة:دقيقة، مثال 23:30 أو 06:30.');
    var hh = Number(m[1]), mm = Number(m[2]);
    if (hh > 23 || mm > 59) err(what + ' مش وقت صحيح — الساعة من 0 لـ23 والدقايق من 0 لـ59.');
    return hh * 60 + mm;
  }
  function hFormatTime(totalMinutes) {
    var dayOffset = Math.floor(totalMinutes / 1440);
    var within = ((totalMinutes % 1440) + 1440) % 1440;
    var hh = Math.floor(within / 60), mm = within % 60;
    return {
      time: (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm,
      dayOffset: dayOffset
    };
  }
  function sleepScheduleCalc(mode, timeText, fallAsleepMinutes) {
    if (mode !== 'wake' && mode !== 'sleep') err('اختر: عايز تصحى الساعة كام، ولا هتنام الساعة كام؟');
    var target = hParseTime(timeText, mode === 'wake' ? 'وقت الاستيقاظ' : 'وقت النوم');
    var latency = Math.round(hRange(hOptNum(fallAsleepMinutes, 'دقايق الدخول في النوم', 14), 0, 120,
      'دقايق الدخول في النوم لازم تكون بين 0 و120 دقيقة.'));
    var options = [6, 5, 4].map(function (cycles) {
      var sleepMinutes = cycles * 90;
      var moment = mode === 'wake'
        ? target - sleepMinutes - latency
        : target + latency + sleepMinutes;
      var formatted = hFormatTime(moment);
      return {
        cycles: cycles, sleepHours: sleepMinutes / 60,
        time: formatted.time, dayOffset: formatted.dayOffset
      };
    });
    return { mode: mode, latencyMinutes: latency, options: options };
  }
  var HR_ZONES = [
    { id: 'light', label: 'خفيف', low: 0.5, high: 0.6 },
    { id: 'moderate', label: 'متوسط', low: 0.6, high: 0.7 },
    { id: 'vigorous', label: 'عالي', low: 0.7, high: 0.8 },
    { id: 'peak', label: 'قريب من الأقصى', low: 0.8, high: 0.9 }
  ];
  function targetHeartRateCalc(age, restingHr, intensity) {
    var a = hRange(hNum(age, 'العمر'), 10, 100, 'العمر لازم يكون بين 10 و100 سنة.');
    var resting = hRange(hNum(restingHr, 'نبض الراحة'), 30, 120, 'نبض الراحة لازم يكون بين 30 و120 نبضة/دقيقة.');
    var maxHr = 220 - a;
    if (resting >= maxHr) err('نبض الراحة أعلى من أو يساوي أقصى نبض متوقع لعمرك — راجع الأرقام.');
    var reserve = maxHr - resting;
    var zones = HR_ZONES.map(function (z) {
      return {
        id: z.id, label: z.label, lowPercent: z.low * 100, highPercent: z.high * 100,
        lowBpm: Math.round(resting + reserve * z.low),
        highBpm: Math.round(resting + reserve * z.high)
      };
    });
    var selected = zones.filter(function (z) { return z.id === intensity; })[0];
    if (!selected) err('اختر شدة التمرين: خفيف، متوسط، عالي، أو قريب من الأقصى.');
    return { age: a, restingHr: resting, maxHr: maxHr, reserve: reserve, zones: zones, selected: selected };
  }

  function bodyFatEstimate(sex, heightCm, neckCm, waistCm, hipCm) {
    var s = hSex(sex);
    var h = hRange(hNum(heightCm, 'الطول بالسم'), 120, 230, 'الطول لازم يكون بين 120 و230 سم.');
    var neck = hRange(hNum(neckCm, 'محيط الرقبة بالسم'), 20, 80, 'محيط الرقبة لازم يكون بين 20 و80 سم.');
    var waist = hRange(hNum(waistCm, 'محيط الوسط بالسم'), 40, 250, 'محيط الوسط لازم يكون بين 40 و250 سم.');
    var percent;
    if (s === 'male') {
      if (waist <= neck) err('محيط الوسط لازم يكون أكبر من محيط الرقبة — راجع القياسات.');
      percent = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(h)) - 450;
    } else {
      var hip = hRange(hNum(hipCm, 'محيط الأرداف بالسم'), 40, 250, 'للستات لازم محيط الأرداف بين 40 و250 سم.');
      if (waist + hip <= neck) err('مجموع محيط الوسط والأرداف لازم يكون أكبر من محيط الرقبة — راجع القياسات.');
      percent = 495 / (1.29579 - 0.35004 * Math.log10(waist + hip - neck) + 0.22100 * Math.log10(h)) - 450;
    }
    if (!isFinite(percent) || percent < 2 || percent > 70) {
      err('النتيجة طلعت بره النطاق المعقول — القياسات غالبًا غلط، قيس تاني بشريط قياس على الجلد من غير ما تشد.');
    }
    var category;
    if (s === 'male') {
      category = percent < 6 ? 'دهون أساسية (قليلة جدًا)' : percent < 14 ? 'رياضي'
        : percent < 18 ? 'لياقة كويسة' : percent < 25 ? 'متوسط' : 'عالية';
    } else {
      category = percent < 14 ? 'دهون أساسية (قليلة جدًا)' : percent < 21 ? 'رياضية'
        : percent < 25 ? 'لياقة كويسة' : percent < 32 ? 'متوسط' : 'عالية';
    }
    return { sex: s, percent: percent, category: category };
  }

  var WALK_SPEEDS = {
    slow: { kmh: 3.2, met: 2.8, label: 'بطيء (3.2 كم/ساعة)' },
    normal: { kmh: 4.8, met: 3.5, label: 'عادي (4.8 كم/ساعة)' },
    brisk: { kmh: 6.4, met: 5.0, label: 'سريع (6.4 كم/ساعة)' }
  };
  function stepsCalorieEstimate(steps, weightKg, heightCm, speed) {
    var count = Math.round(hRange(hNum(steps, 'عدد الخطوات'), 1, 200000, 'عدد الخطوات لازم يكون بين خطوة و200,000 خطوة.'));
    var w = hRange(hNum(weightKg, 'الوزن بالكيلو'), 30, 300, 'الوزن لازم يكون بين 30 و300 كيلو.');
    var hasHeight = !(heightCm == null || String(heightCm).trim() === '');
    var h = hasHeight ? hRange(hNum(heightCm, 'الطول بالسم'), 120, 230, 'الطول لازم يكون بين 120 و230 سم.') : null;
    var pace = WALK_SPEEDS[speed];
    if (!pace) err('اختر سرعة المشي: بطيء، عادي، أو سريع.');
    var strideMeters = h == null ? 0.762 : h * 0.414 / 100;
    var distanceKm = count * strideMeters / 1000;
    var hours = distanceKm / pace.kmh;
    var calories = pace.met * w * hours;
    return {
      steps: count, weightKg: w, strideMeters: strideMeters, usedDefaultStride: h == null,
      distanceKm: distanceKm, durationMinutes: hours * 60,
      speedKmh: pace.kmh, speedLabel: pace.label, met: pace.met,
      calories: calories, caloriesPer1000Steps: calories / count * 1000
    };
  }

  function workoutIntervalPlan(workSeconds, restSeconds, rounds) {
    var work = Math.round(hRange(hNum(workSeconds, 'ثواني الشغل'), 5, 3600, 'ثواني الشغل لازم تكون بين 5 و3,600 ثانية.'));
    var rest = Math.round(hRange(hOptNum(restSeconds, 'ثواني الراحة', 0), 0, 3600, 'ثواني الراحة لازم تكون بين 0 و3,600 ثانية.'));
    var count = Math.round(hRange(hNum(rounds, 'عدد الجولات'), 1, 100, 'عدد الجولات لازم يكون بين جولة و100 جولة.'));
    var phases = [];
    for (var r = 1; r <= count; r++) {
      phases.push({ type: 'work', label: 'شغل', round: r, seconds: work });
      if (rest > 0 && r < count) phases.push({ type: 'rest', label: 'راحة', round: r, seconds: rest });
    }
    var totalSeconds = phases.reduce(function (s, p) { return s + p.seconds; }, 0);
    if (totalSeconds > 4 * 3600) err('إجمالي التمرين أطول من 4 ساعات — قلّل الثواني أو الجولات.');
    return {
      workSeconds: work, restSeconds: rest, rounds: count, phases: phases,
      totalSeconds: totalSeconds,
      totalWorkSeconds: work * count,
      totalRestSeconds: totalSeconds - work * count
    };
  }
  function hClock(seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(s / 60), rest = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (rest < 10 ? '0' : '') + rest;
  }
  /* ---- tools300 health: sleep cycles / food / breathing / caffeine / steps-distance ---- */
  function sleepCycleCalc(mode, timeText, fallAsleepMinutes) {
    if (mode !== 'wake' && mode !== 'sleep') err('اختر: عايز تصحى الساعة كام، ولا هتنام الساعة كام؟');
    var target = hParseTime(timeText, mode === 'wake' ? 'وقت الاستيقاظ' : 'وقت النوم');
    var latency = Math.round(hRange(hOptNum(fallAsleepMinutes, 'دقايق الدخول في النوم', 14), 0, 120,
      'دقايق الدخول في النوم لازم تكون بين 0 و120 دقيقة.'));
    var labels = { 6: 'نوم طويل (الهدف المعتاد لمعظم البالغين)', 5: 'نوم كافٍ لمعظم الناس', 4: 'نوم قصير شوية', 3: 'نوم قليل — للطوارئ بس' };
    var options = [6, 5, 4, 3].map(function (cycles) {
      var sleepMinutes = cycles * 90;
      var moment = mode === 'wake'
        ? target - sleepMinutes - latency
        : target + latency + sleepMinutes;
      var formatted = hFormatTime(moment);
      return {
        cycles: cycles, sleepMinutes: sleepMinutes, sleepHours: sleepMinutes / 60,
        totalInBedMinutes: sleepMinutes + latency,
        time: formatted.time, dayOffset: formatted.dayOffset, label: labels[cycles]
      };
    });
    return { mode: mode, latencyMinutes: latency, cycleMinutes: 90, options: options };
  }

  /* Indicative kcal per 100 g — common reference values, declared as
     rough guidance in the tool; actual values vary with recipe/preparation. */
  var FOOD_CALORIES = {
    'rice-cooked': { label: 'أرز أبيض مطبوخ', kcalPer100g: 130, servingGrams: 180, servingLabel: 'طبق متوسط (180 جم)' },
    'pasta-cooked': { label: 'مكرونة مطبوخة', kcalPer100g: 158, servingGrams: 180, servingLabel: 'طبق متوسط (180 جم)' },
    'baladi-bread': { label: 'عيش بلدي', kcalPer100g: 265, servingGrams: 60, servingLabel: 'رغيف صغير (60 جم)' },
    'foul': { label: 'فول مدمس (من غير زيت كتير)', kcalPer100g: 110, servingGrams: 200, servingLabel: 'طبق (200 جم)' },
    'taameya': { label: 'طعمية / فلافل مقلية', kcalPer100g: 333, servingGrams: 50, servingLabel: 'قرصين كبار (50 جم)' },
    'egg-boiled': { label: 'بيض مسلوق', kcalPer100g: 155, servingGrams: 50, servingLabel: 'بيضة كبيرة (50 جم)' },
    'chicken-breast': { label: 'صدور دجاج مشوية', kcalPer100g: 165, servingGrams: 150, servingLabel: 'صدر متوسط (150 جم)' },
    'beef-grilled': { label: 'لحم بقري مشوي (قليل الدهن)', kcalPer100g: 250, servingGrams: 150, servingLabel: 'قطعة متوسطة (150 جم)' },
    'fish-grilled': { label: 'سمك مشوي', kcalPer100g: 128, servingGrams: 180, servingLabel: 'سمكة متوسطة (180 جم)' },
    'french-fries': { label: 'بطاطس مقلية', kcalPer100g: 312, servingGrams: 120, servingLabel: 'طبق صغير (120 جم)' },
    'cottage-cheese': { label: 'جبن قريش', kcalPer100g: 98, servingGrams: 100, servingLabel: 'قطعة (100 جم)' },
    'yogurt': { label: 'زبادي سادة', kcalPer100g: 59, servingGrams: 170, servingLabel: 'علبة (170 جم)' },
    'milk-whole': { label: 'لبن كامل الدسم', kcalPer100g: 61, servingGrams: 240, servingLabel: 'كوب (240 مل)' },
    'lentils-cooked': { label: 'عدس مطبوخ', kcalPer100g: 116, servingGrams: 200, servingLabel: 'طبق شوربة (200 جم)' },
    'dates': { label: 'تمر', kcalPer100g: 282, servingGrams: 72, servingLabel: '3 تمرات كبار (72 جم)' },
    'banana': { label: 'موز', kcalPer100g: 89, servingGrams: 118, servingLabel: 'موزة متوسطة (118 جم)' },
    'apple': { label: 'تفاح', kcalPer100g: 52, servingGrams: 182, servingLabel: 'تفاحة متوسطة (182 جم)' },
    'orange': { label: 'برتقال', kcalPer100g: 47, servingGrams: 131, servingLabel: 'برتقالة متوسطة (131 جم)' }
  };
  function foodCaloriesCalc(foodId, amount, unit) {
    var food = FOOD_CALORIES[foodId];
    if (!food) err('اختر أكلة من القائمة.');
    var a = hRange(hNum(amount, 'الكمية'), 0.01, 100000, 'الكمية لازم تكون أكبر من صفر.');
    if (unit !== 'grams' && unit !== 'servings') err('اختر وحدة الكمية: جرام أو حصة.');
    var grams = unit === 'grams' ? a : a * food.servingGrams;
    if (grams > 10000) err('الكمية دي أكبر من 10 كيلو — راجع الرقم.');
    return {
      foodId: foodId, label: food.label,
      kcalPer100g: food.kcalPer100g, servingGrams: food.servingGrams, servingLabel: food.servingLabel,
      amount: a, unit: unit, grams: grams,
      servings: grams / food.servingGrams,
      calories: grams * food.kcalPer100g / 100
    };
  }

  var BREATHING_PATTERNS = {
    box: { label: 'تنفس الصندوق Box (4-4-4-4)', phases: [
      { type: 'inhale', label: 'شهيق', seconds: 4 },
      { type: 'hold', label: 'احبس النفس', seconds: 4 },
      { type: 'exhale', label: 'زفير', seconds: 4 },
      { type: 'hold', label: 'احبس النفس', seconds: 4 }
    ] },
    '478': { label: '4-7-8 (شهيق 4، حبس 7، زفير 8)', phases: [
      { type: 'inhale', label: 'شهيق', seconds: 4 },
      { type: 'hold', label: 'احبس النفس', seconds: 7 },
      { type: 'exhale', label: 'زفير ببطء', seconds: 8 }
    ] },
    calm: { label: 'هادئ (شهيق 4، زفير 6)', phases: [
      { type: 'inhale', label: 'شهيق', seconds: 4 },
      { type: 'exhale', label: 'زفير ببطء', seconds: 6 }
    ] }
  };
  function breathingPlan(pattern, rounds) {
    var p = BREATHING_PATTERNS[pattern];
    if (!p) err('اختر نمط التنفس: صندوق Box أو 4-7-8 أو هادئ.');
    var count = Math.round(hRange(hNum(rounds, 'عدد الجولات'), 1, 100, 'عدد الجولات لازم يكون بين جولة و100 جولة.'));
    var phases = [];
    for (var r = 1; r <= count; r++) {
      p.phases.forEach(function (phase) {
        phases.push({ type: phase.type, label: phase.label, round: r, seconds: phase.seconds });
      });
    }
    var totalSeconds = phases.reduce(function (s, x) { return s + x.seconds; }, 0);
    if (totalSeconds > 1800) err('إجمالي الجلسة أطول من 30 دقيقة — قلّل عدد الجولات.');
    return {
      pattern: pattern, patternLabel: p.label, rounds: count,
      phasesPerRound: p.phases, phases: phases,
      roundSeconds: p.phases.reduce(function (s, x) { return s + x.seconds; }, 0),
      totalSeconds: totalSeconds
    };
  }

  /* Indicative caffeine mg per typical serving — declared approximate. */
  var CAFFEINE_DRINKS = {
    'turkish-coffee': { label: 'قهوة تركي (فنجان)', mgPerServing: 60, servingLabel: 'فنجان حوالي 60 مل' },
    'espresso': { label: 'إسبريسو (شوت)', mgPerServing: 63, servingLabel: 'شوت 30 مل' },
    'filter-coffee': { label: 'قهوة مفلترة / أمريكانو (كوب)', mgPerServing: 95, servingLabel: 'كوب حوالي 240 مل' },
    'black-tea': { label: 'شاي أسود (كوب)', mgPerServing: 47, servingLabel: 'كوب حوالي 240 مل' },
    'green-tea': { label: 'شاي أخضر (كوب)', mgPerServing: 28, servingLabel: 'كوب حوالي 240 مل' },
    'cola': { label: 'كولا (علبة)', mgPerServing: 34, servingLabel: 'علبة 330 مل' },
    'energy-drink': { label: 'مشروب طاقة (علبة صغيرة)', mgPerServing: 80, servingLabel: 'علبة 250 مل' },
    'hot-chocolate': { label: 'هوت شوكلت / كاكاو (كوب)', mgPerServing: 9, servingLabel: 'كوب حوالي 240 مل' }
  };
  var CAFFEINE_DAILY_GUIDE_MG = 400;
  function caffeineCalc(drinkId, servings, otherMg) {
    var drink = CAFFEINE_DRINKS[drinkId];
    if (!drink) err('اختر مشروبًا من القائمة.');
    var count = hRange(hNum(servings, 'عدد الأكواب أو الحصص'), 0.1, 50, 'عدد الحصص لازم يكون بين 0.1 و50.');
    var other = hRange(hOptNum(otherMg, 'كافيين تاني النهارده بالمجم', 0), 0, 5000,
      'الكافيين التاني لازم يكون بين 0 و5,000 مجم.');
    var fromDrink = drink.mgPerServing * count;
    var total = fromDrink + other;
    var percent = total / CAFFEINE_DAILY_GUIDE_MG * 100;
    var level = total <= 200 ? 'في النطاق المعتدل لمعظم البالغين'
      : total <= CAFFEINE_DAILY_GUIDE_MG ? 'قرب الحد الإرشادي اليومي الشائع'
      : 'عدّى الحد الإرشادي اليومي الشائع (400 مجم)';
    return {
      drinkId: drinkId, label: drink.label, servingLabel: drink.servingLabel,
      mgPerServing: drink.mgPerServing, servings: count,
      fromDrinkMg: fromDrink, otherMg: other, totalMg: total,
      dailyGuideMg: CAFFEINE_DAILY_GUIDE_MG, percentOfGuide: percent,
      remainingMg: Math.max(0, CAFFEINE_DAILY_GUIDE_MG - total),
      overGuideMg: Math.max(0, total - CAFFEINE_DAILY_GUIDE_MG), level: level
    };
  }

  function stepsDistanceConvert(mode, steps, distanceKm, strideCm) {
    if (mode !== 'steps-to-distance' && mode !== 'distance-to-steps') {
      err('اختر اتجاه التحويل: من خطوات لمسافة، أو من مسافة لخطوات.');
    }
    var usedDefaultStride = strideCm == null || String(strideCm).trim() === '';
    var stride = usedDefaultStride ? 76.2
      : hRange(hNum(strideCm, 'طول الخطوة بالسم'), 30, 150, 'طول الخطوة لازم يكون بين 30 و150 سم.');
    var strideMeters = stride / 100;
    var stepCount, km;
    if (mode === 'steps-to-distance') {
      stepCount = Math.round(hRange(hNum(steps, 'عدد الخطوات'), 1, 500000,
        'عدد الخطوات لازم يكون بين خطوة و500,000 خطوة.'));
      km = stepCount * strideMeters / 1000;
    } else {
      km = hRange(hNum(distanceKm, 'المسافة بالكيلومتر'), 0.01, 1000,
        'المسافة لازم تكون بين 0.01 و1,000 كم.');
      stepCount = Math.round(km * 1000 / strideMeters);
    }
    return {
      mode: mode, steps: stepCount, distanceKm: km, distanceMeters: km * 1000,
      distanceMiles: km * 0.621371192,
      strideCm: stride, usedDefaultStride: usedDefaultStride,
      stepsPerKm: 1000 / strideMeters
    };
  }
  /* ---- tools300 health: protein / macros / 1RM / running pace ---- */
  var PROTEIN_GOALS = {
    sedentary: { low: 0.8, high: 1.0, label: 'قليل الحركة — الحفاظ على الصحة العامة' },
    active: { low: 1.2, high: 1.6, label: 'نشيط — تمرين منتظم' },
    muscle: { low: 1.6, high: 2.2, label: 'بناء عضلات مع تمرين مقاومة' },
    'fat-loss': { low: 1.6, high: 2.4, label: 'خسارة دهون مع الحفاظ على العضلات' }
  };
  function proteinIntakeCalc(weightKg, goal) {
    var w = hRange(hNum(weightKg, 'الوزن بالكيلو'), 30, 300, 'الوزن لازم يكون بين 30 و300 كيلو.');
    var g = PROTEIN_GOALS[goal];
    if (!g) err('اختر هدفك: قليل الحركة، نشيط، بناء عضلات، أو خسارة دهون.');
    return {
      weightKg: w, goal: goal, goalLabel: g.label,
      gramsPerKgLow: g.low, gramsPerKgHigh: g.high,
      lowGrams: w * g.low, highGrams: w * g.high,
      targetGrams: w * (g.low + g.high) / 2
    };
  }

  var MACRO_PRESETS = {
    balanced: { protein: 30, carbs: 40, fat: 30, label: 'متوازن (بروتين 30% / كربوهيدرات 40% / دهون 30%)' },
    'high-protein': { protein: 40, carbs: 30, fat: 30, label: 'عالي البروتين (40% / 30% / 30%)' },
    'low-carb': { protein: 30, carbs: 20, fat: 50, label: 'قليل الكربوهيدرات (30% / 20% / 50%)' },
    keto: { protein: 20, carbs: 5, fat: 75, label: 'كيتو (20% / 5% / 75%)' }
  };
  function macroSplitCalc(calories, preset, proteinPct, carbsPct, fatPct) {
    var kcal = hRange(hNum(calories, 'السعرات اليومية'), 800, 10000,
      'السعرات اليومية لازم تكون بين 800 و10,000 سعرة.');
    var pct, label;
    if (preset === 'custom') {
      pct = {
        protein: hRange(hNum(proteinPct, 'نسبة البروتين %'), 0, 100, 'نسبة البروتين لازم تكون بين 0 و100%.'),
        carbs: hRange(hNum(carbsPct, 'نسبة الكربوهيدرات %'), 0, 100, 'نسبة الكربوهيدرات لازم تكون بين 0 و100%.'),
        fat: hRange(hNum(fatPct, 'نسبة الدهون %'), 0, 100, 'نسبة الدهون لازم تكون بين 0 و100%.')
      };
      var sum = pct.protein + pct.carbs + pct.fat;
      if (Math.abs(sum - 100) > 0.5) {
        err('مجموع النسب لازم يكون 100% — المجموع الحالي ' + fmt(sum, 1) + '%.');
      }
      label = 'نسب مخصصة منك';
    } else {
      var p = MACRO_PRESETS[preset];
      if (!p) err('اختر توزيعًا جاهزًا أو «نسب مخصصة».');
      pct = { protein: p.protein, carbs: p.carbs, fat: p.fat };
      label = p.label;
    }
    function part(percent, kcalPerGram) {
      var partKcal = kcal * percent / 100;
      return { percent: percent, calories: partKcal, grams: partKcal / kcalPerGram };
    }
    return {
      calories: kcal, preset: preset, presetLabel: label,
      protein: part(pct.protein, 4),
      carbs: part(pct.carbs, 4),
      fat: part(pct.fat, 9)
    };
  }

  function oneRepMaxCalc(weightKg, reps) {
    var w = hRange(hNum(weightKg, 'الوزن بالكيلو'), 0.5, 1000, 'الوزن لازم يكون بين 0.5 و1,000 كيلو.');
    var r = Math.round(hRange(hNum(reps, 'عدد التكرارات'), 1, 30, 'عدد التكرارات لازم يكون بين 1 و30.'));
    var epley = r === 1 ? w : w * (1 + r / 30);
    var brzycki = r === 1 ? w : r < 37 ? w * 36 / (37 - r) : null;
    var percents = [95, 90, 85, 80, 75, 70, 65, 60, 50];
    var table = percents.map(function (pct) {
      return {
        percent: pct, weightKg: epley * pct / 100,
        estimatedReps: Math.max(1, Math.round(30 * (100 / pct - 1)))
      };
    });
    return {
      weightKg: w, reps: r, oneRepMax: epley, brzycki: brzycki,
      table: table, lowConfidence: r > 10
    };
  }

  function hFormatDuration(totalSeconds) {
    var s = Math.round(totalSeconds);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    var mm = h > 0 ? (m < 10 ? '0' : '') + m : String(m);
    return (h > 0 ? h + ':' : '') + mm + ':' + (sec < 10 ? '0' : '') + sec;
  }
  function runningPaceCalc(distanceKm, hours, minutes, seconds) {
    var dist = hRange(hNum(distanceKm, 'المسافة بالكيلومتر'), 0.1, 500,
      'المسافة لازم تكون بين 0.1 و500 كم.');
    var h = Math.round(hRange(hOptNum(hours, 'الساعات', 0), 0, 100, 'الساعات لازم تكون بين 0 و100.'));
    var m = Math.round(hRange(hOptNum(minutes, 'الدقايق', 0), 0, 59, 'الدقايق لازم تكون بين 0 و59.'));
    var s = Math.round(hRange(hOptNum(seconds, 'الثواني', 0), 0, 59, 'الثواني لازم تكون بين 0 و59.'));
    var totalSeconds = h * 3600 + m * 60 + s;
    if (totalSeconds <= 0) err('اكتب وقت الجري — ساعات أو دقايق أو ثواني أكبر من صفر.');
    var paceSecPerKm = totalSeconds / dist;
    var speedKmh = dist / (totalSeconds / 3600);
    if (speedKmh > 35) err('السرعة دي أسرع من أبطال العالم — راجع المسافة والوقت.');
    if (speedKmh < 2) err('السرعة دي أبطأ من المشي الهادئ — راجع المسافة والوقت (المسافة بالكيلومتر).');
    /* Riegel prediction: T2 = T1 × (D2/D1)^1.06 — rough, declared */
    var targets = [
      { label: '5 كم', km: 5 }, { label: '10 كم', km: 10 },
      { label: 'نصف ماراثون (21.1 كم)', km: 21.0975 },
      { label: 'ماراثون (42.2 كم)', km: 42.195 }
    ];
    var predictions = targets.map(function (t) {
      var predicted = totalSeconds * Math.pow(t.km / dist, 1.06);
      return {
        label: t.label, km: t.km, seconds: predicted,
        timeText: hFormatDuration(predicted),
        paceText: hFormatDuration(predicted / t.km)
      };
    });
    return {
      distanceKm: dist, totalSeconds: totalSeconds, timeText: hFormatDuration(totalSeconds),
      paceSecPerKm: paceSecPerKm, paceText: hFormatDuration(paceSecPerKm),
      pacePerMileText: hFormatDuration(paceSecPerKm * 1.609344),
      speedKmh: speedKmh, predictions: predictions
    };
  }
  /*__MORE_LOGIC__*/

  var TOOLS = [
    { id: 'tdee-calorie-calculator', cat: 'health', name: 'حاسبة السعرات اليومية TDEE',
      desc: 'سعرات الحفاظ على وزنك بمعادلة Mifflin-St Jeor وسعرات نقص أو زيادة معتدلة. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'tdee calorie calculator bmr mifflin maintenance deficit سعرات حرارية حرق وزن نشاط حفاظ نقص زيادة',
      fields: [SEL('sex', 'الجنس', [OPT('male', 'رجل'), OPT('female', 'ست')], 'male'),
        F('age', 'العمر بالسنين', 'number', { value: 30, min: 18, max: 100 }),
        F('weight', 'الوزن بالكيلو', 'number', { value: 80, min: 30, max: 300, step: 'any' }),
        F('height', 'الطول بالسم', 'number', { value: 175, min: 120, max: 230, step: 'any' }),
        SEL('activity', 'مستوى النشاط', [
          OPT('sedentary', 'قليل الحركة — مكتب وقعدة'), OPT('light', 'خفيف — تمرين 1–3 أيام/أسبوع'),
          OPT('moderate', 'متوسط — تمرين 3–5 أيام/أسبوع'), OPT('active', 'عالي — تمرين 6–7 أيام/أسبوع'),
          OPT('athlete', 'شديد جدًا — رياضي أو شغل بدني تقيل')], 'moderate')],
      run: function (v) {
        var r = tdeeCalc(v.sex, v.age, v.weight, v.height, v.activity);
        var lines = [
          'معدل الحرق الأساسي BMR: ' + fmt(r.bmr, 0) + ' سعرة/يوم',
          'سعرات الحفاظ على الوزن TDEE (' + r.activityLabel + '): ' + fmt(r.tdee, 0) + ' سعرة/يوم',
          'مؤشر كتلة الجسم BMI: ' + fmt(r.bmi, 1),
          '------------------------',
          'نقص معتدل (-250): ' + fmt(r.mildDeficit, 0) + ' سعرة/يوم',
          'نقص أكبر (-500): ' + fmt(r.deficit, 0) + ' سعرة/يوم',
          'زيادة معتدلة (+250): ' + fmt(r.mildSurplus, 0) + ' سعرة/يوم',
          'زيادة أكبر (+500): ' + fmt(r.surplus, 0) + ' سعرة/يوم'
        ];
        if (r.lowDeficitWarning) {
          lines.push('⚠️ سعرات النقص الأكبر نازلة تحت 1,200 سعرة — ده قليل جدًا لمعظم الناس، متعملوش من غير مختص.');
        }
        return { text: lines.join('\n'), note: HEALTH_NOTE };
      } },
    { id: 'ideal-weight-calculator', cat: 'health', name: 'حاسبة الوزن المثالي',
      desc: 'وزنك المثالي التقريبي بمعادلات Devine وRobinson وMiller ونطاق BMI الصحي. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'ideal weight calculator devine robinson miller bmi وزن مثالي طول نطاق صحي',
      fields: [SEL('sex', 'الجنس', [OPT('male', 'رجل'), OPT('female', 'ست')], 'male'),
        F('height', 'الطول بالسم', 'number', { value: 175, min: 120, max: 230, step: 'any' })],
      run: function (v) {
        var r = idealWeightCalc(v.sex, v.height);
        return { text: 'لطول ' + fmt(r.heightCm, 0) + ' سم:\n' +
          'معادلة Devine: ' + fmt(r.devine, 1) + ' كيلو\n' +
          'معادلة Robinson: ' + fmt(r.robinson, 1) + ' كيلو\n' +
          'معادلة Miller: ' + fmt(r.miller, 1) + ' كيلو\n' +
          'متوسط المعادلات التلاتة: ' + fmt(r.average, 1) + ' كيلو\n' +
          '------------------------\n' +
          'نطاق الوزن الصحي بمؤشر BMI (18.5–24.9): من ' + fmt(r.bmiHealthyLow, 1) + ' لـ' + fmt(r.bmiHealthyHigh, 1) + ' كيلو',
          note: 'المعادلات دي مبتاخدش العضلات وبنية الجسم في الحسبان. ' + HEALTH_NOTE };
      } },
    { id: 'daily-water-intake', cat: 'health', name: 'حاسبة احتياج الماء اليومي',
      desc: 'مية يومية تقريبية من وزنك ومجهودك والجو. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'daily water intake hydration liters احتياج ماء مياه شرب ترطيب لتر وزن',
      fields: [F('weight', 'الوزن بالكيلو', 'number', { value: 80, min: 30, max: 300, step: 'any' }),
        F('exercise', 'دقايق تمرين أو مجهود في اليوم', 'number', { value: 30, min: 0, max: 600 }),
        SEL('climate', 'الجو', [OPT('normal', 'عادي'), OPT('hot', 'حر'), OPT('veryHot', 'حر شديد')], 'normal')],
      run: function (v) {
        var r = dailyWaterCalc(v.weight, v.exercise, v.climate);
        return { text: 'احتياجك التقريبي: ' + fmt(r.totalLiters) + ' لتر في اليوم (حوالي ' + fmt(r.glasses, 0) + ' كوباية × 250 مل)\n' +
          '------------------------\n' +
          'الأساس من الوزن (35 مل/كيلو): ' + fmt(r.baseLiters) + ' لتر\n' +
          'زيادة المجهود (' + fmt(r.exerciseMinutes, 0) + ' دقيقة): +' + fmt(r.exerciseLiters) + ' لتر\n' +
          'زيادة الجو: +' + fmt(r.climateLiters) + ' لتر',
          note: 'جزء من المية بييجي من الأكل نفسه، والعطش إشارة مهمة. ' + HEALTH_NOTE };
      } },
    { id: 'sleep-schedule-calculator', cat: 'health', name: 'حاسبة مواعيد النوم',
      desc: 'نام أو اصحى إمتى على دورات نوم 90 دقيقة. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'sleep schedule calculator cycles wake bedtime مواعيد نوم استيقاظ دورات نوم صحيان',
      fields: [SEL('mode', 'عايز تحسب إيه؟', [OPT('wake', 'هصحى الساعة… نام إمتى؟'), OPT('sleep', 'هنام الساعة… أصحى إمتى؟')], 'wake'),
        F('time', 'الوقت المستهدف', 'time', { value: '06:30' }),
        F('latency', 'دقايق الدخول في النوم', 'number', { value: 14, min: 0, max: 120 })],
      run: function (v) {
        var r = sleepScheduleCalc(v.mode, v.time, v.latency);
        var dayLabel = function (offset) {
          return offset === 0 ? '' : offset < 0 ? ' (اليوم اللي قبله)' : ' (اليوم اللي بعده)';
        };
        var lines = [r.mode === 'wake' ? 'نام في واحد من المواعيد دي:' : 'اصحى في واحد من المواعيد دي:'];
        r.options.forEach(function (o) {
          lines.push(o.time + dayLabel(o.dayOffset) + ' — ' + o.cycles + ' دورات نوم (' + fmt(o.sleepHours, 1) + ' ساعة)');
        });
        lines.push('محسوب على دورة 90 دقيقة و' + r.latencyMinutes + ' دقيقة دخول في النوم.');
        return { text: lines.join('\n'),
          note: 'معظم البالغين بيحتاجوا 5–6 دورات، ومدة الدورة بتختلف من شخص للتاني. ' + HEALTH_NOTE };
      } },
    { id: 'target-heart-rate', cat: 'health', name: 'حاسبة نطاق النبض المستهدف',
      desc: 'نطاقات نبض التمرين بمعادلة Karvonen من عمرك ونبض راحتك. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'target heart rate karvonen zones max hr نبض مستهدف تمرين قلب مناطق شدة',
      fields: [F('age', 'العمر بالسنين', 'number', { value: 30, min: 10, max: 100 }),
        F('resting', 'نبض الراحة (نبضة/دقيقة)', 'number', { value: 65, min: 30, max: 120 }),
        SEL('intensity', 'شدة التمرين المستهدفة', [
          OPT('light', 'خفيف 50–60%'), OPT('moderate', 'متوسط 60–70%'),
          OPT('vigorous', 'عالي 70–80%'), OPT('peak', 'قريب من الأقصى 80–90%')], 'moderate')],
      run: function (v) {
        var r = targetHeartRateCalc(v.age, v.resting, v.intensity);
        var lines = [
          'أقصى نبض متوقع (220 - العمر): ' + fmt(r.maxHr, 0) + ' نبضة/دقيقة',
          'نبض الراحة: ' + fmt(r.restingHr, 0) + ' — احتياطي النبض: ' + fmt(r.reserve, 0),
          '------------------------',
          'نطاقك المستهدف (' + r.selected.label + ' ' + fmt(r.selected.lowPercent, 0) + '–' + fmt(r.selected.highPercent, 0) + '%): ' +
            r.selected.lowBpm + '–' + r.selected.highBpm + ' نبضة/دقيقة',
          '------------------------',
          'كل النطاقات:'
        ];
        r.zones.forEach(function (z) {
          lines.push(z.label + ' (' + fmt(z.lowPercent, 0) + '–' + fmt(z.highPercent, 0) + '%): ' + z.lowBpm + '–' + z.highBpm + ' نبضة/دقيقة');
        });
        return { text: lines.join('\n'),
          note: 'لو حسيت بدوخة أو وجع صدر وقّف فورًا وراجع طبيب. ' + HEALTH_NOTE };
      } },
    { id: 'body-fat-estimate', cat: 'health', name: 'تقدير نسبة دهون الجسم',
      desc: 'نسبة دهون تقريبية جدًا من محيطات الرقبة والوسط (والأرداف للستات) بطريقة البحرية الأمريكية. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'body fat percentage navy method circumference نسبة دهون جسم محيط وسط رقبة أرداف',
      fields: [SEL('sex', 'الجنس', [OPT('male', 'رجل'), OPT('female', 'ست')], 'male'),
        F('height', 'الطول بالسم', 'number', { value: 175, min: 120, max: 230, step: 'any' }),
        F('neck', 'محيط الرقبة بالسم', 'number', { value: 38, min: 20, max: 80, step: 'any' }),
        F('waist', 'محيط الوسط بالسم (عند السرة)', 'number', { value: 90, min: 40, max: 250, step: 'any' }),
        F('hip', 'محيط الأرداف بالسم (للستات)', 'number', { min: 40, max: 250, step: 'any', placeholder: 'لازم للستات' })],
      run: function (v) {
        var r = bodyFatEstimate(v.sex, v.height, v.neck, v.waist, v.hip);
        return { text: 'نسبة دهون الجسم التقديرية: ' + fmt(r.percent, 1) + '%\n' +
          'التصنيف التقريبي: ' + r.category + '\n' +
          '------------------------\n' +
          'الطريقة: معادلة البحرية الأمريكية من المحيطات — خطأها ممكن يوصل لعدة نقاط مئوية، وبتتأثر جدًا بدقة القياس ومكانه.',
          note: 'تنبيه قوي: ده تقدير تقريبي جدًا من شريط قياس، مش قياس طبي. ' + HEALTH_NOTE };
      } },
    { id: 'steps-calorie-estimate', cat: 'health', name: 'تقدير سعرات المشي من الخطوات',
      desc: 'سعرات ومسافة ومدة مشيك التقريبية من الخطوات والوزن والسرعة. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'steps calories walking distance estimate خطوات سعرات مشي مسافة حرق وزن',
      fields: [F('steps', 'عدد الخطوات', 'number', { value: 10000, min: 1, max: 200000 }),
        F('weight', 'الوزن بالكيلو', 'number', { value: 80, min: 30, max: 300, step: 'any' }),
        F('height', 'الطول بالسم (اختياري — لدقة طول الخطوة)', 'number', { min: 120, max: 230, step: 'any', placeholder: 'مثال: 175' }),
        SEL('speed', 'سرعة المشي', [
          OPT('slow', 'بطيء — 3.2 كم/ساعة'), OPT('normal', 'عادي — 4.8 كم/ساعة'),
          OPT('brisk', 'سريع — 6.4 كم/ساعة')], 'normal')],
      run: function (v) {
        var r = stepsCalorieEstimate(v.steps, v.weight, v.height, v.speed);
        return { text: 'السعرات التقديرية: ' + fmt(r.calories, 0) + ' سعرة\n' +
          'المسافة التقديرية: ' + fmt(r.distanceKm) + ' كم\n' +
          'المدة التقديرية بسرعة ' + r.speedLabel + ': ' + fmt(r.durationMinutes, 0) + ' دقيقة\n' +
          'لكل 1,000 خطوة: حوالي ' + fmt(r.caloriesPer1000Steps, 0) + ' سعرة' +
          (r.usedDefaultStride ? '\n(طول الخطوة افتراضي 76 سم — اكتب طولك لدقة أحسن)' : ''),
          note: HEALTH_NOTE };
      } },
    { id: 'workout-interval-timer', cat: 'health', name: 'مؤقّت تمارين الفترات',
      desc: 'جولات شغل وراحة بعدّاد وتنبيه بصري عند كل مرحلة — بيبدأ بس لما تضغط بدء. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'workout interval timer hiit tabata rounds rest مؤقت تمارين فترات جولات راحة عدّاد',
      fields: [F('work', 'ثواني الشغل في الجولة', 'number', { value: 40, min: 5, max: 3600 }),
        F('rest', 'ثواني الراحة بين الجولات', 'number', { value: 20, min: 0, max: 3600 }),
        F('rounds', 'عدد الجولات', 'number', { value: 8, min: 1, max: 100 })],
      customRun: function (ctx, v) {
        var state = ctx.__aiboxIntervalTimer;
        if (!state) {
          state = ctx.__aiboxIntervalTimer = {
            intervalId: null, cleanupRegistered: false,
            plan: null, phaseIndex: 0, remaining: 0, endAt: 0, running: false, done: false,
            phaseEl: null, clockEl: null, roundEl: null, toggleBtn: null, boxEl: null
          };
        }
        function stopInterval() {
          if (state.intervalId != null) { clearInterval(state.intervalId); state.intervalId = null; }
          state.running = false;
        }
        if (!state.cleanupRegistered) {
          state.cleanupRegistered = true;
          ctx.onCleanup(stopInterval);
        }
        /* inputs changed: rebuild stopped — never auto-start */
        stopInterval();
        while (ctx.previewEl.firstChild) ctx.previewEl.removeChild(ctx.previewEl.firstChild);
        var plan;
        try {
          plan = workoutIntervalPlan(v.work, v.rest, v.rounds);
        } catch (e) {
          state.plan = null;
          ctx.setResult({ text: '' });
          ctx.showError(e.message);
          return;
        }
        state.plan = plan;
        state.phaseIndex = 0;
        state.remaining = plan.phases[0].seconds;
        state.done = false;

        var box = ctx.el('div', 'tools-preview');
        box.style.textAlign = 'center';
        box.style.padding = '18px 12px';
        box.style.borderRadius = '14px';
        var phaseEl = ctx.el('div', null, '');
        phaseEl.style.fontSize = '22px';
        phaseEl.style.fontWeight = '800';
        phaseEl.setAttribute('aria-live', 'polite');
        var clockEl = ctx.el('div', null, '');
        clockEl.style.fontSize = '56px';
        clockEl.style.fontWeight = '800';
        clockEl.style.lineHeight = '1.15';
        clockEl.style.direction = 'ltr';
        var roundEl = ctx.el('div', null, '');
        var controls = ctx.el('div', null, '');
        controls.style.display = 'flex';
        controls.style.gap = '8px';
        controls.style.justifyContent = 'center';
        controls.style.marginTop = '12px';
        controls.style.flexWrap = 'wrap';
        var toggleBtn = ctx.el('button', 'btn', 'ابدأ');
        toggleBtn.type = 'button';
        var resetBtn = ctx.el('button', 'btn btn-ghost', 'إعادة من الأول');
        resetBtn.type = 'button';
        controls.appendChild(toggleBtn);
        controls.appendChild(resetBtn);
        box.appendChild(phaseEl);
        box.appendChild(clockEl);
        box.appendChild(roundEl);
        box.appendChild(controls);
        ctx.previewEl.appendChild(box);
        state.boxEl = box; state.phaseEl = phaseEl; state.clockEl = clockEl;
        state.roundEl = roundEl; state.toggleBtn = toggleBtn;

        function summaryText(status) {
          return status + '\n' +
            'الخطة: ' + plan.rounds + ' جولات × ' + plan.workSeconds + ' ثانية شغل' +
            (plan.restSeconds > 0 ? ' و' + plan.restSeconds + ' ثانية راحة بين الجولات' : ' من غير راحة') +
            '\nإجمالي الوقت: ' + hClock(plan.totalSeconds) +
            ' (شغل ' + hClock(plan.totalWorkSeconds) + ' + راحة ' + hClock(plan.totalRestSeconds) + ')' +
            '\n' + HEALTH_NOTE;
        }
        function render() {
          var phase = plan.phases[state.phaseIndex];
          if (state.done) {
            box.style.background = '#14532d';
            box.style.color = '#ffffff';
            phaseEl.textContent = 'خلصت — أحسنت';
            clockEl.textContent = '00:00';
            roundEl.textContent = 'كملت ' + plan.rounds + ' جولات';
            toggleBtn.textContent = 'ابدأ من جديد';
            return;
          }
          var isWork = phase.type === 'work';
          box.style.background = isWork ? '#0b6e4f' : '#b45309';
          box.style.color = '#ffffff';
          phaseEl.textContent = (state.running ? '' : 'جاهز — ') + phase.label;
          clockEl.textContent = hClock(state.remaining);
          roundEl.textContent = 'الجولة ' + phase.round + ' من ' + plan.rounds +
            ' · المرحلة ' + (state.phaseIndex + 1) + ' من ' + plan.phases.length;
          toggleBtn.textContent = state.running ? 'إيقاف مؤقت'
            : (state.phaseIndex === 0 && state.remaining === phase.seconds ? 'ابدأ' : 'كمّل');
        }
        function alertPhase() {
          try { if (navigator.vibrate) navigator.vibrate(180); } catch (e) { /* visual alert only */ }
        }
        function finish() {
          stopInterval();
          state.done = true;
          state.remaining = 0;
          alertPhase();
          render();
          ctx.setResult({ text: summaryText('التمرين خلص — كملت كل الجولات.') });
        }
        function tick() {
          state.remaining = Math.max(0, (state.endAt - Date.now()) / 1000);
          if (state.remaining > 0) { render(); return; }
          if (state.phaseIndex >= plan.phases.length - 1) { finish(); return; }
          state.phaseIndex += 1;
          state.remaining = plan.phases[state.phaseIndex].seconds;
          state.endAt = Date.now() + state.remaining * 1000;
          alertPhase();
          render();
          ctx.setResult({ text: summaryText('دلوقتي: ' + plan.phases[state.phaseIndex].label +
            ' — الجولة ' + plan.phases[state.phaseIndex].round + ' من ' + plan.rounds + '.') });
        }
        function start() {
          if (state.done) {
            state.done = false;
            state.phaseIndex = 0;
            state.remaining = plan.phases[0].seconds;
          }
          state.endAt = Date.now() + state.remaining * 1000;
          state.running = true;
          state.intervalId = setInterval(tick, 200);
          render();
          ctx.setResult({ text: summaryText('المؤقّت شغال — ' + plan.phases[state.phaseIndex].label +
            '، الجولة ' + plan.phases[state.phaseIndex].round + ' من ' + plan.rounds + '.') });
        }
        function pause() {
          state.remaining = Math.max(0, (state.endAt - Date.now()) / 1000);
          stopInterval();
          render();
          ctx.setResult({ text: summaryText('المؤقّت واقف مؤقتًا عند ' + hClock(state.remaining) + '.') });
        }
        toggleBtn.addEventListener('click', function () {
          if (state.running) pause(); else start();
        });
        resetBtn.addEventListener('click', function () {
          stopInterval();
          state.done = false;
          state.phaseIndex = 0;
          state.remaining = plan.phases[0].seconds;
          render();
          ctx.setResult({ text: summaryText('المؤقّت جاهز — اضغط «ابدأ» لما تكون مستعد.') });
        });
        render();
        ctx.setResult({ text: summaryText('المؤقّت جاهز — اضغط «ابدأ» لما تكون مستعد.') });
      } },
    { id: 'sleep-cycle-calculator', cat: 'health', name: 'حاسبة دورات النوم',
      desc: 'مواعيد نوم أو استيقاظ مقترحة على دورات نوم 90 دقيقة تقريبية، من 3 لـ6 دورات. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'sleep cycle calculator 90 minutes wake up bedtime دورات نوم مواعيد استيقاظ نوم تسعين دقيقة',
      fields: [SEL('mode', 'عايز تحسب إيه؟', [OPT('wake', 'هصحى الساعة… نام إمتى؟'), OPT('sleep', 'هنام الساعة… أصحى إمتى؟')], 'wake'),
        F('time', 'الوقت المستهدف', 'time', { value: '06:30' }),
        F('latency', 'دقايق الدخول في النوم', 'number', { value: 14, min: 0, max: 120 })],
      run: function (v) {
        var r = sleepCycleCalc(v.mode, v.time, v.latency);
        var dayLabel = function (offset) {
          return offset === 0 ? '' : offset < 0 ? ' (اليوم اللي قبله)' : ' (اليوم اللي بعده)';
        };
        var lines = [r.mode === 'wake' ? 'نام في واحد من المواعيد دي واصحى في آخر دورة:' : 'اصحى في واحد من المواعيد دي في آخر دورة:'];
        r.options.forEach(function (o) {
          lines.push(o.time + dayLabel(o.dayOffset) + ' — ' + o.cycles + ' دورات (' +
            fmt(o.sleepHours, 1) + ' ساعة نوم) — ' + o.label);
        });
        lines.push('محسوب على دورة تقريبية 90 دقيقة و' + r.latencyMinutes + ' دقيقة دخول في النوم.');
        return { text: lines.join('\n'),
          note: 'مدة دورة النوم الحقيقية بتختلف من شخص للتاني (حوالي 80–110 دقائق)، فدي مواعيد مقترحة تقريبية مش قاعدة ثابتة. ' + HEALTH_NOTE };
      } },
    { id: 'food-calories-reference', cat: 'health', name: 'مرجع سعرات أكلات شائعة',
      desc: 'سعرات أكلات شائعة بقيم إرشادية تقريبية لكل 100 جرام أو للحصة المعتادة. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'food calories reference kcal egyptian food سعرات اكل اكلات فول طعمية ارز مرجع حرارية',
      fields: [SEL('food', 'الأكلة', Object.keys(FOOD_CALORIES).map(function (id) {
          return OPT(id, FOOD_CALORIES[id].label);
        }), 'rice-cooked'),
        F('amount', 'الكمية', 'number', { value: 1, step: 'any' }),
        SEL('unit', 'وحدة الكمية', [OPT('servings', 'حصة معتادة'), OPT('grams', 'جرام')], 'servings')],
      run: function (v) {
        var r = foodCaloriesCalc(v.food, v.amount, v.unit);
        return { text: r.label + ': حوالي ' + fmt(r.calories, 0) + ' سعرة\n' +
          '------------------------\n' +
          'الكمية: ' + fmt(r.grams, 0) + ' جم (حوالي ' + fmt(r.servings, 2).replace(/\.?0+$/, '') + ' حصة)\n' +
          'الحصة المعتادة: ' + r.servingLabel + ' = حوالي ' + fmt(r.servingGrams * r.kcalPer100g / 100, 0) + ' سعرة\n' +
          'القيمة المرجعية: ' + fmt(r.kcalPer100g, 0) + ' سعرة لكل 100 جم',
          note: 'القيم دي إرشادية تقريبية من جداول سعرات شائعة، وبتتغير جامد بطريقة التحضير وكمية الزيت والسمن والسكر. ' + HEALTH_NOTE };
      } },
    { id: 'breathing-timer', cat: 'health', name: 'مؤقّت تنفس مهدئ',
      desc: 'جلسة تنفس موجّهة بأنماط Box و4-7-8 والهادئ — بيبدأ بس لما تضغط بدء. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'breathing timer box breathing 4-7-8 calm relax مؤقت تنفس تهدئة استرخاء شهيق زفير',
      fields: [SEL('pattern', 'نمط التنفس', [
          OPT('box', 'تنفس الصندوق Box (4-4-4-4)'),
          OPT('478', '4-7-8 (شهيق 4، حبس 7، زفير 8)'),
          OPT('calm', 'هادئ (شهيق 4، زفير 6)')], 'box'),
        F('rounds', 'عدد الجولات', 'number', { value: 6, min: 1, max: 100 })],
      customRun: function (ctx, v) {
        var state = ctx.__aiboxBreathingTimer;
        if (!state) {
          state = ctx.__aiboxBreathingTimer = {
            intervalId: null, cleanupRegistered: false,
            plan: null, phaseIndex: 0, remaining: 0, endAt: 0, running: false, done: false
          };
        }
        function stopInterval() {
          if (state.intervalId != null) { clearInterval(state.intervalId); state.intervalId = null; }
          state.running = false;
        }
        if (!state.cleanupRegistered) {
          state.cleanupRegistered = true;
          ctx.onCleanup(stopInterval);
        }
        /* inputs changed: rebuild stopped — never auto-start */
        stopInterval();
        while (ctx.previewEl.firstChild) ctx.previewEl.removeChild(ctx.previewEl.firstChild);
        var plan;
        try {
          plan = breathingPlan(v.pattern, v.rounds);
        } catch (e) {
          state.plan = null;
          ctx.setResult({ text: '' });
          ctx.showError(e.message);
          return;
        }
        state.plan = plan;
        state.phaseIndex = 0;
        state.remaining = plan.phases[0].seconds;
        state.done = false;

        var box = ctx.el('div', 'tools-preview');
        box.style.textAlign = 'center';
        box.style.padding = '18px 12px';
        box.style.borderRadius = '14px';
        var phaseEl = ctx.el('div', null, '');
        phaseEl.style.fontSize = '24px';
        phaseEl.style.fontWeight = '800';
        phaseEl.setAttribute('aria-live', 'polite');
        var clockEl = ctx.el('div', null, '');
        clockEl.style.fontSize = '56px';
        clockEl.style.fontWeight = '800';
        clockEl.style.lineHeight = '1.15';
        clockEl.style.direction = 'ltr';
        var roundEl = ctx.el('div', null, '');
        var controls = ctx.el('div', null, '');
        controls.style.display = 'flex';
        controls.style.gap = '8px';
        controls.style.justifyContent = 'center';
        controls.style.marginTop = '12px';
        controls.style.flexWrap = 'wrap';
        var toggleBtn = ctx.el('button', 'btn', 'ابدأ');
        toggleBtn.type = 'button';
        var resetBtn = ctx.el('button', 'btn btn-ghost', 'إعادة من الأول');
        resetBtn.type = 'button';
        controls.appendChild(toggleBtn);
        controls.appendChild(resetBtn);
        box.appendChild(phaseEl);
        box.appendChild(clockEl);
        box.appendChild(roundEl);
        box.appendChild(controls);
        ctx.previewEl.appendChild(box);

        function summaryText(status) {
          return status + '\n' +
            'النمط: ' + plan.patternLabel + ' — ' + plan.rounds + ' جولات × ' + plan.roundSeconds + ' ثانية' +
            '\nإجمالي الجلسة: ' + hClock(plan.totalSeconds) +
            '\nلو حسيت بدوخة وقّف وارجع لتنفسك الطبيعي. ' + HEALTH_NOTE;
        }
        function render() {
          var phase = plan.phases[state.phaseIndex];
          if (state.done) {
            box.style.background = '#14532d';
            box.style.color = '#ffffff';
            phaseEl.textContent = 'خلصت الجلسة — خد نفسك براحتك';
            clockEl.textContent = '00:00';
            roundEl.textContent = 'كملت ' + plan.rounds + ' جولات';
            toggleBtn.textContent = 'ابدأ من جديد';
            return;
          }
          box.style.background = phase.type === 'inhale' ? '#0b6e4f'
            : phase.type === 'exhale' ? '#1d4ed8' : '#b45309';
          box.style.color = '#ffffff';
          phaseEl.textContent = (state.running ? '' : 'جاهز — ') + phase.label;
          clockEl.textContent = hClock(state.remaining);
          roundEl.textContent = 'الجولة ' + phase.round + ' من ' + plan.rounds;
          toggleBtn.textContent = state.running ? 'إيقاف مؤقت'
            : (state.phaseIndex === 0 && state.remaining === phase.seconds ? 'ابدأ' : 'كمّل');
        }
        function alertPhase() {
          try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) { /* visual alert only */ }
        }
        function finish() {
          stopInterval();
          state.done = true;
          state.remaining = 0;
          alertPhase();
          render();
          ctx.setResult({ text: summaryText('الجلسة خلصت — كملت كل الجولات.') });
        }
        function tick() {
          state.remaining = Math.max(0, (state.endAt - Date.now()) / 1000);
          if (state.remaining > 0) { render(); return; }
          if (state.phaseIndex >= plan.phases.length - 1) { finish(); return; }
          state.phaseIndex += 1;
          state.remaining = plan.phases[state.phaseIndex].seconds;
          state.endAt = Date.now() + state.remaining * 1000;
          alertPhase();
          render();
          ctx.setResult({ text: summaryText('دلوقتي: ' + plan.phases[state.phaseIndex].label +
            ' — الجولة ' + plan.phases[state.phaseIndex].round + ' من ' + plan.rounds + '.') });
        }
        function start() {
          if (state.done) {
            state.done = false;
            state.phaseIndex = 0;
            state.remaining = plan.phases[0].seconds;
          }
          state.endAt = Date.now() + state.remaining * 1000;
          state.running = true;
          state.intervalId = setInterval(tick, 200);
          render();
          ctx.setResult({ text: summaryText('المؤقّت شغال — ' + plan.phases[state.phaseIndex].label +
            '، الجولة ' + plan.phases[state.phaseIndex].round + ' من ' + plan.rounds + '.') });
        }
        function pause() {
          state.remaining = Math.max(0, (state.endAt - Date.now()) / 1000);
          stopInterval();
          render();
          ctx.setResult({ text: summaryText('المؤقّت واقف مؤقتًا عند ' + hClock(state.remaining) + '.') });
        }
        toggleBtn.addEventListener('click', function () {
          if (state.running) pause(); else start();
        });
        resetBtn.addEventListener('click', function () {
          stopInterval();
          state.done = false;
          state.phaseIndex = 0;
          state.remaining = plan.phases[0].seconds;
          render();
          ctx.setResult({ text: summaryText('المؤقّت جاهز — اقعد مرتاح واضغط «ابدأ».') });
        });
        render();
        ctx.setResult({ text: summaryText('المؤقّت جاهز — اقعد مرتاح واضغط «ابدأ».') });
      } },
    { id: 'caffeine-calculator', cat: 'health', name: 'حاسبة الكافيين اليومي',
      desc: 'كافيين مشروبات شائعة بقيم تقريبية ومقارنته بالحد الإرشادي اليومي الشائع للبالغين. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'caffeine calculator coffee tea mg daily limit كافيين قهوة شاي حد يومي مجم',
      fields: [SEL('drink', 'المشروب', Object.keys(CAFFEINE_DRINKS).map(function (id) {
          return OPT(id, CAFFEINE_DRINKS[id].label);
        }), 'turkish-coffee'),
        F('servings', 'عدد الحصص', 'number', { value: 2, step: 'any' }),
        F('otherMg', 'كافيين تاني خدته النهارده بالمجم (اختياري)', 'number', { value: 0, step: 'any' })],
      run: function (v) {
        var r = caffeineCalc(v.drink, v.servings, v.otherMg);
        return { text: r.label + ' × ' + fmt(r.servings) + ': حوالي ' + fmt(r.fromDrinkMg, 0) + ' مجم كافيين\n' +
          (r.otherMg > 0 ? 'كافيين تاني النهارده: +' + fmt(r.otherMg, 0) + ' مجم\n' : '') +
          'إجمالي اليوم التقديري: ' + fmt(r.totalMg, 0) + ' مجم — ' + fmt(r.percentOfGuide, 0) + '% من الحد الإرشادي الشائع (' + fmt(r.dailyGuideMg, 0) + ' مجم)\n' +
          r.level + (r.overGuideMg > 0 ? ' بزيادة حوالي ' + fmt(r.overGuideMg, 0) + ' مجم' :
            ' — فاضل حوالي ' + fmt(r.remainingMg, 0) + ' مجم لحد الحد الإرشادي'),
          note: 'قيم الكافيين تقريبية وبتختلف بنوع البن والتحضير وحجم الكوب. حد 400 مجم إرشادي عام للبالغين الأصحاء، ومش مناسب لكل الناس — الحوامل ومرضى القلب والضغط يراجعوا طبيب. ' + HEALTH_NOTE };
      } },
    { id: 'steps-distance-converter', cat: 'health', name: 'محول الخطوات والمسافة',
      desc: 'حوّل خطواتك لمسافة أو مسافة لعدد خطوات بطول خطوتك. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'steps distance converter stride km خطوات مسافة طول خطوة تحويل مشي',
      fields: [SEL('mode', 'اتجاه التحويل', [
          OPT('steps-to-distance', 'خطوات ← مسافة'),
          OPT('distance-to-steps', 'مسافة ← خطوات')], 'steps-to-distance'),
        F('steps', 'عدد الخطوات (للاتجاه الأول)', 'number', { value: 10000, min: 1 }),
        F('distanceKm', 'المسافة بالكيلومتر (للاتجاه التاني)', 'number', { value: 5, step: 'any' }),
        F('strideCm', 'طول خطوتك بالسم (اختياري)', 'number', { step: 'any', placeholder: 'الافتراضي 76.2 سم' })],
      run: function (v) {
        var r = stepsDistanceConvert(v.mode, v.steps, v.distanceKm, v.strideCm);
        return { text: fmt(r.steps, 0) + ' خطوة ≈ ' + fmt(r.distanceKm) + ' كم (' +
          fmt(r.distanceMeters, 0) + ' متر — ' + fmt(r.distanceMiles) + ' ميل)\n' +
          'طول الخطوة المستخدم: ' + fmt(r.strideCm, 1) + ' سم' +
          (r.usedDefaultStride ? ' (افتراضي تقريبي)' : '') +
          ' — حوالي ' + fmt(r.stepsPerKm, 0) + ' خطوة في الكيلومتر',
          note: 'طول الخطوة بيختلف بطولك وسرعتك — قيسه بنفسك: امشِ 10 خطوات واقسم المسافة على 10. ' + HEALTH_NOTE };
      } },
    { id: 'protein-intake-calculator', cat: 'health', name: 'حاسبة البروتين اليومي',
      desc: 'بروتينك اليومي التقريبي بالجرام حسب وزنك وهدفك. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'protein intake calculator grams goal muscle بروتين يومي جرام وزن هدف عضلات',
      fields: [F('weight', 'الوزن بالكيلو', 'number', { value: 80, min: 30, max: 300, step: 'any' }),
        SEL('goal', 'هدفك', [
          OPT('sedentary', 'قليل الحركة — صحة عامة'),
          OPT('active', 'نشيط — تمرين منتظم'),
          OPT('muscle', 'بناء عضلات'),
          OPT('fat-loss', 'خسارة دهون مع الحفاظ على العضلات')], 'muscle')],
      run: function (v) {
        var r = proteinIntakeCalc(v.weight, v.goal);
        return { text: 'هدفك: ' + r.goalLabel + '\n' +
          'النطاق التقريبي: ' + fmt(r.gramsPerKgLow, 1) + '–' + fmt(r.gramsPerKgHigh, 1) + ' جم بروتين لكل كيلو من وزنك\n' +
          '------------------------\n' +
          'احتياجك اليومي التقريبي: من ' + fmt(r.lowGrams, 0) + ' لـ' + fmt(r.highGrams, 0) + ' جم بروتين\n' +
          'هدف عملي في النص: حوالي ' + fmt(r.targetGrams, 0) + ' جم/يوم',
          note: 'النطاقات دي إرشادية شائعة في أدبيات التغذية الرياضية، ومرضى الكلى أو أي حالة صحية لازم يراجعوا طبيب قبل ما يزودوا البروتين. ' + HEALTH_NOTE };
      } },
    { id: 'macro-split-calculator', cat: 'health', name: 'حاسبة توزيع الماكروز',
      desc: 'وزّع سعراتك اليومية على بروتين وكربوهيدرات ودهون بالجرام، بتوزيع جاهز أو نسبك الخاصة. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'macro split calculator protein carbs fat grams ماكروز توزيع بروتين كربوهيدرات دهون سعرات جرام',
      fields: [F('calories', 'السعرات اليومية', 'number', { value: 2200, step: 'any' }),
        SEL('preset', 'التوزيع', [
          OPT('balanced', 'متوازن 30/40/30'),
          OPT('high-protein', 'عالي البروتين 40/30/30'),
          OPT('low-carb', 'قليل الكربوهيدرات 30/20/50'),
          OPT('keto', 'كيتو 20/5/75'),
          OPT('custom', 'نسب مخصصة (اكتبها تحت)')], 'balanced'),
        F('proteinPct', 'بروتين % (للمخصص بس)', 'number', { value: 30, step: 'any' }),
        F('carbsPct', 'كربوهيدرات % (للمخصص بس)', 'number', { value: 40, step: 'any' }),
        F('fatPct', 'دهون % (للمخصص بس)', 'number', { value: 30, step: 'any' })],
      run: function (v) {
        var r = macroSplitCalc(v.calories, v.preset, v.proteinPct, v.carbsPct, v.fatPct);
        return { text: 'سعراتك: ' + fmt(r.calories, 0) + ' سعرة — ' + r.presetLabel + '\n' +
          '------------------------\n' +
          'بروتين: ' + fmt(r.protein.percent, 0) + '% = ' + fmt(r.protein.calories, 0) + ' سعرة = ' + fmt(r.protein.grams, 0) + ' جم\n' +
          'كربوهيدرات: ' + fmt(r.carbs.percent, 0) + '% = ' + fmt(r.carbs.calories, 0) + ' سعرة = ' + fmt(r.carbs.grams, 0) + ' جم\n' +
          'دهون: ' + fmt(r.fat.percent, 0) + '% = ' + fmt(r.fat.calories, 0) + ' سعرة = ' + fmt(r.fat.grams, 0) + ' جم',
          note: 'الحساب على 4 سعرات/جم للبروتين والكربوهيدرات و9 للدهون. التوزيع المناسب بيختلف من شخص للتاني. ' + HEALTH_NOTE };
      } },
    { id: 'one-rep-max-calculator', cat: 'health', name: 'حاسبة أقصى وزن لتكرار واحد 1RM',
      desc: 'قدّر أقصى وزن تقدر ترفعه مرة واحدة بمعادلة Epley التقريبية، مع أوزان نسب التدريب. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'one rep max calculator 1rm epley strength training اقصى وزن تكرار واحد قوة تدريب نسب',
      fields: [F('weight', 'الوزن اللي رفعته بالكيلو', 'number', { value: 80, step: 'any' }),
        F('reps', 'عدد التكرارات بالوزن ده', 'number', { value: 5, min: 1, max: 30 })],
      run: function (v) {
        var r = oneRepMaxCalc(v.weight, v.reps);
        var lines = [
          'أقصى وزن تقديري لتكرار واحد (1RM) بمعادلة Epley: ' + fmt(r.oneRepMax, 1) + ' كيلو',
          'بمعادلة Brzycki للمقارنة: ' + fmt(r.brzycki, 1) + ' كيلو',
          '------------------------',
          'أوزان التدريب التقريبية:'
        ];
        r.table.forEach(function (row) {
          lines.push(fmt(row.percent, 0) + '%: ' + fmt(row.weightKg, 1) + ' كيلو (حوالي ' + row.estimatedReps + ' تكرارات)');
        });
        return { text: lines.join('\n'),
          note: (r.lowConfidence ? 'تنبيه: التكرارات فوق 10 بتخلي التقدير أقل دقة بكتير — جرّب وزن تقيل بتكرارات أقل. ' : '') +
            'متجرّبش أقصى وزن فعلي من غير إحماء ومراقب (spotter) وتكنيك سليم. ' + HEALTH_NOTE };
      } },
    { id: 'running-pace-calculator', cat: 'health', name: 'حاسبة سرعة الجري Pace',
      desc: 'سرعتك بالدقيقة لكل كيلومتر من مسافة ووقت جريك، مع توقعات تقريبية لمسافات السباقات. حساب تقريبي إرشادي، مش نصيحة طبية.',
      keywords: 'running pace calculator speed race prediction marathon جري سرعة بيس مسافة وقت ماراثون توقع',
      fields: [F('distanceKm', 'المسافة بالكيلومتر', 'number', { value: 10, step: 'any' }),
        F('hours', 'الوقت — ساعات', 'number', { value: 0, min: 0 }),
        F('minutes', 'الوقت — دقايق', 'number', { value: 50, min: 0, max: 59 }),
        F('seconds', 'الوقت — ثواني', 'number', { value: 0, min: 0, max: 59 })],
      run: function (v) {
        var r = runningPaceCalc(v.distanceKm, v.hours, v.minutes, v.seconds);
        var lines = [
          'جريت ' + fmt(r.distanceKm) + ' كم في ' + r.timeText,
          'السرعة (Pace): ' + r.paceText + ' دقيقة/كم (' + r.pacePerMileText + ' دقيقة/ميل)',
          'السرعة المتوسطة: ' + fmt(r.speedKmh, 1) + ' كم/ساعة',
          '------------------------',
          'توقعات تقريبية بنفس اللياقة (معادلة Riegel):'
        ];
        r.predictions.forEach(function (p) {
          lines.push(p.label + ': ' + p.timeText + ' (بسرعة ' + p.paceText + '/كم)');
        });
        return { text: lines.join('\n'),
          note: 'التوقعات تقريبية وبتفترض تدريب مناسب للمسافة — المسافات الأطول محتاجة إعداد خاص، ومتزودش الحمل فجأة. ' + HEALTH_NOTE };
      } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'health', TOOLS: TOOLS, logic: {
    tdeeCalc, idealWeightCalc, dailyWaterCalc, sleepScheduleCalc, targetHeartRateCalc, bodyFatEstimate, stepsCalorieEstimate, workoutIntervalPlan
, sleepCycleCalc, foodCaloriesCalc, breathingPlan, caffeineCalc, stepsDistanceConvert, proteinIntakeCalc, macroSplitCalc, oneRepMaxCalc, runningPaceCalc
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
