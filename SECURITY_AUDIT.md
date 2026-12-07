# SECURITY_AUDIT.md — the-profile-2 (Arush Shakya 3D WebGL Atrium portfolio)

**Auditor:** Cline:Vanguard (AppSec & Threat Auditor)
**Project:** the-profile-2 — static 3D WebGL portfolio, vanilla ES-module bundles in `assets/`, `portfolio.config.json` single source of truth, `scripts/apply-config.mjs` generator, `serve.py` local preview on `127.0.0.1:8779`
**Deploy target:** static hosting (GitHub Pages / Vercel / Netlify / Cloudflare Pages)
**Date:** 2026-12-07
**Deliverables only:** this file + HANDOVER.md Latest Logs entry. No existing file was modified.

---

## 1. Scope & methodology

**In scope:** `portfolio.config.json`, `assets/index-D3k1s_9w.js`, `assets/About-CHn09sC2.js`, `assets/Scene-DuX0sTx-.js`, `assets/Project.shell-CvWw6I06.js`, `assets/Project-CvOlLtt1.js`, `assets/open-cGAbFpT_.js`, `assets/about-Ch_2PEua.js`, `assets/index-DgX0vfvg.css`, `index.html`, `favicon.svg`, `projects/Bynar logo.svg`, `sitemap.xml`, `robots.txt`, `serve.py`, `scripts/apply-config.mjs`, `tests/portfolio.test.mjs`.

**Out of scope (per SPEC §6, untouched):** `media/*` (stock demo videos), `models/atrium/*`, `fonts/*`, `projects/*.bin`, `apple-touch-icon.png`, `AI_PROMPT.md`, `LICENSE`, `README.md`.

**Method:** static review of all source/config/SVG/SEO files; minified-bundle greps for `innerHTML`, `eval`, `new Function`, timers, `fetch`, `WebSocket`, `EventSource`, `localStorage`/`sessionStorage`, `location.*`, `URLSearchParams`, `window.open`, remote URLs, secret-like tokens, `document.write`, `document.domain`, service-worker registration, `__html`/`dangerouslySetInnerHTML`; SVG payload scan (`script`, `foreignObject`, `onload`, `onerror`, `xlink`); serve.py traversal/host-header review; runtime verification via `node --test tests/` (7/7 pass, incl. live `serve.py` HTTP 200 on `/`, `/about`, `/work/*`, `/sitemap.xml`, `/robots.txt`, `/favicon.svg`, assets, media, fonts).

---

## 2. Findings table

