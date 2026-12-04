import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const cdp = require('../cdp.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('light-theme overlays avoid specificity inversion and dark fallback leaks across palettes', () => {
  const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  const lightBlockIdx = css.indexOf('html[data-ag-cs-style][data-ag-cs-theme="light"]');
  assert.ok(lightBlockIdx > 0, 'style.css must contain light-theme override block');

  const baseSection = css.slice(0, lightBlockIdx);
  const lightSection = css.slice(lightBlockIdx);

  // 1. Inner conversation-navigator-group-card is a 0-padding layout child inside .agy-overlay.surface-glass;
  //    it must NOT receive the dark menu surface rule (which creates a black-on-black box in light mode and double border in dark mode).
  const darkMenuSurfaceLine = baseSection
    .split(/\r?\n/)
    .find((l) => l.includes('var(--ag-cs-menu-bg,rgba(14,16,22,.94))'));
  assert.ok(darkMenuSurfaceLine, 'dark menu surface rule should remain intact for dark themes');
  assert.equal(
    darkMenuSurfaceLine.includes('[data-testid="conversation-navigator-group-card"]'),
    false,
    'inner [data-testid="conversation-navigator-group-card"] must not inherit dark menu surface background'
  );

  // 2. Light override must match the full negated .agy-overlay selector so its specificity (0,6,1) beats
  //    the dark rule (0,5,1) for select dropdowns, model selector, context menus, and popovers in Alabaster & Obsidian light modes.
  const lightMenuOverrideLine = lightSection
    .split(/\r?\n/)
    .find((l) => l.includes('var(--ag-cs-menu-bg-l,rgba(252,253,255,.95))'));
  assert.ok(lightMenuOverrideLine, 'light-theme overlay override rule must exist');
  assert.ok(
    lightMenuOverrideLine.includes('.agy-overlay[data-hover-card-popup],.agy-overlay:not([data-hover-card-popup]):not([data-testid="model-selector-panel"])'),
    'light override must scope hover-card overlay and preserve negated .agy-overlay selector so model-selector-panel stays exempt'
  );
  assert.equal(
    lightMenuOverrideLine.includes(':is(.agy-overlay,'),
    false,
    'light override must NOT include bare .agy-overlay that swallows model-selector-panel exemption'
  );

  // 2b. palette="host" light block must define light fallbacks for --ag-cs-panel-bg (#FFFFFF) and --ag-cs-popover-bg (#FCFDFF)
  const hostLightVarsLine = baseSection
    .split(/\r?\n/)
    .find((l) => l.includes('&[data-ag-cs-palette="host"]{color-scheme:dark;'));
  assert.ok(hostLightVarsLine, 'palette="host" light variable override line must exist');
  assert.ok(
    hostLightVarsLine.includes('--ag-cs-panel-bg:color-mix(in srgb,var(--vscode-editorWidget-background,var(--card,#FFFFFF)) 96%,transparent);'),
    'palette="host" light block must declare light --ag-cs-panel-bg fallback (#FFFFFF)'
  );
  assert.ok(
    hostLightVarsLine.includes('--ag-cs-popover-bg:color-mix(in srgb,var(--vscode-editorWidget-background,var(--card,#FCFDFF)) 94%,transparent);'),
    'palette="host" light block must declare light --ag-cs-popover-bg fallback (#FCFDFF)'
  );

  // 2c. #193 [P0-1]: nav outline popover ::before bridge must only span 24..32px (left:-6px; width:8px) without occluding 4..24px trigger
  const outlineBridgeLine = baseSection
    .split(/\r?\n/)
    .find((l) => l.includes('.ag-cs-nav-outline-popover::before{'));
  assert.ok(outlineBridgeLine, 'style.css must define .ag-cs-nav-outline-popover::before bridge');
  assert.ok(
    outlineBridgeLine.includes('left:-6px;top:0;bottom:0;width:8px'),
    'outline popover ::before bridge must be left:-6px;width:8px to avoid occluding trigger click zone'
  );

  // 3. .agy-toast & .toast-root must be included in the light override so they beat dark rule (0,3,1) in non-host light modes.
  assert.ok(lightMenuOverrideLine.includes('.agy-toast'), 'light override must cover .agy-toast');
  assert.ok(lightMenuOverrideLine.includes('.toast-root'), 'light override must cover .toast-root');

  // 4. Host palette light mode must override dark-fallback permissions-menu and side-question-panel even without body.theme-light.
  const hostLightLine = lightSection
    .split(/\r?\n/)
    .find((l) => l.includes('&[data-ag-cs-palette="host"]') && l.includes('[data-testid="permissions-menu"]'));
  assert.ok(hostLightLine, 'host palette light override must cover permissions-menu');
  assert.ok(hostLightLine.includes('[data-testid="side-question-panel"]'), 'host palette light override must cover side-question-panel');
  assert.ok(hostLightLine.includes('var(--ag-cs-popover-bg'), 'host palette light override must use theme-aware --ag-cs-popover-bg');

  // 5. Nested floating submenus (.agy-overlay[role="menu"] inside a parent .agy-overlay, e.g. Orchestrator submenu)
  //    must NOT be stripped transparent by the inner bare-[role="menu"] reset rule (fixes transparent submenu in host palette).
  const nestedMenuResetLine = baseSection
    .split(/\r?\n/)
    .find((l) => l.includes('& .agy-overlay [role="menu"]') && l.includes('background:transparent'));
  assert.ok(nestedMenuResetLine, 'inner [role="menu"] reset rule should remain intact');
  assert.ok(
    nestedMenuResetLine.includes(':not(.agy-overlay)'),
    'inner [role="menu"] reset rule must exclude :not(.agy-overlay) so nested floating submenus keep their surface'
  );

  // 6. CSS hygiene & Channel 1 budget check
  assert.equal(/:has\(/.test(css), false, 'style.css must have 0 :has() selectors');
  assert.equal(/[^\x00-\x7F]/.test(css), false, 'style.css must remain pure ASCII');
  const expr = cdp.buildInjectExpression({});
  assert.ok(Buffer.byteLength(expr, 'utf8') < 685000, `Channel 1 payload must stay < 685,000 B (got ${Buffer.byteLength(expr, 'utf8')})`);
});

