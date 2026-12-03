// Inject Obsidian Prism (obsidian-prism) into every open Antigravity window over CDP.
//
//   node inject.js           one-shot: inject now and exit
//   node inject.js --watch   daemon mode: auto-inject into new/reloaded windows
//                            and hot-reload style.css / *.js / config.json
const fs = require('fs');
const path = require('path');
const initialCdp = require('./cdp');
const {
  PORT_FILE,
  PID_FILE,
  CONFIG_FILE,
  SETTING_BINDING,
  LEGACY_SETTING_BINDING,
  OMNI_BINDING,
  SIDEBAR_BINDING,
  INLINE_DIFF_BINDING,
  validateConfigEntry,
  reconcileConfigAliases,
  isEligibleTarget,
  readConfig,
  writeConfig,
  readPidFromLockFile,
  isExpectedDaemonProcess,
  readPort,
  listPages,
  CdpSession,
  buildInjectExpression,
  buildConfigRefreshExpression,
  buildOmniClientExpression,
  buildSidebarStudioExpression,
  shouldEnableHostI18n,
  buildHostI18nExpression,
  HOST_I18N_REMOVE_EXPRESSION,
  ISOLATED_HOST_I18N_PAUSE_EXPRESSION,
  ISOLATED_HOST_I18N_RESUME_EXPRESSION,
  shouldEnableThought,
  buildThoughtExpression,
  THOUGHT_REMOVE_EXPRESSION,
  buildInlineDiffInjectExpression,
  INLINE_DIFF_REMOVE_EXPRESSION,
  shouldEnablePeriodicPicker,
  buildPeriodicPickerExpression,
  PERIODIC_PICKER_REMOVE_EXPRESSION,
  buildSettingsChannelExpression,
  shouldEnableMascot,
  buildMascotChannelExpression,
  MASCOT_REMOVE_EXPRESSION,
  shouldEnableHomeStudio,
  buildHomeStudioChannelExpression,
  HOME_STUDIO_REMOVE_EXPRESSION,
} = initialCdp;

const FALLBACK_THOUGHT_REMOVE_EXPRESSION =
  "(() => { try { window.__agPrismThought?.destroy?.(); } catch {} try { document.querySelectorAll('[data-testid=\"prism-thought-ai-config\"],[data-testid=\"prism-thought-general-config\"]').forEach((n) => n.remove()); } catch {} try { delete window.__agPrismThought; } catch {} try { delete globalThis.__agPrismThought; } catch {} try { delete window.__agPrismThoughtSettingsUi; } catch {} try { delete globalThis.__agPrismThoughtSettingsUi; } catch {} return { ok: true, status: 'off' }; })()";
const FALLBACK_INLINE_DIFF_REMOVE_EXPRESSION =
  "(() => { try { window.__agPrismInlineDiff?.destroy?.(); } catch {} try { document.getElementById('ag-prism-inline-diff-css')?.remove(); } catch {} try { document.querySelectorAll('.ag-cs-inline-diff-box, .ag-cs-diff-ctx-menu').forEach((n) => n.remove()); } catch {} try { delete window.__agPrismInlineDiff; } catch {} try { delete globalThis.__agPrismInlineDiff; } catch {} try { delete window.__agPrismInlineDiffFactory; } catch {} try { delete globalThis.__agPrismInlineDiffFactory; } catch {} try { delete window.__agPrismInlineDiffResolve; } catch {} return { ok: true, status: 'off' }; })()";
const INLINE_DIFF_MAX_PAYLOAD_BYTES = 16384;
const INLINE_DIFF_MAX_URI_LENGTH = 2048;

function isThoughtEnabledForConfig(cfg, checker = shouldEnableThought) {
  try {
    if (typeof checker === 'function') return Boolean(checker(cfg));
    const mode = typeof cfg?.thoughtTranslate === 'string' ? cfg.thoughtTranslate.trim().toLowerCase() : 'off';
    return Boolean(mode && mode !== 'off');
  } catch {
    return false;
  }
}

const WATCH = process.argv.includes('--watch');
const LOG_FILE = path.join(__dirname, 'watch.log');
const LOG_MAX_BYTES = 2 * 1024 * 1024;
let _logApproxBytes = 0;
let _logWriteChain = Promise.resolve();
const BUNDLE_CACHE_PATH = path.join(__dirname, '.bundle-cache.json');
const PERIODIC_PICKER_CACHE_OPTS = Object.freeze({ cachePath: BUNDLE_CACHE_PATH });

const SECRET_TOKEN_RE =
  /(sk-[A-Za-z0-9_\-]{6,}|AIza[A-Za-z0-9_\-]{12,}|xai-[A-Za-z0-9_\-]{8,}|ghp_[A-Za-z0-9]{12,}|github_pat_[A-Za-z0-9_]{12,}|Bearer\s+[A-Za-z0-9._\-]{8,})/gi;
const URL_SECRET_QUERY_RE = /([?&](?:token|auth|signature|key|secret)=)[^&\s#"']+/gi;

function sanitizeSecretText(text) {
  return String(text || '')
    .replace(/https?:\/\/[^/\s:@]+:[^/\s@]+@/gi, 'https://***@')
    .replace(URL_SECRET_QUERY_RE, '$1<REDACTED>')
    .replace(SECRET_TOKEN_RE, '***REDACTED***');
}

function log(...args) {
  const line = sanitizeSecretText(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  console.log(line);
  if (WATCH) {
    const entryLine = `[${new Date().toISOString()}] ${line}\n`;
    const bytes = Buffer.byteLength(entryLine, 'utf8');
    _logWriteChain = _logWriteChain
      .then(async () => {
        if (_logApproxBytes + bytes > LOG_MAX_BYTES) {
          await fs.promises.writeFile(LOG_FILE, entryLine, 'utf8');
          _logApproxBytes = bytes;
        } else {
          await fs.promises.appendFile(LOG_FILE, entryLine, 'utf8');
          _logApproxBytes += bytes;
        }
      })
      .catch(() => {});
  }
}

function shortTitle(page) {
  const t = sanitizeSecretText(page.title || page.url || '');
  return t.length > 60 ? t.slice(0, 57) + '...' : t;
}

function serializeJsonForEval(val) {
  const raw = JSON.stringify(val === undefined ? null : val);
  return String(raw).replace(/[<>/\u2028\u2029]/g, (ch) =>
    `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`
  );
}

function updateConfigBatch(entriesObj) {
  if (!entriesObj || typeof entriesObj !== 'object' || Array.isArray(entriesObj)) return false;
  const patch = {};
  let count = 0;
  for (const [k, v] of Object.entries(entriesObj)) {
    if (validateConfigEntry(k, v)) {
      patch[k] = v;
      count += 1;
    }
  }
  if (count === 0) return false;
  const reconciledPatch = typeof reconcileConfigAliases === 'function' ? reconcileConfigAliases(patch) : patch;
  const next = { ...readConfig(), ...reconciledPatch };
  writeConfig(next);
  return true;
}

function updateConfigSetting(key, value) {
  return updateConfigBatch({ [key]: value });
}

async function syncIsolatedHostI18nOnEntry(entry, shouldPause) {
  if (!entry || !entry.session || entry.session.closed) return { pausedAny: false, newlyPaused: false };
  if (!(entry.contextFrames instanceof Map) || !entry.mainFrameId) return { pausedAny: false, newlyPaused: false };
  const expr = shouldPause ? ISOLATED_HOST_I18N_PAUSE_EXPRESSION : ISOLATED_HOST_I18N_RESUME_EXPRESSION;
  if (!expr) return { pausedAny: false, newlyPaused: false };
  if (!shouldPause && !entry.isolatedHostI18nPaused) return { pausedAny: false, newlyPaused: false };
  let pausedAny = false;
  let newlyPaused = false;
  for (const [ctxId, meta] of entry.contextFrames.entries()) {
    if (!meta || meta.frameId !== entry.mainFrameId || meta.isDefault === true || meta.type !== 'isolated') continue;
    const res = await entry.session
      .send('Runtime.evaluate', { contextId: ctxId, expression: expr, returnByValue: true })
      .catch(() => null);
    const val = res && res.result ? res.result.value : null;
    if (shouldPause && val && val.ok && val.paused) {
      pausedAny = true;
      if (!val.alreadyPaused) newlyPaused = true;
    }
  }
  if (shouldPause) {
    if (pausedAny) entry.isolatedHostI18nPaused = true;
  } else {
    entry.isolatedHostI18nPaused = false;
  }
  return { pausedAny, newlyPaused };
}

async function syncNewDocumentScript(entry, idKey, srcKey, nextSource) {
  const desired = typeof nextSource === 'string' ? nextSource : '';
  const curId = entry[idKey];
  const curSrc = entry[srcKey];
  if (desired) {
    if (curId && curSrc === desired) return false;
    if (curId) {
      await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: curId }).catch(() => {});
      entry[idKey] = null;
      entry[srcKey] = '';
    }
    const addRes = await entry.session.send('Page.addScriptToEvaluateOnNewDocument', { source: desired }).catch(() => null);
    entry[idKey] = addRes && addRes.identifier ? addRes.identifier : null;
    entry[srcKey] = entry[idKey] ? desired : '';
    return true;
  }
  if (curId) {
    await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: curId }).catch(() => {});
    entry[idKey] = null;
  }
  entry[srcKey] = '';
  return Boolean(curId);
}

