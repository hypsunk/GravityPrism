import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');

globalThis.__agCodexEffortSliderDisableAutoBoot = true;
const upstreamLib = require(path.join(ROOT, 'vendor', 'effort-slider', 'upstream-client.js'));

function createFxDomEnv({ reducedMotion = true, motionAttr = 'ultra', targetFps = '180', style = 'supernova' } = {}) {
  let fakeNow = 1000;
  let rafSeq = 0;
  const rafs = new Map();
  const winListeners = new Map();
  const docListeners = new Map();
  const resizeObservers = [];
  const paintCalls = [];

  function makeMockCtx() {
    const calls = [];
    const ctx = {
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      fillStyle: '',
      strokeStyle: '',
      shadowColor: '',
      shadowBlur: 0,
      lineWidth: 1,
      lineCap: 'butt',
      _calls: calls,
      clearRect(x, y, w, h) {
        calls.push({ op: 'clearRect', w, h, now: fakeNow });
        paintCalls.push({ w, h, now: fakeNow });
      },
      save() {},
      restore() {},
      translate() {},
      rotate() {},
      setTransform() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      arc() {},
      ellipse() {},
      rect() {},
      roundRect() {},
      fill() {},
      stroke() {},
      fillRect() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    };
    return ctx;
  }

  function makeEl(tag) {
    const attrs = new Map();
    const classes = new Set();
    const styleProps = new Map();
    const listeners = new Map();
    const children = [];
    const _rect = { left: 0, top: 0, width: 252, height: 34, right: 252, bottom: 34 };
    let _ctx = null;
    const el = {
      nodeType: 1,
      tagName: String(tag).toUpperCase(),
      parentElement: null,
      parentNode: null,
      children,
      childNodes: children,
      width: 252,
      height: 34,
      clientWidth: 252,
      clientHeight: 34,
      textContent: '',
      style: {
        display: '',
        width: '',
        height: '',
        left: '',
        top: '',
        transform: '',
        opacity: '',
        color: '',
        setProperty(k, v) { styleProps.set(k, String(v)); this[k] = String(v); },
        getPropertyValue(k) { return styleProps.get(k) || ''; },
        removeProperty(k) { styleProps.delete(k); delete this[k]; },
      },
      classList: {
        add(...cs) { cs.forEach((c) => c && classes.add(c)); attrs.set('class', [...classes].join(' ')); },
        remove(...cs) { cs.forEach((c) => classes.delete(c)); attrs.set('class', [...classes].join(' ')); },
        contains: (c) => classes.has(c),
      },
      get id() { return attrs.get('id') || ''; },
      set id(v) { attrs.set('id', String(v)); },
      get className() { return [...classes].join(' '); },
      set className(v) {
        classes.clear();
        String(v || '').split(/\s+/).filter(Boolean).forEach((c) => classes.add(c));
        attrs.set('class', [...classes].join(' '));
      },
      get innerHTML() { return ''; },
      set innerHTML(v) { if (!v) children.length = 0; },
      setAttribute(k, v) { attrs.set(k, String(v)); if (k === 'class') el.className = String(v); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(ch) {
        if (ch.parentElement) ch.parentElement.removeChild(ch);
        ch.parentElement = ch.parentNode = el;
        children.push(ch);
        return ch;
      },
      removeChild(ch) {
        const i = children.indexOf(ch);
        if (i >= 0) children.splice(i, 1);
        ch.parentElement = ch.parentNode = null;
        return ch;
      },
      getBoundingClientRect: () => ({ ..._rect }),
      getContext: (kind) => {
        if (el.tagName !== 'CANVAS' || kind !== '2d') return null;
        if (!_ctx) _ctx = makeMockCtx();
        return _ctx;
      },
      querySelector(sel) {
        const walk = (n) => {
          for (const c of n.children) {
            if (sel.startsWith('#') && c.id === sel.slice(1)) return c;
            if (sel.startsWith('.') && c.classList.contains(sel.slice(1))) return c;
            const hit = walk(c);
            if (hit) return hit;
          }
          return null;
        };
        return walk(el);
      },
      querySelectorAll() { return []; },
      closest() { return null; },
      addEventListener(t, fn) { if (!listeners.has(t)) listeners.set(t, []); listeners.get(t).push(fn); },
      removeEventListener(t, fn) { const a = listeners.get(t); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
      dispatchEvent(ev) {
        for (const fn of [...(listeners.get(ev.type) || [])]) fn(ev);
        return true;
      },
    };
    return el;
  }

  const html = makeEl('html');
  html.setAttribute('data-ag-cs-theme', 'dark');
  html.setAttribute('data-ag-cs-effort-style', style);
  html.setAttribute('data-ag-cs-accent', 'cobalt');
  if (motionAttr !== null && motionAttr !== undefined) html.setAttribute('data-ag-cs-motion', motionAttr);
  if (targetFps !== null && targetFps !== undefined) html.setAttribute('data-ag-cs-target-fps', targetFps);

  const head = makeEl('head');
  const body = makeEl('body');
  html.appendChild(head);
  html.appendChild(body);

  class FakeResizeObserver {
    constructor(cb) {
      this.cb = cb;
      this.targets = [];
      this.disconnected = false;
      resizeObservers.push(this);
    }
    observe(target) { this.targets.push(target); }
    disconnect() { this.disconnected = true; }
    trigger(width, height) {
      if (!this.disconnected) this.cb([{ contentRect: { width, height } }]);
    }
  }

  const doc = {
    hidden: false,
    documentElement: html,
    head,
    body,
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => html.querySelector(`#${id}`),
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: () => [],
    addEventListener(t, fn) { if (!docListeners.has(t)) docListeners.set(t, []); docListeners.get(t).push(fn); },
    removeEventListener(t, fn) { const a = docListeners.get(t); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
  };

  const win = {
    document: doc,
    devicePixelRatio: 1,
    performance: { now: () => fakeNow },
    ResizeObserver: FakeResizeObserver,
    matchMedia: (q) => ({ matches: q.includes('prefers-reduced-motion') ? reducedMotion : false }),
    getComputedStyle: () => ({ backgroundColor: 'rgb(14, 14, 18)' }),
    requestAnimationFrame(cb) {
      const id = ++rafSeq;
      rafs.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id) { rafs.delete(id); },
    addEventListener(t, fn) { if (!winListeners.has(t)) winListeners.set(t, []); winListeners.get(t).push(fn); },
    removeEventListener(t, fn) { const a = winListeners.get(t); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
    dispatchEvent(ev) {
      for (const fn of [...(winListeners.get(ev.type) || [])]) fn(ev);
      return true;
    },
  };

  function flushRafs(dtMs = 16.67, tsOverride) {
    fakeNow += dtMs;
    const ts = tsOverride !== undefined ? tsOverride : fakeNow;
    const batch = [...rafs.entries()];
    rafs.clear();
    for (const [, cb] of batch) cb(ts);
    return batch.length;
  }

  function mountSlider(sliderStyle = style) {
    const container = makeEl('div');
    body.appendChild(container);
    let cur = 'xhigh';
    const mount = upstreamLib.mountCodexEffortSlider({
      container,
      document: doc,
      window: win,
      sliderStyle,
      seat: {
        isClaude: false,
        theme: 'codex',
        locked: false,
        effortLevels: [
          { effort: 'low', label: 'Low' },
          { effort: 'medium', label: 'Medium' },
          { effort: 'high', label: 'High' },
          { effort: 'xhigh', label: 'Extra' },
        ],
        get currentEffort() { return cur; },
        selectEffort(item) { cur = typeof item === 'string' ? item : item.effort; },
      },
    });
    return { container, mount, canvas: container.querySelector('.ces-fx-canvas') };
  }

  return { html, doc, win, rafs, paintCalls, resizeObservers, flushRafs, mountSlider };
}

test('1. OS prefers-reduced-motion:reduce + explicit Prism motionLevel (ultra/standard/subtle) keeps FX canvas & spring physics animating', () => {
  for (const level of ['ultra', 'standard', 'subtle']) {
    const env = createFxDomEnv({ reducedMotion: true, motionAttr: level, targetFps: '180', style: 'supernova' });
    assert.equal(upstreamLib.isPrismMotionOff(env.doc, env.win), false, `motion="${level}" must override OS reduced-motion`);
    assert.equal(upstreamLib.isFxMotionOff(env.doc, env.win), false, `isFxMotionOff must be false for motion="${level}"`);
    assert.equal(upstreamLib.motionMode(env.win, null, env.doc), 'fast', `spring physics must stay active for motion="${level}"`);

    const { mount } = env.mountSlider('supernova');
    assert.equal(env.paintCalls.length, 1, 'initial mount should paint 1 frame');
    assert.equal(env.rafs.size, 1, `FX rAF must be scheduled for motion="${level}" under OS reduced-motion`);

    // 5 consecutive 60Hz ticks (including 15.8ms vsync jitter) must each advance a frame without 33ms/20fps judder
    for (const dt of [16.67, 15.8, 16.67, 16.2, 16.67]) {
      env.flushRafs(dt);
    }
    assert.equal(env.paintCalls.length, 6, `all 5 rAF ticks must paint smoothly for motion="${level}"`);
    assert.equal(env.rafs.size, 1, 'FX rAF loop must remain active');

    // Monotonic epoch guard: if rAF timestamp is lower than previous fxPAt, must not stall
    const beforeRollback = env.paintCalls.length;
    env.flushRafs(0, 50);
    assert.equal(env.paintCalls.length, beforeRollback + 1, 'epoch rollback (now < fxPAt) must paint instead of stalling');

    mount.unmount();
    assert.equal(env.rafs.size, 0, 'unmount must cancel FX rAF');
  }

  // Verify SLIDER_CSS guards @media (prefers-reduced-motion:reduce) with explicit Prism motion attrs
  const envCss = createFxDomEnv({ reducedMotion: true, motionAttr: 'ultra' });
  const { mount } = envCss.mountSlider('supernova');
  const styleEl = envCss.doc.getElementById('ag-codex-effort-slider-styles');
  assert.ok(
    styleEl.textContent.includes("html:not([data-ag-cs-motion='ultra']):not([data-ag-cs-motion='standard']):not([data-ag-cs-motion='subtle'])"),
    'SLIDER_CSS @media (prefers-reduced-motion:reduce) must allow ultra/standard/subtle label animations'
  );
  mount.unmount();
});

test('2. data-ag-cs-motion="off" halts FX rAF and disables spring physics; unset data-ag-cs-motion falls back to OS prefers-reduced-motion', () => {
  // Explicit off (even when OS has no-preference)
  const envOff = createFxDomEnv({ reducedMotion: false, motionAttr: 'off', style: 'supernova' });
  assert.equal(upstreamLib.isPrismMotionOff(envOff.doc, envOff.win), true);
  assert.equal(upstreamLib.isFxMotionOff(envOff.doc, envOff.win), true);
  assert.equal(upstreamLib.motionMode(envOff.win, null, envOff.doc), 'quick');

  const mOff = envOff.mountSlider('supernova');
  assert.equal(envOff.rafs.size, 0, 'motion="off" must not schedule FX rAF');
  mOff.mount.unmount();

  // Unset data-ag-cs-motion + OS reduced-motion=true -> respects OS reduced motion
  const envUnsetRed = createFxDomEnv({ reducedMotion: true, motionAttr: null, style: 'supernova' });
  assert.equal(upstreamLib.isPrismMotionOff(envUnsetRed.doc, envUnsetRed.win), true);
  assert.equal(upstreamLib.isFxMotionOff(envUnsetRed.doc, envUnsetRed.win), true);
  assert.equal(upstreamLib.motionMode(envUnsetRed.win, null, envUnsetRed.doc), 'quick');
  const mUnsetRed = envUnsetRed.mountSlider('supernova');
  assert.equal(envUnsetRed.rafs.size, 0, 'unset data-ag-cs-motion with OS reduced-motion must not schedule FX rAF');
  mUnsetRed.mount.unmount();

  // Unset data-ag-cs-motion + OS reduced-motion=false -> animates normally
  const envUnsetOk = createFxDomEnv({ reducedMotion: false, motionAttr: null, style: 'supernova' });
  assert.equal(upstreamLib.isPrismMotionOff(envUnsetOk.doc, envUnsetOk.win), false);
  assert.equal(upstreamLib.isFxMotionOff(envUnsetOk.doc, envUnsetOk.win), false);
  const mUnsetOk = envUnsetOk.mountSlider('supernova');
  assert.equal(envUnsetOk.rafs.size, 1, 'unset data-ag-cs-motion with OS no-preference must animate');
  mUnsetOk.mount.unmount();
});

test('3. Blur-wake race (focus & pointermove before BLUR_ATTR removal) resumes FX rAF, and ResizeObserver repaints paused FX canvas', async () => {
  const env = createFxDomEnv({ reducedMotion: true, motionAttr: 'ultra', targetFps: '60', style: 'supernova' });
  const { mount, canvas } = env.mountSlider('supernova');
  assert.equal(env.rafs.size, 1);

  // Simulate ui-runtime registering its blur-clearing listeners AFTER upstream-client mounted
  env.win.addEventListener('focus', () => env.html.removeAttribute('data-ag-cs-win-blur'));
  env.win.addEventListener('pointermove', () => env.html.removeAttribute('data-ag-cs-win-blur'));

  // Blur pauses FX rAF on next tick
  env.html.setAttribute('data-ag-cs-win-blur', '1');
  env.flushRafs(16.67);
  assert.equal(env.rafs.size, 0, 'FX rAF must stop while data-ag-cs-win-blur="1"');

  // Race #1: win.focus fires upstream-client listener BEFORE ui-runtime removes data-ag-cs-win-blur
  env.win.dispatchEvent({ type: 'focus' });
  await Promise.resolve();
  assert.equal(env.rafs.size, 1, 'deferred microtask retry on win.focus must restart FX rAF after BLUR_ATTR removal');

  // Blur again, then wake via pointermove without focus (Race #2)
  env.html.setAttribute('data-ag-cs-win-blur', '1');
  env.flushRafs(16.67);
  assert.equal(env.rafs.size, 0);
  env.win.dispatchEvent({ type: 'pointermove' });
  await Promise.resolve();
  assert.equal(env.rafs.size, 1, 'win.pointermove wake must restart FX rAF after BLUR_ATTR removal');

  // ResizeObserver repaint when FX rAF is paused (motion="off")
  env.html.setAttribute('data-ag-cs-motion', 'off');
  env.flushRafs(16.67);
  assert.equal(env.rafs.size, 0);
  const paintsBeforeResize = env.paintCalls.length;
  assert.equal(env.resizeObservers.length, 1);
  env.resizeObservers[0].trigger(320, 34);
  assert.equal(env.paintCalls.length, paintsBeforeResize + 1, 'ResizeObserver dimension change must repaint paused FX canvas');
  assert.equal(canvas.width, 320, 'FX canvas backing store must update to resized width');

  // Identical dimensions should not trigger redundant repaint
  env.resizeObservers[0].trigger(320, 34);
  assert.equal(env.paintCalls.length, paintsBeforeResize + 1, 'unchanged ResizeObserver dimensions must not repaint redundantly');

  mount.unmount();
});

test('4. settings-panel.js passes 11th isDark (!isLight) argument to paintFxSlider preview', () => {
  const src = fs.readFileSync(path.join(ROOT, 'settings-panel.js'), 'utf8');
  assert.match(
    src,
    /paintFn\(\s*ctx,\s*curSt,\s*w,\s*h,\s*pct,\s*epVel,\s*4,\s*effVal\('effortSliderModule',\s*lCur\)\s*===\s*'off',\s*nowTs\s*\*\s*0\.001,\s*effVal\('accentTone',\s*lCur\)\s*\|\|\s*'follow',\s*!isLight\s*\)/,
    'settings-panel.js preview must pass !isLight as the 11th isDark argument to paintFn'
  );
});
