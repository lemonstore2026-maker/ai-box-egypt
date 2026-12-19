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
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'dev', TOOLS: TOOLS, logic: {
    jsonFormat, jsonToCsv, csvToJson, base64Encode, base64Decode, urlEncode, urlDecode, htmlEntitiesEncode, htmlEntitiesDecode, jwtDecode, regexTest, devCap, parseCron, cronExplain, cronFormatDate, sqlFormat, xmlFormat, jsonPathQuery, hashText, ipSubnet, chmodConvert, chmodDescribeDigit, httpStatusInfo, mimeLookup, userAgentParse, queryStringParse, markdownTable, htmlToText, cssFormat
    , curlToFetch, gitignoreGenerate, passwordStrength, arabicFakeData, readmeGenerate, cssUnitConvert, jsonSchemaCheck, metaTagsGenerate, duplicateUrlCheck, envConvert, semverCompare, cronBuild, regexEscape, jsonDiff, jsonFlatten, jsonUnflatten, typescriptFromJson, robotsTxtGenerate, sitemapGenerate
    /*__MORE_LOGIC_EXPORT__*/
  } };
});