function createFastConfigRefreshBroadcaster({
  attached,
  readConfig: readCfg = readConfig,
  buildInjectExpression: buildInj = buildInjectExpression,
  buildConfigRefreshExpression: buildRefresh = buildConfigRefreshExpression,
  buildOmniClientExpression: buildOmni = buildOmniClientExpression,
  buildSidebarStudioExpression: buildSidebar = buildSidebarStudioExpression,
  shouldEnableHostI18n: shouldHostI18n = shouldEnableHostI18n,
  buildHostI18nExpression: buildHostI18n = buildHostI18nExpression,
  hostI18nRemoveExpression = HOST_I18N_REMOVE_EXPRESSION,
  getThoughtHooks = () => ({
    shouldEnable: shouldEnableThought,
    buildExpression: buildThoughtExpression,
    removeExpression: THOUGHT_REMOVE_EXPRESSION || FALLBACK_THOUGHT_REMOVE_EXPRESSION,
  }),
  getInlineDiffHooks = () => ({
    buildExpression: buildInlineDiffInjectExpression,
    removeExpression: INLINE_DIFF_REMOVE_EXPRESSION || FALLBACK_INLINE_DIFF_REMOVE_EXPRESSION,
  }),
  shouldEnablePeriodicPicker: shouldPeriodicPicker = shouldEnablePeriodicPicker,
  buildPeriodicPickerExpression: buildPeriodicPicker = (cfg) =>
    buildPeriodicPickerExpression(cfg, PERIODIC_PICKER_CACHE_OPTS),
  periodicPickerRemoveExpression = PERIODIC_PICKER_REMOVE_EXPRESSION,
  shouldEnableMascot: shouldMascot = undefined,
  buildMascotChannelExpression: buildMascot = undefined,
  mascotRemoveExpression = MASCOT_REMOVE_EXPRESSION,
  shouldEnableHomeStudio: shouldHomeStudio = undefined,
  buildHomeStudioChannelExpression: buildHomeStudio = undefined,
  homeStudioRemoveExpression = HOME_STUDIO_REMOVE_EXPRESSION,
  getOmniServerInfo = () => null,
  getSidebarServiceReady = () => false,
  sidebarBinding = SIDEBAR_BINDING,
  ensureSidebarBinding = async () => false,
  onExpressionsUpdated = null,
} = {}) {
  const useDefaultMascot = buildInj === buildInjectExpression && shouldMascot === undefined && buildMascot === undefined;
  const resolveShouldMascot =
    typeof shouldMascot === 'function'
      ? shouldMascot
      : useDefaultMascot || typeof buildMascot === 'function'
        ? shouldEnableMascot
        : null;
  const resolveBuildMascot =
    typeof buildMascot === 'function'
      ? buildMascot
      : useDefaultMascot || typeof shouldMascot === 'function'
        ? (cfg) => buildMascotChannelExpression(cfg, PERIODIC_PICKER_CACHE_OPTS)
        : null;
  const useDefaultHomeStudio =
    buildInj === buildInjectExpression && shouldHomeStudio === undefined && buildHomeStudio === undefined;
  const resolveShouldHomeStudio =
    typeof shouldHomeStudio === 'function'
      ? shouldHomeStudio
      : useDefaultHomeStudio || typeof buildHomeStudio === 'function'
        ? shouldEnableHomeStudio
        : null;
  const resolveBuildHomeStudio =
    typeof buildHomeStudio === 'function'
      ? buildHomeStudio
      : useDefaultHomeStudio || typeof shouldHomeStudio === 'function'
        ? (cfg) => buildHomeStudioChannelExpression(cfg, PERIODIC_PICKER_CACHE_OPTS)
        : null;
  return async function broadcastFastConfigRefresh() {
    const perEntryAck = new Map();
    for (const entry of attached.values()) {
      if (!entry || entry.session.closed) continue;
      const ack = Number.isSafeInteger(entry.pendingAckEpoch) && entry.pendingAckEpoch > 0 ? entry.pendingAckEpoch : 0;
      entry.pendingAckEpoch = 0;
      perEntryAck.set(entry, ack);
    }
    const cfgNow = typeof readCfg === 'function' ? readCfg() : {};
    const omniEnabled = cfgNow?.omniModule !== 'off';
    const sidebarEnabled = cfgNow?.sidebarStudio === 'on';
    const expr = buildInj();
    const omniExpr =
      omniEnabled && typeof buildOmni === 'function'
        ? buildOmni(getOmniServerInfo())
        : '';
    const sidebarExpr =
      sidebarEnabled && typeof buildSidebar === 'function'
        ? buildSidebar({ binding: sidebarBinding, serviceReady: Boolean(getSidebarServiceReady()) })
        : '';
    const hostI18nEnabled = typeof shouldHostI18n === 'function' ? shouldHostI18n(cfgNow) : false;
    const hostI18nExpr =
      hostI18nEnabled && typeof buildHostI18n === 'function'
        ? buildHostI18n(cfgNow)
        : '';
    const thoughtHooks = getThoughtHooks() || {};
    const thoughtEnabled = isThoughtEnabledForConfig(cfgNow, thoughtHooks.shouldEnable);
    const thoughtExpr =
      thoughtEnabled && typeof thoughtHooks.buildExpression === 'function'
        ? thoughtHooks.buildExpression(cfgNow)
        : '';
    const thoughtRemoveExpr = thoughtHooks.removeExpression || FALLBACK_THOUGHT_REMOVE_EXPRESSION;
    const inlineDiffHooks = getInlineDiffHooks() || {};
    const inlineDiffExpr =
      typeof inlineDiffHooks.buildExpression === 'function'
        ? inlineDiffHooks.buildExpression(cfgNow)
        : '';
    const inlineDiffHashMatch = inlineDiffExpr ? /const targetHash = "([^"]+)"/.exec(inlineDiffExpr) : null;
    const inlineDiffHash = inlineDiffHashMatch ? inlineDiffHashMatch[1] : inlineDiffExpr;
    const inlineDiffRemoveExpr = inlineDiffHooks.removeExpression || FALLBACK_INLINE_DIFF_REMOVE_EXPRESSION;
    const periodicPickerEnabled = typeof shouldPeriodicPicker === 'function' ? shouldPeriodicPicker(cfgNow) : false;
    const periodicPickerExpr =
      periodicPickerEnabled && typeof buildPeriodicPicker === 'function'
        ? buildPeriodicPicker(cfgNow)
        : '';
    const mascotEnabled = typeof resolveShouldMascot === 'function' ? Boolean(resolveShouldMascot(cfgNow)) : false;
    const mascotExpr =
      mascotEnabled && typeof resolveBuildMascot === 'function'
        ? resolveBuildMascot(cfgNow)
        : '';
    const homeStudioEnabled = typeof resolveShouldHomeStudio === 'function' ? Boolean(resolveShouldHomeStudio(cfgNow)) : false;
    const homeStudioExpr =
      homeStudioEnabled && typeof resolveBuildHomeStudio === 'function'
        ? resolveBuildHomeStudio(cfgNow)
        : '';
    if (typeof onExpressionsUpdated === 'function') {
      onExpressionsUpdated({
        expr,
        omniExpr,
        sidebarExpr,
        hostI18nExpr,
        thoughtExpr,
        inlineDiffExpr,
        periodicPickerExpr,
        mascotExpr,
        homeStudioExpr,
      });
    }
    const canFastRefresh = typeof buildRefresh === 'function';
    const baseRefreshExpr = canFastRefresh ? buildRefresh() : null;
    for (const entry of attached.values()) {
      if (!entry || entry.session.closed) continue;
      try {
        await ensureSidebarBinding(entry.session, entry, cfgNow);
        const hostI18nOffNow = cfgNow?.hostLocalization === 'off';
        const isoPauseRes = hostI18nOffNow ? await syncIsolatedHostI18nOnEntry(entry, true) : null;
        const entryAck = perEntryAck.get(entry) || 0;
        const refreshExpr =
          canFastRefresh && entryAck > 0
            ? buildRefresh(null, { __ackEpoch: entryAck })
            : baseRefreshExpr;
        if (refreshExpr) {
          const fast = await entry.session.evaluate(refreshExpr).catch(() => null);
          if (fast && fast.refreshed) {
            if (fast.skippedStale) {
              continue;
            }
            if (omniEnabled && omniExpr) await entry.session.evaluate(omniExpr).catch(() => {});
            if (sidebarEnabled && sidebarExpr) await entry.session.evaluate(sidebarExpr).catch(() => {});
            let hiRes = null;
            if (hostI18nExpr && hostI18nEnabled) hiRes = await entry.session.evaluate(hostI18nExpr).catch(() => null);
            else if (hostI18nRemoveExpression) await entry.session.evaluate(hostI18nRemoveExpression).catch(() => {});
            if (hostI18nOffNow && isoPauseRes && isoPauseRes.newlyPaused && (!hiRes || hiRes.reused)) {
              await entry.session.evaluate("(() => { try { window.__agPrismHostI18n?.setMode?.('off', true); (window.__agPrism || window.__agClaudeStyle)?.sync?.(); } catch {} return true; })()").catch(() => {});
            } else if (!hostI18nOffNow && entry.isolatedHostI18nPaused) {
              await syncIsolatedHostI18nOnEntry(entry, false);
            }
            if (thoughtExpr && thoughtEnabled) {
              const thRes = await entry.session.evaluate(thoughtExpr).catch(() => null);
              if (thRes && thRes.ok) entry.thoughtMounted = true;
            } else if (entry.thoughtScriptId || entry.thoughtMounted) {
              if (thoughtRemoveExpr) await entry.session.evaluate(thoughtRemoveExpr).catch(() => {});
              entry.thoughtMounted = false;
            }
            if (inlineDiffExpr) {
              if (!entry.inlineDiffSkipped && (!entry.inlineDiffMounted || !entry.inlineDiffScriptId || entry.lastInlineDiffHash !== inlineDiffHash)) {
                const idRes = await entry.session.evaluate(inlineDiffExpr).catch(() => null);
                const idSkipped = Boolean(idRes && typeof idRes.status === 'string' && idRes.status.startsWith('skipped-'));
                if (idRes && idRes.ok) {
                  entry.inlineDiffMounted = true;
                  entry.inlineDiffSkipped = false;
                  entry.lastInlineDiffHash = inlineDiffHash;
                } else if (idSkipped) {
                  entry.inlineDiffMounted = false;
                  entry.inlineDiffSkipped = true;
                  entry.lastInlineDiffHash = inlineDiffHash;
                  if (idRes.status === 'skipped-non-host' && INLINE_DIFF_BINDING) {
                    await entry.session.send('Runtime.removeBinding', { name: INLINE_DIFF_BINDING }).catch(() => {});
                    entry.inlineDiffBindingAdded = false;
                  }
                }
              }
            } else if (entry.inlineDiffScriptId || entry.inlineDiffMounted) {
              if (inlineDiffRemoveExpr) await entry.session.evaluate(inlineDiffRemoveExpr).catch(() => {});
              entry.inlineDiffMounted = false;
              entry.inlineDiffSkipped = false;
              entry.lastInlineDiffHash = '';
            }
            if (periodicPickerExpr && periodicPickerEnabled) {
              const ppRes = await entry.session.evaluate(periodicPickerExpr).catch(() => null);
              if (ppRes && ppRes.ok) entry.periodicPickerMounted = true;
            } else if (!periodicPickerEnabled && (entry.periodicPickerScriptId || entry.periodicPickerMounted)) {
              if (periodicPickerRemoveExpression) await entry.session.evaluate(periodicPickerRemoveExpression).catch(() => {});
              entry.periodicPickerMounted = false;
            }
            if (mascotExpr && mascotEnabled) {
              const mRes = await entry.session.evaluate(mascotExpr).catch(() => null);
              if (mRes && mRes.ok) entry.mascotMounted = true;
            } else if (!mascotEnabled && (entry.mascotScriptId || entry.mascotMounted)) {
              if (mascotRemoveExpression) await entry.session.evaluate(mascotRemoveExpression).catch(() => {});
              entry.mascotMounted = false;
            }
            if (homeStudioExpr && homeStudioEnabled) {
              const hsRes = await entry.session.evaluate(homeStudioExpr).catch(() => null);
              if (hsRes && hsRes.ok) entry.homeStudioMounted = true;
            } else if (!homeStudioEnabled && (entry.homeStudioScriptId || entry.homeStudioMounted)) {
              if (homeStudioRemoveExpression) await entry.session.evaluate(homeStudioRemoveExpression).catch(() => {});
              entry.homeStudioMounted = false;
            }
          } else {
            const reRes = await entry.session.evaluate(expr).catch(() => null);
            entry.sidebarHostVerified = Boolean(reRes && reRes.status === 'ok');
            if (reRes && reRes.status === 'skipped-non-host') {
              if (entry.sidebarBindingAdded && sidebarBinding) {
                await entry.session.send('Runtime.removeBinding', { name: sidebarBinding }).catch(() => {});
                entry.sidebarBindingAdded = false;
              }
              if (INLINE_DIFF_BINDING) {
                await entry.session.send('Runtime.removeBinding', { name: INLINE_DIFF_BINDING }).catch(() => {});
                entry.inlineDiffBindingAdded = false;
              }
              entry.inlineDiffMounted = false;
              entry.inlineDiffSkipped = true;
              continue;
            }
            if (omniEnabled && omniExpr) await entry.session.evaluate(omniExpr).catch(() => {});
            if (sidebarEnabled && sidebarExpr) await entry.session.evaluate(sidebarExpr).catch(() => {});
            if (hostI18nExpr && hostI18nEnabled) await entry.session.evaluate(hostI18nExpr).catch(() => {});
            else if (hostI18nRemoveExpression) await entry.session.evaluate(hostI18nRemoveExpression).catch(() => {});
            if (thoughtExpr && thoughtEnabled) {
              const thRes = await entry.session.evaluate(thoughtExpr).catch(() => null);
              if (thRes && thRes.ok) entry.thoughtMounted = true;
            } else if (entry.thoughtScriptId || entry.thoughtMounted) {
              if (thoughtRemoveExpr) await entry.session.evaluate(thoughtRemoveExpr).catch(() => {});
              entry.thoughtMounted = false;
            }
            if (inlineDiffExpr) {
              const idRes = await entry.session.evaluate(inlineDiffExpr).catch(() => null);
              const idSkipped = Boolean(idRes && typeof idRes.status === 'string' && idRes.status.startsWith('skipped-'));
              if (idRes && idRes.ok) {
                entry.inlineDiffMounted = true;
                entry.inlineDiffSkipped = false;
                entry.lastInlineDiffHash = inlineDiffHash;
              } else if (idSkipped) {
                entry.inlineDiffMounted = false;
                entry.inlineDiffSkipped = true;
                entry.lastInlineDiffHash = inlineDiffHash;
                if (idRes.status === 'skipped-non-host' && INLINE_DIFF_BINDING) {
                  await entry.session.send('Runtime.removeBinding', { name: INLINE_DIFF_BINDING }).catch(() => {});
                  entry.inlineDiffBindingAdded = false;
                }
              }
            } else if (entry.inlineDiffScriptId || entry.inlineDiffMounted) {
              if (inlineDiffRemoveExpr) await entry.session.evaluate(inlineDiffRemoveExpr).catch(() => {});
              entry.inlineDiffMounted = false;
              entry.inlineDiffSkipped = false;
              entry.lastInlineDiffHash = '';
            }
            if (periodicPickerExpr && periodicPickerEnabled) {
              const ppRes = await entry.session.evaluate(periodicPickerExpr).catch(() => null);
              if (ppRes && ppRes.ok) entry.periodicPickerMounted = true;
            } else if (!periodicPickerEnabled && (entry.periodicPickerScriptId || entry.periodicPickerMounted)) {
              if (periodicPickerRemoveExpression) await entry.session.evaluate(periodicPickerRemoveExpression).catch(() => {});
              entry.periodicPickerMounted = false;
            }
            if (mascotExpr && mascotEnabled) {
              const mRes = await entry.session.evaluate(mascotExpr).catch(() => null);
              if (mRes && mRes.ok) entry.mascotMounted = true;
            } else if (!mascotEnabled && (entry.mascotScriptId || entry.mascotMounted)) {
              if (mascotRemoveExpression) await entry.session.evaluate(mascotRemoveExpression).catch(() => {});
              entry.mascotMounted = false;
            }
            if (homeStudioExpr && homeStudioEnabled) {
              const hsRes = await entry.session.evaluate(homeStudioExpr).catch(() => null);
              if (hsRes && hsRes.ok) entry.homeStudioMounted = true;
            } else if (!homeStudioEnabled && (entry.homeStudioScriptId || entry.homeStudioMounted)) {
              if (homeStudioRemoveExpression) await entry.session.evaluate(homeStudioRemoveExpression).catch(() => {});
              entry.homeStudioMounted = false;
            }
          }
        }
        await syncNewDocumentScript(entry, 'scriptId', 'scriptSource', expr);
        await syncNewDocumentScript(entry, 'omniScriptId', 'omniScriptSource', omniEnabled && omniExpr ? omniExpr : '');
        await syncNewDocumentScript(entry, 'sidebarScriptId', 'sidebarScriptSource', sidebarEnabled && sidebarExpr ? sidebarExpr : '');
        await syncNewDocumentScript(entry, 'hostI18nScriptId', 'hostI18nScriptSource', hostI18nExpr && hostI18nEnabled ? hostI18nExpr : '');
        await syncNewDocumentScript(entry, 'thoughtScriptId', 'thoughtScriptSource', thoughtExpr && thoughtEnabled ? thoughtExpr : '');
        await syncNewDocumentScript(entry, 'inlineDiffScriptId', 'inlineDiffScriptSource', inlineDiffExpr || '');
        if (entry.inlineDiffScriptId) entry.lastInlineDiffHash = inlineDiffHash;
        await syncNewDocumentScript(entry, 'periodicPickerScriptId', 'periodicPickerScriptSource', periodicPickerExpr && periodicPickerEnabled ? periodicPickerExpr : '');
        await syncNewDocumentScript(entry, 'mascotScriptId', 'mascotScriptSource', mascotExpr && mascotEnabled ? mascotExpr : '');
        await syncNewDocumentScript(entry, 'homeStudioScriptId', 'homeStudioScriptSource', homeStudioExpr && homeStudioEnabled ? homeStudioExpr : '');
      } catch {}
    }
  };
}

