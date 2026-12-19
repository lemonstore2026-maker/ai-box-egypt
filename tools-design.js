/* AI BOX tools — category module: design. Lazy-loaded by tools.js core on first use.
   Classic script; registers into AIBOX_TOOL_MODULES. No network, no AI, no signup.
   User input is only ever written with textContent — never innerHTML. */
(function (root, factory) {
  var api = factory(root && root.AIBOX_HELPERS);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) {
    root.AIBOX_TOOL_MODULES = root.AIBOX_TOOL_MODULES || {};
    root.AIBOX_TOOL_MODULES['design'] = api;
  }
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';
  var err = H.err, needText = H.needText, num = H.num, fmt = H.fmt, graphemes = H.graphemes;
  var F = H.F, SEL = H.SEL, OPT = H.OPT;
  var slugify = H.slugify, htmlEntitiesEncode = H.htmlEntitiesEncode, htmlEntitiesDecode = H.htmlEntitiesDecode;
  var parseCsv = H.parseCsv, csvCell = H.csvCell, jsonParseFriendly = H.jsonParseFriendly;
  var secureRandomInt = H.secureRandomInt, capText = H.capText;

  /* ---- design ---- */
  function parseColor(input) {
    var s = String(input || '').trim().toLowerCase();
    var m;
    if ((m = /^#?([0-9a-f]{3})$/.exec(s))) {
      return { r: parseInt(m[1][0] + m[1][0], 16), g: parseInt(m[1][1] + m[1][1], 16), b: parseInt(m[1][2] + m[1][2], 16) };
    }
    if ((m = /^#?([0-9a-f]{6})$/.exec(s))) {
      return { r: parseInt(m[1].slice(0, 2), 16), g: parseInt(m[1].slice(2, 4), 16), b: parseInt(m[1].slice(4, 6), 16) };
    }
    if ((m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(s))) {
      return { r: +m[1], g: +m[2], b: +m[3] };
    }
    if ((m = /^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%/.exec(s))) {
      return hslToRgb(+m[1], +m[2] / 100, +m[3] / 100);
    }
    err('اللون غير مفهوم — اكتبه بصيغة #5B3B2A أو rgb(91,59,42) أو hsl(24,36%,29%).');
  }
  function rgbToHex(c) {
    return '#' + [c.r, c.g, c.b].map(function (v) {
      return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    }).join('').toUpperCase();
  }
  function rgbToHsl(c) {
    var r = c.r / 255, g = c.g / 255, b = c.b / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    function hue(t) {
      if (t < 0) t += 1; if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    if (s === 0) { var v = Math.round(l * 255); return { r: v, g: v, b: v }; }
    return { r: Math.round(hue(h + 1 / 3) * 255), g: Math.round(hue(h) * 255), b: Math.round(hue(h - 1 / 3) * 255) };
  }
  function colorConvert(input) {
    var c = parseColor(input), hsl = rgbToHsl(c);
    return {
      hex: rgbToHex(c),
      rgb: 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')',
      hsl: 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)',
      r: c.r, g: c.g, b: c.b, h: hsl.h, s: hsl.s, l: hsl.l
    };
  }
  function paletteGenerate(input, scheme) {
    var c = parseColor(input), hsl = rgbToHsl(c);
    var s = hsl.s / 100, l = hsl.l / 100, colors = [];
    function add(h, ss, ll) { colors.push(rgbToHex(hslToRgb(h, Math.max(0, Math.min(1, ss)), Math.max(0.06, Math.min(0.94, ll))))); }
    if (scheme === 'complementary') { add(hsl.h, s, l); add(hsl.h, s, l + 0.22); add(hsl.h + 180, s, l); add(hsl.h + 180, s, l - 0.16); add(hsl.h, Math.max(0.08, s - 0.25), 0.92); }
    else if (scheme === 'triadic') { add(hsl.h, s, l); add(hsl.h + 120, s, l); add(hsl.h + 240, s, l); add(hsl.h + 120, s, l + 0.2); add(hsl.h + 240, s, l - 0.16); }
    else if (scheme === 'monochrome') { [0.16, 0.3, 0.45, 0.62, 0.8].forEach(function (ll) { add(hsl.h, s, ll); }); }
    else { add(hsl.h - 40, s, l); add(hsl.h - 20, s, l + 0.08); add(hsl.h, s, l); add(hsl.h + 20, s, l + 0.08); add(hsl.h + 40, s, l); }
    return colors;
  }
  function gradientCss(c1, c2, c3, angle, useThird) {
    var a = Math.round(num(angle, 'الزاوية'));
    var stops = [rgbToHex(parseColor(c1)), rgbToHex(parseColor(c2))];
    if (useThird) stops.push(rgbToHex(parseColor(c3)));
    return 'background: linear-gradient(' + a + 'deg, ' + stops.join(', ') + ');';
  }
  function shadowCss(x, y, blur, spread, color, opacity) {
    var c = parseColor(color);
    var o = Math.max(0, Math.min(100, num(opacity, 'الشفافية'))) / 100;
    return 'box-shadow: ' + Math.round(num(x, 'الإزاحة الأفقية')) + 'px ' + Math.round(num(y, 'الإزاحة الرأسية')) + 'px ' +
      Math.max(0, Math.round(num(blur, 'التمويه'))) + 'px ' + Math.round(num(spread, 'الانتشار')) + 'px rgba(' +
      c.r + ', ' + c.g + ', ' + c.b + ', ' + fmt(o) + ');';
  }

  /* ---- design: contrast / radius / flex / mashrabiya / placeholder ---- */
  function relativeLuminance(c) {
    function channel(v) {
      var s = Math.max(0, Math.min(255, v)) / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
  }
  function contrastRatio(fg, bg) {
    var l1 = relativeLuminance(parseColor(fg));
    var l2 = relativeLuminance(parseColor(bg));
    var ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    return {
      ratio: Math.round(ratio * 100) / 100,
      aaNormal: ratio >= 4.5,
      aaLarge: ratio >= 3,
      aaaNormal: ratio >= 7,
      aaaLarge: ratio >= 4.5
    };
  }
  function clampPx(v, what, max) {
    return Math.max(0, Math.min(max, Math.round(num(v, what))));
  }
  function radiusCss(uniform, radius, tl, tr, br, bl) {
    if (uniform) return 'border-radius: ' + clampPx(radius, 'الانحناء', 200) + 'px;';
    return 'border-radius: ' + clampPx(tl, 'الزاوية العلوية اليسرى', 200) + 'px ' +
      clampPx(tr, 'الزاوية العلوية اليمنى', 200) + 'px ' +
      clampPx(br, 'الزاوية السفلية اليمنى', 200) + 'px ' +
      clampPx(bl, 'الزاوية السفلية اليسرى', 200) + 'px;';
  }
  function flexCss(direction, justify, align, wrap, gap) {
    var directions = ['row', 'row-reverse', 'column', 'column-reverse'];
    var justifies = ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'];
    var aligns = ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'];
    var wraps = ['nowrap', 'wrap', 'wrap-reverse'];
    if (directions.indexOf(direction) < 0) err('اختر اتجاه Flexbox صحيح.');
    if (justifies.indexOf(justify) < 0) err('اختر محاذاة أفقية (justify-content) صحيحة.');
    if (aligns.indexOf(align) < 0) err('اختر محاذاة رأسية (align-items) صحيحة.');
    if (wraps.indexOf(wrap) < 0) err('اختر طريقة الالتفاف (flex-wrap) صحيحة.');
    return [
      'display: flex;',
      'flex-direction: ' + direction + ';',
      'justify-content: ' + justify + ';',
      'align-items: ' + align + ';',
      'flex-wrap: ' + wrap + ';',
      'gap: ' + clampPx(gap, 'المسافة بين العناصر', 64) + 'px;'
    ].join('\n');
  }
  function mashrabiyaSvg(cell, bg, fg, accent, shape) {
    var c = Math.max(20, Math.min(120, Math.round(num(cell, 'حجم الخلية'))));
    var bgHex = rgbToHex(parseColor(bg));
    var fgHex = rgbToHex(parseColor(fg));
    var accentHex = rgbToHex(parseColor(accent));
    function n2(x) { return Math.round(x * 100) / 100; }
    var h = c / 2;
    var sw = Math.max(2, n2(c * 0.06));
    var inner = '';
    if (shape === 'squares') {
      var inset = n2(c * 0.09);
      var dInset = n2(c * 0.24);
      inner =
        '<rect x="' + inset + '" y="' + inset + '" width="' + n2(c - inset * 2) + '" height="' + n2(c - inset * 2) +
          '" fill="none" stroke="' + fgHex + '" stroke-width="' + sw + '"/>' +
        '<polygon points="' + h + ',' + dInset + ' ' + n2(c - dInset) + ',' + h + ' ' + h + ',' + n2(c - dInset) + ' ' + dInset + ',' + h +
          '" fill="' + accentHex + '"/>' +
        '<circle cx="' + h + '" cy="' + h + '" r="' + Math.max(2, n2(c * 0.08)) + '" fill="' + bgHex + '"/>';
    } else if (shape === 'diamonds') {
      var edge = Math.max(2, n2(c * 0.04));
      var iInset = n2(c * 0.27);
      inner =
        '<polygon points="' + h + ',' + edge + ' ' + n2(c - edge) + ',' + h + ' ' + h + ',' + n2(c - edge) + ' ' + edge + ',' + h +
          '" fill="none" stroke="' + fgHex + '" stroke-width="' + sw + '"/>' +
        '<polygon points="' + h + ',' + iInset + ' ' + n2(c - iInset) + ',' + h + ' ' + h + ',' + n2(c - iInset) + ' ' + iInset + ',' + h +
          '" fill="' + accentHex + '"/>' +
        '<circle cx="' + h + '" cy="' + h + '" r="' + Math.max(2, n2(c * 0.07)) + '" fill="' + fgHex + '"/>';
    } else if (shape === 'lattice') {
      var sq = n2(c * 0.16);
      inner =
        '<path d="M0 0L' + c + ' ' + c + 'M' + c + ' 0L0 ' + c + '" stroke="' + fgHex + '" stroke-width="' + sw + '"/>' +
        '<path d="M' + h + ' 0V' + c + 'M0 ' + h + 'H' + c + '" stroke="' + accentHex +
          '" stroke-width="' + Math.max(1.5, n2(c * 0.035)) + '"/>' +
        '<polygon points="' + h + ',' + n2(h - sq) + ' ' + n2(h + sq) + ',' + h + ' ' + h + ',' + n2(h + sq) + ' ' + n2(h - sq) + ',' + h +
          '" fill="' + accentHex + '"/>' +
        '<circle cx="0" cy="0" r="' + Math.max(2, n2(c * 0.09)) + '" fill="' + fgHex + '"/>' +
        '<circle cx="' + c + '" cy="0" r="' + Math.max(2, n2(c * 0.09)) + '" fill="' + fgHex + '"/>' +
        '<circle cx="0" cy="' + c + '" r="' + Math.max(2, n2(c * 0.09)) + '" fill="' + fgHex + '"/>' +
        '<circle cx="' + c + '" cy="' + c + '" r="' + Math.max(2, n2(c * 0.09)) + '" fill="' + fgHex + '"/>';
    } else {
      err('اختر شكل النمط: مربعات أو معيّنات أو شبكية.');
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">' +
      '<defs><pattern id="mashrabiya" width="' + c + '" height="' + c + '" patternUnits="userSpaceOnUse">' +
      '<rect width="' + c + '" height="' + c + '" fill="' + bgHex + '"/>' + inner +
      '</pattern></defs>' +
      '<rect width="480" height="480" fill="url(#mashrabiya)"/>' +
      '</svg>';
  }
  function placeholderDims(width, height) {
    var w = Math.round(num(width, 'العرض'));
    var h = Math.round(num(height, 'الارتفاع'));
    if (w < 1 || w > 4000 || h < 1 || h > 4000) {
      err('العرض والارتفاع لازم يكونوا بين 1 و4000 بكسل.');
    }
    return { width: w, height: h };
  }
    /* ---- design batch 200: pure logic ---- */
  function positiveDim(v, what) {
    var n = Math.round(num(v, what));
    if (n < 1) err(what + ' لازم يكون أكبر من صفر.');
    return n;
  }
  function formatBytesAr(n) {
    var v = Number(n);
    if (!isFinite(v) || v < 0) err('حجم الملف غير صالح.');
    if (v < 1024) return fmt(v, 0) + ' بايت';
    if (v < 1024 * 1024) return fmt(v / 1024, 1) + ' KB';
    if (v < 1024 * 1024 * 1024) return fmt(v / 1024 / 1024, 2) + ' MB';
    return fmt(v / 1024 / 1024 / 1024, 2) + ' GB';
  }
  function watermarkPoint(position, width, height, pad) {
    var w = positiveDim(width, 'عرض الصورة'), h = positiveDim(height, 'ارتفاع الصورة');
    var p = Math.max(0, Math.round(num(pad == null ? 24 : pad, 'الهامش')));
    var map = {
      'top-right': { x: w - p, y: p, align: 'right', baseline: 'top' },
      'top-left': { x: p, y: p, align: 'left', baseline: 'top' },
      'bottom-right': { x: w - p, y: h - p, align: 'right', baseline: 'bottom' },
      'bottom-left': { x: p, y: h - p, align: 'left', baseline: 'bottom' },
      'center': { x: w / 2, y: h / 2, align: 'center', baseline: 'middle' }
    };
    if (!map[position]) err('اختر موضع العلامة المائية من القائمة.');
    return map[position];
  }
  function collageLayout(items, columns, columnWidth, gap) {
    if (!Array.isArray(items) || !items.length) err('اختر صورة واحدة على الأقل للتجميع.');
    if (items.length > 30) err('الحد الأقصى 30 صورة في التجميع الواحد.');
    var cols = Math.round(num(columns, 'عدد الأعمدة'));
    if (cols < 1 || cols > 6) err('عدد الأعمدة لازم يكون بين 1 و6.');
    var colW = positiveDim(columnWidth, 'عرض العمود');
    var g = Math.max(0, Math.min(200, Math.round(num(gap == null ? 12 : gap, 'الفجوة'))));
    var heights = [];
    for (var i = 0; i < cols; i++) heights.push(g);
    var positions = items.map(function (item) {
      var iw = positiveDim(item && item.width, 'عرض صورة في التجميع');
      var ih = positiveDim(item && item.height, 'ارتفاع صورة في التجميع');
      var col = 0;
      for (var c = 1; c < cols; c++) if (heights[c] < heights[col]) col = c;
      var h = Math.max(1, Math.round(colW * ih / iw));
      var pos = { x: g + col * (colW + g), y: heights[col], width: colW, height: h, column: col };
      heights[col] += h + g;
      return pos;
    });
    return { width: cols * colW + (cols + 1) * g, height: Math.max.apply(null, heights), positions: positions };
  }
  function alphaForColorDistance(distance, tolerance, feather) {
    var d = num(distance, 'مسافة اللون');
    var t = num(tolerance, 'السماحية');
    var f = feather == null ? 0 : num(feather, 'تنعيم الحواف');
    if (d < 0 || t < 0 || t > 441 || f < 0 || f > 200) err('قيم إزالة الخلفية خارج النطاق المسموح.');
    if (d <= t) return 0;
    if (!f || d >= t + f) return 1;
    return (d - t) / f;
  }
  function batchCompressedName(name, format) {
    var exts = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };
    if (!exts[format]) err('اختر صيغة ضغط صحيحة: JPEG أو WebP أو PNG.');
    var base = String(name || 'image').split(/[\\/]/).pop().replace(/\.[^.]*$/, '').trim() || 'image';
    return base + '-compressed.' + exts[format];
  }
  function frameCanvasSize(width, height, thickness) {
    var w = positiveDim(width, 'عرض الصورة'), h = positiveDim(height, 'ارتفاع الصورة');
    var t = Math.round(num(thickness, 'سمك الإطار'));
    if (t < 0 || t > 400) err('سمك الإطار لازم يكون بين 0 و400 بكسل.');
    return { width: w + t * 2, height: h + t * 2, thickness: t };
  }
  function quoteCardSize(format) {
    if (format === 'square') return { width: 1080, height: 1080 };
    if (format === 'story') return { width: 1080, height: 1920 };
    if (format === 'landscape') return { width: 1200, height: 630 };
    err('اختر مقاس بطاقة الاقتباس: مربع أو ستوري أو أفقي.');
  }
  function centerCropRect(srcW, srcH, targetW, targetH) {
    var sw = positiveDim(srcW, 'عرض الصورة الأصلية'), sh = positiveDim(srcH, 'ارتفاع الصورة الأصلية');
    var tw = positiveDim(targetW, 'العرض المستهدف'), th = positiveDim(targetH, 'الارتفاع المستهدف');
    var target = tw / th, src = sw / sh, w, h;
    if (src > target) { h = sh; w = Math.round(sh * target); }
    else { w = sw; h = Math.round(sw / target); }
    w = Math.max(1, Math.min(sw, w)); h = Math.max(1, Math.min(sh, h));
    return { x: Math.round((sw - w) / 2), y: Math.round((sh - h) / 2), width: w, height: h };
  }
  var SOCIAL_SIZES = [
    { platform: 'instagram', platformName: 'إنستجرام', label: 'بوست مربع', width: 1080, height: 1080 },
    { platform: 'instagram', platformName: 'إنستجرام', label: 'بوست بورتريه', width: 1080, height: 1350 },
    { platform: 'instagram', platformName: 'إنستجرام', label: 'ستوري / ريلز', width: 1080, height: 1920 },
    { platform: 'facebook', platformName: 'فيسبوك', label: 'بوست / رابط', width: 1200, height: 630 },
    { platform: 'facebook', platformName: 'فيسبوك', label: 'صورة غلاف', width: 1640, height: 924 },
    { platform: 'x', platformName: 'X (تويتر)', label: 'صورة بوست', width: 1600, height: 900 },
    { platform: 'x', platformName: 'X (تويتر)', label: 'هيدر الحساب', width: 1500, height: 500 },
    { platform: 'youtube', platformName: 'يوتيوب', label: 'صورة مصغرة', width: 1280, height: 720 },
    { platform: 'youtube', platformName: 'يوتيوب', label: 'بانر القناة', width: 2560, height: 1440 },
    { platform: 'linkedin', platformName: 'لينكدإن', label: 'صورة بوست', width: 1200, height: 627 },
    { platform: 'linkedin', platformName: 'لينكدإن', label: 'صورة غلاف', width: 1584, height: 396 },
    { platform: 'tiktok', platformName: 'تيك توك', label: 'فيديو رأسي', width: 1080, height: 1920 }
  ];
  function socialSizesText(platform) {
    var wanted = String(platform || 'all');
    var rows = SOCIAL_SIZES.filter(function (s) { return wanted === 'all' || s.platform === wanted; });
    if (!rows.length) err('اختر منصة صحيحة من القائمة.');
    var lines = ['مرجع مقاسات صور السوشيال ميديا (بالبكسل)', ''];
    var last = '';
    rows.forEach(function (s) {
      if (s.platformName !== last) { lines.push(s.platformName + ':'); last = s.platformName; }
      lines.push('  - ' + s.label + ': ' + s.width + '×' + s.height);
    });
    lines.push('', 'ملحوظة: المنصات بتغيّر مقاساتها من وقت للتاني — راجع إرشادات المنصة لو النشر حساس.');
    return lines.join('\n');
  }
  function cssPatternCss(type, fg, bg, size) {
    var f = rgbToHex(parseColor(fg)), b = rgbToHex(parseColor(bg));
    var s = Math.round(num(size, 'حجم النمط'));
    if (s < 4 || s > 200) err('حجم النمط لازم يكون بين 4 و200 بكسل.');
    var half = Math.round(s / 2 * 100) / 100;
    var image;
    if (type === 'dots') image = 'radial-gradient(circle, ' + f + ' ' + Math.max(1, Math.round(s * 0.12)) + 'px, transparent ' + Math.max(1.5, Math.round(s * 0.14 * 10) / 10) + 'px)';
    else if (type === 'grid') image = 'linear-gradient(' + f + ' 1px, transparent 1px), linear-gradient(90deg, ' + f + ' 1px, transparent 1px)';
    else if (type === 'diagonal') image = 'repeating-linear-gradient(45deg, ' + f + ' 0 2px, transparent 2px ' + s + 'px)';
    else if (type === 'checker') image = 'conic-gradient(' + f + ' 25%, transparent 0 50%, ' + f + ' 0 75%, transparent 0)';
    else err('اختر نمطًا صحيحًا: نقط أو شبكة أو خطوط قطرية أو مربعات.');
    var bgSize = type === 'diagonal' ? 'auto' : s + 'px ' + s + 'px';
    if (type === 'checker') bgSize = s * 2 + 'px ' + s * 2 + 'px';
    var css = '.pattern {\n  background-color: ' + b + ';\n  background-image: ' + image + ';\n  background-size: ' + bgSize + ';\n}';
    return { css: css, background: b + ' ' + image + ' 0 0 / ' + bgSize, size: s, half: half };
  }
  function svgShapeSvg(shape, size, fill, stroke, strokeWidth, param) {
    var s = Math.round(num(size, 'حجم الشكل'));
    if (s < 16 || s > 2000) err('حجم الشكل لازم يكون بين 16 و2000 بكسل.');
    var f = rgbToHex(parseColor(fill)), st = rgbToHex(parseColor(stroke || fill));
    var sw = Math.max(0, Math.min(20, num(strokeWidth == null ? 0 : strokeWidth, 'سمك الحد')));
    var p = param == null ? 5 : num(param, 'البارامتر الإضافي');
    function n2(x) { return Math.round(x * 100) / 100; }
    var body = '';
    var attrs = ' fill="' + f + '"' + (sw > 0 ? ' stroke="' + st + '" stroke-width="' + sw + '" stroke-linejoin="round"' : '');
    if (shape === 'star') {
      var points = Math.round(p);
      if (points < 3 || points > 12) err('عدد رؤوس النجمة لازم يكون بين 3 و12.');
      var pts = [];
      for (var i = 0; i < points * 2; i++) {
        var r = i % 2 === 0 ? 46 : 19;
        var a = -Math.PI / 2 + i * Math.PI / points;
        pts.push(n2(50 + r * Math.cos(a)) + ',' + n2(50 + r * Math.sin(a)));
      }
      body = '<polygon points="' + pts.join(' ') + '"' + attrs + '/>';
    } else if (shape === 'heart') {
      var scale = Math.max(0.6, Math.min(1.05, p / 10));
      body = '<path transform="translate(50 52) scale(' + n2(scale) + ') translate(-50 -52)" d="M50 86C20 62 8 44 8 29 8 16 18 8 29 8c8 0 16 5 21 13 5-8 13-13 21-13 11 0 21 8 21 21 0 15-12 33-42 57Z"' + attrs + '/>';
    } else if (shape === 'wave') {
      var amp = Math.max(4, Math.min(40, p));
      body = '<path d="M0 ' + n2(55 - amp / 2) + 'C18 ' + n2(55 - amp) + ' 32 ' + n2(55 + amp) + ' 50 ' + n2(55 - amp / 2) +
        'C68 ' + n2(55 - amp) + ' 82 ' + n2(55 + amp) + ' 100 ' + n2(55 - amp / 2) + 'L100 100L0 100Z"' + attrs + '/>';
    } else if (shape === 'hexagon') {
      var rot = Math.max(0, Math.min(60, p)) * Math.PI / 180, hp = [];
      for (var j = 0; j < 6; j++) {
        var ha = rot + j * Math.PI / 3;
        hp.push(n2(50 + 45 * Math.cos(ha)) + ',' + n2(50 + 45 * Math.sin(ha)));
      }
      body = '<polygon points="' + hp.join(' ') + '"' + attrs + '/>';
    } else if (shape === 'bubble') {
      var tail = Math.max(6, Math.min(35, p));
      body = '<path d="M14 12h72a8 8 0 0 1 8 8v42a8 8 0 0 1-8 8H42l-18 ' + n2(tail) + 'V70H14a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8Z"' + attrs + '/>';
    } else {
      err('اختر شكلًا صحيحًا: نجمة أو قلب أو موجة أو سداسي أو فقاعة كلام.');
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 100 100">' + body + '</svg>';
  }
  function colorShades(input, count) {
    var c = parseColor(input), hsl = rgbToHsl(c);
    var n = Math.round(num(count, 'عدد الدرجات'));
    if (n < 3 || n > 21) err('عدد الدرجات لازم يكون بين 3 و21.');
    var baseHex = rgbToHex(c), out = [], nearest = 0, nearestDiff = Infinity;
    for (var i = 0; i < n; i++) {
      var l = 0.94 - (0.94 - 0.08) * i / (n - 1);
      if (Math.abs(l - hsl.l / 100) < nearestDiff) { nearestDiff = Math.abs(l - hsl.l / 100); nearest = i; }
      out.push(rgbToHex(hslToRgb(hsl.h, hsl.s / 100, l)));
    }
    out[nearest] = baseHex;
    return out.filter(function (hex, idx) { return out.indexOf(hex) === idx; });
  }
  function gcd2(a, b) { return b ? gcd2(b, a % b) : a; }
  function imageInfoText(info) {
    if (!info) err('اختر صورة الأول.');
    var w = positiveDim(info.width, 'عرض الصورة'), h = positiveDim(info.height, 'ارتفاع الصورة');
    var g = gcd2(w, h);
    var lines = [
      'اسم الملف: ' + (info.name || '—'),
      'الأبعاد: ' + w + '×' + h + ' بكسل',
      'نسبة العرض للارتفاع: ' + (w / g) + ':' + (h / g) + ' (' + fmt(w / h) + ')',
      'الاتجاه: ' + (w > h ? 'أفقي' : w < h ? 'رأسي' : 'مربع'),
      'عدد البكسلات: ' + fmt(w * h / 1000000) + ' ميجابكسل'
    ];
    if (info.size != null) lines.push('حجم الملف: ' + formatBytesAr(info.size));
    if (info.type) lines.push('نوع الملف (MIME): ' + info.type);
    return lines.join('\n');
  }
  function pixelateRect(width, height, mode, xPct, yPct, wPct, hPct) {
    var w = positiveDim(width, 'عرض الصورة'), h = positiveDim(height, 'ارتفاع الصورة');
    if (mode === 'full') return { x: 0, y: 0, width: w, height: h };
    if (mode !== 'region') err('اختر تمويه الصورة كلها أو منطقة منها.');
    var x = num(xPct, 'بداية المنطقة أفقيًا'), y = num(yPct, 'بداية المنطقة رأسيًا');
    var rw = num(wPct, 'عرض المنطقة'), rh = num(hPct, 'ارتفاع المنطقة');
    if (x < 0 || x >= 100 || y < 0 || y >= 100 || rw <= 0 || rh <= 0) {
      err('نسب المنطقة لازم تكون بداية بين 0 و99 وحجم أكبر من صفر.');
    }
    var px = Math.floor(w * x / 100), py = Math.floor(h * y / 100);
    return {
      x: px, y: py,
      width: Math.max(1, Math.min(w - px, Math.round(w * rw / 100))),
      height: Math.max(1, Math.min(h - py, Math.round(h * rh / 100)))
    };
  }
  function memeFontSize(width, percent) {
    var w = positiveDim(width, 'عرض الصورة');
    var p = num(percent == null ? 8 : percent, 'حجم خط الميم');
    if (p < 3 || p > 20) err('حجم خط الميم لازم يكون بين 3% و20% من عرض الصورة.');
    return Math.max(14, Math.round(w * p / 100));
  }

  /* ---- design batch 200: browser-only canvas helpers ---- */
  function emptyCustom(ctx, filename) {
    ctx.setResult({ text: '', blob: null, filename: filename || 'result.txt', mime: 'text/plain' });
    ctx.renderPreview(null);
  }
  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  function roundedPath(c, x, y, w, h, r) {
    var rr = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y); c.quadraticCurveTo(x + w, y, x + w, y + rr);
    c.lineTo(x + w, y + h - rr); c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    c.lineTo(x + rr, y + h); c.quadraticCurveTo(x, y + h, x, y + h - rr);
    c.lineTo(x, y + rr); c.quadraticCurveTo(x, y, x + rr, y);
    c.closePath();
  }
  function wrapCanvasLines(c, text, maxWidth) {
    var words = String(text || '').trim().split(/\s+/).filter(Boolean);
    var lines = [], line = '';
    words.forEach(function (word) {
      var trial = line ? line + ' ' + word : word;
      if (c.measureText(trial).width <= maxWidth || !line) line = trial;
      else { lines.push(line); line = word; }
    });
    if (line) lines.push(line);
    return lines;
  }
  function drawCover(c, img, x, y, w, h) {
    var rect = centerCropRect(img.naturalWidth, img.naturalHeight, w, h);
    c.drawImage(img, rect.x, rect.y, rect.width, rect.height, x, y, w, h);
  }
  function singleImage(ctx, v, draw) {
    if (!v.file) {
      ctx.imageState.file = null; ctx.imageState.bitmap = null; ctx.imageState.fileSize = null;
      emptyCustom(ctx);
      return;
    }
    if (v.file !== ctx.imageState.file) {
      ctx.imageState.file = v.file;
      ctx.imageState.bitmap = null;
      ctx.loadImageFile(v.file, function () { draw(ctx.imageState.bitmap, ctx.values()); });
    } else if (ctx.imageState.bitmap) {
      draw(ctx.imageState.bitmap, v);
    }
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
  /* ---- design batch 300: pure logic ---- */
  function cleanLine(v, what, max, required) {
    var s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (required && !s) err('اكتب ' + what + ' الأول.');
    if (s.length > (max || 120)) err(what + ' طويل زيادة — الحد الأقصى ' + (max || 120) + ' حرف.');
    return s;
  }
  function hasArabic(s) { return /[\u0600-\u06FF]/.test(String(s || '')); }

  /* simple original stroke icons on a 24x24 grid, drawn for this tool */
  var SVG_ICON_PATHS = {
    home: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6.5 9.8V20h11V9.8"/><path d="M10 20v-5h4v5"/>',
    heart: '<path d="M12 20s-7.5-4.6-9.3-9C1.4 7.6 3.4 4.5 6.6 4.5c2 0 3.9 1.1 5.4 3 1.5-1.9 3.4-3 5.4-3 3.2 0 5.2 3.1 3.9 6.5C19.5 15.4 12 20 12 20Z"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9Z"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
    phone: '<path d="M5 3.5h4l1.5 5-2.5 2a13 13 0 0 0 5.5 5.5l2-2.5 5 1.5v4c0 .8-.7 1.5-1.5 1.4C10.6 19.6 4.4 13.4 3.6 5 3.5 4.2 4.2 3.5 5 3.5Z"/>',
    camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7 10 4h4l1.5 3"/><circle cx="12" cy="13.5" r="3.6"/>',
    download: '<path d="M12 3.5v11M7 10l5 5 5-5"/><path d="M4 19.5h16"/>',
    check: '<path d="m4.5 12.5 5 5L19.5 6.5"/>',
    'arrow-right': '<path d="M4 12h15M13.5 6l6 6-6 6"/>',
    bell: '<path d="M6 16.5v-5a6 6 0 0 1 12 0v5l1.5 3h-15Z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    pin: '<path d="M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2.4"/>',
    play: '<path d="M7 4.5v15l13-7.5Z"/>',
    cart: '<path d="M3 4h2.5l2.2 11h10.5l2-8H7"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
    edit: '<path d="M4 20h4.5L20 8.5a2.1 2.1 0 0 0-3-3L5.5 17Z"/><path d="m14.5 7 3 3"/>'
  };
  var SVG_ICON_NAMES = Object.keys(SVG_ICON_PATHS);
  function svgIconSvg(icon, color, size, strokeWidth) {
    if (!SVG_ICON_PATHS[icon]) err('اختر أيقونة صحيحة من القائمة.');
    var hex = rgbToHex(parseColor(color));
    var s = Math.round(num(size == null ? 48 : size, 'حجم الأيقونة'));
    if (s < 12 || s > 1024) err('حجم الأيقونة لازم يكون بين 12 و1024 بكسل.');
    var sw = num(strokeWidth == null ? 2 : strokeWidth, 'سمك الخط');
    if (sw < 0.5 || sw > 4) err('سمك الخط لازم يكون بين 0.5 و4.');
    sw = Math.round(sw * 10) / 10;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="' +
      hex + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round">' + SVG_ICON_PATHS[icon] + '</svg>';
  }

  function businessCardData(name, title, company, phone, email, website, template) {
    var templates = ['classic', 'modern', 'minimal'];
    if (templates.indexOf(template) < 0) err('اختر قالب بطاقة أعمال صحيح: كلاسيك أو عصري أو بسيط.');
    var data = {
      width: 1050, height: 600, template: template,
      name: cleanLine(name, 'الاسم', 60, true),
      title: cleanLine(title, 'المسمى الوظيفي', 70),
      company: cleanLine(company, 'اسم الشركة أو العلامة', 70),
      contacts: [cleanLine(phone, 'رقم الهاتف', 40), cleanLine(email, 'البريد الإلكتروني', 70),
        cleanLine(website, 'الموقع أو حساب التواصل', 80)].filter(Boolean)
    };
    if (data.contacts.length > 3) err('بيانات التواصل كتيرة على بطاقة واحدة.');
    return data;
  }
  function bookCoverData(title, author, subtitle, format, template) {
    var sizes = { book: { width: 1600, height: 2400 }, post: { width: 1080, height: 1350 }, square: { width: 1080, height: 1080 } };
    if (!sizes[format]) err('اختر مقاس الغلاف: كتاب أو منشور أو مربع.');
    if (['bands', 'circle', 'frame'].indexOf(template) < 0) err('اختر قالب غلاف صحيح: أشرطة أو دائرة أو إطار.');
    return {
      width: sizes[format].width, height: sizes[format].height, format: format, template: template,
      title: cleanLine(title, 'عنوان الكتاب أو المنشور', 120, true),
      author: cleanLine(author, 'اسم المؤلف', 70),
      subtitle: cleanLine(subtitle, 'العنوان الفرعي', 140)
    };
  }

  function checkPixels(data, width, height) {
    var w = positiveDim(width, 'عرض الصورة'), h = positiveDim(height, 'ارتفاع الصورة');
    if (w * h > 25000000) err('الصورة كبيرة زيادة على المعالجة دي — صغّرها الأول (الحد 25 مليون بكسل).');
    if (!data || data.length !== w * h * 4) err('بيانات بكسلات الصورة غير مكتملة.');
    return { width: w, height: h };
  }
  function sharpenKernel(strength) {
    var s = num(strength == null ? 45 : strength, 'قوة تحسين الحدة');
    if (s < 0 || s > 100) err('قوة تحسين الحدة لازم تكون بين 0 و100.');
    var k = s / 50, nk = k ? -k : 0;
    return [0, nk, 0, nk, 1 + 4 * k, nk, 0, nk, 0];
  }
  function convolvePixels(data, width, height, kernel) {
    var d = checkPixels(data, width, height), w = d.width, h = d.height;
    if (!kernel || kernel.length !== 9 || kernel.some(function (v) { return !isFinite(Number(v)); })) {
      err('مصفوفة الفلتر (Kernel) لازم تكون 9 أرقام صالحة.');
    }
    var out = new Uint8ClampedArray(data.length);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var idx = (y * w + x) * 4;
        for (var ch = 0; ch < 3; ch++) {
          var sum = 0, ki = 0;
          for (var dy = -1; dy <= 1; dy++) {
            var yy = Math.max(0, Math.min(h - 1, y + dy));
            for (var dx = -1; dx <= 1; dx++, ki++) {
              var xx = Math.max(0, Math.min(w - 1, x + dx));
              sum += data[(yy * w + xx) * 4 + ch] * Number(kernel[ki]);
            }
          }
          out[idx + ch] = sum;
        }
        out[idx + 3] = data[idx + 3];
      }
    }
    return out;
  }
  function denoisePixels(data, width, height, method, strength) {
    var d = checkPixels(data, width, height), w = d.width, h = d.height;
    if (method !== 'median' && method !== 'blur') err('اختر طريقة تقليل الضوضاء: وسيط (Median) أو تمويه خفيف.');
    var s = num(strength == null ? 60 : strength, 'قوة تقليل الضوضاء');
    if (s < 0 || s > 100) err('قوة تقليل الضوضاء لازم تكون بين 0 و100.');
    var blend = s / 100;
    var out = new Uint8ClampedArray(data.length);
    var vals = new Array(9);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var idx = (y * w + x) * 4;
        for (var ch = 0; ch < 3; ch++) {
          var n = 0, sum = 0;
          for (var dy = -1; dy <= 1; dy++) {
            var yy = Math.max(0, Math.min(h - 1, y + dy));
            for (var dx = -1; dx <= 1; dx++) {
              var xx = Math.max(0, Math.min(w - 1, x + dx));
              var v = data[(yy * w + xx) * 4 + ch];
              vals[n++] = v; sum += v;
            }
          }
          var filtered;
          if (method === 'median') {
            var sorted = vals.slice().sort(function (a, b) { return a - b; });
            filtered = sorted[4];
          } else filtered = sum / 9;
          out[idx + ch] = data[idx + ch] * (1 - blend) + filtered * blend;
        }
        out[idx + 3] = data[idx + 3];
      }
    }
    return out;
  }
  function selectiveColorPixels(data, width, height, target, tolerance, feather) {
    var d = checkPixels(data, width, height);
    var t = parseColor(target);
    var tol = num(tolerance == null ? 70 : tolerance, 'تسامح اللون');
    var fe = num(feather == null ? 40 : feather, 'تنعيم الانتقال');
    if (tol < 0 || tol > 300) err('تسامح اللون لازم يكون بين 0 و300.');
    if (fe < 0 || fe > 200) err('تنعيم الانتقال لازم يكون بين 0 و200.');
    var out = new Uint8ClampedArray(data.length), kept = 0, total = d.width * d.height;
    for (var i = 0; i < data.length; i += 4) {
      var r = data[i], g = data[i + 1], b = data[i + 2];
      var gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      var dist = Math.sqrt((r - t.r) * (r - t.r) + (g - t.g) * (g - t.g) + (b - t.b) * (b - t.b));
      var keep;
      if (dist <= tol) keep = 1;
      else if (!fe || dist >= tol + fe) keep = 0;
      else keep = 1 - (dist - tol) / fe;
      if (keep > 0.5) kept++;
      out[i] = gray + (r - gray) * keep;
      out[i + 1] = gray + (g - gray) * keep;
      out[i + 2] = gray + (b - gray) * keep;
      out[i + 3] = data[i + 3];
    }
    return { data: out, keptPercent: Math.round(kept / total * 1000) / 10, targetHex: rgbToHex(t) };
  }
  function histogramData(data, width, height) {
    var d = checkPixels(data, width, height), total = d.width * d.height;
    var bins = { r: new Array(256).fill(0), g: new Array(256).fill(0), b: new Array(256).fill(0), lum: new Array(256).fill(0) };
    var sums = { r: 0, g: 0, b: 0, lum: 0 };
    for (var i = 0; i < data.length; i += 4) {
      var r = data[i], g = data[i + 1], b = data[i + 2];
      var lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      bins.r[r]++; bins.g[g]++; bins.b[b]++; bins.lum[lum]++;
      sums.r += r; sums.g += g; sums.b += b; sums.lum += lum;
    }
    function avg(v) { return Math.round(v / total * 10) / 10; }
    var maxBin = 0;
    ['r', 'g', 'b', 'lum'].forEach(function (k) {
      bins[k].forEach(function (v) { if (v > maxBin) maxBin = v; });
    });
    return {
      bins: bins, total: total, maxBin: maxBin,
      averages: { r: avg(sums.r), g: avg(sums.g), b: avg(sums.b), lum: avg(sums.lum) }
    };
  }
  function histogramText(stats) {
    if (!stats || !stats.averages) err('مفيش بيانات هيستوجرام لسه — اختر صورة الأول.');
    var a = stats.averages;
    var tone = a.lum < 85 ? 'الصورة غامقة عمومًا' : a.lum > 170 ? 'الصورة فاتحة عمومًا' : 'إضاءة الصورة متوسطة عمومًا';
    return [
      'متوسط الأحمر (R): ' + a.r + ' / 255',
      'متوسط الأخضر (G): ' + a.g + ' / 255',
      'متوسط الأزرق (B): ' + a.b + ' / 255',
      'متوسط السطوع: ' + a.lum + ' / 255 — ' + tone + '.',
      'عدد البكسلات المحللة: ' + fmt(stats.total, 0)
    ].join('\n');
  }
  function dominantColors(data, width, height, count) {
    var d = checkPixels(data, width, height);
    var n = Math.round(num(count == null ? 6 : count, 'عدد الألوان'));
    if (n < 1 || n > 12) err('عدد الألوان المهيمنة لازم يكون بين 1 و12.');
    var buckets = {};
    var total = 0;
    for (var i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 16) continue;
      var key = (data[i] >> 4) + ',' + (data[i + 1] >> 4) + ',' + (data[i + 2] >> 4);
      var bk = buckets[key] || (buckets[key] = { count: 0, r: 0, g: 0, b: 0 });
      bk.count++; bk.r += data[i]; bk.g += data[i + 1]; bk.b += data[i + 2];
      total++;
    }
    if (!total) err('الصورة كلها شفافة تقريبًا — مفيش ألوان نستخرجها.');
    return Object.keys(buckets).map(function (key) {
      var bk = buckets[key];
      var c = { r: Math.round(bk.r / bk.count), g: Math.round(bk.g / bk.count), b: Math.round(bk.b / bk.count) };
      return { hex: rgbToHex(c), r: c.r, g: c.g, b: c.b, count: bk.count,
        percent: Math.round(bk.count / total * 1000) / 10 };
    }).sort(function (a, b) { return b.count - a.count; }).slice(0, n);
  }

  function cssGridCss(columns, rows, columnGap, rowGap) {
    var cols = Math.round(num(columns, 'عدد الأعمدة'));
    var rws = Math.round(num(rows, 'عدد الصفوف'));
    if (cols < 1 || cols > 12) err('عدد الأعمدة لازم يكون بين 1 و12.');
    if (rws < 1 || rws > 12) err('عدد الصفوف لازم يكون بين 1 و12.');
    var cg = clampPx(columnGap == null ? 16 : columnGap, 'فجوة الأعمدة', 200);
    var rg = clampPx(rowGap == null ? cg : rowGap, 'فجوة الصفوف', 200);
    var css = ['.grid {', '  display: grid;',
      '  grid-template-columns: repeat(' + cols + ', 1fr);',
      '  grid-template-rows: repeat(' + rws + ', 1fr);',
      '  column-gap: ' + cg + 'px;', '  row-gap: ' + rg + 'px;', '}'].join('\n');
    return { css: css, columns: cols, rows: rws, columnGap: cg, rowGap: rg, items: cols * rws };
  }
  function cssAnimationCss(type, durationMs, iterations, timing) {
    var framesMap = {
      fade: { name: 'fade-in', frames: [{ opacity: '0' }, { opacity: '1' }],
        cssFrames: ['  from { opacity: 0; }', '  to { opacity: 1; }'] },
      slide: { name: 'slide-up', frames: [{ transform: 'translateY(40px)', opacity: '0' }, { transform: 'translateY(0)', opacity: '1' }],
        cssFrames: ['  from { transform: translateY(40px); opacity: 0; }', '  to { transform: translateY(0); opacity: 1; }'] },
      bounce: { name: 'bounce-soft',
        frames: [{ transform: 'translateY(0)' }, { transform: 'translateY(-36px)' }, { transform: 'translateY(0)' },
          { transform: 'translateY(-16px)' }, { transform: 'translateY(0)' }],
        cssFrames: ['  0%, 100% { transform: translateY(0); }', '  35% { transform: translateY(-36px); }',
          '  55% { transform: translateY(0); }', '  75% { transform: translateY(-16px); }'] },
      zoom: { name: 'zoom-in', frames: [{ transform: 'scale(0.6)', opacity: '0' }, { transform: 'scale(1)', opacity: '1' }],
        cssFrames: ['  from { transform: scale(0.6); opacity: 0; }', '  to { transform: scale(1); opacity: 1; }'] }
    };
    if (!framesMap[type]) err('اختر نوع حركة صحيح: ظهور أو انزلاق أو قفز أو تكبير.');
    var dur = Math.round(num(durationMs == null ? 900 : durationMs, 'مدة الحركة'));
    if (dur < 100 || dur > 10000) err('مدة الحركة لازم تكون بين 100 و10000 مللي ثانية.');
    var timings = ['ease', 'linear', 'ease-in', 'ease-out', 'ease-in-out'];
    if (timings.indexOf(timing) < 0) err('اختر توقيت حركة صحيح (Timing).');
    var iter;
    if (iterations === 'infinite') iter = 'infinite';
    else {
      var it = Math.round(num(iterations == null ? 1 : iterations, 'عدد مرات التكرار'));
      if (it < 1 || it > 20) err('عدد مرات التكرار لازم يكون بين 1 و20 أو لا نهائي.');
      iter = String(it);
    }
    var f = framesMap[type];
    var css = ['@keyframes ' + f.name + ' {'].concat(f.cssFrames).concat(['}', '',
      '.animated {',
      '  animation: ' + f.name + ' ' + dur + 'ms ' + timing + ' ' + iter + ';',
      '}']).join('\n');
    return { css: css, name: f.name, frames: f.frames, durationMs: dur, timing: timing,
      iterations: iter === 'infinite' ? Infinity : Number(iter) };
  }
  function cssClipPathCss(shape, param) {
    var p = param == null ? 5 : num(param, 'بارامتر الشكل');
    function pt(x, y) { return (Math.round(x * 10) / 10) + '% ' + (Math.round(y * 10) / 10) + '%'; }
    var clip;
    if (shape === 'triangle') clip = 'polygon(' + pt(50, 0) + ', ' + pt(100, 100) + ', ' + pt(0, 100) + ')';
    else if (shape === 'diamond') clip = 'polygon(' + pt(50, 0) + ', ' + pt(100, 50) + ', ' + pt(50, 100) + ', ' + pt(0, 50) + ')';
    else if (shape === 'hexagon') {
      var hp = [];
      for (var i = 0; i < 6; i++) {
        var a = Math.PI / 3 * i - Math.PI / 2;
        hp.push(pt(50 + 50 * Math.cos(a), 50 + 50 * Math.sin(a)));
      }
      clip = 'polygon(' + hp.join(', ') + ')';
    } else if (shape === 'star') {
      var points = Math.round(p);
      if (points < 3 || points > 12) err('عدد رؤوس النجمة لازم يكون بين 3 و12.');
      var sp = [];
      for (var j = 0; j < points * 2; j++) {
        var r = j % 2 === 0 ? 50 : 21;
        var sa = -Math.PI / 2 + j * Math.PI / points;
        sp.push(pt(50 + r * Math.cos(sa), 50 + r * Math.sin(sa)));
      }
      clip = 'polygon(' + sp.join(', ') + ')';
    } else if (shape === 'wave') {
      var amp = p;
      if (amp < 2 || amp > 30) err('ارتفاع الموجة لازم يكون بين 2 و30 (%).');
      var wp = [pt(0, 0), pt(100, 0)];
      for (var x = 100; x >= 0; x -= 5) {
        wp.push(pt(x, 100 - amp / 2 - amp / 2 * Math.sin(x / 100 * Math.PI * 2)));
      }
      clip = 'polygon(' + wp.join(', ') + ')';
    } else if (shape === 'circle') {
      var radius = p;
      if (radius < 10 || radius > 50) err('نصف قطر الدائرة لازم يكون بين 10 و50 (%).');
      clip = 'circle(' + (Math.round(radius * 10) / 10) + '% at 50% 50%)';
    } else err('اختر شكل قص صحيح: مثلث أو سداسي أو نجمة أو موجة أو معيّن أو دائرة.');
    return { css: '.clipped {\n  clip-path: ' + clip + ';\n}', clipPath: clip };
  }
  function glassmorphismCss(color, opacity, blur, borderOpacity, radius) {
    var c = parseColor(color);
    var op = num(opacity == null ? 18 : opacity, 'شفافية الخلفية');
    var bl = num(blur == null ? 14 : blur, 'قوة التمويه الزجاجي');
    var bo = num(borderOpacity == null ? 35 : borderOpacity, 'شفافية الحدود');
    if (op < 0 || op > 90) err('شفافية الخلفية لازم تكون بين 0 و90%.');
    if (bl < 0 || bl > 60) err('قوة التمويه لازم تكون بين 0 و60 بكسل.');
    if (bo < 0 || bo > 100) err('شفافية الحدود لازم تكون بين 0 و100%.');
    var rad = clampPx(radius == null ? 20 : radius, 'انحناء الزوايا', 80);
    var bg = 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + fmt(op / 100) + ')';
    var border = '1px solid rgba(255, 255, 255, ' + fmt(bo / 100) + ')';
    var filter = 'blur(' + Math.round(bl) + 'px) saturate(140%)';
    var css = ['.glass {', '  background: ' + bg + ';',
      '  backdrop-filter: ' + filter + ';',
      '  -webkit-backdrop-filter: ' + filter + ';',
      '  border: ' + border + ';',
      '  border-radius: ' + rad + 'px;',
      '  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.18);', '}'].join('\n');
    return { css: css, background: bg, backdropFilter: filter, border: border, borderRadius: rad + 'px' };
  }
  function gradientTextCss(c1, c2, c3, angle, fontSize, useThird) {
    var stops = [rgbToHex(parseColor(c1)), rgbToHex(parseColor(c2))];
    if (useThird) stops.push(rgbToHex(parseColor(c3)));
    var a = Math.round(num(angle == null ? 90 : angle, 'زاوية التدرج'));
    if (a < -360 || a > 360) err('زاوية التدرج لازم تكون بين -360 و360 درجة.');
    var size = Math.round(num(fontSize == null ? 56 : fontSize, 'حجم الخط'));
    if (size < 12 || size > 160) err('حجم الخط لازم يكون بين 12 و160 بكسل.');
    var bg = 'linear-gradient(' + a + 'deg, ' + stops.join(', ') + ')';
    var css = ['.gradient-text {', '  background: ' + bg + ';',
      '  -webkit-background-clip: text;', '  background-clip: text;',
      '  color: transparent;', '  font-size: ' + size + 'px;', '  font-weight: 800;', '}'].join('\n');
    return { css: css, background: bg, fontSize: size };
  }
  /* approximate simulation matrices (commonly published simplified model) */
  var COLOR_BLIND_MATRICES = {
    protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
    deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
    tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
    achromatopsia: [0.299, 0.587, 0.114, 0.299, 0.587, 0.114, 0.299, 0.587, 0.114]
  };
  function simulateColorBlindness(input, type) {
    var m = COLOR_BLIND_MATRICES[type];
    if (!m) err('اختر نوع عمى ألوان صحيح من القائمة.');
    var c = parseColor(input);
    return rgbToHex({
      r: m[0] * c.r + m[1] * c.g + m[2] * c.b,
      g: m[3] * c.r + m[4] * c.g + m[5] * c.b,
      b: m[6] * c.r + m[7] * c.g + m[8] * c.b
    });
  }
  function parsePaletteInput(text) {
    var parts = String(text || '').split(/[\s,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!parts.length) err('اكتب لون واحد على الأقل بصيغة HEX مثل #D9A441.');
    if (parts.length > 12) err('الحد الأقصى 12 لون في اللوحة الواحدة.');
    return parts.map(function (p) { return rgbToHex(parseColor(p)); });
  }
  function colorBlindnessPalette(text, type) {
    if (!COLOR_BLIND_MATRICES[type]) err('اختر نوع عمى ألوان صحيح من القائمة.');
    return parsePaletteInput(text).map(function (hex) {
      return { original: hex, simulated: simulateColorBlindness(hex, type) };
    });
  }
  function typographyScale(base, ratio, steps) {
    var b = num(base == null ? 16 : base, 'حجم الخط الأساسي');
    if (b < 10 || b > 24) err('حجم الخط الأساسي لازم يكون بين 10 و24 بكسل.');
    var r = num(ratio == null ? 1.25 : ratio, 'نسبة السلم');
    if (r < 1.05 || r > 1.8) err('نسبة السلم لازم تكون بين 1.05 و1.8.');
    var n = Math.round(num(steps == null ? 8 : steps, 'عدد درجات السلم'));
    if (n < 4 || n > 10) err('عدد درجات السلم لازم يكون بين 4 و10.');
    var names = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl'];
    var start = -2;
    if (n <= 5) start = -1;
    var entries = [];
    for (var i = 0; i < n; i++) {
      var exp = start + i;
      var px = Math.round(b * Math.pow(r, exp) * 10) / 10;
      entries.push({ name: names[i + (start === -2 ? 0 : 1)] || ('step-' + i), exponent: exp,
        px: px, rem: Math.round(px / 16 * 1000) / 1000 });
    }
    var lines = [':root {'];
    entries.forEach(function (e) { lines.push('  --text-' + e.name + ': ' + e.rem + 'rem; /* ' + e.px + 'px */'); });
    lines.push('}', '');
    entries.forEach(function (e) { lines.push('.text-' + e.name + ' { font-size: var(--text-' + e.name + '); }'); });
    return { entries: entries, css: lines.join('\n'), base: b, ratio: r };
  }

  /* ---- design batch 300: browser-only canvas helpers ---- */
  function scaledImageCanvas(img, maxDim, whiteBg) {
    var scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    var canvas = makeCanvas(img.naturalWidth * scale, img.naturalHeight * scale);
    var c = canvas.getContext('2d');
    if (whiteBg) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, canvas.width, canvas.height); }
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { canvas: canvas, ctx: c, scaled: scale < 1, scale: scale };
  }
  function fitCanvasFont(c, text, maxWidth, startSize, weight) {
    var size = startSize;
    while (size > 14) {
      c.font = weight + ' ' + size + 'px Cairo, Tahoma, sans-serif';
      if (c.measureText(text).width <= maxWidth) break;
      size -= Math.max(2, Math.round(size * 0.06));
    }
    c.font = weight + ' ' + size + 'px Cairo, Tahoma, sans-serif';
    return size;
  }
  function pixelToolResult(ctx, img, val, maxDim, suffix, note, transform) {
    var prep = scaledImageCanvas(img, maxDim, val.format === 'image/jpeg');
    var canvas = prep.canvas, c = prep.ctx;
    var imageData = c.getImageData(0, 0, canvas.width, canvas.height);
    var extra = transform(imageData.data, canvas.width, canvas.height);
    c.putImageData(imageData, 0, 0);
    var fullNote = note + (extra ? ' ' + extra : '') +
      (prep.scaled ? ' ملحوظة: الصورة اتصغرت لـ' + canvas.width + '×' + canvas.height +
        ' قبل المعالجة عشان متعلّقش الجهاز.' : '');
    ctx.canvasToResult(canvas, val.format || 'image/png', suffix, 0.92, fullNote);
  }
  function previewBox(ctx, node) {
    var box = ctx.el('div', 'pv-box');
    box.style.padding = '18px';
    box.appendChild(node);
    ctx.previewEl.replaceChildren(box);
  }

  /* ---- design batch 400: pure logic ---- */
  function videoFramePlan(duration, timeSec, width, height, maxDim) {
    var dur = num(duration, 'مدة الفيديو');
    if (!isFinite(dur) || dur <= 0) err('مش قادر أحدد مدة الفيديو — جرّب ملف MP4 أو WebM تاني.');
    var t = num(timeSec == null ? 0 : timeSec, 'وقت الإطار بالثواني');
    if (t < 0) err('وقت الإطار لازم يكون صفر أو أكتر.');
    if (t > dur) err('وقت الإطار أكبر من مدة الفيديو (' + fmt(dur, 1) + ' ثانية) — اختر وقتًا جوّه المدة.');
    var w = positiveDim(width, 'عرض الفيديو'), h = positiveDim(height, 'ارتفاع الفيديو');
    var cap = Math.round(num(maxDim == null ? 1920 : maxDim, 'أقصى عرض للإطار'));
    if (cap < 160 || cap > 3840) err('أقصى عرض للإطار لازم يكون بين 160 و3840 بكسل.');
    var scale = Math.min(1, cap / Math.max(w, h));
    return { time: Math.min(t, Math.max(0, dur - 0.05)), duration: dur,
      width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)),
      scaled: scale < 1 };
  }
  function gifPlan(duration, startSec, lengthSec, fps, width, srcW, srcH) {
    var dur = num(duration, 'مدة الفيديو');
    if (!isFinite(dur) || dur <= 0) err('مش قادر أحدد مدة الفيديو — جرّب ملف MP4 أو WebM تاني.');
    var start = num(startSec == null ? 0 : startSec, 'بداية المقطع بالثواني');
    var len = num(lengthSec == null ? 2 : lengthSec, 'مدة الـGIF بالثواني');
    var f = Math.round(num(fps == null ? 8 : fps, 'عدد الإطارات في الثانية'));
    var w = Math.round(num(width == null ? 320 : width, 'عرض الـGIF'));
    if (start < 0) err('بداية المقطع لازم تكون صفر أو أكتر.');
    if (len < 0.5 || len > 4) err('مدة الـGIF لازم تكون بين 0.5 و4 ثواني — ده حد صريح عشان الحجم والجودة يفضلوا مقبولين.');
    if (start + len > dur + 0.001) {
      err('المقطع بيعدّي نهاية الفيديو (' + fmt(dur, 1) + ' ثانية) — قلّل البداية أو المدة.');
    }
    if (f < 4 || f > 10) err('عدد الإطارات لازم يكون بين 4 و10 في الثانية.');
    if (w < 120 || w > 320) err('عرض الـGIF لازم يكون بين 120 و320 بكسل — أكبر من كده الحجم بيبقى ضخم بجودة ألوان محدودة.');
    var sw = positiveDim(srcW, 'عرض الفيديو'), sh = positiveDim(srcH, 'ارتفاع الفيديو');
    var frames = Math.max(2, Math.round(len * f));
    if (frames > 40) err('عدد الإطارات ' + frames + ' أكبر من الحد الأقصى 40 إطار — قلّل المدة أو عدد الإطارات.');
    var h = Math.max(2, Math.round(w * sh / sw / 2) * 2);
    if (h > 480) err('الفيديو طويل زيادة على عرض ' + w + ' — قلّل العرض عشان الارتفاع ميعدّيش 480 بكسل.');
    return { start: start, length: len, fps: f, frames: frames, width: w, height: h,
      delayCs: Math.max(2, Math.round(100 / f)) };
  }
  /* fixed 3-3-2 palette: honest 256-color limit, no dithering */
  function gifPalette332() {
    var pal = [];
    for (var i = 0; i < 256; i++) {
      pal.push([Math.round(((i >> 5) & 7) * 255 / 7),
        Math.round(((i >> 2) & 7) * 255 / 7),
        Math.round((i & 3) * 255 / 3)]);
    }
    return pal;
  }
  function pixelsToGifIndices(data, width, height) {
    var d = checkPixels(data, width, height);
    var out = new Uint8Array(d.width * d.height);
    for (var i = 0, p = 0; i < data.length; i += 4, p++) {
      var a = data[i + 3] / 255;
      var r = Math.round(data[i] * a + 255 * (1 - a));
      var g = Math.round(data[i + 1] * a + 255 * (1 - a));
      var b = Math.round(data[i + 2] * a + 255 * (1 - a));
      out[p] = ((r >> 5) << 5) | ((g >> 5) << 2) | (b >> 6);
    }
    return out;
  }
  function gifLzwEncode(indices) {
    var clear = 256, eoi = 257;
    var bytes = [], cur = 0, curBits = 0;
    var codeSize = 9, nextCode = 258, dict = new Map();
    function emit(code) {
      cur |= code << curBits;
      curBits += codeSize;
      while (curBits >= 8) { bytes.push(cur & 255); cur >>= 8; curBits -= 8; }
    }
    function reset() { dict = new Map(); nextCode = 258; codeSize = 9; }
    emit(clear);
    var prefix = indices[0];
    for (var i = 1; i < indices.length; i++) {
      var k = indices[i];
      var key = (prefix << 8) | k;
      if (dict.has(key)) { prefix = dict.get(key); continue; }
      emit(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode - 1 >= (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        emit(clear);
        reset();
      }
      prefix = k;
    }
    emit(prefix);
    emit(eoi);
    if (curBits > 0) bytes.push(cur & 255);
    return bytes;
  }
  function encodeGif(frames, width, height, delayCs) {
    var w = positiveDim(width, 'عرض الـGIF'), h = positiveDim(height, 'ارتفاع الـGIF');
    if (w > 320 || h > 480) err('مقاس الـGIF أكبر من الحد المعلن 320×480.');
    if (!Array.isArray(frames) || !frames.length) err('مفيش إطارات للـGIF.');
    if (frames.length > 40) err('الحد الأقصى 40 إطار في الـGIF الواحد.');
    var delay = Math.round(num(delayCs == null ? 13 : delayCs, 'تأخير الإطار'));
    if (delay < 2 || delay > 200) err('تأخير الإطار لازم يكون بين 2 و200 جزء من الثانية.');
    var bytes = [];
    function pushStr(s) { for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i)); }
    function push16(v) { bytes.push(v & 255, (v >> 8) & 255); }
    pushStr('GIF89a');
    push16(w); push16(h);
    bytes.push(0xF7, 0, 0); /* 256-color global table */
    gifPalette332().forEach(function (c) { bytes.push(c[0], c[1], c[2]); });
    bytes.push(0x21, 0xFF, 11); pushStr('NETSCAPE2.0');
    bytes.push(3, 1, 0, 0, 0); /* loop forever */
    frames.forEach(function (frame) {
      if (!frame || frame.length !== w * h) err('إطار GIF ناقص — عدد بكسلاته مش مطابق للمقاس.');
      for (var p = 0; p < frame.length; p++) {
        if (!(frame[p] >= 0 && frame[p] <= 255)) err('قيمة لون خارج لوحة الـ256 لون.');
      }
      bytes.push(0x21, 0xF9, 4, 0); push16(delay); bytes.push(0, 0);
      bytes.push(0x2C); push16(0); push16(0); push16(w); push16(h); bytes.push(0);
      bytes.push(8); /* LZW minimum code size */
      var coded = gifLzwEncode(frame);
      for (var off = 0; off < coded.length; off += 255) {
        var chunk = coded.slice(off, off + 255);
        bytes.push(chunk.length);
        for (var j = 0; j < chunk.length; j++) bytes.push(chunk[j]);
      }
      bytes.push(0);
    });
    bytes.push(0x3B);
    return new Uint8Array(bytes);
  }
  function stickerData(text, subText, shape, borderWidth) {
    var shapes = ['circle', 'rounded', 'none'];
    if (shapes.indexOf(shape) < 0) err('اختر شكل الملصق: دائرة أو مربع بحواف دائرية أو نص بس.');
    var bw = Math.round(num(borderWidth == null ? 28 : borderWidth, 'سمك الحدود البيضاء'));
    if (bw < 0 || bw > 80) err('سمك الحدود لازم يكون بين 0 و80 بكسل.');
    return { size: 1024, shape: shape, borderWidth: bw,
      text: cleanLine(text, 'نص الملصق', 60, true),
      subText: cleanLine(subText, 'النص الفرعي', 60) };
  }
  function wallpaperData(preset, pattern, angle) {
    var sizes = { phone: { width: 1080, height: 1920 }, tall: { width: 1080, height: 2400 },
      square: { width: 1080, height: 1080 } };
    if (!sizes[preset]) err('اختر مقاس الخلفية: هاتف أو هاتف طويل أو مربع.');
    var patterns = ['dots', 'lines', 'grid', 'diagonal', 'rings', 'none'];
    if (patterns.indexOf(pattern) < 0) err('اختر نمط الخلفية من القائمة.');
    var a = Math.round(num(angle == null ? 135 : angle, 'زاوية التدرج'));
    if (a < -360 || a > 360) err('زاوية التدرج لازم تكون بين -360 و360 درجة.');
    return { width: sizes[preset].width, height: sizes[preset].height,
      preset: preset, pattern: pattern, angle: a };
  }
  function beforeAfterLayout(w1, h1, w2, h2, layout, gap) {
    var aW = positiveDim(w1, 'عرض الصورة الأولى'), aH = positiveDim(h1, 'ارتفاع الصورة الأولى');
    positiveDim(w2, 'عرض الصورة الثانية'); positiveDim(h2, 'ارتفاع الصورة الثانية');
    if (layout !== 'side' && layout !== 'stack') err('اختر التخطيط: جنبًا لجنب أو فوق بعض.');
    var g = Math.max(0, Math.min(80, Math.round(num(gap == null ? 16 : gap, 'الفجوة بين الصورتين'))));
    var labelH = 96;
    if (layout === 'side') {
      var cellW = 960;
      var cellH = Math.max(540, Math.min(1350, Math.round(cellW * aH / aW)));
      return { width: cellW * 2 + g, height: cellH + labelH, layout: layout, gap: g,
        labelHeight: labelH,
        cells: [{ x: 0, y: 0, width: cellW, height: cellH },
          { x: cellW + g, y: 0, width: cellW, height: cellH }] };
    }
    var sW = 1080;
    var sH = Math.max(540, Math.min(1080, Math.round(sW * aH / aW)));
    return { width: sW, height: sH * 2 + g + labelH * 2, layout: layout, gap: g,
      labelHeight: labelH,
      cells: [{ x: 0, y: 0, width: sW, height: sH },
        { x: 0, y: sH + labelH + g, width: sW, height: sH }] };
  }
  function profileFrameData(size, ringPct, style) {
    var s = Math.round(num(size == null ? 1024 : size, 'مقاس صورة البروفايل'));
    if ([512, 1024].indexOf(s) < 0) err('مقاس البروفايل لازم يكون 512 أو 1024 بكسل.');
    var ring = num(ringPct == null ? 6 : ringPct, 'سمك الإطار');
    if (ring < 1 || ring > 20) err('سمك الإطار لازم يكون بين 1% و20% من المقاس.');
    if (['solid', 'gradient', 'double'].indexOf(style) < 0) {
      err('اختر ستايل الإطار: لون ثابت أو تدرج أو إطار مزدوج.');
    }
    var ringPx = Math.max(4, Math.round(s * ring / 100));
    return { size: s, ringPx: ringPx, style: style,
      photoRadius: Math.max(10, s / 2 - ringPx) };
  }
  function duotonePixels(data, width, height, darkColor, lightColor, strength) {
    var d = checkPixels(data, width, height);
    var dark = parseColor(darkColor), light = parseColor(lightColor);
    var s = num(strength == null ? 100 : strength, 'قوة إعادة التلوين');
    if (s < 0 || s > 100) err('قوة إعادة التلوين لازم تكون بين 0 و100%.');
    var blend = s / 100;
    var out = new Uint8ClampedArray(data.length);
    for (var i = 0; i < data.length; i += 4) {
      var lum = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      var tr = dark.r + (light.r - dark.r) * lum;
      var tg = dark.g + (light.g - dark.g) * lum;
      var tb = dark.b + (light.b - dark.b) * lum;
      out[i] = data[i] * (1 - blend) + tr * blend;
      out[i + 1] = data[i + 1] * (1 - blend) + tg * blend;
      out[i + 2] = data[i + 2] * (1 - blend) + tb * blend;
      out[i + 3] = data[i + 3];
    }
    return { data: out, darkHex: rgbToHex(dark), lightHex: rgbToHex(light) };
  }
  function mirrorLayout(width, height, mode) {
    var w = positiveDim(width, 'عرض الصورة'), h = positiveDim(height, 'ارتفاع الصورة');
    var modes = ['mirror-left', 'mirror-right', 'mirror-top', 'mirror-bottom', 'reflection'];
    if (modes.indexOf(mode) < 0) err('اختر نوع المرآة من القائمة.');
    if (mode === 'reflection') {
      var reflectH = Math.max(1, Math.round(h * 0.45));
      return { width: w, height: h + reflectH, mode: mode, reflectHeight: reflectH };
    }
    return { width: w, height: h, mode: mode, reflectHeight: 0 };
  }
  function gridSplitRects(width, height, cols, rows) {
    var w = positiveDim(width, 'عرض الصورة'), h = positiveDim(height, 'ارتفاع الصورة');
    var c = Math.round(num(cols == null ? 3 : cols, 'عدد الأعمدة'));
    var r = Math.round(num(rows == null ? 3 : rows, 'عدد الصفوف'));
    if (c < 2 || c > 4 || r < 2 || r > 4) err('شبكة التقسيم لازم تكون بين 2×2 و4×4.');
    var side = Math.min(w, h);
    var tile = Math.floor(side / Math.max(c, r));
    if (tile < 40) err('الصورة صغيرة زيادة على التقسيم — محتاجين مربع مركزي 120 بكسل على الأقل لشبكة 3×3.');
    var gridW = tile * c, gridH = tile * r;
    var ox = Math.round((w - gridW) / 2), oy = Math.round((h - gridH) / 2);
    var rects = [];
    for (var row = 0; row < r; row++) {
      for (var col = 0; col < c; col++) {
        rects.push({ index: row * c + col + 1, row: row, col: col,
          x: ox + col * tile, y: oy + row * tile, width: tile, height: tile });
      }
    }
    return { tile: tile, cols: c, rows: r, offsetX: ox, offsetY: oy, rects: rects };
  }
  function captionBarLayout(width, height, barPct, position) {
    var w = positiveDim(width, 'عرض الصورة'), h = positiveDim(height, 'ارتفاع الصورة');
    var pct = num(barPct == null ? 14 : barPct, 'ارتفاع شريط النص');
    if (pct < 6 || pct > 40) err('ارتفاع الشريط لازم يكون بين 6% و40% من ارتفاع الصورة.');
    if (position !== 'below' && position !== 'overlay') {
      err('اختر موضع الشريط: تحت الصورة أو فوقها من تحت.');
    }
    var barH = Math.max(48, Math.round(h * pct / 100));
    return { width: w, barHeight: barH, position: position,
      height: position === 'below' ? h + barH : h,
      barY: position === 'below' ? h : h - barH };
  }
  var SIGNATURE_FONTS = {
    script: '"Segoe Script", "Brush Script MT", "Apple Chancery", cursive',
    cursive: '"Comic Sans MS", "Segoe Print", cursive',
    serif: 'Georgia, "Times New Roman", serif',
    hand: '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive'
  };
  function signatureData(text, fontStyle, size) {
    if (!SIGNATURE_FONTS[fontStyle]) err('اختر ستايل خط التوقيع من القائمة.');
    var s = Math.round(num(size == null ? 120 : size, 'حجم خط التوقيع'));
    if (s < 40 || s > 240) err('حجم خط التوقيع لازم يكون بين 40 و240 بكسل.');
    return { text: cleanLine(text, 'نص التوقيع', 40, true), fontStyle: fontStyle,
      fontSize: s, fontFamily: SIGNATURE_FONTS[fontStyle],
      italic: fontStyle === 'serif' };
  }
  function appIconData(symbol, shape, style) {
    var sym = cleanLine(symbol, 'الحرف أو الرمز', 8, true);
    if (graphemes(sym).length > 3) err('أيقونة التطبيق تاخد حرف أو رمز واحد لحد 3 حروف كحد أقصى.');
    var radii = { squircle: 230, rounded: 180, circle: 512, square: 0 };
    if (radii[shape] == null) err('اختر شكل الأيقونة: Squircle أو حواف دائرية أو دائرة أو مربع.');
    if (style !== 'gradient' && style !== 'solid') err('اختر خلفية الأيقونة: تدرج أو لون ثابت.');
    return { size: 1024, symbol: sym, shape: shape, style: style, radius: radii[shape] };
  }
  function svgPatternSvg(type, fg, bg, size, strokeWidth, transparentBg) {
    var types = ['dots', 'lines', 'grid', 'diagonal', 'cross', 'rings'];
    if (types.indexOf(type) < 0) err('اختر نمط SVG: نقط أو خطوط أو شبكة أو قطري أو صلبان أو حلقات.');
    var f = rgbToHex(parseColor(fg));
    var b = transparentBg ? null : rgbToHex(parseColor(bg));
    var s = Math.round(num(size == null ? 48 : size, 'حجم بلاطة النمط'));
    if (s < 8 || s > 240) err('حجم بلاطة النمط لازم يكون بين 8 و240 بكسل.');
    var sw = num(strokeWidth == null ? 3 : strokeWidth, 'سمك خط النمط');
    if (sw < 0.5 || sw > 24) err('سمك خط النمط لازم يكون بين 0.5 و24.');
    sw = Math.round(sw * 10) / 10;
    function n2(x) { return Math.round(x * 100) / 100; }
    var half = n2(s / 2), q = n2(s / 4);
    var inner = '';
    if (type === 'dots') {
      inner = '<circle cx="' + q + '" cy="' + q + '" r="' + n2(sw * 1.4) + '" fill="' + f + '"/>' +
        '<circle cx="' + n2(s * 0.75) + '" cy="' + n2(s * 0.75) + '" r="' + n2(sw * 1.4) + '" fill="' + f + '"/>';
    } else if (type === 'lines') {
      inner = '<path d="M0 ' + half + 'H' + s + '" stroke="' + f + '" stroke-width="' + sw + '"/>';
    } else if (type === 'grid') {
      inner = '<path d="M0 ' + half + 'H' + s + 'M' + half + ' 0V' + s + '" stroke="' + f +
        '" stroke-width="' + sw + '"/>';
    } else if (type === 'diagonal') {
      inner = '<path d="M-' + q + ' ' + q + 'L' + q + ' -' + q + 'M0 ' + s + 'L' + s + ' 0M' +
        n2(s * 0.75) + ' ' + n2(s * 1.25) + 'L' + n2(s * 1.25) + ' ' + n2(s * 0.75) +
        '" stroke="' + f + '" stroke-width="' + sw + '"/>';
    } else if (type === 'cross') {
      var arm = n2(s * 0.18);
      inner = '<path d="M' + half + ' ' + n2(s / 2 - arm) + 'V' + n2(s / 2 + arm) + 'M' +
        n2(s / 2 - arm) + ' ' + half + 'H' + n2(s / 2 + arm) + '" stroke="' + f +
        '" stroke-width="' + sw + '" stroke-linecap="round"/>';
    } else {
      inner = '<circle cx="' + half + '" cy="' + half + '" r="' + n2(s * 0.32) +
        '" fill="none" stroke="' + f + '" stroke-width="' + sw + '"/>' +
        '<circle cx="0" cy="0" r="' + n2(s * 0.32) + '" fill="none" stroke="' + f +
        '" stroke-width="' + sw + '"/><circle cx="' + s + '" cy="0" r="' + n2(s * 0.32) +
        '" fill="none" stroke="' + f + '" stroke-width="' + sw + '"/>' +
        '<circle cx="0" cy="' + s + '" r="' + n2(s * 0.32) + '" fill="none" stroke="' + f +
        '" stroke-width="' + sw + '"/><circle cx="' + s + '" cy="' + s + '" r="' + n2(s * 0.32) +
        '" fill="none" stroke="' + f + '" stroke-width="' + sw + '"/>';
    }
    var tile = '<svg xmlns="http://www.w3.org/2000/svg" width="' + s + '" height="' + s +
      '" viewBox="0 0 ' + s + ' ' + s + '">' +
      (b ? '<rect width="' + s + '" height="' + s + '" fill="' + b + '"/>' : '') + inner + '</svg>';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">' +
      '<defs><pattern id="tile" width="' + s + '" height="' + s + '" patternUnits="userSpaceOnUse">' +
      (b ? '<rect width="' + s + '" height="' + s + '" fill="' + b + '"/>' : '') + inner +
      '</pattern></defs><rect width="480" height="480" fill="url(#tile)"/></svg>';
    var css = '.pattern {\n' +
      (b ? '  background-color: ' + b + ';\n' : '') +
      '  background-image: url("data:image/svg+xml,' + encodeURIComponent(tile) + '");\n' +
      '  background-size: ' + s + 'px ' + s + 'px;\n}';
    return { svg: svg, tileSvg: tile, css: css, size: s, type: type };
  }
  function brandColorCheck(text) {
    var raw = capText(text, 'قائمة ألوان الهوية', 4000);
    var lines = raw.split(/\n|;/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (lines.length < 2) err('اكتب لونين على الأقل، كل لون في سطر: الاسم وبعده كود HEX.');
    if (lines.length > 12) err('الحد الأقصى 12 لون هوية في الفحص الواحد.');
    var colors = lines.map(function (line, idx) {
      var m = /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?\b|rgba?\([^)]*\)|hsla?\([^)]*\)/.exec(line);
      if (!m) err('السطر «' + line.slice(0, 40) + '» مفيهوش لون مفهوم — اكتبه بصيغة #12283A.');
      var hex = rgbToHex(parseColor(m[0]));
      var name = cleanLine(line.replace(m[0], '').replace(/[:\-–—=]+/g, ' '), 'اسم اللون', 40) ||
        ('لون ' + (idx + 1));
      var cw = contrastRatio(hex, '#FFFFFF').ratio;
      var cb = contrastRatio(hex, '#000000').ratio;
      var hsl = rgbToHsl(parseColor(hex));
      var slug;
      try { slug = slugify(name); } catch (e) { slug = 'color-' + (idx + 1); }
      return { name: name, hex: hex, slug: slug, hsl: hsl,
        contrastWhite: cw, contrastBlack: cb,
        bestText: cw >= cb ? '#FFFFFF' : '#000000',
        bestContrast: Math.max(cw, cb) };
    });
    var warnings = [];
    for (var i = 0; i < colors.length; i++) {
      for (var j = i + 1; j < colors.length; j++) {
        var a = parseColor(colors[i].hex), b = parseColor(colors[j].hex);
        var dist = Math.sqrt(Math.pow(a.r - b.r, 2) + Math.pow(a.g - b.g, 2) + Math.pow(a.b - b.b, 2));
        if (dist === 0) warnings.push('«' + colors[i].name + '» و«' + colors[j].name + '» نفس اللون بالظبط (' + colors[i].hex + ') — تكرار ملوش لازمة.');
        else if (dist < 28) warnings.push('«' + colors[i].name + '» و«' + colors[j].name + '» قريبين جدًا من بعض — على الشاشة هيبانوا لون واحد تقريبًا.');
      }
    }
    if (colors.every(function (c) { return c.hsl.l < 35; })) {
      warnings.push('كل الألوان غامقة — الهوية محتاجة لون فاتح للخلفيات والنصوص العكسية.');
    }
    if (colors.every(function (c) { return c.hsl.l > 70; })) {
      warnings.push('كل الألوان فاتحة — الهوية محتاجة لون غامق للنصوص والعناوين.');
    }
    if (!colors.some(function (c) { return c.hsl.s <= 18; })) {
      warnings.push('مفيش لون محايد (رمادي/بيج هادي) — النصوص والخلفيات اليومية هتبقى صعبة.');
    }
    if (colors.length > 6) {
      warnings.push('عندك ' + colors.length + ' ألوان — الهويات القوية غالبًا 3 لـ6 ألوان أساسية، والباقي درجات منها.');
    }
    var seenSlugs = {};
    colors.forEach(function (c) {
      if (seenSlugs[c.slug]) c.slug = c.slug + '-' + (Object.keys(seenSlugs).length + 1);
      seenSlugs[c.slug] = true;
    });
    var css = ':root {\n' + colors.map(function (c) {
      return '  --brand-' + c.slug + ': ' + c.hex + ';';
    }).join('\n') + '\n}';
    var report = colors.map(function (c) {
      return c.name + ' ' + c.hex + ' — أحسن نص فوقه ' +
        (c.bestText === '#FFFFFF' ? 'أبيض' : 'أسود') + ' بتباين ' + fmt(c.bestContrast) + ':1' +
        (c.bestContrast >= 4.5 ? ' (كافي للنص العادي AA)' : ' (ضعيف للنص العادي — للنص الكبير أو الزخرفة بس)');
    }).join('\n') + '\n\n' +
      (warnings.length ? 'ملاحظات الاتساق:\n- ' + warnings.join('\n- ') :
        'مفيش ملاحظات اتساق واضحة: مفيش تكرار ولا ألوان شبه بعض، وفيه توازن غامق/فاتح ومحايد.') +
      '\n\nمتغيرات CSS:\n' + css;
    return { colors: colors, warnings: warnings, css: css, report: report };
  }
  function priceCardData(product, oldPrice, newPrice, currency, shopName) {
    var name = cleanLine(product, 'اسم المنتج', 60, true);
    var now = num(newPrice, 'السعر بعد الخصم');
    if (!(now > 0)) err('السعر بعد الخصم لازم يكون أكبر من صفر.');
    var old = oldPrice === '' || oldPrice == null ? 0 : num(oldPrice, 'السعر قبل الخصم');
    if (old < 0) err('السعر قبل الخصم مينفعش يكون بالسالب.');
    if (old > 0 && old <= now) err('السعر قبل الخصم لازم يكون أكبر من السعر بعده — أو سيبه صفر لو مفيش خصم.');
    var cur = cleanLine(currency, 'العملة', 12) || 'ج.م';
    return { width: 1080, height: 1080, product: name,
      shopName: cleanLine(shopName, 'اسم المتجر', 50),
      oldPrice: old, newPrice: now, currency: cur,
      discountPercent: old > 0 ? Math.round((old - now) / old * 100) : 0,
      savings: old > 0 ? Math.round((old - now) * 100) / 100 : 0,
      newPriceText: fmt(now, Number.isInteger(now) ? 0 : 2),
      oldPriceText: old > 0 ? fmt(old, Number.isInteger(old) ? 0 : 2) : '' };
  }
  function edgeSketchPixels(data, width, height, threshold, invert) {
    var d = checkPixels(data, width, height), w = d.width, h = d.height;
    var t = num(threshold == null ? 90 : threshold, 'حساسية الحواف');
    if (t < 10 || t > 400) err('حساسية الحواف لازم تكون بين 10 و400 — أقل يعني خطوط أكتر.');
    var lum = new Float32Array(w * h);
    for (var i = 0, p = 0; i < data.length; i += 4, p++) {
      lum[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    function at(x, y) {
      x = Math.max(0, Math.min(w - 1, x)); y = Math.max(0, Math.min(h - 1, y));
      return lum[y * w + x];
    }
    var out = new Uint8ClampedArray(data.length);
    var edges = 0;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var gx = -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) +
          at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
        var gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) +
          at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
        var mag = Math.sqrt(gx * gx + gy * gy);
        var strength = Math.max(0, Math.min(1, (mag - t) / 260));
        if (strength > 0.25) edges++;
        var v = invert ? Math.round(255 * strength) : Math.round(255 * (1 - strength));
        var idx = (y * w + x) * 4;
        out[idx] = v; out[idx + 1] = v; out[idx + 2] = v; out[idx + 3] = 255;
      }
    }
    return { data: out, edgePercent: Math.round(edges / (w * h) * 1000) / 10 };
  }

  /* ---- design batch 400: browser-only video helpers ---- */
  function checkVideoFile(file) {
    if (!file) err('اختر ملف فيديو الأول.');
    if (file.size > 100 * 1024 * 1024) err('الفيديو أكبر من 100MB — قصّه أو صغّره الأول، المعالجة كلها على جهازك.');
    var okType = /^video\//.test(file.type || '');
    var okExt = /\.(mp4|webm|mov|m4v)$/i.test(file.name || '');
    if (!okType && !okExt) err('الملف ده مش فيديو معروف — جرّب MP4 أو WebM أو MOV.');
  }
  function loadVideoCached(ctx, file) {
    checkVideoFile(file);
    var cached = ctx.imageState._videoCache;
    if (cached && cached.file === file) return cached.promise;
    if (cached && cached.url) URL.revokeObjectURL(cached.url);
    var url = URL.createObjectURL(file);
    var promise = new Promise(function (resolve, reject) {
      var video = document.createElement('video');
      video.muted = true; video.playsInline = true; video.preload = 'auto';
      var timer = setTimeout(function () {
        reject(new Error('الفيديو أخد وقت طويل في التحميل — جرّب ملف أصغر أو صيغة MP4.'));
      }, 20000);
      video.onloadedmetadata = function () {
        clearTimeout(timer);
        if (!video.videoWidth || !video.videoHeight) {
          reject(new Error('مش قادر أقرأ أبعاد الفيديو — الصيغة دي ممكن تكون غير مدعومة في متصفحك.'));
          return;
        }
        resolve(video);
      };
      video.onerror = function () {
        clearTimeout(timer);
        reject(new Error('متصفحك مش قادر يشغّل الفيديو ده (صيغة أو ترميز غير مدعوم زي HEVC أحيانًا) — جرّب MP4 بـH.264 أو WebM.'));
      };
      video.src = url;
    });
    ctx.imageState._videoCache = { file: file, url: url, promise: promise };
    promise.catch(function () {
      if (ctx.imageState._videoCache && ctx.imageState._videoCache.promise === promise) {
        ctx.imageState._videoCache = null;
      }
      URL.revokeObjectURL(url);
    });
    return promise;
  }
  function seekVideo(video, time) {
    return new Promise(function (resolve, reject) {
      var target = Math.max(0, Math.min(time, Math.max(0, video.duration - 0.05)));
      if (Math.abs(video.currentTime - target) < 0.01 && video.readyState >= 2) {
        resolve(); return;
      }
      var timer = setTimeout(function () {
        cleanup();
        reject(new Error('التنقل لوقت الإطار علّق — جرّب وقتًا تاني أو ملفًا تاني.'));
      }, 10000);
      function cleanup() {
        clearTimeout(timer);
        video.removeEventListener('seeked', onSeeked);
        video.removeEventListener('error', onError);
      }
      function onSeeked() { cleanup(); resolve(); }
      function onError() { cleanup(); reject(new Error('حصلت مشكلة أثناء قراءة إطار الفيديو.')); }
      video.addEventListener('seeked', onSeeked);
      video.addEventListener('error', onError);
      video.currentTime = target;
    });
  }

  function gradientFor(c, width, height, angleDeg, c1, c2) {
    var a = (angleDeg - 90) * Math.PI / 180;
    var dx = Math.cos(a) * width / 2, dy = Math.sin(a) * height / 2;
    var grad = c.createLinearGradient(width / 2 - dx, height / 2 - dy,
      width / 2 + dx, height / 2 + dy);
    grad.addColorStop(0, c1); grad.addColorStop(1, c2);
    return grad;
  }
  function drawPatternOverlay(c, width, height, pattern, color, alpha, spacing) {
    if (pattern === 'none') return;
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = color; c.fillStyle = color;
    var s = spacing || 90;
    if (pattern === 'dots') {
      for (var y = s / 2; y < height + s; y += s) {
        for (var x = s / 2; x < width + s; x += s) {
          c.beginPath(); c.arc(x, y, Math.max(3, s * 0.07), 0, Math.PI * 2); c.fill();
        }
      }
    } else if (pattern === 'lines' || pattern === 'grid') {
      c.lineWidth = 2;
      for (var ly = s; ly < height; ly += s) {
        c.beginPath(); c.moveTo(0, ly); c.lineTo(width, ly); c.stroke();
      }
      if (pattern === 'grid') {
        for (var lx = s; lx < width; lx += s) {
          c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, height); c.stroke();
        }
      }
    } else if (pattern === 'diagonal') {
      c.lineWidth = 3;
      for (var d = -height; d < width + height; d += s) {
        c.beginPath(); c.moveTo(d, 0); c.lineTo(d + height, height); c.stroke();
      }
    } else if (pattern === 'rings') {
      c.lineWidth = 3;
      for (var ry = 0; ry < height + s * 2; ry += s * 2) {
        for (var rx = 0; rx < width + s * 2; rx += s * 2) {
          c.beginPath(); c.arc(rx, ry, s * 0.62, 0, Math.PI * 2); c.stroke();
        }
      }
    }
    c.restore();
  }
  function drawLabelPill(c, text, cx, cy, fontSize, bg, fg) {
    c.save();
    c.font = '800 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
    var tw = c.measureText(text).width;
    var pw = tw + fontSize * 1.5, ph = fontSize * 1.7;
    roundedPath(c, cx - pw / 2, cy - ph / 2, pw, ph, ph / 2);
    c.fillStyle = bg; c.fill();
    c.fillStyle = fg;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.direction = hasArabic(text) ? 'rtl' : 'ltr';
    c.fillText(text, cx, cy + 1);
    c.restore();
    return { width: pw, height: ph };
  }

  /* ---- design batch 500: pure logic (templates / photo frames / css) ---- */
  function reelsCoverData(title, subtitle, style) {
    var t = cleanLine(title, 'عنوان الريل', 80, true);
    var sub = cleanLine(subtitle, 'العنوان الفرعي', 100);
    var styles = ['center', 'bottom', 'top'];
    if (styles.indexOf(style) < 0) err('اختر موضع عنوان معروف: في المنتصف أو تحت أو فوق.');
    return { width: 1080, height: 1920, title: t, subtitle: sub, style: style,
      safeTop: 250, safeBottom: 340,
      titleY: style === 'top' ? 560 : style === 'bottom' ? 1240 : 900 };
  }
  function storyTemplateData(title, body, cta, style) {
    var t = cleanLine(title, 'عنوان الستوري', 70, true);
    var b = cleanLine(body, 'نص الستوري', 220);
    var c = cleanLine(cta, 'نص زر الدعوة', 40);
    var styles = ['quote', 'announce', 'offer'];
    if (styles.indexOf(style) < 0) err('اختر نوع قالب معروف: اقتباس أو إعلان أو عرض.');
    return { width: 1080, height: 1920, title: t, body: b, cta: c, style: style,
      safeTop: 250, safeBottom: 300, titleY: style === 'quote' ? 820 : 700 };
  }
  function carouselSlideData(title, body, index, total, preset) {
    var t = cleanLine(title, 'عنوان الشريحة', 70, true);
    var b = cleanLine(body, 'نص الشريحة', 320);
    var idx = Math.round(num(index, 'رقم الشريحة'));
    var tot = Math.round(num(total, 'عدد الشرائح الكلي'));
    if (tot < 1 || tot > 20) err('عدد الشرائح الكلي لازم يكون بين 1 و20.');
    if (idx < 1 || idx > tot) err('رقم الشريحة لازم يكون بين 1 وعدد الشرائح الكلي (' + tot + ').');
    var presets = { portrait: [1080, 1350], square: [1080, 1080] };
    if (!presets[preset]) err('اختر مقاس شريحة معروف: طولي 1080×1350 أو مربع 1080×1080.');
    return { width: presets[preset][0], height: presets[preset][1], title: t, body: b,
      index: idx, total: tot, preset: preset, progress: idx / tot, isLast: idx === tot };
  }
  function podcastCoverData(title, host, episode, size) {
    var t = cleanLine(title, 'اسم البودكاست', 60, true);
    var h = cleanLine(host, 'اسم المقدّم', 60);
    var ep = cleanLine(episode, 'نص الحلقة', 40);
    var s = Math.round(num(size == null ? 1400 : size, 'مقاس الغلاف'));
    if (s !== 1400 && s !== 3000) err('مقاس غلاف البودكاست لازم يكون 1400 أو 3000 بكسل (مقاسات منصات البودكاست المعتادة).');
    return { width: s, height: s, title: t, host: h, episode: ep };
  }
  function eventPosterData(title, dateText, place, preset) {
    var t = cleanLine(title, 'اسم الفعالية', 70, true);
    var d = cleanLine(dateText, 'تاريخ ووقت الفعالية', 60, true);
    var p = cleanLine(place, 'مكان الفعالية', 80);
    var presets = { portrait: [1240, 1754], story: [1080, 1920], square: [1080, 1080] };
    if (!presets[preset]) err('اختر مقاس ملصق معروف: طولي أو ستوري أو مربع.');
    return { width: presets[preset][0], height: presets[preset][1], title: t,
      dateText: d, place: p, preset: preset };
  }
  function menuTemplateData(name, itemsText, currency) {
    var n = cleanLine(name, 'اسم المطعم أو القائمة', 60, true);
    var cur = cleanLine(currency, 'العملة', 12) || 'ج.م';
    var raw = String(itemsText == null ? '' : itemsText);
    if (raw.length > 3000) err('نص الأصناف طويل زيادة — الحد الأقصى 3000 حرف.');
    var lines = raw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!lines.length) err('اكتب صنفًا واحدًا على الأقل، كل صنف في سطر بصيغة: الاسم | السعر.');
    if (lines.length > 12) err('الحد الأقصى 12 صنفًا في القالب الواحد — قسّم القائمة على قالبين لو أطول.');
    var items = lines.map(function (line, i) {
      var parts = line.split('|');
      if (parts.length > 2) err('السطر ' + (i + 1) + ' فيه أكتر من فاصلة «|» — الصيغة: الاسم | السعر.');
      var itemName = cleanLine(parts[0], 'اسم الصنف في السطر ' + (i + 1), 60, true);
      var price = parts.length === 2 ? cleanLine(parts[1], 'سعر الصنف في السطر ' + (i + 1), 20) : '';
      return { name: itemName, price: price };
    });
    return { width: 1080, height: 620 + items.length * 118, name: n, currency: cur, items: items };
  }
  function testimonialCardData(quote, name, role, stars) {
    var q = cleanLine(quote, 'نص رأي العميل', 240, true);
    var n = cleanLine(name, 'اسم صاحب الرأي', 50, true);
    var r = cleanLine(role, 'وصف صاحب الرأي', 60);
    var s = Math.round(num(stars == null ? 5 : stars, 'عدد النجوم'));
    if (s < 1 || s > 5) err('عدد النجوم لازم يكون بين 1 و5.');
    return { width: 1080, height: 1080, quote: q, name: n, role: r, stars: s };
  }
  function photoStripLayout(count, orientation) {
    var n = Math.round(num(count, 'عدد الصور'));
    if (n < 2 || n > 4) err('شريط الصور بياخد من صورتين لـ4 صور.');
    if (orientation !== 'vertical' && orientation !== 'horizontal') {
      err('اختر اتجاه شريط معروف: رأسي أو أفقي.');
    }
    var cell = orientation === 'vertical' ? 760 : 640;
    var pad = 40, gap = 28, footer = 150;
    var cells = [];
    for (var i = 0; i < n; i++) {
      cells.push(orientation === 'vertical'
        ? { x: pad, y: pad + i * (cell + gap), width: cell, height: cell }
        : { x: pad + i * (cell + gap), y: pad, width: cell, height: cell });
    }
    return { count: n, orientation: orientation, cell: cell, pad: pad, gap: gap, footer: footer,
      cells: cells,
      width: orientation === 'vertical' ? cell + pad * 2 : pad * 2 + n * cell + (n - 1) * gap,
      height: orientation === 'vertical' ? pad + n * cell + (n - 1) * gap + footer : cell + pad * 2 + footer };
  }
  function polaroidLayout(srcW, srcH) {
    var w = positiveDim(srcW, 'عرض الصورة'), h = positiveDim(srcH, 'ارتفاع الصورة');
    var scale = Math.min(1, 1200 / w, 1200 / h);
    var photoW = Math.max(1, Math.round(w * scale));
    var photoH = Math.max(1, Math.round(h * scale));
    var margin = 64, bottom = 230;
    return { width: photoW + margin * 2, height: photoH + margin + bottom,
      photoX: margin, photoY: margin, photoWidth: photoW, photoHeight: photoH,
      margin: margin, bottom: bottom, scaled: scale < 1 };
  }
  function roundedCornersLayout(srcW, srcH, radiusPercent) {
    var w = positiveDim(srcW, 'عرض الصورة'), h = positiveDim(srcH, 'ارتفاع الصورة');
    var pct = num(radiusPercent == null ? 12 : radiusPercent, 'انحناء الزوايا %');
    if (pct < 1 || pct > 50) err('انحناء الزوايا لازم يكون بين 1% و50% من أقصر ضلع.');
    var scale = Math.min(1, 2400 / Math.max(w, h));
    var outW = Math.max(1, Math.round(w * scale));
    var outH = Math.max(1, Math.round(h * scale));
    return { width: outW, height: outH, radiusPercent: pct,
      radiusPx: Math.round(Math.min(outW, outH) * pct / 100), scaled: scale < 1 };
  }
  function blurFillLayout(srcW, srcH, preset) {
    var w = positiveDim(srcW, 'عرض الصورة'), h = positiveDim(srcH, 'ارتفاع الصورة');
    var presets = { square: [1080, 1080], portrait: [1080, 1350],
      story: [1080, 1920], landscape: [1920, 1080] };
    if (!presets[preset]) err('اختر مقاس إخراج معروف: مربع أو طولي أو ستوري أو عرضي.');
    var tw = presets[preset][0], th = presets[preset][1];
    var scale = Math.min(tw / w, th / h);
    var fgW = Math.round(w * scale), fgH = Math.round(h * scale);
    return { width: tw, height: th, preset: preset, upscaled: scale > 1,
      fg: { x: Math.round((tw - fgW) / 2), y: Math.round((th - fgH) / 2), width: fgW, height: fgH } };
  }
  function tiledWatermarkData(text, srcW, srcH, spacing, angle, opacity) {
    var t = cleanLine(text, 'نص العلامة المائية', 40, true);
    var w = positiveDim(srcW, 'عرض الصورة'), h = positiveDim(srcH, 'ارتفاع الصورة');
    var sp = Math.round(num(spacing == null ? 360 : spacing, 'المسافة بين العلامات'));
    if (sp < 180 || sp > 700) err('المسافة بين العلامات لازم تكون بين 180 و700 بكسل.');
    var a = Math.round(num(angle == null ? -30 : angle, 'زاوية العلامة'));
    if (a < -60 || a > 60) err('زاوية العلامة لازم تكون بين ‎-60 و60 درجة.');
    var o = Math.round(num(opacity == null ? 28 : opacity, 'وضوح العلامة %'));
    if (o < 5 || o > 80) err('وضوح العلامة لازم يكون بين 5% و80%.');
    var scale = Math.min(1, 2400 / Math.max(w, h));
    var outW = Math.max(1, Math.round(w * scale));
    var outH = Math.max(1, Math.round(h * scale));
    var points = [];
    var row = 0;
    for (var y = sp / 2; y < outH + sp; y += sp, row++) {
      for (var x = sp / 2 + (row % 2 ? sp / 2 : 0); x < outW + sp; x += sp) {
        points.push({ x: Math.round(x), y: Math.round(y) });
      }
    }
    if (points.length > 160) err('عدد العلامات هيبقى كبير زيادة (' + points.length + ') — زوّد المسافة بين العلامات.');
    return { text: t, width: outW, height: outH, spacing: sp, angle: a, opacity: o,
      points: points, scaled: scale < 1 };
  }
  function scrollbarCss(width, thumb, track, radius) {
    var w = Math.round(num(width == null ? 10 : width, 'عرض شريط التمرير'));
    if (w < 4 || w > 24) err('عرض شريط التمرير لازم يكون بين 4 و24 بكسل.');
    var r = Math.round(num(radius == null ? 8 : radius, 'انحناء الشريط'));
    if (r < 0 || r > 24) err('انحناء شريط التمرير لازم يكون بين 0 و24 بكسل.');
    var thumbHex = rgbToHex(parseColor(thumb));
    var trackHex = rgbToHex(parseColor(track));
    var css = [
      '/* شريط تمرير مخصص — WebKit (Chrome/Edge/Safari) + القياسي (Firefox) */',
      '* {',
      '  scrollbar-width: ' + (w <= 8 ? 'thin' : 'auto') + ';',
      '  scrollbar-color: ' + thumbHex + ' ' + trackHex + ';',
      '}',
      '::-webkit-scrollbar { width: ' + w + 'px; height: ' + w + 'px; }',
      '::-webkit-scrollbar-track { background: ' + trackHex + '; }',
      '::-webkit-scrollbar-thumb {',
      '  background: ' + thumbHex + ';',
      '  border-radius: ' + r + 'px;',
      '}',
      '::-webkit-scrollbar-thumb:hover { filter: brightness(1.15); }'
    ].join('\n');
    return { css: css, width: w, radius: r, thumb: thumbHex, track: trackHex };
  }
  function spinnerCss(type, size, color, speedMs) {
    var types = ['ring', 'dots', 'bars', 'pulse'];
    if (types.indexOf(type) < 0) err('اختر نوع مؤشر تحميل معروف: حلقة أو نقط أو أعمدة أو نبض.');
    var s = Math.round(num(size == null ? 48 : size, 'حجم المؤشر'));
    if (s < 16 || s > 120) err('حجم مؤشر التحميل لازم يكون بين 16 و120 بكسل.');
    var speed = Math.round(num(speedMs == null ? 900 : speedMs, 'سرعة الدورة بالمللي ثانية'));
    if (speed < 300 || speed > 3000) err('مدة دورة المؤشر لازم تكون بين 300 و3000 مللي ثانية.');
    var hex = rgbToHex(parseColor(color));
    var lines = [];
    if (type === 'ring') {
      lines = [
        '.aibox-spinner {',
        '  width: ' + s + 'px; height: ' + s + 'px; border-radius: 50%;',
        '  border: ' + Math.max(3, Math.round(s / 8)) + 'px solid ' + hex + '33;',
        '  border-top-color: ' + hex + ';',
        '  animation: aibox-spin ' + speed + 'ms linear infinite;',
        '}',
        '@keyframes aibox-spin { to { transform: rotate(360deg); } }'
      ];
    } else if (type === 'dots') {
      var dot = Math.max(6, Math.round(s / 4));
      lines = [
        '.aibox-spinner { display: inline-flex; gap: ' + Math.round(dot / 2) + 'px; }',
        '.aibox-spinner span {',
        '  width: ' + dot + 'px; height: ' + dot + 'px; border-radius: 50%;',
        '  background: ' + hex + ';',
        '  animation: aibox-bounce ' + speed + 'ms ease-in-out infinite;',
        '}',
        '.aibox-spinner span:nth-child(2) { animation-delay: ' + Math.round(speed / 6) + 'ms; }',
        '.aibox-spinner span:nth-child(3) { animation-delay: ' + Math.round(speed / 3) + 'ms; }',
        '@keyframes aibox-bounce {',
        '  0%, 100% { transform: translateY(0); opacity: 0.5; }',
        '  50% { transform: translateY(-' + dot + 'px); opacity: 1; }',
        '}'
      ];
    } else if (type === 'bars') {
      var barW = Math.max(4, Math.round(s / 7));
      lines = [
        '.aibox-spinner { display: inline-flex; align-items: flex-end; gap: ' + Math.round(barW / 2) + 'px; height: ' + s + 'px; }',
        '.aibox-spinner span {',
        '  width: ' + barW + 'px; height: 100%; border-radius: ' + Math.round(barW / 2) + 'px;',
        '  background: ' + hex + '; transform-origin: bottom;',
        '  animation: aibox-bars ' + speed + 'ms ease-in-out infinite;',
        '}',
        '.aibox-spinner span:nth-child(2) { animation-delay: ' + Math.round(speed / 6) + 'ms; }',
        '.aibox-spinner span:nth-child(3) { animation-delay: ' + Math.round(speed / 3) + 'ms; }',
        '.aibox-spinner span:nth-child(4) { animation-delay: ' + Math.round(speed / 2) + 'ms; }',
        '@keyframes aibox-bars {',
        '  0%, 100% { transform: scaleY(0.35); }',
        '  50% { transform: scaleY(1); }',
        '}'
      ];
    } else {
      lines = [
        '.aibox-spinner {',
        '  width: ' + s + 'px; height: ' + s + 'px; border-radius: 50%;',
        '  background: ' + hex + ';',
        '  animation: aibox-pulse ' + speed + 'ms ease-in-out infinite;',
        '}',
        '@keyframes aibox-pulse {',
        '  0%, 100% { transform: scale(0.7); opacity: 0.55; }',
        '  50% { transform: scale(1); opacity: 1; }',
        '}'
      ];
    }
    var html = (type === 'dots' || type === 'bars')
      ? '<div class="aibox-spinner" role="status" aria-label="جاري التحميل"><span></span><span></span><span></span>' +
        (type === 'bars' ? '<span></span>' : '') + '</div>'
      : '<div class="aibox-spinner" role="status" aria-label="جاري التحميل"></div>';
    return { css: lines.join('\n'), html: html, type: type, size: s, color: hex, speedMs: speed };
  }
  var FONT_PAIRINGS = {
    modern: [
      { heading: 'Alexandria', body: 'IBM Plex Sans Arabic', note: 'هندسي عصري للعناوين مع نص مقروء جدًا — مناسب للمنتجات والمنصات.' },
      { heading: 'Cairo', body: 'Tajawal', note: 'ثنائي عربي مألوف وواضح على الشاشات الصغيرة.' },
      { heading: 'Rubik', body: 'Almarai', note: 'عناوين ناعمة الحواف ونص هادي للواجهات.' }
    ],
    classic: [
      { heading: 'Amiri', body: 'IBM Plex Sans Arabic', note: 'وقار كلاسيكي في العنوان وقراءة عصرية في النص.' },
      { heading: 'Aref Ruqaa', body: 'Tajawal', note: 'لمسة رقعة للعناوين القصيرة بس — متستخدمهوش في فقرات.' },
      { heading: 'Playfair Display', body: 'Source Sans 3', note: 'للمحتوى الإنجليزي الكلاسيكي، وادمج معاه عربي من اختيارك.' }
    ],
    playful: [
      { heading: 'Lemonada', body: 'Cairo', note: 'مرح وخفيف للمحتوى الشبابي والسوشيال.' },
      { heading: 'Changa', body: 'Tajawal', note: 'عناوين جريئة مضغوطة لبوسترات وعروض.' },
      { heading: 'Baloo Bhaijaan 2', body: 'Almarai', note: 'ودود ومستدير — حلو لمحتوى الأطفال والمتاجر.' }
    ],
    corporate: [
      { heading: 'IBM Plex Sans Arabic', body: 'IBM Plex Sans Arabic', note: 'عيلة واحدة بأوزان مختلفة — أأمن اختيار للشركات والتقارير.' },
      { heading: 'Almarai', body: 'Almarai', note: 'نظيف ورسمي، وبيشتغل كويس في الجداول والنماذج.' },
      { heading: 'Inter', body: 'IBM Plex Sans Arabic', note: 'للأرقام والإنجليزي في العناوين مع نص عربي متوازن.' }
    ],
    editorial: [
      { heading: 'Noto Kufi Arabic', body: 'Noto Naskh Arabic', note: 'كوفي للعناوين ونسخ للقراءة الطويلة — روح المجلات.' },
      { heading: 'Amiri', body: 'Noto Naskh Arabic', note: 'للمقالات الثقافية والدينية بنَفَس تراثي.' },
      { heading: 'Alexandria', body: 'Noto Naskh Arabic', note: 'عنوان حديث حاد مع متن تقليدي مريح للعين.' }
    ]
  };
  function fontPairingSuggest(use) {
    var pairs = FONT_PAIRINGS[use];
    if (!pairs) err('اختر استخدامًا معروفًا: عصري أو كلاسيكي أو مرح أو شركات أو تحريري.');
    var labels = { modern: 'عصري', classic: 'كلاسيكي', playful: 'مرح',
      corporate: 'شركات ورسمي', editorial: 'تحريري ومجلات' };
    var enriched = pairs.map(function (p) {
      return { heading: p.heading, body: p.body, note: p.note,
        headingStack: "'" + p.heading + "', 'Segoe UI', Tahoma, sans-serif",
        bodyStack: "'" + p.body + "', 'Segoe UI', Tahoma, sans-serif" };
    });
    var lines = ['اقتراحات مزاوجة خطوط — ' + labels[use],
      'تنبيه صريح: دي اقتراحات ذوقية من قائمة معلنة، مش قاعدة علمية. الخطوط مش مضمّنة هنا — لازم تضيفها لمشروعك (مثلًا من Google Fonts) أو تتأكد إنها على جهاز القارئ، وإلا المتصفح هيبدّلها بخط بديل.', ''];
    enriched.forEach(function (p, i) {
      lines.push((i + 1) + ') عنوان: ' + p.heading + ' — نص: ' + p.body);
      lines.push('   ' + p.note);
      lines.push('   h1, h2, h3 { font-family: ' + p.headingStack + '; }');
      lines.push('   body { font-family: ' + p.bodyStack + '; }');
      lines.push('');
    });
    return { use: use, label: labels[use], pairs: enriched, text: lines.join('\n').trim() };
  }

  /* canvas drawing helpers for batch 500 templates (user text via fillText only) */
  function drawWrappedCenter(c, text, cx, y, maxWidth, fontSize, weight, maxLines) {
    c.font = weight + ' ' + fontSize + 'px Cairo, Tahoma, sans-serif';
    var lines = wrapCanvasLines(c, text, maxWidth).slice(0, maxLines || 4);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.direction = hasArabic(text) ? 'rtl' : 'ltr';
    var lh = fontSize * 1.35;
    var startY = y - (lines.length - 1) * lh / 2;
    lines.forEach(function (line, i) { c.fillText(line, cx, startY + i * lh, maxWidth); });
    return lines.length;
  }
  function templateBackground(c, width, height, img, c1, c2, angle, overlay) {
    if (img) {
      drawCover(c, img, 0, 0, width, height);
      var rgb = parseColor(c1);
      c.fillStyle = 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' +
        Math.max(0, Math.min(0.9, overlay)) + ')';
      c.fillRect(0, 0, width, height);
    } else {
      c.fillStyle = gradientFor(c, width, height, angle, c1, c2);
      c.fillRect(0, 0, width, height);
      drawPatternOverlay(c, width, height, 'dots', '#ffffff', 0.10, 110);
    }
  }
  function withOptionalImage(ctx, v, draw) {
    if (!v.file) { draw(null, v); return; }
    var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
    cachedManyImages(ctx, [v.file]).then(function (items) {
      if (token !== ctx.imageState._token) return;
      draw(items[0].img, ctx.values());
    }).catch(function (e) {
      ctx.setResult({ text: e && e.message ? e.message : 'مش قادر أقرأ الصورة.',
        blob: null, filename: 'error.txt', mime: 'text/plain' });
    });
  }

  /*__MORE_LOGIC__*/

  var TOOLS = [
    { id: 'color-converter', cat: 'design', name: 'محول الألوان', desc: 'HEX وRGB وHSL لأي لون مع معاينة فورية.',
      keywords: 'color converter hex rgb hsl لون تحويل',
      fields: [F('color', 'اختر اللون', 'color', { value: '#5B3B2A' }),
        F('text', 'أو اكتبه (HEX / RGB / HSL)', 'text', { dir: 'ltr', placeholder: '#F2D98B أو rgb(242,217,139)' })],
      run: function (v) {
        var r = colorConvert(String(v.text || '').trim() || v.color);
        return { text: 'HEX: ' + r.hex + '\nRGB: ' + r.rgb + '\nHSL: ' + r.hsl,
          preview: { type: 'swatches', colors: [r.hex] } };
      } },
    { id: 'palette-generator', cat: 'design', name: 'مولّد لوحة ألوان', desc: 'لوحة متناسقة من لون أساسي — اضغط أي لون لنسخه.',
      keywords: 'color palette generator scheme لوحة الوان تناسق',
      fields: [F('color', 'اللون الأساسي', 'color', { value: '#12283A' }),
        SEL('scheme', 'نوع التناسق', [OPT('analogous', 'متجاورة'), OPT('complementary', 'مكملة'), OPT('triadic', 'ثلاثية'), OPT('monochrome', 'درجات لون واحد')], 'analogous')],
      run: function (v) {
        var colors = paletteGenerate(v.color, v.scheme);
        return { text: colors.join('\n'), preview: { type: 'swatches', colors: colors } };
      } },
    { id: 'gradient-generator', cat: 'design', name: 'مولّد تدرج CSS', desc: 'تدرج لوني بزاوية من اختيارك وكود CSS جاهز للنسخ.',
      keywords: 'gradient generator css linear تدرج الوان خلفية',
      fields: [F('c1', 'اللون الأول', 'color', { value: '#12283A' }),
        F('c2', 'اللون الثاني', 'color', { value: '#F2D98B' }),
        F('c3', 'اللون الثالث', 'color', { value: '#5B3B2A' }),
        F('useThird', 'استخدم اللون الثالث', 'checkbox'),
        F('angle', 'الزاوية (درجة)', 'range', { min: 0, max: 360, value: 135 })],
      run: function (v) {
        var css = gradientCss(v.c1, v.c2, v.c3, v.angle, v.useThird);
        return { text: css, filename: 'gradient.css', mime: 'text/css', preview: { type: 'gradient', css: css.replace('background: ', '').replace(/;$/, '') } };
      } },
    { id: 'shadow-generator', cat: 'design', name: 'مولّد ظل CSS', desc: 'ظل صندوقي بتحكم كامل وكود box-shadow جاهز.',
      keywords: 'box shadow generator css ظل تصميم',
      fields: [F('x', 'الإزاحة الأفقية', 'range', { min: -50, max: 50, value: 8 }),
        F('y', 'الإزاحة الرأسية', 'range', { min: -50, max: 50, value: 12 }),
        F('blur', 'التمويه (Blur)', 'range', { min: 0, max: 100, value: 24 }),
        F('spread', 'الانتشار (Spread)', 'range', { min: -30, max: 30, value: 0 }),
        F('color', 'لون الظل', 'color', { value: '#12283A' }),
        F('opacity', 'الشفافية %', 'range', { min: 0, max: 100, value: 30 })],
      run: function (v) {
        var css = shadowCss(v.x, v.y, v.blur, v.spread, v.color, v.opacity);
        return { text: css, filename: 'shadow.css', mime: 'text/css', preview: { type: 'shadow', css: css.replace('box-shadow: ', '').replace(/;$/, '') } };
      } },
    { id: 'favicon-generator', cat: 'design', name: 'مولّد Favicon', desc: 'أيقونة موقع من حرف أو نص بألوانك، بمقاسات 512 و192 و32.',
      keywords: 'favicon generator icon ايقونة موقع حرف',
      fields: [F('letter', 'الحرف أو النص القصير', 'text', { value: 'A', maxlength: 3 }),
        F('bg', 'لون الخلفية', 'color', { value: '#12283A' }),
        F('fg', 'لون الحرف', 'color', { value: '#F2D98B' }),
        SEL('shape', 'الشكل', [OPT('rounded', 'مربع بحواف دائرية'), OPT('square', 'مربع'), OPT('circle', 'دائرة')], 'rounded')],
      custom: 'favicon' },
    { id: 'image-filters', cat: 'design', name: 'فلاتر الصور', desc: 'سطوع وتباين وتشبع وأبيض وأسود وسيبيا — على جهازك.',
      keywords: 'image filters brightness contrast grayscale sepia فلاتر صورة تعديل',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('brightness', 'السطوع %', 'range', { min: 0, max: 200, value: 100 }),
        F('contrast', 'التباين %', 'range', { min: 0, max: 200, value: 100 }),
        F('saturate', 'التشبع %', 'range', { min: 0, max: 300, value: 100 }),
        F('grayscale', 'أبيض وأسود %', 'range', { min: 0, max: 100, value: 0 }),
        F('sepia', 'سيبيا %', 'range', { min: 0, max: 100, value: 0 }),
        F('invert', 'عكس الألوان %', 'range', { min: 0, max: 100, value: 0 }),
        F('blur', 'تمويه (px)', 'range', { min: 0, max: 20, value: 0 }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      custom: 'image-filters' },
    { id: 'image-rotator', cat: 'design', name: 'تدوير وعكس الصور', desc: 'دوّر الصورة 90 أو 180 أو 270 واعكسها أفقي أو رأسي.',
      keywords: 'rotate flip image تدوير عكس صورة',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('rotate', 'التدوير', [OPT('0', 'من غير تدوير'), OPT('90', '90 درجة'), OPT('180', '180 درجة'), OPT('270', '270 درجة')], '90'),
        F('flipH', 'عكس أفقي', 'checkbox'),
        F('flipV', 'عكس رأسي', 'checkbox'),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      custom: 'image-rotator' },

    { id: 'image-compressor', cat: 'design', name: 'ضغط الصور', desc: 'صغّر حجم الصورة بجودة من اختيارك — وبيعرض الحجم قبل وبعد بصدق، ولو الناتج أكبر من الأصلي هيقولك كده من غير وعود وهمية. JPEG وWebP بيضغطوا فعليًا، وPNG غالبًا مش بيصغر.',
      keywords: 'image compressor compress reduce size optimize ضغط صورة تصغير حجم جودة',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        F('quality', 'الجودة %', 'range', { min: 10, max: 100, value: 80, hint: 'أقل = حجم أصغر وجودة أقل. بتأثر في JPEG وWebP بس.' }),
        SEL('format', 'صيغة الناتج', [OPT('image/jpeg', 'JPEG'), OPT('image/webp', 'WebP'), OPT('image/png', 'PNG')], 'image/jpeg')],
      custom: 'image-compressor' },
    { id: 'image-resizer', cat: 'design', name: 'تغيير مقاس الصور', desc: 'مقاسات جاهزة للسوشيال ميديا أو مقاس مخصص بالبكسل، مع خيار الحفاظ على نسبة العرض للارتفاع.',
      keywords: 'image resizer resize dimensions instagram story youtube facebook تغيير مقاس صورة ابعاد انستجرام ستوري',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        SEL('preset', 'المقاس الجاهز', [OPT('custom', 'مقاس مخصص (اكتب العرض والارتفاع)'), OPT('1080x1080', 'انستجرام 1080×1080'), OPT('1080x1920', 'ستوري 1080×1920'), OPT('1280x720', 'يوتيوب 1280×720'), OPT('1200x628', 'فيسبوك 1200×628'), OPT('1600x900', '1600×900')], 'custom'),
        F('width', 'العرض (px)', 'number', { min: 1, max: 8000, value: 1080 }),
        F('height', 'الارتفاع (px)', 'number', { min: 1, max: 8000, value: 1080 }),
        F('keepRatio', 'الحفاظ على نسبة العرض للارتفاع', 'checkbox', { value: true }),
        SEL('format', 'صيغة الناتج', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG'), OPT('image/webp', 'WebP')], 'image/png')],
      custom: 'image-resizer' },
    { id: 'image-converter', cat: 'design', name: 'تحويل صيغة الصور', desc: 'حوّل بين PNG وJPEG وWebP على جهازك. ملحوظة: JPEG مفيهوش شفافية، فالأجزاء الشفافة هتتلون بلون الخلفية اللي تختاره — PNG وWebP بيحافظوا على الشفافية.',
      keywords: 'image converter convert png jpeg jpg webp تحويل صيغة صورة شفافية',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        SEL('format', 'الصيغة المطلوبة', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG'), OPT('image/webp', 'WebP')], 'image/webp'),
        F('bg', 'لون خلفية JPEG (للأجزاء الشفافة)', 'color', { value: '#ffffff' })],
      custom: 'image-converter' },
    { id: 'image-cropper', cat: 'design', name: 'قص الصور بنسب جاهزة', desc: 'قص من المنتصف بنسب جاهزة للسوشيال ميديا من غير ما النسبة تتشوه — الصورة بتتظبط على النسبة المطلوبة والزيادة بتتقص من الأطراف بالتساوي.',
      keywords: 'image cropper crop aspect ratio instagram قص صورة نسبة انستجرام ستوري',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        SEL('aspect', 'نسبة القص', [OPT('1:1', '1:1 — مربع'), OPT('4:5', '4:5 — بورتريه انستجرام'), OPT('9:16', '9:16 — ستوري وريلز'), OPT('16:9', '16:9 — يوتيوب'), OPT('3:2', '3:2 — تصوير كلاسيك')], '1:1'),
        SEL('format', 'صيغة الناتج', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG'), OPT('image/webp', 'WebP')], 'image/jpeg')],
      custom: 'image-cropper' },
    { id: 'svg-to-png', cat: 'design', name: 'تحويل SVG إلى PNG', desc: 'الصق كود SVG أو ارفع ملف .svg وحوّله لصورة PNG بالعرض اللي تختاره. بننضّف الكود من السكربتات والروابط الخارجية قبل الرسم (Sanitize) عشان الأمان، فأي عناصر تفاعلية أو خارجية مش هتظهر في الناتج.',
      keywords: 'svg to png convert rasterize تحويل فيكتور صورة',
      fields: [F('svg', 'كود SVG (الصقه هنا أو ارفع ملف تحت)', 'textarea', { wide: true, dir: 'ltr', placeholder: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">…</svg>' }),
        F('file', 'أو ملف SVG', 'file', { wide: true, accept: '.svg,image/svg+xml' }),
        F('width', 'العرض المطلوب (px)', 'number', { min: 16, max: 4096, value: 512, hint: 'الارتفاع بيتحسب تلقائيًا من نسبة الـSVG.' }),
        F('bg', 'لون الخلفية', 'color', { value: '#ffffff' }),
        F('transparent', 'خلفية شفافة (تجاهل لون الخلفية)', 'checkbox', { value: true })],
      custom: 'svg-to-png' },
    { id: 'image-to-base64', cat: 'design', name: 'صورة إلى Base64', desc: 'حوّل الصورة لنص Base64 بصيغة Data URL جاهز للصق في HTML أو CSS. تنبيه: النص بيبقى أكبر من ملف الصورة بحوالي التلت، والصور الكبيرة بتتقّل الصفحة — استخدمه مع الصور الصغيرة والأيقونات بس.',
      keywords: 'image to base64 data url encode embed صورة نص ترميز تضمين',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' })],
      custom: 'image-to-base64' },
    { id: 'placeholder-image', cat: 'design', name: 'صورة مؤقتة Placeholder', desc: 'صورة مؤقتة بالمقاس والألوان والنص اللي تختاره — للنماذج الأولية وحجز أماكن الصور في التصميم.',
      keywords: 'placeholder image dummy mockup صورة مؤقتة نموذج مقاس',
      fields: [F('width', 'العرض (px)', 'number', { min: 1, max: 4000, value: 800 }),
        F('height', 'الارتفاع (px)', 'number', { min: 1, max: 4000, value: 600 }),
        F('bg', 'لون الخلفية', 'color', { value: '#D9DEE6' }),
        F('fg', 'لون النص', 'color', { value: '#12283A' }),
        F('text', 'النص اللي يظهر على الصورة', 'text', { wide: true, placeholder: 'مثال: 800×600', hint: 'سيبه فاضي وهنكتب المقاس تلقائيًا.' })],
      custom: 'placeholder-image' },
    { id: 'mashrabiya-pattern', cat: 'design', name: 'مولّد نمط مشربية', desc: 'نمط زخرفي بروح المشربية — مربعات أو معيّنات أو شبكية — كملف SVG وكود CSS جاهز للخلفية.',
      keywords: 'mashrabiya pattern svg css background islamic geometric نمط مشربية زخرفة خلفية اسلامي هندسي',
      fields: [F('cell', 'حجم الخلية (px)', 'range', { min: 20, max: 120, value: 60 }),
        F('bg', 'لون الخلفية', 'color', { value: '#12283A' }),
        F('fg', 'لون الخطوط', 'color', { value: '#F4EAD5' }),
        F('accent', 'اللون المميز', 'color', { value: '#D9A441' }),
        SEL('shape', 'شكل النمط', [OPT('squares', 'مربعات'), OPT('diamonds', 'معيّنات'), OPT('lattice', 'شبكية')], 'squares')],
      run: function (v) {
        var svg = mashrabiyaSvg(v.cell, v.bg, v.fg, v.accent, v.shape);
        var css = '.mashrabiya {\n  background-color: ' + rgbToHex(parseColor(v.bg)) + ';\n' +
          '  background-image: url("data:image/svg+xml,' + encodeURIComponent(svg) + '");\n' +
          '  background-size: 480px 480px;\n}';
        return { text: svg + '\n\n<!--\nCSS:\n' + css + '\n-->\n',
          note: 'الملف المنزّل SVG سليم، وكود الـCSS موجود في آخر النص داخل تعليق — انسخه من هناك لو عايز النمط كخلفية CSS.',
          filename: 'pattern.svg', mime: 'image/svg+xml',
          preview: { type: 'svgimg', svg: svg } };
      } },
    { id: 'border-radius-generator', cat: 'design', name: 'مولّد انحناء الحواف', desc: 'انحناء موحّد أو لكل زاوية لوحدها، وكود border-radius جاهز للنسخ مع معاينة فورية.',
      keywords: 'border radius generator css rounded corners انحناء حواف زوايا دائرية',
      fields: [F('uniform', 'انحناء موحّد لكل الزوايا', 'checkbox', { value: true }),
        F('radius', 'الانحناء الموحّد (px)', 'range', { min: 0, max: 200, value: 24 }),
        F('tl', 'الزاوية العلوية اليسرى TL (px)', 'range', { min: 0, max: 200, value: 40 }),
        F('tr', 'الزاوية العلوية اليمنى TR (px)', 'range', { min: 0, max: 200, value: 8 }),
        F('br', 'الزاوية السفلية اليمنى BR (px)', 'range', { min: 0, max: 200, value: 40 }),
        F('bl', 'الزاوية السفلية اليسرى BL (px)', 'range', { min: 0, max: 200, value: 8 })],
      run: function (v) {
        var css = radiusCss(v.uniform, v.radius, v.tl, v.tr, v.br, v.bl);
        return { text: css, filename: 'border-radius.css', mime: 'text/css',
          preview: { type: 'radius', css: css.replace('border-radius: ', '').replace(/;$/, '') } };
      } },
    { id: 'flexbox-generator', cat: 'design', name: 'مولّد Flexbox', desc: 'ظبّط الاتجاه والمحاذاة والالتفاف والمسافات، وخد كود CSS جاهز مع معاينة حية للعناصر.',
      keywords: 'flexbox generator css flex layout direction justify align فليكس تخطيط محاذاة',
      fields: [SEL('direction', 'الاتجاه (flex-direction)', [OPT('row', 'row — أفقي'), OPT('row-reverse', 'row-reverse — أفقي معكوس'), OPT('column', 'column — رأسي'), OPT('column-reverse', 'column-reverse — رأسي معكوس')], 'row'),
        SEL('justify', 'المحاذاة على المحور الأساسي (justify-content)', [OPT('flex-start', 'flex-start — البداية'), OPT('center', 'center — المنتصف'), OPT('flex-end', 'flex-end — النهاية'), OPT('space-between', 'space-between — توزيع بين العناصر'), OPT('space-around', 'space-around — مسافات حول العناصر'), OPT('space-evenly', 'space-evenly — مسافات متساوية')], 'flex-start'),
        SEL('align', 'المحاذاة على المحور الفرعي (align-items)', [OPT('stretch', 'stretch — تمدد'), OPT('flex-start', 'flex-start — البداية'), OPT('center', 'center — المنتصف'), OPT('flex-end', 'flex-end — النهاية'), OPT('baseline', 'baseline — خط الأساس')], 'stretch'),
        SEL('wrap', 'الالتفاف (flex-wrap)', [OPT('nowrap', 'nowrap — سطر واحد'), OPT('wrap', 'wrap — التفاف لأسطر جديدة'), OPT('wrap-reverse', 'wrap-reverse — التفاف معكوس')], 'nowrap'),
        F('gap', 'المسافة بين العناصر gap (px)', 'range', { min: 0, max: 64, value: 16 })],
      run: function (v) {
        var css = flexCss(v.direction, v.justify, v.align, v.wrap, v.gap);
        return { text: '.container {\n  ' + css.replace(/\n/g, '\n  ') + '\n}',
          filename: 'flexbox.css', mime: 'text/css',
          preview: { type: 'flex', css: css, items: 5 } };
      } },
    { id: 'contrast-checker', cat: 'design', name: 'فاحص تباين الألوان', desc: 'نسبة تباين لون النص مع الخلفية وحكم WCAG للنص العادي والكبير بمستويي AA وAAA.',
      keywords: 'contrast checker wcag accessibility ratio تباين الوان وصولية قراءة',
      fields: [F('fg', 'لون النص', 'color', { value: '#12283A' }),
        F('bg', 'لون الخلفية', 'color', { value: '#F4EAD5' })],
      run: function (v) {
        var r = contrastRatio(v.fg, v.bg);
        function verdict(label, min, pass) {
          return label + ' (الحد الأدنى ' + fmt(min, 1) + '): ' + (pass ? 'ناجح ✓' : 'غير كافٍ ✗');
        }
        return { text: 'نسبة التباين: ' + fmt(r.ratio) + ' : 1\n' +
            verdict('النص العادي — AA', 4.5, r.aaNormal) + '\n' +
            verdict('النص الكبير — AA', 3, r.aaLarge) + '\n' +
            verdict('النص العادي — AAA', 7, r.aaaNormal) + '\n' +
            verdict('النص الكبير — AAA', 4.5, r.aaaLarge),
          note: r.aaNormal ? 'التباين كافي للنص العادي حسب WCAG AA.' :
            'التباين ضعيف للنص العادي — جرّب تغمّق لون النص أو تفتّح الخلفية. النص الكبير (18pt+ أو 14pt عريض) حدّه أقل.',
          preview: { type: 'contrast', fg: rgbToHex(parseColor(v.fg)), bg: rgbToHex(parseColor(v.bg)) } };
      } },
    { id: 'exif-remover', cat: 'design', name: 'إزالة بيانات EXIF والموقع', desc: 'إعادة ترميز الصورة على Canvas بتشيل بيانات EXIF والموقع GPS وبيانات الكاميرا من النسخة المنزّلة قبل ما تشاركها. ملحوظة: إعادة الترميز ممكن تأثر تأثير بسيط على الجودة، خصوصًا مع JPEG.',
      keywords: 'exif remover metadata gps location privacy strip ازالة بيانات موقع خصوصية صورة',
      fields: [F('file', 'الصورة', 'file', { wide: true, accept: 'image/*' }),
        SEL('format', 'صيغة الناتج', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG')], 'image/jpeg')],
      custom: 'exif-remover' },

        { id: 'watermark-image', cat: 'design', name: 'علامة مائية على صورة', desc: 'حط اسمك أو شعارك النصي على الصورة بموضع وشفافية وحجم من اختيارك، أو كررها قطريًا على الصورة كلها.',
      keywords: 'watermark image text logo copyright علامة مائية صورة حقوق اسم شعار',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('text', 'نص العلامة المائية', 'text', { wide: true, value: 'AI BOX' }),
        SEL('position', 'الموضع', [OPT('bottom-right', 'أسفل يمين'), OPT('bottom-left', 'أسفل يسار'), OPT('top-right', 'أعلى يمين'), OPT('top-left', 'أعلى يسار'), OPT('center', 'المنتصف')], 'bottom-right'),
        F('opacity', 'الشفافية %', 'range', { min: 5, max: 100, value: 55 }),
        F('size', 'حجم الخط (% من عرض الصورة)', 'range', { min: 2, max: 20, value: 5 }),
        F('color', 'لون النص', 'color', { value: '#ffffff' }),
        F('tile', 'تكرار قطري على الصورة كلها', 'checkbox'),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var text = String(val.text || '').trim();
          if (!text) { ctx.showError('اكتب نص العلامة المائية الأول.'); return; }
          var canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
          var c = canvas.getContext('2d');
          c.drawImage(img, 0, 0);
          var fontSize = Math.max(12, Math.round(canvas.width * Number(val.size) / 100));
          c.font = '800 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
          c.fillStyle = val.color;
          c.globalAlpha = Math.max(0.05, Math.min(1, Number(val.opacity) / 100));
          c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = Math.max(2, fontSize * 0.08);
          c.shadowOffsetX = 1; c.shadowOffsetY = 1;
          if (val.tile) {
            c.save();
            c.translate(canvas.width / 2, canvas.height / 2);
            c.rotate(-Math.PI / 6);
            c.textAlign = 'center'; c.textBaseline = 'middle';
            var stepX = Math.max(c.measureText(text).width * 1.7, fontSize * 6);
            var stepY = fontSize * 3.2;
            var diag = Math.sqrt(canvas.width * canvas.width + canvas.height * canvas.height);
            for (var y = -diag / 2; y <= diag / 2; y += stepY) {
              for (var x = -diag / 2; x <= diag / 2; x += stepX) c.fillText(text, x, y);
            }
            c.restore();
          } else {
            var pt = watermarkPoint(val.position, canvas.width, canvas.height, Math.round(fontSize * 0.7));
            c.textAlign = pt.align; c.textBaseline = pt.baseline;
            c.fillText(text, pt.x, pt.y, canvas.width * 0.94);
          }
          ctx.canvasToResult(canvas, val.format, '-watermark', 0.92,
            val.tile ? 'العلامة متكررة قطريًا على الصورة كلها.' : 'العلامة في الموضع اللي اخترته.');
        });
      } },
    { id: 'image-collage', cat: 'design', name: 'تجميع صور في شبكة', desc: 'اجمع حتى 30 صورة في لوحة واحدة بأعمدة وفجوات ولون خلفية من اختيارك، مع الحفاظ على نسبة كل صورة.',
      keywords: 'image collage grid photos montage تجميع صور شبكة كولاج لوحة',
      fields: [F('files', 'الصور (حتى 30 صورة، كل واحدة حتى 25MB)', 'file', { wide: true, accept: 'image/*', multiple: true }),
        F('columns', 'عدد الأعمدة', 'range', { min: 1, max: 6, value: 3 }),
        F('gap', 'الفجوة بين الصور (px)', 'range', { min: 0, max: 80, value: 12 }),
        F('bg', 'لون الخلفية', 'color', { value: '#12283A' }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/jpeg')],
      customRun: async function (ctx, v) {
        var files = v.files || [];
        if (!files.length) { emptyCustom(ctx); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var items = await cachedManyImages(ctx, files);
        if (token !== ctx.imageState._token) return;
        var val = ctx.values();
        var cols = Number(val.columns);
        var colW = Math.floor(Math.min(900, 3600 / cols));
        var layout = collageLayout(items.map(function (it) {
          return { width: it.img.naturalWidth, height: it.img.naturalHeight };
        }), cols, colW, Number(val.gap));
        var scale = Math.min(1, 8000 / layout.height, 8000 / layout.width);
        var canvas = makeCanvas(layout.width * scale, layout.height * scale);
        var c = canvas.getContext('2d');
        c.fillStyle = val.bg; c.fillRect(0, 0, canvas.width, canvas.height);
        items.forEach(function (it, i) {
          var p = layout.positions[i];
          c.drawImage(it.img, p.x * scale, p.y * scale, p.width * scale, p.height * scale);
        });
        ctx.imageState.name = 'collage'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, val.format, '-' + items.length + '-photos', 0.92,
          'اتجمعت ' + items.length + ' صورة في ' + cols + ' عمود، وكل صورة محتفظة بنسبتها الأصلية.');
      } },
    { id: 'remove-background-color', cat: 'design', name: 'إزالة خلفية بلون واحد', desc: 'حوّل لون خلفية سادة (من زاوية الصورة أو لون تختاره) لشفافية في PNG. تنبيه صريح: دي للخلفيات السادة بس — مش إزالة خلفية ذكية، ولو الخلفية فيها تدرج أو تفاصيل النتيجة هتبقى ناقصة.',
      keywords: 'remove background color transparent chroma key ازالة خلفية شفافية لون واحد png',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('source', 'لون الخلفية من', [OPT('corner', 'زاوية الصورة العلوية اليسرى'), OPT('custom', 'لون أختاره بنفسي')], 'corner'),
        F('color', 'اللون المستهدف (لو اخترت يدوي)', 'color', { value: '#ffffff' }),
        F('tolerance', 'السماحية (كل ما زادت اتشال لون أكتر)', 'range', { min: 0, max: 180, value: 42 }),
        F('feather', 'تنعيم الحواف', 'range', { min: 0, max: 80, value: 24 })],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
          var c = canvas.getContext('2d');
          c.drawImage(img, 0, 0);
          var data = c.getImageData(0, 0, canvas.width, canvas.height);
          var px = data.data;
          var target = val.source === 'custom' ? parseColor(val.color)
            : { r: px[0], g: px[1], b: px[2] };
          var tol = Number(val.tolerance), feather = Number(val.feather), cleared = 0;
          for (var i = 0; i < px.length; i += 4) {
            var dr = px[i] - target.r, dg = px[i + 1] - target.g, db = px[i + 2] - target.b;
            var dist = Math.sqrt(dr * dr + dg * dg + db * db);
            var factor = alphaForColorDistance(dist, tol, feather);
            if (factor < 1) {
              px[i + 3] = Math.round(px[i + 3] * factor);
              if (factor === 0) cleared++;
            }
          }
          c.putImageData(data, 0, 0);
          var pct = Math.round(cleared / (canvas.width * canvas.height) * 100);
          ctx.canvasToResult(canvas, 'image/png', '-transparent', null,
            'اتشال اللون ' + rgbToHex(target) + ' وبقى شفاف في حوالي ' + pct + '% من الصورة. ' +
            'دي إزالة لون واحد للخلفيات السادة بس — لو فيه بقايا زوّد السماحية، ولو أجزاء من العنصر اختفت قلّلها.');
        });
      } },
    { id: 'batch-image-compressor', cat: 'design', name: 'ضغط صور دفعة واحدة', desc: 'اضغط حتى 30 صورة مرة واحدة بجودة وصيغة من اختيارك، وكل صورة ليها زرار تحميل وحجمها قبل وبعد. PNG غالبًا مش بيصغر — JPEG وWebP هما اللي بيضغطوا فعليًا.',
      keywords: 'batch image compressor multiple compress ضغط صور دفعة جماعي تصغير حجم',
      fields: [F('files', 'الصور (حتى 30 صورة، كل واحدة حتى 25MB)', 'file', { wide: true, accept: 'image/*', multiple: true }),
        F('quality', 'الجودة %', 'range', { min: 10, max: 100, value: 78 }),
        SEL('format', 'صيغة الناتج', [OPT('image/jpeg', 'JPEG'), OPT('image/webp', 'WebP'), OPT('image/png', 'PNG')], 'image/jpeg')],
      customRun: async function (ctx, v) {
        var files = v.files || [];
        if (!files.length) { emptyCustom(ctx); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var items = await cachedManyImages(ctx, files);
        var val = ctx.values();
        var results = [];
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          var canvas = ctx.drawToCanvas(it.img, it.img.naturalWidth, it.img.naturalHeight,
            val.format === 'image/jpeg' ? '#ffffff' : null);
          var blob = await canvasBlob(canvas, val.format, Number(val.quality) / 100);
          if (token !== ctx.imageState._token) return;
          results.push({ file: it.file, blob: blob, name: batchCompressedName(it.file.name, val.format) });
        }
        var list = ctx.el('div', 'tools-batch-list');
        var lines = [];
        results.forEach(function (r) {
          var row = ctx.el('div', 'tools-batch-row');
          var info = r.name + ' — ' + ctx.fmtBytes(r.file.size) + ' ← ' + (r.blob ? ctx.fmtBytes(r.blob.size) : 'فشل');
          row.appendChild(ctx.el('span', null, info));
          var btn = ctx.el('button', 'btn btn-ghost btn-sm', 'تحميل');
          btn.type = 'button';
          btn.disabled = !r.blob;
          btn.addEventListener('click', function () { if (r.blob) ctx.downloadBlob(r.blob, r.name); });
          row.appendChild(btn);
          list.appendChild(row);
          lines.push(info);
        });
        ctx.previewEl.replaceChildren(list);
        ctx.setResult({
          text: 'اتضغطت ' + results.length + ' صورة — حمّل كل واحدة من زرارها فوق المعاينة.\n' + lines.join('\n'),
          blob: null, filename: 'batch-compression.txt', mime: 'text/plain'
        });
      } },
    { id: 'image-frame', cat: 'design', name: 'إطار وحدود للصورة', desc: 'ضيف إطار بلون وسمك من اختيارك مع زوايا دائرية وظل داخلي بسيط يدي عمق للصورة.',
      keywords: 'image frame border rounded shadow اطار صورة حدود زوايا ظل',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('thickness', 'سمك الإطار (px)', 'range', { min: 0, max: 200, value: 40 }),
        F('color', 'لون الإطار', 'color', { value: '#12283A' }),
        F('radius', 'انحناء الزوايا (px)', 'range', { min: 0, max: 200, value: 36 }),
        F('shadow', 'الظل الداخلي %', 'range', { min: 0, max: 100, value: 35 }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var size = frameCanvasSize(img.naturalWidth, img.naturalHeight, val.thickness);
          var t = size.thickness, radius = Number(val.radius);
          var canvas = makeCanvas(size.width, size.height);
          var c = canvas.getContext('2d');
          if (val.format === 'image/jpeg') { c.fillStyle = '#ffffff'; c.fillRect(0, 0, canvas.width, canvas.height); }
          roundedPath(c, 0, 0, canvas.width, canvas.height, radius);
          c.fillStyle = val.color; c.fill();
          var innerR = Math.max(0, radius - t / 2);
          c.save();
          roundedPath(c, t, t, img.naturalWidth, img.naturalHeight, innerR);
          c.clip();
          c.drawImage(img, t, t);
          var sh = Number(val.shadow) / 100;
          if (sh > 0) {
            var grad = c.createLinearGradient(0, t, 0, t + Math.max(24, img.naturalHeight * 0.08));
            grad.addColorStop(0, 'rgba(0,0,0,' + (0.45 * sh) + ')');
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            c.fillStyle = grad;
            c.fillRect(t, t, img.naturalWidth, Math.max(24, img.naturalHeight * 0.08));
            c.strokeStyle = 'rgba(0,0,0,' + (0.5 * sh) + ')';
            c.lineWidth = Math.max(2, t * 0.12);
            roundedPath(c, t + c.lineWidth / 2, t + c.lineWidth / 2,
              img.naturalWidth - c.lineWidth, img.naturalHeight - c.lineWidth, innerR);
            c.stroke();
          }
          c.restore();
          ctx.canvasToResult(canvas, val.format, '-framed', 0.92,
            'الإطار ' + t + 'px حوالين الصورة، والمقاس الكلي ' + canvas.width + '×' + canvas.height + '.');
        });
      } },
    { id: 'quote-card-generator', cat: 'design', name: 'بطاقة اقتباس', desc: 'حوّل أي اقتباس لبطاقة جاهزة للنشر بمقاس مربع أو ستوري أو أفقي، بألوانك واسم صاحب الاقتباس.',
      keywords: 'quote card generator instagram story اقتباس بطاقة حكمة مقولة نشر',
      fields: [F('text', 'نص الاقتباس', 'textarea', { wide: true, value: 'العلم في الصِّغَر كالنقش على الحجر' }),
        F('author', 'صاحب الاقتباس (اختياري)', 'text', { value: '' }),
        SEL('size', 'المقاس', [OPT('square', 'مربع 1080×1080'), OPT('story', 'ستوري 1080×1920'), OPT('landscape', 'أفقي 1200×630')], 'square'),
        F('bg', 'لون الخلفية', 'color', { value: '#12283A' }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' }),
        F('accent', 'اللون المميز', 'color', { value: '#D9A441' })],
      customRun: function (ctx, v) {
        var text = String(v.text || '').trim();
        if (!text) { emptyCustom(ctx); return; }
        var size = quoteCardSize(v.size);
        var canvas = makeCanvas(size.width, size.height);
        var c = canvas.getContext('2d');
        c.fillStyle = v.bg; c.fillRect(0, 0, size.width, size.height);
        c.globalAlpha = 0.16; c.fillStyle = v.accent;
        c.beginPath(); c.arc(size.width * 0.92, size.height * 0.08, size.width * 0.34, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(size.width * 0.04, size.height * 0.96, size.width * 0.26, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 1;
        c.fillStyle = v.accent;
        c.fillRect(size.width / 2 - 70, size.height * 0.16, 140, 8);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 150px Cairo, Tahoma, sans-serif';
        c.fillText('“', size.width / 2, size.height * 0.24);
        var maxW = size.width * 0.82, fontSize = 84, lines = [];
        while (fontSize > 30) {
          c.font = '800 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
          lines = wrapCanvasLines(c, text, maxW);
          if (lines.length * fontSize * 1.45 <= size.height * 0.42) break;
          fontSize -= 6;
        }
        c.fillStyle = v.fg;
        var startY = size.height * 0.52 - (lines.length - 1) * fontSize * 0.725;
        lines.forEach(function (line, i) {
          c.fillText(line, size.width / 2, startY + i * fontSize * 1.45, maxW);
        });
        var author = String(v.author || '').trim();
        if (author) {
          c.fillStyle = v.accent;
          c.font = '700 40px Cairo, Tahoma, sans-serif';
          c.fillText('— ' + author, size.width / 2, size.height * 0.82, maxW);
        }
        ctx.imageState.name = 'quote-card'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/png', '-' + size.width + 'x' + size.height);
      } },
    { id: 'social-size-cropper', cat: 'design', name: 'قص لمقاسات المنصات', desc: 'قصّ صورتك من المنتصف وظبّطها على مقاس منصة جاهز بالظبط — إنستجرام وفيسبوك وX ويوتيوب ولينكدإن. الزيادة بتتقص من الأطراف بالتساوي.',
      keywords: 'social media size crop instagram facebook youtube linkedin قص مقاس منصة انستجرام يوتيوب',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('preset', 'مقاس المنصة', [
          OPT('1080x1080', 'إنستجرام بوست 1080×1080'), OPT('1080x1350', 'إنستجرام بورتريه 1080×1350'),
          OPT('1080x1920', 'إنستجرام ستوري/ريلز 1080×1920'), OPT('1200x630', 'فيسبوك بوست 1200×630'),
          OPT('1640x924', 'فيسبوك غلاف 1640×924'), OPT('1600x900', 'X بوست 1600×900'),
          OPT('1500x500', 'X هيدر 1500×500'), OPT('1280x720', 'يوتيوب مصغرة 1280×720'),
          OPT('1200x627', 'لينكدإن بوست 1200×627'), OPT('1584x396', 'لينكدإن غلاف 1584×396')], '1080x1080'),
        SEL('format', 'صيغة التحميل', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG'), OPT('image/webp', 'WebP')], 'image/jpeg')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var parts = String(val.preset).split('x');
          var tw = Number(parts[0]), th = Number(parts[1]);
          var rect = centerCropRect(img.naturalWidth, img.naturalHeight, tw, th);
          var canvas = ctx.drawToCanvas(img, tw, th, val.format === 'image/jpeg' ? '#ffffff' : null,
            rect.x, rect.y, rect.width, rect.height);
          var note = 'اتقصت من المنتصف واتظبطت على ' + tw + '×' + th + ' بالظبط.';
          if (rect.width < tw || rect.height < th) {
            note += ' تنبيه: الصورة الأصلية أصغر من المقاس المستهدف، فاتكبّرت وممكن تبقى أقل حدة.';
          }
          ctx.canvasToResult(canvas, val.format, '-' + tw + 'x' + th, 0.92, note);
        });
      } },
    { id: 'social-sizes-reference', cat: 'design', name: 'مرجع مقاسات السوشيال ميديا', desc: 'جدول مقاسات صور كل منصة جاهز للنسخ أو التحميل — إنستجرام وفيسبوك وX ويوتيوب ولينكدإن وتيك توك.',
      keywords: 'social media image sizes reference dimensions مقاسات صور منصات انستجرام فيسبوك يوتيوب مرجع',
      fields: [SEL('platform', 'المنصة', [OPT('all', 'كل المنصات'), OPT('instagram', 'إنستجرام'),
        OPT('facebook', 'فيسبوك'), OPT('x', 'X (تويتر)'), OPT('youtube', 'يوتيوب'),
        OPT('linkedin', 'لينكدإن'), OPT('tiktok', 'تيك توك')], 'all')],
      run: function (v) {
        return { text: socialSizesText(v.platform), filename: 'social-media-sizes.txt', mime: 'text/plain',
          note: 'المقاسات دي هي الشائعة حاليًا — المنصات بتغيّرها أحيانًا.' };
      } },
    { id: 'youtube-thumbnail-generator', cat: 'design', name: 'صورة مصغرة ليوتيوب', desc: 'مصغرة يوتيوب 1280×720 بعنوان كبير واضح وشارة اختيارية، على لون خلفية أو صورة خلفية من عندك.',
      keywords: 'youtube thumbnail generator 1280x720 صورة مصغرة يوتيوب عنوان فيديو',
      fields: [F('title', 'عنوان الفيديو (كبير وواضح)', 'textarea', { wide: true, value: 'أفضل 5 أدوات مجانية' }),
        F('badge', 'شارة صغيرة (اختياري)', 'text', { value: 'جديد' }),
        F('file', 'صورة خلفية (اختياري، حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('bg', 'لون الخلفية (لو مفيش صورة)', 'color', { value: '#12283A' }),
        F('fg', 'لون العنوان', 'color', { value: '#ffffff' }),
        F('accent', 'لون الشارة والشريط', 'color', { value: '#D9A441' })],
      customRun: function (ctx, v) {
        var draw = function (img, val) {
          var title = String(val.title || '').trim();
          if (!title) { emptyCustom(ctx); return; }
          var canvas = makeCanvas(1280, 720);
          var c = canvas.getContext('2d');
          if (img) {
            drawCover(c, img, 0, 0, 1280, 720);
            var grad = c.createLinearGradient(0, 0, 1280, 0);
            grad.addColorStop(0, 'rgba(0,0,0,0.25)');
            grad.addColorStop(1, 'rgba(0,0,0,0.78)');
            c.fillStyle = grad; c.fillRect(0, 0, 1280, 720);
          } else {
            c.fillStyle = val.bg; c.fillRect(0, 0, 1280, 720);
            c.globalAlpha = 0.18; c.fillStyle = val.accent;
            c.beginPath(); c.arc(120, 640, 300, 0, Math.PI * 2); c.fill();
            c.globalAlpha = 1;
          }
          c.fillStyle = val.accent; c.fillRect(0, 690, 1280, 30);
          var isArabic = /[\u0600-\u06FF]/.test(title);
          var maxW = 1050, fontSize = 118, lines = [];
          while (fontSize > 44) {
            c.font = '900 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
            lines = wrapCanvasLines(c, title, maxW);
            if (lines.length <= 3 && lines.length * fontSize * 1.25 <= 430) break;
            fontSize -= 8;
          }
          c.direction = isArabic ? 'rtl' : 'ltr';
          c.textAlign = isArabic ? 'right' : 'left';
          c.textBaseline = 'middle';
          c.fillStyle = val.fg;
          c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 12; c.shadowOffsetY = 4;
          var x = isArabic ? 1190 : 90;
          var startY = 390 - (lines.length - 1) * fontSize * 0.625;
          lines.forEach(function (line, i) {
            c.fillText(line, x, startY + i * fontSize * 1.25, maxW);
          });
          c.shadowBlur = 0; c.shadowOffsetY = 0;
          var badge = String(val.badge || '').trim();
          if (badge) {
            c.font = '800 44px Cairo, Tahoma, sans-serif';
            var bw = Math.min(560, c.measureText(badge).width + 64);
            var bx = isArabic ? 1280 - 70 - bw : 70;
            roundedPath(c, bx, 56, bw, 76, 38);
            c.fillStyle = val.accent; c.fill();
            c.fillStyle = '#12283A';
            c.textAlign = 'center';
            c.fillText(badge, bx + bw / 2, 96, bw - 32);
          }
          ctx.imageState.name = 'youtube-thumbnail'; ctx.imageState.fileSize = null;
          ctx.canvasToResult(canvas, 'image/png', '-1280x720', null,
            'المصغرة 1280×720 — مقاس يوتيوب الرسمي. جرّب تصغّر المعاينة بعينك: لو العنوان مش مقروء وهو صغير، قصّره.');
        };
        if (v.file) singleImage(ctx, v, draw);
        else {
          ctx.imageState.file = null; ctx.imageState.bitmap = null;
          draw(null, v);
        }
      } },
    { id: 'css-pattern-generator', cat: 'design', name: 'أنماط خلفيات CSS', desc: 'خلفيات منقوشة بكود CSS بس من غير صور: نقط وشبكة وخطوط قطرية ومربعات شطرنج، مع معاينة فورية.',
      keywords: 'css pattern generator background dots grid diagonal checker نمط خلفية نقط شبكة',
      fields: [SEL('type', 'نوع النمط', [OPT('dots', 'نقط'), OPT('grid', 'شبكة'), OPT('diagonal', 'خطوط قطرية'), OPT('checker', 'مربعات شطرنج')], 'dots'),
        F('fg', 'لون النمط', 'color', { value: '#12283A' }),
        F('bg', 'لون الخلفية', 'color', { value: '#F4EAD5' }),
        F('size', 'حجم التكرار (px)', 'range', { min: 4, max: 200, value: 28 })],
      run: function (v) {
        var r = cssPatternCss(v.type, v.fg, v.bg, v.size);
        return { text: r.css, filename: 'pattern.css', mime: 'text/css',
          preview: { type: 'gradient', css: r.background } };
      } },
    { id: 'svg-shape-generator', cat: 'design', name: 'مولّد أشكال SVG', desc: 'نجمة وقلب وموجة وسداسي وفقاعة كلام كملفات SVG خفيفة، بكود جاهز للنسخ أو التحميل.',
      keywords: 'svg shape generator star heart wave hexagon bubble شكل نجمة قلب موجة سداسي فقاعة',
      fields: [SEL('shape', 'الشكل', [OPT('star', 'نجمة'), OPT('heart', 'قلب'), OPT('wave', 'موجة'),
        OPT('hexagon', 'سداسي'), OPT('bubble', 'فقاعة كلام')], 'star'),
        F('size', 'الحجم (px)', 'number', { min: 16, max: 2000, value: 512 }),
        F('fill', 'لون التعبئة', 'color', { value: '#D9A441' }),
        F('stroke', 'لون الحد', 'color', { value: '#12283A' }),
        F('strokeWidth', 'سمك الحد', 'range', { min: 0, max: 20, value: 0 }),
        F('param', 'بارامتر إضافي', 'range', { min: 3, max: 60, value: 5,
          hint: 'للنجمة: عدد الرؤوس (3–12). للموجة: ارتفاعها. للسداسي: زاوية الدوران. لفقاعة الكلام: طول الذيل. للقلب: حجمه النسبي.' })],
      run: function (v) {
        var svg = svgShapeSvg(v.shape, v.size, v.fill, v.stroke, v.strokeWidth, v.param);
        return { text: svg, filename: v.shape + '.svg', mime: 'image/svg+xml',
          preview: { type: 'svgimg', svg: svg } };
      } },
    { id: 'color-shades-generator', cat: 'design', name: 'درجات لون واحد', desc: 'تدرج كامل من الأفتح للأغمق لنفس اللون، بأكواد HEX جاهزة — اضغط أي درجة لنسخها.',
      keywords: 'color shades tints generator lighten darken درجات لون تفتيح تغميق',
      fields: [F('color', 'اللون الأساسي', 'color', { value: '#246BFD' }),
        F('count', 'عدد الدرجات', 'range', { min: 3, max: 21, value: 9 })],
      run: function (v) {
        var colors = colorShades(v.color, v.count);
        return { text: colors.join('\n'), filename: 'color-shades.txt', mime: 'text/plain',
          note: 'الدرجات من الأفتح للأغمق، ولونك الأصلي موجود بينها. اضغط أي لون في المعاينة لنسخه.',
          preview: { type: 'swatches', colors: colors } };
      } },
    { id: 'image-info-viewer', cat: 'design', name: 'معلومات الصورة', desc: 'اعرف أبعاد أي صورة وحجمها ونوعها ونسبتها واتجاهها — من غير أي تعديل عليها.',
      keywords: 'image info viewer dimensions size type معلومات صورة ابعاد حجم نوع',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' })],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var text = imageInfoText({
            name: val.file.name, width: img.naturalWidth, height: img.naturalHeight,
            size: val.file.size, type: val.file.type
          });
          var scale = Math.min(1, 800 / img.naturalWidth);
          var canvas = ctx.drawToCanvas(img, img.naturalWidth * scale, img.naturalHeight * scale, null);
          ctx.setResult({ text: text, blob: null, filename: 'image-info.txt', mime: 'text/plain',
            preview: { type: 'canvas', canvas: canvas } });
        });
      } },
    { id: 'pixelate-image', cat: 'design', name: 'تمويه بكسلات الصورة', desc: 'موّه الصورة كلها أو منطقة منها بالبكسلات لإخفاء وجه أو بيانات حساسة قبل النشر. كل ما كبرت البكسلات الإخفاء بقى أقوى.',
      keywords: 'pixelate image blur censor hide face تمويه بكسل اخفاء وجه بيانات خصوصية',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('mode', 'نطاق التمويه', [OPT('full', 'الصورة كلها'), OPT('region', 'منطقة محددة بالنسب')], 'region'),
        F('pixel', 'حجم البكسل (px)', 'range', { min: 4, max: 80, value: 24 }),
        F('x', 'بداية المنطقة أفقيًا %', 'range', { min: 0, max: 99, value: 35 }),
        F('y', 'بداية المنطقة رأسيًا %', 'range', { min: 0, max: 99, value: 20 }),
        F('w', 'عرض المنطقة %', 'range', { min: 1, max: 100, value: 30 }),
        F('h', 'ارتفاع المنطقة %', 'range', { min: 1, max: 100, value: 30 }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
          var c = canvas.getContext('2d');
          c.drawImage(img, 0, 0);
          var rect = pixelateRect(canvas.width, canvas.height, val.mode, val.x, val.y, val.w, val.h);
          var block = Math.max(2, Number(val.pixel));
          var small = makeCanvas(Math.max(1, Math.round(rect.width / block)),
            Math.max(1, Math.round(rect.height / block)));
          var sc = small.getContext('2d');
          sc.drawImage(canvas, rect.x, rect.y, rect.width, rect.height, 0, 0, small.width, small.height);
          c.imageSmoothingEnabled = false;
          c.drawImage(small, 0, 0, small.width, small.height, rect.x, rect.y, rect.width, rect.height);
          c.imageSmoothingEnabled = true;
          ctx.canvasToResult(canvas, val.format, '-pixelated', 0.92,
            'اتموّهت ' + (val.mode === 'full' ? 'الصورة كلها' : 'المنطقة المحددة') +
            ' ببكسلات ' + block + 'px. اتأكد بعينك إن اللي عايز تخفيه مش باين قبل ما تنشر.');
        });
      } },
    { id: 'meme-generator', cat: 'design', name: 'مولّد ميم', desc: 'صورة ونص علوي وسفلي بخط عريض وحدود واضحة — الميم الكلاسيكي في ثواني.',
      keywords: 'meme generator top bottom text ميم صورة نص علوي سفلي كوميدي',
      fields: [F('file', 'صورة الميم (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('top', 'النص العلوي', 'text', { wide: true, value: '' }),
        F('bottom', 'النص السفلي', 'text', { wide: true, value: '' }),
        F('size', 'حجم الخط (% من عرض الصورة)', 'range', { min: 3, max: 20, value: 9 }),
        F('fg', 'لون النص', 'color', { value: '#ffffff' }),
        F('stroke', 'لون الحدود', 'color', { value: '#000000' }),
        SEL('format', 'صيغة التحميل', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG')], 'image/jpeg')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
          var c = canvas.getContext('2d');
          c.drawImage(img, 0, 0);
          var fontSize = memeFontSize(canvas.width, val.size);
          c.font = '900 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
          c.textAlign = 'center';
          c.lineJoin = 'round';
          c.lineWidth = Math.max(3, fontSize / 7);
          c.strokeStyle = val.stroke;
          c.fillStyle = val.fg;
          var maxW = canvas.width * 0.94;
          function drawBlock(text, isTop) {
            var t = String(text || '').trim();
            if (!t) return;
            var lines = wrapCanvasLines(c, t, maxW).slice(0, 3);
            c.textBaseline = isTop ? 'top' : 'bottom';
            lines.forEach(function (line, i) {
              var y = isTop
                ? fontSize * 0.25 + i * fontSize * 1.15
                : canvas.height - fontSize * 0.25 - (lines.length - 1 - i) * fontSize * 1.15;
              c.strokeText(line, canvas.width / 2, y, maxW);
              c.fillText(line, canvas.width / 2, y, maxW);
            });
          }
          drawBlock(val.top, true);
          drawBlock(val.bottom, false);
          ctx.canvasToResult(canvas, val.format, '-meme', 0.92,
            String(val.top || '').trim() || String(val.bottom || '').trim()
              ? 'الميم جاهز — حمّله وانشره.' : 'اكتب نص علوي أو سفلي وهيظهر على الصورة فورًا.');
        });
      } },
    { id: 'svg-icon-customizer', cat: 'design', name: 'مخصّص أيقونات SVG', desc: 'مكتبة أيقونات بسيطة مرسومة بمسارات أصلية — اختر الأيقونة واللون والحجم وسمك الخط، وانسخ كود SVG أو حمّله ملفًا.',
      keywords: 'svg icon customizer library stroke ايقونة ايقونات مكتبة نسخ تحميل',
      fields: [SEL('icon', 'الأيقونة', [OPT('home', 'بيت'), OPT('heart', 'قلب'), OPT('star', 'نجمة'),
        OPT('search', 'بحث'), OPT('user', 'مستخدم'), OPT('settings', 'إعدادات'), OPT('mail', 'بريد'),
        OPT('phone', 'هاتف'), OPT('camera', 'كاميرا'), OPT('download', 'تحميل'), OPT('check', 'صح'),
        OPT('arrow-right', 'سهم'), OPT('bell', 'تنبيه'), OPT('calendar', 'تقويم'), OPT('pin', 'موقع'),
        OPT('play', 'تشغيل'), OPT('cart', 'سلة شراء'), OPT('edit', 'تعديل')], 'heart'),
        F('color', 'لون الأيقونة', 'color', { value: '#12283A' }),
        F('size', 'الحجم (px)', 'range', { min: 12, max: 512, value: 96 }),
        F('strokeWidth', 'سمك الخط', 'range', { min: 0.5, max: 4, step: 0.1, value: 2 })],
      run: function (v) {
        var svg = svgIconSvg(v.icon, v.color, v.size, v.strokeWidth);
        return { text: svg, filename: 'icon-' + v.icon + '.svg', mime: 'image/svg+xml',
          note: 'انسخ الكود والصقه في مشروعك، أو حمّله ملف SVG. الأيقونات بسيطة ومرسومة خصيصًا للأداة دي.',
          preview: { type: 'svgimg', svg: svg } };
      } },
    { id: 'business-card-generator', cat: 'design', name: 'مولّد بطاقة أعمال', desc: 'بطاقة أعمال 1050×600 (مقاس طباعة شائع) باسمك ومسمّاك وبيانات التواصل، بثلاثة قوالب وألوانك — تحميل PNG.',
      keywords: 'business card generator name card print بطاقة اعمال كارت شخصي اسم تواصل طباعة',
      fields: [F('name', 'الاسم', 'text', { wide: true, value: 'محمود زكريا' }),
        F('title', 'المسمى الوظيفي', 'text', { value: 'Art Director' }),
        F('company', 'الشركة أو العلامة', 'text', { value: '' }),
        F('phone', 'الهاتف / واتساب', 'text', { dir: 'ltr', value: '' }),
        F('email', 'البريد الإلكتروني', 'text', { dir: 'ltr', value: '' }),
        F('website', 'الموقع أو حساب التواصل', 'text', { dir: 'ltr', value: '' }),
        SEL('template', 'القالب', [OPT('classic', 'كلاسيك — شريط جانبي'), OPT('modern', 'عصري — دوائر'),
          OPT('minimal', 'بسيط — إطار رفيع')], 'classic'),
        F('bg', 'لون الخلفية', 'color', { value: '#12283A' }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' }),
        F('accent', 'اللون المميز', 'color', { value: '#D9A441' })],
      customRun: function (ctx, v) {
        var d = businessCardData(v.name, v.title, v.company, v.phone, v.email, v.website, v.template);
        var canvas = makeCanvas(d.width, d.height);
        var c = canvas.getContext('2d');
        c.fillStyle = v.bg; c.fillRect(0, 0, d.width, d.height);
        if (d.template === 'classic') { c.fillStyle = v.accent; c.fillRect(d.width - 26, 0, 26, d.height); }
        else if (d.template === 'modern') {
          c.globalAlpha = 0.2; c.fillStyle = v.accent;
          c.beginPath(); c.arc(d.width - 60, 40, 260, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.arc(40, d.height - 20, 170, 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1;
        } else {
          c.strokeStyle = v.accent; c.lineWidth = 3;
          c.strokeRect(34, 34, d.width - 68, d.height - 68);
        }
        var rtl = hasArabic(d.name);
        var alignX = d.template === 'minimal' ? d.width / 2 : (rtl ? d.width - 90 : 90);
        c.direction = rtl ? 'rtl' : 'ltr';
        c.textAlign = d.template === 'minimal' ? 'center' : (rtl ? 'right' : 'left');
        c.textBaseline = 'middle';
        var y = d.contacts.length ? 170 : 220;
        fitCanvasFont(c, d.name, d.width - 220, 92, '900');
        c.fillStyle = v.fg; c.fillText(d.name, alignX, y, d.width - 180);
        if (d.title) {
          y += 82;
          fitCanvasFont(c, d.title, d.width - 260, 46, '700');
          c.fillStyle = v.accent; c.fillText(d.title, alignX, y, d.width - 220);
        }
        if (d.company) {
          y += 64;
          fitCanvasFont(c, d.company, d.width - 260, 40, '700');
          c.globalAlpha = 0.85; c.fillStyle = v.fg;
          c.fillText(d.company, alignX, y, d.width - 220);
          c.globalAlpha = 1;
        }
        if (d.contacts.length) {
          c.fillStyle = v.accent;
          var lineW = 150;
          c.fillRect(d.template === 'minimal' ? d.width / 2 - lineW / 2 : (rtl ? alignX - lineW : alignX), 392, lineW, 6);
          c.font = '600 36px Cairo, Tahoma, sans-serif';
          c.fillStyle = v.fg;
          d.contacts.forEach(function (line, i) {
            c.direction = hasArabic(line) ? 'rtl' : 'ltr';
            c.fillText(line, alignX, 448 + i * 52, d.width - 180);
          });
        }
        ctx.imageState.name = 'business-card'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/png', '-1050x600', null,
          'البطاقة 1050×600 بكسل (3.5×2 بوصة عند 300dpi تقريبًا). راجع بيانات التواصل بعينك قبل الطباعة.');
      } },
    { id: 'book-cover-generator', cat: 'design', name: 'مولّد غلاف كتاب ومنشور', desc: 'غلاف كتاب 1600×2400 أو منشور سوشيال بعنوان ومؤلف وعنوان فرعي، بثلاثة قوالب بسيطة وألوانك — تحميل PNG.',
      keywords: 'book cover generator post cover title author غلاف كتاب منشور عنوان مؤلف تصميم',
      fields: [F('title', 'العنوان', 'textarea', { wide: true, value: 'حكايات من التاريخ' }),
        F('subtitle', 'عنوان فرعي (اختياري)', 'text', { wide: true, value: '' }),
        F('author', 'اسم المؤلف', 'text', { value: '' }),
        SEL('format', 'المقاس', [OPT('book', 'غلاف كتاب 1600×2400'), OPT('post', 'منشور 1080×1350'),
          OPT('square', 'مربع 1080×1080')], 'book'),
        SEL('template', 'القالب', [OPT('bands', 'أشرطة علوية وسفلية'), OPT('circle', 'دائرة مميزة'),
          OPT('frame', 'إطار مزدوج')], 'bands'),
        F('bg', 'لون الخلفية', 'color', { value: '#0E2A47' }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' }),
        F('accent', 'اللون المميز', 'color', { value: '#D9A441' })],
      customRun: function (ctx, v) {
        var d = bookCoverData(v.title, v.author, v.subtitle, v.format, v.template);
        var W = d.width, H = d.height;
        var canvas = makeCanvas(W, H);
        var c = canvas.getContext('2d');
        c.fillStyle = v.bg; c.fillRect(0, 0, W, H);
        if (d.template === 'bands') {
          c.fillStyle = v.accent;
          c.fillRect(0, 0, W, H * 0.045); c.fillRect(0, H * 0.955, W, H * 0.045);
          c.globalAlpha = 0.5; c.fillRect(0, H * 0.065, W, 4); c.fillRect(0, H * 0.93, W, 4);
          c.globalAlpha = 1;
        } else if (d.template === 'circle') {
          c.globalAlpha = 0.22; c.fillStyle = v.accent;
          c.beginPath(); c.arc(W / 2, H * 0.4, W * 0.42, 0, Math.PI * 2); c.fill();
          c.globalAlpha = 1;
          c.strokeStyle = v.accent; c.lineWidth = Math.max(3, W * 0.004);
          c.beginPath(); c.arc(W / 2, H * 0.4, W * 0.42, 0, Math.PI * 2); c.stroke();
        } else {
          c.strokeStyle = v.accent; c.lineWidth = Math.max(4, W * 0.006);
          c.strokeRect(W * 0.05, H * 0.04, W * 0.9, H * 0.92);
          c.lineWidth = 2;
          c.strokeRect(W * 0.075, H * 0.055, W * 0.85, H * 0.89);
        }
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.direction = hasArabic(d.title) ? 'rtl' : 'ltr';
        var maxW = W * 0.8, fontSize = W * 0.115, lines = [];
        while (fontSize > W * 0.04) {
          c.font = '900 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
          lines = wrapCanvasLines(c, d.title, maxW);
          if (lines.length <= 4 && lines.length * fontSize * 1.35 <= H * 0.36) break;
          fontSize -= W * 0.008;
        }
        c.fillStyle = v.fg;
        var startY = H * 0.4 - (lines.length - 1) * fontSize * 0.675;
        lines.forEach(function (line, i) { c.fillText(line, W / 2, startY + i * fontSize * 1.35, maxW); });
        var ruleY = H * 0.4 + lines.length * fontSize * 0.675 + H * 0.045;
        c.fillStyle = v.accent;
        c.fillRect(W / 2 - W * 0.07, ruleY, W * 0.14, Math.max(5, H * 0.004));
        if (d.subtitle) {
          c.direction = hasArabic(d.subtitle) ? 'rtl' : 'ltr';
          fitCanvasFont(c, d.subtitle, maxW, W * 0.042, '600');
          c.globalAlpha = 0.9; c.fillStyle = v.fg;
          c.fillText(d.subtitle, W / 2, ruleY + H * 0.055, maxW);
          c.globalAlpha = 1;
        }
        if (d.author) {
          c.direction = hasArabic(d.author) ? 'rtl' : 'ltr';
          fitCanvasFont(c, d.author, maxW, W * 0.05, '800');
          c.fillStyle = v.accent;
          c.fillText(d.author, W / 2, H * 0.86, maxW);
        }
        ctx.imageState.name = 'book-cover'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/png', '-' + W + 'x' + H, null,
          'قالب بسيط للبداية — لو الغلاف للنشر التجاري راجع مقاسات ومتطلبات دار النشر أو المنصة.');
      } },
    { id: 'image-sharpen', cat: 'design', name: 'تحسين حدة الصورة', desc: 'فلتر حدة بسيط (Convolution) بقوة من اختيارك يبرز التفاصيل والحواف. تنبيه: القوة العالية ممكن تعمل هالات حوالين الحواف وتبرز الضوضاء.',
      keywords: 'image sharpen convolution enhance details حدة صورة تحسين تفاصيل وضوح',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('strength', 'قوة الحدة', 'range', { min: 0, max: 100, value: 45 }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var kernel = sharpenKernel(val.strength);
          pixelToolResult(ctx, img, val, 3000, '-sharpened',
            Number(val.strength) === 0 ? 'القوة صفر — الناتج زي الأصلي.' :
              'اتطبق فلتر حدة بقوة ' + val.strength + '. لو ظهرت هالات أو ضوضاء قلّل القوة.',
            function (data, w, h) {
              var out = convolvePixels(data, w, h, kernel);
              data.set(out);
              return '';
            });
        });
      } },
    { id: 'image-denoise', cat: 'design', name: 'تقليل ضوضاء الصورة (بسيط)', desc: 'تقليل ضوضاء بسيط بفلتر وسيط (Median) أو تمويه خفيف 3×3 — مش إزالة ضوضاء ذكية، وبيخفف التفاصيل الدقيقة مع الضوضاء.',
      keywords: 'image denoise noise reduction median blur تقليل ضوضاء تنعيم صورة حبيبات',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('method', 'الطريقة', [OPT('median', 'وسيط Median — أحسن للضوضاء النقطية'),
          OPT('blur', 'تمويه خفيف — أنعم وأبسط')], 'median'),
        F('strength', 'قوة التقليل %', 'range', { min: 0, max: 100, value: 60 }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          pixelToolResult(ctx, img, val, 1600, '-denoised',
            'تقليل ضوضاء بسيط بطريقة ' + (val.method === 'median' ? 'الوسيط' : 'التمويه الخفيف') +
              ' وقوة ' + val.strength + '%. لو التفاصيل بقت طرية قلّل القوة.',
            function (data, w, h) {
              data.set(denoisePixels(data, w, h, val.method, val.strength));
              return '';
            });
        });
      } },
    { id: 'selective-color-image', cat: 'design', name: 'لون واحد في صورة أبيض وأسود', desc: 'حوّل الصورة لأبيض وأسود وسيب لون واحد بس زي ما هو — بتسامح وتنعيم انتقال من اختيارك.',
      keywords: 'selective color black white keep color splash ابيض اسود لون واحد ابقاء لون',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('color', 'اللون اللي يفضل', 'color', { value: '#C63D38' }),
        F('tolerance', 'تسامح اللون', 'range', { min: 0, max: 220, value: 70 }),
        F('feather', 'تنعيم الانتقال', 'range', { min: 0, max: 120, value: 40 }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          pixelToolResult(ctx, img, val, 3000, '-selective-color',
            'اللون المستهدف فضل ملوّن وباقي الصورة أبيض وأسود.',
            function (data, w, h) {
              var r = selectiveColorPixels(data, w, h, val.color, val.tolerance, val.feather);
              data.set(r.data);
              return 'حوالي ' + r.keptPercent + '% من الصورة فضل ملوّن. لو اللون ناقص زوّد التسامح، ولو ألوان تانية دخلت قلّله.';
            });
        });
      } },
    { id: 'image-histogram', cat: 'design', name: 'هيستوجرام الصورة', desc: 'رسم توزيع الأحمر والأخضر والأزرق والسطوع في صورتك مع متوسط كل قناة — وحمّل الرسم PNG.',
      keywords: 'image histogram rgb luminance distribution هيستوجرام توزيع الوان سطوع صورة',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' })],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var prep = scaledImageCanvas(img, 1000, false);
          var data = prep.ctx.getImageData(0, 0, prep.canvas.width, prep.canvas.height).data;
          var stats = histogramData(data, prep.canvas.width, prep.canvas.height);
          var W = 1000, H = 600, padL = 50, padB = 46, padT = 56;
          var canvas = makeCanvas(W, H);
          var c = canvas.getContext('2d');
          c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
          c.fillStyle = '#12283A';
          c.font = '800 30px Cairo, Tahoma, sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('هيستوجرام RGB والسطوع', W / 2, 30);
          var plotW = W - padL - 24, plotH = H - padT - padB;
          c.strokeStyle = '#cccccc'; c.lineWidth = 1;
          for (var gy = 0; gy <= 4; gy++) {
            var yy = padT + plotH * gy / 4;
            c.beginPath(); c.moveTo(padL, yy); c.lineTo(padL + plotW, yy); c.stroke();
          }
          var series = [
            { key: 'lum', color: 'rgba(90,90,90,0.45)' },
            { key: 'r', color: 'rgba(220,50,50,0.55)' },
            { key: 'g', color: 'rgba(40,170,80,0.55)' },
            { key: 'b', color: 'rgba(50,90,230,0.55)' }
          ];
          series.forEach(function (s) {
            c.fillStyle = s.color;
            c.beginPath();
            c.moveTo(padL, padT + plotH);
            for (var i = 0; i < 256; i++) {
              var x = padL + plotW * i / 255;
              var y = padT + plotH - (stats.bins[s.key][i] / stats.maxBin) * plotH;
              c.lineTo(x, y);
            }
            c.lineTo(padL + plotW, padT + plotH);
            c.closePath(); c.fill();
          });
          c.fillStyle = '#444444';
          c.font = '600 20px Cairo, Tahoma, sans-serif';
          c.fillText('0 (غامق)', padL + 44, H - 22);
          c.fillText('255 (فاتح)', padL + plotW - 50, H - 22);
          var note = histogramText(stats) +
            (prep.scaled ? '\nاتحلل على نسخة مصغرة ' + prep.canvas.width + '×' + prep.canvas.height + ' — المتوسطات تقريبية بس قريبة جدًا.' : '');
          ctx.canvasToResult(canvas, 'image/png', '-histogram', null, note);
        });
      } },
    { id: 'dominant-color-extractor', cat: 'design', name: 'استخراج الألوان المهيمنة', desc: 'أكتر ألوان مسيطرة على صورتك بعدد من اختيارك مع أكواد HEX ونسبة كل لون تقريبًا — ومعاينة وحمّل لوحة الألوان PNG.',
      keywords: 'dominant colors extractor palette from image الوان مهيمنة استخراج لوحة صورة hex',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('count', 'عدد الألوان', 'range', { min: 2, max: 10, value: 6 })],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var prep = scaledImageCanvas(img, 600, false);
          var data = prep.ctx.getImageData(0, 0, prep.canvas.width, prep.canvas.height).data;
          var colors = dominantColors(data, prep.canvas.width, prep.canvas.height, val.count);
          var W = 1000;
          var imgH = Math.min(620, Math.round(W * img.naturalHeight / img.naturalWidth));
          var stripH = 170;
          var canvas = makeCanvas(W, imgH + stripH);
          var c = canvas.getContext('2d');
          c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, canvas.height);
          drawCover(c, img, 0, 0, W, imgH);
          var sw = W / colors.length;
          colors.forEach(function (col, i) {
            c.fillStyle = col.hex;
            c.fillRect(i * sw, imgH, sw, stripH - 52);
            c.fillStyle = '#12283A';
            c.font = '800 24px Cairo, Tahoma, sans-serif';
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(col.hex, i * sw + sw / 2, imgH + stripH - 26, sw - 8);
          });
          var lines = colors.map(function (col, i) {
            return (i + 1) + '. ' + col.hex + ' — حوالي ' + col.percent + '% من الصورة';
          });
          ctx.canvasToResult(canvas, 'image/png', '-dominant-colors', null,
            'الألوان المهيمنة (تقريبية، من تجميع درجات قريبة):\n' + lines.join('\n'));
        });
      } },
    { id: 'css-grid-generator', cat: 'design', name: 'مولّد CSS Grid', desc: 'شبكة أعمدة وصفوف وفجوات من اختيارك مع معاينة حية وكود CSS جاهز للنسخ.',
      keywords: 'css grid generator columns rows gap شبكة اعمدة صفوف فجوات تخطيط',
      fields: [F('columns', 'عدد الأعمدة', 'range', { min: 1, max: 12, value: 3 }),
        F('rows', 'عدد الصفوف', 'range', { min: 1, max: 12, value: 2 }),
        F('columnGap', 'فجوة الأعمدة (px)', 'range', { min: 0, max: 80, value: 16 }),
        F('rowGap', 'فجوة الصفوف (px)', 'range', { min: 0, max: 80, value: 16 })],
      customRun: function (ctx, v) {
        var r = cssGridCss(v.columns, v.rows, v.columnGap, v.rowGap);
        var grid = ctx.el('div');
        grid.style.display = 'grid';
        grid.style.gridTemplateColumns = 'repeat(' + r.columns + ', 1fr)';
        grid.style.gridTemplateRows = 'repeat(' + r.rows + ', 56px)';
        grid.style.columnGap = r.columnGap + 'px';
        grid.style.rowGap = r.rowGap + 'px';
        grid.style.width = '100%';
        for (var i = 1; i <= r.items; i++) {
          var cell = ctx.el('span', null, String(i));
          cell.style.display = 'flex';
          cell.style.alignItems = 'center';
          cell.style.justifyContent = 'center';
          cell.style.borderRadius = '12px';
          cell.style.background = '#D9A441';
          cell.style.color = '#12283A';
          cell.style.fontWeight = '900';
          grid.appendChild(cell);
        }
        previewBox(ctx, grid);
        ctx.setResult({ text: r.css, filename: 'grid.css', mime: 'text/css' });
      } },
    { id: 'css-animation-generator', cat: 'design', name: 'مولّد حركات CSS', desc: 'حركات جاهزة: ظهور وانزلاق وقفز وتكبير، بمدة وتكرار وتوقيت من اختيارك مع معاينة حية وكود keyframes.',
      keywords: 'css animation generator keyframes fade slide bounce zoom حركة انيميشن ظهور قفز',
      fields: [SEL('type', 'نوع الحركة', [OPT('fade', 'ظهور تدريجي Fade'), OPT('slide', 'انزلاق لأعلى Slide'),
        OPT('bounce', 'قفز Bounce'), OPT('zoom', 'تكبير Zoom')], 'bounce'),
        F('duration', 'المدة (مللي ثانية)', 'range', { min: 200, max: 5000, step: 100, value: 900 }),
        SEL('iterations', 'التكرار', [OPT('infinite', 'لا نهائي'), OPT('1', 'مرة واحدة'),
          OPT('2', 'مرتين'), OPT('3', '3 مرات'), OPT('5', '5 مرات')], 'infinite'),
        SEL('timing', 'التوقيت (Timing)', [OPT('ease', 'ease'), OPT('linear', 'linear'),
          OPT('ease-in', 'ease-in'), OPT('ease-out', 'ease-out'), OPT('ease-in-out', 'ease-in-out')], 'ease')],
      customRun: function (ctx, v) {
        var r = cssAnimationCss(v.type, v.duration, v.iterations, v.timing);
        var stage = ctx.el('div');
        stage.style.minHeight = '170px';
        stage.style.display = 'flex';
        stage.style.alignItems = 'center';
        stage.style.justifyContent = 'center';
        stage.style.width = '100%';
        var ball = ctx.el('div', null, 'حركة');
        ball.style.width = '110px'; ball.style.height = '110px';
        ball.style.borderRadius = '28px';
        ball.style.background = '#246BFD';
        ball.style.color = '#ffffff';
        ball.style.display = 'flex';
        ball.style.alignItems = 'center';
        ball.style.justifyContent = 'center';
        ball.style.fontWeight = '900';
        ball.style.fontSize = '22px';
        stage.appendChild(ball);
        previewBox(ctx, stage);
        if (ball.animate) {
          ball.animate(r.frames, { duration: r.durationMs, iterations: r.iterations, easing: r.timing });
        }
        ctx.setResult({ text: r.css, filename: 'animation.css', mime: 'text/css',
          note: 'المعاينة شغالة بنفس إعدادات الكود. حط كلاس animated على العنصر اللي عايز تحركه.' });
      } },
    { id: 'css-clip-path-generator', cat: 'design', name: 'مولّد قص CSS Clip-Path', desc: 'أشكال قص جاهزة: مثلث وسداسي ونجمة وموجة ومعيّن ودائرة، مع معاينة وكود clip-path للنسخ.',
      keywords: 'css clip-path generator triangle hexagon star wave قص شكل مثلث سداسي نجمة موجة',
      fields: [SEL('shape', 'الشكل', [OPT('triangle', 'مثلث'), OPT('hexagon', 'سداسي'),
        OPT('star', 'نجمة'), OPT('wave', 'موجة سفلية'), OPT('diamond', 'معيّن'), OPT('circle', 'دائرة')], 'hexagon'),
        F('param', 'بارامتر الشكل', 'range', { min: 2, max: 50, value: 5,
          hint: 'للنجمة: عدد الرؤوس (3–12). للموجة: ارتفاعها % (2–30). للدائرة: نصف القطر % (10–50). باقي الأشكال مش محتاجاه.' }),
        F('color', 'لون المعاينة', 'color', { value: '#246BFD' })],
      customRun: function (ctx, v) {
        var r = cssClipPathCss(v.shape, v.param);
        var box = ctx.el('div');
        box.style.width = 'min(320px, 80vw)';
        box.style.height = '240px';
        box.style.background = 'linear-gradient(135deg, ' + rgbToHex(parseColor(v.color)) + ', #D9A441)';
        box.style.clipPath = r.clipPath;
        previewBox(ctx, box);
        ctx.setResult({ text: r.css, filename: 'clip-path.css', mime: 'text/css',
          note: 'حط كلاس clipped على صورة أو عنصر وهيتقص بنفس الشكل.' });
      } },
    { id: 'glassmorphism-generator', cat: 'design', name: 'مولّد التأثير الزجاجي', desc: 'بطاقة زجاجية شفافة بتمويه خلفية وحدود وانحناء من اختيارك، مع معاينة على خلفية ملونة وكود CSS.',
      keywords: 'glassmorphism generator glass blur transparent زجاجي شفافية تمويه بطاقة',
      fields: [F('color', 'لون الزجاج', 'color', { value: '#ffffff' }),
        F('opacity', 'شفافية الخلفية %', 'range', { min: 0, max: 90, value: 18 }),
        F('blur', 'قوة التمويه (px)', 'range', { min: 0, max: 60, value: 14 }),
        F('borderOpacity', 'شفافية الحدود %', 'range', { min: 0, max: 100, value: 35 }),
        F('radius', 'انحناء الزوايا (px)', 'range', { min: 0, max: 80, value: 20 })],
      customRun: function (ctx, v) {
        var r = glassmorphismCss(v.color, v.opacity, v.blur, v.borderOpacity, v.radius);
        var stage = ctx.el('div');
        stage.style.width = '100%';
        stage.style.minHeight = '220px';
        stage.style.borderRadius = '18px';
        stage.style.background = 'linear-gradient(135deg, #246BFD, #B5462A 55%, #D9A441)';
        stage.style.display = 'flex';
        stage.style.alignItems = 'center';
        stage.style.justifyContent = 'center';
        stage.style.padding = '28px';
        var card = ctx.el('div', null, 'بطاقة زجاجية');
        card.style.background = r.background;
        card.style.backdropFilter = r.backdropFilter;
        card.style.webkitBackdropFilter = r.backdropFilter;
        card.style.border = r.border;
        card.style.borderRadius = r.borderRadius;
        card.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.18)';
        card.style.color = '#ffffff';
        card.style.fontWeight = '900';
        card.style.fontSize = '24px';
        card.style.padding = '34px 52px';
        stage.appendChild(card);
        ctx.previewEl.replaceChildren(stage);
        ctx.setResult({ text: r.css, filename: 'glass.css', mime: 'text/css',
          note: 'التأثير بيبان فوق خلفية ملونة أو صورة — على خلفية سادة مش هيبان.' });
      } },
    { id: 'gradient-text-generator', cat: 'design', name: 'مولّد نص بتدرج لوني', desc: 'عنوان بتدرج لوني من لونين أو تلاتة بزاوية وحجم من اختيارك، مع معاينة حية وكود CSS.',
      keywords: 'gradient text generator css heading نص تدرج لوني عنوان الوان',
      fields: [F('text', 'نص المعاينة', 'text', { wide: true, value: 'عنوان بتدرج لوني' }),
        F('c1', 'اللون الأول', 'color', { value: '#246BFD' }),
        F('c2', 'اللون الثاني', 'color', { value: '#B5462A' }),
        F('c3', 'اللون الثالث', 'color', { value: '#D9A441' }),
        F('useThird', 'استخدم اللون الثالث', 'checkbox'),
        F('angle', 'زاوية التدرج (درجة)', 'range', { min: -180, max: 180, value: 90 }),
        F('size', 'حجم الخط (px)', 'range', { min: 16, max: 120, value: 56 })],
      customRun: function (ctx, v) {
        var text = cleanLine(v.text, 'نص المعاينة', 120, true);
        var r = gradientTextCss(v.c1, v.c2, v.c3, v.angle, v.size, v.useThird);
        var el = ctx.el('div', null, text);
        el.style.background = r.background;
        el.style.webkitBackgroundClip = 'text';
        el.style.backgroundClip = 'text';
        el.style.color = 'transparent';
        el.style.fontSize = r.fontSize + 'px';
        el.style.fontWeight = '900';
        el.style.textAlign = 'center';
        el.style.lineHeight = '1.4';
        previewBox(ctx, el);
        ctx.setResult({ text: r.css, filename: 'gradient-text.css', mime: 'text/css',
          note: 'حط كلاس gradient-text على العنوان. خلي بالك: تباين النص المتدرج مع الخلفية مسؤوليتك.' });
      } },
    { id: 'color-blindness-simulator', cat: 'design', name: 'محاكاة عمى الألوان', desc: 'شوف لوحة ألوانك زي ما ممكن يشوفها مصاب بأنواع عمى الألوان الشائعة — محاكاة تقريبية بمصفوفات تحويل معلنة، مش تشخيص طبي.',
      keywords: 'color blindness simulator protanopia deuteranopia tritanopia accessibility عمى الوان محاكاة لوحة',
      fields: [F('palette', 'ألوان اللوحة (HEX مفصولة بمسافة أو فاصلة)', 'textarea',
          { wide: true, dir: 'ltr', value: '#C63D38 #2E9E5B #246BFD #D9A441 #7B4FA6' }),
        SEL('type', 'نوع عمى الألوان', [OPT('deuteranopia', 'أخضر — Deuteranopia (الأشيع)'),
          OPT('protanopia', 'أحمر — Protanopia'), OPT('tritanopia', 'أزرق — Tritanopia'),
          OPT('achromatopsia', 'كلي — أبيض وأسود')], 'deuteranopia')],
      customRun: function (ctx, v) {
        var rows = colorBlindnessPalette(v.palette, v.type);
        var wrap = ctx.el('div');
        wrap.style.width = '100%';
        function rowEl(label, key) {
          var row = ctx.el('div');
          row.style.display = 'flex'; row.style.gap = '8px'; row.style.alignItems = 'stretch';
          row.style.marginBottom = '10px';
          var lab = ctx.el('span', null, label);
          lab.style.minWidth = '74px'; lab.style.fontWeight = '900';
          lab.style.display = 'flex'; lab.style.alignItems = 'center';
          row.appendChild(lab);
          rows.forEach(function (r) {
            var sw = ctx.el('div', null, r[key]);
            sw.style.flex = '1'; sw.style.minHeight = '64px';
            sw.style.borderRadius = '12px';
            sw.style.background = r[key];
            sw.style.color = '#ffffff';
            sw.style.textShadow = '0 1px 3px rgba(0,0,0,0.65)';
            sw.style.fontSize = '12px'; sw.style.fontWeight = '800';
            sw.style.display = 'flex'; sw.style.alignItems = 'flex-end';
            sw.style.justifyContent = 'center'; sw.style.padding = '5px 2px';
            sw.style.direction = 'ltr';
            row.appendChild(sw);
          });
          return row;
        }
        wrap.appendChild(rowEl('الأصلي', 'original'));
        wrap.appendChild(rowEl('المحاكاة', 'simulated'));
        previewBox(ctx, wrap);
        var lines = rows.map(function (r) { return r.original + ' ← ' + r.simulated; });
        ctx.setResult({
          text: 'محاكاة تقريبية (' + v.type + ') — الأصلي ← كما يظهر:\n' + lines.join('\n') +
            '\nملحوظة: دي محاكاة بمصفوفة تحويل مبسطة للمساعدة في التصميم، مش قياس طبي دقيق.',
          filename: 'color-blindness-simulation.txt', mime: 'text/plain'
        });
      } },
    { id: 'typography-scale-generator', cat: 'design', name: 'مولّد سلم أحجام الخطوط', desc: 'سلم خطوط متناسق من حجم أساسي ونسبة، بقيم px وrem ومتغيرات CSS جاهزة — مع معاينة لكل درجة.',
      keywords: 'typography scale generator font sizes rem modular scale سلم خطوط احجام نصوص',
      fields: [F('base', 'الحجم الأساسي (px)', 'range', { min: 12, max: 22, value: 16 }),
        F('ratio', 'نسبة السلم', 'range', { min: 1.05, max: 1.8, step: 0.01, value: 1.25 }),
        F('steps', 'عدد الدرجات', 'range', { min: 4, max: 10, value: 8 }),
        F('sample', 'نص المعاينة', 'text', { wide: true, value: 'نص تجريبي للمعاينة' })],
      customRun: function (ctx, v) {
        var sample = cleanLine(v.sample, 'نص المعاينة', 80) || 'نص تجريبي';
        var r = typographyScale(v.base, v.ratio, v.steps);
        var wrap = ctx.el('div');
        wrap.style.width = '100%';
        r.entries.slice().reverse().forEach(function (e) {
          var row = ctx.el('div');
          row.style.display = 'flex'; row.style.gap = '14px';
          row.style.alignItems = 'baseline'; row.style.marginBottom = '8px';
          var meta = ctx.el('span', null, e.name + ' · ' + e.px + 'px · ' + e.rem + 'rem');
          meta.style.minWidth = '170px'; meta.style.fontSize = '13px';
          meta.style.fontWeight = '800'; meta.style.opacity = '0.75';
          meta.style.direction = 'ltr'; meta.style.textAlign = 'left';
          var text = ctx.el('span', null, sample);
          text.style.fontSize = Math.min(e.px, 64) + 'px';
          text.style.fontWeight = '800'; text.style.lineHeight = '1.3';
          row.appendChild(meta); row.appendChild(text);
          wrap.appendChild(row);
        });
        previewBox(ctx, wrap);
        ctx.setResult({ text: r.css, filename: 'typography-scale.css', mime: 'text/css',
          note: 'قيم rem محسوبة على أساس 16px للجذر. الدرجات الكبيرة في المعاينة متصغرة لحد 64px عشان متزحمش الشاشة.' });
      } },
    { id: 'video-frame-extractor', cat: 'design', name: 'استخراج إطار من فيديو', desc: 'طلّع صورة ثابتة من أي لحظة في فيديو عندك (حتى 100MB) واحفظها PNG أو JPEG. الدعم حسب متصفحك: MP4 وWebM غالبًا شغالين، وHEVC/MKV ممكن يرفضوا.',
      keywords: 'video frame extractor capture still thumbnail استخراج اطار صورة من فيديو لقطة مصغرة',
      fields: [F('file', 'الفيديو (حتى 100MB)', 'file', { wide: true, accept: 'video/*,.mp4,.webm,.mov,.m4v' }),
        F('time', 'وقت الإطار (ثواني من البداية)', 'number', { value: 1, min: 0, step: 'any' }),
        SEL('maxDim', 'أقصى عرض للناتج', [OPT('1280', '1280 بكسل'), OPT('1920', '1920 بكسل'),
          OPT('3840', 'الأصلي حتى 3840')], '1920'),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var video = await loadVideoCached(ctx, v.file);
        if (token !== ctx.imageState._token) return;
        var val = ctx.values();
        var plan = videoFramePlan(video.duration, val.time, video.videoWidth, video.videoHeight, val.maxDim);
        await seekVideo(video, plan.time);
        if (token !== ctx.imageState._token) return;
        var canvas = makeCanvas(plan.width, plan.height);
        var c = canvas.getContext('2d');
        if (val.format === 'image/jpeg') { c.fillStyle = '#ffffff'; c.fillRect(0, 0, plan.width, plan.height); }
        c.drawImage(video, 0, 0, plan.width, plan.height);
        ctx.imageState.name = (v.file.name.replace(/\.[^.]*$/, '') || 'video') + '-frame';
        ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, val.format, '-' + fmt(plan.time, 1) + 's', 0.92,
          'إطار عند ' + fmt(plan.time, 1) + ' ثانية من فيديو مدته ' + fmt(plan.duration, 1) + ' ثانية.' +
          (plan.scaled ? ' اتصغّر لعرض ' + plan.width + ' حسب اختيارك.' : ' بالمقاس الأصلي.'));
      } },
    { id: 'video-to-gif', cat: 'design', name: 'فيديو قصير إلى GIF', desc: 'حوّل مقطعًا قصيرًا لـGIF متحرك على جهازك. حدود صريحة: حتى 4 ثواني و40 إطار، عرض حتى 320 بكسل، و256 لون بس من غير تنعيم — يعني تدرجات ممكن تبان مقطعة والحجم ممكن يبقى كبير نسبيًا. من غير صوت طبعًا.',
      keywords: 'video to gif maker animated convert فيديو جيف متحرك تحويل مقطع قصير',
      fields: [F('file', 'الفيديو (حتى 100MB)', 'file', { wide: true, accept: 'video/*,.mp4,.webm,.mov,.m4v' }),
        F('start', 'بداية المقطع (ثواني)', 'number', { value: 0, min: 0, step: 'any' }),
        F('length', 'مدة الـGIF (ثواني، حتى 4)', 'range', { min: 0.5, max: 4, step: 0.5, value: 2 }),
        F('fps', 'إطارات في الثانية (4–10)', 'range', { min: 4, max: 10, value: 8 }),
        SEL('width', 'عرض الـGIF', [OPT('200', '200 بكسل — أصغر حجمًا'), OPT('260', '260 بكسل'),
          OPT('320', '320 بكسل — أوضح وأكبر')], '260')],
      customRun: async function (ctx, v) {
        if (!v.file) { emptyCustom(ctx); return; }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var video = await loadVideoCached(ctx, v.file);
        if (token !== ctx.imageState._token) return;
        var val = ctx.values();
        var plan = gifPlan(video.duration, val.start, val.length, val.fps, val.width,
          video.videoWidth, video.videoHeight);
        var wrap = ctx.el('div');
        wrap.style.width = '100%'; wrap.style.textAlign = 'center';
        var info = ctx.el('p', null, 'الخطة: ' + plan.frames + ' إطار بمقاس ' + plan.width + '×' +
          plan.height + ' و' + plan.fps + ' إطار/ثانية. اضغط إنشاء عشان نبدأ — ممكن تاخد ثواني.');
        var btn = ctx.el('button', 'btn', 'إنشاء الـGIF');
        btn.type = 'button';
        var status = ctx.el('p', null, '');
        wrap.appendChild(info); wrap.appendChild(btn); wrap.appendChild(status);
        previewBox(ctx, wrap);
        ctx.setResult({ text: 'جاهز: ' + plan.frames + ' إطار، ' + plan.width + '×' + plan.height +
          '. اضغط «إنشاء الـGIF» فوق المعاينة.', blob: null,
          filename: 'clip.gif', mime: 'image/gif' });
        btn.addEventListener('click', async function () {
          btn.disabled = true;
          try {
            var canvas = makeCanvas(plan.width, plan.height);
            var c = canvas.getContext('2d');
            var frames = [];
            for (var i = 0; i < plan.frames; i++) {
              status.textContent = 'بنقرأ الإطار ' + (i + 1) + ' من ' + plan.frames + '…';
              await seekVideo(video, plan.start + i / plan.fps);
              c.fillStyle = '#ffffff'; c.fillRect(0, 0, plan.width, plan.height);
              c.drawImage(video, 0, 0, plan.width, plan.height);
              var imgData = c.getImageData(0, 0, plan.width, plan.height);
              frames.push(pixelsToGifIndices(imgData.data, plan.width, plan.height));
            }
            status.textContent = 'بنركّب ملف الـGIF…';
            var bytes = encodeGif(frames, plan.width, plan.height, plan.delayCs);
            var blob = new Blob([bytes], { type: 'image/gif' });
            if (ctx.imageState._gifUrl) URL.revokeObjectURL(ctx.imageState._gifUrl);
            var url = URL.createObjectURL(blob);
            ctx.imageState._gifUrl = url;
            var img = document.createElement('img');
            img.alt = 'معاينة الـGIF المتحرك';
            img.src = url;
            img.style.maxWidth = '100%';
            wrap.replaceChildren(img, status);
            status.textContent = 'خلص — الحجم ' + ctx.fmtBytes(blob.size) + '.';
            ctx.setResult({
              text: 'الـGIF جاهز: ' + plan.frames + ' إطار بمقاس ' + plan.width + '×' + plan.height +
                '، والحجم ' + ctx.fmtBytes(blob.size) +
                '. ملحوظة: 256 لون بس، فالتدرجات الناعمة ممكن تبان مقطعة — ده حد صيغة GIF نفسها مع التحويل الخفيف ده.',
              blob: blob, filename: 'clip-' + plan.width + 'x' + plan.height + '.gif', mime: 'image/gif' });
          } catch (e) {
            status.textContent = '';
            ctx.showError(e.message);
          } finally {
            btn.disabled = false;
          }
        });
      } },
    { id: 'sticker-maker', cat: 'design', name: 'صانع ملصق وستيكر', desc: 'ملصق 1024×1024 بخلفية شفافة ونص وحدود بيضاء سميكة زي الستيكرات الجاهزة — مناسب لواتساب وتيليجرام بعد ما تحفظه PNG.',
      keywords: 'sticker maker text whatsapp telegram ملصق ستيكر نص حدود شفاف واتساب',
      fields: [F('text', 'نص الملصق', 'textarea', { wide: true, value: 'تمام يا برنس' }),
        F('subText', 'نص فرعي (اختياري)', 'text', { wide: true, value: '' }),
        SEL('shape', 'الشكل', [OPT('circle', 'دائرة'), OPT('rounded', 'مربع بحواف دائرية'),
          OPT('none', 'نص بس من غير خلفية')], 'circle'),
        F('bg', 'لون الخلفية', 'color', { value: '#12283A' }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' }),
        F('borderColor', 'لون الحدود', 'color', { value: '#ffffff' }),
        F('borderWidth', 'سمك الحدود (px)', 'range', { min: 0, max: 80, value: 28 })],
      customRun: function (ctx, v) {
        var d = stickerData(v.text, v.subText, v.shape, v.borderWidth);
        var S = d.size, canvas = makeCanvas(S, S), c = canvas.getContext('2d');
        var inset = d.borderWidth + 12;
        function shapePath(pad) {
          if (d.shape === 'circle') {
            c.beginPath(); c.arc(S / 2, S / 2, S / 2 - pad, 0, Math.PI * 2); c.closePath();
          } else {
            roundedPath(c, pad, pad, S - pad * 2, S - pad * 2, 190);
          }
        }
        if (d.shape !== 'none') {
          if (d.borderWidth > 0) { shapePath(12); c.fillStyle = v.borderColor; c.fill(); }
          shapePath(inset); c.fillStyle = v.bg; c.fill();
        }
        var maxW = S * (d.shape === 'circle' ? 0.68 : 0.8);
        var fontSize = 190, lines = [];
        while (fontSize > 44) {
          c.font = '900 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
          lines = wrapCanvasLines(c, d.text, maxW);
          if (lines.length <= 4 && lines.length * fontSize * 1.3 <= S * 0.55) break;
          fontSize -= 10;
        }
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.direction = hasArabic(d.text) ? 'rtl' : 'ltr';
        var centerY = d.subText ? S * 0.44 : S / 2;
        var startY = centerY - (lines.length - 1) * fontSize * 0.65;
        if (d.shape === 'none' && d.borderWidth > 0) {
          c.strokeStyle = v.borderColor;
          c.lineWidth = d.borderWidth;
          c.lineJoin = 'round';
          lines.forEach(function (line, i) {
            c.strokeText(line, S / 2, startY + i * fontSize * 1.3, maxW);
          });
        }
        c.fillStyle = v.fg;
        lines.forEach(function (line, i) {
          c.fillText(line, S / 2, startY + i * fontSize * 1.3, maxW);
        });
        if (d.subText) {
          c.direction = hasArabic(d.subText) ? 'rtl' : 'ltr';
          fitCanvasFont(c, d.subText, maxW, 64, '700');
          c.globalAlpha = 0.9;
          c.fillText(d.subText, S / 2, S * 0.74, maxW);
          c.globalAlpha = 1;
        }
        ctx.imageState.name = 'sticker'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/png', '-1024', null,
          'ملصق شفاف 1024×1024. واتساب بيقبل الستيكرات 512×512 WebP — صغّره بأداة تغيير المقاس وحوّله لو احتجت.');
      } },
    { id: 'phone-wallpaper-generator', cat: 'design', name: 'مولّد خلفية هاتف', desc: 'خلفية هاتف بتدرج لوني ونمط خفيف ونص اختياري في المنتصف — بمقاسات 1080×1920 و1080×2400.',
      keywords: 'phone wallpaper generator gradient pattern خلفية هاتف موبايل تدرج نمط شاشة',
      fields: [SEL('preset', 'المقاس', [OPT('phone', 'هاتف 1080×1920'),
          OPT('tall', 'هاتف طويل 1080×2400'), OPT('square', 'مربع 1080×1080')], 'phone'),
        F('c1', 'لون التدرج الأول', 'color', { value: '#0E2A47' }),
        F('c2', 'لون التدرج الثاني', 'color', { value: '#087F83' }),
        F('angle', 'زاوية التدرج', 'range', { min: 0, max: 360, value: 150 }),
        SEL('pattern', 'النمط', [OPT('dots', 'نقط'), OPT('lines', 'خطوط أفقية'),
          OPT('grid', 'شبكة'), OPT('diagonal', 'خطوط قطرية'), OPT('rings', 'حلقات'),
          OPT('none', 'من غير نمط')], 'dots'),
        F('patternColor', 'لون النمط', 'color', { value: '#ffffff' }),
        F('patternAlpha', 'وضوح النمط %', 'range', { min: 2, max: 60, value: 14 }),
        F('text', 'نص في المنتصف (اختياري)', 'text', { wide: true, value: '' }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' })],
      customRun: function (ctx, v) {
        var d = wallpaperData(v.preset, v.pattern, v.angle);
        var canvas = makeCanvas(d.width, d.height), c = canvas.getContext('2d');
        c.fillStyle = gradientFor(c, d.width, d.height, d.angle, v.c1, v.c2);
        c.fillRect(0, 0, d.width, d.height);
        drawPatternOverlay(c, d.width, d.height, d.pattern, v.patternColor,
          Math.max(0.02, Math.min(0.6, Number(v.patternAlpha) / 100)), 96);
        var text = cleanLine(v.text, 'نص الخلفية', 60);
        if (text) {
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.direction = hasArabic(text) ? 'rtl' : 'ltr';
          fitCanvasFont(c, text, d.width * 0.84, 110, '900');
          c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 18; c.shadowOffsetY = 4;
          c.fillStyle = v.fg;
          c.fillText(text, d.width / 2, d.height / 2, d.width * 0.88);
        }
        ctx.imageState.name = 'wallpaper'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/png', '-' + d.width + 'x' + d.height, null,
          'خلفية ' + d.width + '×' + d.height + ' — لو هاتفك مقاسه مختلف، النظام هيقصّ أو يمدّها بسيطًا.');
      } },
    { id: 'before-after-image', cat: 'design', name: 'صورة قبل وبعد', desc: 'حط صورتين جنبًا لجنب أو فوق بعض مع تسميات «قبل/بعد» — الصورتين بيتقصّوا من المنتصف لنفس الخلية، فالأحسن يكونوا بنفس زاوية التصوير.',
      keywords: 'before after comparison side by side قبل بعد مقارنة صورتين جنب بعض',
      fields: [F('fileBefore', 'صورة «قبل» (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('fileAfter', 'صورة «بعد» (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('labelBefore', 'تسمية الأولى', 'text', { value: 'قبل' }),
        F('labelAfter', 'تسمية الثانية', 'text', { value: 'بعد' }),
        SEL('layout', 'التخطيط', [OPT('side', 'جنبًا لجنب'), OPT('stack', 'فوق بعض')], 'side'),
        F('gap', 'الفجوة (px)', 'range', { min: 0, max: 80, value: 16 }),
        F('bg', 'لون الخلفية والتسميات', 'color', { value: '#12283A' }),
        F('fg', 'لون نص التسميات', 'color', { value: '#F4EAD5' }),
        SEL('format', 'صيغة التحميل', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG')], 'image/jpeg')],
      customRun: async function (ctx, v) {
        if (!v.fileBefore || !v.fileAfter) {
          emptyCustom(ctx);
          ctx.setResult({ text: 'اختر صورتين: واحدة «قبل» وواحدة «بعد» عشان نركّب المقارنة.',
            blob: null, filename: 'before-after.txt', mime: 'text/plain' });
          return;
        }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var items = await cachedManyImages(ctx, [v.fileBefore, v.fileAfter]);
        if (token !== ctx.imageState._token) return;
        var val = ctx.values();
        if (!val.fileBefore || !val.fileAfter) return;
        var layout = beforeAfterLayout(items[0].img.naturalWidth, items[0].img.naturalHeight,
          items[1].img.naturalWidth, items[1].img.naturalHeight, val.layout, val.gap);
        var canvas = makeCanvas(layout.width, layout.height), c = canvas.getContext('2d');
        c.fillStyle = val.bg; c.fillRect(0, 0, layout.width, layout.height);
        var labels = [cleanLine(val.labelBefore, 'التسمية الأولى', 30) || 'قبل',
          cleanLine(val.labelAfter, 'التسمية الثانية', 30) || 'بعد'];
        items.forEach(function (it, i) {
          var cell = layout.cells[i];
          drawCover(c, it.img, cell.x, cell.y, cell.width, cell.height);
          drawLabelPill(c, labels[i], cell.x + cell.width / 2,
            cell.y + cell.height + layout.labelHeight / 2, 44, val.bg, val.fg);
        });
        ctx.imageState.name = 'before-after'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, val.format, '-' + layout.width + 'x' + layout.height, 0.92,
          'الصورتين اتقصّوا من المنتصف لنفس مقاس الخلية — لو فيه جزء مهم اتقص، جرّب التخطيط التاني أو صورة بنفس النسبة.');
      } },
    { id: 'profile-frame-generator', cat: 'design', name: 'إطار بروفايل دائري', desc: 'صورتك في دائرة بإطار ملوّن أو متدرج وشارة نص اختيارية تحت — خلفية شفافة جاهزة لأي منصة.',
      keywords: 'profile picture frame circle avatar اطار بروفايل دائري صورة شخصية شارة',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('size', 'المقاس', [OPT('1024', '1024×1024'), OPT('512', '512×512')], '1024'),
        SEL('style', 'ستايل الإطار', [OPT('gradient', 'تدرج لوني'), OPT('solid', 'لون ثابت'),
          OPT('double', 'إطار مزدوج')], 'gradient'),
        F('c1', 'لون الإطار الأول', 'color', { value: '#D9A441' }),
        F('c2', 'لون الإطار الثاني (للتدرج والمزدوج)', 'color', { value: '#B5462A' }),
        F('ring', 'سمك الإطار %', 'range', { min: 1, max: 20, value: 6 }),
        F('badge', 'نص الشارة تحت (اختياري)', 'text', { wide: true, value: '' }),
        F('badgeBg', 'لون الشارة', 'color', { value: '#12283A' }),
        F('badgeFg', 'لون نص الشارة', 'color', { value: '#F4EAD5' })],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var d = profileFrameData(val.size, val.ring, val.style);
          var S = d.size, canvas = makeCanvas(S, S), c = canvas.getContext('2d');
          var cx = S / 2, cy = S / 2;
          c.save();
          c.beginPath(); c.arc(cx, cy, d.photoRadius, 0, Math.PI * 2); c.clip();
          drawCover(c, img, cx - d.photoRadius, cy - d.photoRadius,
            d.photoRadius * 2, d.photoRadius * 2);
          c.restore();
          if (d.style === 'double') {
            c.strokeStyle = val.c1; c.lineWidth = Math.max(3, d.ringPx * 0.55);
            c.beginPath(); c.arc(cx, cy, S / 2 - c.lineWidth / 2 - 2, 0, Math.PI * 2); c.stroke();
            c.strokeStyle = val.c2; c.lineWidth = Math.max(2, d.ringPx * 0.3);
            c.beginPath(); c.arc(cx, cy, d.photoRadius + c.lineWidth / 2 + 2, 0, Math.PI * 2); c.stroke();
          } else {
            c.strokeStyle = d.style === 'gradient'
              ? gradientFor(c, S, S, 135, val.c1, val.c2) : val.c1;
            c.lineWidth = d.ringPx;
            c.beginPath();
            c.arc(cx, cy, d.photoRadius + d.ringPx / 2 - 1, 0, Math.PI * 2);
            c.stroke();
          }
          var badge = cleanLine(val.badge, 'نص الشارة', 30);
          if (badge) {
            drawLabelPill(c, badge, cx, S - S * 0.09, Math.round(S * 0.055),
              val.badgeBg, val.badgeFg);
          }
          ctx.canvasToResult(canvas, 'image/png', '-profile-' + S, null,
            'بروفايل دائري بخلفية شفافة ' + S + '×' + S + '. الصورة اتقصّت من المنتصف — لو وشّك مش في النص قصّها الأول بأداة القص.');
        });
      } },
    { id: 'duotone-image', cat: 'design', name: 'إعادة تلوين Duotone', desc: 'حوّل صورتك لدرجتين لون بس: لون للظلال ولون للإضاءة، بقوة من اختيارك — ستايل بوسترات وهويات بصرية.',
      keywords: 'duotone image two color recolor إعادة تلوين درجتين ظلال اضاءة بوستر هوية',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('dark', 'لون الظلال (الغامق)', 'color', { value: '#0E2A47' }),
        F('light', 'لون الإضاءة (الفاتح)', 'color', { value: '#F4EAD5' }),
        F('strength', 'قوة التأثير %', 'range', { min: 0, max: 100, value: 100 }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          pixelToolResult(ctx, img, val, 2400, '-duotone',
            'اتلوّنت الصورة بين ' + rgbToHex(parseColor(val.dark)) + ' و' +
              rgbToHex(parseColor(val.light)) + ' حسب سطوع كل بكسل.',
            function (data, w, h) {
              var r = duotonePixels(data, w, h, val.dark, val.light, val.strength);
              data.set(r.data);
              return '';
            });
        });
      } },
    { id: 'image-mirror-effect', cat: 'design', name: 'تأثير مرآة وانعكاس', desc: 'اعكس نص الصورة على النص التاني لعمل تناظر، أو ضيف انعكاس باهت تحتها زي سطح مية أو زجاج.',
      keywords: 'mirror effect reflection symmetry flip half مرآة انعكاس تناظر صورة مية',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('mode', 'النوع', [OPT('mirror-left', 'النص الشمال ينعكس يمين'),
          OPT('mirror-right', 'النص اليمين ينعكس شمال'),
          OPT('mirror-top', 'النص العلوي ينعكس تحت'),
          OPT('mirror-bottom', 'النص السفلي ينعكس فوق'),
          OPT('reflection', 'انعكاس باهت تحت الصورة')], 'mirror-left'),
        F('fade', 'بهتان الانعكاس % (للانعكاس تحت بس)', 'range', { min: 10, max: 90, value: 55 }),
        F('bg', 'لون خلفية الانعكاس', 'color', { value: '#ffffff' }),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var scale = Math.min(1, 3000 / Math.max(img.naturalWidth, img.naturalHeight));
          var w = Math.max(2, Math.round(img.naturalWidth * scale));
          var h = Math.max(2, Math.round(img.naturalHeight * scale));
          var layout = mirrorLayout(w, h, val.mode);
          var canvas = makeCanvas(layout.width, layout.height), c = canvas.getContext('2d');
          if (val.format === 'image/jpeg' || val.mode === 'reflection') {
            c.fillStyle = val.mode === 'reflection' ? val.bg : '#ffffff';
            c.fillRect(0, 0, layout.width, layout.height);
          }
          c.drawImage(img, 0, 0, w, h);
          if (val.mode === 'reflection') {
            var rh = layout.reflectHeight;
            var fade = Math.max(0.1, Math.min(0.9, Number(val.fade) / 100));
            c.save();
            c.globalAlpha = 1 - fade * 0.55;
            c.translate(0, h + rh);
            c.scale(1, -1);
            c.drawImage(img, 0, h - rh, img.naturalWidth,
              img.naturalHeight * rh / h, 0, 0, w, rh);
            c.restore();
            var grad = c.createLinearGradient(0, h, 0, h + rh);
            var bgRgb = parseColor(val.bg);
            grad.addColorStop(0, 'rgba(' + bgRgb.r + ',' + bgRgb.g + ',' + bgRgb.b + ',' + (fade * 0.45) + ')');
            grad.addColorStop(1, 'rgba(' + bgRgb.r + ',' + bgRgb.g + ',' + bgRgb.b + ',1)');
            c.fillStyle = grad;
            c.fillRect(0, h, w, rh);
          } else {
            c.save();
            if (val.mode === 'mirror-left' || val.mode === 'mirror-right') {
              var halfW = Math.floor(w / 2);
              var srcX = val.mode === 'mirror-left' ? 0 : img.naturalWidth / 2;
              c.translate(w, 0); c.scale(-1, 1);
              c.drawImage(img, srcX, 0, img.naturalWidth / 2, img.naturalHeight,
                val.mode === 'mirror-left' ? 0 : halfW, 0, w - halfW, h);
            } else {
              var halfH = Math.floor(h / 2);
              var srcY = val.mode === 'mirror-top' ? 0 : img.naturalHeight / 2;
              c.translate(0, h); c.scale(1, -1);
              c.drawImage(img, 0, srcY, img.naturalWidth, img.naturalHeight / 2,
                0, val.mode === 'mirror-top' ? 0 : halfH, w, h - halfH);
            }
            c.restore();
          }
          ctx.canvasToResult(canvas, val.format, '-' + val.mode, 0.92,
            (scale < 1 ? 'الصورة اتصغرت لعرض ' + w + ' قبل التأثير. ' : '') +
            (val.mode === 'reflection'
              ? 'الانعكاس تحت الصورة بارتفاع ' + layout.reflectHeight + ' بكسل وبيبهت تدريجيًا للون الخلفية.'
              : 'نص الصورة انعكس على النص التاني — التناظر بيبان أحلى مع الوجوه والمناظر المتناظرة أصلًا.'));
        });
      } },
    { id: 'instagram-grid-splitter', cat: 'design', name: 'تقسيم صورة لشبكة إنستجرام 3×3', desc: 'قطّع صورة مربعة لـ9 بلاطات لبروفايل إنستجرام، كل واحدة بزر تحميل ومرقّمة. انشر من آخر بلاطة (9) لأول واحدة (1) عشان الشبكة تتركب صح في البروفايل.',
      keywords: 'instagram grid splitter 3x3 tiles profile تقسيم صورة شبكة انستجرام بلاطات بروفايل',
      fields: [F('file', 'الصورة (حتى 25MB، الأحسن مربعة وكبيرة)', 'file', { wide: true, accept: 'image/*' }),
        SEL('format', 'صيغة البلاطات', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG')], 'image/jpeg')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var grid = gridSplitRects(img.naturalWidth, img.naturalHeight, 3, 3);
          var wrap = ctx.el('div');
          wrap.style.width = '100%';
          var board = ctx.el('div');
          board.style.display = 'grid';
          board.style.gridTemplateColumns = 'repeat(3, 1fr)';
          board.style.gap = '8px';
          var lines = [];
          grid.rects.forEach(function (rect) {
            var tileCanvas = makeCanvas(rect.width, rect.height);
            var tc = tileCanvas.getContext('2d');
            if (val.format === 'image/jpeg') {
              tc.fillStyle = '#ffffff'; tc.fillRect(0, 0, rect.width, rect.height);
            }
            tc.drawImage(img, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
            tileCanvas.style.width = '100%'; tileCanvas.style.height = 'auto';
            tileCanvas.style.borderRadius = '8px';
            var cell = ctx.el('div');
            cell.style.textAlign = 'center';
            cell.appendChild(tileCanvas);
            var name = 'grid-' + rect.index + '-of-9.' + (val.format === 'image/png' ? 'png' : 'jpg');
            var btn = ctx.el('button', 'btn btn-ghost btn-sm', 'تحميل ' + rect.index);
            btn.type = 'button';
            btn.addEventListener('click', function () {
              tileCanvas.toBlob(function (blob) { if (blob) ctx.downloadBlob(blob, name); },
                val.format, 0.92);
            });
            cell.appendChild(btn);
            board.appendChild(cell);
            lines.push('بلاطة ' + rect.index + ': صف ' + (rect.row + 1) + '، عمود ' + (rect.col + 1) +
              ' — ' + rect.width + '×' + rect.height);
          });
          wrap.appendChild(board);
          previewBox(ctx, wrap);
          ctx.setResult({
            text: 'اتقسمت الصورة لـ9 بلاطات ' + grid.tile + '×' + grid.tile +
              ' من المربع المركزي — حمّل كل بلاطة من زرارها.\n' +
              'ترتيب النشر: انشر البلاطة 9 الأول وبعدين 8 لحد 1، عشان الصورة الكبيرة تتركب صح في شبكة البروفايل.\n' +
              lines.join('\n'),
            blob: null, filename: 'instagram-grid.txt', mime: 'text/plain' });
        });
      } },
    { id: 'image-caption-bar', cat: 'design', name: 'شريط نص تحت صورة', desc: 'ضيف شريط تعليق أو عنوان تحت صورتك أو فوقها من تحت، بلون وخلفية من اختيارك — للمنشورات والشروحات.',
      keywords: 'caption bar text strip bottom title شريط نص تعليق عنوان تحت صورة منشور',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('text', 'نص الشريط', 'textarea', { wide: true, value: 'عنوان الصورة هنا' }),
        SEL('position', 'موضع الشريط', [OPT('below', 'تحت الصورة (بيزود الارتفاع)'),
          OPT('overlay', 'فوق الصورة من تحت')], 'below'),
        F('barPct', 'ارتفاع الشريط % من الصورة', 'range', { min: 6, max: 40, value: 14 }),
        F('bg', 'لون الشريط', 'color', { value: '#12283A' }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' }),
        F('opacity', 'شفافية الشريط % (للوضع فوق الصورة)', 'range', { min: 30, max: 100, value: 88 }),
        SEL('format', 'صيغة التحميل', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG')], 'image/jpeg')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var text = cleanLine(val.text, 'نص الشريط', 160, true);
          var scale = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
          var w = Math.max(2, Math.round(img.naturalWidth * scale));
          var h = Math.max(2, Math.round(img.naturalHeight * scale));
          var layout = captionBarLayout(w, h, val.barPct, val.position);
          var canvas = makeCanvas(layout.width, layout.height), c = canvas.getContext('2d');
          if (val.format === 'image/jpeg') {
            c.fillStyle = '#ffffff'; c.fillRect(0, 0, layout.width, layout.height);
          }
          c.drawImage(img, 0, 0, w, h);
          var bgRgb = parseColor(val.bg);
          var alpha = layout.position === 'overlay'
            ? Math.max(0.3, Math.min(1, Number(val.opacity) / 100)) : 1;
          c.fillStyle = 'rgba(' + bgRgb.r + ',' + bgRgb.g + ',' + bgRgb.b + ',' + alpha + ')';
          c.fillRect(0, layout.barY, w, layout.barHeight);
          var fontSize = Math.round(layout.barHeight * 0.42), lines = [];
          while (fontSize > 16) {
            c.font = '800 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
            lines = wrapCanvasLines(c, text, w * 0.9);
            if (lines.length * fontSize * 1.35 <= layout.barHeight * 0.92) break;
            fontSize -= 4;
          }
          c.fillStyle = val.fg;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.direction = hasArabic(text) ? 'rtl' : 'ltr';
          var startY = layout.barY + layout.barHeight / 2 - (lines.length - 1) * fontSize * 0.675;
          lines.forEach(function (line, i) {
            c.fillText(line, w / 2, startY + i * fontSize * 1.35, w * 0.94);
          });
          ctx.canvasToResult(canvas, val.format, '-caption', 0.92,
            layout.position === 'below'
              ? 'الشريط اتضاف تحت الصورة، فالارتفاع الكلي بقى ' + layout.height + ' بكسل.'
              : 'الشريط فوق الصورة من تحت بشفافية ' + val.opacity + '%.');
        });
      } },
    { id: 'signature-generator', cat: 'design', name: 'مولّد توقيع من نص', desc: 'حوّل اسمك لتوقيع شفاف بخطوط يدوية من نظام جهازك. تنبيه صريح: الخطوط المتاحة بتختلف من جهاز لجهاز، والعربي غالبًا هيظهر بخط عادي مايل مش خط يدوي حقيقي.',
      keywords: 'signature generator handwriting font transparent توقيع خط يدوي اسم شفاف',
      fields: [F('text', 'نص التوقيع', 'text', { wide: true, value: 'Mahmoud Zakria' }),
        SEL('fontStyle', 'ستايل الخط', [OPT('script', 'Script — انسيابي'),
          OPT('hand', 'يدوي خفيف'), OPT('cursive', 'Cursive — مرح'),
          OPT('serif', 'Serif مايل — رسمي')], 'script'),
        F('size', 'حجم الخط (px)', 'range', { min: 40, max: 240, value: 120 }),
        F('color', 'لون الحبر', 'color', { value: '#12283A' }),
        F('slant', 'ميلان إضافي', 'checkbox'),
        F('underline', 'خط زخرفي تحت التوقيع', 'checkbox')],
      customRun: function (ctx, v) {
        var d = signatureData(v.text, v.fontStyle, v.size);
        var probe = makeCanvas(10, 10).getContext('2d');
        probe.font = (d.italic ? 'italic ' : '') + '700 ' + d.fontSize + 'px ' + d.fontFamily;
        var textW = probe.measureText(d.text).width;
        var pad = Math.round(d.fontSize * 0.45);
        var W = Math.min(2400, Math.ceil(textW + pad * 2));
        var H = Math.round(d.fontSize * 2.1);
        var canvas = makeCanvas(W, H), c = canvas.getContext('2d');
        c.translate(W / 2, H / 2);
        if (v.slant) c.transform(1, 0, -0.18, 1, 0, 0);
        c.font = (d.italic ? 'italic ' : '') + '700 ' + d.fontSize + 'px ' + d.fontFamily;
        c.fillStyle = v.color;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.direction = hasArabic(d.text) ? 'rtl' : 'ltr';
        c.fillText(d.text, 0, 0, W - pad);
        if (v.underline) {
          c.strokeStyle = v.color;
          c.lineWidth = Math.max(2, d.fontSize * 0.035);
          c.lineCap = 'round';
          var uw = Math.min(textW * 0.92, W - pad * 2);
          c.beginPath();
          c.moveTo(-uw / 2, d.fontSize * 0.52);
          c.quadraticCurveTo(0, d.fontSize * 0.72, uw / 2, d.fontSize * 0.46);
          c.stroke();
        }
        ctx.imageState.name = 'signature'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/png', '-transparent', null,
          'توقيع شفاف ' + W + '×' + H + ' بخطوط نظام جهازك — لو شكله مش يدوي كفاية جرّب ستايل تاني، الخطوط المتاحة بتختلف من جهاز لجهاز.');
      } },
    { id: 'app-icon-generator', cat: 'design', name: 'صانع أيقونة تطبيق', desc: 'أيقونة تطبيق 1024×1024 من حرف أو رمز، بتدرج أو لون ثابت وشكل Squircle أو دائري — مع أزرار تحميل 512 و192.',
      keywords: 'app icon generator 1024 letter symbol squircle أيقونة تطبيق حرف رمز متجر',
      fields: [F('symbol', 'الحرف أو الرمز (حتى 3 حروف)', 'text', { value: 'م', maxlength: 8 }),
        SEL('shape', 'الشكل', [OPT('squircle', 'Squircle — زي iOS'),
          OPT('rounded', 'مربع بحواف دائرية'), OPT('circle', 'دائرة'),
          OPT('square', 'مربع كامل')], 'squircle'),
        SEL('style', 'الخلفية', [OPT('gradient', 'تدرج لوني'), OPT('solid', 'لون ثابت')], 'gradient'),
        F('c1', 'اللون الأول', 'color', { value: '#0E2A47' }),
        F('c2', 'اللون الثاني (للتدرج)', 'color', { value: '#12AFA5' }),
        F('fg', 'لون الحرف أو الرمز', 'color', { value: '#F4EAD5' }),
        F('symbolSize', 'حجم الرمز %', 'range', { min: 30, max: 85, value: 58 })],
      customRun: function (ctx, v) {
        var d = appIconData(v.symbol, v.shape, v.style);
        function drawIcon(size) {
          var canvas = makeCanvas(size, size), c = canvas.getContext('2d');
          var r = d.radius * size / 1024;
          roundedPath(c, 0, 0, size, size, r);
          c.fillStyle = d.style === 'gradient'
            ? gradientFor(c, size, size, 135, v.c1, v.c2) : v.c1;
          c.fill();
          var fontSize = Math.round(size * Number(v.symbolSize) / 100);
          c.font = '900 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
          while (fontSize > 20 && c.measureText(d.symbol).width > size * 0.82) {
            fontSize -= Math.round(size * 0.03);
            c.font = '900 ' + fontSize + 'px Cairo, Tahoma, sans-serif';
          }
          c.fillStyle = v.fg;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.direction = hasArabic(d.symbol) ? 'rtl' : 'ltr';
          c.fillText(d.symbol, size / 2, size / 2 + size * 0.02);
          return canvas;
        }
        var main = drawIcon(1024);
        ctx.imageState.name = 'app-icon'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(main, 'image/png', '-1024', null,
          'الأيقونة الأساسية 1024×1024. متاجر التطبيقات ليها مقاسات إضافية — حمّل 512 و192 من الأزرار اللي هتظهر، وراجع إرشادات المتجر قبل النشر.');
        var row = ctx.el('div');
        row.style.display = 'flex'; row.style.gap = '10px';
        row.style.justifyContent = 'center'; row.style.marginTop = '12px';
        [512, 192].forEach(function (size) {
          var btn = ctx.el('button', 'btn btn-ghost btn-sm', 'تحميل ' + size + '×' + size);
          btn.type = 'button';
          btn.addEventListener('click', function () {
            drawIcon(size).toBlob(function (blob) {
              if (blob) ctx.downloadBlob(blob, 'app-icon-' + size + '.png');
            }, 'image/png');
          });
          row.appendChild(btn);
        });
        ctx.previewEl.appendChild(row);
      } },
    { id: 'svg-pattern-generator', cat: 'design', name: 'مولّد نمط SVG', desc: 'نمط متكرر SVG حقيقي: نقط وخطوط وشبكة وقطري وصلبان وحلقات — حمّل ملف SVG أو انسخ كود CSS بخلفية Data URI.',
      keywords: 'svg pattern generator tile dots lines grid repeat نمط متكرر خلفية بلاطة',
      fields: [SEL('type', 'نوع النمط', [OPT('dots', 'نقط'), OPT('lines', 'خطوط'),
          OPT('grid', 'شبكة'), OPT('diagonal', 'قطري'), OPT('cross', 'صلبان'),
          OPT('rings', 'حلقات')], 'dots'),
        F('fg', 'لون النمط', 'color', { value: '#12283A' }),
        F('bg', 'لون الخلفية', 'color', { value: '#F4EAD5' }),
        F('size', 'حجم البلاطة (px)', 'range', { min: 8, max: 240, value: 48 }),
        F('strokeWidth', 'سمك الخط', 'range', { min: 0.5, max: 24, step: 0.5, value: 3 }),
        F('transparentBg', 'خلفية شفافة', 'checkbox')],
      run: function (v) {
        var r = svgPatternSvg(v.type, v.fg, v.bg, v.size, v.strokeWidth, v.transparentBg);
        return { text: r.svg + '\n\n<!-- CSS جاهز للنسخ:\n' + r.css + '\n-->',
          filename: 'pattern-' + r.type + '.svg', mime: 'image/svg+xml',
          note: 'الملف SVG بنمط متكرر، وجواه تعليق فيه كود CSS بخلفية Data URI. البلاطة ' + r.size + '×' + r.size + '.',
          preview: { type: 'svgimg', svg: r.svg } };
      } },
    { id: 'brand-color-checker', cat: 'design', name: 'فاحص ألوان الهوية', desc: 'الصق ألوان هويتك (كل لون في سطر باسمه) وهنفحص التكرار والألوان الشبه بعض وتوازن الغامق والفاتح والمحايد وتباين النص فوق كل لون — مع متغيرات CSS جاهزة.',
      keywords: 'brand color checker palette consistency identity audit فاحص الوان هوية اتساق لوحة تباين',
      fields: [F('colors', 'ألوان الهوية (كل لون في سطر: الاسم #HEX)', 'textarea',
        { wide: true, dir: 'auto',
          value: 'أساسي #12283A\nمميز #D9A441\nخلفية #F4EAD5\nنص #242321' })],
      run: function (v) {
        var r = brandColorCheck(v.colors);
        return { text: r.report, filename: 'brand-colors.txt', mime: 'text/plain',
          note: r.warnings.length
            ? 'لقينا ' + r.warnings.length + ' ملاحظة اتساق — راجعها في النتيجة.'
            : 'الهوية متوازنة من ناحية الفحوصات دي.',
          preview: { type: 'swatches', colors: r.colors.map(function (c) { return c.hex; }) } };
      } },
    { id: 'price-card-generator', cat: 'design', name: 'بطاقة سعر وعرض لمتجر', desc: 'بطاقة عرض 1080×1080 باسم المنتج والسعر قبل وبعد ونسبة خصم محسوبة تلقائيًا، مع صورة منتج اختيارية فوق — الأسعار اللي تكتبها هي اللي هتظهر، راجعها قبل النشر.',
      keywords: 'price card sale offer discount shop product بطاقة سعر عرض خصم متجر منتج تخفيض',
      fields: [F('product', 'اسم المنتج', 'text', { wide: true, value: 'منتج مميز' }),
        F('shopName', 'اسم المتجر (اختياري)', 'text', { value: '' }),
        F('oldPrice', 'السعر قبل الخصم (0 لو مفيش)', 'number', { value: 500, min: 0, step: 'any' }),
        F('newPrice', 'السعر بعد الخصم', 'number', { value: 350, min: 0, step: 'any' }),
        F('currency', 'العملة', 'text', { value: 'ج.م' }),
        F('file', 'صورة المنتج (اختيارية، حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('bg', 'لون الخلفية', 'color', { value: '#F4EAD5' }),
        F('fg', 'لون النص', 'color', { value: '#12283A' }),
        F('accent', 'لون شارة الخصم والسعر', 'color', { value: '#C63D38' })],
      customRun: async function (ctx, v) {
        var d = priceCardData(v.product, v.oldPrice, v.newPrice, v.currency, v.shopName);
        var img = null;
        if (v.file) {
          var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
          var items = await cachedManyImages(ctx, [v.file]);
          if (token !== ctx.imageState._token) return;
          img = items[0].img;
          v = ctx.values();
          d = priceCardData(v.product, v.oldPrice, v.newPrice, v.currency, v.shopName);
        }
        var W = d.width, H = d.height;
        var canvas = makeCanvas(W, H), c = canvas.getContext('2d');
        c.fillStyle = v.bg; c.fillRect(0, 0, W, H);
        var imgH = img ? Math.round(H * 0.52) : 0;
        if (img) drawCover(c, img, 0, 0, W, imgH);
        var top = imgH + (img ? 56 : 170);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (d.shopName) {
          c.direction = hasArabic(d.shopName) ? 'rtl' : 'ltr';
          fitCanvasFont(c, d.shopName, W * 0.8, 44, '800');
          c.fillStyle = v.accent;
          c.fillText(d.shopName, W / 2, top, W * 0.86);
          top += 78;
        }
        c.direction = hasArabic(d.product) ? 'rtl' : 'ltr';
        fitCanvasFont(c, d.product, W * 0.86, 84, '900');
        c.fillStyle = v.fg;
        c.fillText(d.product, W / 2, top + 30, W * 0.9);
        var priceY = img ? H - 190 : H * 0.62;
        c.direction = 'ltr';
        fitCanvasFont(c, d.newPriceText + ' ' + d.currency, W * 0.8, 150, '900');
        c.fillStyle = v.accent;
        c.fillText(d.newPriceText + ' ' + d.currency, W / 2, priceY, W * 0.9);
        if (d.oldPrice > 0) {
          var oldText = d.oldPriceText + ' ' + d.currency;
          c.font = '700 58px Cairo, Tahoma, sans-serif';
          c.fillStyle = v.fg; c.globalAlpha = 0.65;
          c.fillText(oldText, W / 2, priceY + 118, W * 0.8);
          var ow = Math.min(c.measureText(oldText).width, W * 0.8);
          c.strokeStyle = v.accent; c.lineWidth = 6; c.globalAlpha = 1;
          c.beginPath();
          c.moveTo(W / 2 - ow / 2 - 8, priceY + 118);
          c.lineTo(W / 2 + ow / 2 + 8, priceY + 118);
          c.stroke();
          c.fillStyle = v.accent;
          c.beginPath(); c.arc(W - 150, 150, 118, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#ffffff';
          c.font = '900 64px Cairo, Tahoma, sans-serif';
          c.fillText('-' + d.discountPercent + '%', W - 150, 138);
          c.font = '800 34px Cairo, Tahoma, sans-serif';
          c.fillText('خصم', W - 150, 192);
        }
        ctx.imageState.name = 'price-card'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/png', '-1080', null,
          d.oldPrice > 0
            ? 'خصم ' + d.discountPercent + '% وتوفير ' + fmt(d.savings) + ' ' + d.currency +
              ' — الأسعار من إدخالك، راجعها بعينك قبل النشر.'
            : 'بطاقة سعر من غير خصم — الأسعار من إدخالك، راجعها بعينك قبل النشر.');
      } },
    { id: 'image-edge-sketch', cat: 'design', name: 'تحويل صورة لرسم خطي تقريبي', desc: 'استخراج حواف بسيط (Sobel) يحوّل صورتك لخطوط سوداء على أبيض أو العكس. تنبيه: ده تقريبي وبيبرز كل التفاصيل والضوضاء — مش رسم فني ولا تتبع فيكتور.',
      keywords: 'edge detection sketch line art sobel outline رسم خطي حواف سكتش خطوط صورة',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('threshold', 'حساسية الحواف (أقل = خطوط أكتر)', 'range', { min: 10, max: 400, value: 90 }),
        F('invert', 'خطوط بيضاء على أسود', 'checkbox'),
        SEL('format', 'صيغة التحميل', [OPT('image/png', 'PNG'), OPT('image/jpeg', 'JPEG')], 'image/png')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          pixelToolResult(ctx, img, val, 1600, '-edge-sketch',
            'رسم خطي تقريبي باستخراج الحواف — لو الخطوط كتيرة ومزحومة زوّد الحساسية، ولو ناقصة قلّلها.',
            function (data, w, h) {
              var r = edgeSketchPixels(data, w, h, val.threshold, val.invert);
              data.set(r.data);
              return 'الحواف غطت حوالي ' + r.edgePercent + '% من الصورة.';
            });
        });
      } },
    { id: 'reels-cover-template', cat: 'design', name: 'غلاف ريلز 1080×1920', desc: 'غلاف ريلز طولي بعنوان كبير وفرعي، بتدرج أو صورة خلفية اختيارية — العنوان محطوط بعيد عن مناطق واجهة المنصة فوق وتحت.',
      keywords: 'reels cover template thumbnail vertical غلاف ريلز صورة مصغرة طولي عنوان انستجرام تيك توك',
      fields: [F('title', 'العنوان الرئيسي (حتى 80 حرف)', 'text', { wide: true, value: 'عنوان الريل هنا' }),
        F('subtitle', 'عنوان فرعي (اختياري، حتى 100 حرف)', 'text', { wide: true, value: '' }),
        SEL('style', 'موضع العنوان', [OPT('center', 'في المنتصف'), OPT('bottom', 'تحت'),
          OPT('top', 'فوق')], 'center'),
        F('file', 'صورة خلفية (اختيارية، حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('c1', 'لون الخلفية / التعتيم فوق الصورة', 'color', { value: '#0E2A47' }),
        F('c2', 'لون التدرج الثاني', 'color', { value: '#087F83' }),
        F('angle', 'زاوية التدرج', 'range', { min: 0, max: 360, value: 150 }),
        F('overlay', 'تعتيم الصورة %', 'range', { min: 0, max: 90, value: 55 }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' }),
        F('accent', 'لون الشريط المميز', 'color', { value: '#D9A441' })],
      customRun: function (ctx, v) {
        var d0 = reelsCoverData(v.title, v.subtitle, v.style);
        withOptionalImage(ctx, v, function (img, val) {
          var d = reelsCoverData(val.title, val.subtitle, val.style);
          var canvas = makeCanvas(d.width, d.height), c = canvas.getContext('2d');
          templateBackground(c, d.width, d.height, img, val.c1, val.c2,
            Number(val.angle) || 0, Number(val.overlay) / 100);
          c.fillStyle = val.accent;
          c.fillRect(d.width / 2 - 90, d.titleY - 230, 180, 14);
          c.fillStyle = val.fg;
          var lines = drawWrappedCenter(c, d.title, d.width / 2, d.titleY, d.width * 0.86, 104, '900', 3);
          if (d.subtitle) {
            c.globalAlpha = 0.92;
            drawWrappedCenter(c, d.subtitle, d.width / 2,
              d.titleY + lines * 78 + 110, d.width * 0.8, 52, '700', 2);
            c.globalAlpha = 1;
          }
          ctx.imageState.name = 'reels-cover'; ctx.imageState.fileSize = null;
          ctx.canvasToResult(canvas, 'image/png', '-1080x1920', null,
            'غلاف ريلز 1080×1920 والعنوان بعيد عن مناطق الواجهة (أعلى 250 وأسفل 340 بكسل) — راجع قصّ الشبكة المربع في البروفايل بنفسك.');
        });
      } },
    { id: 'story-template-generator', cat: 'design', name: 'قالب ستوري', desc: 'قالب ستوري 1080×1920 بتلاتة أنماط: اقتباس أو إعلان أو عرض، مع زر دعوة اختياري وصورة خلفية اختيارية.',
      keywords: 'story template generator instagram quote offer announce قالب ستوري انستجرام اقتباس عرض اعلان',
      fields: [F('title', 'العنوان (حتى 70 حرف)', 'text', { wide: true, value: 'عنوان الستوري' }),
        F('body', 'النص (اختياري، حتى 220 حرف)', 'textarea', { wide: true, value: '' }),
        F('cta', 'نص زر الدعوة (اختياري، حتى 40 حرف)', 'text', { value: '' }),
        SEL('style', 'نمط القالب', [OPT('announce', 'إعلان'), OPT('quote', 'اقتباس'),
          OPT('offer', 'عرض')], 'announce'),
        F('file', 'صورة خلفية (اختيارية، حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('c1', 'لون الخلفية / التعتيم فوق الصورة', 'color', { value: '#481329' }),
        F('c2', 'لون التدرج الثاني', 'color', { value: '#701F3D' }),
        F('angle', 'زاوية التدرج', 'range', { min: 0, max: 360, value: 160 }),
        F('overlay', 'تعتيم الصورة %', 'range', { min: 0, max: 90, value: 55 }),
        F('fg', 'لون النص', 'color', { value: '#FAF7F3' }),
        F('accent', 'لون الزر والمميز', 'color', { value: '#C5A46D' })],
      customRun: function (ctx, v) {
        storyTemplateData(v.title, v.body, v.cta, v.style);
        withOptionalImage(ctx, v, function (img, val) {
          var d = storyTemplateData(val.title, val.body, val.cta, val.style);
          var canvas = makeCanvas(d.width, d.height), c = canvas.getContext('2d');
          templateBackground(c, d.width, d.height, img, val.c1, val.c2,
            Number(val.angle) || 0, Number(val.overlay) / 100);
          c.fillStyle = val.accent;
          if (d.style === 'quote') {
            c.font = '900 220px Cairo, Tahoma, sans-serif';
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('”', d.width / 2, d.titleY - 300);
          } else if (d.style === 'offer') {
            drawLabelPill(c, 'عرض خاص', d.width / 2, d.titleY - 290, 48, val.accent, val.c1);
          } else {
            c.fillRect(d.width / 2 - 90, d.titleY - 250, 180, 14);
          }
          c.fillStyle = val.fg;
          var lines = drawWrappedCenter(c, d.title, d.width / 2, d.titleY, d.width * 0.86, 96, '900', 3);
          var y = d.titleY + lines * 72 + 120;
          if (d.body) {
            c.globalAlpha = 0.94;
            var bl = drawWrappedCenter(c, d.body, d.width / 2, y + 60, d.width * 0.8, 50, '600', 4);
            c.globalAlpha = 1;
            y += bl * 68 + 130;
          }
          if (d.cta) drawLabelPill(c, d.cta, d.width / 2, Math.min(y, d.height - d.safeBottom - 90), 52, val.accent, val.c1);
          ctx.imageState.name = 'story'; ctx.imageState.fileSize = null;
          ctx.canvasToResult(canvas, 'image/png', '-1080x1920', null,
            'ستوري 1080×1920 — النص بعيد عن أعلى وأسفل الواجهة، والزر مجرد رسم في الصورة مش رابط قابل للضغط.');
        });
      } },
    { id: 'carousel-slides-template', cat: 'design', name: 'شريحة كاروسيل', desc: 'شريحة واحدة من كاروسيل تعليمي أو تسويقي، برقم الشريحة وشريط تقدم — غيّر الرقم والنص وولّد كل شريحة لوحدها (حتى 20 شريحة).',
      keywords: 'carousel slide template instagram swipe شريحة كاروسيل انستجرام شرائح تعليمي تقدم',
      fields: [F('title', 'عنوان الشريحة (حتى 70 حرف)', 'text', { wide: true, value: 'عنوان الشريحة' }),
        F('body', 'نص الشريحة (حتى 320 حرف)', 'textarea', { wide: true, value: '' }),
        F('index', 'رقم الشريحة', 'number', { value: 1, min: 1, max: 20 }),
        F('total', 'عدد الشرائح الكلي', 'number', { value: 5, min: 1, max: 20 }),
        SEL('preset', 'المقاس', [OPT('portrait', 'طولي 1080×1350'),
          OPT('square', 'مربع 1080×1080')], 'portrait'),
        F('c1', 'لون الخلفية الأول', 'color', { value: '#0E2A47' }),
        F('c2', 'لون التدرج الثاني', 'color', { value: '#123A63' }),
        F('angle', 'زاوية التدرج', 'range', { min: 0, max: 360, value: 150 }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' }),
        F('accent', 'لون التقدم والمميز', 'color', { value: '#D9A441' })],
      customRun: function (ctx, v) {
        var d = carouselSlideData(v.title, v.body, v.index, v.total, v.preset);
        var canvas = makeCanvas(d.width, d.height), c = canvas.getContext('2d');
        templateBackground(c, d.width, d.height, null, v.c1, v.c2, Number(v.angle) || 0, 0);
        drawLabelPill(c, d.index + ' / ' + d.total, d.width - 130, 110, 44, v.accent, v.c1);
        c.fillStyle = v.fg;
        var lines = drawWrappedCenter(c, d.title, d.width / 2, d.height * 0.34, d.width * 0.84, 88, '900', 3);
        if (d.body) {
          c.globalAlpha = 0.94;
          drawWrappedCenter(c, d.body, d.width / 2,
            d.height * 0.34 + lines * 66 + 170, d.width * 0.8, 50, '600', 5);
          c.globalAlpha = 1;
        }
        var barY = d.height - 110, barX = 90, barW = d.width - 180;
        c.globalAlpha = 0.3; c.fillStyle = v.fg;
        roundedPath(c, barX, barY, barW, 16, 8); c.fill();
        c.globalAlpha = 1; c.fillStyle = v.accent;
        roundedPath(c, barX, barY, Math.max(16, barW * d.progress), 16, 8); c.fill();
        c.fillStyle = v.fg; c.globalAlpha = 0.85;
        c.font = '700 40px Cairo, Tahoma, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        var hint = d.isLast ? 'احفظ المنشور وشاركه' : 'اسحب للشريحة التالية';
        c.direction = 'rtl';
        c.fillText(hint, d.width / 2, barY - 60);
        c.globalAlpha = 1;
        ctx.imageState.name = 'carousel-slide'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/png', '-' + d.index + '-of-' + d.total, null,
          'شريحة ' + d.index + ' من ' + d.total + ' بمقاس ' + d.width + '×' + d.height +
          ' — كل شريحة بتتولد لوحدها، غيّر الرقم والنص وكرر.');
      } },
    { id: 'podcast-cover-generator', cat: 'design', name: 'غلاف بودكاست', desc: 'غلاف بودكاست مربع 1400 أو 3000 بكسل باسم البرنامج والمقدّم والحلقة، بتدرج أو صورة خلفية اختيارية.',
      keywords: 'podcast cover art generator square غلاف بودكاست مربع حلقة برنامج صوتي',
      fields: [F('title', 'اسم البودكاست (حتى 60 حرف)', 'text', { wide: true, value: 'اسم البودكاست' }),
        F('host', 'اسم المقدّم (اختياري، حتى 60 حرف)', 'text', { value: '' }),
        F('episode', 'نص الحلقة (اختياري، حتى 40 حرف)', 'text', { value: '' }),
        SEL('size', 'المقاس', [OPT('1400', '1400×1400'), OPT('3000', '3000×3000')], '1400'),
        F('file', 'صورة خلفية (اختيارية، حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('c1', 'لون الخلفية / التعتيم فوق الصورة', 'color', { value: '#142B3A' }),
        F('c2', 'لون التدرج الثاني', 'color', { value: '#075E63' }),
        F('angle', 'زاوية التدرج', 'range', { min: 0, max: 360, value: 140 }),
        F('overlay', 'تعتيم الصورة %', 'range', { min: 0, max: 90, value: 50 }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' }),
        F('accent', 'لون المميز', 'color', { value: '#E9B85B' })],
      customRun: function (ctx, v) {
        podcastCoverData(v.title, v.host, v.episode, v.size);
        withOptionalImage(ctx, v, function (img, val) {
          var d = podcastCoverData(val.title, val.host, val.episode, val.size);
          var k = d.width / 1400;
          var canvas = makeCanvas(d.width, d.height), c = canvas.getContext('2d');
          templateBackground(c, d.width, d.height, img, val.c1, val.c2,
            Number(val.angle) || 0, Number(val.overlay) / 100);
          c.strokeStyle = val.accent; c.lineWidth = 10 * k;
          [70, 120, 170].forEach(function (r) {
            c.beginPath();
            c.arc(d.width / 2, 330 * k, r * k, Math.PI * 1.15, Math.PI * 1.85);
            c.stroke();
          });
          c.fillStyle = val.accent;
          c.beginPath(); c.arc(d.width / 2, 330 * k, 34 * k, 0, Math.PI * 2); c.fill();
          c.fillStyle = val.fg;
          var lines = drawWrappedCenter(c, d.title, d.width / 2, d.height * 0.55,
            d.width * 0.84, 120 * k, '900', 3);
          var y = d.height * 0.55 + lines * 92 * k + 90 * k;
          if (d.host) {
            drawWrappedCenter(c, d.host, d.width / 2, y, d.width * 0.8, 56 * k, '700', 1);
            y += 110 * k;
          }
          if (d.episode) drawLabelPill(c, d.episode, d.width / 2, y, 48 * k, val.accent, val.c1);
          ctx.imageState.name = 'podcast-cover'; ctx.imageState.fileSize = null;
          ctx.canvasToResult(canvas, 'image/png', '-' + d.width, null,
            'غلاف بودكاست ' + d.width + '×' + d.height + ' — تأكد من مقاس ومتطلبات المنصة اللي هترفع عليها قبل النشر.');
        });
      } },
    { id: 'event-poster-template', cat: 'design', name: 'ملصق فعالية', desc: 'ملصق فعالية باسمها وتاريخها ومكانها بمقاس طولي أو ستوري أو مربع — التاريخ نص حر زي ما تكتبه بالظبط.',
      keywords: 'event poster template flyer date place ملصق فعالية بوستر حدث تاريخ مكان دعوة',
      fields: [F('title', 'اسم الفعالية (حتى 70 حرف)', 'text', { wide: true, value: 'اسم الفعالية' }),
        F('dateText', 'التاريخ والوقت كنص (حتى 60 حرف)', 'text', { wide: true, value: 'السبت القادم — 7 مساءً' }),
        F('place', 'المكان (اختياري، حتى 80 حرف)', 'text', { wide: true, value: '' }),
        SEL('preset', 'المقاس', [OPT('portrait', 'طولي 1240×1754'),
          OPT('story', 'ستوري 1080×1920'), OPT('square', 'مربع 1080×1080')], 'portrait'),
        F('file', 'صورة خلفية (اختيارية، حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('c1', 'لون الخلفية / التعتيم فوق الصورة', 'color', { value: '#242321' }),
        F('c2', 'لون التدرج الثاني', 'color', { value: '#4A4438' }),
        F('angle', 'زاوية التدرج', 'range', { min: 0, max: 360, value: 155 }),
        F('overlay', 'تعتيم الصورة %', 'range', { min: 0, max: 90, value: 55 }),
        F('fg', 'لون النص', 'color', { value: '#F4F1EA' }),
        F('accent', 'لون المميز', 'color', { value: '#C63D38' })],
      customRun: function (ctx, v) {
        eventPosterData(v.title, v.dateText, v.place, v.preset);
        withOptionalImage(ctx, v, function (img, val) {
          var d = eventPosterData(val.title, val.dateText, val.place, val.preset);
          var canvas = makeCanvas(d.width, d.height), c = canvas.getContext('2d');
          templateBackground(c, d.width, d.height, img, val.c1, val.c2,
            Number(val.angle) || 0, Number(val.overlay) / 100);
          c.strokeStyle = val.accent; c.lineWidth = 6;
          c.strokeRect(48, 48, d.width - 96, d.height - 96);
          drawLabelPill(c, 'فعالية', d.width / 2, d.height * 0.16, 46, val.accent, '#ffffff');
          c.fillStyle = val.fg;
          var lines = drawWrappedCenter(c, d.title, d.width / 2, d.height * 0.38,
            d.width * 0.82, 104, '900', 3);
          var y = d.height * 0.38 + lines * 78 + 150;
          drawLabelPill(c, d.dateText, d.width / 2, y, 54, val.accent, '#ffffff');
          if (d.place) {
            c.fillStyle = val.fg;
            drawWrappedCenter(c, d.place, d.width / 2, y + 150, d.width * 0.8, 52, '700', 2);
          }
          ctx.imageState.name = 'event-poster'; ctx.imageState.fileSize = null;
          ctx.canvasToResult(canvas, 'image/png', '-' + d.width + 'x' + d.height, null,
            'ملصق ' + d.width + '×' + d.height + ' — راجع التاريخ والمكان بعينك، بيظهروا زي ما كتبتهم بالظبط.');
        });
      } },
    { id: 'menu-template-generator', cat: 'design', name: 'قالب قائمة طعام', desc: 'قائمة أصناف وأسعار بصورة واحدة عرضها 1080 وارتفاعها حسب عدد الأصناف — حتى 12 صنف، كل صنف في سطر بصيغة الاسم | السعر.',
      keywords: 'menu template generator restaurant price list قالب قائمة طعام مطعم منيو اسعار اصناف',
      fields: [F('name', 'اسم المطعم أو القائمة (حتى 60 حرف)', 'text', { wide: true, value: 'قائمتنا' }),
        F('items', 'الأصناف — كل سطر: الاسم | السعر (حتى 12 صنف)', 'textarea',
          { wide: true, value: 'برجر لحم | 120\nبيتزا مارجريتا | 180\nسلطة سيزر | 90\nعصير برتقال | 45' }),
        F('currency', 'العملة', 'text', { value: 'ج.م' }),
        F('bg', 'لون الخلفية', 'color', { value: '#F4EAD5' }),
        F('fg', 'لون النص', 'color', { value: '#2A2118' }),
        F('accent', 'لون العنوان والأسعار', 'color', { value: '#B5462A' })],
      customRun: function (ctx, v) {
        var d = menuTemplateData(v.name, v.items, v.currency);
        var canvas = makeCanvas(d.width, d.height), c = canvas.getContext('2d');
        c.fillStyle = v.bg; c.fillRect(0, 0, d.width, d.height);
        drawPatternOverlay(c, d.width, d.height, 'dots', v.accent, 0.07, 110);
        c.strokeStyle = v.accent; c.lineWidth = 5;
        c.strokeRect(40, 40, d.width - 80, d.height - 80);
        c.fillStyle = v.accent;
        drawWrappedCenter(c, d.name, d.width / 2, 190, d.width * 0.84, 84, '900', 2);
        c.fillRect(d.width / 2 - 90, 290, 180, 10);
        d.items.forEach(function (item, i) {
          var y = 420 + i * 118;
          c.textBaseline = 'middle';
          c.font = '700 52px Cairo, Tahoma, sans-serif';
          c.fillStyle = v.fg;
          c.direction = hasArabic(item.name) ? 'rtl' : 'ltr';
          c.textAlign = 'right';
          c.fillText(item.name, d.width - 110, y, d.width * 0.62);
          if (item.price) {
            c.direction = 'ltr'; c.textAlign = 'left';
            c.font = '900 52px Cairo, Tahoma, sans-serif';
            c.fillStyle = v.accent;
            c.fillText(item.price + ' ' + d.currency, 110, y, d.width * 0.3);
          }
          c.strokeStyle = v.fg; c.globalAlpha = 0.25; c.lineWidth = 2;
          c.setLineDash([2, 10]);
          c.beginPath(); c.moveTo(110, y + 52); c.lineTo(d.width - 110, y + 52); c.stroke();
          c.setLineDash([]); c.globalAlpha = 1;
        });
        ctx.imageState.name = 'menu'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/png', '-1080x' + d.height, null,
          'قائمة فيها ' + d.items.length + ' صنف بمقاس 1080×' + d.height +
          ' — الأسعار من إدخالك، راجعها قبل النشر.');
      } },
    { id: 'testimonial-card-generator', cat: 'design', name: 'بطاقة رأي عميل', desc: 'بطاقة مربعة 1080×1080 لرأي عميل مع نجوم واسمه ووصفه — النص زي ما تكتبه، ومسؤولية صدقه عليك.',
      keywords: 'testimonial card review stars customer بطاقة رأي عميل تقييم نجوم شهادة',
      fields: [F('quote', 'نص رأي العميل (حتى 240 حرف)', 'textarea', { wide: true, value: 'تجربة ممتازة من أول مرة، والتعامل راقي جدًا.' }),
        F('name', 'اسم صاحب الرأي (حتى 50 حرف)', 'text', { value: 'اسم العميل' }),
        F('role', 'وصفه (اختياري، حتى 60 حرف)', 'text', { value: '' }),
        F('stars', 'عدد النجوم', 'range', { min: 1, max: 5, value: 5 }),
        F('file', 'صورة خلفية (اختيارية، حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('c1', 'لون الخلفية / التعتيم فوق الصورة', 'color', { value: '#12283A' }),
        F('c2', 'لون التدرج الثاني', 'color', { value: '#1D4258' }),
        F('angle', 'زاوية التدرج', 'range', { min: 0, max: 360, value: 145 }),
        F('overlay', 'تعتيم الصورة %', 'range', { min: 0, max: 90, value: 60 }),
        F('fg', 'لون النص', 'color', { value: '#F4EAD5' }),
        F('accent', 'لون النجوم', 'color', { value: '#D9A441' })],
      customRun: function (ctx, v) {
        testimonialCardData(v.quote, v.name, v.role, v.stars);
        withOptionalImage(ctx, v, function (img, val) {
          var d = testimonialCardData(val.quote, val.name, val.role, val.stars);
          var canvas = makeCanvas(d.width, d.height), c = canvas.getContext('2d');
          templateBackground(c, d.width, d.height, img, val.c1, val.c2,
            Number(val.angle) || 0, Number(val.overlay) / 100);
          c.fillStyle = val.accent;
          c.font = '900 84px Cairo, Tahoma, sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr';
          var starsText = '';
          for (var i = 0; i < 5; i++) starsText += i < d.stars ? '★' : '☆';
          c.fillText(starsText, d.width / 2, 190);
          c.fillStyle = val.fg;
          var lines = drawWrappedCenter(c, d.quote, d.width / 2, d.height * 0.47,
            d.width * 0.82, 58, '700', 5);
          var y = d.height * 0.47 + lines * 46 + 150;
          drawLabelPill(c, d.name, d.width / 2, y, 50, val.accent, val.c1);
          if (d.role) {
            c.fillStyle = val.fg; c.globalAlpha = 0.85;
            drawWrappedCenter(c, d.role, d.width / 2, y + 105, d.width * 0.8, 42, '600', 1);
            c.globalAlpha = 1;
          }
          ctx.imageState.name = 'testimonial'; ctx.imageState.fileSize = null;
          ctx.canvasToResult(canvas, 'image/png', '-1080', null,
            'بطاقة رأي 1080×1080 بـ' + d.stars + ' نجوم — انشر آراء حقيقية بس وبموافقة أصحابها.');
        });
      } },
    { id: 'photo-strip-generator', cat: 'design', name: 'شريط صور', desc: 'شريط صور زي كابينة التصوير: من صورتين لـ4 صور مربعة رأسي أو أفقي مع تعليق تحت — الصور بتتقص من المنتصف لمربعات.',
      keywords: 'photo strip booth collage vertical horizontal شريط صور كابينة تصوير صور متتالية',
      fields: [F('file1', 'الصورة الأولى (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('file2', 'الصورة الثانية (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('file3', 'الصورة الثالثة (اختيارية، حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('file4', 'الصورة الرابعة (اختيارية، حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('orientation', 'الاتجاه', [OPT('vertical', 'رأسي'), OPT('horizontal', 'أفقي')], 'vertical'),
        F('caption', 'تعليق تحت الشريط (اختياري، حتى 50 حرف)', 'text', { wide: true, value: '' }),
        F('bg', 'لون إطار الشريط', 'color', { value: '#ffffff' }),
        F('fg', 'لون التعليق', 'color', { value: '#242321' })],
      customRun: async function (ctx, v) {
        var files = [v.file1, v.file2, v.file3, v.file4].filter(Boolean);
        if (files.length < 2) {
          emptyCustom(ctx);
          ctx.setResult({ text: 'اختر صورتين على الأقل (لحد 4) عشان نركّب الشريط.',
            blob: null, filename: 'photo-strip.txt', mime: 'text/plain' });
          return;
        }
        var token = (ctx.imageState._token = (ctx.imageState._token || 0) + 1);
        var items = await cachedManyImages(ctx, files);
        if (token !== ctx.imageState._token) return;
        var val = ctx.values();
        var layout = photoStripLayout(items.length, val.orientation);
        var canvas = makeCanvas(layout.width, layout.height), c = canvas.getContext('2d');
        c.fillStyle = val.bg; c.fillRect(0, 0, layout.width, layout.height);
        items.forEach(function (it, i) {
          var cell = layout.cells[i];
          drawCover(c, it.img, cell.x, cell.y, cell.width, cell.height);
        });
        var caption = cleanLine(val.caption, 'التعليق', 50);
        if (caption) {
          c.fillStyle = val.fg;
          drawWrappedCenter(c, caption, layout.width / 2,
            layout.height - layout.footer / 2, layout.width * 0.86, 54, '800', 1);
        }
        ctx.imageState.name = 'photo-strip'; ctx.imageState.fileSize = null;
        ctx.canvasToResult(canvas, 'image/jpeg', '-' + layout.width + 'x' + layout.height, 0.92,
          'شريط ' + items.length + ' صور بمقاس ' + layout.width + '×' + layout.height +
          ' — كل صورة اتقصّت من المنتصف لمربع.');
      } },
    { id: 'polaroid-frame-generator', cat: 'design', name: 'إطار بولارويد', desc: 'صورتك في إطار بولارويد أبيض بحافة سفلية واسعة وتعليق اختياري — الصورة بتتصغر لحد 1200 بكسل كحد أقصى.',
      keywords: 'polaroid frame instant photo caption white border اطار بولارويد صورة فورية تعليق ابيض',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('caption', 'تعليق تحت الصورة (اختياري، حتى 50 حرف)', 'text', { wide: true, value: '' }),
        F('frame', 'لون الإطار', 'color', { value: '#ffffff' }),
        F('fg', 'لون التعليق', 'color', { value: '#333333' }),
        SEL('format', 'صيغة التحميل', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG')], 'image/jpeg')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var layout = polaroidLayout(img.naturalWidth, img.naturalHeight);
          var canvas = makeCanvas(layout.width, layout.height), c = canvas.getContext('2d');
          c.fillStyle = val.frame; c.fillRect(0, 0, layout.width, layout.height);
          c.drawImage(img, layout.photoX, layout.photoY, layout.photoWidth, layout.photoHeight);
          var caption = cleanLine(val.caption, 'التعليق', 50);
          if (caption) {
            c.fillStyle = val.fg;
            drawWrappedCenter(c, caption, layout.width / 2,
              layout.photoY + layout.photoHeight + layout.bottom / 2,
              layout.width * 0.86, 56, '700', 1);
          }
          ctx.canvasToResult(canvas, val.format, '-polaroid', 0.92,
            'بولارويد ' + layout.width + '×' + layout.height +
            (layout.scaled ? ' — الصورة اتصغرت لحد 1200 بكسل قبل التركيب.' : '.'));
        });
      } },
    { id: 'rounded-image-corners', cat: 'design', name: 'زوايا صورة مدوّرة شفافة', desc: 'دوّر زوايا صورتك وخلي اللي برّه الانحناء شفاف — الناتج PNG بس عشان الشفافية، والصورة بتتصغر لحد 2400 بكسل.',
      keywords: 'rounded corners transparent png radius image زوايا مدورة شفافة صورة انحناء',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('radius', 'انحناء الزوايا % من أقصر ضلع', 'range', { min: 1, max: 50, value: 12 })],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var layout = roundedCornersLayout(img.naturalWidth, img.naturalHeight, val.radius);
          var canvas = makeCanvas(layout.width, layout.height), c = canvas.getContext('2d');
          c.save();
          roundedPath(c, 0, 0, layout.width, layout.height, layout.radiusPx);
          c.clip();
          c.drawImage(img, 0, 0, layout.width, layout.height);
          c.restore();
          ctx.canvasToResult(canvas, 'image/png', '-rounded', null,
            'زوايا مدوّرة بنصف قطر ' + layout.radiusPx + ' بكسل وخلفية شفافة (PNG بس)' +
            (layout.scaled ? ' — الصورة اتصغرت لحد 2400 بكسل.' : '.'));
        });
      } },
    { id: 'blur-background-fill', cat: 'design', name: 'ملء الخلفية بتمويه', desc: 'حط صورتك كاملة في مقاس جديد والفراغ حواليها يتملى بنسخة مموهة منها — بدل القص أو الأشرطة السوداء.',
      keywords: 'blur background fill fit portrait story no crop تمويه خلفية ملء فراغ صورة كاملة بدون قص',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        SEL('preset', 'مقاس الإخراج', [OPT('portrait', 'طولي 1080×1350'),
          OPT('square', 'مربع 1080×1080'), OPT('story', 'ستوري 1080×1920'),
          OPT('landscape', 'عرضي 1920×1080')], 'portrait'),
        F('blur', 'قوة التمويه (px)', 'range', { min: 5, max: 60, value: 35 }),
        F('darken', 'تعتيم الخلفية %', 'range', { min: 0, max: 60, value: 15 }),
        SEL('format', 'صيغة التحميل', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG')], 'image/jpeg')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var layout = blurFillLayout(img.naturalWidth, img.naturalHeight, val.preset);
          var canvas = makeCanvas(layout.width, layout.height), c = canvas.getContext('2d');
          var blurPx = Math.max(5, Math.min(60, Number(val.blur) || 35));
          c.save();
          try { c.filter = 'blur(' + blurPx + 'px)'; } catch (e) { /* older engines: unblurred fill */ }
          drawCover(c, img, -blurPx * 2, -blurPx * 2,
            layout.width + blurPx * 4, layout.height + blurPx * 4);
          c.restore();
          var darken = Math.max(0, Math.min(0.6, Number(val.darken) / 100));
          if (darken > 0) {
            c.fillStyle = 'rgba(0,0,0,' + darken + ')';
            c.fillRect(0, 0, layout.width, layout.height);
          }
          c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 40; c.shadowOffsetY = 10;
          c.drawImage(img, layout.fg.x, layout.fg.y, layout.fg.width, layout.fg.height);
          ctx.canvasToResult(canvas, val.format, '-' + layout.width + 'x' + layout.height, 0.92,
            'الصورة كاملة في المنتصف والفراغ مموه بمقاس ' + layout.width + '×' + layout.height +
            (layout.upscaled ? ' — ملحوظة: الصورة الأصلية أصغر من المقاس فاتكبرت وممكن تبان أقل حدة.' : '.') +
            ' التمويه بيعتمد على دعم المتصفح لفلتر الكانفس.');
        });
      } },
    { id: 'tiled-watermark-image', cat: 'design', name: 'علامة مائية متكررة', desc: 'علامة مائية نصية مكررة ومائلة على كل الصورة لحماية المعاينات — الصورة بتتصغر لحد 2400 بكسل، والعلامة مش حماية قانونية.',
      keywords: 'tiled watermark repeated diagonal protect preview علامة مائية متكررة مائلة حماية معاينة',
      fields: [F('file', 'الصورة (حتى 25MB)', 'file', { wide: true, accept: 'image/*' }),
        F('text', 'نص العلامة (حتى 40 حرف)', 'text', { wide: true, value: '© اسمي' }),
        F('spacing', 'المسافة بين العلامات (px)', 'range', { min: 180, max: 700, step: 20, value: 360 }),
        F('angle', 'زاوية الميل (درجة)', 'range', { min: -60, max: 60, value: -30 }),
        F('opacity', 'وضوح العلامة %', 'range', { min: 5, max: 80, value: 28 }),
        F('color', 'لون العلامة', 'color', { value: '#ffffff' }),
        SEL('format', 'صيغة التحميل', [OPT('image/jpeg', 'JPEG'), OPT('image/png', 'PNG')], 'image/jpeg')],
      customRun: function (ctx, v) {
        singleImage(ctx, v, function (img, val) {
          var d = tiledWatermarkData(val.text, img.naturalWidth, img.naturalHeight,
            val.spacing, val.angle, val.opacity);
          var canvas = makeCanvas(d.width, d.height), c = canvas.getContext('2d');
          if (val.format === 'image/jpeg') {
            c.fillStyle = '#ffffff'; c.fillRect(0, 0, d.width, d.height);
          }
          c.drawImage(img, 0, 0, d.width, d.height);
          c.save();
          c.globalAlpha = d.opacity / 100;
          c.fillStyle = val.color;
          c.font = '800 ' + Math.max(28, Math.round(d.spacing / 7)) + 'px Cairo, Tahoma, sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.direction = hasArabic(d.text) ? 'rtl' : 'ltr';
          d.points.forEach(function (p) {
            c.save();
            c.translate(p.x, p.y);
            c.rotate(d.angle * Math.PI / 180);
            c.fillText(d.text, 0, 0);
            c.restore();
          });
          c.restore();
          ctx.canvasToResult(canvas, val.format, '-watermarked', 0.92,
            d.points.length + ' علامة مائية على الصورة' +
            (d.scaled ? ' بعد تصغيرها لحد 2400 بكسل' : '') +
            ' — دي رادع بصري للمعاينات، مش حماية قانونية ولا بتمنع القص أو الإزالة بالذكاء الاصطناعي.');
        });
      } },
    { id: 'css-scrollbar-generator', cat: 'design', name: 'مولّد شريط تمرير CSS', desc: 'شريط تمرير مخصص بعرض وألوان وانحناء من اختيارك — كود WebKit لمتصفحات كروم وسفاري والقياسي لفايرفوكس.',
      keywords: 'css scrollbar generator webkit custom thumb track شريط تمرير مخصص سكرول بار',
      fields: [F('width', 'عرض الشريط (px)', 'range', { min: 4, max: 24, value: 10 }),
        F('thumb', 'لون المقبض', 'color', { value: '#087F83' }),
        F('track', 'لون المسار', 'color', { value: '#E8E2D4' }),
        F('radius', 'انحناء المقبض (px)', 'range', { min: 0, max: 24, value: 8 })],
      customRun: function (ctx, v) {
        var r = scrollbarCss(v.width, v.thumb, v.track, v.radius);
        var stage = ctx.el('div');
        stage.style.display = 'flex'; stage.style.gap = '14px';
        stage.style.width = 'min(420px, 90vw)'; stage.style.margin = '0 auto';
        var body = ctx.el('div');
        body.style.flex = '1'; body.style.display = 'flex';
        body.style.flexDirection = 'column'; body.style.gap = '10px';
        for (var i = 0; i < 6; i++) {
          var line = ctx.el('div');
          line.style.height = '14px'; line.style.borderRadius = '7px';
          line.style.background = 'currentColor'; line.style.opacity = String(0.32 - i * 0.035);
          line.style.width = (96 - i * 9) + '%';
          body.appendChild(line);
        }
        var track = ctx.el('div');
        track.style.width = r.width + 'px'; track.style.borderRadius = r.radius + 'px';
        track.style.background = r.track; track.style.position = 'relative';
        track.style.minHeight = '150px';
        var thumb = ctx.el('div');
        thumb.style.position = 'absolute'; thumb.style.top = '8%';
        thumb.style.left = '0'; thumb.style.right = '0'; thumb.style.height = '42%';
        thumb.style.borderRadius = r.radius + 'px'; thumb.style.background = r.thumb;
        track.appendChild(thumb);
        stage.appendChild(body); stage.appendChild(track);
        previewBox(ctx, stage);
        ctx.setResult({ text: r.css, filename: 'scrollbar.css', mime: 'text/css',
          note: 'المعاينة تقريبية لشكل الشريط. فايرفوكس بياخد اللون والعرض التقريبي بس، والانحناء والتفاصيل لمتصفحات WebKit.' });
      } },
    { id: 'css-loading-spinner-generator', cat: 'design', name: 'مولّد مؤشر تحميل CSS', desc: 'مؤشر تحميل CSS خالص: حلقة أو نقط أو أعمدة أو نبض، بحجم ولون وسرعة من اختيارك — مع كود HTML للاستخدام.',
      keywords: 'css loading spinner generator loader animation مؤشر تحميل لودر انتظار حركة',
      fields: [SEL('type', 'النوع', [OPT('ring', 'حلقة دوّارة'), OPT('dots', 'نقط نطاطة'),
          OPT('bars', 'أعمدة'), OPT('pulse', 'نبض')], 'ring'),
        F('size', 'الحجم (px)', 'range', { min: 16, max: 120, value: 56 }),
        F('color', 'اللون', 'color', { value: '#087F83' }),
        F('speed', 'مدة الدورة (مللي ثانية)', 'range', { min: 300, max: 3000, step: 100, value: 900 })],
      customRun: function (ctx, v) {
        var r = spinnerCss(v.type, v.size, v.color, v.speed);
        var stage = ctx.el('div');
        stage.style.minHeight = '150px'; stage.style.display = 'flex';
        stage.style.alignItems = 'center'; stage.style.justifyContent = 'center';
        var parts = [];
        if (r.type === 'ring') {
          var ring = ctx.el('div');
          ring.style.width = r.size + 'px'; ring.style.height = r.size + 'px';
          ring.style.borderRadius = '50%';
          ring.style.border = Math.max(3, Math.round(r.size / 8)) + 'px solid ' + r.color + '33';
          ring.style.borderTopColor = r.color;
          stage.appendChild(ring); parts.push(ring);
          if (ring.animate) ring.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }],
            { duration: r.speedMs, iterations: Infinity });
        } else if (r.type === 'pulse') {
          var pulse = ctx.el('div');
          pulse.style.width = r.size + 'px'; pulse.style.height = r.size + 'px';
          pulse.style.borderRadius = '50%'; pulse.style.background = r.color;
          stage.appendChild(pulse);
          if (pulse.animate) pulse.animate(
            [{ transform: 'scale(0.7)', opacity: 0.55 }, { transform: 'scale(1)', opacity: 1 },
             { transform: 'scale(0.7)', opacity: 0.55 }],
            { duration: r.speedMs, iterations: Infinity, easing: 'ease-in-out' });
        } else {
          var wrap = ctx.el('div');
          wrap.style.display = 'inline-flex';
          wrap.style.alignItems = r.type === 'bars' ? 'flex-end' : 'center';
          wrap.style.gap = '8px';
          if (r.type === 'bars') wrap.style.height = r.size + 'px';
          var count = r.type === 'bars' ? 4 : 3;
          for (var i = 0; i < count; i++) {
            var part = ctx.el('span');
            if (r.type === 'dots') {
              var dot = Math.max(6, Math.round(r.size / 4));
              part.style.width = dot + 'px'; part.style.height = dot + 'px';
              part.style.borderRadius = '50%';
            } else {
              var barW = Math.max(4, Math.round(r.size / 7));
              part.style.width = barW + 'px'; part.style.height = '100%';
              part.style.borderRadius = Math.round(barW / 2) + 'px';
              part.style.transformOrigin = 'bottom';
            }
            part.style.background = r.color;
            wrap.appendChild(part); parts.push(part);
            if (part.animate) {
              var frames = r.type === 'dots'
                ? [{ transform: 'translateY(0)', opacity: 0.5 },
                   { transform: 'translateY(-' + Math.max(6, Math.round(r.size / 4)) + 'px)', opacity: 1 },
                   { transform: 'translateY(0)', opacity: 0.5 }]
                : [{ transform: 'scaleY(0.35)' }, { transform: 'scaleY(1)' }, { transform: 'scaleY(0.35)' }];
              part.animate(frames, { duration: r.speedMs, iterations: Infinity,
                delay: Math.round(r.speedMs / 6) * i, easing: 'ease-in-out' });
            }
          }
          stage.appendChild(wrap);
        }
        previewBox(ctx, stage);
        ctx.setResult({ text: '/* HTML */\n' + r.html + '\n\n/* CSS */\n' + r.css,
          filename: 'spinner.css', mime: 'text/css',
          note: 'حط الـHTML مكان التحميل والصق الـCSS في ملف الأنماط. خلي بالك من تقليل الحركة للي مفعّلين prefers-reduced-motion في مشروعك.' });
      } },
    { id: 'font-pairing-suggester', cat: 'design', name: 'مقترح مزاوجة خطوط', desc: 'اقتراحات مزاوجة خط عناوين مع خط نص حسب الاستخدام — قائمة ذوقية معلنة، والخطوط لازم تضيفها لمشروعك بنفسك.',
      keywords: 'font pairing suggester typography heading body مزاوجة خطوط خط عناوين نص تايبوجرافي',
      fields: [SEL('use', 'الاستخدام', [OPT('modern', 'عصري ومنصات'), OPT('classic', 'كلاسيكي'),
          OPT('playful', 'مرح وسوشيال'), OPT('corporate', 'شركات ورسمي'),
          OPT('editorial', 'تحريري ومجلات')], 'modern')],
      customRun: function (ctx, v) {
        var r = fontPairingSuggest(v.use);
        var wrap = ctx.el('div');
        wrap.style.display = 'flex'; wrap.style.flexDirection = 'column'; wrap.style.gap = '16px';
        r.pairs.forEach(function (p) {
          var card = ctx.el('div');
          card.style.border = '1px solid currentColor'; card.style.borderRadius = '14px';
          card.style.padding = '14px 18px';
          var head = ctx.el('div', null, 'عنوان بخط ' + p.heading);
          head.style.fontFamily = p.headingStack;
          head.style.fontSize = '26px'; head.style.fontWeight = '900';
          var body = ctx.el('div', null, 'نص تجريبي بخط ' + p.body + ' — لو الخط مش على جهازك المعاينة هتظهر بخط بديل.');
          body.style.fontFamily = p.bodyStack;
          body.style.fontSize = '16px'; body.style.marginTop = '6px'; body.style.opacity = '0.85';
          card.appendChild(head); card.appendChild(body);
          wrap.appendChild(card);
        });
        previewBox(ctx, wrap);
        ctx.setResult({ text: r.text, filename: 'font-pairings-' + r.use + '.txt', mime: 'text/plain',
          note: 'اقتراحات ذوقية من قائمة معلنة مش قاعدة علمية — ضيف الخطوط لمشروعك (مثلًا Google Fonts) قبل الاعتماد عليها.' });
      } },
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'design', TOOLS: TOOLS, logic: {
    colorConvert, paletteGenerate, gradientCss, shadowCss, contrastRatio, radiusCss, flexCss, mashrabiyaSvg, placeholderDims
    , watermarkPoint, collageLayout, alphaForColorDistance, batchCompressedName, frameCanvasSize, quoteCardSize, centerCropRect, SOCIAL_SIZES, socialSizesText, cssPatternCss, svgShapeSvg, colorShades, imageInfoText, pixelateRect, memeFontSize, formatBytesAr
    , svgIconSvg, SVG_ICON_NAMES, businessCardData, bookCoverData, sharpenKernel, convolvePixels, denoisePixels,
    selectiveColorPixels, histogramData, histogramText, dominantColors, cssGridCss, cssAnimationCss,
    cssClipPathCss, glassmorphismCss, gradientTextCss, simulateColorBlindness, parsePaletteInput,
    colorBlindnessPalette, COLOR_BLIND_MATRICES, typographyScale,
    videoFramePlan, gifPlan, gifPalette332, pixelsToGifIndices, encodeGif, stickerData,
    wallpaperData, beforeAfterLayout, profileFrameData, duotonePixels, mirrorLayout,
    gridSplitRects, captionBarLayout, signatureData, SIGNATURE_FONTS, appIconData,
    svgPatternSvg, brandColorCheck, priceCardData, edgeSketchPixels,
    reelsCoverData, storyTemplateData, carouselSlideData, podcastCoverData,
    eventPosterData, menuTemplateData, testimonialCardData, photoStripLayout,
    polaroidLayout, roundedCornersLayout, blurFillLayout, tiledWatermarkData,
    scrollbarCss, spinnerCss, fontPairingSuggest, FONT_PAIRINGS
  } };
});