| ID | Severity | File:location | Description | Recommendation | Status |
|----|----------|---------------|-------------|----------------|--------|
| F-01 | LOW | `assets/index-D3k1s_9w.js` — `ji()`, `Pi(e={debug:!0},t)`, `xo.start()` | Bundle embeds `@vercel/analytics` code. `xo.start()` calls `Pi()` which, when `Ci()` (browser) is true, appends `<script defer src="https://va.vercel-scripts.com/v1/script.debug.js">` to `document.head` (deduped via `script[src*="..."]`); `Fi()` (`track`) sends client-side events (`Room Ready` load timing, `Outbound` link hostnames) once `window.va` exists. Third-party script injection + telemetry beacons to Vercel; SRI not applicable to dynamic injection. Contradicts the site's advertised "zero telemetry" engineering standard. No PII/credentials observed exfiltrated. | Remove `@vercel/analytics` from the bundle to honor the zero-telemetry claim, or gate it behind an explicit opt-in and document the third-party endpoint. | Non-blocking (LOW) |
| F-02 | N/A (by design) | `portfolio.config.json`; `assets/index-D3k1s_9w.js` (`Io=`, `Lo=`, `mf=`, `timeZone:`, `children:`); `assets/About-CHn09sC2.js` (`var h={...}`, `email:`); `index.html` `<title>`; `sitemap.xml`; `robots.txt`; `favicon.svg` | Public PII intentionally ships: name (Arush Shakya), role, location "Agra, India", timezone, email `agiprogrammer@gmail.com` (owner-stated intentional, public contact), GitHub `github.com/agiprogrammerch`, Class 11 / SilverZone Olympiad / B.Tech 2028 / VivoBook hardware baseline. All fields come from `portfolio.config.json` and are `JSON.stringify`'d into the bundles. No unexpected leakage beyond the owner's chosen profile was found. | None — confirm owner consent to public publication before deploy (email is intentionally public per SPEC §2). | Verified intentional — PASS |
| F-03 | LOW | `serve.py:7-14` | Dev server based on `SimpleHTTPRequestHandler`: (a) default directory listing for directory URLs without `index.html`; (b) SPA fallback rewrites `self.path` to `/index.html` when no extension present; (c) `translate_path` applies `posixpath.normpath`, neutralizing `/../` traversal (cannot escape `ROOT`); (d) no Host-header usage, so no host-header injection. Binds `127.0.0.1` only — unreachable from outside localhost. Risk: shipping `serve.py` to production or rebinding to `0.0.0.0` would expose directory listing + an unhardened dev server. | Do not ship `serve.py` to production; deploy the static root to a static host with SPA fallback. Keep `127.0.0.1` binding. Document dev-only status. | Mitigated by design (local-only) |
| F-04 | PASS | `assets/index-D3k1s_9w.js` (2 occurrences) | `innerHTML` occurs exactly twice, both React DOM internals from the build toolchain: (1) `createElement('div'); o.innerHTML='<script></script>'` for script-element creation; (2) `dangerouslySetInnerHTML`/`__html` setter guard. No app code renders config strings via `innerHTML`; text is rendered via `textContent`/DOM APIs. Config-injected strings (`Arush Shakya`, project descriptions, etc.) cannot execute as HTML/JS. | None. | Verified — PASS |
| F-05 | PASS | `favicon.svg`; `projects/Bynar logo.svg` | Both SVGs contain only `<svg>`, `<title>`, `<style>`, `<path>` elements. No `<script>`, `<foreignObject>`, inline event handlers (`onload`/`onerror`), or `xlink:` payloads. SVG `<title>` values (`agiprogrammerch.github.io`) come from `identity.domain` only. | None. | Verified — PASS |
| F-06 | PASS | `assets/index-D3k1s_9w.js` | No `eval(` / `new Function(` anywhere. `URLSearchParams(window.location.search)` is used solely for local debug toggles (`off`, `tier`, `dpr`, `wire`, `reveal`, `fps`, `gov`) and stripping `utm_*`/`ref`/`fbclid`/`gclid` params; `new URL(e).hostname` is used only client-side for outbound-link tracking. No query/fragment value is reflected into the DOM; no `location.href = <user input>` outside React Router internals. `/work/<slug>` is static SPA routing (slot ids frozen: btq/shield-tower/bynar/map). | None. | Verified — PASS |
| F-07 | LOW | Bundles + `index.html` | Runtime external resource inventory: all loads are local — `/fonts/*.woff2` (preload + CSS `url()`), `/models/atrium/scene.glb` + vegetation GLBs/lightmaps via Three.js `FileLoader`/`ImageBitmapLoader` `fetch()` of relative paths, `/media/<slot>/s1.*` mp4/webm/webp, `/projects/*.bin` point clouds. No Google Fonts/CDN script loads at runtime. Bundle source contains references to `github.com/agiprogrammerch/*` (outbound user links, opened on click) and `https://va.vercel-scripts.com/v1/script.debug.js` (telemetry — see F-01). `index.html` script/link tags carry `crossorigin` but no `integrity` (SRI is not supported for ES module scripts; noted). No third-party beacons/telemetry other than F-01. | Remove F-01 telemetry to fully satisfy "zero telemetry"; otherwise no change. SRI not applicable to module scripts. | Verified — factual |
| F-08 | PASS | `sitemap.xml`; `robots.txt` | Origin `https://agiprogrammerch.github.io` correct and consistent across both files (matches `identity.domain`; no CNAME/custom domain in repo). Sitemap has exactly 6 `<url>` entries (`/`, `/about`, `/work/btq`, `/work/shield-tower`, `/work/bynar`, `/work/map`) — no wrong-origin or open-redirect vectors. `robots.txt`: `User-agent: *`, `Allow: /`, `Sitemap: https://agiprogrammerch.github.io/sitemap.xml` — intentionally permissive for SEO. | None. If a custom domain is added later, update `identity.domain` and re-run `apply-config.mjs`. | Verified — PASS |
| F-09 | INFO | `media/btq/`, `media/shield-tower/`, `media/bynar/`, `media/map/` | Demo videos (`s1/s2` mp4/webm/webp) are the template's stock showcase content, not the owner's real project demos. Content-authenticity issue, not a security vulnerability. | Replace `media/*` with the owner's real demos before shipping the public portfolio. | Non-blocking (disclosure) |
| F-10 | INFO | `index.html:18` | HTML module-preloads `/assets/about-Ch_2PEua.js` (lowercase) which exists on disk but is never rewritten by `apply-config.mjs` (that script targets the `About-` prefix = `About-CHn09sC2.js`). Stale duplicate animation-preset asset; contains no PII or secrets. Pre-existing quirk documented in SPEC §9. | Hygiene only: align or remove the stale preload/asset before next build. | Non-blocking (disclosure) |

