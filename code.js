// HTML to Figma (Free). Main plugin code: runs inside Figma and builds layers.
// Written in plain ES2017 so it runs in Figma's plugin sandbox without a build step.
figma.showUI(__html__, { width: 360, height: 680, themeColors: true });

var GENERIC_FONTS = {
  'sans-serif': ['Inter', 'Roboto', 'Arial', 'Helvetica'],
  'system-ui': ['Inter', 'SF Pro Text', 'Segoe UI', 'Roboto'],
  '-apple-system': ['SF Pro Text', 'Inter'],
  'blinkmacsystemfont': ['SF Pro Text', 'Inter'],
  'ui-sans-serif': ['Inter', 'Roboto'],
  'segoe ui': ['Segoe UI', 'Inter'],
  'helvetica neue': ['Helvetica Neue', 'Helvetica', 'Inter'],
  'serif': ['Times New Roman', 'Georgia', 'Noto Serif', 'Merriweather', 'PT Serif', 'Lora'],
  'ui-serif': ['Georgia', 'Noto Serif', 'Merriweather'],
  'monospace': ['Roboto Mono', 'JetBrains Mono', 'Source Code Pro', 'IBM Plex Mono', 'Courier New', 'Menlo'],
  'ui-monospace': ['SF Mono', 'Roboto Mono', 'JetBrains Mono', 'Source Code Pro'],
  'sfmono-regular': ['SF Mono', 'Roboto Mono'],
  'menlo': ['Menlo', 'Roboto Mono'],
  'consolas': ['Consolas', 'Roboto Mono'],
  'cursive': ['Comic Sans MS', 'Caveat'],
  'fantasy': ['Impact', 'Bebas Neue']
};
var FALLBACK_FAMILIES = ['Inter', 'Roboto', 'Arial'];

var fontIndex = null;      // lower-case family -> { family, styles: [{ style, weight, italic, penalty }] }
var fontCache = {};        // request key -> resolved FontName
var fontSubs = {};         // css family -> figma family used instead

function styleInfo(style) {
  var s = style.toLowerCase().replace(/[\s_-]/g, '');
  var italic = /italic|oblique/.test(s);
  var weight = 400;
  if (/thin|hairline/.test(s)) weight = 100;
  else if (/extralight|ultralight/.test(s)) weight = 200;
  else if (/semibold|demibold/.test(s)) weight = 600;
  else if (/extrabold|ultrabold/.test(s)) weight = 800;
  else if (/black|heavy/.test(s)) weight = 900;
  else if (/light/.test(s)) weight = 300;
  else if (/medium/.test(s)) weight = 500;
  else if (/bold/.test(s)) weight = 700;
  var penalty = /condensed|narrow|compressed|expanded|extended|wide|display|caption|text$|mono/.test(s) ? 60 : 0;
  return { style: style, weight: weight, italic: italic, penalty: penalty };
}

async function buildFontIndex() {
  if (fontIndex) return;
  fontIndex = {};
  var list = await figma.listAvailableFontsAsync();
  for (var i = 0; i < list.length; i++) {
    var fn = list[i].fontName;
    var key = fn.family.toLowerCase();
    if (!fontIndex[key]) fontIndex[key] = { family: fn.family, styles: [] };
    fontIndex[key].styles.push(styleInfo(fn.style));
  }
}

