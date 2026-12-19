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
    /*__MORE_TOOLS__*/
  ];

  return { cat: 'design', TOOLS: TOOLS, logic: {
    colorConvert, paletteGenerate, gradientCss, shadowCss, contrastRatio, radiusCss, flexCss, mashrabiyaSvg, placeholderDims
    , watermarkPoint, collageLayout, alphaForColorDistance, batchCompressedName, frameCanvasSize, quoteCardSize, centerCropRect, SOCIAL_SIZES, socialSizesText, cssPatternCss, svgShapeSvg, colorShades, imageInfoText, pixelateRect, memeFontSize, formatBytesAr
  } };
});