---

## 3. Explicit answers to audit items

**1. Identity/PII exposure:** The public bundle + SEO files ship exactly the owner's chosen profile (name, role, Agra India, Asia/Kolkata, public email `agiprogrammer@gmail.com`, GitHub profile, Class 11 / SilverZone / B.Tech 2028 / VivoBook hardware baseline). All originate from `portfolio.config.json` and are injected as `JSON.stringify`'d strings. No unexpected leakage beyond the profile was found. Exposure is intentional; the email is intentionally public per SPEC §2. **Answer: intentional, non-sensitive, no unexpected leakage.**

**2. serve.py:** `SimpleHTTPRequestHandler` on `127.0.0.1` only. `/../` traversal is neutralized by `translate_path` → `posixpath.normpath` (cannot escape `ROOT`). The SPA fallback rewrites only extensionless missing paths to `/index.html`. No Host-header is used, so no host-header injection. Default directory listing exists for directory URLs without `index.html`. It is local-only by design; the deployment risk is that `serve.py` must never be shipped to production or rebound to `0.0.0.0` — static hosting with SPA fallback should be used instead. **Answer: safe as dev-only; do not production-ship.**

**3. Injections/XSS:** `innerHTML` occurs only in React DOM internals (2 sites in the index bundle); no app-side `innerHTML`; config strings render via `textContent`/DOM APIs. `eval`/`new Function` are absent; dangerous sinks are not reachable with user input. URL params are consumed only for local debug toggles and utm-param stripping. `favicon.svg` and `projects/Bynar logo.svg` contain no `<script>`, `<foreignObject>`, or event handlers. **Answer: no XSS/injection surface from config or user input.**

**4. `assets/*.js`:** No hardcoded secrets, tokens, or API keys (secret-like hits were React `password:!0` contentEditable checks and Three.js `LoadingManager` tokens). No debug endpoints. `fetch()` is used only for local asset loading (GLB, textures, images) and React Router route data. No `window.open`. No terminal or URL-param command execution. **Answer: clean.**

**5. Dependency/supply chain:** Runtime loads are exclusively local (fonts, Three.js scene/models, media, point clouds). No Google Fonts, no CDN scripts, no SRI needed for ES modules. `index.html` uses `crossorigin` on all external-tagged tags but all targets are same-origin `/` paths. Third-party references in bundle source: `github.com` outbound links (user-clicked only) and `https://va.vercel-scripts.com/v1/script.debug.js` telemetry script (F-01). No third-party beacons/telemetry otherwise; the template is otherwise zero-telemetry as designed. **Answer: low supply-chain surface; F-01 is the only third-party network call.**

**6. Generated SEO files:** Origin `https://agiprogrammerch.github.io` is correct and consistent; no open redirect or wrong-origin issue. `robots.txt` is intentionally permissive (`Allow: /`) for SEO, with an accurate sitemap line. **Answer: no issue.**

**7. media/ demo videos:** Stock template placeholder content (btq/shield-tower/bynar/map showcases), not the owner's real demos. **Answer: content-authenticity disclosure only, not a vulnerability.**

---

## 4. Conclusion

**Verdict: PASS** (a CONDITIONAL PASS is not required — zero CRITICAL/HIGH findings).

- CRITICAL: 0 | HIGH: 0 | MEDIUM: 0 | LOW: F-01 (third-party Vercel telemetry script injection — contradicts the zero-telemetry claim; non-blocking)
- INFO/PASS: F-02 (intentional public PII), F-03 (dev server local-only), F-04 (React-only `innerHTML`), F-05 (clean SVGs), F-06 (no injection sinks), F-07 (local-only runtime resources), F-08 (correct SEO origin), F-09 (stock demo videos disclosure), F-10 (stale preload asset hygiene)

All acceptance checks in `tests/portfolio.test.mjs` pass (7/7), including the live `serve.py` HTTP 200 check on all routes. No blocking findings exist.

**Routing:** No CRITICAL/HIGH → `NEXT_DESK: Cline:Scribe`; Current Stage: `5-Audit & Docs`.

Finding IDs referenced in HANDOVER.md: **F-01 (LOW)**; all other items PASS / INFO.

---

## 5. Addendum — Python-free Vercel conversion (2026-12-07)

