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
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'edu', TOOLS: TOOLS, logic: {
    eduNum, eduRange, eduInt, eduLines, eduSplit, eduShuffle, eduClock, eduParseDate, eduIsoDate, eduDateText, eduGradeBand, eduMinutesText, gradePercentage, gpaCalculator, studySchedule, pomodoroPlan, flashcardsGenerate, arabicTypingText, arabicTypingScore, multiplicationTrainer, gradeConverter, examRevisionPlan, examCountdown, mcqGenerator, absenceAllowance,
    gpaScaleConvert, classTimetableGenerate, dictationPick, dictationScore, arithmeticDrillGenerate, arithmeticCheck, cumulativeGradeEstimate, spacedRepetitionSchedule, englishVerbForms, multiplicationTableGenerate, fractionVisualize, examScoreNeeded, quranMemorizationSchedule,
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
