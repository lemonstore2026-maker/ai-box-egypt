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
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'edu', TOOLS: TOOLS, logic: {
    eduNum, eduRange, eduInt, eduLines, eduSplit, eduShuffle, eduClock, eduParseDate, eduIsoDate, eduDateText, eduGradeBand, eduMinutesText, gradePercentage, gpaCalculator, studySchedule, pomodoroPlan, flashcardsGenerate, arabicTypingText, arabicTypingScore, multiplicationTrainer, gradeConverter, examRevisionPlan, examCountdown, mcqGenerator, absenceAllowance,
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
