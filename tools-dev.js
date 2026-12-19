/* AI BOX tools — category module: dev. Lazy-loaded by tools.js core on first use.
   Classic script; registers into AIBOX_TOOL_MODULES. No network, no AI, no signup.
   User input is only ever written with textContent — never innerHTML. */
(function (root, factory) {
  var api = factory(root && root.AIBOX_HELPERS);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.AIBOX_TOOL_MODULES = root.AIBOX_TOOL_MODULES || {};
    root.AIBOX_TOOL_MODULES['dev'] = api;
  }
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var err = H.err, needText = H.needText, num = H.num, fmt = H.fmt, graphemes = H.graphemes;
  var F = H.F, SEL = H.SEL, OPT = H.OPT;
  var slugify = H.slugify, htmlEntitiesEncode = H.htmlEntitiesEncode, htmlEntitiesDecode = H.htmlEntitiesDecode;
  var parseCsv = H.parseCsv, csvCell = H.csvCell, jsonParseFriendly = H.jsonParseFriendly;
  var secureRandomInt = H.secureRandomInt, capText = H.capText;

  /* ---- developer ---- */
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
  function sortKeysDeep(v) {
    if (Array.isArray(v)) return v.map(sortKeysDeep);
    if (v && typeof v === 'object') {
      var out = {};
      Object.keys(v).sort().forEach(function (k) { out[k] = sortKeysDeep(v[k]); });
      return out;
    }
    return v;
  }
  function jsonFormat(text, mode, indent) {
    var data = jsonParseFriendly(needText(text, 'JSON'));
    if (mode === 'minify') return JSON.stringify(data);
    if (mode === 'sort') data = sortKeysDeep(data);
    var ind = indent === 'tab' ? '\t' : Number(indent || 2);
    return JSON.stringify(data, null, ind);
  }
  function csvCell(v) {
    var s = v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function jsonToCsv(text) {
    var data = jsonParseFriendly(needText(text, 'JSON'));
    if (!Array.isArray(data) || !data.length) err('لازم JSON يكون مصفوفة فيها عنصر واحد على الأقل، مثال: [{"name":"أحمد","age":30}]');
    var headers = [];
    data.forEach(function (row) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) err('كل عنصر في المصفوفة لازم يكون كائن { } عشان يتحول لصف CSV.');
      Object.keys(row).forEach(function (k) { if (headers.indexOf(k) < 0) headers.push(k); });
    });
    var lines = [headers.map(csvCell).join(',')];
    data.forEach(function (row) { lines.push(headers.map(function (h) { return csvCell(row[h]); }).join(',')); });
    return lines.join('\n');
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
  function csvValue(v) {
    var s = String(v).trim();
    if (s === '') return '';
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (s === 'null') return null;
    return v;
  }
  function csvToJson(text) {
    var rows = parseCsv(needText(text, 'CSV'));
    if (rows.length < 2) err('لازم CSV يكون فيه سطر عناوين وسطر بيانات واحد على الأقل.');
    var headers = rows[0].map(function (h) { return String(h).trim(); });
    var out = rows.slice(1).map(function (r) {
      var o = {};
      headers.forEach(function (h, idx) { o[h] = csvValue(r[idx] == null ? '' : r[idx]); });
      return o;
    });
    return JSON.stringify(out, null, 2);
  }
  function base64Encode(text) {
    var bytes = new TextEncoder().encode(needText(text));
    var bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  function base64Decode(text) {
    var s = needText(text, 'نص Base64').replace(/\s/g, '');
    var bin;
    try { bin = atob(s); } catch (e) { err('نص Base64 غير صالح — راجع الحروف والطول.'); }
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) { err('فك الترميز طلع بيانات مش نص UTF-8 صالح.'); }
  }
  function urlEncode(text, scope) {
    var s = needText(text, 'النص أو الرابط');
    return scope === 'full' ? encodeURI(s) : encodeURIComponent(s);
  }
  function urlDecode(text, scope) {
    var s = needText(text, 'النص المرمّز');
    try { return scope === 'full' ? decodeURI(s) : decodeURIComponent(s); }
    catch (e) { err('الترميز غير صالح — فيه % ناقصة أو تسلسل غلط.'); }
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
  function b64urlDecode(part) {
    var s = part.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  function jwtDecode(token) {
    var parts = needText(token, 'توكن JWT').trim().split('.');
    if (parts.length !== 3) err('JWT لازم يكون 3 أجزاء مفصولة بنقط: header.payload.signature');
    var header, payload;
    try { header = JSON.parse(b64urlDecode(parts[0])); payload = JSON.parse(b64urlDecode(parts[1])); }
    catch (e) { err('مش قادر أفك التوكن — تأكد إنه JWT كامل وسليم.'); }
    var exp = typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : null;
    return { header: header, payload: payload, expiresAt: exp, expired: exp ? exp.getTime() < Date.now() : null };
  }
  function regexTest(pattern, flags, text) {
    var p = needText(pattern, 'النمط (Pattern)');
    if (p.length > 500) err('النمط طويل زيادة — الحد الأقصى 500 حرف.');
    var s = String(text || '');
    if (s.length > 20000) err('النص طويل زيادة — الحد الأقصى 20,000 حرف للاختبار الآمن.');
    var cleanFlags = String(flags || '').replace(/[^gimsuy]/g, '');
    cleanFlags = Array.from(new Set(cleanFlags.split(''))).join('');
    if (cleanFlags.indexOf('g') < 0) cleanFlags += 'g';
    var re;
    try { re = new RegExp(p, cleanFlags); }
    catch (e) { err('النمط غير صالح — راجع الأقواس والرموز الخاصة.'); }
    var matches = [], m, guard = 0;
    while ((m = re.exec(s)) !== null && matches.length < 200 && guard++ < 1000) {
      matches.push({ match: m[0], index: m.index, groups: Array.prototype.slice.call(m, 1) });
      if (m[0] === '') re.lastIndex++;
    }
    return matches;
  }

  /* ---- developer (batch: cron / sql / xml / json-path / hash / network / web) ---- */
  function devCap(text, what, max) {
    var s = needText(text, what);
    var limit = max || 200000;
    if (s.length > limit) err('المدخل طويل زيادة — الحد الأقصى ' + fmt(limit, 0) + ' حرف للأداة دي.');
    return s;
  }
  function devPad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ---- cron ---- */
  var CRON_MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
  var CRON_DOWS = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
  var CRON_MONTH_NAMES_AR = ['', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var CRON_DOW_NAMES_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  function cronFieldValue(token, names, label) {
    var t = String(token).toUpperCase();
    if (names && Object.prototype.hasOwnProperty.call(names, t)) return names[t];
    if (/^\d+$/.test(t)) return Number(t);
    err('قيمة غير صالحة في خانة ' + label + ': «' + token + '».');
  }
  function parseCronField(text, min, max, names, label, sundaySeven) {
    var allowedMax = sundaySeven ? 7 : max;
    var seen = {}, values = [];
    String(text).split(',').forEach(function (part) {
      part = part.trim();
      if (!part) err('فيه فاصلة زيادة أو قيمة فاضية في خانة ' + label + '.');
      var stepParts = part.split('/');
      if (stepParts.length > 2) err('صيغة غير صالحة في خانة ' + label + ': «' + part + '».');
      var step = 1;
      if (stepParts.length === 2) {
        if (!/^\d+$/.test(stepParts[1]) || Number(stepParts[1]) < 1) {
          err('الخطوة بعد / لازم تكون رقم أكبر من صفر في خانة ' + label + ': «' + part + '».');
        }
        step = Number(stepParts[1]);
      }
      var base = stepParts[0], lo, hi;
      if (base === '*') { lo = min; hi = max; }
      else if (base.indexOf('-') >= 0) {
        var range = base.split('-');
        if (range.length !== 2 || !range[0] || !range[1]) err('مدى غير صالح في خانة ' + label + ': «' + part + '».');
        lo = cronFieldValue(range[0], names, label);
        hi = cronFieldValue(range[1], names, label);
        if (lo > hi) err('بداية المدى أكبر من نهايته في خانة ' + label + ': «' + part + '».');
      } else {
        lo = cronFieldValue(base, names, label);
        hi = stepParts.length === 2 ? max : lo;
      }
      if (lo < min || hi > allowedMax) {
        err('القيمة برّه المدى المسموح في خانة ' + label + ' (' + min + '–' + allowedMax + '): «' + part + '».');
      }
      for (var v = lo; v <= hi; v += step) {
        var norm = sundaySeven && v === 7 ? 0 : v;
        if (!seen[norm]) { seen[norm] = 1; values.push(norm); }
      }
    });
    values.sort(function (a, b) { return a - b; });
    if (!values.length) err('خانة ' + label + ' فاضية.');
    return { text: String(text), values: values, isStar: String(text).charAt(0) === '*' };
  }
  function parseCron(expr) {
    var s = devCap(expr, 'تعبير Cron', 200).trim().replace(/\s+/g, ' ');
    var parts = s.split(' ');
    if (parts.length !== 5) {
      err('تعبير Cron لازم يكون 5 خانات بالترتيب: دقيقة ساعة يوم-الشهر شهر يوم-الأسبوع — مثال: 0 9 * * 1-5');
    }
    return {
      expression: s,
      minute: parseCronField(parts[0], 0, 59, null, 'الدقيقة', false),
      hour: parseCronField(parts[1], 0, 23, null, 'الساعة', false),
      dom: parseCronField(parts[2], 1, 31, null, 'يوم الشهر', false),
      month: parseCronField(parts[3], 1, 12, CRON_MONTHS, 'الشهر', false),
      dow: parseCronField(parts[4], 0, 6, CRON_DOWS, 'يوم الأسبوع', true)
    };
  }
  function cronValueLabel(kind, v) {
    if (kind === 'month') return CRON_MONTH_NAMES_AR[v];
    if (kind === 'dow') return CRON_DOW_NAMES_AR[v];
    return String(v);
  }
  function cronDescribeField(field, kind) {
    var every = {
      minute: 'كل دقيقة', hour: 'كل ساعة', dom: 'كل يوم من الشهر',
      month: 'كل شهر', dow: 'كل يوم من الأسبوع'
    };
    var stepUnit = { minute: 'دقائق', hour: 'ساعات', dom: 'أيام', month: 'شهور', dow: 'أيام' };
    var listLabel = {
      minute: 'في الدقائق', hour: 'في الساعات', dom: 'في أيام الشهر',
      month: 'في شهور', dow: 'في أيام'
    };
    if (field.text === '*') return every[kind];
    var stepMatch = /^\*\/(\d+)$/.exec(field.text);
    if (stepMatch) return 'كل ' + stepMatch[1] + ' ' + stepUnit[kind];
    var vals = field.values;
    if (vals.length === 1) {
      if (kind === 'minute') return 'عند الدقيقة ' + vals[0];
      if (kind === 'hour') return 'عند الساعة ' + vals[0];
      if (kind === 'dom') return 'يوم ' + vals[0] + ' من الشهر';
      if (kind === 'month') return 'في شهر ' + cronValueLabel(kind, vals[0]);
      return 'يوم ' + cronValueLabel(kind, vals[0]);
    }
    if (field.text.indexOf(',') < 0 && field.text.indexOf('/') < 0 && field.text.indexOf('-') >= 0) {
      return 'من ' + cronValueLabel(kind, vals[0]) + ' إلى ' + cronValueLabel(kind, vals[vals.length - 1]);
    }
    return listLabel[kind] + ': ' + vals.map(function (v) { return cronValueLabel(kind, v); }).join('، ');
  }
  function cronDayMatches(cron, date) {
    if (cron.month.values.indexOf(date.getMonth() + 1) < 0) return false;
    var domMatch = cron.dom.values.indexOf(date.getDate()) >= 0;
    var dowMatch = cron.dow.values.indexOf(date.getDay()) >= 0;
    /* Vixie cron: if either day field starts with *, both must match;
       if both are restricted, either one matching is enough. */
    if (cron.dom.isStar || cron.dow.isStar) return domMatch && dowMatch;
    return domMatch || dowMatch;
  }
  function cronNextRuns(cron, now, count) {
    var out = [];
    for (var offset = 0; offset <= 366 * 9 && out.length < count; offset++) {
      var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      if (!cronDayMatches(cron, day)) continue;
      for (var h = 0; h < cron.hour.values.length && out.length < count; h++) {
        for (var m = 0; m < cron.minute.values.length && out.length < count; m++) {
          var candidate = new Date(day.getFullYear(), day.getMonth(), day.getDate(),
            cron.hour.values[h], cron.minute.values[m], 0, 0);
          if (candidate.getTime() > now.getTime()) out.push(candidate);
        }
      }
    }
    if (out.length < count) {
      err('مش لاقي مواعيد تشغيل جاية للتعبير ده — راجع تركيبة اليوم والشهر (زي 31 فبراير اللي مش موجود).');
    }
    return out;
  }
  function cronFormatDate(d) {
    return CRON_DOW_NAMES_AR[d.getDay()] + ' ' + d.getDate() + ' ' +
      CRON_MONTH_NAMES_AR[d.getMonth() + 1] + ' ' + d.getFullYear() +
      ' — الساعة ' + devPad2(d.getHours()) + ':' + devPad2(d.getMinutes());
  }
  function cronExplain(expr, now) {
    var cron = parseCron(expr);
    var base = now instanceof Date && isFinite(now.getTime()) ? now : new Date();
    var lines = [
      'الدقيقة: ' + cronDescribeField(cron.minute, 'minute'),
      'الساعة: ' + cronDescribeField(cron.hour, 'hour'),
      'يوم الشهر: ' + cronDescribeField(cron.dom, 'dom'),
      'الشهر: ' + cronDescribeField(cron.month, 'month'),
      'يوم الأسبوع: ' + cronDescribeField(cron.dow, 'dow')
    ];
    if (!cron.dom.isStar && !cron.dow.isStar) {
      lines.push('ملحوظة: يوم الشهر ويوم الأسبوع الاتنين مقيّدين، فالتشغيل بيحصل لو أي واحد فيهم اتحقق (قاعدة Cron المعروفة).');
    }
    return { expression: cron.expression, description: lines.join('\n'), fields: cron, next: cronNextRuns(cron, base, 5) };
  }

  /* ---- SQL (basic formatting only) ---- */
  function sqlFormat(text) {
    var s = devCap(text, 'استعلام SQL', 100000);
    var protectedParts = [];
    function protect(segment) {
      protectedParts.push(segment);
      return '\u0001' + (protectedParts.length - 1) + '\u0002';
    }
    var out = '', i = 0, ch, end;
    while (i < s.length) {
      ch = s[i];
      if (ch === '-' && s[i + 1] === '-' && (i + 2 >= s.length || /\s/.test(s[i + 2]))) {
        end = s.indexOf('\n', i);
        if (end < 0) end = s.length;
        out += protect(s.slice(i, end));
        i = end;
      } else if (ch === '/' && s[i + 1] === '*') {
        end = s.indexOf('*/', i + 2);
        if (end < 0) err('تعليق SQL /* مش مقفول — راجع الاستعلام.');
        out += protect(s.slice(i, end + 2));
        i = end + 2;
      } else if (ch === "'" || ch === '"' || ch === '`') {
        var j = i + 1, closed = false;
        while (j < s.length) {
          if (s[j] === '\\' && ch === "'") { j += 2; continue; }
          if (s[j] === ch) {
            if (s[j + 1] === ch) { j += 2; continue; }
            closed = true; j++; break;
          }
          j++;
        }
        if (!closed) err('فيه نص أو اسم مقتبس مش مقفول في SQL — راجع علامات التنصيص.');
        out += protect(s.slice(i, j));
        i = j;
      } else { out += ch; i++; }
    }
    var t = out.replace(/\s+/g, ' ').trim();
    if (!t) err('اكتب استعلام SQL الأول.');
    var keywords = 'SELECT|DISTINCT|FROM|WHERE|AND|OR|NOT|IN|IS|NULL|LIKE|BETWEEN|EXISTS|CASE|WHEN|THEN|ELSE|END|AS|ON|JOIN|LEFT|RIGHT|INNER|OUTER|FULL|CROSS|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|UNION|ALL|INTERSECT|EXCEPT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|PRIMARY|KEY|FOREIGN|REFERENCES|ALTER|DROP|ADD|COLUMN|INDEX|VIEW|RETURNING|ASC|DESC|COUNT|SUM|AVG|MIN|MAX';
    t = t.replace(new RegExp('\\b(' + keywords + ')\\b', 'gi'), function (m) { return m.toUpperCase(); });
    t = t.replace(/\s*(>=|<=|<>|!=|=|>|<)\s*/g, ' $1 ');
    t = t.replace(/\s+\b(LEFT(?: OUTER)? JOIN|RIGHT(?: OUTER)? JOIN|FULL(?: OUTER)? JOIN|INNER JOIN|CROSS JOIN|JOIN|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|VALUES|SET|UNION(?: ALL)?|INTERSECT|EXCEPT|RETURNING)\b/g, '\n$1');
    t = t.replace(/\s+\b(AND|OR)\b/g, '\n  $1');
    t = t.replace(/\(\s*SELECT\b/g, '(\n  SELECT');
    t = t.replace(/,\s*/g, ',\n  ');
    t = t.replace(/\s*;\s*/g, ';\n');
    t = t.split('\n').map(function (line) { return line.replace(/\s+$/, ''); }).join('\n')
      .replace(/\n{3,}/g, '\n\n').trim();
    return t.replace(/\u0001(\d+)\u0002/g, function (m, idx) { return protectedParts[Number(idx)]; });
  }

  /* ---- XML ---- */
  function xmlFormat(text, indent) {
    var s = devCap(text, 'كود XML', 200000).trim();
    var indentStr;
    if (indent === 'tab') indentStr = '\t';
    else {
      var n = Number(indent == null || indent === '' ? 2 : indent);
      if (!isFinite(n) || n < 1 || n > 8) n = 2;
      indentStr = new Array(Math.floor(n) + 1).join(' ');
    }
    var tokenRe = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^>\[]|\[[\s\S]*?\])*>|<![^>]*>|<\/\s*([A-Za-z_][\w:.-]*)\s*>|<([A-Za-z_][\w:.-]*)((?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*?)?)(\/?)>|[^<]+|</g;
    var tokens = [], m, pos = 0;
    while ((m = tokenRe.exec(s)) !== null) {
      if (m.index > pos && s.slice(pos, m.index).trim()) err('فيه محتوى غير مفهوم في XML حوالين الموضع ' + pos + '.');
      pos = m.index + m[0].length;
      var raw = m[0];
      if (raw === '<') err('فيه علامة < مش مكتملة في XML — راجع الوسوم.');
      if (m[1]) tokens.push({ type: 'close', name: m[1], raw: '</' + m[1] + '>' });
      else if (m[2]) {
        var attrs = (m[3] || '').trim().replace(/\s+/g, ' ');
        var selfClosing = m[4] === '/';
        tokens.push({
          type: selfClosing ? 'self' : 'open', name: m[2],
          raw: '<' + m[2] + (attrs ? ' ' + attrs : '') + (selfClosing ? '/>' : '>')
        });
      } else if (raw.indexOf('<!--') === 0 || raw.indexOf('<![CDATA[') === 0 ||
                 raw.indexOf('<?') === 0 || raw.indexOf('<!') === 0) {
        tokens.push({ type: 'misc', raw: raw.trim() });
      } else {
        var value = raw.replace(/\s+/g, ' ').trim();
        if (value) tokens.push({ type: 'text', raw: value });
      }
    }
    if (!tokens.some(function (tok) { return tok.type === 'open' || tok.type === 'self' || tok.type === 'close'; })) {
      err('مفيش عناصر XML في المدخل — الصق كود XML فيه وسوم.');
    }
    var lines = [], stack = [], depth = 0;
    function pad(d) { var p = ''; for (var k = 0; k < d; k++) p += indentStr; return p; }
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      if (tok.type === 'close') {
        if (!stack.length) err('وسم الإغلاق </' + tok.name + '> مالوش وسم فتح قبله.');
        var expected = stack.pop();
        if (expected !== tok.name) {
          err('وسم الإغلاق </' + tok.name + '> مش مطابق لوسم الفتح <' + expected + '>.');
        }
        depth--;
        lines.push(pad(depth) + tok.raw);
      } else if (tok.type === 'open') {
        var next = tokens[i + 1], after = tokens[i + 2];
        if (next && next.type === 'close' && next.name === tok.name) {
          lines.push(pad(depth) + tok.raw + next.raw);
          i++;
        } else if (next && next.type === 'text' && after && after.type === 'close' && after.name === tok.name) {
          lines.push(pad(depth) + tok.raw + next.raw + after.raw);
          i += 2;
        } else {
          lines.push(pad(depth) + tok.raw);
          stack.push(tok.name);
          depth++;
        }
      } else {
        lines.push(pad(depth) + tok.raw);
      }
    }
    if (stack.length) {
      err('فيه وسوم مفتوحة ومش مقفولة: ' + stack.map(function (name) { return '<' + name + '>'; }).join('، '));
    }
    return lines.join('\n');
  }

  /* ---- JSON path ---- */
  function jsonPathQuery(text, path) {
    var data = jsonParseFriendly(devCap(text, 'JSON', 200000));
    var p = String(path == null ? '' : path).trim();
    if (p === '' || p === '$') return { value: data, path: '$', segments: [] };
    if (p.charAt(0) === '$') p = p.slice(1);
    var segments = [], i = 0, first = true;
    function readName() {
      var match = /^[A-Za-z_$][\w$-]*|^\d+/.exec(p.slice(i));
      if (!match) err('مسار JSON غير صالح حوالين الموضع ' + (i + 1) + ' — مثال صالح: user.address.city أو items[0].name');
      segments.push(match[0]);
      i += match[0].length;
    }
    while (i < p.length) {
      var ch = p[i];
      if (ch === '.') {
        i++;
        if (i >= p.length) err('مسار JSON بينتهي بنقطة — كمّل اسم المفتاح بعد النقطة.');
        readName();
      } else if (ch === '[') {
        var close = p.indexOf(']', i);
        if (close < 0) err('مسار JSON فيه قوس [ مش مقفول.');
        var inside = p.slice(i + 1, close).trim();
        if (/^\d+$/.test(inside)) segments.push(Number(inside));
        else if (/^"([^"\\]|\\.)*"$/.test(inside)) {
          try { segments.push(JSON.parse(inside)); }
          catch (e) { err('المفتاح المقتبس في مسار JSON غير صالح: ' + inside); }
        } else if (/^'([^'\\]|\\.)*'$/.test(inside)) {
          segments.push(inside.slice(1, -1).replace(/\\'/g, "'").replace(/\\\\/g, '\\'));
        } else err('اللي جوه القوسين في مسار JSON لازم يكون رقم فهرس أو مفتاح مقتبس: [' + inside + ']');
        i = close + 1;
      } else if (first) readName();
      else err('مسار JSON غير صالح حوالين الموضع ' + (i + 1) + ' — استخدم النقطة أو القوسين بين الأجزاء.');
      first = false;
    }
    var current = data;
    for (var k = 0; k < segments.length; k++) {
      var seg = segments[k];
      if (current == null || typeof current !== 'object') {
        err('المسار مش موجود: القيمة قبل «' + seg + '» مش كائن ولا مصفوفة، فمفيش حاجة أكمل جواها.');
      }
      if (Array.isArray(current)) {
        var idx = typeof seg === 'number' ? seg : (/^\d+$/.test(String(seg)) ? Number(seg) : null);
        if (idx == null) err('المسار مش موجود: «' + seg + '» مش فهرس رقمي، والقيمة الحالية مصفوفة طولها ' + current.length + '.');
        if (idx >= current.length) err('المسار مش موجود: الفهرس ' + idx + ' برّه المصفوفة (طولها ' + current.length + ').');
        current = current[idx];
      } else if (Object.prototype.hasOwnProperty.call(current, String(seg))) {
        current = current[String(seg)];
      } else {
        var keys = Object.keys(current).slice(0, 10);
        err('المسار مش موجود: مفيش مفتاح «' + seg + '»' +
          (keys.length ? ' — المفاتيح المتاحة هنا: ' + keys.join('، ') : ' — الكائن فاضي.'));
      }
    }
    return { value: current, path: String(path).trim(), segments: segments };
  }

  /* ---- hash (Web Crypto, returns a Promise) ---- */
  function hashText(text, algo) {
    try {
      var s = devCap(text, 'النص', 200000);
      var a = String(algo || 'SHA-256').toUpperCase().replace(/_/g, '-');
      if (a === 'SHA256') a = 'SHA-256';
      if (a === 'SHA384') a = 'SHA-384';
      if (a === 'SHA512') a = 'SHA-512';
      if (['SHA-256', 'SHA-384', 'SHA-512'].indexOf(a) < 0) {
        err('اختر خوارزمية هاش من: SHA-256 أو SHA-384 أو SHA-512.');
      }
      var subtle = typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null;
      if (!subtle) err('المتصفح مش موفّر Web Crypto هنا — جرّب الأداة من رابط HTTPS على متصفح حديث.');
      return subtle.digest(a, new TextEncoder().encode(s)).then(function (buffer) {
        var bytes = new Uint8Array(buffer), hex = '';
        for (var i = 0; i < bytes.length; i++) {
          var byteHex = bytes[i].toString(16);
          hex += byteHex.length === 1 ? '0' + byteHex : byteHex;
        }
        return hex;
      });
    } catch (e) {
      return Promise.reject(e);
    }
  }

  /* ---- IP subnet ---- */
  function ipToInt(octets) {
    return (((octets[0] * 256 + octets[1]) * 256 + octets[2]) * 256 + octets[3]) >>> 0;
  }
  function intToIp(n) {
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }
  function parseIpv4(text, what) {
    var parts = String(text).split('.');
    if (parts.length !== 4 || parts.some(function (p) { return !/^\d{1,3}$/.test(p) || Number(p) > 255; })) {
      err(what + ' غير صالح — اكتبه بصيغة IPv4 زي 192.168.1.10 وكل جزء من 0 لـ255.');
    }
    return parts.map(function (p) { return Number(p); });
  }
  function ipSubnet(input) {
    var s = devCap(input, 'عنوان IP بصيغة CIDR', 100).trim();
    var ipPart, prefix = null;
    if (s.indexOf('/') >= 0) {
      var pieces = s.split('/');
      if (pieces.length !== 2) err('صيغة CIDR غير صالحة — مثال: 192.168.1.10/24');
      ipPart = pieces[0].trim();
      if (!/^\d{1,2}$/.test(pieces[1].trim())) err('رقم البادئة بعد / لازم يكون عدد صحيح من 0 لـ32.');
      prefix = Number(pieces[1].trim());
    } else if (/\s/.test(s)) {
      var spaced = s.split(/\s+/);
      if (spaced.length !== 2) err('اكتب العنوان بصيغة CIDR مثال 192.168.1.10/24، أو العنوان وقناع الشبكة مفصولين بمسافة.');
      ipPart = spaced[0];
      var maskOctets = parseIpv4(spaced[1], 'قناع الشبكة');
      var maskBits = ipToInt(maskOctets).toString(2);
      var padded = ('00000000000000000000000000000000' + maskBits).slice(-32);
      if (!/^1*0*$/.test(padded)) err('قناع الشبكة غير صالح — لازم يكون واحدات متصلة وبعدها أصفار.');
      prefix = padded.indexOf('0') < 0 ? 32 : padded.indexOf('0');
    } else {
      err('اكتب العنوان بصيغة CIDR فيها البادئة بعد شرطة مائلة — مثال: 192.168.1.10/24');
    }
    if (prefix < 0 || prefix > 32) err('رقم البادئة لازم يكون من 0 لـ32.');
    var octets = parseIpv4(ipPart, 'عنوان IP');
    var ip = ipToInt(octets);
    var mask = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
    var network = (ip & mask) >>> 0;
    var broadcast = (network | (~mask >>> 0)) >>> 0;
    var total = Math.pow(2, 32 - prefix);
    var firstHost, lastHost, usable;
    if (prefix === 32) { firstHost = ip; lastHost = ip; usable = 1; }
    else if (prefix === 31) { firstHost = network; lastHost = broadcast; usable = 2; }
    else { firstHost = (network + 1) >>> 0; lastHost = (broadcast - 1) >>> 0; usable = total - 2; }
    var kind = 'عام (Public)';
    if (octets[0] === 127) kind = 'محلي (Loopback)';
    else if (octets[0] === 10 || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
             (octets[0] === 192 && octets[1] === 168)) kind = 'خاص (Private)';
    else if (octets[0] === 169 && octets[1] === 254) kind = 'رابط محلي (Link-local)';
    else if (octets[0] >= 224 && octets[0] <= 239) kind = 'بث متعدد (Multicast)';
    else if (octets[0] >= 240) kind = 'محجوز (Reserved)';
    return {
      ip: intToIp(ip), prefix: prefix, cidr: intToIp(network) + '/' + prefix,
      network: intToIp(network), broadcast: intToIp(broadcast),
      mask: intToIp(mask), wildcard: intToIp((~mask) >>> 0),
      firstHost: intToIp(firstHost), lastHost: intToIp(lastHost),
      totalAddresses: total, usableHosts: usable, kind: kind
    };
  }

  /* ---- chmod ---- */
  function chmodSymbolicFromDigits(digits) {
    var special = digits[0], out = '';
    var specialChars = ['s', 's', 't'];
    var specialBits = [4, 2, 1];
    for (var c = 0; c < 3; c++) {
      var d = digits[c + 1];
      out += (d & 4) ? 'r' : '-';
      out += (d & 2) ? 'w' : '-';
      if (special & specialBits[c]) out += (d & 1) ? specialChars[c] : specialChars[c].toUpperCase();
      else out += (d & 1) ? 'x' : '-';
    }
    return out;
  }
  function chmodDescribeDigit(d) {
    var parts = [];
    if (d & 4) parts.push('قراءة');
    if (d & 2) parts.push('كتابة');
    if (d & 1) parts.push('تنفيذ');
    return parts.length ? parts.join(' + ') : 'من غير صلاحيات';
  }
  function chmodConvert(input, mode) {
    var s = devCap(input, 'صلاحيات chmod', 50).trim();
    var m = mode || (/^[0-7]{3,4}$/.test(s) ? 'octal' : 'symbolic');
    var digits;
    if (m === 'octal') {
      if (!/^[0-7]{3,4}$/.test(s)) {
        err('الصيغة الرقمية لازم تكون 3 أو 4 أرقام، وكل رقم من 0 لـ7 — مثال: 755 أو 4755.');
      }
      var padded = s.length === 3 ? '0' + s : s;
      digits = padded.split('').map(function (c) { return Number(c); });
    } else if (m === 'symbolic') {
      var sym = s;
      if (sym.length === 10 && '-dlbcps'.indexOf(sym.charAt(0)) >= 0) sym = sym.slice(1);
      if (sym.length !== 9) {
        err('الصيغة الرمزية لازم تكون 9 حروف زي rwxr-xr-x (وينفع حرف نوع الملف في الأول زي -rwxr-xr-x).');
      }
      digits = [0, 0, 0, 0];
      var specialBits = [4, 2, 1];
      for (var c = 0; c < 3; c++) {
        var r = sym[c * 3], w = sym[c * 3 + 1], x = sym[c * 3 + 2];
        if (r !== 'r' && r !== '-') err('الحرف رقم ' + (c * 3 + 1) + ' في الصلاحيات لازم يكون r أو -.');
        if (w !== 'w' && w !== '-') err('الحرف رقم ' + (c * 3 + 2) + ' في الصلاحيات لازم يكون w أو -.');
        var validX = c === 2 ? 'xtT-' : 'xsS-';
        if (validX.indexOf(x) < 0) {
          err('حرف التنفيذ رقم ' + (c * 3 + 3) + ' لازم يكون واحد من: ' + validX.split('').join(' '));
        }
        var d = (r === 'r' ? 4 : 0) + (w === 'w' ? 2 : 0) + ('xst'.indexOf(x) >= 0 ? 1 : 0);
        digits[c + 1] = d;
        if ('sStT'.indexOf(x) >= 0) digits[0] += specialBits[c];
      }
    } else err('اختر اتجاه التحويل: من رقمي لرمزي أو العكس.');
    return {
      octal: digits[0] ? digits.join('') : digits.slice(1).join(''),
      octal4: digits.join(''),
      symbolic: chmodSymbolicFromDigits(digits),
      digits: digits, special: digits[0],
      owner: digits[1], group: digits[2], others: digits[3]
    };
  }

  /* ---- HTTP status ---- */
  var HTTP_STATUS = {
    100: ['Continue', 'الخادم استلم بداية الطلب ومستني باقيه.'],
    101: ['Switching Protocols', 'الخادم وافق يبدّل البروتوكول زي الترقية لـWebSocket.'],
    200: ['OK', 'الطلب نجح والرد جاهز.'],
    201: ['Created', 'اتعمل مورد جديد بنجاح، زي إنشاء حساب أو منشور.'],
    202: ['Accepted', 'الطلب اتقبل بس لسه بيتنفذ في الخلفية.'],
    204: ['No Content', 'الطلب نجح ومفيش محتوى يرجع في الرد.'],
    206: ['Partial Content', 'رجع جزء من المحتوى بس، زي استكمال تحميل أو تشغيل فيديو.'],
    301: ['Moved Permanently', 'الصفحة اتنقلت نهائيًا لرابط جديد، ومحركات البحث بتحدّث فهرسها.'],
    302: ['Found', 'تحويل مؤقت لرابط تاني.'],
    303: ['See Other', 'حوّل لصفحة تانية بطلب GET، شائع بعد إرسال نموذج.'],
    304: ['Not Modified', 'المحتوى ما اتغيرش من آخر مرة، فاستخدم النسخة المخزنة في الكاش.'],
    307: ['Temporary Redirect', 'تحويل مؤقت مع الحفاظ على نفس طريقة الطلب وبياناته.'],
    308: ['Permanent Redirect', 'تحويل دائم مع الحفاظ على نفس طريقة الطلب وبياناته.'],
    400: ['Bad Request', 'الطلب نفسه غلط أو ناقص، والخادم مش قادر يفهمه.'],
    401: ['Unauthorized', 'لازم تسجيل دخول أو بيانات اعتماد صالحة الأول.'],
    403: ['Forbidden', 'الخادم فهم الطلب بس رافض ينفذه — مفيش صلاحية.'],
    404: ['Not Found', 'الصفحة أو المورد المطلوب مش موجود على الرابط ده.'],
    405: ['Method Not Allowed', 'طريقة الطلب (GET/POST…) مش مسموحة على الرابط ده.'],
    408: ['Request Timeout', 'الخادم استنى الطلب كتير والوقت خلص.'],
    409: ['Conflict', 'الطلب بيتعارض مع الحالة الحالية للمورد، زي تعديل نسخة قديمة.'],
    410: ['Gone', 'المورد كان موجود واتشال نهائيًا ومش هيرجع.'],
    413: ['Payload Too Large', 'حجم البيانات المرسلة أكبر من الحد المسموح.'],
    414: ['URI Too Long', 'الرابط نفسه أطول من الحد المسموح.'],
    415: ['Unsupported Media Type', 'نوع الملف أو البيانات المرسلة مش مدعوم.'],
    418: ["I'm a teapot", 'كود هزار تاريخي من مواصفة قديمة — الخادم بيقول إنه برّاد شاي.'],
    422: ['Unprocessable Content', 'البيانات مفهومة شكليًا بس فيها أخطاء تحقق، زي بريد غير صالح.'],
    429: ['Too Many Requests', 'طلبات كتير في وقت قصير — استنى شوية وجرّب تاني (Rate Limit).'],
    500: ['Internal Server Error', 'خطأ عام جوه الخادم نفسه، مش من طلبك.'],
    501: ['Not Implemented', 'الخادم مش منفذ الميزة أو الطريقة المطلوبة.'],
    502: ['Bad Gateway', 'خادم وسيط استلم رد غير صالح من خادم تاني وراه.'],
    503: ['Service Unavailable', 'الخدمة مش متاحة مؤقتًا، صيانة أو ضغط زايد.'],
    504: ['Gateway Timeout', 'خادم وسيط استنى رد الخادم اللي وراه والوقت خلص.'],
    511: ['Network Authentication Required', 'لازم تسجيل دخول على شبكة الواي فاي الأول (صفحة البوابة).']
  };
  function httpStatusInfo(input) {
    var s = devCap(input, 'كود HTTP', 50).trim();
    var match = /\b([1-5]\d\d)\b/.exec(s);
    if (!match) err('اكتب كود HTTP من 3 أرقام — مثال: 404');
    var code = Number(match[1]);
    var categories = {
      1: 'معلوماتي (1xx)', 2: 'نجاح (2xx)', 3: 'تحويل (3xx)',
      4: 'خطأ من العميل (4xx)', 5: 'خطأ من الخادم (5xx)'
    };
    var entry = HTTP_STATUS[code];
    return {
      code: code,
      name: entry ? entry[0] : 'غير معروف في الجدول المختصر',
      meaning: entry ? entry[1] : 'الكود ده مش من الأكواد الشائعة في جدولنا، بس تصنيفه العام معروف من أول رقم.',
      category: categories[Math.floor(code / 100)],
      known: !!entry
    };
  }

  /* ---- MIME types ---- */
  var MIME_TYPES = {
    html: 'text/html', htm: 'text/html', css: 'text/css', js: 'text/javascript',
    mjs: 'text/javascript', json: 'application/json', xml: 'application/xml',
    txt: 'text/plain', csv: 'text/csv', md: 'text/markdown',
    pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
    gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp', ico: 'image/x-icon',
    avif: 'image/avif', bmp: 'image/bmp', mp3: 'audio/mpeg', wav: 'audio/wav',
    ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime',
    zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed',
    tar: 'application/x-tar', gz: 'application/gzip',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
    wasm: 'application/wasm', yaml: 'application/yaml', yml: 'application/yaml',
    toml: 'application/toml', sql: 'application/sql', sh: 'application/x-sh',
    py: 'text/x-python', bin: 'application/octet-stream', exe: 'application/octet-stream'
  };
  function mimeLookup(query) {
    var s = devCap(query, 'الامتداد أو نوع MIME', 100).trim().toLowerCase();
    if (s.indexOf('/') >= 0) {
      var extensions = Object.keys(MIME_TYPES).filter(function (ext) { return MIME_TYPES[ext] === s; });
      if (!extensions.length) {
        err('نوع MIME «' + s + '» مش موجود في الجدول المختصر ده — تأكد من كتابته زي image/png.');
      }
      return { kind: 'mime', mime: s, extensions: extensions };
    }
    var ext = s.replace(/^\./, '');
    if (ext.indexOf('.') >= 0) ext = ext.split('.').pop();
    if (!/^[a-z0-9]+$/.test(ext)) err('اكتب امتداد ملف زي png أو .png، أو نوع MIME زي image/png.');
    var mime = MIME_TYPES[ext];
    if (!mime) err('الامتداد .' + ext + ' مش موجود في الجدول المختصر ده.');
    return {
      kind: 'extension', extension: ext, mime: mime,
      extensions: Object.keys(MIME_TYPES).filter(function (e) { return MIME_TYPES[e] === mime; })
    };
  }

  /* ---- User-Agent ---- */
  function userAgentParse(ua) {
    var s = devCap(ua, 'نص User-Agent', 2000).trim();
    var browser = 'غير معروف', browserVersion = '', match;
    function versionOf(re) { var mm = re.exec(s); return mm ? mm[1] : null; }
    if ((match = versionOf(/\bEdg(?:e|A|iOS)?\/([\d.]+)/))) { browser = 'Microsoft Edge'; browserVersion = match; }
    else if ((match = versionOf(/\bOPR\/([\d.]+)/)) || (match = versionOf(/\bOpera[\/ ]([\d.]+)/))) { browser = 'Opera'; browserVersion = match; }
    else if ((match = versionOf(/\bSamsungBrowser\/([\d.]+)/))) { browser = 'Samsung Internet'; browserVersion = match; }
    else if ((match = versionOf(/\bVivaldi\/([\d.]+)/))) { browser = 'Vivaldi'; browserVersion = match; }
    else if ((match = versionOf(/\bYaBrowser\/([\d.]+)/))) { browser = 'Yandex Browser'; browserVersion = match; }
    else if ((match = versionOf(/\bCriOS\/([\d.]+)/))) { browser = 'Google Chrome (iOS)'; browserVersion = match; }
    else if ((match = versionOf(/\bFxiOS\/([\d.]+)/))) { browser = 'Mozilla Firefox (iOS)'; browserVersion = match; }
    else if ((match = versionOf(/\bChrome\/([\d.]+)/)) || (match = versionOf(/\bChromium\/([\d.]+)/))) { browser = 'Google Chrome'; browserVersion = match; }
    else if ((match = versionOf(/\bFirefox\/([\d.]+)/))) { browser = 'Mozilla Firefox'; browserVersion = match; }
    else if ((match = versionOf(/\bMSIE ([\d.]+)/)) || (/\bTrident\//.test(s) && (match = versionOf(/\brv:([\d.]+)/)))) {
      browser = 'Internet Explorer'; browserVersion = match;
    } else if ((match = versionOf(/\bVersion\/([\d.]+)[^)]*Safari\//)) || (match = versionOf(/\bVersion\/([\d.]+)/)) && /\bSafari\//.test(s)) {
      browser = 'Apple Safari'; browserVersion = match;
    } else if (/\bSafari\//.test(s)) browser = 'Apple Safari';

    var os = 'غير معروف', osVersion = '';
    if ((match = versionOf(/\bWindows Phone(?: OS)? ([\d.]+)/))) { os = 'Windows Phone'; osVersion = match; }
    else if ((match = versionOf(/\bWindows NT ([\d.]+)/))) {
      var winNames = { '10.0': 'Windows 10 أو 11', '6.3': 'Windows 8.1', '6.2': 'Windows 8', '6.1': 'Windows 7', '6.0': 'Windows Vista', '5.1': 'Windows XP' };
      os = winNames[match] || 'Windows';
      osVersion = 'NT ' + match;
    } else if ((match = versionOf(/\bAndroid[ /]([\d.]+)/)) || /\bAndroid\b/.test(s)) {
      os = 'Android'; osVersion = match || '';
    } else if (/\b(iPhone|iPad|iPod)\b/.test(s)) {
      os = /\biPad\b/.test(s) ? 'iPadOS / iOS' : 'iOS';
      match = versionOf(/\bOS ([\d_]+) like Mac OS X/);
      osVersion = match ? match.replace(/_/g, '.') : '';
    } else if ((match = versionOf(/\bMac OS X ([\d_]+)/))) { os = 'macOS'; osVersion = match.replace(/_/g, '.'); }
    else if (/\bCrOS\b/.test(s)) os = 'ChromeOS';
    else if (/\bUbuntu\b/.test(s)) os = 'Ubuntu Linux';
    else if (/\bLinux\b/.test(s)) os = 'Linux';

    var isBot = /\b(bot|crawler|spider|slurp|headlesschrome)\b/i.test(s);
    var isTablet = /\biPad\b/.test(s) || /\bTablet\b/i.test(s) ||
      (/\bAndroid\b/.test(s) && !/\bMobile\b/.test(s));
    var isMobile = !isTablet && (/\biPhone\b|\biPod\b/.test(s) || /\bMobile\b/.test(s) ||
      /\bWindows Phone\b/.test(s) || /\bAndroid\b.*\bMobile\b/.test(s));
    var device = isBot ? 'بوت / زاحف' : isTablet ? 'تابلت' : isMobile ? 'موبايل' : 'كمبيوتر';

    var engine = 'غير معروف';
    if (/\bTrident\//.test(s)) engine = 'Trident';
    else if (/Firefox|FxiOS/.test(browser)) engine = 'Gecko';
    else if (/Chrome|Edge|Opera|Vivaldi|Samsung|Yandex/.test(browser)) engine = 'Blink';
    else if ((match = versionOf(/\bAppleWebKit\/([\d.]+)/))) engine = 'AppleWebKit ' + match;
    else if (/\bGecko\//.test(s)) engine = 'Gecko';

    return {
      browser: browser, browserVersion: browserVersion,
      os: os, osVersion: osVersion, device: device,
      isMobile: isMobile, isTablet: isTablet, isBot: isBot,
      engine: engine, raw: s
    };
  }

  /* ---- query string ---- */
  function queryStringParse(input) {
    var s = devCap(input, 'الرابط أو Query String', 10000).trim();
    var q = s;
    var hashIndex = q.indexOf('#');
    if (hashIndex >= 0) q = q.slice(0, hashIndex);
    var qIndex = q.indexOf('?');
    if (qIndex >= 0) q = q.slice(qIndex + 1);
    else if (/^[a-z][a-z0-9+.-]*:\/\//i.test(q) || /^[^=&?]+\.[^=&?]+\//.test(q)) {
      err('الرابط ده مفيهوش Query String — مفيش علامة ؟ وباراميترز بعدها.');
    }
    if (!q.trim()) err('مفيش باراميترز — اكتب رابط فيه ؟ أو Query String زي page=2&sort=price.');
    var invalidEncoding = 0;
    function decodePart(part) {
      try { return decodeURIComponent(String(part).replace(/\+/g, ' ')); }
      catch (e) { invalidEncoding++; return String(part); }
    }
    var params = [], grouped = Object.create(null);
    q.split('&').forEach(function (pair) {
      if (pair === '') return;
      var eq = pair.indexOf('=');
      var rawKey = eq >= 0 ? pair.slice(0, eq) : pair;
      var rawValue = eq >= 0 ? pair.slice(eq + 1) : '';
      var key = decodePart(rawKey);
      if (!key) err('فيه باراميتر من غير اسم قبل علامة =.');
      var value = decodePart(rawValue);
      params.push({ key: key, value: value });
      if (Object.prototype.hasOwnProperty.call(grouped, key)) {
        if (Array.isArray(grouped[key])) grouped[key].push(value);
        else grouped[key] = [grouped[key], value];
      } else grouped[key] = value;
    });
    if (!params.length) err('مفيش باراميترز صالحة في المدخل ده.');
    return { params: params, count: params.length, grouped: grouped, invalidEncoding: invalidEncoding };
  }

  /* ---- CSV -> Markdown table ---- */
  function markdownTable(csv) {
    var rows = parseCsv(devCap(csv, 'CSV', 200000));
    if (!rows.length) err('اكتب CSV فيه سطر عناوين على الأقل.');
    if (rows.length > 5000) err('الجدول كبير زيادة — الحد الأقصى 5,000 سطر للأداة دي.');
    var width = 0;
    rows.forEach(function (row) { if (row.length > width) width = row.length; });
    if (!width) err('اكتب CSV فيه أعمدة وعناوين.');
    function cell(value) {
      return String(value == null ? '' : value).trim()
        .replace(/\r\n|\r|\n/g, '<br>').replace(/\|/g, '\\|');
    }
    function renderRow(row) {
      var cells = [];
      for (var i = 0; i < width; i++) cells.push(cell(row[i]));
      return '| ' + cells.join(' | ') + ' |';
    }
    var separator = [];
    for (var i = 0; i < width; i++) separator.push('---');
    var lines = [renderRow(rows[0]), '| ' + separator.join(' | ') + ' |'];
    rows.slice(1).forEach(function (row) { lines.push(renderRow(row)); });
    return lines.join('\n');
  }

  /* ---- HTML -> text (regex only, never rendered) ---- */
  var HTML_EXTRA_ENTITIES = {
    copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–',
    laquo: '«', raquo: '»', bull: '•', middot: '·', deg: '°', plusmn: '±',
    times: '×', divide: '÷', frac12: '½', sup2: '²', sup3: '³',
    lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', sbquo: '‚', bdquo: '„',
    euro: '€', pound: '£', yen: '¥', cent: '¢', curren: '¤',
    Tab: '\t', NewLine: '\n'
  };
  function htmlToText(html) {
    var s = devCap(html, 'كود HTML', 200000);
    s = s.replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ')
      .replace(/<script\b[^>]*>[\s\S]*$/i, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*$/i, ' ')
      .replace(/<head\b[^>]*>[\s\S]*?<\/head\s*>/gi, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<hr\s*\/?>/gi, '\n---\n')
      .replace(/<li\b[^>]*>/gi, '\n- ')
      .replace(/<\/li\s*>/gi, '\n')
      .replace(/<\/(?:td|th)\s*>/gi, '\t')
      .replace(/<\/tr\s*>/gi, '\n')
      .replace(/<\/?(?:p|div|h[1-6]|section|article|header|footer|main|blockquote|table|ul|ol|pre|figure|figcaption)\b[^>]*>/gi, '\n\n')
      .replace(/<\/?[A-Za-z][^>]*>/g, '')
      .replace(/<![^>]*>/g, '')
      .replace(/<\?[\s\S]*?\?>/g, '');
    s = s.replace(/&([A-Za-z]+);/g, function (m, name) {
      return Object.prototype.hasOwnProperty.call(HTML_EXTRA_ENTITIES, name) ? HTML_EXTRA_ENTITIES[name] : m;
    });
    if (s.trim()) s = htmlEntitiesDecode(s);
    s = s.replace(/\u00A0/g, ' ');
    var lines = s.split('\n').map(function (line) {
      return line.replace(/[ ]+/g, ' ').replace(/^\s+|\s+$/g, '');
    });
    var out = [], blankRun = 0;
    lines.forEach(function (line) {
      if (!line) { blankRun++; if (blankRun === 1 && out.length) out.push(''); }
      else { blankRun = 0; out.push(line); }
    });
    var result = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!result) err('ملقيتش نص ظاهر في كود HTML ده — ممكن يكون كله وسوم أو سكربتات.');
    return result;
  }

  /* ---- CSS minify / beautify ---- */
  function cssProtect(s, store, keepAllComments) {
    var out = '', i = 0;
    function protect(segment) {
      store.push(segment);
      return '\u0001' + (store.length - 1) + '\u0002';
    }
    while (i < s.length) {
      var ch = s[i];
      if (ch === '/' && s[i + 1] === '*') {
        var commentEnd = s.indexOf('*/', i + 2);
        if (commentEnd < 0) err('تعليق CSS /* مش مقفول — راجع الكود.');
        var comment = s.slice(i, commentEnd + 2);
        out += (keepAllComments || comment.indexOf('/*!') === 0) ? protect(comment) : ' ';
        i = commentEnd + 2;
      } else if (ch === '"' || ch === "'") {
        var j = i + 1, closed = false;
        while (j < s.length) {
          if (s[j] === '\\') { j += 2; continue; }
          if (s[j] === ch) { closed = true; j++; break; }
          if (s[j] === '\n') break;
          j++;
        }
        if (!closed) err('فيه نص مقتبس في CSS مش مقفول — راجع علامات التنصيص.');
        out += protect(s.slice(i, j));
        i = j;
      } else if ((ch === 'u' || ch === 'U') && /^url\s*\(/i.test(s.slice(i, i + 8)) &&
                 (i === 0 || !/[\w-]/.test(s[i - 1]))) {
        var k = s.indexOf('(', i) + 1, depth = 1, quote = '';
        while (k < s.length && depth > 0) {
          var c = s[k];
          if (quote) {
            if (c === '\\') k++;
            else if (c === quote) quote = '';
          } else if (c === '"' || c === "'") quote = c;
          else if (c === '\\') k++;
          else if (c === '(') depth++;
          else if (c === ')') depth--;
          k++;
        }
        if (depth > 0) err('فيه url( في CSS مش مقفولة — راجع الأقواس.');
        out += protect(s.slice(i, k));
        i = k;
      } else { out += ch; i++; }
    }
    return out;
  }
  function cssFormat(text, mode) {
    var s = devCap(text, 'كود CSS', 200000).replace(/[\u0001\u0002]/g, '');
    var m = mode || 'minify';
    if (m !== 'minify' && m !== 'beautify') err('اختر العملية: تصغير CSS أو تنسيقه.');
    var store = [];
    var t = cssProtect(s, store, m === 'beautify');
    var result;
    if (m === 'minify') {
      result = t.replace(/\s+/g, ' ')
        .replace(/\s*([{};,>~])\s*/g, '$1')
        .replace(/:\s+/g, ':')
        .replace(/\(\s+/g, '(')
        .replace(/\s+\)/g, ')')
        .replace(/\s+!important/g, '!important')
        .replace(/;}/g, '}')
        .trim();
    } else {
      t = t.replace(/\s+/g, ' ').trim()
        .replace(/\s*{\s*/g, ' {\n')
        .replace(/;\s*/g, ';\n')
        .replace(/\s*}\s*/g, '\n}\n');
      var depth = 0, lines = [];
      t.split('\n').forEach(function (rawLine) {
        var line = rawLine.trim();
        if (!line) return;
        if (line.charAt(0) === '}') depth = Math.max(0, depth - 1);
        var formatted = line;
        if (depth > 0 && line.charAt(line.length - 1) !== '{' && line.charAt(0) !== '@' &&
            line.indexOf(':') > 0 && line.indexOf('::') < 0) {
          formatted = line.replace(/^([^:]+):\s*/, '$1: ');
        }
        var pad = '';
        for (var p = 0; p < depth; p++) pad += '  ';
        lines.push(pad + formatted);
        if (line.charAt(line.length - 1) === '{') depth++;
      });
      result = lines.join('\n');
    }
    if (!result) err('اكتب كود CSS الأول.');
    return result.replace(/\u0001(\d+)\u0002/g, function (match, idx) { return store[Number(idx)]; });
  }
  /* ---- developer (batch 2: curl / gitignore / password / fake data / readme / css units) ---- */
  function shellTokens(s) {
    var tokens = [], cur = '', has = false, i = 0, ch;
    while (i < s.length) {
      ch = s[i];
      if (ch === '\\' && (s[i + 1] === '\n' || s[i + 1] === '\r')) {
        i += s[i + 1] === '\r' && s[i + 2] === '\n' ? 3 : 2;
        continue;
      }
      if (/\s/.test(ch)) {
        if (has) { tokens.push(cur); cur = ''; has = false; }
        i++; continue;
      }
      if (ch === "'") {
        var endQ = s.indexOf("'", i + 1);
        if (endQ < 0) err('فيه علامة تنصيص مفردة مش مقفولة في أمر cURL.');
        cur += s.slice(i + 1, endQ); has = true; i = endQ + 1; continue;
      }
      if (ch === '"') {
        var j = i + 1, closed = false;
        while (j < s.length) {
          if (s[j] === '\\' && j + 1 < s.length && '"\\$`'.indexOf(s[j + 1]) >= 0) { cur += s[j + 1]; j += 2; continue; }
          if (s[j] === '"') { closed = true; j++; break; }
          cur += s[j]; j++;
        }
        if (!closed) err('فيه علامة تنصيص مزدوجة مش مقفولة في أمر cURL.');
        has = true; i = j; continue;
      }
      if (ch === '\\' && i + 1 < s.length) { cur += s[i + 1]; has = true; i += 2; continue; }
      cur += ch; has = true; i++;
    }
    if (has) tokens.push(cur);
    return tokens;
  }
  function curlToFetch(text) {
    var s = devCap(text, 'أمر cURL', 50000).trim();
    var tokens = shellTokens(s);
    if (!tokens.length || tokens[0] !== 'curl') {
      err('الأمر لازم يبدأ بكلمة curl — مثال: curl https://example.com/api');
    }
    var url = '', method = '', headers = {}, headerOrder = [], dataParts = [], warnings = [];
    var user = '', isJsonFlag = false, getWithData = false;
    function setHeader(name, value) {
      var existing = null;
      headerOrder.forEach(function (k) { if (k.toLowerCase() === name.toLowerCase()) existing = k; });
      if (existing) headers[existing] = value;
      else { headers[name] = value; headerOrder.push(name); }
    }
    var valueFlags = {
      '-X': 'method', '--request': 'method', '-H': 'header', '--header': 'header',
      '-d': 'data', '--data': 'data', '--data-raw': 'data', '--data-ascii': 'data',
      '--data-binary': 'data', '--data-urlencode': 'data-urlencode', '--json': 'json',
      '-u': 'user', '--user': 'user', '--url': 'url', '-A': 'agent', '--user-agent': 'agent',
      '-b': 'cookie', '--cookie': 'cookie', '-e': 'referer', '--referer': 'referer'
    };
    var ignoredValueFlags = ['-o', '--output', '--connect-timeout', '--max-time', '-m',
      '--retry', '-w', '--write-out', '--cacert', '--cert', '--key', '-x', '--proxy'];
    var ignoredFlags = ['-s', '-S', '-i', '-v', '-k', '--insecure', '--compressed',
      '-L', '--location', '--silent', '--show-error', '--include', '--verbose', '-#', '--progress-bar'];
    for (var i = 1; i < tokens.length; i++) {
      var tok = tokens[i];
      var flag = tok, inlineValue = null;
      var eq = tok.indexOf('=');
      if (tok.indexOf('--') === 0 && eq > 2) { flag = tok.slice(0, eq); inlineValue = tok.slice(eq + 1); }
      else if (/^-[XHduAbe].+/.test(tok) && tok.length > 2) { flag = tok.slice(0, 2); inlineValue = tok.slice(2); }
      if (flag === '-G' || flag === '--get') { getWithData = true; continue; }
      if (ignoredFlags.indexOf(flag) >= 0 && inlineValue == null) {
        if (flag === '-k' || flag === '--insecure') warnings.push('خيار -k (تجاهل التحقق من الشهادة) مالوش مقابل في fetch، فاتشال.');
        continue;
      }
      if (valueFlags[flag] || ignoredValueFlags.indexOf(flag) >= 0) {
        var value = inlineValue;
        if (value == null) {
          if (i + 1 >= tokens.length) err('الخيار ' + flag + ' محتاج قيمة بعده.');
          value = tokens[++i];
        }
        if (ignoredValueFlags.indexOf(flag) >= 0) {
          warnings.push('الخيار ' + flag + ' مالوش مقابل مباشر في fetch، فاتشال من الناتج.');
          continue;
        }
        var kind = valueFlags[flag];
        if (kind === 'method') method = value.toUpperCase();
        else if (kind === 'url') url = value;
        else if (kind === 'user') user = value;
        else if (kind === 'agent') setHeader('User-Agent', value);
        else if (kind === 'cookie') setHeader('Cookie', value);
        else if (kind === 'referer') setHeader('Referer', value);
        else if (kind === 'header') {
          var colon = value.indexOf(':');
          if (colon <= 0) err('ترويسة غير صالحة: «' + value + '» — الصيغة: -H "Content-Type: application/json"');
          setHeader(value.slice(0, colon).trim(), value.slice(colon + 1).trim());
        } else if (kind === 'json') {
          isJsonFlag = true; dataParts.push(value);
          setHeader('Content-Type', 'application/json');
          setHeader('Accept', 'application/json');
        } else if (kind === 'data-urlencode') {
          var eqPos = value.indexOf('=');
          if (eqPos > 0 && !/^https?:\/\//.test(value)) {
            dataParts.push(encodeURIComponent(value.slice(0, eqPos)) + '=' +
              encodeURIComponent(value.slice(eqPos + 1)));
          } else dataParts.push(encodeURIComponent(value));
        } else dataParts.push(value);
        continue;
      }
      if (tok.charAt(0) === '-' && tok !== '-') {
        /* combined short flags like -sL */
        if (/^-[sSivkL#]+$/.test(tok)) continue;
        err('الخيار ' + tok + ' مش مدعوم في المحوّل ده — المدعوم: -X و-H و-d و--data و--json و-u و-A و-b و--url.');
      }
      if (url) err('فيه أكتر من رابط في الأمر — خلي رابط واحد بس أو استخدم --url مرة واحدة.');
      url = tok;
    }
    if (!url) err('مفيش رابط في أمر cURL — مثال: curl https://example.com/api');
    if (!/^https?:\/\//i.test(url)) {
      warnings.push('الرابط مش بادئ بـhttp:// أو https:// — تأكد منه قبل التشغيل.');
    }
    var body = dataParts.length ? dataParts.join('&') : null;
    if (getWithData && body != null) {
      url += (url.indexOf('?') >= 0 ? '&' : '?') + body;
      body = null;
      if (!method) method = 'GET';
    }
    if (!method) method = body != null ? 'POST' : 'GET';
    if (user) {
      var bytes = new TextEncoder().encode(user), bin = '';
      bytes.forEach(function (b) { bin += String.fromCharCode(b); });
      setHeader('Authorization', 'Basic ' + btoa(bin));
      warnings.push('بيانات -u اتحولت لترويسة Authorization بصيغة Basic — خلي بالك إنها ظاهرة في الكود، فمتشاركش الناتج وفيه كلمة سر حقيقية.');
    }
    var contentType = '';
    headerOrder.forEach(function (k) { if (k.toLowerCase() === 'content-type') contentType = headers[k]; });
    if (body != null && !contentType && !isJsonFlag) {
      setHeader('Content-Type', 'application/x-www-form-urlencoded');
    }
    var lines = ['const response = await fetch(' + JSON.stringify(url) + ', {',
      '  method: ' + JSON.stringify(method) + ','];
    if (headerOrder.length) {
      lines.push('  headers: {');
      headerOrder.forEach(function (k, idx) {
        lines.push('    ' + JSON.stringify(k) + ': ' + JSON.stringify(headers[k]) +
          (idx < headerOrder.length - 1 ? ',' : ''));
      });
      lines.push('  }' + (body != null ? ',' : ''));
    }
    if (body != null) {
      var jsonBody = null;
      if (/json/i.test(contentType) || isJsonFlag) {
        try { jsonBody = JSON.parse(body); } catch (e) { jsonBody = null; }
      }
      if (jsonBody != null && typeof jsonBody === 'object') {
        var pretty = JSON.stringify(jsonBody, null, 2).split('\n')
          .map(function (l, idx) { return idx === 0 ? l : '  ' + l; }).join('\n');
        lines.push('  body: JSON.stringify(' + pretty + ')');
      } else {
        lines.push('  body: ' + JSON.stringify(body));
      }
    }
    lines.push('});', '', 'const data = await response.json();', 'console.log(data);');
    return { code: lines.join('\n'), method: method, url: url, headers: headers, body: body, warnings: warnings };
  }

  var GITIGNORE_TEMPLATES = {
    node: { label: 'Node.js', lines: ['# Node.js', 'node_modules/', 'npm-debug.log*', 'yarn-debug.log*',
      'yarn-error.log*', 'pnpm-debug.log*', '.npm', '.env', '.env.local', '.env.*.local', 'dist/', 'build/', 'coverage/', '.cache/'] },
    python: { label: 'Python', lines: ['# Python', '__pycache__/', '*.py[cod]', '*$py.class', '.venv/', 'venv/',
      'env/', '.env', 'build/', 'dist/', '*.egg-info/', '.pytest_cache/', '.mypy_cache/', '.ruff_cache/'] },
    vscode: { label: 'VS Code', lines: ['# VS Code', '.vscode/*', '!.vscode/settings.json',
      '!.vscode/tasks.json', '!.vscode/launch.json', '!.vscode/extensions.json', '*.code-workspace', '.history/'] },
    macos: { label: 'macOS', lines: ['# macOS', '.DS_Store', '.AppleDouble', '.LSOverride', '._*',
      '.Spotlight-V100', '.Trashes', '.fseventsd'] },
    windows: { label: 'Windows', lines: ['# Windows', 'Thumbs.db', 'ehthumbs.db', 'Desktop.ini', '$RECYCLE.BIN/', '*.lnk'] },
    react: { label: 'React', lines: ['# React', 'node_modules/', 'build/', 'dist/', '.env.local',
      '.env.development.local', '.env.test.local', '.env.production.local', 'npm-debug.log*', 'yarn-debug.log*', 'yarn-error.log*', '.eslintcache'] },
    laravel: { label: 'Laravel', lines: ['# Laravel', '/vendor/', 'node_modules/', '.env', '.env.backup',
      'storage/*.key', 'public/hot', 'public/storage', 'storage/logs/*.log', 'bootstrap/cache/*.php', '.phpunit.result.cache', 'npm-debug.log*', 'yarn-error.log*'] },
    java: { label: 'Java', lines: ['# Java', '*.class', '*.jar', '*.war', '*.ear', 'target/', 'out/',
      '.gradle/', 'build/', '.idea/', '*.iml'] }
  };
  function gitignoreGenerate(selected) {
    var keys = [];
    if (Array.isArray(selected)) keys = selected.slice();
    else if (selected && typeof selected === 'object') {
      keys = Object.keys(selected).filter(function (k) { return selected[k]; });
    }
    keys = keys.filter(function (k, idx) { return keys.indexOf(k) === idx; });
    if (!keys.length) err('اختار قالب واحد على الأقل (Node أو Python أو غيره) عشان أبني ملف .gitignore.');
    var unknown = keys.filter(function (k) { return !GITIGNORE_TEMPLATES[k]; });
    if (unknown.length) err('قالب غير معروف: ' + unknown.join('، ') + ' — اختر من القوالب المتاحة.');
    var seen = {}, out = ['# .gitignore — اتولد بأداة AI BOX، راجعه وعدّله حسب مشروعك'];
    keys.forEach(function (k) {
      out.push('');
      GITIGNORE_TEMPLATES[k].lines.forEach(function (line) {
        if (line.charAt(0) !== '#') {
          if (seen[line]) return;
          seen[line] = 1;
        }
        out.push(line);
      });
    });
    return out.join('\n') + '\n';
  }

  var COMMON_PASSWORDS = ['password', '123456', '12345678', '123456789', '12345', '123123',
    'qwerty', 'abc123', 'football', 'monkey', 'letmein', 'dragon', '111111', 'baseball',
    'iloveyou', 'trustno1', 'sunshine', 'master', 'welcome', 'shadow', 'ashley', 'michael',
    'ninja', 'mustang', 'password1', 'admin', 'administrator', 'root', 'login', 'princess',
    'solo', 'starwars', 'freedom', 'whatever', 'qazwsx', 'charlie', 'aa123456', 'donald',
    'killer', 'hunter', 'charlie', 'superman', 'batman', 'login123', 'passw0rd', 'p@ssw0rd',
    'كلمةالسر', 'كلمة السر', 'احمد', 'محمد', 'مصر', 'القاهرة'];
  function passwordStrength(pw) {
    var s = String(pw == null ? '' : pw);
    if (!s) err('اكتب كلمة السر اللي عايز تقيّمها الأول.');
    if (s.length > 512) err('كلمة السر طويلة زيادة عن الحد الأقصى 512 حرف للأداة دي.');
    var chars = Array.from(s);
    var classes = {
      lower: /[a-z]/.test(s), upper: /[A-Z]/.test(s), digit: /\d/.test(s),
      symbol: /[^A-Za-z0-9\s]/.test(s), space: /\s/.test(s),
      otherLetter: /[^\x00-\x7F]/.test(s)
    };
    var classCount = ['lower', 'upper', 'digit', 'symbol', 'otherLetter']
      .filter(function (k) { return classes[k]; }).length;
    var pool = (classes.lower ? 26 : 0) + (classes.upper ? 26 : 0) + (classes.digit ? 10 : 0) +
      (classes.symbol ? 33 : 0) + (classes.space ? 1 : 0) + (classes.otherLetter ? 40 : 0);
    var entropy = pool > 1 ? chars.length * Math.log2(pool) : 0;
    var issues = [], tips = [], penalty = 0;
    var lower = s.toLowerCase();
    if (COMMON_PASSWORDS.indexOf(lower) >= 0 ||
        COMMON_PASSWORDS.some(function (c) { return c.length >= 6 && lower.indexOf(c) >= 0; })) {
      issues.push('فيها كلمة شائعة جدًا من قوائم كلمات السر المسربة.');
      penalty += 45;
    }
    if (/(.)\1{2,}/.test(s)) { issues.push('فيها حرف مكرر 3 مرات أو أكتر ورا بعض.'); penalty += 10; }
    if (/012|123|234|345|456|567|678|789|abc|bcd|cde|def|qwe|wer|ert|asd|sdf|zxc/i.test(s)) {
      issues.push('فيها تسلسل سهل التخمين زي 123 أو abc أو qwe.');
      penalty += 12;
    }
    if (/(19|20)\d{2}/.test(s)) { issues.push('فيها سنة (19xx أو 20xx) ودي سهلة التخمين لو تاريخ ميلادك.'); penalty += 6; }
    if (classCount <= 1) { issues.push('كلها من نوع واحد من الحروف.'); penalty += 10; }
    if (chars.length < 8) { issues.push('قصيرة — أقل من 8 حروف.'); tips.push('خليها 12 حرف على الأقل، وكل ما تطول تبقى أقوى.'); }
    else if (chars.length < 12) tips.push('طولها مقبول، بس 12 حرف أو أكتر أحسن بكتير.');
    if (!classes.upper && !classes.otherLetter) tips.push('ضيف حروف كبيرة (A-Z).');
    if (!classes.digit) tips.push('ضيف أرقام.');
    if (!classes.symbol) tips.push('ضيف رموز زي ! # $ %.');
    if (!tips.length && !issues.length) tips.push('شكلها كويس — أهم حاجة متستخدمهاش في أكتر من حساب، وفعّل التحقق بخطوتين.');
    var score = Math.round(Math.max(0, Math.min(100,
      (Math.min(chars.length, 20) / 20) * 45 + classCount * 11 + Math.min(entropy, 80) / 80 * 10 - penalty)));
    var label = score < 20 ? 'ضعيفة جدًا' : score < 40 ? 'ضعيفة' : score < 60 ? 'متوسطة' :
      score < 80 ? 'قوية' : 'قوية جدًا';
    return {
      score: score, label: label, length: chars.length, classes: classes,
      classCount: classCount, entropyBits: Math.round(Math.max(0, entropy - penalty)),
      issues: issues, tips: tips
    };
  }

  var FAKE_FIRST = [['أحمد', 'ahmed'], ['محمد', 'mohamed'], ['محمود', 'mahmoud'], ['علي', 'ali'],
    ['حسن', 'hassan'], ['حسين', 'hussein'], ['خالد', 'khaled'], ['عمر', 'omar'], ['يوسف', 'youssef'],
    ['كريم', 'karim'], ['طارق', 'tarek'], ['سامح', 'sameh'], ['وليد', 'walid'], ['مصطفى', 'mostafa'],
    ['إبراهيم', 'ibrahim'], ['سارة', 'sara'], ['مريم', 'mariam'], ['فاطمة', 'fatma'], ['نور', 'nour'],
    ['هدى', 'hoda'], ['منى', 'mona'], ['رنا', 'rana'], ['دينا', 'dina'], ['هبة', 'heba'],
    ['أسماء', 'asmaa'], ['ياسمين', 'yasmin'], ['خديجة', 'khadija'], ['ليلى', 'layla'],
    ['عبد الرحمن', 'abdelrahman'], ['زياد', 'ziad'], ['سلمى', 'salma'], ['حبيبة', 'habiba']];
  var FAKE_LAST = [['حسن', 'hassan'], ['إبراهيم', 'ibrahim'], ['السيد', 'elsayed'], ['عبد الله', 'abdallah'],
    ['محمود', 'mahmoud'], ['علي', 'ali'], ['حسين', 'hussein'], ['الشاذلي', 'elshazly'],
    ['النجار', 'elnaggar'], ['حمدي', 'hamdy'], ['سليمان', 'soliman'], ['عثمان', 'osman'],
    ['فرحات', 'farhat'], ['زكريا', 'zakaria'], ['منصور', 'mansour'], ['الشريف', 'elsharif'],
    ['بدوي', 'badawy'], ['قاسم', 'kassem'], ['رضوان', 'radwan'], ['الخطيب', 'elkhatib']];
  var FAKE_CITIES = ['القاهرة', 'الجيزة', 'الإسكندرية', 'المنصورة', 'طنطا', 'الزقازيق', 'أسيوط',
    'الفيوم', 'الإسماعيلية', 'بورسعيد', 'السويس', 'الأقصر', 'أسوان', 'المنيا', 'بني سويف',
    'سوهاج', 'قنا', 'دمياط', 'شبين الكوم', 'كفر الشيخ', 'الرياض', 'جدة', 'دبي', 'عمّان', 'الكويت'];
  var FAKE_COMPANY_A = ['النور', 'الأفق', 'الشرق', 'النيل', 'الدلتا', 'البركة', 'الأمل', 'الريادة',
    'المستقبل', 'الصفوة', 'الخليج', 'الوادي', 'القمة', 'التميز', 'الإتقان'];
  var FAKE_COMPANY_B = ['للتجارة', 'للحلول الرقمية', 'للاستشارات', 'للمقاولات', 'للتسويق',
    'لتقنية المعلومات', 'للخدمات اللوجستية', 'للصناعات الغذائية', 'للعقارات', 'للتصميم'];
  var FAKE_JOBS = ['مهندس برمجيات', 'مصمم جرافيك', 'محاسب', 'مدير تسويق', 'مطور واجهات',
    'خدمة عملاء', 'مهندس مدني', 'طبيب', 'معلم', 'صحفي', 'مدير مشاريع', 'محلل بيانات'];
  function fakePick(arr) { return arr[secureRandomInt(arr.length)]; }
  function arabicFakeData(count, format) {
    var n = Math.floor(num(count, 'عدد السجلات'));
    if (n < 1 || n > 500) err('عدد السجلات لازم يكون من 1 لـ500.');
    var fmtOut = format || 'json';
    if (fmtOut !== 'json' && fmtOut !== 'csv') err('اختار صيغة الإخراج: JSON أو CSV.');
    var prefixes = ['010', '011', '012', '015'];
    var rows = [];
    for (var i = 0; i < n; i++) {
      var first = fakePick(FAKE_FIRST), last = fakePick(FAKE_LAST);
      var phone = fakePick(prefixes);
      for (var d = 0; d < 8; d++) phone += secureRandomInt(10);
      rows.push({
        id: i + 1,
        name: first[0] + ' ' + last[0],
        email: first[1] + '.' + last[1] + (secureRandomInt(900) + 10) + '@example.com',
        phone: phone,
        city: fakePick(FAKE_CITIES),
        company: 'شركة ' + fakePick(FAKE_COMPANY_A) + ' ' + fakePick(FAKE_COMPANY_B),
        job: fakePick(FAKE_JOBS)
      });
    }
    var output;
    if (fmtOut === 'json') output = JSON.stringify(rows, null, 2);
    else {
      var headers = ['id', 'name', 'email', 'phone', 'city', 'company', 'job'];
      var lines = [headers.join(',')];
      rows.forEach(function (r) {
        lines.push(headers.map(function (h) { return csvCell(r[h]); }).join(','));
      });
      output = lines.join('\n');
    }
    return { rows: rows, output: output, count: n, format: fmtOut };
  }

  function readmeGenerate(opts) {
    var o = opts || {};
    var name = devCap(o.name, 'اسم المشروع', 200).trim().replace(/[\r\n]+/g, ' ').replace(/^#+\s*/, '');
    var desc = String(o.description || '').trim();
    if (desc.length > 5000) err('الوصف طويل زيادة — الحد الأقصى 5,000 حرف.');
    var features = String(o.features || '').split('\n')
      .map(function (l) { return l.trim().replace(/^[-*•]\s*/, ''); })
      .filter(function (l) { return l; });
    if (features.length > 50) err('المميزات كتير زيادة — الحد الأقصى 50 سطر.');
    function codeBlock(code) {
      var fence = '```';
      while (code.indexOf(fence) >= 0) fence += '`';
      return fence + 'bash\n' + code.trim() + '\n' + fence;
    }
    var install = String(o.install || '').trim(), usage = String(o.usage || '').trim();
    if (install.length > 5000 || usage.length > 5000) {
      err('قسم التثبيت أو الاستخدام طويل زيادة — الحد الأقصى 5,000 حرف لكل قسم.');
    }
    var licenses = {
      MIT: 'MIT', 'Apache-2.0': 'Apache License 2.0', 'GPL-3.0': 'GNU GPL v3',
      BSD: 'BSD', none: ''
    };
    var licenseKey = o.license == null || o.license === '' ? 'MIT' : String(o.license);
    if (!Object.prototype.hasOwnProperty.call(licenses, licenseKey)) {
      err('اختار ترخيص من القائمة: MIT أو Apache-2.0 أو GPL-3.0 أو BSD أو من غير ترخيص.');
    }
    var out = ['# ' + name, ''];
    if (desc) out.push(desc, '');
    if (features.length) {
      out.push('## المميزات', '');
      features.forEach(function (f) { out.push('- ' + f); });
      out.push('');
    }
    if (install) out.push('## التثبيت', '', codeBlock(install), '');
    if (usage) out.push('## الاستخدام', '', codeBlock(usage), '');
    if (licenses[licenseKey]) {
      out.push('## الترخيص', '',
        'المشروع ده مرخص تحت ترخيص ' + licenses[licenseKey] + ' — راجع ملف `LICENSE` للتفاصيل الكاملة.', '');
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  function cssUnitConvert(value, from, baseFont, viewportW, viewportH) {
    var raw = String(value == null ? '' : value).trim();
    var m = /^(-?\d+(?:\.\d+)?)\s*(px|rem|em|%|vw|vh|pt)?$/i.exec(raw);
    if (!m) err('اكتب قيمة رقمية صحيحة — مثال: 16 أو 1.5rem أو 50%.');
    var v = Number(m[1]);
    var unit = (from || m[2] || 'px').toLowerCase();
    var units = ['px', 'rem', 'em', '%', 'vw', 'vh', 'pt'];
    if (units.indexOf(unit) < 0) err('اختار وحدة من: px أو rem أو em أو % أو vw أو vh أو pt.');
    var base = baseFont == null || baseFont === '' ? 16 : num(baseFont, 'حجم الخط الأساس');
    var vwPx = viewportW == null || viewportW === '' ? 1280 : num(viewportW, 'عرض الشاشة');
    var vhPx = viewportH == null || viewportH === '' ? 800 : num(viewportH, 'ارتفاع الشاشة');
    if (base <= 0) err('حجم الخط الأساس لازم يكون أكبر من صفر.');
    if (vwPx <= 0 || vhPx <= 0) err('أبعاد الشاشة لازم تكون أكبر من صفر.');
    var px;
    if (unit === 'px') px = v;
    else if (unit === 'rem' || unit === 'em') px = v * base;
    else if (unit === '%') px = v / 100 * base;
    else if (unit === 'vw') px = v / 100 * vwPx;
    else if (unit === 'vh') px = v / 100 * vhPx;
    else px = v * 96 / 72;
    function round4(n) { return Math.round(n * 10000) / 10000; }
    return {
      value: v, from: unit, baseFont: base, viewportW: vwPx, viewportH: vhPx,
      px: round4(px), rem: round4(px / base), em: round4(px / base),
      percent: round4(px / base * 100), vw: round4(px / vwPx * 100),
      vh: round4(px / vhPx * 100), pt: round4(px * 72 / 96)
    };
  }

  /* ---- developer (batch 2: schema / meta / urls / env / semver / cron builder / regex) ---- */
  function devEscAttr(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function jsonTypeOf(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) return 'array';
    if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'number';
    return typeof v;
  }
  var SCHEMA_TYPES = ['string', 'number', 'integer', 'boolean', 'object', 'array', 'null'];
  var SCHEMA_KNOWN = ['type', 'required', 'properties', 'items', 'enum', 'const', 'minimum',
    'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'minLength', 'maxLength', 'pattern',
    'minItems', 'maxItems', 'additionalProperties', 'title', 'description', 'default',
    'examples', '$schema', '$id'];
  function jsonSchemaCheck(jsonText, schemaText) {
    var data = jsonParseFriendly(devCap(jsonText, 'JSON', 200000));
    var schema = jsonParseFriendly(devCap(schemaText, 'JSON Schema', 200000));
    if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
      err('الـSchema لازم تكون كائن JSON زي {"type":"object","required":["name"]}');
    }
    var errors = [], warnings = [], warnedKeys = {};
    function typeMatches(v, t) {
      var actual = jsonTypeOf(v);
      if (t === 'number') return actual === 'number' || actual === 'integer';
      return actual === t;
    }
    function check(v, sch, path) {
      if (errors.length >= 200) return;
      if (!sch || typeof sch !== 'object' || Array.isArray(sch)) {
        errors.push({ path: path, message: 'تعريف الـSchema هنا مش كائن صالح.' });
        return;
      }
      Object.keys(sch).forEach(function (k) {
        if (SCHEMA_KNOWN.indexOf(k) < 0 && !warnedKeys[k]) {
          warnedKeys[k] = 1;
          warnings.push('الكلمة «' + k + '» مش مدعومة في الفاحص المبسّط ده، فاتجاهلت.');
        }
      });
      if (sch.type != null) {
        var types = Array.isArray(sch.type) ? sch.type : [sch.type];
        var badType = types.filter(function (t) { return SCHEMA_TYPES.indexOf(t) < 0; });
        if (badType.length) {
          errors.push({ path: path, message: 'نوع غير معروف في الـSchema: ' + badType.join('، ') +
            ' — الأنواع المعروفة: ' + SCHEMA_TYPES.join('، ') + '.' });
          return;
        }
        if (!types.some(function (t) { return typeMatches(v, t); })) {
          errors.push({ path: path, message: 'النوع غلط: المتوقع ' + types.join(' أو ') +
            '، والموجود ' + jsonTypeOf(v) + '.' });
          return;
        }
      }
      if (Array.isArray(sch.enum)) {
        var inEnum = sch.enum.some(function (e) { return JSON.stringify(e) === JSON.stringify(v); });
        if (!inEnum) {
          errors.push({ path: path, message: 'القيمة ' + JSON.stringify(v) +
            ' مش من القيم المسموحة: ' + sch.enum.map(function (e) { return JSON.stringify(e); }).join('، ') + '.' });
        }
      }
      if (Object.prototype.hasOwnProperty.call(sch, 'const') &&
          JSON.stringify(sch.const) !== JSON.stringify(v)) {
        errors.push({ path: path, message: 'القيمة لازم تكون بالظبط ' + JSON.stringify(sch.const) + '.' });
      }
      if (typeof v === 'number') {
        if (typeof sch.minimum === 'number' && v < sch.minimum) {
          errors.push({ path: path, message: 'القيمة ' + v + ' أقل من الحد الأدنى ' + sch.minimum + '.' });
        }
        if (typeof sch.maximum === 'number' && v > sch.maximum) {
          errors.push({ path: path, message: 'القيمة ' + v + ' أكبر من الحد الأقصى ' + sch.maximum + '.' });
        }
        if (typeof sch.exclusiveMinimum === 'number' && v <= sch.exclusiveMinimum) {
          errors.push({ path: path, message: 'القيمة ' + v + ' لازم تكون أكبر من ' + sch.exclusiveMinimum + '.' });
        }
        if (typeof sch.exclusiveMaximum === 'number' && v >= sch.exclusiveMaximum) {
          errors.push({ path: path, message: 'القيمة ' + v + ' لازم تكون أصغر من ' + sch.exclusiveMaximum + '.' });
        }
      }
      if (typeof v === 'string') {
        var len = Array.from(v).length;
        if (typeof sch.minLength === 'number' && len < sch.minLength) {
          errors.push({ path: path, message: 'النص قصير: ' + len + ' حرف، والحد الأدنى ' + sch.minLength + '.' });
        }
        if (typeof sch.maxLength === 'number' && len > sch.maxLength) {
          errors.push({ path: path, message: 'النص طويل: ' + len + ' حرف، والحد الأقصى ' + sch.maxLength + '.' });
        }
        if (typeof sch.pattern === 'string') {
          var re = null;
          try { re = new RegExp(sch.pattern); } catch (e) { re = null; }
          if (!re) errors.push({ path: path, message: 'نمط pattern في الـSchema غير صالح: ' + sch.pattern });
          else if (!re.test(v)) {
            errors.push({ path: path, message: 'النص مش مطابق للنمط المطلوب: ' + sch.pattern });
          }
        }
      }
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if (Array.isArray(sch.required)) {
          sch.required.forEach(function (key) {
            if (!Object.prototype.hasOwnProperty.call(v, key)) {
              errors.push({ path: path, message: 'حقل مطلوب ناقص: «' + key + '».' });
            }
          });
        }
        var props = sch.properties && typeof sch.properties === 'object' ? sch.properties : {};
        Object.keys(props).forEach(function (key) {
          if (Object.prototype.hasOwnProperty.call(v, key)) {
            check(v[key], props[key], path + '.' + key);
          }
        });
        if (sch.additionalProperties === false) {
          Object.keys(v).forEach(function (key) {
            if (!Object.prototype.hasOwnProperty.call(props, key)) {
              errors.push({ path: path + '.' + key, message: 'حقل إضافي غير مسموح: «' + key + '».' });
            }
          });
        } else if (sch.additionalProperties && typeof sch.additionalProperties === 'object') {
          Object.keys(v).forEach(function (key) {
            if (!Object.prototype.hasOwnProperty.call(props, key)) {
              check(v[key], sch.additionalProperties, path + '.' + key);
            }
          });
        }
      }
      if (Array.isArray(v)) {
        if (typeof sch.minItems === 'number' && v.length < sch.minItems) {
          errors.push({ path: path, message: 'المصفوفة فيها ' + v.length + ' عنصر، والحد الأدنى ' + sch.minItems + '.' });
        }
        if (typeof sch.maxItems === 'number' && v.length > sch.maxItems) {
          errors.push({ path: path, message: 'المصفوفة فيها ' + v.length + ' عنصر، والحد الأقصى ' + sch.maxItems + '.' });
        }
        if (sch.items && typeof sch.items === 'object' && !Array.isArray(sch.items)) {
          v.forEach(function (item, idx) { check(item, sch.items, path + '[' + idx + ']'); });
        }
      }
    }
    check(data, schema, '$');
    return { valid: errors.length === 0, errors: errors, warnings: warnings };
  }

  function metaTagsGenerate(opts) {
    var o = opts || {};
    var title = devCap(o.title, 'عنوان الصفحة', 300).trim().replace(/\s+/g, ' ');
    var desc = String(o.description || '').trim().replace(/\s+/g, ' ');
    if (desc.length > 1000) err('الوصف طويل زيادة — الحد الأقصى 1,000 حرف.');
    var url = String(o.url || '').trim(), image = String(o.image || '').trim();
    var siteName = String(o.siteName || '').trim();
    var author = String(o.author || '').trim(), keywords = String(o.keywords || '').trim();
    var locale = String(o.locale || 'ar_EG').trim() || 'ar_EG';
    var type = o.type || 'website', card = o.card || 'summary_large_image';
    if (['website', 'article', 'product', 'profile'].indexOf(type) < 0) {
      err('اختار نوع الصفحة: website أو article أو product أو profile.');
    }
    if (['summary', 'summary_large_image'].indexOf(card) < 0) {
      err('اختار نوع بطاقة تويتر: summary أو summary_large_image.');
    }
    function checkUrl(u, what) {
      if (!u) return;
      if (!/^https?:\/\/[^\s"'<>]+$/i.test(u)) {
        err(what + ' لازم يكون رابط كامل بادئ بـhttps:// — مثال: https://example.com/page');
      }
    }
    checkUrl(url, 'رابط الصفحة');
    checkUrl(image, 'رابط الصورة');
    if (!/^[a-z]{2,3}(_[A-Z]{2})?$/.test(locale)) {
      err('اللغة (Locale) صيغتها زي ar_EG أو en_US.');
    }
    var warnings = [];
    if (title.length > 60) warnings.push('العنوان أطول من 60 حرف، ومحركات البحث ممكن تقصه في النتائج.');
    if (desc && desc.length > 160) warnings.push('الوصف أطول من 160 حرف، وممكن يتقص في نتائج البحث.');
    if (desc && desc.length < 50) warnings.push('الوصف قصير (أقل من 50 حرف) — الوصف الأوضح بيشد القارئ أكتر.');
    if (!desc) warnings.push('مفيش وصف — محركات البحث هتختار نص من الصفحة بنفسها.');
    if (!url) warnings.push('مفيش رابط صفحة، فمفيش canonical ولا og:url في الناتج.');
    if (!image) warnings.push('مفيش صورة مشاركة (og:image) — المشاركة على السوشيال هتطلع من غير صورة.');
    var lines = ['<title>' + devEscAttr(title) + '</title>'];
    if (desc) lines.push('<meta name="description" content="' + devEscAttr(desc) + '">');
    if (keywords) lines.push('<meta name="keywords" content="' + devEscAttr(keywords) + '">');
    if (author) lines.push('<meta name="author" content="' + devEscAttr(author) + '">');
    if (url) lines.push('<link rel="canonical" href="' + devEscAttr(url) + '">');
    lines.push('', '<!-- Open Graph -->',
      '<meta property="og:type" content="' + type + '">',
      '<meta property="og:title" content="' + devEscAttr(title) + '">');
    if (desc) lines.push('<meta property="og:description" content="' + devEscAttr(desc) + '">');
    if (url) lines.push('<meta property="og:url" content="' + devEscAttr(url) + '">');
    if (siteName) lines.push('<meta property="og:site_name" content="' + devEscAttr(siteName) + '">');
    if (image) lines.push('<meta property="og:image" content="' + devEscAttr(image) + '">');
    lines.push('<meta property="og:locale" content="' + locale + '">',
      '', '<!-- Twitter Card -->',
      '<meta name="twitter:card" content="' + card + '">',
      '<meta name="twitter:title" content="' + devEscAttr(title) + '">');
    if (desc) lines.push('<meta name="twitter:description" content="' + devEscAttr(desc) + '">');
    if (image) lines.push('<meta name="twitter:image" content="' + devEscAttr(image) + '">');
    return { html: lines.join('\n'), warnings: warnings };
  }

  function normalizeUrlForDup(raw, opts) {
    var s = raw.trim();
    var withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : 'https://' + s;
    var u;
    try { u = new URL(withScheme); } catch (e) { return null; }
    if (!u.hostname || u.hostname.indexOf('.') < 0 && u.hostname !== 'localhost') return null;
    var host = u.hostname.toLowerCase();
    if (opts.ignoreWww && host.indexOf('www.') === 0) host = host.slice(4);
    var port = u.port;
    if ((u.protocol === 'http:' && port === '80') || (u.protocol === 'https:' && port === '443')) port = '';
    var path = u.pathname || '/';
    try { path = decodeURI(path); } catch (e) { /* keep raw path */ }
    if (opts.ignoreTrailingSlash && path.length > 1) path = path.replace(/\/+$/, '');
    if (path === '/') path = '';
    var params = Array.from(u.searchParams.entries())
      .sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : (a[1] < b[1] ? -1 : 1); });
    var query = params.length
      ? '?' + params.map(function (p) { return encodeURIComponent(p[0]) + '=' + encodeURIComponent(p[1]); }).join('&')
      : '';
    var scheme = opts.ignoreProtocol ? '' : u.protocol + '//';
    return scheme + host + (port ? ':' + port : '') + path + query;
  }
  function duplicateUrlCheck(text, opts) {
    var o = opts || {};
    var normOpts = {
      ignoreWww: o.ignoreWww !== false,
      ignoreTrailingSlash: o.ignoreTrailingSlash !== false,
      ignoreProtocol: !!o.ignoreProtocol
    };
    var lines = devCap(text, 'قائمة الروابط', 200000).split('\n')
      .map(function (l) { return l.trim(); }).filter(function (l) { return l; });
    if (!lines.length) err('الصق روابط، كل رابط في سطر.');
    if (lines.length > 5000) err('الروابط كتير زيادة — الحد الأقصى 5,000 رابط.');
    var groups = {}, order = [], invalid = [];
    lines.forEach(function (line) {
      var norm = normalizeUrlForDup(line, normOpts);
      if (!norm) { invalid.push(line); return; }
      if (!groups[norm]) { groups[norm] = []; order.push(norm); }
      groups[norm].push(line);
    });
    var duplicates = order.filter(function (k) { return groups[k].length > 1; })
      .map(function (k) { return { normalized: k, count: groups[k].length, urls: groups[k] }; })
      .sort(function (a, b) { return b.count - a.count; });
    var duplicateCount = duplicates.reduce(function (sum, g) { return sum + g.count - 1; }, 0);
    return {
      total: lines.length, valid: lines.length - invalid.length,
      unique: order.length, duplicates: duplicates,
      duplicateCount: duplicateCount, invalid: invalid
    };
  }

  function envConvert(text, mode) {
    var m = mode || 'env-to-json';
    if (m !== 'env-to-json' && m !== 'json-to-env') {
      err('اختار اتجاه التحويل: من .env لـJSON أو العكس.');
    }
    var warnings = [];
    if (m === 'env-to-json') {
      var s = devCap(text, 'محتوى ملف .env', 200000);
      var obj = {}, seenKeys = {}, count = 0;
      s.split('\n').forEach(function (rawLine, idx) {
        var line = rawLine.trim();
        if (!line || line.charAt(0) === '#') return;
        if (/^export\s+/.test(line)) line = line.replace(/^export\s+/, '');
        var eq = line.indexOf('=');
        if (eq <= 0) err('السطر ' + (idx + 1) + ' مش بصيغة KEY=value: «' + rawLine.trim() + '»');
        var key = line.slice(0, eq).trim();
        if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(key)) {
          err('اسم المتغير في السطر ' + (idx + 1) + ' غير صالح: «' + key + '» — يبدأ بحرف أو _ وفيه حروف وأرقام و_.');
        }
        var value = line.slice(eq + 1).trim();
        var quoted = /^"((?:\\.|[^"\\])*)"\s*(?:#.*)?$/.exec(value);
        var singleQuoted = /^'([^']*)'\s*(?:#.*)?$/.exec(value);
        if (quoted) {
          value = quoted[1]
            .replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t')
            .replace(/\\"/g, '"').replace(/\\\\/g, '\\');
        } else if (singleQuoted) {
          value = singleQuoted[1];
        } else {
          var hashPos = value.search(/\s#/);
          if (hashPos >= 0) value = value.slice(0, hashPos).trim();
        }
        if (seenKeys[key]) warnings.push('المتغير ' + key + ' مكرر — آخر قيمة هي اللي اتاخدت.');
        seenKeys[key] = 1;
        obj[key] = value;
        count++;
      });
      if (!count) err('ملقيتش أي متغير بصيغة KEY=value في المدخل.');
      return { output: JSON.stringify(obj, null, 2), count: Object.keys(obj).length, warnings: warnings };
    }
    var data = jsonParseFriendly(devCap(text, 'JSON', 200000));
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      err('لازم JSON يكون كائن مفاتيحه أسماء المتغيرات — مثال: {"PORT":"3000","DEBUG":"true"}');
    }
    var keys = Object.keys(data);
    if (!keys.length) err('كائن JSON فاضي — مفيش متغيرات أحوّلها.');
    var outLines = keys.map(function (key) {
      if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(key)) {
        err('اسم المتغير «' + key + '» غير صالح لملف .env — يبدأ بحرف أو _ وفيه حروف وأرقام و_.');
      }
      var v = data[key];
      if (v != null && typeof v === 'object') {
        err('قيمة «' + key + '» كائن أو مصفوفة، وملف .env قيمه نصوص بس — حوّلها لنص الأول.');
      }
      var str = v == null ? '' : String(v);
      if (str === '' || /[\s#"'\\]/.test(str)) {
        str = '"' + str.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
          .replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t') + '"';
      }
      return key + '=' + str;
    });
    return { output: outLines.join('\n') + '\n', count: keys.length, warnings: warnings };
  }

  function parseSemver(text, what) {
    var s = devCap(text, what || 'رقم الإصدار', 100).trim();
    var m = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/.exec(s);
    if (!m) {
      err('إصدار غير صالح: «' + s + '» — صيغة SemVer هي MAJOR.MINOR.PATCH زي 1.4.2، وينفع لاحقة زي ‎-beta.1‎ أو ‎+build‎.');
    }
    return {
      raw: s, major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]),
      prerelease: m[4] ? m[4].split('.') : [], build: m[5] || ''
    };
  }
  function semverCompare(aText, bText) {
    var a = parseSemver(aText, 'الإصدار الأول');
    var b = parseSemver(bText, 'الإصدار الثاني');
    var differences = [];
    var parts = [['major', 'الرئيسي (Major)'], ['minor', 'الفرعي (Minor)'], ['patch', 'التصحيح (Patch)']];
    var result = 0, firstDiff = '';
    parts.forEach(function (p) {
      if (a[p[0]] !== b[p[0]]) {
        differences.push('الجزء ' + p[1] + ': ' + a[p[0]] + ' مقابل ' + b[p[0]] + '.');
        if (!result) { result = a[p[0]] > b[p[0]] ? 1 : -1; firstDiff = p[0]; }
      }
    });
    if (!result) {
      var pa = a.prerelease, pb = b.prerelease;
      if (!pa.length && pb.length) { result = 1; firstDiff = 'prerelease'; }
      else if (pa.length && !pb.length) { result = -1; firstDiff = 'prerelease'; }
      else {
        for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
          if (i >= pa.length) { result = -1; firstDiff = 'prerelease'; break; }
          if (i >= pb.length) { result = 1; firstDiff = 'prerelease'; break; }
          var xa = pa[i], xb = pb[i];
          if (xa === xb) continue;
          var na = /^\d+$/.test(xa), nb = /^\d+$/.test(xb);
          if (na && nb) result = Number(xa) > Number(xb) ? 1 : -1;
          else if (na) result = -1;
          else if (nb) result = 1;
          else result = xa > xb ? 1 : -1;
          firstDiff = 'prerelease';
          break;
        }
      }
      if (pa.join('.') !== pb.join('.')) {
        differences.push('لاحقة ما قبل الإصدار (Prerelease): ' +
          (pa.length ? pa.join('.') : '(مفيش — إصدار نهائي)') + ' مقابل ' +
          (pb.length ? pb.join('.') : '(مفيش — إصدار نهائي)') + '.');
      }
    }
    if (a.build || b.build) {
      differences.push('بيانات البناء (+build) بتتجاهل في المقارنة حسب مواصفة SemVer.');
    }
    var relation = result === 0 ? 'الإصدارين متساويين في الأسبقية.' :
      result > 0 ? 'الإصدار الأول (' + a.raw + ') أحدث من الثاني (' + b.raw + ').' :
        'الإصدار الأول (' + a.raw + ') أقدم من الثاني (' + b.raw + ').';
    return { result: result, relation: relation, differences: differences, firstDiff: firstDiff, a: a, b: b };
  }

  function cronBuild(opts) {
    var o = opts || {};
    var mode = o.mode || 'daily';
    var expr = '', summary = '';
    function parseTime() {
      var t = String(o.time || '').trim();
      var m = /^(\d{1,2}):(\d{2})$/.exec(t);
      if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) {
        err('اكتب وقت صحيح بصيغة HH:MM — مثال: 09:30');
      }
      return { hour: Number(m[1]), minute: Number(m[2]) };
    }
    if (mode === 'every-minutes') {
      var nMin = Math.floor(num(o.every, 'كل كم دقيقة'));
      if (nMin < 1 || nMin > 59) err('عدد الدقائق لازم يكون من 1 لـ59.');
      expr = (nMin === 1 ? '*' : '*/' + nMin) + ' * * * *';
      summary = nMin === 1 ? 'كل دقيقة.' : 'كل ' + nMin + ' دقيقة.';
    } else if (mode === 'every-hours') {
      var nHour = Math.floor(num(o.every, 'كل كم ساعة'));
      if (nHour < 1 || nHour > 23) err('عدد الساعات لازم يكون من 1 لـ23.');
      var minute = o.minute == null || o.minute === '' ? 0 : Math.floor(num(o.minute, 'الدقيقة'));
      if (minute < 0 || minute > 59) err('الدقيقة لازم تكون من 0 لـ59.');
      expr = minute + ' ' + (nHour === 1 ? '*' : '*/' + nHour) + ' * * *';
      summary = (nHour === 1 ? 'كل ساعة' : 'كل ' + nHour + ' ساعات') + ' عند الدقيقة ' + minute + '.';
    } else if (mode === 'daily') {
      var td = parseTime();
      expr = td.minute + ' ' + td.hour + ' * * *';
      summary = 'كل يوم الساعة ' + devPad2(td.hour) + ':' + devPad2(td.minute) + '.';
    } else if (mode === 'weekdays') {
      var tw = parseTime();
      expr = tw.minute + ' ' + tw.hour + ' * * 1-5';
      summary = 'من الاثنين للجمعة الساعة ' + devPad2(tw.hour) + ':' + devPad2(tw.minute) + '.';
    } else if (mode === 'weekly') {
      var day = Math.floor(num(o.weekday, 'يوم الأسبوع'));
      if (day < 0 || day > 6) err('يوم الأسبوع لازم يكون من 0 (الأحد) لـ6 (السبت).');
      var tk = parseTime();
      expr = tk.minute + ' ' + tk.hour + ' * * ' + day;
      summary = 'كل ' + CRON_DOW_NAMES_AR[day] + ' الساعة ' + devPad2(tk.hour) + ':' + devPad2(tk.minute) + '.';
    } else if (mode === 'monthly') {
      var dom = Math.floor(num(o.monthDay, 'يوم الشهر'));
      if (dom < 1 || dom > 31) err('يوم الشهر لازم يكون من 1 لـ31.');
      var tm = parseTime();
      expr = tm.minute + ' ' + tm.hour + ' ' + dom + ' * *';
      summary = 'يوم ' + dom + ' من كل شهر الساعة ' + devPad2(tm.hour) + ':' + devPad2(tm.minute) +
        (dom > 28 ? ' (الشهور القصيرة اللي مفيهاش اليوم ده هتتخطى).' : '.');
    } else {
      err('اختار نوع الجدولة: كل كم دقيقة، كل كم ساعة، يومي، أيام العمل، أسبوعي، أو شهري.');
    }
    var explained = cronExplain(expr);
    return { expression: expr, summary: summary, description: explained.description, next: explained.next };
  }

  function regexEscape(text, extra) {
    var s = devCap(text, 'النص العادي', 20000);
    var out = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t');
    if (extra) out = out.replace(/[-#/]/g, '\\$&');
    return out;
  }

  /* ---- developer (batch 2: json diff / flatten / typescript / robots / sitemap) ---- */
  function jsonDiff(aText, bText) {
    var a = jsonParseFriendly(devCap(aText, 'JSON الأول', 200000));
    var b = jsonParseFriendly(devCap(bText, 'JSON الثاني', 200000));
    var changes = [], truncated = false;
    function walk(x, y, path) {
      if (changes.length >= 500) { truncated = true; return; }
      if (JSON.stringify(x) === JSON.stringify(y)) return;
      var xObj = x && typeof x === 'object', yObj = y && typeof y === 'object';
      if (!xObj || !yObj || Array.isArray(x) !== Array.isArray(y)) {
        changes.push({ path: path, kind: 'changed', oldValue: x, newValue: y });
        return;
      }
      if (Array.isArray(x)) {
        var max = Math.max(x.length, y.length);
        for (var i = 0; i < max; i++) {
          if (i >= x.length) changes.push({ path: path + '[' + i + ']', kind: 'added', newValue: y[i] });
          else if (i >= y.length) changes.push({ path: path + '[' + i + ']', kind: 'removed', oldValue: x[i] });
          else walk(x[i], y[i], path + '[' + i + ']');
          if (changes.length >= 500) { truncated = true; return; }
        }
        return;
      }
      var keys = {};
      Object.keys(x).forEach(function (k) { keys[k] = 1; });
      Object.keys(y).forEach(function (k) { keys[k] = 1; });
      Object.keys(keys).forEach(function (k) {
        var childPath = /^[A-Za-z_$][\w$]*$/.test(k) ? path + '.' + k : path + '[' + JSON.stringify(k) + ']';
        if (!Object.prototype.hasOwnProperty.call(x, k)) {
          changes.push({ path: childPath, kind: 'added', newValue: y[k] });
        } else if (!Object.prototype.hasOwnProperty.call(y, k)) {
          changes.push({ path: childPath, kind: 'removed', oldValue: x[k] });
        } else walk(x[k], y[k], childPath);
      });
    }
    walk(a, b, '$');
    var counts = { added: 0, removed: 0, changed: 0 };
    changes.forEach(function (c) { counts[c.kind]++; });
    return { changes: changes, counts: counts, identical: changes.length === 0, truncated: truncated };
  }

  function flattenKeyEscape(key) {
    return String(key).replace(/\\/g, '\\\\').replace(/\./g, '\\.');
  }
  function splitFlatKey(key) {
    var parts = [], cur = '';
    for (var i = 0; i < key.length; i++) {
      if (key[i] === '\\' && i + 1 < key.length) { cur += key[i + 1]; i++; }
      else if (key[i] === '.') { parts.push(cur); cur = ''; }
      else cur += key[i];
    }
    parts.push(cur);
    return parts;
  }
  function jsonFlatten(text) {
    var data = jsonParseFriendly(devCap(text, 'JSON', 200000));
    if (!data || typeof data !== 'object') {
      err('لازم JSON يكون كائن أو مصفوفة عشان يتسطّح — مثال: {"user":{"name":"أحمد"}}');
    }
    var out = {};
    (function walk(v, prefix) {
      if (v && typeof v === 'object' && Object.keys(v).length) {
        Object.keys(v).forEach(function (k) {
          walk(v[k], prefix ? prefix + '.' + flattenKeyEscape(k) : flattenKeyEscape(k));
        });
      } else {
        out[prefix] = v;
      }
    })(data, '');
    if (Object.keys(out).length > 10000) err('الناتج كبير زيادة — الحد الأقصى 10,000 مفتاح مسطّح.');
    return out;
  }
  function jsonUnflatten(text) {
    var data = jsonParseFriendly(devCap(text, 'JSON المسطّح', 200000));
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      err('لازم المدخل يكون كائن مسطّح مفاتيحه بنقط — مثال: {"user.name":"أحمد","user.age":30}');
    }
    var keys = Object.keys(data);
    if (!keys.length) err('الكائن فاضي — مفيش مفاتيح أفك تسطيحها.');
    if (keys.length > 10000) err('المفاتيح كتير زيادة — الحد الأقصى 10,000 مفتاح.');
    var root = null;
    keys.forEach(function (key) {
      var parts = splitFlatKey(key);
      if (parts.some(function (p) { return p === ''; })) {
        err('مفتاح غير صالح: «' + key + '» — فيه جزء فاضي حوالين نقطة.');
      }
      if (root === null) root = /^\d+$/.test(parts[0]) ? [] : {};
      var cur = root;
      for (var i = 0; i < parts.length; i++) {
        var part = parts[i], last = i === parts.length - 1;
        var wantArrayNext = !last && /^\d+$/.test(parts[i + 1]);
        if (Array.isArray(cur)) {
          if (!/^\d+$/.test(part)) {
            err('تعارض في «' + key + '»: الجزء «' + part + '» مش رقم، بس اللي قبله مصفوفة.');
          }
          var idx = Number(part);
          if (last) {
            if (cur[idx] !== undefined) err('تعارض في «' + key + '»: المسار ده متعرف قبل كده.');
            cur[idx] = data[key];
          } else {
            if (cur[idx] == null) cur[idx] = wantArrayNext ? [] : {};
            else if (typeof cur[idx] !== 'object' || Array.isArray(cur[idx]) !== wantArrayNext) {
              err('تعارض في «' + key + '»: المسار بيمر بقيمة مش متوافقة مع اللي اتبنى قبله.');
            }
            cur = cur[idx];
          }
        } else {
          if (last) {
            if (Object.prototype.hasOwnProperty.call(cur, part)) {
              err('تعارض في «' + key + '»: المسار ده متعرف قبل كده.');
            }
            cur[part] = data[key];
          } else {
            if (!Object.prototype.hasOwnProperty.call(cur, part)) {
              cur[part] = wantArrayNext ? [] : {};
            } else if (!cur[part] || typeof cur[part] !== 'object' ||
                       Array.isArray(cur[part]) !== wantArrayNext) {
              err('تعارض في «' + key + '»: المسار بيمر بقيمة مش متوافقة مع اللي اتبنى قبله.');
            }
            cur = cur[part];
          }
        }
      }
    });
    return root;
  }

  function tsPascalName(raw, fallback) {
    var s = String(raw || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2');
    try { s = slugify(s); } catch (e) { s = ''; }
    var name = s.split('-').filter(Boolean).map(function (part) {
      return part.charAt(0).toUpperCase() + part.slice(1);
    }).join('');
    if (!name || /^\d/.test(name)) name = (fallback || 'Item') + name;
    return name;
  }
  function typescriptFromJson(text, rootName) {
    var data = jsonParseFriendly(devCap(text, 'JSON', 200000));
    var root = tsPascalName(rootName || 'Root', 'Root');
    var interfaces = {}, interfaceOrder = [], usedNames = {};
    function uniqueName(base) {
      if (!usedNames[base]) { usedNames[base] = 1; return base; }
      var n = 2;
      while (usedNames[base + n]) n++;
      usedNames[base + n] = 1;
      return base + n;
    }
    function inferTypes(v, nameHint) { return inferMerged([v], nameHint); }
    function inferMerged(values, nameHint) {
      var objects = [], arrays = [], others = [], types = [];
      values.forEach(function (v) {
        if (Array.isArray(v)) arrays.push(v);
        else if (v && typeof v === 'object') objects.push(v);
        else others.push(v);
      });
      if (objects.length) types.push(inferObject(objects, nameHint));
      if (arrays.length) {
        var elements = [];
        arrays.forEach(function (arr) { elements = elements.concat(arr); });
        if (!elements.length) types.push('unknown[]');
        else {
          var elemTypes = inferMerged(elements, nameHint);
          var joined = elemTypes.join(' | ');
          types.push(elemTypes.length > 1 ? '(' + joined + ')[]' : joined + '[]');
        }
      }
      others.forEach(function (v) {
        var t = v === null ? 'null' : typeof v;
        if (types.indexOf(t) < 0) types.push(t);
      });
      return types;
    }
    function inferObject(objects, nameHint) {
      var name = uniqueName(tsPascalName(nameHint, 'Item'));
      var fields = {}, fieldOrder = [];
      objects.forEach(function (obj) {
        Object.keys(obj).forEach(function (k) {
          if (!fields[k]) { fields[k] = { values: [], present: 0 }; fieldOrder.push(k); }
          fields[k].present++;
          fields[k].values.push(obj[k]);
        });
      });
      interfaces[name] = fieldOrder.map(function (k) {
        return {
          key: k, type: inferMerged(fields[k].values, k).join(' | '),
          optional: fields[k].present < objects.length
        };
      });
      interfaceOrder.push(name);
      return name;
    }
    var rootType;
    if (Array.isArray(data)) {
      if (data.length && data.every(function (x) { return x && typeof x === 'object' && !Array.isArray(x); })) {
        rootType = inferObject(data, root + 'Item') + '[]';
      } else rootType = inferTypes(data, root + 'Item').join(' | ');
    } else if (data && typeof data === 'object') {
      rootType = inferObject([data], root);
    } else {
      rootType = inferTypes(data, root).join(' | ');
    }
    var out = [];
    interfaceOrder.slice().reverse().forEach(function (name) {
      out.push('interface ' + name + ' {');
      interfaces[name].forEach(function (f) {
        var prop = /^[A-Za-z_$][\w$]*$/.test(f.key) ? f.key : JSON.stringify(f.key);
        out.push('  ' + prop + (f.optional ? '?' : '') + ': ' + f.type + ';');
      });
      out.push('}', '');
    });
    if (rootType !== root) out.push('type ' + root + ' = ' + rootType + ';', '');
    return out.join('\n').trim() + '\n';
  }

  function robotsTxtGenerate(opts) {
    var o = opts || {};
    var agent = String(o.userAgent || '*').trim() || '*';
    if (!/^(\*|[A-Za-z0-9_-]+)$/.test(agent)) {
      err('اسم الزاحف (User-agent) لازم يكون * أو اسم واحد زي Googlebot من غير مسافات.');
    }
    function parsePaths(raw, what) {
      var lines = String(raw || '').split('\n')
        .map(function (l) { return l.trim(); }).filter(function (l) { return l; });
      if (lines.length > 200) err('مسارات ' + what + ' كتير زيادة — الحد الأقصى 200 سطر.');
      lines.forEach(function (p) {
        if (p.charAt(0) !== '/') {
          err('مسار ' + what + ' لازم يبدأ بـ/ — السطر الغلط: «' + p + '» مثال: /admin/');
        }
        if (/\s/.test(p)) err('المسار «' + p + '» فيه مسافات — شيلها أو رمّزها %20.');
      });
      return lines;
    }
    var disallow = parsePaths(o.disallow, 'المنع (Disallow)');
    var allow = parsePaths(o.allow, 'السماح (Allow)');
    var sitemap = String(o.sitemap || '').trim();
    if (sitemap && !/^https?:\/\/[^\s"'<>]+$/i.test(sitemap)) {
      err('رابط الـSitemap لازم يكون كامل بادئ بـhttps:// — مثال: https://example.com/sitemap.xml');
    }
    var delay = null;
    if (o.crawlDelay != null && String(o.crawlDelay).trim() !== '') {
      delay = Math.floor(num(o.crawlDelay, 'مهلة الزحف'));
      if (delay < 0 || delay > 86400) err('مهلة الزحف (Crawl-delay) لازم تكون من 0 لـ86,400 ثانية.');
    }
    var lines = ['User-agent: ' + agent];
    allow.forEach(function (p) { lines.push('Allow: ' + p); });
    if (disallow.length) disallow.forEach(function (p) { lines.push('Disallow: ' + p); });
    else if (!allow.length) lines.push('Disallow:');
    if (delay != null) lines.push('Crawl-delay: ' + delay);
    if (sitemap) lines.push('', 'Sitemap: ' + sitemap);
    return lines.join('\n') + '\n';
  }

  function sitemapGenerate(text, opts) {
    var o = opts || {};
    var lines = devCap(text, 'قائمة الروابط', 500000).split('\n')
      .map(function (l) { return l.trim(); }).filter(function (l) { return l; });
    if (!lines.length) err('الصق روابط الموقع، كل رابط في سطر.');
    if (lines.length > 5000) err('الروابط كتير زيادة — الحد الأقصى 5,000 رابط للأداة دي.');
    var lastmod = String(o.lastmod || '').trim();
    if (lastmod) {
      var dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(lastmod);
      var parsed = dm ? new Date(Date.UTC(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]))) : null;
      if (!parsed || parsed.getUTCFullYear() !== Number(dm[1]) ||
          parsed.getUTCMonth() !== Number(dm[2]) - 1 || parsed.getUTCDate() !== Number(dm[3])) {
        err('تاريخ آخر تعديل لازم يكون تاريخ صحيح بصيغة YYYY-MM-DD — مثال: 2026-12-19');
      }
    }
    var freq = String(o.changefreq || '').trim();
    if (freq && ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'].indexOf(freq) < 0) {
      err('اختار تكرار التغيير من: always أو hourly أو daily أو weekly أو monthly أو yearly أو never.');
    }
    var priority = null;
    if (o.priority != null && String(o.priority).trim() !== '') {
      priority = num(o.priority, 'الأولوية');
      if (priority < 0 || priority > 1) err('الأولوية (Priority) لازم تكون من 0.0 لـ1.0.');
      priority = Math.round(priority * 10) / 10;
    }
    var seen = {}, urls = [], duplicatesRemoved = 0;
    lines.forEach(function (line, idx) {
      if (!/^https?:\/\/[^\s"'<>]+$/i.test(line)) {
        err('السطر ' + (idx + 1) + ' مش رابط كامل صالح: «' + line + '» — لازم يبدأ بـhttps://');
      }
      try { new URL(line); } catch (e) {
        err('السطر ' + (idx + 1) + ' مش رابط صالح: «' + line + '»');
      }
      if (seen[line]) { duplicatesRemoved++; return; }
      seen[line] = 1;
      urls.push(line);
    });
    function xmlEsc(s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    }
    var out = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
    urls.forEach(function (u) {
      out.push('  <url>', '    <loc>' + xmlEsc(u) + '</loc>');
      if (lastmod) out.push('    <lastmod>' + lastmod + '</lastmod>');
      if (freq) out.push('    <changefreq>' + freq + '</changefreq>');
      if (priority != null) out.push('    <priority>' + priority.toFixed(1) + '</priority>');
      out.push('  </url>');
    });
    out.push('</urlset>');
    return { xml: out.join('\n') + '\n', count: urls.length, duplicatesRemoved: duplicatesRemoved };
  }

  /* ---- developer (batch 300) ---- */
  function dev300Count(v, what, min, max) {
    var n = Math.floor(num(v, what));
    if (n < min || n > max) err(what + ' لازم يكون من ' + fmt(min, 0) + ' لـ' + fmt(max, 0) + '.');
    return n;
  }
  function dev300Lines(raw, maxLines, what) {
    var lines = String(raw || '').split('\n')
      .map(function (l) { return l.trim(); }).filter(function (l) { return l; });
    if (lines.length > maxLines) err(what + ' كتير زيادة — الحد الأقصى ' + fmt(maxLines, 0) + ' سطر.');
    return lines;
  }
  function dev300SeedRandom(seedText) {
    var s = String(seedText == null ? '' : seedText).trim();
    var h = 2166136261;
    if (s) {
      for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    } else {
      h = secureRandomInt(4294967295) + 1;
    }
    var state = h >>> 0;
    return function () {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---- mock API JSON from a user field template ---- */
  var MOCK_NAMES = ['أحمد سامي', 'سارة محمود', 'محمد علي', 'فاطمة الزهراء', 'عمر خالد',
    'مريم حسن', 'يوسف إبراهيم', 'نور الدين', 'هبة الله', 'كريم عادل', 'دينا وليد', 'طارق منصور'];
  var MOCK_CITIES = ['القاهرة', 'الجيزة', 'الإسكندرية', 'الزقازيق', 'المنصورة', 'طنطا', 'أسيوط', 'بورسعيد'];
  var MOCK_COMPANIES = ['شركة النور', 'مجموعة الأفق', 'استوديو مدار', 'تقنيات الوادي', 'متجر ليمون', 'وكالة البوصلة'];
  var MOCK_WORDS = ['تطوير', 'تصميم', 'بيانات', 'واجهة', 'خادم', 'تجربة', 'منتج', 'فريق', 'مشروع', 'خدمة'];
  function mockApiJsonGenerate(template, count, seed) {
    var lines = dev300Lines(capText(template, 'قالب الحقول', 20000), 50, 'حقول القالب');
    if (!lines.length) err('اكتب حقل واحد على الأقل بصيغة الاسم:النوع — مثال: id:id');
    var n = dev300Count(count == null || count === '' ? 5 : count, 'عدد السجلات', 1, 500);
    var fields = [], seen = {};
    var TYPES = ['id', 'uuid', 'name', 'email', 'phone', 'city', 'company', 'int', 'float',
      'price', 'bool', 'date', 'word', 'sentence', 'url', 'enum'];
    lines.forEach(function (line, idx) {
      var parts = line.split(':');
      var name = (parts[0] || '').trim();
      var type = (parts[1] || '').trim().toLowerCase();
      var arg = parts.slice(2).join(':').trim();
      if (!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name)) {
        err('اسم الحقل في السطر ' + (idx + 1) + ' غير صالح: «' + name + '» — حروف وأرقام و_ بس، وميبدأش برقم.');
      }
      if (seen[name]) err('الحقل «' + name + '» متكرر في القالب — كل حقل مرة واحدة بس.');
      seen[name] = 1;
      if (TYPES.indexOf(type) < 0) {
        err('نوع الحقل «' + name + '» غير معروف: «' + (type || '(فاضي)') + '» — الأنواع المتاحة: ' + TYPES.join('، ') + '.');
      }
      var field = { name: name, type: type };
      if (type === 'int' || type === 'float' || type === 'price') {
        var m = /^(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)$/.exec(arg || (type === 'price' ? '10-1000' : '1-100'));
        if (!m) err('مدى الحقل «' + name + '» لازم يكون بصيغة min-max — مثال: age:int:18-60');
        field.min = Number(m[1]); field.max = Number(m[2]);
        if (field.min > field.max) err('مدى الحقل «' + name + '» مقلوب — الحد الأدنى أكبر من الأقصى.');
      }
      if (type === 'enum') {
        field.values = arg.split('|').map(function (x) { return x.trim(); }).filter(Boolean);
        if (field.values.length < 2) err('حقل enum «' + name + '» محتاج قيمتين على الأقل مفصولين بـ| — مثال: role:enum:admin|user|guest');
      }
      fields.push(field);
    });
    var rnd = dev300SeedRandom(seed);
    function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
    function hex(len) {
      var out = '';
      for (var i = 0; i < len; i++) out += '0123456789abcdef'[Math.floor(rnd() * 16)];
      return out;
    }
    var records = [];
    for (var r = 0; r < n; r++) {
      var rec = {};
      fields.forEach(function (f) {
        switch (f.type) {
          case 'id': rec[f.name] = r + 1; break;
          case 'uuid':
            rec[f.name] = hex(8) + '-' + hex(4) + '-4' + hex(3) + '-' +
              '89ab'[Math.floor(rnd() * 4)] + hex(3) + '-' + hex(12);
            break;
          case 'name': rec[f.name] = pick(MOCK_NAMES); break;
          case 'email': rec[f.name] = 'user' + (r + 1) + '.' + Math.floor(rnd() * 900 + 100) + '@example.com'; break;
          case 'phone': rec[f.name] = '01' + pick(['0', '1', '2', '5']) + String(Math.floor(rnd() * 90000000 + 10000000)); break;
          case 'city': rec[f.name] = pick(MOCK_CITIES); break;
          case 'company': rec[f.name] = pick(MOCK_COMPANIES); break;
          case 'int': rec[f.name] = Math.floor(rnd() * (f.max - f.min + 1)) + f.min; break;
          case 'float': case 'price':
            rec[f.name] = Math.round((f.min + rnd() * (f.max - f.min)) * 100) / 100; break;
          case 'bool': rec[f.name] = rnd() < 0.5; break;
          case 'date': {
            var d = new Date(Date.UTC(2026, 0, 1) - Math.floor(rnd() * 365) * 86400000);
            rec[f.name] = d.toISOString().slice(0, 10);
            break;
          }
          case 'word': rec[f.name] = pick(MOCK_WORDS); break;
          case 'sentence':
            rec[f.name] = pick(MOCK_WORDS) + ' ' + pick(MOCK_WORDS) + ' ' + pick(MOCK_WORDS) + '.';
            break;
          case 'url': rec[f.name] = 'https://example.com/items/' + (r + 1); break;
          case 'enum': rec[f.name] = pick(f.values); break;
        }
      });
      records.push(rec);
    }
    return { records: records, json: JSON.stringify(records, null, 2), count: n,
      fields: fields.map(function (f) { return f.name; }),
      seeded: String(seed == null ? '' : seed).trim() !== '' };
  }

  /* ---- regex explainer (simplified, declared) ---- */
  function regexExplain(pattern, flags) {
    var p = capText(pattern, 'النمط (Pattern)', 500).trim();
    var cleanFlags = String(flags || '').replace(/[^gimsuy]/g, '');
    cleanFlags = Array.from(new Set(cleanFlags.split(''))).join('');
    try { new RegExp(p, cleanFlags); }
    catch (e) { err('النمط غير صالح — راجع الأقواس والرموز الخاصة.'); }
    var ESCAPES = {
      d: 'أي رقم (0-9)', D: 'أي حرف مش رقم', w: 'حرف كلمة: حرف أو رقم أو _',
      W: 'أي حرف مش من حروف الكلمات', s: 'مسافة بيضاء (مسافة أو Tab أو سطر جديد)',
      S: 'أي حرف مش مسافة بيضاء', b: 'حدّ كلمة (بداية أو نهاية كلمة)',
      B: 'مش حدّ كلمة', n: 'سطر جديد', t: 'Tab', r: 'رجوع لأول السطر',
      '0': 'الحرف الفارغ NUL'
    };
    var parts = [], i = 0, groupNo = 0;
    function add(token, meaning) { parts.push({ token: token, meaning: meaning }); }
    while (i < p.length) {
      var ch = p[i];
      if (ch === '\\') {
        var nxt = p[i + 1];
        if (nxt == null) err('النمط بينتهي بـ\\ من غير حرف بعدها.');
        if ((nxt === 'p' || nxt === 'P') && p[i + 2] === '{') {
          var closeP = p.indexOf('}', i + 3);
          if (closeP < 0) err('خاصية Unicode ناقصها قوس إغلاق }.');
          add(p.slice(i, closeP + 1), (nxt === 'p' ? 'حرف من خاصية Unicode: ' : 'حرف مش من خاصية Unicode: ') + p.slice(i + 3, closeP));
          i = closeP + 1;
        } else if (/[1-9]/.test(nxt)) {
          add('\\' + nxt, 'نفس النص اللي التقطته المجموعة رقم ' + nxt + ' قبل كده');
          i += 2;
        } else if (nxt === 'k' && p[i + 2] === '<') {
          var closeK = p.indexOf('>', i + 3);
          if (closeK < 0) err('مرجع المجموعة المسماة ناقصه >.');
          add(p.slice(i, closeK + 1), 'نفس النص اللي التقطته المجموعة «' + p.slice(i + 3, closeK) + '»');
          i = closeK + 1;
        } else {
          add('\\' + nxt, ESCAPES[nxt] || ('الحرف «' + nxt + '» حرفيًا (الهروب بيلغي معناه الخاص)'));
          i += 2;
        }
      } else if (ch === '[') {
        var j = i + 1, negated = false;
        if (p[j] === '^') { negated = true; j++; }
        if (p[j] === ']') j++;
        while (j < p.length && p[j] !== ']') { if (p[j] === '\\') j++; j++; }
        if (j >= p.length) err('مجموعة الحروف [ ناقصها قوس إغلاق ].');
        var body = p.slice(i + (negated ? 2 : 1), j);
        var ranges = body.match(/.-./g);
        add(p.slice(i, j + 1), (negated ? 'أي حرف واحد مش من: ' : 'حرف واحد من: ') + body +
          (ranges ? ' (وفيها مدى زي ' + ranges.join('، ') + ')' : ''));
        i = j + 1;
      } else if (ch === '(') {
        if (p.slice(i, i + 3) === '(?:') { add('(?:', 'مجموعة تجميع من غير التقاط'); i += 3; }
        else if (p.slice(i, i + 3) === '(?=') { add('(?=', 'لازم اللي جاي يطابق اللي جوه، من غير ما يستهلكه (Lookahead)'); i += 3; }
        else if (p.slice(i, i + 3) === '(?!') { add('(?!', 'لازم اللي جاي ما يطابقش اللي جوه (Negative Lookahead)'); i += 3; }
        else if (p.slice(i, i + 4) === '(?<=') { add('(?<=', 'لازم اللي قبل يطابق اللي جوه، من غير ما يستهلكه (Lookbehind)'); i += 4; }
        else if (p.slice(i, i + 4) === '(?<!') { add('(?<!', 'لازم اللي قبل ما يطابقش اللي جوه (Negative Lookbehind)'); i += 4; }
        else if (p.slice(i, i + 3) === '(?<') {
          var closeG = p.indexOf('>', i + 3);
          if (closeG < 0) err('المجموعة المسماة ناقصها >.');
          groupNo++;
          add(p.slice(i, closeG + 1), 'بداية مجموعة التقاط مسماة «' + p.slice(i + 3, closeG) + '» (رقم ' + groupNo + ')');
          i = closeG + 1;
        } else { groupNo++; add('(', 'بداية مجموعة التقاط رقم ' + groupNo); i++; }
      } else if (ch === ')') { add(')', 'نهاية المجموعة'); i++; }
      else if (ch === '|') { add('|', 'أو — بديل تاني للمطابقة'); i++; }
      else if (ch === '^') { add('^', 'بداية النص' + (cleanFlags.indexOf('m') >= 0 ? ' أو بداية أي سطر (بسبب Flag m)' : '')); i++; }
      else if (ch === '$') { add('$', 'نهاية النص' + (cleanFlags.indexOf('m') >= 0 ? ' أو نهاية أي سطر (بسبب Flag m)' : '')); i++; }
      else if (ch === '.') { add('.', 'أي حرف واحد' + (cleanFlags.indexOf('s') >= 0 ? ' بما فيه السطر الجديد (بسبب Flag s)' : ' ما عدا السطر الجديد')); i++; }
      else if (ch === '*' || ch === '+' || ch === '?') {
        var lazy = p[i + 1] === '?';
        var meaning = ch === '*' ? 'اللي قبله يتكرر صفر مرة أو أكتر'
          : ch === '+' ? 'اللي قبله يتكرر مرة واحدة على الأقل'
          : 'اللي قبله اختياري: صفر أو مرة واحدة';
        add(ch + (lazy ? '?' : ''), meaning + (lazy ? ' — وبأقل قدر ممكن (Lazy)' : ''));
        i += lazy ? 2 : 1;
      } else if (ch === '{') {
        var mQ = /^\{(\d+)(,(\d*))?\}(\?)?/.exec(p.slice(i));
        if (mQ) {
          var qMeaning = mQ[2] == null ? 'اللي قبله يتكرر ' + mQ[1] + ' مرة بالظبط'
            : mQ[3] === '' ? 'اللي قبله يتكرر ' + mQ[1] + ' مرة على الأقل'
            : 'اللي قبله يتكرر من ' + mQ[1] + ' لـ' + mQ[3] + ' مرة';
          add(mQ[0], qMeaning + (mQ[4] ? ' — وبأقل قدر ممكن (Lazy)' : ''));
          i += mQ[0].length;
        } else { add('{', 'الحرف «{» حرفيًا (مش صيغة تكرار صالحة هنا)'); i++; }
      } else {
        var lit = '';
        while (i < p.length && '\\[]()|^$.*+?{}'.indexOf(p[i]) < 0) { lit += p[i]; i++; }
        if (!lit) { lit = p[i]; i++; }
        add(lit, 'النص «' + lit + '» حرفيًا');
      }
    }
    var FLAG_MEANINGS = { g: 'g: كل المطابقات مش أول واحدة بس', i: 'i: تجاهل حالة الحروف',
      m: 'm: ^ و$ لبداية ونهاية كل سطر', s: 's: النقطة تشمل السطر الجديد',
      u: 'u: وضع Unicode', y: 'y: المطابقة من الموضع الحالي بالظبط (Sticky)' };
    return { pattern: p, flags: cleanFlags, parts: parts, groups: groupNo,
      flagMeanings: cleanFlags.split('').map(function (f) { return FLAG_MEANINGS[f]; }) };
  }

  /* ---- HTML to JSX (simplified, declared) ---- */
  function htmlToJsx(text) {
    var s = capText(text, 'كود HTML', 200000);
    if (s.indexOf('<') < 0) err('ملقيتش وسوم HTML — الصق كود فيه وسوم زي <div class="box">…</div>');
    if (/<[^>]*$/.test(s.trim())) err('فيه وسم مفتوح ومش مقفول بـ> في آخر الكود.');
    var warnings = [];
    var out = s.replace(/<!--([\s\S]*?)-->/g, function (m, body) {
      return '{/*' + body.replace(/\*\//g, '* /') + '*/}';
    });
    if (/<script[\s>]/i.test(out)) warnings.push('فيه وسم <script> — في React السكربتات بتتحط بره JSX عادة، راجعه يدويًا.');
    var ATTR_MAP = { 'class': 'className', 'for': 'htmlFor', 'tabindex': 'tabIndex',
      'readonly': 'readOnly', 'maxlength': 'maxLength', 'minlength': 'minLength',
      'colspan': 'colSpan', 'rowspan': 'rowSpan', 'cellpadding': 'cellPadding',
      'cellspacing': 'cellSpacing', 'frameborder': 'frameBorder',
      'allowfullscreen': 'allowFullScreen', 'autocomplete': 'autoComplete',
      'autofocus': 'autoFocus', 'enctype': 'encType', 'formaction': 'formAction',
      'srcset': 'srcSet', 'crossorigin': 'crossOrigin', 'datetime': 'dateTime',
      'accesskey': 'accessKey', 'contenteditable': 'contentEditable',
      'spellcheck': 'spellCheck', 'inputmode': 'inputMode', 'playsinline': 'playsInline',
      'novalidate': 'noValidate', 'usemap': 'useMap', 'hreflang': 'hrefLang',
      'charset': 'charSet', 'http-equiv': 'httpEquiv', 'accept-charset': 'acceptCharset' };
    var EVENT_MAP = { onclick: 'onClick', onchange: 'onChange', onsubmit: 'onSubmit',
      oninput: 'onInput', onkeydown: 'onKeyDown', onkeyup: 'onKeyUp', onmouseover: 'onMouseOver',
      onmouseout: 'onMouseOut', onfocus: 'onFocus', onblur: 'onBlur', onload: 'onLoad' };
    function styleToObject(css) {
      var decls = [];
      css.split(';').forEach(function (part) {
        var idx = part.indexOf(':');
        if (idx < 0) { if (part.trim()) warnings.push('جزء style مش مفهوم واتساب بره التحويل: «' + part.trim() + '»'); return; }
        var prop = part.slice(0, idx).trim();
        var val = part.slice(idx + 1).trim();
        if (!prop || !val) return;
        var camel = prop.indexOf('--') === 0 ? prop
          : prop.replace(/^-ms-/, 'ms-').replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); });
        var rendered;
        if (/^-?\d+(\.\d+)?$/.test(val)) rendered = val;
        else if (/^-?\d+(\.\d+)?px$/.test(val) && prop.indexOf('--') !== 0) rendered = val.slice(0, -2);
        else rendered = "'" + val.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
        decls.push((prop.indexOf('--') === 0 ? "'" + prop + "'" : camel) + ': ' + rendered);
      });
      return '{{ ' + decls.join(', ') + ' }}';
    }
    var VOID = { img: 1, br: 1, hr: 1, input: 1, meta: 1, link: 1, area: 1, base: 1,
      col: 1, embed: 1, source: 1, track: 1, wbr: 1 };
    out = out.replace(/<\/?[a-zA-Z][^>]*>/g, function (tag) {
      var nameM = /^<\/?([a-zA-Z][\w-]*)/.exec(tag);
      var tagName = nameM ? nameM[1].toLowerCase() : '';
      var isClose = tag.charAt(1) === '/';
      var converted = tag;
      if (!isClose) {
        converted = converted.replace(/\sstyle\s*=\s*"([^"]*)"/gi, function (m, css) {
          return ' style=' + styleToObject(css);
        }).replace(/\sstyle\s*=\s*'([^']*)'/gi, function (m, css) {
          return ' style=' + styleToObject(css);
        });
        Object.keys(ATTR_MAP).forEach(function (attr) {
          var re = new RegExp('(\\s)' + attr.replace(/-/g, '\\-') + '(\\s*=|\\s|/?>)', 'gi');
          converted = converted.replace(re, function (m, pre, post) { return pre + ATTR_MAP[attr] + post; });
        });
        Object.keys(EVENT_MAP).forEach(function (attr) {
          var re = new RegExp('(\\s)' + attr + '(\\s*=)', 'gi');
          if (re.test(converted)) {
            warnings.push('معالج حدث ' + attr + ' اتحوّل اسمه لـ' + EVENT_MAP[attr] +
              ' بس قيمته النصية لازم تبقى دالة JavaScript يدويًا.');
            converted = converted.replace(re, '$1' + EVENT_MAP[attr] + '$2');
          }
        });
        if (VOID[tagName] && !/\/>$/.test(converted)) {
          converted = converted.replace(/\s*>$/, ' />');
        }
      }
      return converted;
    });
    return { jsx: out, warnings: warnings };
  }

  /* ---- CSS to Tailwind (approximate, declared) ---- */
  function cssToTailwindApprox(text) {
    var s = capText(text, 'كود CSS', 100000).replace(/\/\*[\s\S]*?\*\//g, '');
    var body = s;
    if (s.indexOf('{') >= 0) {
      var blocks = [], reBlock = /\{([^{}]*)\}/g, bm;
      while ((bm = reBlock.exec(s)) !== null) blocks.push(bm[1]);
      if (!blocks.length) err('ملقيتش خصائص جوه أقواس { } — الصق خصائص CSS أو قاعدة كاملة.');
      body = blocks.join(';');
    }
    function spacing(prefix, value) {
      var v = value.trim().toLowerCase();
      if (v === '0' || v === '0px') return prefix + '-0';
      if (v === 'auto') return prefix + '-auto';
      var m = /^(-?\d+(?:\.\d+)?)(px|rem|em)$/.exec(v);
      if (m) {
        var px = m[2] === 'px' ? Number(m[1]) : Number(m[1]) * 16;
        if (px >= 0 && px % 4 === 0 && px / 4 <= 96) return prefix + '-' + (px / 4);
        return prefix + '-[' + v + ']';
      }
      if (/^-?\d+(\.\d+)?%$/.test(v)) return prefix + '-[' + v + ']';
      return null;
    }
    function sizeClass(prefix, value) {
      var v = value.trim().toLowerCase();
      if (v === '100%') return prefix + '-full';
      if (v === 'auto') return prefix + '-auto';
      if (v === '100vw') return prefix + '-screen';
      if (v === '100vh') return prefix + '-screen';
      if (v === '50%') return prefix + '-1/2';
      if (v === '33.333%' || v === '33.33%') return prefix + '-1/3';
      if (v === '25%') return prefix + '-1/4';
      return spacing(prefix, v);
    }
    function colorClass(prefix, value) {
      var v = value.trim().toLowerCase();
      var named = { white: 'white', black: 'black', transparent: 'transparent', currentcolor: 'current' };
      if (named[v]) return prefix + '-' + named[v];
      if (/^#[0-9a-f]{3,8}$/.test(v)) return prefix + '-[' + v + ']';
      if (/^(rgb|rgba|hsl|hsla)\([\d\s.,%\/]+\)$/.test(v)) {
        return prefix + '-[' + v.replace(/\s+/g, '') + ']';
      }
      return null;
    }
    var KEYWORD_MAP = {
      'display': { flex: 'flex', block: 'block', 'inline-block': 'inline-block', inline: 'inline',
        grid: 'grid', none: 'hidden', 'inline-flex': 'inline-flex', 'inline-grid': 'inline-grid' },
      'position': { relative: 'relative', absolute: 'absolute', fixed: 'fixed', sticky: 'sticky', static: 'static' },
      'flex-direction': { row: 'flex-row', column: 'flex-col', 'row-reverse': 'flex-row-reverse', 'column-reverse': 'flex-col-reverse' },
      'flex-wrap': { wrap: 'flex-wrap', nowrap: 'flex-nowrap', 'wrap-reverse': 'flex-wrap-reverse' },
      'justify-content': { center: 'justify-center', 'flex-start': 'justify-start', 'flex-end': 'justify-end',
        'space-between': 'justify-between', 'space-around': 'justify-around', 'space-evenly': 'justify-evenly', start: 'justify-start', end: 'justify-end' },
      'align-items': { center: 'items-center', 'flex-start': 'items-start', 'flex-end': 'items-end',
        stretch: 'items-stretch', baseline: 'items-baseline', start: 'items-start', end: 'items-end' },
      'text-align': { center: 'text-center', left: 'text-left', right: 'text-right', justify: 'text-justify', start: 'text-start', end: 'text-end' },
      'font-style': { italic: 'italic', normal: 'not-italic' },
      'text-transform': { uppercase: 'uppercase', lowercase: 'lowercase', capitalize: 'capitalize', none: 'normal-case' },
      'overflow': { hidden: 'overflow-hidden', auto: 'overflow-auto', scroll: 'overflow-scroll', visible: 'overflow-visible' },
      'overflow-x': { hidden: 'overflow-x-hidden', auto: 'overflow-x-auto', scroll: 'overflow-x-scroll' },
      'overflow-y': { hidden: 'overflow-y-hidden', auto: 'overflow-y-auto', scroll: 'overflow-y-scroll' },
      'object-fit': { cover: 'object-cover', contain: 'object-contain', fill: 'object-fill', none: 'object-none' },
      'cursor': { pointer: 'cursor-pointer', default: 'cursor-default', 'not-allowed': 'cursor-not-allowed', text: 'cursor-text', move: 'cursor-move' },
      'visibility': { hidden: 'invisible', visible: 'visible' },
      'white-space': { nowrap: 'whitespace-nowrap', normal: 'whitespace-normal', pre: 'whitespace-pre', 'pre-wrap': 'whitespace-pre-wrap' },
      'list-style': { none: 'list-none', disc: 'list-disc', decimal: 'list-decimal' },
      'list-style-type': { none: 'list-none', disc: 'list-disc', decimal: 'list-decimal' },
      'box-sizing': { 'border-box': 'box-border', 'content-box': 'box-content' },
      'pointer-events': { none: 'pointer-events-none', auto: 'pointer-events-auto' },
      'user-select': { none: 'select-none', text: 'select-text', all: 'select-all', auto: 'select-auto' },
      'background-size': { cover: 'bg-cover', contain: 'bg-contain', auto: 'bg-auto' },
      'background-position': { center: 'bg-center', top: 'bg-top', bottom: 'bg-bottom', left: 'bg-left', right: 'bg-right' },
      'background-repeat': { 'no-repeat': 'bg-no-repeat', repeat: 'bg-repeat' },
      'vertical-align': { middle: 'align-middle', top: 'align-top', bottom: 'align-bottom', baseline: 'align-baseline' },
      'float': { left: 'float-left', right: 'float-right', none: 'float-none' },
      'clear': { both: 'clear-both', left: 'clear-left', right: 'clear-right', none: 'clear-none' },
      'word-break': { 'break-all': 'break-all', 'break-word': 'break-words', normal: 'break-normal' }
    };
    var FONT_SIZES = { '12px': 'text-xs', '14px': 'text-sm', '16px': 'text-base', '18px': 'text-lg',
      '20px': 'text-xl', '24px': 'text-2xl', '30px': 'text-3xl', '36px': 'text-4xl',
      '48px': 'text-5xl', '60px': 'text-6xl' };
    var FONT_WEIGHTS = { '100': 'font-thin', '200': 'font-extralight', '300': 'font-light',
      '400': 'font-normal', '500': 'font-medium', '600': 'font-semibold', '700': 'font-bold',
      '800': 'font-extrabold', '900': 'font-black', normal: 'font-normal', bold: 'font-bold' };
    var RADII = { '0': 'rounded-none', '0px': 'rounded-none', '2px': 'rounded-sm', '4px': 'rounded',
      '6px': 'rounded-md', '8px': 'rounded-lg', '12px': 'rounded-xl', '16px': 'rounded-2xl',
      '24px': 'rounded-3xl', '9999px': 'rounded-full', '50%': 'rounded-full' };
    var classes = [], unconverted = [], seenDecl = 0;
    function push(cls, important) {
      if (!cls) return false;
      var c = important ? '!' + cls : cls;
      if (classes.indexOf(c) < 0) classes.push(c);
      return true;
    }
    body.split(';').forEach(function (part) {
      var decl = part.trim();
      if (!decl) return;
      var idx = decl.indexOf(':');
      if (idx < 0) { unconverted.push({ property: decl, value: '', reason: 'مش صيغة خاصية: قيمة' }); return; }
      seenDecl++;
      var prop = decl.slice(0, idx).trim().toLowerCase();
      var value = decl.slice(idx + 1).trim();
      var important = /!important\s*$/i.test(value);
      value = value.replace(/!important\s*$/i, '').trim();
      var vLow = value.toLowerCase();
      var ok = false;
      if (KEYWORD_MAP[prop] && KEYWORD_MAP[prop][vLow]) ok = push(KEYWORD_MAP[prop][vLow], important);
      else if (prop === 'padding' || prop === 'margin') {
        var base = prop === 'padding' ? 'p' : 'm';
        var vals = value.split(/\s+/);
        if (vals.length >= 1 && vals.length <= 4) {
          var top = vals[0], right = vals.length > 1 ? vals[1] : vals[0];
          var bottom = vals.length > 2 ? vals[2] : vals[0];
          var left = vals.length > 3 ? vals[3] : right;
          if (top === right && right === bottom && bottom === left) ok = push(spacing(base, top), important);
          else if (top === bottom && right === left) {
            ok = push(spacing(base + 'y', top), important) && push(spacing(base + 'x', right), important);
          } else {
            ok = push(spacing(base + 't', top), important) && push(spacing(base + 'r', right), important) &&
              push(spacing(base + 'b', bottom), important) && push(spacing(base + 'l', left), important);
          }
        }
      } else if (/^(padding|margin)-(top|right|bottom|left)$/.test(prop)) {
        var pm = /^(padding|margin)-(top|right|bottom|left)$/.exec(prop);
        ok = push(spacing((pm[1] === 'padding' ? 'p' : 'm') + pm[2][0], value), important);
      } else if (prop === 'gap' || prop === 'row-gap' || prop === 'column-gap') {
        ok = push(spacing(prop === 'gap' ? 'gap' : prop === 'row-gap' ? 'gap-y' : 'gap-x', value), important);
      } else if (prop === 'width' || prop === 'height' || prop === 'min-width' || prop === 'max-width' ||
                 prop === 'min-height' || prop === 'max-height') {
        var sizePrefix = { width: 'w', height: 'h', 'min-width': 'min-w', 'max-width': 'max-w',
          'min-height': 'min-h', 'max-height': 'max-h' }[prop];
        ok = push(sizeClass(sizePrefix, value), important);
      } else if (prop === 'top' || prop === 'right' || prop === 'bottom' || prop === 'left') {
        ok = push(spacing(prop, value), important);
      } else if (prop === 'font-size') {
        ok = push(FONT_SIZES[vLow] || (/^\d+(\.\d+)?(px|rem|em)$/.test(vLow) ? 'text-[' + vLow + ']' : null), important);
      } else if (prop === 'font-weight') ok = push(FONT_WEIGHTS[vLow], important);
      else if (prop === 'color') ok = push(colorClass('text', value), important);
      else if (prop === 'background-color') ok = push(colorClass('bg', value), important);
      else if (prop === 'border-color') ok = push(colorClass('border', value), important);
      else if (prop === 'border-radius') {
        ok = push(RADII[vLow] || (/^\d+(\.\d+)?(px|rem|%)$/.test(vLow) ? 'rounded-[' + vLow + ']' : null), important);
      } else if (prop === 'border' || prop === 'border-width') {
        if (vLow === 'none' || vLow === '0' || vLow === '0px') ok = push('border-0', important);
        else {
          var bw = /^(\d+(?:\.\d+)?)px\b/.exec(vLow);
          if (bw) {
            ok = push(Number(bw[1]) === 1 ? 'border' : 'border-' + bw[1], important);
            var bc = /(#[0-9a-f]{3,8})\b/.exec(vLow);
            if (bc) push('border-[' + bc[1] + ']', important);
            if (/\bdashed\b/.test(vLow)) push('border-dashed', important);
            if (/\bdotted\b/.test(vLow)) push('border-dotted', important);
          }
        }
      } else if (prop === 'opacity') {
        var op = Number(vLow);
        if (isFinite(op) && op >= 0 && op <= 1) ok = push('opacity-' + Math.round(op * 100), important);
      } else if (prop === 'z-index') {
        if (/^-?\d+$/.test(vLow)) ok = push(Number(vLow) < 0 ? '-z-' + Math.abs(Number(vLow)) : 'z-' + vLow, important);
      } else if (prop === 'line-height') {
        var lh = { '1': 'leading-none', '1.25': 'leading-tight', '1.375': 'leading-snug',
          '1.5': 'leading-normal', '1.625': 'leading-relaxed', '2': 'leading-loose' };
        ok = push(lh[vLow] || (/^\d+(\.\d+)?(px|rem)$/.test(vLow) ? 'leading-[' + vLow + ']' : null), important);
      } else if (prop === 'letter-spacing') {
        ok = push(/^-?\d+(\.\d+)?(px|em|rem)$/.test(vLow) ? 'tracking-[' + vLow + ']' : null, important);
      } else if (prop === 'text-decoration' || prop === 'text-decoration-line') {
        if (vLow === 'none') ok = push('no-underline', important);
        else if (vLow.indexOf('underline') >= 0) ok = push('underline', important);
        else if (vLow.indexOf('line-through') >= 0) ok = push('line-through', important);
      } else if (prop === 'flex') {
        if (vLow === '1' || vLow === '1 1 0%') ok = push('flex-1', important);
        else if (vLow === 'none') ok = push('flex-none', important);
        else if (vLow === 'auto') ok = push('flex-auto', important);
      } else if (prop === 'flex-grow' || prop === 'flex-shrink') {
        if (vLow === '1') ok = push(prop === 'flex-grow' ? 'grow' : 'shrink', important);
        else if (vLow === '0') ok = push(prop === 'flex-grow' ? 'grow-0' : 'shrink-0', important);
      } else if (prop === 'order') {
        if (/^-?\d+$/.test(vLow)) ok = push('order-' + vLow, important);
      } else if (prop === 'grid-template-columns') {
        var cols = /^repeat\((\d+)\s*,/.exec(vLow);
        if (cols && Number(cols[1]) >= 1 && Number(cols[1]) <= 12) ok = push('grid-cols-' + cols[1], important);
      }
      if (!ok) unconverted.push({ property: prop, value: value, reason: 'مش في خريطة التحويل التقريبية' });
    });
    if (!seenDecl && !unconverted.length) err('ملقيتش خصائص CSS — الصق خصائص زي display:flex; padding:16px');
    return { classes: classes, className: classes.join(' '), unconverted: unconverted,
      converted: seenDecl - unconverted.filter(function (u) { return u.value !== ''; }).length };
  }

  /* ---- docker-compose generator ---- */
  function dockerComposeGenerate(opts) {
    var o = opts || {};
    var service = String(o.service || '').trim();
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(service)) {
      err('اسم الخدمة لازم يكون حروف وأرقام و- أو _ أو نقطة، من غير مسافات — مثال: web');
    }
    var image = String(o.image || '').trim();
    if (!image) err('اكتب اسم الصورة (Image) — مثال: nginx:alpine');
    if (/\s/.test(image) || /[;{}#]/.test(image)) err('اسم الصورة فيه رموز مش صالحة — مثال صحيح: postgres:16-alpine');
    function yamlQuote(v) {
      return '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
    }
    var ports = dev300Lines(o.ports, 20, 'المنافذ');
    ports.forEach(function (p) {
      var m = /^(\d{1,5})(?::(\d{1,5}))?(\/(tcp|udp))?$/.exec(p);
      if (!m || Number(m[1]) < 1 || Number(m[1]) > 65535 ||
          (m[2] && (Number(m[2]) < 1 || Number(m[2]) > 65535))) {
        err('منفذ غير صالح: «' + p + '» — الصيغة host:container زي 8080:80 وكل منفذ من 1 لـ65535.');
      }
    });
    var env = dev300Lines(o.environment, 50, 'متغيرات البيئة');
    env.forEach(function (line) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*=/.test(line)) {
        err('سطر بيئة غير صالح: «' + line + '» — الصيغة KEY=value واسم المتغير حروف وأرقام و_.');
      }
    });
    var volumes = dev300Lines(o.volumes, 20, 'الأحجام (Volumes)');
    volumes.forEach(function (v) {
      if (!/^[^\s:;{}]+:[^\s:;{}]+(:(ro|rw))?$/.test(v)) {
        err('حجم غير صالح: «' + v + '» — الصيغة source:target زي ./data:/app/data أو db-data:/var/lib/db');
      }
    });
    var restart = String(o.restart || '').trim();
    if (restart && ['no', 'always', 'unless-stopped', 'on-failure'].indexOf(restart) < 0) {
      err('سياسة إعادة التشغيل لازم تكون: no أو always أو unless-stopped أو on-failure.');
    }
    var depends = String(o.dependsOn || '').split(',')
      .map(function (x) { return x.trim(); }).filter(Boolean);
    depends.forEach(function (d) {
      if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(d)) err('اسم خدمة الاعتماد غير صالح: «' + d + '».');
    });
    var command = String(o.command || '').trim();
    if (command.length > 500 || /[\n\r]/.test(command)) err('الأمر (Command) لازم يكون سطر واحد لحد 500 حرف.');
    var lines = ['services:', '  ' + service + ':', '    image: ' + image];
    var containerName = String(o.containerName || '').trim();
    if (containerName) {
      if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(containerName)) err('اسم الحاوية غير صالح — حروف وأرقام و- و_ بس.');
      lines.push('    container_name: ' + containerName);
    }
    if (restart) lines.push('    restart: ' + (restart === 'no' ? yamlQuote('no') : restart));
    if (ports.length) {
      lines.push('    ports:');
      ports.forEach(function (p) { lines.push('      - ' + yamlQuote(p)); });
    }
    if (env.length) {
      lines.push('    environment:');
      env.forEach(function (line) {
        var idx = line.indexOf('=');
        var key = line.slice(0, idx), val = line.slice(idx + 1);
        lines.push('      ' + key + ': ' + (/^[A-Za-z0-9_.\/-]+$/.test(val) ? val : yamlQuote(val)));
      });
    }
    if (volumes.length) {
      lines.push('    volumes:');
      volumes.forEach(function (v) { lines.push('      - ' + v); });
    }
    if (depends.length) {
      lines.push('    depends_on:');
      depends.forEach(function (d) { lines.push('      - ' + d); });
    }
    if (command) lines.push('    command: ["sh", "-c", ' + yamlQuote(command) + ']');
    var namedVolumes = volumes.map(function (v) { return v.split(':')[0]; })
      .filter(function (src) { return src[0] !== '.' && src[0] !== '/' && src[0] !== '~'; });
    if (namedVolumes.length) {
      lines.push('', 'volumes:');
      Array.from(new Set(namedVolumes)).forEach(function (v) { lines.push('  ' + v + ':'); });
    }
    return lines.join('\n') + '\n';
  }

  /* ---- SQL CREATE TABLE to JSON Schema (simplified, declared) ---- */
  function sqlToJsonSchema(text) {
    var s = capText(text, 'جملة CREATE TABLE', 100000)
      .replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    var head = /create\s+table\s+(?:if\s+not\s+exists\s+)?("[^"]+"|`[^`]+`|\[[^\]]+\]|[\w.]+)\s*\(/i.exec(s);
    if (!head) err('ملقيتش CREATE TABLE — الصق جملة زي: CREATE TABLE users (id INT PRIMARY KEY, name VARCHAR(100) NOT NULL);');
    var table = head[1].replace(/^["`[]|["`\]]$/g, '');
    var start = head.index + head[0].length;
    var depth = 1, i = start, inStr = null;
    while (i < s.length && depth > 0) {
      var ch = s[i];
      if (inStr) { if (ch === inStr) { if (s[i + 1] === inStr) i++; else inStr = null; } }
      else if (ch === "'" || ch === '"') inStr = ch;
      else if (ch === '(') depth++;
      else if (ch === ')') depth--;
      i++;
    }
    if (depth !== 0) err('الأقواس مش متوازنة في جملة CREATE TABLE.');
    var body = s.slice(start, i - 1);
    var parts = [], cur = '', d = 0, q = null;
    for (var k = 0; k < body.length; k++) {
      var c = body[k];
      if (q) { cur += c; if (c === q) { if (body[k + 1] === q) { cur += body[++k]; } else q = null; } }
      else if (c === "'" || c === '"') { q = c; cur += c; }
      else if (c === '(') { d++; cur += c; }
      else if (c === ')') { d--; cur += c; }
      else if (c === ',' && d === 0) { parts.push(cur); cur = ''; }
      else cur += c;
    }
    if (cur.trim()) parts.push(cur);
    var TYPE_MAP = {
      int: 'integer', integer: 'integer', bigint: 'integer', smallint: 'integer',
      tinyint: 'integer', mediumint: 'integer', serial: 'integer', bigserial: 'integer',
      decimal: 'number', numeric: 'number', float: 'number', double: 'number',
      real: 'number', money: 'number',
      varchar: 'string', char: 'string', text: 'string', tinytext: 'string',
      mediumtext: 'string', longtext: 'string', nvarchar: 'string', nchar: 'string',
      boolean: 'boolean', bool: 'boolean',
      date: 'string:date', datetime: 'string:date-time', timestamp: 'string:date-time',
      timestamptz: 'string:date-time', time: 'string:time', uuid: 'string:uuid',
      json: 'object', jsonb: 'object', blob: 'string:byte', bytea: 'string:byte'
    };
    var properties = {}, required = [], warnings = [], pkCols = [];
    parts.forEach(function (part) {
      var def = part.trim();
      if (!def) return;
      var pkTable = /^primary\s+key\s*\(([^)]+)\)/i.exec(def);
      if (pkTable) {
        pkTable[1].split(',').forEach(function (col) {
          pkCols.push(col.trim().replace(/^["`[]|["`\]]$/g, ''));
        });
        return;
      }
      if (/^(foreign\s+key|unique\s*\(|check\s*\(|constraint\s|key\s|index\s)/i.test(def)) {
        warnings.push('قيد جدول اتجاهل في الـSchema المبسّط: «' + def.slice(0, 60) + '»');
        return;
      }
      var colM = /^("[^"]+"|`[^`]+`|\[[^\]]+\]|[A-Za-z_][\w]*)\s+([A-Za-z]+)(\s*\(\s*([^)]*)\))?([\s\S]*)$/.exec(def);
      if (!colM) err('مش قادر أفهم تعريف العمود: «' + def.slice(0, 80) + '» — الصيغة: الاسم النوع [NOT NULL] [DEFAULT …]');
      var colName = colM[1].replace(/^["`[]|["`\]]$/g, '');
      if (Object.prototype.hasOwnProperty.call(properties, colName)) err('العمود «' + colName + '» متكرر في الجدول.');
      var sqlType = colM[2].toLowerCase();
      var typeArg = (colM[4] || '').trim();
      var rest = colM[5] || '';
      var schema = {};
      if (sqlType === 'enum') {
        var vals = [];
        typeArg.replace(/'((?:[^']|'')*)'/g, function (m, v) { vals.push(v.replace(/''/g, "'")); return m; });
        if (!vals.length) err('عمود ENUM «' + colName + '» من غير قيم — الصيغة: status ENUM(\'a\',\'b\')');
        schema = { type: 'string', enum: vals };
      } else if (TYPE_MAP[sqlType]) {
        var mapped = TYPE_MAP[sqlType].split(':');
        schema.type = mapped[0];
        if (mapped[1]) schema.format = mapped[1];
        if ((sqlType === 'varchar' || sqlType === 'char' || sqlType === 'nvarchar' || sqlType === 'nchar') &&
            /^\d+$/.test(typeArg)) schema.maxLength = Number(typeArg);
        if (sqlType === 'json' || sqlType === 'jsonb') {
          warnings.push('عمود «' + colName + '» نوعه ' + sqlType.toUpperCase() +
            ' — اتحط object، بس فعليًا ممكن يحمل أي JSON.');
        }
      } else {
        warnings.push('نوع العمود «' + colName + '» (' + sqlType.toUpperCase() + ') مش معروف للأداة — اتساب من غير نوع.');
      }
      var notNull = /\bnot\s+null\b/i.test(rest);
      var isPk = /\bprimary\s+key\b/i.test(rest);
      if (/\bunique\b/i.test(rest)) warnings.push('عمود «' + colName + '» عليه UNIQUE — JSON Schema ما بيعبّرش عن فرادة عمود لوحده، فاتسجلت كتنبيه بس.');
      if (/\bauto_increment\b|\bautoincrement\b|\bgenerated\b/i.test(rest) || sqlType === 'serial' || sqlType === 'bigserial') {
        schema.readOnly = true;
      }
      var defM = /\bdefault\s+('(?:[^']|'')*'|-?\d+(?:\.\d+)?|true|false|null|current_timestamp|now\(\))/i.exec(rest);
      if (defM) {
        var dv = defM[1];
        if (dv[0] === "'") schema.default = dv.slice(1, -1).replace(/''/g, "'");
        else if (/^-?\d/.test(dv)) schema.default = Number(dv);
        else if (/^true$/i.test(dv)) schema.default = true;
        else if (/^false$/i.test(dv)) schema.default = false;
        else if (/^null$/i.test(dv)) schema.default = null;
        else warnings.push('القيمة الافتراضية لعمود «' + colName + '» (' + dv + ') بتتحسب في قاعدة البيانات — ما اتحطتش في الـSchema.');
      }
      if (!notNull && !isPk && schema.type) {
        schema.type = [schema.type, 'null'];
        if (schema.enum) schema.enum = schema.enum.concat([null]);
      }
      properties[colName] = schema;
      if (notNull || isPk) required.push(colName);
    });
    pkCols.forEach(function (col) {
      if (!Object.prototype.hasOwnProperty.call(properties, col)) {
        err('المفتاح الأساسي بيشاور لعمود مش موجود: «' + col + '».');
      }
      if (required.indexOf(col) < 0) required.push(col);
      var sch = properties[col];
      if (Array.isArray(sch.type)) sch.type = sch.type[0];
      if (sch.enum) sch.enum = sch.enum.filter(function (v) { return v !== null; });
    });
    if (!Object.keys(properties).length) err('ملقيتش أعمدة في الجدول — راجع تعريفات الأعمدة جوه الأقواس.');
    var schemaOut = { $schema: 'https://json-schema.org/draft/2020-12/schema',
      title: table, type: 'object', properties: properties };
    if (required.length) schemaOut.required = required;
    return { schema: schemaOut, table: table, warnings: warnings,
      columns: Object.keys(properties) };
  }

  /* ---- UUID v7 / ULID generator ---- */
  function dev300RandomBytes(len) {
    if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
      err('المتصفح مش موفّر مولّد عشوائي آمن هنا — جرّب الأداة من رابط HTTPS على متصفح حديث.');
    }
    var buf = new Uint8Array(len);
    crypto.getRandomValues(buf);
    return buf;
  }
  function uuidV7Generate(nowMs) {
    var ms = nowMs == null ? Date.now() : nowMs;
    var b = dev300RandomBytes(16);
    b[0] = Math.floor(ms / 1099511627776) & 255;
    b[1] = Math.floor(ms / 4294967296) & 255;
    b[2] = Math.floor(ms / 16777216) & 255;
    b[3] = Math.floor(ms / 65536) & 255;
    b[4] = Math.floor(ms / 256) & 255;
    b[5] = ms & 255;
    b[6] = (b[6] & 0x0f) | 0x70;
    b[8] = (b[8] & 0x3f) | 0x80;
    var hex = '';
    for (var i = 0; i < 16; i++) hex += (b[i] < 16 ? '0' : '') + b[i].toString(16);
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' +
      hex.slice(16, 20) + '-' + hex.slice(20);
  }
  var ULID_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  function ulidGenerate(nowMs, randomBytes) {
    var ms = nowMs == null ? Date.now() : nowMs;
    var timePart = '', t = ms;
    for (var i = 0; i < 10; i++) { timePart = ULID_ALPHABET[t % 32] + timePart; t = Math.floor(t / 32); }
    var rb = randomBytes || dev300RandomBytes(10);
    var randPart = '', bits = 0, value = 0;
    for (var j = 0; j < rb.length; j++) {
      value = (value << 8) | rb[j];
      bits += 8;
      while (bits >= 5) {
        bits -= 5;
        randPart += ULID_ALPHABET[(value >>> bits) & 31];
      }
      value &= (1 << bits) - 1;
    }
    return timePart + randPart;
  }
  function uuidV7UlidGenerate(count, type) {
    var n = dev300Count(count == null || count === '' ? 5 : count, 'العدد', 1, 200);
    var kind = String(type || 'uuidv7').trim().toLowerCase();
    if (['uuidv7', 'ulid', 'both'].indexOf(kind) < 0) {
      err('اختار النوع: UUID v7 أو ULID أو الاتنين معًا.');
    }
    var uuids = [], ulids = [];
    if (kind === 'uuidv7' || kind === 'both') {
      for (var i = 0; i < n; i++) uuids.push(uuidV7Generate());
    }
    if (kind === 'ulid' || kind === 'both') {
      var lastMs = -1, lastRand = null;
      for (var j = 0; j < n; j++) {
        var ms = Date.now();
        var rb;
        if (ms === lastMs && lastRand) {
          rb = new Uint8Array(lastRand);
          for (var k = rb.length - 1; k >= 0; k--) {
            rb[k] = (rb[k] + 1) & 255;
            if (rb[k] !== 0) break;
          }
        } else {
          rb = dev300RandomBytes(10);
        }
        lastMs = ms; lastRand = rb;
        ulids.push(ulidGenerate(ms, rb));
      }
    }
    return { type: kind, count: n, uuids: uuids, ulids: ulids };
  }

  /* ---- GraphQL formatter (simplified, declared) ---- */
  function graphqlFormat(text) {
    var s = capText(text, 'استعلام GraphQL', 100000);
    var tokens = [], i = 0;
    while (i < s.length) {
      var ch = s[i];
      if (/\s|,/.test(ch)) { i++; continue; }
      if (ch === '#') {
        var eol = s.indexOf('\n', i);
        tokens.push({ kind: 'comment', value: s.slice(i, eol < 0 ? s.length : eol).trim() });
        i = eol < 0 ? s.length : eol;
      } else if (s.slice(i, i + 3) === '"""') {
        var closeBlock = s.indexOf('"""', i + 3);
        if (closeBlock < 0) err('نص Block String ("""…""") مش مقفول.');
        tokens.push({ kind: 'string', value: s.slice(i, closeBlock + 3) });
        i = closeBlock + 3;
      } else if (ch === '"') {
        var j = i + 1;
        while (j < s.length && s[j] !== '"' && s[j] !== '\n') { if (s[j] === '\\') j++; j++; }
        if (j >= s.length || s[j] !== '"') err('نص String في الاستعلام مش مقفول بعلامة تنصيص.');
        tokens.push({ kind: 'string', value: s.slice(i, j + 1) });
        i = j + 1;
      } else if (s.slice(i, i + 3) === '...') {
        tokens.push({ kind: 'punct', value: '...' }); i += 3;
      } else if (/[_A-Za-z]/.test(ch)) {
        var nameM = /^[_A-Za-z][_0-9A-Za-z]*/.exec(s.slice(i));
        tokens.push({ kind: 'name', value: nameM[0] });
        i += nameM[0].length;
      } else if (/[0-9]/.test(ch) || (ch === '-' && /[0-9]/.test(s[i + 1] || ''))) {
        var numM = /^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?/.exec(s.slice(i));
        tokens.push({ kind: 'number', value: numM[0] });
        i += numM[0].length;
      } else if ('{}()[]:$@!=|&'.indexOf(ch) >= 0) {
        tokens.push({ kind: 'punct', value: ch }); i++;
      } else {
        err('حرف مش متوقع في الاستعلام: «' + ch + '» — راجع الصياغة.');
      }
    }
    if (!tokens.length) err('اكتب استعلام GraphQL الأول — مثال: { user(id: 1) { name } }');
    if (!tokens.some(function (t) { return t.value === '{'; })) {
      err('ملقيتش Selection Set بأقواس { } — الاستعلام لازم يطلب حقول جوه أقواس.');
    }
    var out = '', indent = 0, parenDepth = 0, bracketDepth = 0, prev = null, inHeader = false;
    var HEADER_KEYWORDS = ['query', 'mutation', 'subscription', 'fragment', 'schema',
      'type', 'input', 'enum', 'interface', 'union', 'scalar', 'directive', 'extend'];
    function newline() { out = out.replace(/[ ]+$/, '') + '\n' + '  '.repeat(indent); }
    tokens.forEach(function (tok) {
      var v = tok.value;
      if (tok.kind === 'comment') {
        if (out && !out.endsWith('\n')) newline();
        out += v;
        newline();
        prev = tok;
        return;
      }
      if (v === '{' && parenDepth === 0 && bracketDepth === 0) {
        inHeader = false;
        if (out && !out.endsWith(' ') && !out.endsWith('\n')) out += ' ';
        out += '{';
        indent++;
        newline();
      } else if (v === '{') {
        if (prev && prev.value === '}') out += ', ';
        else if (prev && prev.value !== '(' && prev.value !== '[' && prev.value !== ':' &&
                 prev.value !== '=' && !out.endsWith(' ') && !out.endsWith('\n')) out += ', ';
        out += '{ ';
      } else if (v === '}' && parenDepth > 0) {
        out = out.replace(/, $/, '');
        out += ' }';
      } else if (v === '}' && parenDepth === 0 && bracketDepth === 0) {
        indent--;
        if (indent < 0) err('قوس إغلاق } زيادة عن أقواس الفتح.');
        out = out.replace(/[ \n]+$/, '');
        newline();
        out += '}';
        newline();
      } else if (v === '(') { parenDepth++; out += '('; }
      else if (v === ')') {
        parenDepth--;
        if (parenDepth < 0) err('قوس إغلاق ) زيادة عن أقواس الفتح.');
        out += ')';
      } else if (v === '[') { bracketDepth++; out += '['; }
      else if (v === ']') {
        bracketDepth--;
        if (bracketDepth < 0) err('قوس إغلاق ] زيادة عن أقواس الفتح.');
        out += ']';
      } else if (v === ':') { out += ': '; }
      else if (v === '=') { out += ' = '; }
      else if (v === '!' || v === '$' || v === '@' || v === '...') {
        if (v === '...' && indent > 0 && parenDepth === 0 && prev && prev.value !== '{' &&
            !out.endsWith('\n')) newline();
        else if ((v === '@' || v === '...') && prev && prev.value !== '(' && prev.value !== '[' &&
            prev.value !== ':' && !out.endsWith('\n') && !out.endsWith(' ')) out += ' ';
        if (v === '$' && prev && (prev.value === '(' || prev.value === '[')) { /* no space */ }
        else if (v === '$' && out && !out.endsWith(' ') && !out.endsWith('\n') && prev && prev.value !== '=') out += ' ';
        out += v;
      } else if (v === '|') { out += ' | '; }
      else if (v === '&') { out += ' & '; }
      else {
        if (tok.kind === 'name' && indent === 0 && parenDepth === 0 &&
            HEADER_KEYWORDS.indexOf(v) >= 0) inHeader = true;
        if (prev && prev.value === '...' && v === 'on') { out += ' '; inHeader = true; }
        var needSpace = prev && prev.value !== '(' && prev.value !== '[' && prev.value !== '$' &&
          prev.value !== '@' && prev.value !== '...' && prev.value !== ':' && prev.value !== '=' &&
          !out.endsWith('\n') && !out.endsWith(' ');
        var inArgs = parenDepth > 0 || bracketDepth > 0;
        if (needSpace && inArgs && (prev.kind !== 'punct')) out += ', ';
        else if (needSpace && !inArgs && !inHeader) newline();
        else if (needSpace) out += ' ';
        out += v;
      }
      prev = tok;
    });
    if (indent !== 0) err('أقواس { } مش متوازنة — فيه قوس فتح من غير إغلاق.');
    if (parenDepth !== 0) err('أقواس ( ) مش متوازنة — فيه قوس فتح من غير إغلاق.');
    if (bracketDepth !== 0) err('أقواس [ ] مش متوازنة — فيه قوس فتح من غير إغلاق.');
    return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  /* ---- JWT builder HS256 (local secret, async) ---- */
  function b64urlEncodeBytes(bytes) {
    var bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function jwtBuild(payloadText, secret, expiresMinutes) {
    try {
      var rawPayload = capText(payloadText, 'محتوى التوكن (Payload JSON)', 50000);
      var payload = jsonParseFriendly(rawPayload);
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        err('محتوى التوكن لازم يكون كائن JSON — مثال: {"sub":"123","name":"أحمد"}');
      }
      var key = needText(secret, 'السر المحلي (Secret)');
      if (key.length > 1000) err('السر طويل زيادة — الحد الأقصى 1,000 حرف للأداة دي.');
      var mins = null;
      if (expiresMinutes != null && String(expiresMinutes).trim() !== '') {
        mins = Math.floor(num(expiresMinutes, 'مدة الصلاحية بالدقائق'));
        if (mins < 1 || mins > 525600) err('مدة الصلاحية لازم تكون من دقيقة واحدة لسنة (525,600 دقيقة).');
      }
      var subtle = typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null;
      if (!subtle) err('المتصفح مش موفّر Web Crypto هنا — جرّب الأداة من رابط HTTPS على متصفح حديث.');
      var nowSec = Math.floor(Date.now() / 1000);
      var body = {};
      Object.keys(payload).forEach(function (k) { body[k] = payload[k]; });
      body.iat = nowSec;
      if (mins != null) body.exp = nowSec + mins * 60;
      var enc = new TextEncoder();
      var signingInput = b64urlEncodeBytes(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))) +
        '.' + b64urlEncodeBytes(enc.encode(JSON.stringify(body)));
      return subtle.importKey('raw', enc.encode(key),
        { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
        .then(function (cryptoKey) { return subtle.sign('HMAC', cryptoKey, enc.encode(signingInput)); })
        .then(function (sig) {
          return signingInput + '.' + b64urlEncodeBytes(new Uint8Array(sig));
        });
    } catch (e) {
      return Promise.reject(e);
    }
  }

  /* ---- CSS variables extractor ---- */
  function cssVariablesExtract(text) {
    var s = capText(text, 'كود CSS', 200000).replace(/\/\*[\s\S]*?\*\//g, '');
    var variables = [];
    function parseDeclarations(body, selector) {
      var parts = [], cur = '', depth = 0, quote = null;
      for (var i = 0; i < body.length; i++) {
        var ch = body[i];
        if (quote) { cur += ch; if (ch === quote && body[i - 1] !== '\\') quote = null; }
        else if (ch === '"' || ch === "'") { quote = ch; cur += ch; }
        else if (ch === '(') { depth++; cur += ch; }
        else if (ch === ')') { depth--; cur += ch; }
        else if (ch === ';' && depth === 0) { parts.push(cur); cur = ''; }
        else cur += ch;
      }
      if (cur.trim()) parts.push(cur);
      parts.forEach(function (part) {
        var m = /^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(part);
        if (m) variables.push({ name: m[1], value: m[2], selector: selector });
      });
    }
    function walk(css, parentSelector) {
      var i = 0, prelude = '';
      while (i < css.length) {
        var ch = css[i];
        if (ch === '{') {
          var selector = prelude.trim().replace(/\s+/g, ' ');
          var depth = 1, j = i + 1, quote = null;
          while (j < css.length && depth > 0) {
            var c = css[j];
            if (quote) { if (c === quote && css[j - 1] !== '\\') quote = null; }
            else if (c === '"' || c === "'") quote = c;
            else if (c === '{') depth++;
            else if (c === '}') depth--;
            j++;
          }
          if (depth !== 0) err('أقواس { } مش متوازنة في كود CSS.');
          var inner = css.slice(i + 1, j - 1);
          var full = parentSelector ? parentSelector + ' › ' + selector : selector;
          if (inner.indexOf('{') >= 0) walk(inner, full);
          else parseDeclarations(inner, full || '(من غير محدد)');
          prelude = '';
          i = j;
        } else if (ch === '}') {
          err('قوس إغلاق } زيادة في كود CSS.');
        } else {
          prelude += ch;
          i++;
        }
      }
      if (prelude.indexOf('--') >= 0) parseDeclarations(prelude, parentSelector || '(بره أي قاعدة)');
    }
    walk(s, '');
    if (!variables.length) {
      err('ملقيتش متغيرات CSS — المتغير بيبدأ بـ-- زي: :root { --main: #0e2a47; }');
    }
    var counts = {};
    variables.forEach(function (v) { counts[v.name] = (counts[v.name] || 0) + 1; });
    var duplicates = Object.keys(counts).filter(function (k) { return counts[k] > 1; });
    return { variables: variables, count: variables.length, duplicates: duplicates };
  }

  /* ---- URL parser ---- */
  function urlParse(text) {
    var s = capText(text, 'الرابط', 8000).trim();
    if (/\s/.test(s)) err('الرابط فيه مسافات — شيلها أو رمّزها %20 الأول.');
    var assumedScheme = false, candidate = s;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s)) {
      candidate = 'https://' + s;
      assumedScheme = true;
    }
    var u;
    try { u = new URL(candidate); }
    catch (e) { err('مش قادر أفهم الرابط ده — اكتبه كامل زي: https://example.com/path?q=1#top'); }
    var params = [];
    u.searchParams.forEach(function (value, key) { params.push({ key: key, value: value }); });
    var decodedPath = u.pathname;
    try { decodedPath = decodeURIComponent(u.pathname); } catch (e) { /* keep raw */ }
    var decodedHash = u.hash ? u.hash.slice(1) : '';
    try { decodedHash = decodeURIComponent(decodedHash); } catch (e) { /* keep raw */ }
    return { href: u.href, protocol: u.protocol.replace(/:$/, ''), origin: u.origin,
      host: u.host, hostname: u.hostname, port: u.port || null,
      pathname: u.pathname, decodedPathname: decodedPath,
      search: u.search, params: params, hash: decodedHash,
      username: u.username || null, assumedScheme: assumedScheme };
  }

  /* ---- Conventional Commits message builder ---- */
  function gitCommitMessageBuild(opts) {
    var o = opts || {};
    var TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert'];
    var type = String(o.type || '').trim().toLowerCase();
    if (TYPES.indexOf(type) < 0) err('اختار نوع الـCommit من: ' + TYPES.join('، ') + '.');
    var scope = String(o.scope || '').trim().toLowerCase().replace(/\s+/g, '-');
    if (scope && !/^[a-z0-9][a-z0-9._\/-]*$/.test(scope)) {
      err('النطاق (Scope) لازم يكون كلمة قصيرة بحروف إنجليزية وأرقام و- أو / — مثال: auth أو api/users');
    }
    var description = needText(o.description, 'وصف الـCommit').trim().replace(/\s+/g, ' ');
    if (/[\n\r]/.test(String(o.description))) err('الوصف لازم يكون سطر واحد — التفاصيل مكانها جسم الرسالة (Body).');
    var warnings = [];
    if (description.length > 72) warnings.push('سطر العنوان أطول من 72 حرف (' + description.length + ') — اختصره لو تقدر.');
    if (/^[A-Z]/.test(description)) warnings.push('المتعارف عليه إن الوصف يبدأ بحرف صغير في Conventional Commits.');
    if (/\.$/.test(description)) warnings.push('المتعارف عليه إن سطر العنوان ميخلصش بنقطة.');
    var breaking = String(o.breaking || '').trim();
    var body = String(o.body || '').trim();
    if (body.length > 5000) err('جسم الرسالة طويل زيادة — الحد الأقصى 5,000 حرف.');
    var footer = String(o.footer || '').trim();
    if (footer.length > 2000) err('التذييل (Footer) طويل زيادة — الحد الأقصى 2,000 حرف.');
    var header = type + (scope ? '(' + scope + ')' : '') + (breaking ? '!' : '') + ': ' + description;
    var sections = [header];
    if (body) sections.push(body);
    var footerLines = [];
    if (breaking) footerLines.push('BREAKING CHANGE: ' + breaking.replace(/\s*\n\s*/g, ' '));
    if (footer) footerLines.push(footer);
    if (footerLines.length) sections.push(footerLines.join('\n'));
    return { message: sections.join('\n\n') + '\n', header: header, warnings: warnings };
  }

  /* ---- nginx config generator ---- */
  function nginxConfigGenerate(opts) {
    var o = opts || {};
    var mode = String(o.mode || 'static').trim();
    if (['static', 'proxy'].indexOf(mode) < 0) err('اختار نوع الموقع: ملفات ثابتة أو Reverse Proxy.');
    var serverName = String(o.serverName || '').trim().toLowerCase() || '_';
    if (serverName !== '_' && serverName !== 'localhost' &&
        !/^(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(serverName)) {
      err('اسم النطاق غير صالح: «' + serverName + '» — مثال: example.com أو www.example.com أو _ لأي نطاق.');
    }
    var port = 80;
    if (o.port != null && String(o.port).trim() !== '') {
      port = dev300Count(o.port, 'المنفذ (Port)', 1, 65535);
    }
    var lines = ['server {', '    listen ' + port + ';',
      '    server_name ' + serverName + ';', ''];
    if (mode === 'static') {
      var root = String(o.root || '').trim() || '/var/www/html';
      if (root[0] !== '/' || /[\s;{}$"'\\]/.test(root)) {
        err('مجلد الموقع (Root) لازم يكون مسار مطلق بادئ بـ/ من غير مسافات أو رموز خاصة — مثال: /var/www/mysite');
      }
      var index = String(o.index || '').trim() || 'index.html';
      if (!/^[\w.-]+(\s+[\w.-]+)*$/.test(index)) err('ملف البداية (Index) لازم يكون اسم ملف زي index.html.');
      lines.push('    root ' + root + ';', '    index ' + index + ';', '',
        '    location / {',
        o.spa ? '        try_files $uri $uri/ /index.html;'
              : '        try_files $uri $uri/ =404;',
        '    }');
    } else {
      var proxyPass = String(o.proxyPass || '').trim();
      if (!/^https?:\/\/[a-zA-Z0-9.-]+(:\d{1,5})?(\/[^\s;{}$"'\\]*)?$/.test(proxyPass)) {
        err('عنوان الـBackend غير صالح — مثال: http://127.0.0.1:3000');
      }
      var pm = /:(\d{1,5})(\/|$)/.exec(proxyPass.replace(/^https?:\/\//, ''));
      if (pm && (Number(pm[1]) < 1 || Number(pm[1]) > 65535)) err('منفذ الـBackend لازم يكون من 1 لـ65535.');
      lines.push('    location / {',
        '        proxy_pass ' + proxyPass + ';',
        '        proxy_http_version 1.1;',
        '        proxy_set_header Host $host;',
        '        proxy_set_header X-Real-IP $remote_addr;',
        '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
        '        proxy_set_header X-Forwarded-Proto $scheme;');
      if (o.websocket) {
        lines.push('        proxy_set_header Upgrade $http_upgrade;',
          '        proxy_set_header Connection "upgrade";');
      }
      lines.push('    }');
    }
    lines.push('}');
    return lines.join('\n') + '\n';
  }

  /* ---- Markdown to HTML (simplified, declared; input always escaped) ---- */
  function markdownToHtml(text) {
    var s = capText(text, 'نص Markdown', 200000).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var warnings = [];
    function esc(t) {
      return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }
    function safeUrl(url) {
      return /^(https?:\/\/|mailto:|\/|#|\.)/i.test(url) && !/["'<>\s]/.test(url);
    }
    function inline(t) {
      var codeSpans = [];
      var out = esc(t).replace(/`([^`]+)`/g, function (m, code) {
        codeSpans.push('<code>' + code + '</code>');
        return '\u0001' + (codeSpans.length - 1) + '\u0001';
      });
      out = out.replace(/!\[([^\]]*)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g, function (m, alt, url) {
        if (!safeUrl(url)) { warnings.push('صورة برابط مش آمن أو مش مدعوم اتسابت كنص: ' + url); return m; }
        return '<img src="' + url + '" alt="' + alt + '">';
      });
      out = out.replace(/\[([^\]]+)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g, function (m, label, url) {
        if (!safeUrl(url)) { warnings.push('رابط مش آمن أو مش مدعوم اتساب كنص: ' + url); return label; }
        return '<a href="' + url + '">' + label + '</a>';
      });
      out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_]+)__/g, '<strong>$1</strong>')
        .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
        .replace(/(^|[\s(])_([^_\n]+)_/g, '$1<em>$2</em>');
      out = out.replace(/\u0001(\d+)\u0001/g, function (m, idx) { return codeSpans[Number(idx)]; });
      return out;
    }
    var lines = s.split('\n'), html = [], i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (!line.trim()) { i++; continue; }
      var fence = /^```\s*([\w-]*)\s*$/.exec(line.trim());
      if (fence) {
        var code = [], closed = false;
        i++;
        while (i < lines.length) {
          if (/^```\s*$/.test(lines[i].trim())) { closed = true; i++; break; }
          code.push(lines[i]); i++;
        }
        if (!closed) warnings.push('كتلة كود (```) مش مقفولة — اعتبرت باقي النص كود.');
        html.push('<pre><code' + (fence[1] ? ' class="language-' + fence[1] + '"' : '') + '>' +
          esc(code.join('\n')) + '\n</code></pre>');
        continue;
      }
      var heading = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line.trim());
      if (heading) {
        var level = heading[1].length;
        html.push('<h' + level + '>' + inline(heading[2]) + '</h' + level + '>');
        i++; continue;
      }
      if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { html.push('<hr>'); i++; continue; }
      if (/^\s*>/.test(line)) {
        var quote = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) {
          quote.push(lines[i].replace(/^\s*>\s?/, '')); i++;
        }
        html.push('<blockquote>\n<p>' + inline(quote.join(' ')) + '</p>\n</blockquote>');
        continue;
      }
      if (/^\s*[-*+]\s+/.test(line)) {
        var items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push('<li>' + inline(lines[i].replace(/^\s*[-*+]\s+/, '')) + '</li>'); i++;
        }
        html.push('<ul>\n' + items.join('\n') + '\n</ul>');
        continue;
      }
      if (/^\s*\d+[.)]\s+/.test(line)) {
        var oitems = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
          oitems.push('<li>' + inline(lines[i].replace(/^\s*\d+[.)]\s+/, '')) + '</li>'); i++;
        }
        html.push('<ol>\n' + oitems.join('\n') + '\n</ol>');
        continue;
      }
      var para = [line.trim()];
      i++;
      while (i < lines.length && lines[i].trim() &&
             !/^(#{1,6})\s+/.test(lines[i].trim()) && !/^```/.test(lines[i].trim()) &&
             !/^\s*>/.test(lines[i]) && !/^\s*[-*+]\s+/.test(lines[i]) &&
             !/^\s*\d+[.)]\s+/.test(lines[i])) {
        para.push(lines[i].trim()); i++;
      }
      html.push('<p>' + inline(para.join(' ')) + '</p>');
    }
    if (!html.length) err('ملقيتش محتوى Markdown أحوّله — اكتب عنوان أو فقرة على الأقل.');
    return { html: html.join('\n') + '\n', warnings: warnings };
  }

  /* ---- XML to JSON (declared rules) ---- */
  function xmlToJson(text) {
    var s = capText(text, 'كود XML', 500000);
    var pos = 0, root = null, rootName = null;
    function decodeEntities(t) {
      return t.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, function (m, body) {
        if (body[0] === '#') {
          var code = body[1] === 'x' || body[1] === 'X'
            ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
          if (!isFinite(code) || code < 0 || code > 0x10FFFF) err('كيان رقمي غير صالح في XML: &' + body + ';');
          return String.fromCodePoint(code);
        }
        var named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
        if (named[body] == null) err('كيان XML غير معروف: &' + body + '; — المدعوم: amp, lt, gt, quot, apos والأرقام.');
        return named[body];
      });
    }
    function parseElement() {
      var nameM = /^<([A-Za-z_][\w.:-]*)/.exec(s.slice(pos));
      if (!nameM) err('وسم XML غير صالح حوالين الموضع ' + pos + '.');
      var name = nameM[1];
      pos += nameM[0].length;
      var attrs = {}, hasAttrs = false;
      while (true) {
        var rest = s.slice(pos);
        var ws = /^\s+/.exec(rest);
        if (ws) { pos += ws[0].length; rest = s.slice(pos); }
        if (rest.slice(0, 2) === '/>') {
          pos += 2;
          return { name: name, value: hasAttrs ? { '@attributes': attrs } : '' };
        }
        if (rest[0] === '>') { pos++; break; }
        var attrM = /^([A-Za-z_][\w.:-]*)\s*=\s*("([^"]*)"|'([^']*)')/.exec(rest);
        if (!attrM) err('خاصية غير صالحة في وسم <' + name + '> — الصيغة: name="value"');
        if (Object.prototype.hasOwnProperty.call(attrs, attrM[1])) {
          err('الخاصية «' + attrM[1] + '» متكررة في وسم <' + name + '>.');
        }
        attrs[attrM[1]] = decodeEntities(attrM[3] != null ? attrM[3] : attrM[4]);
        hasAttrs = true;
        pos += attrM[0].length;
      }
      var children = {}, childOrder = [], textParts = [];
      while (pos < s.length) {
        if (s.slice(pos, pos + 2) === '</') {
          var closeM = /^<\/([A-Za-z_][\w.:-]*)\s*>/.exec(s.slice(pos));
          if (!closeM) err('وسم إغلاق غير صالح حوالين الموضع ' + pos + '.');
          if (closeM[1] !== name) {
            err('وسم إغلاق </' + closeM[1] + '> مش مطابق لوسم الفتح <' + name + '>.');
          }
          pos += closeM[0].length;
          var textVal = textParts.join('').trim();
          if (!childOrder.length && !hasAttrs) return { name: name, value: textVal };
          var obj = {};
          if (hasAttrs) obj['@attributes'] = attrs;
          childOrder.forEach(function (k) { obj[k] = children[k]; });
          if (textVal) obj['#text'] = textVal;
          return { name: name, value: obj };
        }
        if (s.slice(pos, pos + 4) === '<!--') {
          var endComment = s.indexOf('-->', pos + 4);
          if (endComment < 0) err('تعليق XML مش مقفول بـ-->.');
          pos = endComment + 3;
        } else if (s.slice(pos, pos + 9) === '<![CDATA[') {
          var endCdata = s.indexOf(']]>', pos + 9);
          if (endCdata < 0) err('قسم CDATA مش مقفول بـ]]>.');
          textParts.push(s.slice(pos + 9, endCdata));
          pos = endCdata + 3;
        } else if (s.slice(pos, pos + 2) === '<?') {
          var endPi = s.indexOf('?>', pos + 2);
          if (endPi < 0) err('تعليمة معالجة XML مش مقفولة بـ?>.');
          pos = endPi + 2;
        } else if (s[pos] === '<') {
          var child = parseElement();
          if (Object.prototype.hasOwnProperty.call(children, child.name)) {
            if (Array.isArray(children[child.name])) children[child.name].push(child.value);
            else children[child.name] = [children[child.name], child.value];
          } else {
            children[child.name] = child.value;
            childOrder.push(child.name);
          }
        } else {
          var nextTag = s.indexOf('<', pos);
          var chunk = nextTag < 0 ? s.slice(pos) : s.slice(pos, nextTag);
          textParts.push(decodeEntities(chunk));
          pos = nextTag < 0 ? s.length : nextTag;
        }
      }
      err('وسم <' + name + '> مفتوح ومش مقفول.');
    }
    while (pos < s.length) {
      var restAll = s.slice(pos);
      if (/^\s+$/.test(restAll)) break;
      if (restAll.slice(0, 4) === '<!--') {
        var ec = s.indexOf('-->', pos + 4);
        if (ec < 0) err('تعليق XML مش مقفول بـ-->.');
        pos = ec + 3;
      } else if (restAll.slice(0, 2) === '<?') {
        var ep = s.indexOf('?>', pos + 2);
        if (ep < 0) err('تعليمة معالجة XML مش مقفولة بـ?>.');
        pos = ep + 2;
      } else if (/^<!DOCTYPE/i.test(restAll)) {
        var ed = s.indexOf('>', pos);
        if (ed < 0) err('إعلان DOCTYPE مش مقفول.');
        pos = ed + 1;
      } else if (restAll[0] === '<') {
        if (root !== null) err('XML لازم يكون له عنصر جذر واحد بس — لقيت عنصر تاني بره الجذر.');
        var parsed = parseElement();
        rootName = parsed.name;
        root = {};
        root[rootName] = parsed.value;
      } else {
        var stray = restAll.split('<')[0].trim();
        if (stray) err('فيه نص بره العنصر الجذر: «' + stray.slice(0, 40) + '» — XML لازم يبدأ بوسم جذر.');
        pos += restAll.length - restAll.replace(/^\s+/, '').length;
      }
    }
    if (root === null) err('ملقيتش عنصر جذر في XML — مثال: <root><item>قيمة</item></root>');
    return root;
  }

  /* ---- CSV to SQL INSERT ---- */
  function csvToSqlInsert(text, table, mode) {
    var tableName = String(table || '').trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/.test(tableName)) {
      err('اسم الجدول لازم يكون حروف إنجليزية وأرقام و_، وممكن schema.table — مثال: users أو public.users');
    }
    var rows = parseCsv(capText(text, 'بيانات CSV', 500000));
    if (rows.length < 2) err('لازم CSV يكون فيه سطر عناوين وسطر بيانات واحد على الأقل.');
    if (rows.length - 1 > 5000) err('الصفوف كتير زيادة — الحد الأقصى 5,000 صف للأداة دي.');
    var headers = rows[0].map(function (h) { return String(h).trim(); });
    var seenH = {};
    headers.forEach(function (h, idx) {
      if (!h) err('عنوان العمود رقم ' + (idx + 1) + ' فاضي في سطر العناوين.');
      if (seenH[h]) err('عنوان العمود «' + h + '» متكرر في CSV.');
      seenH[h] = 1;
    });
    function quoteIdent(id) { return '"' + id.replace(/"/g, '""') + '"'; }
    function sqlValue(v) {
      var s = String(v == null ? '' : v);
      var t = s.trim();
      if (t === '') return 'NULL';
      if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(t) && t.replace(/[-.]/g, '').length <= 15) return t;
      if (/^true$/i.test(t)) return 'TRUE';
      if (/^false$/i.test(t)) return 'FALSE';
      return "'" + s.replace(/'/g, "''") + "'";
    }
    var quotedTable = tableName.split('.').map(quoteIdent).join('.');
    var cols = '(' + headers.map(quoteIdent).join(', ') + ')';
    var valueRows = rows.slice(1).map(function (row, idx) {
      if (row.length !== headers.length) {
        err('الصف ' + (idx + 2) + ' فيه ' + row.length + ' قيمة، والعناوين ' + headers.length +
          ' — راجع الفواصل وعلامات التنصيص.');
      }
      return '(' + row.map(sqlValue).join(', ') + ')';
    });
    var sql;
    if (mode === 'multi') {
      sql = 'INSERT INTO ' + quotedTable + ' ' + cols + ' VALUES\n' +
        valueRows.join(',\n') + ';\n';
    } else {
      sql = valueRows.map(function (vr) {
        return 'INSERT INTO ' + quotedTable + ' ' + cols + ' VALUES ' + vr + ';';
      }).join('\n') + '\n';
    }
    return { sql: sql, rows: valueRows.length, columns: headers };
  }

  /* ---- HTTP headers analyzer ---- */
  function httpHeadersAnalyze(text) {
    var s = capText(text, 'الهيدرز', 100000).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var lines = s.split('\n');
    var statusLine = null, headers = [], byName = {};
    lines.forEach(function (line, idx) {
      if (!line.trim()) return;
      if (statusLine === null && !headers.length &&
          /^(HTTP\/[\d.]+\s+\d{3}\b|[A-Z]+\s+\S+\s+HTTP\/[\d.]+)/.test(line.trim())) {
        statusLine = line.trim();
        return;
      }
      var m = /^([!#$%&'*+\-.^_`|~0-9A-Za-z]+)\s*:\s*(.*)$/.exec(line);
      if (!m) {
        err('السطر ' + (idx + 1) + ' مش هيدر صالح: «' + line.trim().slice(0, 60) +
          '» — الصيغة: Name: value');
      }
      var name = m[1].toLowerCase(), value = m[2].trim();
      headers.push({ name: name, value: value });
      if (!byName[name]) byName[name] = [];
      byName[name].push(value);
    });
    if (!headers.length) err('ملقيتش هيدرز — الصق هيدرز بصيغة Name: value، كل هيدر في سطر.');
    if (headers.length > 200) err('الهيدرز كتير زيادة — الحد الأقصى 200 هيدر للأداة دي.');
    function first(name) { return byName[name] ? byName[name][0] : null; }
    var warnings = [];
    var csp = first('content-security-policy');
    var security = [
      { name: 'Strict-Transport-Security', present: !!first('strict-transport-security'),
        detail: first('strict-transport-security') || 'مش موجود — المتصفح مش مجبر يستخدم HTTPS دايمًا (بيفيد على HTTPS بس).' },
      { name: 'Content-Security-Policy', present: !!csp,
        detail: csp || 'مش موجود — مفيش سياسة بتحدد مصادر السكربتات والموارد المسموحة.' },
      { name: 'X-Content-Type-Options', present: !!first('x-content-type-options'),
        detail: first('x-content-type-options')
          ? (first('x-content-type-options').toLowerCase() === 'nosniff'
            ? 'nosniff — المتصفح مش هيخمّن نوع المحتوى.'
            : 'قيمته «' + first('x-content-type-options') + '» — القيمة المفيدة هي nosniff.')
          : 'مش موجود — يُفضّل nosniff لمنع تخمين نوع المحتوى.' },
      { name: 'X-Frame-Options / frame-ancestors',
        present: !!first('x-frame-options') || !!(csp && /frame-ancestors/i.test(csp)),
        detail: first('x-frame-options') || (csp && /frame-ancestors/i.test(csp)
          ? 'موجودة جوه CSP (frame-ancestors).'
          : 'مش موجود — الصفحة ممكن تتحط جوه iframe في مواقع تانية (Clickjacking).') },
      { name: 'Referrer-Policy', present: !!first('referrer-policy'),
        detail: first('referrer-policy') || 'مش موجود — المتصفح بيستخدم سياسته الافتراضية لإرسال Referer.' },
      { name: 'Permissions-Policy', present: !!first('permissions-policy'),
        detail: first('permissions-policy') || 'مش موجود — مفيش تقييد معلن لصلاحيات زي الكاميرا والموقع.' }
    ];
    if (csp && /unsafe-inline/i.test(csp)) warnings.push('CSP فيها unsafe-inline — بتضعف الحماية من XSS.');
    if (csp && /unsafe-eval/i.test(csp)) warnings.push('CSP فيها unsafe-eval — بتسمح بتنفيذ كود من نصوص.');
    var cache = [];
    var cc = first('cache-control');
    if (cc) {
      cache.push('Cache-Control: ' + cc);
      if (/no-store/i.test(cc)) cache.push('no-store: المحتوى مش بيتخزن في الكاش خالص.');
      else if (/no-cache/i.test(cc)) cache.push('no-cache: التخزين مسموح بس لازم إعادة تحقق قبل الاستخدام.');
      var maxAge = /max-age=(\d+)/i.exec(cc);
      if (maxAge) cache.push('max-age: الكاش صالح ' + fmt(Number(maxAge[1]), 0) + ' ثانية.');
      if (/private/i.test(cc)) cache.push('private: الكاش للمتصفح بس، مش للوسطاء المشتركين.');
      if (/public/i.test(cc)) cache.push('public: أي كاش وسيط يقدر يخزنه.');
      if (/immutable/i.test(cc)) cache.push('immutable: المحتوى مش هيتغير طول مدة الكاش.');
    } else cache.push('مفيش Cache-Control — المتصفحات والوسطاء هيخمّنوا سياسة الكاش.');
    if (first('expires')) cache.push('Expires: ' + first('expires'));
    if (first('etag')) cache.push('ETag: ' + first('etag') + ' (بصمة نسخة لإعادة التحقق)');
    if (first('last-modified')) cache.push('Last-Modified: ' + first('last-modified'));
    if (first('vary')) cache.push('Vary: ' + first('vary') + ' (الكاش بيفرّق حسب الهيدرز دي)');
    var content = [];
    var ct = first('content-type');
    if (ct) {
      content.push('Content-Type: ' + ct);
      if (/^text\//i.test(ct) && !/charset=/i.test(ct)) {
        warnings.push('Content-Type نصي من غير charset — العربي ممكن يظهر مشوّه، ضيف charset=utf-8.');
      }
    } else content.push('مفيش Content-Type — نوع المحتوى مش معلن.');
    if (first('content-length')) content.push('Content-Length: ' + fmt(Number(first('content-length')) || 0, 0) + ' بايت');
    if (first('content-encoding')) content.push('Content-Encoding: ' + first('content-encoding') + ' (ضغط)');
    if (first('content-language')) content.push('Content-Language: ' + first('content-language'));
    if (first('server')) warnings.push('هيدر Server بيكشف «' + first('server') + '» — كشف نوع/إصدار الخادم معلومة زيادة للمهاجم.');
    if (first('x-powered-by')) warnings.push('هيدر X-Powered-By بيكشف «' + first('x-powered-by') + '» — يُفضّل إخفاؤه.');
    var cors = first('access-control-allow-origin');
    if (cors === '*') {
      warnings.push('CORS مفتوح لأي موقع (Access-Control-Allow-Origin: *)' +
        (/true/i.test(first('access-control-allow-credentials') || '')
          ? ' — ومع Allow-Credentials دي تركيبة خطيرة وغير صالحة عمليًا.' : ' — اتأكد إن ده مقصود.'));
    }
    (byName['set-cookie'] || []).forEach(function (cookie) {
      var cname = cookie.split('=')[0].trim();
      var missing = [];
      if (!/;\s*secure\b/i.test(cookie)) missing.push('Secure');
      if (!/;\s*httponly\b/i.test(cookie)) missing.push('HttpOnly');
      if (!/;\s*samesite=/i.test(cookie)) missing.push('SameSite');
      if (missing.length) warnings.push('كوكي «' + cname + '» ناقصها: ' + missing.join('، ') + '.');
    });
    var presentCount = security.filter(function (x) { return x.present; }).length;
    return { statusLine: statusLine, headers: headers, security: security,
      securityPresent: presentCount, securityTotal: security.length,
      cache: cache, content: content, warnings: warnings };
  }

  /* ---- CSS specificity calculator (simplified, declared) ---- */
  function cssSpecificity(selector) {
    var s = capText(selector, 'محدد CSS', 2000).trim();
    function splitTopLevel(str) {
      var parts = [], cur = '', depth = 0, bracket = 0, quote = null;
      for (var i = 0; i < str.length; i++) {
        var ch = str[i];
        if (quote) { cur += ch; if (ch === quote && str[i - 1] !== '\\') quote = null; }
        else if (ch === '"' || ch === "'") { quote = ch; cur += ch; }
        else if (ch === '(') { depth++; cur += ch; }
        else if (ch === ')') { depth--; cur += ch; }
        else if (ch === '[') { bracket++; cur += ch; }
        else if (ch === ']') { bracket--; cur += ch; }
        else if (ch === ',' && depth === 0 && bracket === 0) { parts.push(cur); cur = ''; }
        else cur += ch;
      }
      if (depth !== 0 || bracket !== 0 || quote) err('الأقواس أو علامات التنصيص مش متوازنة في المحدد.');
      if (cur.trim()) parts.push(cur);
      return parts.map(function (p) { return p.trim(); }).filter(Boolean);
    }
    var LEGACY_PSEUDO_ELEMENTS = { before: 1, after: 1, 'first-line': 1, 'first-letter': 1 };
    function computeOne(sel) {
      var a = 0, b = 0, c = 0, parts = [], i = 0;
      function addPart(token, kind, da, db, dc) {
        a += da; b += db; c += dc;
        parts.push({ token: token, kind: kind, adds: [da, db, dc] });
      }
      function readIdent(from) {
        var j = from, out = '';
        while (j < sel.length) {
          if (sel[j] === '\\' && j + 1 < sel.length) { out += sel.slice(j, j + 2); j += 2; }
          else if (/[\w-]/.test(sel[j]) || sel.charCodeAt(j) > 127) { out += sel[j]; j++; }
          else break;
        }
        return { name: out, end: j };
      }
      function readParens(from) {
        var depth = 1, j = from + 1, quote = null;
        while (j < sel.length && depth > 0) {
          var ch = sel[j];
          if (quote) { if (ch === quote && sel[j - 1] !== '\\') quote = null; }
          else if (ch === '"' || ch === "'") quote = ch;
          else if (ch === '(') depth++;
          else if (ch === ')') depth--;
          j++;
        }
        if (depth !== 0) err('قوس ( مش مقفول في المحدد: «' + sel + '»');
        return { inner: sel.slice(from + 1, j - 1), end: j };
      }
      var sawAny = false, lastWasCombinator = true;
      while (i < sel.length) {
        var ch = sel[i];
        if (/\s/.test(ch)) { i++; continue; }
        if (ch === '>' || ch === '+' || ch === '~') {
          if (lastWasCombinator && sawAny) err('محددان تجميع ورا بعض في: «' + sel + '»');
          parts.push({ token: ch, kind: 'محدد تجميع (Combinator)', adds: [0, 0, 0] });
          lastWasCombinator = true;
          i++;
          continue;
        }
        sawAny = true;
        lastWasCombinator = false;
        if (ch === '*') {
          if (sel[i + 1] === '|') { i += 2; continue; }
          addPart('*', 'المحدد الشامل', 0, 0, 0); i++;
        } else if (ch === '#') {
          var idR = readIdent(i + 1);
          if (!idR.name) err('بعد # لازم اسم معرّف في: «' + sel + '»');
          addPart('#' + idR.name, 'معرّف (ID)', 1, 0, 0);
          i = idR.end;
        } else if (ch === '.') {
          var clR = readIdent(i + 1);
          if (!clR.name) err('بعد . لازم اسم كلاس في: «' + sel + '»');
          addPart('.' + clR.name, 'كلاس (Class)', 0, 1, 0);
          i = clR.end;
        } else if (ch === '[') {
          var j = i + 1, quote = null;
          while (j < sel.length) {
            if (quote) { if (sel[j] === quote && sel[j - 1] !== '\\') quote = null; }
            else if (sel[j] === '"' || sel[j] === "'") quote = sel[j];
            else if (sel[j] === ']') break;
            j++;
          }
          if (j >= sel.length) err('قوس [ مش مقفول في المحدد: «' + sel + '»');
          addPart(sel.slice(i, j + 1), 'محدد خاصية (Attribute)', 0, 1, 0);
          i = j + 1;
        } else if (ch === ':') {
          var isElement = sel[i + 1] === ':';
          var pR = readIdent(i + (isElement ? 2 : 1));
          if (!pR.name) err('بعد : لازم اسم في: «' + sel + '»');
          var pname = pR.name.toLowerCase();
          i = pR.end;
          var arg = null;
          if (sel[i] === '(') {
            var par = readParens(i);
            arg = par.inner;
            i = par.end;
          }
          var token = (isElement ? '::' : ':') + pR.name + (arg != null ? '(' + arg + ')' : '');
          if (isElement || LEGACY_PSEUDO_ELEMENTS[pname]) {
            addPart(token, 'عنصر زائف (Pseudo-element)', 0, 0, 1);
          } else if (pname === 'where') {
            addPart(token, ':where() خصوصيته صفر دايمًا', 0, 0, 0);
          } else if (pname === 'is' || pname === 'not' || pname === 'has' || pname === 'matches') {
            if (arg == null) err(':' + pname + ' محتاجة محددات جوه أقواس.');
            var best = [0, 0, 0];
            splitTopLevel(arg).forEach(function (sub) {
              var r = computeOne(sub);
              var tuple = [r.a, r.b, r.c];
              if (tuple[0] > best[0] || (tuple[0] === best[0] && tuple[1] > best[1]) ||
                  (tuple[0] === best[0] && tuple[1] === best[1] && tuple[2] > best[2])) best = tuple;
            });
            addPart(token, ':' + pname + '() بياخد خصوصية أعلى محدد جواه', best[0], best[1], best[2]);
          } else {
            addPart(token, 'كلاس زائف (Pseudo-class)', 0, 1, 0);
          }
        } else if (/[A-Za-z_]/.test(ch) || sel.charCodeAt(i) > 127 || ch === '\\') {
          var elR = readIdent(i);
          if (sel[elR.end] === '|' && sel[elR.end + 1] !== '|') {
            var el2 = readIdent(elR.end + 1);
            if (el2.name) {
              addPart(elR.name + '|' + el2.name, 'عنصر (مع نطاق اسم)', 0, 0, 1);
              i = el2.end;
              continue;
            }
          }
          addPart(elR.name, 'عنصر (Element)', 0, 0, 1);
          i = elR.end;
        } else if (ch === '|') {
          i++;
        } else {
          err('حرف مش متوقع في المحدد: «' + ch + '» في «' + sel + '»');
        }
      }
      if (!sawAny) err('المحدد فاضي — مثال: #header .nav a:hover');
      if (lastWasCombinator) err('المحدد بينتهي بمحدد تجميع من غير عنصر بعده: «' + sel + '»');
      return { selector: sel, a: a, b: b, c: c, parts: parts };
    }
    var selectors = splitTopLevel(s);
    if (!selectors.length) err('اكتب محدد CSS الأول — مثال: #header .nav a:hover');
    if (selectors.length > 20) err('المحددات كتير زيادة — الحد الأقصى 20 محدد في القائمة.');
    var results = selectors.map(computeOne);
    return { results: results, a: results[0].a, b: results[0].b, c: results[0].c };
  }
  /* ---- batch 400: dev tools (19) ---- */
  function dev400ParseHeaders(text) {
    var s = capText(text, 'الهيدرز', 100000).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var headers = [], byName = {}, statusLine = null;
    s.split('\n').forEach(function (line, idx) {
      if (!line.trim()) return;
      if (statusLine === null && !headers.length &&
          /^(HTTP\/[\d.]+\s+\d{3}\b|[A-Z]+\s+\S+\s+HTTP\/[\d.]+)/.test(line.trim())) {
        statusLine = line.trim(); return;
      }
      var m = /^([!#$%&'*+\-.^_`|~0-9A-Za-z]+)\s*:\s*(.*)$/.exec(line);
      if (!m) err('السطر ' + (idx + 1) + ' مش هيدر صالح: «' + line.trim().slice(0, 60) + '» — الصيغة: Name: value');
      var name = m[1].toLowerCase(), value = m[2].trim();
      headers.push({ name: name, value: value });
      if (!byName[name]) byName[name] = [];
      byName[name].push(value);
    });
    if (!headers.length) err('ملقيتش هيدرز — الصق هيدرز بصيغة Name: value، كل هيدر في سطر.');
    if (headers.length > 200) err('الهيدرز كتير زيادة — الحد الأقصى 200 هيدر للأداة دي.');
    return { headers: headers, byName: byName, statusLine: statusLine,
      first: function (n) { return byName[n] ? byName[n][0] : null; } };
  }
  function dev400Pascal(s) {
    var parts = String(s || '').replace(/[^A-Za-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    var out = parts.map(function (p) { return p.charAt(0).toUpperCase() + p.slice(1); }).join('');
    if (!out) out = 'Root';
    if (/^\d/.test(out)) out = 'T' + out;
    return out;
  }
  function dev400Camel(s) {
    var p = dev400Pascal(s);
    return p.charAt(0).toLowerCase() + p.slice(1);
  }

  /* ---- DNS records (SPF / DMARC / DKIM template) ---- */
  function dnsRecordGenerate(domain, spfIncludes, dmarcEmail, policy, spfAll) {
    var d = needText(domain, 'الدومين').trim().toLowerCase()
      .replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\.$/, '');
    if (!/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(d)) {
      err('الدومين غير صالح: «' + domain + '» — مثال: example.com من غير https:// ومن غير مسار.');
    }
    var pol = String(policy || 'none').toLowerCase();
    if (['none', 'quarantine', 'reject'].indexOf(pol) < 0) err('سياسة DMARC لازم تكون none أو quarantine أو reject.');
    var all = String(spfAll || '-all');
    if (['-all', '~all'].indexOf(all) < 0) err('نهاية SPF لازم تكون -all (صارمة) أو ~all (متساهلة).');
    var includes = String(spfIncludes || '').split(/[\s,]+/).filter(Boolean);
    if (includes.length > 10) err('آليات include كتير زيادة — SPF ليه حد 10 عمليات بحث DNS إجمالًا، خليك في 10 أو أقل.');
    includes.forEach(function (inc) {
      if (!/^(_?[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(inc)) {
        err('دومين include غير صالح في SPF: «' + inc + '» — اكتب دومينات بس مفصولة بمسافة، زي _spf.google.com');
      }
    });
    var email = String(dmarcEmail || '').trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) err('إيميل تقارير DMARC غير صالح: «' + email + '»');
    var spf = 'v=spf1' + (includes.length ? ' ' + includes.map(function (i) { return 'include:' + i.toLowerCase(); }).join(' ') : '') + ' ' + all;
    var dmarc = 'v=DMARC1; p=' + pol + (email ? '; rua=mailto:' + email : '') + '; adkim=s; aspf=s';
    var records = [
      { type: 'TXT', host: '@', value: spf, purpose: 'SPF — بيعلن مين مسموح له يبعت إيميل باسم الدومين.' },
      { type: 'TXT', host: '_dmarc', value: dmarc, purpose: 'DMARC — سياسة التعامل مع الإيميلات اللي بتفشل SPF/DKIM.' },
      { type: 'TXT', host: 'default._domainkey', value: 'v=DKIM1; k=rsa; p=YOUR_PUBLIC_KEY_HERE',
        purpose: 'DKIM (قالب بس) — استبدل YOUR_PUBLIC_KEY_HERE بالمفتاح العام اللي خدمة الإيميل بتديهولك، وغيّر default لاسم الـSelector بتاعها.' }
    ];
    var warnings = [];
    if (!includes.length) warnings.push('SPF من غير أي include معناه إن مفيش خدمة خارجية مسموح لها تبعت — لو بتستخدم Google/Microsoft ضيف دومين الـinclude بتاعهم.');
    if (pol === 'none') warnings.push('سياسة DMARC على none للمراقبة بس — بعد ما تتأكد من التقارير، شدّدها لـquarantine وبعدين reject.');
    if (!email) warnings.push('من غير rua مش هتوصلك تقارير DMARC — يُفضّل إيميل مخصص للتقارير.');
    return { domain: d, records: records, warnings: warnings };
  }

  /* ---- CSP header generator ---- */
  function cspHeaderGenerate(preset, scriptSrc, imgSrc, connectSrc, frameAncestors) {
    var p = String(preset || 'balanced').toLowerCase();
    if (['strict', 'balanced'].indexOf(p) < 0) err('اختر قالب CSP: strict أو balanced.');
    var warnings = [];
    function sources(input, label) {
      var tokens = String(input || '').split(/[\s,]+/).filter(Boolean);
      if (tokens.length > 20) err('مصادر ' + label + ' كتير زيادة — الحد الأقصى 20 مصدر.');
      tokens.forEach(function (t) {
        if (/[;'"<>]/.test(t) && !/^'(self|unsafe-inline|unsafe-eval|none|strict-dynamic|nonce-[A-Za-z0-9+/=_-]+|sha(256|384|512)-[A-Za-z0-9+/=_-]+)'$/.test(t)) {
          err('مصدر غير صالح في ' + label + ': «' + t + '» — اكتب أصول زي https://cdn.example.com أو كلمات مفتاحية بين علامات تنصيص مفردة زي \'self\'');
        }
        if (!/^('[^']+'|https?:\/\/[^\s/]+(\/[^\s]*)?|\*\.[a-z0-9.-]+|[a-z0-9.-]+\.[a-z]{2,}|data:|blob:)$/i.test(t)) {
          err('مصدر غير صالح في ' + label + ': «' + t + '» — مثال: https://cdn.example.com');
        }
        if (t === "'unsafe-inline'" || t === "'unsafe-eval'") {
          warnings.push(label + ' فيها ' + t + ' — دي بتضعف حماية CSP جدًا، استخدمها مؤقتًا بس لو مضطر.');
        }
        if (t === '*') warnings.push(label + ' فيها * — أي مصدر مسموح، وده بيلغي فايدة التوجيه تقريبًا.');
      });
      return tokens;
    }
    var script = sources(scriptSrc, 'script-src');
    var img = sources(imgSrc, 'img-src');
    var connect = sources(connectSrc, 'connect-src');
    var fa = String(frameAncestors || 'none').toLowerCase();
    if (['none', 'self'].indexOf(fa) < 0) err('frame-ancestors لازم تكون none أو self في الأداة دي.');
    var directives = [];
    directives.push("default-src 'self'");
    directives.push("script-src 'self'" + (script.length ? ' ' + script.join(' ') : ''));
    directives.push("style-src 'self'" + (p === 'balanced' ? " 'unsafe-inline'" : ''));
    directives.push("img-src 'self' data:" + (img.length ? ' ' + img.join(' ') : ''));
    directives.push("font-src 'self' data:");
    directives.push("connect-src 'self'" + (connect.length ? ' ' + connect.join(' ') : ''));
    directives.push("object-src 'none'");
    directives.push("base-uri 'self'");
    directives.push("form-action 'self'");
    directives.push('frame-ancestors ' + (fa === 'none' ? "'none'" : "'self'"));
    if (p === 'strict') directives.push('upgrade-insecure-requests');
    if (p === 'balanced') warnings.push('القالب المتوازن بيضيف \'unsafe-inline\' للستايلات بس عشان الستايلات المباشرة تشتغل — القالب الصارم بيشيلها وممكن يكسر ستايلات inline.');
    return { header: 'Content-Security-Policy: ' + directives.join('; '),
      value: directives.join('; '), directives: directives, warnings: warnings };
  }

  /* ---- CORS headers checker (textual) ---- */
  function corsHeadersCheck(text, origin, method, credentials) {
    var parsed = dev400ParseHeaders(text);
    var o = needText(origin, 'أصل الطلب (Origin)').trim().replace(/\/$/, '');
    if (!/^https?:\/\/[^\s/]+$/.test(o)) err('الـOrigin لازم يكون أصل كامل من غير مسار، مثال: https://app.example.com');
    var m = String(method || 'GET').toUpperCase();
    if (!/^[A-Z]{3,10}$/.test(m)) err('طريقة HTTP غير صالحة: «' + method + '» — مثال: GET أو POST أو PUT.');
    var cred = credentials === true || credentials === 'yes' || credentials === 'true';
    var acao = parsed.first('access-control-allow-origin');
    var acam = parsed.first('access-control-allow-methods');
    var acah = parsed.first('access-control-allow-headers');
    var acac = parsed.first('access-control-allow-credentials');
    var vary = parsed.first('vary');
    var checks = [], warnings = [];
    var originOk = false;
    if (!acao) checks.push({ name: 'Access-Control-Allow-Origin', ok: false, detail: 'مش موجود — المتصفح هيرفض قراءة الرد من أصل مختلف.' });
    else if (acao === '*') {
      originOk = !cred;
      checks.push({ name: 'Access-Control-Allow-Origin', ok: originOk,
        detail: cred ? 'قيمته * مع طلب فيه بيانات اعتماد (Credentials) — المتصفح بيرفض التركيبة دي، لازم الأصل يتكتب صراحة.'
                     : 'قيمته * — أي موقع يقدر يقرأ الرد (مناسب للبيانات العامة بس).' });
    } else if (acao.replace(/\/$/, '') === o) {
      originOk = true;
      checks.push({ name: 'Access-Control-Allow-Origin', ok: true, detail: 'بيطابق الـOrigin بتاعك بالظبط: ' + o });
    } else {
      checks.push({ name: 'Access-Control-Allow-Origin', ok: false,
        detail: 'قيمته «' + acao + '» ومش بيطابق «' + o + '» — المتصفح هيرفض.' });
    }
    var simple = ['GET', 'HEAD', 'POST'].indexOf(m) >= 0;
    var methodOk = true;
    if (acam) {
      var methods = acam.split(',').map(function (x) { return x.trim().toUpperCase(); });
      methodOk = methods.indexOf(m) >= 0 || methods.indexOf('*') >= 0;
      checks.push({ name: 'Access-Control-Allow-Methods', ok: methodOk,
        detail: methodOk ? 'الطريقة ' + m + ' مسموحة ضمن: ' + acam
                         : 'الطريقة ' + m + ' مش ضمن المسموح: ' + acam });
    } else if (!simple) {
      methodOk = false;
      checks.push({ name: 'Access-Control-Allow-Methods', ok: false,
        detail: 'مش موجود، والطريقة ' + m + ' محتاجة Preflight — الطلب هيترفض.' });
    } else {
      checks.push({ name: 'Access-Control-Allow-Methods', ok: true,
        detail: 'مش موجود، بس ' + m + ' طريقة بسيطة ومش محتاجة Preflight لو الهيدرز بسيطة.' });
    }
    if (cred) {
      var credOk = !!acac && acac.toLowerCase() === 'true';
      checks.push({ name: 'Access-Control-Allow-Credentials', ok: credOk,
        detail: credOk ? 'true — الكوكيز/بيانات الاعتماد مسموحة مع أصل صريح.'
                       : 'طلبك فيه Credentials بس الهيدر ' + (acac ? 'قيمته «' + acac + '»' : 'مش موجود') + ' — المتصفح هيرفض.' });
      if (!credOk) originOk = false;
    }
    if (acao && acao !== '*' && (!vary || !/origin/i.test(vary))) {
      warnings.push('مفيش Vary: Origin — كاش وسيط ممكن يقدّم رد CORS بتاع أصل لأصل تاني.');
    }
    if (acah) checks.push({ name: 'Access-Control-Allow-Headers', ok: true, detail: 'الهيدرز المسموحة في الطلب: ' + acah });
    var maxAge = parsed.first('access-control-max-age');
    if (maxAge) checks.push({ name: 'Access-Control-Max-Age', ok: /^\d+$/.test(maxAge),
      detail: /^\d+$/.test(maxAge) ? 'نتيجة الـPreflight بتتكاش ' + fmt(Number(maxAge), 0) + ' ثانية.' : 'قيمته «' + maxAge + '» مش رقم ثواني صالح.' });
    return { allowed: originOk && methodOk, checks: checks, warnings: warnings, origin: o, method: m };
  }

  /* ---- OpenAPI endpoints list (simplified, JSON only) ---- */
  function openApiEndpoints(text) {
    var data = jsonParseFriendly(capText(text, 'مستند OpenAPI (JSON)', 500000));
    if (!data || typeof data !== 'object' || Array.isArray(data)) err('مستند OpenAPI لازم يكون كائن JSON فيه paths.');
    if (!data.openapi && !data.swagger) err('ملقيتش حقل openapi أو swagger — دي مش مواصفة OpenAPI/Swagger معروفة (الأداة بتقرأ JSON بس، مش YAML).');
    if (!data.paths || typeof data.paths !== 'object' || Array.isArray(data.paths)) err('ملقيتش كائن paths في المواصفة.');
    var METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'trace'];
    var endpoints = [], warnings = [];
    Object.keys(data.paths).forEach(function (path) {
      var item = data.paths[path];
      if (!item || typeof item !== 'object') { warnings.push('المسار «' + path + '» مش كائن — اتجاهل.'); return; }
      METHODS.forEach(function (method) {
        var op = item[method];
        if (!op || typeof op !== 'object') return;
        var params = [];
        [item.parameters, op.parameters].forEach(function (list) {
          if (Array.isArray(list)) list.forEach(function (prm) {
            if (prm && prm.name) params.push(prm.name + ' (' + (prm.in || '?') + (prm.required ? '، مطلوب' : '') + ')');
            else if (prm && prm.$ref) params.push('$ref: ' + prm.$ref);
          });
        });
        endpoints.push({ method: method.toUpperCase(), path: path,
          operationId: op.operationId || '', summary: op.summary || op.description || '',
          tags: Array.isArray(op.tags) ? op.tags.join('، ') : '',
          parameters: params,
          responses: op.responses && typeof op.responses === 'object' ? Object.keys(op.responses).join('، ') : '' });
      });
    });
    if (!endpoints.length) err('ملقيتش أي عمليات (GET/POST/…) جوه paths — راجع المواصفة.');
    if (endpoints.length > 500) err('نقاط النهاية كتير زيادة — الحد الأقصى 500 عملية للأداة دي.');
    var byMethod = {};
    endpoints.forEach(function (e) { byMethod[e.method] = (byMethod[e.method] || 0) + 1; });
    return { title: (data.info && data.info.title) || '', version: (data.info && data.info.version) || '',
      spec: data.openapi ? 'OpenAPI ' + data.openapi : 'Swagger ' + data.swagger,
      endpoints: endpoints, count: endpoints.length, byMethod: byMethod, warnings: warnings };
  }

  /* ---- JSON structure / size analyzer ---- */
  function jsonStructureAnalyze(text) {
    var s = capText(text, 'JSON', 1000000);
    var data = jsonParseFriendly(s);
    var stats = { objects: 0, arrays: 0, keys: 0, strings: 0, numbers: 0, booleans: 0, nulls: 0,
      maxDepth: 0, maxArrayLength: 0, maxStringLength: 0, totalStringChars: 0, emptyObjects: 0, emptyArrays: 0 };
    var keyCounts = {};
    function walk(v, depth) {
      if (depth > stats.maxDepth) stats.maxDepth = depth;
      if (depth > 200) err('الـJSON متداخل بعمق زيادة عن 200 مستوى — الأداة بتوقف هنا حمايةً من مدخلات متطرفة.');
      if (Array.isArray(v)) {
        stats.arrays++;
        if (!v.length) stats.emptyArrays++;
        if (v.length > stats.maxArrayLength) stats.maxArrayLength = v.length;
        v.forEach(function (item) { walk(item, depth + 1); });
      } else if (v && typeof v === 'object') {
        stats.objects++;
        var keys = Object.keys(v);
        if (!keys.length) stats.emptyObjects++;
        stats.keys += keys.length;
        keys.forEach(function (k) {
          keyCounts[k] = (keyCounts[k] || 0) + 1;
          walk(v[k], depth + 1);
        });
      } else if (typeof v === 'string') {
        stats.strings++; stats.totalStringChars += v.length;
        if (v.length > stats.maxStringLength) stats.maxStringLength = v.length;
      } else if (typeof v === 'number') stats.numbers++;
      else if (typeof v === 'boolean') stats.booleans++;
      else if (v === null) stats.nulls++;
    }
    walk(data, 1);
    var bytes = new TextEncoder().encode(s).length;
    var minified = JSON.stringify(data);
    var minBytes = new TextEncoder().encode(minified).length;
    var topKeys = Object.keys(keyCounts).sort(function (a, b) { return keyCounts[b] - keyCounts[a]; })
      .slice(0, 10).map(function (k) { return { key: k, count: keyCounts[k] }; });
    var warnings = [];
    if (stats.maxDepth > 10) warnings.push('العمق ' + stats.maxDepth + ' مستوى — التداخل العميق بيصعّب القراءة والاستعلام، فكّر في التسطيح.');
    if (minBytes > 100000) warnings.push('الحجم المصغّر فوق 100KB — فكّر في تقسيم الرد (Pagination) أو ضغط gzip/brotli على الخادم.');
    if (stats.nulls > 0 && stats.nulls > stats.strings) warnings.push('قيم null أكتر من النصوص — راجع إن الحقول الفاضية مقصودة ومش غياب بيانات.');
    return { bytes: bytes, minifiedBytes: minBytes, gzipEstimateNote: 'الحجم بعد الضغط بيختلف حسب المحتوى — الأرقام هنا قبل أي ضغط.',
      rootType: Array.isArray(data) ? 'مصفوفة' : (data && typeof data === 'object' ? 'كائن' : typeof data),
      stats: stats, topKeys: topKeys, warnings: warnings };
  }

  /* ---- Protobuf schema -> TypeScript (simplified) ---- */
  function protobufToTypescript(text) {
    var s = capText(text, 'مخطط Protobuf', 200000)
      .replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    var TYPE_MAP = { double: 'number', float: 'number', int32: 'number', sint32: 'number',
      sfixed32: 'number', uint32: 'number', fixed32: 'number', int64: 'string', sint64: 'string',
      sfixed64: 'string', uint64: 'string', fixed64: 'string', bool: 'boolean',
      string: 'string', bytes: 'Uint8Array' };
    var warnings = [], blocks = [];
    function extractBlocks(keyword) {
      var out = [], re = new RegExp('\\b' + keyword + '\\s+([A-Za-z_][\\w]*)\\s*\\{', 'g'), m;
      while ((m = re.exec(s)) !== null) {
        var depth = 1, i = re.lastIndex;
        while (i < s.length && depth > 0) {
          if (s[i] === '{') depth++; else if (s[i] === '}') depth--;
          i++;
        }
        if (depth !== 0) err('أقواس ' + keyword + ' «' + m[1] + '» مش متوازنة.');
        out.push({ name: m[1], body: s.slice(re.lastIndex, i - 1) });
        re.lastIndex = i;
      }
      return out;
    }
    var enums = extractBlocks('enum');
    enums.forEach(function (en) {
      var values = [];
      en.body.split(';').forEach(function (part) {
        var vm = /^\s*([A-Za-z_][\w]*)\s*=\s*-?\d+/.exec(part);
        if (vm && vm[1] !== 'option' && vm[1] !== 'reserved') values.push(vm[1]);
      });
      if (!values.length) { warnings.push('الـenum «' + en.name + '» من غير قيم مفهومة — اتجاهل.'); return; }
      blocks.push('export type ' + en.name + ' =\n  | ' +
        values.map(function (v) { return "'" + v + "'"; }).join('\n  | ') + ';');
    });
    var messages = extractBlocks('message');
    if (!messages.length && !blocks.length) {
      err('ملقيتش أي message أو enum — الصق مخطط .proto زي: message User { string name = 1; int32 age = 2; }');
    }
    if (messages.length > 100) err('الرسائل كتير زيادة — الحد الأقصى 100 message للأداة دي.');
    messages.forEach(function (msg) {
      var body = msg.body;
      /* strip nested message/enum/oneof blocks from the field scan */
      body = body.replace(/\b(message|enum|oneof)\s+[A-Za-z_][\w]*\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g, function (whole, kind) {
        warnings.push('جوه «' + msg.name + '» فيه ' + kind + ' متداخل — التحويل المبسّط بيطلّعه لوحده لو كان message/enum، وحقول oneof محتاجة مراجعة يدوية.');
        return '';
      });
      var fields = [];
      body.split(';').forEach(function (part) {
        var line = part.trim();
        if (!line) return;
        if (/^(option|reserved|extensions|extend)\b/.test(line)) return;
        var fm = /^(repeated\s+|optional\s+|required\s+)?(map\s*<\s*([\w.]+)\s*,\s*([\w.]+)\s*>|[\w.]+)\s+([A-Za-z_][\w]*)\s*=\s*\d+/.exec(line);
        if (!fm) { warnings.push('سطر مش مفهوم في «' + msg.name + '» واتجاهل: «' + line.slice(0, 60) + '»'); return; }
        var label = (fm[1] || '').trim(), tsType;
        if (fm[3]) {
          tsType = 'Record<' + (TYPE_MAP[fm[3]] || fm[3].split('.').pop()) + ', ' +
            (TYPE_MAP[fm[4]] || fm[4].split('.').pop()) + '>';
        } else {
          var base = fm[2].split('.').pop();
          tsType = TYPE_MAP[base] || base;
          if (['int64', 'uint64', 'sint64', 'fixed64', 'sfixed64'].indexOf(base) >= 0) {
            warnings.push('الحقل «' + fm[5] + '» نوعه ' + base + ' واتحوّل لـstring عشان دقة JavaScript — لو مكتبتك بتستخدم bigint عدّله يدويًا.');
          }
        }
        var optional = label === 'optional' ? '?' : '';
        var arr = label === 'repeated' ? '[]' : '';
        fields.push('  ' + fm[5] + optional + ': ' + tsType + arr + ';');
      });
      blocks.push('export interface ' + msg.name + ' {\n' +
        (fields.length ? fields.join('\n') : '  /* مفيش حقول مفهومة */') + '\n}');
    });
    return { typescript: blocks.join('\n\n'), messages: messages.length, enums: enums.length, warnings: warnings };
  }

  /* ---- CSS compatibility checker (declared feature list) ---- */
  function cssCompatibilityCheck(text) {
    var s = capText(text, 'كود CSS', 200000);
    if (!/[{};]/.test(s)) err('ده مش شكله كود CSS — الصق قواعد زي: .card { display: flex; }');
    var FEATURES = [
      { name: ':has()', re: /:has\s*\(/g, note: 'محدد الأب — دعم حديث نسبيًا في المتصفحات الكبيرة.', fallback: 'بديل: كلاس يتحط من JavaScript على الأب، أو إعادة هيكلة المحدد.' },
      { name: '@container (Container Queries)', re: /@container\b/g, note: 'استعلامات حاوية — دعم حديث.', fallback: 'بديل: Media Queries على عرض الشاشة كحل أقدم.' },
      { name: 'تداخل القواعد (Nesting &)', re: /(^|\n)\s*&[.:#\s{]/g, note: 'تداخل CSS الأصلي — دعم حديث.', fallback: 'بديل: فك التداخل لقواعد مسطحة أو استخدم معالج زي Sass.' },
      { name: 'color-mix()', re: /color-mix\s*\(/g, note: 'خلط ألوان — دعم حديث.', fallback: 'بديل: قيمة لون محسوبة مسبقًا كـfallback قبل السطر.' },
      { name: 'oklch()/lab() ألوان', re: /\b(oklch|oklab|lab|lch)\s*\(/g, note: 'مساحات لون واسعة — دعم حديث.', fallback: 'بديل: سطر hex/rgb قبلها كمتصفحات أقدم هتتجاهل اللي مش فاهماه.' },
      { name: 'وحدات dvh/svh/lvh', re: /\b\d+(\.\d+)?(dvh|svh|lvh|dvw|svw|lvw)\b/g, note: 'وحدات شاشة ديناميكية للموبايل — دعم حديث.', fallback: 'بديل: سطر 100vh قبلها كـfallback.' },
      { name: 'aspect-ratio', re: /aspect-ratio\s*:/g, note: 'نسبة أبعاد — دعم واسع حاليًا بس أحدث من حيل الـpadding.', fallback: 'بديل قديم: padding-top بالنسبة المئوية.' },
      { name: 'subgrid', re: /subgrid/g, note: 'شبكة فرعية — دعم حديث ومش شامل.', fallback: 'بديل: إعادة تعريف أعمدة الشبكة في العنصر الابن.' },
      { name: '@layer', re: /@layer\b/g, note: 'طبقات تتابع — دعم حديث.', fallback: 'بديل: ترتيب الملفات والخصوصية يدويًا.' },
      { name: '@property', re: /@property\b/g, note: 'متغيرات مكتوبة النوع — دعم حديث وجزئي.', fallback: 'بديل: متغير CSS عادي من غير نوع، من غير تحريك سلس للقيمة.' },
      { name: 'text-wrap: balance/pretty', re: /text-wrap\s*:\s*(balance|pretty)/g, note: 'توازن سطور العناوين — دعم حديث.', fallback: 'تدهور آمن: المتصفح القديم هيتجاهلها والنص هيتلف عادي.' },
      { name: 'accent-color', re: /accent-color\s*:/g, note: 'تلوين عناصر النماذج الأصلية — دعم واسع حديث.', fallback: 'تدهور آمن: الشكل الافتراضي للمتصفح.' },
      { name: 'backdrop-filter', re: /backdrop-filter\s*:/g, note: 'فلتر خلفية (زجاجي) — محتاج بادئة -webkit- في Safari أقدم.', fallback: 'بديل: خلفية شبه شفافة من غير blur، وضيف -webkit-backdrop-filter.' },
      { name: 'خصائص منطقية (margin-inline…)', re: /\b(margin|padding|inset|border)-(inline|block)(-(start|end))?\s*:/g, note: 'خصائص اتجاه منطقية مفيدة للعربي/RTL — دعم واسع حديث.', fallback: 'بديل: left/right صريحة مع قواعد [dir=rtl].' },
      { name: ':focus-visible', re: /:focus-visible/g, note: 'حلقة تركيز للكيبورد بس — دعم واسع حديث.', fallback: 'بديل: :focus عادية (هتظهر مع الماوس كمان).' },
      { name: 'inset (اختصار)', re: /(^|[;{]\s*)inset\s*:/g, note: 'اختصار top/right/bottom/left — دعم واسع حديث.', fallback: 'بديل: الأربع خصائص منفصلة.' },
      { name: 'gap (في Flex/Grid)', re: /(^|[;{]\s*)(row-gap|column-gap|gap)\s*:/g, note: 'مسافات بين العناصر — في Grid قديمة، في Flex أحدث.', fallback: 'بديل Flex قديم: هوامش على العناصر.' },
      { name: 'clamp()/min()/max()', re: /\b(clamp|min|max)\s*\(/g, note: 'دوال قيم مرنة — دعم واسع حديث.', fallback: 'بديل: قيمة ثابتة + Media Queries.' },
      { name: 'scroll-timeline / view-timeline', re: /(scroll|view)-timeline\s*:/g, note: 'تحريك مرتبط بالتمرير — دعم جزئي حديث.', fallback: 'بديل: IntersectionObserver من JavaScript.' },
      { name: 'field-sizing', re: /field-sizing\s*:/g, note: 'حجم حقل تلقائي — دعم حديث جدًا وجزئي.', fallback: 'بديل: ضبط الحجم من JavaScript أو rows ثابتة.' }
    ];
    var findings = [];
    FEATURES.forEach(function (f) {
      var matches = s.match(f.re);
      if (matches) findings.push({ feature: f.name, count: matches.length, note: f.note, fallback: f.fallback });
    });
    return { findings: findings, checkedFeatures: FEATURES.length };
  }

  /* ---- .htaccess redirect generator ---- */
  function htaccessRedirectGenerate(text, forceHttps, forceWww) {
    var s = capText(text, 'قائمة التحويلات', 100000);
    var lines = s.split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l && l[0] !== '#'; });
    if (!lines.length) err('اكتب تحويل واحد على الأقل — كل سطر: /old-path https://example.com/new-path 301');
    if (lines.length > 500) err('التحويلات كتير زيادة — الحد الأقصى 500 تحويل للأداة دي.');
    var rules = [], warnings = [], seen = {};
    lines.forEach(function (line, idx) {
      var parts = line.split(/[\s,]+/).filter(Boolean);
      if (parts.length < 2 || parts.length > 3) {
        err('السطر ' + (idx + 1) + ' مش مفهوم: «' + line.slice(0, 60) + '» — الصيغة: /old /new 301');
      }
      var from = parts[0], to = parts[1], code = parts[2] || '301';
      if (['301', '302', '307', '308', '410'].indexOf(code) < 0) {
        err('كود التحويل في السطر ' + (idx + 1) + ' لازم يكون 301 أو 302 أو 307 أو 308 أو 410 — مش «' + code + '».');
      }
      if (!/^\//.test(from)) {
        try { from = new URL(from).pathname; }
        catch (e) { err('المسار القديم في السطر ' + (idx + 1) + ' لازم يبدأ بـ/ أو يكون رابط كامل: «' + parts[0] + '»'); }
      }
      if (/[?#]/.test(from)) warnings.push('السطر ' + (idx + 1) + ': المسار القديم فيه ? أو # — قاعدة Redirect بتطابق المسار بس، مش الـQuery String.');
      from = from.split(/[?#]/)[0];
      if (!/^(\/|https?:\/\/)/.test(to) && code !== '410') {
        err('الوجهة في السطر ' + (idx + 1) + ' لازم تبدأ بـ/ أو http(s):// — «' + to + '»');
      }
      if (seen[from]) warnings.push('المسار «' + from + '» متكرر — Apache بيطبّق أول قاعدة مطابقة، فاللي بعدها مش هيشتغل.');
      seen[from] = true;
      if (from === to) err('السطر ' + (idx + 1) + ': التحويل من «' + from + '» لنفسه هيعمل حلقة لا نهائية.');
      var enc = function (p) { return p.replace(/ /g, '%20'); };
      rules.push(code === '410' ? 'Redirect 410 ' + enc(from)
        : 'Redirect ' + code + ' ' + enc(from) + ' ' + enc(to));
    });
    var out = ['# Redirects — generated by AI BOX (review before deploying)', 'RewriteEngine On'];
    var fh = forceHttps === true || forceHttps === 'yes';
    var fw = String(forceWww || 'keep');
    if (fw !== 'keep' && fw !== 'www' && fw !== 'non-www') err('خيار www لازم يكون keep أو www أو non-www.');
    if (fh) out.push('RewriteCond %{HTTPS} off', 'RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]');
    if (fw === 'www') out.push('RewriteCond %{HTTP_HOST} !^www\\. [NC]', 'RewriteRule ^(.*)$ https://www.%{HTTP_HOST}%{REQUEST_URI} [L,R=301]');
    if (fw === 'non-www') out.push('RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]', 'RewriteRule ^(.*)$ https://%1%{REQUEST_URI} [L,R=301]');
    out.push.apply(out, rules);
    return { htaccess: out.join('\n') + '\n', count: rules.length, warnings: warnings };
  }

  /* ---- YAML <-> TOML (simplified subsets) ---- */
  function dev400YamlScalar(raw) {
    var v = String(raw).trim();
    if (v === '' || v === '~' || v === 'null') return null;
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^-?\d+$/.test(v)) return parseInt(v, 10);
    if (/^-?\d+\.\d+([eE][+-]?\d+)?$/.test(v)) return parseFloat(v);
    if ((v[0] === '"' && v[v.length - 1] === '"') || (v[0] === "'" && v[v.length - 1] === "'")) {
      var inner = v.slice(1, -1);
      return v[0] === '"' ? inner.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\')
                          : inner.replace(/''/g, "'");
    }
    if (v[0] === '[' && v[v.length - 1] === ']') {
      var innerList = v.slice(1, -1).trim();
      return innerList ? innerList.split(',').map(function (x) { return dev400YamlScalar(x); }) : [];
    }
    if (/^[&*!|>]/.test(v)) err('قيمة YAML فيها مرساة/وسم/نص متعدد الأسطر («' + v.slice(0, 30) + '») — التحويل المبسّط مش بيدعمها.');
    return v;
  }
  function dev400ParseYaml(text) {
    var rawLines = String(text).replace(/\r\n/g, '\n').split('\n');
    var lines = [];
    rawLines.forEach(function (line, idx) {
      if (/^\t/.test(line) || /^ +\t/.test(line)) err('السطر ' + (idx + 1) + ' فيه Tab — YAML بيستخدم مسافات بس للمسافة البادئة.');
      var stripped = line.replace(/\s+#.*$/, '');
      if (!stripped.trim() || stripped.trim() === '---') return;
      var indent = /^ */.exec(stripped)[0].length;
      lines.push({ indent: indent, content: stripped.trim(), no: idx + 1 });
    });
    if (!lines.length) err('ملقيتش محتوى YAML — مثال:\nname: app\nport: 3000');
    var pos = 0;
    function parseBlock(indent) {
      if (pos >= lines.length) return null;
      if (lines[pos].content.indexOf('- ') === 0 || lines[pos].content === '-') {
        var arr = [];
        while (pos < lines.length && lines[pos].indent === indent &&
               (lines[pos].content.indexOf('- ') === 0 || lines[pos].content === '-')) {
          var item = lines[pos].content.replace(/^-\s*/, '');
          var no = lines[pos].no;
          pos++;
          if (item === '') {
            arr.push(pos < lines.length && lines[pos].indent > indent ? parseBlock(lines[pos].indent) : null);
          } else if (/^[^:\[\]{},]+:\s/.test(item) || /^[^:\[\]{},]+:$/.test(item)) {
            err('السطر ' + no + ': قائمة كائنات YAML (‏- key: value) بره نطاق التحويل المبسّط — حوّلها يدويًا أو بسّط البنية.');
          } else arr.push(dev400YamlScalar(item));
        }
        return arr;
      }
      var obj = {};
      while (pos < lines.length && lines[pos].indent === indent) {
        var line = lines[pos];
        var m = /^([^:\n]+?):(?:\s+(.*))?$/.exec(line.content);
        if (!m) err('السطر ' + line.no + ' مش مفهوم كـYAML مبسّط: «' + line.content.slice(0, 60) + '» — الصيغة: key: value');
        var key = m[1].trim().replace(/^["']|["']$/g, '');
        pos++;
        if (m[2] != null && m[2] !== '') obj[key] = dev400YamlScalar(m[2]);
        else if (pos < lines.length && lines[pos].indent > indent) obj[key] = parseBlock(lines[pos].indent);
        else if (pos < lines.length && lines[pos].indent === indent &&
                 (lines[pos].content.indexOf('- ') === 0)) obj[key] = parseBlock(indent);
        else obj[key] = null;
      }
      return obj;
    }
    var result = parseBlock(lines[0].indent);
    if (pos < lines.length) err('السطر ' + lines[pos].no + ' مسافته البادئة مش متسقة مع اللي قبله — راجع المحاذاة.');
    return result;
  }
  function dev400TomlScalar(raw) {
    var v = String(raw).trim();
    if (v === 'true') return true;
    if (v === 'false') return false;
    if (/^-?\d[\d_]*$/.test(v)) return parseInt(v.replace(/_/g, ''), 10);
    if (/^-?\d[\d_]*\.\d+([eE][+-]?\d+)?$/.test(v)) return parseFloat(v.replace(/_/g, ''));
    if (v[0] === '"' && v[v.length - 1] === '"') {
      try { return JSON.parse(v); } catch (e) { err('نص TOML غير صالح: «' + v.slice(0, 40) + '»'); }
    }
    if (v[0] === "'" && v[v.length - 1] === "'") return v.slice(1, -1);
    if (v[0] === '[' && v[v.length - 1] === ']') {
      var inner = v.slice(1, -1).trim();
      if (!inner) return [];
      var parts = [], cur = '', inStr = null;
      for (var i = 0; i < inner.length; i++) {
        var ch = inner[i];
        if (inStr) { cur += ch; if (ch === inStr && inner[i - 1] !== '\\') inStr = null; }
        else if (ch === '"' || ch === "'") { inStr = ch; cur += ch; }
        else if (ch === ',') { parts.push(cur); cur = ''; }
        else cur += ch;
      }
      if (cur.trim()) parts.push(cur);
      return parts.map(function (p) { return dev400TomlScalar(p); });
    }
    if (v[0] === '{') err('جداول TOML المدمجة { } بره نطاق التحويل المبسّط — اكتبها كقسم [section].');
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v; /* date kept as string, noted by caller */
    err('قيمة TOML غير مفهومة: «' + v.slice(0, 40) + '» — المدعوم: نصوص وأرقام وtrue/false ومصفوفات.');
  }
  function dev400ParseToml(text) {
    var root = {}, current = root;
    String(text).replace(/\r\n/g, '\n').split('\n').forEach(function (line, idx) {
      var stripped = line.replace(/(^|\s)#.*$/, '').trim();
      if (!stripped) return;
      if (/^\[\[/.test(stripped)) err('السطر ' + (idx + 1) + ': جداول المصفوفات [[ ]] بره نطاق التحويل المبسّط.');
      var sec = /^\[([A-Za-z0-9_.\-"']+)\]$/.exec(stripped);
      if (sec) {
        current = root;
        sec[1].split('.').forEach(function (part) {
          var key = part.trim().replace(/^["']|["']$/g, '');
          if (!current[key] || typeof current[key] !== 'object' || Array.isArray(current[key])) current[key] = {};
          current = current[key];
        });
        return;
      }
      var kv = /^([A-Za-z0-9_-]+|"[^"]+"|'[^']+')\s*=\s*(.+)$/.exec(stripped);
      if (!kv) err('السطر ' + (idx + 1) + ' مش مفهوم كـTOML مبسّط: «' + stripped.slice(0, 60) + '» — الصيغة: key = value أو [section]');
      var key = kv[1].replace(/^["']|["']$/g, '');
      current[key] = dev400TomlScalar(kv[2]);
    });
    if (!Object.keys(root).length) err('ملقيتش محتوى TOML — مثال:\nname = "app"\nport = 3000');
    return root;
  }
  function dev400EmitToml(obj, path, out, warnings) {
    var scalars = [], tables = [];
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) tables.push(k);
      else scalars.push(k);
    });
    if (path.length && (scalars.length || !tables.length)) out.push('[' + path.join('.') + ']');
    scalars.forEach(function (k) {
      var v = obj[k];
      var key = /^[A-Za-z0-9_-]+$/.test(k) ? k : JSON.stringify(k);
      if (v === null) { warnings.push('المفتاح «' + k + '» قيمته null وTOML مفيهوش null — اتكتب كنص فاضي، راجعه.'); out.push(key + ' = ""'); }
      else if (Array.isArray(v)) {
        if (v.some(function (x) { return x && typeof x === 'object'; })) {
          err('المفتاح «' + k + '» مصفوفة كائنات — تحويلها لـTOML محتاج [[جداول مصفوفات]] وده بره النطاق المبسّط.');
        }
        out.push(key + ' = [' + v.map(function (x) {
          return typeof x === 'string' ? JSON.stringify(x) : String(x);
        }).join(', ') + ']');
      }
      else if (typeof v === 'string') out.push(key + ' = ' + JSON.stringify(v));
      else out.push(key + ' = ' + String(v));
    });
    if (scalars.length && tables.length) out.push('');
    tables.forEach(function (k, i) {
      dev400EmitToml(obj[k], path.concat([k]), out, warnings);
      if (i < tables.length - 1) out.push('');
    });
  }
  function dev400EmitYaml(obj, indent, out) {
    Object.keys(obj).forEach(function (k) {
      var v = obj[k], pad = indent;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        out.push(pad + k + ':');
        dev400EmitYaml(v, indent + '  ', out);
      } else if (Array.isArray(v)) {
        if (!v.length) out.push(pad + k + ': []');
        else {
          out.push(pad + k + ':');
          v.forEach(function (item) {
            if (item && typeof item === 'object') err('مصفوفة كائنات في «' + k + '» بره نطاق التحويل المبسّط.');
            out.push(pad + '  - ' + dev400YamlOutScalar(item));
          });
        }
      } else out.push(pad + k + ': ' + dev400YamlOutScalar(v));
    });
  }
  function dev400YamlOutScalar(v) {
    if (v === null) return 'null';
    if (typeof v === 'string') {
      return (/^[\w .\/@-]+$/.test(v) && !/^(true|false|null|\d)/.test(v)) ? v : JSON.stringify(v);
    }
    return String(v);
  }
  function yamlTomlConvert(text, direction) {
    var dir = String(direction || 'yaml-to-toml');
    if (['yaml-to-toml', 'toml-to-yaml'].indexOf(dir) < 0) err('اختر اتجاه التحويل: YAML إلى TOML أو العكس.');
    var s = capText(text, dir === 'yaml-to-toml' ? 'YAML' : 'TOML', 200000);
    var warnings = [], out = [];
    if (dir === 'yaml-to-toml') {
      var data = dev400ParseYaml(s);
      if (!data || typeof data !== 'object' || Array.isArray(data)) err('جذر YAML لازم يكون كائن مفاتيح وقيم عشان يتحول لـTOML.');
      dev400EmitToml(data, [], out, warnings);
      return { output: out.join('\n') + '\n', warnings: warnings, direction: dir };
    }
    var tomlData = dev400ParseToml(s);
    dev400EmitYaml(tomlData, '', out);
    return { output: out.join('\n') + '\n', warnings: warnings, direction: dir };
  }

  /* ---- broken internal links checker (two lists) ---- */
  function brokenInternalLinksCheck(pagesText, linksText) {
    function normalize(raw) {
      var p = String(raw).trim();
      if (!p || p[0] === '#' || /^(mailto:|tel:|javascript:|data:)/i.test(p)) return null;
      if (/^https?:\/\//i.test(p)) {
        try { p = new URL(p).pathname; } catch (e) { return null; }
      }
      p = p.split(/[?#]/)[0];
      if (!p) return '/';
      if (p[0] !== '/') p = '/' + p;
      try { p = decodeURIComponent(p); } catch (e) { /* keep as-is */ }
      p = p.replace(/\/{2,}/g, '/');
      if (p.length > 1) p = p.replace(/\/$/, '');
      if (/\/index\.html?$/i.test(p)) p = p.replace(/\/index\.html?$/i, '') || '/';
      return p;
    }
    var pageLines = capText(pagesText, 'قائمة الصفحات الموجودة', 200000)
      .split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    if (!pageLines.length) err('اكتب قائمة الصفحات الموجودة — كل مسار في سطر، زي /about');
    if (pageLines.length > 5000) err('قائمة الصفحات طويلة زيادة — الحد الأقصى 5,000 سطر.');
    var pages = {};
    pageLines.forEach(function (l) { var n = normalize(l); if (n) pages[n] = true; });
    if (!Object.keys(pages).length) err('ملقيتش مسارات صالحة في قائمة الصفحات.');
    var linkRaw = capText(linksText, 'قائمة الروابط', 200000);
    var candidates = [];
    var hrefRe = /href\s*=\s*["']([^"']+)["']/gi, hm;
    while ((hm = hrefRe.exec(linkRaw)) !== null) candidates.push(hm[1]);
    if (!candidates.length) {
      candidates = linkRaw.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    }
    if (!candidates.length) err('اكتب قائمة الروابط الداخلية — كل رابط في سطر، أو الصق HTML وهنطلع الـhref منه.');
    if (candidates.length > 5000) err('قائمة الروابط طويلة زيادة — الحد الأقصى 5,000 رابط.');
    var ok = [], broken = [], skipped = 0, seen = {}, duplicates = [];
    candidates.forEach(function (raw) {
      var n = normalize(raw);
      if (n === null) { skipped++; return; }
      if (seen[n]) { duplicates.push(n); return; }
      seen[n] = true;
      if (pages[n]) ok.push(n); else broken.push(n);
    });
    return { ok: ok, broken: broken, duplicates: duplicates, skipped: skipped,
      pagesCount: Object.keys(pages).length, linksCount: ok.length + broken.length };
  }

  /* ---- UUID v5 (namespace + name, SHA-1 via Web Crypto) ---- */
  function uuidV5Generate(namespace, name) {
    try {
      var PRESETS = {
        dns: '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
        url: '6ba7b811-9dad-11d1-80b4-00c04fd430c8',
        oid: '6ba7b812-9dad-11d1-80b4-00c04fd430c8',
        x500: '6ba7b814-9dad-11d1-80b4-00c04fd430c8'
      };
      var nsRaw = String(namespace || 'dns').trim().toLowerCase();
      var ns = PRESETS[nsRaw] || nsRaw;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(ns)) {
        err('النطاق (Namespace) لازم يكون dns أو url أو oid أو x500، أو UUID صالح بصيغة xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.');
      }
      var n = needText(name, 'الاسم اللي هيتولد منه الـUUID');
      if (n.length > 1000) err('الاسم طويل زيادة — الحد الأقصى 1,000 حرف.');
      var subtle = typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null;
      if (!subtle) err('المتصفح مش موفّر Web Crypto هنا — جرّب الأداة من رابط HTTPS على متصفح حديث.');
      var nsBytes = new Uint8Array(16);
      ns.replace(/-/g, '').match(/.{2}/g).forEach(function (hex, i) { nsBytes[i] = parseInt(hex, 16); });
      var nameBytes = new TextEncoder().encode(n);
      var data = new Uint8Array(nsBytes.length + nameBytes.length);
      data.set(nsBytes); data.set(nameBytes, nsBytes.length);
      return subtle.digest('SHA-1', data).then(function (buffer) {
        var b = new Uint8Array(buffer).slice(0, 16);
        b[6] = (b[6] & 0x0f) | 0x50; /* version 5 */
        b[8] = (b[8] & 0x3f) | 0x80; /* variant */
        var hex = Array.prototype.map.call(b, function (x) {
          return (x < 16 ? '0' : '') + x.toString(16);
        }).join('');
        return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' +
          hex.slice(16, 20) + '-' + hex.slice(20);
      });
    } catch (e) {
      return Promise.reject(e);
    }
  }

  /* ---- ANSI terminal colors ---- */
  function ansiColorConvert(input, mode) {
    var m = String(mode || 'to-codes');
    if (['to-codes', 'strip', 'parse'].indexOf(m) < 0) err('اختر وضع ANSI: توليد أكواد لون، أو إزالة الأكواد، أو تحليلها.');
    var s = capText(input, m === 'to-codes' ? 'اللون' : 'النص', 100000);
    var ESC = '\u001b';
    if (m === 'strip') {
      var stripped = s.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '')
        .replace(/\\(x1b|e|033)\[[0-9;]*[A-Za-z]/gi, '');
      return { output: stripped, removed: (s.match(/\u001b\[[0-9;]*[A-Za-z]/g) || []).length +
        (s.match(/\\(x1b|e|033)\[[0-9;]*[A-Za-z]/gi) || []).length, details: [] };
    }
    if (m === 'parse') {
      var found = [], re = /(?:\u001b|\\x1b|\\e|\\033)\[([0-9;]*)m/gi, mm;
      var NAMES = { 0: 'إعادة تعيين (Reset)', 1: 'عريض (Bold)', 2: 'خافت (Dim)', 3: 'مائل (Italic)',
        4: 'تحته خط (Underline)', 7: 'عكس الألوان (Reverse)', 30: 'أسود', 31: 'أحمر', 32: 'أخضر',
        33: 'أصفر', 34: 'أزرق', 35: 'أرجواني', 36: 'سماوي', 37: 'أبيض', 39: 'لون افتراضي',
        40: 'خلفية سوداء', 41: 'خلفية حمراء', 42: 'خلفية خضراء', 43: 'خلفية صفراء',
        44: 'خلفية زرقاء', 45: 'خلفية أرجوانية', 46: 'خلفية سماوية', 47: 'خلفية بيضاء',
        90: 'رمادي فاتح', 91: 'أحمر فاتح', 92: 'أخضر فاتح', 93: 'أصفر فاتح', 94: 'أزرق فاتح',
        95: 'أرجواني فاتح', 96: 'سماوي فاتح', 97: 'أبيض ساطع' };
      while ((mm = re.exec(s)) !== null && found.length < 100) {
        var codes = mm[1] === '' ? [0] : mm[1].split(';').map(Number);
        var meanings = [];
        for (var i = 0; i < codes.length; i++) {
          if ((codes[i] === 38 || codes[i] === 48) && codes[i + 1] === 2) {
            meanings.push((codes[i] === 38 ? 'لون نص RGB' : 'لون خلفية RGB') +
              ' (' + codes.slice(i + 2, i + 5).join(', ') + ')');
            i += 4;
          } else if ((codes[i] === 38 || codes[i] === 48) && codes[i + 1] === 5) {
            meanings.push((codes[i] === 38 ? 'لون نص' : 'لون خلفية') + ' 256 رقم ' + codes[i + 2]);
            i += 2;
          } else meanings.push(NAMES[codes[i]] || ('كود ' + codes[i]));
        }
        found.push({ sequence: '\\x1b[' + mm[1] + 'm', meanings: meanings });
      }
      if (!found.length) err('ملقيتش أكواد ANSI لونية في النص — الصق نص فيه تسلسلات زي \\x1b[31m أو أكواد حقيقية من مخرجات الطرفية.');
      return { output: found.map(function (f) { return f.sequence + '  ←  ' + f.meanings.join(' + '); }).join('\n'),
        details: found };
    }
    /* to-codes */
    var BASIC = { black: 30, red: 31, green: 32, yellow: 33, blue: 34, magenta: 35, cyan: 36, white: 37,
      gray: 90, grey: 90, 'bright-red': 91, 'bright-green': 92, 'bright-yellow': 93,
      'bright-blue': 94, 'bright-magenta': 95, 'bright-cyan': 96, 'bright-white': 97 };
    var v = s.trim().toLowerCase();
    var fg, bg, label;
    if (BASIC[v] != null) {
      fg = BASIC[v]; bg = fg + 10; label = v;
    } else {
      var hex = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/.exec(v);
      var rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(v);
      var r, g, b;
      if (hex) {
        var h = hex[1].length === 3 ? hex[1].split('').map(function (c) { return c + c; }).join('') : hex[1];
        r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
      } else if (rgb) {
        r = Number(rgb[1]); g = Number(rgb[2]); b = Number(rgb[3]);
        if (r > 255 || g > 255 || b > 255) err('قيم RGB لازم تكون بين 0 و255.');
      } else {
        err('اللون غير مفهوم: «' + input + '» — اكتب اسم زي red أو bright-green، أو Hex زي #e94560، أو rgb(233,69,96).');
      }
      fg = '38;2;' + r + ';' + g + ';' + b;
      bg = '48;2;' + r + ';' + g + ';' + b;
      label = 'RGB(' + r + ', ' + g + ', ' + b + ')';
    }
    var lines = [
      'اللون: ' + label,
      '',
      'لون نص:      \\x1b[' + fg + 'm',
      'لون خلفية:   \\x1b[' + bg + 'm',
      'عريض + لون:  \\x1b[1;' + fg + 'm',
      'إعادة تعيين: \\x1b[0m',
      '',
      'مثال JavaScript:',
      "console.log('\\x1b[" + fg + "mنص ملوّن\\x1b[0m');",
      '',
      'مثال Bash:',
      "echo -e '\\033[" + fg + "mنص ملوّن\\033[0m'"
    ];
    return { output: lines.join('\n'), foreground: '\\x1b[' + fg + 'm',
      background: '\\x1b[' + bg + 'm', sample: ESC + '[' + fg + 'mنص ملوّن' + ESC + '[0m', details: [] };
  }

  /* ---- Regex ReDoS risk checker (approximate, static only) ---- */
  function regexRedosCheck(pattern) {
    var p = needText(pattern, 'النمط (Pattern)');
    if (p.length > 1000) err('النمط طويل زيادة — الحد الأقصى 1,000 حرف للفحص.');
    try { new RegExp(p); }
    catch (e) { err('النمط غير صالح أصلًا — راجع الأقواس والرموز الخاصة قبل فحص الخطر.'); }
    var findings = [], score = 0;
    function add(level, points, message) {
      findings.push({ level: level, message: message }); score += points;
    }
    /* nested quantifiers: quantified group whose body contains a quantifier */
    var groupRe = /\((?:\?[:=!<][^)]*)?([^()]*)\)([+*]|\{\d+,?\d*\})/g, gm;
    while ((gm = groupRe.exec(p)) !== null) {
      var body = gm[1];
      if (/[+*]|\{\d+,?\d*\}/.test(body.replace(/\\./g, '').replace(/\[[^\]]*\]/g, ''))) {
        add('عالي', 50, 'كمّي متداخل: المجموعة «' + gm[0] + '» جواها كمّي تاني — دي أشهر صيغة بتسبب تراجع كارثي (Catastrophic Backtracking) مع مدخلات قريبة من المطابقة ومش كاملة.');
      }
      if (body.indexOf('|') >= 0) {
        var alts = body.split('|').map(function (a) { return a.replace(/\\(.)/g, '$1'); });
        var overlap = alts.some(function (a, i) {
          return alts.some(function (b, j) { return i !== j && a && b.indexOf(a) === 0; });
        });
        if (overlap) add('عالي', 40, 'بدائل متداخلة جوه مجموعة مكررة «' + gm[0] + '» — نفس النص ممكن يتقسم بكذا طريقة، وده بيضاعف التراجع.');
        else add('متوسط', 15, 'مجموعة بدائل مكررة «' + gm[0] + '» — راجع إن البدائل متميزة ومش متداخلة.');
      }
    }
    if (/(\.\*){2,}|(\.\+){2,}/.test(p)) {
      add('متوسط', 25, 'فيه .* أو .+ متكررة ورا بعض — المحرك بيجرّب تقسيمات كتير للنص بينهم. حدّد اللي بتدور عليه بدقة أكتر.');
    }
    if (/\\[1-9]/.test(p) && /[+*]/.test(p)) {
      add('متوسط', 15, 'فيه مرجع خلفي (Backreference) مع كمّيات — التركيبة دي مكلفة وممكن تتراجع كتير.');
    }
    var bigRange = /\{(\d+),(\d+)\}/g, bm;
    while ((bm = bigRange.exec(p)) !== null) {
      if (Number(bm[2]) - Number(bm[1]) > 100) {
        add('منخفض', 5, 'مدى تكرار واسع «' + bm[0] + '» — مش خطر لوحده، بس مع تراجع ممكن يكلف.');
      }
    }
    if (/^(\^)?(\.\*|\.\+)/.test(p) && !/\$$/.test(p)) {
      add('منخفض', 5, 'النمط بيبدأ بـ.* أو .+ ومش مربوط بنهاية — على نصوص طويلة البحث بيبقى أبطأ.');
    }
    var risk = score >= 40 ? 'عالي' : score >= 15 ? 'متوسط' : 'منخفض';
    if (!findings.length) {
      findings.push({ level: 'منخفض', message: 'مفيش أنماط خطر معروفة في الفحص الثابت ده — بس ده مش ضمان أمان كامل، جرّب النمط على مدخلات طويلة قريبة من المطابقة قبل الإنتاج.' });
    }
    return { risk: risk, score: score, findings: findings };
  }

  /* ---- GraphQL schema from JSON sample (simplified) ---- */
  function graphqlSchemaFromJson(text, rootName) {
    var data = jsonParseFriendly(capText(text, 'عينة JSON', 500000));
    if (!data || typeof data !== 'object') err('عينة JSON لازم تكون كائن أو مصفوفة كائنات عشان نستنتج منها Schema.');
    var root = dev400Pascal(rootName || 'Root');
    var types = {}, order = [], warnings = [];
    function scalarType(key, v) {
      if (key === 'id' || /_id$/.test(key) || key === 'uuid') return 'ID';
      if (typeof v === 'string') return 'String';
      if (typeof v === 'boolean') return 'Boolean';
      if (typeof v === 'number') return Number.isInteger(v) ? 'Int' : 'Float';
      return 'String';
    }
    function inferObject(name, samples) {
      var fields = {}, fieldOrder = [];
      samples.forEach(function (sample) {
        Object.keys(sample).forEach(function (key) {
          if (!/^[A-Za-z_][\w]*$/.test(key)) {
            warnings.push('المفتاح «' + key + '» مش اسم حقل GraphQL صالح — اتجاهل، سمّيه بحروف وأرقام وشرطة سفلية.');
            return;
          }
          if (!fields[key]) { fields[key] = { values: [], present: 0 }; fieldOrder.push(key); }
          fields[key].present++;
          if (sample[key] !== null && sample[key] !== undefined) fields[key].values.push(sample[key]);
        });
      });
      var lines = fieldOrder.map(function (key) {
        var f = fields[key];
        var required = f.present === samples.length && f.values.length === samples.length;
        var bang = required ? '!' : '';
        if (!f.values.length) {
          warnings.push('الحقل «' + key + '» قيمته null في العينة — افترضنا String، عدّله يدويًا.');
          return '  ' + key + ': String';
        }
        var first = f.values[0];
        if (Array.isArray(first)) {
          var items = [];
          f.values.forEach(function (arr) { items.push.apply(items, arr); });
          if (!items.length) {
            warnings.push('الحقل «' + key + '» مصفوفة فاضية في العينة — افترضنا [String]، عدّله يدويًا.');
            return '  ' + key + ': [String]' + bang;
          }
          if (items[0] && typeof items[0] === 'object' && !Array.isArray(items[0])) {
            var childName = dev400Pascal(key.replace(/s$/, ''));
            inferObject(childName, items.filter(function (x) { return x && typeof x === 'object'; }));
            return '  ' + key + ': [' + childName + '!]' + bang;
          }
          return '  ' + key + ': [' + scalarType(key, items[0]) + '!]' + bang;
        }
        if (first && typeof first === 'object') {
          var nestedName = dev400Pascal(key);
          inferObject(nestedName, f.values.filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x); }));
          return '  ' + key + ': ' + nestedName + bang;
        }
        var kinds = {};
        f.values.forEach(function (v) { kinds[scalarType(key, v)] = true; });
        if (kinds.Int && kinds.Float) { delete kinds.Int; }
        var kindList = Object.keys(kinds);
        if (kindList.length > 1) {
          warnings.push('الحقل «' + key + '» أنواعه مختلفة في العينة (' + kindList.join('، ') + ') — اخترنا ' + kindList[0] + '، راجعه.');
        }
        return '  ' + key + ': ' + kindList[0] + bang;
      });
      if (!types[name]) order.push(name);
      types[name] = 'type ' + name + ' {\n' + lines.join('\n') + '\n}';
    }
    if (Array.isArray(data)) {
      var objs = data.filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x); });
      if (!objs.length) err('المصفوفة مفيهاش كائنات — الصق كائن JSON أو مصفوفة كائنات.');
      inferObject(root, objs);
    } else inferObject(root, [data]);
    return { schema: order.map(function (n) { return types[n]; }).join('\n\n'),
      types: order.slice(), warnings: warnings };
  }

  /* ---- SQL CREATE TABLE -> Prisma model (simplified) ---- */
  function sqlToPrismaModel(text) {
    var s = capText(text, 'جملة CREATE TABLE', 100000)
      .replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    var head = /create\s+table\s+(?:if\s+not\s+exists\s+)?("[^"]+"|`[^`]+`|\[[^\]]+\]|[\w.]+)\s*\(/i.exec(s);
    if (!head) err('ملقيتش CREATE TABLE — الصق جملة زي: CREATE TABLE users (id INT PRIMARY KEY, name VARCHAR(100) NOT NULL);');
    var table = head[1].replace(/^["`[]|["`\]]$/g, '').split('.').pop();
    var start = head.index + head[0].length, depth = 1, i = start, inStr = null;
    while (i < s.length && depth > 0) {
      var ch = s[i];
      if (inStr) { if (ch === inStr) { if (s[i + 1] === inStr) i++; else inStr = null; } }
      else if (ch === "'" || ch === '"') inStr = ch;
      else if (ch === '(') depth++;
      else if (ch === ')') depth--;
      i++;
    }
    if (depth !== 0) err('الأقواس مش متوازنة في جملة CREATE TABLE.');
    var body = s.slice(start, i - 1);
    var parts = [], cur = '', d = 0, q = null;
    for (var k = 0; k < body.length; k++) {
      var c = body[k];
      if (q) { cur += c; if (c === q) { if (body[k + 1] === q) { cur += body[++k]; } else q = null; } }
      else if (c === "'" || c === '"') { q = c; cur += c; }
      else if (c === '(') { d++; cur += c; }
      else if (c === ')') { d--; cur += c; }
      else if (c === ',' && d === 0) { parts.push(cur); cur = ''; }
      else cur += c;
    }
    if (cur.trim()) parts.push(cur);
    var TYPE_MAP = { int: 'Int', integer: 'Int', smallint: 'Int', tinyint: 'Int', mediumint: 'Int',
      serial: 'Int', bigint: 'BigInt', bigserial: 'BigInt', decimal: 'Decimal', numeric: 'Decimal',
      float: 'Float', double: 'Float', real: 'Float', varchar: 'String', char: 'String',
      text: 'String', tinytext: 'String', mediumtext: 'String', longtext: 'String',
      nvarchar: 'String', nchar: 'String', uuid: 'String', boolean: 'Boolean', bool: 'Boolean',
      date: 'DateTime', datetime: 'DateTime', timestamp: 'DateTime', timestamptz: 'DateTime',
      json: 'Json', jsonb: 'Json', blob: 'Bytes', bytea: 'Bytes' };
    var warnings = [], columns = [], pkCols = [];
    parts.forEach(function (part) {
      var def = part.trim();
      if (!def) return;
      var pkTable = /^primary\s+key\s*\(([^)]+)\)/i.exec(def);
      if (pkTable) {
        pkTable[1].split(',').forEach(function (col) {
          pkCols.push(col.trim().replace(/^["`[]|["`\]]$/g, ''));
        });
        return;
      }
      if (/^foreign\s+key/i.test(def)) {
        warnings.push('مفتاح خارجي اتجاهل في التحويل المبسّط — ضيف العلاقة (relation) يدويًا في Prisma: «' + def.slice(0, 70) + '»');
        return;
      }
      if (/^(unique\s*\(|check\s*\(|constraint\s|key\s|index\s)/i.test(def)) {
        warnings.push('قيد جدول اتجاهل: «' + def.slice(0, 60) + '» — راجعه يدويًا (@@unique / @@index).');
        return;
      }
      var colM = /^("[^"]+"|`[^`]+`|\[[^\]]+\]|[A-Za-z_][\w]*)\s+([A-Za-z]+)(\s*\(\s*([^)]*)\))?([\s\S]*)$/.exec(def);
      if (!colM) err('مش قادر أفهم تعريف العمود: «' + def.slice(0, 80) + '» — الصيغة: الاسم النوع [NOT NULL] [DEFAULT …]');
      var colName = colM[1].replace(/^["`[]|["`\]]$/g, '');
      var sqlType = colM[2].toLowerCase();
      var rest = colM[5] || '';
      if (!TYPE_MAP[sqlType]) {
        warnings.push('النوع «' + sqlType + '» للعمود «' + colName + '» مش معروف — افترضنا String، راجعه.');
      }
      columns.push({ name: colName, prismaType: TYPE_MAP[sqlType] || 'String', sqlType: sqlType,
        notNull: /not\s+null/i.test(rest), primaryKey: /primary\s+key/i.test(rest),
        unique: /\bunique\b/i.test(rest),
        autoIncrement: /auto_increment|autoincrement/i.test(rest) || sqlType === 'serial' || sqlType === 'bigserial',
        rest: rest });
    });
    if (!columns.length) err('ملقيتش أعمدة مفهومة جوه CREATE TABLE.');
    if (columns.length > 200) err('الأعمدة كتير زيادة — الحد الأقصى 200 عمود للأداة دي.');
    columns.forEach(function (col) {
      if (pkCols.indexOf(col.name) >= 0) col.primaryKey = true;
    });
    var modelName = dev400Pascal(table.replace(/ies$/i, 'y').replace(/ses$/i, 's').replace(/s$/i, ''));
    var lines = columns.map(function (col) {
      var field = dev400Camel(col.name);
      var optional = !col.notNull && !col.primaryKey ? '?' : '';
      var attrs = [];
      if (col.primaryKey && pkCols.length <= 1) attrs.push('@id');
      if (col.autoIncrement) attrs.push('@default(autoincrement())');
      else if (/default\s+(current_timestamp|now\s*\(\s*\))/i.test(col.rest)) attrs.push('@default(now())');
      else {
        var defM = /default\s+('([^']*)'|-?\d+(\.\d+)?|true|false)/i.exec(col.rest);
        if (defM) {
          attrs.push('@default(' + (defM[2] != null ? JSON.stringify(defM[2]) : defM[1].toLowerCase()) + ')');
        }
      }
      if (col.unique && !col.primaryKey) attrs.push('@unique');
      if (field !== col.name) attrs.push('@map("' + col.name + '")');
      return '  ' + field + ' ' + col.prismaType + optional +
        (attrs.length ? ' ' + attrs.join(' ') : '');
    });
    if (pkCols.length > 1) {
      lines.push('  @@id([' + pkCols.map(dev400Camel).join(', ') + '])');
    }
    if (modelName.toLowerCase() !== table.toLowerCase()) lines.push('  @@map("' + table + '")');
    return { model: 'model ' + modelName + ' {\n' + lines.join('\n') + '\n}',
      modelName: modelName, table: table, columns: columns.length, warnings: warnings };
  }

  /* ---- nginx config checker (basic) ---- */
  function nginxConfigCheck(text) {
    var s = capText(text, 'إعدادات nginx', 200000);
    var noComments = s.replace(/#.*$/gm, '');
    var depth = 0;
    for (var i = 0; i < noComments.length; i++) {
      if (noComments[i] === '{') depth++;
      else if (noComments[i] === '}') { depth--; if (depth < 0) err('فيه قوس إغلاق } زيادة حوالين الموضع ' + i + ' — راجع توازن الأقواس.'); }
    }
    if (depth !== 0) err('أقواس الإعدادات مش متوازنة — ناقص ' + depth + ' قوس إغلاق }.');
    if (!/\bserver\s*\{/.test(noComments)) err('ملقيتش أي server block — الصق إعدادات فيها server { listen 80; … }');
    var findings = [];
    function add(level, message) { findings.push({ level: level, message: message }); }
    var serverBlocks = (noComments.match(/\bserver\s*\{/g) || []).length;
    add('معلومة', 'لقينا ' + serverBlocks + ' server block.');
    var listens = [];
    var listenRe = /\blisten\s+([^;]+);/g, lm;
    while ((lm = listenRe.exec(noComments)) !== null) listens.push(lm[1].trim());
    if (!listens.length) add('تحذير', 'مفيش توجيه listen — nginx هيستخدم الافتراضي، والأوضح تكتبه صراحة (listen 80; أو listen 443 ssl;).');
    else add('معلومة', 'منافذ الاستماع: ' + listens.join('، '));
    var has443 = listens.some(function (l) { return /^443\b/.test(l); });
    var hasSsl = listens.some(function (l) { return /\bssl\b/.test(l); });
    if (has443 && !hasSsl) add('خطأ محتمل', 'فيه listen 443 من غير كلمة ssl — على nginx الحديث لازم listen 443 ssl;');
    if (hasSsl && !/ssl_certificate\s/.test(noComments)) add('خطأ محتمل', 'فيه listen ssl بس مفيش ssl_certificate — الخادم مش هيقلع من غير شهادة.');
    if (hasSsl && !/ssl_certificate_key\s/.test(noComments)) add('خطأ محتمل', 'مفيش ssl_certificate_key مع إعداد SSL.');
    if (!/server_name\s/.test(noComments)) add('تحذير', 'مفيش server_name — أي دومين هيوصل للبلوك ده، وده ممكن يلخبط المواقع المتعددة.');
    var hasRoot = /\broot\s+[^;]+;/.test(noComments);
    var hasProxy = /proxy_pass\s+[^;]+;/.test(noComments);
    if (!hasRoot && !hasProxy) add('تحذير', 'مفيش root ولا proxy_pass — مش واضح المحتوى هييجي منين.');
    if (hasProxy && !/proxy_set_header\s+Host/.test(noComments)) {
      add('تحذير', 'فيه proxy_pass من غير proxy_set_header Host $host; — التطبيق الخلفي ممكن يشوف Host غلط.');
    }
    if (hasProxy && !/proxy_set_header\s+X-Forwarded-For/.test(noComments)) {
      add('معلومة', 'فكّر تضيف proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; عشان التطبيق يعرف IP الزائر الحقيقي.');
    }
    if (/try_files\s+\$uri\s+\$uri\/\s+\/index\.html/.test(noComments)) {
      add('معلومة', 'فيه try_files بصيغة SPA — كل المسارات غير الموجودة هترجع index.html.');
    }
    if (!/client_max_body_size\s/.test(noComments)) {
      add('معلومة', 'مفيش client_max_body_size — الافتراضي 1MB، والرفع الأكبر هيرجع 413.');
    }
    if (!/add_header\s+(Strict-Transport-Security|X-Content-Type-Options|X-Frame-Options)/i.test(noComments)) {
      add('معلومة', 'مفيش هيدرز أمان بـadd_header (HSTS / X-Content-Type-Options / X-Frame-Options) — فكّر تضيفها.');
    }
    var names = {};
    var nameRe = /server_name\s+([^;]+);/g, nm;
    while ((nm = nameRe.exec(noComments)) !== null) {
      nm[1].trim().split(/\s+/).forEach(function (n) {
        if (names[n]) add('تحذير', 'الـserver_name «' + n + '» متكرر — nginx هيستخدم أول بلوك مطابق.');
        names[n] = true;
      });
    }
    var missingSemi = noComments.split('\n').filter(function (line) {
      var t = line.trim();
      return t && !/[;{}]$/.test(t) && !/^(server|location|upstream|http|events|if)\b/.test(t);
    });
    if (missingSemi.length) {
      add('تحذير', 'فيه ' + missingSemi.length + ' سطر شكله توجيه من غير فاصلة منقوطة ; في آخره، أولهم: «' + missingSemi[0].trim().slice(0, 60) + '»');
    }
    return { serverBlocks: serverBlocks, listens: listens, findings: findings };
  }

  /* ---- Dockerfile generator (common templates) ---- */
  function dockerfileGenerate(template, version, port, startCommand) {
    var t = String(template || 'node').toLowerCase();
    var TEMPLATES = ['node', 'python', 'nginx-static', 'go', 'php-apache'];
    if (TEMPLATES.indexOf(t) < 0) err('اختر قالب Dockerfile: node أو python أو nginx-static أو go أو php-apache.');
    var v = String(version || '').trim();
    var defaults = { node: '20-alpine', python: '3.12-slim', 'nginx-static': '1.27-alpine', go: '1.23-alpine', 'php-apache': '8.3-apache' };
    if (!v) v = defaults[t];
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,40}$/.test(v)) err('إصدار الصورة غير صالح: «' + version + '» — مثال: 20-alpine أو 3.12-slim');
    var p = port == null || port === '' ? null : num(port, 'المنفذ');
    var defaultPorts = { node: 3000, python: 8000, 'nginx-static': 80, go: 8080, 'php-apache': 80 };
    if (p === null) p = defaultPorts[t];
    if (!Number.isInteger(p) || p < 1 || p > 65535) err('المنفذ لازم يكون رقم صحيح بين 1 و65535.');
    var cmd = String(startCommand || '').trim();
    if (/[\n\r]/.test(cmd)) err('أمر التشغيل لازم يكون سطر واحد.');
    if (cmd.length > 200) err('أمر التشغيل طويل زيادة — الحد الأقصى 200 حرف.');
    var warnings = [], lines = [];
    if (t === 'node') {
      lines = ['FROM node:' + v, 'WORKDIR /app', 'COPY package*.json ./',
        'RUN npm ci --omit=dev', 'COPY . .', 'ENV NODE_ENV=production PORT=' + p,
        'USER node', 'EXPOSE ' + p, 'CMD ' + (cmd ? JSON.stringify(cmd.split(/\s+/)) : '["node", "index.js"]')];
      warnings.push('القالب بيفرض إن عندك package-lock.json وملف دخول index.js — عدّل أمر CMD لو نقطة الدخول مختلفة.');
    } else if (t === 'python') {
      lines = ['FROM python:' + v, 'WORKDIR /app', 'ENV PYTHONUNBUFFERED=1 PORT=' + p,
        'COPY requirements.txt ./', 'RUN pip install --no-cache-dir -r requirements.txt',
        'COPY . .', 'EXPOSE ' + p,
        'CMD ' + (cmd ? JSON.stringify(cmd.split(/\s+/)) : '["python", "app.py"]')];
      warnings.push('القالب بيفرض requirements.txt وملف app.py — عدّل CMD لو بتستخدم gunicorn/uvicorn.');
    } else if (t === 'nginx-static') {
      lines = ['FROM nginx:' + v, 'COPY . /usr/share/nginx/html', 'EXPOSE 80',
        'CMD ["nginx", "-g", "daemon off;"]'];
      if (p !== 80) warnings.push('قالب nginx الثابت بيستمع على 80 جوه الحاوية — اربطه من بره بالمنفذ اللي عايزه (docker run -p ' + p + ':80).');
    } else if (t === 'go') {
      lines = ['FROM golang:' + v + ' AS build', 'WORKDIR /src', 'COPY go.mod go.sum ./',
        'RUN go mod download', 'COPY . .',
        'RUN CGO_ENABLED=0 go build -o /app/server .', '',
        'FROM alpine:3.20', 'WORKDIR /app', 'COPY --from=build /app/server ./server',
        'ENV PORT=' + p, 'EXPOSE ' + p, 'CMD ["./server"]'];
      warnings.push('بناء متعدد المراحل: الصورة النهائية Alpine خفيفة فيها الملف التنفيذي بس — لو تطبيقك محتاج ملفات ثابتة انسخها في المرحلة التانية.');
    } else {
      lines = ['FROM php:' + v, 'WORKDIR /var/www/html', 'COPY . .', 'EXPOSE 80',
        '# فعّل الإضافات اللي محتاجها، مثال:', '# RUN docker-php-ext-install pdo_mysql mysqli'];
      warnings.push('قالب PHP/Apache بيقدّم الملفات من /var/www/html على 80 — فعّل إضافات PHP اللي مشروعك محتاجها بس.');
    }
    return { dockerfile: lines.join('\n') + '\n', template: t, image: v, port: p, warnings: warnings };
  }

  /* ---- Postman collection -> request list (simplified) ---- */
  function postmanCollectionToRequests(text) {
    var data = jsonParseFriendly(capText(text, 'مجموعة Postman (JSON)', 1000000));
    if (!data || typeof data !== 'object' || Array.isArray(data)) err('ملف Postman لازم يكون كائن JSON فيه info وitem.');
    if (!Array.isArray(data.item)) err('ملقيتش مصفوفة item — دي مش مجموعة Postman (Collection v2) معروفة.');
    var requests = [], variables = {};
    function urlOf(url) {
      if (!url) return '';
      if (typeof url === 'string') return url;
      if (url.raw) return url.raw;
      var host = Array.isArray(url.host) ? url.host.join('.') : (url.host || '');
      var path = Array.isArray(url.path) ? '/' + url.path.join('/') : (url.path || '');
      var query = Array.isArray(url.query) && url.query.length
        ? '?' + url.query.filter(function (q) { return !q.disabled; })
            .map(function (q) { return q.key + '=' + (q.value || ''); }).join('&')
        : '';
      return (url.protocol ? url.protocol + '://' : '') + host + path + query;
    }
    function walk(items, folder) {
      items.forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        if (Array.isArray(item.item)) { walk(item.item, folder ? folder + ' / ' + (item.name || '') : (item.name || '')); return; }
        var req = item.request;
        if (!req) return;
        if (typeof req === 'string') req = { method: 'GET', url: req };
        var url = urlOf(req.url);
        (url.match(/\{\{[^}]+\}\}/g) || []).forEach(function (v) { variables[v] = true; });
        var headers = [];
        if (Array.isArray(req.header)) req.header.forEach(function (h) {
          if (h && h.key && !h.disabled) headers.push(h.key + ': ' + (h.value || ''));
        });
        var body = '';
        if (req.body && typeof req.body === 'object') {
          if (req.body.mode === 'raw') body = String(req.body.raw || '');
          else if (req.body.mode === 'urlencoded' && Array.isArray(req.body.urlencoded)) {
            body = req.body.urlencoded.filter(function (x) { return !x.disabled; })
              .map(function (x) { return x.key + '=' + (x.value || ''); }).join('&');
          } else if (req.body.mode) body = '(' + req.body.mode + ' — راجع الجسم في Postman)';
        }
        requests.push({ folder: folder || '', name: item.name || '(من غير اسم)',
          method: String(req.method || 'GET').toUpperCase(), url: url,
          headers: headers, body: body });
      });
    }
    walk(data.item, '');
    if (!requests.length) err('ملقيتش طلبات جوه المجموعة — راجع إن الملف Collection مش Environment.');
    if (requests.length > 500) err('الطلبات كتير زيادة — الحد الأقصى 500 طلب للأداة دي.');
    return { name: (data.info && data.info.name) || '', requests: requests,
      count: requests.length, variables: Object.keys(variables) };
  }

  /* ---- Cache-Control header builder ---- */
  function cacheControlHeaderBuild(preset, maxAge) {
    var p = String(preset || 'static-immutable');
    var PRESETS = {
      'static-immutable': { build: function (age) { return 'public, max-age=' + age + ', immutable'; },
        explain: 'ملفات ثابتة بصمة في اسمها (app.a1b2.js): المتصفح مش هيعيد طلبها أبدًا طول المدة.',
        fallbackAge: 31536000 },
      'html-revalidate': { build: function () { return 'no-cache'; },
        explain: 'صفحات HTML: التخزين مسموح بس لازم إعادة تحقق مع الخادم قبل كل استخدام — تحديثاتك توصل فورًا.',
        fallbackAge: null },
      'api-short': { build: function (age) { return 'public, max-age=' + age + ', stale-while-revalidate=60'; },
        explain: 'ردود API عامة: كاش قصير، وبعده يقدر يقدّم النسخة القديمة لحظيًا وهو بيحدّث في الخلفية.',
        fallbackAge: 60 },
      'private-user': { build: function (age) { return 'private, max-age=' + age; },
        explain: 'بيانات خاصة بمستخدم: كاش المتصفح بس، ممنوع على الكاشات المشتركة (CDN/وسطاء).',
        fallbackAge: 300 },
      'no-store': { build: function () { return 'no-store'; },
        explain: 'بيانات حساسة: ممنوع التخزين نهائيًا في أي كاش.',
        fallbackAge: null }
    };
    if (!PRESETS[p]) err('اختر قالب Cache-Control من القائمة.');
    var presetDef = PRESETS[p];
    var age = null, warnings = [];
    if (presetDef.fallbackAge !== null) {
      age = maxAge == null || maxAge === '' ? presetDef.fallbackAge : num(maxAge, 'مدة الكاش بالثواني');
      if (!Number.isInteger(age) || age < 0 || age > 31536000) {
        err('مدة الكاش لازم تكون ثواني صحيحة بين 0 وسنة (31,536,000).');
      }
      if (p === 'static-immutable' && age < 86400) {
        warnings.push('immutable مع مدة قصيرة أقل من يوم مش مفيدة قوي — القالب ده معمول لملفات بصمة في اسمها ومدة طويلة.');
      }
    } else if (maxAge != null && maxAge !== '') {
      warnings.push('القالب ده مش بيستخدم max-age — القيمة اللي كتبتها اتجاهلت.');
    }
    var value = presetDef.build(age);
    return { header: 'Cache-Control: ' + value, value: value,
      explain: presetDef.explain, warnings: warnings };
  }
  /* ---- developer batch 500 ---- */
  function devIntIn(v, what, min, max) {
    var n = num(v, what);
    if (!Number.isInteger(n) || n < min || n > max) {
      err('«' + what + '» لازم يكون عدد صحيح بين ' + fmt(min, 0) + ' و' + fmt(max, 0) + '.');
    }
    return n;
  }
  function devNumIn(v, what, min, max) {
    var n = num(v, what);
    if (n < min || n > max) err('«' + what + '» لازم يكون بين ' + min + ' و' + max + '.');
    return n;
  }

  /* ---- CSS box model ---- */
  function cssSides(value, what) {
    var s = String(value == null || value === '' ? '0' : value).trim();
    var parts = s.split(/[\s,]+/).filter(Boolean);
    if (!parts.length || parts.length > 4) {
      err('«' + what + '» لازم يكون قيمة واحدة أو لحد 4 قيم (أعلى يمين أسفل يسار) زي مختصر CSS.');
    }
    var nums = parts.map(function (p) {
      var cleaned = p.replace(/px$/i, '');
      if (!/^\d+(\.\d+)?$/.test(cleaned)) err('قيمة «' + what + '» غير صالحة: «' + p + '» — اكتب أرقام px بس.');
      return devNumIn(cleaned, what, 0, 100000);
    });
    if (nums.length === 1) return { top: nums[0], right: nums[0], bottom: nums[0], left: nums[0] };
    if (nums.length === 2) return { top: nums[0], right: nums[1], bottom: nums[0], left: nums[1] };
    if (nums.length === 3) return { top: nums[0], right: nums[1], bottom: nums[2], left: nums[1] };
    return { top: nums[0], right: nums[1], bottom: nums[2], left: nums[3] };
  }
  function cssBoxModelCalc(width, height, padding, border, margin, boxSizing) {
    var w = devNumIn(width, 'العرض', 0, 100000);
    var h = devNumIn(height, 'الارتفاع', 0, 100000);
    var pad = cssSides(padding, 'الحشو (Padding)');
    var bor = cssSides(border, 'الحدود (Border)');
    var mar = cssSides(margin, 'الهامش (Margin)');
    var mode = boxSizing || 'content-box';
    if (mode !== 'content-box' && mode !== 'border-box') err('اختر box-sizing: content-box أو border-box.');
    var padX = pad.left + pad.right, padY = pad.top + pad.bottom;
    var borX = bor.left + bor.right, borY = bor.top + bor.bottom;
    var marX = mar.left + mar.right, marY = mar.top + mar.bottom;
    var warnings = [], contentW, contentH, borderBoxW, borderBoxH;
    if (mode === 'content-box') {
      contentW = w; contentH = h;
      borderBoxW = w + padX + borX; borderBoxH = h + padY + borY;
    } else {
      borderBoxW = w; borderBoxH = h;
      contentW = w - padX - borX; contentH = h - padY - borY;
      if (contentW < 0) { warnings.push('الحشو والحدود أفقيًا أكبر من العرض — المحتوى اتحسب صفر، والعنصر فعليًا هيكبر عن العرض المكتوب.'); contentW = 0; borderBoxW = padX + borX; }
      if (contentH < 0) { warnings.push('الحشو والحدود رأسيًا أكبر من الارتفاع — المحتوى اتحسب صفر، والعنصر فعليًا هيكبر عن الارتفاع المكتوب.'); contentH = 0; borderBoxH = padY + borY; }
    }
    return {
      boxSizing: mode, contentWidth: contentW, contentHeight: contentH,
      padding: pad, border: bor, margin: mar,
      borderBoxWidth: borderBoxW, borderBoxHeight: borderBoxH,
      marginBoxWidth: borderBoxW + marX, marginBoxHeight: borderBoxH + marY,
      warnings: warnings
    };
  }

  /* ---- SQL IN clause ---- */
  function sqlInClause(valuesText, type, column) {
    var s = devCap(valuesText, 'القيم', 100000);
    var mode = type || 'auto';
    if (['auto', 'string', 'number'].indexOf(mode) < 0) err('اختر نوع القيم: تلقائي أو نصوص أو أرقام.');
    var rawLines = s.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var values = rawLines;
    if (rawLines.length === 1 && mode === 'number' && rawLines[0].indexOf(',') >= 0) {
      values = rawLines[0].split(',').map(function (v) { return v.trim(); }).filter(Boolean);
    }
    if (!values.length) err('اكتب قيمة واحدة على الأقل، كل قيمة في سطر.');
    if (values.length > 1000) err('القيم كتير زيادة — الحد الأقصى 1,000 قيمة للأداة دي.');
    var seen = {}, duplicates = 0, rendered = [];
    values.forEach(function (v) {
      if (v.length > 500) err('فيه قيمة أطول من 500 حرف — قصّرها أو قسّم القائمة.');
      var out;
      if (mode === 'number' || (mode === 'auto' && /^-?\d+(\.\d+)?$/.test(v))) {
        if (!/^-?\d+(\.\d+)?$/.test(v)) err('القيمة «' + v + '» مش رقم صالح — راجعها أو اختر نوع نصوص.');
        out = String(Number(v));
      } else if (mode === 'auto' && /^null$/i.test(v)) out = 'NULL';
      else if (mode === 'auto' && /^(true|false)$/i.test(v)) out = v.toUpperCase();
      else out = "'" + v.replace(/'/g, "''") + "'";
      if (seen[out]) duplicates++; else { seen[out] = 1; rendered.push(out); }
    });
    var col = String(column == null ? '' : column).trim();
    if (col && !/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/.test(col)) {
      err('اسم العمود غير صالح — حروف وأرقام وشرطة سفلية بس، وينفع جدول.عمود.');
    }
    var list = '(' + rendered.join(', ') + ')';
    return {
      clause: col ? col + ' IN ' + list : 'IN ' + list,
      list: list, count: rendered.length, duplicatesRemoved: duplicates,
      hasNull: rendered.indexOf('NULL') >= 0
    };
  }

  /* ---- JSON Schema / Zod from a sample ---- */
  function jsonSampleParse(text) {
    return jsonParseFriendly(devCap(text, 'JSON', 200000));
  }
  function inferJsonSchema(value, depth) {
    if (depth > 20) err('JSON متداخل بعمق زيادة — الحد الأقصى 20 مستوى للاستنتاج.');
    if (value === null) return { type: 'null' };
    if (Array.isArray(value)) {
      if (!value.length) return { type: 'array', items: {} };
      var itemSchemas = [], seenSchema = {};
      value.slice(0, 500).forEach(function (item) {
        var sch = inferJsonSchema(item, depth + 1);
        var key = JSON.stringify(sch);
        if (!seenSchema[key]) { seenSchema[key] = 1; itemSchemas.push(sch); }
      });
      var merged = mergeObjectSchemas(itemSchemas);
      if (merged) return { type: 'array', items: merged };
      return { type: 'array', items: itemSchemas.length === 1 ? itemSchemas[0] : { anyOf: itemSchemas } };
    }
    var t = typeof value;
    if (t === 'boolean') return { type: 'boolean' };
    if (t === 'number') return { type: Number.isInteger(value) ? 'integer' : 'number' };
    if (t === 'string') {
      var schema = { type: 'string' };
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) schema.format = 'email';
      else if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) schema.format = 'uuid';
      else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?/.test(value)) schema.format = 'date-time';
      else if (/^\d{4}-\d{2}-\d{2}$/.test(value)) schema.format = 'date';
      else if (/^https?:\/\/\S+$/.test(value)) schema.format = 'uri';
      return schema;
    }
    var keys = Object.keys(value);
    if (keys.length > 500) err('الكائن فيه مفاتيح كتير زيادة — الحد الأقصى 500 مفتاح في المستوى الواحد.');
    var properties = {};
    keys.forEach(function (k) { properties[k] = inferJsonSchema(value[k], depth + 1); });
    var out = { type: 'object', properties: properties };
    if (keys.length) out.required = keys.slice();
    return out;
  }
  function mergeObjectSchemas(schemas) {
    if (!schemas.length || !schemas.every(function (s) { return s.type === 'object'; })) return null;
    var properties = {}, required = null;
    schemas.forEach(function (s) {
      Object.keys(s.properties || {}).forEach(function (k) {
        if (!properties[k]) properties[k] = s.properties[k];
        else if (JSON.stringify(properties[k]) !== JSON.stringify(s.properties[k])) {
          var existing = properties[k].anyOf ? properties[k].anyOf.slice() : [properties[k]];
          if (!existing.some(function (e) { return JSON.stringify(e) === JSON.stringify(s.properties[k]); })) {
            existing.push(s.properties[k]);
          }
          properties[k] = { anyOf: existing };
        }
      });
      var req = s.required || [];
      required = required === null ? req.slice() : required.filter(function (k) { return req.indexOf(k) >= 0; });
    });
    var out = { type: 'object', properties: properties };
    if (required && required.length) out.required = required;
    return out;
  }
  function jsonSchemaFromJson(text, title) {
    var data = jsonSampleParse(text);
    var schema = inferJsonSchema(data, 0);
    var root = { $schema: 'https://json-schema.org/draft/2020-12/schema' };
    var cleanTitle = String(title == null ? '' : title).trim();
    if (cleanTitle.length > 100) err('العنوان طويل زيادة — الحد الأقصى 100 حرف.');
    if (cleanTitle) root.title = cleanTitle;
    Object.keys(schema).forEach(function (k) { root[k] = schema[k]; });
    return root;
  }
  function zodFromSchema(schema, indent) {
    var pad = indent || '';
    if (schema.anyOf) {
      var parts = schema.anyOf.map(function (s) { return zodFromSchema(s, indent); });
      var hasNull = schema.anyOf.some(function (s) { return s.type === 'null'; });
      var nonNull = schema.anyOf.filter(function (s) { return s.type !== 'null'; });
      if (hasNull && nonNull.length === 1) return zodFromSchema(nonNull[0], indent) + '.nullable()';
      return 'z.union([' + parts.join(', ') + '])';
    }
    switch (schema.type) {
      case 'null': return 'z.null()';
      case 'boolean': return 'z.boolean()';
      case 'integer': return 'z.number().int()';
      case 'number': return 'z.number()';
      case 'string':
        if (schema.format === 'email') return 'z.string().email()';
        if (schema.format === 'uuid') return 'z.string().uuid()';
        if (schema.format === 'date-time') return 'z.string().datetime()';
        if (schema.format === 'uri') return 'z.string().url()';
        return 'z.string()';
      case 'array':
        return 'z.array(' + (schema.items && Object.keys(schema.items).length
          ? zodFromSchema(schema.items, indent) : 'z.unknown()') + ')';
      case 'object': {
        var keys = Object.keys(schema.properties || {});
        if (!keys.length) return 'z.object({})';
        var required = schema.required || [];
        var lines = keys.map(function (k) {
          var key = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
          var optional = required.indexOf(k) < 0 ? '.optional()' : '';
          return pad + '  ' + key + ': ' + zodFromSchema(schema.properties[k], pad + '  ') + optional + ',';
        });
        return 'z.object({\n' + lines.join('\n') + '\n' + pad + '})';
      }
      default: return 'z.unknown()';
    }
  }
  function zodSchemaFromJson(text, name) {
    var data = jsonSampleParse(text);
    var schema = inferJsonSchema(data, 0);
    var rawName = String(name == null || name === '' ? 'Schema' : name).trim();
    var pascal = rawName.split(/[^A-Za-z0-9]+/).filter(Boolean).map(function (p) {
      return p.charAt(0).toUpperCase() + p.slice(1);
    }).join('');
    if (!pascal || /^\d/.test(pascal)) err('اسم الـSchema لازم يبدأ بحرف إنجليزي — مثال: User أو ProductItem.');
    if (pascal.length > 60) err('اسم الـSchema طويل زيادة — الحد الأقصى 60 حرف.');
    var constName = pascal.charAt(0).toLowerCase() + pascal.slice(1) + 'Schema';
    var code = "import { z } from 'zod';\n\n" +
      'export const ' + constName + ' = ' + zodFromSchema(schema, '') + ';\n\n' +
      'export type ' + pascal + ' = z.infer<typeof ' + constName + '>;';
    return { code: code, constName: constName, typeName: pascal };
  }

  /* ---- .env -> .env.example (values always hidden) ---- */
  function envExampleGenerate(text) {
    var s = devCap(text, 'محتوى .env', 100000);
    var lines = s.split(/\r?\n/);
    if (lines.length > 2000) err('الملف كبير زيادة — الحد الأقصى 2,000 سطر للأداة دي.');
    var out = [], keys = [], seen = {}, warnings = [], i = 0;
    function placeholderFor(key) {
      if (/(^|_)PORT$/.test(key)) return '3000';
      if (/URL|URI|ENDPOINT|HOST/.test(key)) return 'https://example.com';
      if (/EMAIL|MAIL/.test(key)) return 'you@example.com';
      if (/ENV|NODE_ENV|APP_ENV/.test(key)) return 'development';
      if (/DEBUG|ENABLE|DISABLE|_FLAG$/.test(key)) return 'false';
      return 'your_' + key.toLowerCase() + '_here';
    }
    while (i < lines.length) {
      var line = lines[i].trim(); i++;
      if (!line) { out.push(''); continue; }
      if (line.charAt(0) === '#') { out.push(line.slice(0, 200)); continue; }
      var m = /^(export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
      if (!m) {
        warnings.push('سطر ' + i + ' مش بصيغة KEY=value فاتخطى من غير ما يتنقل محتواه.');
        continue;
      }
      var key = m[2], rest = m[3].trim();
      var quote = rest.charAt(0);
      if ((quote === '"' || quote === "'") && (rest.length < 2 || rest.charAt(rest.length - 1) !== quote)) {
        while (i < lines.length) {
          var cont = lines[i]; i++;
          if (cont.indexOf(quote) >= 0) break;
        }
        warnings.push('قيمة ' + key + ' متعددة الأسطر — اتخفت كلها واتحط مكانها قيمة توضيحية.');
      }
      if (seen[key]) warnings.push('المفتاح ' + key + ' مكرر — اتساب زي ما هو، راجعه قبل النشر.');
      seen[key] = 1; keys.push(key);
      out.push((m[1] ? 'export ' : '') + key + '=' + placeholderFor(key));
    }
    if (!keys.length) err('ملقيتش أي سطر بصيغة KEY=value — الصق محتوى ملف .env.');
    var result = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return { text: result, keys: keys, count: keys.length, warnings: warnings };
  }

  /* ---- SemVer range check (simplified, declared) ---- */
  function semverCmpParts(a, b) {
    var r = semverCompare(a, b);
    return r.result;
  }
  function semverRangeCheck(version, range) {
    var v = parseSemver(version, 'الإصدار');
    var rangeText = devCap(range, 'نطاق الإصدارات (Range)', 200).trim();
    var versionText = v.major + '.' + v.minor + '.' + v.patch +
      (v.prerelease.length ? '-' + v.prerelease.join('.') : '');
    function partial(text) {
      var mm = /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z.-]+))?$/.exec(text);
      if (!mm) err('جزء النطاق «' + text + '» غير صالح — أمثلة: ^1.2.3 أو >=2.0.0 أو 1.2.x أو 1.2.3 - 2.3.4');
      function part(x) { return x == null || /^[xX*]$/.test(x) ? null : Number(x); }
      return { major: part(mm[1]), minor: part(mm[2]), patch: part(mm[3]), pre: mm[4] || '' };
    }
    function full(p, fill) {
      return (p.major == null ? fill : p.major) + '.' + (p.minor == null ? fill : p.minor) + '.' +
        (p.patch == null ? fill : p.patch) + (p.pre ? '-' + p.pre : '');
    }
    function testComparator(token) {
      if (token === '*' || token === 'x' || token === 'X') return true;
      var m = /^(\^|~|>=|<=|>|<|=)?(.+)$/.exec(token);
      var op = m[1] || '=', p = partial(m[2]);
      if (p.major == null) return true;
      if (op === '^' || op === '~') {
        var lower = full(p, 0);
        var upper;
        if (op === '~') {
          upper = p.minor == null ? (p.major + 1) + '.0.0' : p.major + '.' + (p.minor + 1) + '.0';
        } else if (p.major > 0 || p.minor == null) upper = (p.major + 1) + '.0.0';
        else if (p.minor > 0 || p.patch == null) upper = '0.' + (p.minor + 1) + '.0';
        else upper = '0.0.' + (p.patch + 1);
        return semverCmpParts(versionText, lower) >= 0 && semverCmpParts(versionText, upper) < 0;
      }
      if (p.minor == null || p.patch == null) {
        var lo = full(p, 0);
        var hi = p.minor == null ? (p.major + 1) + '.0.0' : p.major + '.' + (p.minor + 1) + '.0';
        if (op === '=') return semverCmpParts(versionText, lo) >= 0 && semverCmpParts(versionText, hi) < 0;
        if (op === '>=') return semverCmpParts(versionText, lo) >= 0;
        if (op === '>') return semverCmpParts(versionText, hi) >= 0;
        if (op === '<') return semverCmpParts(versionText, lo) < 0;
        if (op === '<=') return semverCmpParts(versionText, hi) < 0;
      }
      var cmp = semverCmpParts(versionText, full(p, 0));
      if (op === '=') return cmp === 0;
      if (op === '>') return cmp > 0;
      if (op === '>=') return cmp >= 0;
      if (op === '<') return cmp < 0;
      if (op === '<=') return cmp <= 0;
      err('عامل مقارنة غير مدعوم في النطاق: «' + token + '».');
    }
    function testGroup(group) {
      var hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(group.trim());
      if (hyphen) {
        var lo = partial(hyphen[1]), hi = partial(hyphen[2]);
        if (lo.major == null || hi.major == null) err('نطاق الشرطة لازم يبدأ وينتهي بإصدار — مثال: 1.2.3 - 2.3.4');
        var hiFull = hi.minor == null ? (hi.major + 1) + '.0.0'
          : hi.patch == null ? hi.major + '.' + (hi.minor + 1) + '.0' : null;
        var aboveLo = semverCmpParts(versionText, full(lo, 0)) >= 0;
        var belowHi = hiFull ? semverCmpParts(versionText, hiFull) < 0
          : semverCmpParts(versionText, full(hi, 0)) <= 0;
        return aboveLo && belowHi;
      }
      var tokens = group.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) err('فيه جزء فاضي في النطاق — راجع علامات || والمسافات.');
      if (tokens.length > 10) err('النطاق معقد زيادة — الحد الأقصى 10 شروط في المجموعة الواحدة.');
      return tokens.every(testComparator);
    }
    var groups = rangeText.split('||');
    if (groups.length > 5) err('النطاق فيه بدائل كتير — الحد الأقصى 5 مجموعات مفصولة بـ||.');
    var matched = groups.some(testGroup);
    return { version: versionText, range: rangeText, matched: matched, isPrerelease: v.prerelease.length > 0 };
  }

  /* ---- Cron next runs list ---- */
  function cronNextRunsList(expr, count, fromText) {
    var cron = parseCron(expr);
    var n = count == null || count === '' ? 10 : devIntIn(count, 'عدد المواعيد', 1, 50);
    var from = new Date();
    var fromRaw = String(fromText == null ? '' : fromText).trim();
    if (fromRaw) {
      var m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(fromRaw);
      if (!m) err('تاريخ البداية لازم يكون بصيغة YYYY-MM-DD أو YYYY-MM-DDTHH:MM — مثال: 2026-12-19T09:00');
      from = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), 0, 0);
      if (from.getFullYear() !== Number(m[1]) || from.getMonth() !== Number(m[2]) - 1 || from.getDate() !== Number(m[3])) {
        err('تاريخ البداية مش تاريخ حقيقي — راجع اليوم والشهر.');
      }
    }
    var runs = cronNextRuns(cron, from, n);
    return {
      expression: cron.expression, from: from, count: runs.length,
      runs: runs, formatted: runs.map(cronFormatDate)
    };
  }

  /* ---- Base58 ---- */
  var BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  function base58Convert(text, mode) {
    var s = devCap(text, mode === 'decode' ? 'نص Base58' : 'النص', 10000);
    var m = mode || 'encode';
    if (m === 'encode') {
      var bytes = Array.prototype.slice.call(new TextEncoder().encode(s));
      var zeros = 0;
      while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
      var digits = [0];
      bytes.forEach(function (byte) {
        var carry = byte;
        for (var i = 0; i < digits.length; i++) {
          carry += digits[i] << 8;
          digits[i] = carry % 58;
          carry = Math.floor(carry / 58);
        }
        while (carry) { digits.push(carry % 58); carry = Math.floor(carry / 58); }
      });
      var encoded = '';
      for (var z = 0; z < zeros; z++) encoded += '1';
      if (!(bytes.length === zeros)) {
        for (var d = digits.length - 1; d >= 0; d--) encoded += BASE58_ALPHABET[digits[d]];
      }
      return encoded;
    }
    if (m === 'decode') {
      var clean = s.trim().replace(/\s/g, '');
      if (!clean) err('اكتب نص Base58 الأول.');
      var leading = 0;
      while (leading < clean.length && clean[leading] === '1') leading++;
      var bytesOut = [0];
      for (var i = 0; i < clean.length; i++) {
        var idx = BASE58_ALPHABET.indexOf(clean[i]);
        if (idx < 0) err('الحرف «' + clean[i] + '» مش من أبجدية Base58 — مفيش 0 ولا O ولا I ولا l فيها.');
        var carry2 = idx;
        for (var j = 0; j < bytesOut.length; j++) {
          carry2 += bytesOut[j] * 58;
          bytesOut[j] = carry2 & 0xff;
          carry2 >>= 8;
        }
        while (carry2) { bytesOut.push(carry2 & 0xff); carry2 >>= 8; }
      }
      var raw = [];
      for (var z2 = 0; z2 < leading; z2++) raw.push(0);
      if (!(clean.length === leading)) {
        for (var k = bytesOut.length - 1; k >= 0; k--) raw.push(bytesOut[k]);
      }
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(raw));
      } catch (e) {
        err('فك Base58 طلع بيانات مش نص UTF-8 صالح — ممكن تكون بيانات ثنائية مش نص.');
      }
    }
    err('اختر العملية: ترميز أو فك ترميز.');
  }

  /* ---- CSV -> HTML table (all cells escaped) ---- */
  function htmlTableFromCsv(csv, hasHeader, className, caption) {
    var rows = parseCsv(devCap(csv, 'CSV', 200000));
    if (!rows.length) err('اكتب CSV فيه سطر واحد على الأقل.');
    if (rows.length > 5000) err('الجدول كبير زيادة — الحد الأقصى 5,000 سطر للأداة دي.');
    var width = 0;
    rows.forEach(function (row) { if (row.length > width) width = row.length; });
    if (!width || width > 100) err('عدد الأعمدة لازم يكون بين 1 و100.');
    var cls = String(className == null ? '' : className).trim();
    if (cls && !/^[A-Za-z0-9 _-]{1,100}$/.test(cls)) {
      err('اسم الكلاس غير صالح — حروف وأرقام ومسافات وشرطات بس.');
    }
    var cap = String(caption == null ? '' : caption).trim();
    if (cap.length > 200) err('عنوان الجدول طويل زيادة — الحد الأقصى 200 حرف.');
    var header = hasHeader == null || hasHeader === '' ? true : hasHeader === true || hasHeader === 'yes';
    function cellHtml(tag, value, scope) {
      return '      <' + tag + (scope ? ' scope="col"' : '') + '>' +
        htmlEntitiesEncode(String(value == null ? '' : value).trim()) + '</' + tag + '>';
    }
    function rowHtml(row, tag, scope) {
      var cells = [];
      for (var i = 0; i < width; i++) cells.push(cellHtml(tag, row[i], scope));
      return '    <tr>\n' + cells.join('\n') + '\n    </tr>';
    }
    var lines = ['<table' + (cls ? ' class="' + cls + '"' : '') + '>'];
    if (cap) lines.push('  <caption>' + htmlEntitiesEncode(cap) + '</caption>');
    var bodyRows = rows;
    if (header) {
      lines.push('  <thead>', rowHtml(rows[0], 'th', true), '  </thead>');
      bodyRows = rows.slice(1);
    }
    lines.push('  <tbody>');
    bodyRows.forEach(function (row) { lines.push(rowHtml(row, 'td', false)); });
    lines.push('  </tbody>', '</table>');
    return { html: lines.join('\n'), rows: rows.length, columns: width, hasHeader: header };
  }

  /* ---- SVG optimizer (simplified + sanitizing, declared) ---- */
  function svgOptimizeSimple(svgText) {
    var s = devCap(svgText, 'كود SVG', 500000);
    if (!/<svg[\s>]/i.test(s) || !/<\/svg\s*>/i.test(s)) {
      err('الصق كود SVG كامل فيه وسم <svg> ووسم إغلاق </svg>.');
    }
    var before = new TextEncoder().encode(s).length;
    var removed = [];
    function strip(re, label) {
      var count = (s.match(re) || []).length;
      if (count) { s = s.replace(re, ''); removed.push(label + ' ×' + count); }
    }
    strip(/<\?xml[\s\S]*?\?>/gi, 'ترويسة XML');
    strip(/<!DOCTYPE[\s\S]*?>/gi, 'DOCTYPE');
    strip(/<!--[\s\S]*?-->/g, 'تعليقات');
    strip(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, 'سكربتات');
    strip(/<script\b[^>]*>[\s\S]*$/i, 'سكربت غير مقفول');
    strip(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, 'foreignObject');
    strip(/<metadata\b[^>]*>[\s\S]*?<\/metadata\s*>/gi, 'بيانات وصفية');
    strip(/<(?:title|desc)\b[^>]*>[\s\S]*?<\/(?:title|desc)\s*>/gi, 'عناوين ووصف');
    strip(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, 'معالجات أحداث on*');
    strip(/\s(?:href|xlink:href)\s*=\s*("|')\s*(?:javascript|vbscript|data\s*:\s*text\/html)[\s\S]*?\1/gi, 'روابط خطرة');
    strip(/\sstyle\s*=\s*("|')[^"']*(?:expression\s*\(|javascript:)[^"']*\1/gi, 'ستايلات خطرة');
    s = s.replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').replace(/ \/>/g, '/>').trim();
    if (!/<svg[\s>]/i.test(s)) err('بعد التنضيف مفيش SVG صالح فاضل — راجع المدخل.');
    var after = new TextEncoder().encode(s).length;
    return {
      svg: s, beforeBytes: before, afterBytes: after,
      savedPercent: before ? Math.round((1 - after / before) * 1000) / 10 : 0,
      removed: removed
    };
  }

  /* ---- Tailwind class sorter (simplified order, declared) ---- */
  var TW_CATEGORIES = [
    [/^(static|fixed|absolute|relative|sticky|visible|invisible|collapse|z-|order-|col-|row-|float-|clear-)/, 1],
    [/^(block|inline-block|inline|flex|inline-flex|table|inline-table|grid|inline-grid|contents|list-item|hidden|box-|aspect-|container)/, 2],
    [/^(flex-|grow|shrink|basis-|grid-|auto-cols|auto-rows|gap-|justify-|content-|items-|self-|place-)/, 3],
    [/^(p[xytrblse]?-|m[xytrblse]?-|space-|inset-|top-|right-|bottom-|left-|start-|end-)/, 4],
    [/^(w-|h-|size-|min-w-|min-h-|max-w-|max-h-)/, 5],
    [/^(font-|text-|leading-|tracking-|list-|placeholder-|caret-|accent-|align-|whitespace-|break-|hyphens-|line-clamp)/, 6],
    [/^(bg-|from-|via-|to-|gradient)/, 7],
    [/^(border|rounded|divide-|ring|outline)/, 8],
    [/^(shadow|opacity-|mix-blend|bg-blend)/, 9],
    [/^(transition|duration-|ease-|delay-|animate-)/, 10],
    [/^(transform|scale-|rotate-|translate-|skew-|origin-)/, 11],
    [/^(cursor-|select-|resize|scroll-|snap-|touch-|pointer-events-|user-select)/, 12]
  ];
  function tailwindClassSort(classesText) {
    var s = devCap(classesText, 'كلاسات Tailwind', 20000);
    if (/[<>"'`;]/.test(s)) err('الكلاسات فيها رموز مش مسموحة زي < أو علامات تنصيص — الصق أسماء الكلاسات بس.');
    var tokens = s.split(/\s+/).filter(Boolean);
    if (!tokens.length) err('اكتب كلاس واحد على الأقل.');
    if (tokens.length > 500) err('الكلاسات كتير زيادة — الحد الأقصى 500 كلاس للأداة دي.');
    var variantRank = { sm: 1, md: 2, lg: 3, xl: 4, '2xl': 5, dark: 6, hover: 7, focus: 8, active: 9, disabled: 10 };
    var seen = {}, duplicates = 0, decorated = [];
    tokens.forEach(function (token, index) {
      if (seen[token]) { duplicates++; return; }
      seen[token] = 1;
      var parts = token.split(':');
      var base = parts.pop().replace(/^!/, '').replace(/^-/, '');
      var vRank = 0;
      parts.forEach(function (variant) {
        var r = variantRank[variant];
        vRank = Math.max(vRank, r == null ? 11 : r);
      });
      var category = 99;
      for (var i = 0; i < TW_CATEGORIES.length; i++) {
        if (TW_CATEGORIES[i][0].test(base)) { category = TW_CATEGORIES[i][1]; break; }
      }
      decorated.push({ token: token, vRank: vRank, category: category, index: index });
    });
    decorated.sort(function (a, b) {
      return a.vRank - b.vRank || a.category - b.category ||
        (a.token < b.token ? -1 : a.token > b.token ? 1 : 0) || a.index - b.index;
    });
    var sorted = decorated.map(function (d) { return d.token; });
    return {
      sorted: sorted.join(' '), classes: sorted, count: sorted.length,
      duplicatesRemoved: duplicates,
      unknown: decorated.filter(function (d) { return d.category === 99; }).map(function (d) { return d.token; })
    };
  }

  /* ---- Pagination ---- */
  function paginationCalc(totalItems, perPage, currentPage, siblings) {
    var total = devIntIn(totalItems, 'إجمالي العناصر', 0, 1000000000);
    var per = devIntIn(perPage, 'عناصر الصفحة الواحدة', 1, 10000);
    var sib = siblings == null || siblings === '' ? 1 : devIntIn(siblings, 'الصفحات المجاورة', 0, 5);
    var totalPages = total === 0 ? 0 : Math.ceil(total / per);
    var current = devIntIn(currentPage, 'الصفحة الحالية', 1, 1000000000);
    if (totalPages === 0) {
      if (current !== 1) err('مفيش عناصر أصلًا، فالصفحة الحالية لازم تكون 1.');
      return { totalItems: 0, perPage: per, currentPage: 1, totalPages: 0, offset: 0,
        from: 0, to: 0, hasPrev: false, hasNext: false, prevPage: null, nextPage: null, window: [] };
    }
    if (current > totalPages) {
      err('الصفحة الحالية (' + current + ') أكبر من عدد الصفحات الكلي (' + totalPages + ').');
    }
    var offset = (current - 1) * per;
    var windowPages = [];
    var lo = Math.max(2, current - sib), hi = Math.min(totalPages - 1, current + sib);
    windowPages.push(1);
    if (lo > 2) windowPages.push('…');
    for (var p = lo; p <= hi; p++) windowPages.push(p);
    if (hi < totalPages - 1) windowPages.push('…');
    if (totalPages > 1) windowPages.push(totalPages);
    return {
      totalItems: total, perPage: per, currentPage: current, totalPages: totalPages,
      offset: offset, from: offset + 1, to: Math.min(offset + per, total),
      hasPrev: current > 1, hasNext: current < totalPages,
      prevPage: current > 1 ? current - 1 : null,
      nextPage: current < totalPages ? current + 1 : null,
      window: windowPages
    };
  }

  /* ---- Rate limit token bucket ---- */
  function tokenBucketCalc(capacity, refillPerSecond, currentTokens, tokensNeeded) {
    var cap = devNumIn(capacity, 'سعة الدلو (Tokens)', 0.000001, 1000000000);
    var rate = devNumIn(refillPerSecond, 'معدل التعبئة في الثانية', 0.000001, 1000000000);
    var current = currentTokens == null || currentTokens === '' ? cap
      : devNumIn(currentTokens, 'التوكنز الحالية', 0, 1000000000);
    if (current > cap) err('التوكنز الحالية أكبر من سعة الدلو — مستحيل في نموذج Token Bucket.');
    var needed = tokensNeeded == null || tokensNeeded === '' ? 1
      : devNumIn(tokensNeeded, 'التوكنز المطلوبة للطلب', 0.000001, 1000000000);
    if (needed > cap) err('الطلب محتاج توكنز أكتر من سعة الدلو كله — عمره ما هيتنفذ، كبّر السعة أو قلّل التكلفة.');
    var waitSeconds = current >= needed ? 0 : (needed - current) / rate;
    return {
      capacity: cap, refillPerSecond: rate, currentTokens: current, tokensNeeded: needed,
      maxBurstRequests: Math.floor(cap / needed),
      sustainedPerMinute: rate * 60 / needed,
      sustainedPerHour: rate * 3600 / needed,
      secondsToFull: (cap - current) / rate,
      secondsFromEmptyToFull: cap / rate,
      waitSeconds: waitSeconds,
      canRunNow: current >= needed
    };
  }

  /* ---- UUID inspector ---- */
  function uuidInspect(input) {
    var s = devCap(input, 'UUID', 100).trim()
      .replace(/^urn:uuid:/i, '').replace(/^\{/, '').replace(/\}$/, '');
    var m = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})$/i.exec(s);
    if (!m) err('UUID غير صالح — الصيغة 8-4-4-4-12 خانات Hex زي 550e8400-e29b-41d4-a716-446655440000.');
    var hex = (m[1] + m[2] + m[3] + m[4] + m[5]).toLowerCase();
    var version = parseInt(hex[12], 16);
    var variantBits = parseInt(hex[16], 16);
    var variant = (variantBits & 0x8) === 0 ? 'NCS (قديم)'
      : (variantBits & 0xc) === 0x8 ? 'RFC 9562 (القياسي)'
      : (variantBits & 0xe) === 0xc ? 'Microsoft (قديم)' : 'محجوز للمستقبل';
    var names = {
      1: 'v1 — مبني على الوقت وعنوان الجهاز', 2: 'v2 — DCE Security (نادر)',
      3: 'v3 — هاش MD5 لاسم ونطاق', 4: 'v4 — عشوائي', 5: 'v5 — هاش SHA-1 لاسم ونطاق',
      6: 'v6 — وقت قابل للترتيب (إعادة ترتيب v1)', 7: 'v7 — وقت Unix بالمللي ثانية + عشوائي',
      8: 'v8 — صيغة مخصصة'
    };
    var result = {
      uuid: s.toLowerCase(), version: version,
      versionName: names[version] || 'إصدار غير معروف (' + version + ')',
      variant: variant, timestamp: null, node: null, clockSequence: null,
      isNil: /^0+$/.test(hex), isMax: /^f+$/.test(hex)
    };
    if (result.isNil) result.versionName = 'Nil UUID — كله أصفار';
    if (result.isMax) result.versionName = 'Max UUID — كله F';
    if (version === 1 || version === 6) {
      var timeHex = version === 1
        ? hex.slice(13, 16) + hex.slice(8, 12) + hex.slice(0, 8)
        : hex.slice(0, 8) + hex.slice(8, 12) + hex.slice(13, 16);
      var gregorian100ns = BigInt('0x' + timeHex);
      var unixMs = Number((gregorian100ns - 122192928000000000n) / 10000n);
      result.timestamp = new Date(unixMs);
      result.clockSequence = parseInt(hex.slice(16, 20), 16) & 0x3fff;
      result.node = hex.slice(20).replace(/(.{2})(?=.)/g, '$1:');
    } else if (version === 7) {
      result.timestamp = new Date(parseInt(hex.slice(0, 12), 16));
    }
    return result;
  }

  /* ---- MAC address formatter ---- */
  function macAddressFormat(input) {
    var s = devCap(input, 'عنوان MAC', 50).trim();
    var hex = null;
    if (/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(s)) hex = s.replace(/[:-]/g, '');
    else if (/^([0-9a-f]{4}\.){2}[0-9a-f]{4}$/i.test(s)) hex = s.replace(/\./g, '');
    else if (/^[0-9a-f]{12}$/i.test(s)) hex = s;
    else err('عنوان MAC غير صالح — أمثلة: AA:BB:CC:DD:EE:FF أو AA-BB-CC-DD-EE-FF أو aabb.ccdd.eeff أو 12 خانة Hex من غير فواصل.');
    hex = hex.toLowerCase();
    var octets = [];
    for (var i = 0; i < 12; i += 2) octets.push(hex.slice(i, i + 2));
    var first = parseInt(octets[0], 16);
    return {
      colon: octets.join(':'),
      hyphen: octets.join('-'),
      cisco: hex.slice(0, 4) + '.' + hex.slice(4, 8) + '.' + hex.slice(8, 12),
      plain: hex,
      upperColon: octets.join(':').toUpperCase(),
      oui: octets.slice(0, 3).join(':').toUpperCase(),
      isMulticast: (first & 1) === 1,
      isLocallyAdministered: (first & 2) === 2,
      isBroadcast: hex === 'ffffffffffff'
    };
  }

  /* ---- IPv6 expand / compress ---- */
  function ipv6ExpandCompress(input) {
    var s = devCap(input, 'عنوان IPv6', 100).trim();
    if (s.indexOf('/') >= 0) err('اكتب عنوان IPv6 بس من غير بادئة CIDR — مثال: 2001:db8::1');
    if (s.indexOf('%') >= 0) err('معرّف المنطقة (Zone ID) بعد % مش مدعوم هنا — شيله واكتب العنوان بس.');
    var addr = s;
    if (addr.indexOf('.') >= 0) {
      var lastColon = addr.lastIndexOf(':');
      if (lastColon < 0) err('عنوان IPv6 غير صالح — الجزء IPv4 لازم ييجي بعد آخر نقطتين رأسيتين.');
      var v4 = parseIpv4(addr.slice(lastColon + 1), 'جزء IPv4 جوه IPv6');
      var hi = ((v4[0] << 8) | v4[1]).toString(16);
      var lo = ((v4[2] << 8) | v4[3]).toString(16);
      addr = addr.slice(0, lastColon + 1) + hi + ':' + lo;
    }
    var halves = addr.split('::');
    if (halves.length > 2) err('علامة :: بتظهر مرة واحدة بس في عنوان IPv6.');
    function parseGroups(part) {
      if (part === '') return [];
      return part.split(':').map(function (g) {
        if (!/^[0-9a-f]{1,4}$/i.test(g)) err('المجموعة «' + g + '» غير صالحة — كل مجموعة 1 لـ4 خانات Hex.');
        return parseInt(g, 16);
      });
    }
    var groups;
    if (halves.length === 2) {
      var left = parseGroups(halves[0]), right = parseGroups(halves[1]);
      var missing = 8 - left.length - right.length;
      if (missing < 1) err('علامة :: لازم تختصر مجموعة أصفار واحدة على الأقل، والمجموع الكلي 8.');
      groups = left.concat(new Array(missing).fill(0), right);
    } else {
      groups = parseGroups(addr);
      if (groups.length !== 8) {
        err('عنوان IPv6 من غير :: لازم يكون 8 مجموعات بالظبط — اللي كتبته ' + groups.length + '.');
      }
    }
    var expanded = groups.map(function (g) { return ('0000' + g.toString(16)).slice(-4); }).join(':');
    var bestStart = -1, bestLen = 0, curStart = -1, curLen = 0;
    groups.forEach(function (g, idx) {
      if (g === 0) {
        if (curStart < 0) { curStart = idx; curLen = 1; } else curLen++;
        if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; }
      } else { curStart = -1; curLen = 0; }
    });
    var compressed;
    if (bestLen < 2) {
      compressed = groups.map(function (g) { return g.toString(16); }).join(':');
    } else {
      var beforePart = groups.slice(0, bestStart).map(function (g) { return g.toString(16); }).join(':');
      var afterPart = groups.slice(bestStart + bestLen).map(function (g) { return g.toString(16); }).join(':');
      compressed = beforePart + '::' + afterPart;
    }
    var kind = 'عام (Global Unicast)';
    if (groups.every(function (g) { return g === 0; })) kind = 'غير محدد (Unspecified ::)';
    else if (groups.slice(0, 7).every(function (g) { return g === 0; }) && groups[7] === 1) kind = 'محلي (Loopback ::1)';
    else if ((groups[0] & 0xffc0) === 0xfe80) kind = 'رابط محلي (Link-local fe80::/10)';
    else if ((groups[0] & 0xfe00) === 0xfc00) kind = 'خاص محلي (Unique Local fc00::/7)';
    else if ((groups[0] & 0xff00) === 0xff00) kind = 'بث متعدد (Multicast ff00::/8)';
    else if (groups[0] === 0x2001 && groups[1] === 0x0db8) kind = 'توثيق وأمثلة (Documentation 2001:db8::/32)';
    else if (groups.slice(0, 5).every(function (g) { return g === 0; }) && groups[5] === 0xffff) kind = 'IPv4 مضمّن (IPv4-mapped)';
    return { expanded: expanded, compressed: compressed, groups: groups, kind: kind };
  }

  /* ---- CIDR splitter (IPv4) ---- */
  function cidrSplit(cidr, newPrefix) {
    var base = ipSubnet(cidr);
    var target = devIntIn(newPrefix, 'البادئة الجديدة', 0, 32);
    if (target < base.prefix) {
      err('البادئة الجديدة (' + target + ') أصغر من بادئة الشبكة الأصلية (/' + base.prefix + ') — التقسيم لازم يزوّد البادئة أو يساويها.');
    }
    var diff = target - base.prefix;
    if (diff > 10) err('التقسيم ده هيطلع أكتر من 1,024 شبكة فرعية — الحد الأقصى هنا فرق 10 بتات، قسّم على مراحل.');
    var count = Math.pow(2, diff);
    var size = Math.pow(2, 32 - target);
    var networkOctets = parseIpv4(base.network, 'عنوان الشبكة');
    var start = ipToInt(networkOctets);
    var subnets = [];
    for (var i = 0; i < count; i++) {
      var net = (start + i * size) >>> 0;
      var bcast = (net + size - 1) >>> 0;
      var first = target >= 31 ? net : (net + 1) >>> 0;
      var last = target >= 31 ? bcast : (bcast - 1) >>> 0;
      subnets.push({
        cidr: intToIp(net) + '/' + target, network: intToIp(net),
        broadcast: intToIp(bcast), firstHost: intToIp(first), lastHost: intToIp(last),
        usableHosts: target === 32 ? 1 : target === 31 ? 2 : size - 2
      });
    }
    return { base: base, newPrefix: target, count: count, subnets: subnets };
  }

  /* ---- PWA manifest generator (template) ---- */
  function pwaManifestGenerate(name, shortName, description, startUrl, display, themeColor, backgroundColor, icon192, icon512) {
    var appName = needText(name, 'اسم التطبيق').trim();
    if (appName.length > 100) err('اسم التطبيق طويل زيادة — الحد الأقصى 100 حرف.');
    var short = String(shortName == null || shortName === '' ? appName : shortName).trim();
    if (short.length > 30) err('الاسم المختصر طويل زيادة — الحد الأقصى 30 حرف عشان يظهر تحت الأيقونة.');
    var desc = String(description == null ? '' : description).trim();
    if (desc.length > 300) err('الوصف طويل زيادة — الحد الأقصى 300 حرف.');
    var start = String(startUrl == null || startUrl === '' ? '/' : startUrl).trim();
    if (!/^(\/|\.\/|\.\.\/)[^\s"'<>]*$/.test(start) && !/^https:\/\/[^\s"'<>]+$/.test(start)) {
      err('رابط البداية (start_url) لازم يكون مسار نسبي زي / أو ./ أو رابط https كامل.');
    }
    var disp = display || 'standalone';
    if (['standalone', 'fullscreen', 'minimal-ui', 'browser'].indexOf(disp) < 0) {
      err('اختر وضع العرض: standalone أو fullscreen أو minimal-ui أو browser.');
    }
    function color(value, what, fallback) {
      var c = String(value == null || value === '' ? fallback : value).trim();
      if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)) err('«' + what + '» لازم يكون لون Hex زي #0E2A47 أو #FFF.');
      return c.toLowerCase();
    }
    function iconPath(value, what) {
      var p = String(value == null ? '' : value).trim();
      if (!p) return null;
      if (p.length > 300 || /[\s"'<>]/.test(p) || /^(javascript|data|vbscript):/i.test(p)) {
        err('مسار أيقونة «' + what + '» غير صالح — اكتب مسار ملف زي /icons/icon-192.png.');
      }
      return p;
    }
    var icons = [];
    var i192 = iconPath(icon192, '192×192');
    var i512 = iconPath(icon512, '512×512');
    if (i192) icons.push({ src: i192, sizes: '192x192', type: 'image/png', purpose: 'any' });
    if (i512) icons.push({ src: i512, sizes: '512x512', type: 'image/png', purpose: 'any' });
    var manifest = {
      name: appName, short_name: short,
      start_url: start, scope: start.charAt(0) === '/' ? '/' : './',
      display: disp, lang: 'ar', dir: 'rtl',
      theme_color: color(themeColor, 'لون السمة', '#0e2a47'),
      background_color: color(backgroundColor, 'لون الخلفية', '#ffffff')
    };
    if (desc) manifest.description = desc;
    if (icons.length) manifest.icons = icons;
    return { manifest: manifest, json: JSON.stringify(manifest, null, 2), iconCount: icons.length };
  }
  /*__MORE_LOGIC__*/

  var TOOLS = [
    { id: 'json-formatter', cat: 'dev', name: 'تنسيق JSON', desc: 'نسّق أو صغّر أو رتّب مفاتيح JSON مع رسالة خطأ واضحة.',
      keywords: 'json formatter validator minify sort تنسيق تحقق',
      fields: [F('text', 'JSON', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"name":"AI BOX","tools":100}' }),
        SEL('mode', 'العملية', [OPT('format', 'تنسيق'), OPT('minify', 'تصغير (سطر واحد)'), OPT('sort', 'ترتيب المفاتيح + تنسيق')], 'format'),
        SEL('indent', 'المسافة البادئة', [OPT('2', 'مسافتين'), OPT('4', '4 مسافات'), OPT('tab', 'Tab')], '2')],
      run: function (v) { return { text: jsonFormat(v.text, v.mode, v.indent), filename: 'result.json', mime: 'application/json' }; } },
    { id: 'json-to-csv', cat: 'dev', name: 'JSON إلى CSV', desc: 'حوّل مصفوفة كائنات JSON لجدول CSV يفتح في Excel.',
      keywords: 'json to csv convert excel تحويل جدول',
      fields: [F('text', 'JSON (مصفوفة كائنات)', 'textarea', { wide: true, dir: 'ltr', placeholder: '[{"name":"أحمد","age":30},{"name":"سارة","age":25}]' })],
      run: function (v) { return { text: jsonToCsv(v.text), filename: 'result.csv', mime: 'text/csv' }; } },
    { id: 'csv-to-json', cat: 'dev', name: 'CSV إلى JSON', desc: 'حوّل جدول CSV لـJSON جاهز للاستخدام في الكود.',
      keywords: 'csv to json convert تحويل جدول اكسل',
      fields: [F('text', 'CSV (أول سطر هو العناوين)', 'textarea', { wide: true, dir: 'ltr', placeholder: 'name,age\nأحمد,30\nسارة,25' })],
      run: function (v) { return { text: csvToJson(v.text), filename: 'result.json', mime: 'application/json' }; } },
    { id: 'base64', cat: 'dev', name: 'Base64 ترميز وفك', desc: 'رمّز أو فك أي نص — بيدعم العربي UTF-8 بالكامل.',
      keywords: 'base64 encode decode ترميز فك تشفير',
      fields: [F('text', 'النص', 'textarea', { wide: true, dir: 'ltr' }),
        SEL('mode', 'العملية', [OPT('encode', 'ترميز (Encode)'), OPT('decode', 'فك الترميز (Decode)')], 'encode')],
      run: function (v) { return { text: v.mode === 'decode' ? base64Decode(v.text) : base64Encode(v.text) }; } },
    { id: 'url-encoder', cat: 'dev', name: 'ترميز الروابط URL', desc: 'رمّز أو فك روابط ونصوص عربية بأمان.',
      keywords: 'url encode decode percent رابط ترميز فك',
      fields: [F('text', 'النص أو الرابط', 'textarea', { wide: true, dir: 'ltr', placeholder: 'https://example.com/بحث?q=ذكاء اصطناعي' }),
        SEL('mode', 'العملية', [OPT('encode', 'ترميز (Encode)'), OPT('decode', 'فك الترميز (Decode)')], 'encode'),
        SEL('scope', 'النطاق', [OPT('component', 'جزء من الرابط (Component)'), OPT('full', 'رابط كامل (يحافظ على : / ? &)')], 'component')],
      run: function (v) { return { text: v.mode === 'decode' ? urlDecode(v.text, v.scope) : urlEncode(v.text, v.scope) }; } },
    { id: 'html-entities', cat: 'dev', name: 'HTML Entities', desc: 'حوّل الرموز الخاصة لصيغة آمنة داخل صفحات الويب أو العكس.',
      keywords: 'html entities encode decode escape رموز',
      fields: [F('text', 'النص', 'textarea', { wide: true, dir: 'ltr', placeholder: '<p>أهلا & سهلا</p>' }),
        SEL('mode', 'العملية', [OPT('encode', 'ترميز (Encode)'), OPT('decode', 'فك الترميز (Decode)')], 'encode')],
      run: function (v) { return { text: v.mode === 'decode' ? htmlEntitiesDecode(v.text) : htmlEntitiesEncode(v.text) }; } },
    { id: 'jwt-decoder', cat: 'dev', name: 'فك توكن JWT', desc: 'شوف محتوى التوكن وتاريخ انتهائه — من غير ما يغادر جهازك.',
      keywords: 'jwt decoder token فك توكن انتهاء',
      fields: [F('text', 'توكن JWT', 'textarea', { wide: true, dir: 'ltr', placeholder: 'eyJhbGciOi…' })],
      run: function (v) {
        var r = jwtDecode(v.text);
        var lines = ['تحذير: دي قراءة للمحتوى فقط — التوقيع (Signature) مش متتحقق منه هنا، فمتثقش في التوكن بناءً على الأداة دي.',
          '', 'Header:', JSON.stringify(r.header, null, 2), '', 'Payload:', JSON.stringify(r.payload, null, 2)];
        if (r.expiresAt) lines.push('', 'ينتهي في: ' + r.expiresAt.toLocaleString('ar-EG') + (r.expired ? '  (منتهي بالفعل)' : '  (لسه صالح من ناحية الوقت)'));
        else lines.push('', 'مفيش تاريخ انتهاء (exp) في التوكن.');
        return { text: lines.join('\n'), filename: 'jwt.json', mime: 'application/json' };
      } },
    { id: 'regex-tester', cat: 'dev', name: 'اختبار Regex', desc: 'جرّب النمط على نص وشوف كل المطابقات والمجموعات.',
      keywords: 'regex tester regular expression pattern اختبار نمط',
      fields: [F('pattern', 'النمط (Pattern)', 'text', { dir: 'ltr', placeholder: '\\d+' }),
        F('flags', 'Flags', 'text', { dir: 'ltr', value: 'g', hint: 'g شامل · i تجاهل الحالة · m متعدد الأسطر · s النقطة تشمل السطر الجديد' }),
        F('text', 'النص للاختبار', 'textarea', { wide: true, placeholder: 'الصق النص هنا…' })],
      run: function (v) {
        var matches = regexTest(v.pattern, v.flags, v.text);
        if (!matches.length) return { text: 'مفيش أي مطابقة في النص ده.' };
        var lines = ['عدد المطابقات: ' + matches.length, ''];
        matches.forEach(function (m, i) {
          lines.push((i + 1) + '. «' + m.match + '» — عند الموضع ' + m.index +
            (m.groups.length ? ' — المجموعات: ' + m.groups.map(function (g) { return g == null ? '(فاضية)' : '«' + g + '»'; }).join('، ') : ''));
        });
        return { text: lines.join('\n') };
      } },

    { id: 'cron-explainer', cat: 'dev', name: 'شرح Cron ومواعيد التشغيل', desc: 'اشرح تعبير Cron بالعربي وشوف أقرب 5 مواعيد تشغيل من دلوقتي.',
      keywords: 'cron explainer schedule crontab expression شرح جدولة مواعيد تشغيل',
      fields: [F('expr', 'تعبير Cron (5 خانات)', 'text', { wide: true, dir: 'ltr', value: '0 9 * * 1-5', placeholder: '0 9 * * MON-FRI', hint: 'الترتيب: دقيقة ساعة يوم-الشهر شهر يوم-الأسبوع — ويدعم */15 والمدى والقوائم وأسماء زي JAN وMON' })],
      run: function (v) {
        var r = cronExplain(v.expr);
        var lines = [r.description, '', 'أقرب 5 مواعيد تشغيل (بتوقيت جهازك):'];
        r.next.forEach(function (d, i) { lines.push((i + 1) + '. ' + cronFormatDate(d)); });
        return { text: lines.join('\n'), note: 'المواعيد محسوبة من لحظة التشغيل وبتوقيت جهازك.' };
      } },
    { id: 'sql-formatter', cat: 'dev', name: 'تنسيق SQL', desc: 'تنسيق أساسي لاستعلامات SQL: كلمات مفتاحية كبيرة وكل جزء في سطر.',
      keywords: 'sql formatter beautify query select تنسيق استعلام قاعدة بيانات',
      fields: [F('text', 'استعلام SQL', 'textarea', { wide: true, dir: 'ltr', placeholder: 'select id, name from users where age > 18 order by name;' })],
      run: function (v) {
        return { text: sqlFormat(v.text), filename: 'query.sql', mime: 'application/sql',
          note: 'تنسيق أساسي للقراءة — راجع الاستعلام قبل التنفيذ على قاعدة بيانات حقيقية.' };
      } },
    { id: 'xml-formatter', cat: 'dev', name: 'تنسيق XML والتحقق منه', desc: 'نسّق XML بمسافات بادئة، مع كشف الوسوم المفتوحة أو غير المتطابقة.',
      keywords: 'xml formatter validator beautify indent تنسيق تحقق وسوم',
      fields: [F('text', 'كود XML', 'textarea', { wide: true, dir: 'ltr', placeholder: '<root><item id="1">أهلا</item></root>' }),
        SEL('indent', 'المسافة البادئة', [OPT('2', 'مسافتين'), OPT('4', '4 مسافات'), OPT('tab', 'Tab')], '2')],
      run: function (v) { return { text: xmlFormat(v.text, v.indent), filename: 'result.xml', mime: 'application/xml' }; } },
    { id: 'json-path', cat: 'dev', name: 'استخراج قيمة بمسار JSON', desc: 'هات قيمة من جوه JSON بمسار زي user.address.city أو items[0].name.',
      keywords: 'json path query extract value مسار استخراج قيمة',
      fields: [F('text', 'JSON', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"user":{"name":"أحمد","tags":["a","b"]}}' }),
        F('path', 'المسار (Path)', 'text', { wide: true, dir: 'ltr', placeholder: 'user.tags[1]', hint: 'نقطة للمفاتيح وقوسين للفهارس — وينفع تبدأ بـ$' })],
      run: function (v) {
        var r = jsonPathQuery(v.text, v.path);
        var typeNames = { string: 'نص', number: 'رقم', boolean: 'قيمة منطقية' };
        var type = r.value === null ? 'قيمة فارغة (null)' : Array.isArray(r.value) ? 'مصفوفة' :
          typeof r.value === 'object' ? 'كائن' : (typeNames[typeof r.value] || typeof r.value);
        return { text: JSON.stringify(r.value, null, 2), filename: 'value.json', mime: 'application/json',
          note: 'نوع القيمة: ' + type + '.' };
      } },
    { id: 'hash-generator', cat: 'dev', name: 'مولّد هاش SHA', desc: 'احسب بصمة SHA-256 أو SHA-384 أو SHA-512 لأي نص على جهازك.',
      keywords: 'hash generator sha256 sha384 sha512 checksum fingerprint هاش بصمة تشفير',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'اكتب النص اللي عايز بصمته…' }),
        SEL('algo', 'الخوارزمية', [OPT('SHA-256', 'SHA-256'), OPT('SHA-384', 'SHA-384'), OPT('SHA-512', 'SHA-512')], 'SHA-256')],
      run: function (v) {
        return hashText(v.text, v.algo).then(function (hex) {
          return { text: hex, note: 'دي بصمة ' + v.algo + ' بصيغة Hex — الهاش اتجاه واحد ومبيتفكش للنص الأصلي.' };
        });
      } },
    { id: 'ip-subnet', cat: 'dev', name: 'حاسبة شبكات IP وCIDR', desc: 'من عنوان CIDR: الشبكة والبث وأول وآخر جهاز وعدد العناوين المتاحة.',
      keywords: 'ip subnet calculator cidr network broadcast hosts شبكة عناوين قناع',
      fields: [F('input', 'عنوان IP بصيغة CIDR', 'text', { wide: true, dir: 'ltr', value: '192.168.1.10/24', placeholder: '192.168.1.10/24' })],
      run: function (v) {
        var r = ipSubnet(v.input);
        var lines = [
          'العنوان: ' + r.ip + '/' + r.prefix + '  (' + r.kind + ')',
          'عنوان الشبكة (Network): ' + r.network,
          'عنوان البث (Broadcast): ' + r.broadcast,
          'قناع الشبكة (Subnet Mask): ' + r.mask,
          'القناع العكسي (Wildcard): ' + r.wildcard,
          'أول عنوان متاح: ' + r.firstHost,
          'آخر عنوان متاح: ' + r.lastHost,
          'إجمالي العناوين: ' + fmt(r.totalAddresses, 0),
          'العناوين المتاحة للأجهزة: ' + fmt(r.usableHosts, 0)
        ];
        if (r.prefix === 31) lines.push('ملحوظة: /31 شبكة نقطة لنقطة، والعنوانين الاتنين متاحين (RFC 3021).');
        if (r.prefix === 32) lines.push('ملحوظة: /32 عنوان جهاز واحد بس.');
        return { text: lines.join('\n') };
      } },
    { id: 'chmod-calculator', cat: 'dev', name: 'حاسبة صلاحيات chmod', desc: 'حوّل بين الصيغة الرقمية 755 والرمزية rwxr-xr-x مع شرح كل صلاحية.',
      keywords: 'chmod calculator permissions octal symbolic linux صلاحيات ملفات',
      fields: [SEL('mode', 'اتجاه التحويل', [OPT('octal', 'من رقمي لرمزي (755 ← rwxr-xr-x)'), OPT('symbolic', 'من رمزي لرقمي (rwxr-xr-x ← 755)')], 'octal'),
        F('input', 'الصلاحيات', 'text', { wide: true, dir: 'ltr', value: '755', placeholder: '755 أو rwxr-xr-x', hint: 'الرقمي 3 أو 4 أرقام من 0 لـ7، والرمزي 9 حروف rwx' })],
      run: function (v) {
        var r = chmodConvert(v.input, v.mode);
        var lines = [
          'الصيغة الرقمية: ' + r.octal + (r.special ? '' : '  (وبالخانة الخاصة: ' + r.octal4 + ')'),
          'الصيغة الرمزية: ' + r.symbolic,
          '',
          'المالك (Owner) — ' + r.owner + ': ' + chmodDescribeDigit(r.owner),
          'المجموعة (Group) — ' + r.group + ': ' + chmodDescribeDigit(r.group),
          'الآخرون (Others) — ' + r.others + ': ' + chmodDescribeDigit(r.others)
        ];
        if (r.special & 4) lines.push('بت خاص: setuid — الملف بيتنفذ بصلاحيات مالكه.');
        if (r.special & 2) lines.push('بت خاص: setgid — الملف بيتنفذ بصلاحيات مجموعته.');
        if (r.special & 1) lines.push('بت خاص: sticky — الحذف لمالك الملف بس (زي مجلد /tmp).');
        lines.push('', 'أمر جاهز: chmod ' + r.octal + ' اسم-الملف');
        return { text: lines.join('\n') };
      } },
    { id: 'http-status', cat: 'dev', name: 'معنى أكواد HTTP', desc: 'اكتب كود زي 404 أو 503 واعرف معناه وتصنيفه بالعربي.',
      keywords: 'http status code meaning 404 500 error اكواد حالة خطأ خادم',
      fields: [F('code', 'كود HTTP', 'text', { dir: 'ltr', value: '404', placeholder: '404' })],
      run: function (v) {
        var r = httpStatusInfo(v.code);
        return { text: r.code + ' ' + r.name + '\nالتصنيف: ' + r.category + '\nالمعنى: ' + r.meaning };
      } },
    { id: 'mime-lookup', cat: 'dev', name: 'بحث أنواع MIME', desc: 'من امتداد الملف لنوع MIME أو العكس — png أو image/png.',
      keywords: 'mime type lookup extension content-type امتداد ملف نوع',
      fields: [F('query', 'امتداد أو نوع MIME', 'text', { wide: true, dir: 'ltr', placeholder: 'png  أو  .pdf  أو  image/png' })],
      run: function (v) {
        var r = mimeLookup(v.query);
        var lines = r.kind === 'extension'
          ? ['الامتداد: .' + r.extension, 'نوع MIME: ' + r.mime]
          : ['نوع MIME: ' + r.mime, 'الامتدادات: ' + r.extensions.map(function (e) { return '.' + e; }).join('، ')];
        if (r.kind === 'extension' && r.extensions.length > 1) {
          lines.push('نفس النوع بيستخدم كمان مع: ' + r.extensions.map(function (e) { return '.' + e; }).join('، '));
        }
        if (/^(text\/|application\/json|application\/xml)/.test(r.mime)) {
          lines.push('ملحوظة: مع العربي غالبًا بتضيف charset=utf-8 في ترويسة Content-Type.');
        }
        return { text: lines.join('\n') };
      } },
    { id: 'user-agent-parser', cat: 'dev', name: 'تحليل User-Agent', desc: 'الصق نص User-Agent واعرف المتصفح ونظام التشغيل ونوع الجهاز.',
      keywords: 'user agent parser browser os device ua متصفح نظام تشغيل جهاز',
      fields: [F('text', 'نص User-Agent', 'textarea', { wide: true, dir: 'ltr', value: '', placeholder: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15…' })],
      run: function (v) {
        var r = userAgentParse(v.text);
        var lines = [
          'المتصفح: ' + r.browser + (r.browserVersion ? ' ' + r.browserVersion : ''),
          'نظام التشغيل: ' + r.os + (r.osVersion ? ' ' + r.osVersion : ''),
          'نوع الجهاز: ' + r.device,
          'موبايل؟ ' + (r.isMobile ? 'أيوه' : 'لا') + (r.isTablet ? ' (تابلت)' : ''),
          'محرك العرض: ' + r.engine
        ];
        return { text: lines.join('\n'), note: 'التعرف تقريبي من نص الـUA، وبعض المتصفحات بتجمّد أو بتخفي أجزاء منه للخصوصية.' };
      } },
    { id: 'query-string-parser', cat: 'dev', name: 'تحليل Query String', desc: 'فك باراميترز أي رابط أو Query String لأسطر واضحة مع فك الترميز.',
      keywords: 'query string parser url parameters params رابط باراميترز تحليل',
      fields: [F('input', 'الرابط أو Query String', 'textarea', { wide: true, dir: 'ltr', placeholder: 'https://example.com/search?q=ذكاء+اصطناعي&page=2' })],
      run: function (v) {
        var r = queryStringParse(v.input);
        var lines = ['عدد الباراميترز: ' + r.count, ''];
        r.params.forEach(function (p) { lines.push(p.key + ' = ' + p.value); });
        lines.push('', 'كـJSON:', JSON.stringify(r.grouped, null, 2));
        var note = r.invalidEncoding ? 'فيه ترميز % غير صالح في ' + r.invalidEncoding + ' موضع، فسيبته زي ما هو.' : null;
        return { text: lines.join('\n'), note: note, filename: 'params.json', mime: 'application/json' };
      } },
    { id: 'markdown-table', cat: 'dev', name: 'CSV إلى جدول Markdown', desc: 'حوّل جدول CSV لجدول Markdown جاهز للصق في README أو أي مستند.',
      keywords: 'csv to markdown table convert جدول ماركداون تحويل',
      fields: [F('text', 'CSV (أول سطر هو العناوين)', 'textarea', { wide: true, dir: 'ltr', placeholder: 'name,age\nأحمد,30\nسارة,25' })],
      run: function (v) {
        var table = markdownTable(v.text);
        var lineCount = table.split('\n').length;
        return { text: table, filename: 'table.md', mime: 'text/markdown',
          note: 'جدول من ' + Math.max(0, lineCount - 2) + ' صف بيانات.' };
      } },
    { id: 'html-to-text', cat: 'dev', name: 'استخراج النص من HTML', desc: 'شيل الوسوم والسكربتات والستايلات وخلي النص الظاهر بس، بأسطر مرتبة.',
      keywords: 'html to text strip tags extract plain text استخراج نص وسوم',
      fields: [F('text', 'كود HTML', 'textarea', { wide: true, dir: 'ltr', placeholder: '<h1>العنوان</h1><p>فقرة &amp; نص</p><ul><li>عنصر</li></ul>' })],
      run: function (v) { return { text: htmlToText(v.text), filename: 'result.txt', mime: 'text/plain' }; } },
    { id: 'css-minifier', cat: 'dev', name: 'تصغير وتنسيق CSS', desc: 'صغّر CSS للنشر أو نسّقه للقراءة، مع الحفاظ على النصوص وروابط url.',
      keywords: 'css minifier beautifier formatter compress تصغير تنسيق ضغط',
      fields: [F('text', 'كود CSS', 'textarea', { wide: true, dir: 'ltr', placeholder: '.card { color: #111; margin: 0 auto; }' }),
        SEL('mode', 'العملية', [OPT('minify', 'تصغير (Minify)'), OPT('beautify', 'تنسيق (Beautify)')], 'minify')],
      run: function (v) {
        var out = cssFormat(v.text, v.mode);
        var note = v.mode === 'minify'
          ? 'الحجم قبل: ' + fmt(String(v.text || '').length, 0) + ' حرف، بعد التصغير: ' + fmt(out.length, 0) + ' حرف.'
          : null;
        return { text: out, filename: v.mode === 'minify' ? 'style.min.css' : 'style.css', mime: 'text/css', note: note };
      } },

    { id: 'curl-to-fetch', cat: 'dev', name: 'تحويل cURL إلى fetch', desc: 'حوّل أمر cURL لكود fetch JavaScript جاهز — تحليل نصي بس، من غير تنفيذ أي حاجة.',
      keywords: 'curl to fetch javascript convert api request تحويل طلب',
      fields: [F('text', 'أمر cURL', 'textarea', { wide: true, dir: 'ltr', placeholder: 'curl -X POST https://api.example.com/users -H "Content-Type: application/json" -d \'{"name":"أحمد"}\'' })],
      run: function (v) {
        var r = curlToFetch(v.text);
        return { text: r.code, filename: 'request.js', mime: 'text/javascript',
          note: 'تحليل نصي على جهازك — الأمر ما اتنفذش ومفيش طلب اتبعت.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'gitignore-generator', cat: 'dev', name: 'توليد .gitignore', desc: 'ابني ملف .gitignore من قوالب جاهزة لمشروعك من غير تكرار أسطر.',
      keywords: 'gitignore generator node python react laravel vscode macos قالب تجاهل',
      fields: [F('node', 'Node.js', 'checkbox', { value: true }),
        F('python', 'Python', 'checkbox'),
        F('react', 'React', 'checkbox'),
        F('laravel', 'Laravel', 'checkbox'),
        F('java', 'Java', 'checkbox'),
        F('vscode', 'VS Code', 'checkbox', { value: true }),
        F('macos', 'macOS', 'checkbox'),
        F('windows', 'Windows', 'checkbox')],
      run: function (v) {
        return { text: gitignoreGenerate(v), filename: '.gitignore', mime: 'text/plain',
          note: 'قوالب مختصرة شائعة — راجعها وعدّلها حسب مشروعك قبل الالتزام بيها.' };
      } },
    { id: 'password-strength-checker', cat: 'dev', name: 'فحص قوة كلمة السر', desc: 'قيّم قوة كلمة سر على جهازك بس — ما بتتبعتش لأي مكان، والتقييم إرشادي.',
      keywords: 'password strength checker strong weak security كلمة سر قوة امان',
      fields: [F('password', 'كلمة السر', 'text', { wide: true, dir: 'ltr', placeholder: 'اكتبها هنا للفحص المحلي…', hint: 'بتتفحص على جهازك بس ومش بتتخزن ولا بتتبعت لأي خادم' })],
      run: function (v) {
        var r = passwordStrength(v.password);
        var classNames = [];
        if (r.classes.lower) classNames.push('حروف صغيرة');
        if (r.classes.upper) classNames.push('حروف كبيرة');
        if (r.classes.digit) classNames.push('أرقام');
        if (r.classes.symbol) classNames.push('رموز');
        if (r.classes.otherLetter) classNames.push('حروف غير لاتينية');
        var lines = ['التقييم: ' + r.label + '  (' + r.score + ' من 100)',
          'الطول: ' + r.length + ' حرف',
          'أنواع الحروف: ' + (classNames.join('، ') || '—'),
          'تقدير العشوائية (Entropy): حوالي ' + r.entropyBits + ' بت'];
        if (r.issues.length) {
          lines.push('', 'نقاط ضعف:');
          r.issues.forEach(function (x) { lines.push('- ' + x); });
        }
        if (r.tips.length) {
          lines.push('', 'نصائح:');
          r.tips.forEach(function (x) { lines.push('- ' + x); });
        }
        return { text: lines.join('\n'),
          note: 'الفحص محلي بالكامل وكلمة السر ما غادرتش جهازك. التقييم إرشادي تقريبي، مش ضمان أمان — الأهم: كلمة فريدة لكل حساب + التحقق بخطوتين.' };
      } },
    { id: 'arabic-fake-data', cat: 'dev', name: 'بيانات تجريبية عربية', desc: 'ولّد أسماء ومدن وشركات وإيميلات وهواتف مصرية وهمية للتجربة، JSON أو CSV.',
      keywords: 'fake data generator arabic egyptian names test بيانات وهمية تجريبية اسماء',
      fields: [F('count', 'عدد السجلات (1–500)', 'number', { value: 10 }),
        SEL('format', 'الصيغة', [OPT('json', 'JSON'), OPT('csv', 'CSV')], 'json')],
      run: function (v) {
        var r = arabicFakeData(v.count, v.format);
        return { text: r.output, filename: 'fake-data.' + r.format,
          mime: r.format === 'json' ? 'application/json' : 'text/csv',
          note: 'كل البيانات وهمية مولّدة عشوائيًا للتجربة — الإيميلات على example.com والأرقام مش بتاعة أشخاص حقيقيين بقصد، فمتستخدمهاش للتواصل.' };
      } },
    { id: 'readme-generator', cat: 'dev', name: 'توليد README', desc: 'ابني ملف README.md من قالب واضح: اسم ووصف ومميزات وتثبيت واستخدام وترخيص.',
      keywords: 'readme generator markdown github project توليد ملف مشروع توثيق',
      fields: [F('name', 'اسم المشروع', 'text', { wide: true, placeholder: 'اسم المشروع' }),
        F('description', 'وصف قصير', 'textarea', { wide: true, placeholder: 'المشروع ده بيعمل إيه ولمين؟' }),
        F('features', 'المميزات (كل ميزة في سطر)', 'textarea', { wide: true, placeholder: 'سريع وخفيف\nيدعم العربي' }),
        F('install', 'أوامر التثبيت', 'textarea', { wide: true, dir: 'ltr', placeholder: 'npm install my-project' }),
        F('usage', 'أمثلة الاستخدام', 'textarea', { wide: true, dir: 'ltr', placeholder: 'npm start' }),
        SEL('license', 'الترخيص', [OPT('MIT', 'MIT'), OPT('Apache-2.0', 'Apache License 2.0'),
          OPT('GPL-3.0', 'GNU GPL v3'), OPT('BSD', 'BSD'), OPT('none', 'من غير قسم ترخيص')], 'MIT')],
      run: function (v) {
        return { text: readmeGenerate(v), filename: 'README.md', mime: 'text/markdown',
          note: 'ده قالب بداية معلن — راجعه وكمّله بروابط وصور مشروعك، ولو اخترت ترخيص حط ملف LICENSE نفسه في المشروع.' };
      } },
    { id: 'css-unit-converter', cat: 'dev', name: 'تحويل وحدات CSS', desc: 'حوّل بين px وrem وem و% وvw وvh وpt بحجم خط أساس وأبعاد شاشة من عندك.',
      keywords: 'css unit converter px rem em vw vh pt تحويل وحدات مقاسات',
      fields: [F('value', 'القيمة', 'number', { value: 16 }),
        SEL('from', 'من وحدة', [OPT('px', 'px'), OPT('rem', 'rem'), OPT('em', 'em'), OPT('%', '%'),
          OPT('vw', 'vw'), OPT('vh', 'vh'), OPT('pt', 'pt')], 'px'),
        F('baseFont', 'حجم الخط الأساس (px)', 'number', { value: 16 }),
        F('viewportW', 'عرض الشاشة (px)', 'number', { value: 1280 }),
        F('viewportH', 'ارتفاع الشاشة (px)', 'number', { value: 800 })],
      run: function (v) {
        var r = cssUnitConvert(v.value, v.from, v.baseFont, v.viewportW, v.viewportH);
        var lines = [r.value + r.from + ' تساوي:',
          'px:  ' + r.px + 'px', 'rem: ' + r.rem + 'rem', 'em:  ' + r.em + 'em',
          '%:   ' + r.percent + '%', 'vw:  ' + r.vw + 'vw', 'vh:  ' + r.vh + 'vh',
          'pt:  ' + r.pt + 'pt'];
        return { text: lines.join('\n'),
          note: 'الـem والـ% محسوبين على حجم الخط الأساس اللي دخلته (' + r.baseFont +
            'px) — في المتصفح الـem والـ% بيتبعوا حجم خط العنصر الأب فعليًا.' };
      } },
    { id: 'json-schema-checker', cat: 'dev', name: 'فحص JSON Schema (مبسّط)', desc: 'افحص JSON ضد Schema مبسّط: النوع والحقول المطلوبة والقيم المسموحة والحدود، بتقرير بالمسار.',
      keywords: 'json schema validator check required type enum تحقق مخطط فحص',
      fields: [F('json', 'JSON المراد فحصه', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"name":"أحمد","age":30}' }),
        F('schema', 'JSON Schema', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"type":"object","required":["name"],"properties":{"age":{"type":"integer","minimum":0}}}' })],
      run: function (v) {
        var r = jsonSchemaCheck(v.json, v.schema);
        var lines = [];
        if (r.valid) lines.push('صالح — الـJSON مطابق للـSchema المبسّط ده.');
        else {
          lines.push('غير صالح — فيه ' + r.errors.length + ' خطأ:', '');
          r.errors.forEach(function (e, i) { lines.push((i + 1) + '. ' + e.path + ' — ' + e.message); });
        }
        if (r.warnings.length) {
          lines.push('', 'تنبيهات:');
          r.warnings.forEach(function (w) { lines.push('- ' + w); });
        }
        return { text: lines.join('\n'),
          note: 'فاحص مبسّط بيدعم type وrequired وproperties وitems وenum وconst وminimum/maximum وminLength/maxLength وpattern وminItems/maxItems وadditionalProperties — مش المواصفة الكاملة (مفيش $ref ولا allOf/anyOf مثلًا).' };
      } },
    { id: 'meta-tags-generator', cat: 'dev', name: 'توليد وسوم Meta وSEO', desc: 'ولّد وسوم SEO وOpen Graph وTwitter Card جاهزة للصق في head الصفحة.',
      keywords: 'meta tags generator seo open graph twitter card og وسوم مشاركة بحث',
      fields: [F('title', 'عنوان الصفحة', 'text', { wide: true, placeholder: 'عنوان يظهر في البحث والمشاركة' }),
        F('description', 'وصف الصفحة', 'textarea', { wide: true, placeholder: 'وصف مختصر في حدود 150 حرف' }),
        F('url', 'رابط الصفحة', 'text', { wide: true, dir: 'ltr', placeholder: 'https://example.com/page' }),
        F('image', 'رابط صورة المشاركة', 'text', { wide: true, dir: 'ltr', placeholder: 'https://example.com/cover.jpg' }),
        F('siteName', 'اسم الموقع', 'text', { placeholder: 'AI BOX' }),
        SEL('type', 'نوع الصفحة (og:type)', [OPT('website', 'website'), OPT('article', 'article'),
          OPT('product', 'product'), OPT('profile', 'profile')], 'website'),
        SEL('card', 'بطاقة تويتر', [OPT('summary_large_image', 'صورة كبيرة (summary_large_image)'),
          OPT('summary', 'ملخص (summary)')], 'summary_large_image'),
        F('locale', 'اللغة (Locale)', 'text', { dir: 'ltr', value: 'ar_EG' })],
      run: function (v) {
        var r = metaTagsGenerate(v);
        return { text: r.html, filename: 'meta-tags.html', mime: 'text/html',
          note: 'الصق الناتج جوه وسم head.' + (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'duplicate-url-checker', cat: 'dev', name: 'كشف الروابط المكررة', desc: 'اكتشف الروابط المكررة في قائمة مع توحيد www والشرطة الأخيرة والبروتوكول.',
      keywords: 'duplicate url checker dedupe links repeated روابط مكررة تكرار قائمة',
      fields: [F('text', 'الروابط (كل رابط في سطر)', 'textarea', { wide: true, dir: 'ltr', placeholder: 'https://example.com/page\nhttp://www.example.com/page/' }),
        F('ignoreWww', 'اعتبر www وبدونها نفس الرابط', 'checkbox', { value: true }),
        F('ignoreTrailingSlash', 'تجاهل الشرطة الأخيرة /', 'checkbox', { value: true }),
        F('ignoreProtocol', 'اعتبر http وhttps نفس الرابط', 'checkbox')],
      run: function (v) {
        var r = duplicateUrlCheck(v.text, v);
        var lines = ['إجمالي الأسطر: ' + r.total,
          'روابط صالحة: ' + r.valid,
          'روابط فريدة بعد التوحيد: ' + r.unique,
          'تكرارات زيادة: ' + r.duplicateCount];
        if (r.duplicates.length) {
          lines.push('', 'المجموعات المكررة:');
          r.duplicates.forEach(function (g) {
            lines.push('', '• ' + g.normalized + '  (×' + g.count + ')');
            g.urls.forEach(function (u) { lines.push('  - ' + u); });
          });
        } else lines.push('', 'مفيش أي رابط مكرر.');
        if (r.invalid.length) {
          lines.push('', 'أسطر مش روابط صالحة (' + r.invalid.length + '):');
          r.invalid.forEach(function (u) { lines.push('- ' + u); });
        }
        return { text: lines.join('\n'),
          note: 'التوحيد بيتجاهل كمان ترتيب باراميترز الاستعلام والجزء اللي بعد #.' };
      } },
    { id: 'env-to-json', cat: 'dev', name: 'تحويل .env وJSON', desc: 'حوّل ملف .env لـJSON والعكس، مع تجاهل التعليقات والتعامل مع علامات التنصيص.',
      keywords: 'env to json dotenv convert variables environment تحويل متغيرات بيئة',
      fields: [SEL('mode', 'اتجاه التحويل', [OPT('env-to-json', 'من .env إلى JSON'),
          OPT('json-to-env', 'من JSON إلى .env')], 'env-to-json'),
        F('text', 'المحتوى', 'textarea', { wide: true, dir: 'ltr', placeholder: '# إعدادات\nPORT=3000\nDATABASE_URL="postgres://localhost/db"' })],
      run: function (v) {
        var r = envConvert(v.text, v.mode);
        var toJson = v.mode !== 'json-to-env';
        return { text: r.output, filename: toJson ? 'env.json' : '.env',
          mime: toJson ? 'application/json' : 'text/plain',
          note: 'اتحوّل ' + r.count + ' متغير. قيم .env نصوص دايمًا، فالأرقام بتطلع في JSON كنصوص.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'semver-compare', cat: 'dev', name: 'مقارنة إصدارات SemVer', desc: 'قارن إصدارين بصيغة SemVer واعرف مين الأحدث وأي جزء اختلف بالظبط.',
      keywords: 'semver compare version major minor patch prerelease مقارنة اصدار نسخة',
      fields: [F('a', 'الإصدار الأول', 'text', { dir: 'ltr', value: '1.4.2', placeholder: '1.4.2' }),
        F('b', 'الإصدار الثاني', 'text', { dir: 'ltr', value: '2.0.0-beta.1', placeholder: '2.0.0-beta.1' })],
      run: function (v) {
        var r = semverCompare(v.a, v.b);
        var lines = [r.relation];
        if (r.differences.length) {
          lines.push('', 'الفروق:');
          r.differences.forEach(function (d) { lines.push('- ' + d); });
        } else lines.push('مفيش أي فرق بين الإصدارين.');
        return { text: lines.join('\n'),
          note: 'المقارنة حسب مواصفة SemVer: الإصدار النهائي أحدث من نسخته التجريبية (1.0.0 أحدث من 1.0.0-beta).' };
      } },
    { id: 'cron-builder', cat: 'dev', name: 'بناء تعبير Cron', desc: 'ابني تعبير Cron من اختيارات بسيطة بدل ما تكتبه بإيدك، مع شرح وأقرب مواعيد.',
      keywords: 'cron builder generator schedule expression crontab بناء جدولة تعبير',
      fields: [SEL('mode', 'نوع الجدولة', [OPT('every-minutes', 'كل كم دقيقة'),
          OPT('every-hours', 'كل كم ساعة'), OPT('daily', 'كل يوم في وقت محدد'),
          OPT('weekdays', 'أيام العمل (الاثنين–الجمعة)'), OPT('weekly', 'مرة أسبوعيًا'),
          OPT('monthly', 'مرة شهريًا')], 'daily'),
        F('every', 'كل كم؟ (لخياري الدقائق/الساعات)', 'number', { value: 15 }),
        F('minute', 'عند الدقيقة (لخيار كل كم ساعة)', 'number', { value: 0 }),
        F('time', 'الوقت', 'time', { value: '09:00' }),
        SEL('weekday', 'يوم الأسبوع', [OPT('0', 'الأحد'), OPT('1', 'الاثنين'), OPT('2', 'الثلاثاء'),
          OPT('3', 'الأربعاء'), OPT('4', 'الخميس'), OPT('5', 'الجمعة'), OPT('6', 'السبت')], '1'),
        F('monthDay', 'يوم الشهر (للشهري)', 'number', { value: 1 })],
      run: function (v) {
        var r = cronBuild(v);
        var lines = ['تعبير Cron:', r.expression, '', r.summary, '', r.description,
          '', 'أقرب 5 مواعيد تشغيل (بتوقيت جهازك):'];
        r.next.forEach(function (d, i) { lines.push((i + 1) + '. ' + cronFormatDate(d)); });
        return { text: lines.join('\n'),
          note: 'الخانات بالترتيب: دقيقة ساعة يوم-الشهر شهر يوم-الأسبوع. املأ بس الخانات اللي تخص نوع الجدولة اللي اخترته.' };
      } },
    { id: 'regex-escape', cat: 'dev', name: 'هروب نص لـRegex', desc: 'حوّل أي نص عادي لصيغة آمنة تُستخدم حرفيًا جوه Regex من غير ما رموزه تتفسر.',
      keywords: 'regex escape literal special characters هروب رموز نص حرفي',
      fields: [F('text', 'النص العادي', 'textarea', { wide: true, dir: 'ltr', placeholder: 'price: $5.00 (50% off?)' }),
        F('extra', 'هروب إضافي لرموز - و# و/', 'checkbox')],
      run: function (v) {
        return { text: regexEscape(v.text, v.extra),
          note: v.extra
            ? 'الهروب الإضافي لـ- مفيد جوه مجموعات الحروف [ ]، و# و/ مفيدين في نكهات Regex تانية — بس متستخدمش \\- و\\# مع علم u في JavaScript.'
            : 'الناتج بيطابق النص حرفيًا. فعّل الهروب الإضافي لو هتحطه جوه [ ] أو هتستخدمه برّه JavaScript.' };
      } },
    { id: 'json-diff', cat: 'dev', name: 'مقارنة JSON (Diff)', desc: 'قارن JSONين وشوف اللي اتضاف واتحذف واتغير، كل فرق بمساره.',
      keywords: 'json diff compare difference changes مقارنة فروق اختلاف',
      fields: [F('a', 'JSON الأول (القديم)', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"name":"أحمد","age":30}' }),
        F('b', 'JSON الثاني (الجديد)', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"name":"أحمد","age":31,"city":"القاهرة"}' })],
      run: function (v) {
        var r = jsonDiff(v.a, v.b);
        if (r.identical) return { text: 'الـJSONين متطابقين تمامًا — مفيش أي فرق.' };
        function preview(x) {
          var s = JSON.stringify(x);
          return s && s.length > 120 ? s.slice(0, 120) + '…' : s;
        }
        var labels = { added: 'مضاف', removed: 'محذوف', changed: 'متغير' };
        var lines = ['الفروق: ' + r.changes.length + ' (مضاف ' + r.counts.added +
          '، محذوف ' + r.counts.removed + '، متغير ' + r.counts.changed + ')', ''];
        r.changes.forEach(function (c) {
          if (c.kind === 'added') lines.push('+ ' + c.path + ' (' + labels[c.kind] + '): ' + preview(c.newValue));
          else if (c.kind === 'removed') lines.push('- ' + c.path + ' (' + labels[c.kind] + '): ' + preview(c.oldValue));
          else lines.push('~ ' + c.path + ' (' + labels[c.kind] + '): ' + preview(c.oldValue) + ' ← ' + preview(c.newValue));
        });
        return { text: lines.join('\n'),
          note: r.truncated ? 'الفروق أكتر من 500، فعرضت أول 500 بس.' : 'المقارنة بالمسار، والمصفوفات بتتقارن عنصر بعنصر بنفس الفهرس.' };
      } },
    { id: 'json-flatten', cat: 'dev', name: 'تسطيح JSON وفكّه', desc: 'سطّح JSON متداخل لمفاتيح بنقط زي user.address.city، أو اعكس العملية.',
      keywords: 'json flatten unflatten nested dot keys تسطيح متداخل مفاتيح',
      fields: [SEL('mode', 'العملية', [OPT('flatten', 'تسطيح (Flatten)'),
          OPT('unflatten', 'فك التسطيح (Unflatten)')], 'flatten'),
        F('text', 'JSON', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"user":{"name":"أحمد","tags":["a","b"]}}' })],
      run: function (v) {
        var out = v.mode === 'unflatten' ? jsonUnflatten(v.text) : jsonFlatten(v.text);
        return { text: JSON.stringify(out, null, 2), filename: 'result.json', mime: 'application/json',
          note: 'فهارس المصفوفات بتتكتب كأجزاء رقمية في المفتاح (tags.0)، والنقطة اللي جوه اسم مفتاح أصلًا بتتهرب بـ\\.' };
      } },
    { id: 'typescript-from-json', cat: 'dev', name: 'توليد TypeScript من JSON', desc: 'استنتج واجهات TypeScript من عينة JSON: أنواع ومصفوفات وحقول اختيارية.',
      keywords: 'typescript from json interface types generate توليد واجهات انواع',
      fields: [F('text', 'عينة JSON', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"id":1,"name":"أحمد","tags":["a"],"address":{"city":"القاهرة"}}' }),
        F('rootName', 'اسم النوع الرئيسي', 'text', { dir: 'ltr', value: 'Root', placeholder: 'User' })],
      run: function (v) {
        return { text: typescriptFromJson(v.text, v.rootName), filename: 'types.ts',
          mime: 'text/typescript',
          note: 'الاستنتاج من العينة دي بس: الحقل اللي غايب في بعض عناصر المصفوفة بيطلع اختياري (?)، والمصفوفة الفاضية بتطلع unknown[] — راجع الناتج وسمّي الواجهات على ذوقك.' };
      } },
    { id: 'robots-txt-generator', cat: 'dev', name: 'توليد robots.txt', desc: 'ابني ملف robots.txt بقواعد سماح ومنع ورابط Sitemap ومهلة زحف اختيارية.',
      keywords: 'robots txt generator disallow allow sitemap crawl زحف منع سماح محركات بحث',
      fields: [F('userAgent', 'الزاحف (User-agent)', 'text', { dir: 'ltr', value: '*', placeholder: '* أو Googlebot' }),
        F('disallow', 'مسارات ممنوعة (كل مسار في سطر)', 'textarea', { wide: true, dir: 'ltr', placeholder: '/admin/\n/private/' }),
        F('allow', 'مسارات مسموحة استثناءً (كل مسار في سطر)', 'textarea', { wide: true, dir: 'ltr', placeholder: '/admin/public/' }),
        F('sitemap', 'رابط Sitemap (اختياري)', 'text', { wide: true, dir: 'ltr', placeholder: 'https://example.com/sitemap.xml' }),
        F('crawlDelay', 'مهلة الزحف بالثواني (اختياري)', 'number', { placeholder: '10' })],
      run: function (v) {
        return { text: robotsTxtGenerate(v), filename: 'robots.txt', mime: 'text/plain',
          note: 'حط الملف في جذر الموقع (example.com/robots.txt). هو إرشاد للزواحف المهذبة مش حماية — متعتمدش عليه لإخفاء صفحات حساسة.' };
      } },
    { id: 'sitemap-generator', cat: 'dev', name: 'توليد sitemap.xml', desc: 'حوّل قائمة روابط لملف sitemap.xml مع تاريخ تعديل وتكرار وأولوية اختيارية.',
      keywords: 'sitemap xml generator urls seo خريطة موقع روابط محركات بحث',
      fields: [F('text', 'الروابط (كل رابط في سطر)', 'textarea', { wide: true, dir: 'ltr', placeholder: 'https://example.com/\nhttps://example.com/about' }),
        F('lastmod', 'تاريخ آخر تعديل (اختياري)', 'date'),
        SEL('changefreq', 'تكرار التغيير (اختياري)', [OPT('', 'من غير تحديد'),
          OPT('always', 'always'), OPT('hourly', 'hourly'), OPT('daily', 'daily'),
          OPT('weekly', 'weekly'), OPT('monthly', 'monthly'), OPT('yearly', 'yearly'),
          OPT('never', 'never')], ''),
        F('priority', 'الأولوية 0.0–1.0 (اختياري)', 'number', { placeholder: '0.8' })],
      run: function (v) {
        var r = sitemapGenerate(v.text, v);
        return { text: r.xml, filename: 'sitemap.xml', mime: 'application/xml',
          note: 'فيه ' + r.count + ' رابط.' +
            (r.duplicatesRemoved ? ' شلت ' + r.duplicatesRemoved + ' رابط مكرر.' : '') +
            ' حطه في جذر الموقع واذكره في robots.txt.' };
      } },
    { id: 'mock-api-json-generator', cat: 'dev', name: 'توليد بيانات Mock JSON', desc: 'ولّد سجلات JSON وهمية من قالب حقول تحدده بنفسك، ببذرة اختيارية لنتائج ثابتة.',
      keywords: 'mock api json generator fake data seed test بيانات وهمية تجريبية قالب بذرة',
      fields: [F('template', 'قالب الحقول (كل حقل في سطر: الاسم:النوع)', 'textarea', { wide: true, dir: 'ltr',
          value: 'id:id\nname:name\nemail:email\nage:int:18-60\nrole:enum:admin|user|guest\nactive:bool',
          hint: 'الأنواع: id, uuid, name, email, phone, city, company, int:min-max, float, price, bool, date, word, sentence, url, enum:a|b|c' }),
        F('count', 'عدد السجلات (1–500)', 'number', { value: 5 }),
        F('seed', 'بذرة العشوائية (اختياري — نفس البذرة = نفس البيانات)', 'text', { dir: 'ltr', placeholder: 'demo-1' })],
      run: function (v) {
        var r = mockApiJsonGenerate(v.template, v.count, v.seed);
        return { text: r.json, filename: 'mock-data.json', mime: 'application/json',
          note: 'اتولّد ' + r.count + ' سجل بحقول: ' + r.fields.join('، ') + '. ' +
            (r.seeded ? 'ببذرة ثابتة — نفس القالب والبذرة هيدّوك نفس البيانات كل مرة.'
                      : 'من غير بذرة — البيانات هتتغير كل تشغيلة.') +
            ' كلها وهمية للتجربة، والإيميلات على example.com.' };
      } },
    { id: 'regex-explainer', cat: 'dev', name: 'شرح Regex (مبسّط)', desc: 'اشرح نمط Regex جزء جزء بالعربي — شرح مبسّط معلن، مش مرجع كامل لمواصفة المحرك.',
      keywords: 'regex explainer explain pattern regular expression شرح نمط تعبير منتظم',
      fields: [F('pattern', 'النمط (Pattern)', 'text', { wide: true, dir: 'ltr', value: '^\\d{3}-\\w+$', placeholder: '^(a|b)+$' }),
        F('flags', 'Flags (اختياري)', 'text', { dir: 'ltr', placeholder: 'gim', hint: 'g شامل · i تجاهل الحالة · m متعدد الأسطر · s النقطة تشمل السطر الجديد · u يونيكود' })],
      run: function (v) {
        var r = regexExplain(v.pattern, v.flags);
        var lines = ['النمط: ' + r.pattern + (r.flags ? '  (Flags: ' + r.flags + ')' : ''), ''];
        r.parts.forEach(function (part, idx) {
          lines.push((idx + 1) + '. «' + part.token + '» — ' + part.meaning);
        });
        if (r.flagMeanings.length) lines.push('', 'الـFlags:', r.flagMeanings.join('\n'));
        return { text: lines.join('\n'),
          note: 'شرح مبسّط لأجزاء النمط الشائعة — مش بديل عن توثيق محرك Regex، والسلوك الدقيق (خصوصًا التراجع Backtracking) بره نطاقه.' };
      } },
    { id: 'html-to-jsx', cat: 'dev', name: 'تحويل HTML إلى JSX', desc: 'حوّل HTML لـJSX: class تبقى className، الوسوم المفردة تتقفل، وstyle يبقى كائن.',
      keywords: 'html to jsx convert react class classname تحويل رياكت وسوم',
      fields: [F('text', 'كود HTML', 'textarea', { wide: true, dir: 'ltr',
        placeholder: '<div class="box" style="font-size:16px;color:red"><img src="a.png"><br></div>' })],
      run: function (v) {
        var r = htmlToJsx(v.text);
        return { text: r.jsx, filename: 'component.jsx', mime: 'text/plain',
          note: 'تحويل نصي مبسّط: بيبدّل أسماء الخصائص المعروفة ويقفل الوسوم المفردة ويحوّل style لكائن — مش محلل DOM كامل، فراجع الناتج قبل الاستخدام.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'css-to-tailwind-approx', cat: 'dev', name: 'CSS إلى Tailwind (تقريبي)', desc: 'حوّل خصائص CSS الشائعة لكلاسات Tailwind — تحويل تقريبي معلن مع قائمة باللي ما اتحوّلش.',
      keywords: 'css to tailwind convert classes utility تحويل كلاسات تقريبي',
      fields: [F('text', 'خصائص CSS أو قاعدة كاملة', 'textarea', { wide: true, dir: 'ltr',
        placeholder: 'display: flex; justify-content: center; padding: 16px; color: #ffffff;' })],
      run: function (v) {
        var r = cssToTailwindApprox(v.text);
        var lines = [r.className || '(مفيش كلاسات اتولّدت)'];
        if (r.unconverted.length) {
          lines.push('', 'ما اتحوّلش (' + r.unconverted.length + '):');
          r.unconverted.forEach(function (u) {
            lines.push('- ' + u.property + (u.value ? ': ' + u.value : '') + ' — ' + u.reason);
          });
        }
        return { text: lines.join('\n'),
          note: 'تحويل تقريبي للخصائص الشائعة بس (مسافات بمقياس 4px وقيم Arbitrary عند اللزوم) — مش ترجمة كاملة لـCSS، وراجع الكلاسات على إصدار Tailwind اللي عندك.' };
      } },
    { id: 'docker-compose-generator', cat: 'dev', name: 'توليد docker-compose', desc: 'ابني ملف docker-compose.yml لخدمة واحدة: صورة ومنافذ وبيئة وأحجام واعتماديات.',
      keywords: 'docker compose generator yaml service container توليد حاوية خدمة منافذ',
      fields: [F('service', 'اسم الخدمة', 'text', { dir: 'ltr', value: 'web', placeholder: 'web' }),
        F('image', 'الصورة (Image)', 'text', { dir: 'ltr', value: 'nginx:alpine', placeholder: 'postgres:16-alpine' }),
        F('ports', 'المنافذ (كل واحد في سطر host:container)', 'textarea', { dir: 'ltr', placeholder: '8080:80' }),
        F('environment', 'متغيرات البيئة (KEY=value كل واحد في سطر)', 'textarea', { dir: 'ltr', placeholder: 'NODE_ENV=production' }),
        F('volumes', 'الأحجام (source:target كل واحد في سطر)', 'textarea', { dir: 'ltr', placeholder: './data:/app/data' }),
        SEL('restart', 'إعادة التشغيل', [OPT('', 'من غير تحديد'), OPT('unless-stopped', 'unless-stopped'),
          OPT('always', 'always'), OPT('on-failure', 'on-failure'), OPT('no', 'no')], ''),
        F('dependsOn', 'يعتمد على خدمات (مفصولة بفواصل)', 'text', { dir: 'ltr', placeholder: 'db, redis' }),
        F('command', 'أمر التشغيل (اختياري)', 'text', { wide: true, dir: 'ltr', placeholder: 'npm start' })],
      run: function (v) {
        return { text: dockerComposeGenerate(v), filename: 'docker-compose.yml', mime: 'text/yaml',
          note: 'قالب بداية لخدمة واحدة بصيغة Compose الحديثة (من غير مفتاح version القديم) — راجعه وجرّب docker compose config قبل التشغيل، ومتحطش أسرار حقيقية في environment.' };
      } },
    { id: 'sql-to-json-schema', cat: 'dev', name: 'SQL إلى JSON Schema (مبسّط)', desc: 'حوّل CREATE TABLE مبسّط لـJSON Schema: أنواع وحقول مطلوبة وقيم افتراضية، بحدود معلنة.',
      keywords: 'sql create table to json schema convert مخطط جدول تحويل اعمدة',
      fields: [F('text', 'جملة CREATE TABLE', 'textarea', { wide: true, dir: 'ltr',
        placeholder: 'CREATE TABLE users (\n  id INT PRIMARY KEY,\n  name VARCHAR(100) NOT NULL,\n  age INT DEFAULT 18\n);' })],
      run: function (v) {
        var r = sqlToJsonSchema(v.text);
        return { text: JSON.stringify(r.schema, null, 2), filename: r.table + '.schema.json',
          mime: 'application/json',
          note: 'تحويل مبسّط معلن الحدود: أنواع وأعمدة شائعة بس، والأعمدة القابلة لـNULL نوعها بيضم null، وقيود الجدول المعقدة (مفاتيح خارجية وCHECK) بتتسجل كتنبيهات مش بتتحول.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'uuid-v7-ulid-generator', cat: 'dev', name: 'توليد UUID v7 وULID', desc: 'ولّد معرّفات UUID v7 أو ULID مرتبة بالوقت، بعدد تختاره وعشوائية آمنة من جهازك.',
      keywords: 'uuid v7 ulid generator id sortable معرّف توليد مرتب وقت',
      fields: [SEL('type', 'النوع', [OPT('uuidv7', 'UUID v7'), OPT('ulid', 'ULID'), OPT('both', 'الاتنين معًا')], 'uuidv7'),
        F('count', 'العدد (1–200)', 'number', { value: 5 })],
      run: function (v) {
        var r = uuidV7UlidGenerate(v.count, v.type);
        var lines = [];
        if (r.uuids.length) {
          if (r.type === 'both') lines.push('UUID v7:');
          lines = lines.concat(r.uuids);
        }
        if (r.ulids.length) {
          if (r.type === 'both') lines.push('', 'ULID:');
          lines = lines.concat(r.ulids);
        }
        return { text: lines.join('\n'),
          note: 'الاتنين بيبدأوا بطابع وقت (48 بت) فبيترتبوا زمنيًا تقريبًا، والعشوائية من مولّد جهازك الآمن — مفيش حاجة بتتبعت بره.' };
      } },
    { id: 'graphql-formatter', cat: 'dev', name: 'تنسيق GraphQL (مبسّط)', desc: 'نسّق استعلام GraphQL بمسافات بادئة واضحة — تنسيق مبسّط معلن، مش تحقق من الـSchema.',
      keywords: 'graphql formatter beautify query mutation fragment تنسيق استعلام',
      fields: [F('text', 'استعلام GraphQL', 'textarea', { wide: true, dir: 'ltr',
        placeholder: 'query { user(id: 1) { name email posts { title } } }' })],
      run: function (v) {
        return { text: graphqlFormat(v.text), filename: 'query.graphql', mime: 'text/plain',
          note: 'تنسيق مبسّط: بيظبط المسافات والأقواس والفواصل في الوسائط، بس مش بيتحقق إن الحقول موجودة في الـSchema ولا بيصلّح أخطاء منطقية.' };
      } },
    { id: 'jwt-builder', cat: 'dev', name: 'إنشاء JWT (HS256)', desc: 'ابني توكن JWT موقّع HS256 بسر محلي على جهازك — للتجربة والتطوير بس.',
      keywords: 'jwt builder create sign hs256 token انشاء توكن توقيع سر',
      fields: [F('payload', 'محتوى التوكن (Payload JSON)', 'textarea', { wide: true, dir: 'ltr',
          placeholder: '{"sub":"123","name":"أحمد","role":"admin"}' }),
        F('secret', 'السر المحلي (Secret)', 'text', { wide: true, dir: 'ltr',
          placeholder: 'سر تجريبي محلي…', hint: 'بيتستخدم على جهازك بس ومش بيتبعت لأي مكان — ومتستخدمش سر إنتاج حقيقي هنا أبدًا' }),
        F('expiresMinutes', 'مدة الصلاحية بالدقائق (اختياري)', 'number', { placeholder: '60' })],
      run: function (v) {
        return jwtBuild(v.payload, v.secret, v.expiresMinutes).then(function (token) {
          return { text: token,
            note: 'تحذير: التوكن ده للتجربة المحلية بس. HS256 توقيع متماثل — أي حد معاه السر يقدر يزوّر توكنات، فمتستخدمش سر إنتاج حقيقي في أداة متصفح، وحط iat/exp اتظبطوا تلقائيًا.' };
        });
      } },
    { id: 'css-variables-extractor', cat: 'dev', name: 'استخراج متغيرات CSS', desc: 'طلّع كل متغيرات CSS (--name) وقيمها والمحدد اللي اتعرفت فيه، مع تنبيه بالمكرر.',
      keywords: 'css variables extract custom properties root استخراج متغيرات قيم',
      fields: [F('text', 'كود CSS', 'textarea', { wide: true, dir: 'ltr',
        placeholder: ':root { --main: #0e2a47; --gap: 16px; }' })],
      run: function (v) {
        var r = cssVariablesExtract(v.text);
        var lines = ['لقينا ' + r.count + ' متغير:', ''];
        r.variables.forEach(function (variable) {
          lines.push(variable.name + ': ' + variable.value + ';   /* في ' + variable.selector + ' */');
        });
        return { text: lines.join('\n'), filename: 'css-variables.css', mime: 'text/css',
          note: r.duplicates.length
            ? 'متغيرات متعرفة أكتر من مرة: ' + r.duplicates.join('، ') + ' — القيمة الفعلية بتتحدد بترتيب وخصوصية القواعد في المتصفح.'
            : 'مفيش متغيرات مكررة في الكود ده.' };
      } },
    { id: 'url-parser', cat: 'dev', name: 'تفكيك رابط URL', desc: 'فكّك أي رابط: البروتوكول والمضيف والمسار والباراميترات والهاش، مفكوكة الترميز.',
      keywords: 'url parser parse link protocol host path params query تفكيك رابط باراميترات',
      fields: [F('text', 'الرابط', 'text', { wide: true, dir: 'ltr',
        placeholder: 'https://example.com:8080/shop/item?id=5&lang=ar#reviews' })],
      run: function (v) {
        var r = urlParse(v.text);
        var lines = ['الرابط الكامل: ' + r.href, 'البروتوكول: ' + r.protocol,
          'المضيف (Host): ' + (r.host || '—'), 'اسم المضيف: ' + (r.hostname || '—'),
          'المنفذ: ' + (r.port || '(الافتراضي للبروتوكول)'),
          'المسار: ' + r.pathname];
        if (r.decodedPathname !== r.pathname) lines.push('المسار مفكوك الترميز: ' + r.decodedPathname);
        if (r.username) lines.push('اسم المستخدم في الرابط: ' + r.username);
        lines.push('', 'الباراميترات (' + r.params.length + '):');
        if (r.params.length) r.params.forEach(function (p) { lines.push('- ' + p.key + ' = ' + p.value); });
        else lines.push('- مفيش باراميترات.');
        lines.push('', 'الهاش (#): ' + (r.hash || 'مفيش'));
        return { text: lines.join('\n'),
          note: r.assumedScheme ? 'الرابط مكانش فيه بروتوكول، فافترضنا https:// — اتأكد إنه المقصود.' : undefined };
      } },
    { id: 'git-commit-message-builder', cat: 'dev', name: 'بناء رسالة Git Commit', desc: 'ابني رسالة Conventional Commits: نوع ونطاق ووصف وجسم وتغيير كاسر وتذييل.',
      keywords: 'git commit message conventional builder feat fix رسالة التزام نوع نطاق',
      fields: [SEL('type', 'النوع', [OPT('feat', 'feat — ميزة جديدة'), OPT('fix', 'fix — إصلاح خطأ'),
          OPT('docs', 'docs — توثيق'), OPT('style', 'style — تنسيق بس'),
          OPT('refactor', 'refactor — إعادة هيكلة'), OPT('perf', 'perf — أداء'),
          OPT('test', 'test — اختبارات'), OPT('build', 'build — بناء واعتماديات'),
          OPT('ci', 'ci — تكامل مستمر'), OPT('chore', 'chore — صيانة عامة'),
          OPT('revert', 'revert — تراجع')], 'feat'),
        F('scope', 'النطاق (Scope — اختياري)', 'text', { dir: 'ltr', placeholder: 'auth' }),
        F('description', 'الوصف (سطر واحد)', 'text', { wide: true, dir: 'ltr', placeholder: 'add password reset flow' }),
        F('body', 'الجسم (Body — اختياري)', 'textarea', { wide: true, placeholder: 'تفاصيل إضافية عن التغيير وسببه…' }),
        F('breaking', 'تغيير كاسر BREAKING CHANGE (اختياري)', 'text', { wide: true, placeholder: 'لو فيه كسر توافق، اشرحه هنا' }),
        F('footer', 'تذييل إضافي (اختياري)', 'text', { wide: true, dir: 'ltr', placeholder: 'Refs: #123' })],
      run: function (v) {
        var r = gitCommitMessageBuild(v);
        return { text: r.message,
          note: r.warnings.length ? 'ملحوظات أسلوبية: ' + r.warnings.join(' ') : 'الرسالة جاهزة للصق في git commit.' };
      } },
    { id: 'nginx-config-generator', cat: 'dev', name: 'توليد إعدادات nginx', desc: 'ابني قالب server block لموقع ثابت أو Reverse Proxy، مع خيار SPA وWebSocket.',
      keywords: 'nginx config generator server block reverse proxy static توليد اعدادات خادم بروكسي',
      fields: [SEL('mode', 'نوع الموقع', [OPT('static', 'ملفات ثابتة (Static)'), OPT('proxy', 'Reverse Proxy لBackend')], 'static'),
        F('serverName', 'اسم النطاق', 'text', { dir: 'ltr', value: 'example.com', placeholder: 'example.com أو _ لأي نطاق' }),
        F('port', 'المنفذ', 'number', { value: 80 }),
        F('root', 'مجلد الملفات (للموقع الثابت)', 'text', { wide: true, dir: 'ltr', value: '/var/www/html', placeholder: '/var/www/mysite' }),
        F('proxyPass', 'عنوان الـBackend (للـProxy)', 'text', { wide: true, dir: 'ltr', placeholder: 'http://127.0.0.1:3000' }),
        F('spa', 'تطبيق صفحة واحدة SPA (الرجوع لـindex.html)', 'checkbox'),
        F('websocket', 'دعم WebSocket في الـProxy', 'checkbox')],
      run: function (v) {
        return { text: nginxConfigGenerate(v), filename: 'nginx-site.conf', mime: 'text/plain',
          note: 'قالب بداية من غير HTTPS — بعد اللصق شغّل nginx -t للتحقق قبل إعادة التحميل، وضيف شهادة SSL (زي Let’s Encrypt) للإنتاج.' };
      } },
    { id: 'markdown-to-html', cat: 'dev', name: 'Markdown إلى HTML (مبسّط)', desc: 'حوّل Markdown مبسّط معلن لـHTML آمن: عناوين وقوائم وروابط وكود، والإدخال دايمًا مهروب.',
      keywords: 'markdown to html convert md headings lists تحويل عناوين قوائم',
      fields: [F('text', 'نص Markdown', 'textarea', { wide: true,
        placeholder: '# عنوان\n\nفقرة فيها **عريض** و[رابط](https://example.com)\n\n- عنصر\n- عنصر تاني' })],
      run: function (v) {
        var r = markdownToHtml(v.text);
        return { text: r.html, filename: 'result.html', mime: 'text/html',
          note: 'محول مبسّط معلن: عناوين وفقرات وقوائم مسطحة واقتباس وكود وروابط وصور — مفيش جداول ولا قوائم متداخلة ولا HTML خام (أي HTML في الإدخال بيتهرب ويظهر كنص).' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'xml-to-json', cat: 'dev', name: 'XML إلى JSON', desc: 'حوّل XML لـJSON بقواعد معلنة: الخصائص في @attributes والنص المختلط في #text والمكرر مصفوفة.',
      keywords: 'xml to json convert attributes cdata تحويل خصائص عناصر',
      fields: [F('text', 'كود XML', 'textarea', { wide: true, dir: 'ltr',
        placeholder: '<root><item id="1">أهلا</item><item id="2">سهلا</item></root>' })],
      run: function (v) {
        var data = xmlToJson(v.text);
        return { text: JSON.stringify(data, null, 2), filename: 'result.json', mime: 'application/json',
          note: 'قواعد التحويل: الخصائص تحت @attributes، النص اللي معاه عناصر أو خصائص تحت #text، العناصر المكررة مصفوفة، وكل القيم نصوص (مفيش تحويل أرقام تلقائي).' };
      } },
    { id: 'csv-to-sql-insert', cat: 'dev', name: 'CSV إلى SQL INSERT', desc: 'حوّل جدول CSV لعبارات INSERT باسم جدول، بهروب آمن للنصوص وNULL للخلايا الفاضية.',
      keywords: 'csv to sql insert statements table import تحويل عبارات ادخال جدول',
      fields: [F('text', 'CSV (أول سطر هو العناوين)', 'textarea', { wide: true, dir: 'ltr',
          placeholder: 'id,name,active\n1,أحمد,true\n2,سارة,false' }),
        F('table', 'اسم الجدول', 'text', { dir: 'ltr', value: 'users', placeholder: 'users أو public.users' }),
        SEL('mode', 'صيغة الإدخال', [OPT('single', 'INSERT لكل صف'), OPT('multi', 'INSERT واحد بقيم متعددة')], 'single')],
      run: function (v) {
        var r = csvToSqlInsert(v.text, v.table, v.mode);
        return { text: r.sql, filename: 'insert.sql', mime: 'application/sql',
          note: 'اتولّد إدخال لـ' + r.rows + ' صف بأعمدة: ' + r.columns.join('، ') +
            '. الخلايا الفاضية NULL، والأرقام وtrue/false من غير تنصيص، والنصوص مهروبة بتدبيل علامة التنصيص — راجع أسماء الأعمدة على جدولك قبل التنفيذ.' };
      } },
    { id: 'http-headers-analyzer', cat: 'dev', name: 'تحليل هيدرز HTTP', desc: 'الصق هيدرز استجابة وحلّلها: أمان وكاش ونوع محتوى وكوكيز وتنبيهات عملية.',
      keywords: 'http headers analyzer security cache content-type cookies تحليل هيدرز امان كاش',
      fields: [F('text', 'الهيدرز (كل هيدر في سطر Name: value)', 'textarea', { wide: true, dir: 'ltr',
        placeholder: 'HTTP/1.1 200 OK\nContent-Type: text/html; charset=utf-8\nCache-Control: max-age=3600' })],
      run: function (v) {
        var r = httpHeadersAnalyze(v.text);
        var lines = [];
        if (r.statusLine) lines.push(r.statusLine, '');
        lines.push('الأمان (' + r.securityPresent + ' من ' + r.securityTotal + ' هيدر موجود):');
        r.security.forEach(function (item) {
          lines.push((item.present ? '✓ ' : '✗ ') + item.name + ' — ' + item.detail);
        });
        lines.push('', 'الكاش:');
        r.cache.forEach(function (x) { lines.push('- ' + x); });
        lines.push('', 'المحتوى:');
        r.content.forEach(function (x) { lines.push('- ' + x); });
        if (r.warnings.length) {
          lines.push('', 'تنبيهات:');
          r.warnings.forEach(function (x) { lines.push('- ' + x); });
        }
        return { text: lines.join('\n'),
          note: 'تحليل إرشادي للهيدرز الملصقة بس — وجود الهيدر مش ضمان إن قيمته مناسبة لسياق موقعك، راجع كل قيمة على حدة.' };
      } },
    { id: 'css-specificity-calculator', cat: 'dev', name: 'حاسبة خصوصية CSS', desc: 'احسب خصوصية محدد CSS بصيغة a-b-c مع شرح كل جزء — وبيدعم :is و:not و:where.',
      keywords: 'css specificity calculator selector a b c خصوصية محدد حساب',
      fields: [F('selector', 'محدد CSS (أو قائمة مفصولة بفواصل)', 'text', { wide: true, dir: 'ltr',
        value: '#header .nav a:hover', placeholder: 'ul li.active, #main > p::first-line' })],
      run: function (v) {
        var r = cssSpecificity(v.selector);
        var lines = [];
        r.results.forEach(function (res, idx) {
          if (idx) lines.push('');
          lines.push(res.selector + '  ←  الخصوصية: ' + res.a + '-' + res.b + '-' + res.c +
            '  (معرّفات ' + res.a + '، كلاسات وخصائص ' + res.b + '، عناصر ' + res.c + ')');
          res.parts.forEach(function (part) {
            lines.push('  «' + part.token + '» ' + part.kind + ' (+' + part.adds.join('-') + ')');
          });
        });
        return { text: lines.join('\n'),
          note: 'المقارنة بالترتيب: a الأول، وبعده b، وبعده c — والأعلى يكسب. الحساب مبسّط: الستايل المباشر (inline) و!important بره الحساب، و:nth-child(of …) بيتحسب كلاس زائف بس.' };
      } },
    { id: 'dns-record-generator', cat: 'dev', name: 'توليد سجلات DNS للإيميل', desc: 'ولّد سجلات SPF وDMARC وقالب DKIM لدومينك، مع تنبيهات إعداد عملية.',
      keywords: 'dns spf dmarc dkim txt records email domain سجلات دومين ايميل حماية',
      fields: [F('domain', 'الدومين', 'text', { wide: true, dir: 'ltr', value: 'example.com', placeholder: 'example.com' }),
        F('includes', 'دومينات SPF include (اختياري، مفصولة بمسافة)', 'text', { wide: true, dir: 'ltr',
          placeholder: '_spf.google.com', hint: 'دومين الـinclude بتاع خدمة الإيميل بتاعتك' }),
        F('email', 'إيميل تقارير DMARC (اختياري)', 'text', { wide: true, dir: 'ltr', placeholder: 'dmarc@example.com' }),
        SEL('policy', 'سياسة DMARC', [OPT('none', 'none — مراقبة بس (البداية الآمنة)'), OPT('quarantine', 'quarantine — عزل المشبوه'), OPT('reject', 'reject — رفض المشبوه')], 'none'),
        SEL('spfAll', 'نهاية SPF', [OPT('-all', '-all — صارمة (موصى بها)'), OPT('~all', '~all — متساهلة')], '-all')],
      run: function (v) {
        var r = dnsRecordGenerate(v.domain, v.includes, v.email, v.policy, v.spfAll);
        var lines = ['سجلات DNS لدومين ' + r.domain + ':', ''];
        r.records.forEach(function (rec) {
          lines.push(rec.type + '  ' + rec.host + '  →  ' + rec.value, '   ' + rec.purpose, '');
        });
        return { text: lines.join('\n').trim(), filename: 'dns-records.txt', mime: 'text/plain',
          note: 'ضيف السجلات دي عند مزود الـDNS بتاعك وانتظر الانتشار. DKIM قالب بس — المفتاح الحقيقي بييجي من خدمة الإيميل.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'csp-header-generator', cat: 'dev', name: 'توليد هيدر CSP', desc: 'ابني Content-Security-Policy من قالب صارم أو متوازن ومصادر إضافية تختارها.',
      keywords: 'csp content security policy header generator xss هيدر امان سياسة محتوى',
      fields: [SEL('preset', 'القالب', [OPT('balanced', 'متوازن — ستايلات inline مسموحة'), OPT('strict', 'صارم — من غير inline')], 'balanced'),
        F('scriptSrc', 'مصادر سكربتات إضافية (اختياري)', 'text', { wide: true, dir: 'ltr', placeholder: 'https://cdn.example.com' }),
        F('imgSrc', 'مصادر صور إضافية (اختياري)', 'text', { wide: true, dir: 'ltr', placeholder: 'https://images.example.com' }),
        F('connectSrc', 'مصادر اتصال API إضافية (اختياري)', 'text', { wide: true, dir: 'ltr', placeholder: 'https://api.example.com' }),
        SEL('frameAncestors', 'مين يقدر يحط صفحتك في iframe؟', [OPT('none', 'محدش (none)'), OPT('self', 'نفس الموقع بس (self)')], 'none')],
      run: function (v) {
        var r = cspHeaderGenerate(v.preset, v.scriptSrc, v.imgSrc, v.connectSrc, v.frameAncestors);
        return { text: r.header, filename: 'csp-header.txt', mime: 'text/plain',
          note: 'جرّب السياسة الأول بـContent-Security-Policy-Report-Only وراقب المخالفات قبل التفعيل الكامل.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'cors-headers-checker', cat: 'dev', name: 'فحص هيدرز CORS', desc: 'الصق هيدرز رد وافحص نصيًا: هل الـOrigin والطريقة وبيانات الاعتماد هيعدّوا من المتصفح؟',
      keywords: 'cors checker access-control allow origin credentials preflight فحص هيدرز اصل متصفح',
      fields: [F('text', 'هيدرز الرد (كل هيدر في سطر)', 'textarea', { wide: true, dir: 'ltr',
          placeholder: 'Access-Control-Allow-Origin: https://app.example.com\nAccess-Control-Allow-Methods: GET, POST\nVary: Origin' }),
        F('origin', 'أصل الطلب Origin', 'text', { wide: true, dir: 'ltr', value: 'https://app.example.com', placeholder: 'https://app.example.com' }),
        SEL('method', 'طريقة الطلب', [OPT('GET', 'GET'), OPT('POST', 'POST'), OPT('PUT', 'PUT'), OPT('PATCH', 'PATCH'), OPT('DELETE', 'DELETE')], 'GET'),
        SEL('credentials', 'الطلب فيه كوكيز/بيانات اعتماد؟', [OPT('no', 'لا'), OPT('yes', 'أيوه (credentials: include)')], 'no')],
      run: function (v) {
        var r = corsHeadersCheck(v.text, v.origin, v.method, v.credentials);
        var lines = [(r.allowed ? '✓ غالبًا هيعدّي' : '✗ غالبًا هيترفض') +
          ' — طلب ' + r.method + ' من ' + r.origin, ''];
        r.checks.forEach(function (c) { lines.push((c.ok ? '✓ ' : '✗ ') + c.name + ' — ' + c.detail); });
        if (r.warnings.length) { lines.push('', 'تنبيهات:'); r.warnings.forEach(function (w) { lines.push('- ' + w); }); }
        return { text: lines.join('\n'),
          note: 'فحص نصي للهيدرز الملصقة بس — الهيدرز المسموحة في الطلب (Authorization مثلًا) ورد الـPreflight نفسه لازم يتفحصوا على الخادم الحقيقي.' };
      } },
    { id: 'openapi-endpoints-list', cat: 'dev', name: 'قائمة نقاط OpenAPI (مبسّط)', desc: 'حوّل مواصفة OpenAPI/Swagger بصيغة JSON لقائمة Endpoints مرتبة بالطريقة والمسار والباراميترات.',
      keywords: 'openapi swagger endpoints list paths operations api قائمة نقاط نهاية مواصفة',
      fields: [F('text', 'مواصفة OpenAPI (JSON)', 'textarea', { wide: true, dir: 'ltr',
        placeholder: '{"openapi":"3.0.0","info":{"title":"My API","version":"1.0"},"paths":{"/users":{"get":{"summary":"List users","responses":{"200":{}}}}}}' })],
      run: function (v) {
        var r = openApiEndpoints(v.text);
        var lines = [(r.title || 'API') + (r.version ? ' — إصدار ' + r.version : '') + ' (' + r.spec + ')',
          r.count + ' عملية: ' + Object.keys(r.byMethod).map(function (m) { return m + ' ×' + r.byMethod[m]; }).join('، '), ''];
        r.endpoints.forEach(function (e) {
          lines.push(e.method + ' ' + e.path + (e.summary ? ' — ' + e.summary : ''));
          var meta = [];
          if (e.operationId) meta.push('operationId: ' + e.operationId);
          if (e.tags) meta.push('وسوم: ' + e.tags);
          if (e.parameters.length) meta.push('باراميترات: ' + e.parameters.join('، '));
          if (e.responses) meta.push('ردود: ' + e.responses);
          if (meta.length) lines.push('   ' + meta.join(' | '));
        });
        return { text: lines.join('\n'), filename: 'endpoints.txt', mime: 'text/plain',
          note: 'تحويل مبسّط معلن: بيقرأ JSON بس (مش YAML) وبيعرض العمليات والباراميترات والردود من غير فك مراجع $ref.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'json-structure-analyzer', cat: 'dev', name: 'تحليل بنية وحجم JSON', desc: 'حجم وعمق وعدد العناصر والمفاتيح الأكثر تكرارًا وتنبيهات بنيوية لأي JSON.',
      keywords: 'json structure analyzer size depth keys performance تحليل بنية حجم عمق اداء',
      fields: [F('text', 'JSON', 'textarea', { wide: true, dir: 'ltr',
        placeholder: '{"users":[{"id":1,"name":"أحمد","tags":["a","b"]}]}' })],
      run: function (v) {
        var r = jsonStructureAnalyze(v.text);
        var st = r.stats;
        var lines = [
          'نوع الجذر: ' + r.rootType,
          'الحجم كما هو: ' + fmt(r.bytes, 0) + ' بايت — مصغّر: ' + fmt(r.minifiedBytes, 0) + ' بايت',
          'أقصى عمق تداخل: ' + st.maxDepth + ' مستوى',
          '',
          'كائنات: ' + fmt(st.objects, 0) + ' (فاضية: ' + st.emptyObjects + ') — مفاتيح: ' + fmt(st.keys, 0),
          'مصفوفات: ' + fmt(st.arrays, 0) + ' (فاضية: ' + st.emptyArrays + ') — أطول مصفوفة: ' + fmt(st.maxArrayLength, 0) + ' عنصر',
          'نصوص: ' + fmt(st.strings, 0) + ' (أطول نص ' + fmt(st.maxStringLength, 0) + ' حرف) — أرقام: ' + fmt(st.numbers, 0) +
            ' — منطقي: ' + fmt(st.booleans, 0) + ' — null: ' + fmt(st.nulls, 0)
        ];
        if (r.topKeys.length) {
          lines.push('', 'المفاتيح الأكثر تكرارًا:');
          r.topKeys.forEach(function (k) { lines.push('- ' + k.key + ' ×' + k.count); });
        }
        if (r.warnings.length) { lines.push('', 'تنبيهات:'); r.warnings.forEach(function (w) { lines.push('- ' + w); }); }
        return { text: lines.join('\n'), note: r.gzipEstimateNote };
      } },
    { id: 'protobuf-to-typescript', cat: 'dev', name: 'Protobuf إلى TypeScript (مبسّط)', desc: 'حوّل رسائل وحقول .proto لواجهات TypeScript، والـenums لأنواع اتحادية.',
      keywords: 'protobuf proto to typescript interface message enum تحويل مخطط انواع',
      fields: [F('text', 'مخطط .proto', 'textarea', { wide: true, dir: 'ltr',
        placeholder: 'message User {\n  string name = 1;\n  int32 age = 2;\n  repeated string tags = 3;\n}' })],
      run: function (v) {
        var r = protobufToTypescript(v.text);
        return { text: r.typescript, filename: 'types.ts', mime: 'text/typescript',
          note: 'تحويل مبسّط معلن: ' + r.messages + ' رسالة و' + r.enums + ' enum. أنواع 64-bit بقت string حفاظًا على الدقة، والحقول المتداخلة/oneof محتاجة مراجعة.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'css-compatibility-checker', cat: 'dev', name: 'فحص توافق CSS (قائمة معلنة)', desc: 'اكتشف خصائص CSS حديثة في كودك مع ملحوظة دعم وبديل عملي لكل واحدة.',
      keywords: 'css compatibility checker modern features fallback has container فحص توافق خصائص حديثة بدائل',
      fields: [F('text', 'كود CSS', 'textarea', { wide: true, dir: 'ltr',
        placeholder: '.card:has(img) { aspect-ratio: 16/9; color: oklch(0.7 0.1 200); }' })],
      run: function (v) {
        var r = cssCompatibilityCheck(v.text);
        if (!r.findings.length) {
          return { text: 'مفيش خصائص حديثة من القائمة المعلنة (' + r.checkedFeatures + ' خاصية) في الكود ده.',
            note: 'الفحص بيغطي قائمة معلنة من الخصائص الحديثة بس — مش قاعدة بيانات توافق شاملة، وراجع caniuse قبل قرارات دعم كبيرة.' };
        }
        var lines = ['لقينا ' + r.findings.length + ' خاصية حديثة:', ''];
        r.findings.forEach(function (f) {
          lines.push('• ' + f.feature + ' (×' + f.count + ') — ' + f.note, '  ' + f.fallback);
        });
        return { text: lines.join('\n'),
          note: 'فحص ضد قائمة معلنة من ' + r.checkedFeatures + ' خاصية، وملحوظات الدعم وصفية تقريبية — الأرقام الدقيقة ونسب المتصفحات على caniuse.com.' };
      } },
    { id: 'htaccess-redirect-generator', cat: 'dev', name: 'توليد تحويلات .htaccess', desc: 'حوّل قائمة مسارات قديمة وجديدة لقواعد Redirect، مع فرض HTTPS وwww اختياريًا.',
      keywords: 'htaccess redirect generator apache 301 rewrite تحويلات روابط قديمة اباتشي',
      fields: [F('text', 'التحويلات (كل سطر: القديم الجديد الكود)', 'textarea', { wide: true, dir: 'ltr',
          placeholder: '/old-page /new-page 301\n/blog/post-1 https://example.com/articles/post-1 301' }),
        SEL('forceHttps', 'فرض HTTPS؟', [OPT('no', 'لا'), OPT('yes', 'أيوه — تحويل http لـhttps')], 'no'),
        SEL('forceWww', 'توحيد www؟', [OPT('keep', 'سيبه زي ما هو'), OPT('www', 'فرض www'), OPT('non-www', 'شيل www')], 'keep')],
      run: function (v) {
        var r = htaccessRedirectGenerate(v.text, v.forceHttps, v.forceWww);
        return { text: r.htaccess, filename: '.htaccess', mime: 'text/plain',
          note: 'اتولّد ' + r.count + ' تحويل. خد نسخة احتياطية من .htaccess الحالي وجرّب على بيئة اختبار الأول — غلطة هنا ممكن توقّع الموقع.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'yaml-toml-converter', cat: 'dev', name: 'YAML وTOML (مبسّط)', desc: 'حوّل إعدادات YAML لـTOML أو العكس: مفاتيح وأقسام متداخلة ومصفوفات بسيطة.',
      keywords: 'yaml to toml converter config convert تحويل اعدادات',
      fields: [SEL('direction', 'اتجاه التحويل', [OPT('yaml-to-toml', 'YAML ← إلى TOML'), OPT('toml-to-yaml', 'TOML ← إلى YAML')], 'yaml-to-toml'),
        F('text', 'الإعدادات', 'textarea', { wide: true, dir: 'ltr',
          placeholder: 'name: my-app\nport: 3000\ndatabase:\n  host: localhost\n  ports:\n    - 5432\n    - 5433' })],
      run: function (v) {
        var r = yamlTomlConvert(v.text, v.direction);
        var toToml = r.direction === 'yaml-to-toml';
        return { text: r.output, filename: toToml ? 'config.toml' : 'config.yaml',
          mime: 'text/plain',
          note: 'تحويل مبسّط معلن: مفاتيح وأقسام متداخلة ومصفوفات قيم بسيطة — من غير مراسي YAML ولا جداول مصفوفات TOML ولا كائنات جوه قوائم.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'broken-internal-links-checker', cat: 'dev', name: 'فحص روابط داخلية مكسورة', desc: 'قارن قائمة روابط بقائمة الصفحات الموجودة وطلّع المكسور والمكرر، مع توحيد المسارات.',
      keywords: 'broken internal links checker 404 sitemap فحص روابط مكسورة صفحات',
      fields: [F('pages', 'الصفحات الموجودة (كل مسار في سطر)', 'textarea', { wide: true, dir: 'ltr',
          placeholder: '/\n/about\n/blog\n/contact' }),
        F('links', 'الروابط الداخلية (كل رابط في سطر، أو الصق HTML)', 'textarea', { wide: true, dir: 'ltr',
          placeholder: '/about\n/pricing\n/blog/' })],
      run: function (v) {
        var r = brokenInternalLinksCheck(v.pages, v.links);
        var lines = ['صفحات معروفة: ' + r.pagesCount + ' — روابط اتفحصت: ' + r.linksCount +
          ' (سليمة ' + r.ok.length + '، مكسورة ' + r.broken.length + ')' +
          (r.skipped ? ' — اتجاهل ' + r.skipped + ' رابط (بريد/هاتف/مرساة)' : ''), ''];
        if (r.broken.length) {
          lines.push('روابط مكسورة (مش في قائمة الصفحات):');
          r.broken.forEach(function (b) { lines.push('✗ ' + b); });
          lines.push('');
        } else lines.push('✓ مفيش روابط مكسورة في القائمتين دول.', '');
        if (r.duplicates.length) {
          lines.push('روابط مكررة: ' + r.duplicates.join('، '), '');
        }
        lines.push('روابط سليمة: ' + (r.ok.length ? r.ok.join('، ') : '—'));
        return { text: lines.join('\n'),
          note: 'مقارنة قوائم نصية بس من غير أي طلبات شبكة — التوحيد بيشيل الشرطة الأخيرة وindex.html والـQuery، فمسار ديناميكي زي /users/123 لازم يكون في قائمة الصفحات بصيغته الفعلية.' };
      } },
    { id: 'uuid-v5-generator', cat: 'dev', name: 'توليد UUID v5', desc: 'ولّد UUID حتمي من نطاق واسم بـSHA-1 — نفس المدخلات تدي نفس النتيجة دايمًا.',
      keywords: 'uuid v5 generator namespace deterministic sha1 توليد معرّف حتمي نطاق',
      fields: [SEL('namespace', 'النطاق (Namespace)', [OPT('dns', 'DNS'), OPT('url', 'URL'), OPT('oid', 'OID'), OPT('x500', 'X.500')], 'dns'),
        F('name', 'الاسم', 'text', { wide: true, dir: 'ltr', value: 'example.com', placeholder: 'example.com أو أي اسم ثابت' })],
      run: function (v) {
        return uuidV5Generate(v.namespace, v.name).then(function (uuid) {
          return { text: uuid,
            note: 'UUID v5 حتمي: نفس النطاق + نفس الاسم = نفس الـUUID في أي مكان. مناسب لمعرّفات ثابتة مش محتاجة عشوائية — ومتستخدموش كسر أو توكن.' };
        });
      } },
    { id: 'ansi-color-converter', cat: 'dev', name: 'ألوان ANSI للطرفية', desc: 'حوّل اسم لون أو Hex لأكواد ANSI، أو شيل الأكواد من نص، أو حلّل أكواد موجودة.',
      keywords: 'ansi color terminal escape codes strip parse الوان طرفية اكواد هروب',
      fields: [SEL('mode', 'الوضع', [OPT('to-codes', 'لون ← أكواد ANSI'), OPT('strip', 'إزالة أكواد ANSI من نص'), OPT('parse', 'تحليل أكواد ANSI في نص')], 'to-codes'),
        F('input', 'اللون أو النص', 'textarea', { wide: true, dir: 'ltr', placeholder: '#e94560 أو red أو نص فيه \\x1b[31m' })],
      run: function (v) {
        var r = ansiColorConvert(v.input, v.mode);
        return { text: r.output,
          note: v.mode === 'strip' ? 'اتشال ' + r.removed + ' تسلسل ANSI من النص.'
            : 'أكواد ANSI بتشتغل في أغلب الطرفيات الحديثة — على ويندوز قديم ممكن تحتاج تفعيل VT processing.' };
      } },
    { id: 'regex-redos-checker', cat: 'dev', name: 'فحص خطر ReDoS (تقريبي)', desc: 'فحص ثابت تقريبي لأنماط التراجع الكارثي في Regex: كمّيات متداخلة وبدائل متداخلة.',
      keywords: 'regex redos checker catastrophic backtracking safety فحص خطر نمط تراجع امان',
      fields: [F('pattern', 'النمط (Pattern)', 'text', { wide: true, dir: 'ltr', value: '^(a+)+$', placeholder: '^(a+)+$' })],
      run: function (v) {
        var r = regexRedosCheck(v.pattern);
        var lines = ['مستوى الخطر التقريبي: ' + r.risk + ' (نقاط ' + r.score + ')', ''];
        r.findings.forEach(function (f) { lines.push('[' + f.level + '] ' + f.message); });
        return { text: lines.join('\n'),
          note: 'فحص ثابت تقريبي معلن — النمط مش بيتنفذ على أي نص هنا. غياب التنبيه مش ضمان أمان، والخطر الفعلي بيبان باختبار مدخلات طويلة شبه مطابقة.' };
      } },
    { id: 'graphql-schema-from-json', cat: 'dev', name: 'GraphQL Schema من JSON (مبسّط)', desc: 'استنتج أنواع GraphQL من عينة JSON: كائنات متداخلة ومصفوفات وحقول مطلوبة.',
      keywords: 'graphql schema from json infer types generate توليد مخطط انواع عينة',
      fields: [F('text', 'عينة JSON', 'textarea', { wide: true, dir: 'ltr',
          placeholder: '{"id":1,"name":"أحمد","posts":[{"title":"أهلا","likes":5}]}' }),
        F('rootName', 'اسم النوع الجذري', 'text', { dir: 'ltr', value: 'User', placeholder: 'User' })],
      run: function (v) {
        var r = graphqlSchemaFromJson(v.text, v.rootName);
        return { text: r.schema, filename: 'schema.graphql', mime: 'text/plain',
          note: 'استنتاج مبسّط من عينة واحدة: ' + r.types.length + ' نوع (' + r.types.join('، ') + '). الحقل المطلوب (!) هو اللي ظهر بقيمة في كل العينات — راجع الأنواع قبل الاعتماد.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'sql-to-prisma-model', cat: 'dev', name: 'SQL إلى Prisma Model (مبسّط)', desc: 'حوّل CREATE TABLE لنموذج Prisma: أنواع ومفتاح أساسي وقيم افتراضية و@@map.',
      keywords: 'sql to prisma model schema create table convert تحويل نموذج جدول',
      fields: [F('text', 'جملة CREATE TABLE', 'textarea', { wide: true, dir: 'ltr',
        placeholder: 'CREATE TABLE users (\n  id INT PRIMARY KEY AUTO_INCREMENT,\n  email VARCHAR(255) NOT NULL UNIQUE,\n  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP\n);' })],
      run: function (v) {
        var r = sqlToPrismaModel(v.text);
        return { text: r.model, filename: 'schema.prisma', mime: 'text/plain',
          note: 'تحويل مبسّط معلن لـ' + r.columns + ' عمود من جدول «' + r.table + '» — العلاقات (Foreign Keys) والفهارس المركبة بتتضاف يدويًا.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'nginx-config-checker', cat: 'dev', name: 'فحص إعدادات nginx (أساسي)', desc: 'افحص إعدادات nginx نصيًا: أقواس وSSL وProxy وهيدرز أمان وتنبيهات شائعة.',
      keywords: 'nginx config checker validate server block ssl proxy فحص اعدادات خادم',
      fields: [F('text', 'إعدادات nginx', 'textarea', { wide: true, dir: 'ltr',
        placeholder: 'server {\n  listen 80;\n  server_name example.com;\n  root /var/www/html;\n}' })],
      run: function (v) {
        var r = nginxConfigCheck(v.text);
        var lines = [];
        r.findings.forEach(function (f) { lines.push('[' + f.level + '] ' + f.message); });
        return { text: lines.join('\n'),
          note: 'فحص نصي أساسي معلن — مش بديل عن nginx -t على الخادم نفسه، وهو اللي بيتحقق من المسارات والشهادات فعليًا.' };
      } },
    { id: 'dockerfile-generator', cat: 'dev', name: 'توليد Dockerfile', desc: 'قوالب Dockerfile جاهزة: Node وPython وGo وPHP ومواقع ثابتة، بإصدار ومنفذ من عندك.',
      keywords: 'dockerfile generator docker node python go php container توليد حاوية قالب',
      fields: [SEL('template', 'القالب', [OPT('node', 'Node.js'), OPT('python', 'Python'), OPT('go', 'Go (متعدد المراحل)'), OPT('php-apache', 'PHP + Apache'), OPT('nginx-static', 'موقع ثابت على nginx')], 'node'),
        F('version', 'إصدار الصورة (اختياري)', 'text', { dir: 'ltr', placeholder: '20-alpine', hint: 'سيبه فاضي للافتراضي المناسب للقالب' }),
        F('port', 'المنفذ (اختياري)', 'number', { placeholder: '3000' }),
        F('startCommand', 'أمر التشغيل (اختياري، Node/Python)', 'text', { wide: true, dir: 'ltr', placeholder: 'node server.js' })],
      run: function (v) {
        var r = dockerfileGenerate(v.template, v.version, v.port, v.startCommand);
        return { text: r.dockerfile, filename: 'Dockerfile', mime: 'text/plain',
          note: 'ضيف ملف .dockerignore (node_modules و.git و.env) جنب الـDockerfile عشان الصورة تبقى خفيفة وآمنة.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'postman-collection-to-requests', cat: 'dev', name: 'Postman Collection لقائمة طلبات', desc: 'حوّل مجموعة Postman (JSON) لقائمة طلبات مقروءة بالمجلدات والهيدرز والمتغيرات.',
      keywords: 'postman collection requests list export api تحويل مجموعة طلبات قائمة',
      fields: [F('text', 'مجموعة Postman (JSON)', 'textarea', { wide: true, dir: 'ltr',
        placeholder: '{"info":{"name":"My API"},"item":[{"name":"List users","request":{"method":"GET","url":"{{baseUrl}}/users"}}]}' })],
      run: function (v) {
        var r = postmanCollectionToRequests(v.text);
        var lines = [(r.name || 'مجموعة Postman') + ' — ' + r.count + ' طلب', ''];
        r.requests.forEach(function (req) {
          lines.push(req.method + ' ' + req.url + '  ←  ' + (req.folder ? req.folder + ' / ' : '') + req.name);
          req.headers.forEach(function (h) { lines.push('   ' + h); });
          if (req.body) lines.push('   الجسم: ' + (req.body.length > 200 ? req.body.slice(0, 200) + '…' : req.body));
        });
        if (r.variables.length) lines.push('', 'متغيرات مستخدمة: ' + r.variables.join('، '));
        return { text: lines.join('\n'), filename: 'postman-requests.txt', mime: 'text/plain',
          note: 'تحويل مبسّط معلن: بيقرأ الطلبات والمجلدات والهيدرز والأجسام الخام — السكربتات والاختبارات والمصادقة الموروثة مش بتتعرض هنا.' };
      } },
    { id: 'cache-control-header-builder', cat: 'dev', name: 'توليد هيدر Cache-Control', desc: 'ابني Cache-Control من قوالب جاهزة: ملفات ثابتة وHTML وAPI وبيانات خاصة وحساسة.',
      keywords: 'cache-control header builder http caching immutable هيدر كاش تخزين مؤقت',
      fields: [SEL('preset', 'القالب', [OPT('static-immutable', 'ملفات ثابتة ببصمة (immutable)'), OPT('html-revalidate', 'صفحات HTML (إعادة تحقق)'), OPT('api-short', 'API عام — كاش قصير'), OPT('private-user', 'بيانات مستخدم خاصة'), OPT('no-store', 'بيانات حساسة — من غير تخزين')], 'static-immutable'),
        F('maxAge', 'مدة الكاش بالثواني (اختياري)', 'number', { placeholder: '31536000', hint: 'سيبها فاضية لافتراضي القالب' })],
      run: function (v) {
        var r = cacheControlHeaderBuild(v.preset, v.maxAge);
        return { text: r.header + '\n\n' + r.explain, filename: 'cache-control.txt', mime: 'text/plain',
          note: 'الكاش القوي آمن بس لما اسم الملف يتغير مع كل نسخة (بصمة/hash) — من غيرها المستخدمين ممكن يفضلوا على نسخة قديمة.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'css-box-model-calculator', cat: 'dev', name: 'حاسبة نموذج صندوق CSS', desc: 'احسب أبعاد المحتوى والصندوق الكلي مع الحشو والحدود والهامش، بـcontent-box أو border-box.',
      keywords: 'css box model calculator padding border margin content-box border-box نموذج الصندوق حشو حدود هامش',
      fields: [F('width', 'العرض (px)', 'number', { placeholder: '300' }),
        F('height', 'الارتفاع (px)', 'number', { placeholder: '200' }),
        F('padding', 'الحشو Padding (قيمة لـ4 قيم)', 'text', { dir: 'ltr', placeholder: '16 أو 10 20', hint: 'زي مختصر CSS: أعلى يمين أسفل يسار' }),
        F('border', 'سمك الحدود Border', 'text', { dir: 'ltr', placeholder: '1' }),
        F('margin', 'الهامش Margin', 'text', { dir: 'ltr', placeholder: '24' }),
        SEL('boxSizing', 'box-sizing', [OPT('content-box', 'content-box — العرض للمحتوى بس'), OPT('border-box', 'border-box — العرض شامل الحشو والحدود')], 'border-box')],
      run: function (v) {
        var r = cssBoxModelCalc(v.width, v.height, v.padding, v.border, v.margin, v.boxSizing);
        function sides(s) { return s.top + ' / ' + s.right + ' / ' + s.bottom + ' / ' + s.left; }
        var lines = [
          'المحتوى: ' + fmt(r.contentWidth) + ' × ' + fmt(r.contentHeight) + ' px',
          'الحشو (أعلى/يمين/أسفل/يسار): ' + sides(r.padding),
          'الحدود (أعلى/يمين/أسفل/يسار): ' + sides(r.border),
          'الهامش (أعلى/يمين/أسفل/يسار): ' + sides(r.margin),
          'الصندوق بالحدود (Border Box): ' + fmt(r.borderBoxWidth) + ' × ' + fmt(r.borderBoxHeight) + ' px',
          'الصندوق بالهامش (Margin Box): ' + fmt(r.marginBoxWidth) + ' × ' + fmt(r.marginBoxHeight) + ' px'
        ];
        return { text: lines.join('\n'),
          note: 'الحساب على قيم px ثابتة بس — النسب المئوية وauto وانهيار الهوامش (Margin Collapsing) برّه الحساب ده.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'sql-in-clause-generator', cat: 'dev', name: 'توليد قائمة SQL IN', desc: 'حوّل قائمة قيم (كل قيمة في سطر) لعبارة IN جاهزة، بهروب آمن لعلامات التنصيص وحذف المكرر.',
      keywords: 'sql in clause generator list values quote escape قائمة قيم استعلام',
      fields: [F('values', 'القيم — كل قيمة في سطر', 'textarea', { wide: true, dir: 'ltr', placeholder: 'ahmed\nmona\nO\'Brien' }),
        SEL('type', 'نوع القيم', [OPT('auto', 'تلقائي — أرقام ونصوص وNULL'), OPT('string', 'كلها نصوص'), OPT('number', 'كلها أرقام')], 'auto'),
        F('column', 'اسم العمود (اختياري)', 'text', { dir: 'ltr', placeholder: 'users.id' })],
      run: function (v) {
        var r = sqlInClause(v.values, v.type, v.column);
        return { text: r.clause, filename: 'sql-in-clause.txt', mime: 'text/plain',
          note: r.count + ' قيمة بعد حذف ' + r.duplicatesRemoved + ' مكررة. تنبيه أمان: في كود التطبيق استخدم باراميترات مربوطة (Prepared Statements) بدل لصق القيم في الاستعلام، خصوصًا مع مدخلات المستخدم.' +
            (r.hasNull ? ' ملحوظة: IN مع NULL ما بتطابقش الصفوف الفاضية — استخدم IS NULL لو ده قصدك.' : '') };
      } },
    { id: 'json-schema-from-json', cat: 'dev', name: 'JSON Schema من عينة JSON', desc: 'استنتج JSON Schema (Draft 2020-12) من عينة JSON: أنواع وحقول مطلوبة وصيغ معروفة زي الإيميل.',
      keywords: 'json schema infer generate from sample draft استنتاج مخطط عينة',
      fields: [F('text', 'عينة JSON', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"name":"أحمد","email":"a@example.com","age":30,"tags":["x"]}' }),
        F('title', 'عنوان الـSchema (اختياري)', 'text', { placeholder: 'مستخدم' })],
      run: function (v) {
        var schema = jsonSchemaFromJson(v.text, v.title);
        return { text: JSON.stringify(schema, null, 2), filename: 'schema.json', mime: 'application/json',
          note: 'استنتاج مبسّط من عينة واحدة: كل الحقول اللي ظهرت اتعتبرت مطلوبة، والقيود زي الحد الأدنى والطول مش بتتستنتج — راجع الـSchema وعدّلها قبل الاعتماد عليها.' };
      } },
    { id: 'zod-schema-from-json', cat: 'dev', name: 'Zod Schema من JSON', desc: 'ولّد كود Zod Schema ونوع TypeScript مستنتج من عينة JSON، مع حقول اختيارية وقابلة لـnull.',
      keywords: 'zod schema typescript infer validation generate تحقق أنواع استنتاج',
      fields: [F('text', 'عينة JSON', 'textarea', { wide: true, dir: 'ltr', placeholder: '{"id":1,"name":"أحمد","email":"a@example.com"}' }),
        F('name', 'اسم النوع (إنجليزي)', 'text', { dir: 'ltr', placeholder: 'User' })],
      run: function (v) {
        var r = zodSchemaFromJson(v.text, v.name);
        return { text: r.code, filename: 'schema.ts', mime: 'text/plain',
          note: 'استنتاج مبسّط من عينة واحدة بصيغة Zod الشائعة (.email و.uuid) — الحقول اللي ظهرت في كل العناصر مطلوبة، والقيود الإضافية زي min/max ضيفها بإيدك.' };
      } },
    { id: 'env-example-generator', cat: 'dev', name: 'توليد .env.example (إخفاء القيم)', desc: 'حوّل ملف .env لنسخة .env.example آمنة للمشاركة: المفاتيح والتعليقات بس، والقيم كلها مخفية.',
      keywords: 'env example generator hide secrets dotenv template إخفاء أسرار قالب متغيرات بيئة',
      fields: [F('text', 'محتوى ملف .env', 'textarea', { wide: true, dir: 'ltr', placeholder: 'DATABASE_URL=postgres://...\nAPI_KEY=secret123\nPORT=3000' })],
      run: function (v) {
        var r = envExampleGenerate(v.text);
        return { text: r.text, filename: '.env.example', mime: 'text/plain',
          note: r.count + ' مفتاح، والقيم الأصلية ما ظهرتش في الناتج خالص. راجع التعليقات بنفسك قبل النشر — ممكن يكون فيها معلومة حساسة مكتوبة بإيدك.' +
            (r.warnings.length ? ' تنبيهات: ' + r.warnings.join(' ') : '') };
      } },
    { id: 'semver-range-checker', cat: 'dev', name: 'فحص نطاق SemVer', desc: 'اتأكد إن إصدار معين جوه نطاق زي ^1.2.3 أو >=2.0.0 <3.0.0 أو 1.2.x — بصيغة npm الشائعة.',
      keywords: 'semver range check satisfies caret tilde npm version نطاق إصدار توافق',
      fields: [F('version', 'الإصدار', 'text', { dir: 'ltr', placeholder: '1.4.2' }),
        F('range', 'النطاق (Range)', 'text', { dir: 'ltr', placeholder: '^1.2.3', hint: 'يدعم ^ و~ والمقارنات وx ونطاق الشرطة و||' })],
      run: function (v) {
        var r = semverRangeCheck(v.version, v.range);
        return { text: (r.matched ? '✅ الإصدار ' + r.version + ' جوه النطاق «' + r.range + '».'
            : '❌ الإصدار ' + r.version + ' برّه النطاق «' + r.range + '».'),
          note: 'فحص مبسّط معلن: قاعدة npm الخاصة بإصدارات ما قبل الإصدار (Prerelease) مش مطبقة هنا، فالإصدار التجريبي بيتحسب بمقارنته الرقمية بس.' +
            (r.isPrerelease ? ' الإصدار اللي كتبته تجريبي (Prerelease).' : '') };
      } },
    { id: 'cron-next-runs', cat: 'dev', name: 'مواعيد Cron الجاية', desc: 'احسب أقرب مواعيد تشغيل (لحد 50) من تعبير Cron بسيط 5 خانات، من دلوقتي أو من تاريخ تختاره.',
      keywords: 'cron next runs schedule times calculator مواعيد تشغيل جدولة تعبير',
      fields: [F('expr', 'تعبير Cron — 5 خانات', 'text', { dir: 'ltr', placeholder: '0 9 * * 1-5', hint: 'دقيقة ساعة يوم-الشهر شهر يوم-الأسبوع' }),
        F('count', 'عدد المواعيد (1–50)', 'number', { placeholder: '10' }),
        F('from', 'ابدأ من (اختياري)', 'text', { dir: 'ltr', placeholder: '2026-12-19T09:00', hint: 'سيبها فاضية للبدء من دلوقتي' })],
      run: function (v) {
        var r = cronNextRunsList(v.expr, v.count, v.from);
        var lines = ['التعبير: ' + r.expression, ''];
        r.formatted.forEach(function (f, i) { lines.push((i + 1) + '. ' + f); });
        return { text: lines.join('\n'), filename: 'cron-next-runs.txt', mime: 'text/plain',
          note: 'حدود معلنة: تعبيرات 5 خانات بس (من غير ثواني ولا @daily ولا L و# و؟)، والحساب بتوقيت جهازك المحلي، وقاعدة يوم الشهر/يوم الأسبوع القياسية مطبقة.' };
      } },
    { id: 'base58-converter', cat: 'dev', name: 'ترميز وفك Base58', desc: 'رمّز أو فك نصوص Base58 بأبجدية بيتكوين — بيدعم العربي UTF-8 وبيكشف الحروف الممنوعة.',
      keywords: 'base58 encode decode bitcoin alphabet ترميز فك أبجدية',
      fields: [F('text', 'النص', 'textarea', { wide: true, placeholder: 'اكتب النص أو الصق Base58 للفك' }),
        SEL('mode', 'العملية', [OPT('encode', 'ترميز إلى Base58'), OPT('decode', 'فك من Base58')], 'encode')],
      run: function (v) {
        return { text: base58Convert(v.text, v.mode),
          note: 'أبجدية Base58 ما فيهاش 0 ولا O ولا I ولا l عشان ما تتلخبطش في القراءة. ده ترميز مش تشفير — أي حد يقدر يفكه.' };
      } },
    { id: 'html-table-from-csv', cat: 'dev', name: 'جدول HTML من CSV', desc: 'حوّل CSV لجدول HTML جاهز للصق، مع عناوين أعمدة وكل الخلايا مهروبة بأمان من الحقن.',
      keywords: 'html table csv convert thead tbody escape جدول تحويل',
      fields: [F('csv', 'بيانات CSV', 'textarea', { wide: true, placeholder: 'الاسم,المدينة\nأحمد,القاهرة\nمنى,الزقازيق' }),
        SEL('header', 'السطر الأول عناوين؟', [OPT('yes', 'أيوه — thead وعناوين أعمدة'), OPT('no', 'لأ — كله بيانات')], 'yes'),
        F('className', 'كلاس CSS للجدول (اختياري)', 'text', { dir: 'ltr', placeholder: 'table table-striped' }),
        F('caption', 'عنوان الجدول Caption (اختياري)', 'text', { placeholder: 'قائمة المستخدمين' })],
      run: function (v) {
        var r = htmlTableFromCsv(v.csv, v.header, v.className, v.caption);
        return { text: r.html, filename: 'table.html', mime: 'text/html',
          note: r.rows + ' سطر و' + r.columns + ' عمود. كل الخلايا مهروبة (Escaped) فأي كود جوه CSV هيظهر كنص مش هيتنفذ.' };
      } },
    { id: 'svg-optimizer-simple', cat: 'dev', name: 'تصغير وتنضيف SVG (مبسّط)', desc: 'صغّر SVG بشيل التعليقات والبيانات الوصفية والمسافات الزايدة، ونضّفه من السكربتات والأحداث الخطرة.',
      keywords: 'svg optimize minify clean sanitize remove script تصغير تنضيف أيقونة',
      fields: [F('svg', 'كود SVG', 'textarea', { wide: true, dir: 'ltr', placeholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">...</svg>' })],
      run: function (v) {
        var r = svgOptimizeSimple(v.svg);
        return { text: r.svg, filename: 'optimized.svg', mime: 'image/svg+xml',
          note: 'مصغّر مبسّط معلن: الحجم من ' + fmt(r.beforeBytes, 0) + ' لـ' + fmt(r.afterBytes, 0) + ' بايت (توفير ' + r.savedPercent + '%).' +
            (r.removed.length ? ' اتشال: ' + r.removed.join('، ') + '.' : '') +
            ' ما بيقرّبش الأرقام ولا يعيد كتابة المسارات زي SVGO، وعناوين الوصولية title/desc اتشالت — لو محتاجها ضيفها بعد التصغير.' };
      } },
    { id: 'tailwind-class-sorter', cat: 'dev', name: 'ترتيب كلاسات Tailwind', desc: 'رتّب كلاسات Tailwind بترتيب منطقي ثابت: تخطيط ثم مسافات ثم ألوان، مع حذف المكرر.',
      keywords: 'tailwind class sorter order prettier plugin ترتيب كلاسات تنسيق',
      fields: [F('classes', 'الكلاسات مفصولة بمسافات', 'textarea', { wide: true, dir: 'ltr', placeholder: 'text-white bg-blue-500 flex p-4 hover:bg-blue-600 items-center' })],
      run: function (v) {
        var r = tailwindClassSort(v.classes);
        return { text: r.sorted,
          note: r.count + ' كلاس بعد حذف ' + r.duplicatesRemoved + ' مكرر. ترتيب مبسّط معلن قريب من روح إضافة Prettier الرسمية بس مش مطابق لها حرفيًا.' +
            (r.unknown.length ? ' كلاسات ما اتعرفتش واتحطت في الآخر: ' + r.unknown.join('، ') : '') };
      } },
    { id: 'pagination-calculator', cat: 'dev', name: 'حاسبة ترقيم الصفحات', desc: 'من إجمالي العناصر وحجم الصفحة: عدد الصفحات والإزاحة ومدى العناصر وشريط صفحات بنقط حذف.',
      keywords: 'pagination calculator pages offset limit window ترقيم صفحات إزاحة',
      fields: [F('totalItems', 'إجمالي العناصر', 'number', { placeholder: '237' }),
        F('perPage', 'عناصر الصفحة الواحدة', 'number', { placeholder: '20' }),
        F('currentPage', 'الصفحة الحالية', 'number', { placeholder: '5' }),
        F('siblings', 'صفحات مجاورة في الشريط (0–5)', 'number', { placeholder: '1' })],
      run: function (v) {
        var r = paginationCalc(v.totalItems, v.perPage, v.currentPage, v.siblings);
        if (!r.totalPages) return { text: 'مفيش عناصر — عدد الصفحات صفر، اعرض حالة فاضية بدل شريط ترقيم.' };
        var lines = [
          'عدد الصفحات الكلي: ' + fmt(r.totalPages, 0),
          'الصفحة الحالية: ' + fmt(r.currentPage, 0) + ' — العناصر من ' + fmt(r.from, 0) + ' لـ' + fmt(r.to, 0) + ' من ' + fmt(r.totalItems, 0),
          'الإزاحة (OFFSET): ' + fmt(r.offset, 0) + ' — الحد (LIMIT): ' + fmt(r.perPage, 0),
          'السابقة: ' + (r.prevPage || 'مفيش') + ' — التالية: ' + (r.nextPage || 'مفيش'),
          'شريط الصفحات: ' + r.window.join('  ')
        ];
        return { text: lines.join('\n'),
          note: 'الإزاحة دي جاهزة لاستعلامات LIMIT/OFFSET. مع بيانات بتتغير بسرعة، ترقيم المؤشر (Cursor Pagination) أثبت من الإزاحة.' };
      } },
    { id: 'rate-limit-token-bucket-calculator', cat: 'dev', name: 'حاسبة Token Bucket لحد الطلبات', desc: 'احسب أقصى دفعة طلبات والمعدل المستدام ووقت الانتظار من سعة الدلو ومعدل تعبئته.',
      keywords: 'rate limit token bucket calculator burst refill throttle حد طلبات دلو معدل',
      fields: [F('capacity', 'سعة الدلو (أقصى توكنز)', 'number', { placeholder: '100' }),
        F('refillPerSecond', 'معدل التعبئة (توكن/ثانية)', 'number', { placeholder: '10' }),
        F('currentTokens', 'التوكنز الحالية (اختياري — الافتراضي دلو مليان)', 'number', { placeholder: '100' }),
        F('tokensNeeded', 'تكلفة الطلب الواحد بالتوكنز', 'number', { placeholder: '1' })],
      run: function (v) {
        var r = tokenBucketCalc(v.capacity, v.refillPerSecond, v.currentTokens, v.tokensNeeded);
        var lines = [
          'أقصى دفعة فورية (Burst): ' + fmt(r.maxBurstRequests, 0) + ' طلب',
          'المعدل المستدام: ' + fmt(r.sustainedPerMinute) + ' طلب/دقيقة — ' + fmt(r.sustainedPerHour, 0) + ' طلب/ساعة',
          'وقت امتلاء الدلو من الحالي: ' + fmt(r.secondsToFull) + ' ثانية (من فاضي: ' + fmt(r.secondsFromEmptyToFull) + ' ثانية)',
          r.canRunNow ? 'الطلب يقدر يتنفذ دلوقتي فورًا.'
            : 'الطلب لازم يستنى ' + fmt(r.waitSeconds) + ' ثانية لحد ما تتجمع توكنز كفاية.'
        ];
        return { text: lines.join('\n'),
          note: 'نموذج Token Bucket القياسي بتعبئة مستمرة — لو نظامك بيعبّي على دفعات دورية (Fixed Window) الأرقام هتختلف حوالين حدود النوافذ.' };
      } },
    { id: 'uuid-inspector', cat: 'dev', name: 'فحص وتحليل UUID', desc: 'اعرف إصدار أي UUID ونوعه، وطلّع الوقت المضمّن فيه لو كان v1 أو v6 أو v7.',
      keywords: 'uuid inspector version variant timestamp decode v1 v4 v7 تحليل إصدار وقت',
      fields: [F('uuid', 'UUID', 'text', { dir: 'ltr', placeholder: '550e8400-e29b-41d4-a716-446655440000' })],
      run: function (v) {
        var r = uuidInspect(v.uuid);
        var lines = [
          'UUID: ' + r.uuid,
          'الإصدار: ' + r.versionName,
          'النوع (Variant): ' + r.variant
        ];
        if (r.timestamp) lines.push('الوقت المضمّن: ' + r.timestamp.toISOString() + ' (UTC)');
        if (r.node) lines.push('عقدة الجهاز (Node): ' + r.node + ' — تسلسل الساعة: ' + r.clockSequence);
        if (r.version === 4) lines.push('v4 عشوائي بالكامل — مفيهوش وقت ولا معلومة تانية تستخرج.');
        return { text: lines.join('\n'),
          note: 'الوقت المضمّن في v1/v6/v7 معلومة حقيقية عن لحظة الإنشاء — خد بالك قبل ما تعرض معرّفات زي دي علنًا.' };
      } },
    { id: 'mac-address-formatter', cat: 'dev', name: 'تنسيق عنوان MAC', desc: 'حوّل عنوان MAC بين صيغ النقطتين والشرطة وCisco والمتصلة، واعرف نوعه وبادئة الشركة OUI.',
      keywords: 'mac address formatter converter oui multicast cisco عنوان شبكة تنسيق',
      fields: [F('mac', 'عنوان MAC بأي صيغة', 'text', { dir: 'ltr', placeholder: 'AA:BB:CC:DD:EE:FF' })],
      run: function (v) {
        var r = macAddressFormat(v.mac);
        var kind = r.isBroadcast ? 'بث عام (Broadcast)'
          : (r.isMulticast ? 'بث متعدد (Multicast)' : 'أحادي (Unicast)') +
            ' — ' + (r.isLocallyAdministered ? 'مُدار محليًا (عشوائي/افتراضي)' : 'عالمي من الشركة المصنّعة');
        var lines = [
          'بنقطتين: ' + r.colon,
          'بشرطة: ' + r.hyphen,
          'صيغة Cisco: ' + r.cisco,
          'متصل: ' + r.plain,
          'بادئة الشركة (OUI): ' + r.oui,
          'النوع: ' + kind
        ];
        return { text: lines.join('\n'),
          note: 'الأداة بتطلع الـOUI بس ومش بتبحث عن اسم الشركة — ده محتاج قاعدة بيانات IEEE وشبكة، والأداة محلية بالكامل.' };
      } },
    { id: 'ipv6-expander-compressor', cat: 'dev', name: 'توسيع وضغط IPv6', desc: 'وسّع عنوان IPv6 لصورته الكاملة 8 مجموعات أو اضغطه بقاعدة RFC 5952، مع تصنيف نوعه.',
      keywords: 'ipv6 expand compress rfc5952 address canonical توسيع ضغط عنوان',
      fields: [F('ip', 'عنوان IPv6', 'text', { dir: 'ltr', placeholder: '2001:db8::1' })],
      run: function (v) {
        var r = ipv6ExpandCompress(v.ip);
        var lines = [
          'موسّع بالكامل: ' + r.expanded,
          'مضغوط (RFC 5952): ' + r.compressed,
          'النوع: ' + r.kind
        ];
        return { text: lines.join('\n'),
          note: 'الضغط بيختصر أطول سلسلة أصفار (مجموعتين على الأقل) بـ:: مرة واحدة، والحروف الصغيرة هي الصيغة القياسية.' };
      } },
    { id: 'cidr-splitter', cat: 'dev', name: 'تقسيم شبكة CIDR لشبكات فرعية', desc: 'قسّم شبكة IPv4 لبادئة أطول وطلّع كل الشبكات الفرعية بعناوينها وعدد الأجهزة المتاحة.',
      keywords: 'cidr splitter subnet split ipv4 subnets تقسيم شبكة فرعية عناوين',
      fields: [F('cidr', 'الشبكة الأصلية بصيغة CIDR', 'text', { dir: 'ltr', placeholder: '192.168.1.0/24' }),
        F('newPrefix', 'البادئة الجديدة (أكبر من الأصلية)', 'number', { placeholder: '26', hint: 'مثال: /24 لـ/26 يطلع 4 شبكات فرعية' })],
      run: function (v) {
        var r = cidrSplit(v.cidr, v.newPrefix);
        var lines = ['الشبكة ' + r.base.cidr + ' اتقسمت لـ' + fmt(r.count, 0) + ' شبكة فرعية /' + r.newPrefix + ':', ''];
        r.subnets.forEach(function (sn, i) {
          lines.push((i + 1) + '. ' + sn.cidr + ' — الأجهزة ' + sn.firstHost + ' لـ' + sn.lastHost +
            ' (' + fmt(sn.usableHosts, 0) + ' متاح) — البث ' + sn.broadcast);
        });
        return { text: lines.join('\n'), filename: 'cidr-subnets.txt', mime: 'text/plain',
          note: 'تقسيم IPv4 بس، وبحد أقصى 1,024 شبكة فرعية في المرة. /31 و/32 بيتحسبوا بقواعد الروابط نقطة-لنقطة والجهاز الواحد.' };
      } },
    { id: 'pwa-manifest-generator', cat: 'dev', name: 'توليد PWA Manifest (قالب)', desc: 'ابني ملف manifest.webmanifest لتطبيق ويب قابل للتثبيت: اسم وأيقونات وألوان ووضع عرض.',
      keywords: 'pwa manifest webmanifest generator installable template قالب تطبيق ويب تثبيت',
      fields: [F('name', 'اسم التطبيق الكامل', 'text', { placeholder: 'منصة مَدار' }),
        F('shortName', 'الاسم المختصر (تحت الأيقونة)', 'text', { placeholder: 'مَدار' }),
        F('description', 'وصف قصير (اختياري)', 'text', { placeholder: 'تعليم يصنع مستقبلك' }),
        F('startUrl', 'رابط البداية start_url', 'text', { dir: 'ltr', placeholder: '/' }),
        SEL('display', 'وضع العرض', [OPT('standalone', 'standalone — زي تطبيق أصلي'), OPT('fullscreen', 'fullscreen — ملء الشاشة'), OPT('minimal-ui', 'minimal-ui — واجهة متصفح مختصرة'), OPT('browser', 'browser — متصفح عادي')], 'standalone'),
        F('themeColor', 'لون السمة theme_color', 'text', { dir: 'ltr', placeholder: '#0e2a47' }),
        F('backgroundColor', 'لون الخلفية background_color', 'text', { dir: 'ltr', placeholder: '#ffffff' }),
        F('icon192', 'مسار أيقونة 192×192', 'text', { dir: 'ltr', placeholder: '/icons/icon-192.png' }),
        F('icon512', 'مسار أيقونة 512×512', 'text', { dir: 'ltr', placeholder: '/icons/icon-512.png' })],
      run: function (v) {
        var r = pwaManifestGenerate(v.name, v.shortName, v.description, v.startUrl, v.display,
          v.themeColor, v.backgroundColor, v.icon192, v.icon512);
        return { text: r.json, filename: 'manifest.webmanifest', mime: 'application/manifest+json',
          note: 'قالب جاهز للبدء: اربطه في head بـ<link rel="manifest" href="/manifest.webmanifest">، وجهّز ملفات الأيقونات بالمقاسات المكتوبة فعليًا' +
            (r.iconCount < 2 ? ' — ناقص أيقونات، والمتصفحات بتشترط 192 و512 على الأقل لعرض التثبيت.' : '.') +
            ' التثبيت محتاج كمان HTTPS وService Worker.' };
      } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'dev', TOOLS: TOOLS, logic: {
    jsonFormat, jsonToCsv, csvToJson, base64Encode, base64Decode, urlEncode, urlDecode, htmlEntitiesEncode, htmlEntitiesDecode, jwtDecode, regexTest, devCap, parseCron, cronExplain, cronFormatDate, sqlFormat, xmlFormat, jsonPathQuery, hashText, ipSubnet, chmodConvert, chmodDescribeDigit, httpStatusInfo, mimeLookup, userAgentParse, queryStringParse, markdownTable, htmlToText, cssFormat
    , curlToFetch, gitignoreGenerate, passwordStrength, arabicFakeData, readmeGenerate, cssUnitConvert, jsonSchemaCheck, metaTagsGenerate, duplicateUrlCheck, envConvert, semverCompare, cronBuild, regexEscape, jsonDiff, jsonFlatten, jsonUnflatten, typescriptFromJson, robotsTxtGenerate, sitemapGenerate
    , mockApiJsonGenerate, regexExplain, htmlToJsx, cssToTailwindApprox,
    dockerComposeGenerate, sqlToJsonSchema, uuidV7Generate, ulidGenerate,
    uuidV7UlidGenerate, graphqlFormat, jwtBuild, cssVariablesExtract, urlParse,
    gitCommitMessageBuild, nginxConfigGenerate, markdownToHtml, xmlToJson,
    csvToSqlInsert, httpHeadersAnalyze, cssSpecificity
,
    dnsRecordGenerate, cspHeaderGenerate, corsHeadersCheck, openApiEndpoints,
    jsonStructureAnalyze, protobufToTypescript, cssCompatibilityCheck,
    htaccessRedirectGenerate, yamlTomlConvert, brokenInternalLinksCheck,
    uuidV5Generate, ansiColorConvert, regexRedosCheck, graphqlSchemaFromJson,
    sqlToPrismaModel, nginxConfigCheck, dockerfileGenerate,
    postmanCollectionToRequests, cacheControlHeaderBuild
    , cssBoxModelCalc, sqlInClause, jsonSchemaFromJson, zodSchemaFromJson,
    envExampleGenerate, semverRangeCheck, cronNextRunsList, base58Convert,
    htmlTableFromCsv, svgOptimizeSimple, tailwindClassSort, paginationCalc,
    tokenBucketCalc, uuidInspect, macAddressFormat, ipv6ExpandCompress,
    cidrSplit, pwaManifestGenerate
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
