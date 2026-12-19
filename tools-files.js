/* AI BOX tools — category module: files. Lazy-loaded by tools.js core on first use.
   Classic script; registers into AIBOX_TOOL_MODULES. No network, no AI, no signup.
   User input is only ever written with textContent — never innerHTML. */
(function (root, factory) {
  var api = factory(root && root.AIBOX_HELPERS);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.AIBOX_TOOL_MODULES = root.AIBOX_TOOL_MODULES || {};
    root.AIBOX_TOOL_MODULES['files'] = api;
  }
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var err = H.err, needText = H.needText, num = H.num, fmt = H.fmt, graphemes = H.graphemes;
  var F = H.F, SEL = H.SEL, OPT = H.OPT;
  var slugify = H.slugify, htmlEntitiesEncode = H.htmlEntitiesEncode, htmlEntitiesDecode = H.htmlEntitiesDecode;
  var parseCsv = H.parseCsv, csvCell = H.csvCell, jsonParseFriendly = H.jsonParseFriendly;
  var secureRandomInt = H.secureRandomInt, capText = H.capText;

    /* ---- files batch 200: pure logic ---- */
  function formatBytesAr(n) {
    var v = Number(n);
    if (!isFinite(v) || v < 0) err('حجم الملف غير صالح.');
    if (v < 1024) return fmt(v, 0) + ' بايت';
    if (v < 1024 * 1024) return fmt(v / 1024, 1) + ' KB';
    if (v < 1024 * 1024 * 1024) return fmt(v / 1024 / 1024, 2) + ' MB';
    return fmt(v / 1024 / 1024 / 1024, 2) + ' GB';
  }

  /* Hand-built PDF: one JPEG XObject (DCTDecode) per page, correct xref. */
  function buildPdfFromJpegs(images) {
    if (!Array.isArray(images) || !images.length) err('اختر صورة واحدة على الأقل لعمل PDF.');
    if (images.length > 30) err('الحد الأقصى 30 صورة في ملف PDF الواحد.');
    var encoder = new TextEncoder();
    function ascii(s) { return encoder.encode(s); }
    function num2(x) { return Math.round(x * 100) / 100; }
    var objects = []; /* index 0 = object 1; each entry is array of Uint8Array chunks */
    function addObject(chunks) { objects.push(chunks); return objects.length; }
    var catalogId = 1, pagesId = 2;
    objects.push(null); objects.push(null);
    var pageIds = [];
    images.forEach(function (img, idx) {
      if (!img || !(img.bytes instanceof Uint8Array) || !img.bytes.length) {
        err('بيانات الصورة رقم ' + (idx + 1) + ' غير صالحة لبناء PDF.');
      }
      if (img.bytes.length < 2 || img.bytes[0] !== 0xFF || img.bytes[1] !== 0xD8) {
        err('الصورة رقم ' + (idx + 1) + ' مش JPEG صالحة لبناء PDF.');
      }
      var iw = Math.round(num(img.width, 'عرض الصورة')), ih = Math.round(num(img.height, 'ارتفاع الصورة'));
      if (iw < 1 || ih < 1) err('أبعاد الصورة رقم ' + (idx + 1) + ' غير صالحة.');
      var pageW, pageH, margin = 0;
      if (img.pageWidth && img.pageHeight) {
        pageW = num2(num(img.pageWidth, 'عرض الصفحة'));
        pageH = num2(num(img.pageHeight, 'ارتفاع الصفحة'));
        margin = Math.max(0, num2(img.margin == null ? 36 : num(img.margin, 'هامش الصفحة')));
        if (pageW <= margin * 2 || pageH <= margin * 2) err('مقاس صفحة PDF أصغر من الهوامش.');
      } else {
        var scale = Math.min(1, 595 / iw, 842 / ih);
        pageW = num2(iw * scale); pageH = num2(ih * scale);
      }
      var fit = Math.min((pageW - margin * 2) / iw, (pageH - margin * 2) / ih);
      var drawW = num2(iw * fit), drawH = num2(ih * fit);
      var drawX = num2((pageW - drawW) / 2), drawY = num2((pageH - drawH) / 2);
      var imageId = addObject([
        ascii('<< /Type /XObject /Subtype /Image /Width ' + iw + ' /Height ' + ih +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
          img.bytes.length + ' >>\nstream\n'),
        img.bytes,
        ascii('\nendstream')
      ]);
      var content = 'q\n' + drawW + ' 0 0 ' + drawH + ' ' + drawX + ' ' + drawY + ' cm\n/Im0 Do\nQ\n';
      var contentBytes = ascii(content);
      var contentId = addObject([
        ascii('<< /Length ' + contentBytes.length + ' >>\nstream\n'),
        contentBytes,
        ascii('endstream')
      ]);
      var pageId = addObject([ascii(
        '<< /Type /Page /Parent ' + pagesId + ' 0 R /MediaBox [0 0 ' + pageW + ' ' + pageH + ']' +
        ' /Resources << /XObject << /Im0 ' + imageId + ' 0 R >> >> /Contents ' + contentId + ' 0 R >>')]);
      pageIds.push(pageId);
    });
    objects[catalogId - 1] = [ascii('<< /Type /Catalog /Pages ' + pagesId + ' 0 R >>')];
    objects[pagesId - 1] = [ascii('<< /Type /Pages /Kids [' +
      pageIds.map(function (id) { return id + ' 0 R'; }).join(' ') +
      '] /Count ' + pageIds.length + ' >>')];

    var chunks = [], offsets = [], length = 0;
    function push(bytes) { chunks.push(bytes); length += bytes.length; }
    push(ascii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
    objects.forEach(function (objChunks, i) {
      offsets[i] = length;
      push(ascii((i + 1) + ' 0 obj\n'));
      objChunks.forEach(push);
      push(ascii('\nendobj\n'));
    });
    var xrefAt = length;
    var xref = 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
    offsets.forEach(function (off) {
      xref += String(off).padStart(10, '0') + ' 00000 n \n';
    });
    xref += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root ' + catalogId + ' 0 R >>\n' +
      'startxref\n' + xrefAt + '\n%%EOF\n';
    push(ascii(xref));
    var out = new Uint8Array(length), pos = 0;
    chunks.forEach(function (chunk) { out.set(chunk, pos); pos += chunk.length; });
    return out;
  }

  function parseDelimited(text, delim) {
    var rows = [], row = [], cell = '', inQ = false, i, ch;
    var s = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (i = 0; i < s.length; i++) {
      ch = s[i];
      if (inQ) {
        if (ch === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; } else inQ = false;
        } else cell += ch;
      } else if (ch === '"' && cell === '') inQ = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (inQ) err('البيانات غير صالحة — فيه علامة تنصيص مفتوحة ومش مقفولة.');
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) {
      return r.length > 1 || (r[0] != null && String(r[0]).trim() !== '');
    });
  }
  function delimitedCell(v, delim) {
    var s = v == null ? '' : String(v);
    return (s.indexOf(delim) >= 0 || /["\n\r]/.test(s))
      ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csvTsvConvert(text, direction) {
    var s = capText(text, 'البيانات الجدولية', 500000);
    var rows;
    if (direction === 'csv-to-tsv') rows = parseCsv(s);
    else if (direction === 'tsv-to-csv') rows = parseDelimited(s, '\t');
    else err('اختر اتجاه التحويل: CSV إلى TSV أو العكس.');
    if (!rows.length) err('مفيش صفوف بيانات في النص اللي كتبته.');
    var delim = direction === 'csv-to-tsv' ? '\t' : ',';
    return rows.map(function (row) {
      return row.map(function (cell) { return delimitedCell(cell, delim); }).join(delim);
    }).join('\n');
  }

  function mergeTexts(parts, separator) {
    if (!Array.isArray(parts) || !parts.length) err('اختر ملفًا نصيًا واحدًا على الأقل للدمج.');
    if (parts.length > 30) err('الحد الأقصى 30 ملفًا في الدمج الواحد.');
    var mode = separator == null ? 'title' : String(separator);
    if (['title', 'none', 'line'].indexOf(mode) < 0) err('اختر فاصلًا صحيحًا بين الملفات.');
    var blocks = parts.map(function (part, i) {
      var name = typeof part === 'string' ? 'ملف ' + (i + 1) : (part && part.name) || 'ملف ' + (i + 1);
      var text = typeof part === 'string' ? part : String((part && part.text) == null ? '' : part.text);
      text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n+$/, '');
      if (mode === 'title') return '===== ' + name + ' =====\n' + text;
      if (mode === 'line') return text;
      return text;
    });
    var joiner = mode === 'none' ? '\n' : mode === 'line' ? '\n\n------------------------------\n\n' : '\n\n';
    return blocks.join(joiner) + '\n';
  }

  function countDocumentText(text) {
    var s = String(text == null ? '' : text);
    var words = s.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || [];
    var lines = s === '' ? 0 : s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').length;
    var paragraphs = s.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).length;
    var sentences = s.split(/[.!؟?。…]+/).filter(function (p) { return /[\p{L}\p{N}]/u.test(p); }).length;
    return {
      words: words.length,
      chars: graphemes(s).length,
      charsNoSpaces: graphemes(s.replace(/\s/g, '')).length,
      lines: lines,
      paragraphs: paragraphs,
      sentences: sentences,
      readingMinutes: words.length ? Math.max(1, Math.round(words.length / 180)) : 0
    };
  }

  /* Simplified YAML: block maps/lists + plain/quoted scalars by indentation.
     Anchors, tags, multiline block scalars and flow collections beyond
     simple [a, b] / {k: v} are intentionally not supported. */
  function yamlScalarToString(v) {
    if (v === null) return 'null';
    if (typeof v === 'boolean' || typeof v === 'number') return String(v);
    var s = String(v);
    if (s === '') return "''";
    if (/^(true|false|null|~|[-+]?\d[\d.]*([eE][-+]?\d+)?)$/i.test(s) ||
        /[:#\[\]{}&*!|>'"%@`,]/.test(s) || /^\s|\s$/.test(s) || /^[-?:]/.test(s) || s.indexOf('\n') >= 0) {
      return JSON.stringify(s);
    }
    return s;
  }
  function jsonToYaml(value, indent) {
    var pad = indent || '';
    if (Array.isArray(value)) {
      if (!value.length) return '[]';
      return value.map(function (item) {
        if (item !== null && typeof item === 'object') {
          var nested = jsonToYaml(item, pad + '  ');
          return pad + '- ' + nested.replace(new RegExp('^' + (pad + '  ').replace(/ /g, ' ')), '').replace(/\n/g, '\n');
        }
        return pad + '- ' + yamlScalarToString(item);
      }).join('\n');
    }
    if (value !== null && typeof value === 'object') {
      var keys = Object.keys(value);
      if (!keys.length) return '{}';
      return keys.map(function (key) {
        var v = value[key];
        var k = yamlScalarToString(key);
        if (v !== null && typeof v === 'object') {
          var empty = Array.isArray(v) ? !v.length : !Object.keys(v).length;
          if (empty) return pad + k + ': ' + (Array.isArray(v) ? '[]' : '{}');
          return pad + k + ':\n' + jsonToYaml(v, pad + '  ');
        }
        return pad + k + ': ' + yamlScalarToString(v);
      }).join('\n');
    }
    return pad + yamlScalarToString(value);
  }
  function parseYamlScalar(raw) {
    var s = String(raw).trim();
    if (s === '' || s === '~' || /^null$/i.test(s)) return null;
    if (/^true$/i.test(s)) return true;
    if (/^false$/i.test(s)) return false;
    if (/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return Number(s);
    if (s[0] === '"' && s[s.length - 1] === '"') {
      try { return JSON.parse(s); } catch (e) { err('قيمة YAML مقتبسة غير صالحة: ' + s); }
    }
    if (s[0] === "'" && s[s.length - 1] === "'") return s.slice(1, -1).replace(/''/g, "'");
    if (s[0] === '[' && s[s.length - 1] === ']') {
      var inner = s.slice(1, -1).trim();
      return inner === '' ? [] : inner.split(',').map(parseYamlScalar);
    }
    if (s[0] === '{' && s[s.length - 1] === '}') {
      var obj = {}, body = s.slice(1, -1).trim();
      if (body) body.split(',').forEach(function (pair) {
        var idx = pair.indexOf(':');
        if (idx < 0) err('خريطة YAML مضغوطة غير صالحة: ' + s);
        obj[String(parseYamlScalar(pair.slice(0, idx)))] = parseYamlScalar(pair.slice(idx + 1));
      });
      return obj;
    }
    if (/^[&*!|>]/.test(s)) {
      err('القارئ المبسّط مش بيدعم Anchors أو Tags أو النصوص متعددة الأسطر في YAML — استخدم خرائط وقوائم وقيم بسيطة.');
    }
    return s;
  }
  function parseYamlSimple(text) {
    var raw = needText(text, 'نص YAML');
    if (/\t/.test(raw)) err('YAML بيستخدم مسافات للإزاحة مش Tab — استبدل الـTab بمسافتين.');
    var lines = [];
    raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').forEach(function (line, i) {
      var trimmed = line.trim();
      if (!trimmed || trimmed[0] === '#') return;
      if (trimmed === '---' || trimmed === '...') return;
      var indent = line.length - line.replace(/^ +/, '').length;
      lines.push({ indent: indent, content: trimmed, number: i + 1 });
    });
    if (!lines.length) err('نص YAML فاضي.');
    var pos = 0;
    function parseBlock(indent) {
      if (pos >= lines.length || lines[pos].indent < indent) return null;
      if (lines[pos].content === '-' || lines[pos].content.indexOf('- ') === 0) {
        var arr = [];
        while (pos < lines.length && lines[pos].indent === indent &&
               (lines[pos].content === '-' || lines[pos].content.indexOf('- ') === 0)) {
          var rest = lines[pos].content.slice(1).trim();
          var lineNo = lines[pos].number;
          pos++;
          if (!rest) {
            arr.push(pos < lines.length && lines[pos].indent > indent
              ? parseBlock(lines[pos].indent) : null);
          } else if (/^[^:\[\]{},]+:(\s|$)/.test(rest)) {
            /* inline first key of a map inside a list item */
            lines.splice(pos, 0, { indent: indent + 2, content: rest, number: lineNo });
            arr.push(parseBlock(indent + 2));
          } else {
            arr.push(parseYamlScalar(rest));
          }
        }
        return arr;
      }
      if (/^[^:\[\]{},]+:(\s|$)/.test(lines[pos].content)) {
        var obj = {};
        while (pos < lines.length && lines[pos].indent === indent &&
               /^[^:\[\]{},]+:(\s|$)/.test(lines[pos].content)) {
          var content = lines[pos].content;
          var idx = content.indexOf(':');
          var key = String(parseYamlScalar(content.slice(0, idx)));
          var rest2 = content.slice(idx + 1).trim();
          pos++;
          if (rest2) obj[key] = parseYamlScalar(rest2);
          else if (pos < lines.length && lines[pos].indent > indent) obj[key] = parseBlock(lines[pos].indent);
          else if (pos < lines.length && lines[pos].indent === indent &&
                   (lines[pos].content === '-' || lines[pos].content.indexOf('- ') === 0)) {
            obj[key] = parseBlock(indent);
          } else obj[key] = null;
        }
        return obj;
      }
      var scalar = parseYamlScalar(lines[pos].content);
      pos++;
      return scalar;
    }
    var result = parseBlock(lines[0].indent);
    if (pos < lines.length) {
      err('YAML غير مفهوم حوالين السطر ' + lines[pos].number + ' — راجع الإزاحة بالمسافات (القارئ مبسّط: خرائط وقوائم وقيم بسيطة بس).');
    }
    return result;
  }
  function jsonYamlConvert(text, direction) {
    var s = capText(text, direction === 'json-to-yaml' ? 'نص JSON' : 'نص YAML', 500000);
    if (direction === 'json-to-yaml') {
      return jsonToYaml(jsonParseFriendly(s)) + '\n';
    }
    if (direction === 'yaml-to-json') {
      return JSON.stringify(parseYamlSimple(s), null, 2);
    }
    err('اختر اتجاه التحويل: JSON إلى YAML أو العكس.');
  }

  function extractLinksEmails(text) {
    var s = String(text == null ? '' : text);
    function dedupe(list) {
      var seen = {}, out = [];
      list.forEach(function (item) {
        var key = item.toLowerCase();
        if (!seen[key]) { seen[key] = true; out.push(item); }
      });
      return out;
    }
    var urls = (s.match(/https?:\/\/[^\s<>"'()[\]{}]+/gi) || []).map(function (u) {
      return u.replace(/[.,;:!?؟،]+$/, '');
    });
    var emails = s.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
    return { urls: dedupe(urls), emails: dedupe(emails) };
  }

  function bulkRenameList(namesText, options) {
    var opts = options || {};
    var names = needText(namesText, 'قائمة أسماء الملفات')
      .split(/\r?\n/).map(function (n) { return n.trim(); }).filter(Boolean);
    if (!names.length) err('اكتب اسم ملف واحد على الأقل، كل اسم في سطر.');
    if (names.length > 1000) err('الحد الأقصى 1000 اسم في المرة الواحدة.');
    var prefix = String(opts.prefix || '');
    var suffix = String(opts.suffix || '');
    var find = String(opts.find || '');
    var replace = String(opts.replace || '');
    var numbering = !!opts.numbering;
    var start = Math.round(num(opts.start == null ? 1 : opts.start, 'رقم البداية'));
    var pad = Math.round(num(opts.pad == null ? 2 : opts.pad, 'عدد خانات الرقم'));
    if (start < 0) err('رقم البداية لازم يكون صفر أو أكبر.');
    if (pad < 1 || pad > 6) err('عدد خانات الرقم لازم يكون بين 1 و6.');
    var rows = names.map(function (name, i) {
      var dot = name.lastIndexOf('.');
      var base = dot > 0 ? name.slice(0, dot) : name;
      var ext = dot > 0 ? name.slice(dot) : '';
      var next = base;
      if (find) next = next.split(find).join(replace);
      next = prefix + next + suffix;
      if (numbering) next += '-' + String(start + i).padStart(pad, '0');
      return { before: name, after: next + ext };
    });
    var csv = 'before,after\n' + rows.map(function (r) {
      return csvCell(r.before) + ',' + csvCell(r.after);
    }).join('\n');
    return { rows: rows, csv: csv };
  }

  function formatFileInfo(info) {
    if (!info || !info.name) err('اختر ملفًا الأول.');
    var name = String(info.name);
    var dot = name.lastIndexOf('.');
    var ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
    var lines = [
      'اسم الملف: ' + name,
      'الامتداد: ' + (ext ? '.' + ext : 'من غير امتداد'),
      'الحجم: ' + formatBytesAr(info.size == null ? 0 : info.size) +
        (info.size != null ? ' (' + fmt(info.size, 0) + ' بايت)' : ''),
      'نوع MIME: ' + (info.type || 'غير معروف من المتصفح')
    ];
    if (info.lastModified) {
      var d = new Date(info.lastModified);
      if (!isNaN(d.getTime())) {
        lines.push('آخر تعديل: ' + d.toLocaleString('ar-EG', {
          year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        }));
      }
    }
    return lines.join('\n');
  }

  /* ---- files batch 200: browser-only helpers ---- */
  function emptyCustom(ctx, filename) {
    ctx.setResult({ text: '', blob: null, filename: filename || 'result.txt', mime: 'text/plain' });
    ctx.renderPreview(null);
  }
  function checkTextFiles(files) {
    if (files.length > 30) err('الحد الأقصى 30 ملفًا في المرة الواحدة.');
    files.forEach(function (file) {
      if (file.size > 5 * 1024 * 1024) {
        err('الملف «' + file.name + '» أكبر من 5MB — الأداة دي للملفات النصية الصغيرة والمتوسطة.');
      }
    });
  }
  function readTextFilesCached(ctx, files) {
    checkTextFiles(files);
    var cached = ctx.imageState._textCache;
    if (cached && cached.files.length === files.length &&
        cached.files.every(function (f, i) { return f === files[i]; })) {
      return cached.promise;
    }
    var promise = Promise.all(files.map(function (file) {
      return file.text().then(function (text) { return { name: file.name, text: text, file: file }; });
    }));
    ctx.imageState._textCache = { files: files.slice(), promise: promise };
    promise.catch(function () {
      if (ctx.imageState._textCache && ctx.imageState._textCache.promise === promise) {
        ctx.imageState._textCache = null;
      }
    });
    return promise;
  }
  function loadManyImages(files) {
    if (!files.length) err('اختر صورة واحدة على الأقل.');
    if (files.length > 30) err('الحد الأقصى 30 صورة في المرة الواحدة.');
    return Promise.all(files.map(function (file) {
      if (file.size > 25 * 1024 * 1024) err('الصورة «' + file.name + '» أكبر من 25MB.');
      if (!/^image\//.test(file.type)) err('الملف «' + file.name + '» مش صورة.');
      return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () { URL.revokeObjectURL(url); resolve({ img: img, file: file }); };
        img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('مش قادر أقرأ الصورة «' + file.name + '».')); };
        img.src = url;
      });
    }));
  }
  function cachedManyImages(ctx, files) {
    var cached = ctx.imageState._manyCache;
    if (cached && cached.files.length === files.length &&
        cached.files.every(function (f, i) { return f === files[i]; })) {
      return cached.promise;
    }
    var promise = loadManyImages(files);
    ctx.imageState._manyCache = { files: files.slice(), promise: promise };
    promise.catch(function () {
      if (ctx.imageState._manyCache && ctx.imageState._manyCache.promise === promise) {
        ctx.imageState._manyCache = null;
      }
    });
    return promise;
  }
  function canvasBlob(canvas, format, quality) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) { resolve(blob); }, format, quality == null ? 0.92 : quality);
    });
  }
  /* ---- files tools (batch 300): pure logic ---- */
  function flBytesToLatin1(bytes) {
    var out = '', CHUNK = 32768;
    for (var i = 0; i < bytes.length; i += CHUNK) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
    }
    return out;
  }
  function flDecodePdfStringBytes(bytes) {
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
      var out = '';
      for (var i = 2; i + 1 < bytes.length; i += 2) {
        out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
      }
      return out;
    }
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) { return flBytesToLatin1(bytes); }
  }
  function flPdfMetaValue(raw, key) {
    var re = new RegExp('/' + key + '\\s*(\\((?:\\\\.|[^\\\\()])*\\)|<([0-9A-Fa-f\\s]+)>)');
    var m = re.exec(raw);
    if (!m) return null;
    if (m[2] != null) {
      var hex = m[2].replace(/\s/g, '');
      if (hex.length % 2) hex += '0';
      var hb = new Uint8Array(hex.length / 2);
      for (var i = 0; i < hb.length; i++) hb[i] = parseInt(hex.substr(i * 2, 2), 16);
      return flDecodePdfStringBytes(hb).trim() || null;
    }
    var body = m[1].slice(1, -1), bytes = [];
    for (var j = 0; j < body.length; j++) {
      var ch = body[j];
      if (ch === '\\' && j + 1 < body.length) {
        var next = body[++j];
        if (next >= '0' && next <= '7') {
          var oct = next;
          while (oct.length < 3 && j + 1 < body.length && body[j + 1] >= '0' && body[j + 1] <= '7') {
            oct += body[++j];
          }
          bytes.push(parseInt(oct, 8) & 0xFF);
        } else if (next === 'n') bytes.push(10);
        else if (next === 'r') bytes.push(13);
        else if (next === 't') bytes.push(9);
        else if (next !== '\n' && next !== '\r') bytes.push(next.charCodeAt(0) & 0xFF);
      } else bytes.push(ch.charCodeAt(0) & 0xFF);
    }
    return flDecodePdfStringBytes(new Uint8Array(bytes)).trim() || null;
  }
  function flPdfDate(raw) {
    if (!raw) return null;
    var m = /^D:(\d{4})(\d{2})?(\d{2})?(\d{2})?(\d{2})?(\d{2})?/.exec(raw);
    if (!m) return raw;
    var out = m[1] + '-' + (m[2] || '01') + '-' + (m[3] || '01');
    if (m[4]) out += ' ' + m[4] + ':' + (m[5] || '00') + ':' + (m[6] || '00');
    return out;
  }
  /* Simplified PDF reader: header, page-object count, info-dict metadata.
     Compressed object streams (PDF 1.5+) can hide pages/metadata — declared. */
  function pdfInfoParse(bytes) {
    if (bytes instanceof ArrayBuffer) bytes = new Uint8Array(bytes);
    if (!(bytes instanceof Uint8Array) || !bytes.length) err('اختر ملف PDF صالح الأول.');
    if (bytes.length > 100 * 1024 * 1024) err('الملف أكبر من 100MB — القارئ المبسط ده للملفات الأصغر.');
    var head = flBytesToLatin1(bytes.subarray(0, Math.min(bytes.length, 1024)));
    var headerAt = head.indexOf('%PDF-');
    if (headerAt < 0) err('الملف ده مش PDF — مفيش توقيع %PDF في أوله.');
    var vm = /%PDF-(\d+\.\d+)/.exec(head.slice(headerAt));
    var raw = flBytesToLatin1(bytes);
    var pageObjects = (raw.match(/\/Type\s*\/Page(?![\w])/g) || []).length;
    var counts = [], cm, countRe = /\/Type\s*\/Pages[\s\S]{0,400}?\/Count\s+(\d+)/g;
    while ((cm = countRe.exec(raw)) !== null) counts.push(Number(cm[1]));
    var declared = counts.length ? Math.max.apply(null, counts) : 0;
    var pages = pageObjects || declared || null;
    return {
      version: vm ? vm[1] : null,
      size: bytes.length,
      pagesApprox: pages,
      pagesMethod: pageObjects ? 'عدّ كائنات الصفحات في بنية الملف' :
        declared ? 'قيمة /Count المعلنة في بنية الملف' : 'مش باين من البنية غير المضغوطة',
      title: flPdfMetaValue(raw, 'Title'),
      author: flPdfMetaValue(raw, 'Author'),
      creator: flPdfMetaValue(raw, 'Creator'),
      producer: flPdfMetaValue(raw, 'Producer'),
      created: flPdfDate(flPdfMetaValue(raw, 'CreationDate')),
      modified: flPdfDate(flPdfMetaValue(raw, 'ModDate')),
      encrypted: /\/Encrypt\b/.test(raw)
    };
  }

  function mergeCsvFilesLogic(parts) {
    if (!Array.isArray(parts) || parts.length < 2) err('اختر ملفين CSV على الأقل للدمج.');
    if (parts.length > 30) err('الحد الأقصى 30 ملفًا في الدمج الواحد.');
    var headers = [], seenHeader = {}, warnings = [], parsed = [];
    parts.forEach(function (part, idx) {
      var name = (part && part.name) || 'ملف ' + (idx + 1);
      var text = String((part && part.text) == null ? '' : part.text).replace(/^\uFEFF/, '');
      if (text.length > 500000) err('الملف «' + name + '» كبير زيادة — الحد الأقصى 500 ألف حرف للملف الواحد.');
      if (!text.trim()) err('الملف «' + name + '» فاضي.');
      var rows = parseCsv(text);
      if (!rows.length) err('الملف «' + name + '» مفيهوش صفوف بيانات.');
      var head = rows[0].map(function (h) { return String(h).trim(); });
      if (head.some(function (h) { return !h; })) {
        err('الملف «' + name + '» فيه اسم عمود فاضي في أول صف — سمّي كل الأعمدة الأول.');
      }
      var local = {};
      head.forEach(function (h) {
        if (local[h]) err('الملف «' + name + '» فيه عمود مكرر باسم «' + h + '».');
        local[h] = 1;
        if (!seenHeader[h]) { seenHeader[h] = 1; headers.push(h); }
      });
      if (idx > 0) {
        var first = parsed[0].head;
        var same = head.length === first.length && head.every(function (h, i) { return h === first[i]; });
        if (!same) {
          warnings.push('الملف «' + name + '» أعمدته مختلفة عن أول ملف (' +
            head.join('، ') + ') — اتدمج بتوحيد الأعمدة، والخانات الناقصة اتسابت فاضية.');
        }
      }
      parsed.push({ name: name, head: head, rows: rows.slice(1) });
    });
    if (headers.length > 500) err('عدد الأعمدة الموحدة كبير زيادة — الحد الأقصى 500 عمود.');
    var outRows = [], totalRows = 0;
    parsed.forEach(function (p) {
      p.rows.forEach(function (row, ri) {
        if (row.length > p.head.length) {
          err('الملف «' + p.name + '» الصف ' + (ri + 2) + ' فيه خانات أكتر من عدد الأعمدة.');
        }
        var byHeader = {};
        p.head.forEach(function (h, i) { byHeader[h] = row[i] == null ? '' : row[i]; });
        outRows.push(headers.map(function (h) { return csvCell(byHeader[h] == null ? '' : byHeader[h]); }).join(','));
        totalRows++;
      });
    });
    if (totalRows > 100000) err('عدد الصفوف المدمجة كبير زيادة — الحد الأقصى 100,000 صف.');
    return {
      csv: '\uFEFF' + [headers.map(csvCell).join(',')].concat(outRows).join('\n') + '\n',
      headers: headers, rowCount: totalRows, fileCount: parts.length, warnings: warnings
    };
  }

  function splitTextFileParts(text, mode, value) {
    var s = String(text == null ? '' : text).replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    if (!s.trim()) err('الملف النصي فاضي — مفيش حاجة تتقسم.');
    if (s.length > 2000000) err('الملف كبير زيادة — الحد الأقصى 2 مليون حرف للتقسيم.');
    var lines = s.split('\n');
    if (lines.length && lines[lines.length - 1] === '') lines.pop();
    var v = num(value == null || value === '' ? (mode === 'size' ? 100 : 500) : value,
      mode === 'size' ? 'حجم الجزء بالكيلوبايت' : 'عدد الأسطر في الجزء');
    var groups = [];
    if (mode === 'lines') {
      var per = Math.round(v);
      if (per < 1 || per > 100000) err('عدد الأسطر في الجزء لازم يكون بين 1 و100,000.');
      for (var i = 0; i < lines.length; i += per) groups.push(lines.slice(i, i + per));
    } else if (mode === 'size') {
      if (v < 1 || v > 10240) err('حجم الجزء لازم يكون بين 1 و10,240 كيلوبايت.');
      var limitBytes = Math.round(v * 1024);
      var encoder = new TextEncoder();
      var current = [], currentBytes = 0;
      lines.forEach(function (line) {
        var lineBytes = encoder.encode(line).length + 1;
        if (current.length && currentBytes + lineBytes > limitBytes) {
          groups.push(current); current = []; currentBytes = 0;
        }
        current.push(line); currentBytes += lineBytes;
      });
      if (current.length) groups.push(current);
    } else err('اختر طريقة التقسيم: بعدد الأسطر أو بالحجم.');
    if (groups.length > 200) {
      err('التقسيم ده هيطلع ' + fmt(groups.length, 0) + ' جزء — الحد الأقصى 200 جزء. كبّر حجم الجزء.');
    }
    var pad = String(groups.length).length;
    var encoder2 = new TextEncoder();
    var parts = groups.map(function (group, i) {
      var body = group.join('\n') + '\n';
      return { name: 'part-' + String(i + 1).padStart(Math.max(2, pad), '0') + '.txt',
        text: body, lines: group.length, bytes: encoder2.encode(body).length };
    });
    return { parts: parts, partCount: parts.length, totalLines: lines.length };
  }

  function jsonNestedToCsv(text) {
    var s = capText(text, 'نص JSON', 500000);
    var data = jsonParseFriendly(s);
    var records;
    if (Array.isArray(data)) records = data;
    else if (data !== null && typeof data === 'object') records = [data];
    else err('JSON لازم يكون مصفوفة سجلات أو كائن واحد — القيم المفردة ملهاش أعمدة.');
    if (!records.length) err('المصفوفة فاضية — مفيش سجلات تتحول لجدول.');
    if (records.length > 10000) err('عدد السجلات كبير زيادة — الحد الأقصى 10,000 سجل.');
    var headers = [], seen = {};
    function flatten(value, prefix, out) {
      if (value === null || value === undefined) { out[prefix] = ''; return; }
      if (Array.isArray(value)) {
        if (!value.length) { out[prefix] = ''; return; }
        var allPrimitive = value.every(function (x) { return x === null || typeof x !== 'object'; });
        if (allPrimitive) {
          out[prefix] = value.map(function (x) { return x == null ? '' : String(x); }).join('؛ ');
          return;
        }
        value.forEach(function (item, i) { flatten(item, prefix + '.' + i, out); });
        return;
      }
      if (typeof value === 'object') {
        var keys = Object.keys(value);
        if (!keys.length) { out[prefix] = ''; return; }
        keys.forEach(function (k) { flatten(value[k], prefix ? prefix + '.' + k : k, out); });
        return;
      }
      out[prefix] = String(value);
    }
    var flatRows = records.map(function (record) {
      var out = {};
      if (record !== null && typeof record === 'object' && !Array.isArray(record)) {
        Object.keys(record).forEach(function (k) { flatten(record[k], k, out); });
      } else flatten(record, 'value', out);
      Object.keys(out).forEach(function (k) {
        if (!seen[k]) { seen[k] = 1; headers.push(k); }
      });
      return out;
    });
    if (headers.length > 500) err('عدد الأعمدة بعد التسطيح كبير زيادة — الحد الأقصى 500 عمود.');
    var lines = [headers.map(csvCell).join(',')];
    flatRows.forEach(function (row) {
      lines.push(headers.map(function (h) { return csvCell(row[h] == null ? '' : row[h]); }).join(','));
    });
    return { csv: '\uFEFF' + lines.join('\n') + '\n', rows: records.length,
      columns: headers.length, headers: headers };
  }

  function duplicateLinesInText(text, opts) {
    opts = opts || {};
    var s = String(text == null ? '' : text);
    if (s.length > 2000000) err('الملف كبير زيادة — الحد الأقصى 2 مليون حرف.');
    if (!s.trim()) err('الملف فاضي — مفيش أسطر أفحصها.');
    var lines = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    var counts = {}, order = {}, display = {}, total = 0;
    lines.forEach(function (line, i) {
      var value = opts.trim === false ? line : line.trim();
      if (!opts.includeEmpty && !value) return;
      total++;
      var key = opts.ignoreCase ? value.toLowerCase() : value;
      if (!Object.prototype.hasOwnProperty.call(counts, key)) {
        counts[key] = 0; order[key] = i; display[key] = value;
      }
      counts[key]++;
    });
    var duplicates = Object.keys(counts).filter(function (k) { return counts[k] > 1; })
      .map(function (k) { return { line: display[k], count: counts[k], firstIndex: order[k] }; })
      .sort(function (a, b) { return b.count - a.count || a.firstIndex - b.firstIndex; });
    var extraCopies = duplicates.reduce(function (a, d) { return a + d.count - 1; }, 0);
    return { totalLines: total, unique: Object.keys(counts).length,
      duplicates: duplicates, extraCopies: extraCopies };
  }

  function sha256HexOfBytes(bytes) {
    if (bytes instanceof ArrayBuffer) bytes = new Uint8Array(bytes);
    if (!(bytes instanceof Uint8Array)) err('بيانات الملف غير صالحة لحساب البصمة.');
    if (bytes.length > 100 * 1024 * 1024) err('الملف أكبر من 100MB — حد الأداة دي.');
    if (!globalThis.crypto || !globalThis.crypto.subtle) {
      err('المتصفح ده مش بيدعم حساب SHA-256 محليًا (Web Crypto).');
    }
    return globalThis.crypto.subtle.digest('SHA-256', bytes).then(function (digest) {
      return Array.from(new Uint8Array(digest)).map(function (b) {
        return b.toString(16).padStart(2, '0');
      }).join('');
    });
  }
  function compareExpectedHash(expected, actual) {
    var exp = String(expected == null ? '' : expected).replace(/\s/g, '').toLowerCase();
    if (!exp) return { provided: false, match: null, expected: '' };
    if (!/^[0-9a-f]{64}$/.test(exp)) {
      err('البصمة المتوقعة لازم تكون 64 حرفًا ست عشري (0-9 وa-f) — دي بصمة SHA-256.');
    }
    return { provided: true, match: exp === String(actual).toLowerCase(), expected: exp };
  }

  function flSrtTime(ms) {
    var total = Math.max(0, Math.round(ms));
    var h = Math.floor(total / 3600000);
    var m = Math.floor(total % 3600000 / 60000);
    var sec = Math.floor(total % 60000 / 1000);
    var milli = total % 1000;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' +
      String(sec).padStart(2, '0') + ',' + String(milli).padStart(3, '0');
  }
  function srtShift(text, seconds) {
    var s = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    if (s.length > 2000000) err('ملف الترجمة كبير زيادة — الحد الأقصى 2 مليون حرف.');
    if (!s.trim()) err('ملف الترجمة فاضي.');
    var shift = num(seconds == null || seconds === '' ? 0 : seconds, 'الإزاحة بالثواني');
    if (shift < -86400 || shift > 86400) err('الإزاحة لازم تكون بين -86400 و86400 ثانية (يوم كامل).');
    var shiftMs = Math.round(shift * 1000);
    var cues = 0, clamped = 0;
    var re = /(\d{1,3}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,3}):(\d{2}):(\d{2})[,.](\d{1,3})/g;
    var out = s.replace(re, function (match, h1, m1, s1, ms1, h2, m2, s2, ms2) {
      function toMs(h, m, sec, ms) {
        return ((Number(h) * 60 + Number(m)) * 60 + Number(sec)) * 1000 +
          Number(String(ms).padEnd(3, '0'));
      }
      var start = toMs(h1, m1, s1, ms1) + shiftMs;
      var end = toMs(h2, m2, s2, ms2) + shiftMs;
      if (start < 0 || end < 0) clamped++;
      cues++;
      return flSrtTime(start) + ' --> ' + flSrtTime(Math.max(end, start, 0));
    });
    if (!cues) err('مش لاقي أي توقيتات SRT صالحة (HH:MM:SS,mmm --> HH:MM:SS,mmm) في الملف.');
    return { text: out, cues: cues, clamped: clamped, shiftSeconds: shift };
  }

  function flVcfUnescape(s) {
    return String(s).replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';')
      .replace(/\\\\/g, '\\').trim();
  }
  function flVcfDecodeValue(value, params) {
    var v = value;
    if (/ENCODING=QUOTED-PRINTABLE/i.test(params)) {
      var bytes = [];
      var clean = v.replace(/=\r?\n/g, '');
      for (var i = 0; i < clean.length; i++) {
        if (clean[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(clean.substr(i + 1, 2))) {
          bytes.push(parseInt(clean.substr(i + 1, 2), 16)); i += 2;
        } else bytes.push(clean.charCodeAt(i) & 0xFF);
      }
      try { v = new TextDecoder('utf-8').decode(new Uint8Array(bytes)); }
      catch (e) { v = flBytesToLatin1(new Uint8Array(bytes)); }
    }
    return flVcfUnescape(v);
  }
  function vcfParse(text) {
    var s = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    if (s.length > 2000000) err('ملف جهات الاتصال كبير زيادة — الحد الأقصى 2 مليون حرف.');
    if (!/BEGIN:VCARD/i.test(s)) err('الملف ده مش vCard — مفيش BEGIN:VCARD فيه.');
    var unfolded = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '');
    var blocks = unfolded.split(/BEGIN:VCARD/i).slice(1);
    if (blocks.length > 5000) err('عدد جهات الاتصال كبير زيادة — الحد الأقصى 5,000 جهة.');
    var contacts = [];
    blocks.forEach(function (block) {
      var body = block.split(/END:VCARD/i)[0];
      var contact = { name: '', phones: [], emails: [], org: '' };
      var structuredName = '';
      body.split('\n').forEach(function (line) {
        var colon = line.indexOf(':');
        if (colon < 0) return;
        var left = line.slice(0, colon), value = line.slice(colon + 1);
        var semi = left.indexOf(';');
        var prop = (semi < 0 ? left : left.slice(0, semi)).toUpperCase()
          .replace(/^[^.]+\./, '');
        var params = semi < 0 ? '' : left.slice(semi + 1);
        if (prop === 'FN') contact.name = flVcfDecodeValue(value, params);
        else if (prop === 'N') {
          var parts = value.split(';').map(function (p) { return flVcfDecodeValue(p, params); });
          structuredName = [parts[1], parts[0]].filter(Boolean).join(' ');
        } else if (prop === 'TEL') {
          var tel = flVcfDecodeValue(value, params).replace(/^tel:/i, '');
          if (tel) contact.phones.push(tel);
        } else if (prop === 'EMAIL') {
          var email = flVcfDecodeValue(value, params);
          if (email) contact.emails.push(email);
        } else if (prop === 'ORG') {
          contact.org = value.split(';').map(function (p) {
            return flVcfDecodeValue(p, params);
          }).filter(Boolean).join(' — ');
        }
      });
      if (!contact.name) contact.name = structuredName;
      if (contact.name || contact.phones.length || contact.emails.length) contacts.push(contact);
    });
    if (!contacts.length) err('ملف الـ vCard مفيهوش جهات اتصال فيها اسم أو هاتف أو إيميل.');
    var lines = [['الاسم', 'الهواتف', 'الإيميلات', 'الجهة'].map(csvCell).join(',')];
    contacts.forEach(function (c) {
      lines.push([c.name, c.phones.join('؛ '), c.emails.join('؛ '), c.org].map(csvCell).join(','));
    });
    return { contacts: contacts, count: contacts.length,
      csv: '\uFEFF' + lines.join('\n') + '\n' };
  }
    /* ---- files tools (batch 400): pure logic ---- */

  /* 1. SRT/VTT subtitles -> plain text. */
  function srtToPlainText(text, opts) {
    opts = opts || {};
    var s = capText(text, 'ملف الترجمة', 500000);
    var blocks = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split(/\n\s*\n/);
    var timeRe = /(\d{1,2}:\d{2}:\d{2})[,.]\d{1,3}\s*-->\s*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}/;
    var out = [], cues = 0, skipped = 0, lastText = null;
    blocks.forEach(function (block) {
      var lines = block.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return;
      if (/^WEBVTT/i.test(lines[0]) || /^NOTE\b/i.test(lines[0])) { skipped++; return; }
      var timeIdx = -1, start = '';
      for (var i = 0; i < lines.length; i++) {
        var m = timeRe.exec(lines[i]);
        if (m) { timeIdx = i; start = m[1]; break; }
      }
      if (timeIdx < 0) { skipped++; return; }
      var cueText = lines.slice(timeIdx + 1).join(' ')
        .replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '')
        .replace(/\s+/g, ' ').trim();
      if (!cueText) { skipped++; return; }
      cues++;
      if (opts.mergeDuplicates && cueText === lastText) return;
      lastText = cueText;
      out.push(opts.keepTimestamps ? '[' + start + '] ' + cueText : cueText);
    });
    if (!cues) err('الملف ده مش SRT/VTT صالح — مفيش أسطر توقيت بصيغة 00:00:01,000 --> 00:00:03,000.');
    return { text: out.join('\n') + '\n', cues: cues, kept: out.length, skipped: skipped };
  }

  /* Raw CSV parser that preserves empty rows (core parseCsv drops them),
     so the auditor can report them. Throws on an unclosed quote. */
  function flParseCsvRaw(text) {
    var rows = [], row = [], cell = '', inQ = false, i, ch;
    var s = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (i = 0; i < s.length; i++) {
      ch = s[i];
      if (inQ) {
        if (ch === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; } else inQ = false;
        } else cell += ch;
      } else if (ch === '"' && cell === '') inQ = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (inQ) err('CSV غير صالح — فيه علامة تنصيص مفتوحة ومش مقفولة.');
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  /* 2. CSV auditor: inconsistent columns, empty cells, duplicate keys. */
  function csvAudit(text) {
    var s = capText(text, 'بيانات CSV', 500000);
    var rows = flParseCsvRaw(s.replace(/^\uFEFF/, ''));
    var headerIdx = -1;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].some(function (c) { return String(c).trim(); })) { headerIdx = i; break; }
    }
    if (headerIdx < 0) err('ملف CSV فاضي — مفيش صف عناوين ولا بيانات.');
    var headers = rows[headerIdx].map(function (h) { return String(h).trim(); });
    var cols = headers.length;
    var issues = [];
    function add(type, message) { issues.push({ type: type, message: message }); }
    var seenHeaders = {};
    headers.forEach(function (h, idx) {
      if (!h) add('empty-header', 'عمود ' + (idx + 1) + ': عنوانه فاضي.');
      else if (seenHeaders[h.toLowerCase()]) add('duplicate-header', 'العنوان «' + h + '» مكرر (عمود ' + (idx + 1) + ').');
      else seenHeaders[h.toLowerCase()] = 1;
    });
    var emptyCellsPerCol = headers.map(function () { return 0; });
    var emptyCells = 0, emptyRows = 0, paddedCells = 0, dataRows = 0;
    var keyCounts = {}, duplicateKeys = [];
    for (var r = headerIdx + 1; r < rows.length; r++) {
      var row = rows[r], lineNo = r + 1;
      if (!row.some(function (c) { return String(c).trim(); })) { emptyRows++; continue; }
      dataRows++;
      if (row.length !== cols) {
        add('column-count', 'سطر ' + lineNo + ': فيه ' + row.length + ' خانة بدل ' + cols + ' (عدد الأعمدة).');
      }
      row.forEach(function (cell, c) {
        var v = String(cell);
        if (!v.trim()) {
          emptyCells++;
          if (c < cols) emptyCellsPerCol[c]++;
        } else if (v !== v.trim()) paddedCells++;
      });
      var key = String(row[0] == null ? '' : row[0]).trim();
      if (key) {
        keyCounts[key] = (keyCounts[key] || 0) + 1;
        if (keyCounts[key] === 2) duplicateKeys.push(key);
      }
    }
    if (!dataRows) add('no-data', 'مفيش صفوف بيانات بعد صف العناوين.');
    if (emptyRows) add('empty-rows', emptyRows + ' سطر فاضي بين البيانات.');
    if (emptyCells) {
      var perCol = headers.map(function (h, idx) {
        return emptyCellsPerCol[idx] ? '«' + (h || 'عمود ' + (idx + 1)) + '»: ' + emptyCellsPerCol[idx] : null;
      }).filter(Boolean).join('، ');
      add('empty-cells', emptyCells + ' خانة فاضية (' + perCol + ').');
    }
    if (paddedCells) add('padded-cells', paddedCells + ' خانة فيها مسافات زيادة في أولها أو آخرها.');
    duplicateKeys.slice(0, 20).forEach(function (key) {
      add('duplicate-key', 'المفتاح «' + key + '» (أول عمود) مكرر ' + keyCounts[key] + ' مرات.');
    });
    return { headers: headers, columns: cols, dataRows: dataRows, emptyRows: emptyRows,
      emptyCells: emptyCells, emptyCellsPerCol: emptyCellsPerCol, paddedCells: paddedCells,
      duplicateKeys: duplicateKeys, issues: issues, clean: issues.length === 0 };
  }

  /* 3. JSON -> XML (arrays repeat the element; invalid keys are renamed). */
  function flXmlEscape(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  function jsonToXml(text, rootName) {
    var s = capText(text, 'نص JSON', 500000);
    var root = String(rootName == null || rootName === '' ? 'root' : rootName).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(root)) {
      err('اسم العنصر الجذري لازم يبدأ بحرف إنجليزي أو _ ويتكون من حروف وأرقام و_ و- و. بس.');
    }
    var value = jsonParseFriendly(s);
    var renamed = 0, nodes = 0;
    function tagName(key) {
      var t = String(key).replace(/[^A-Za-z0-9_.-]/g, '_');
      if (!/^[A-Za-z_]/.test(t)) t = '_' + t;
      if (t !== String(key)) renamed++;
      return t;
    }
    function render(tag, v, depth) {
      if (depth > 100) err('JSON متداخل بعمق زيادة (أكتر من 100 مستوى).');
      if (++nodes > 50000) err('JSON كبير زيادة للتحويل ده (أكتر من 50 ألف عنصر).');
      var pad = '';
      for (var i = 0; i < depth; i++) pad += '  ';
      if (v === null || v === undefined) return pad + '<' + tag + '/>';
      if (Array.isArray(v)) {
        if (!v.length) return pad + '<' + tag + '/>';
        return v.map(function (item) { return render(tag, item, depth); }).join('\n');
      }
      if (typeof v === 'object') {
        var keys = Object.keys(v);
        if (!keys.length) return pad + '<' + tag + '/>';
        var inner = keys.map(function (k) { return render(tagName(k), v[k], depth + 1); }).join('\n');
        return pad + '<' + tag + '>\n' + inner + '\n' + pad + '</' + tag + '>';
      }
      return pad + '<' + tag + '>' + flXmlEscape(v) + '</' + tag + '>';
    }
    var body;
    if (Array.isArray(value)) {
      body = value.length
        ? '<' + root + '>\n' + value.map(function (item) { return render('item', item, 1); }).join('\n') + '\n</' + root + '>'
        : '<' + root + '/>';
    } else {
      body = render(root, value, 0);
    }
    return { xml: '<?xml version="1.0" encoding="UTF-8"?>\n' + body + '\n',
      root: root, renamedKeys: renamed };
  }

  /* 4. HTML file -> plain text (simplified stripper, not a browser). */
  function flDecodeEntities(s) {
    var named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
      hellip: '…', mdash: '—', ndash: '–', laquo: '«', raquo: '»', copy: '©', reg: '®' };
    return String(s).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, function (m, body) {
      if (body[0] === '#') {
        var code = (body[1] === 'x' || body[1] === 'X')
          ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
        return isFinite(code) && code >= 0 && code <= 0x10FFFF ? String.fromCodePoint(code) : m;
      }
      return named[body] != null ? named[body] : m;
    });
  }
  function htmlToPlainText(text) {
    var s = capText(text, 'محتوى HTML', 1000000);
    var titleMatch = /<title[^>]*>([\s\S]*?)<\/title\s*>/i.exec(s);
    var title = titleMatch ? flDecodeEntities(titleMatch[1].replace(/<[^>]+>/g, '')).trim() : '';
    var links = (s.match(/<a\s[^>]*href\s*=/gi) || []).length;
    var out = s
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<(script|style|noscript|svg|head|iframe|object)[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '\n- ')
      .replace(/<\/(p|div|section|article|header|footer|main|h[1-6]|ul|ol|table|blockquote|pre)\s*>/gi, '\n\n')
      .replace(/<\/tr\s*>/gi, '\n')
      .replace(/<\/(td|th)\s*>/gi, ' | ')
      .replace(/<[^>]+>/g, '');
    out = flDecodeEntities(out);
    out = out.split('\n').map(function (l) {
      return l.replace(/[ \t]+/g, ' ').replace(/\s*\|\s*$/, '').trim();
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (!out) err('مفيش نص قابل للاستخراج في الملف ده — ممكن يكون المحتوى بيتبني بـ JavaScript أو الملف مش HTML.');
    var words = (out.match(/[\p{L}\p{N}]+/gu) || []).length;
    return { text: out + '\n', title: title, chars: out.length, words: words, links: links };
  }

  /* 5. Shrink a text file by removing whitespace (NOT zip compression). */
  function shrinkTextFile(text, mode) {
    var s = capText(text, 'محتوى الملف', 2000000);
    var m = mode == null ? 'safe' : String(mode);
    if (m !== 'safe' && m !== 'aggressive') err('اختر طريقة التقليص: آمنة أو قوية.');
    var encoder = new TextEncoder();
    var beforeBytes = encoder.encode(s).length;
    var beforeLines = s.split('\n').length;
    var out = s.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    out = out.split('\n').map(function (l) { return l.replace(/[ \t]+$/, ''); }).join('\n');
    if (m === 'safe') {
      out = out.replace(/\n{3,}/g, '\n\n');
    } else {
      out = out.split('\n').map(function (l) { return l.trim().replace(/[ \t]{2,}/g, ' '); })
        .filter(function (l) { return l; }).join('\n');
    }
    out = out.replace(/\n*$/, '\n');
    if (!out.trim()) err('الملف بقى فاضي بعد التقليص — راجع محتواه الأصلي.');
    var afterBytes = encoder.encode(out).length;
    var saved = beforeBytes - afterBytes;
    return { text: out, mode: m, beforeBytes: beforeBytes, afterBytes: afterBytes,
      savedBytes: saved, savedPct: beforeBytes ? Math.round((saved / beforeBytes) * 1000) / 10 : 0,
      beforeLines: beforeLines, afterLines: out.split('\n').length };
  }

  /* 6. Split CSV into parts, header repeated in every part. */
  function splitCsvParts(text, rowsPerPart) {
    var s = capText(text, 'بيانات CSV', 500000);
    var per = Math.round(num(rowsPerPart == null || rowsPerPart === '' ? 1000 : rowsPerPart, 'عدد الصفوف في الجزء'));
    if (per < 1 || per > 100000) err('عدد الصفوف في الجزء لازم يكون بين 1 و100,000.');
    var rows = parseCsv(s.replace(/^\uFEFF/, ''));
    if (rows.length < 2) err('CSV محتاج صف عناوين وصف بيانات واحد على الأقل عشان يتقسم.');
    var headers = rows[0], data = rows.slice(1);
    var parts = [];
    for (var i = 0; i < data.length; i += per) {
      var chunk = data.slice(i, i + per);
      var csv = '\uFEFF' + [headers].concat(chunk).map(function (row) {
        return row.map(csvCell).join(',');
      }).join('\n') + '\n';
      var n = parts.length + 1;
      parts.push({ name: 'part-' + String(n).padStart(2, '0') + '.csv', rows: chunk.length, csv: csv });
    }
    return { parts: parts, partCount: parts.length, totalRows: data.length, headers: headers };
  }
  /* ---- files tools (batch 500): pure logic ---- */
  function fl5CsvRows(text, what) {
    var s = capText(text, what || 'بيانات CSV', 2000000);
    var rows = parseCsv(s.replace(/^\uFEFF/, ''));
    if (rows.length < 2) err('CSV محتاج صف عناوين وصف بيانات واحد على الأقل.');
    if (rows.length > 100001) err('الملف كبير جدًا — الحد الأقصى 100,000 صف بيانات في المرة الواحدة.');
    return rows;
  }
  function fl5ResolveColumn(headers, spec, what) {
    var key = String(spec == null ? '' : spec).trim();
    if (!key) err('اكتب ' + (what || 'اسم العمود أو رقمه') + ' — الأعمدة المتاحة: ' + headers.join('، ') + '.');
    if (/^\d+$/.test(key)) {
      var idx = Number(key) - 1;
      if (idx < 0 || idx >= headers.length) {
        err('رقم العمود ' + key + ' بره النطاق — الملف فيه ' + headers.length + ' عمود (من 1 لـ' + headers.length + ').');
      }
      return idx;
    }
    var found = -1;
    headers.forEach(function (h, i) {
      if (found < 0 && String(h).trim().toLowerCase() === key.toLowerCase()) found = i;
    });
    if (found < 0) err('مفيش عمود اسمه «' + key + '» — الأعمدة المتاحة: ' + headers.join('، ') + ' (أو اكتب رقم العمود).');
    return found;
  }
  function fl5ToCsv(rows) {
    return '\uFEFF' + rows.map(function (row) { return row.map(csvCell).join(','); }).join('\n') + '\n';
  }

  /* 1. Extract selected CSV columns (by name or 1-based index). */
  function csvColumnExtract(text, opts) {
    opts = opts || {};
    var rows = fl5CsvRows(text);
    var headers = rows[0];
    var specs = String(opts.columns == null ? '' : opts.columns)
      .split(/[,،;؛]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!specs.length) err('اكتب الأعمدة المطلوبة بأسمائها أو أرقامها مفصولة بفواصل — المتاح: ' + headers.join('، ') + '.');
    if (specs.length > 50) err('الحد الأقصى 50 عمود في الاستخراج الواحد.');
    var indexes = specs.map(function (spec) { return fl5ResolveColumn(headers, spec, 'الأعمدة المطلوبة'); });
    var out = rows.map(function (row) {
      return indexes.map(function (i) { return row[i] == null ? '' : row[i]; });
    });
    return { csv: fl5ToCsv(out), columns: indexes.map(function (i) { return headers[i]; }),
      rows: rows.length - 1, totalColumns: headers.length };
  }

  /* 2. Filter CSV rows by one column condition. */
  function csvRowFilter(text, opts) {
    opts = opts || {};
    var rows = fl5CsvRows(text);
    var headers = rows[0];
    var idx = fl5ResolveColumn(headers, opts.column, 'عمود الفلترة');
    var op = opts.operator == null ? 'contains' : String(opts.operator);
    var ops = ['contains', 'equals', 'not-equals', 'starts-with', 'greater', 'less', 'empty', 'not-empty'];
    if (ops.indexOf(op) < 0) err('اختر شرط الفلترة من القائمة.');
    var value = String(opts.value == null ? '' : opts.value);
    if (value.length > 500) err('قيمة الفلترة طويلة جدًا — الحد الأقصى 500 حرف.');
    var needsValue = op !== 'empty' && op !== 'not-empty';
    if (needsValue && !value.trim()) err('اكتب قيمة الفلترة اللي هتقارن بيها.');
    var numericValue = null;
    if (op === 'greater' || op === 'less') numericValue = num(value, 'قيمة الفلترة الرقمية');
    var needle = value.trim().toLowerCase();
    var matched = rows.slice(1).filter(function (row) {
      var cell = String(row[idx] == null ? '' : row[idx]);
      var lower = cell.trim().toLowerCase();
      switch (op) {
        case 'contains': return lower.indexOf(needle) >= 0;
        case 'equals': return lower === needle;
        case 'not-equals': return lower !== needle;
        case 'starts-with': return lower.indexOf(needle) === 0;
        case 'empty': return !cell.trim();
        case 'not-empty': return !!cell.trim();
        case 'greater': case 'less': {
          var n = Number(cell.replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
            .replace(/,/g, ''));
          if (!isFinite(n) || !cell.trim()) return false;
          return op === 'greater' ? n > numericValue : n < numericValue;
        }
      }
      return false;
    });
    return { csv: fl5ToCsv([headers].concat(matched)), column: headers[idx], operator: op,
      matched: matched.length, total: rows.length - 1 };
  }

  /* 3. JSON keys & paths extractor. */
  function jsonKeysPaths(text, opts) {
    opts = opts || {};
    var s = capText(text, 'نص JSON', 2000000);
    var data = jsonParseFriendly(s);
    var maxDepth = Math.round(num(opts.maxDepth == null || opts.maxDepth === '' ? 10 : opts.maxDepth, 'أقصى عمق'));
    if (maxDepth < 1 || maxDepth > 30) err('أقصى عمق لازم يكون بين 1 و30.');
    if (data === null || typeof data !== 'object') {
      err('JSON ده قيمة واحدة مش كائن أو قائمة — مفيش مفاتيح أو مسارات تطلع منه.');
    }
    var lines = [], truncated = false, leafCount = 0;
    function typeOf(v) {
      if (v === null) return 'null';
      if (Array.isArray(v)) return 'قائمة[' + v.length + ']';
      return { object: 'كائن', string: 'نص', number: 'رقم', boolean: 'منطقي' }[typeof v] || typeof v;
    }
    function keyPath(parent, key) {
      return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? parent + '.' + key
        : parent + '[' + JSON.stringify(key) + ']';
    }
    function walk(value, path, depth) {
      if (lines.length >= 5000) { truncated = true; return; }
      lines.push(path + ' — ' + typeOf(value));
      if (value === null || typeof value !== 'object') { leafCount++; return; }
      if (depth >= maxDepth) { if (Object.keys(value).length) truncated = true; return; }
      if (Array.isArray(value)) {
        value.forEach(function (item, i) { walk(item, path + '[' + i + ']', depth + 1); });
      } else {
        Object.keys(value).forEach(function (k) { walk(value[k], keyPath(path, k), depth + 1); });
      }
    }
    walk(data, '$', 0);
    return { text: lines.join('\n'), paths: lines.length, leaves: leafCount,
      truncated: truncated, maxDepth: maxDepth };
  }

  /* 4. SRT <-> VTT subtitle converter. */
  function fl5ParseCues(text) {
    var s = capText(text, 'ملف الترجمة', 2000000).replace(/^\uFEFF/, '');
    var isVtt = /^\s*WEBVTT/.test(s);
    var blocks = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split(/\n{2,}/);
    var cues = [], skipped = 0;
    blocks.forEach(function (block) {
      var lines = block.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return;
      if (/^WEBVTT/.test(lines[0])) lines = lines.slice(1);
      if (!lines.length || /^(NOTE|STYLE|REGION)\b/.test(lines[0])) { skipped++; return; }
      var timeIdx = -1, m = null;
      for (var i = 0; i < lines.length; i++) {
        m = /^(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}|\d{1,2}:\d{2}[.,]\d{1,3})\s+-->\s+(\d{1,2}:\d{2}:\d{2}[.,]\d{1,3}|\d{1,2}:\d{2}[.,]\d{1,3})/.exec(lines[i]);
        if (m) { timeIdx = i; break; }
      }
      if (!m) { skipped++; return; }
      var body = lines.slice(timeIdx + 1).join('\n');
      if (!body) { skipped++; return; }
      cues.push({ start: fl5NormTimestamp(m[1]), end: fl5NormTimestamp(m[2]), text: body });
    });
    return { cues: cues, skipped: skipped, isVtt: isVtt };
  }
  function fl5NormTimestamp(ts) {
    var parts = ts.replace(',', '.').split(':');
    var h = 0, min, secMs;
    if (parts.length === 3) { h = Number(parts[0]); min = Number(parts[1]); secMs = parts[2]; }
    else { min = Number(parts[0]); secMs = parts[1]; }
    var secParts = secMs.split('.');
    var sec = Number(secParts[0]);
    var ms = Number((secParts[1] || '0').padEnd(3, '0').slice(0, 3));
    if (!(h >= 0) || min > 59 || sec > 59) err('توقيت ترجمة غير صالح: «' + ts + '».');
    return h * 3600000 + min * 60000 + sec * 1000 + ms;
  }
  function fl5FormatTimestamp(ms, sep) {
    function p(n, len) { return String(n).padStart(len || 2, '0'); }
    var h = Math.floor(ms / 3600000), min = Math.floor(ms % 3600000 / 60000);
    var sec = Math.floor(ms % 60000 / 1000), milli = ms % 1000;
    return p(h) + ':' + p(min) + ':' + p(sec) + sep + p(milli, 3);
  }
  function srtVttConvert(text, opts) {
    opts = opts || {};
    var direction = opts.direction == null ? 'auto' : String(opts.direction);
    if (['auto', 'to-vtt', 'to-srt'].indexOf(direction) < 0) err('اختر اتجاه التحويل من القائمة.');
    var parsed = fl5ParseCues(text);
    if (!parsed.cues.length) err('مفيش أسطر ترجمة صالحة في الملف — تأكد إنه SRT أو VTT بتوقيتات (00:00:01,000 --> …).');
    if (parsed.cues.length > 20000) err('الملف فيه أسطر ترجمة كتير جدًا — الحد الأقصى 20,000 سطر.');
    var toVtt = direction === 'to-vtt' || (direction === 'auto' && !parsed.isVtt);
    var badOrder = parsed.cues.filter(function (c) { return c.end <= c.start; }).length;
    var out;
    if (toVtt) {
      out = 'WEBVTT\n\n' + parsed.cues.map(function (c) {
        return fl5FormatTimestamp(c.start, '.') + ' --> ' + fl5FormatTimestamp(c.end, '.') + '\n' + c.text;
      }).join('\n\n') + '\n';
    } else {
      out = parsed.cues.map(function (c, i) {
        return (i + 1) + '\n' + fl5FormatTimestamp(c.start, ',') + ' --> ' +
          fl5FormatTimestamp(c.end, ',') + '\n' + c.text.replace(/<[^>]+>/g, '');
      }).join('\n\n') + '\n';
    }
    return { text: out, cues: parsed.cues.length, skipped: parsed.skipped,
      from: parsed.isVtt ? 'VTT' : 'SRT', to: toVtt ? 'VTT' : 'SRT', badOrder: badOrder };
  }

  /* 5. INI <-> JSON converter (one section level). */
  function iniJsonConvert(text, opts) {
    opts = opts || {};
    var direction = opts.direction == null ? 'ini-to-json' : String(opts.direction);
    if (direction !== 'ini-to-json' && direction !== 'json-to-ini') err('اختر اتجاه التحويل من القائمة.');
    var s = capText(text, direction === 'ini-to-json' ? 'محتوى INI' : 'نص JSON', 1000000);
    if (direction === 'json-to-ini') {
      var data = jsonParseFriendly(s);
      if (data === null || typeof data !== 'object' || Array.isArray(data)) {
        err('JSON لازم يكون كائنًا {…} عشان يتحول لـ INI — القوائم والقيم المفردة ملهاش أقسام.');
      }
      var rootLines = [], sections = [], flattened = 0;
      function iniValue(v) {
        if (v === null) return '';
        if (typeof v === 'object') { flattened++; return JSON.stringify(v); }
        return String(v);
      }
      Object.keys(data).forEach(function (key) {
        var v = data[key];
        if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
          var lines = ['[' + key + ']'];
          Object.keys(v).forEach(function (k) { lines.push(k + '=' + iniValue(v[k])); });
          sections.push(lines.join('\n'));
        } else rootLines.push(key + '=' + iniValue(v));
      });
      var ini = rootLines.concat(sections).join('\n\n').trim();
      if (!ini) err('الكائن فاضي — مفيش حاجة تتحول.');
      return { text: ini + '\n', direction: direction, sections: sections.length,
        keys: rootLines.length + sections.reduce(function (a, sec) { return a + sec.split('\n').length - 1; }, 0),
        flattened: flattened };
    }
    var result = {}, current = result, sectionCount = 0, keyCount = 0, duplicates = 0, ignored = 0;
    var rawLines = s.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
    if (rawLines.length > 20000) err('الملف كبير جدًا — الحد الأقصى 20,000 سطر INI.');
    rawLines.forEach(function (raw, i) {
      var line = raw.trim();
      if (!line || line[0] === ';' || line[0] === '#') return;
      var sec = /^\[(.+)\]$/.exec(line);
      if (sec) {
        var name = sec[1].trim();
        if (!name) err('اسم قسم فاضي في السطر ' + (i + 1) + '.');
        if (!result[name] || typeof result[name] !== 'object') result[name] = {};
        current = result[name]; sectionCount++;
        return;
      }
      var eq = line.indexOf('=');
      var colon = line.indexOf(':');
      var cut = eq >= 0 ? eq : colon;
      if (cut <= 0) { ignored++; return; }
      var key = line.slice(0, cut).trim();
      var value = line.slice(cut + 1).trim().replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
      if (Object.prototype.hasOwnProperty.call(current, key)) duplicates++;
      current[key] = value; keyCount++;
    });
    if (!keyCount) err('مفيش مفاتيح صالحة في INI — الصيغة المتوقعة: [قسم] ثم مفتاح=قيمة في كل سطر.');
    return { text: JSON.stringify(result, null, 2), direction: direction,
      sections: sectionCount, keys: keyCount, duplicates: duplicates, ignored: ignored };
  }

  /* 6. Log file analyzer (levels, time range, repeated messages). */
  function logFileAnalyze(text) {
    var s = capText(text, 'محتوى ملف السجل', 2000000);
    var lines = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
      .filter(function (l) { return l.trim(); });
    if (!lines.length) err('ملف السجل فاضي.');
    if (lines.length > 50000) err('السجل كبير جدًا — الحد الأقصى 50,000 سطر في التحليل الواحد.');
    var levels = { error: 0, warn: 0, info: 0, debug: 0, other: 0 };
    var levelRes = [
      ['error', /\b(ERROR|ERR|FATAL|CRITICAL|EXCEPTION|FAIL(?:ED|URE)?)\b|خطأ|فشل/i],
      ['warn', /\b(WARN|WARNING)\b|تحذير/i],
      ['info', /\b(INFO|NOTICE)\b|معلومة/i],
      ['debug', /\b(DEBUG|TRACE|VERBOSE)\b/i]
    ];
    var timestamps = [], messages = {}, errorSamples = [];
    lines.forEach(function (line) {
      var matched = 'other';
      for (var i = 0; i < levelRes.length; i++) {
        if (levelRes[i][1].test(line)) { matched = levelRes[i][0]; break; }
      }
      levels[matched]++;
      var ts = /(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?|\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}(?::\d{2})?)/.exec(line);
      if (ts) timestamps.push(ts[1]);
      var normalized = line
        .replace(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?/g, '<وقت>')
        .replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi, '<id>')
        .replace(/\d+/g, '<رقم>').replace(/\s+/g, ' ').trim().slice(0, 200);
      messages[normalized] = (messages[normalized] || 0) + 1;
      if (matched === 'error' && errorSamples.length < 10) errorSamples.push(line.slice(0, 300));
    });
    var top = Object.keys(messages).map(function (m) { return { message: m, count: messages[m] }; })
      .sort(function (a, b) { return b.count - a.count; }).slice(0, 10);
    return { lines: lines.length, levels: levels,
      firstTimestamp: timestamps.length ? timestamps[0] : '',
      lastTimestamp: timestamps.length ? timestamps[timestamps.length - 1] : '',
      timestampedLines: timestamps.length, uniqueMessages: Object.keys(messages).length,
      topMessages: top, errorSamples: errorSamples };
  }

  /* 7. EML headers parser (simplified: headers only, no body/attachments). */
  function fl5DecodeMimeWord(value) {
    return String(value).replace(/=\?([^?]+)\?([BbQq])\?([^?]*)\?=/g, function (m, charset, enc, body) {
      try {
        var bytes;
        if (enc.toUpperCase() === 'B') {
          var bin = atob(body.replace(/\s+/g, ''));
          bytes = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        } else {
          var qp = body.replace(/_/g, ' ').replace(/=([0-9A-Fa-f]{2})/g, function (x, hex) {
            return String.fromCharCode(parseInt(hex, 16));
          });
          bytes = new Uint8Array(qp.length);
          for (var j = 0; j < qp.length; j++) bytes[j] = qp.charCodeAt(j) & 255;
        }
        return new TextDecoder(charset.toLowerCase()).decode(bytes);
      } catch (e) { return m; }
    });
  }
  function emlHeadersParse(text) {
    var s = capText(text, 'محتوى ملف EML', 2000000).replace(/^\uFEFF/, '');
    var head = s.split(/\r\n\r\n|\n\n|\r\r/)[0];
    var rawLines = head.split(/\r\n|\r|\n/);
    var headers = [];
    rawLines.forEach(function (line) {
      if (/^[ \t]/.test(line) && headers.length) {
        headers[headers.length - 1].value += ' ' + line.trim();
        return;
      }
      var m = /^([A-Za-z][A-Za-z0-9-]*):\s*(.*)$/.exec(line);
      if (m) headers.push({ name: m[1], value: m[2].trim() });
    });
    if (headers.length < 2) {
      err('مفيش ترويسات إيميل صالحة في الملف — تأكد إنه ملف .eml أصلي (بيبدأ بـ From: أو Subject: أو Received:).');
    }
    headers.forEach(function (h) { h.value = fl5DecodeMimeWord(h.value); });
    function get(name) {
      var found = headers.filter(function (h) { return h.name.toLowerCase() === name; });
      return found.length ? found[0].value : '';
    }
    return { headers: headers, count: headers.length,
      from: get('from'), to: get('to'), cc: get('cc'), subject: get('subject'),
      date: get('date'), messageId: get('message-id'), replyTo: get('reply-to'),
      receivedHops: headers.filter(function (h) { return h.name.toLowerCase() === 'received'; }).length,
      hasBody: s.length > head.length + 2 };
  }

  /* 8. ICS calendar events parser (simplified, no recurrence expansion). */
  function fl5IcsDate(raw) {
    var v = String(raw || '').trim();
    var m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(v);
    if (!m) return { raw: v, readable: v, allDay: false };
    var date = m[1] + '-' + m[2] + '-' + m[3];
    if (!m[4]) return { raw: v, readable: date + ' (طول اليوم)', allDay: true };
    return { raw: v, allDay: false,
      readable: date + ' ' + m[4] + ':' + m[5] + (m[6] ? ':' + m[6] : '') + (m[7] ? ' UTC' : '') };
  }
  function icsEventsParse(text) {
    var s = capText(text, 'محتوى ملف ICS', 2000000).replace(/^\uFEFF/, '');
    var unfolded = s.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
    var blocks = unfolded.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) || [];
    if (!blocks.length) err('مفيش أحداث VEVENT في الملف — تأكد إنه ملف تقويم .ics صالح.');
    if (blocks.length > 5000) err('الملف فيه أحداث كتير جدًا — الحد الأقصى 5,000 حدث في المرة الواحدة.');
    function unescapeIcs(v) {
      return String(v).replace(/\\n/gi, '\n').replace(/\\,/g, ',')
        .replace(/\\;/g, ';').replace(/\\\\/g, '\\').trim();
    }
    var events = blocks.map(function (block) {
      var props = {};
      block.split(/\r\n|\r|\n/).forEach(function (line) {
        var m = /^([A-Za-z-]+)(?:;[^:]*)?:(.*)$/.exec(line.trim());
        if (m && props[m[1].toUpperCase()] == null) props[m[1].toUpperCase()] = m[2];
      });
      var start = fl5IcsDate(props.DTSTART), end = fl5IcsDate(props.DTEND);
      return { summary: unescapeIcs(props.SUMMARY || '(من غير عنوان)'),
        start: start.readable, end: props.DTEND ? end.readable : '',
        allDay: start.allDay, location: unescapeIcs(props.LOCATION || ''),
        description: unescapeIcs(props.DESCRIPTION || '').slice(0, 500),
        uid: (props.UID || '').trim(), recurring: !!props.RRULE };
    });
    events.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
    return { events: events, count: events.length,
      recurring: events.filter(function (e) { return e.recurring; }).length };
  }
  /*__MORE_LOGIC__*/

  var TOOLS = [
        { id: 'images-to-pdf', cat: 'files', name: 'صور إلى PDF', desc: 'اجمع حتى 30 صورة في ملف PDF واحد، كل صورة في صفحة — بيتبني على جهازك من غير أي مكتبات أو رفع. الصور بتتعاد ترميزها JPEG جوه الـPDF، فالشفافية بتتملّى أبيض ومفيش طبقة نص قابلة للبحث.',
      keywords: 'images to pdf convert jpg png pdf صور تحويل ملف صفحات',
      fields: [F('files', 'الصور (حتى 30 صورة، كل واحدة حتى 25MB)', 'file', { wide: true, accept: 'image/*', multiple: true }),
        SEL('page', 'مقاس الصفحة', [OPT('fit', 'على قد كل صورة'), OPT('a4', 'A4 ثابت بهوامش')], 'fit'),
        F('quality', 'جودة JPEG داخل الـPDF %', 'range', { min: 40, max: 100, value: 88 })],
      customRun: async function (ctx, v) {
        var files = v.files || [];
        if (!files.length) { emptyCustom(ctx, 'images.pdf'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var items = await cachedManyImages(ctx, files);
        var val = ctx.values();
        var pages = [];
        for (var i = 0; i < items.length; i++) {
          var img = items[i].img;
          var canvas = ctx.drawToCanvas(img, img.naturalWidth, img.naturalHeight, '#ffffff');
          var blob = await canvasBlob(canvas, 'image/jpeg', Number(val.quality) / 100);
          if (token !== ctx.imageState._token) return;
          if (!blob) err('تعذّر ترميز الصورة «' + items[i].file.name + '» كـJPEG.');
          var bytes = new Uint8Array(await blob.arrayBuffer());
          var entry = { bytes: bytes, width: img.naturalWidth, height: img.naturalHeight };
          if (val.page === 'a4') { entry.pageWidth = 595; entry.pageHeight = 842; entry.margin = 36; }
          pages.push(entry);
        }
        var pdf = buildPdfFromJpegs(pages);
        ctx.renderPreview(null);
        ctx.setResult({
          text: 'الـPDF جاهز: ' + pages.length + ' صفحة، حجمه ' + ctx.fmtBytes(pdf.length) +
            ' — اضغط «حمّل النتيجة» لحفظه. كل صورة في صفحة لوحدها' +
            (val.page === 'a4' ? ' بمقاس A4 وهوامش.' : ' بمقاس على قدها.'),
          blob: new Blob([pdf], { type: 'application/pdf' }),
          filename: 'images.pdf', mime: 'application/pdf'
        });
      } },
    { id: 'csv-tsv-converter', cat: 'files', name: 'تحويل CSV وTSV', desc: 'حوّل الجداول بين فواصل الفاصلة (CSV) وفواصل التاب (TSV) مع الحفاظ على الخلايا المقتبسة اللي فيها فواصل أو أسطر.',
      keywords: 'csv tsv converter tab comma spreadsheet تحويل جدول فواصل تاب اكسل',
      fields: [SEL('direction', 'اتجاه التحويل', [OPT('csv-to-tsv', 'CSV ← TSV (من فاصلة لتاب)'),
        OPT('tsv-to-csv', 'TSV ← CSV (من تاب لفاصلة)')], 'csv-to-tsv'),
        F('text', 'البيانات الجدولية', 'textarea', { wide: true, dir: 'auto',
          placeholder: 'الاسم,العمر,المدينة\nأحمد,30,القاهرة' })],
      run: function (v) {
        var out = csvTsvConvert(v.text, v.direction);
        var toTsv = v.direction === 'csv-to-tsv';
        return { text: out, filename: toTsv ? 'data.tsv' : 'data.csv',
          mime: toTsv ? 'text/tab-separated-values' : 'text/csv',
          note: toTsv ? 'الناتج TSV بفواصل تاب — الصقه في Excel أو Sheets وهيتوزع على أعمدة.'
            : 'الناتج CSV بفواصل فاصلة، والخلايا اللي فيها فاصلة أو سطر جديد مقتبسة تلقائيًا.' };
      } },
    { id: 'merge-text-files', cat: 'files', name: 'دمج ملفات نصية', desc: 'ادمج حتى 30 ملفًا نصيًا (txt وmd وcsv وlog) في ملف واحد، بعناوين بأسماء الملفات أو فواصل أو من غير فواصل.',
      keywords: 'merge text files combine join txt دمج ملفات نصية تجميع',
      fields: [F('files', 'الملفات النصية (حتى 30 ملفًا، كل واحد حتى 5MB)', 'file',
          { wide: true, accept: '.txt,.md,.csv,.tsv,.log,.json,text/*', multiple: true,
            fileNote: 'الملفات بتتقرأ على جهازك بس — مش بتترفع لأي مكان. ترتيب الدمج هو ترتيب اختيارك.' }),
        SEL('separator', 'الفاصل بين الملفات', [OPT('title', 'عنوان باسم كل ملف'),
          OPT('line', 'خط فاصل'), OPT('none', 'من غير فواصل')], 'title')],
      customRun: async function (ctx, v) {
        var files = v.files || [];
        if (!files.length) { emptyCustom(ctx, 'merged.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, files);
        if (token !== ctx.imageState._token) return;
        var merged = mergeTexts(parts, ctx.values().separator);
        ctx.renderPreview(null);
        ctx.setResult({
          text: merged,
          blob: new Blob([merged], { type: 'text/plain;charset=utf-8' }),
          filename: 'merged.txt', mime: 'text/plain',
          note: 'اتدمجت ' + parts.length + ' ملفات في ملف واحد (' + fmt(merged.length, 0) + ' حرف).'
        });
      } },
    { id: 'document-word-count', cat: 'files', name: 'عدّ كلمات مستند', desc: 'ارفع ملفًا نصيًا (txt أو md أو csv) واعرف عدد كلماته وحروفه وأسطره وفقراته ووقت قراءته التقريبي.',
      keywords: 'document word count txt md file عد كلمات مستند ملف حروف اسطر قراءة',
      fields: [F('file', 'المستند النصي (حتى 5MB)', 'file',
        { wide: true, accept: '.txt,.md,.csv,.tsv,.log,text/*',
          fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'document-count.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = countDocumentText(parts[0].text);
        var text = [
          'الملف: ' + v.file.name,
          'الكلمات: ' + fmt(r.words, 0),
          'الحروف (بالمسافات): ' + fmt(r.chars, 0),
          'الحروف (من غير مسافات): ' + fmt(r.charsNoSpaces, 0),
          'الأسطر: ' + fmt(r.lines, 0),
          'الفقرات: ' + fmt(r.paragraphs, 0),
          'الجمل: ' + fmt(r.sentences, 0),
          'وقت القراءة التقريبي: ' + (r.readingMinutes ? r.readingMinutes + ' دقيقة' : '—')
        ].join('\n');
        ctx.renderPreview(null);
        ctx.setResult({ text: text, blob: null, filename: 'document-count.txt', mime: 'text/plain' });
      } },
    { id: 'json-yaml-converter', cat: 'files', name: 'تحويل JSON وYAML', desc: 'حوّل بين JSON وYAML للخرائط والقوائم والقيم البسيطة. تنبيه صريح: قارئ YAML هنا مبسّط ومش بيغطي كل مواصفة YAML — الـAnchors والـTags والنصوص متعددة الأسطر (| و>) مش مدعومة.',
      keywords: 'json yaml converter convert config تحويل اعدادات',
      fields: [SEL('direction', 'اتجاه التحويل', [OPT('json-to-yaml', 'JSON ← YAML'),
        OPT('yaml-to-json', 'YAML ← JSON')], 'json-to-yaml'),
        F('text', 'النص', 'textarea', { wide: true, dir: 'ltr',
          placeholder: '{"name": "AI BOX", "tools": 200}' })],
      run: function (v) {
        var out = jsonYamlConvert(v.text, v.direction);
        var toYaml = v.direction === 'json-to-yaml';
        return { text: out, filename: toYaml ? 'data.yaml' : 'data.json',
          mime: toYaml ? 'text/yaml' : 'application/json',
          note: 'القارئ مبسّط: خرائط وقوائم وقيم بسيطة بإزاحة مسافات بس — مش كل مواصفة YAML.' };
      } },
    { id: 'extract-from-file', cat: 'files', name: 'استخراج روابط وإيميلات من ملف', desc: 'ارفع ملفًا نصيًا وطلّع منه كل الروابط والإيميلات من غير تكرار، جاهزة للنسخ أو التحميل.',
      keywords: 'extract urls emails links from file استخراج روابط ايميلات ملف نصي',
      fields: [F('file', 'الملف النصي (حتى 5MB)', 'file',
        { wide: true, accept: '.txt,.md,.csv,.tsv,.log,.html,.json,text/*',
          fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'extracted.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = extractLinksEmails(parts[0].text);
        var lines = ['الروابط (' + r.urls.length + '):'];
        lines = lines.concat(r.urls.length ? r.urls : ['— مفيش روابط في الملف']);
        lines.push('', 'الإيميلات (' + r.emails.length + '):');
        lines = lines.concat(r.emails.length ? r.emails : ['— مفيش إيميلات في الملف']);
        ctx.renderPreview(null);
        ctx.setResult({
          text: lines.join('\n'), blob: null, filename: 'extracted.txt', mime: 'text/plain',
          note: 'اتستخرج ' + r.urls.length + ' رابط و' + r.emails.length + ' إيميل من غير تكرار.'
        });
      } },
    { id: 'bulk-rename-list', cat: 'files', name: 'إعادة تسمية جماعية', desc: 'الصق قائمة أسماء ملفات وطبّق بادئة أو لاحقة أو استبدال نص أو ترقيم متسلسل، وخد قائمة قبل/بعد بصيغة CSV. دي قائمة أسماء بس — مش بتعيد تسمية ملفات على جهازك فعليًا.',
      keywords: 'bulk rename files list prefix numbering csv اعادة تسمية جماعية ملفات ترقيم بادئة',
      fields: [F('names', 'أسماء الملفات (كل اسم في سطر)', 'textarea', { wide: true, dir: 'auto',
          placeholder: 'IMG_001.jpg\nIMG_002.jpg\nIMG_003.jpg' }),
        F('prefix', 'بادئة قبل الاسم', 'text', { value: '' }),
        F('suffix', 'لاحقة بعد الاسم (قبل الامتداد)', 'text', { value: '' }),
        F('find', 'استبدل النص ده', 'text', { value: '' }),
        F('replace', 'بالنص ده', 'text', { value: '' }),
        F('numbering', 'ضيف ترقيم متسلسل في الآخر', 'checkbox', { value: true }),
        F('start', 'رقم البداية', 'number', { min: 0, max: 99999, value: 1 }),
        F('pad', 'خانات الرقم (01 أو 001)', 'number', { min: 1, max: 6, value: 2 })],
      run: function (v) {
        var r = bulkRenameList(v.names, {
          prefix: v.prefix, suffix: v.suffix, find: v.find, replace: v.replace,
          numbering: v.numbering, start: v.start, pad: v.pad
        });
        return { text: r.csv, filename: 'rename-list.csv', mime: 'text/csv',
          note: 'القائمة فيها ' + r.rows.length + ' ملف (قبل/بعد). دي قائمة أسماء للمراجعة أو لسكريبت — الملفات نفسها على جهازك ما اتلمستش.' };
      } },
    { id: 'file-info-checker', cat: 'files', name: 'فاحص معلومات ملف', desc: 'اعرف اسم أي ملف وحجمه ونوعه وامتداده وآخر تعديل عليه — من غير ما يترفع لأي مكان.',
      keywords: 'file info checker size type extension modified فاحص ملف حجم نوع امتداد تعديل',
      fields: [F('file', 'الملف', 'file', { wide: true,
        fileNote: 'الملف بيتفحص على جهازك بس — مش بيترفع لأي مكان، ومش بنقرأ محتواه.' })],
      customRun: function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'file-info.txt'); return; }
        ctx.renderPreview(null);
        ctx.setResult({
          text: formatFileInfo({
            name: v.file.name, size: v.file.size,
            type: v.file.type, lastModified: v.file.lastModified
          }),
          blob: null, filename: 'file-info.txt', mime: 'text/plain'
        });
      } },
    { id: 'pdf-info-reader', cat: 'files', name: 'قارئ معلومات PDF (مبسّط)', desc: 'اعرف حجم ملف PDF وعدد صفحاته التقريبي وعنوانه ومؤلفه من بنية الملف نفسه — قارئ مبسّط على جهازك، من غير رفع لأي مكان.',
      keywords: 'pdf info reader metadata pages title author معلومات ملف صفحات عنوان مؤلف بيانات وصفية',
      fields: [F('file', 'ملف PDF (حتى 50MB)', 'file',
        { wide: true, accept: '.pdf,application/pdf',
          fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'pdf-info.txt'); return; }
        if (v.file.size > 50 * 1024 * 1024) err('الملف أكبر من 50MB — القارئ المبسط ده للملفات الأصغر.');
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var bytes = new Uint8Array(await v.file.arrayBuffer());
        if (token !== ctx.imageState._token) return;
        var r = pdfInfoParse(bytes);
        var lines = [
          'الملف: ' + v.file.name,
          'الحجم: ' + formatBytesAr(r.size) + ' (' + fmt(r.size, 0) + ' بايت)',
          'إصدار PDF: ' + (r.version || 'غير معروف'),
          'عدد الصفحات (تقريبي): ' + (r.pagesApprox != null ? fmt(r.pagesApprox, 0) : 'مش معروف') +
            ' — ' + r.pagesMethod
        ];
        if (r.title) lines.push('العنوان: ' + r.title);
        if (r.author) lines.push('المؤلف: ' + r.author);
        if (r.creator) lines.push('أُنشئ بـ: ' + r.creator);
        if (r.producer) lines.push('المنتج: ' + r.producer);
        if (r.created) lines.push('تاريخ الإنشاء: ' + r.created);
        if (r.modified) lines.push('آخر تعديل: ' + r.modified);
        lines.push('محمي/مشفر: ' + (r.encrypted ? 'أيوه — فيه تشفير' : 'لأ'));
        ctx.renderPreview(null);
        ctx.setResult({
          text: lines.join('\n'), blob: null, filename: 'pdf-info.txt', mime: 'text/plain',
          note: 'قارئ مبسّط بيقرأ بنية الملف غير المضغوطة بس: ملفات PDF الحديثة ممكن تخبي الصفحات والبيانات في أجزاء مضغوطة، فعدد الصفحات تقريبي والبيانات الناقصة ممكن تكون موجودة ومش باينة هنا.'
        });
      } },
    { id: 'merge-csv-files', cat: 'files', name: 'دمج ملفات CSV', desc: 'ادمج ملفات CSV كتير في ملف واحد بنفس الأعمدة — ولو الأعمدة اختلفت، بتتوحد مع تحذير واضح بدل ما البيانات تضيع.',
      keywords: 'merge csv files combine spreadsheet union columns دمج ملفات جدول اعمدة اكسل',
      fields: [F('files', 'ملفات CSV (من 2 لحد 30 ملفًا، كل واحد حتى 5MB)', 'file',
          { wide: true, accept: '.csv,text/csv', multiple: true,
            fileNote: 'الملفات بتتقرأ على جهازك بس — مش بتترفع لأي مكان. أول صف في كل ملف لازم يكون أسماء الأعمدة.' })],
      customRun: async function (ctx, v) {
        var files = v.files || [];
        if (!files.length) { emptyCustom(ctx, 'merged.csv'); return; }
        if (files.length < 2) err('اختر ملفين CSV على الأقل للدمج.');
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, files);
        if (token !== ctx.imageState._token) return;
        var r = mergeCsvFilesLogic(parts);
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.csv,
          blob: new Blob([r.csv], { type: 'text/csv;charset=utf-8' }),
          filename: 'merged.csv', mime: 'text/csv',
          note: 'اتدمج ' + r.fileCount + ' ملفات في ' + fmt(r.rowCount, 0) + ' صف و' +
            r.headers.length + ' عمود (' + r.headers.join('، ') + ').' +
            (r.warnings.length ? ' تحذيرات: ' + r.warnings.join(' ') : ' كل الملفات بنفس الأعمدة.') +
            ' الملف بيبدأ بـ BOM عشان Excel يقرأ العربي صح.'
        });
      } },
    { id: 'split-text-file', cat: 'files', name: 'تقسيم ملف نصي', desc: 'قسّم ملفًا نصيًا كبيرًا لأجزاء بعدد أسطر أو بحجم بالكيلوبايت، وكل جزء معنون باسمه وعدد أسطره في نتيجة واحدة قابلة للتحميل.',
      keywords: 'split text file parts lines size chunk تقسيم ملف نصي اجزاء اسطر حجم',
      fields: [F('file', 'الملف النصي (حتى 5MB)', 'file',
          { wide: true, accept: '.txt,.md,.csv,.tsv,.log,text/*',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' }),
        SEL('mode', 'طريقة التقسيم', [OPT('lines', 'بعدد الأسطر في الجزء'), OPT('size', 'بالحجم (كيلوبايت للجزء)')], 'lines'),
        F('value', 'القيمة (أسطر أو كيلوبايت حسب الطريقة)', 'number', { value: 500, min: 1, max: 100000 })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'split-parts.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var val = ctx.values();
        var r = splitTextFileParts(parts[0].text, val.mode, val.value);
        var text = r.parts.map(function (p) {
          return '===== ' + p.name + ' (' + fmt(p.lines, 0) + ' سطر، ' +
            formatBytesAr(p.bytes) + ') =====\n' + p.text.replace(/\n$/, '');
        }).join('\n\n') + '\n';
        ctx.renderPreview(null);
        ctx.setResult({
          text: text,
          blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
          filename: 'split-parts.txt', mime: 'text/plain',
          note: 'الملف اتقسم ' + r.partCount + ' جزء من أصل ' + fmt(r.totalLines, 0) +
            ' سطر. التحميل ملف نصي واحد فيه الأجزاء مفصولة بعناوين واضحة (مش ZIP) — انسخ كل جزء في ملف لوحده عند الحاجة.' +
            (val.mode === 'size' ? ' التقسيم بالحجم بيحترم حدود الأسطر، فالسطر الواحد الأطول من الحد بيبقى جزء لوحده.' : '')
        });
      } },
    { id: 'json-to-excel-csv', cat: 'files', name: 'JSON متداخل إلى CSV لإكسل', desc: 'سطّح JSON المتداخل لأعمدة بنقاط (user.name) وحوّله CSV بـ BOM عشان Excel يفتحه والعربي يبان صح.',
      keywords: 'json to csv excel flatten nested convert تحويل جيسون جدول اكسل متداخل تسطيح عربي',
      fields: [F('text', 'نص JSON (مصفوفة سجلات أو كائن واحد)', 'textarea',
        { wide: true, dir: 'ltr', placeholder: '[{"name":"أحمد","address":{"city":"القاهرة"},"tags":["vip","جديد"]}]' })],
      run: function (v) {
        var r = jsonNestedToCsv(v.text);
        return { text: r.csv, filename: 'data.csv', mime: 'text/csv',
          note: 'طلع ' + fmt(r.rows, 0) + ' صف و' + r.columns + ' عمود (' + r.headers.join('، ') +
            '). الكائنات المتداخلة بقت أعمدة بنقاط، وقوائم القيم البسيطة اتجمعت في خانة واحدة بفاصل «؛». الملف بيبدأ بـ BOM عشان Excel والعربي.' };
      } },
    { id: 'duplicate-lines-in-file', cat: 'files', name: 'الأسطر المكررة في ملف', desc: 'ارفع ملفًا نصيًا واعرف أسطره المكررة وكل سطر اتكرر كام مرة، مرتبة من الأكثر تكرارًا.',
      keywords: 'duplicate lines in file repeated find اسطر مكررة ملف تكرار كشف',
      fields: [F('file', 'الملف النصي (حتى 5MB)', 'file',
          { wide: true, accept: '.txt,.md,.csv,.tsv,.log,text/*',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' }),
        F('ignoreCase', 'تجاهل حالة الحروف (A = a)', 'checkbox', { value: true })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'duplicate-lines.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = duplicateLinesInText(parts[0].text, { ignoreCase: ctx.values().ignoreCase });
        var text = r.duplicates.length ?
          r.duplicates.map(function (d, i) {
            return (i + 1) + '. اتكرر ' + fmt(d.count, 0) + ' مرات: ' + d.line;
          }).join('\n') :
          'مفيش أسطر مكررة في الملف ده.';
        ctx.renderPreview(null);
        ctx.setResult({
          text: text, blob: null, filename: 'duplicate-lines.txt', mime: 'text/plain',
          note: 'الملف فيه ' + fmt(r.totalLines, 0) + ' سطر غير فاضي، والمختلف منها ' +
            fmt(r.unique, 0) + '، والمكرر ' + fmt(r.duplicates.length, 0) + ' سطر بنسخ زايدة ' +
            fmt(r.extraCopies, 0) + '. المقارنة بتتجاهل مسافات أول وآخر السطر.'
        });
      } },
    { id: 'file-hash-checker', cat: 'files', name: 'بصمة ملف SHA-256', desc: 'احسب بصمة SHA-256 لأي ملف على جهازك، وقارنها اختياريًا ببصمة متوقعة للتأكد إن الملف سليم ومش متعدّل.',
      keywords: 'file hash sha256 checksum verify integrity بصمة ملف تحقق سلامة مقارنة',
      fields: [F('file', 'الملف (حتى 50MB)', 'file',
          { wide: true, fileNote: 'الملف بيتحسب على جهازك بس — مش بيترفع لأي مكان.' }),
        F('expected', 'البصمة المتوقعة (اختياري)', 'text',
          { dir: 'ltr', placeholder: 'الصق بصمة SHA-256 للمقارنة (64 حرفًا)' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'file-hash.txt'); return; }
        if (v.file.size > 50 * 1024 * 1024) err('الملف أكبر من 50MB — حد الأداة دي.');
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var bytes = new Uint8Array(await v.file.arrayBuffer());
        var hash = await sha256HexOfBytes(bytes);
        if (token !== ctx.imageState._token) return;
        var cmp = compareExpectedHash(ctx.values().expected, hash);
        var lines = ['الملف: ' + v.file.name,
          'الحجم: ' + formatBytesAr(v.file.size),
          'SHA-256: ' + hash];
        if (cmp.provided) {
          lines.push('البصمة المتوقعة: ' + cmp.expected);
          lines.push(cmp.match ? 'النتيجة: مطابقة ✓ — الملف مطابق للبصمة المتوقعة.' :
            'النتيجة: غير مطابقة ✗ — الملف مختلف عن البصمة المتوقعة (ممكن يكون اتعدّل أو البصمة لملف تاني).');
        }
        ctx.renderPreview(null);
        ctx.setResult({
          text: lines.join('\n'), blob: null, filename: 'file-hash.txt', mime: 'text/plain',
          note: 'البصمة اتحسبت محليًا بـ Web Crypto من غير أي رفع. أي تغيير ولو بحرف واحد في الملف بيغيّر البصمة كلها.'
        });
      } },
    { id: 'subtitle-srt-shifter', cat: 'files', name: 'إزاحة توقيت ترجمة SRT', desc: 'قدّم أو أخّر كل توقيتات ملف ترجمة SRT بثوانٍ موجبة أو سالبة (بكسور كمان) عشان تظبطها مع الفيديو.',
      keywords: 'subtitle srt shift timing delay sync ترجمة ازاحة توقيت تقديم تاخير مزامنة',
      fields: [F('file', 'ملف الترجمة SRT (حتى 5MB)', 'file',
          { wide: true, accept: '.srt,text/plain',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' }),
        F('seconds', 'الإزاحة بالثواني (سالب = تقديم الترجمة)', 'number',
          { value: 1, min: -86400, max: 86400, hint: 'مثال: 2.5 يعني تأخير ثانيتين ونص، و-1.5 يعني تقديم ثانية ونص.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'subtitles-shifted.srt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = srtShift(parts[0].text, ctx.values().seconds);
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.text,
          blob: new Blob([r.text], { type: 'text/plain;charset=utf-8' }),
          filename: 'subtitles-shifted.srt', mime: 'text/plain',
          note: 'اتزاح توقيت ' + fmt(r.cues, 0) + ' سطر ترجمة بـ ' + r.shiftSeconds + ' ثانية.' +
            (r.clamped ? ' تنبيه: ' + r.clamped + ' سطر كان هيبقى قبل الصفر فاتثبت عند 00:00:00,000.' : '')
        });
      } },
    { id: 'vcf-contacts-parser', cat: 'files', name: 'تحويل جهات اتصال vCard إلى جدول', desc: 'حوّل ملف vCard (.vcf) لجدول CSV بالأسماء والهواتف والإيميلات والجهة — جاهز يفتح في Excel والعربي مظبوط.',
      keywords: 'vcf vcard contacts parser csv phone email جهات اتصال تحويل جدول هواتف ايميلات اسماء',
      fields: [F('file', 'ملف جهات الاتصال .vcf (حتى 5MB)', 'file',
          { wide: true, accept: '.vcf,text/vcard,text/x-vcard',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان. أرقامك بتفضل على جهازك.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'contacts.csv'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = vcfParse(parts[0].text);
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.csv,
          blob: new Blob([r.csv], { type: 'text/csv;charset=utf-8' }),
          filename: 'contacts.csv', mime: 'text/csv',
          note: 'اتحوّلت ' + fmt(r.count, 0) + ' جهة اتصال لجدول CSV (الاسم، الهواتف، الإيميلات، الجهة) — الهواتف والإيميلات المتعددة في خانة واحدة بفاصل «؛». قارئ مبسّط: الصور والحقول الغريبة بتتتجاهل.'
        });
      } },
        { id: 'srt-to-plain-text', cat: 'files', name: 'ترجمة SRT إلى نص صافي', desc: 'حوّل ملف ترجمة SRT أو VTT لنص صافي من غير توقيتات وترقيم ووسوم تنسيق، مع خيار إبقاء وقت البداية ودمج الأسطر المكررة المتتالية.',
      keywords: 'srt vtt subtitles to text plain extract ترجمة نص صافي توقيتات استخراج',
      fields: [F('file', 'ملف الترجمة SRT/VTT (حتى 5MB)', 'file',
          { wide: true, accept: '.srt,.vtt,text/plain',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' }),
        F('keepTimestamps', 'إبقاء وقت بداية كل سطر [00:01:02]', 'checkbox'),
        F('mergeDuplicates', 'دمج الأسطر المكررة المتتالية', 'checkbox', { value: true })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'subtitles.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var val = ctx.values();
        var r = srtToPlainText(parts[0].text, val);
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.text,
          blob: new Blob([r.text], { type: 'text/plain;charset=utf-8' }),
          filename: 'subtitles.txt', mime: 'text/plain',
          note: 'اتحوّل ' + fmt(r.cues, 0) + ' سطر ترجمة لنص صافي (' + fmt(r.kept, 0) + ' سطر في الناتج)' +
            (r.skipped ? '، واتجاهل ' + r.skipped + ' جزء مش سطر ترجمة' : '') + '.'
        });
      } },
    { id: 'csv-error-checker', cat: 'files', name: 'فاحص أخطاء CSV', desc: 'افحص ملف CSV قبل ما تستورده: أعمدة غير متسقة بين الصفوف، خانات فاضية لكل عمود، مفاتيح مكررة في أول عمود، عناوين مكررة وأسطر فاضية — تقرير واضح بأرقام الأسطر.',
      keywords: 'csv checker validator errors audit duplicate فاحص اخطاء جدول اعمدة مفاتيح مكررة خانات فاضية',
      fields: [F('file', 'ملف CSV (حتى 5MB)', 'file',
          { wide: true, accept: '.csv,text/csv',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان. أول سطر لازم يكون عناوين الأعمدة.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'csv-report.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = csvAudit(parts[0].text);
        var lines = ['الملف: ' + v.file.name,
          'الأعمدة: ' + r.columns + ' (' + r.headers.join('، ') + ')',
          'صفوف البيانات: ' + fmt(r.dataRows, 0), ''];
        if (r.clean) lines.push('مفيش مشاكل — الملف متسق: كل الصفوف بنفس عدد الأعمدة، ومفيش خانات فاضية أو مفاتيح مكررة.');
        else {
          lines.push('المشاكل (' + r.issues.length + '):');
          r.issues.forEach(function (issue, i) { lines.push((i + 1) + '. ' + issue.message); });
        }
        ctx.renderPreview(null);
        ctx.setResult({
          text: lines.join('\n'), blob: null, filename: 'csv-report.txt', mime: 'text/plain',
          note: r.clean ? 'الفحص نضيف — جاهز للاستيراد.' :
            'لقيت ' + r.issues.length + ' ملاحظة. الفحص بيقرأ الملف بس ومش بيعدّله — صلّح في مصدر البيانات وارجع افحص.'
        });
      } },
    { id: 'json-to-xml-converter', cat: 'files', name: 'تحويل JSON إلى XML', desc: 'حوّل JSON لـ XML منسّق بعنصر جذري تختاره: القوائم بتبقى عناصر مكررة، والمفاتيح غير الصالحة كأسماء XML بتتعدّل تلقائيًا مع تقرير بعددها.',
      keywords: 'json to xml converter convert تحويل جيسون اكس ام ال عناصر',
      fields: [F('text', 'نص JSON', 'textarea', { wide: true, dir: 'ltr',
          placeholder: '{"name": "AI BOX", "tools": 400, "tags": ["arabic", "free"]}' }),
        F('root', 'اسم العنصر الجذري', 'text', { value: 'root', dir: 'ltr',
          hint: 'حروف إنجليزية وأرقام و_ و- و. بس، ويبدأ بحرف أو _.' })],
      run: function (v) {
        var r = jsonToXml(v.text, v.root);
        return { text: r.xml, filename: 'data.xml', mime: 'application/xml',
          note: 'اتحوّل لـ XML بجذر <' + r.root + '>.' +
            (r.renamedKeys ? ' اتعدّل ' + r.renamedKeys + ' مفتاح عشان يبقى اسم XML صالح (مسافات ورموز بقت _).' : ' كل المفاتيح كانت أسماء XML صالحة.') +
            ' القوائم بقت عناصر مكررة بنفس الاسم، وnull بقى عنصر فاضي.' };
      } },
    { id: 'html-file-text-extractor', cat: 'files', name: 'استخراج نص من ملف HTML', desc: 'ارفع ملف HTML وخد نصه الصافي من غير وسوم وسكربتات وستايلات، مع عنوان الصفحة وعدد الروابط — مستخرج مبسّط، والمحتوى اللي بيتبني بـ JavaScript مش هيظهر.',
      keywords: 'html to text extractor strip tags استخراج نص ملف وسوم صفحة',
      fields: [F('file', 'ملف HTML (حتى 5MB)', 'file',
          { wide: true, accept: '.html,.htm,text/html',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان، والسكربتات اللي فيه مش بتتنفذ.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'page-text.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = htmlToPlainText(parts[0].text);
        var text = (r.title ? r.title + '\n\n' : '') + r.text;
        ctx.renderPreview(null);
        ctx.setResult({
          text: text,
          blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
          filename: 'page-text.txt', mime: 'text/plain',
          note: 'اتستخرج ' + fmt(r.words, 0) + ' كلمة (' + fmt(r.chars, 0) + ' حرف)، والصفحة فيها ' +
            fmt(r.links, 0) + ' رابط. مستخرج مبسّط بيشيل الوسوم والسكربتات — المحتوى اللي بيتحمّل بـ JavaScript بعد فتح الصفحة مش موجود في الملف أصلًا.'
        });
      } },
    { id: 'text-file-shrinker', cat: 'files', name: 'تقليص ملف نصي بإزالة الفراغات', desc: 'قلّص حجم ملف نصي بإزالة الفراغات الزائدة (مسافات آخر الأسطر، أسطر فاضية مكررة، نهايات CRLF) مع تقرير قبل/بعد ونسبة التوفير — ده مش ضغط ZIP، إزالة فراغات بس.',
      keywords: 'shrink text file whitespace minify reduce size تقليص ملف نصي فراغات حجم تصغير',
      fields: [F('file', 'الملف النصي (حتى 5MB)', 'file',
          { wide: true, accept: '.txt,.md,.csv,.tsv,.log,.json,.html,.css,.js,text/*',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' }),
        SEL('mode', 'طريقة التقليص', [OPT('safe', 'آمنة — فراغات آخر الأسطر والأسطر الفاضية المكررة بس'),
          OPT('aggressive', 'قوية — كمان دمج المسافات الداخلية وحذف كل الأسطر الفاضية')], 'safe')],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'shrunk.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = shrinkTextFile(parts[0].text, ctx.values().mode);
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.text,
          blob: new Blob([r.text], { type: 'text/plain;charset=utf-8' }),
          filename: 'shrunk.txt', mime: 'text/plain',
          note: 'الحجم: ' + formatBytesAr(r.beforeBytes) + ' ← ' + formatBytesAr(r.afterBytes) +
            ' (توفير ' + formatBytesAr(Math.max(0, r.savedBytes)) + '، ' + r.savedPct + '%)، والأسطر ' +
            fmt(r.beforeLines, 0) + ' ← ' + fmt(r.afterLines, 0) +
            '. ده إزالة فراغات مش ضغط ZIP.' +
            (r.mode === 'aggressive' ? ' الطريقة القوية ممكن تغيّر تنسيق كود أو جداول معتمدة على المسافات — راجع الناتج.' : '')
        });
      } },
    { id: 'csv-splitter', cat: 'files', name: 'تقسيم CSV لأجزاء', desc: 'قسّم ملف CSV كبير لأجزاء بعدد صفوف تختاره، وصف العناوين بيتكرر في أول كل جزء عشان كل جزء يفتح لوحده في Excel — الناتج ملف واحد فيه الأجزاء معنونة (مش ZIP).',
      keywords: 'split csv parts chunks rows تقسيم جدول اجزاء صفوف اكسل',
      fields: [F('file', 'ملف CSV (حتى 5MB)', 'file',
          { wide: true, accept: '.csv,text/csv',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان. أول سطر لازم يكون عناوين الأعمدة.' }),
        F('rowsPerPart', 'عدد صفوف البيانات في الجزء', 'number', { value: 1000, min: 1, max: 100000 })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'csv-parts.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = splitCsvParts(parts[0].text, ctx.values().rowsPerPart);
        var text = r.parts.map(function (p) {
          return '===== ' + p.name + ' (' + fmt(p.rows, 0) + ' صف) =====\n' + p.csv.replace(/^\uFEFF/, '').replace(/\n$/, '');
        }).join('\n\n') + '\n';
        ctx.renderPreview(null);
        ctx.setResult({
          text: text,
          blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
          filename: 'csv-parts.txt', mime: 'text/plain',
          note: 'اتقسم ' + fmt(r.totalRows, 0) + ' صف على ' + r.partCount + ' جزء، والعناوين (' +
            r.headers.join('، ') + ') مكررة في أول كل جزء. التحميل ملف نصي واحد فيه الأجزاء مفصولة بعناوين واضحة (مش ZIP) — انسخ كل جزء في ملف .csv لوحده عند الحاجة.'
        });
      } },
    { id: 'csv-column-extractor', cat: 'files', name: 'استخراج أعمدة من CSV', desc: 'ارفع ملف CSV واستخرج أعمدة معينة بس بأسمائها أو أرقامها (بالترتيب اللي تكتبه) في ملف CSV جديد جاهز لـ Excel.',
      keywords: 'csv column extractor select columns pick استخراج اعمدة جدول اختيار اكسل',
      fields: [F('file', 'ملف CSV (حتى 5MB)', 'file',
          { wide: true, accept: '.csv,text/csv',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان. أول سطر لازم يكون عناوين الأعمدة.' }),
        F('columns', 'الأعمدة المطلوبة (أسماء أو أرقام بفواصل)', 'text', { wide: true,
          placeholder: 'مثال: الاسم، الهاتف أو 1, 3',
          hint: 'تقدر تخلط أسماء وأرقام، والترتيب في الناتج زي ما تكتبه هنا.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'columns.csv'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = csvColumnExtract(parts[0].text, ctx.values());
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.csv.replace(/^\uFEFF/, ''),
          blob: new Blob([r.csv], { type: 'text/csv;charset=utf-8' }),
          filename: 'columns.csv', mime: 'text/csv',
          note: 'اتستخرج ' + r.columns.length + ' عمود (' + r.columns.join('، ') + ') من أصل ' +
            r.totalColumns + '، في ' + fmt(r.rows, 0) + ' صف. الناتج بترميز UTF-8 مع BOM عشان العربي يفتح مظبوط في Excel.'
        });
      } },
    { id: 'csv-row-filter', cat: 'files', name: 'فلترة صفوف CSV بشرط', desc: 'ارفع ملف CSV وفلتر صفوفه بشرط على عمود واحد: يحتوي، يساوي، يبدأ بـ، أكبر/أصغر رقميًا، فاضي/مش فاضي — والناتج CSV بالعناوين.',
      keywords: 'csv row filter condition where search فلترة صفوف جدول شرط بحث تصفية',
      fields: [F('file', 'ملف CSV (حتى 5MB)', 'file',
          { wide: true, accept: '.csv,text/csv',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان. أول سطر لازم يكون عناوين الأعمدة.' }),
        F('column', 'عمود الفلترة (اسم أو رقم)', 'text', { placeholder: 'مثال: المدينة أو 2' }),
        SEL('operator', 'الشرط', [OPT('contains', 'يحتوي على'), OPT('equals', 'يساوي بالظبط'),
          OPT('not-equals', 'لا يساوي'), OPT('starts-with', 'يبدأ بـ'),
          OPT('greater', 'أكبر من (رقمي)'), OPT('less', 'أصغر من (رقمي)'),
          OPT('empty', 'فاضي'), OPT('not-empty', 'مش فاضي')], 'contains'),
        F('value', 'قيمة المقارنة', 'text', { placeholder: 'مثال: القاهرة أو 100 (مش مطلوبة مع فاضي/مش فاضي)' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'filtered.csv'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = csvRowFilter(parts[0].text, ctx.values());
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.csv.replace(/^\uFEFF/, ''),
          blob: new Blob([r.csv], { type: 'text/csv;charset=utf-8' }),
          filename: 'filtered.csv', mime: 'text/csv',
          note: 'طابق الشرط ' + fmt(r.matched, 0) + ' صف من ' + fmt(r.total, 0) +
            ' في عمود «' + r.column + '». المقارنة النصية بتتجاهل حالة الحروف والمسافات الطرفية، والرقمية بتتجاهل الصفوف غير الرقمية.'
        });
      } },
    { id: 'json-keys-paths-extractor', cat: 'files', name: 'مستخرج مفاتيح ومسارات JSON', desc: 'ارفع ملف JSON وطلّع خريطة كاملة بمساراته ($.user.name) وأنواع قيمها، عشان تفهم بنية أي API أو ملف إعدادات بسرعة.',
      keywords: 'json keys paths extractor structure map مستخرج مفاتيح مسارات بنية جيسون خريطة',
      fields: [F('file', 'ملف JSON (حتى 5MB)', 'file',
          { wide: true, accept: '.json,application/json,text/plain',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' }),
        F('maxDepth', 'أقصى عمق للمسارات', 'number', { value: 10, min: 1, max: 30 })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'json-paths.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = jsonKeysPaths(parts[0].text, ctx.values());
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.text,
          blob: new Blob([r.text + '\n'], { type: 'text/plain;charset=utf-8' }),
          filename: 'json-paths.txt', mime: 'text/plain',
          note: fmt(r.paths, 0) + ' مسار (' + fmt(r.leaves, 0) + ' قيمة نهائية) حتى عمق ' + r.maxDepth +
            (r.truncated ? '. تنبيه: الناتج اتقص عند حد العمق أو 5,000 مسار — زوّد العمق أو قسّم الملف.' : '.')
        });
      } },
    { id: 'srt-vtt-converter', cat: 'files', name: 'محول ترجمة SRT وVTT', desc: 'حوّل ملف ترجمة بين SRT وVTT في الاتجاهين (أو كشف تلقائي من الملف): توقيتات مظبوطة، ترقيم SRT، وترويسة WEBVTT.',
      keywords: 'srt vtt converter subtitles convert محول ترجمة تحويل توقيتات فيديو',
      fields: [F('file', 'ملف الترجمة SRT/VTT (حتى 5MB)', 'file',
          { wide: true, accept: '.srt,.vtt,text/plain',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' }),
        SEL('direction', 'اتجاه التحويل', [OPT('auto', 'تلقائي — للصيغة التانية'),
          OPT('to-vtt', 'إلى VTT (للمتصفح/الويب)'), OPT('to-srt', 'إلى SRT (لمشغلات الفيديو)')], 'auto')],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'subtitles.vtt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = srtVttConvert(parts[0].text, ctx.values());
        var filename = 'subtitles.' + r.to.toLowerCase();
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.text,
          blob: new Blob([r.text], { type: 'text/plain;charset=utf-8' }),
          filename: filename, mime: 'text/plain',
          note: 'اتحوّل ' + fmt(r.cues, 0) + ' سطر ترجمة من ' + r.from + ' إلى ' + r.to +
            (r.skipped ? '، واتجاهل ' + r.skipped + ' جزء مش سطر ترجمة (تعليقات/تنسيقات)' : '') +
            (r.badOrder ? '. تنبيه: ' + r.badOrder + ' سطر نهايته قبل بدايته في الملف الأصلي — اتنقل زي ما هو، راجعه.' : '.') +
            ' إعدادات موضع VTT ووسوم التنسيق مش بتتنقل لـ SRT.'
        });
      } },
    { id: 'ini-json-converter', cat: 'files', name: 'محول INI وJSON', desc: 'حوّل ملف إعدادات INI لأقسام ومفاتيح في JSON والعكس، مع تقرير بالأقسام والمفاتيح والمكرر والمتجاهل.',
      keywords: 'ini json converter config settings محول اعدادات اقسام مفاتيح تحويل',
      fields: [F('file', 'ملف INI أو JSON (حتى 5MB)', 'file',
          { wide: true, accept: '.ini,.json,.cfg,.conf,text/plain,application/json',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' }),
        SEL('direction', 'اتجاه التحويل', [OPT('ini-to-json', 'INI ← JSON'),
          OPT('json-to-ini', 'JSON ← INI')], 'ini-to-json')],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'config.json'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = iniJsonConvert(parts[0].text, ctx.values());
        var toJson = r.direction === 'ini-to-json';
        var filename = toJson ? 'config.json' : 'config.ini';
        ctx.renderPreview(null);
        ctx.setResult({
          text: r.text,
          blob: new Blob([r.text], { type: 'text/plain;charset=utf-8' }),
          filename: filename, mime: toJson ? 'application/json' : 'text/plain',
          note: r.sections + ' قسم و' + fmt(r.keys, 0) + ' مفتاح' +
            (r.duplicates ? '، و' + r.duplicates + ' مفتاح مكرر (آخر قيمة كسبت)' : '') +
            (r.ignored ? '، واتجاهل ' + r.ignored + ' سطر مش مفهوم' : '') +
            (r.flattened ? '، و' + r.flattened + ' قيمة متداخلة اتكتبت كنص JSON لأن INI مستوى واحد بس' : '') +
            '. كل قيم INI نصوص — الأرقام والمنطقيات مش بتتحول تلقائيًا.'
        });
      } },
    { id: 'log-file-analyzer', cat: 'files', name: 'محلّل ملفات السجل Log', desc: 'ارفع ملف سجل وحلّله: عدد الأخطاء والتحذيرات والمعلومات، النطاق الزمني، أكثر الرسائل تكرارًا، وعيّنة من أسطر الأخطاء.',
      keywords: 'log file analyzer errors warnings parse محلل ملفات سجل اخطاء تحذيرات تكرار',
      fields: [F('file', 'ملف السجل (حتى 5MB)', 'file',
          { wide: true, accept: '.log,.txt,text/plain',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان. راجع أي بيانات حساسة قبل مشاركة الناتج.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'log-report.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = logFileAnalyze(parts[0].text);
        var lines = ['الملف: ' + v.file.name, 'الأسطر: ' + fmt(r.lines, 0),
          'أخطاء: ' + fmt(r.levels.error, 0) + ' | تحذيرات: ' + fmt(r.levels.warn, 0) +
          ' | معلومات: ' + fmt(r.levels.info, 0) + ' | تصحيح: ' + fmt(r.levels.debug, 0) +
          ' | غير مصنفة: ' + fmt(r.levels.other, 0)];
        if (r.firstTimestamp) lines.push('النطاق الزمني الظاهر: ' + r.firstTimestamp + ' ← ' + r.lastTimestamp +
          ' (' + fmt(r.timestampedLines, 0) + ' سطر بتوقيت)');
        lines.push('', 'أكثر الرسائل تكرارًا (الأرقام والتواريخ موحّدة):');
        r.topMessages.forEach(function (m, i) { lines.push((i + 1) + '. ×' + fmt(m.count, 0) + ' — ' + m.message); });
        if (r.errorSamples.length) {
          lines.push('', 'عيّنة أسطر أخطاء (أول ' + r.errorSamples.length + '):');
          r.errorSamples.forEach(function (e) { lines.push('- ' + e); });
        }
        var text = lines.join('\n');
        ctx.renderPreview(null);
        ctx.setResult({
          text: text,
          blob: new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' }),
          filename: 'log-report.txt', mime: 'text/plain',
          note: fmt(r.uniqueMessages, 0) + ' رسالة مختلفة بعد توحيد الأرقام والتواريخ والمعرّفات. التصنيف بكلمات المستوى الشائعة (ERROR/WARN/INFO/DEBUG وخطأ/تحذير) — السجلات بصيغ غريبة ممكن تتصنف «غير مصنفة».'
        });
      } },
    { id: 'eml-headers-parser', cat: 'files', name: 'قارئ ترويسات إيميل EML (مبسّط)', desc: 'ارفع ملف إيميل .eml واقرأ ترويساته: من، إلى، الموضوع (حتى لو مشفر MIME)، التاريخ وعدد محطات الاستلام — من غير جسم الرسالة أو المرفقات.',
      keywords: 'eml headers parser email mime subject قارئ ترويسات ايميل موضوع مرسل ملف',
      fields: [F('file', 'ملف الإيميل .eml (حتى 5MB)', 'file',
          { wide: true, accept: '.eml,message/rfc822,text/plain',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان، وجسم الرسالة والمرفقات مش بتتفتح.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'eml-headers.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = emlHeadersParse(parts[0].text);
        var lines = [];
        if (r.subject) lines.push('الموضوع: ' + r.subject);
        if (r.from) lines.push('من: ' + r.from);
        if (r.to) lines.push('إلى: ' + r.to);
        if (r.cc) lines.push('نسخة: ' + r.cc);
        if (r.replyTo) lines.push('الرد إلى: ' + r.replyTo);
        if (r.date) lines.push('التاريخ: ' + r.date);
        if (r.messageId) lines.push('معرّف الرسالة: ' + r.messageId);
        lines.push('محطات الاستلام (Received): ' + r.receivedHops);
        lines.push('', 'كل الترويسات (' + r.count + '):');
        r.headers.forEach(function (h) { lines.push(h.name + ': ' + h.value); });
        var text = lines.join('\n');
        ctx.renderPreview(null);
        ctx.setResult({
          text: text,
          blob: new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' }),
          filename: 'eml-headers.txt', mime: 'text/plain',
          note: 'قارئ مبسّط للترويسات بس: بيفك ترميز MIME للموضوع والأسماء، لكن مش بيقرأ جسم الرسالة أو المرفقات ولا بيتحقق من توقيعات SPF/DKIM. الترويسات ممكن تكون مزوّرة — متعتمدش عليها لوحدها في تحقيق.'
        });
      } },
    { id: 'ics-events-parser', cat: 'files', name: 'قارئ أحداث تقويم ICS', desc: 'ارفع ملف تقويم .ics واعرض أحداثه مرتبة بالتاريخ: العنوان والبداية والنهاية والمكان والوصف، مع تنبيه للأحداث المتكررة.',
      keywords: 'ics calendar events parser ical قارئ احداث تقويم مواعيد اجتماعات',
      fields: [F('file', 'ملف التقويم .ics (حتى 5MB)', 'file',
          { wide: true, accept: '.ics,text/calendar,text/plain',
            fileNote: 'الملف بيتقرأ على جهازك بس — مش بيترفع لأي مكان.' })],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx, 'events.txt'); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var parts = await readTextFilesCached(ctx, [v.file]);
        if (token !== ctx.imageState._token) return;
        var r = icsEventsParse(parts[0].text);
        var lines = r.events.map(function (e, i) {
          var out = (i + 1) + '. ' + e.summary + '\n   البداية: ' + e.start +
            (e.end ? '\n   النهاية: ' + e.end : '') +
            (e.location ? '\n   المكان: ' + e.location : '') +
            (e.recurring ? '\n   حدث متكرر (RRULE) — المعروض أول موعد بس' : '') +
            (e.description ? '\n   ' + e.description.replace(/\n/g, '\n   ') : '');
          return out;
        });
        var text = lines.join('\n\n');
        ctx.renderPreview(null);
        ctx.setResult({
          text: text,
          blob: new Blob([text + '\n'], { type: 'text/plain;charset=utf-8' }),
          filename: 'events.txt', mime: 'text/plain',
          note: fmt(r.count, 0) + ' حدث مرتب بالتاريخ' +
            (r.recurring ? '، منها ' + r.recurring + ' متكرر' : '') +
            '. قارئ مبسّط: الأحداث المتكررة مش بتتفك لمواعيدها كلها، والأوقات المحلية بتتعرض زي ما هي في الملف (UTC مكتوب صراحة) من غير تحويل منطقة زمنية.'
        });
      } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'files', TOOLS: TOOLS, logic: {
    buildPdfFromJpegs, csvTsvConvert, mergeTexts, countDocumentText, jsonToYaml, parseYamlSimple, jsonYamlConvert, extractLinksEmails, bulkRenameList, formatFileInfo, formatBytesAr
, pdfInfoParse, mergeCsvFilesLogic, splitTextFileParts, jsonNestedToCsv, duplicateLinesInText, sha256HexOfBytes, compareExpectedHash, srtShift, vcfParse
, srtToPlainText, csvAudit, flParseCsvRaw, jsonToXml, htmlToPlainText, shrinkTextFile, splitCsvParts
, csvColumnExtract, csvRowFilter, jsonKeysPaths, srtVttConvert, iniJsonConvert, logFileAnalyze, emlHeadersParse, icsEventsParse
  } };
});
