/* Compact Widgets - gauge renderer, shared by the widget and the settings page.
 * Keep settings/gauge.js identical to widgets/gauges/public/gauge.js (npm run sync-gauge). */
(function (root) {
  'use strict';

  var SCHEMES = {
    gyr: ['#3f9b2d', '#f0a020', '#e0433f'], // green -> red (consumption, temperature)
    ryg: ['#e0433f', '#f0a020', '#3f9b2d'], // red -> green (battery level, charging)
    sun: ['#8a8a85', '#f0b020', '#f08a00'], // grey -> yellow (solar)
    blue: ['#3a7bd5', '#8a63d2', '#e0433f'], // blue -> red (cold -> hot)
    mono: ['#8a8a85', '#8a8a85', '#8a8a85'], // neutral
  };

  function hex(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }

  function mix(a, b, t) {
    var x = hex(a);
    var y = hex(b);
    return 'rgb(' + x.map(function (v, i) { return Math.round(v + (y[i] - v) * t); }).join(',') + ')';
  }

  function colorAt(scheme, f) {
    var p = SCHEMES[scheme] || SCHEMES.gyr;
    f = Math.max(0, Math.min(1, f));
    return f < 0.5 ? mix(p[0], p[1], f * 2) : mix(p[1], p[2], (f - 0.5) * 2);
  }

  function point(cx, cy, r, f) {
    var a = Math.PI * (1 - f);
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  }

  function arc(cx, cy, r, f0, f1) {
    var a = point(cx, cy, r, f0);
    var b = point(cx, cy, r, f1);
    return 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function number(v, decimals, locale) {
    try {
      return Number(v).toLocaleString(locale || undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    } catch (e) {
      return Number(v).toFixed(decimals);
    }
  }

  /** Format a value with its unit; W becomes kW from 1000 W. locale: e.g. 'nl' (Homey language). */
  function format(value, g, locale) {
    if (value === null || value === undefined || value === '' || isNaN(Number(value))) return '–';
    var v = Number(value);
    var unit = g.unit || '';
    if (unit === 'W' && Math.abs(v) >= 1000) {
      v /= 1000;
      unit = 'kW';
      return number(v, 1, locale).replace('-', '−') + ' ' + unit;
    }
    var d = (g.decimals === null || g.decimals === undefined || g.decimals === '')
      ? (Math.abs(v) < 10 && v % 1 !== 0 ? 1 : 0)
      : Number(g.decimals);
    var text = number(v, d, locale).replace('-', '−');
    if (!unit) return text;
    return unit === '%' ? text + ' %' : text + ' ' + unit;
  }

  function shortNumber(n) {
    var a = Math.abs(n);
    var s = a >= 1000 ? (n / 1000) + 'k' : String(n);
    return s.replace('-', '−');
  }

  /**
   * SVG for one gauge.
   * g: { title, unit, min, max, scheme, fromZero, decimals }
   */
  function svg(g, value, locale) {
    var W = 120;
    var H = 76;
    var cx = 60;
    var cy = 58;
    var r = 47;
    var sw = 8;
    var min = Number(g.min);
    var max = Number(g.max);
    if (!(max > min)) max = min + 1;
    var segs = 24;
    var out = '';
    var i;

    for (i = 0; i < segs; i++) {
      out += '<path d="' + arc(cx, cy, r, i / segs + 0.004, (i + 1) / segs - 0.004)
        + '" stroke="' + colorAt(g.scheme, (i + 0.5) / segs) + '" stroke-width="' + sw + '" fill="none" opacity="0.28"/>';
    }

    var has = !(value === null || value === undefined || isNaN(Number(value)));
    var f = has ? (Number(value) - min) / (max - min) : 0;
    f = Math.max(0, Math.min(1, f));
    var base = g.fromZero ? Math.max(0, Math.min(1, (0 - min) / (max - min))) : 0;

    if (has) {
      var lo = Math.min(base, f);
      var hi = Math.max(base, f);
      if (hi - lo > 0.003) {
        out += '<path d="' + arc(cx, cy, r, lo, hi) + '" stroke="' + colorAt(g.scheme, f) + '" stroke-width="' + sw + '" fill="none"/>';
      }
      var n1 = point(cx, cy, r - sw / 2 - 3, f);
      var n2 = point(cx, cy, r + sw / 2 + 3, f);
      out += '<line x1="' + n1[0].toFixed(1) + '" y1="' + n1[1].toFixed(1) + '" x2="' + n2[0].toFixed(1) + '" y2="' + n2[1].toFixed(1)
        + '" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>';
    }
    if (g.adjustable) {
      // the knob to drag along the arc
      var k = point(cx, cy, r, has ? f : 0);
      out += '<circle class="cg-knob" cx="' + k[0].toFixed(1) + '" cy="' + k[1].toFixed(1) + '" r="7.5" fill="' + (has ? colorAt(g.scheme, f) : '#8a8a85')
        + '" stroke="#fff" stroke-width="2.5"/>';
    }
    if (g.fromZero) {
      var z1 = point(cx, cy, r - sw / 2 - 1, base);
      var z2 = point(cx, cy, r + sw / 2 + 1, base);
      out += '<line x1="' + z1[0].toFixed(1) + '" y1="' + z1[1].toFixed(1) + '" x2="' + z2[0].toFixed(1) + '" y2="' + z2[1].toFixed(1)
        + '" stroke="currentColor" stroke-width="1" opacity="0.45"/>';
    }

    out += '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" fill="currentColor" style="font-size:15px;font-weight:600">'
      + esc(format(value, g, locale)) + '</text>';
    out += '<text x="' + (cx - r) + '" y="' + (cy + 11) + '" text-anchor="middle" fill="currentColor" opacity="0.55" style="font-size:9px">'
      + esc(shortNumber(min)) + '</text>';
    out += '<text x="' + (cx + r) + '" y="' + (cy + 11) + '" text-anchor="middle" fill="currentColor" opacity="0.55" style="font-size:9px">'
      + esc(shortNumber(max)) + '</text>';

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(g.title) + ': ' + esc(format(value, g, locale)) + '">' + out + '</svg>';
  }

  // ---------------------------------------------------------------------------
  // Bars (same scale, colours, from-0 and needle as the gauge)
  // ---------------------------------------------------------------------------

  function frac(g, value) {
    var min = Number(g.min);
    var max = Number(g.max);
    if (!(max > min)) max = min + 1;
    var has = !(value === null || value === undefined || isNaN(Number(value)));
    var f = has ? Math.max(0, Math.min(1, (Number(value) - min) / (max - min))) : 0;
    var base = g.fromZero ? Math.max(0, Math.min(1, (0 - min) / (max - min))) : 0;
    return { min: min, max: max, has: has, f: f, base: base };
  }

  /** Horizontal bar: full widget width, title left and value right above the bar (HTML). */
  function hbar(g, value, locale) {
    var x = frac(g, value);
    var segs = '';
    for (var i = 0; i < 24; i++) segs += '<span class="seg" style="background:' + colorAt(g.scheme, (i + 0.5) / 24) + '"></span>';
    var extra = '';
    if (x.has) {
      var lo = Math.min(x.base, x.f);
      var hi = Math.max(x.base, x.f);
      if (hi - lo > 0.003) {
        extra += '<span class="cg-fill" style="left:' + (lo * 100).toFixed(2) + '%;width:' + ((hi - lo) * 100).toFixed(2)
          + '%;background:' + colorAt(g.scheme, x.f) + '"></span>';
      }
      extra += '<span class="cg-needle" style="left:' + (x.f * 100).toFixed(2) + '%"></span>';
    }
    if (g.fromZero) extra += '<span class="cg-zero" style="left:' + (x.base * 100).toFixed(2) + '%"></span>';
    if (g.adjustable) extra += '<span class="cg-hknob" style="left:' + (x.f * 100).toFixed(2) + '%;background:' + (x.has ? colorAt(g.scheme, x.f) : '#8a8a85') + '"></span>';
    var val = '<span class="cg-val">' + esc(format(value, g, locale)) + '</span>';
    if (g.adjustable) val = '<span class="cg-stepper">' + stepButton(-1) + val + stepButton(1) + '</span>';
    return '<div class="cg-hbar-head"><span class="cg-title">' + esc(g.title) + '</span>' + val + '</div>'
      + '<div class="cg-track" role="img" aria-label="' + esc(g.title) + ': ' + esc(format(value, g, locale)) + '">' + segs + extra + '</div>'
      + '<div class="cg-scale"><span>' + esc(shortNumber(x.min)) + '</span><span>' + esc(shortNumber(x.max)) + '</span></div>';
  }

  /** Vertical bar: value on top, bar below, min/max at the left (SVG). */
  function vbar(g, value, locale) {
    var x = frac(g, value);
    var W = 60;
    var H = 120;
    var bx = 30;
    var bw = 11;
    var top = 24;
    var bottom = 112;
    var len = bottom - top;
    var segs = 20;
    var out = '';
    var yAt = function (f) { return bottom - f * len; };
    for (var i = 0; i < segs; i++) {
      var y1 = yAt((i + 1) / segs) + 0.6;
      var y0 = yAt(i / segs) - 0.6;
      out += '<rect x="' + bx + '" y="' + y1.toFixed(1) + '" width="' + bw + '" height="' + (y0 - y1).toFixed(1)
        + '" rx="1" fill="' + colorAt(g.scheme, (i + 0.5) / segs) + '" opacity="0.28"/>';
    }
    if (x.has) {
      var lo = Math.min(x.base, x.f);
      var hi = Math.max(x.base, x.f);
      if (hi - lo > 0.003) {
        out += '<rect x="' + bx + '" y="' + yAt(hi).toFixed(1) + '" width="' + bw + '" height="' + (yAt(lo) - yAt(hi)).toFixed(1)
          + '" rx="2" fill="' + colorAt(g.scheme, x.f) + '"/>';
      }
      out += '<line x1="' + (bx - 3) + '" x2="' + (bx + bw + 3) + '" y1="' + yAt(x.f).toFixed(1) + '" y2="' + yAt(x.f).toFixed(1)
        + '" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>';
    }
    if (g.fromZero) {
      out += '<line x1="' + (bx - 1) + '" x2="' + (bx + bw + 1) + '" y1="' + yAt(x.base).toFixed(1) + '" y2="' + yAt(x.base).toFixed(1)
        + '" stroke="currentColor" stroke-width="1" opacity="0.45"/>';
    }
    if (g.adjustable) {
      out += '<rect class="cg-knob" x="' + (bx - 4) + '" y="' + (yAt(x.f) - 4).toFixed(1) + '" width="' + (bw + 8) + '" height="8" rx="4" fill="'
        + (x.has ? colorAt(g.scheme, x.f) : '#8a8a85') + '" stroke="#fff" stroke-width="2"/>';
    }
    out += '<text x="' + (W / 2) + '" y="15" text-anchor="middle" fill="currentColor" style="font-size:14px;font-weight:600">'
      + esc(format(value, g, locale)) + '</text>';
    out += '<text x="' + (bx - 5) + '" y="' + (top + 4) + '" text-anchor="end" fill="currentColor" opacity="0.55" style="font-size:9px">'
      + esc(shortNumber(x.max)) + '</text>';
    out += '<text x="' + (bx - 5) + '" y="' + bottom + '" text-anchor="end" fill="currentColor" opacity="0.55" style="font-size:9px">'
      + esc(shortNumber(x.min)) + '</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + esc(g.title) + ': '
      + esc(format(value, g, locale)) + '">' + out + '</svg>';
  }

  /** One panel item (gauge, horizontal or vertical bar) including its title. */
  function stepButton(dir) {
    return '<button type="button" class="cg-step" data-step="' + dir + '" aria-label="' + (dir < 0 ? '−' : '+') + '">' + (dir < 0 ? '−' : '+') + '</button>';
  }

  var ONOFF = { nl: ['Aan', 'Uit'], de: ['An', 'Aus'], en: ['On', 'Off'] };

  /** The title of an enum value (g.choices: [{ id, title }]), else the value itself. */
  function choiceTitle(g, value) {
    var c = (g.choices || []).find(function (x) { return String(x.id) === String(value); });
    return c ? c.title : (value == null || value === '' ? '–' : String(value));
  }

  /**
   * Switch (on/off value) or choice list (enum value): one full-width row of fixed height, title left, control right.
   * Not adjustable: the value as text. The list opens as the system's own pop-up, so the widget never changes height.
   */
  function row(g, value, locale) {
    var ctl;
    var has = !(value === null || value === undefined || value === '');
    if (g.style === 'switch') {
      var words = ONOFF[String(locale || 'en').slice(0, 2)] || ONOFF.en;
      var on = value === true;
      ctl = g.adjustable
        ? '<button type="button" class="cg-toggle' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" aria-label="' + esc(g.title) + '"'
          + (has ? '' : ' disabled') + '><span></span></button>'
        : '<span class="cg-val">' + esc(has ? (on ? words[0] : words[1]) : '–') + '</span>';
    } else if (g.adjustable && (g.choices || []).length) {
      ctl = '<select class="cg-choice" aria-label="' + esc(g.title) + '">'
        + (has ? '' : '<option value="" selected>–</option>')
        + g.choices.map(function (c) {
          return '<option value="' + esc(c.id) + '"' + (String(c.id) === String(value) ? ' selected' : '') + '>' + esc(c.title) + '</option>';
        }).join('') + '</select>';
    } else {
      ctl = '<span class="cg-val">' + esc(choiceTitle(g, value)) + '</span>';
    }
    return '<span class="cg-title">' + esc(g.title) + '</span>' + ctl;
  }

  /** One panel item (gauge, bar, switch or choice list) including its title; an adjustable one with its controls. */
  function item(g, value, locale, id) {
    var style = ['hbar', 'vbar', 'switch', 'select'].indexOf(g.style) >= 0 ? g.style : 'gauge';
    // a value shown in another unit than the device gives it (a water meter's m³ as litres: scale 1000)
    if (g.scale && !g.adjustable && typeof value === 'number') value = value * g.scale;
    var inner;
    if (style === 'hbar') inner = hbar(g, value, locale);
    else if (style === 'switch' || style === 'select') inner = row(g, value, locale);
    else {
      inner = (style === 'vbar' ? vbar(g, value, locale) : svg(g, value, locale))
        + (g.adjustable ? '<span class="cg-steps">' + stepButton(-1) + '<span class="cg-title">' + esc(g.title) + '</span>' + stepButton(1) + '</span>'
          : '<span class="cg-title">' + esc(g.title) + '</span>');
    }
    return '<div class="cg-item cg-' + style + (style === 'switch' || style === 'select' ? ' cg-row' : '') + (g.adjustable ? ' cg-adj' : '') + '"' + (id ? ' id="' + esc(id) + '"' : '') + '>' + inner + '</div>';
  }

  var CSS = [
    '.cg-grid{display:grid;gap:2px 6px;--cg-vbar-h:96px;--cg-track:8px}',
    '.cg-grid.size-S{--cg-vbar-h:76px;--cg-track:6px}',
    '.cg-grid.size-L{--cg-vbar-h:124px;--cg-track:10px}',
    '.cg-item{display:flex;flex-direction:column;align-items:center;min-width:0}',
    '.cg-item svg{width:100%;height:auto;display:block}',
    '.cg-item .cg-title{font-size:11px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;text-align:center}',
    '.cg-grid.size-S .cg-title{font-size:10px}.cg-grid.size-L .cg-title{font-size:12px}',
    '.cg-vbar svg{height:var(--cg-vbar-h)}',
    '.cg-hbar{grid-column:1/-1;align-items:stretch;padding:3px 2px 1px}',
    '.cg-hbar-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;min-width:0}',
    '.cg-hbar .cg-title{text-align:left}',
    '.cg-val{font-size:14px;font-weight:600;white-space:nowrap}',
    '.cg-track{position:relative;height:var(--cg-track);display:flex;gap:1px;margin-top:3px}',
    '.cg-track .seg{flex:1;opacity:.28;border-radius:1px}',
    '.cg-fill{position:absolute;top:0;bottom:0;border-radius:2px}',
    '.cg-needle{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-1px;background:currentColor;border-radius:1px}',
    '.cg-zero{position:absolute;top:-1px;bottom:-1px;width:1px;background:currentColor;opacity:.45}',
    '.cg-scale{display:flex;justify-content:space-between;font-size:9px;opacity:.55;margin-top:1px}',
    /* adjustable: drag the knob (or tap the scale), − and + for a step */
    '.cg-adj svg,.cg-adj .cg-track{cursor:pointer;touch-action:none}',
    '.cg-adj .cg-track{margin-top:7px;margin-bottom:4px}',
    '.cg-hknob{position:absolute;top:50%;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:2.5px solid #fff;box-sizing:border-box;box-shadow:0 1px 4px rgba(0,0,0,.35)}',
    '.cg-knob{filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))}',
    '.cg-steps{display:flex;align-items:center;justify-content:center;gap:4px;max-width:100%;min-width:0}',
    '.cg-stepper{display:inline-flex;align-items:center;gap:4px}',
    '.cg-step{flex:none;width:24px;height:24px;padding:0;border:0;border-radius:50%;background:rgba(127,127,127,.16);color:inherit;font:inherit;font-size:15px;font-weight:700;line-height:24px;cursor:pointer}',
    '.cg-step:active{background:rgba(127,127,127,.3)}',
    '.cg-grid.size-S .cg-step{width:20px;height:20px;line-height:20px;font-size:13px}',
    /* switch and choice list: one row of fixed height, the full width */
    '.cg-row{grid-column:1/-1;flex-direction:row;align-items:center;justify-content:space-between;gap:8px;height:30px;padding:0 2px;box-sizing:border-box}',
    '.cg-row .cg-title{text-align:left;flex:1 1 auto}',
    '.cg-toggle{flex:none;position:relative;width:40px;height:22px;padding:0;border:0;border-radius:11px;background:rgba(127,127,127,.35);cursor:pointer;transition:background .15s}',
    '.cg-toggle span{position:absolute;top:2px;left:2px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:left .15s}',
    '.cg-toggle.on{background:#3f9b2d}.cg-toggle.on span{left:20px}',
    '.cg-toggle:disabled{opacity:.4;cursor:default}',
    '.cg-choice{flex:0 1 auto;min-width:0;max-width:60%;height:24px;padding:0 4px;border:1px solid rgba(127,127,127,.4);border-radius:6px;background:transparent;color:inherit;font:inherit;font-size:13px;font-weight:600;cursor:pointer}',
    '.cg-choice option{color:#222}',
    '.cg-grid.size-S .cg-row{height:26px}.cg-grid.size-L .cg-row{height:34px}',
  ].join('\n');

  if (typeof document !== 'undefined' && !document.getElementById('cg-styles')) {
    var st = document.createElement('style');
    st.id = 'cg-styles';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  root.CompactGauge = {
    svg: svg, hbar: hbar, vbar: vbar, item: item, choiceTitle: choiceTitle, format: format, schemes: Object.keys(SCHEMES), colorAt: colorAt, esc: esc,
  };
}(typeof window !== 'undefined' ? window : this));
