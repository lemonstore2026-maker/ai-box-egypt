/* AI BOX tools — category module: edu. Lazy-loaded by tools.js core on first use.
   Classic script; registers into AIBOX_TOOL_MODULES. No network, no AI, no signup.
   User input is only ever written with textContent — never innerHTML. */
(function (root, factory) {
  var api = factory(root && root.AIBOX_HELPERS);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.AIBOX_TOOL_MODULES = root.AIBOX_TOOL_MODULES || {};
    root.AIBOX_TOOL_MODULES['edu'] = api;
  }
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var err = H.err, needText = H.needText, num = H.num, fmt = H.fmt, graphemes = H.graphemes;
  var F = H.F, SEL = H.SEL, OPT = H.OPT;
  var slugify = H.slugify, htmlEntitiesEncode = H.htmlEntitiesEncode, htmlEntitiesDecode = H.htmlEntitiesDecode;
  var parseCsv = H.parseCsv, csvCell = H.csvCell, jsonParseFriendly = H.jsonParseFriendly;
  var secureRandomInt = H.secureRandomInt, capText = H.capText;

    /* ================= edu: shared pure helpers ================= */
  var EDU_WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var EDU_WEEK_SAT_FIRST = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

  function eduNum(value, what) {
    if (value == null || String(value).trim() === '') err('اكتب رقم في خانة «' + what + '».');
    var s = String(value).trim()
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/٫/g, '.').replace(/%$/, '').trim();
    var n = Number(s);
    if (!isFinite(n)) err('خانة «' + what + '» لازم تكون رقمًا صحيحًا — راجع اللي كتبته.');
    return n;
  }
  function eduRange(value, what, min, max) {
    var n = eduNum(value, what);
    if (n < min || n > max) err('خانة «' + what + '» لازم تكون بين ' + fmt(min, 2) + ' و' + fmt(max, 2) + '.');
    return n;
  }
  function eduInt(value, what, min, max) {
    var n = eduNum(value, what);
    if (Math.floor(n) !== n) err('خانة «' + what + '» لازم تكون عددًا صحيحًا من غير كسور.');
    if (n < min || n > max) err('خانة «' + what + '» لازم تكون بين ' + fmt(min, 0) + ' و' + fmt(max, 0) + '.');
    return n;
  }
  function eduLines(text, what, maxLines) {
    var s = capText(text, what, 60000);
    var lines = s.split(/\r?\n/).map(function (l) { return l.trim(); })
      .filter(function (l) { return l !== ''; });
    if (!lines.length) err('اكتب ' + what + ' الأول — كل عنصر في سطر.');
    if (lines.length > (maxLines || 100)) {
      err('عدد الأسطر كبير زيادة — الحد الأقصى ' + fmt(maxLines || 100, 0) + ' سطر للأداة دي.');
    }
    return lines;
  }
  function eduSplit(line) {
    return line.split(/[،,|؛;\t]/).map(function (p) { return p.trim(); });
  }
  function eduName(value, what, lineNo) {
    var s = String(value == null ? '' : value).trim();
    if (!s) err('السطر ' + lineNo + ': اكتب ' + what + '.');
    if (s.length > 100) err('السطر ' + lineNo + ': ' + what + ' طويل زيادة — الحد الأقصى 100 حرف.');
    return s;
  }
  function eduShuffle(arr) {
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i--) {
      var j = secureRandomInt(i + 1), tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }
  function eduPad2(n) { return (n < 10 ? '0' : '') + n; }
  function eduClock(totalSeconds) {
    var s = Math.max(0, Math.round(totalSeconds));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h > 0 ? h + ':' + eduPad2(m) : eduPad2(m)) + ':' + eduPad2(sec);
  }
  function eduParseDate(iso, what) {
    var s = needText(iso, what).trim();
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) err('اكتب ' + what + ' بصيغة صحيحة من خانة التاريخ.');
    var y = +m[1], mo = +m[2], d = +m[3];
    var date = new Date(y, mo - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) {
      err(what + ' غير صالح — راجع اليوم والشهر.');
    }
    return date;
  }
  function eduIsoDate(date) {
    return date.getFullYear() + '-' + eduPad2(date.getMonth() + 1) + '-' + eduPad2(date.getDate());
  }
  function eduDateText(date) {
    return EDU_WEEKDAYS[date.getDay()] + ' ' + date.getDate() + '/' + (date.getMonth() + 1) + '/' + date.getFullYear();
  }
  function eduAddDays(date, days) {
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }
  /* Common 4.0 banding used by several tools. Institutions differ —
     every result that uses it says so in its note. */
  var EDU_BANDS = [
    { min: 90, letter: 'A', arabic: 'امتياز', points: 4, range: '90% – 100%' },
    { min: 80, letter: 'B', arabic: 'جيد جدًا', points: 3, range: '80% – أقل من 90%' },
    { min: 70, letter: 'C', arabic: 'جيد', points: 2, range: '70% – أقل من 80%' },
    { min: 60, letter: 'D', arabic: 'مقبول', points: 1, range: '60% – أقل من 70%' },
    { min: 0, letter: 'F', arabic: 'راسب', points: 0, range: 'أقل من 60%' }
  ];
  function eduGradeBand(percent) {
    var p = eduRange(percent, 'النسبة المئوية', 0, 100);
    for (var i = 0; i < EDU_BANDS.length; i++) {
      if (p >= EDU_BANDS[i].min) return EDU_BANDS[i];
    }
    return EDU_BANDS[EDU_BANDS.length - 1];
  }
  var EDU_BAND_NOTE = 'التقديرات هنا على نظام شائع (امتياز من 90%، جيد جدًا من 80%، جيد من 70%، مقبول من 60%) — ' +
    'جامعتك أو مدرستك ممكن تستخدم حدود مختلفة، فاعتمد لائحتها الرسمية.';

  /* ---- 1. grade percentage ---- */
  function gradePercentage(text) {
    var lines = eduLines(text, 'درجات المواد', 60);
    var subjects = lines.map(function (line, idx) {
      var parts = eduSplit(line);
      if (parts.length !== 3) {
        err('السطر ' + (idx + 1) + ': اكتبه بالشكل ده — اسم المادة، الدرجة، الدرجة الكاملة. مثال: رياضيات، 45، 50');
      }
      var name = eduName(parts[0], 'اسم المادة', idx + 1);
      var score = eduNum(parts[1], 'درجة «' + name + '»');
      var max = eduNum(parts[2], 'الدرجة الكاملة لـ«' + name + '»');
      if (max <= 0 || max > 100000) err('السطر ' + (idx + 1) + ': الدرجة الكاملة لـ«' + name + '» لازم تكون أكبر من صفر.');
      if (score < 0) err('السطر ' + (idx + 1) + ': درجة «' + name + '» مينفعش تكون بالسالب.');
      if (score > max) err('السطر ' + (idx + 1) + ': درجة «' + name + '» (' + fmt(score) + ') أكبر من الدرجة الكاملة (' + fmt(max) + ') — راجع الأرقام.');
      var percent = score / max * 100;
      return { name: name, score: score, max: max, percent: percent, band: eduGradeBand(percent) };
    });
    var totalScore = 0, totalMax = 0;
    subjects.forEach(function (s) { totalScore += s.score; totalMax += s.max; });
    var percent = totalScore / totalMax * 100;
    var sorted = subjects.slice().sort(function (a, b) { return b.percent - a.percent; });
    return {
      subjects: subjects, totalScore: totalScore, totalMax: totalMax,
      percent: percent, band: eduGradeBand(percent),
      passed: subjects.filter(function (s) { return s.percent >= 50; }).length,
      best: sorted[0], worst: sorted[sorted.length - 1]
    };
  }

  /* ---- 2. GPA calculator (4.0) ---- */
  function gpaCalculator(text, prevGpa, prevCredits) {
    var lines = eduLines(text, 'المواد والساعات والنقاط', 60);
    var subjects = lines.map(function (line, idx) {
      var parts = eduSplit(line);
      if (parts.length !== 3) {
        err('السطر ' + (idx + 1) + ': اكتبه بالشكل ده — اسم المادة، الساعات المعتمدة، النقاط من 4. مثال: فيزياء، 3، 3.7');
      }
      var name = eduName(parts[0], 'اسم المادة', idx + 1);
      var credits = eduNum(parts[1], 'ساعات «' + name + '»');
      if (credits <= 0 || credits > 30) err('السطر ' + (idx + 1) + ': ساعات «' + name + '» لازم تكون أكبر من صفر وبحد أقصى 30.');
      var rawPoints = String(parts[2]).trim().toUpperCase();
      var points;
      if (/^[ABCDF]$/.test(rawPoints)) {
        points = EDU_BANDS.filter(function (b) { return b.letter === rawPoints; })[0].points;
      } else {
        points = eduNum(parts[2], 'نقاط «' + name + '»');
        if (points < 0 || points > 4) err('السطر ' + (idx + 1) + ': نقاط «' + name + '» لازم تكون بين 0 و4 (أو حرف من A لـF).');
      }
      return { name: name, credits: credits, points: points, weighted: credits * points };
    });
    var totalCredits = 0, totalWeighted = 0;
    subjects.forEach(function (s) { totalCredits += s.credits; totalWeighted += s.weighted; });
    var termGpa = totalWeighted / totalCredits;
    var hasPrevGpa = !(prevGpa == null || String(prevGpa).trim() === '');
    var hasPrevCredits = !(prevCredits == null || String(prevCredits).trim() === '');
    if (hasPrevGpa !== hasPrevCredits) {
      err('للمعدل التراكمي اكتب المعدل السابق وساعاته السابقة مع بعض — أو سيب الخانتين فاضيين لحساب الفصل بس.');
    }
    var cumulative = null;
    if (hasPrevGpa) {
      var pg = eduRange(prevGpa, 'المعدل التراكمي السابق', 0, 4);
      var pc = eduNum(prevCredits, 'الساعات السابقة');
      if (pc <= 0 || pc > 1000) err('الساعات السابقة لازم تكون أكبر من صفر وبحد أقصى 1,000.');
      cumulative = {
        prevGpa: pg, prevCredits: pc,
        totalCredits: pc + totalCredits,
        gpa: (pg * pc + totalWeighted) / (pc + totalCredits)
      };
    }
    return { subjects: subjects, totalCredits: totalCredits, totalWeighted: totalWeighted, termGpa: termGpa, cumulative: cumulative };
  }

  /* ---- 3. weekly study schedule (proportional template) ---- */
  function studySchedule(text, hoursPerDay, daysPerWeek, startDay) {
    var lines = eduLines(text, 'المواد وأوزانها', 20);
    var subjects = lines.map(function (line, idx) {
      var parts = eduSplit(line);
      if (parts.length > 2) err('السطر ' + (idx + 1) + ': اكتبه بالشكل ده — اسم المادة، الوزن من 1 لـ5. مثال: رياضيات، 5');
      var name = eduName(parts[0], 'اسم المادة', idx + 1);
      var weight = parts.length === 2 ? eduInt(parts[1], 'وزن «' + name + '»', 1, 5) : 3;
      return { name: name, weight: weight, weeklyMinutes: 0 };
    });
    var names = {};
    subjects.forEach(function (s) {
      if (names[s.name]) err('المادة «' + s.name + '» مكررة — اكتب كل مادة مرة واحدة وزوّد وزنها لو مهمة.');
      names[s.name] = 1;
    });
    var hours = eduRange(hoursPerDay, 'ساعات المذاكرة في اليوم', 0.5, 12);
    var dailyMinutes = Math.round(hours * 60 / 15) * 15;
    var daysCount = eduInt(daysPerWeek, 'أيام المذاكرة في الأسبوع', 1, 7);
    var start = (startDay == null || String(startDay).trim() === '') ? 0 : eduInt(startDay, 'يوم البداية', 0, 6);
    var totalMinutes = dailyMinutes * daysCount;
    var totalUnits = totalMinutes / 15;
    if (totalUnits < subjects.length) {
      err('الوقت المتاح (' + fmt(totalMinutes, 0) + ' دقيقة أسبوعيًا) مش مكفي حتى ربع ساعة لكل مادة — زوّد الساعات أو الأيام، أو قلّل المواد.');
    }
    /* weekly allocation: 15-minute minimum each, rest by weight (largest remainder) */
    var weightSum = subjects.reduce(function (a, s) { return a + s.weight; }, 0);
    var remainingUnits = totalUnits - subjects.length;
    var shares = subjects.map(function (s, i) {
      var exact = remainingUnits * s.weight / weightSum;
      return { i: i, base: Math.floor(exact), frac: exact - Math.floor(exact) };
    });
    var assigned = shares.reduce(function (a, s) { return a + s.base; }, 0);
    shares.slice().sort(function (a, b) { return b.frac - a.frac || a.i - b.i; })
      .slice(0, remainingUnits - assigned)
      .forEach(function (s) { shares[s.i].base += 1; });
    subjects.forEach(function (s, i) { s.weeklyMinutes = (1 + shares[i].base) * 15; });

    /* spread 30-minute blocks over days, preferring emptier days and
       avoiding the same subject twice in a day when possible */
    var days = [];
    for (var d = 0; d < daysCount; d++) {
      days.push({ dayName: EDU_WEEK_SAT_FIRST[(start + d) % 7], capacity: dailyMinutes, totalMinutes: 0, entries: [] });
    }
    function place(subject, minutes) {
      var best = null, bestScore = -Infinity;
      days.forEach(function (day) {
        if (day.capacity - day.totalMinutes < minutes) return;
        var already = day.entries.some(function (e) { return e.name === subject.name; });
        var score = (day.capacity - day.totalMinutes) - (already ? 45 : 0);
        if (score > bestScore) { bestScore = score; best = day; }
      });
      if (!best) return false;
      var entry = best.entries.filter(function (e) { return e.name === subject.name; })[0];
      if (entry) entry.minutes += minutes;
      else best.entries.push({ name: subject.name, minutes: minutes });
      best.totalMinutes += minutes;
      return true;
    }
    subjects.slice().sort(function (a, b) { return b.weight - a.weight; }).forEach(function (s) {
      var left = s.weeklyMinutes;
      while (left > 0) {
        var block = Math.min(30, left);
        if (!place(s, block)) {
          /* split the block into quarters of an hour, which always fit */
          var q = block;
          while (q > 0) { if (!place(s, 15)) err('تعذّر توزيع الجدول — جرّب ساعات أو أيام مختلفة.'); q -= 15; }
        }
        left -= block;
      }
    });
    days.forEach(function (day) {
      day.entries.sort(function (a, b) { return b.minutes - a.minutes; });
    });
    return {
      subjects: subjects, days: days, totalMinutes: totalMinutes,
      dailyMinutes: dailyMinutes, daysPerWeek: daysCount, hoursPerDay: dailyMinutes / 60
    };
  }
  function eduMinutesText(minutes) {
    var h = Math.floor(minutes / 60), m = minutes % 60;
    if (h && m) return h + ' ساعة و' + m + ' دقيقة';
    if (h) return h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h + ' ساعات';
    return m + ' دقيقة';
  }

  /* ---- 4. pomodoro: pure plan + interactive timer ---- */
  function pomodoroPlan(focusMinutes, breakMinutes, sessions) {
    var focus = eduInt(focusMinutes, 'دقائق التركيز', 1, 180);
    var rest = eduInt(breakMinutes, 'دقائق الراحة', 1, 60);
    var count = eduInt(sessions, 'عدد الجلسات', 1, 24);
    var phases = [];
    for (var i = 1; i <= count; i++) {
      phases.push({ type: 'focus', session: i, minutes: focus });
      if (i < count) phases.push({ type: 'break', session: i, minutes: rest });
    }
    return {
      focusMinutes: focus, breakMinutes: rest, sessions: count, phases: phases,
      focusTotal: focus * count, breakTotal: rest * (count - 1),
      totalMinutes: focus * count + rest * (count - 1)
    };
  }
  var pomodoroState = null;
  function pomodoroCustomRun(ctx, v) {
    var plan = pomodoroPlan(v.focus, v.rest, v.sessions);
    var signature = plan.focusMinutes + '/' + plan.breakMinutes + '/' + plan.sessions;
    if (!pomodoroState) {
      pomodoroState = { plan: plan, signature: signature, phaseIndex: 0, completed: 0,
        running: false, started: false, remaining: plan.phases[0].minutes * 60, endAt: 0, timer: null, ui: null, cleanupFor: null, done: false };
    }
    var st = pomodoroState;
    var atStart = st.phaseIndex === 0 && st.completed === 0 && !st.running && !st.done &&
      st.remaining === st.plan.phases[0].minutes * 60;
    if (signature !== st.signature && atStart) {
      st.plan = plan; st.signature = signature; st.remaining = plan.phases[0].minutes * 60;
    }
    if (st.cleanupFor !== ctx.previewEl) {
      st.cleanupFor = ctx.previewEl;
      ctx.onCleanup(function () {
        if (st.timer) { clearInterval(st.timer); st.timer = null; }
        if (st.running) st.remaining = Math.max(0, Math.round((st.endAt - Date.now()) / 1000));
        st.running = false;
      });
    }
    function phase() { return st.plan.phases[st.phaseIndex]; }
    function summary() {
      var lines = ['خطة البومودورو: ' + st.plan.sessions + ' جلسة تركيز × ' + st.plan.focusMinutes +
        ' دقيقة، وبينهم راحة ' + st.plan.breakMinutes + ' دقيقة.',
        'إجمالي التركيز: ' + eduMinutesText(st.plan.focusTotal) +
        ' · إجمالي الوقت: ' + eduMinutesText(st.plan.totalMinutes) + '.',
        'جلسات منجزة: ' + st.completed + ' من ' + st.plan.sessions + '.'];
      if (st.done) lines.push('خلصت كل الجلسات — أحسنت، خد راحة طويلة تستاهلها.');
      return lines.join('\n');
    }
    function render() {
      if (!st.ui) return;
      var p = phase();
      st.ui.phaseEl.textContent = st.done ? 'انتهت كل الجلسات'
        : p.type === 'focus' ? 'تركيز — جلسة ' + p.session + ' من ' + st.plan.sessions
        : 'راحة — بعد الجلسة ' + p.session;
      st.ui.timeEl.textContent = eduClock(st.remaining);
      st.ui.doneEl.textContent = 'جلسات منجزة: ' + st.completed + ' من ' + st.plan.sessions +
        (signature !== st.signature ? ' · تعديل الخانات هيتطبق بعد التصفير' : '');
      st.ui.toggleBtn.textContent = st.done ? 'ابدأ من جديد' : st.running ? 'إيقاف مؤقت' : (st.started ? 'كمّل' : 'ابدأ');
    }
    function stopTimer() { if (st.timer) { clearInterval(st.timer); st.timer = null; } st.running = false; }
    function advance() {
      var p = phase();
      if (p.type === 'focus') st.completed += 1;
      if (st.phaseIndex >= st.plan.phases.length - 1) {
        st.done = true; st.remaining = 0; stopTimer();
      } else {
        st.phaseIndex += 1;
        st.remaining = phase().minutes * 60;
        st.endAt = Date.now() + st.remaining * 1000;
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate(200); } catch (e) {} }
      render();
      ctx.setResult({ text: summary(), filename: 'pomodoro.txt' });
    }
    function tick() {
      st.remaining = Math.max(0, Math.round((st.endAt - Date.now()) / 1000));
      if (st.remaining <= 0) advance(); else render();
    }
    function reset() {
      stopTimer();
      var fresh = pomodoroPlan(ctx.values().focus, ctx.values().rest, ctx.values().sessions);
      st.plan = fresh; st.signature = fresh.focusMinutes + '/' + fresh.breakMinutes + '/' + fresh.sessions;
      st.phaseIndex = 0; st.completed = 0; st.done = false; st.started = false;
      st.remaining = fresh.phases[0].minutes * 60;
      render();
      ctx.setResult({ text: summary(), filename: 'pomodoro.txt' });
    }
    var box = ctx.el('div', 'tools-interactive');
    var phaseEl = ctx.el('p', null, '');
    var timeEl = ctx.el('div', 'tools-timer-display', '');
    timeEl.setAttribute('dir', 'ltr');
    var doneEl = ctx.el('p', null, '');
    var row = ctx.el('div', 'row');
    var toggleBtn = ctx.el('button', 'btn', 'ابدأ'); toggleBtn.type = 'button';
    var resetBtn = ctx.el('button', 'btn btn-ghost', 'تصفير'); resetBtn.type = 'button';
    toggleBtn.addEventListener('click', function () {
      try {
        ctx.clearError();
        if (st.done) { reset(); }
        if (st.running) {
          st.remaining = Math.max(0, Math.round((st.endAt - Date.now()) / 1000));
          stopTimer(); render();
        } else {
          st.running = true; st.started = true;
          st.endAt = Date.now() + st.remaining * 1000;
          if (st.timer) clearInterval(st.timer);
          st.timer = setInterval(tick, 250);
          render();
        }
      } catch (e) { ctx.showError(e.message); }
    });
    resetBtn.addEventListener('click', function () {
      try { ctx.clearError(); reset(); } catch (e) { ctx.showError(e.message); }
    });
    row.appendChild(toggleBtn); row.appendChild(resetBtn);
    box.appendChild(phaseEl); box.appendChild(timeEl); box.appendChild(doneEl); box.appendChild(row);
    ctx.previewEl.replaceChildren(box);
    st.ui = { phaseEl: phaseEl, timeEl: timeEl, doneEl: doneEl, toggleBtn: toggleBtn };
    render();
    ctx.setResult({ text: summary(), filename: 'pomodoro.txt' });
  }

  /* ---- 5. flashcards ---- */
  function flashcardsGenerate(text, shuffle) {
    var lines = eduLines(text, 'الأسئلة والأجوبة', 200);
    var cards = lines.map(function (line, idx) {
      var cut = line.indexOf('|');
      if (cut < 0) err('السطر ' + (idx + 1) + ': اكتبه بالشكل ده — السؤال | الجواب.');
      var q = line.slice(0, cut).trim(), a = line.slice(cut + 1).trim();
      if (!q || !a) err('السطر ' + (idx + 1) + ': السؤال والجواب لازم يكونوا مكتوبين الاتنين حوالين علامة |. ');
      if (q.length > 500 || a.length > 1000) err('السطر ' + (idx + 1) + ': السؤال بحد أقصى 500 حرف والجواب 1,000 حرف.');
      return { question: q, answer: a };
    });
    if (shuffle) cards = eduShuffle(cards);
    var study = cards.map(function (c, i) {
      return 'بطاقة ' + (i + 1) + '\nس: ' + c.question + '\nج: ' + c.answer;
    }).join('\n\n');
    var printQuestions = cards.map(function (c, i) { return (i + 1) + '. ' + c.question; }).join('\n');
    var printAnswers = cards.map(function (c, i) { return (i + 1) + '. ' + c.answer; }).join('\n');
    var printText = 'نسخة الطباعة — الأسئلة:\n' + printQuestions +
      '\n\n- - - قص هنا أو اطبع الأجوبة في صفحة لوحدها - - -\n\nالأجوبة:\n' + printAnswers;
    return { cards: cards, count: cards.length, shuffled: !!shuffle, studyText: study, printText: printText,
      text: study + '\n\n================\n\n' + printText };
  }

  /* ---- 6. Arabic typing test: pure scoring + interactive ---- */
  var EDU_TYPING_TEXTS = {
    easy: 'العلم نور يهدي الإنسان إلى طريق النجاح، ومن جد وجد ومن زرع حصد. اقرأ كل يوم صفحة واحدة وستجد الفرق بعد شهر.',
    medium: 'إن تنظيم الوقت هو سر التفوق في الدراسة والعمل، فمن قسم يومه بين المذاكرة والراحة والرياضة استطاع أن ينجز أكثر بجهد أقل، وحافظ على تركيزه ونشاطه طوال اليوم.',
    hard: 'قال الحكماء: الوقت كالسيف إن لم تقطعه قطعك؛ لذلك كان التخطيط المسبق، وتحديد الأولويات، ومراجعة ما تعلمته أولًا بأول، من أهم أسباب إتقان أي مهارة جديدة مهما بدت صعبة في بدايتها.'
  };
  function arabicTypingText(level) {
    var text = EDU_TYPING_TEXTS[level];
    if (!text) err('اختر مستوى النص من القائمة.');
    return text;
  }
  function arabicTypingScore(target, typed, seconds) {
    var goal = needText(target, 'نص الاختبار').replace(/\s+/g, ' ').trim();
    var secs = eduRange(seconds, 'زمن الاختبار بالثواني', 0.1, 3600);
    var written = String(typed == null ? '' : typed).replace(/\s+/g, ' ').trim();
    var goalChars = graphemes(goal), typedChars = graphemes(written);
    var correct = 0;
    for (var i = 0; i < Math.min(goalChars.length, typedChars.length); i++) {
      if (goalChars[i] === typedChars[i]) correct += 1;
    }
    var minutes = secs / 60;
    return {
      targetChars: goalChars.length, typedChars: typedChars.length, correctChars: correct,
      words: written ? written.split(' ').length : 0,
      accuracy: typedChars.length ? correct / typedChars.length * 100 : 0,
      grossWpm: typedChars.length / 5 / minutes,
      netWpm: correct / 5 / minutes,
      seconds: secs
    };
  }
  var typingState = null;
  function typingCustomRun(ctx, v) {
    var target = arabicTypingText(v.level || 'easy');
    if (!typingState || typingState.level !== v.level) {
      if (typingState && typingState.timer) clearInterval(typingState.timer);
      typingState = { level: v.level, target: target, running: false, finished: false,
        startedAt: 0, endsAt: 0, remaining: 60, timer: null, ui: null, cleanupFor: null };
    }
    var st = typingState;
    if (st.cleanupFor !== ctx.previewEl) {
      st.cleanupFor = ctx.previewEl;
      ctx.onCleanup(function () {
        if (st.timer) { clearInterval(st.timer); st.timer = null; }
        st.running = false;
      });
    }
    function resultText(score, finishedEarly) {
      return 'نتيجة اختبار سرعة الكتابة بالعربي (' + fmt(score.seconds, 0) + ' ثانية' +
        (finishedEarly ? ' — خلصت النص قبل الوقت' : '') + '):\n' +
        'السرعة الصافية: ' + fmt(score.netWpm, 1) + ' كلمة/دقيقة\n' +
        'السرعة الإجمالية: ' + fmt(score.grossWpm, 1) + ' كلمة/دقيقة\n' +
        'الدقة: ' + fmt(score.accuracy, 1) + '%\n' +
        'حروف صحيحة: ' + score.correctChars + ' من ' + score.typedChars + ' حرف كتبته' +
        ' (النص كله ' + score.targetChars + ' حرف، وكتبت ' + score.words + ' كلمة).';
    }
    function finish(finishedEarly) {
      if (st.timer) { clearInterval(st.timer); st.timer = null; }
      st.running = false; st.finished = true;
      var elapsed = Math.min(60, Math.max(1, (Date.now() - st.startedAt) / 1000));
      var score = arabicTypingScore(st.target, st.ui ? st.ui.area.value : '', finishedEarly ? elapsed : 60);
      if (st.ui) {
        st.ui.area.disabled = true;
        st.ui.timeEl.textContent = '00:00';
        st.ui.statsEl.textContent = 'السرعة الصافية ' + fmt(score.netWpm, 1) +
          ' كلمة/دقيقة · الدقة ' + fmt(score.accuracy, 1) + '%';
        st.ui.startBtn.textContent = 'ابدأ من جديد';
      }
      ctx.setResult({ text: resultText(score, finishedEarly), filename: 'arabic-typing-test.txt' });
    }
    function tick() {
      st.remaining = Math.max(0, Math.ceil((st.endsAt - Date.now()) / 1000));
      if (st.ui) st.ui.timeEl.textContent = eduClock(st.remaining);
      if (st.remaining <= 0) finish(false);
    }
    var box = ctx.el('div', 'tools-interactive');
    var hint = ctx.el('p', null, 'اضغط «ابدأ الاختبار» واكتب النص اللي تحت زي ما هو بالظبط — عندك 60 ثانية. اللصق مقفول عشان النتيجة تبقى حقيقية.');
    var targetEl = ctx.el('p', null, st.target);
    var timeEl = ctx.el('div', 'tools-timer-display', eduClock(st.remaining));
    timeEl.setAttribute('dir', 'ltr');
    var area = ctx.el('textarea');
    area.placeholder = 'اكتب هنا بعد ما تضغط ابدأ…';
    area.disabled = !st.running;
    area.setAttribute('aria-label', 'مكان كتابة نص الاختبار');
    area.addEventListener('paste', function (e) { e.preventDefault(); });
    area.addEventListener('input', function () {
      if (!st.running) return;
      var elapsed = Math.max(1, (Date.now() - st.startedAt) / 1000);
      var score = arabicTypingScore(st.target, area.value, Math.min(60, elapsed));
      st.ui.statsEl.textContent = 'لحد دلوقتي: ' + fmt(score.netWpm, 1) +
        ' كلمة/دقيقة · الدقة ' + fmt(score.accuracy, 1) + '%';
      if (graphemes(area.value.replace(/\s+/g, ' ').trim()).length >= graphemes(st.target).length) finish(true);
    });
    var statsEl = ctx.el('p', null, st.finished ? 'الاختبار خلص — النتيجة تحت، أو ابدأ من جديد.' : 'لسه مبدأتش.');
    var row = ctx.el('div', 'row');
    var startBtn = ctx.el('button', 'btn', st.running ? 'ابدأ من جديد' : 'ابدأ الاختبار');
    startBtn.type = 'button';
    startBtn.addEventListener('click', function () {
      ctx.clearError();
      if (st.timer) clearInterval(st.timer);
      st.running = true; st.finished = false; st.remaining = 60;
      st.startedAt = Date.now(); st.endsAt = st.startedAt + 60000;
      area.value = ''; area.disabled = false;
      timeEl.textContent = eduClock(60);
      statsEl.textContent = 'اكتب… الوقت بيعد.';
      startBtn.textContent = 'ابدأ من جديد';
      st.timer = setInterval(tick, 250);
      area.focus();
    });
    row.appendChild(startBtn);
    box.appendChild(hint); box.appendChild(targetEl); box.appendChild(timeEl);
    box.appendChild(area); box.appendChild(statsEl); box.appendChild(row);
    ctx.previewEl.replaceChildren(box);
    st.ui = { area: area, timeEl: timeEl, statsEl: statsEl, startBtn: startBtn };
    if (!st.finished) {
      ctx.setResult({ text: 'نص الاختبار (60 ثانية):\n' + st.target + '\n\nاضغط «ابدأ الاختبار» فوق واكتبه زي ما هو.', filename: 'arabic-typing-test.txt' });
    }
  }

  /* ---- 7. multiplication trainer ---- */
  var EDU_MULT_LEVELS = {
    easy: { label: 'سهل (جداول 2 لـ5)', aMin: 2, aMax: 5, bMin: 2, bMax: 9 },
    medium: { label: 'متوسط (جداول 2 لـ9)', aMin: 2, aMax: 9, bMin: 2, bMax: 12 },
    hard: { label: 'صعب (أعداد أكبر)', aMin: 6, aMax: 15, bMin: 6, bMax: 19 }
  };
  function multiplicationTrainer(count, level, table) {
    var n = eduInt(count, 'عدد التمارين', 1, 200);
    var spec = EDU_MULT_LEVELS[level];
    if (!spec) err('اختر مستوى التدريب من القائمة.');
    var fixed = (table == null || String(table).trim() === '' || String(table).trim() === '0')
      ? 0 : eduInt(table, 'جدول معين', 2, 25);
    var combos = [];
    var aFrom = fixed || spec.aMin, aTo = fixed || spec.aMax;
    for (var a = aFrom; a <= aTo; a++) {
      for (var b = spec.bMin; b <= spec.bMax; b++) combos.push({ a: a, b: b, answer: a * b });
    }
    var exercises;
    if (n <= combos.length) {
      exercises = eduShuffle(combos).slice(0, n);
    } else {
      exercises = [];
      var prev = '';
      while (exercises.length < n) {
        var pick = combos[secureRandomInt(combos.length)];
        var key = pick.a + 'x' + pick.b;
        if (key === prev && combos.length > 1) continue;
        exercises.push(pick); prev = key;
      }
    }
    var questionsText = exercises.map(function (e, i) {
      return (i + 1) + ') ' + e.a + ' × ' + e.b + ' = ؟';
    }).join('\n');
    var answerKeyText = exercises.map(function (e, i) {
      return (i + 1) + ') ' + e.a + ' × ' + e.b + ' = ' + e.answer;
    }).join('\n');
    return { exercises: exercises, count: n, level: level, levelLabel: spec.label, table: fixed,
      repeated: n > combos.length, questionsText: questionsText, answerKeyText: answerKeyText };
  }

  /* ---- 8. grade converter ---- */
  function gradeConverter(mode, value) {
    if (mode === 'percent') {
      var p = eduRange(value, 'النسبة المئوية', 0, 100);
      var band = eduGradeBand(p);
      return { mode: mode, percent: p, letter: band.letter, arabic: band.arabic,
        points: band.points, range: band.range };
    }
    if (mode === 'letter') {
      var letter = needText(value, 'الحرف').trim().toUpperCase();
      var found = EDU_BANDS.filter(function (b) { return b.letter === letter; })[0];
      if (!found) err('اكتب حرفًا واحدًا من A أو B أو C أو D أو F.');
      return { mode: mode, percent: null, letter: found.letter, arabic: found.arabic,
        points: found.points, range: found.range };
    }
    if (mode === 'gpa') {
      var gpa = eduRange(value, 'نقاط GPA', 0, 4);
      var band2 = gpa >= 3.7 ? EDU_BANDS[0] : gpa >= 2.7 ? EDU_BANDS[1]
        : gpa >= 1.7 ? EDU_BANDS[2] : gpa >= 0.7 ? EDU_BANDS[3] : EDU_BANDS[4];
      return { mode: mode, percent: null, letter: band2.letter, arabic: band2.arabic,
        points: gpa, range: band2.range };
    }
    err('اختر نوع التحويل من القائمة.');
  }

  /* ---- 9. exam revision plan (template) ---- */
  function examRevisionPlan(examDateIso, subjectsText, days, hoursPerDay, todayIso) {
    var exam = eduParseDate(examDateIso, 'تاريخ الامتحان');
    var today = todayIso ? eduParseDate(todayIso, 'تاريخ اليوم') : new Date();
    today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (exam <= today) err('تاريخ الامتحان لازم يكون في المستقبل — راجعه.');
    var totalDays = eduInt(days, 'عدد أيام الخطة', 2, 90);
    var hours = (hoursPerDay == null || String(hoursPerDay).trim() === '')
      ? 4 : eduRange(hoursPerDay, 'ساعات المراجعة في اليوم', 0.5, 12);
    var lines = eduLines(subjectsText, 'المواد', 20);
    var subjects = lines.map(function (line, idx) {
      var parts = eduSplit(line);
      if (parts.length > 2) err('السطر ' + (idx + 1) + ': اكتبه بالشكل ده — اسم المادة، الوزن من 1 لـ5. مثال: رياضيات، 5');
      var name = eduName(parts[0], 'اسم المادة', idx + 1);
      var weight = parts.length === 2 ? eduInt(parts[1], 'وزن «' + name + '»', 1, 5) : 3;
      return { name: name, weight: weight };
    });
    var studyDays = totalDays - 1; /* last day before the exam is rest */
    var start = eduAddDays(exam, -totalDays);
    var mockAt = {};
    if (studyDays >= 3) {
      for (var m = 4; m <= studyDays; m += 4) mockAt[m] = 1;
      if (studyDays >= 5 || studyDays === 3) mockAt[studyDays] = 1;
    }
    /* weighted queue: every subject once first, then extra rounds by weight */
    var queue = [];
    var maxWeight = Math.max.apply(null, subjects.map(function (s) { return s.weight; }));
    for (var round = 1; round <= maxWeight; round++) {
      subjects.forEach(function (s) { if (s.weight >= round) queue.push(s); });
    }
    var cursor = 0, covered = {};
    var planDays = [];
    for (var i = 0; i < totalDays; i++) {
      var date = eduAddDays(start, i);
      var dayNo = i + 1;
      if (dayNo === totalDays) {
        planDays.push({ dayNo: dayNo, date: date, iso: eduIsoDate(date), type: 'rest',
          title: 'يوم راحة قبل الامتحان', subjects: [], hours: 0,
          detail: 'نوم بدري ومراجعة خفيفة بس لو حابب — مفيش مذاكرة جديدة النهاردة.' });
      } else if (mockAt[dayNo]) {
        subjects.forEach(function (s) { covered[s.name] = 1; });
        planDays.push({ dayNo: dayNo, date: date, iso: eduIsoDate(date), type: 'mock',
          title: 'اختبار تجريبي شامل', subjects: subjects.map(function (s) { return s.name; }), hours: hours,
          detail: 'حل امتحان كامل بوقت حقيقي في كل المواد، وبعدين صحّح وراجع الغلطات بس.' });
      } else {
        var picked = [queue[cursor % queue.length]]; cursor += 1;
        if (subjects.length > 1) {
          var second = queue[cursor % queue.length];
          if (second.name !== picked[0].name) { picked.push(second); cursor += 1; }
        }
        picked.forEach(function (s) { covered[s.name] = 1; });
        var weightSum = picked.reduce(function (a, s) { return a + s.weight; }, 0);
        planDays.push({ dayNo: dayNo, date: date, iso: eduIsoDate(date), type: 'revision',
          title: 'مراجعة: ' + picked.map(function (s) { return s.name; }).join(' + '),
          subjects: picked.map(function (s) { return s.name; }), hours: hours,
          split: picked.map(function (s) {
            return { name: s.name, hours: Math.round(hours * s.weight / weightSum * 2) / 2 };
          }),
          detail: 'راجع الدرس، لخّصه في ورقة، وحل أسئلة عليه قبل ما تنقل للي بعده.' });
      }
    }
    var uncovered = subjects.filter(function (s) { return !covered[s.name]; })
      .map(function (s) { return s.name; });
    return { exam: exam, examIso: eduIsoDate(exam), start: start, totalDays: totalDays,
      hoursPerDay: hours, subjects: subjects, days: planDays, uncovered: uncovered,
      mockCount: Object.keys(mockAt).length };
  }

  /* ---- 10. exam countdown ---- */
  function examCountdown(examDateIso, examTime, now) {
    var date = eduParseDate(examDateIso, 'تاريخ الامتحان');
    var timeText = (examTime == null || String(examTime).trim() === '') ? '09:00' : String(examTime).trim();
    var m = /^(\d{1,2}):(\d{2})$/.exec(timeText);
    if (!m || +m[1] > 23 || +m[2] > 59) err('اكتب وقت الامتحان بصيغة صحيحة من خانة الوقت.');
    var target = new Date(date.getFullYear(), date.getMonth(), date.getDate(), +m[1], +m[2], 0);
    var current = now ? new Date(now) : new Date();
    if (isNaN(current.getTime())) err('وقت المقارنة غير صالح.');
    var diffSeconds = Math.floor((target.getTime() - current.getTime()) / 1000);
    var past = diffSeconds < 0;
    var abs = Math.abs(diffSeconds);
    var days = Math.floor(abs / 86400);
    var hours = Math.floor((abs % 86400) / 3600);
    var minutes = Math.floor((abs % 3600) / 60);
    var seconds = abs % 60;
    var message;
    if (past) message = 'الامتحان ده عدى خلاص — بالتوفيق في اللي جاي، ولو النتيجة لسه مطلعتش ربنا يطمنك.';
    else if (diffSeconds < 86400) message = 'الامتحان النهاردة أو بكرة — نام كويس، جهّز أدواتك، ومتذاكرش جديد.';
    else if (days <= 3) message = 'فاضل أيام قليلة — ركّز على المراجعة وحل الامتحانات، وسيب الجديد.';
    else if (days <= 7) message = 'أسبوع أو أقل — خطة مراجعة سريعة واختبار تجريبي كل يومين هيفرقوا معاك.';
    else if (days <= 30) message = 'لسه فيه وقت كويس — قسّم المواد على الأيام وابدأ بالأصعب وانت فايق.';
    else message = 'الوقت في صالحك — مذاكرة هادية منتظمة كل يوم أحسن من زنقة آخر أسبوع.';
    return { target: target, past: past, totalSeconds: diffSeconds, days: days,
      hours: hours, minutes: minutes, seconds: seconds, message: message };
  }

  /* ---- 11. MCQ organizer (template — formats teacher input, invents nothing) ---- */
  var EDU_MCQ_LABELS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
  function mcqGenerator(text, shuffleChoices, shuffleQuestions) {
    var lines = eduLines(text, 'الأسئلة', 100);
    var questions = lines.map(function (line, idx) {
      var parts = line.split('|').map(function (p) { return p.trim(); });
      if (parts.length < 4 || parts.length > 7) {
        err('السطر ' + (idx + 1) + ': اكتبه بالشكل ده — السؤال | الإجابة الصحيحة | اختيار خاطئ 1 | اختيار خاطئ 2 | اختيار خاطئ 3');
      }
      parts.forEach(function (p) {
        if (!p) err('السطر ' + (idx + 1) + ': فيه خانة فاضية بين علامات | — املاها أو شيلها.');
        if (p.length > 500) err('السطر ' + (idx + 1) + ': كل سؤال أو اختيار بحد أقصى 500 حرف.');
      });
      var seen = {};
      parts.slice(1).forEach(function (choice) {
        var key = choice.toLowerCase();
        if (seen[key]) err('السطر ' + (idx + 1) + ': الاختيار «' + choice + '» مكرر — الاختيارات لازم تكون مختلفة.');
        seen[key] = 1;
      });
      var choices = parts.slice(1).map(function (choice, i) {
        return { text: choice, correct: i === 0 };
      });
      if (shuffleChoices) choices = eduShuffle(choices);
      return { question: parts[0], choices: choices,
        correctIndex: choices.map(function (c) { return c.correct; }).indexOf(true),
        correctText: parts[1] };
    });
    if (shuffleQuestions) questions = eduShuffle(questions);
    var questionsText = questions.map(function (q, i) {
      return (i + 1) + '. ' + q.question + '\n' + q.choices.map(function (c, j) {
        return '   ' + EDU_MCQ_LABELS[j] + ') ' + c.text;
      }).join('\n');
    }).join('\n\n');
    var answerKeyText = questions.map(function (q, i) {
      return (i + 1) + '. ' + EDU_MCQ_LABELS[q.correctIndex] + ') ' + q.correctText;
    }).join('\n');
    return { questions: questions, count: questions.length,
      questionsText: questionsText, answerKeyText: answerKeyText };
  }

  /* ---- 12. absence allowance ---- */
  function absenceAllowance(totalLectures, allowedPercent, currentAbsences) {
    var total = eduInt(totalLectures, 'إجمالي المحاضرات', 1, 1000);
    var percent = eduRange(allowedPercent, 'نسبة الغياب المسموحة', 0, 100);
    var current = eduInt(currentAbsences, 'غيابك الحالي', 0, 1000);
    if (current > total) err('غيابك الحالي (' + current + ') أكبر من إجمالي المحاضرات (' + total + ') — راجع الأرقام.');
    var maxAllowed = Math.floor(total * percent / 100);
    var remaining = Math.max(0, maxAllowed - current);
    var exceededBy = Math.max(0, current - maxAllowed);
    return { total: total, percent: percent, current: current, maxAllowed: maxAllowed,
      remaining: remaining, exceededBy: exceededBy,
      usedPercent: current / total * 100, overLimit: exceededBy > 0 };
  }

  /* ---- 300 batch: education ---- */
  function gpaScaleConvert(value, fromScale) {
    var scales = { '4': 4, '5': 5, '100': 100 };
    var from = scales[String(fromScale)];
    if (!from) err('اختر مقياس المعدل: من 4 أو من 5 أو من 100.');
    var v = eduRange(value, 'المعدل', 0, from);
    var percent = v / from * 100;
    return {
      value: v, fromScale: from, percent: percent,
      gpa4: percent / 100 * 4, gpa5: percent / 100 * 5,
      band: eduGradeBand(percent)
    };
  }

  function classTimetableGenerate(subjectsText, daysPerWeek, periodsPerDay, startDay) {
    var lines = eduLines(subjectsText, 'المواد وحصصها الأسبوعية', 30);
    var subjects = lines.map(function (line, idx) {
      var parts = eduSplit(line);
      if (parts.length !== 2) {
        err('السطر ' + (idx + 1) + ': اكتبه بالشكل ده — اسم المادة، عدد الحصص أسبوعيًا. مثال: رياضيات، 5');
      }
      var name = eduName(parts[0], 'اسم المادة', idx + 1);
      var periods = eduInt(parts[1], 'حصص «' + name + '» الأسبوعية', 1, 40);
      return { name: name, periodsPerWeek: periods, remaining: periods };
    });
    var names = {};
    subjects.forEach(function (s) {
      if (names[s.name]) err('المادة «' + s.name + '» مكررة — اكتبها مرة واحدة بمجموع حصصها.');
      names[s.name] = 1;
    });
    var daysCount = eduInt(daysPerWeek, 'أيام الدراسة في الأسبوع', 1, 7);
    var perDay = eduInt(periodsPerDay, 'الحصص في اليوم', 1, 12);
    var start = (startDay == null || String(startDay).trim() === '') ? 0 : eduInt(startDay, 'يوم البداية', 0, 6);
    var totalPeriods = subjects.reduce(function (a, s) { return a + s.periodsPerWeek; }, 0);
    var capacity = daysCount * perDay;
    if (totalPeriods > capacity) {
      err('مجموع الحصص (' + totalPeriods + ') أكبر من سعة الجدول (' + daysCount + ' أيام × ' + perDay + ' حصص = ' + capacity + ') — قلّل الحصص أو زوّد الأيام أو حصص اليوم.');
    }
    var days = [];
    for (var d = 0; d < daysCount; d++) {
      days.push({ dayName: EDU_WEEK_SAT_FIRST[(start + d) % 7], periods: [] });
    }
    /* fill period-by-period across days; prefer the subject with most
       remaining periods that is not already placed that day */
    for (var p = 0; p < perDay; p++) {
      for (var di = 0; di < daysCount; di++) {
        var day = days[di];
        var candidates = subjects.filter(function (s) { return s.remaining > 0; });
        if (!candidates.length) { day.periods.push('—'); continue; }
        candidates.sort(function (a, b) {
          var aToday = day.periods.indexOf(a.name) >= 0 ? 1 : 0;
          var bToday = day.periods.indexOf(b.name) >= 0 ? 1 : 0;
          return aToday - bToday || b.remaining - a.remaining;
        });
        var pick = candidates[0];
        pick.remaining -= 1;
        day.periods.push(pick.name);
      }
    }
    var counts = {};
    days.forEach(function (day) {
      day.periods.forEach(function (name) { if (name !== '—') counts[name] = (counts[name] || 0) + 1; });
    });
    return {
      subjects: subjects.map(function (s) { return { name: s.name, periodsPerWeek: s.periodsPerWeek }; }),
      days: days, daysPerWeek: daysCount, periodsPerDay: perDay,
      totalPeriods: totalPeriods, capacity: capacity, counts: counts
    };
  }

  var EDU_DICTATION_WORDS = {
    easy: ['كتاب', 'مدرسة', 'قلم', 'باب', 'شمس', 'قمر', 'نهر', 'شجرة', 'طائر', 'حديقة',
      'معلم', 'طالب', 'صديق', 'بيت', 'طريق', 'زهرة', 'مطر', 'بحر', 'جبل', 'نجمة'],
    medium: ['مكتبة', 'مسؤولية', 'استقلال', 'اجتهاد', 'مؤمن', 'رئيس', 'شاطئ', 'ذئب', 'فؤاد', 'امرأة',
      'قراءة', 'كتابة', 'مساء', 'سماء', 'هواء', 'ضياء', 'ابتداء', 'انتهاء', 'شيء', 'بطيء'],
    hard: ['استثنائي', 'مسؤولون', 'قرّاء', 'مبادئ', 'لآلئ', 'امرؤ', 'امرئ', 'شيئًا', 'جزءًا', 'عبء',
      'ملجأ', 'مبدأ', 'منشأ', 'ظمأ', 'نبأ', 'خطأ', 'رؤيا', 'سؤال', 'تفاؤل', 'تشاؤم']
  };
  function eduNormalizeDictationWord(w) {
    return String(w == null ? '' : w)
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[.,،؛:!?؟"«»()]/g, '')
      .trim();
  }
  function dictationPick(source, level, customText, count) {
    var n = eduInt(count == null || String(count).trim() === '' ? 10 : count, 'عدد كلمات الإملاء', 1, 50);
    var pool;
    if (source === 'custom') {
      var raw = capText(customText, 'كلمات الإملاء', 10000);
      pool = raw.split(/[\s,،\n]+/).map(eduNormalizeDictationWord).filter(Boolean);
      if (!pool.length) err('اكتب كلمات الإملاء الأول — كلمة في كل سطر أو مفصولة بمسافات.');
      if (pool.length > 200) err('عدد الكلمات كبير زيادة — الحد الأقصى 200 كلمة.');
      pool.forEach(function (w) { if (w.length > 40) err('الكلمة «' + w.slice(0, 40) + '…» طويلة زيادة للإملاء.'); });
    } else if (source === 'builtin') {
      pool = EDU_DICTATION_WORDS[level];
      if (!pool) err('اختر مستوى كلمات الإملاء من القائمة.');
      pool = pool.slice();
    } else {
      err('اختر مصدر الكلمات: قائمة جاهزة أو كلمات من المعلم.');
    }
    var words = eduShuffle(pool).slice(0, Math.min(n, pool.length));
    return { source: source, level: source === 'builtin' ? level : null, words: words, count: words.length, poolSize: pool.length };
  }
  function dictationScore(targetWords, typedText) {
    if (!Array.isArray(targetWords) || !targetWords.length) err('مفيش كلمات إملاء للتصحيح.');
    var typed = String(typedText == null ? '' : typedText)
      .split(/[\s,،\n]+/).map(eduNormalizeDictationWord).filter(Boolean);
    var results = targetWords.map(function (target, i) {
      var got = typed[i] || '';
      return { target: target, typed: got, correct: got === eduNormalizeDictationWord(target) };
    });
    var correct = results.filter(function (r) { return r.correct; }).length;
    return {
      results: results, correct: correct, total: targetWords.length,
      percent: correct / targetWords.length * 100,
      extraWords: Math.max(0, typed.length - targetWords.length)
    };
  }
  var dictationState = null;
  function dictationCustomRun(ctx, v) {
    var signature = [v.source, v.level, v.count, String(v.customWords || '').trim()].join('|');
    if (!dictationState || dictationState.signature !== signature) {
      dictationState = { signature: signature, words: null, phase: 'ready', ui: null, cleanupFor: null };
    }
    var st = dictationState;
    if (st.cleanupFor !== ctx.previewEl) {
      st.cleanupFor = ctx.previewEl;
      ctx.onCleanup(function () { st.phase = st.words ? 'hidden' : 'ready'; });
    }
    function summaryText(score) {
      var lines = ['نتيجة اختبار الإملاء: ' + score.correct + ' من ' + score.total +
        ' (' + fmt(score.percent, 0) + '%)', ''];
      score.results.forEach(function (r, i) {
        lines.push((i + 1) + '. ' + r.target + (r.correct ? ' ✓' :
          ' ✗ — كتبتها: ' + (r.typed || '(فاضية)')));
      });
      if (score.extraWords) lines.push('', 'كتبت ' + score.extraWords + ' كلمة زيادة عن المطلوب.');
      return lines.join('\n');
    }
    var box = ctx.el('div', 'tools-interactive');
    var hint = ctx.el('p', null, '');
    var wordsEl = ctx.el('p', null, '');
    var area = ctx.el('textarea');
    area.placeholder = 'اكتب الكلمات هنا بنفس الترتيب، مفصولة بمسافات…';
    area.setAttribute('aria-label', 'مكان كتابة كلمات الإملاء');
    var statusEl = ctx.el('p', null, '');
    var row = ctx.el('div', 'row');
    var mainBtn = ctx.el('button', 'btn', ''); mainBtn.type = 'button';
    var newBtn = ctx.el('button', 'btn btn-ghost', 'كلمات جديدة'); newBtn.type = 'button';
    function render() {
      if (st.phase === 'ready') {
        hint.textContent = 'اضغط «اعرض الكلمات» واقرأها كويس، وبعدين اخفيها واكتبها من ذاكرتك.';
        wordsEl.textContent = '';
        area.disabled = true;
        mainBtn.textContent = 'اعرض الكلمات';
        statusEl.textContent = 'لسه مبدأتش.';
      } else if (st.phase === 'shown') {
        hint.textContent = 'احفظ الكلمات دي وترتيبها، وبعدين اضغط «اخفي وابدأ الكتابة».';
        wordsEl.textContent = st.words.join('  ·  ');
        area.disabled = true;
        mainBtn.textContent = 'اخفي وابدأ الكتابة';
        statusEl.textContent = st.words.length + ' كلمة.';
      } else if (st.phase === 'hidden') {
        hint.textContent = 'الكلمات مخفية — اكتبها من ذاكرتك بنفس الترتيب.';
        wordsEl.textContent = '•••••';
        area.disabled = false;
        mainBtn.textContent = 'صحّح الإملاء';
        statusEl.textContent = 'اكتب وبعدين اضغط تصحيح.';
      } else {
        hint.textContent = 'خلصت — النتيجة والتصحيح تحت. تقدر تبدأ بكلمات جديدة.';
        wordsEl.textContent = st.words.join('  ·  ');
        area.disabled = true;
        mainBtn.textContent = 'ابدأ من جديد';
        statusEl.textContent = 'تم التصحيح.';
      }
    }
    mainBtn.addEventListener('click', function () {
      try {
        ctx.clearError();
        if (st.phase === 'ready' || st.phase === 'done') {
          var picked = dictationPick(v.source, v.level, v.customWords, v.count);
          st.words = picked.words;
          st.phase = 'shown';
          area.value = '';
          ctx.setResult({ text: 'اختبار إملاء — الكلمات معروضة فوق للقراءة والحفظ (' + picked.count + ' كلمة). اخفيها واكتبها من ذاكرتك وبعدين صحّح.', filename: 'arabic-dictation.txt' });
        } else if (st.phase === 'shown') {
          st.phase = 'hidden';
          area.value = '';
          ctx.setResult({ text: 'اختبار إملاء شغال — الكلمات مخفية. اكتبها من ذاكرتك واضغط «صحّح الإملاء».', filename: 'arabic-dictation.txt' });
          render();
          area.focus();
          return;
        } else if (st.phase === 'hidden') {
          var score = dictationScore(st.words, area.value);
          st.phase = 'done';
          ctx.setResult({ text: summaryText(score), filename: 'arabic-dictation.txt' });
        }
        render();
      } catch (e) { ctx.showError(e.message); }
    });
    newBtn.addEventListener('click', function () {
      try {
        ctx.clearError();
        var picked = dictationPick(v.source, v.level, v.customWords, v.count);
        st.words = picked.words;
        st.phase = 'shown';
        area.value = '';
        render();
        ctx.setResult({ text: 'اختبار إملاء جديد — الكلمات معروضة فوق للقراءة والحفظ (' + picked.count + ' كلمة).', filename: 'arabic-dictation.txt' });
      } catch (e) { ctx.showError(e.message); }
    });
    row.appendChild(mainBtn); row.appendChild(newBtn);
    box.appendChild(hint); box.appendChild(wordsEl); box.appendChild(area);
    box.appendChild(statusEl); box.appendChild(row);
    ctx.previewEl.replaceChildren(box);
    st.ui = { hint: hint, wordsEl: wordsEl, area: area, statusEl: statusEl, mainBtn: mainBtn };
    render();
    if (st.phase === 'ready') {
      ctx.setResult({ text: 'اختبار إملاء عربي: اعرض الكلمات، احفظها، اخفيها، واكتبها من ذاكرتك للتصحيح الفوري.', filename: 'arabic-dictation.txt' });
    }
  }

  var EDU_ARITHMETIC_LEVELS = {
    easy: { label: 'سهل', addMax: 20, mulMax: 5 },
    medium: { label: 'متوسط', addMax: 100, mulMax: 12 },
    hard: { label: 'صعب', addMax: 500, mulMax: 25 }
  };
  var EDU_ARITHMETIC_OPS = { add: '+', sub: '−', mul: '×', div: '÷' };
  function arithmeticDrillGenerate(level, operation, count) {
    var spec = EDU_ARITHMETIC_LEVELS[level];
    if (!spec) err('اختر مستوى التدريب من القائمة.');
    if (operation !== 'mixed' && !EDU_ARITHMETIC_OPS[operation]) err('اختر العملية الحسابية من القائمة.');
    var n = eduInt(count == null || String(count).trim() === '' ? 10 : count, 'عدد الأسئلة', 1, 50);
    function rand(min, max) { return min + secureRandomInt(max - min + 1); }
    var questions = [];
    var guard = 0;
    while (questions.length < n && guard < n * 50) {
      guard++;
      var op = operation === 'mixed'
        ? ['add', 'sub', 'mul', 'div'][secureRandomInt(4)] : operation;
      var a, b, answer;
      if (op === 'add') { a = rand(2, spec.addMax); b = rand(2, spec.addMax); answer = a + b; }
      else if (op === 'sub') { a = rand(2, spec.addMax); b = rand(1, a); answer = a - b; }
      else if (op === 'mul') { a = rand(2, spec.mulMax); b = rand(2, spec.mulMax); answer = a * b; }
      else { b = rand(2, spec.mulMax); answer = rand(2, spec.mulMax); a = b * answer; }
      var text = a + ' ' + EDU_ARITHMETIC_OPS[op] + ' ' + b + ' = ؟';
      if (questions.some(function (q) { return q.text === text; })) continue;
      questions.push({ a: a, b: b, op: op, symbol: EDU_ARITHMETIC_OPS[op], answer: answer, text: text });
    }
    return { level: level, levelLabel: spec.label, operation: operation, questions: questions, count: questions.length };
  }
  function arithmeticCheck(question, given) {
    if (!question || typeof question.answer !== 'number') err('مفيش سؤال للتصحيح.');
    var n = eduNum(given, 'إجابتك');
    return { given: n, answer: question.answer, correct: n === question.answer };
  }
  var arithmeticState = null;
  function arithmeticCustomRun(ctx, v) {
    var signature = [v.level, v.operation, v.count].join('|');
    if (!arithmeticState || arithmeticState.signature !== signature) {
      arithmeticState = { signature: signature, questions: null, index: 0, correct: 0,
        answered: 0, phase: 'ready', ui: null, cleanupFor: null, log: [] };
    }
    var st = arithmeticState;
    if (st.cleanupFor !== ctx.previewEl) {
      st.cleanupFor = ctx.previewEl;
      ctx.onCleanup(function () { /* no timers to stop; state stays for resume */ });
    }
    function summaryText() {
      var lines = ['نتيجة تدريب العمليات الحسابية: ' + st.correct + ' صح من ' + st.answered +
        (st.questions ? ' (من ' + st.questions.length + ' سؤال)' : ''), ''];
      return lines.concat(st.log).join('\n');
    }
    var box = ctx.el('div', 'tools-interactive');
    var hint = ctx.el('p', null, '');
    var questionEl = ctx.el('div', 'tools-timer-display', '');
    questionEl.setAttribute('dir', 'ltr');
    var area = ctx.el('input');
    area.type = 'number';
    area.placeholder = 'اكتب الإجابة';
    area.setAttribute('aria-label', 'إجابة السؤال الحسابي');
    area.setAttribute('dir', 'ltr');
    var statusEl = ctx.el('p', null, '');
    var row = ctx.el('div', 'row');
    var mainBtn = ctx.el('button', 'btn', ''); mainBtn.type = 'button';
    function current() { return st.questions ? st.questions[st.index] : null; }
    function render() {
      if (st.phase === 'ready') {
        hint.textContent = 'اضغط «ابدأ التدريب» وهتظهر الأسئلة واحد واحد مع تصحيح فوري.';
        questionEl.textContent = '';
        area.disabled = true;
        mainBtn.textContent = 'ابدأ التدريب';
        statusEl.textContent = 'لسه مبدأتش.';
      } else if (st.phase === 'asking') {
        var q = current();
        hint.textContent = 'السؤال ' + (st.index + 1) + ' من ' + st.questions.length;
        questionEl.textContent = q.text;
        area.disabled = false;
        mainBtn.textContent = 'صحّح';
        statusEl.textContent = 'صح لحد دلوقتي: ' + st.correct + ' من ' + st.answered;
      } else if (st.phase === 'feedback') {
        hint.textContent = 'السؤال ' + (st.index + 1) + ' من ' + st.questions.length;
        questionEl.textContent = current().text;
        area.disabled = true;
        mainBtn.textContent = st.index + 1 >= st.questions.length ? 'شوف النتيجة' : 'السؤال اللي بعده';
      } else {
        hint.textContent = 'خلصت التدريب — النتيجة تحت، وتقدر تبدأ من جديد بأسئلة مختلفة.';
        questionEl.textContent = st.correct + ' / ' + st.questions.length;
        area.disabled = true;
        mainBtn.textContent = 'ابدأ من جديد';
        statusEl.textContent = 'تم.';
      }
    }
    function start() {
      var drill = arithmeticDrillGenerate(v.level, v.operation, v.count);
      st.questions = drill.questions;
      st.index = 0; st.correct = 0; st.answered = 0; st.log = [];
      st.phase = 'asking';
      area.value = '';
      render();
      area.focus();
      ctx.setResult({ text: 'تدريب عمليات حسابية شغال — جاوب سؤال سؤال فوق والتصحيح فوري.', filename: 'arithmetic-drill.txt' });
    }
    mainBtn.addEventListener('click', function () {
      try {
        ctx.clearError();
        if (st.phase === 'ready' || st.phase === 'done') { start(); return; }
        if (st.phase === 'asking') {
          var q = current();
          var check = arithmeticCheck(q, area.value);
          st.answered += 1;
          if (check.correct) st.correct += 1;
          st.log.push((st.index + 1) + ') ' + q.text.replace('؟', String(q.answer)) +
            (check.correct ? ' ✓' : ' ✗ — إجابتك: ' + fmt(check.given, 0)));
          statusEl.textContent = check.correct
            ? 'صح! أحسنت.'
            : 'مش صح — الإجابة الصحيحة ' + fmt(q.answer, 0) + '.';
          st.phase = 'feedback';
          render();
          ctx.setResult({ text: summaryText(), filename: 'arithmetic-drill.txt' });
          return;
        }
        if (st.phase === 'feedback') {
          if (st.index + 1 >= st.questions.length) {
            st.phase = 'done';
            render();
            ctx.setResult({ text: summaryText(), filename: 'arithmetic-drill.txt' });
          } else {
            st.index += 1;
            st.phase = 'asking';
            area.value = '';
            render();
            area.focus();
          }
        }
      } catch (e) { ctx.showError(e.message); }
    });
    area.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); mainBtn.click(); }
    });
    row.appendChild(mainBtn);
    box.appendChild(hint); box.appendChild(questionEl); box.appendChild(area);
    box.appendChild(statusEl); box.appendChild(row);
    ctx.previewEl.replaceChildren(box);
    st.ui = { hint: hint, questionEl: questionEl, area: area, statusEl: statusEl, mainBtn: mainBtn };
    render();
    if (st.phase === 'ready') {
      ctx.setResult({ text: 'تدريب عمليات حسابية: أسئلة جمع وطرح وضرب وقسمة بمستويات، مع تصحيح فوري سؤال سؤال.', filename: 'arithmetic-drill.txt' });
    }
  }

  function cumulativeGradeEstimate(prevGpa, prevCredits, subjectsText, targetGpa) {
    var hasPrevGpa = !(prevGpa == null || String(prevGpa).trim() === '');
    var hasPrevCredits = !(prevCredits == null || String(prevCredits).trim() === '');
    if (hasPrevGpa !== hasPrevCredits) {
      err('اكتب المعدل السابق وساعاته السابقة مع بعض — أو سيب الخانتين فاضيين لحساب المواد الجديدة بس.');
    }
    var pg = hasPrevGpa ? eduRange(prevGpa, 'المعدل التراكمي السابق', 0, 4) : 0;
    var pc = hasPrevCredits ? eduNum(prevCredits, 'الساعات السابقة') : 0;
    if (hasPrevCredits && (pc <= 0 || pc > 1000)) err('الساعات السابقة لازم تكون أكبر من صفر وبحد أقصى 1,000.');
    var lines = eduLines(subjectsText, 'المواد المتوقعة وساعاتها ونقاطها', 60);
    var subjects = lines.map(function (line, idx) {
      var parts = eduSplit(line);
      if (parts.length !== 3) {
        err('السطر ' + (idx + 1) + ': اكتبه بالشكل ده — اسم المادة، الساعات المعتمدة، النقاط المتوقعة من 4. مثال: فيزياء، 3، 3.7');
      }
      var name = eduName(parts[0], 'اسم المادة', idx + 1);
      var credits = eduNum(parts[1], 'ساعات «' + name + '»');
      if (credits <= 0 || credits > 30) err('السطر ' + (idx + 1) + ': ساعات «' + name + '» لازم تكون أكبر من صفر وبحد أقصى 30.');
      var points = eduRange(parts[2], 'نقاط «' + name + '» المتوقعة', 0, 4);
      return { name: name, credits: credits, points: points, weighted: credits * points };
    });
    var newCredits = 0, newWeighted = 0;
    subjects.forEach(function (s) { newCredits += s.credits; newWeighted += s.weighted; });
    var totalCredits = pc + newCredits;
    var estimated = (pg * pc + newWeighted) / totalCredits;
    var hasTarget = !(targetGpa == null || String(targetGpa).trim() === '');
    var target = hasTarget ? eduRange(targetGpa, 'المعدل التراكمي المستهدف', 0, 4) : null;
    var requiredAvg = null, targetFeasible = null;
    if (target != null) {
      requiredAvg = (target * totalCredits - pg * pc) / newCredits;
      targetFeasible = requiredAvg <= 4;
    }
    return {
      subjects: subjects, prevGpa: hasPrevGpa ? pg : null, prevCredits: pc,
      newCredits: newCredits, termGpa: newWeighted / newCredits,
      totalCredits: totalCredits, estimatedCumulative: estimated,
      targetGpa: target, requiredAvgPoints: requiredAvg, targetFeasible: targetFeasible
    };
  }

  var EDU_SPACED_PLANS = {
    standard: { label: 'قياسية', intervals: [0, 1, 3, 7, 14, 30, 60] },
    intensive: { label: 'مكثفة (قبل امتحان قريب)', intervals: [0, 1, 2, 4, 7, 10, 14] },
    light: { label: 'خفيفة (طويلة المدى)', intervals: [0, 2, 7, 21, 45, 90] }
  };
  function spacedRepetitionSchedule(topic, startDateIso, planKey) {
    var title = String(topic == null ? '' : topic).trim();
    if (!title) err('اكتب موضوع أو درس المراجعة الأول.');
    if (title.length > 200) err('اسم الموضوع طويل زيادة — الحد الأقصى 200 حرف.');
    var plan = EDU_SPACED_PLANS[planKey];
    if (!plan) err('اختر خطة المراجعة من القائمة.');
    var start = eduParseDate(startDateIso, 'تاريخ أول مذاكرة');
    var sessions = plan.intervals.map(function (offset, i) {
      var date = eduAddDays(start, offset);
      return {
        session: i + 1, offsetDays: offset, date: date, iso: eduIsoDate(date),
        label: offset === 0 ? 'المذاكرة الأولى' : 'مراجعة بعد ' + offset + (offset === 1 ? ' يوم' : ' أيام')
      };
    });
    return { topic: title, plan: planKey, planLabel: plan.label, start: start, sessions: sessions };
  }

  var EDU_VERB_FORMS = [
    ['be', 'was/were', 'been', 'يكون'], ['have', 'had', 'had', 'يملك / عنده'],
    ['do', 'did', 'done', 'يفعل'], ['go', 'went', 'gone', 'يذهب'],
    ['come', 'came', 'come', 'يأتي'], ['see', 'saw', 'seen', 'يرى'],
    ['take', 'took', 'taken', 'يأخذ'], ['give', 'gave', 'given', 'يعطي'],
    ['get', 'got', 'got/gotten', 'يحصل على'], ['make', 'made', 'made', 'يصنع'],
    ['say', 'said', 'said', 'يقول'], ['know', 'knew', 'known', 'يعرف'],
    ['think', 'thought', 'thought', 'يفكر / يعتقد'], ['teach', 'taught', 'taught', 'يعلّم'],
    ['learn', 'learned/learnt', 'learned/learnt', 'يتعلم'], ['write', 'wrote', 'written', 'يكتب'],
    ['read', 'read', 'read', 'يقرأ'], ['speak', 'spoke', 'spoken', 'يتحدث'],
    ['eat', 'ate', 'eaten', 'يأكل'], ['drink', 'drank', 'drunk', 'يشرب'],
    ['run', 'ran', 'run', 'يجري'], ['swim', 'swam', 'swum', 'يسبح'],
    ['buy', 'bought', 'bought', 'يشتري'], ['bring', 'brought', 'brought', 'يحضر / يجلب'],
    ['begin', 'began', 'begun', 'يبدأ'], ['break', 'broke', 'broken', 'يكسر'],
    ['choose', 'chose', 'chosen', 'يختار'], ['drive', 'drove', 'driven', 'يقود'],
    ['forget', 'forgot', 'forgotten', 'ينسى'], ['grow', 'grew', 'grown', 'ينمو / يكبر'],
    ['leave', 'left', 'left', 'يغادر / يترك'], ['lose', 'lost', 'lost', 'يخسر / يفقد'],
    ['meet', 'met', 'met', 'يقابل'], ['pay', 'paid', 'paid', 'يدفع'],
    ['sell', 'sold', 'sold', 'يبيع'], ['send', 'sent', 'sent', 'يرسل'],
    ['sit', 'sat', 'sat', 'يجلس'], ['stand', 'stood', 'stood', 'يقف'],
    ['tell', 'told', 'told', 'يخبر'], ['win', 'won', 'won', 'يفوز'],
    ['sleep', 'slept', 'slept', 'ينام'], ['feel', 'felt', 'felt', 'يشعر'],
    ['find', 'found', 'found', 'يجد'], ['keep', 'kept', 'kept', 'يحتفظ / يستمر']
  ].map(function (row) {
    return { base: row[0], past: row[1], participle: row[2], meaning: row[3] };
  });
  function englishVerbForms(query) {
    var q = String(query == null ? '' : query).trim().toLowerCase();
    if (q.length > 50) err('كلمة البحث طويلة زيادة — اكتب فعلًا واحدًا بالإنجليزية.');
    if (!q || q === 'all' || q === 'الكل') {
      return { query: q, matches: EDU_VERB_FORMS.slice(), regularGuess: null, total: EDU_VERB_FORMS.length };
    }
    if (!/^[a-z][a-z'-]*$/.test(q)) err('اكتب الفعل بالإنجليزية بحروف لاتينية، مثال: go أو teach — أو سيبها فاضية لعرض الكل.');
    var matches = EDU_VERB_FORMS.filter(function (v) {
      return v.base === q || v.past.split('/').indexOf(q) >= 0 || v.participle.split('/').indexOf(q) >= 0;
    });
    var regularGuess = null;
    if (!matches.length) {
      var past;
      if (/[^aeiou]y$/.test(q)) past = q.slice(0, -1) + 'ied';
      else if (/e$/.test(q)) past = q + 'd';
      else if (/[^aeiou][aeiou][^aeiouwxy]$/.test(q) && q.length <= 5) past = q + q.charAt(q.length - 1) + 'ed';
      else past = q + 'ed';
      regularGuess = { base: q, past: past, participle: past, meaning: '' };
    }
    return { query: q, matches: matches, regularGuess: regularGuess, total: EDU_VERB_FORMS.length };
  }

  function multiplicationTableGenerate(number, upTo) {
    var upto = eduInt(upTo == null || String(upTo).trim() === '' ? 12 : upTo, 'لحد رقم كام', 1, 100);
    var n = (number == null || String(number).trim() === '' || String(number).trim() === '0')
      ? 0 : eduInt(number, 'جدول رقم كام', 1, 100);
    var tables = [];
    var from = n || 1, to = n || 12;
    for (var t = from; t <= to; t++) {
      var rows = [];
      for (var i = 1; i <= upto; i++) rows.push({ a: t, b: i, result: t * i });
      tables.push({ number: t, rows: rows });
    }
    var text = tables.map(function (table) {
      return 'جدول ضرب ' + table.number + ':\n' + table.rows.map(function (r) {
        return r.a + ' × ' + r.b + ' = ' + r.result;
      }).join('\n');
    }).join('\n\n');
    return { number: n, upTo: upto, tables: tables, text: text };
  }

  function eduGcd(a, b) { return b === 0 ? a : eduGcd(b, a % b); }
  function fractionVisualize(numerator, denominator) {
    var numr = eduInt(numerator, 'البسط', -100000, 100000);
    var den = eduInt(denominator, 'المقام', -100000, 100000);
    if (den === 0) err('المقام مينفعش يكون صفر — الكسر على صفر غير معرّف.');
    if (den < 0) { den = -den; numr = -numr; }
    var g = eduGcd(Math.abs(numr), den) || 1;
    var simpleNum = numr / g, simpleDen = den / g;
    var value = numr / den;
    var whole = Math.trunc(value);
    var remNum = Math.abs(simpleNum) % simpleDen;
    var equivalents = [2, 3, 4, 5].map(function (k) {
      return { numerator: simpleNum * k, denominator: simpleDen * k };
    });
    /* 20-cell bar of the fractional part (full bars for whole units up to 5) */
    var fracPart = Math.abs(value) - Math.floor(Math.abs(value));
    var filled = Math.round(fracPart * 20);
    var bar = '';
    for (var i = 0; i < 20; i++) bar += i < filled ? '█' : '░';
    var cells = Math.min(simpleDen, 60);
    var filledCells = Math.round(Math.abs(simpleNum) / simpleDen * cells);
    var rects = '';
    var cellW = 560 / cells;
    for (var c = 0; c < cells; c++) {
      rects += '<rect x="' + (20 + c * cellW).toFixed(1) + '" y="30" width="' + Math.max(1, cellW - 2).toFixed(1) +
        '" height="60" rx="4" fill="' + (c < filledCells ? '#12AFA5' : '#E8E2D4') + '"/>';
    }
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="140" viewBox="0 0 600 140">' +
      '<rect width="600" height="140" fill="#FAF7F3"/>' + rects +
      '<text x="300" y="122" font-family="sans-serif" font-size="22" text-anchor="middle" fill="#142B3A">' +
      simpleNum + '/' + simpleDen + ' = ' + fmt(value, 4) + '</text></svg>';
    return {
      numerator: numr, denominator: den,
      simplified: { numerator: simpleNum, denominator: simpleDen },
      isSimplified: g === 1, gcd: g, value: value, percent: value * 100,
      mixed: remNum === 0 ? null : { whole: whole, numerator: (numr < 0 ? -remNum : remNum), denominator: simpleDen },
      equivalents: equivalents, bar: bar, filledCells: filled, svg: svg
    };
  }

  function examScoreNeeded(obtained, maxSoFar, finalMax, targetPercent) {
    var got = eduNum(obtained, 'درجاتك الحالية');
    var soFar = eduNum(maxSoFar, 'الدرجة الكاملة لحد دلوقتي');
    var fin = eduNum(finalMax, 'درجة الامتحان النهائي الكاملة');
    var target = eduRange(targetPercent, 'النسبة المستهدفة', 0, 100);
    if (soFar < 0 || soFar > 100000) err('الدرجة الكاملة لحد دلوقتي لازم تكون صفر أو أكتر.');
    if (got < 0 || got > soFar) err('درجاتك الحالية (' + fmt(got) + ') لازم تكون بين صفر والدرجة الكاملة لحد دلوقتي (' + fmt(soFar) + ').');
    if (fin <= 0 || fin > 100000) err('درجة الامتحان النهائي لازم تكون أكبر من صفر.');
    var totalMax = soFar + fin;
    var needed = target / 100 * totalMax - got;
    var neededPercent = needed / fin * 100;
    var status = needed <= 0 ? 'already' : needed > fin ? 'impossible' : 'possible';
    return {
      obtained: got, maxSoFar: soFar, finalMax: fin, totalMax: totalMax,
      targetPercent: target, needed: Math.max(0, needed),
      neededPercentOfFinal: Math.max(0, neededPercent),
      maxPossiblePercent: (got + fin) / totalMax * 100,
      currentPercentOfTotal: got / totalMax * 100,
      status: status
    };
  }

  function quranMemorizationSchedule(mode, total, perDay, startDateIso, daysPerWeek) {
    if (mode !== 'pages' && mode !== 'ayahs') err('اختر وحدة الحفظ: صفحات أو آيات.');
    var unit = mode === 'pages' ? 'صفحة' : 'آية';
    var totalUnits = eduInt(total, 'إجمالي ' + (mode === 'pages' ? 'الصفحات' : 'الآيات'), 1, 100000);
    var daily = eduNum(perDay, 'مقدار الحفظ اليومي');
    if (daily <= 0 || daily > totalUnits) err('مقدار الحفظ اليومي لازم يكون أكبر من صفر وميزيدش عن الإجمالي.');
    var studyDaysPerWeek = eduInt(daysPerWeek == null || String(daysPerWeek).trim() === '' ? 6 : daysPerWeek,
      'أيام الحفظ في الأسبوع', 1, 7);
    var start = eduParseDate(startDateIso, 'تاريخ بداية الحفظ');
    var studyDaysNeeded = Math.ceil(totalUnits / daily);
    if (studyDaysNeeded > 365 * 30) err('الخطة دي أطول من 30 سنة بالمقدار اليومي ده — زوّد المقدار اليومي.');
    /* walk the calendar: study on the first N days of each 7-day block
       starting from the start date, rest the remainder */
    var date = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    var done = 0, calendarDays = 0, finish = null;
    var milestones = [];
    var nextMilestoneAt = Math.ceil(totalUnits / 10);
    while (done < studyDaysNeeded) {
      var dayInBlock = calendarDays % 7;
      if (dayInBlock < studyDaysPerWeek) {
        done += 1;
        var cumulative = Math.min(totalUnits, Math.round(done * daily * 100) / 100);
        if (cumulative >= nextMilestoneAt && done < studyDaysNeeded) {
          milestones.push({ percent: Math.round(cumulative / totalUnits * 100),
            cumulative: cumulative, date: new Date(date), iso: eduIsoDate(date) });
          nextMilestoneAt += Math.ceil(totalUnits / 10);
        }
        if (done >= studyDaysNeeded) finish = new Date(date);
      }
      calendarDays += 1;
      date = eduAddDays(date, 1);
    }
    return {
      mode: mode, unit: unit, total: totalUnits, perDay: daily,
      daysPerWeek: studyDaysPerWeek, start: start, finish: finish,
      finishIso: eduIsoDate(finish), studyDaysNeeded: studyDaysNeeded,
      calendarDays: calendarDays, milestones: milestones
    };
  }
  /* ================= batch 400: edu ================= */

  function edu400Text(value, what, max, required) {
    var s = String(value == null ? '' : value).trim();
    if (required && !s) err('اكتب ' + what + ' الأول.');
    if (s.length > max) err(what + ' طويل زيادة — الحد الأقصى ' + fmt(max, 0) + ' حرف.');
    return s;
  }
  function edu400Lines(text, what, maxLines) {
    return eduLines(text, what, maxLines || 30).map(function (l) {
      return l.replace(/^[-•*]\s*/, '');
    });
  }

  /* ---- international grade converter (approximate, declared) ---- */
  function internationalGradeConvert(system, value) {
    var percent = null, sourceLabel = '';
    if (system === 'percent') {
      percent = eduRange(value, 'النسبة المئوية', 0, 100);
      sourceLabel = 'نسبة مئوية';
    } else if (system === 'gpa4') {
      var gpa = eduRange(value, 'المعدل من 4', 0, 4);
      percent = gpa / 4 * 100;
      sourceLabel = 'GPA من 4';
    } else if (system === 'french20') {
      var fr = eduRange(value, 'الدرجة الفرنسية من 20', 0, 20);
      percent = fr / 20 * 100;
      sourceLabel = 'فرنسي من 20';
    } else if (system === 'german6') {
      var de = eduRange(value, 'الدرجة الألمانية', 1, 6);
      /* modified Bavarian-style linear mapping: 1.0 at 100%, 4.0 at 50% */
      percent = de <= 4 ? 100 - (de - 1) * 50 / 3 : Math.max(0, 50 - (de - 4) * 25);
      sourceLabel = 'ألماني من 1 (الأفضل) لـ6';
    } else if (system === 'uk') {
      var uk = edu400Text(value, 'تقدير الشرف البريطاني', 30, true).toLowerCase()
        .replace(/\s+/g, '');
      var ukMap = {
        'first': 75, '1st': 75, 'الأولى': 75,
        '2:1': 65, 'upper-second': 65, 'الثانيةالعليا': 65,
        '2:2': 55, 'lower-second': 55, 'الثانيةالدنيا': 55,
        'third': 45, '3rd': 45, 'الثالثة': 45,
        'pass': 42, 'ناجح': 42, 'fail': 30, 'راسب': 30
      };
      if (ukMap[uk] == null) {
        err('اكتب تقدير الشرف البريطاني بصيغة معروفة: First أو 2:1 أو 2:2 أو Third أو Pass.');
      }
      percent = ukMap[uk];
      sourceLabel = 'شرف بريطاني (منتصف النطاق تقريبيًا)';
    } else {
      err('اختر نظام الدرجات اللي هتحوّل منه من القائمة.');
    }
    var band = eduGradeBand(percent);
    var german = percent >= 50 ? 1 + (100 - percent) * 3 / 50
      : Math.min(6, 4 + (50 - percent) / 25);
    var ukBand = percent >= 70 ? 'First (الأولى)' : percent >= 60 ? '2:1 (الثانية العليا)'
      : percent >= 50 ? '2:2 (الثانية الدنيا)' : percent >= 40 ? 'Third (الثالثة)'
      : 'أقل من حد النجاح البريطاني الشائع (40%)';
    return {
      system: system, sourceLabel: sourceLabel, percent: percent,
      gpa4: percent / 100 * 4, french20: percent / 100 * 20, german6: german,
      ukBand: ukBand, letter: band.letter, arabicBand: band.arabic
    };
  }

  /* ---- English vocabulary quiz ---- */
  var EDU_VOCAB_BANK = {
    easy: [
      ['apple', 'تفاحة'], ['book', 'كتاب'], ['water', 'ماء'], ['school', 'مدرسة'],
      ['friend', 'صديق'], ['house', 'بيت'], ['sun', 'شمس'], ['cat', 'قطة'],
      ['happy', 'سعيد'], ['big', 'كبير'], ['fast', 'سريع'], ['morning', 'صباح'],
      ['teacher', 'معلّم'], ['city', 'مدينة'], ['food', 'طعام'], ['love', 'حب']
    ],
    medium: [
      ['journey', 'رحلة'], ['decide', 'يقرر'], ['improve', 'يُحسّن'], ['borrow', 'يستعير'],
      ['knowledge', 'معرفة'], ['environment', 'بيئة'], ['available', 'متاح'], ['remember', 'يتذكّر'],
      ['difficult', 'صعب'], ['important', 'مهم'], ['language', 'لغة'], ['practice', 'ممارسة'],
      ['question', 'سؤال'], ['result', 'نتيجة'], ['success', 'نجاح'], ['future', 'مستقبل']
    ],
    hard: [
      ['inevitable', 'حتمي لا مفر منه'], ['ambiguous', 'غامض يحتمل أكثر من معنى'],
      ['reluctant', 'متردد غير راغب'], ['substantial', 'كبير / جوهري'],
      ['meticulous', 'دقيق جدًا في التفاصيل'], ['resilient', 'قادر على التعافي والصمود'],
      ['thorough', 'شامل ودقيق'], ['consequence', 'عاقبة / نتيجة مترتبة'],
      ['inefficient', 'غير كفء'], ['perspective', 'وجهة نظر / منظور'],
      ['significant', 'مهم / ذو دلالة'], ['temporary', 'مؤقت'],
      ['persistent', 'مثابر لا يستسلم'], ['crucial', 'حاسم / بالغ الأهمية'],
      ['adequate', 'كافٍ'], ['vivid', 'واضح وحيوي']
    ]
  };
  function englishVocabQuizGenerate(level, count) {
    var bank = EDU_VOCAB_BANK[level];
    if (!bank) err('اختر مستوى المفردات من القائمة.');
    var seen = {}, uniq = [];
    bank.forEach(function (pair) {
      if (!seen[pair[0]]) { seen[pair[0]] = true; uniq.push(pair); }
    });
    var n = eduInt(count == null || String(count).trim() === '' ? 10 : count, 'عدد الأسئلة', 1, 30);
    if (n > uniq.length) n = uniq.length;
    var picked = eduShuffle(uniq).slice(0, n);
    var questions = picked.map(function (pair) {
      var distractors = eduShuffle(uniq.filter(function (p) { return p[0] !== pair[0]; }))
        .slice(0, 3).map(function (p) { return p[1]; });
      var options = eduShuffle([pair[1]].concat(distractors));
      return {
        word: pair[0], answer: pair[1], options: options,
        text: 'ما معنى كلمة «' + pair[0] + '»؟'
      };
    });
    return { level: level, questions: questions, count: questions.length };
  }

  /* ---- Arabic grammar quiz ---- */
  var EDU_GRAMMAR_BANK = [
    { q: 'ما إعراب كلمة «العلمُ» في جملة: العلمُ نافعٌ؟', options: ['مبتدأ مرفوع', 'خبر مرفوع', 'فاعل مرفوع', 'مفعول به منصوب'], answer: 'مبتدأ مرفوع', why: 'الجملة اسمية تبدأ باسم مرفوع هو المبتدأ، و«نافعٌ» خبره.' },
    { q: 'ما إعراب كلمة «نافعٌ» في جملة: العلمُ نافعٌ؟', options: ['خبر مرفوع', 'مبتدأ مرفوع', 'نعت مرفوع', 'حال منصوبة'], answer: 'خبر مرفوع', why: '«نافعٌ» أخبرت عن المبتدأ «العلمُ» فهي خبر مرفوع.' },
    { q: 'ما إعراب كلمة «الطالبُ» في جملة: كتبَ الطالبُ الدرسَ؟', options: ['فاعل مرفوع', 'مبتدأ مرفوع', 'مفعول به منصوب', 'مضاف إليه مجرور'], answer: 'فاعل مرفوع', why: 'الطالب هو من قام بفعل الكتابة، فهو فاعل مرفوع.' },
    { q: 'ما إعراب كلمة «الدرسَ» في جملة: كتبَ الطالبُ الدرسَ؟', options: ['مفعول به منصوب', 'فاعل مرفوع', 'خبر منصوب', 'تمييز منصوب'], answer: 'مفعول به منصوب', why: 'الدرس هو ما وقع عليه فعل الكتابة، فهو مفعول به منصوب.' },
    { q: 'ما نوع كلمة «إنَّ» في جملة: إنَّ العلمَ نافعٌ؟', options: ['حرف ناسخ ينصب المبتدأ ويرفع الخبر', 'حرف جر', 'فعل ماضٍ', 'أداة استفهام'], answer: 'حرف ناسخ ينصب المبتدأ ويرفع الخبر', why: '«إنَّ» من أخوات إنَّ: تنصب اسمها وترفع خبرها.' },
    { q: 'ما إعراب كلمة «العلمَ» في جملة: إنَّ العلمَ نافعٌ؟', options: ['اسم إنَّ منصوب', 'مبتدأ مرفوع', 'مفعول به منصوب', 'خبر إنَّ مرفوع'], answer: 'اسم إنَّ منصوب', why: 'دخلت «إنَّ» على الجملة الاسمية فنصبت المبتدأ وصار اسمها.' },
    { q: 'ما إعراب كلمة «مجتهدًا» في جملة: كان الطالبُ مجتهدًا؟', options: ['خبر كان منصوب', 'حال منصوبة', 'مفعول به منصوب', 'نعت منصوب'], answer: 'خبر كان منصوب', why: '«كان» ترفع اسمها وتنصب خبرها، و«مجتهدًا» خبرها.' },
    { q: 'ما علامة رفع جمع المذكر السالم؟', options: ['الواو', 'الألف', 'الضمة', 'ثبوت النون'], answer: 'الواو', why: 'جمع المذكر السالم يُرفع بالواو ويُنصب ويُجر بالياء.' },
    { q: 'ما علامة نصب المثنى؟', options: ['الياء', 'الألف', 'الفتحة', 'الكسرة'], answer: 'الياء', why: 'المثنى يُرفع بالألف ويُنصب ويُجر بالياء.' },
    { q: 'ما إعراب كلمة «المدرسةِ» في جملة: ذهبتُ إلى المدرسةِ؟', options: ['اسم مجرور بحرف الجر', 'مفعول به منصوب', 'مضاف إليه مجرور', 'فاعل مرفوع'], answer: 'اسم مجرور بحرف الجر', why: '«إلى» حرف جر، وما بعده اسم مجرور.' },
    { q: 'ما إعراب كلمة «الكتابِ» في جملة: غلافُ الكتابِ جميلٌ؟', options: ['مضاف إليه مجرور', 'اسم مجرور بحرف الجر', 'نعت مجرور', 'خبر مرفوع'], answer: 'مضاف إليه مجرور', why: '«غلافُ» مضاف و«الكتابِ» مضاف إليه مجرور دائمًا.' },
    { q: 'ما نوع الجملة: «الشمسُ مشرقةٌ»؟', options: ['جملة اسمية', 'جملة فعلية', 'جملة شرطية', 'جملة استفهامية'], answer: 'جملة اسمية', why: 'بدأت باسم، فهي جملة اسمية من مبتدأ وخبر.' },
    { q: 'ما نوع الجملة: «شرقتِ الشمسُ»؟', options: ['جملة فعلية', 'جملة اسمية', 'جملة تعجبية', 'جملة نداء'], answer: 'جملة فعلية', why: 'بدأت بفعل، فهي جملة فعلية من فعل وفاعل.' },
    { q: 'ما إعراب كلمة «مسرعًا» في جملة: جاء الطالبُ مسرعًا؟', options: ['حال منصوبة', 'مفعول به منصوب', 'خبر منصوب', 'تمييز منصوب'], answer: 'حال منصوبة', why: '«مسرعًا» بيّنت هيئة الطالب وقت المجيء، فهي حال منصوبة.' },
    { q: 'ما إعراب كلمة «كتابًا» في جملة: قرأتُ عشرين كتابًا؟', options: ['تمييز منصوب', 'مفعول به منصوب', 'حال منصوبة', 'مفعول مطلق منصوب'], answer: 'تمييز منصوب', why: '«كتابًا» أزالت إبهام العدد «عشرين»، فهي تمييز منصوب.' },
    { q: 'ما إعراب كلمة «اجتهادًا» في جملة: اجتهدتُ اجتهادًا كبيرًا؟', options: ['مفعول مطلق منصوب', 'حال منصوبة', 'مفعول به منصوب', 'نعت منصوب'], answer: 'مفعول مطلق منصوب', why: '«اجتهادًا» مصدر من جنس الفعل «اجتهدتُ»، فهو مفعول مطلق.' },
    { q: 'ما إعراب كلمة «احترامًا» في جملة: وقفتُ احترامًا للمعلم؟', options: ['مفعول لأجله منصوب', 'حال منصوبة', 'مفعول مطلق منصوب', 'تمييز منصوب'], answer: 'مفعول لأجله منصوب', why: '«احترامًا» بيّنت سبب الوقوف، فهي مفعول لأجله.' },
    { q: 'ما علامة جزم الفعل المضارع صحيح الآخر؟', options: ['السكون', 'حذف النون', 'حذف حرف العلة', 'الفتحة'], answer: 'السكون', why: 'المضارع صحيح الآخر يُجزم بالسكون، مثل: لم يكتبْ.' },
    { q: 'ما إعراب الفعل «يكتبْ» في جملة: لم يكتبْ الطالبُ؟', options: ['فعل مضارع مجزوم بلم', 'فعل مضارع مرفوع', 'فعل مضارع منصوب', 'فعل أمر مبني'], answer: 'فعل مضارع مجزوم بلم', why: '«لم» حرف نفي وجزم، فيُجزم المضارع بعدها بالسكون.' },
    { q: 'ما إعراب كلمة «يا» في جملة: يا طالبُ اجتهدْ؟', options: ['أداة نداء', 'حرف جر', 'أداة استفهام', 'حرف ناسخ'], answer: 'أداة نداء', why: '«يا» أشهر أدوات النداء، و«طالبُ» منادى.' },
    { q: 'ما نوع كلمة «هو» في جملة: هو مجتهدٌ؟', options: ['ضمير منفصل', 'اسم إشارة', 'اسم موصول', 'حرف جر'], answer: 'ضمير منفصل', why: '«هو» ضمير منفصل للغائب، ويُعرب هنا مبتدأ.' },
    { q: 'ما إعراب كلمة «هذا» في جملة: هذا كتابٌ مفيدٌ؟', options: ['اسم إشارة مبني في محل رفع مبتدأ', 'ضمير منفصل', 'اسم موصول', 'خبر مرفوع'], answer: 'اسم إشارة مبني في محل رفع مبتدأ', why: '«هذا» اسم إشارة للمفرد المذكر، ووقع مبتدأ.' },
    { q: 'ما جمع كلمة «كتاب» جمع تكسير؟', options: ['كُتُب', 'كتابون', 'كتابات', 'كُتّاب'], answer: 'كُتُب', why: '«كُتُب» جمع تكسير لأن صورة المفرد تغيرت، أما «كُتّاب» فجمع «كاتب».' },
    { q: 'ما ضد كلمة «واسع»؟', options: ['ضيّق', 'كبير', 'طويل', 'عميق'], answer: 'ضيّق', why: 'ضد «واسع» هو «ضيّق».' }
  ];
  function arabicGrammarQuizGenerate(count) {
    var n = eduInt(count == null || String(count).trim() === '' ? 10 : count, 'عدد الأسئلة', 1, 30);
    if (n > EDU_GRAMMAR_BANK.length) n = EDU_GRAMMAR_BANK.length;
    var picked = eduShuffle(EDU_GRAMMAR_BANK).slice(0, n);
    var questions = picked.map(function (item) {
      return {
        text: item.q, answer: item.answer, options: eduShuffle(item.options),
        explanation: item.why
      };
    });
    return { questions: questions, count: questions.length, bankSize: EDU_GRAMMAR_BANK.length };
  }
  function quizCheckAnswer(question, chosen) {
    if (!question || typeof question.answer !== 'string') err('مفيش سؤال للتصحيح.');
    var given = String(chosen == null ? '' : chosen).trim();
    if (!given) err('اختر إجابة الأول.');
    return { given: given, answer: question.answer, correct: given === question.answer };
  }

  /* ---- shared interactive MCQ runner for the quiz tools ---- */
  function eduQuizCustomRun(ctx, v, config) {
    var st = config.state;
    var signature = config.signature(v);
    if (st.signature !== signature) {
      st.signature = signature; st.questions = null; st.index = 0;
      st.correct = 0; st.answered = 0; st.phase = 'ready'; st.log = [];
    }
    if (st.cleanupFor !== ctx.previewEl) {
      st.cleanupFor = ctx.previewEl;
      ctx.onCleanup(function () { /* no timers; state stays for resume */ });
    }
    function summaryText() {
      var lines = [config.title + ': ' + st.correct + ' صح من ' + st.answered +
        (st.questions ? ' (من ' + st.questions.length + ' سؤال)' : ''), ''];
      return lines.concat(st.log).join('\n');
    }
    var box = ctx.el('div', 'tools-interactive');
    var hint = ctx.el('p', null, '');
    var questionEl = ctx.el('p', null, '');
    var optionsEl = ctx.el('div', 'row');
    var statusEl = ctx.el('p', null, '');
    var row = ctx.el('div', 'row');
    var mainBtn = ctx.el('button', 'btn', ''); mainBtn.type = 'button';
    function current() { return st.questions ? st.questions[st.index] : null; }
    function renderOptions() {
      optionsEl.replaceChildren();
      if (st.phase !== 'asking' && st.phase !== 'feedback') return;
      current().options.forEach(function (option) {
        var btn = ctx.el('button', 'btn btn-ghost', option);
        btn.type = 'button';
        btn.disabled = st.phase !== 'asking';
        btn.addEventListener('click', function () { answer(option); });
        optionsEl.appendChild(btn);
      });
    }
    function render() {
      if (st.phase === 'ready') {
        hint.textContent = 'اضغط «ابدأ الاختبار» وهتظهر الأسئلة واحد واحد مع تصحيح فوري.';
        questionEl.textContent = '';
        mainBtn.textContent = 'ابدأ الاختبار';
        statusEl.textContent = 'لسه مبدأتش.';
      } else if (st.phase === 'asking') {
        hint.textContent = 'السؤال ' + (st.index + 1) + ' من ' + st.questions.length + ' — اختر إجابة.';
        questionEl.textContent = current().text;
        mainBtn.textContent = 'ابدأ من جديد';
        statusEl.textContent = 'صح لحد دلوقتي: ' + st.correct + ' من ' + st.answered;
      } else if (st.phase === 'feedback') {
        hint.textContent = 'السؤال ' + (st.index + 1) + ' من ' + st.questions.length;
        questionEl.textContent = current().text;
        mainBtn.textContent = st.index + 1 >= st.questions.length ? 'شوف النتيجة' : 'السؤال اللي بعده';
      } else {
        hint.textContent = 'خلصت الاختبار — النتيجة تحت، وتقدر تبدأ من جديد بأسئلة مختلفة.';
        questionEl.textContent = st.correct + ' / ' + st.questions.length;
        mainBtn.textContent = 'ابدأ من جديد';
        statusEl.textContent = 'تم.';
      }
      renderOptions();
    }
    function start() {
      var quiz = config.generate(v);
      st.questions = quiz.questions;
      st.index = 0; st.correct = 0; st.answered = 0; st.log = [];
      st.phase = 'asking';
      statusEl.textContent = '';
      render();
      ctx.setResult({ text: config.title + ' شغال — جاوب سؤال سؤال فوق والتصحيح فوري.', filename: config.filename });
    }
    function answer(option) {
      try {
        ctx.clearError();
        var q = current();
        var check = quizCheckAnswer(q, option);
        st.answered += 1;
        if (check.correct) st.correct += 1;
        st.log.push((st.index + 1) + ') ' + q.text + ' — الإجابة الصحيحة: ' + q.answer +
          (check.correct ? ' ✓' : ' ✗ — إجابتك: ' + check.given) +
          (q.explanation ? '\n   ' + q.explanation : ''));
        st.phase = 'feedback';
        render();
        statusEl.textContent = check.correct
          ? 'صح! أحسنت.' + (q.explanation ? ' ' + q.explanation : '')
          : 'مش صح — الإجابة الصحيحة: ' + q.answer + '.' + (q.explanation ? ' ' + q.explanation : '');
        ctx.setResult({ text: summaryText(), filename: config.filename });
      } catch (e) { ctx.showError(e.message); }
    }
    mainBtn.addEventListener('click', function () {
      try {
        ctx.clearError();
        if (st.phase === 'feedback') {
          if (st.index + 1 >= st.questions.length) {
            st.phase = 'done';
            render();
            ctx.setResult({ text: summaryText(), filename: config.filename });
          } else {
            st.index += 1;
            st.phase = 'asking';
            render();
          }
          return;
        }
        start();
      } catch (e) { ctx.showError(e.message); }
    });
    row.appendChild(mainBtn);
    box.appendChild(hint); box.appendChild(questionEl); box.appendChild(optionsEl);
    box.appendChild(statusEl); box.appendChild(row);
    ctx.previewEl.replaceChildren(box);
    render();
    if (st.phase === 'ready') {
      ctx.setResult({ text: config.title + ': اضغط «ابدأ الاختبار» فوق وابدأ الحل.', filename: config.filename });
    }
  }
  var vocabQuizState = { signature: null, cleanupFor: null };
  var grammarQuizState = { signature: null, cleanupFor: null };
  var fractionsQuizState = { signature: null, cleanupFor: null };

  /* ---- university admission estimate (manual inputs only) ---- */
  function admissionChanceEstimate(myPercent, cutoffPercent, seats, myRank) {
    var mine = eduRange(myPercent, 'نسبتك', 0, 100);
    var cutoff = eduRange(cutoffPercent, 'الحد الأدنى اللي بتدخله بنفسك', 0, 100);
    var seatCount = (seats == null || String(seats).trim() === '') ? null
      : eduInt(seats, 'عدد المقاعد', 1, 10000000);
    var rank = (myRank == null || String(myRank).trim() === '') ? null
      : eduInt(myRank, 'ترتيبك', 1, 10000000);
    var gap = mine - cutoff;
    var status = gap >= 2 ? 'above' : gap >= 0 ? 'close-above' : gap >= -2 ? 'close-below' : 'below';
    var statusText = {
      'above': 'نسبتك أعلى من الحد اللي دخلته بهامش مريح نسبيًا.',
      'close-above': 'نسبتك أعلى من الحد اللي دخلته بس بهامش صغير — المنافسة ممكن تحرك الحد.',
      'close-below': 'نسبتك أقل من الحد اللي دخلته بحاجة بسيطة — قريب، بس مش مضمون.',
      'below': 'نسبتك أقل من الحد اللي دخلته بفرق واضح — فكّر في بدائل أو تحسين النسبة.'
    }[status];
    var rankStatus = null;
    if (seatCount != null && rank != null) {
      rankStatus = rank <= seatCount
        ? 'ترتيبك (' + fmt(rank, 0) + ') جوه عدد المقاعد اللي دخلته (' + fmt(seatCount, 0) + ').'
        : 'ترتيبك (' + fmt(rank, 0) + ') بره عدد المقاعد اللي دخلته (' + fmt(seatCount, 0) + ') بفرق ' + fmt(rank - seatCount, 0) + '.';
    }
    return {
      myPercent: mine, cutoffPercent: cutoff, gap: gap, status: status,
      statusText: statusText, seats: seatCount, rank: rank, rankStatus: rankStatus,
      neededImprovement: gap < 0 ? -gap : 0
    };
  }

  /* ---- graduation project plan template ---- */
  function graduationProjectPlanTemplate(title, teamText, supervisor, weeks, field) {
    var projectTitle = edu400Text(title, 'عنوان المشروع', 200, true);
    var team = edu400Lines(teamText, 'أعضاء الفريق', 20);
    var sup = edu400Text(supervisor, 'المشرف', 120, false);
    var fieldText = edu400Text(field, 'مجال المشروع', 120, false);
    var totalWeeks = eduInt(weeks, 'مدة المشروع بالأسابيع', 2, 52);
    var phases = [
      { share: 0.15, title: 'اختيار الفكرة وتحديد المشكلة', tasks: [
        'صياغة المشكلة في فقرة واحدة واضحة', 'تحديد أهداف المشروع وحدوده (إيه داخل وإيه بره)',
        'اعتماد الفكرة من المشرف'] },
      { share: 0.20, title: 'الدراسات السابقة والبحث', tasks: [
        'جمع مراجع ومشاريع مشابهة وتوثيقها', 'مقارنة الحلول الموجودة ونقاط قوتها وضعفها',
        'تحديد الأدوات والتقنيات المستخدمة'] },
      { share: 0.15, title: 'التحليل والتصميم', tasks: [
        'كتابة المتطلبات الوظيفية وغير الوظيفية', 'تصميم الهيكل العام والواجهات أو النموذج',
        'تقسيم الشغل على الفريق بمسؤوليات واضحة'] },
      { share: 0.30, title: 'التنفيذ', tasks: [
        'بناء الأجزاء الأساسية أولًا ثم الإضافات', 'اجتماع أسبوعي قصير لمتابعة التقدم والمشاكل',
        'نسخ احتياطي مستمر للشغل'] },
      { share: 0.10, title: 'الاختبار والتحسين', tasks: [
        'اختبار كل جزء والسيناريوهات الأساسية', 'إصلاح الأخطاء وتجربة الاستخدام على مستخدم حقيقي',
        'قياس النتائج مقابل الأهداف'] },
      { share: 0.10, title: 'التوثيق والعرض', tasks: [
        'كتابة التقرير النهائي وتنسيقه', 'تجهيز العرض التقديمي والتدرب عليه',
        'تجهيز نسخة احتياطية وخطة بديلة ليوم المناقشة'] }
    ];
    var week = 1, plan = [];
    phases.forEach(function (phase, idx) {
      var span = idx === phases.length - 1 ? totalWeeks - week + 1
        : Math.max(1, Math.round(totalWeeks * phase.share));
      if (week + span - 1 > totalWeeks) span = totalWeeks - week + 1;
      if (span < 1) span = 1;
      plan.push({ title: phase.title, tasks: phase.tasks, fromWeek: week, toWeek: week + span - 1 });
      week += span;
    });
    var lines = ['مخطط مشروع تخرج (قالب) — ' + projectTitle, ''];
    if (fieldText) lines.push('المجال: ' + fieldText);
    lines.push('الفريق: ' + team.join('، '));
    if (sup) lines.push('المشرف: ' + sup);
    lines.push('المدة الكلية: ' + totalWeeks + ' أسبوع');
    plan.forEach(function (phase) {
      lines.push('', '## ' + phase.title + ' (أسبوع ' + phase.fromWeek +
        (phase.toWeek > phase.fromWeek ? '–' + phase.toWeek : '') + ')');
      phase.tasks.forEach(function (task) { lines.push('- [ ] ' + task); });
    });
    return {
      title: projectTitle, team: team, supervisor: sup, weeks: totalWeeks,
      phases: plan, text: lines.join('\n')
    };
  }

  /* ---- certificate + student card (canvas) ---- */
  function certificateData(name, achievement, issuer, dateText, style) {
    var person = edu400Text(name, 'اسم صاحب الشهادة', 80, true);
    var ach = edu400Text(achievement, 'الإنجاز أو الدورة', 200, true);
    var iss = edu400Text(issuer, 'الجهة المانحة', 100, false);
    var when = edu400Text(dateText, 'التاريخ', 60, false);
    var styleKey = String(style || 'navy');
    if (['navy', 'burgundy', 'green'].indexOf(styleKey) < 0) err('اختر قالب الشهادة من القائمة.');
    return { name: person, achievement: ach, issuer: iss, dateText: when, style: styleKey };
  }
  var EDU_CERT_STYLES = {
    navy: { frame: '#142B3A', accent: '#E9B85B', bg: '#FDFBF5', text: '#142B3A' },
    burgundy: { frame: '#701F3D', accent: '#C5A46D', bg: '#FAF7F3', text: '#481329' },
    green: { frame: '#14532D', accent: '#D9A441', bg: '#FDFBF5', text: '#14532D' }
  };
  function eduCanvasText(c, text, x, y, font, color, maxWidth) {
    c.font = font; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, x, y, maxWidth);
  }
  function certificateCustomRun(ctx, v) {
    var data = certificateData(v.name, v.achievement, v.issuer, v.dateText, v.style);
    var palette = EDU_CERT_STYLES[data.style];
    var canvas = document.createElement('canvas');
    canvas.width = 1600; canvas.height = 1131; /* A4 landscape ratio */
    var c = canvas.getContext('2d');
    c.fillStyle = palette.bg; c.fillRect(0, 0, canvas.width, canvas.height);
    c.strokeStyle = palette.frame; c.lineWidth = 10;
    c.strokeRect(40, 40, canvas.width - 80, canvas.height - 80);
    c.strokeStyle = palette.accent; c.lineWidth = 3;
    c.strokeRect(64, 64, canvas.width - 128, canvas.height - 128);
    c.fillStyle = palette.accent;
    [[64, 64], [canvas.width - 64, 64], [64, canvas.height - 64], [canvas.width - 64, canvas.height - 64]]
      .forEach(function (corner) {
        c.beginPath(); c.arc(corner[0], corner[1], 14, 0, Math.PI * 2); c.fill();
      });
    var cx = canvas.width / 2;
    eduCanvasText(c, 'شهادة تقدير', cx, 230, '800 92px Cairo, Tahoma, sans-serif', palette.frame, 1300);
    c.fillStyle = palette.accent; c.fillRect(cx - 160, 300, 320, 5);
    eduCanvasText(c, 'تُمنح هذه الشهادة إلى', cx, 390, '400 40px Cairo, Tahoma, sans-serif', palette.text, 1300);
    eduCanvasText(c, data.name, cx, 500, '800 84px Cairo, Tahoma, sans-serif', palette.frame, 1350);
    eduCanvasText(c, 'تقديرًا لـ' + data.achievement, cx, 620, '400 44px Cairo, Tahoma, sans-serif', palette.text, 1350);
    if (data.issuer) eduCanvasText(c, data.issuer, cx, 760, '700 42px Cairo, Tahoma, sans-serif', palette.text, 1300);
    if (data.dateText) eduCanvasText(c, data.dateText, cx, 850, '400 36px Cairo, Tahoma, sans-serif', palette.text, 1300);
    ctx.canvasToResult(canvas, 'image/png', '-certificate', null,
      'شهادة تقدير بقالب — راجع الاسم والإنجاز قبل الطباعة أو الإرسال. دي شهادة تقديرية من قالب، مش مستند رسمي معتمد.');
  }
  function studentIdCardData(name, school, grade, studentId, year) {
    var person = edu400Text(name, 'اسم الطالب', 80, true);
    var sch = edu400Text(school, 'اسم المدرسة أو الجهة', 100, true);
    var gr = edu400Text(grade, 'الصف أو المرحلة', 60, false);
    var sid = edu400Text(studentId, 'رقم الطالب', 40, false);
    var yr = edu400Text(year, 'العام الدراسي', 40, false);
    return { name: person, school: sch, grade: gr, studentId: sid, year: yr };
  }
  function studentIdCardCustomRun(ctx, v) {
    var data = studentIdCardData(v.name, v.school, v.grade, v.studentId, v.year);
    var canvas = document.createElement('canvas');
    canvas.width = 1012; canvas.height = 638; /* CR80 card ratio */
    var c = canvas.getContext('2d');
    c.fillStyle = '#FDFBF5'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#142B3A'; c.fillRect(0, 0, canvas.width, 150);
    c.fillStyle = '#E9B85B'; c.fillRect(0, 150, canvas.width, 8);
    eduCanvasText(c, data.school, canvas.width / 2, 60, '800 48px Cairo, Tahoma, sans-serif', '#FFFFFF', 920);
    eduCanvasText(c, 'بطاقة تعريف طالب', canvas.width / 2, 112, '400 34px Cairo, Tahoma, sans-serif', '#E9B85B', 920);
    c.strokeStyle = '#142B3A'; c.lineWidth = 3;
    c.strokeRect(canvas.width - 300, 200, 220, 260);
    eduCanvasText(c, 'صورة', canvas.width - 190, 320, '400 36px Cairo, Tahoma, sans-serif', '#88847D', 200);
    eduCanvasText(c, 'الطالب', canvas.width - 190, 368, '400 36px Cairo, Tahoma, sans-serif', '#88847D', 200);
    c.textAlign = 'right'; c.textBaseline = 'middle';
    function field(label, value, y) {
      if (!value) return;
      c.font = '400 34px Cairo, Tahoma, sans-serif'; c.fillStyle = '#88847D';
      c.fillText(label, 640, y, 200);
      c.font = '700 42px Cairo, Tahoma, sans-serif'; c.fillStyle = '#142B3A';
      c.fillText(value, 430, y, 400);
    }
    field('الاسم:', data.name, 260);
    field('الصف:', data.grade, 350);
    field('الرقم:', data.studentId, 440);
    field('العام:', data.year, 530);
    ctx.canvasToResult(canvas, 'image/png', '-student-card', null,
      'بطاقة تعريف من قالب — مش بطاقة رسمية صادرة عن جهة، ومكان الصورة فاضي للصقها بعد الطباعة.');
  }

  /* ---- high-school total with manual weights ---- */
  function highSchoolTotalCalc(subjectsText) {
    var lines = eduLines(subjectsText, 'مواد الثانوية', 30);
    var subjects = lines.map(function (line, idx) {
      var parts = eduSplit(line);
      if (parts.length < 3 || parts.length > 4) {
        err('السطر ' + (idx + 1) + ': الصيغة «المادة، الدرجة، الدرجة الكاملة، الوزن (اختياري)». مثال: رياضيات، 55، 60، 2');
      }
      var name = eduName(parts[0], 'اسم المادة', idx + 1);
      var score = eduNum(parts[1], 'درجة «' + name + '»');
      var max = eduNum(parts[2], 'الدرجة الكاملة لـ«' + name + '»');
      var weight = parts.length === 4 && String(parts[3]).trim() !== ''
        ? eduNum(parts[3], 'وزن «' + name + '»') : 1;
      if (max <= 0 || max > 100000) err('السطر ' + (idx + 1) + ': الدرجة الكاملة لـ«' + name + '» لازم تكون أكبر من صفر.');
      if (score < 0 || score > max) err('السطر ' + (idx + 1) + ': درجة «' + name + '» لازم تكون بين صفر و' + fmt(max) + '.');
      if (weight <= 0 || weight > 100) err('السطر ' + (idx + 1) + ': وزن «' + name + '» لازم يكون أكبر من صفر ولحد 100.');
      return { name: name, score: score, max: max, weight: weight, percent: score / max * 100 };
    });
    var totalScore = 0, totalMax = 0, weightSum = 0, weightedSum = 0;
    subjects.forEach(function (s) {
      totalScore += s.score; totalMax += s.max;
      weightSum += s.weight; weightedSum += s.percent * s.weight;
    });
    return {
      subjects: subjects, totalScore: totalScore, totalMax: totalMax,
      rawPercent: totalScore / totalMax * 100,
      weightedPercent: weightedSum / weightSum, weightSum: weightSum
    };
  }

  /* ---- book reading planner ---- */
  function bookReadingPlan(totalPages, pagesPerDay, daysPerWeek, startDateIso, targetDateIso) {
    var pages = eduInt(totalPages, 'عدد صفحات الكتاب', 1, 100000);
    var perDay = eduNum(pagesPerDay, 'صفحات القراءة في اليوم');
    if (perDay <= 0 || perDay > pages) err('صفحات القراءة في اليوم لازم تكون أكبر من صفر ومتزيدش عن صفحات الكتاب.');
    var dpw = eduInt(daysPerWeek == null || String(daysPerWeek).trim() === '' ? 7 : daysPerWeek,
      'أيام القراءة في الأسبوع', 1, 7);
    var start = eduParseDate(startDateIso, 'تاريخ بداية القراءة');
    var readingDays = Math.ceil(pages / perDay);
    if (readingDays > 365 * 20) err('الخطة دي أطول من 20 سنة بالمعدل ده — زوّد صفحات اليوم.');
    var date = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    var done = 0, calendarDays = 0, finish = null;
    var milestones = [], nextAt = Math.ceil(pages / 4);
    while (done < readingDays) {
      if (calendarDays % 7 < dpw) {
        done += 1;
        var cumulative = Math.min(pages, Math.round(done * perDay));
        if (cumulative >= nextAt && done < readingDays) {
          milestones.push({ percent: Math.round(cumulative / pages * 100), page: cumulative,
            iso: eduIsoDate(date), dateText: eduDateText(date) });
          nextAt += Math.ceil(pages / 4);
        }
        if (done >= readingDays) finish = new Date(date);
      }
      calendarDays += 1;
      date = eduAddDays(date, 1);
    }
    var target = null;
    if (String(targetDateIso || '').trim()) {
      var targetDate = eduParseDate(targetDateIso, 'تاريخ الانتهاء المستهدف');
      var daysAvailable = Math.round((targetDate - start) / 86400000) + 1;
      if (daysAvailable < 1) err('تاريخ الانتهاء المستهدف قبل تاريخ البداية — راجع التواريخ.');
      var readingDaysAvailable = Math.floor(daysAvailable / 7) * dpw +
        Math.min(daysAvailable % 7, dpw);
      target = {
        iso: eduIsoDate(targetDate), dateText: eduDateText(targetDate),
        daysAvailable: daysAvailable, readingDaysAvailable: readingDaysAvailable,
        pagesPerDayNeeded: readingDaysAvailable > 0 ? Math.ceil(pages / readingDaysAvailable) : null,
        feasibleAtCurrentPace: finish <= targetDate
      };
    }
    return {
      totalPages: pages, pagesPerDay: perDay, daysPerWeek: dpw,
      startIso: eduIsoDate(start), startText: eduDateText(start),
      readingDays: readingDays, calendarDays: calendarDays,
      finishIso: eduIsoDate(finish), finishText: eduDateText(finish),
      milestones: milestones, target: target
    };
  }

  /* ---- fractions & percent drill ---- */
  function eduGcd(a, b) { return b === 0 ? a : eduGcd(b, a % b); }
  function fractionsPercentDrillGenerate(level, count) {
    if (['easy', 'medium', 'hard'].indexOf(level) < 0) err('اختر مستوى التدريب من القائمة.');
    var n = eduInt(count == null || String(count).trim() === '' ? 10 : count, 'عدد الأسئلة', 1, 30);
    function rand(min, max) { return min + secureRandomInt(max - min + 1); }
    function fracText(num, den) { return num + '/' + den; }
    function makeOptions(answerText, wrongPool) {
      var seen = {}, wrong = [];
      eduShuffle(wrongPool).forEach(function (w) {
        if (w !== answerText && !seen[w] && wrong.length < 3) { seen[w] = true; wrong.push(w); }
      });
      var guard = 0;
      while (wrong.length < 3 && guard++ < 50) {
        var candidate = String(rand(1, 99)) + '%';
        if (candidate !== answerText && !seen[candidate]) { seen[candidate] = true; wrong.push(candidate); }
      }
      return eduShuffle([answerText].concat(wrong));
    }
    var questions = [], guard = 0;
    while (questions.length < n && guard++ < n * 60) {
      var type = ['simplify', 'percentOf', 'fracToPercent', 'addFractions'][secureRandomInt(4)];
      var q = null;
      if (type === 'simplify') {
        var den0 = rand(2, level === 'easy' ? 6 : 12);
        var num0 = rand(1, den0 - 1);
        if (eduGcd(num0, den0) !== 1) continue;
        var factor = rand(2, level === 'hard' ? 9 : 5);
        var bigNum = num0 * factor, bigDen = den0 * factor;
        var ans = fracText(num0, den0);
        q = { text: 'بسّط الكسر ' + fracText(bigNum, bigDen) + ' لأبسط صورة.',
          answer: ans,
          options: makeOptions(ans, [fracText(num0 + 1, den0), fracText(num0, den0 + 1),
            fracText(bigNum, den0), fracText(num0, bigDen)]),
          explanation: 'قسمنا البسط والمقام على ' + factor + ' فبقى ' + ans + '.' };
      } else if (type === 'percentOf') {
        var pct = [10, 20, 25, 40, 50, 60, 75, 80, 90][secureRandomInt(9)];
        var base = rand(2, level === 'easy' ? 10 : 40) * 10;
        var value = base * pct / 100;
        if (Math.floor(value) !== value) continue;
        var ans2 = String(value);
        q = { text: 'كام ' + pct + '% من ' + base + '؟',
          answer: ans2,
          options: makeOptions(ans2, [String(value + 10), String(Math.max(0, value - 10)),
            String(base - value), String(pct)]),
          explanation: pct + '% من ' + base + ' = ' + base + ' × ' + pct + ' ÷ 100 = ' + value + '.' };
      } else if (type === 'fracToPercent') {
        var den1 = [2, 4, 5, 10, 20, 25, 50][secureRandomInt(7)];
        var num1 = rand(1, den1 - 1);
        var pctValue = num1 / den1 * 100;
        if (Math.floor(pctValue) !== pctValue) continue;
        var ans3 = pctValue + '%';
        q = { text: 'الكسر ' + fracText(num1, den1) + ' يساوي كام في المية؟',
          answer: ans3,
          options: makeOptions(ans3, [(pctValue + 5) + '%', Math.max(0, pctValue - 5) + '%',
            (100 - pctValue) + '%', num1 + '%']),
          explanation: fracText(num1, den1) + ' × 100 = ' + pctValue + '%.' };
      } else {
        var den2 = rand(2, level === 'easy' ? 5 : 9);
        var a = rand(1, den2 - 1), b = rand(1, den2 - 1);
        var sumNum = a + b;
        var g = eduGcd(sumNum, den2);
        var ans4 = fracText(sumNum / g, den2 / g);
        q = { text: 'اجمع: ' + fracText(a, den2) + ' + ' + fracText(b, den2) + ' = ؟ (في أبسط صورة)',
          answer: ans4,
          options: makeOptions(ans4, [fracText(sumNum, den2 * 2), fracText(Math.abs(a - b) || 1, den2),
            fracText(sumNum + 1, den2), fracText(a * b, den2)]),
          explanation: 'المقام واحد، فجمعنا البسطين: ' + fracText(sumNum, den2) +
            (g > 1 ? ' وبسّطناها لـ' + ans4 : '') + '.' };
      }
      if (q && !questions.some(function (x) { return x.text === q.text; })) questions.push(q);
    }
    return { level: level, questions: questions, count: questions.length };
  }

  /* ---- study days remaining + daily goal ---- */
  function studyDaysRemainingPlan(examDateIso, todayIso, totalUnits, doneUnits, hoursPerDay, daysPerWeek) {
    var exam = eduParseDate(examDateIso, 'تاريخ الامتحان أو الهدف');
    var today = eduParseDate(todayIso, 'تاريخ النهاردة');
    var total = eduNum(totalUnits, 'إجمالي الدروس أو الصفحات');
    if (total <= 0 || total > 1000000) err('إجمالي الدروس أو الصفحات لازم يكون أكبر من صفر.');
    var done = eduRange(doneUnits == null || String(doneUnits).trim() === '' ? 0 : doneUnits,
      'اللي خلصته فعلًا', 0, total);
    var hours = eduNum(hoursPerDay, 'ساعات المذاكرة في اليوم');
    if (hours <= 0 || hours > 16) err('ساعات المذاكرة في اليوم لازم تكون أكبر من صفر ولحد 16 ساعة.');
    var dpw = eduInt(daysPerWeek == null || String(daysPerWeek).trim() === '' ? 6 : daysPerWeek,
      'أيام المذاكرة في الأسبوع', 1, 7);
    var daysLeft = Math.round((exam - today) / 86400000);
    if (daysLeft < 0) err('تاريخ الامتحان عدى خلاص — اختر تاريخ جاي.');
    var remaining = total - done;
    var studyDays = Math.floor(daysLeft / 7) * dpw + Math.min(daysLeft % 7, dpw);
    return {
      examIso: eduIsoDate(exam), examText: eduDateText(exam),
      todayIso: eduIsoDate(today), daysLeft: daysLeft, studyDays: studyDays,
      totalUnits: total, doneUnits: done, remainingUnits: remaining,
      donePercent: done / total * 100, hoursPerDay: hours, daysPerWeek: dpw,
      unitsPerStudyDay: studyDays > 0 ? remaining / studyDays : null,
      unitsPerHour: studyDays > 0 ? remaining / studyDays / hours : null,
      totalHours: studyDays * hours,
      alreadyDone: remaining === 0
    };
  }
  /* ================= batch 500: edu ================= */

  function edu500OptLines(text, what, maxLines) {
    if (!String(text == null ? '' : text).trim()) return [];
    return eduLines(text, what, maxLines || 20).map(function (l) {
      return edu400Text(l.replace(/^[-•*]\s*/, ''), what, 300, true);
    });
  }
  function edu500Names(text, what, maxNames) {
    var names = eduLines(text, what, maxNames || 200).map(function (l, i) {
      return eduName(l.replace(/^\d+[.)-]\s*/, ''), 'اسم في ' + what, i + 1);
    });
    return names;
  }

  function parentTeacherMeetingTemplate(student, className, teacher, dateText,
      strengthsText, concernsText, goalsText) {
    var name = edu400Text(student, 'اسم الطالب', 100, true);
    var cls = edu400Text(className, 'الصف أو الفصل', 100, false);
    var teach = edu400Text(teacher, 'اسم المعلم', 100, false);
    var when = edu400Text(dateText, 'موعد الاجتماع', 100, false);
    var strengths = edu500OptLines(strengthsText, 'نقاط القوة', 15);
    var concerns = edu500OptLines(concernsText, 'نقاط تحتاج متابعة', 15);
    var goals = edu500OptLines(goalsText, 'الأهداف المقترحة', 15);
    if (!strengths.length && !concerns.length && !goals.length) {
      err('اكتب نقطة واحدة على الأقل: من نقاط القوة أو نقاط المتابعة أو الأهداف.');
    }
    var lines = ['اجتماع ولي أمر (قالب) — الطالب: ' + name];
    if (cls) lines.push('الصف/الفصل: ' + cls);
    if (teach) lines.push('المعلم: ' + teach);
    if (when) lines.push('الموعد: ' + when);
    lines.push('', '## جدول أعمال مقترح',
      '1. الترحيب وهدف الاجتماع في جملة واحدة.',
      '2. نقاط القوة والتقدم الملحوظ.',
      '3. نقاط تحتاج متابعة — بأمثلة محددة مش انطباعات عامة.',
      '4. الاتفاق على أهداف وخطوات عملية في البيت والمدرسة.',
      '5. موعد متابعة قريب لقياس التقدم.');
    if (strengths.length) {
      lines.push('', '## نقاط القوة');
      strengths.forEach(function (s) { lines.push('- ' + s); });
    }
    if (concerns.length) {
      lines.push('', '## نقاط تحتاج متابعة');
      concerns.forEach(function (s) { lines.push('- ' + s); });
    }
    lines.push('', '## أهداف وخطوات متفق عليها');
    if (goals.length) goals.forEach(function (g) { lines.push('- ' + g); });
    else lines.push('- (تُكتب أثناء الاجتماع)');
    lines.push('', '## جدول متابعة',
      'الخطوة | المسؤول (بيت/مدرسة/طالب) | الموعد | تمت؟',
      '__________ | __________ | ______ | ☐',
      '__________ | __________ | ______ | ☐',
      '', 'ملاحظات ولي الأمر: ________________________________________',
      'موعد الاجتماع الجاي: ____________________');
    return { student: name, strengths: strengths, concerns: concerns, goals: goals,
      text: lines.join('\n') };
  }

  function studentProgressReportTemplate(student, className, period, scoresText,
      strengthsText, nextStepsText) {
    var name = edu400Text(student, 'اسم الطالب', 100, true);
    var cls = edu400Text(className, 'الصف أو الفصل', 100, false);
    var per = edu400Text(period, 'الفترة', 100, false);
    var scoreLines = eduLines(scoresText, 'درجات المواد', 25);
    var subjects = scoreLines.map(function (line, idx) {
      var parts = eduSplit(line);
      if (parts.length !== 3) {
        err('السطر ' + (idx + 1) + ': الصيغة «المادة, الدرجة, الدرجة النهائية». مثال: رياضيات, 45, 50');
      }
      var subject = edu400Text(parts[0], 'اسم المادة في السطر ' + (idx + 1), 100, true);
      var score = eduRange(parts[1], 'درجة ' + subject, 0, 100000);
      var max = eduRange(parts[2], 'الدرجة النهائية لـ' + subject, 0.01, 100000);
      if (score > max) err('درجة «' + subject + '» أكبر من الدرجة النهائية — راجع السطر ' + (idx + 1) + '.');
      return { subject: subject, score: score, max: max, percent: score / max * 100 };
    });
    var totalScore = subjects.reduce(function (s, x) { return s + x.score; }, 0);
    var totalMax = subjects.reduce(function (s, x) { return s + x.max; }, 0);
    var overallPercent = totalScore / totalMax * 100;
    var band = eduGradeBand(overallPercent);
    var strengths = edu500OptLines(strengthsText, 'نقاط القوة', 15);
    var nextSteps = edu500OptLines(nextStepsText, 'خطوات التحسين', 15);
    var lines = ['تقرير تقدم طالب (قالب) — ' + name];
    if (cls) lines.push('الصف/الفصل: ' + cls);
    if (per) lines.push('الفترة: ' + per);
    lines.push('', 'المادة | الدرجة | النهائية | النسبة');
    subjects.forEach(function (s) {
      lines.push(s.subject + ' | ' + fmt(s.score) + ' | ' + fmt(s.max) + ' | ' + fmt(s.percent, 1) + '%');
    });
    lines.push('', 'المجموع: ' + fmt(totalScore) + ' من ' + fmt(totalMax) +
      ' · النسبة العامة: ' + fmt(overallPercent, 1) + '% · التقدير الشائع: ' + band.arabic);
    if (strengths.length) {
      lines.push('', 'نقاط القوة:');
      strengths.forEach(function (s) { lines.push('- ' + s); });
    }
    lines.push('', 'خطوات التحسين الجاية:');
    if (nextSteps.length) nextSteps.forEach(function (s) { lines.push('- ' + s); });
    else lines.push('- (تُكتب حسب ملاحظة المعلم)');
    lines.push('', 'توقيع المعلم: ____________________    توقيع ولي الأمر: ____________________');
    return { student: name, subjects: subjects, totalScore: totalScore, totalMax: totalMax,
      overallPercent: overallPercent, band: band.arabic, text: lines.join('\n') };
  }

  function lessonPlanTemplate(subject, lesson, grade, durationMinutes, objectivesText,
      materialsText, activitiesText) {
    var subj = edu400Text(subject, 'المادة', 100, true);
    var title = edu400Text(lesson, 'عنوان الدرس', 200, true);
    var level = edu400Text(grade, 'الصف أو المستوى', 100, false);
    var duration = eduInt(durationMinutes, 'مدة الحصة بالدقائق', 10, 240);
    var objectives = edu500OptLines(objectivesText, 'أهداف الدرس', 15);
    if (!objectives.length) err('اكتب أهداف الدرس الأول — كل هدف في سطر.');
    var materials = edu500OptLines(materialsText, 'الوسائل والمواد', 15);
    var activities = edu500OptLines(activitiesText, 'أنشطة الدرس', 20);
    var segments;
    if (activities.length) {
      var each = Math.floor(duration / activities.length);
      var remainder = duration - each * activities.length;
      segments = activities.map(function (a, i) {
        return { title: a, minutes: each + (i < remainder ? 1 : 0) };
      });
    } else {
      var plan = [
        { title: 'تمهيد وربط بالدرس السابق', share: 0.1 },
        { title: 'عرض وشرح المفاهيم الأساسية', share: 0.35 },
        { title: 'تطبيق موجّه وأنشطة الطلاب', share: 0.35 },
        { title: 'تقويم سريع: أسئلة للتحقق من الفهم', share: 0.1 },
        { title: 'غلق الدرس وتلخيص وتكليف منزلي', share: 0.1 }
      ];
      var used = 0;
      segments = plan.map(function (p, i) {
        var mins = i === plan.length - 1 ? duration - used : Math.round(duration * p.share);
        used += mins;
        return { title: p.title, minutes: mins };
      });
    }
    var lines = ['خطة درس (قالب) — ' + subj + ': ' + title];
    if (level) lines.push('الصف/المستوى: ' + level);
    lines.push('مدة الحصة: ' + fmt(duration, 0) + ' دقيقة', '',
      '## أهداف التعلم — بنهاية الدرس يقدر الطالب:');
    objectives.forEach(function (o) { lines.push('- ' + o); });
    if (materials.length) {
      lines.push('', '## الوسائل والمواد');
      materials.forEach(function (m) { lines.push('- ' + m); });
    }
    var clock = 0;
    lines.push('', '## سير الدرس');
    segments.forEach(function (s, i) {
      lines.push((i + 1) + '. ' + s.title + ' — ' + fmt(s.minutes, 0) + ' دقيقة' +
        ' (من الدقيقة ' + fmt(clock, 0) + ' للدقيقة ' + fmt(clock + s.minutes, 0) + ')');
      clock += s.minutes;
    });
    lines.push('', '## تقويم وتكليف',
      '- سؤال خروج: إيه أهم حاجة اتعلمتها النهارده؟',
      '- واجب/تدريب: ____________________',
      '- ملاحظات بعد التنفيذ: إيه اللي نجح وإيه اللي هيتعدل المرة الجاية؟');
    return { subject: subj, lesson: title, duration: duration, objectives: objectives,
      segments: segments, text: lines.join('\n') };
  }

  function classroomSeatingPlanner(namesText, columns, mode) {
    var names = edu500Names(namesText, 'أسماء الطلاب', 200);
    var cols = eduInt(columns, 'عدد المقاعد في الصف الواحد', 1, 12);
    if (mode !== 'order' && mode !== 'shuffle') err('اختر طريقة التوزيع: بنفس ترتيب الأسماء أو خلط عشوائي.');
    var placed = mode === 'shuffle' ? eduShuffle(names) : names.slice();
    var rows = [];
    for (var i = 0; i < placed.length; i += cols) rows.push(placed.slice(i, i + cols));
    var seen = {}, duplicates = [];
    names.forEach(function (n) {
      if (seen[n] && duplicates.indexOf(n) === -1) duplicates.push(n);
      seen[n] = true;
    });
    var emptySeats = rows.length * cols - names.length;
    var lines = ['مخطط جلوس الفصل — ' + fmt(names.length, 0) + ' طالب في ' +
      fmt(rows.length, 0) + ' صف × ' + fmt(cols, 0) + ' مقعد' +
      (mode === 'shuffle' ? ' (توزيع عشوائي)' : ' (بنفس ترتيب الأسماء)'),
      '', 'السبورة', '========================'];
    rows.forEach(function (row, i) {
      lines.push('الصف ' + (i + 1) + ': ' + row.join(' | '));
    });
    if (emptySeats > 0) lines.push('', 'مقاعد فاضية في آخر صف: ' + fmt(emptySeats, 0));
    if (duplicates.length) {
      lines.push('تنبيه: أسماء مكررة في القائمة: ' + duplicates.join('، ') +
        ' — ميّزهم بلقب أو رقم لو دول طلاب مختلفين.');
    }
    return { names: names, placed: placed, columns: cols, rows: rows,
      rowCount: rows.length, emptySeats: emptySeats, duplicates: duplicates,
      text: lines.join('\n') };
  }

  function randomStudentPicker(namesText, count, allowRepeat) {
    var names = edu500Names(namesText, 'أسماء الطلاب', 500);
    var pickCount = eduInt(count, 'عدد الطلاب المطلوب اختيارهم', 1, 100);
    if (allowRepeat !== 'no' && allowRepeat !== 'yes') {
      err('اختر: الاختيار من غير تكرار ولا بتكرار مسموح؟');
    }
    if (allowRepeat === 'no' && pickCount > names.length) {
      err('طلبت ' + fmt(pickCount, 0) + ' طالب من غير تكرار والقائمة فيها ' +
        fmt(names.length, 0) + ' بس — قلّل العدد أو اسمح بالتكرار.');
    }
    var picked;
    if (allowRepeat === 'yes') {
      picked = [];
      for (var i = 0; i < pickCount; i++) picked.push(names[secureRandomInt(names.length)]);
    } else {
      picked = eduShuffle(names).slice(0, pickCount);
    }
    var lines = ['اختيار عشوائي من ' + fmt(names.length, 0) + ' طالب' +
      (allowRepeat === 'yes' ? ' (بتكرار مسموح)' : ' (من غير تكرار)') + ':', ''];
    picked.forEach(function (n, i) { lines.push((i + 1) + '. ' + n); });
    return { names: names, picked: picked, allowRepeat: allowRepeat === 'yes',
      text: lines.join('\n') };
  }

  function homeworkTrackerTemplate(title, subjectsText, weeks) {
    var head = edu400Text(title, 'اسم الطالب أو الفصل', 120, false);
    var subjects = edu500OptLines(subjectsText, 'المواد', 20);
    if (!subjects.length) err('اكتب المواد الأول — كل مادة في سطر.');
    var weekCount = eduInt(weeks, 'عدد الأسابيع', 1, 8);
    var days = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];
    var lines = ['متابع واجبات منزلية (قالب)' + (head ? ' — ' + head : ''),
      'علّم ☐ لما تخلص واجب المادة في يومه، واكتب ملحوظة لو الواجب اتأجل.', ''];
    for (var w = 1; w <= weekCount; w++) {
      lines.push('## الأسبوع ' + w, 'المادة | ' + days.join(' | '));
      subjects.forEach(function (s) {
        lines.push(s + ' | ' + days.map(function () { return '☐'; }).join(' | '));
      });
      lines.push('ملاحظات الأسبوع: ________________________________________', '');
    }
    return { subjects: subjects, weeks: weekCount, days: days, text: lines.join('\n') };
  }

  function readingLogTemplate(student, goalMinutesPerDay, days, startDateIso) {
    var name = edu400Text(student, 'اسم الطالب', 100, false);
    var goal = eduInt(goalMinutesPerDay, 'هدف القراءة اليومي بالدقائق', 1, 600);
    var dayCount = eduInt(days, 'عدد أيام سجل القراءة', 1, 31);
    var start = null;
    if (String(startDateIso || '').trim()) start = eduParseDate(startDateIso, 'تاريخ بداية السجل');
    var lines = ['سجل قراءة (قالب)' + (name ? ' — ' + name : ''),
      'الهدف اليومي: ' + fmt(goal, 0) + ' دقيقة · إجمالي الهدف في ' + fmt(dayCount, 0) +
      ' يوم: ' + fmt(goal * dayCount, 0) + ' دقيقة', '',
      'اليوم | الكتاب أو القصة | الصفحات | الدقائق | أجمل حاجة قرأتها | توقيع ولي الأمر'];
    for (var d = 0; d < dayCount; d++) {
      var label = start ? eduDateText(eduAddDays(start, d)) : 'اليوم ' + (d + 1);
      lines.push(label + ' | __________ | ______ | ______ | ____________________ | __________');
    }
    lines.push('', 'إجمالي الدقائق الفعلية: ______ من ' + fmt(goal * dayCount, 0) +
      ' · أكتر كتاب عجبني: ____________________');
    return { goalMinutesPerDay: goal, days: dayCount,
      totalGoalMinutes: goal * dayCount, hasDate: !!start, text: lines.join('\n') };
  }

  function examDayChecklist(subject, examDateIso, examTime, extraItemsText) {
    var subj = edu400Text(subject, 'المادة أو الامتحان', 150, true);
    var when = edu400Text(examTime, 'موعد الامتحان', 100, false);
    var extras = edu500OptLines(extraItemsText, 'حاجات إضافية عايز تفتكرها', 20);
    var examDate = null;
    if (String(examDateIso || '').trim()) examDate = eduParseDate(examDateIso, 'تاريخ الامتحان');
    var phases = [
      { title: 'الليلة اللي قبلها', items: [
        'مراجعة خفيفة للملخصات والخرائط الذهنية — مش مذاكرة جديدة تقيلة',
        'تجهيز الشنطة: أقلام، مسطرة، آلة حاسبة لو مسموحة، بطاقة/رقم الجلوس',
        'تجهيز اللبس وتأكيد مكان اللجنة وطريق الوصول',
        'نوم بدري وكفاية — السهر بيكلفك تركيز أغلى من أي مراجعة'] },
      { title: 'صباح الامتحان', items: [
        'فطار خفيف ومياه كفاية',
        'مراجعة سريعة للقوانين والنقاط الأساسية بس',
        'الخروج بدري بهامش وقت للطريق والزحمة'] },
      { title: 'قبل دخول اللجنة', items: [
        'دخول الحمام وشرب مياه قبل البداية',
        'إغلاق الموبايل وتسليمه حسب تعليمات اللجنة',
        'تنفس هادي وتذكير نفسك: سؤال صعب مش معناه الامتحان كله صعب'] },
      { title: 'أثناء الامتحان', items: [
        'قراءة كل الأسئلة الأول وتوزيع الوقت على الدرجات',
        'البدء بالأسئلة المضمونة وترك الصعب لآخر الوقت',
        'كتابة خطوات الحل حتى لو النتيجة النهائية مش أكيدة',
        'تخصيص آخر 10 دقائق للمراجعة وملء أي فراغات'] },
      { title: 'بعد الامتحان', items: [
        'عدم مراجعة الإجابات مع الزملاء لو ده بيوترك',
        'راحة وأكل كويس قبل مذاكرة المادة الجاية',
        'تجهيز أدوات وخطة المادة الجاية من بدري'] }
    ];
    var lines = ['قائمة يوم الامتحان — ' + subj];
    if (examDate) lines.push('التاريخ: ' + eduDateText(examDate));
    if (when) lines.push('الموعد: ' + when);
    phases.forEach(function (p) {
      lines.push('', '## ' + p.title);
      p.items.forEach(function (i) { lines.push('- [ ] ' + i); });
    });
    if (extras.length) {
      lines.push('', '## حاجاتك الإضافية');
      extras.forEach(function (i) { lines.push('- [ ] ' + i); });
    }
    return { subject: subj, phases: phases, extras: extras, hasDate: !!examDate,
      text: lines.join('\n') };
  }

  function arabicHandwritingPracticeGenerator(text, repetitions, mode) {
    var model = edu400Text(text, 'الحرف أو الكلمة أو الجملة', 200, true);
    if (!/[\u0600-\u06FF]/.test(model)) {
      err('اكتب نصًا عربيًا للتدريب على الخط — حرف أو كلمة أو جملة قصيرة.');
    }
    var reps = eduInt(repetitions, 'عدد مرات التكرار', 1, 20);
    var modes = { trace: 'تتبع وكتابة', copy: 'نسخ متكرر', dictation: 'إملاء من الذاكرة' };
    if (!modes[mode]) err('اختر طريقة التدريب: تتبع وكتابة أو نسخ متكرر أو إملاء من الذاكرة.');
    var letters = graphemes(model).filter(function (g) { return g.trim() !== ''; });
    var blankLine = letters.map(function () { return 'ـ ـ ـ'; }).join('   ');
    var lines = ['تدريب خط عربي — ' + modes[mode], '',
      'النموذج: ' + model];
    if (letters.length > 1 && letters.length <= 30) {
      lines.push('تفكيك الحروف: ' + letters.join(' - '));
    }
    lines.push('');
    for (var i = 1; i <= reps; i++) {
      if (mode === 'trace') {
        lines.push(i + '. ' + model.split('').join(' ') + '   ← اكتب فوق الحروف ثم لوحدك:');
        lines.push('   ' + blankLine);
      } else if (mode === 'copy') {
        lines.push(i + '. انسخ هنا: ' + blankLine);
      } else {
        lines.push(i + '. اكتب من ذاكرتك من غير ما تبص على النموذج: ' + blankLine);
      }
    }
    lines.push('', 'نصائح: امسك القلم براحة، اكتب ببطء الأول، وخلي الحروف على السطر وبأحجام متناسقة.');
    return { model: model, letters: letters, repetitions: reps, mode: mode,
      text: lines.join('\n') };
  }

  function mathWorksheetGenerate(operation, count, maxNumber, seedText) {
    var ops = { add: 'جمع', sub: 'طرح', mul: 'ضرب', div: 'قسمة', mixed: 'مختلط' };
    if (!ops[operation]) err('اختر العملية: جمع أو طرح أو ضرب أو قسمة أو مختلط.');
    var total = eduInt(count, 'عدد المسائل', 1, 100);
    var max = eduInt(maxNumber, 'أكبر رقم في المسائل', 5, 1000);
    var seedRaw = String(seedText == null ? '' : seedText).trim();
    if (seedRaw.length > 50) err('البذرة طويلة زيادة — الحد الأقصى 50 حرفًا.');
    var seedUsed = seedRaw || String(secureRandomInt(1000000000));
    var h = 2166136261;
    for (var c = 0; c < seedUsed.length; c++) {
      h ^= seedUsed.charCodeAt(c);
      h = Math.imul(h, 16777619);
    }
    var state = h >>> 0;
    function randInt(min, maxValue) {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      var r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      return min + Math.floor(r * (maxValue - min + 1));
    }
    var symbols = { add: '+', sub: '−', mul: '×', div: '÷' };
    var opKeys = ['add', 'sub', 'mul', 'div'];
    var problems = [], seen = {};
    var attempts = 0;
    while (problems.length < total && attempts < total * 50) {
      attempts++;
      var op = operation === 'mixed' ? opKeys[randInt(0, 3)] : operation;
      var a, b, answer;
      if (op === 'add') { a = randInt(1, max); b = randInt(1, max); answer = a + b; }
      else if (op === 'sub') {
        a = randInt(1, max); b = randInt(1, max);
        if (b > a) { var tmp = a; a = b; b = tmp; }
        answer = a - b;
      } else if (op === 'mul') {
        var mulMax = Math.min(max, 100);
        a = randInt(2, mulMax); b = randInt(2, Math.min(12, mulMax)); answer = a * b;
      } else {
        b = randInt(2, Math.min(12, max));
        answer = randInt(2, Math.max(2, Math.floor(max / b)));
        a = b * answer;
      }
      var key = op + ':' + a + ':' + b;
      if (seen[key]) continue;
      seen[key] = true;
      problems.push({ a: a, b: b, op: op, symbol: symbols[op], answer: answer,
        text: fmt(a, 0) + ' ' + symbols[op] + ' ' + fmt(b, 0) + ' = ______' });
    }
    if (problems.length < total) {
      err('مش قادر أعمل ' + fmt(total, 0) + ' مسألة مختلفة بالأرقام دي — كبّر أكبر رقم أو قلّل عدد المسائل.');
    }
    var lines = ['ورقة تدريبات رياضيات — ' + ops[operation] +
      ' (' + fmt(total, 0) + ' مسألة)', 'الاسم: ____________________    التاريخ: ____________________', ''];
    problems.forEach(function (p, i) { lines.push((i + 1) + '. ' + p.text); });
    lines.push('', '------------------------', 'مفتاح الإجابات (للمعلم/ولي الأمر):');
    problems.forEach(function (p, i) {
      lines.push((i + 1) + '. ' + fmt(p.a, 0) + ' ' + p.symbol + ' ' + fmt(p.b, 0) +
        ' = ' + fmt(p.answer, 0));
    });
    lines.push('', 'بذرة الورقة: ' + seedUsed + ' — اكتب نفس البذرة مع نفس الإعدادات عشان تطلع نفس الورقة تاني.');
    return { operation: operation, count: total, maxNumber: max, seed: seedUsed,
      problems: problems, text: lines.join('\n') };
  }

  function attendanceRegisterAnalyze(registerText, thresholdPercent) {
    var threshold = eduRange(
      thresholdPercent == null || String(thresholdPercent).trim() === '' ? 90 : thresholdPercent,
      'حد نسبة الحضور المطلوب', 0, 100);
    var linesIn = eduLines(registerText, 'سجل الحضور', 200);
    var students = linesIn.map(function (line, idx) {
      var parts = eduSplit(line);
      if (parts.length < 3 || parts.length > 4) {
        err('السطر ' + (idx + 1) + ': الصيغة «الاسم, أيام الحضور, أيام الغياب» وعدد مرات التأخير اختياري في الآخر. ' +
          'مثال: أحمد, 18, 2, 1');
      }
      var name = eduName(parts[0], 'اسم الطالب', idx + 1);
      var present = eduInt(parts[1], 'أيام حضور ' + name, 0, 366);
      var absent = eduInt(parts[2], 'أيام غياب ' + name, 0, 366);
      var late = parts.length === 4 && String(parts[3]).trim() !== ''
        ? eduInt(parts[3], 'مرات تأخير ' + name, 0, 366) : 0;
      var totalDays = present + absent;
      if (totalDays <= 0) err('السطر ' + (idx + 1) + ': «' + name + '» حضوره وغيابه صفر — اكتب أيام حقيقية.');
      if (late > present) {
        err('مرات تأخير «' + name + '» أكبر من أيام حضوره — التأخير بيتحسب من أيام الحضور.');
      }
      return { name: name, present: present, absent: absent, late: late,
        totalDays: totalDays, attendancePercent: present / totalDays * 100 };
    });
    var totalPresent = students.reduce(function (s, x) { return s + x.present; }, 0);
    var totalAbsent = students.reduce(function (s, x) { return s + x.absent; }, 0);
    var totalLate = students.reduce(function (s, x) { return s + x.late; }, 0);
    var classPercent = totalPresent / (totalPresent + totalAbsent) * 100;
    var sorted = students.slice().sort(function (a, b) {
      return b.attendancePercent - a.attendancePercent;
    });
    var below = students.filter(function (s) { return s.attendancePercent < threshold; });
    var perfect = students.filter(function (s) { return s.absent === 0; });
    var out = ['تحليل سجل حضور — ' + fmt(students.length, 0) + ' طالب', '',
      'نسبة حضور الفصل العامة: ' + fmt(classPercent, 1) + '% (' +
      fmt(totalPresent, 0) + ' يوم حضور مقابل ' + fmt(totalAbsent, 0) + ' يوم غياب' +
      (totalLate ? '، و' + fmt(totalLate, 0) + ' مرة تأخير' : '') + ')',
      'الأعلى حضورًا: ' + sorted[0].name + ' (' + fmt(sorted[0].attendancePercent, 1) + '%)' +
      ' · الأقل حضورًا: ' + sorted[sorted.length - 1].name +
      ' (' + fmt(sorted[sorted.length - 1].attendancePercent, 1) + '%)',
      'حضور كامل من غير غياب: ' + fmt(perfect.length, 0) + ' طالب', '',
      'الطالب | حاضر | غائب | متأخر | نسبة الحضور'];
    sorted.forEach(function (s) {
      out.push(s.name + ' | ' + fmt(s.present, 0) + ' | ' + fmt(s.absent, 0) + ' | ' +
        fmt(s.late, 0) + ' | ' + fmt(s.attendancePercent, 1) + '%');
    });
    out.push('', 'تحت حد ' + fmt(threshold, 0) + '% (' + fmt(below.length, 0) + ' طالب): ' +
      (below.length ? below.map(function (s) {
        return s.name + ' (' + fmt(s.attendancePercent, 1) + '%)';
      }).join('، ') : 'مفيش — كل الطلاب فوق الحد.'));
    return { students: students, sorted: sorted, classPercent: classPercent,
      totalPresent: totalPresent, totalAbsent: totalAbsent, totalLate: totalLate,
      threshold: threshold, belowThreshold: below, perfectCount: perfect.length,
      text: out.join('\n') };
  }

  /*__MORE_LOGIC__*/

  var TOOLS = [
        { id: 'grade-percentage', cat: 'edu', name: 'حاسبة المجموع والنسبة والتقدير',
      desc: 'اكتب درجات موادك سطر لكل مادة، وخد المجموع والنسبة المئوية والتقدير العام وتقدير كل مادة.',
      keywords: 'grade percentage total marks result مجموع نسبة مئوية تقدير درجات نتيجة امتحان',
      fields: [F('subjects', 'المواد (سطر لكل مادة: الاسم، الدرجة، الدرجة الكاملة)', 'textarea',
        { wide: true, value: 'رياضيات، 45، 50\nعربي، 72، 80\nإنجليزي، 38، 50\nعلوم، 54، 60',
          hint: 'مثال: رياضيات، 45، 50 — يعني جبت 45 من 50' })],
      run: function (v) {
        var r = gradePercentage(v.subjects);
        var lines = r.subjects.map(function (s) {
          return s.name + ': ' + fmt(s.score) + ' من ' + fmt(s.max) + ' = ' + fmt(s.percent, 1) +
            '% (' + s.band.arabic + ' ' + s.band.letter + ')';
        });
        lines.push('', 'المجموع: ' + fmt(r.totalScore) + ' من ' + fmt(r.totalMax),
          'النسبة المئوية: ' + fmt(r.percent, 2) + '%',
          'التقدير العام: ' + r.band.arabic + ' (' + r.band.letter + ')',
          'مواد ناجحة (50% فأكثر): ' + r.passed + ' من ' + r.subjects.length,
          'أعلى مادة: ' + r.best.name + ' (' + fmt(r.best.percent, 1) + '%) · أقل مادة: ' +
            r.worst.name + ' (' + fmt(r.worst.percent, 1) + '%)');
        return { text: lines.join('\n'), note: EDU_BAND_NOTE, filename: 'grade-percentage.txt' };
      } },
    { id: 'gpa-calculator', cat: 'edu', name: 'حاسبة المعدل التراكمي GPA',
      desc: 'معدل الفصل من المواد وساعاتها المعتمدة ونقاطها على نظام 4.0، مع المعدل التراكمي لو كتبت السابق.',
      keywords: 'gpa calculator cumulative credit hours معدل تراكمي ساعات معتمدة نقاط جامعة فصل',
      fields: [F('subjects', 'المواد (سطر لكل مادة: الاسم، الساعات المعتمدة، النقاط من 4)', 'textarea',
          { wide: true, value: 'فيزياء، 3، 3.7\nرياضيات، 3، 4\nبرمجة، 2، 3.3\nإنجليزي، 2، 3',
            hint: 'النقاط من 4، أو اكتب حرف التقدير A أو B أو C أو D أو F بدل النقاط' }),
        F('prevGpa', 'المعدل التراكمي السابق (اختياري)', 'number', { step: 'any', min: 0, max: 4, hint: 'سيبه فاضي لحساب الفصل بس' }),
        F('prevCredits', 'الساعات السابقة كلها (اختياري)', 'number', { step: 'any', min: 0 })],
      run: function (v) {
        var r = gpaCalculator(v.subjects, v.prevGpa, v.prevCredits);
        var lines = r.subjects.map(function (s) {
          return s.name + ': ' + fmt(s.credits) + ' ساعة × ' + fmt(s.points) + ' نقطة = ' + fmt(s.weighted);
        });
        lines.push('', 'ساعات الفصل: ' + fmt(r.totalCredits) + ' ساعة',
          'معدل الفصل (GPA): ' + fmt(r.termGpa, 3) + ' من 4');
        if (r.cumulative) {
          lines.push('المعدل التراكمي الجديد: ' + fmt(r.cumulative.gpa, 3) + ' من 4' +
            ' (بعد ' + fmt(r.cumulative.totalCredits) + ' ساعة إجمالًا)');
        }
        return { text: lines.join('\n'),
          note: 'الحساب على نظام 4.0 الشائع. لو جامعتك على نظام 5.0 أو نقاط مختلفة للحروف، حوّل نقاطك الأول واعتمد لائحة الجامعة.',
          filename: 'gpa.txt' };
      } },
    { id: 'study-schedule-generator', cat: 'edu', name: 'مولّد جدول مذاكرة أسبوعي',
      desc: 'جدول أسبوعي بيوزع ساعاتك المتاحة على المواد حسب صعوبة أو أولوية كل مادة — توزيع حسابي تقدر تعدّله.',
      keywords: 'study schedule planner timetable weekly جدول مذاكرة خطة اسبوعي تنظيم وقت مواد',
      fields: [F('subjects', 'المواد (سطر لكل مادة: الاسم، الوزن من 1 لـ5)', 'textarea',
          { wide: true, value: 'رياضيات، 5\nفيزياء، 4\nعربي، 3\nإنجليزي، 3\nكيمياء، 4',
            hint: 'الوزن 5 يعني أصعب أو أهم مادة وتاخد وقت أكتر، و1 يعني أخف مادة' }),
        F('hours', 'ساعات المذاكرة المتاحة في اليوم', 'number', { value: 4, step: '0.5', min: 0.5, max: 12 }),
        F('days', 'أيام المذاكرة في الأسبوع', 'number', { value: 6, min: 1, max: 7 }),
        SEL('startDay', 'أول يوم في الجدول', EDU_WEEK_SAT_FIRST.map(function (d, i) { return OPT(String(i), d); }), '0')],
      run: function (v) {
        var r = studySchedule(v.subjects, v.hours, v.days, v.startDay);
        var lines = ['جدول مذاكرة أسبوعي — ' + fmt(r.hoursPerDay, 1) + ' ساعة في اليوم × ' +
          r.daysPerWeek + ' أيام = ' + eduMinutesText(r.totalMinutes) + ' في الأسبوع', ''];
        r.days.forEach(function (day) {
          lines.push(day.dayName + ' (' + eduMinutesText(day.totalMinutes) + '):');
          day.entries.forEach(function (e) {
            lines.push('  - ' + e.name + ': ' + eduMinutesText(e.minutes));
          });
          lines.push('');
        });
        lines.push('نصيب كل مادة في الأسبوع:');
        r.subjects.forEach(function (s) {
          lines.push('  - ' + s.name + ' (وزن ' + s.weight + '): ' + eduMinutesText(s.weeklyMinutes));
        });
        return { text: lines.join('\n'),
          note: 'ده قالب توزيع حسابي حسب الأوزان اللي كتبتها، مش خطة مفروضة — بدّل الأيام والمواد حسب دروسك وطاقتك، وسيب فواصل راحة بين الجلسات.',
          filename: 'study-schedule.txt' };
      } },
    { id: 'pomodoro-timer', cat: 'edu', name: 'مؤقّت بومودورو للتركيز',
      desc: 'جلسات تركيز وراحة بمؤقّت شغال في الصفحة: ابدأ، وقّف مؤقتًا، صفّر، وعدّ الجلسات المنجزة.',
      keywords: 'pomodoro timer focus study concentration بومودورو مؤقت تركيز مذاكرة جلسات راحة',
      fields: [F('focus', 'دقائق التركيز في الجلسة', 'number', { value: 25, min: 1, max: 180 }),
        F('rest', 'دقائق الراحة بين الجلسات', 'number', { value: 5, min: 1, max: 60 }),
        F('sessions', 'عدد الجلسات', 'number', { value: 4, min: 1, max: 24 })],
      customRun: pomodoroCustomRun },
    { id: 'flashcards-generator', cat: 'edu', name: 'مولّد بطاقات مراجعة (فلاش كاردز)',
      desc: 'حوّل أسئلتك وأجوبتك لبطاقات مراجعة منظمة، مع نسخة طباعة الأسئلة والأجوبة منفصلين وخلط اختياري.',
      keywords: 'flashcards generator study cards revision بطاقات مراجعة فلاش كارد اسئلة اجوبة حفظ',
      fields: [F('cards', 'البطاقات (سطر لكل بطاقة: السؤال | الجواب)', 'textarea',
          { wide: true, value: 'عاصمة مصر؟ | القاهرة\nكم عدد أيام السنة الكبيسة؟ | 366 يوم\nما رمز الماء الكيميائي؟ | H2O',
            hint: 'اكتب السؤال وبعده علامة | وبعدها الجواب' }),
        F('shuffle', 'اخلط ترتيب البطاقات', 'checkbox')],
      run: function (v) {
        var r = flashcardsGenerate(v.cards, v.shuffle);
        return { text: r.text, filename: 'flashcards.txt',
          note: r.count + ' بطاقة جاهزة' + (r.shuffled ? ' بعد الخلط' : '') +
            '. حمّل النتيجة أو انسخها، ونسخة الطباعة في آخر النص الأسئلة لوحدها والأجوبة لوحدها.' };
      } },
    { id: 'arabic-typing-test', cat: 'edu', name: 'اختبار سرعة الكتابة بالعربي',
      desc: 'اكتب نصًا عربيًا جاهزًا في 60 ثانية وخد سرعتك بالكلمات في الدقيقة ودقتك — اللصق مقفول.',
      keywords: 'arabic typing test speed wpm accuracy اختبار سرعة كتابة عربي كلمات دقيقة دقة لوحة مفاتيح',
      fields: [SEL('level', 'مستوى النص', [OPT('easy', 'سهل — جمل قصيرة'),
        OPT('medium', 'متوسط — فقرة أطول'), OPT('hard', 'صعب — نص بعلامات ترقيم')], 'easy')],
      customRun: typingCustomRun },
    { id: 'multiplication-trainer', cat: 'edu', name: 'تدريب جدول الضرب وتمارينه',
      desc: 'تمارين جدول ضرب بعدد ومستوى تختارهم، مع مفتاح إجابات منفصل في آخر النتيجة للمعلم أو ولي الأمر.',
      keywords: 'multiplication trainer times table practice جدول الضرب تمارين تدريب اطفال رياضيات',
      fields: [F('count', 'عدد التمارين', 'number', { value: 20, min: 1, max: 200 }),
        SEL('level', 'المستوى', [OPT('easy', 'سهل — جداول 2 لـ5'),
          OPT('medium', 'متوسط — جداول 2 لـ9'), OPT('hard', 'صعب — أعداد أكبر')], 'medium'),
        F('table', 'جدول معين بس (اختياري، 0 يعني كل الجداول)', 'number',
          { value: 0, min: 0, max: 25, hint: 'مثال: 7 يعني تمارين جدول 7 بس' })],
      run: function (v) {
        var r = multiplicationTrainer(v.count, v.level, v.table);
        var head = 'تمارين جدول الضرب — مستوى ' + r.levelLabel +
          (r.table ? ' · جدول ' + r.table + ' بس' : '') + ' (' + r.count + ' تمرين)';
        return { text: head + '\n\n' + r.questionsText +
            '\n\n================\nمفتاح الإجابات (للمعلم / ولي الأمر — متوريهوش للطالب قبل ما يحل):\n\n' + r.answerKeyText,
          filename: 'multiplication-exercises.txt',
          note: r.repeated ? 'عدد التمارين أكبر من التمارين المختلفة المتاحة في المستوى ده، فبعضها هيتكرر.' : '' };
      } },
    { id: 'grade-converter', cat: 'edu', name: 'محوّل الدرجات والتقديرات',
      desc: 'حوّل بين النسبة المئوية وحروف A لـF ونقاط GPA والتقدير العربي (امتياز، جيد جدًا…).',
      keywords: 'grade converter percent letter gpa points تحويل درجات تقدير نسبة حروف نقاط امتياز',
      fields: [SEL('mode', 'هتحوّل من إيه؟', [OPT('percent', 'نسبة مئوية %'),
          OPT('letter', 'حرف (A لـF)'), OPT('gpa', 'نقاط GPA من 4')], 'percent'),
        F('value', 'القيمة', 'text', { value: '87', dir: 'ltr',
          hint: 'نسبة زي 87، أو حرف زي B، أو نقاط زي 3.3 — حسب اختيارك فوق' })],
      run: function (v) {
        var r = gradeConverter(v.mode, v.value);
        var lines = [];
        if (r.percent != null) lines.push('النسبة المئوية: ' + fmt(r.percent, 1) + '%');
        lines.push('الحرف: ' + r.letter,
          'التقدير العربي: ' + r.arabic,
          'نقاط GPA: ' + fmt(r.points, 2) + ' من 4',
          'نطاق النسبة للتقدير ده: ' + r.range);
        return { text: lines.join('\n'), note: EDU_BAND_NOTE, filename: 'grade-converter.txt' };
      } },
    { id: 'exam-revision-plan', cat: 'edu', name: 'خطة مراجعة قبل الامتحان (قالب)',
      desc: 'قالب خطة من تاريخ الامتحان وموادك وعدد الأيام: أيام مراجعة موزعة، اختبارات تجريبية، ويوم راحة قبل الامتحان.',
      keywords: 'exam revision plan study planner countdown خطة مراجعة امتحان مذاكرة اختبار تجريبي',
      fields: [F('examDate', 'تاريخ الامتحان', 'date', { wide: true }),
        F('subjects', 'المواد (سطر لكل مادة: الاسم، الوزن من 1 لـ5)', 'textarea',
          { wide: true, value: 'رياضيات، 5\nفيزياء، 4\nعربي، 3\nإنجليزي، 3',
            hint: 'الوزن الأعلى يعني مادة أصعب أو أهم وتتكرر أكتر في الخطة' }),
        F('days', 'عدد أيام الخطة قبل الامتحان', 'number', { value: 14, min: 2, max: 90 }),
        F('hours', 'ساعات المراجعة في اليوم', 'number', { value: 4, step: '0.5', min: 0.5, max: 12 })],
      run: function (v) {
        var r = examRevisionPlan(v.examDate, v.subjects, v.days, v.hours);
        var lines = ['خطة مراجعة قبل امتحان ' + eduDateText(r.exam) + ' — ' + r.totalDays +
          ' يوم (من ' + eduDateText(r.start) + ')، ' + fmt(r.hoursPerDay, 1) + ' ساعة في اليوم', ''];
        r.days.forEach(function (day) {
          lines.push('اليوم ' + day.dayNo + ' — ' + eduDateText(day.date) + ': ' + day.title);
          if (day.split) {
            lines.push('   ' + day.split.map(function (s) {
              return s.name + ' ' + fmt(s.hours, 1) + ' ساعة';
            }).join(' · '));
          }
          lines.push('   ' + day.detail);
        });
        lines.push('', 'يوم الامتحان: ' + eduDateText(r.exam) + ' — بالتوفيق!');
        if (r.uncovered.length) {
          lines.push('', 'تنبيه: الأيام مش مكفية كل المواد، والمواد دي مخدتش يوم مراجعة: ' +
            r.uncovered.join('، ') + ' — زوّد عدد الأيام أو قلّل المواد.');
        }
        return { text: lines.join('\n'), filename: 'exam-revision-plan.txt',
          note: 'دي خطة قالب بتوزع أيامك حسابيًا حسب أوزان المواد، وفيها ' + r.mockCount +
            ' اختبار تجريبي ويوم راحة قبل الامتحان — عدّلها على دروسك ومواعيدك الحقيقية.' };
      } },
    { id: 'exam-countdown', cat: 'edu', name: 'عدّاد تنازلي للامتحان',
      desc: 'كام يوم وساعة فاضلين على امتحانك بالظبط، مع رسالة على قد الوقت المتبقي.',
      keywords: 'exam countdown days left timer عد تنازلي امتحان باقي ايام ساعات تحفيز',
      fields: [F('subject', 'اسم المادة أو الامتحان (اختياري)', 'text', { placeholder: 'مثال: امتحان الرياضيات' }),
        F('date', 'تاريخ الامتحان', 'date'),
        F('time', 'وقت الامتحان', 'time', { value: '09:00' })],
      run: function (v) {
        var r = examCountdown(v.date, v.time);
        var name = String(v.subject || '').trim();
        var title = name ? name : 'الامتحان';
        var lines;
        if (r.past) {
          lines = [title + ' كان يوم ' + eduDateText(r.target) + '، وعدى عليه ' +
            r.days + ' يوم و' + r.hours + ' ساعة و' + r.minutes + ' دقيقة.'];
        } else {
          lines = ['فاضل على ' + title + ' (' + eduDateText(r.target) + '):',
            r.days + ' يوم و' + r.hours + ' ساعة و' + r.minutes + ' دقيقة و' + r.seconds + ' ثانية',
            'يعني حوالي ' + fmt(r.totalSeconds / 3600, 1) + ' ساعة من دلوقتي.'];
        }
        lines.push('', r.message);
        return { text: lines.join('\n'), filename: 'exam-countdown.txt',
          note: 'العد محسوب لحظة ما فتحت الأداة بتوقيت جهازك — حدّث أي خانة عشان يعيد الحساب.' };
      } },
    { id: 'mcq-generator', cat: 'edu', name: 'منظّم أسئلة اختيار من متعدد (قالب)',
      desc: 'قالب تنسيق وخلط لأسئلة انت كاتبها: بيخلط الاختيارات ويطلع مفتاح إجابة — مش توليد ذكاء اصطناعي ومبيخترعش أسئلة.',
      keywords: 'mcq generator multiple choice quiz questions template اسئلة اختيار من متعدد اختبار قالب مفتاح اجابة معلم',
      fields: [F('questions', 'الأسئلة (سطر لكل سؤال: السؤال | الصح | خطأ 1 | خطأ 2 | خطأ 3)', 'textarea',
          { wide: true, value: 'عاصمة مصر؟ | القاهرة | الإسكندرية | الجيزة | الأقصر\nكم يساوي 7 × 8؟ | 56 | 54 | 63 | 48',
            hint: 'الإجابة الصحيحة دايمًا تاني خانة بعد السؤال، والأداة هتخلط أماكن الاختيارات' }),
        F('shuffleChoices', 'اخلط أماكن الاختيارات', 'checkbox', { value: true }),
        F('shuffleQuestions', 'اخلط ترتيب الأسئلة كمان', 'checkbox')],
      run: function (v) {
        var r = mcqGenerator(v.questions, v.shuffleChoices, v.shuffleQuestions);
        return { text: 'أسئلة اختيار من متعدد (' + r.count + ' سؤال)\n\n' + r.questionsText +
            '\n\n================\nمفتاح الإجابة (للمعلم — متوريهوش للطلاب):\n\n' + r.answerKeyText,
          filename: 'mcq-questions.txt',
          note: 'ده قالب تنسيق وخلط بس: الأسئلة والإجابات من كتابتك انت، والأداة مبتولّدش أسئلة ولا تستخدم ذكاء اصطناعي.' };
      } },
    { id: 'absence-allowance-calculator', cat: 'edu', name: 'حاسبة الغياب المسموح',
      desc: 'من إجمالي المحاضرات ونسبة الغياب المسموحة وغيابك الحالي، اعرف تقدر تغيب كام محاضرة كمان من غير ما تعدي الحد.',
      keywords: 'absence allowance attendance calculator lectures غياب مسموح محاضرات حضور نسبة حرمان',
      fields: [F('total', 'إجمالي محاضرات المادة', 'number', { value: 30, min: 1, max: 1000 }),
        F('percent', 'نسبة الغياب المسموحة %', 'number', { value: 25, step: 'any', min: 0, max: 100,
          hint: 'من لائحة جامعتك أو مدرستك — الشائع 25%' }),
        F('current', 'غيابك الحالي (عدد المحاضرات)', 'number', { value: 3, min: 0, max: 1000 })],
      run: function (v) {
        var r = absenceAllowance(v.total, v.percent, v.current);
        var lines = ['إجمالي المحاضرات: ' + r.total,
          'نسبة الغياب المسموحة: ' + fmt(r.percent, 1) + '% — يعني أقصى غياب مسموح ' + r.maxAllowed + ' محاضرة',
          'غيابك الحالي: ' + r.current + ' محاضرة (' + fmt(r.usedPercent, 1) + '% من الإجمالي)'];
        if (r.overLimit) {
          lines.push('', 'انت عديت الحد المسموح بـ' + r.exceededBy + ' محاضرة — راجع شؤون الطلاب أو إدارة المادة بسرعة عشان تعرف موقفك.');
        } else if (r.remaining === 0) {
          lines.push('', 'وصلت للحد المسموح بالظبط — أي غياب زيادة هيعديك الحد، فحافظ على حضورك.');
        } else {
          lines.push('', 'تقدر تغيب ' + r.remaining + ' محاضرة كمان من غير ما تعدي الحد المسموح.');
        }
        return { text: lines.join('\n'), filename: 'absence-allowance.txt',
          note: 'الحساب بيقرّب الحد المسموح لتحت (كسور المحاضرة مش بتتحسب)، وبعض الجهات بتحسب النسبة من المحاضرات اللي اتعقدت فعلًا أو بتعد الغياب بعذر بشكل مختلف — اعتمد لائحة جهتك.' };
      } },
    { id: 'gpa-scale-converter', cat: 'edu', name: 'محوّل مقاييس المعدل GPA (تقريبي)', desc: 'حوّل معدلك تقريبيًا بين مقياس 4 ومقياس 5 والنسبة المئوية — تحويل خطي تقريبي معلن، مش معادلة رسمية.',
      keywords: 'gpa scale converter 4.0 5.0 percent تحويل معدل تراكمي مقياس نسبة مئوية تقريبي جامعة',
      fields: [F('value', 'المعدل', 'number', { value: 3.5, min: 0, step: 'any' }),
        SEL('fromScale', 'المقياس الحالي', [OPT('4', 'من 4'), OPT('5', 'من 5'), OPT('100', 'نسبة مئوية من 100')], '4')],
      run: function (v) {
        var r = gpaScaleConvert(v.value, v.fromScale);
        return { text: 'معدلك ' + fmt(r.value) + ' من ' + r.fromScale + ' يعادل تقريبيًا:\n' +
            'النسبة المئوية: ' + fmt(r.percent, 1) + '%\n' +
            'على مقياس 4: ' + fmt(r.gpa4) + '\n' +
            'على مقياس 5: ' + fmt(r.gpa5) + '\n' +
            'التقدير الشائع للنسبة دي: ' + r.band.arabic + ' (' + r.band.letter + ')',
          filename: 'gpa-scale-converter.txt',
          note: 'ده تحويل خطي تقريبي (نسبة من المقياس) — الجامعات بتستخدم جداول معادلة مختلفة، فاعتمد جدول جامعتك أو جهة التقديم الرسمي.' };
      } },
    { id: 'class-timetable-generator', cat: 'edu', name: 'مولّد جدول حصص أسبوعي', desc: 'وزّع حصص موادك الأسبوعية على أيام الدراسة وحصص اليوم في جدول جاهز للنسخ والطباعة.',
      keywords: 'class timetable generator school schedule periods جدول حصص أسبوعي مدرسة مواد توزيع',
      fields: [F('subjects', 'المواد (سطر لكل مادة: الاسم، الحصص أسبوعيًا)', 'textarea',
          { wide: true, value: 'عربي، 6\nرياضيات، 5\nإنجليزي، 5\nعلوم، 4\nدراسات، 3\nدين، 2\nحاسب، 2\nرياضة، 1\nفن، 1\nموسيقى، 1',
            hint: 'مثال: رياضيات، 5 — يعني 5 حصص رياضيات في الأسبوع' }),
        F('days', 'أيام الدراسة في الأسبوع', 'number', { value: 5, min: 1, max: 7 }),
        F('periods', 'الحصص في اليوم', 'number', { value: 6, min: 1, max: 12 }),
        SEL('startDay', 'أول يوم دراسة', [OPT('0', 'السبت'), OPT('1', 'الأحد'), OPT('2', 'الاثنين'),
          OPT('3', 'الثلاثاء'), OPT('4', 'الأربعاء'), OPT('5', 'الخميس'), OPT('6', 'الجمعة')], '1')],
      run: function (v) {
        var r = classTimetableGenerate(v.subjects, v.days, v.periods, v.startDay);
        var lines = ['جدول الحصص الأسبوعي (' + r.totalPeriods + ' حصة من سعة ' + r.capacity + ')', ''];
        r.days.forEach(function (day) {
          lines.push(day.dayName + ':');
          day.periods.forEach(function (name, i) {
            lines.push('  الحصة ' + (i + 1) + ': ' + name);
          });
          lines.push('');
        });
        lines.push('توزيع الحصص: ' + r.subjects.map(function (s) {
          return s.name + ' ' + (r.counts[s.name] || 0);
        }).join(' · '));
        return { text: lines.join('\n'), filename: 'class-timetable.txt',
          note: 'التوزيع حسابي بيوازن المواد على الأيام وبيتجنب تكرار المادة في نفس اليوم على قد ما يقدر — عدّله حسب معلمينك وقاعاتك ومواعيدك الحقيقية.' };
      } },
    { id: 'arabic-dictation-test', cat: 'edu', name: 'اختبار إملاء عربي', desc: 'كلمات من قائمة جاهزة بمستويات أو كلمات يدخلها المعلم: اعرضها، اخفيها، اكتبها من ذاكرتك، وتصحيح فوري.',
      keywords: 'arabic dictation test spelling words إملاء عربي اختبار كلمات همزة تاء مربوطة معلم',
      fields: [SEL('source', 'مصدر الكلمات', [OPT('builtin', 'قائمة جاهزة'), OPT('custom', 'كلمات من المعلم')], 'builtin'),
        SEL('level', 'مستوى القائمة الجاهزة', [OPT('easy', 'سهل — كلمات يومية'),
          OPT('medium', 'متوسط — همزات وتاء مربوطة'), OPT('hard', 'صعب — همزات متوسطة ومتطرفة')], 'easy'),
        F('customWords', 'كلمات المعلم (لو اخترت مصدر المعلم)', 'textarea',
          { wide: true, placeholder: 'اكتب الكلمات مفصولة بمسافات أو كل كلمة في سطر' }),
        F('count', 'عدد كلمات الاختبار', 'number', { value: 10, min: 1, max: 50 })],
      customRun: dictationCustomRun },
    { id: 'arithmetic-drill', cat: 'edu', name: 'تدريب عمليات حسابية', desc: 'أسئلة جمع وطرح وضرب وقسمة بمستويات سهل ومتوسط وصعب، سؤال سؤال مع تصحيح فوري ونتيجة.',
      keywords: 'arithmetic drill math practice addition subtraction multiplication division تدريب عمليات حسابية جمع طرح ضرب قسمة رياضيات اطفال',
      fields: [SEL('level', 'المستوى', [OPT('easy', 'سهل'), OPT('medium', 'متوسط'), OPT('hard', 'صعب')], 'easy'),
        SEL('operation', 'العملية', [OPT('mixed', 'مختلط — كل العمليات'), OPT('add', 'جمع'),
          OPT('sub', 'طرح'), OPT('mul', 'ضرب'), OPT('div', 'قسمة')], 'mixed'),
        F('count', 'عدد الأسئلة', 'number', { value: 10, min: 1, max: 50 })],
      customRun: arithmeticCustomRun },
    { id: 'cumulative-grade-estimator', cat: 'edu', name: 'مقدّر المعدل التراكمي', desc: 'قدّر معدلك التراكمي الجديد من معدلك السابق ومواد متوقعة بساعاتها، واعرف متوسط النقاط اللازم لهدفك.',
      keywords: 'cumulative gpa estimator target credits تقدير معدل تراكمي مواد ساعات نقاط هدف جامعة',
      fields: [F('prevGpa', 'معدلك التراكمي السابق من 4 (اختياري)', 'number', { min: 0, max: 4, step: 'any', placeholder: 'مثال: 3.2' }),
        F('prevCredits', 'ساعاتك السابقة (اختياري)', 'number', { min: 0, step: 'any', placeholder: 'مثال: 60' }),
        F('subjects', 'المواد المتوقعة (سطر لكل مادة: الاسم، الساعات، النقاط المتوقعة من 4)', 'textarea',
          { wide: true, value: 'فيزياء، 3، 3.7\nبرمجة، 3، 4\nعربي، 2، 3.3',
            hint: 'النقاط المتوقعة تقديرك انت لدرجتك في المادة' }),
        F('target', 'المعدل التراكمي المستهدف (اختياري)', 'number', { min: 0, max: 4, step: 'any', placeholder: 'مثال: 3.5' })],
      run: function (v) {
        var r = cumulativeGradeEstimate(v.prevGpa, v.prevCredits, v.subjects, v.target);
        var lines = [];
        if (r.prevGpa != null) lines.push('السابق: ' + fmt(r.prevGpa) + ' على ' + fmt(r.prevCredits, 0) + ' ساعة');
        lines.push('معدل المواد الجديدة وحده: ' + fmt(r.termGpa) + ' على ' + fmt(r.newCredits, 0) + ' ساعة');
        lines.push('------------------------');
        lines.push('المعدل التراكمي المقدّر: ' + fmt(r.estimatedCumulative) + ' من 4 (على ' + fmt(r.totalCredits, 0) + ' ساعة)');
        if (r.targetGpa != null) {
          if (r.requiredAvgPoints <= 0) {
            lines.push('هدفك ' + fmt(r.targetGpa) + ' مضمون حتى لو جبت صفر في المواد الجديدة — بس متجربش.');
          } else if (r.targetFeasible) {
            lines.push('عشان توصل لهدف ' + fmt(r.targetGpa) + ' محتاج متوسط نقاط ' + fmt(r.requiredAvgPoints) + ' في المواد الجديدة.');
          } else {
            lines.push('هدف ' + fmt(r.targetGpa) + ' مش ممكن بالمواد دي وحدها — محتاج متوسط ' + fmt(r.requiredAvgPoints) + ' وهو أعلى من 4. أقصى تراكمي ممكن دلوقتي ' +
              fmt((r.prevGpa * r.prevCredits + 4 * r.newCredits) / r.totalCredits) + '.');
          }
        }
        return { text: lines.join('\n'), filename: 'cumulative-gpa-estimate.txt',
          note: 'ده تقدير على نقاط متوقعة انت كتبتها ومقياس 4 — النتيجة الفعلية حسب درجاتك ولائحة جامعتك.' };
      } },
    { id: 'spaced-repetition-scheduler', cat: 'edu', name: 'جدولة مراجعة متباعدة (قالب)', desc: 'قالب مواعيد مراجعة متباعدة لدرس واحد: مذاكرة أولى ثم مراجعات بعد أيام متزايدة بتواريخ حقيقية.',
      keywords: 'spaced repetition scheduler review schedule template مراجعة متباعدة جدولة حفظ ذاكرة قالب تواريخ',
      fields: [F('topic', 'الدرس أو الموضوع', 'text', { placeholder: 'مثال: درس الهمزة المتوسطة' }),
        F('startDate', 'تاريخ أول مذاكرة (فاضي يعني النهاردة)', 'date'),
        SEL('plan', 'خطة التباعد', [OPT('standard', 'قياسية — لحد 60 يوم'),
          OPT('intensive', 'مكثفة — قبل امتحان قريب'), OPT('light', 'خفيفة — طويلة المدى')], 'standard')],
      run: function (v) {
        var startIso = String(v.startDate || '').trim() || eduIsoDate(new Date());
        var r = spacedRepetitionSchedule(v.topic, startIso, v.plan);
        var lines = ['قالب مراجعة متباعدة — ' + r.topic + ' (خطة ' + r.planLabel + ')', ''];
        r.sessions.forEach(function (s) {
          lines.push(s.session + '. ' + s.label + ': ' + eduDateText(s.date));
        });
        lines.push('', 'في كل مراجعة: حاول تفتكر الأول من غير ما تبص، وبعدين راجع اللي نسيته بس.');
        return { text: lines.join('\n'), filename: 'spaced-repetition.txt',
          note: 'دي مواعيد قالب بفترات ثابتة معروفة في المراجعة المتباعدة — لو نسيت درس في مراجعة، قرّب المراجعة اللي بعدها بدل ما تستنى الموعد.' };
      } },
    { id: 'english-verb-forms', cat: 'edu', name: 'مرجع تصريفات أفعال إنجليزية', desc: 'جدول بحث في أفعال إنجليزية شائعة: المصدر والماضي والتصريف الثالث والمعنى بالعربي.',
      keywords: 'english verb forms irregular past participle reference تصريفات أفعال إنجليزية ماضي تصريف ثالث قاموس',
      fields: [F('query', 'الفعل بالإنجليزية (فاضي لعرض الكل)', 'text', { dir: 'ltr', placeholder: 'go / teach / went' })],
      run: function (v) {
        var r = englishVerbForms(v.query);
        var lines;
        if (r.matches.length) {
          lines = [(r.query ? 'نتائج البحث عن «' + r.query + '»' : 'أفعال إنجليزية شائعة (' + r.total + ' فعل)') + ':', '',
            'المصدر — الماضي — التصريف الثالث — المعنى'];
          r.matches.forEach(function (verb) {
            lines.push(verb.base + ' — ' + verb.past + ' — ' + verb.participle + ' — ' + verb.meaning);
          });
        } else {
          lines = ['الفعل «' + r.query + '» مش في جدول الأفعال الشاذة الشائعة عندنا.',
            'لو هو فعل منتظم (regular) فتصريفه التقريبي: ' + r.regularGuess.base + ' — ' +
            r.regularGuess.past + ' — ' + r.regularGuess.participle];
        }
        return { text: lines.join('\n'), filename: 'english-verb-forms.txt',
          note: r.matches.length
            ? 'الجدول فيه ' + r.total + ' فعل شائع — ابحث بالمصدر أو الماضي أو التصريف الثالث.'
            : 'التصريف المنتظم ده قاعدة تقريبية عامة — تأكد من قاموس لو الفعل شاذ أو مضاعف الحرف الأخير.' };
      } },
    { id: 'multiplication-table-generator', cat: 'edu', name: 'مولّد جدول الضرب الكامل', desc: 'جدول ضرب رقم معين أو كل الجداول من 1 لـ12، جاهز للنسخ أو التحميل والطباعة.',
      keywords: 'multiplication table generator times tables جدول ضرب كامل طباعة اطفال رياضيات حفظ',
      fields: [F('number', 'جدول رقم كام (0 يعني كل الجداول 1–12)', 'number', { value: 7, min: 0, max: 100 }),
        F('upTo', 'لحد رقم كام', 'number', { value: 12, min: 1, max: 100 })],
      run: function (v) {
        var r = multiplicationTableGenerate(v.number, v.upTo);
        return { text: r.text, filename: 'multiplication-table.txt',
          note: r.number ? 'جدول ضرب ' + r.number + ' لحد ' + r.upTo + ' — انسخه أو حمّله للطباعة.'
            : 'كل جداول الضرب من 1 لـ12 لحد ' + r.upTo + ' — انسخها أو حمّلها للطباعة.' };
      } },
    { id: 'fraction-visualizer', cat: 'edu', name: 'مبسّط وممثّل الكسور بصريًا', desc: 'بسّط أي كسر وشوفه مرسومًا كشريط ملوّن، مع قيمته العشرية ونسبته وكسور مكافئة وعدد كسري.',
      keywords: 'fraction visualizer simplify equivalent mixed number كسر تبسيط مكافئ عدد كسري تمثيل بصري بسط مقام',
      fields: [F('numerator', 'البسط (الرقم اللي فوق)', 'number', { value: 6, step: '1' }),
        F('denominator', 'المقام (الرقم اللي تحت)', 'number', { value: 8, step: '1' })],
      run: function (v) {
        var r = fractionVisualize(v.numerator, v.denominator);
        var lines = ['الكسر: ' + r.numerator + '/' + r.denominator];
        lines.push(r.isSimplified
          ? 'هو في أبسط صورة خلاص: ' + r.simplified.numerator + '/' + r.simplified.denominator
          : 'أبسط صورة: ' + r.simplified.numerator + '/' + r.simplified.denominator +
            ' (قسمنا البسط والمقام على ' + r.gcd + ')');
        if (r.mixed) lines.push('كعدد كسري: ' + r.mixed.whole + ' و' + Math.abs(r.mixed.numerator) + '/' + r.mixed.denominator);
        lines.push('القيمة العشرية: ' + fmt(r.value, 4) + ' — النسبة المئوية: ' + fmt(r.percent, 1) + '%');
        lines.push('التمثيل النصي للجزء الكسري: ' + r.bar + ' (' + r.filledCells + ' من 20)');
        lines.push('كسور مكافئة: ' + r.equivalents.map(function (e) {
          return e.numerator + '/' + e.denominator;
        }).join(' = '));
        lines.push('', 'كود SVG للرسم:', r.svg);
        return { text: lines.join('\n'), filename: 'fraction.txt',
          preview: { type: 'svgimg', svg: r.svg },
          note: 'الشريط الملوّن فوق بيمثل الكسر المبسط — لو المقام كبير، الخلايا بتتقرب لأقرب خلية.' };
      } },
    { id: 'exam-score-needed', cat: 'edu', name: 'حاسبة الدرجة المطلوبة في النهائي', desc: 'محتاج كام في الامتحان النهائي عشان توصل لنسبتك المستهدفة، وهل الهدف ممكن أصلًا؟',
      keywords: 'exam score needed final grade target calculator درجة مطلوبة امتحان نهائي هدف نسبة أعمال سنة',
      fields: [F('obtained', 'درجاتك لحد دلوقتي (أعمال سنة واختبارات)', 'number', { value: 35, min: 0, step: 'any' }),
        F('maxSoFar', 'الدرجة الكاملة لحد دلوقتي', 'number', { value: 40, min: 0, step: 'any' }),
        F('finalMax', 'درجة الامتحان النهائي الكاملة', 'number', { value: 60, min: 0, step: 'any' }),
        F('target', 'النسبة الكلية المستهدفة %', 'number', { value: 85, min: 0, max: 100, step: 'any' })],
      run: function (v) {
        var r = examScoreNeeded(v.obtained, v.maxSoFar, v.finalMax, v.target);
        var lines = ['درجاتك الحالية: ' + fmt(r.obtained) + ' من ' + fmt(r.maxSoFar) +
          ' — والمجموع الكلي للمادة ' + fmt(r.totalMax) + ' (النهائي من ' + fmt(r.finalMax) + ')',
          'هدفك: ' + fmt(r.targetPercent, 1) + '% من المجموع الكلي', '------------------------'];
        if (r.status === 'already') {
          lines.push('هدفك مضمون خلاص حتى لو جبت صفر في النهائي — درجاتك الحالية وحدها ' +
            fmt(r.currentPercentOfTotal, 1) + '% من المجموع. برضه ذاكر، التقدير الأعلى يستاهل.');
        } else if (r.status === 'impossible') {
          lines.push('الهدف ده مش ممكن حسابيًا — حتى لو جبت الدرجة الكاملة في النهائي، أقصى نسبة توصلها ' +
            fmt(r.maxPossiblePercent, 1) + '%. ركّز على أقرب هدف ممكن.');
        } else {
          lines.push('محتاج في النهائي: ' + fmt(r.needed) + ' درجة من ' + fmt(r.finalMax) +
            ' — يعني ' + fmt(r.neededPercentOfFinal, 1) + '% من ورقة النهائي.');
          lines.push('أقصى نسبة ممكنة لو جبت الدرجة الكاملة: ' + fmt(r.maxPossiblePercent, 1) + '%');
        }
        return { text: lines.join('\n'), filename: 'exam-score-needed.txt',
          note: 'الحساب على الدرجات اللي كتبتها — لو فيه درجات إضافية أو رأفة أو توزيع مختلف في لائحتك، عدّل الأرقام.' };
      } },
    { id: 'quran-memorization-scheduler', cat: 'edu', name: 'مخطط جدول حفظ القرآن', desc: 'خطة حفظ بعدد صفحات أو آيات يوميًا وأيام حفظ أسبوعيًا وتاريخ إتمام متوقع — خطة ومواعيد فقط، بدون نص قرآني.',
      keywords: 'quran memorization scheduler plan pages ayahs جدول حفظ قرآن خطة صفحات آيات تاريخ إتمام',
      fields: [SEL('mode', 'وحدة الحفظ اليومية', [OPT('pages', 'صفحات يوميًا'), OPT('ayahs', 'آيات يوميًا')], 'pages'),
        F('total', 'إجمالي المطلوب حفظه (صفحات أو آيات)', 'number', { value: 604, min: 1, step: '1',
          hint: '604 صفحة هو الشائع في مصحف المدينة — عدّل الرقم حسب مصحفك أو الجزء اللي هتحفظه' }),
        F('perDay', 'مقدار الحفظ في اليوم الواحد', 'number', { value: 1, min: 0, step: 'any' }),
        F('daysPerWeek', 'أيام الحفظ في الأسبوع', 'number', { value: 6, min: 1, max: 7 }),
        F('startDate', 'تاريخ بداية الحفظ (فاضي يعني النهاردة)', 'date')],
      run: function (v) {
        var startIso = String(v.startDate || '').trim() || eduIsoDate(new Date());
        var r = quranMemorizationSchedule(v.mode, v.total, v.perDay, startIso, v.daysPerWeek);
        var lines = ['خطة حفظ: ' + fmt(r.total, 0) + ' ' + r.unit + ' بمقدار ' + fmt(r.perDay) + ' ' + r.unit +
          ' في يوم الحفظ، ' + r.daysPerWeek + ' أيام أسبوعيًا',
          'البداية: ' + eduDateText(r.start),
          'أيام الحفظ اللازمة: ' + fmt(r.studyDaysNeeded, 0) + ' يوم حفظ (' + fmt(r.calendarDays, 0) + ' يوم على التقويم مع أيام الراحة)',
          'تاريخ الإتمام المتوقع: ' + eduDateText(r.finish)];
        if (r.milestones.length) {
          lines.push('', 'محطات على الطريق:');
          r.milestones.forEach(function (m) {
            lines.push('- حوالي ' + m.percent + '% (' + fmt(m.cumulative, 0) + ' ' + r.unit + ') بحلول ' + eduDateText(m.date));
          });
        }
        lines.push('', 'نصيحة للثبات: اربط الحفظ بوقت ثابت، وراجع القديم قبل الجديد كل يوم — المراجعة هي اللي بتثبّت الحفظ.');
        return { text: lines.join('\n'), filename: 'quran-memorization-plan.txt',
          note: 'دي خطة مواعيد بس من أرقامك — مفيهاش أي نص قرآني. الإجمالي الافتراضي قابل للتعديل حسب مصحفك، وتاريخ الإتمام بيفترض الالتزام من غير انقطاع.' };
      } },
    { id: 'international-grade-converter', cat: 'edu', name: 'محوّل درجات دولي (تقريبي)', desc: 'حوّل درجتك تقريبيًا بين النسبة وGPA والفرنسي من 20 والألماني والشرف البريطاني — تحويل تقريبي معلن، مش معادلة رسمية.',
      keywords: 'international grade converter gpa french german uk honours تحويل درجات دولي تقريبي فرنسي ألماني بريطاني معادلة',
      fields: [SEL('system', 'نظام درجتك الحالي', [OPT('percent', 'نسبة مئوية %'), OPT('gpa4', 'GPA من 4'),
          OPT('french20', 'فرنسي من 20'), OPT('german6', 'ألماني من 1 لـ6'), OPT('uk', 'شرف بريطاني')], 'percent'),
        F('value', 'الدرجة (للبريطاني اكتب First أو 2:1 أو 2:2 أو Third)', 'text', { value: '85' })],
      run: function (v) {
        var r = internationalGradeConvert(v.system, v.value);
        var lines = [
          'من نظام: ' + r.sourceLabel,
          'النسبة المئوية التقريبية: ' + fmt(r.percent, 1) + '% (' + r.arabicBand + ' ' + r.letter + ')',
          'GPA من 4 تقريبيًا: ' + fmt(r.gpa4, 2),
          'فرنسي من 20 تقريبيًا: ' + fmt(r.french20, 1),
          'ألماني تقريبيًا: ' + fmt(r.german6, 1) + ' (1 هي الأفضل)',
          'شرف بريطاني تقريبيًا: ' + r.ukBand];
        return { text: lines.join('\n'), filename: 'international-grade.txt',
          note: 'كل التحويلات دي تقريبية بخطوط مستقيمة بين الأنظمة — المعادلة الرسمية بتختلف حسب الجامعة والبلد وجهة الاعتماد، فاعتمد الجهة الرسمية لأي تقديم.' };
      } },
    { id: 'english-vocabulary-quiz', cat: 'edu', name: 'اختبار مفردات إنجليزية تفاعلي', desc: 'اختبار مفردات إنجليزية تفاعلي بثلاث مستويات وتصحيح فوري — أسئلة مدمجة في الأداة.',
      keywords: 'english vocabulary quiz words test مفردات إنجليزية اختبار كلمات معاني مستوى',
      fields: [SEL('level', 'المستوى', [OPT('easy', 'سهل'), OPT('medium', 'متوسط'), OPT('hard', 'صعب')], 'medium'),
        F('count', 'عدد الأسئلة', 'number', { value: 10, min: 1, max: 30, step: 1 })],
      customRun: function (ctx, v) {
        eduQuizCustomRun(ctx, v, {
          state: vocabQuizState, title: 'اختبار المفردات الإنجليزية', filename: 'english-vocabulary-quiz.txt',
          signature: function (val) { return [val.level, val.count].join('|'); },
          generate: function (val) { return englishVocabQuizGenerate(val.level, val.count); }
        });
      } },
    { id: 'arabic-grammar-quiz', cat: 'edu', name: 'تدريب نحو عربي تفاعلي', desc: 'تدريب نحو عربي تفاعلي بأسئلة إعراب مدمجة وتصحيح فوري مع شرح الإجابة.',
      keywords: 'arabic grammar quiz nahw irab نحو عربي إعراب تدريب اختبار قواعد شرح',
      fields: [F('count', 'عدد الأسئلة', 'number', { value: 10, min: 1, max: 30, step: 1 })],
      customRun: function (ctx, v) {
        eduQuizCustomRun(ctx, v, {
          state: grammarQuizState, title: 'تدريب النحو العربي', filename: 'arabic-grammar-quiz.txt',
          signature: function (val) { return String(val.count); },
          generate: function (val) { return arabicGrammarQuizGenerate(val.count); }
        });
      } },
    { id: 'university-admission-estimator', cat: 'edu', name: 'تقدير قبول جامعي بإدخال يدوي', desc: 'قارن نسبتك بحد أدنى انت بتدخله بنفسك ومقاعد وترتيب اختياريين — من غير أي ادعاء بحدود رسمية.',
      keywords: 'university admission chance cutoff seats rank قبول جامعة تنسيق حد أدنى مقاعد ترتيب تقدير',
      fields: [F('myPercent', 'نسبتك %', 'number', { value: 92, min: 0, max: 100, step: 'any' }),
        F('cutoff', 'الحد الأدنى اللي بتقارن بيه % (من إدخالك)', 'number', { value: 90, min: 0, max: 100, step: 'any',
          hint: 'اكتب حد سنة فاتت أو حد متوقع من مصدرك انت — الأداة مفيهاش حدود رسمية' }),
        F('seats', 'عدد المقاعد (اختياري)', 'number', { value: '', min: 0, step: 1 }),
        F('rank', 'ترتيبك (اختياري)', 'number', { value: '', min: 0, step: 1 })],
      run: function (v) {
        var r = admissionChanceEstimate(v.myPercent, v.cutoff, v.seats, v.rank);
        var lines = [
          'نسبتك: ' + fmt(r.myPercent, 2) + '% · الحد اللي دخلته: ' + fmt(r.cutoffPercent, 2) + '%',
          'الفرق: ' + (r.gap >= 0 ? '+' : '') + fmt(r.gap, 2) + ' نقطة',
          r.statusText];
        if (r.neededImprovement > 0) lines.push('محتاج تحسين حوالي ' + fmt(r.neededImprovement, 2) + ' نقطة عشان توصل للحد اللي دخلته.');
        if (r.rankStatus) lines.push(r.rankStatus);
        return { text: lines.join('\n'), filename: 'admission-estimate.txt',
          note: 'ده تقدير مقارن بأرقامك انت بس — مش نتيجة تنسيق ولا حد رسمي. الحدود الفعلية بتتغير كل سنة حسب عدد المتقدمين والمقاعد، فتابع الجهة الرسمية.' };
      } },
    { id: 'graduation-project-plan-template', cat: 'edu', name: 'قالب مخطط مشروع تخرج', desc: 'قالب مخطط مشروع تخرج بمراحل ومهام موزعة على أسابيع مدة مشروعك.',
      keywords: 'graduation project plan template phases مشروع تخرج مخطط قالب مراحل خطة فريق',
      fields: [F('title', 'عنوان المشروع', 'text', { wide: true, value: 'نظام إدارة مكتبة جامعية' }),
        F('team', 'أعضاء الفريق — كل عضو في سطر', 'textarea', { wide: true, value: 'أحمد\nسارة\nمحمد' }),
        F('supervisor', 'المشرف (اختياري)', 'text', { value: '' }),
        F('field', 'مجال المشروع (اختياري)', 'text', { value: 'نظم معلومات' }),
        F('weeks', 'مدة المشروع بالأسابيع', 'number', { value: 14, min: 2, max: 52, step: 1 })],
      run: function (v) {
        var r = graduationProjectPlanTemplate(v.title, v.team, v.supervisor, v.weeks, v.field);
        return { text: r.text, filename: 'graduation-project-plan.txt',
          note: 'قالب توزيع مراحل عام — عدّل النسب والمهام على متطلبات كليتك ومشرفك ومواعيد التسليم الرسمية.' };
      } },
    { id: 'certificate-generator', cat: 'edu', name: 'مولّد شهادة تقدير (قالب)', desc: 'شهادة تقدير بقالب جاهز على كانفس وتحميل PNG — قالب تقديري، مش مستند رسمي معتمد.',
      keywords: 'certificate generator template appreciation award شهادة تقدير قالب تحميل png تكريم',
      fields: [F('name', 'اسم صاحب الشهادة', 'text', { wide: true, value: 'أحمد محمد' }),
        F('achievement', 'الإنجاز أو الدورة', 'text', { wide: true, value: 'إتمام دورة أساسيات البرمجة بنجاح' }),
        F('issuer', 'الجهة المانحة (اختياري)', 'text', { wide: true, value: 'أكاديمية التدريب' }),
        F('dateText', 'التاريخ كنص (اختياري)', 'text', { value: '' }),
        SEL('style', 'قالب الشهادة', [OPT('navy', 'كحلي ودهبي'), OPT('burgundy', 'عنابي ودهبي'), OPT('green', 'أخضر ودهبي')], 'navy')],
      customRun: certificateCustomRun },
    { id: 'high-school-total-calculator', cat: 'edu', name: 'حاسبة مجموع ثانوية بأوزان يدوية', desc: 'مجموع ونسبة ثانوية بمواد وأوزان انت بتدخلها بنفسك — من غير افتراض نظام رسمي معين.',
      keywords: 'high school total weighted percent subjects مجموع ثانوية أوزان مواد نسبة تنسيق',
      fields: [F('subjects', 'المواد — كل مادة في سطر: المادة، الدرجة، الدرجة الكاملة، الوزن (اختياري)', 'textarea',
          { wide: true, value: 'عربي، 72، 80، 1\nرياضيات، 55، 60، 2\nإنجليزي، 45، 50، 1\nفيزياء، 52، 60، 1',
            hint: 'الوزن اختياري وافتراضيًا 1 — زوّده للمواد اللي نظامك بيحسبها بوزن أكبر' })],
      run: function (v) {
        var r = highSchoolTotalCalc(v.subjects);
        var lines = r.subjects.map(function (s) {
          return s.name + ': ' + fmt(s.score) + ' من ' + fmt(s.max) + ' = ' + fmt(s.percent, 1) + '%' +
            (s.weight !== 1 ? ' (وزن ' + fmt(s.weight) + ')' : '');
        });
        lines.push('------------------------',
          'المجموع الخام: ' + fmt(r.totalScore) + ' من ' + fmt(r.totalMax) + ' = ' + fmt(r.rawPercent, 2) + '%',
          'النسبة الموزونة بالأوزان اللي دخلتها: ' + fmt(r.weightedPercent, 2) + '%');
        return { text: lines.join('\n'), filename: 'high-school-total.txt',
          note: 'الأوزان والدرجات الكاملة من إدخالك انت — أنظمة حساب المجموع والمواد المضافة بتختلف حسب البلد والسنة، فاعتمد نظامك الرسمي.' };
      } },
    { id: 'book-reading-planner', cat: 'edu', name: 'مخطط قراءة كتاب', desc: 'خطة قراءة كتاب بصفحات يومية وأيام قراءة أسبوعية وتاريخ انتهاء ومحطات، وهدف تاريخ اختياري.',
      keywords: 'book reading planner pages finish date plan قراءة كتاب صفحات خطة انتهاء هدف',
      fields: [F('pages', 'عدد صفحات الكتاب', 'number', { value: 320, min: 1, step: 1 }),
        F('perDay', 'صفحات في يوم القراءة', 'number', { value: 20, min: 0, step: 'any' }),
        F('daysPerWeek', 'أيام قراءة في الأسبوع', 'number', { value: 6, min: 1, max: 7, step: 1 }),
        F('startDate', 'تاريخ البداية (فاضي يعني النهاردة)', 'date'),
        F('targetDate', 'تاريخ انتهاء مستهدف (اختياري)', 'date')],
      run: function (v) {
        var startIso = String(v.startDate || '').trim() || eduIsoDate(new Date());
        var r = bookReadingPlan(v.pages, v.perDay, v.daysPerWeek, startIso, v.targetDate);
        var lines = [
          'كتاب ' + fmt(r.totalPages, 0) + ' صفحة بمعدل ' + fmt(r.pagesPerDay) + ' صفحة في يوم القراءة، ' +
            r.daysPerWeek + ' أيام أسبوعيًا',
          'البداية: ' + r.startText,
          'أيام قراءة لازمة: ' + fmt(r.readingDays, 0) + ' يوم (' + fmt(r.calendarDays, 0) + ' يوم على التقويم مع أيام الراحة)',
          'تاريخ الانتهاء المتوقع: ' + r.finishText];
        if (r.milestones.length) {
          lines.push('', 'محطات على الطريق:');
          r.milestones.forEach(function (m) {
            lines.push('- حوالي ' + m.percent + '% (صفحة ' + fmt(m.page, 0) + ') بحلول ' + m.dateText);
          });
        }
        if (r.target) {
          lines.push('', 'هدفك تنتهي بحلول ' + r.target.dateText + ': ' +
            (r.target.feasibleAtCurrentPace
              ? 'المعدل الحالي يكفي ويخلص قبل الهدف.'
              : 'المعدل الحالي مش هيكفي — محتاج حوالي ' + fmt(r.target.pagesPerDayNeeded, 0) +
                ' صفحة في يوم القراءة عشان تلحق الهدف.'));
        }
        return { text: lines.join('\n'), filename: 'book-reading-plan.txt',
          note: 'الخطة بافتراض الالتزام بالمعدل من غير انقطاع — يوم فاتك مش نهاية العالم، كمّل من مكانك.' };
      } },
    { id: 'fractions-percent-drill', cat: 'edu', name: 'تدريب كسور ونسب مئوية تفاعلي', desc: 'تدريب تفاعلي على تبسيط الكسور وجمعها وتحويلها لنسب مئوية وحساب نسبة من عدد، بتصحيح فوري وشرح.',
      keywords: 'fractions percent drill simplify practice كسور نسب مئوية تدريب تبسيط جمع تحويل',
      fields: [SEL('level', 'المستوى', [OPT('easy', 'سهل'), OPT('medium', 'متوسط'), OPT('hard', 'صعب')], 'medium'),
        F('count', 'عدد الأسئلة', 'number', { value: 10, min: 1, max: 30, step: 1 })],
      customRun: function (ctx, v) {
        eduQuizCustomRun(ctx, v, {
          state: fractionsQuizState, title: 'تدريب الكسور والنسب المئوية', filename: 'fractions-percent-drill.txt',
          signature: function (val) { return [val.level, val.count].join('|'); },
          generate: function (val) { return fractionsPercentDrillGenerate(val.level, val.count); }
        });
      } },
    { id: 'student-id-card-template', cat: 'edu', name: 'مولّد بطاقة تعريف طالب (قالب)', desc: 'بطاقة تعريف طالب بقالب كانفس وتحميل PNG ومكان فاضي للصورة — قالب، مش بطاقة رسمية.',
      keywords: 'student id card template generator بطاقة تعريف طالب قالب مدرسة تحميل',
      fields: [F('name', 'اسم الطالب', 'text', { wide: true, value: 'أحمد محمد' }),
        F('school', 'اسم المدرسة أو الجهة', 'text', { wide: true, value: 'مدرسة النور' }),
        F('grade', 'الصف أو المرحلة (اختياري)', 'text', { value: 'الصف الثالث الثانوي' }),
        F('studentId', 'رقم الطالب (اختياري)', 'text', { value: '' }),
        F('year', 'العام الدراسي (اختياري)', 'text', { value: '' })],
      customRun: studentIdCardCustomRun },
    { id: 'study-days-remaining-planner', cat: 'edu', name: 'حاسبة أيام دراسة متبقية وهدف يومي', desc: 'كام يوم فاضل على الامتحان وكام درس أو صفحة لازم تخلصها في يوم المذاكرة والساعة.',
      keywords: 'study days remaining daily goal exam countdown plan أيام متبقية هدف يومي مذاكرة امتحان خطة',
      fields: [F('examDate', 'تاريخ الامتحان أو الهدف', 'date'),
        F('totalUnits', 'إجمالي الدروس أو الصفحات', 'number', { value: 120, min: 0, step: 'any' }),
        F('doneUnits', 'اللي خلصته فعلًا', 'number', { value: 30, min: 0, step: 'any' }),
        F('hoursPerDay', 'ساعات مذاكرة في اليوم', 'number', { value: 3, min: 0, step: 'any' }),
        F('daysPerWeek', 'أيام مذاكرة في الأسبوع', 'number', { value: 6, min: 1, max: 7, step: 1 })],
      run: function (v) {
        if (!String(v.examDate || '').trim()) err('اختر تاريخ الامتحان أو الهدف الأول.');
        var r = studyDaysRemainingPlan(v.examDate, eduIsoDate(new Date()),
          v.totalUnits, v.doneUnits, v.hoursPerDay, v.daysPerWeek);
        var lines = [
          'الهدف: ' + r.examText + ' — فاضل ' + fmt(r.daysLeft, 0) + ' يوم على التقويم',
          'أيام مذاكرة فعلية بمعدل ' + r.daysPerWeek + ' أيام أسبوعيًا: ' + fmt(r.studyDays, 0) + ' يوم',
          'خلصت ' + fmt(r.doneUnits) + ' من ' + fmt(r.totalUnits) + ' (' + fmt(r.donePercent, 1) + '%) — الباقي ' + fmt(r.remainingUnits)];
        if (r.alreadyDone) {
          lines.push('خلصت كل اللي خططت له — وقت المراجعة والحل بامتحانات سابقة.');
        } else if (r.unitsPerStudyDay != null && r.studyDays > 0) {
          lines.push('هدفك اليومي: حوالي ' + fmt(Math.ceil(r.unitsPerStudyDay * 10) / 10, 1) +
            ' درس/صفحة في يوم المذاكرة (حوالي ' + fmt(r.unitsPerHour, 1) + ' في الساعة)',
            'إجمالي ساعات مذاكرة متاحة: حوالي ' + fmt(r.totalHours, 0) + ' ساعة');
        } else {
          lines.push('مفيش أيام مذاكرة فاضلة قبل الهدف بالمعدل ده — راجع التاريخ أو زوّد أيام الأسبوع.');
        }
        return { text: lines.join('\n'), filename: 'study-days-remaining.txt',
          note: 'الحساب بيعتبر أيام المذاكرة من بكرة لحد يوم الامتحان، وبيوزع الباقي بالتساوي — سيب آخر أيام للمراجعة مش للدروس الجديدة.' };
      } },
    { id: 'parent-teacher-meeting-template', cat: 'edu', name: 'قالب اجتماع ولي أمر ومعلم', desc: 'قالب اجتماع ولي أمر: جدول أعمال ونقاط قوة ومتابعة وأهداف وجدول خطوات بمسؤول وموعد.',
      keywords: 'parent teacher meeting template conference قالب اجتماع ولي أمر معلم طالب متابعة',
      fields: [F('student', 'اسم الطالب', 'text', { wide: true, value: 'يوسف أحمد' }),
        F('className', 'الصف أو الفصل (اختياري)', 'text', { value: 'الصف الرابع — فصل 2' }),
        F('teacher', 'اسم المعلم (اختياري)', 'text', { value: '' }),
        F('when', 'موعد الاجتماع (اختياري)', 'text', { value: '' }),
        F('strengths', 'نقاط القوة — كل نقطة في سطر (اختياري)', 'textarea',
          { wide: true, value: 'متفوق في الرياضيات\nبيشارك في أنشطة الفصل' }),
        F('concerns', 'نقاط تحتاج متابعة — كل نقطة في سطر (اختياري)', 'textarea',
          { wide: true, value: 'الواجبات بتتسلم متأخر أحيانًا\nالقراءة الجهرية محتاجة تدريب' }),
        F('goals', 'أهداف مقترحة — كل هدف في سطر (اختياري)', 'textarea',
          { wide: true, value: 'قراءة 15 دقيقة يوميًا في البيت\nتسليم الواجب في موعده لمدة شهر' })],
      run: function (v) {
        var r = parentTeacherMeetingTemplate(v.student, v.className, v.teacher, v.when,
          v.strengths, v.concerns, v.goals);
        return { text: r.text, filename: 'parent-teacher-meeting.txt',
          note: 'قالب تنظيم للاجتماع — ابدأ بنقاط القوة، وخلي النقاط الحساسة بأمثلة محددة وحلول عملية مش لوم.' };
      } },
    { id: 'student-progress-report-template', cat: 'edu', name: 'قالب تقرير تقدم طالب', desc: 'قالب تقرير تقدم: درجات المواد ونسبها والمجموع العام ونقاط القوة وخطوات التحسين — قالب، مش مستند رسمي.',
      keywords: 'student progress report template grades قالب تقرير تقدم طالب درجات مستوى',
      fields: [F('student', 'اسم الطالب', 'text', { wide: true, value: 'مريم خالد' }),
        F('className', 'الصف أو الفصل (اختياري)', 'text', { value: 'الصف السادس' }),
        F('period', 'الفترة (اختياري)', 'text', { value: 'الفصل الدراسي الأول' }),
        F('scores', 'درجات المواد — كل مادة في سطر: المادة, الدرجة, الدرجة النهائية', 'textarea',
          { wide: true, value: 'لغة عربية, 45, 50\nرياضيات, 38, 40\nعلوم, 27, 30\nلغة إنجليزية, 42, 50' }),
        F('strengths', 'نقاط القوة — كل نقطة في سطر (اختياري)', 'textarea',
          { wide: true, value: 'اجتهاد واضح في الواجبات\nتعاون ممتاز مع زملائها' }),
        F('nextSteps', 'خطوات التحسين — كل خطوة في سطر (اختياري)', 'textarea',
          { wide: true, value: 'تدريب إضافي على مفردات اللغة الإنجليزية\nمراجعة أسبوعية قصيرة قبل الاختبارات' })],
      run: function (v) {
        var r = studentProgressReportTemplate(v.student, v.className, v.period,
          v.scores, v.strengths, v.nextSteps);
        return { text: r.text, filename: 'student-progress-report.txt',
          note: 'ده قالب تقرير داخلي للمتابعة مع ولي الأمر — مش شهادة أو مستند رسمي، والتقدير على نظام شائع ممكن يختلف عن نظام مدرستك.' };
      } },
    { id: 'lesson-plan-template', cat: 'edu', name: 'قالب خطة درس', desc: 'قالب خطة درس بأهداف ووسائل وسير درس موزع بالدقائق على مدة الحصة وتقويم وتكليف.',
      keywords: 'lesson plan template teacher objectives قالب خطة درس تحضير معلم أهداف حصة',
      fields: [F('subject', 'المادة', 'text', { value: 'رياضيات' }),
        F('lesson', 'عنوان الدرس', 'text', { wide: true, value: 'جمع الكسور ذات المقامات المختلفة' }),
        F('grade', 'الصف أو المستوى (اختياري)', 'text', { value: 'الصف الخامس الابتدائي' }),
        F('duration', 'مدة الحصة بالدقائق', 'number', { value: 45, min: 10, max: 240, step: 1 }),
        F('objectives', 'أهداف الدرس — كل هدف في سطر', 'textarea',
          { wide: true, value: 'يوحّد مقامات كسرين باستخدام المضاعف المشترك\nيجمع كسرين بمقامات مختلفة ويبسّط الناتج' }),
        F('materials', 'الوسائل والمواد — كل وسيلة في سطر (اختياري)', 'textarea',
          { wide: true, value: 'شرائح بصرية للكسور\nبطاقات تدريب' }),
        F('activities', 'أنشطة الدرس بالترتيب — كل نشاط في سطر (اختياري، سيبه فاضي لتوزيع تلقائي)', 'textarea',
          { wide: true, value: '' })],
      run: function (v) {
        var r = lessonPlanTemplate(v.subject, v.lesson, v.grade, v.duration,
          v.objectives, v.materials, v.activities);
        return { text: r.text, filename: 'lesson-plan.txt',
          note: 'قالب تحضير — التوزيع بالدقائق نقطة بداية، عدّله حسب مستوى فصلك وطبيعة الدرس.' };
      } },
    { id: 'classroom-seating-planner', cat: 'edu', name: 'مخطط جلوس فصل دراسي', desc: 'أسماء الطلاب تتحول لشبكة جلوس صفوف ومقاعد، بنفس الترتيب أو بتوزيع عشوائي.',
      keywords: 'classroom seating planner chart grid students مخطط جلوس فصل مقاعد صفوف طلاب',
      fields: [F('names', 'أسماء الطلاب — كل اسم في سطر', 'textarea',
          { wide: true, value: 'أحمد\nسارة\nمحمد\nنور\nيوسف\nمريم\nعمر\nهنا\nكريم\nليلى' }),
        F('columns', 'عدد المقاعد في الصف الواحد', 'number', { value: 4, min: 1, max: 12, step: 1 }),
        SEL('mode', 'طريقة التوزيع', [OPT('order', 'بنفس ترتيب الأسماء'),
          OPT('shuffle', 'خلط عشوائي')], 'order')],
      run: function (v) {
        var r = classroomSeatingPlanner(v.names, v.columns, v.mode);
        return { text: r.text, filename: 'classroom-seating.txt',
          note: 'راجع التوزيع العشوائي قبل اعتماده — احتياجات زي ضعف النظر أو فصل طلاب معينين قرارك انت.' };
      } },
    { id: 'random-student-picker', cat: 'edu', name: 'اختيار طالب عشوائي', desc: 'اختيار طالب أو أكتر عشوائيًا من قائمة الأسماء، من غير تكرار أو بتكرار مسموح.',
      keywords: 'random student picker name selector classroom اختيار طالب عشوائي أسماء فصل قرعة',
      fields: [F('names', 'أسماء الطلاب — كل اسم في سطر', 'textarea',
          { wide: true, value: 'أحمد\nسارة\nمحمد\nنور\nيوسف\nمريم\nعمر\nهنا' }),
        F('count', 'عدد الطلاب المطلوب اختيارهم', 'number', { value: 1, min: 1, max: 100, step: 1 }),
        SEL('repeat', 'التكرار', [OPT('no', 'من غير تكرار'), OPT('yes', 'بتكرار مسموح')], 'no')],
      run: function (v) {
        var r = randomStudentPicker(v.names, v.count, v.repeat);
        return { text: r.text, filename: 'random-student.txt',
          note: 'الاختيار عشوائي على جهازك — لو طالب اتختار كتير بالصدفة، شيل اسمه مؤقتًا من القائمة عشان تدي فرصة لغيره.' };
      } },
    { id: 'homework-tracker-template', cat: 'edu', name: 'قالب متابع واجبات منزلية', desc: 'قالب جدول متابعة واجبات أسبوعي بالمواد وأيام الأسبوع لحد 8 أسابيع.',
      keywords: 'homework tracker template checklist weekly قالب متابع واجبات منزلية جدول أسبوعي',
      fields: [F('title', 'اسم الطالب أو الفصل (اختياري)', 'text', { wide: true, value: 'يوسف — الصف الرابع' }),
        F('subjects', 'المواد — كل مادة في سطر', 'textarea',
          { wide: true, value: 'لغة عربية\nرياضيات\nلغة إنجليزية\nعلوم\nدراسات اجتماعية' }),
        F('weeks', 'عدد الأسابيع', 'number', { value: 4, min: 1, max: 8, step: 1 })],
      run: function (v) {
        var r = homeworkTrackerTemplate(v.title, v.subjects, v.weeks);
        return { text: r.text, filename: 'homework-tracker.txt',
          note: 'قالب للطباعة أو النسخ في كراسة — أيام الأسبوع من السبت للخميس، عدّلها لو أسبوعك مختلف.' };
      } },
    { id: 'reading-log-template', cat: 'edu', name: 'قالب سجل قراءة', desc: 'قالب سجل قراءة يومي بهدف دقائق وتواريخ اختيارية وخانات للكتاب والصفحات وتوقيع ولي الأمر.',
      keywords: 'reading log template tracker minutes books قالب سجل قراءة متابعة كتب دقائق',
      fields: [F('student', 'اسم الطالب (اختياري)', 'text', { wide: true, value: 'نور الدين' }),
        F('goal', 'هدف القراءة اليومي بالدقائق', 'number', { value: 20, min: 1, max: 600, step: 1 }),
        F('days', 'عدد أيام السجل', 'number', { value: 14, min: 1, max: 31, step: 1 }),
        F('startDate', 'تاريخ بداية السجل (اختياري)', 'date')],
      run: function (v) {
        var r = readingLogTemplate(v.student, v.goal, v.days, v.startDate);
        return { text: r.text, filename: 'reading-log.txt',
          note: 'قالب متابعة — الهدف بالدقائق مش بالصفحات عشان يناسب أي مستوى قراءة، وكافئ الاستمرارية مش السرعة.' };
      } },
    { id: 'exam-day-checklist', cat: 'edu', name: 'قائمة يوم الامتحان', desc: 'قائمة تجهيز ليوم الامتحان: الليلة اللي قبلها والصباح وداخل اللجنة وبعدها، مع إضافاتك الخاصة.',
      keywords: 'exam day checklist preparation test قائمة يوم الامتحان تجهيز اختبار مذاكرة',
      fields: [F('subject', 'المادة أو الامتحان', 'text', { wide: true, value: 'رياضيات — امتحان نهاية الفصل' }),
        F('examDate', 'تاريخ الامتحان (اختياري)', 'date'),
        F('examTime', 'موعد الامتحان (اختياري)', 'text', { value: '9 صباحًا' }),
        F('extras', 'حاجات إضافية عايز تفتكرها — كل حاجة في سطر (اختياري)', 'textarea',
          { wide: true, value: 'الآلة الحاسبة العلمية\nزجاجة المياه' })],
      run: function (v) {
        var r = examDayChecklist(v.subject, v.examDate, v.examTime, v.extras);
        return { text: r.text, filename: 'exam-day-checklist.txt',
          note: 'راجع تعليمات لجنتك الرسمية للأدوات المسموحة — القائمة دي تنظيم شخصي مش بديل عنها.' };
      } },
    { id: 'arabic-handwriting-practice-generator', cat: 'edu', name: 'مولّد تدريب خط عربي', desc: 'تدريب خط عربي على حرف أو كلمة أو جملة: نموذج وتفكيك حروف وسطور تتبع أو نسخ أو إملاء.',
      keywords: 'arabic handwriting practice generator tracing letters تدريب خط عربي كتابة حروف تتبع إملاء',
      fields: [F('text', 'الحرف أو الكلمة أو الجملة', 'text', { wide: true, value: 'العلم نور' }),
        F('reps', 'عدد مرات التكرار', 'number', { value: 6, min: 1, max: 20, step: 1 }),
        SEL('mode', 'طريقة التدريب', [OPT('trace', 'تتبع وكتابة'),
          OPT('copy', 'نسخ متكرر'), OPT('dictation', 'إملاء من الذاكرة')], 'trace')],
      run: function (v) {
        var r = arabicHandwritingPracticeGenerator(v.text, v.reps, v.mode);
        return { text: r.text, filename: 'arabic-handwriting-practice.txt',
          note: 'التدريب نصي للطباعة أو النسخ في كراسة مسطرة — جودة الخط بتتحسن بالممارسة القصيرة اليومية أكتر من جلسة طويلة واحدة.' };
      } },
    { id: 'math-worksheet-generator', cat: 'edu', name: 'مولّد ورقة تدريبات رياضيات', desc: 'ورقة مسائل حسابية بمفتاح إجابات: جمع وطرح وضرب وقسمة أو مختلط، ببذرة اختيارية لتكرار نفس الورقة.',
      keywords: 'math worksheet generator problems answers seed ورقة تدريبات رياضيات مسائل إجابات حساب',
      fields: [SEL('operation', 'العملية', [OPT('add', 'جمع'), OPT('sub', 'طرح'),
          OPT('mul', 'ضرب'), OPT('div', 'قسمة'), OPT('mixed', 'مختلط')], 'mixed'),
        F('count', 'عدد المسائل', 'number', { value: 20, min: 1, max: 100, step: 1 }),
        F('maxNumber', 'أكبر رقم في المسائل', 'number', { value: 100, min: 5, max: 1000, step: 1 }),
        F('seed', 'بذرة الورقة (اختياري — نفس البذرة ونفس الإعدادات = نفس الورقة)', 'text', { value: '' })],
      run: function (v) {
        var r = mathWorksheetGenerate(v.operation, v.count, v.maxNumber, v.seed);
        return { text: r.text, filename: 'math-worksheet.txt',
          note: 'الطرح من غير نتائج سالبة والقسمة بنتائج صحيحة دايمًا. قص مفتاح الإجابات قبل ما تدي الورقة للطالب.' };
      } },
    { id: 'attendance-register-analyzer', cat: 'edu', name: 'محلّل سجل حضور الطلاب', desc: 'تحليل سجل حضور: نسبة الفصل وترتيب الطلاب والحضور الكامل ومين تحت حد الحضور المطلوب.',
      keywords: 'attendance register analyzer report absence late تحليل سجل حضور غياب تأخير طلاب',
      fields: [F('register', 'سجل الحضور — كل طالب في سطر: الاسم, أيام الحضور, أيام الغياب, مرات التأخير (اختياري)', 'textarea',
          { wide: true, value: 'أحمد, 19, 1, 2\nسارة, 20, 0, 0\nمحمد, 16, 4, 3\nنور, 18, 2, 1\nيوسف, 20, 0, 1' }),
        F('threshold', 'حد نسبة الحضور المطلوب %', 'number', { value: 90, min: 0, max: 100, step: 'any' })],
      run: function (v) {
        var r = attendanceRegisterAnalyze(v.register, v.threshold);
        return { text: r.text, filename: 'attendance-analysis.txt',
          note: 'التأخير بيتحسب من أيام الحضور ومش بيأثر في نسبة الحضور. راجع أسباب الغياب قبل أي إجراء — الأرقام بداية نقاش مش حكم.' };
      } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'edu', TOOLS: TOOLS, logic: {
    eduNum, eduRange, eduInt, eduLines, eduSplit, eduShuffle, eduClock, eduParseDate, eduIsoDate, eduDateText, eduGradeBand, eduMinutesText, gradePercentage, gpaCalculator, studySchedule, pomodoroPlan, flashcardsGenerate, arabicTypingText, arabicTypingScore, multiplicationTrainer, gradeConverter, examRevisionPlan, examCountdown, mcqGenerator, absenceAllowance,
    gpaScaleConvert, classTimetableGenerate, dictationPick, dictationScore, arithmeticDrillGenerate, arithmeticCheck, cumulativeGradeEstimate, spacedRepetitionSchedule, englishVerbForms, multiplicationTableGenerate, fractionVisualize, examScoreNeeded, quranMemorizationSchedule,
    internationalGradeConvert, englishVocabQuizGenerate, arabicGrammarQuizGenerate, quizCheckAnswer,
    admissionChanceEstimate, graduationProjectPlanTemplate, certificateData, studentIdCardData,
    highSchoolTotalCalc, bookReadingPlan, fractionsPercentDrillGenerate, studyDaysRemainingPlan,
    parentTeacherMeetingTemplate, studentProgressReportTemplate, lessonPlanTemplate,
    classroomSeatingPlanner, randomStudentPicker, homeworkTrackerTemplate, readingLogTemplate,
    examDayChecklist, arabicHandwritingPracticeGenerator, mathWorksheetGenerate,
    attendanceRegisterAnalyze,
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
