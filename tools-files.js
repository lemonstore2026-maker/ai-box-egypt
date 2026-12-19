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
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'files', TOOLS: TOOLS, logic: {
    buildPdfFromJpegs, csvTsvConvert, mergeTexts, countDocumentText, jsonToYaml, parseYamlSimple, jsonYamlConvert, extractLinksEmails, bulkRenameList, formatFileInfo, formatBytesAr
  } };
});