Scope of this addendum: the deployment-surface change — `serve.py` deleted, `server.mjs` added (zero-dep Node 20 local dev server, `node server.mjs [port]`, default 8779, binds 127.0.0.1), `vercel.json` added (SPA rewrite + cache headers, no build/functions/env/redirect/auth), `package.json` added (private, `dev`/`test` scripts only, zero dependencies), `portfolio.config.json` `identity.domain` retargeted to `arush-shakya-2.vercel.app` with `sitemap.xml`, `robots.txt`, `favicon.svg` regenerated on that origin, and `tests/portfolio.test.mjs` migrated from `python3 serve.py` to `node server.mjs` (13 subtests).

### Findings table (addendum)

| ID | Severity | File:location | Description | Recommendation | Status |
|----|----------|---------------|-------------|----------------|--------|
| F-11 | MEDIUM | `server.mjs:116` | Symlink escape: `fs.statSync` follows symlinks without `fs.realpathSync` resolution, so a symlink inside `ROOT` pointing outside the tree would be served and leak files outside the document root. | Use `fs.realpathSync(filePath)` and re-check the `ROOT` prefix, or reject symlinks outright. Accepted risk for a localhost-only dev tool; document it. | NEW — accepted (dev-only, localhost) |
| F-12 | MEDIUM | `server.mjs:116-117, 160-168` | TOCTOU: window between `fs.statSync` and `fs.createReadStream`; a file could be replaced between stat and stream open, with `Content-Length`/Range computed on the stale stat. | Open via `fs.openSync` + `fs.fstatSync` + `fs.createReadStream({fd})`, or accept as dev-only risk. | NEW — accepted (dev-only, localhost) |
| F-13 | INFO | `server.mjs:49-62` | Path traversal via raw socket: HTTP clients normalize `%2e%2e` before it reaches the server, so only a raw TCP client can deliver encoded traversal payloads; the server's `decodeURIComponent` + `path.normalize` + `ROOT` prefix check + null-byte rejection blocks it (raw-socket tests `/%2e%2e/%2e%2e/etc/passwd` and `/../` both return 404). | None — verified mitigated by raw-socket test. | Verified — PASS |
| F-14 | PASS | `server.mjs:105-109` | Method handling: only `GET`/`HEAD` allowed; every other method returns 405. No method-confusion or unsafe-method exposure. | None. | Verified — PASS |
| F-15 | PASS | `server.mjs:80-103, 155-169` | Range/206 correctness: single `bytes=start-end` parsing; `Content-Range: bytes start-end/size` and `Content-Length: <range length>` set on 206; multi-range ignored; malformed range tolerated (full body served); `Accept-Ranges: bytes` advertised. No user input reflected into headers. | None. | Verified — PASS |
| F-16 | PASS | `server.mjs:105-109` | Header injection: response headers are static literals; no user-controlled value is written into any header (`req.url` feeds path resolution only). | None. | Verified — PASS |
| F-17 | PASS | `server.mjs:114-119, 161-163, 171-177` | Error-path leakage: all `fs`/stream failures are caught and answered with generic `404`/`500` `text/plain` bodies; no stack traces or file-system details reach clients. | None. | Verified — PASS |
| F-18 | LOW | `server.mjs:21` | DoS exposure: single-threaded dev server bound to `127.0.0.1` only — unreachable from outside the host, so external amplification/DoS surface is nil. | Keep `127.0.0.1` binding; never ship to production or rebind to `0.0.0.0`. | Mitigated by design |
| F-19 | PASS | `vercel.json:2-3` | Rewrite ordering: Vercel serves existing static files before applying the catch-all `/(.*)` → `/index.html` rewrite, so `/assets/*`, `/media/*`, `/robots.txt`, etc. still resolve from disk; SPA fallback applies only to missing extensionless paths. | None. | Verified — PASS |
| F-20 | PASS | `vercel.json:4-22` | Header conflicts: none — sources are disjoint (`/assets/(.*)`, `/(media|models|fonts)/(.*)`, `/index.html`). Immutable 1-year on hashed `/assets` is correct (filenames are content-hashed). The `/(media|models|fonts)/(.*)` grouping correctly covers all three binary directories at 1-day TTL. | None. | Verified — PASS |
| F-21 | PASS | `vercel.json` | Surface: no functions, no env vars, no redirects, no auth, no headers with user input. The Vercel deployment surface equals the static file set; no new attack surface introduced. | None. | Verified — PASS |
| F-22 | PASS | `package.json` | Zero dependencies; scripts are only `dev` (`node server.mjs`) and `test` (`node --test tests/`); no `build`/`start` scripts → pure static deploy on Vercel. `server.mjs` is a local dev tool only and is neither invoked nor deployed by Vercel. | None. | Verified — PASS |
| F-23 | PASS | `portfolio.config.json:5`; `sitemap.xml`; `robots.txt`; `favicon.svg` | Origin migration: `identity.domain` = `arush-shakya-2.vercel.app`; sitemap has exactly 6 `<url>` entries, all `<loc>` under `https://arush-shakya-2.vercel.app`; `robots.txt` `Sitemap:` line matches; `favicon.svg` `<title>` is `arush-shakya-2.vercel.app`. No stale `agiprogrammerch.github.io` origin remains; no stale-cache or wrong-origin risk. | None. | Verified — PASS |
| F-24 | PASS | `assets/index-D3k1s_9w.js` (dead `ji()` builder) | Regression F-01: `@vercel/analytics` `xo.start()` remains comment-disabled; no live `vercel-scripts.com` network call; exactly one `va.vercel-scripts.com` reference, inside dead builder `ji()`. No new third-party network call, no new PII, no new secret in `server.mjs`, `vercel.json`, `package.json`, or the regenerated SEO files. | None — keep the regression test guarding `xo.start()`. | Verified — PASS |

