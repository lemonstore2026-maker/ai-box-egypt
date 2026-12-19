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
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'health', TOOLS: TOOLS, logic: {
    tdeeCalc, idealWeightCalc, dailyWaterCalc, sleepScheduleCalc, targetHeartRateCalc, bodyFatEstimate, stepsCalorieEstimate, workoutIntervalPlan
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
