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
  /* ---- tools400 health: HIIT / fiber / sugar / habits / resting HR ---- */
  function h4TimerCustomRun(ctx, stateKey, plan, summaryText, readyText) {
    var state = ctx[stateKey];
    if (!state) {
      state = ctx[stateKey] = {
        intervalId: null, cleanupRegistered: false,
        phaseIndex: 0, remaining: 0, endAt: 0, running: false, done: false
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

    var colors = {
      work: '#b91c1c', rest: '#1d4ed8', warmup: '#b45309',
      cooldown: '#0b6e4f', focus: '#1d4ed8', break: '#0b6e4f'
    };
    function render() {
      var phase = plan.phases[state.phaseIndex];
      if (state.done) {
        box.style.background = '#14532d';
        box.style.color = '#ffffff';
        phaseEl.textContent = 'خلصت — أحسنت';
        clockEl.textContent = '00:00';
        roundEl.textContent = 'كملت كل المراحل';
        toggleBtn.textContent = 'ابدأ من جديد';
        return;
      }
      box.style.background = colors[phase.type] || '#334155';
      box.style.color = '#ffffff';
      phaseEl.textContent = (state.running ? '' : 'جاهز — ') + phase.label;
      clockEl.textContent = hClock(state.remaining);
      roundEl.textContent = 'المرحلة ' + (state.phaseIndex + 1) + ' من ' + plan.phases.length +
        (phase.round ? ' — الجولة ' + phase.round + ' من ' + plan.rounds : '');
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
      ctx.setResult({ text: summaryText('خلصت — كملت كل المراحل.') });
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
      ctx.setResult({ text: summaryText('دلوقتي: ' + plan.phases[state.phaseIndex].label + '.') });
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
      ctx.setResult({ text: summaryText('المؤقّت شغال — ' + plan.phases[state.phaseIndex].label + '.') });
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
      ctx.setResult({ text: summaryText(readyText) });
    });
    render();
    ctx.setResult({ text: summaryText(readyText) });
  }

  var HIIT_PRESETS = {
    tabata: { label: 'تاباتا Tabata (20 شغل / 10 راحة × 8)', work: 20, rest: 10, rounds: 8 },
    classic: { label: 'كلاسيك (40 شغل / 20 راحة × 10)', work: 40, rest: 20, rounds: 10 },
    beginner: { label: 'مبتدئ (30 شغل / 30 راحة × 6)', work: 30, rest: 30, rounds: 6 }
  };
  function hiitPlan(preset, workSeconds, restSeconds, rounds, warmupSeconds, cooldownSeconds) {
    var work, rest, count, label;
    if (preset === 'custom') {
      work = Math.round(hRange(hNum(workSeconds, 'ثواني الشغل'), 5, 600, 'ثواني الشغل لازم تكون بين 5 و600 ثانية.'));
      rest = Math.round(hRange(hOptNum(restSeconds, 'ثواني الراحة', 0), 0, 600, 'ثواني الراحة لازم تكون بين 0 و600 ثانية.'));
      count = Math.round(hRange(hNum(rounds, 'عدد الجولات'), 1, 100, 'عدد الجولات لازم يكون بين جولة و100 جولة.'));
      label = 'مخصص (' + work + ' شغل / ' + rest + ' راحة × ' + count + ')';
    } else {
      var p = HIIT_PRESETS[preset];
      if (!p) err('اختر نمط HIIT جاهز أو «مخصص».');
      work = p.work; rest = p.rest; count = p.rounds; label = p.label;
    }
    var warmup = Math.round(hRange(hOptNum(warmupSeconds, 'ثواني الإحماء', 60), 0, 1800,
      'ثواني الإحماء لازم تكون بين 0 و1,800 ثانية.'));
    var cooldown = Math.round(hRange(hOptNum(cooldownSeconds, 'ثواني التهدئة', 60), 0, 1800,
      'ثواني التهدئة لازم تكون بين 0 و1,800 ثانية.'));
    var phases = [];
    if (warmup > 0) phases.push({ type: 'warmup', label: 'إحماء', round: null, seconds: warmup });
    for (var r = 1; r <= count; r++) {
      phases.push({ type: 'work', label: 'شغل بأقصى مجهود آمن', round: r, seconds: work });
      if (rest > 0 && r < count) phases.push({ type: 'rest', label: 'راحة', round: r, seconds: rest });
    }
    if (cooldown > 0) phases.push({ type: 'cooldown', label: 'تهدئة وإطالات خفيفة', round: null, seconds: cooldown });
    var totalSeconds = phases.reduce(function (s, x) { return s + x.seconds; }, 0);
    if (totalSeconds > 2 * 3600) err('إجمالي التمرين أطول من ساعتين — قلّل الثواني أو الجولات.');
    return {
      preset: preset, presetLabel: label, workSeconds: work, restSeconds: rest,
      rounds: count, warmupSeconds: warmup, cooldownSeconds: cooldown,
      phases: phases, totalSeconds: totalSeconds,
      totalWorkSeconds: work * count,
      workRatioPercent: work + rest > 0 ? work / (work + rest) * 100 : 100
    };
  }

  /* Fiber guide: DRI-style age/sex references + 14 g per 1,000 kcal.
     Declared approximate guidance, not a prescription. */
  function dailyFiberCalc(sex, age, calories, currentFiber) {
    var s = hSex(sex);
    var a = Math.round(hRange(hNum(age, 'العمر'), 18, 100, 'العمر لازم يكون بين 18 و100 سنة — المرجع ده للبالغين.'));
    var reference;
    if (s === 'male') reference = a <= 30 ? 34 : a <= 50 ? 31 : 28;
    else reference = a <= 30 ? 28 : a <= 50 ? 25 : 22;
    var kcal = hRange(hOptNum(calories, 'سعراتك اليومية (اختياري)', 0), 0, 10000,
      'السعرات اليومية لازم تكون بين 0 و10,000 سعرة.');
    var byCalories = kcal > 0 ? kcal * 14 / 1000 : null;
    var target = byCalories != null ? Math.round(byCalories) : reference;
    var current = hRange(hOptNum(currentFiber, 'أليافك الحالية بالجرام (اختياري)', 0), 0, 500,
      'الألياف الحالية لازم تكون بين 0 و500 جرام.');
    return {
      sex: s, age: a, referenceGrams: reference, calories: kcal,
      byCaloriesGrams: byCalories, targetGrams: target,
      currentGrams: current,
      percentOfTarget: current > 0 ? current / target * 100 : null,
      gapGrams: current > 0 ? Math.max(0, target - current) : null
    };
  }

  /* Added sugar: WHO guidance (<10% of energy, ideally <5%) plus the
     commonly cited 36 g / 25 g daily guides. Approximate. */
  function addedSugarCalc(sex, calories, sugarGrams) {
    var s = hSex(sex);
    var kcal = hRange(hNum(calories, 'سعراتك اليومية'), 800, 10000,
      'السعرات اليومية لازم تكون بين 800 و10,000 سعرة.');
    var grams = hRange(hNum(sugarGrams, 'سكر مضاف النهارده بالجرام'), 0, 1000,
      'السكر المضاف لازم يكون بين 0 و1,000 جرام.');
    var sugarKcal = grams * 4;
    var percent = sugarKcal / kcal * 100;
    var whoLimitGrams = kcal * 0.10 / 4;
    var whoIdealGrams = kcal * 0.05 / 4;
    var commonGuideGrams = s === 'male' ? 36 : 25;
    var level = percent < 5 ? 'جوه النطاق المثالي الإرشادي (أقل من 5% من سعراتك)'
      : percent <= 10 ? 'جوه الحد الإرشادي (لحد 10%) بس فوق المثالي (5%)'
      : 'عدّى الحد الإرشادي الشائع (10% من سعراتك)';
    return {
      sex: s, calories: kcal, sugarGrams: grams, sugarKcal: sugarKcal,
      percentOfCalories: percent, teaspoons: grams / 4,
      whoLimitGrams: whoLimitGrams, whoIdealGrams: whoIdealGrams,
      commonGuideGrams: commonGuideGrams,
      overWhoLimitGrams: Math.max(0, grams - whoLimitGrams),
      level: level
    };
  }

  function h4ParseIsoDate(v, what) {
    var s = String(v == null ? '' : v).trim();
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) err('اكتب ' + what + ' بصيغة YYYY-MM-DD.');
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
      err(what + ' مش تاريخ صحيح — راجعه.');
    }
    return { iso: s, dayNumber: Math.floor(d.getTime() / 86400000) };
  }
  function habitStreakCalc(dates, todayIso) {
    if (!Array.isArray(dates)) err('سجل العادة مش مفهوم — امسحه وابدأ من جديد.');
    if (dates.length > 5000) err('سجل العادة كبير زيادة عن الحد المدعوم.');
    var today = h4ParseIsoDate(todayIso, 'تاريخ النهارده');
    var seen = {}, days = [];
    dates.forEach(function (iso) {
      var parsed = h4ParseIsoDate(iso, 'تاريخ في سجل العادة');
      if (parsed.dayNumber > today.dayNumber) err('فيه تاريخ في المستقبل في سجل العادة — راجع ساعة جهازك.');
      if (!seen[parsed.iso]) { seen[parsed.iso] = parsed.dayNumber; days.push(parsed); }
    });
    days.sort(function (a, b) { return a.dayNumber - b.dayNumber; });
    var daySet = {};
    days.forEach(function (d) { daySet[d.dayNumber] = true; });
    var currentStreak = 0, cursor = daySet[today.dayNumber] ? today.dayNumber : today.dayNumber - 1;
    while (daySet[cursor]) { currentStreak++; cursor--; }
    var longestStreak = 0, run = 0, prev = null;
    days.forEach(function (d) {
      run = prev != null && d.dayNumber === prev + 1 ? run + 1 : 1;
      if (run > longestStreak) longestStreak = run;
      prev = d.dayNumber;
    });
    var last7 = days.filter(function (d) { return d.dayNumber > today.dayNumber - 7; }).length;
    var last30 = days.filter(function (d) { return d.dayNumber > today.dayNumber - 30; }).length;
    return {
      todayIso: today.iso, totalDays: days.length,
      doneToday: !!daySet[today.dayNumber],
      currentStreak: currentStreak, longestStreak: longestStreak,
      last7Days: last7, last30Days: last30,
      dates: days.map(function (d) { return d.iso; })
    };
  }

  /* Resting HR bands are broad adult guidance only — age, sex, fitness,
     medication and measurement conditions move them a lot. */
  function restingHeartRateCalc(age, restingBpm) {
    var a = Math.round(hRange(hNum(age, 'العمر'), 18, 100, 'العمر لازم يكون بين 18 و100 سنة — النطاقات دي للبالغين.'));
    var bpm = Math.round(hRange(hNum(restingBpm, 'نبض الراحة'), 30, 160,
      'نبض الراحة لازم يكون بين 30 و160 نبضة/دقيقة — قيسه وانت صاحي ولسه في السرير.'));
    var band, note;
    if (bpm < 50) { band = 'منخفض جدًا'; note = 'شائع عند الرياضيين المدربين، بس لو معاه دوخة أو إغماء أو تعب راجع طبيب.'; }
    else if (bpm < 60) { band = 'منخفض — غالبًا علامة لياقة كويسة'; note = 'نطاق رياضي شائع عند البالغين الأصحاء.'; }
    else if (bpm < 70) { band = 'جيد'; note = 'جوه النطاق الشائع للبالغين الأصحاء (60–100) وفي جزئه الأحسن.'; }
    else if (bpm < 80) { band = 'متوسط'; note = 'جوه النطاق الشائع للبالغين (60–100).'; }
    else if (bpm < 90) { band = 'أعلى من المتوسط'; note = 'لسه جوه النطاق الشائع (60–100) بس في جزئه الأعلى — النوم والكافيين والتوتر بيرفعوه مؤقتًا.'; }
    else if (bpm <= 100) { band = 'عالي نسبيًا'; note = 'عند حد النطاق الشائع الأعلى — لو ثابت كده وانت مرتاح، يستاهل كشف اطمئنان.'; }
    else { band = 'فوق النطاق الشائع في الراحة'; note = 'أكتر من 100 في الراحة التامة يستاهل تقييم طبي، خصوصًا لو معاه أعراض.'; }
    var maxHr = 220 - a;
    return {
      age: a, restingBpm: bpm, band: band, bandNote: note,
      maxHrEstimate: maxHr, reserve: maxHr - bpm
    };
  }

  var MEAL_PATTERNS = {
    'three': { label: '3 وجبات رئيسية', meals: [
      { name: 'فطار', percent: 25 }, { name: 'غدا', percent: 40 }, { name: 'عشا', percent: 35 }] },
    'three-snack': { label: '3 وجبات + سناك', meals: [
      { name: 'فطار', percent: 25 }, { name: 'غدا', percent: 35 },
      { name: 'سناك', percent: 10 }, { name: 'عشا', percent: 30 }] },
    'five-small': { label: '5 وجبات صغيرة', meals: [
      { name: 'فطار', percent: 20 }, { name: 'سناك صباحي', percent: 10 },
      { name: 'غدا', percent: 30 }, { name: 'سناك عصري', percent: 10 },
      { name: 'عشا', percent: 30 }] }
  };
  function mealPlanTemplateCalc(calories, pattern, macroPreset) {
    var kcal = hRange(hNum(calories, 'السعرات اليومية المستهدفة'), 800, 10000,
      'السعرات اليومية لازم تكون بين 800 و10,000 سعرة.');
    var p = MEAL_PATTERNS[pattern];
    if (!p) err('اختر قالب الوجبات: 3 وجبات، أو 3 + سناك، أو 5 صغيرة.');
    var macro = MACRO_PRESETS[macroPreset];
    if (!macro) err('اختر توزيع الماكروز: متوازن أو عالي البروتين أو قليل الكربوهيدرات أو كيتو.');
    var meals = p.meals.map(function (meal) {
      var mealKcal = kcal * meal.percent / 100;
      return {
        name: meal.name, percent: meal.percent, calories: mealKcal,
        proteinGrams: mealKcal * macro.protein / 100 / 4,
        carbsGrams: mealKcal * macro.carbs / 100 / 4,
        fatGrams: mealKcal * macro.fat / 100 / 9
      };
    });
    return {
      calories: kcal, pattern: pattern, patternLabel: p.label,
      macroPreset: macroPreset, macroLabel: macro.label, meals: meals,
      proteinGrams: kcal * macro.protein / 100 / 4,
      carbsGrams: kcal * macro.carbs / 100 / 4,
      fatGrams: kcal * macro.fat / 100 / 9
    };
  }

  /* Cooper 12-minute test: VO2max ≈ (distance in m − 504.9) / 44.73 */
  function vo2MaxCooperCalc(distanceMeters, age, sex) {
    var s = hSex(sex);
    var a = Math.round(hRange(hNum(age, 'العمر'), 13, 100, 'العمر لازم يكون بين 13 و100 سنة.'));
    var d = hRange(hNum(distanceMeters, 'المسافة في 12 دقيقة بالمتر'), 600, 5000,
      'المسافة لازم تكون بين 600 و5,000 متر — دي مسافة جري/مشي سريع في 12 دقيقة بالظبط.');
    var vo2 = (d - 504.9) / 44.73;
    if (vo2 < 5) err('المسافة دي قصيرة زيادة على معادلة كوبر — راجع الرقم (بالمتر مش بالكيلومتر).');
    var speedKmh = d / 1000 / (12 / 60);
    /* Broad adult bands, declared rough — proper tables vary by age. */
    var thresholds = s === 'male' ? [35, 42, 50] : [28, 35, 43];
    var category = vo2 < thresholds[0] ? 'أقل من المتوسط'
      : vo2 < thresholds[1] ? 'متوسط'
      : vo2 < thresholds[2] ? 'جيد'
      : 'ممتاز';
    return {
      distanceMeters: d, age: a, sex: s, vo2Max: vo2,
      speedKmh: speedKmh, paceMinPerKm: 60 / speedKmh, category: category
    };
  }

  var LOAD_GUIDES = {
    school: { label: 'شنطة مدرسة', maxPercent: 15, idealPercent: 10 },
    daily: { label: 'شنطة يومية / لابتوب', maxPercent: 10, idealPercent: 10 },
    hiking: { label: 'حقيبة مشي طويل / سفر', maxPercent: 25, idealPercent: 20 }
  };
  function backpackLoadCalc(bodyWeightKg, bagWeightKg, type) {
    var body = hRange(hNum(bodyWeightKg, 'وزن الجسم بالكيلو'), 20, 300, 'وزن الجسم لازم يكون بين 20 و300 كيلو.');
    var bag = hRange(hNum(bagWeightKg, 'وزن الشنطة بالكيلو'), 0.1, 100, 'وزن الشنطة لازم يكون بين 0.1 و100 كيلو.');
    var guide = LOAD_GUIDES[type];
    if (!guide) err('اختر نوع الحمل: شنطة مدرسة أو يومية أو مشي طويل.');
    var percent = bag / body * 100;
    var idealMaxKg = body * guide.idealPercent / 100;
    var guideMaxKg = body * guide.maxPercent / 100;
    var level = percent <= guide.idealPercent ? 'جوه النطاق المريح الإرشادي'
      : percent <= guide.maxPercent ? 'أعلى من المريح بس لسه جوه الحد الإرشادي الأقصى'
      : 'عدّى الحد الإرشادي الأقصى لنوع الحمل ده';
    return {
      bodyWeightKg: body, bagWeightKg: bag, type: type, typeLabel: guide.label,
      percentOfBodyWeight: percent,
      idealPercent: guide.idealPercent, maxPercent: guide.maxPercent,
      idealMaxKg: idealMaxKg, guideMaxKg: guideMaxKg,
      excessKg: Math.max(0, bag - guideMaxKg), level: level
    };
  }

  function eyeBreakPlan(workMinutes, breakSeconds, cycles) {
    var work = Math.round(hRange(hOptNum(workMinutes, 'دقايق الشغل قبل الاستراحة', 20), 1, 120,
      'دقايق الشغل لازم تكون بين دقيقة و120 دقيقة — قاعدة 20-20-20 بتقول 20.'));
    var brk = Math.round(hRange(hOptNum(breakSeconds, 'ثواني استراحة العين', 20), 5, 600,
      'ثواني الاستراحة لازم تكون بين 5 و600 ثانية — قاعدة 20-20-20 بتقول 20.'));
    var count = Math.round(hRange(hNum(cycles, 'عدد الدورات'), 1, 48,
      'عدد الدورات لازم يكون بين دورة و48 دورة.'));
    var phases = [];
    for (var r = 1; r <= count; r++) {
      phases.push({ type: 'focus', label: 'شغل — اقعد مستقيم ورجليك على الأرض', round: r, seconds: work * 60 });
      phases.push({
        type: 'break',
        label: 'استراحة عين: بص لحاجة بعيدة حوالي 6 متر (20 قدم) وقوم اتحرك',
        round: r, seconds: brk
      });
    }
    var totalSeconds = phases.reduce(function (s, x) { return s + x.seconds; }, 0);
    if (totalSeconds > 12 * 3600) err('إجمالي الجلسة أطول من 12 ساعة — قلّل الدورات.');
    return {
      workMinutes: work, breakSeconds: brk, cycles: count, rounds: count,
      phases: phases, totalSeconds: totalSeconds,
      totalWorkSeconds: work * 60 * count, totalBreakSeconds: brk * count
    };
  }
  /* ---- tools500 health: manual fasting / medication template / logs ----
     Logs are descriptive averages ONLY — no classification, no diagnosis.
     Fasting times are typed by the user; nothing religious is invented. */
  function h5Lines(text, what, maxLines) {
    var s = capText(text, what, 30000);
    var lines = s.split(/\r?\n/).map(function (x) { return x.trim(); })
      .filter(function (x) { return x !== ''; });
    if (!lines.length) err('اكتب ' + what + ' الأول — كل قراءة أو بند في سطر.');
    if (lines.length > maxLines) err('عدد السطور كبير زيادة — الحد الأقصى ' + maxLines + ' سطر.');
    return lines;
  }
  function h5OptLines(text, what, maxLines) {
    if (text == null || String(text).trim() === '') return [];
    return h5Lines(text, what, maxLines);
  }
  function h5Split(line) {
    return line.split(/[,،;\t]/).map(function (x) { return x.trim(); })
      .filter(function (x) { return x !== ''; });
  }
  function h5Stats(values) {
    var sum = values.reduce(function (s, x) { return s + x; }, 0);
    return {
      count: values.length, sum: sum, average: sum / values.length,
      min: Math.min.apply(null, values), max: Math.max.apply(null, values)
    };
  }
  function h5HalfAverages(values) {
    if (values.length < 4) return null;
    var mid = Math.floor(values.length / 2);
    var first = h5Stats(values.slice(0, mid)).average;
    var second = h5Stats(values.slice(mid)).average;
    return { firstAverage: first, secondAverage: second, difference: second - first };
  }
  function h5IsoFromDayNumber(dayNumber) {
    var d = new Date(dayNumber * 86400000 + 12 * 3600000);
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  var H5_LOG_NOTE = 'الأرقام دي متوسطات وصفية من قراءاتك انت بس، من غير أي تصنيف أو تشخيص — تفسيرها ومتابعتها مع طبيبك.';

  /* Manual fasting duration: fajr/maghrib typed by the user only. */
  function fastingHoursManualCalc(input) {
    input = input || {};
    if (input.fajrTime == null || String(input.fajrTime).trim() === '' ||
        input.maghribTime == null || String(input.maghribTime).trim() === '') {
      err('اكتب وقت الفجر ووقت المغرب بنفسك من مصدرك المحلي — الأداة مش بتحسب مواقيت ولا بتخترعها.');
    }
    var fajr = hParseTime(input.fajrTime, 'وقت الفجر اليدوي');
    var maghrib = hParseTime(input.maghribTime, 'وقت المغرب اليدوي');
    if (maghrib <= fajr) {
      err('وقت المغرب اللي كتبته لازم يكون بعد وقت الفجر في نفس اليوم — راجع إدخالك اليدوي.');
    }
    var days = Math.round(hRange(hOptNum(input.days, 'عدد الأيام (اختياري)', 1), 1, 366,
      'عدد الأيام لازم يكون بين يوم و366 يوم.'));
    var fastingMinutes = maghrib - fajr;
    return {
      fajrMinutes: fajr, maghribMinutes: maghrib,
      fajrText: hFormatTime(fajr).time, maghribText: hFormatTime(maghrib).time,
      fastingMinutes: fastingMinutes, fastingHours: fastingMinutes / 60,
      eatingWindowMinutes: 1440 - fastingMinutes,
      eatingWindowHours: (1440 - fastingMinutes) / 60,
      days: days, totalFastingHours: fastingMinutes / 60 * days
    };
  }

  /* Medication schedule TEMPLATE: names, doses and times are copied from
     the user's own prescription — the tool suggests nothing. */
  function medicationScheduleTemplateCalc(input) {
    input = input || {};
    var lines = h5Lines(input.medications, 'قائمة الأدوية من روشتتك', 30);
    var meds = lines.map(function (line, idx) {
      var parts = line.split('|').map(function (x) { return x.trim(); });
      if (parts.length < 3 || parts.length > 4 || !parts[0] || !parts[1] || !parts[2]) {
        err('سطر الدواء رقم ' + (idx + 1) + ' اكتبه كده: اسم الدواء | الجرعة كما كتبها الطبيب | المواعيد مفصولة بفاصلة — واختياريًا | عدد الأقراص اللي معاك.');
      }
      var times = parts[2].split(/[,،;]/).map(function (x) { return x.trim(); })
        .filter(function (x) { return x !== ''; })
        .map(function (t) {
          var mins = hParseTime(t, 'ميعاد جرعة «' + parts[0] + '»');
          return { minutes: mins, text: hFormatTime(mins).time };
        });
      if (!times.length || times.length > 12) {
        err('مواعيد «' + parts[0] + '» لازم تكون من ميعاد واحد لـ12 ميعاد في اليوم.');
      }
      times.sort(function (a, b) { return a.minutes - b.minutes; });
      for (var i = 1; i < times.length; i++) {
        if (times[i].minutes === times[i - 1].minutes) {
          err('ميعاد ' + times[i].text + ' مكرر في «' + parts[0] + '» — راجع روشتتك.');
        }
      }
      var pills = null, daysSupply = null;
      if (parts.length === 4 && parts[3] !== '') {
        pills = hRange(hNum(parts[3], 'عدد الأقراص اللي معاك من «' + parts[0] + '»'), 1, 100000,
          'عدد الأقراص لازم يكون بين قرص و100,000.');
        daysSupply = Math.floor(pills / times.length);
      }
      return {
        name: parts[0].slice(0, 80), doseText: parts[1].slice(0, 120),
        times: times, dosesPerDay: times.length, pills: pills, daysSupply: daysSupply
      };
    });
    var schedule = [];
    meds.forEach(function (med) {
      med.times.forEach(function (t) {
        schedule.push({ minutes: t.minutes, time: t.text, name: med.name, doseText: med.doseText });
      });
    });
    schedule.sort(function (a, b) { return a.minutes - b.minutes; });
    return {
      medications: meds, schedule: schedule,
      totalDosesPerDay: schedule.length,
      earliest: schedule[0].time, latest: schedule[schedule.length - 1].time
    };
  }

  /* Blood-pressure log: descriptive averages only, NO classification. */
  function bloodPressureLogCalc(input) {
    input = input || {};
    var lines = h5Lines(input.readings, 'قراءات الضغط', 500);
    var readings = lines.map(function (line, idx) {
      var parts = h5Split(line);
      var date = null;
      if (/^\d{4}-\d{2}-\d{2}$/.test(parts[0])) {
        date = h4ParseIsoDate(parts[0], 'تاريخ القراءة رقم ' + (idx + 1)).iso;
        parts = parts.slice(1);
      }
      if (parts.length < 2 || parts.length > 3) {
        err('سطر القراءة رقم ' + (idx + 1) + ' اكتبه كده: الانقباضي، الانبساطي — واختياريًا النبض، أو ابدأه بالتاريخ YYYY-MM-DD.');
      }
      var sys = hRange(hNum(parts[0], 'الانقباضي في السطر رقم ' + (idx + 1)), 60, 260,
        'الانقباضي في السطر رقم ' + (idx + 1) + ' خارج نطاق الإدخال المقبول (60–260) — راجع القراءة.');
      var dia = hRange(hNum(parts[1], 'الانبساطي في السطر رقم ' + (idx + 1)), 30, 180,
        'الانبساطي في السطر رقم ' + (idx + 1) + ' خارج نطاق الإدخال المقبول (30–180) — راجع القراءة.');
      if (sys <= dia) err('في السطر رقم ' + (idx + 1) + ' الانقباضي لازم يكون أكبر من الانبساطي — راجع ترتيب الرقمين.');
      var pulse = parts.length === 3
        ? hRange(hNum(parts[2], 'النبض في السطر رقم ' + (idx + 1)), 30, 220,
            'النبض في السطر رقم ' + (idx + 1) + ' خارج نطاق الإدخال المقبول (30–220).')
        : null;
      return { date: date, systolic: sys, diastolic: dia, pulse: pulse };
    });
    var pulses = readings.filter(function (r) { return r.pulse != null; })
      .map(function (r) { return r.pulse; });
    return {
      readings: readings, count: readings.length,
      systolic: h5Stats(readings.map(function (r) { return r.systolic; })),
      diastolic: h5Stats(readings.map(function (r) { return r.diastolic; })),
      pulse: pulses.length ? h5Stats(pulses) : null,
      systolicHalves: h5HalfAverages(readings.map(function (r) { return r.systolic; })),
      diastolicHalves: h5HalfAverages(readings.map(function (r) { return r.diastolic; }))
    };
  }

  /* Blood-sugar log: descriptive averages by the user's own context
     labels only, NO target classification. */
  function bloodSugarLogCalc(input) {
    input = input || {};
    if (input.unit !== 'mgdl' && input.unit !== 'mmol') {
      err('اختر وحدة قراءاتك: mg/dL أو mmol/L زي ما جهازك بيطلعها.');
    }
    var factor = input.unit === 'mmol' ? 18.018 : 1;
    var lines = h5Lines(input.readings, 'قراءات السكر', 500);
    var readings = lines.map(function (line, idx) {
      var parts = h5Split(line);
      var date = null;
      if (/^\d{4}-\d{2}-\d{2}$/.test(parts[0])) {
        date = h4ParseIsoDate(parts[0], 'تاريخ القراءة رقم ' + (idx + 1)).iso;
        parts = parts.slice(1);
      }
      if (parts.length < 1 || parts.length > 2) {
        err('سطر القراءة رقم ' + (idx + 1) + ' اكتبه كده: القراءة، واختياريًا وصف من عندك (زي: صايم أو بعد الأكل) — أو ابدأه بالتاريخ.');
      }
      var raw = hNum(parts[0], 'قراءة السكر في السطر رقم ' + (idx + 1));
      var mgdl = raw * factor;
      if (mgdl < 20 || mgdl > 600) {
        err('قراءة السطر رقم ' + (idx + 1) + ' خارج نطاق الإدخال المقبول بعد التحويل (20–600 mg/dL) — راجع الرقم والوحدة.');
      }
      return {
        date: date, raw: raw, mgdl: mgdl, mmol: mgdl / 18.018,
        context: parts.length === 2 ? parts[1].slice(0, 40) : 'من غير وصف'
      };
    });
    var byContext = {};
    readings.forEach(function (r) {
      if (!byContext[r.context]) byContext[r.context] = [];
      byContext[r.context].push(r.mgdl);
    });
    return {
      unit: input.unit, readings: readings, count: readings.length,
      overall: h5Stats(readings.map(function (r) { return r.mgdl; })),
      halves: h5HalfAverages(readings.map(function (r) { return r.mgdl; })),
      contexts: Object.keys(byContext).map(function (k) {
        var s = h5Stats(byContext[k]);
        return { context: k, count: s.count, averageMgdl: s.average, minMgdl: s.min, maxMgdl: s.max };
      })
    };
  }

  function weightTrendCalc(input) {
    input = input || {};
    var lines = h5Lines(input.entries, 'سجل الوزن', 500);
    if (lines.length < 2) err('اكتب قراءتين وزن على الأقل بتاريخين مختلفين عشان يبان اتجاه.');
    var entries = lines.map(function (line, idx) {
      var parts = h5Split(line);
      if (parts.length !== 2 || !/^\d{4}-\d{2}-\d{2}$/.test(parts[0])) {
        err('سطر الوزن رقم ' + (idx + 1) + ' اكتبه كده: التاريخ YYYY-MM-DD، الوزن بالكيلو.');
      }
      var parsed = h4ParseIsoDate(parts[0], 'تاريخ السطر رقم ' + (idx + 1));
      var weight = hRange(hNum(parts[1], 'الوزن في السطر رقم ' + (idx + 1)), 20, 400,
        'الوزن في السطر رقم ' + (idx + 1) + ' لازم يكون بين 20 و400 كيلو.');
      return { iso: parsed.iso, dayNumber: parsed.dayNumber, weight: weight };
    });
    entries.sort(function (a, b) { return a.dayNumber - b.dayNumber; });
    for (var i = 1; i < entries.length; i++) {
      if (entries[i].dayNumber === entries[i - 1].dayNumber) {
        err('تاريخ ' + entries[i].iso + ' مكرر — سيب قراءة واحدة لكل يوم.');
      }
    }
    var spanDays = entries[entries.length - 1].dayNumber - entries[0].dayNumber;
    if (spanDays < 1) err('قراءاتك كلها في نفس اليوم — الاتجاه محتاج أيام مختلفة.');
    var n = entries.length;
    var meanX = entries.reduce(function (s, e) { return s + (e.dayNumber - entries[0].dayNumber); }, 0) / n;
    var meanY = entries.reduce(function (s, e) { return s + e.weight; }, 0) / n;
    var numSlope = 0, denSlope = 0;
    entries.forEach(function (e) {
      var x = e.dayNumber - entries[0].dayNumber;
      numSlope += (x - meanX) * (e.weight - meanY);
      denSlope += (x - meanX) * (x - meanX);
    });
    var slopePerDay = denSlope > 0 ? numSlope / denSlope : 0;
    var weights = entries.map(function (e) { return e.weight; });
    var stats = h5Stats(weights);
    var change = entries[n - 1].weight - entries[0].weight;
    return {
      entries: entries, count: n, spanDays: spanDays,
      firstIso: entries[0].iso, lastIso: entries[n - 1].iso,
      firstWeight: entries[0].weight, lastWeight: entries[n - 1].weight,
      changeKg: change, changePercent: change / entries[0].weight * 100,
      averageWeight: stats.average, minWeight: stats.min, maxWeight: stats.max,
      trendKgPerWeek: slopePerDay * 7,
      projectedIn4Weeks: entries[n - 1].weight + slopePerDay * 28
    };
  }

  /* Arithmetic estimate from the user's own dates — varies a lot in
     reality; not a fertility or contraception tool. */
  function menstrualCycleEstimatorCalc(input) {
    input = input || {};
    if (input.lastPeriodDate == null || String(input.lastPeriodDate).trim() === '') {
      err('اكتب تاريخ أول يوم في آخر دورة بنفسك.');
    }
    var last = h4ParseIsoDate(input.lastPeriodDate, 'تاريخ أول يوم في آخر دورة');
    var cycleLength = Math.round(hRange(hOptNum(input.cycleLength, 'طول دورتك المعتاد بالأيام', 28), 21, 45,
      'طول الدورة المدخل لازم يكون بين 21 و45 يوم — لو دورتك بره النطاق ده أو غير منتظمة راجعي طبيبة.'));
    var periodLength = Math.round(hRange(hOptNum(input.periodLength, 'عدد أيام الدورة نفسها', 5), 2, 10,
      'عدد أيام الدورة المدخل لازم يكون بين يومين و10 أيام.'));
    var cycles = Math.round(hRange(hOptNum(input.cyclesToShow, 'عدد الدورات الجاية', 3), 1, 6,
      'عدد الدورات الجاية لازم يكون بين دورة و6 دورات.'));
    var upcoming = [];
    for (var i = 1; i <= cycles; i++) {
      var startDay = last.dayNumber + cycleLength * i;
      upcoming.push({
        cycle: i,
        startIso: h5IsoFromDayNumber(startDay),
        endIso: h5IsoFromDayNumber(startDay + periodLength - 1)
      });
    }
    return {
      lastPeriodIso: last.iso, cycleLength: cycleLength,
      periodLength: periodLength, cyclesToShow: cycles, upcoming: upcoming
    };
  }

  /* Mid-parental height estimate — rough genetics arithmetic only. */
  function childHeightPredictorCalc(input) {
    input = input || {};
    var sex = hSex(input.childSex);
    var father = hRange(hNum(input.fatherHeightCm, 'طول الأب بالسم'), 120, 230,
      'طول الأب لازم يكون بين 120 و230 سم.');
    var mother = hRange(hNum(input.motherHeightCm, 'طول الأم بالسم'), 120, 230,
      'طول الأم لازم يكون بين 120 و230 سم.');
    var predicted = sex === 'male' ? (father + mother + 13) / 2 : (father + mother - 13) / 2;
    return {
      childSex: sex, fatherHeightCm: father, motherHeightCm: mother,
      predictedCm: predicted, rangeLowCm: predicted - 8.5, rangeHighCm: predicted + 8.5
    };
  }

  /* Manual calorie-deficit arithmetic: maintenance is typed by the user. */
  function calorieDeficitPlannerCalc(input) {
    input = input || {};
    var maintenance = hRange(hNum(input.maintenanceCalories, 'سعرات الحفاظ اليومية (من إدخالك)'), 800, 10000,
      'سعرات الحفاظ لازم تكون بين 800 و10,000 سعرة.');
    if (input.mode !== 'deficit' && input.mode !== 'target') {
      err('اختر: هتدخل مقدار العجز اليومي، ولا سعرات الهدف اليومية؟');
    }
    var deficit, target;
    if (input.mode === 'deficit') {
      deficit = hRange(hNum(input.deficitPerDay, 'مقدار العجز اليومي بالسعرات'), 1, 1500,
        'العجز اليومي المدخل لازم يكون بين سعرة و1,500 سعرة.');
      target = maintenance - deficit;
      if (target < 800) err('العجز ده بيوصّل سعراتك لأقل من 800 — رقم غير آمن كخطة، راجع مدخلاتك وطبيبك.');
    } else {
      target = hRange(hNum(input.targetCalories, 'سعرات الهدف اليومية'), 800, 10000,
        'سعرات الهدف لازم تكون بين 800 و10,000 سعرة.');
      deficit = maintenance - target;
      if (deficit <= 0) err('سعرات الهدف لازم تكون أقل من سعرات الحفاظ عشان يبقى فيه عجز.');
      if (deficit > 1500) err('العجز الناتج أكبر من 1,500 سعرة في اليوم — رقم كبير جدًا كخطة، راجع مدخلاتك وطبيبك.');
    }
    var weeks = Math.round(hRange(hOptNum(input.weeks, 'عدد أسابيع الخطة', 8), 1, 52,
      'عدد الأسابيع لازم يكون بين أسبوع و52 أسبوع.'));
    var currentWeight = null;
    if (input.currentWeightKg != null && String(input.currentWeightKg).trim() !== '') {
      currentWeight = hRange(hNum(input.currentWeightKg, 'وزنك الحالي بالكيلو'), 30, 400,
        'الوزن الحالي لازم يكون بين 30 و400 كيلو.');
    }
    var weeklyKg = deficit * 7 / 7700;
    return {
      maintenanceCalories: maintenance, mode: input.mode,
      deficitPerDay: deficit, targetCalories: target,
      deficitPercent: deficit / maintenance * 100,
      weeks: weeks, estimatedWeeklyKg: weeklyKg,
      estimatedTotalKg: weeklyKg * weeks,
      currentWeightKg: currentWeight,
      estimatedEndWeightKg: currentWeight != null ? currentWeight - weeklyKg * weeks : null,
      lowTargetWarning: target < 1200
    };
  }

  function weeklyWorkoutVolumeCalc(input) {
    input = input || {};
    var lines = h5Lines(input.exercises, 'تمارين الأسبوع', 100);
    var exercises = lines.map(function (line, idx) {
      var parts = h5Split(line);
      if (parts.length < 3 || parts.length > 5) {
        err('سطر التمرين رقم ' + (idx + 1) + ' اكتبه كده: التمرين، المجموعات في الأسبوع، التكرارات في المجموعة، واختياريًا الوزن بالكيلو، والعضلة.');
      }
      var sets = Math.round(hRange(hNum(parts[1], 'مجموعات «' + parts[0] + '»'), 1, 200,
        'مجموعات «' + parts[0] + '» في الأسبوع لازم تكون بين مجموعة و200.'));
      var reps = hRange(hNum(parts[2], 'تكرارات «' + parts[0] + '»'), 1, 1000,
        'تكرارات «' + parts[0] + '» في المجموعة لازم تكون بين تكرار و1,000.');
      var weight = null;
      if (parts.length >= 4 && parts[3] !== '-' && parts[3] !== '') {
        weight = hRange(hNum(parts[3], 'وزن «' + parts[0] + '» بالكيلو'), 0, 1000,
          'وزن «' + parts[0] + '» لازم يكون بين صفر و1,000 كيلو.');
      }
      var muscle = parts.length === 5 ? parts[4].slice(0, 40) : 'من غير عضلة محددة';
      return {
        name: parts[0].slice(0, 80), sets: sets, repsPerSet: reps,
        weightKg: weight, muscle: muscle,
        totalReps: sets * reps,
        volumeKg: weight == null ? null : sets * reps * weight
      };
    });
    var byMuscle = {};
    exercises.forEach(function (e) {
      if (!byMuscle[e.muscle]) byMuscle[e.muscle] = { muscle: e.muscle, exercises: 0, sets: 0, reps: 0, volumeKg: 0, hasWeight: false };
      var m = byMuscle[e.muscle];
      m.exercises++; m.sets += e.sets; m.reps += e.totalReps;
      if (e.volumeKg != null) { m.volumeKg += e.volumeKg; m.hasWeight = true; }
    });
    var weighted = exercises.filter(function (e) { return e.volumeKg != null; });
    return {
      exercises: exercises,
      totalSets: exercises.reduce(function (s, e) { return s + e.sets; }, 0),
      totalReps: exercises.reduce(function (s, e) { return s + e.totalReps; }, 0),
      totalVolumeKg: weighted.length
        ? weighted.reduce(function (s, e) { return s + e.volumeKg; }, 0) : null,
      unweightedCount: exercises.length - weighted.length,
      muscles: Object.keys(byMuscle).map(function (k) { return byMuscle[k]; })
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
{ id: 'hiit-interval-timer', cat: 'health', name: 'مؤقّت HIIT بفترات جاهزة',
  desc: 'تمرين فترات عالية الشدة بأنماط جاهزة (تاباتا وكلاسيك ومبتدئ) أو مخصص، مع إحماء وتهدئة وعدّاد بصري. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'hiit interval timer tabata workout high intensity مؤقت هيت فترات تاباتا تمرين شدة عالية',
  fields: [SEL('preset', 'نمط التمرين', [
      OPT('tabata', 'تاباتا Tabata (20/10 × 8)'),
      OPT('classic', 'كلاسيك (40/20 × 10)'),
      OPT('beginner', 'مبتدئ (30/30 × 6)'),
      OPT('custom', 'مخصص (اكتب الثواني تحت)')], 'tabata'),
    F('work', 'ثواني الشغل (للمخصص بس)', 'number', { value: 40, min: 5, max: 600 }),
    F('rest', 'ثواني الراحة (للمخصص بس)', 'number', { value: 20, min: 0, max: 600 }),
    F('rounds', 'عدد الجولات (للمخصص بس)', 'number', { value: 8, min: 1, max: 100 }),
    F('warmup', 'ثواني الإحماء', 'number', { value: 60, min: 0, max: 1800 }),
    F('cooldown', 'ثواني التهدئة', 'number', { value: 60, min: 0, max: 1800 })],
  customRun: function (ctx, v) {
    var plan;
    try {
      plan = hiitPlan(v.preset, v.work, v.rest, v.rounds, v.warmup, v.cooldown);
    } catch (e) {
      ctx.setResult({ text: '' });
      ctx.showError(e.message);
      return;
    }
    h4TimerCustomRun(ctx, '__aiboxHiitTimer', plan, function (status) {
      return status + '\n' +
        'النمط: ' + plan.presetLabel + ' — شغل فعلي ' + hClock(plan.totalWorkSeconds) +
        ' من إجمالي ' + hClock(plan.totalSeconds) + ' (نسبة الشغل ' + fmt(plan.workRatioPercent, 0) + '%)\n' +
        'HIIT مجهود عالي — لو عندك مشاكل قلب أو ضغط أو مفاصل، أو حسيت بدوخة أو وجع صدر، وقّف وراجع طبيب. ' + HEALTH_NOTE;
    }, 'المؤقّت جاهز — سخّن كويس واضغط «ابدأ».');
  } },
{ id: 'daily-fiber-calculator', cat: 'health', name: 'حاسبة الألياف اليومية',
  desc: 'هدف الألياف اليومي التقريبي حسب عمرك وجنسك وسعراتك (14 جم لكل 1,000 سعرة)، والفجوة بينه وبين أكلك الحالي. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'daily fiber calculator grams intake الياف يومية جرام هدف غذاء هضم',
  fields: [SEL('sex', 'الجنس', [OPT('male', 'رجل'), OPT('female', 'ست')], 'male'),
    F('age', 'العمر بالسنين', 'number', { value: 35, min: 18, max: 100 }),
    F('calories', 'سعراتك اليومية (اختياري)', 'number', { value: 2200, step: 'any' }),
    F('currentFiber', 'أليافك الحالية في اليوم بالجرام (اختياري)', 'number', { value: 15, step: 'any' })],
  run: function (v) {
    var r = dailyFiberCalc(v.sex, v.age, v.calories, v.currentFiber);
    var lines = [
      'هدف الألياف المرجعي لعمرك وجنسك: حوالي ' + fmt(r.referenceGrams, 0) + ' جم/يوم'
    ];
    if (r.byCaloriesGrams != null) {
      lines.push('وبحساب سعراتك (' + fmt(r.calories, 0) + ' سعرة × 14 جم/1,000): حوالي ' +
        fmt(r.byCaloriesGrams, 0) + ' جم/يوم');
    }
    lines.push('هدف عملي: حوالي ' + fmt(r.targetGrams, 0) + ' جم ألياف في اليوم');
    if (r.percentOfTarget != null) {
      lines.push('------------------------');
      lines.push('أكلك الحالي ' + fmt(r.currentGrams, 0) + ' جم = ' + fmt(r.percentOfTarget, 0) +
        '% من الهدف' + (r.gapGrams > 0 ? ' — ناقصك حوالي ' + fmt(r.gapGrams, 0) + ' جم' : ' — وصلت للهدف'));
    }
    return { text: lines.join('\n'),
      note: 'زوّد الألياف بالتدريج ومعاها مية كفاية عشان متتعبش بطنك. مصادر سهلة: خضار وبقول وشوفان وعيش بلدي وفاكهة بقشرها. ' + HEALTH_NOTE };
  } },
{ id: 'added-sugar-calculator', cat: 'health', name: 'حاسبة السكر المضاف',
  desc: 'سكرك المضاف اليومي بالجرام والمعلقة ونسبته من سعراتك، ومقارنته بإرشاد منظمة الصحة العالمية (أقل من 10%، والمثالي 5%). حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'added sugar calculator grams teaspoons who limit سكر مضاف جرام معلقة حد يومي منظمة الصحة',
  fields: [SEL('sex', 'الجنس', [OPT('male', 'رجل'), OPT('female', 'ست')], 'male'),
    F('calories', 'سعراتك اليومية', 'number', { value: 2200, step: 'any' }),
    F('sugarGrams', 'سكر مضاف خدته النهارده بالجرام', 'number', { value: 50, step: 'any',
      hint: 'من ملصقات الأكل والمشروبات — المعلقة الصغيرة حوالي 4 جم' })],
  run: function (v) {
    var r = addedSugarCalc(v.sex, v.calories, v.sugarGrams);
    return { text: 'سكر مضاف: ' + fmt(r.sugarGrams, 0) + ' جم ≈ ' + fmt(r.teaspoons, 1) +
      ' معلقة صغيرة = ' + fmt(r.sugarKcal, 0) + ' سعرة (' + fmt(r.percentOfCalories, 1) +
      '% من سعراتك)\n' +
      '------------------------\n' +
      'الحالة: ' + r.level + '\n' +
      'الحد الإرشادي (10% من سعراتك): ' + fmt(r.whoLimitGrams, 0) + ' جم — المثالي (5%): ' +
      fmt(r.whoIdealGrams, 0) + ' جم\n' +
      'الحد الشائع المتداول: حوالي ' + fmt(r.commonGuideGrams, 0) + ' جم/يوم' +
      (r.overWhoLimitGrams > 0 ? '\nعدّيت الحد الإرشادي بـ' + fmt(r.overWhoLimitGrams, 0) + ' جم' : ''),
      note: 'السكر المضاف مش شامل سكر الفاكهة واللبن الطبيعي. المشروبات المحلاة أكبر مصدر خفي عادة. مرضى السكر يراجعوا طبيبهم. ' + HEALTH_NOTE };
  } },
{ id: 'habit-tracker-local', cat: 'health', name: 'تتبع عادة يومية (محلي)',
  desc: 'سجّل عادة واحدة كل يوم وشوف سلسلتك الحالية وأطول سلسلة — البيانات على جهازك بس (localStorage) ومبتتبعتش لأي مكان. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'habit tracker streak daily local عادة تتبع سلسلة يومي التزام محلي',
  fields: [F('habit', 'اسم العادة', 'text', { wide: true, value: 'مشي 20 دقيقة', placeholder: 'مثال: قراءة 10 صفحات' })],
  customRun: function (ctx, v) {
    var KEY = 'aibox-habit-tracker-v1';
    var habitName = String(v.habit == null ? '' : v.habit).trim().slice(0, 80);
    while (ctx.previewEl.firstChild) ctx.previewEl.removeChild(ctx.previewEl.firstChild);
    if (!habitName) {
      ctx.setResult({ text: '' });
      ctx.showError('اكتب اسم العادة الأول.');
      return;
    }
    function loadStore() {
      try {
        var raw = localStorage.getItem(KEY);
        var parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch (e) { return {}; }
    }
    function saveStore(store) {
      try { localStorage.setItem(KEY, JSON.stringify(store)); return true; }
      catch (e) { return false; }
    }
    function todayIso() {
      var now = new Date();
      return now.getFullYear() + '-' + (now.getMonth() + 1 < 10 ? '0' : '') + (now.getMonth() + 1) +
        '-' + (now.getDate() < 10 ? '0' : '') + now.getDate();
    }
    var store = loadStore();
    var dates = Array.isArray(store[habitName]) ? store[habitName] : [];
    var stats;
    try {
      stats = habitStreakCalc(dates, todayIso());
    } catch (e) {
      ctx.setResult({ text: '' });
      ctx.showError(e.message);
      return;
    }
    var box = ctx.el('div', 'tools-preview');
    box.style.textAlign = 'center';
    box.style.padding = '18px 12px';
    box.style.borderRadius = '14px';
    var titleEl = ctx.el('div', null, habitName);
    titleEl.style.fontSize = '20px';
    titleEl.style.fontWeight = '800';
    var streakEl = ctx.el('div', null, '');
    streakEl.style.fontSize = '40px';
    streakEl.style.fontWeight = '800';
    streakEl.setAttribute('aria-live', 'polite');
    var detailEl = ctx.el('div', null, '');
    var controls = ctx.el('div', null, '');
    controls.style.display = 'flex';
    controls.style.gap = '8px';
    controls.style.justifyContent = 'center';
    controls.style.marginTop = '12px';
    controls.style.flexWrap = 'wrap';
    var toggleBtn = ctx.el('button', 'btn', '');
    toggleBtn.type = 'button';
    var clearBtn = ctx.el('button', 'btn btn-ghost', 'مسح سجل العادة دي');
    clearBtn.type = 'button';
    controls.appendChild(toggleBtn);
    controls.appendChild(clearBtn);
    box.appendChild(titleEl);
    box.appendChild(streakEl);
    box.appendChild(detailEl);
    box.appendChild(controls);
    ctx.previewEl.appendChild(box);

    function summaryText(s) {
      return 'العادة: ' + habitName + '\n' +
        'النهارده (' + s.todayIso + '): ' + (s.doneToday ? 'اتسجلت ✓' : 'لسه متسجلتش') + '\n' +
        'السلسلة الحالية: ' + s.currentStreak + ' يوم — أطول سلسلة: ' + s.longestStreak + ' يوم\n' +
        'آخر 7 أيام: ' + s.last7Days + '/7 — آخر 30 يوم: ' + s.last30Days + '/30 — إجمالي أيام مسجلة: ' + s.totalDays + '\n' +
        'البيانات محفوظة على جهازك بس ومبتتبعتش لأي مكان. ' + HEALTH_NOTE;
    }
    function render(s) {
      streakEl.textContent = s.currentStreak + ' يوم';
      detailEl.textContent = s.doneToday
        ? 'سجلت النهارده — كمّل بكره عشان السلسلة تكبر'
        : 'لسه مسجلتش النهارده';
      toggleBtn.textContent = s.doneToday ? 'إلغاء تسجيل النهارده' : 'سجّل النهارده ✓';
      ctx.setResult({ text: summaryText(s) });
    }
    toggleBtn.addEventListener('click', function () {
      var fresh = loadStore();
      var list = Array.isArray(fresh[habitName]) ? fresh[habitName].slice() : [];
      var today = todayIso();
      var idx = list.indexOf(today);
      if (idx >= 0) list.splice(idx, 1); else list.push(today);
      fresh[habitName] = list;
      if (!saveStore(fresh)) {
        ctx.showError('مش قادر أحفظ على الجهاز — المتصفح مانع التخزين المحلي غالبًا.');
        return;
      }
      render(habitStreakCalc(list, today));
    });
    clearBtn.addEventListener('click', function () {
      var fresh = loadStore();
      delete fresh[habitName];
      if (!saveStore(fresh)) {
        ctx.showError('مش قادر أمسح من الجهاز — المتصفح مانع التخزين المحلي غالبًا.');
        return;
      }
      render(habitStreakCalc([], todayIso()));
    });
    render(stats);
  } },
{ id: 'resting-heart-rate-check', cat: 'health', name: 'تقييم نبض الراحة الإرشادي',
  desc: 'نبض راحتك في أي نطاق إرشادي عام للبالغين، مع أقصى نبض متوقع واحتياطي النبض — من غير أي تشخيص. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'resting heart rate check bpm band fitness نبض راحة تقييم قلب لياقة نبضة',
  fields: [F('age', 'العمر بالسنين', 'number', { value: 35, min: 18, max: 100 }),
    F('restingBpm', 'نبض الراحة (نبضة/دقيقة)', 'number', { value: 68, min: 30, max: 160,
      hint: 'قيسه الصبح وانت لسه في السرير قبل ما تقوم' })],
  run: function (v) {
    var r = restingHeartRateCalc(v.age, v.restingBpm);
    return { text: 'نبض راحتك: ' + fmt(r.restingBpm, 0) + ' نبضة/دقيقة — النطاق الإرشادي: ' + r.band + '\n' +
      r.bandNote + '\n' +
      '------------------------\n' +
      'أقصى نبض متوقع لعمرك (220 - العمر): حوالي ' + fmt(r.maxHrEstimate, 0) + ' نبضة/دقيقة\n' +
      'احتياطي النبض: ' + fmt(r.reserve, 0) + ' نبضة/دقيقة',
      note: 'النطاقات عامة وبتتأثر بالعمر والجنس والأدوية والكافيين والنوم — قياس واحد مش حكم، والتغير المفاجئ أو الأعراض تستاهل طبيب. ' + HEALTH_NOTE };
  } },
{ id: 'meal-plan-template', cat: 'health', name: 'قالب وجبات بسعرات يدوية',
  desc: 'قسّم سعراتك اليومية اللي تكتبها بنفسك على وجبات قالب جاهز، مع جرامات البروتين والكربوهيدرات والدهون لكل وجبة. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'meal plan template calories meals macros قالب وجبات سعرات تقسيم فطار غدا عشا سناك',
  fields: [F('calories', 'سعراتك اليومية المستهدفة', 'number', { value: 2200, step: 'any',
      hint: 'احسبها بأداة TDEE أو اكتب هدفك بنفسك' }),
    SEL('pattern', 'قالب الوجبات', [
      OPT('three', '3 وجبات رئيسية'),
      OPT('three-snack', '3 وجبات + سناك'),
      OPT('five-small', '5 وجبات صغيرة')], 'three-snack'),
    SEL('macroPreset', 'توزيع الماكروز', [
      OPT('balanced', 'متوازن 30/40/30'),
      OPT('high-protein', 'عالي البروتين 40/30/30'),
      OPT('low-carb', 'قليل الكربوهيدرات 30/20/50'),
      OPT('keto', 'كيتو 20/5/75')], 'balanced')],
  run: function (v) {
    var r = mealPlanTemplateCalc(v.calories, v.pattern, v.macroPreset);
    var lines = ['سعراتك: ' + fmt(r.calories, 0) + ' سعرة — ' + r.patternLabel +
      ' — ماكروز: ' + r.macroLabel, '------------------------'];
    r.meals.forEach(function (meal) {
      lines.push(meal.name + ' (' + fmt(meal.percent, 0) + '%): ' + fmt(meal.calories, 0) +
        ' سعرة — بروتين ' + fmt(meal.proteinGrams, 0) + ' جم، كربوهيدرات ' +
        fmt(meal.carbsGrams, 0) + ' جم، دهون ' + fmt(meal.fatGrams, 0) + ' جم');
    });
    lines.push('------------------------');
    lines.push('إجمالي اليوم: بروتين ' + fmt(r.proteinGrams, 0) + ' جم، كربوهيدرات ' +
      fmt(r.carbsGrams, 0) + ' جم، دهون ' + fmt(r.fatGrams, 0) + ' جم');
    return { text: lines.join('\n'),
      note: 'ده قالب أرقام بس، مش خطة أكل — اختيارات الأكل والحصص الفعلية حسب ذوقك وحالتك، وأخصائي تغذية يظبطها عليك. ' + HEALTH_NOTE };
  } },
{ id: 'vo2-max-cooper-test', cat: 'health', name: 'تقدير VO2 Max باختبار كوبر',
  desc: 'قدّر أقصى استهلاك أكسجين VO2 Max من المسافة اللي جريتها في 12 دقيقة بمعادلة كوبر التقريبية. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'vo2 max cooper test 12 minute run fitness اكسجين كوبر اختبار جري لياقة قلبية',
  fields: [F('distanceMeters', 'المسافة في 12 دقيقة بالمتر', 'number', { value: 2400, step: 'any',
      hint: 'اجري بأقصى مجهود ثابت تقدر تكمل بيه 12 دقيقة على تراك أو طريق مستوٍ' }),
    F('age', 'العمر بالسنين', 'number', { value: 35, min: 13, max: 100 }),
    SEL('sex', 'الجنس', [OPT('male', 'رجل'), OPT('female', 'ست')], 'male')],
  run: function (v) {
    var r = vo2MaxCooperCalc(v.distanceMeters, v.age, v.sex);
    return { text: 'جريت ' + fmt(r.distanceMeters, 0) + ' متر في 12 دقيقة (سرعة ' +
      fmt(r.speedKmh, 1) + ' كم/ساعة، بيس ' + fmt(r.paceMinPerKm, 1) + ' دقيقة/كم)\n' +
      '------------------------\n' +
      'VO2 Max التقديري: حوالي ' + fmt(r.vo2Max, 1) + ' مل/كجم/دقيقة — تصنيف عام تقريبي: ' + r.category,
      note: 'معادلة كوبر تقديرية وتصنيفاتها بتختلف بالعمر والجنس ومستوى التدريب — اختبار أقصى مجهود، فمتعملوش من غير إحماء ولو عندك مشاكل قلب راجع طبيب الأول. ' + HEALTH_NOTE };
  } },
{ id: 'backpack-load-check', cat: 'health', name: 'وزن الشنطة والحمل الآمن الإرشادي',
  desc: 'وزن شنطتك كنسبة من وزن جسمك ومقارنته بنطاقات إرشادية شائعة لشنط المدرسة واليومية والمشي الطويل. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'backpack load weight safe percent body شنطة وزن حمل امن مدرسة ظهر نسبة جسم',
  fields: [F('bodyWeight', 'وزن الجسم بالكيلو', 'number', { value: 40, step: 'any' }),
    F('bagWeight', 'وزن الشنطة بالكيلو', 'number', { value: 6, step: 'any' }),
    SEL('type', 'نوع الحمل', [
      OPT('school', 'شنطة مدرسة'),
      OPT('daily', 'شنطة يومية / لابتوب'),
      OPT('hiking', 'حقيبة مشي طويل / سفر')], 'school')],
  run: function (v) {
    var r = backpackLoadCalc(v.bodyWeight, v.bagWeight, v.type);
    return { text: r.typeLabel + ': شنطة ' + fmt(r.bagWeightKg, 1) + ' كيلو على جسم ' +
      fmt(r.bodyWeightKg, 1) + ' كيلو = ' + fmt(r.percentOfBodyWeight, 1) + '% من وزن الجسم\n' +
      'الحالة: ' + r.level + '\n' +
      '------------------------\n' +
      'النطاق المريح الإرشادي: لحد ' + fmt(r.idealPercent, 0) + '% (' + fmt(r.idealMaxKg, 1) + ' كيلو)\n' +
      'الحد الإرشادي الأقصى: ' + fmt(r.maxPercent, 0) + '% (' + fmt(r.guideMaxKg, 1) + ' كيلو)' +
      (r.excessKg > 0 ? '\nمحتاج تخفف حوالي ' + fmt(r.excessKg, 1) + ' كيلو عشان توصل للحد الإرشادي' : ''),
      note: 'النسب إرشادية شائعة وبتختلف بالقوة والمسافة وطريقة الحمل — شنطة بحزامين وحزام وسط وأتقل حاجة قريبة من الضهر بتفرق. ألم ضهر مستمر يستاهل طبيب. ' + HEALTH_NOTE };
  } },
{ id: 'eye-break-20-20-20', cat: 'health', name: 'استراحات عين ووضعية 20-20-20',
  desc: 'مؤقّت قاعدة 20-20-20: كل 20 دقيقة شغل بص 20 ثانية لحاجة على بعد 20 قدم (6 متر)، مع تذكير بالوضعية والحركة. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'eye break 20-20-20 posture screen timer استراحة عين وضعية جلوس شاشة مؤقت حركة',
  fields: [F('workMinutes', 'دقايق الشغل قبل الاستراحة', 'number', { value: 20, min: 1, max: 120 }),
    F('breakSeconds', 'ثواني استراحة العين', 'number', { value: 20, min: 5, max: 600 }),
    F('cycles', 'عدد الدورات', 'number', { value: 6, min: 1, max: 48 })],
  customRun: function (ctx, v) {
    var plan;
    try {
      plan = eyeBreakPlan(v.workMinutes, v.breakSeconds, v.cycles);
    } catch (e) {
      ctx.setResult({ text: '' });
      ctx.showError(e.message);
      return;
    }
    h4TimerCustomRun(ctx, '__aiboxEyeBreakTimer', plan, function (status) {
      return status + '\n' +
        'الخطة: ' + plan.cycles + ' دورات × ' + plan.workMinutes + ' دقيقة شغل و' +
        plan.breakSeconds + ' ثانية استراحة عين — إجمالي ' + hClock(plan.totalSeconds) + '\n' +
        'في الاستراحة: بص لحاجة بعيدة حوالي 6 متر، رمّش كويس، وقوم اتحرك ومدّ رقبتك وكتافك. ' + HEALTH_NOTE;
    }, 'المؤقّت جاهز — ظبط قعدتك واضغط «ابدأ».');
  } },
{ id: 'fasting-hours-calculator-manual', cat: 'health', name: 'حاسبة ساعات الصيام بمواقيت يدوية',
  desc: 'احسب مدة الصيام وفترة الإفطار من وقتي فجر ومغرب تكتبهما انت بنفسك من مصدرك المحلي — الأداة مش بتحسب مواقيت. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'fasting hours calculator manual fajr maghrib ساعات صيام فجر مغرب يدوي مدة افطار',
  fields: [F('fajrTime', 'وقت الفجر (من مصدرك المحلي)', 'time', {}),
    F('maghribTime', 'وقت المغرب (من مصدرك المحلي)', 'time', {}),
    F('days', 'عدد الأيام (اختياري — لإجمالي تقريبي بنفس المواقيت)', 'number', { value: 1, min: 1, max: 366 })],
  run: function (v) {
    var r = fastingHoursManualCalc(v);
    var lines = ['من مواقيتك اليدوية: فجر ' + r.fajrText + ' — مغرب ' + r.maghribText,
      'مدة الصيام: ' + fmt(Math.floor(r.fastingMinutes / 60), 0) + ' ساعة و' + fmt(r.fastingMinutes % 60, 0) + ' دقيقة',
      'فترة الإفطار لباقي اليوم: ' + fmt(Math.floor(r.eatingWindowMinutes / 60), 0) + ' ساعة و' + fmt(r.eatingWindowMinutes % 60, 0) + ' دقيقة'];
    if (r.days > 1) {
      lines.push('إجمالي ' + fmt(r.days, 0) + ' يوم بنفس المواقيت تقريبًا: ' + fmt(r.totalFastingHours, 1) + ' ساعة صيام (المواقيت الحقيقية بتتغير يوميًا).');
    }
    return { text: lines.join('\n'),
      note: 'المواقيت من إدخالك اليدوي — راجعها مع الجهة المحلية المختصة أو أهل العلم، والأداة مش بتدي حكمًا شرعيًا. لو عندك حالة صحية أو أدوية بمواعيد، قرار الصيام وترتيب الأدوية مع طبيبك. ' + HEALTH_NOTE };
  } },
{ id: 'medication-schedule-template', cat: 'health', name: 'قالب جدول مواعيد الأدوية',
  desc: 'رتّب أدويتك وجرعاتك ومواعيدها زي ما هي مكتوبة في روشتتك بالظبط في جدول يومي قابل للنسخ والتحميل — الأداة مش بتقترح دواء ولا جرعة. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'medication schedule template doses reminder جدول ادوية مواعيد جرعات روشتة تنظيم',
  fields: [F('medications', 'أدويتك من الروشتة — كل سطر: الاسم | الجرعة كما كتبها الطبيب | المواعيد | عدد الأقراص اللي معاك (اختياري)', 'textarea',
      { wide: true, rows: 6, placeholder: 'صيغة السطر:\nاسم الدواء | الجرعة كما كتبها الطبيب | 08:00، 20:00 | 30' })],
  run: function (v) {
    var r = medicationScheduleTemplateCalc(v);
    var lines = ['جدول أدويتك اليومي — ' + fmt(r.totalDosesPerDay, 0) + ' جرعة في اليوم، من ' +
      r.earliest + ' لـ' + r.latest + ' (من إدخالك من الروشتة)', '------------------------'];
    r.schedule.forEach(function (s) {
      lines.push(s.time + ' — ' + s.name + ' — ' + s.doseText);
    });
    var supply = r.medications.filter(function (m) { return m.daysSupply != null; });
    if (supply.length) {
      lines.push('------------------------');
      supply.forEach(function (m) {
        lines.push(m.name + ': اللي معاك (' + fmt(m.pills, 0) + ' قرص) يكفي حوالي ' + fmt(m.daysSupply, 0) + ' يوم بالمعدل ده.');
      });
    }
    return { text: lines.join('\n'), filename: 'medication-schedule.txt', mime: 'text/plain',
      note: 'اتبع تعليمات طبيبك والصيدلي حرفيًا في الدواء والجرعة والمواعيد وعلاقتها بالأكل — الجدول ده بينظّم اللي كتبته بس ومش بيغيّر أي حاجة في علاجك، وأي تعارض أو نسيان جرعة اسأل طبيبك أو الصيدلي. ' + HEALTH_NOTE };
  } },
{ id: 'blood-pressure-log-analyzer', cat: 'health', name: 'تحليل سجل قراءات الضغط (متوسطات فقط)',
  desc: 'متوسطات وصفية لقراءات ضغطك اللي تكتبها: متوسط الانقباضي والانبساطي والنبض وأقل وأعلى قراءة — من غير أي تصنيف أو تشخيص. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'blood pressure log analyzer average systolic diastolic سجل ضغط قراءات متوسط انقباضي انبساطي نبض',
  fields: [F('readings', 'قراءاتك — كل سطر: الانقباضي، الانبساطي، النبض (اختياري) — أو ابدأ بالتاريخ', 'textarea',
      { wide: true, rows: 8, placeholder: 'صيغة السطر:\n2026-01-01، 120، 80، 70\nأو من غير تاريخ ونبض:\n120، 80' })],
  run: function (v) {
    var r = bloodPressureLogCalc(v);
    var lines = ['سجل ضغطك: ' + fmt(r.count, 0) + ' قراءة من إدخالك',
      'متوسط الانقباضي: ' + fmt(r.systolic.average, 1) + ' (أقل ' + fmt(r.systolic.min, 0) + ' — أعلى ' + fmt(r.systolic.max, 0) + ')',
      'متوسط الانبساطي: ' + fmt(r.diastolic.average, 1) + ' (أقل ' + fmt(r.diastolic.min, 0) + ' — أعلى ' + fmt(r.diastolic.max, 0) + ')'];
    if (r.pulse) lines.push('متوسط النبض: ' + fmt(r.pulse.average, 1) + ' (أقل ' + fmt(r.pulse.min, 0) + ' — أعلى ' + fmt(r.pulse.max, 0) + ')');
    if (r.systolicHalves) {
      lines.push('------------------------');
      lines.push('النصف الأول من قراءاتك: متوسط ' + fmt(r.systolicHalves.firstAverage, 1) + '/' + fmt(r.diastolicHalves.firstAverage, 1) +
        ' — النصف التاني: ' + fmt(r.systolicHalves.secondAverage, 1) + '/' + fmt(r.diastolicHalves.secondAverage, 1) +
        ' (فرق وصفي بس: انقباضي ' + fmt(r.systolicHalves.difference, 1) + '، انبساطي ' + fmt(r.diastolicHalves.difference, 1) + ')');
    }
    return { text: lines.join('\n'),
      note: H5_LOG_NOTE + ' قيس بالطريقة اللي قالك عليها طبيبك وسجّل الظروف، وشارك السجل معاه. ' + HEALTH_NOTE };
  } },
{ id: 'blood-sugar-log-analyzer', cat: 'health', name: 'تحليل سجل قراءات السكر (متوسطات فقط)',
  desc: 'متوسطات وصفية لقراءات سكرك اللي تكتبها، إجمالًا وحسب وصفك انت لكل قراءة — من غير أي تصنيف أو تشخيص. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'blood sugar glucose log analyzer average سجل سكر قراءات متوسط جلوكوز صايم بعد الاكل',
  fields: [SEL('unit', 'وحدة قراءات جهازك', [
      OPT('mgdl', 'mg/dL'), OPT('mmol', 'mmol/L')], 'mgdl'),
    F('readings', 'قراءاتك — كل سطر: القراءة، وصف من عندك (اختياري) — أو ابدأ بالتاريخ', 'textarea',
      { wide: true, rows: 8, placeholder: 'صيغة السطر:\n2026-01-01، 110، صايم\nأو من غير تاريخ:\n140، بعد الأكل بساعتين' })],
  run: function (v) {
    var r = bloodSugarLogCalc(v);
    var lines = ['سجل سكرك: ' + fmt(r.count, 0) + ' قراءة من إدخالك بوحدة ' + (r.unit === 'mmol' ? 'mmol/L' : 'mg/dL'),
      'المتوسط العام: ' + fmt(r.overall.average, 1) + ' mg/dL (' + fmt(r.overall.average / 18.018, 1) + ' mmol/L)' +
      ' — أقل ' + fmt(r.overall.min, 0) + ' وأعلى ' + fmt(r.overall.max, 0) + ' mg/dL',
      '------------------------', 'حسب وصفك انت لكل قراءة:'];
    r.contexts.forEach(function (c) {
      lines.push('• ' + c.context + ': ' + fmt(c.count, 0) + ' قراءة — متوسط ' + fmt(c.averageMgdl, 1) +
        ' mg/dL (أقل ' + fmt(c.minMgdl, 0) + ' — أعلى ' + fmt(c.maxMgdl, 0) + ')');
    });
    if (r.halves) {
      lines.push('------------------------');
      lines.push('النصف الأول متوسطه ' + fmt(r.halves.firstAverage, 1) + ' والنصف التاني ' +
        fmt(r.halves.secondAverage, 1) + ' mg/dL (فرق وصفي بس: ' + fmt(r.halves.difference, 1) + ').');
    }
    return { text: lines.join('\n'),
      note: H5_LOG_NOTE + ' الأهداف المناسبة ليك بيحددها طبيبك حسب حالتك وعلاجك، وشارك السجل معاه. ' + HEALTH_NOTE };
  } },
{ id: 'weight-trend-analyzer', cat: 'health', name: 'تحليل اتجاه الوزن',
  desc: 'اتجاه وزنك من قراءات مؤرخة تكتبها: التغير الكلي ومعدل الأسبوع بخط اتجاه حسابي وتوقع حسابي لأربع أسابيع. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'weight trend analyzer log slope weekly change اتجاه وزن سجل تغير معدل اسبوعي ميزان',
  fields: [F('entries', 'قراءات وزنك — كل سطر: التاريخ YYYY-MM-DD، الوزن بالكيلو', 'textarea',
      { wide: true, rows: 8, placeholder: 'صيغة السطر:\n2026-01-01، 85\n2026-01-08، 84.5' })],
  run: function (v) {
    var r = weightTrendCalc(v);
    var direction = r.changeKg < 0 ? 'نقص' : r.changeKg > 0 ? 'زيادة' : 'ثبات';
    var lines = ['سجل وزنك: ' + fmt(r.count, 0) + ' قراءة من ' + r.firstIso + ' لـ' + r.lastIso +
      ' (' + fmt(r.spanDays, 0) + ' يوم)',
      'من ' + fmt(r.firstWeight, 1) + ' لـ' + fmt(r.lastWeight, 1) + ' كيلو — ' + direction + ' ' +
      fmt(Math.abs(r.changeKg), 1) + ' كيلو (' + fmt(r.changePercent, 1) + '%)',
      'المتوسط: ' + fmt(r.averageWeight, 1) + ' كيلو — أقل ' + fmt(r.minWeight, 1) + ' وأعلى ' + fmt(r.maxWeight, 1),
      'معدل الاتجاه الحسابي: ' + fmt(r.trendKgPerWeek, 2) + ' كيلو/أسبوع',
      'لو كمل نفس المعدل حسابيًا 4 أسابيع: حوالي ' + fmt(r.projectedIn4Weeks, 1) + ' كيلو'];
    return { text: lines.join('\n'),
      note: 'تذبذب الوزن اليومي طبيعي (مية وأكل وملح) — قارن متوسطات أسابيع مش أيام، والتوقع الحسابي مش وعد ولا خطة. أي تغير سريع غير مقصود يستاهل طبيب. ' + HEALTH_NOTE };
  } },
{ id: 'menstrual-cycle-estimator', cat: 'health', name: 'تقدير مواعيد الدورة الشهرية',
  desc: 'مواعيد دورات جاية بتقدير حسابي من تاريخ آخر دورة وطول دورتك المعتاد اللي تدخليهما بنفسك. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'menstrual cycle estimator period tracker dates دورة شهرية تقدير مواعيد حيض تقويم',
  fields: [F('lastPeriodDate', 'أول يوم في آخر دورة', 'date', {}),
    F('cycleLength', 'طول دورتك المعتاد بالأيام (من أول يوم لأول يوم اللي بعده)', 'number', { value: 28, min: 21, max: 45 }),
    F('periodLength', 'عدد أيام الدورة نفسها', 'number', { value: 5, min: 2, max: 10 }),
    F('cyclesToShow', 'عدد الدورات الجاية', 'number', { value: 3, min: 1, max: 6 })],
  run: function (v) {
    var r = menstrualCycleEstimatorCalc(v);
    var lines = ['آخر دورة بدأت ' + r.lastPeriodIso + ' — طول دورتك المدخل ' + fmt(r.cycleLength, 0) +
      ' يوم ومدتها ' + fmt(r.periodLength, 0) + ' أيام',
      'المواعيد التقديرية الجاية (حساب تقريبي):', '------------------------'];
    r.upcoming.forEach(function (c) {
      lines.push('الدورة الجاية رقم ' + fmt(c.cycle, 0) + ': من ' + c.startIso + ' لـ' + c.endIso + ' تقريبًا');
    });
    return { text: lines.join('\n'),
      note: 'الدورة الحقيقية بتتأثر بالتوتر والنوم والوزن والأدوية وبتختلف من شهر لشهر، فالمواعيد دي تقريبية ومش وسيلة منع حمل ولا تحديد خصوبة. عدم انتظام أو ألم شديد أو نزيف غير معتاد يستاهل طبيبة. ' + HEALTH_NOTE };
  } },
{ id: 'child-height-predictor', cat: 'health', name: 'تقدير طول الطفل المتوقع',
  desc: 'تقدير حسابي تقريبي لطول الطفل البالغ من طولي الأب والأم بمعادلة منتصف الوالدين، مع نطاق واسع. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'child height predictor mid parental adult height طول طفل متوقع والدين نمو قامة',
  fields: [SEL('childSex', 'جنس الطفل', [OPT('male', 'ولد'), OPT('female', 'بنت')], 'male'),
    F('fatherHeightCm', 'طول الأب بالسم', 'number', { step: 'any' }),
    F('motherHeightCm', 'طول الأم بالسم', 'number', { step: 'any' })],
  run: function (v) {
    var r = childHeightPredictorCalc(v);
    return { text: 'طول الأب ' + fmt(r.fatherHeightCm, 0) + ' سم والأم ' + fmt(r.motherHeightCm, 0) + ' سم\n' +
      'الطول البالغ المتوقع لل' + (r.childSex === 'male' ? 'ولد' : 'بنت') + ' بمعادلة منتصف الوالدين: حوالي ' +
      fmt(r.predictedCm, 1) + ' سم\n' +
      'النطاق التقريبي الواسع: من ' + fmt(r.rangeLowCm, 1) + ' لـ' + fmt(r.rangeHighCm, 1) + ' سم',
      note: 'ده تقدير وراثي حسابي خشن — التغذية والصحة والنوم والنشاط بيفرقوا، وأطفال كتير بيطلعوا بره النطاق عادي. متابعة النمو الحقيقية بمنحنيات النمو عند طبيب الأطفال. ' + HEALTH_NOTE };
  } },
{ id: 'calorie-deficit-planner', cat: 'health', name: 'مخطط عجز السعرات اليدوي',
  desc: 'خطط عجز سعرات من سعرات حفاظ تكتبها انت بنفسك، مع معدل نزول حسابي تقريبي ووزن نهاية متوقع. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'calorie deficit planner manual maintenance target عجز سعرات حفاظ هدف نزول وزن تخطيط',
  fields: [F('maintenanceCalories', 'سعرات الحفاظ اليومية (من إدخالك — احسبها بأداة TDEE لو حابب)', 'number', { step: 'any' }),
    SEL('mode', 'هتدخل إيه؟', [
      OPT('deficit', 'مقدار العجز اليومي'), OPT('target', 'سعرات الهدف اليومية')], 'deficit'),
    F('deficitPerDay', 'مقدار العجز اليومي بالسعرات (لو اخترت العجز)', 'number', { step: 'any', value: 500 }),
    F('targetCalories', 'سعرات الهدف اليومية (لو اخترت الهدف)', 'number', { step: 'any', value: 1800 }),
    F('weeks', 'عدد أسابيع الخطة', 'number', { value: 8, min: 1, max: 52 }),
    F('currentWeightKg', 'وزنك الحالي بالكيلو (اختياري)', 'number', { step: 'any' })],
  run: function (v) {
    var r = calorieDeficitPlannerCalc(v);
    var lines = ['سعرات الحفاظ من إدخالك: ' + fmt(r.maintenanceCalories, 0) + ' سعرة',
      'سعرات الهدف: ' + fmt(r.targetCalories, 0) + ' سعرة — عجز ' + fmt(r.deficitPerDay, 0) +
      ' سعرة/يوم (' + fmt(r.deficitPercent, 1) + '% من الحفاظ)',
      'معدل النزول الحسابي التقريبي: حوالي ' + fmt(r.estimatedWeeklyKg, 2) + ' كيلو/أسبوع',
      'على ' + fmt(r.weeks, 0) + ' أسبوع: حوالي ' + fmt(r.estimatedTotalKg, 1) + ' كيلو' +
      (r.estimatedEndWeightKg != null
        ? ' — من ' + fmt(r.currentWeightKg, 1) + ' لحوالي ' + fmt(r.estimatedEndWeightKg, 1) + ' كيلو حسابيًا' : '')];
    if (r.lowTargetWarning) {
      lines.push('⚠ سعرات الهدف أقل من 1,200 — ده مستوى منخفض جدًا لمعظم البالغين، متبدأوش من غير إشراف طبي.');
    }
    return { text: lines.join('\n'),
      note: 'الحساب على تقريب 7,700 سعرة لكل كيلو، والجسم بيتأقلم فالنزول الحقيقي بيبطأ مع الوقت وسعرات الحفاظ نفسها بتتغير. الحمل والرضاعة والسكري وأدوية السكر والضغط محتاجين خطة مع طبيب. ' + HEALTH_NOTE };
  } },
{ id: 'weekly-workout-volume-calculator', cat: 'health', name: 'حاسبة حجم التمرين الأسبوعي',
  desc: 'اجمع مجموعات وتكرارات وحجم أوزان تمرينك الأسبوعي من تمارين تكتبها انت، إجمالًا وحسب العضلة. حساب تقريبي إرشادي، مش نصيحة طبية.',
  keywords: 'weekly workout volume calculator sets reps tonnage حجم تمرين اسبوعي مجموعات تكرارات اوزان عضلات',
  fields: [F('exercises', 'تمارين أسبوعك — كل سطر: التمرين، المجموعات، التكرارات، الوزن بالكيلو (اختياري)، العضلة (اختياري)', 'textarea',
      { wide: true, rows: 8, placeholder: 'صيغة السطر:\nبنش برس، 12، 8، 60، صدر\nعقلة، 9، 6، -، ضهر' })],
  run: function (v) {
    var r = weeklyWorkoutVolumeCalc(v);
    var lines = ['حجم تمرينك الأسبوعي من إدخالك:', '------------------------'];
    r.exercises.forEach(function (e) {
      lines.push('• ' + e.name + ' (' + e.muscle + '): ' + fmt(e.sets, 0) + ' مجموعة × ' +
        fmt(e.repsPerSet, 0) + ' تكرار = ' + fmt(e.totalReps, 0) + ' تكرار' +
        (e.volumeKg != null ? ' — حجم ' + fmt(e.volumeKg, 0) + ' كيلو' : ' — من غير وزن مدخل'));
    });
    lines.push('------------------------');
    r.muscles.forEach(function (m) {
      lines.push(m.muscle + ': ' + fmt(m.sets, 0) + ' مجموعة — ' + fmt(m.reps, 0) + ' تكرار' +
        (m.hasWeight ? ' — حجم ' + fmt(m.volumeKg, 0) + ' كيلو' : ''));
    });
    lines.push('------------------------');
    lines.push('الإجمالي: ' + fmt(r.totalSets, 0) + ' مجموعة — ' + fmt(r.totalReps, 0) + ' تكرار' +
      (r.totalVolumeKg != null ? ' — حجم أوزان ' + fmt(r.totalVolumeKg, 0) + ' كيلو' : '') +
      (r.unweightedCount ? ' (' + fmt(r.unweightedCount, 0) + ' تمرين من غير وزن مش داخل في حجم الأوزان)' : ''));
    return { text: lines.join('\n'),
      note: 'الأرقام وصفية لحجم شغلك بس — الحجم المناسب بيختلف بمستواك واستشفائك وتكنيكك، والزيادة المفاجئة أو الألم علامة تخفف وتراجع مختص. ' + HEALTH_NOTE };
  } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'health', TOOLS: TOOLS, logic: {
    tdeeCalc, idealWeightCalc, dailyWaterCalc, sleepScheduleCalc, targetHeartRateCalc, bodyFatEstimate, stepsCalorieEstimate, workoutIntervalPlan
, sleepCycleCalc, foodCaloriesCalc, breathingPlan, caffeineCalc, stepsDistanceConvert, proteinIntakeCalc, macroSplitCalc, oneRepMaxCalc, runningPaceCalc
, hiitPlan, dailyFiberCalc, addedSugarCalc, habitStreakCalc, restingHeartRateCalc, mealPlanTemplateCalc, vo2MaxCooperCalc, backpackLoadCalc, eyeBreakPlan
, fastingHoursManualCalc, medicationScheduleTemplateCalc, bloodPressureLogCalc, bloodSugarLogCalc, weightTrendCalc, menstrualCycleEstimatorCalc, childHeightPredictorCalc, calorieDeficitPlannerCalc, weeklyWorkoutVolumeCalc
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