async function injectOnce() {
  const port = readPort();
  if (!port) {
    throw new Error(`未找到调试端口文件，Antigravity 可能未运行: ${PORT_FILE}`);
  }
  let pages;
  try {
    pages = await listPages(port);
  } catch {
    throw new Error(`端口 ${port} 无响应：请确认 Antigravity 正在运行`);
  }
  const targets = pages.filter(isEligibleTarget);
  if (targets.length === 0) throw new Error('未找到 Antigravity 窗口页面');

  log(`[+] 调试端口 ${port}，发现 ${targets.length} 个窗口`);
  const cfgNow = typeof readConfig === 'function' ? readConfig() : {};
  const omniEnabled = cfgNow?.omniModule !== 'off';
  const sidebarEnabled = cfgNow?.sidebarStudio === 'on';
  const expr = buildInjectExpression();
  const omniExpr = omniEnabled && typeof buildOmniClientExpression === 'function' ? buildOmniClientExpression(null) : '';
  const sidebarExpr =
    sidebarEnabled && typeof buildSidebarStudioExpression === 'function'
      ? buildSidebarStudioExpression({ binding: SIDEBAR_BINDING })
      : '';
  const hostI18nExpr =
    typeof buildHostI18nExpression === 'function'
      ? buildHostI18nExpression()
      : '';
  const thoughtExpr =
    isThoughtEnabledForConfig(cfgNow) && typeof buildThoughtExpression === 'function'
      ? buildThoughtExpression(cfgNow)
      : '';
  const inlineDiffExpr =
    typeof buildInlineDiffInjectExpression === 'function'
      ? buildInlineDiffInjectExpression(cfgNow)
      : '';
  const periodicPickerEnabled =
    typeof shouldEnablePeriodicPicker === 'function' ? shouldEnablePeriodicPicker(cfgNow) : true;
  const periodicPickerExpr =
    periodicPickerEnabled && typeof buildPeriodicPickerExpression === 'function'
      ? buildPeriodicPickerExpression(cfgNow, PERIODIC_PICKER_CACHE_OPTS)
      : '';
  const settingsExpr =
    typeof buildSettingsChannelExpression === 'function'
      ? buildSettingsChannelExpression(cfgNow, PERIODIC_PICKER_CACHE_OPTS)
      : '';
  const mascotEnabled =
    typeof shouldEnableMascot === 'function' ? shouldEnableMascot(cfgNow) : cfgNow?.mascot !== 'off';
  const mascotExpr =
    mascotEnabled && typeof buildMascotChannelExpression === 'function'
      ? buildMascotChannelExpression(cfgNow, PERIODIC_PICKER_CACHE_OPTS)
      : '';
  const homeStudioEnabled =
    typeof shouldEnableHomeStudio === 'function' ? shouldEnableHomeStudio(cfgNow) : (cfgNow?.homeLayout || cfgNow?.homeMode || 'studio') === 'studio';
  const homeStudioExpr =
    homeStudioEnabled && typeof buildHomeStudioChannelExpression === 'function'
      ? buildHomeStudioChannelExpression(cfgNow, PERIODIC_PICKER_CACHE_OPTS)
      : '';
  for (const page of targets) {
    let session = null;
    try {
      session = await CdpSession.connect(page.webSocketDebuggerUrl);
      const res = await session.evaluate(expr);
      if (res && res.status === 'skipped-non-host') {
        log(`[-] 跳过非宿主页面 ${shortTitle(page)}`);
        continue;
      }
      if (settingsExpr) {
        await session.evaluate(settingsExpr).catch(() => {});
      }
      if (mascotExpr) {
        await session.evaluate(mascotExpr).catch(() => {});
      } else if (!mascotEnabled && MASCOT_REMOVE_EXPRESSION) {
        await session.evaluate(MASCOT_REMOVE_EXPRESSION).catch(() => {});
      }
      if (homeStudioExpr) {
        await session.evaluate(homeStudioExpr).catch(() => {});
      } else if (!homeStudioEnabled && HOME_STUDIO_REMOVE_EXPRESSION) {
        await session.evaluate(HOME_STUDIO_REMOVE_EXPRESSION).catch(() => {});
      }
      if (omniExpr) {
        await session.evaluate(omniExpr).catch(() => {});
      }
      if (sidebarExpr) {
        await session.evaluate(sidebarExpr).catch(() => {});
      }
      if (hostI18nExpr) {
        await session.evaluate(hostI18nExpr).catch(() => {});
      } else if (HOST_I18N_REMOVE_EXPRESSION) {
        await session.evaluate(HOST_I18N_REMOVE_EXPRESSION).catch(() => {});
      }
      if (thoughtExpr) {
        await session.evaluate(thoughtExpr).catch(() => {});
      } else if (THOUGHT_REMOVE_EXPRESSION) {
        await session.evaluate(THOUGHT_REMOVE_EXPRESSION).catch(() => {});
      }
      if (inlineDiffExpr) {
        await session.evaluate(inlineDiffExpr).catch(() => {});
      }
      if (periodicPickerExpr) {
        await session.evaluate(periodicPickerExpr).catch(() => {});
      } else if (!periodicPickerEnabled && PERIODIC_PICKER_REMOVE_EXPRESSION) {
        await session.evaluate(PERIODIC_PICKER_REMOVE_EXPRESSION).catch(() => {});
      }
      log(`[✓] ${shortTitle(page)} (obsidian-prism ${res.version} · 状态: ${res.status})`);
    } catch (err) {
      log(`[!] 跳过异常窗口 ${shortTitle(page)}: ${err.message}`);
    } finally {
      if (session) session.close();
    }
  }
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function acquireLock() {
  try {
    const pid =
      typeof readPidFromLockFile === 'function'
        ? readPidFromLockFile(PID_FILE)
        : parseInt(fs.readFileSync(PID_FILE, 'utf8'), 10);
    if (pid && pid !== process.pid && isAlive(pid)) {
      const isDaemon = typeof isExpectedDaemonProcess === 'function' ? isExpectedDaemonProcess(pid) : true;
      if (isDaemon) {
        console.error(`[!] 守护进程已在运行 (PID ${pid})。如需重启请先运行 remove.js`);
        process.exit(1);
      }
    }
  } catch {}
  fs.writeFileSync(PID_FILE, String(process.pid));
  const release = () => {
    try {
      if (readPidFromLockFile(PID_FILE) === process.pid) {
        fs.unlinkSync(PID_FILE);
      }
    } catch {}
  };
  process.on('exit', release);
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGBREAK']) {
    process.on(sig, () => process.exit(0));
  }
}