function cssFamilies(list) {
  return String(list || '').split(',').map(function (f) {
    return f.trim().replace(/^["']|["']$/g, '').trim();
  }).filter(Boolean);
}

function bestStyle(entry, weight, italic) {
  var best = null, bestScore = Infinity;
  for (var i = 0; i < entry.styles.length; i++) {
    var st = entry.styles[i];
    var score = Math.abs(st.weight - weight) + (st.italic !== italic ? 1000 : 0) + st.penalty;
    if (st.weight < weight && weight > 400) score += 1; // prefer bolder for bold text
    if (score < bestScore) { bestScore = score; best = st; }
  }
  return best ? { family: entry.family, style: best.style } : null;
}

function resolveFont(familyList, weight, italic) {
  var key = familyList + '|' + weight + '|' + italic;
  if (fontCache[key]) return fontCache[key];
  var fams = cssFamilies(familyList);
  var candidates = [];
  for (var i = 0; i < fams.length; i++) {
    var low = fams[i].toLowerCase();
    candidates.push(fams[i]);
    if (GENERIC_FONTS[low]) candidates = candidates.concat(GENERIC_FONTS[low]);
  }
  candidates = candidates.concat(FALLBACK_FAMILIES);
  var result = null;
  for (var j = 0; j < candidates.length && !result; j++) {
    var entry = fontIndex[candidates[j].toLowerCase()];
    if (entry) result = bestStyle(entry, weight, italic);
  }
  if (!result) result = { family: 'Inter', style: 'Regular' };
  var wanted = fams[0];
  if (wanted && !GENERIC_FONTS[wanted.toLowerCase()] && wanted.toLowerCase() !== result.family.toLowerCase()) {
    fontSubs[wanted] = result.family;
  }
  fontCache[key] = result;
  return result;
}
// ---------- Paints, strokes, effects ----------
function clamp01(v) { return Math.max(0, Math.min(1, Number(v) || 0)); }
function rgb(c) { return { r: clamp01(c.r), g: clamp01(c.g), b: clamp01(c.b) }; }
function rgba(c) { return { r: clamp01(c.r), g: clamp01(c.g), b: clamp01(c.b), a: clamp01(c.a == null ? 1 : c.a) }; }
function solid(c) { return { type: 'SOLID', color: rgb(c), opacity: clamp01(c.a == null ? 1 : c.a) }; }

var PLACEHOLDER = { type: 'SOLID', color: { r: 0.9, g: 0.9, b: 0.92 }, opacity: 1 };

function paints(list, ctx) {
  var out = [];
  (list || []).forEach(function (f) {
    if (f.type === 'SOLID') out.push(solid(f.color));
    else if (f.type === 'IMAGE') {
      var hash = ctx.hashes[f.imageId];
      if (!hash) { out.push(PLACEHOLDER); ctx.missingImages++; return; }
      if (f.scaleMode === 'STRETCH') {
        out.push({ type: 'IMAGE', imageHash: hash, scaleMode: 'CROP', imageTransform: [[1, 0, 0], [0, 1, 0]] });
      } else {
        out.push({ type: 'IMAGE', imageHash: hash, scaleMode: f.scaleMode || 'FILL' });
      }
    } else if (/^GRADIENT_/.test(f.type)) {
      out.push({
        type: f.type,
        gradientTransform: f.transform,
        gradientStops: f.stops.map(function (s) { return { position: clamp01(s.position), color: rgba(s.color) }; })
      });
    }
  });
  return out;
}

function applyStroke(node, n) {
  if (!n.stroke) return;
  var w = n.stroke.weights;
  node.strokes = [solid(n.stroke.color)];
  node.strokeAlign = 'INSIDE';
  var max = Math.max(w[0], w[1], w[2], w[3]);
  if (w[0] === w[1] && w[1] === w[2] && w[2] === w[3]) node.strokeWeight = w[0];
  else {
    node.strokeWeight = max;
    node.strokeTopWeight = w[0]; node.strokeRightWeight = w[1];
    node.strokeBottomWeight = w[2]; node.strokeLeftWeight = w[3];
  }
  if (n.stroke.style === 'dashed') node.dashPattern = [Math.max(2, max * 3), Math.max(2, max * 3)];
  else if (n.stroke.style === 'dotted') node.dashPattern = [Math.max(1, max), Math.max(1, max)];
}

function applyRadius(node, r) {
  if (!r) return;
  if (r[0] === r[1] && r[1] === r[2] && r[2] === r[3]) node.cornerRadius = r[0];
  else {
    node.topLeftRadius = r[0]; node.topRightRadius = r[1];
    node.bottomRightRadius = r[2]; node.bottomLeftRadius = r[3];
  }
}

function buildEffects(list, withBlurType) {
  return list.map(function (e) {
    if (e.type === 'LAYER_BLUR' || e.type === 'BACKGROUND_BLUR') {
      var b = { type: e.type, radius: e.blur, visible: true };
      if (withBlurType) b.blurType = 'NORMAL';
      return b;
    }
    return {
      type: e.type, color: rgba(e.color), offset: { x: e.x, y: e.y }, radius: e.blur,
      spread: e.spread || 0, visible: true, blendMode: 'NORMAL'
    };
  });
}

function applyEffects(node, list) {
  if (!list || !list.length) return;
  try { node.effects = buildEffects(list, true); }
  catch (e) {
    try { node.effects = buildEffects(list, false); } catch (e2) { /* unsupported effect: skip */ }
  }
}
// ---------- Text and SVG layers ----------
function textPaints(style, ctx) {
  if (style.fills && style.fills.length) return paints(style.fills, ctx);
  return [solid(style.color)];
}

// A little slack on fixed-width text so small font-metric differences don't wrap a single line.
function textSlack(n) { return n.autoWidth ? 0 : (n.singleLine ? 2 : 0.5); }
function textShiftX(n) {
  var s = textSlack(n);
  return n.align === 'CENTER' ? -s / 2 : n.align === 'RIGHT' ? -s : 0;
}

// Where a text layer's left edge goes, relative to the browser box, once Figma has measured it.
function textOffsetX(n, t) {
  if (t.textAutoResize !== 'WIDTH_AND_HEIGHT') return textShiftX(n);
  var anchor = n.anchor || n.align || 'LEFT';
  if (anchor === 'CENTER') return (n.w - t.width) / 2;
  if (anchor === 'RIGHT') return n.w - t.width;
  return 0;
}

function makeText(n, parent, ox, oy, ctx) {
  var segs = n.segments.filter(function (s) { return s.text.length > 0; });
  if (!segs.length) return null;
  var t = figma.createText();
  parent.appendChild(t);
  t.fontName = segs[0]._font;
  t.characters = segs.map(function (s) { return s.text; }).join('');
  var i = 0;
  segs.forEach(function (s) {
    var e = i + s.text.length;
    var st = s.style;
    t.setRangeFontName(i, e, s._font);
    t.setRangeFontSize(i, e, Math.max(1, st.size));
    t.setRangeFills(i, e, textPaints(st, ctx));
    if (st.ls) t.setRangeLetterSpacing(i, e, { unit: 'PIXELS', value: st.ls });
    t.setRangeLineHeight(i, e, st.lh > 0 ? { unit: 'PIXELS', value: st.lh } : { unit: 'AUTO' });
    if (st.deco && st.deco !== 'NONE') t.setRangeTextDecoration(i, e, st.deco);
    i = e;
  });
  t.name = n.name || 'Text';
  t.textAlignHorizontal = n.align || 'LEFT';
  // Single-line text must never wrap in Figma, even when Figma's font is a little wider than the browser's.
  t.textAutoResize = 'WIDTH_AND_HEIGHT';
  var natural = t.width;
  var auto = n.autoWidth || (n.singleLine && natural > n.w + 1);
  if (!auto) {
    t.resize(Math.max(1, n.w + textSlack(n)), Math.max(1, t.height));
    t.textAutoResize = 'HEIGHT';
  }
  t.x = n.x - ox + textOffsetX(n, t);
  t.y = n.y - oy;
  if (n.opacity != null && n.opacity < 1) t.opacity = n.opacity;
  applyEffects(t, n.effects);
  return t;
}

function makeSvg(n, parent, ox, oy) {
  var node;
  try {
    node = figma.createNodeFromSvg(n.svg);
  } catch (e) {
    node = figma.createRectangle();
    node.fills = [PLACEHOLDER];
  }
  parent.appendChild(node);
  node.name = n.name || 'Icon';
  if ('clipsContent' in node) node.clipsContent = !!n.clip;
  // The svg already carries its on-screen size. If Figma still imported it at another size,
  // scale the drawing (not just the frame, which would crop it) to fit the browser box.
  var W = Math.max(0.01, n.w), H = Math.max(0.01, n.h);
  if (node.width > 0 && node.height > 0 && (Math.abs(node.width - W) > 0.5 || Math.abs(node.height - H) > 0.5)) {
    var s = Math.min(W / node.width, H / node.height);
    try { node.rescale(s); } catch (e) { /* fall through to per-child scaling */ }
    if (Math.abs(node.width - W) > 0.5 && node.children) {
      try {
        var k = W / node.width;
        node.children.forEach(function (c) { var cx = c.x, cy = c.y; c.rescale(k); c.x = cx * k; c.y = cy * k; });
        node.resize(W, Math.max(0.01, node.height * k));
      } catch (e) { /* keep imported size */ }
    }
  }
  node.x = n.x - ox;
  node.y = n.y - oy;
  if (n.rot) applyRotation(node, n, ox, oy);
  if (n.opacity != null && n.opacity < 1) node.opacity = n.opacity;
  return node;
}

// Places a node the way CSS transform: rotate() does, turning it around its transform-origin.
function applyRotation(node, n, ox, oy) {
  var r = n.rot;
  var x = n.x - ox, y = n.y - oy;
  var tx = x + r.ox + r.e - (r.a * r.ox + r.c * r.oy);
  var ty = y + r.oy + r.f - (r.b * r.ox + r.d * r.oy);
  try { node.relativeTransform = [[r.a, r.c, tx], [r.b, r.d, ty]]; } catch (e) { node.x = x; node.y = y; }
}

function addBorderSides(f, n, isAuto) {
  var names = ['Border top', 'Border right', 'Border bottom', 'Border left'];
  n.borderSides.forEach(function (b) {
    var r = figma.createRectangle();
    f.appendChild(r);
    if (isAuto) r.layoutPositioning = 'ABSOLUTE';
    r.name = names[b.side];
    r.fills = [solid(b.color)];
    var W = n.w, H = n.h, w = b.w;
    var g = [[0, 0, W, w], [W - w, 0, w, H], [0, H - w, W, w], [0, 0, w, H]][b.side];
    r.resize(Math.max(0.01, g[2]), Math.max(0.01, g[3]));
    r.x = g[0]; r.y = g[1];
  });
}
// ---------- Frames, groups and auto layout ----------
function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }

async function progress(ctx) {
  ctx.count++;
  if (ctx.count % 120 === 0) {
    figma.ui.postMessage({ type: 'progress', value: Math.min(1, ctx.count / ctx.total), text: 'Building layers… ' + ctx.count + ' of ' + ctx.total });
    await tick();
  }
}

function setupLayout(f, L, n) {
  f.layoutMode = L.mode;
  if (L.wrap) { f.layoutWrap = 'WRAP'; f.counterAxisSpacing = L.counterSpacing; }
  f.primaryAxisSizingMode = 'FIXED';
  f.counterAxisSizingMode = 'FIXED';
  f.itemSpacing = L.spacing;
  f.paddingTop = L.pad[0]; f.paddingRight = L.pad[1]; f.paddingBottom = L.pad[2]; f.paddingLeft = L.pad[3];
  f.primaryAxisAlignItems = L.pa;
  f.counterAxisAlignItems = L.ca;
  f.resize(Math.max(0.01, n.w), Math.max(0.01, n.h));
}

// Switch an axis to "hug contents" only when that reproduces the original size.
function tryHug(f, n, L) {
  if (n.isRoot || L.wrap) return;
  var horiz = L.mode === 'HORIZONTAL';
  if (L.growIndex < 0 && L.pa !== 'SPACE_BETWEEN') {
    f.primaryAxisSizingMode = 'AUTO';
    var got = horiz ? f.width : f.height, want = horiz ? n.w : n.h;
    if (Math.abs(got - want) > 0.5) { f.primaryAxisSizingMode = 'FIXED'; f.resize(Math.max(0.01, n.w), Math.max(0.01, n.h)); }
  }
  if (L.childAlign.indexOf('STRETCH') < 0) {
    f.counterAxisSizingMode = 'AUTO';
    var got2 = horiz ? f.height : f.width, want2 = horiz ? n.h : n.w;
    if (Math.abs(got2 - want2) > 0.5) { f.counterAxisSizingMode = 'FIXED'; f.resize(Math.max(0.01, f.width), Math.max(0.01, f.height)); f.resize(Math.max(0.01, n.w), Math.max(0.01, n.h)); }
  }
}

async function buildNode(n, parent, ox, oy, ctx) {
  await progress(ctx);
  if (n.kind === 'text') return makeText(n, parent, ox, oy, ctx);
  if (n.kind === 'svg') return makeSvg(n, parent, ox, oy);

  if (ctx.mode === 'group' && !n.visual && !n.isRoot) {
    var kids = [];
    for (var i = 0; i < n.children.length; i++) {
      var k = await buildNode(n.children[i], parent, ox, oy, ctx);
      if (k) kids.push(k);
    }
    if (!kids.length) return null;
    if (kids.length === 1) return kids[0];
    var g = figma.group(kids, parent);
    g.name = n.name;
    if (n.opacity < 1) g.opacity = n.opacity;
    return g;
  }

  var f = figma.createFrame();
  parent.appendChild(f);
  f.name = n.name || 'Frame';
  f.x = n.x - ox;
  f.y = n.y - oy;
  f.resize(Math.max(0.01, n.w), Math.max(0.01, n.h));
  if (n.rot) applyRotation(f, n, ox, oy);
  f.fills = paints(n.fills, ctx);
  f.clipsContent = !!n.clip;
  applyStroke(f, n);
  applyRadius(f, n.radius);
  applyEffects(f, n.effects);
  if (n.opacity != null && n.opacity < 1) f.opacity = n.opacity;

  var L = ctx.mode === 'auto' ? n.layout : null;
  if (L) setupLayout(f, L, n);
  var flowIndex = 0;
  for (var j = 0; j < n.children.length; j++) {
    var c = n.children[j];
    var node = await buildNode(c, f, n.x, n.y, ctx);
    if (!node) { if (!c.absolute) flowIndex++; continue; }
    if (f.layoutMode !== 'NONE') {
      if (c.absolute || !L) {
        node.layoutPositioning = 'ABSOLUTE';
        if (c.rot) applyRotation(node, c, n.x, n.y);
        else { node.x = c.x - n.x + (c.kind === 'text' ? textOffsetX(c, node) : 0); node.y = c.y - n.y; }
      } else {
        if (L.childAlign[flowIndex] === 'STRETCH') node.layoutAlign = 'STRETCH';
        if (flowIndex === L.growIndex) node.layoutGrow = 1;
        flowIndex++;
      }
    }
  }
  if (n.borderSides) addBorderSides(f, n, f.layoutMode !== 'NONE');
  if (L) tryHug(f, n, L);
  return f;
}
// ---------- Entry point ----------
function walkTexts(n, fn) {
  if (n.kind === 'text') fn(n);
  (n.children || []).forEach(function (c) { walkTexts(c, fn); });
}

function countTree(n) {
  var c = 1;
  (n.children || []).forEach(function (k) { c += countTree(k); });
  return c;
}

async function loadFonts(tree) {
  await buildFontIndex();
  var needed = {};
  walkTexts(tree, function (t) {
    t.segments.forEach(function (s) {
      s._font = resolveFont(s.style.family, s.style.weight, s.style.italic);
      needed[s._font.family + '|' + s._font.style] = s._font;
    });
  });
  needed['Inter|Regular'] = { family: 'Inter', style: 'Regular' };
  var failed = {};
  await Promise.all(Object.keys(needed).map(function (k) {
    return figma.loadFontAsync(needed[k]).catch(function () { failed[k] = true; });
  }));
  if (Object.keys(failed).length) {
    walkTexts(tree, function (t) {
      t.segments.forEach(function (s) {
        if (failed[s._font.family + '|' + s._font.style]) s._font = { family: 'Inter', style: 'Regular' };
      });
    });
  }
}

function placeOnCanvas(root) {
  var others = figma.currentPage.children.filter(function (c) { return c !== root; });
  if (others.length) {
    var maxX = -Infinity, minY = Infinity;
    others.forEach(function (c) { maxX = Math.max(maxX, c.x + c.width); minY = Math.min(minY, c.y); });
    root.x = Math.round(maxX + 200);
    root.y = Math.round(minY);
  } else {
    root.x = Math.round(figma.viewport.center.x - root.width / 2);
    root.y = Math.round(figma.viewport.center.y - Math.min(root.height, 800) / 2);
  }
}

async function convert(msg) {
  var tree = msg.tree;
  var ctx = { mode: msg.mode === 'auto' ? 'auto' : 'group', hashes: {}, count: 0, total: countTree(tree), missingImages: 0 };
  figma.ui.postMessage({ type: 'progress', value: 0, text: 'Loading fonts…' });
  await loadFonts(tree);
  figma.ui.postMessage({ type: 'progress', value: 0.05, text: 'Adding images…' });
  var ids = Object.keys(msg.images || {});
  for (var i = 0; i < ids.length; i++) {
    var im = msg.images[ids[i]];
    if (im && im.bytes) {
      try { ctx.hashes[ids[i]] = figma.createImage(im.bytes).hash; } catch (e) { /* unsupported image */ }
    } else if (im && im.url && /^https?:/i.test(im.url) && typeof figma.createImageAsync === 'function') {
      // The plugin window couldn't read it (CORS); let Figma fetch it directly.
      try { ctx.hashes[ids[i]] = (await figma.createImageAsync(im.url)).hash; } catch (e) { /* stays a placeholder */ }
    }
  }
  var root = await buildNode(tree, figma.currentPage, 0, 0, ctx);
  placeOnCanvas(root);
  figma.currentPage.selection = [root];
  figma.viewport.scrollAndZoomIntoView([root]);

  var notes = [];
  var subs = Object.keys(fontSubs);
  if (subs.length) {
    notes.push('Missing fonts replaced: ' + subs.slice(0, 3).map(function (k) { return k + ' → ' + fontSubs[k]; }).join(', ') + (subs.length > 3 ? '…' : '') + '.');
  }
  if (ctx.missingImages) notes.push(ctx.missingImages + ' image(s) could not be loaded and are shown as grey boxes.');
  figma.ui.postMessage({ type: 'done', count: ctx.count, fontNote: notes.join(' ') });
  figma.notify('Page converted: ' + ctx.count + ' layers');
}

figma.ui.onmessage = function (msg) {
  if (!msg || msg.type !== 'convert') return;
  convert(msg).catch(function (e) {
    console.error(e);
    figma.ui.postMessage({ type: 'error', text: 'Could not build the layers: ' + (e && e.message ? e.message : String(e)) });
  });
};