### Explicit answers

**A. server.mjs threat model.**
- Path traversal: blocked by `decodeURIComponent` + `path.normalize` + `ROOT` prefix check + null-byte rejection (`resolveSafe`, `server.mjs:49-62`). Caveat noted: browsers/HTTP clients normalize `%2e%2e` before sending, so only a raw socket can carry encoded traversal payloads — verified 404 via raw-socket test (F-13).
- Symlink escape: `fs.statSync` follows symlinks without `realpathSync`; a symlink inside `ROOT` pointing outward would escape (F-11, MEDIUM, accepted — localhost dev only).
- TOCTOU: window between `fs.statSync` and `fs.createReadStream` (F-12, MEDIUM, accepted — localhost dev only).
- Header injection: none — headers are static literals; user input only enters path resolution (F-16).
- Content-Length: correct for 206 responses (range length); `Content-Range` and `Accept-Ranges: bytes` set (F-15).
- DoS: `127.0.0.1`-bound dev-only server; negligible external exposure (F-18).
- Method handling: `GET`/`HEAD` only; 405 otherwise (F-14).
- Error-path leakage: no stack traces leaked; generic `404`/`500` `text/plain` bodies (F-17).

**B. vercel.json.** Static files win over the catch-all `/(.*)` → `/index.html` rewrite on Vercel, so SPA fallback applies only to missing extensionless paths (F-19). No header conflicts — sources are disjoint; `immutable` 1-year on hashed `/assets` is correct; the `/(media|models|fonts)/(.*)` grouping covers all three binary directories at 1-day TTL (F-20). Confirmed: no functions, no env, no redirects, no auth — deployment surface is unchanged (F-21).

**C. package.json.** Zero dependencies; only `dev` and `test` scripts; no `build`/`start` → Vercel static deploy (F-22). `server.mjs` is a local dev tool only, neither invoked nor deployed by Vercel.

**D. sitemap/robots/favicon origin.** All three now target `https://arush-shakya-2.vercel.app`; origin correct in `portfolio.config.json` (`identity.domain`), all 6 sitemap `<loc>` entries, `robots.txt` `Sitemap:` line, and `favicon.svg` `<title>`. No stale `agiprogrammerch.github.io` origin remains; no stale-cache or wrong-origin risk (F-23).

**E. Regression.** F-01 (Vercel analytics) remains disabled — `xo.start()` comment-guarded, only reference to `va.vercel-scripts.com` lies inside dead builder `ji()` (F-24). No new third-party network call, no new PII, no new secret in any new file.

**F. Test run.** `node --test tests/` → 13 subtests, 13 pass, 0 fail, 0 cancelled/skipped/todo (verified by execution, duration ~5.8s).

### Conclusion

**Verdict: CONDITIONAL PASS** — zero CRITICAL/HIGH findings; 2 MEDIUM findings (F-11 symlink escape, F-12 TOCTOU) accepted as dev-only localhost risks.
- CRITICAL: 0 | HIGH: 0 | MEDIUM: F-11, F-12 | LOW: F-18 | INFO/PASS: F-13..F-17, F-19..F-24
- All 13 addendum-relevant tests pass; `serve.py` fully removed, no active Python references remain.

No blocking CRITICAL/HIGH → `NEXT_DESK: Cline:Scribe`; Current Stage: `5-Audit & Docs`.

Finding IDs referenced in HANDOVER.md (addendum): **F-11 (MEDIUM)**, **F-12 (MEDIUM)**, **F-13..F-24 (PASS/INFO)**; F-01 (LOW) from the original audit remains remediated.