async function watch() {
  acquireLock();
  try {
    fs.writeFileSync(LOG_FILE, '');
    _logApproxBytes = 0;
  } catch {}
  log(`[*] Obsidian Prism 守护模式启动 (PID ${process.pid})，每 2 秒检查一次窗口`);

  const attached = new Map();
  let omniServer = null;
  try {
    const omniMod = await import('./vendor/omni-viewer/omni-server.mjs');
    if (omniMod && typeof omniMod.OmniServer === 'function') {
      omniServer = new omniMod.OmniServer({ rootDir: __dirname });
      await omniServer.start();
      process.on('exit', () => {
        try {
          void omniServer.stop();
        } catch {}
      });
    }
  } catch (err) {
    log(`[!] Omni 流式网关启动跳过: ${err.message}`);
  }

  let sidebarService = null;
  try {
    const sidebarMod = await import('./vendor/sidebar-studio/sidebar-service.mjs');
    const Ctor = sidebarMod && (sidebarMod.SidebarStudioService || sidebarMod.default);
    if (typeof Ctor === 'function') {
      let hostAdapter = null;
      try {
        const adapterMod = await import('./vendor/sidebar-studio/live-host-adapter.mjs');
        if (typeof adapterMod?.createLiveHostAdapter === 'function') {
          hostAdapter = adapterMod.createLiveHostAdapter({
            logger: (m) => log(m),
            evaluateInHost: async (evalExpr, timeoutMs = 4500) => {
              for (const ent of attached.values()) {
                if (ent && ent.session && !ent.session.closed && ent.sidebarHostVerified === true) {
                  return ent.session.evaluate(evalExpr, true, timeoutMs);
                }
              }
              return { ok: false, error: 'no-verified-host-window' };
            },
          });
        }
      } catch {}
      sidebarService = new Ctor({ logger: (m) => log(m), hostAdapter });
      process.on('exit', () => {
        try {
          if (typeof sidebarService.dispose === 'function') sidebarService.dispose();
        } catch {}
      });
    }
  } catch (err) {
    log(`[!] Sidebar Studio 后端服务启动跳过: ${err.message}`);
  }

  let activeCdp = initialCdp;
  const initCfg = typeof activeCdp.readConfig === 'function' ? activeCdp.readConfig() : readConfig();
  let expr = typeof activeCdp.buildInjectExpression === 'function' ? activeCdp.buildInjectExpression() : '';
  let omniExpr =
    initCfg?.omniModule !== 'off' && typeof activeCdp.buildOmniClientExpression === 'function'
      ? activeCdp.buildOmniClientExpression(omniServer ? omniServer.getServerInfo() : null)
      : '';
  let sidebarExpr =
    initCfg?.sidebarStudio === 'on' && typeof activeCdp.buildSidebarStudioExpression === 'function'
      ? activeCdp.buildSidebarStudioExpression({ binding: SIDEBAR_BINDING, serviceReady: Boolean(sidebarService) })
      : '';
  let hostI18nExpr =
    typeof activeCdp.buildHostI18nExpression === 'function'
      ? activeCdp.buildHostI18nExpression()
      : '';
  let activeShouldEnableThought = activeCdp.shouldEnableThought;
  let activeBuildThoughtExpression = activeCdp.buildThoughtExpression;
  let activeThoughtRemoveExpression = activeCdp.THOUGHT_REMOVE_EXPRESSION || FALLBACK_THOUGHT_REMOVE_EXPRESSION;
  let thoughtExpr =
    isThoughtEnabledForConfig(initCfg, activeShouldEnableThought) && typeof activeBuildThoughtExpression === 'function'
      ? activeBuildThoughtExpression(initCfg)
      : '';
  let activeBuildInlineDiffExpression = activeCdp.buildInlineDiffInjectExpression;
  let activeInlineDiffRemoveExpression = activeCdp.INLINE_DIFF_REMOVE_EXPRESSION || FALLBACK_INLINE_DIFF_REMOVE_EXPRESSION;
  let inlineDiffExpr =
    typeof activeBuildInlineDiffExpression === 'function'
      ? activeBuildInlineDiffExpression(initCfg)
      : '';
  let periodicPickerExpr =
    typeof activeCdp.buildPeriodicPickerExpression === 'function'
      ? activeCdp.buildPeriodicPickerExpression(initCfg, PERIODIC_PICKER_CACHE_OPTS)
      : '';
  let homeStudioExpr =
    (typeof activeCdp.shouldEnableHomeStudio === 'function' ? activeCdp.shouldEnableHomeStudio(initCfg) : (initCfg?.homeLayout || initCfg?.homeMode || 'studio') === 'studio') &&
    typeof activeCdp.buildHomeStudioChannelExpression === 'function'
      ? activeCdp.buildHomeStudioChannelExpression(initCfg, PERIODIC_PICKER_CACHE_OPTS)
      : '';
  let _lazyReadSafeInlineDiff = null;
  async function loadReadSafeInlineDiff() {
    if (typeof _lazyReadSafeInlineDiff === 'function') return _lazyReadSafeInlineDiff;
    try {
      const daemonMod = await import('./sidecars/daemon/main.mjs');
      if (typeof daemonMod?.readSafeInlineDiff === 'function') {
        _lazyReadSafeInlineDiff = daemonMod.readSafeInlineDiff;
        return _lazyReadSafeInlineDiff;
      }
    } catch {}
    return null;
  }

  let selfConfigWriteUntil = 0;

  function isTrustedMainFrameContext(entry, executionContextId) {
    if (!entry || typeof executionContextId !== 'number') return false;
    if (!entry.hasFrameTree || !entry.mainFrameId || !entry.contextFrames || !entry.contextFrames.has(executionContextId)) {
      return false;
    }
    const meta = entry.contextFrames.get(executionContextId);
    if (!meta || !meta.isDefault || (meta.type && meta.type !== 'default')) return false;
    if (!meta.frameId || meta.frameId !== entry.mainFrameId) return false;
    return true;
  }

  async function ensureSidebarBinding(session, entry, cfg = readConfig()) {
    if (!SIDEBAR_BINDING || !session || session.closed || !entry) return false;
    if (cfg?.sidebarStudio !== 'on') return false;
    if (entry.sidebarBindingAdded) return true;
    if (entry.sidebarBindingPending) return entry.sidebarBindingPending;
    const pending = session
      .send('Runtime.addBinding', { name: SIDEBAR_BINDING })
      .then(() => {
        entry.sidebarBindingAdded = true;
        return true;
      })
      .catch(() => false)
      .finally(() => {
        if (entry.sidebarBindingPending === pending) entry.sidebarBindingPending = null;
      });
    entry.sidebarBindingPending = pending;
    return pending;
  }

  const broadcastFastConfigRefresh = createFastConfigRefreshBroadcaster({
    attached,
    readConfig: () => (typeof activeCdp.readConfig === 'function' ? activeCdp.readConfig() : readConfig()),
    buildInjectExpression: (...a) =>
      typeof activeCdp.buildInjectExpression === 'function' ? activeCdp.buildInjectExpression(...a) : '',
    buildConfigRefreshExpression: (...a) =>
      typeof activeCdp.buildConfigRefreshExpression === 'function' ? activeCdp.buildConfigRefreshExpression(...a) : null,
    buildOmniClientExpression: (...a) =>
      typeof activeCdp.buildOmniClientExpression === 'function' ? activeCdp.buildOmniClientExpression(...a) : '',
    buildSidebarStudioExpression: (...a) =>
      typeof activeCdp.buildSidebarStudioExpression === 'function' ? activeCdp.buildSidebarStudioExpression(...a) : '',
    shouldEnableHostI18n: (...a) =>
      typeof activeCdp.shouldEnableHostI18n === 'function' ? activeCdp.shouldEnableHostI18n(...a) : false,
    buildHostI18nExpression: (...a) =>
      typeof activeCdp.buildHostI18nExpression === 'function' ? activeCdp.buildHostI18nExpression(...a) : '',
    hostI18nRemoveExpression: HOST_I18N_REMOVE_EXPRESSION,
    getThoughtHooks: () => ({
      shouldEnable: activeShouldEnableThought,
      buildExpression: activeBuildThoughtExpression,
      removeExpression: activeThoughtRemoveExpression,
    }),
    getInlineDiffHooks: () => ({
      buildExpression: activeBuildInlineDiffExpression,
      removeExpression: activeInlineDiffRemoveExpression,
    }),
    shouldEnablePeriodicPicker: (...a) =>
      typeof activeCdp.shouldEnablePeriodicPicker === 'function' ? activeCdp.shouldEnablePeriodicPicker(...a) : false,
    buildPeriodicPickerExpression: (cfg) =>
      typeof activeCdp.buildPeriodicPickerExpression === 'function'
        ? activeCdp.buildPeriodicPickerExpression(cfg, PERIODIC_PICKER_CACHE_OPTS)
        : '',
    periodicPickerRemoveExpression: PERIODIC_PICKER_REMOVE_EXPRESSION,
    shouldEnableMascot: (...a) =>
      typeof activeCdp.shouldEnableMascot === 'function' ? activeCdp.shouldEnableMascot(...a) : false,
    buildMascotChannelExpression: (cfg) =>
      typeof activeCdp.buildMascotChannelExpression === 'function'
        ? activeCdp.buildMascotChannelExpression(cfg, PERIODIC_PICKER_CACHE_OPTS)
        : '',
    mascotRemoveExpression: MASCOT_REMOVE_EXPRESSION,
    shouldEnableHomeStudio: (...a) =>
      typeof activeCdp.shouldEnableHomeStudio === 'function' ? activeCdp.shouldEnableHomeStudio(...a) : false,
    buildHomeStudioChannelExpression: (cfg) =>
      typeof activeCdp.buildHomeStudioChannelExpression === 'function'
        ? activeCdp.buildHomeStudioChannelExpression(cfg, PERIODIC_PICKER_CACHE_OPTS)
        : '',
    homeStudioRemoveExpression: HOME_STUDIO_REMOVE_EXPRESSION,
    getOmniServerInfo: () => (omniServer ? omniServer.getServerInfo() : null),
    getSidebarServiceReady: () => Boolean(sidebarService),
    sidebarBinding: SIDEBAR_BINDING,
    ensureSidebarBinding,
    onExpressionsUpdated: (next) => {
      expr = next.expr;
      omniExpr = next.omniExpr;
      sidebarExpr = next.sidebarExpr;
      hostI18nExpr = next.hostI18nExpr;
      thoughtExpr = next.thoughtExpr;
      inlineDiffExpr = next.inlineDiffExpr;
      periodicPickerExpr = next.periodicPickerExpr;
      homeStudioExpr = next.homeStudioExpr;
    },
  });

  async function apply(entry) {
    await syncNewDocumentScript(entry, 'scriptId', 'scriptSource', expr);
    const res = await entry.session.evaluate(expr);
    entry.sidebarHostVerified = Boolean(res && res.status === 'ok');
    if (res && res.status === 'skipped-non-host') {
      for (const [idKey, srcKey] of [
        ['scriptId', 'scriptSource'],
        ['omniScriptId', 'omniScriptSource'],
        ['sidebarScriptId', 'sidebarScriptSource'],
        ['hostI18nScriptId', 'hostI18nScriptSource'],
        ['thoughtScriptId', 'thoughtScriptSource'],
        ['inlineDiffScriptId', 'inlineDiffScriptSource'],
        ['periodicPickerScriptId', 'periodicPickerScriptSource'],
        ['mascotScriptId', 'mascotScriptSource'],
        ['homeStudioScriptId', 'homeStudioScriptSource'],
      ]) {
        await syncNewDocumentScript(entry, idKey, srcKey, '');
      }
      if (entry.sidebarBindingAdded && SIDEBAR_BINDING) {
        await entry.session.send('Runtime.removeBinding', { name: SIDEBAR_BINDING }).catch(() => {});
        entry.sidebarBindingAdded = false;
      }
      if (INLINE_DIFF_BINDING) {
        await entry.session.send('Runtime.removeBinding', { name: INLINE_DIFF_BINDING }).catch(() => {});
        entry.inlineDiffBindingAdded = false;
      }
      entry.thoughtMounted = false;
      entry.inlineDiffMounted = false;
      entry.inlineDiffSkipped = true;
      entry.lastInlineDiffHash = '';
      entry.homeStudioMounted = false;
      return res;
    }

    const cfgNow = typeof activeCdp.readConfig === 'function' ? activeCdp.readConfig() : readConfig();
    const omniEnabled = cfgNow?.omniModule !== 'off';
    const sidebarEnabled = cfgNow?.sidebarStudio === 'on';
    await syncNewDocumentScript(entry, 'omniScriptId', 'omniScriptSource', omniEnabled && omniExpr ? omniExpr : '');
    if (omniEnabled && omniExpr) {
      await entry.session.evaluate(omniExpr).catch(() => {});
    }

    await ensureSidebarBinding(entry.session, entry, cfgNow);
    await syncNewDocumentScript(entry, 'sidebarScriptId', 'sidebarScriptSource', sidebarEnabled && sidebarExpr ? sidebarExpr : '');
    if (sidebarEnabled && sidebarExpr) {
      await entry.session.evaluate(sidebarExpr).catch(() => {});
    }
    if (cfgNow?.hostLocalization === 'off') {
      await syncIsolatedHostI18nOnEntry(entry, true);
    }
    await syncNewDocumentScript(entry, 'hostI18nScriptId', 'hostI18nScriptSource', hostI18nExpr || '');
    if (hostI18nExpr) {
      await entry.session.evaluate(hostI18nExpr).catch(() => {});
    } else if (HOST_I18N_REMOVE_EXPRESSION) {
      await entry.session.evaluate(HOST_I18N_REMOVE_EXPRESSION).catch(() => {});
    }
    if (cfgNow?.hostLocalization !== 'off' && entry.isolatedHostI18nPaused) {
      await syncIsolatedHostI18nOnEntry(entry, false);
    }
    const hadThought = Boolean(entry.thoughtScriptId || entry.thoughtMounted);
    const thoughtEnabledNow = isThoughtEnabledForConfig(cfgNow, activeShouldEnableThought);
    await syncNewDocumentScript(entry, 'thoughtScriptId', 'thoughtScriptSource', thoughtExpr && thoughtEnabledNow ? thoughtExpr : '');
    if (thoughtExpr && thoughtEnabledNow) {
      const thRes = await entry.session.evaluate(thoughtExpr).catch(() => null);
      entry.thoughtMounted = Boolean(thRes && thRes.ok);
    } else {
      if (hadThought && activeThoughtRemoveExpression) {
        await entry.session.evaluate(activeThoughtRemoveExpression).catch(() => {});
      }
      entry.thoughtMounted = false;
    }
    const hadInlineDiff = Boolean(entry.inlineDiffScriptId || entry.inlineDiffMounted);
    if (inlineDiffExpr) {
      if (INLINE_DIFF_BINDING && !entry.inlineDiffBindingAdded) {
        await entry.session.send('Runtime.addBinding', { name: INLINE_DIFF_BINDING }).catch(() => {});
        entry.inlineDiffBindingAdded = true;
      }
      await syncNewDocumentScript(entry, 'inlineDiffScriptId', 'inlineDiffScriptSource', inlineDiffExpr);
      const idRes = await entry.session.evaluate(inlineDiffExpr).catch(() => null);
      const idHashMatch = /const targetHash = "([^"]+)"/.exec(inlineDiffExpr);
      const idSkipped = Boolean(idRes && typeof idRes.status === 'string' && idRes.status.startsWith('skipped-'));
      if (idRes && idRes.ok) {
        entry.inlineDiffMounted = true;
        entry.inlineDiffSkipped = false;
        entry.lastInlineDiffHash = idHashMatch ? idHashMatch[1] : inlineDiffExpr;
      } else if (idSkipped) {
        entry.inlineDiffMounted = false;
        entry.inlineDiffSkipped = true;
        entry.lastInlineDiffHash = idHashMatch ? idHashMatch[1] : inlineDiffExpr;
        if (idRes.status === 'skipped-non-host' && INLINE_DIFF_BINDING) {
          await entry.session.send('Runtime.removeBinding', { name: INLINE_DIFF_BINDING }).catch(() => {});
          entry.inlineDiffBindingAdded = false;
        }
      } else {
        entry.inlineDiffMounted = false;
        entry.inlineDiffSkipped = false;
        entry.lastInlineDiffHash = '';
      }
    } else {
      await syncNewDocumentScript(entry, 'inlineDiffScriptId', 'inlineDiffScriptSource', '');
      if (hadInlineDiff && activeInlineDiffRemoveExpression) {
        await entry.session.evaluate(activeInlineDiffRemoveExpression).catch(() => {});
      }
      entry.inlineDiffMounted = false;
      entry.inlineDiffSkipped = false;
      entry.lastInlineDiffHash = '';
    }
    const hadPeriodicPicker = Boolean(entry.periodicPickerScriptId || entry.periodicPickerMounted);
    await syncNewDocumentScript(entry, 'periodicPickerScriptId', 'periodicPickerScriptSource', periodicPickerExpr || '');
    if (periodicPickerExpr) {
      const ppEvalRes = await entry.session.evaluate(periodicPickerExpr).catch(() => null);
      if (ppEvalRes && ppEvalRes.ok) entry.periodicPickerMounted = true;
    } else if (
      hadPeriodicPicker &&
      (typeof activeCdp.shouldEnablePeriodicPicker !== 'function' || !activeCdp.shouldEnablePeriodicPicker(cfgNow)) &&
      PERIODIC_PICKER_REMOVE_EXPRESSION
    ) {
      await entry.session.evaluate(PERIODIC_PICKER_REMOVE_EXPRESSION).catch(() => {});
      entry.periodicPickerMounted = false;
    } else if (!periodicPickerExpr) {
      entry.periodicPickerMounted = false;
    }
    const hadMascot = Boolean(entry.mascotScriptId || entry.mascotMounted);
    const mascotEnabledNow = typeof activeCdp.shouldEnableMascot === 'function' ? activeCdp.shouldEnableMascot(cfgNow) : cfgNow?.mascot !== 'off';
    const mascotExprNow =
      mascotEnabledNow && typeof activeCdp.buildMascotChannelExpression === 'function'
        ? activeCdp.buildMascotChannelExpression(cfgNow, PERIODIC_PICKER_CACHE_OPTS)
        : '';
    await syncNewDocumentScript(entry, 'mascotScriptId', 'mascotScriptSource', mascotExprNow);
    if (mascotExprNow) {
      const mEval = await entry.session.evaluate(mascotExprNow).catch(() => null);
      if (mEval && mEval.ok) entry.mascotMounted = true;
    } else if (!mascotEnabledNow && hadMascot && MASCOT_REMOVE_EXPRESSION) {
      await entry.session.evaluate(MASCOT_REMOVE_EXPRESSION).catch(() => {});
      entry.mascotMounted = false;
    }
    const hadHomeStudio = Boolean(entry.homeStudioScriptId || entry.homeStudioMounted);
    const homeStudioEnabledNow =
      typeof activeCdp.shouldEnableHomeStudio === 'function'
        ? activeCdp.shouldEnableHomeStudio(cfgNow)
        : (cfgNow?.homeLayout || cfgNow?.homeMode || 'studio') === 'studio';
    const homeStudioExprNow =
      homeStudioEnabledNow && typeof activeCdp.buildHomeStudioChannelExpression === 'function'
        ? homeStudioExpr || activeCdp.buildHomeStudioChannelExpression(cfgNow, PERIODIC_PICKER_CACHE_OPTS)
        : '';
    await syncNewDocumentScript(entry, 'homeStudioScriptId', 'homeStudioScriptSource', homeStudioExprNow);
    if (homeStudioExprNow) {
      const hsEval = await entry.session.evaluate(homeStudioExprNow).catch(() => null);
      if (hsEval && hsEval.ok) entry.homeStudioMounted = true;
    } else if (!homeStudioEnabledNow && hadHomeStudio && HOME_STUDIO_REMOVE_EXPRESSION) {
      await entry.session.evaluate(HOME_STUDIO_REMOVE_EXPRESSION).catch(() => {});
      entry.homeStudioMounted = false;
    }
    return res;
  }

  async function attach(page) {
    if (!isEligibleTarget(page)) return;
    attached.set(page.id, null);
    try {
      const session = await CdpSession.connect(page.webSocketDebuggerUrl);
      const entry = {
        session,
        scriptId: null,
        omniScriptId: null,
        sidebarScriptId: null,
        sidebarBindingAdded: false,
        sidebarBindingPending: null,
        hostI18nScriptId: null,
        thoughtScriptId: null,
        thoughtMounted: false,
        inlineDiffScriptId: null,
        inlineDiffBindingAdded: false,
        inlineDiffMounted: false,
        inlineDiffSkipped: false,
        lastInlineDiffHash: '',
        periodicPickerScriptId: null,
        periodicPickerMounted: false,
        mascotScriptId: null,
        mascotMounted: false,
        homeStudioScriptId: null,
        homeStudioMounted: false,
        docGen: 0,
        mainFrameId: null,
        hasFrameTree: false,
        sidebarHostVerified: false,
        contextFrames: new Map(),
        pendingAckEpoch: 0,
      };
      attached.set(page.id, entry);
      session.onClose = () => {
        attached.delete(page.id);
        log(`[-] 窗口已关闭: ${shortTitle(page)}`);
      };
      session.on('Runtime.executionContextCreated', (params) => {
        const ctx = params?.context;
        if (!ctx || typeof ctx.id !== 'number') return;
        const aux = ctx.auxData && typeof ctx.auxData === 'object' ? ctx.auxData : {};
        entry.contextFrames.set(ctx.id, {
          frameId: typeof aux.frameId === 'string' ? aux.frameId : '',
          isDefault: aux.isDefault === true,
          type: typeof aux.type === 'string' ? aux.type : 'default',
          docGen: entry.docGen,
        });
      });
      session.on('Runtime.executionContextDestroyed', (params) => {
        if (typeof params?.executionContextId === 'number') entry.contextFrames.delete(params.executionContextId);
      });
      session.on('Runtime.executionContextsCleared', () => {
        entry.contextFrames.clear();
        entry.docGen += 1;
        entry.pendingAckEpoch = 0;
        entry.sidebarHostVerified = false;
        entry.inlineDiffSkipped = false;
      });
      session.on('Page.frameNavigated', (params) => {
        const frame = params?.frame;
        if (frame && !frame.parentId && typeof frame.id === 'string' && frame.id) {
          entry.mainFrameId = frame.id;
          entry.hasFrameTree = true;
          entry.docGen += 1;
          entry.pendingAckEpoch = 0;
          entry.sidebarHostVerified = false;
          entry.inlineDiffSkipped = false;
        }
      });
      await session.send('Page.enable');
      const ft = await session.send('Page.getFrameTree', {}, 2000).catch(() => null);
      const topFrameId = ft?.frameTree?.frame?.id;
      if (typeof topFrameId === 'string' && topFrameId) {
        entry.mainFrameId = topFrameId;
        entry.hasFrameTree = true;
      }
      session.on('Runtime.bindingCalled', async ({ name, payload, executionContextId }) => {
        if (!isTrustedMainFrameContext(entry, executionContextId)) return;
        if (name === OMNI_BINDING && omniServer) {
          if (typeof payload !== 'string' || payload.length > 65536) return;
          let parsed;
          try {
            parsed = JSON.parse(payload);
          } catch {
            return;
          }
          const reqId = parsed && Number.isSafeInteger(parsed.id) ? parsed.id : null;
          if (reqId === null) return;
          const action = typeof parsed.action === 'string' ? parsed.action : '';
          const mergedParams = {
            ...parsed,
            ...(parsed.params && typeof parsed.params === 'object' ? parsed.params : {}),
            ...(parsed.input && typeof parsed.input === 'object' ? parsed.input : {}),
            ...(parsed.payload && typeof parsed.payload === 'object' ? parsed.payload : {}),
          };
          let result;
          try {
            result = await omniServer.handleRpcAction(action, mergedParams);
          } catch (err) {
            result = { ok: false, error: sanitizeSecretText(err && err.message ? err.message : err) };
          }
          if (!session.closed) {
            const safeId = Number(reqId) | 0;
            const jsonRes = serializeJsonForEval(result);
            const resolveExpr = `(() => { const r = ${jsonRes}; const b = window.__agPrismOmniBridge; if (b && typeof b.resolve === 'function') b.resolve(${safeId}, r); if (typeof window.__agPrismOmniResolve === 'function' && (!b || window.__agPrismOmniResolve !== b.resolve)) window.__agPrismOmniResolve(${safeId}, r); })()`;
            const evalParams = { expression: resolveExpr, returnByValue: true };
            if (executionContextId) evalParams.contextId = executionContextId;
            await session.send('Runtime.evaluate', evalParams).catch(() => {});
          }
          return;
        }
        if (name === SIDEBAR_BINDING) {
          const context = entry.contextFrames?.get(executionContextId);
          const isCurrentHost = () =>
            !session.closed &&
            entry.sidebarHostVerified === true &&
            context?.isDefault === true &&
            context.type === 'default' &&
            Boolean(entry.mainFrameId) &&
            context.frameId === entry.mainFrameId &&
            entry.contextFrames.get(executionContextId) === context;
          const MAX_RPC_BYTES = 131072;
          const MAX_SPARK_IMPORT_BYTES = 12 * 1024 * 1024;
          const payloadBytes = typeof payload === 'string' ? Buffer.byteLength(payload, 'utf8') : Infinity;
          if (!isCurrentHost() || typeof payload !== 'string' || payloadBytes > MAX_SPARK_IMPORT_BYTES) return;
          let parsed;
          try {
            parsed = JSON.parse(payload);
          } catch {
            return;
          }
          const reqId = parsed && Number.isSafeInteger(parsed.id) && parsed.id >= 1 ? parsed.id : null;
          if (reqId === null) return;
          if (parsed.action !== 'import-spark-file' && payloadBytes > MAX_RPC_BYTES) return;
          const { id: _transportId, input: _transportCopy, ...request } = parsed;
          let result;
          if (readConfig()?.sidebarStudio !== 'on') {
            result = { ok: false, error: 'Chat Beta is disabled' };
          } else {
            try {
              if (!sidebarService) {
                result = { ok: false, error: { code: 'CAPABILITY_UNAVAILABLE', message: 'SidebarStudioService unavailable', retryable: true } };
              } else if (typeof sidebarService.handleRpc === 'function') {
                result = await sidebarService.handleRpc(request);
              } else {
                result = { ok: false, error: { code: 'CAPABILITY_UNAVAILABLE', message: 'SidebarStudioService missing v2 handleRpc' } };
              }
            } catch {
              result = { ok: false, error: { code: 'CAPABILITY_UNAVAILABLE', message: 'Sidebar Studio service unavailable', retryable: true } };
            }
          }
          if (isCurrentHost()) {
            const jsonRes = serializeJsonForEval(result);
            const resolveExpr = `(() => { const r = ${jsonRes}; const b = window.__agPrismSidebarBridge; if (b && typeof b.resolve === 'function') b.resolve(${reqId}, r); if (typeof window.__agPrismSidebarResolve === 'function' && (!b || window.__agPrismSidebarResolve !== b.resolve)) window.__agPrismSidebarResolve(${reqId}, r); })()`;
            const evalParams = { expression: resolveExpr, returnByValue: true };
            if (executionContextId) evalParams.contextId = executionContextId;
            await session.send('Runtime.evaluate', evalParams).catch(() => {});
          }
          return;
        }
        if (name === INLINE_DIFF_BINDING) {
          const context = typeof executionContextId === 'number' ? entry.contextFrames?.get(executionContextId) : undefined;
          const expectedDocGen = entry.docGen;
          const isCurrentContext = () =>
            !session.closed &&
            entry.sidebarHostVerified === true &&
            isTrustedMainFrameContext(entry, executionContextId) &&
            Boolean(context) &&
            entry.contextFrames.get(executionContextId) === context &&
            entry.docGen === expectedDocGen &&
            context.docGen === entry.docGen;
          if (!isCurrentContext()) return;
          if (typeof payload !== 'string') return;
          if (payload.length > INLINE_DIFF_MAX_PAYLOAD_BYTES) return;
          if (Buffer.byteLength(payload, 'utf8') > INLINE_DIFF_MAX_PAYLOAD_BYTES) return;
          let parsed;
          try {
            parsed = JSON.parse(payload);
          } catch {
            return;
          }
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
          if (!Number.isSafeInteger(parsed.id) || parsed.id < 0) return;
          if (parsed.action !== 'readInlineDiff') return;
          if (typeof parsed.uri !== 'string' || parsed.uri.length > INLINE_DIFF_MAX_URI_LENGTH) return;
          const reqId = serializeJsonForEval(Math.trunc(Number(parsed.id)));
          const hints =
            parsed.hints && typeof parsed.hints === 'object' && !Array.isArray(parsed.hints)
              ? {
                  additions: Number.isSafeInteger(parsed.hints.additions) && parsed.hints.additions >= 0 ? parsed.hints.additions : 0,
                  deletions: Number.isSafeInteger(parsed.hints.deletions) && parsed.hints.deletions >= 0 ? parsed.hints.deletions : 0,
                }
              : undefined;
          let resp;
          try {
            const reader = await loadReadSafeInlineDiff();
            resp = reader ? await reader(parsed.uri, hints ? { hints } : {}) : { ok: false, error: 'unavailable' };
          } catch {
            resp = { ok: false, error: 'internal_error' };
          }
          if (isCurrentContext()) {
            const resolveExpr = `window.__agPrismInlineDiffResolve?.(${reqId}, ${serializeJsonForEval(resp)})`;
            await session
              .send('Runtime.evaluate', {
                expression: resolveExpr,
                contextId: executionContextId,
                returnByValue: true,
              })
              .catch(() => {});
          }
          return;
        }
        if (name !== SETTING_BINDING && name !== LEGACY_SETTING_BINDING) return;
        try {
          const parsed = JSON.parse(payload);
          if (parsed && parsed.action === 'request-settings-panel') {
            if (typeof activeCdp.buildSettingsChannelExpression === 'function') {
              const sExpr = activeCdp.buildSettingsChannelExpression(null, PERIODIC_PICKER_CACHE_OPTS);
              if (sExpr) {
                const evalParams = { expression: sExpr, returnByValue: true };
                if (typeof executionContextId === 'number' && executionContextId > 0) evalParams.contextId = executionContextId;
                await entry.session.send('Runtime.evaluate', evalParams).catch(() => {});
              }
            }
            return;
          }
          let changed = false;
          if (parsed && parsed.action === 'patch-batch' && parsed.entries && typeof parsed.entries === 'object') {
            selfConfigWriteUntil = Date.now() + 650;
            if (updateConfigBatch(parsed.entries)) {
              changed = true;
              log(`[⚙] 批量设置已保存: ${Object.keys(parsed.entries).join(', ')}`);
            }
          } else if (parsed) {
            selfConfigWriteUntil = Date.now() + 650;
            if (updateConfigSetting(parsed.key, parsed.value)) {
              changed = true;
              log(`[⚙] 设置已保存: ${parsed.key} = ${JSON.stringify(parsed.value)}`);
            }
          }
          if (changed) {
            if (parsed && Number.isSafeInteger(parsed.clientEpoch) && parsed.clientEpoch > 0) {
              entry.pendingAckEpoch = parsed.clientEpoch;
            }
            await broadcastFastConfigRefresh();
          }
        } catch {}
      });
      await session.send('Runtime.enable');
      await session.send('Runtime.addBinding', { name: SETTING_BINDING });
      await session.send('Runtime.addBinding', { name: LEGACY_SETTING_BINDING }).catch(() => {});
      if (OMNI_BINDING) {
        await session.send('Runtime.addBinding', { name: OMNI_BINDING }).catch(() => {});
      }
      if (INLINE_DIFF_BINDING) {
        await session.send('Runtime.addBinding', { name: INLINE_DIFF_BINDING }).catch(() => {});
        entry.inlineDiffBindingAdded = true;
      }
      await ensureSidebarBinding(session, entry, readConfig());
      const res = await apply(entry);
      log(`[✓] 已注入 obsidian-prism: ${shortTitle(page)} (${res.status})`);
    } catch (err) {
      const entry = attached.get(page.id);
      if (entry) {
        try {
          if (entry.scriptId) await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.scriptId });
          if (entry.omniScriptId) await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.omniScriptId });
          if (entry.sidebarScriptId) await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.sidebarScriptId });
          if (entry.hostI18nScriptId) await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.hostI18nScriptId });
          if (entry.thoughtScriptId) await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.thoughtScriptId });
          if (entry.inlineDiffScriptId) await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.inlineDiffScriptId });
          if (entry.periodicPickerScriptId) await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.periodicPickerScriptId });
          if (entry.mascotScriptId) await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.mascotScriptId });
          if (entry.homeStudioScriptId) await entry.session.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.homeStudioScriptId });
        } catch {}
        entry.session.close();
      }
      attached.delete(page.id);
      log(`[!] 注入失败，稍后重试: ${shortTitle(page)} — ${err.message}`);
    }
  }

  let busy = false;
  let lastPort = null;
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const port = readPort();
      if (!port) return;
      let pages;
      try {
        pages = await listPages(port);
      } catch {
        return;
      }
      if (port !== lastPort) {
        log(`[+] 连接到调试端口 ${port}`);
        lastPort = port;
      }
      await Promise.all(pages.filter((p) => !attached.has(p.id)).map(attach));
    } finally {
      busy = false;
    }
  }

  const WATCH_IGNORE_DIRS = new Set(['.git', 'node_modules', 'test', 'workbench', 'dist', 'docs']);
  let reloadTimer = null;
  fs.watch(__dirname, { recursive: true }, (_, filename) => {
    const rel = filename ? String(filename) : '';
    const segments = rel ? rel.split(/[\\/]+/).filter(Boolean) : [];
    if (segments.some((seg) => WATCH_IGNORE_DIRS.has(seg))) return;
    const base = rel ? path.basename(rel) : '';
    if (!base || !/\.(css|c?js|mjs|json)$/i.test(base) || base.startsWith('.')) return;
    if (base === 'watch.log' || base === 'daemon.log') return;
    if (base === 'config.json' && Date.now() < selfConfigWriteUntil) return;
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(async () => {
      try {
        delete require.cache[require.resolve('./cdp')];
        const freshCdp = require('./cdp');
        activeCdp = freshCdp;
        const freshCfg = typeof freshCdp.readConfig === 'function' ? freshCdp.readConfig() : readConfig();
        expr = freshCdp.buildInjectExpression();
        omniExpr =
          freshCfg?.omniModule !== 'off' && typeof freshCdp.buildOmniClientExpression === 'function'
            ? freshCdp.buildOmniClientExpression(omniServer ? omniServer.getServerInfo() : null)
            : '';
        sidebarExpr =
          freshCfg?.sidebarStudio === 'on' && typeof freshCdp.buildSidebarStudioExpression === 'function'
            ? freshCdp.buildSidebarStudioExpression({ binding: SIDEBAR_BINDING, serviceReady: Boolean(sidebarService) })
            : '';
        hostI18nExpr =
          typeof freshCdp.buildHostI18nExpression === 'function'
            ? freshCdp.buildHostI18nExpression()
            : '';
        activeShouldEnableThought = freshCdp.shouldEnableThought;
        activeBuildThoughtExpression = freshCdp.buildThoughtExpression;
        activeThoughtRemoveExpression = freshCdp.THOUGHT_REMOVE_EXPRESSION || FALLBACK_THOUGHT_REMOVE_EXPRESSION;
        thoughtExpr =
          isThoughtEnabledForConfig(freshCfg, activeShouldEnableThought) && typeof activeBuildThoughtExpression === 'function'
            ? activeBuildThoughtExpression(freshCfg)
            : '';
        activeBuildInlineDiffExpression = freshCdp.buildInlineDiffInjectExpression;
        activeInlineDiffRemoveExpression = freshCdp.INLINE_DIFF_REMOVE_EXPRESSION || FALLBACK_INLINE_DIFF_REMOVE_EXPRESSION;
        inlineDiffExpr =
          typeof activeBuildInlineDiffExpression === 'function'
            ? activeBuildInlineDiffExpression(freshCfg)
            : '';
        periodicPickerExpr =
          typeof freshCdp.buildPeriodicPickerExpression === 'function'
            ? freshCdp.buildPeriodicPickerExpression(freshCfg, PERIODIC_PICKER_CACHE_OPTS)
            : '';
        homeStudioExpr =
          (typeof freshCdp.shouldEnableHomeStudio === 'function' ? freshCdp.shouldEnableHomeStudio(freshCfg) : (freshCfg?.homeLayout || freshCfg?.homeMode || 'studio') === 'studio') &&
          typeof freshCdp.buildHomeStudioChannelExpression === 'function'
            ? freshCdp.buildHomeStudioChannelExpression(freshCfg, PERIODIC_PICKER_CACHE_OPTS)
            : '';
      } catch (err) {
        log(`[!] 读取文件失败: ${err.message}`);
        return;
      }
      let n = 0;
      for (const entry of attached.values()) {
        if (!entry) continue;
        try {
          await apply(entry);
          n++;
        } catch {}
      }
      log(`[↻] ${filename} 已变更，已热更新 ${n} 个窗口`);
    }, 180);
  });

  if (WATCH) {
    process.on('uncaughtException', (err) => {
      log(`[!] 未捕获异常: ${err && err.stack ? err.stack : err}`);
    });
    process.on('unhandledRejection', (err) => {
      log(`[!] 未处理 Promise 拒绝: ${err && err.stack ? err.stack : err}`);
    });
  }

  await tick();
  setInterval(tick, 2000);
}

module.exports = {
  injectOnce,
  watch,
  updateConfigBatch,
  updateConfigSetting,
  _createFastConfigRefreshBroadcaster: createFastConfigRefreshBroadcaster,
};

if (require.main === module) {
  (WATCH ? watch() : injectOnce()).catch((err) => {
    console.error(`[✗] ${err.message}`);
    process.exit(1);
  });
}