test('Antigravity v2.38.0: inline menu switches, menuitemcheckbox hover/contrast, and duplicate model-selector-icon suppression', () => {
  const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  const lightBlockIdx = css.indexOf('html[data-ag-cs-style][data-ag-cs-theme="light"]');
  const baseSection = css.slice(0, lightBlockIdx);
  const lightSection = css.slice(lightBlockIdx);

  // 1) Overlay .rounded-full pill rule must exclude menuitemcheckbox switches/thumbs/info-badges via zero-specificity :where()
  const pillSel = ':is(.agy-overlay-item,[data-testid="model-selector-panel"] [role="menuitem"]):where(:not([role="menuitemcheckbox"])) .rounded-full:where(:not([aria-hidden="true"],[role="switch"],.bg-white,.bg-primary,.h-4,.h-3,.h-2,.h-1\\.5))';
  assert.ok(baseSection.includes(pillSel), 'dark overlay .rounded-full pill rule must exclude switches, thumbs, info badges, and status dots with :where()');
  assert.ok(lightSection.includes(pillSel), 'light overlay .rounded-full pill rule must mirror exclusions with :where()');
  assert.ok(baseSection.includes('button:not(.ces-knob):not([data-testid^="permissions-"]):not([role="switch"])'), 'generic overlay button sizing must exclude [role="switch"]');

  // 2) menuitemcheckbox must stay readable when unchecked and preserve hover/highlight background
  const chkLine = baseSection.split(/\r?\n/).find((l) => l.includes('& .agy-overlay [role="menuitemcheckbox"]')) || '';
  assert.ok(chkLine.includes('color:var(--secondary-foreground) !important'), 'unchecked menuitemcheckbox must use readable secondary-foreground');
  assert.ok(chkLine.includes('&:not(:hover):not([data-highlighted]){background-color:transparent !important;box-shadow:none !important;}'), 'menuitemcheckbox must preserve hover/highlighted background');

  // 3) Duplicate Antigravity v2.38.0 model-selector-icon & spacer must be hidden when Prism renders its glyph, and cleaned on teardown
  assert.ok(
    baseSection.includes('& [data-testid="section-header"] [data-testid="section-hover-reveal"]{opacity:1 !important;}'),
    'sidebar section-hover-reveal (Add Project button) must remain always visible without hover gap'
  );
  assert.ok(
    baseSection.includes('&[data-ag-cs-composer="on"] [data-testid="model-selector-trigger"] :is([data-testid="model-selector-icon"],span[data-icon=""]:not(.ag-cs-model-glyph)),& [data-ag-cs-has-glyph] :is([data-testid="model-selector-icon"],span[data-icon=""]:not(.ag-cs-model-glyph)){display:none !important;}'),
    'style.css must suppress duplicate v2.38.0 model-selector-icon and empty data-icon spacer'
  );
  assert.ok(cdp.REMOVE_EXPRESSION.includes('data-ag-cs-has-glyph'), 'REMOVE_EXPRESSION must clean data-ag-cs-has-glyph');
  const uiSrc = fs.readFileSync(path.join(ROOT, 'ui-runtime.js'), 'utf8');
  assert.ok(uiSrc.includes('|has-glyph'), 'ui-runtime destroy() must clean data-ag-cs-has-glyph');

  const mgc = require('../model-glyph-crystal.js');
  const makeEl = (tag, attrs = {}, cls = '') => {
    const a = new Map(Object.entries(attrs));
    const el = {
      nodeType: 1, tagName: tag.toUpperCase(), className: cls, childNodes: [], children: [], parentElement: null, isConnected: true,
      style: { setProperty() {}, removeProperty() {} },
      classList: { contains: (c) => el.className.split(/\s+/).includes(c), add: (c) => { if (!el.classList.contains(c)) el.className = (el.className + ' ' + c).trim(); }, remove: () => {} },
      getAttribute: (k) => (a.has(k) ? a.get(k) : null),
      setAttribute: (k, v) => a.set(k, String(v)),
      removeAttribute: (k) => a.delete(k),
      hasAttribute: (k) => a.has(k),
      insertBefore(n, ref) { n.parentElement = el; const i = ref ? el.childNodes.indexOf(ref) : -1; if (i >= 0) { el.childNodes.splice(i, 0, n); el.children.splice(i, 0, n); } else { el.childNodes.push(n); el.children.push(n); } return n; },
      appendChild(n) { return el.insertBefore(n, null); },
      remove() { if (el.parentElement) { el.parentElement.childNodes = el.parentElement.childNodes.filter((x) => x !== el); el.parentElement.children = el.parentElement.children.filter((x) => x !== el); el.parentElement = null; } },
      closest: () => null,
      querySelector: (s) => el.querySelectorAll(s)[0] || null,
      querySelectorAll(s) {
        const out = [];
        const walk = (n) => {
          for (const ch of n.children || []) {
            if ((s.includes('.ag-cs-model-glyph') && ch.classList.contains('ag-cs-model-glyph')) ||
                (s.includes('.ag-cs-panel-row-glyph') && ch.classList.contains('ag-cs-panel-row-glyph')) ||
                (s.includes('[data-ag-cs-has-glyph="row"]') && ch.getAttribute('data-ag-cs-has-glyph') === 'row') ||
                (s.includes('[role="menuitem"]') && ch.getAttribute('role') === 'menuitem')) out.push(ch);
            walk(ch);
          }
        };
        walk(el);
        return out;
      },
      get firstChild() { return el.childNodes[0] || null; },
    };
    return el;
  };
  let restyleOn = true;
  const origDoc = globalThis.document;
  const docEl = makeEl('html');
  globalThis.document = { documentElement: docEl, createElement: (t) => makeEl(t), querySelectorAll: (s) => docEl.querySelectorAll(s) };
  try {
    const ctl = mgc.createModelGlyphCrystalController({
      isDestroyed: () => false, isComposerRestyleEnabled: () => restyleOn, isZh: () => false, isDarkTheme: () => true,
      motionReduced: () => true, getMinFrameGapMs: () => 16, canMountRealCanvas: () => false, getLastPointerPos: () => ({ x: 0, y: 0 }),
      setAttrIfChanged: (el, k, v) => { if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v); }, getCfg: () => ({}),
    });
    const btn = makeEl('button', { 'data-testid': 'model-selector-trigger', 'data-model-label': 'Gemini 4 Neon (High)' });
    const panel = makeEl('div', { 'data-testid': 'model-selector-panel' });
    const row = makeEl('div', { role: 'menuitem', 'data-testid': 'model-selector-effort-group-row', 'data-model-label': 'Gemini 4 Neon (High)' });
    panel.appendChild(row);
    docEl.appendChild(btn);
    docEl.appendChild(panel);

    ctl.syncModelGlyphOnButton(btn);
    assert.equal(btn.getAttribute('data-ag-cs-has-glyph'), 'btn');
    ctl.syncPanelRowGlyphs(panel);
    assert.equal(row.getAttribute('data-ag-cs-has-glyph'), 'row');

    ctl.clearPanelRowGlyphs(globalThis.document);
    assert.equal(row.getAttribute('data-ag-cs-has-glyph'), null, 'clearPanelRowGlyphs must clear row attr');
    assert.equal(btn.getAttribute('data-ag-cs-has-glyph'), 'btn', 'clearPanelRowGlyphs must preserve trigger btn attr');

    restyleOn = false;
    ctl.syncModelGlyphOnButton(btn);
    assert.equal(btn.getAttribute('data-ag-cs-has-glyph'), null, 'disabling composer restyle must clear trigger btn attr');
  } finally {
    globalThis.document = origDoc;
  }
});
