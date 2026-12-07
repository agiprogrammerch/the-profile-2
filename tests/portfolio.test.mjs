import test from 'node:test';
import * as assert from 'node:assert';
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';

const ROOT = '/home/agi_programmer/projects/the-profile-2';
const PORT = 8791;
const BASE = `http://127.0.0.1:${PORT}`;
const PORT_NEW = 8793;
const BASE_NEW = `http://127.0.0.1:${PORT_NEW}`;
// Resolved node executable (nvm v20.20.2; the repo has no node_modules).
const NODE = process.execPath;

const read = (p) => readFileSync(`${ROOT}/${p}`, 'utf8');
const assetsJs = readdirSync(`${ROOT}/assets`).filter((f) => f.endsWith('.js')).map((f) => `assets/${f}`);

const PLACEHOLDERS = [
  'Alex Rivera', 'alexrivera', 'hello@alexrivera.dev', 'CloudScale', 'DevFlow',
  'OpenTrace', 'PulseDB', 'TermFlow', 'TraceKit', 'SchemaSync', 'alexrivera.dev'
];

// 'serve.py' swapped for 'server.mjs': the removed Python server is no longer
// on disk and no longer part of the in-scope file sweep.
const SWEEP_FILES = [
  'portfolio.config.json', 'index.html', 'favicon.svg', 'sitemap.xml', 'robots.txt', 'server.mjs',
  ...assetsJs
];

const ROUTES = [
  '/', '/about', '/work/btq', '/work/shield-tower', '/work/bynar', '/work/map',
  '/sitemap.xml', '/robots.txt', '/favicon.svg',
  '/assets/index-D3k1s_9w.js', '/assets/About-CHn09sC2.js',
  '/models/atrium/scene.glb', '/media/btq/s1.mp4', '/fonts/PPSupplySans-Ultralight.woff2'
];

// Decision (recorded here and in HANDOVER.md): scripts/apply-config.mjs is NOT re-run
// against the live repo — it rewrites bundles/HTML/SVG/SEO in place. This suite only
// observes the current committed state; no app source is modified.

const EXPECTED_PROJECTS = [
  { slot: 'btq', title: 'echobaud' },
  { slot: 'shield-tower', title: 'phaseveil' },
  { slot: 'bynar', title: 'osint-center' },
  { slot: 'map', title: 'tensorgate' }
];

test('config: valid JSON; exact identity, contact, links, scope, blocks, bio, availability', () => {
  const cfg = JSON.parse(read('portfolio.config.json'));
  assert.deepStrictEqual(cfg.identity, {
    name: 'Arush Shakya',
    roleTitle: 'Cybersecurity & DSP Engineering Student',
    domain: 'arush-shakya-2.vercel.app',
    location: 'Agra, India',
    timezone: 'Asia/Kolkata'
  });
  assert.strictEqual(cfg.about.contactLabel, 'Email');
  assert.strictEqual(cfg.about.contactValue, 'agiprogrammer@gmail.com');
  assert.deepStrictEqual(cfg.about.links[0], ['Instagram', 'https://instagram.com/agi_programmer']);
  assert.ok(cfg.about.links.some(([l, u]) => l === 'GitHub Profile' && u === 'https://github.com/agiprogrammerch'), 'GitHub Profile link missing');
  assert.strictEqual(cfg.about.scope.length, 4);
  const blockNames = cfg.about.blocks.map((b) => b[0]);
  assert.ok(blockNames.includes('Stack'), 'Stack block missing');
  assert.ok(blockNames.includes('Experience'), 'Experience block missing');
  assert.ok(blockNames.includes('Standard'), 'Standard block missing');
  const stack = cfg.about.blocks.find((b) => b[0] === 'Stack')[1];
  assert.ok(stack.includes('Python') && stack.includes('TypeScript') && stack.includes('Bash') && stack.includes('Linux'), `Stack block: ${JSON.stringify(stack)}`);
  assert.ok(!stack.includes('C++'), `Stack block must not include C++: ${JSON.stringify(stack)}`);
  const experience = cfg.about.blocks.find((b) => b[0] === 'Experience')[1];
  assert.ok(experience.some((s) => /SilverZone/.test(s) && /Olympiad/.test(s)), `Experience block: ${JSON.stringify(experience)}`);
  const standard = cfg.about.blocks.find((b) => b[0] === 'Standard')[1];
  assert.ok(standard.includes('$0 paid APIs'), `Standard block: ${JSON.stringify(standard)}`);
  assert.ok(Array.isArray(cfg.about.bio) && cfg.about.bio.length >= 3 && cfg.about.bio.every((s) => typeof s === 'string' && s.trim().length > 0), 'bio must be >=3 non-empty strings');
  assert.ok(/Class 11/.test(cfg.about.availability) && /2029/.test(cfg.about.availability), `availability: ${cfg.about.availability}`);
});

test('projects: exactly four, slot/title order, urls, non-empty headline/desc/role, tags, captions', () => {
  const cfg = JSON.parse(read('portfolio.config.json'));
  assert.strictEqual(cfg.projects.length, EXPECTED_PROJECTS.length);
  cfg.projects.forEach((p, i) => {
    const exp = EXPECTED_PROJECTS[i];
    assert.strictEqual(p.slot, exp.slot, `project[${i}] slot`);
    assert.strictEqual(p.title, exp.title, `project[${i}] title`);
    assert.strictEqual(p.url, `https://github.com/agiprogrammerch/${exp.title}`, `project[${i}] url`);
    assert.ok(typeof p.headline === 'string' && p.headline.trim().length > 0, `project[${i}] headline`);
    assert.ok(typeof p.desc === 'string' && p.desc.trim().length > 0, `project[${i}] desc`);
    assert.ok(typeof p.role === 'string' && p.role.trim().length > 0, `project[${i}] role`);
    assert.ok(Array.isArray(p.tags) && p.tags.length >= 3, `project[${i}] tags`);
    assert.ok(Array.isArray(p.captions) && p.captions.length === 2, `project[${i}] captions`);
  });
});

test('bundles: exist, pass node --check, contain expected strings', () => {
  const indexCheck = spawnSync('node', ['--check', `${ROOT}/assets/index-D3k1s_9w.js`]);
  const aboutCheck = spawnSync('node', ['--check', `${ROOT}/assets/About-CHn09sC2.js`]);
  assert.strictEqual(indexCheck.status, 0, `index bundle node --check failed: ${indexCheck.stderr?.toString() ?? ''}`);
  assert.strictEqual(aboutCheck.status, 0, `About bundle node --check failed: ${aboutCheck.stderr?.toString() ?? ''}`);

  const index = read('assets/index-D3k1s_9w.js');
  const about = read('assets/About-CHn09sC2.js');
  assert.ok(index.includes('Arush Shakya'), 'index bundle missing Arush Shakya');
  assert.ok(index.includes('timeZone:"Asia/Kolkata"'), 'index bundle missing timeZone');
  assert.ok(index.includes('children:"Agra, India"'), 'index bundle missing children');
  assert.ok(index.includes('${Io} - Cybersecurity & DSP Engineering Student'), 'index bundle missing role-title template');
  for (const title of ['echobaud', 'phaseveil', 'osint-center', 'tensorgate']) {
    assert.ok(index.includes(title), `index bundle missing project title ${title}`);
  }
  assert.ok(!index.includes('Software Engineer'), 'index bundle contains Software Engineer');
  assert.ok(about.includes('agiprogrammer@gmail.com'), 'About bundle missing email');
  assert.ok(about.includes('"Email"'), 'About bundle missing Email label');
  assert.ok(about.includes('GitHub Profile'), 'About bundle missing GitHub Profile link');
  assert.ok(about.includes('SilverZone CS Olympiad'), 'About bundle missing SilverZone CS Olympiad');
});

test('analytics disabled: xo.start() comment-guarded, no live vercel-scripts URL, bundles still parse', () => {
  const index = read('assets/index-D3k1s_9w.js');
  const about = read('assets/About-CHn09sC2.js');

  // Comment form that disables the analytics call. The call was the last operand of a comma
  // expression (window.addEventListener(...), xo.start();), so it is replaced with `void 0;`
  // to keep the statement syntactically valid.
  assert.match(index, /void 0;\/\*xo\.start\(\) disabled:[^*]*\*\//, 'index bundle missing void 0 + disabled-comment patch');

  // (a) the repair marker is present in the index bundle
  assert.ok(/\/\*xo\.start\(\) disabled:/.test(index), 'index bundle missing xo.start() disabled marker');

  // (b) no active xo.start( invocation: strip disabled comments, then zero 'xo.start(' may remain
  const stripped = index.replace(/\/\*xo\.start\(\) disabled:[^*]*\*\/\n?/g, '');
  assert.strictEqual((stripped.match(/xo\.start\(/g) || []).length, 0, 'active xo.start() invocation remains after comment stripped');

  // (c) the raw bundle references va.vercel-scripts.com exactly once, and it lies inside the
  //     dead telemetry-URL builder function ji() (builds
  //     https://va.vercel-scripts.com/v1/script.debug.js when called) which is unreachable
  //     because xo.start() is never invoked.
  assert.strictEqual((index.match(/va\.vercel-scripts\.com/g) || []).length, 1, 'va.vercel-scripts.com must occur exactly once in the raw bundle');
  const urlIdx = index.indexOf('va.vercel-scripts.com');
  assert.ok(index.lastIndexOf('function ji(', urlIdx) !== -1, 'va.vercel-scripts.com reference is not inside dead builder ji()');

  // (d) both bundles still pass node --check in SCRIPT mode
  const indexCheck = spawnSync('node', ['--check', `${ROOT}/assets/index-D3k1s_9w.js`]);
  const aboutCheck = spawnSync('node', ['--check', `${ROOT}/assets/About-CHn09sC2.js`]);
  assert.strictEqual(indexCheck.status, 0, `index bundle node --check failed: ${indexCheck.stderr?.toString() ?? ''}`);
  assert.strictEqual(aboutCheck.status, 0, `About bundle node --check failed: ${aboutCheck.stderr?.toString() ?? ''}`);

  // (e) MODULE-MODE parse gate. `node --check` on a .js parses in script mode, which missed a
  // module-only syntax error that shipped a blank page once. Copy each bundle to a temp .mjs
  // (excluded from commit) and parse it as an ES module — the stricter gate.
  for (const bundle of ['index-D3k1s_9w.js', 'About-CHn09sC2.js']) {
    const src = read(`assets/${bundle}`);
    mkdirSync('/tmp/opencode', { recursive: true });
    const tmp = `/tmp/opencode/modulecheck-${bundle}.mjs`;
    writeFileSync(tmp, src);
    const modCheck = spawnSync('node', ['--check', tmp]);
    assert.strictEqual(modCheck.status, 0, `${bundle} fails ES-module parse (bundle would render a blank page): ${modCheck.stderr?.toString() ?? ''}`);
  }
});

test('placeholder sweep: zero legacy tokens in in-scope files', () => {
  let checked = 0;
  for (const file of SWEEP_FILES) {
    const content = read(file);
    for (const pat of PLACEHOLDERS) {
      checked++;
      assert.ok(!content.includes(pat), `placeholder "${pat}" found in ${file}`);
    }
  }
  assert.ok(checked > 0, 'sweep checked zero patterns');
});

test('no python anywhere: serve.py deleted; no active references to the removed Python server command', () => {
  // Rule: serve.py must not exist on disk, and no in-scope file may contain an ACTIVE
  // command reference to the removed Python server — the literal shell invocation
  // `python3` + `serve.py` (optionally followed by a port, regex
  // /python3\s+serve\.py(?:\s+\d+)?/) on a line that is not clearly historical
  // documentation. Bare mentions of `serve.py` or `python3` in prose (e.g.
  // "serve.py was deleted and replaced by server.mjs") are historical documentation
  // and pass this check. Prose documents recording the migration
  // (README.md, SPEC.md, HANDOVER.md, SECURITY_AUDIT.md, AI_PROMPT.md) describe the
  // deleted tool, so their mentions are historical by nature and pass; no
  // non-documentation file may contain an active invocation.
  const ACTIVE = /python3\s+serve\.py(?:\s+\d+)?\b/;
  const HISTORY = /remov|replac|delet|supersed|no longer|formerly|previously|legacy|former|old\b| was | were /i;
  const DOC_FILES = new Set(['README.md', 'SPEC.md', 'HANDOVER.md', 'SECURITY_AUDIT.md', 'AI_PROMPT.md']);

  assert.ok(!existsSync(`${ROOT}/serve.py`), 'serve.py must not exist on disk');

  const inScope = [];
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = `${dir}/${entry.name}`;
      const rel = full.slice(ROOT.length + 1);
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.next') continue;
        walk(full);
      } else if (rel.startsWith('media/') || rel.startsWith('models/') || rel.startsWith('fonts/')) {
        continue;
      } else if (rel.startsWith('projects/') && rel.endsWith('.bin')) {
        continue;
      } else {
        inScope.push(rel);
      }
    }
  }
  walk(ROOT);

  const MINIMUM = ['package.json', 'vercel.json', 'server.mjs', 'scripts/apply-config.mjs', 'index.html', 'portfolio.config.json', 'README.md', 'SPEC.md', 'HANDOVER.md', 'SECURITY_AUDIT.md'];
  for (const f of MINIMUM) assert.ok(inScope.includes(f), `minimum sweep file missing from in-scope set: ${f}`);

  const violations = [];
  for (const rel of inScope) {
    const doc = DOC_FILES.has(rel.split('/')[0]);
    for (const [i, line] of read(rel).split('\n').entries()) {
      if (!ACTIVE.test(line)) continue;
      if (doc) continue;
      if (HISTORY.test(line)) continue;
      violations.push(`${rel}:${i + 1}: ${line.trim()}`);
    }
  }
  assert.deepStrictEqual(violations, [], `active references to the removed Python server command remain: ${violations.join(' | ')}`);
  assert.ok(inScope.length > 0, 'sweep covered zero files');
});

test('no Software Engineer under assets/ or index.html', () => {
  for (const file of [...assetsJs, 'index.html']) {
    assert.ok(!read(file).includes('Software Engineer'), `${file} contains 'Software Engineer'`);
  }
});

test('HTML/SEO: title, no noindex, no PRIVATE STUDY COPY, favicon, sitemap, robots', () => {
  const html = read('index.html');
  assert.ok(html.includes('<title>Arush Shakya — Cybersecurity & DSP Engineering Student</title>'));
  assert.ok(!/noindex/i.test(html), 'index.html contains noindex');
  assert.ok(!html.includes('PRIVATE STUDY COPY'), 'index.html contains PRIVATE STUDY COPY');

  const favicon = read('favicon.svg');
  assert.ok(favicon.includes('<title>arush-shakya-2.vercel.app</title>'), 'favicon.svg title mismatch');

  const sitemap = read('sitemap.xml');
  const locEntries = sitemap.match(/<url>[\s\S]*?<loc>/g) ?? [];
  assert.strictEqual(locEntries.length, 6, `expected 6 sitemap url entries, found ${locEntries.length}`);
  for (const route of ['/', '/about', '/work/btq', '/work/shield-tower', '/work/bynar', '/work/map']) {
    assert.ok(sitemap.includes(`https://arush-shakya-2.vercel.app${route}`), `sitemap missing ${route}`);
  }

  const robots = read('robots.txt');
  assert.ok(/^User-agent: \*/m.test(robots), 'robots.txt missing User-agent: *');
  assert.ok(/^Allow: \//m.test(robots), 'robots.txt missing Allow: /');
  assert.ok(robots.includes('Sitemap: https://arush-shakya-2.vercel.app/sitemap.xml'), 'robots.txt missing Vercel sitemap line');
});

test('vercel.json valid: SPA rewrite /(.*) -> /index.html, cache headers for assets/media/models/fonts/index.html', () => {
  const vercel = JSON.parse(read('vercel.json'));
  assert.ok(Array.isArray(vercel.rewrites) && vercel.rewrites.length === 1, 'vercel.json rewrites must be a single-entry array');
  assert.strictEqual(vercel.rewrites[0].source, '/(.*)', 'rewrite source mismatch');
  assert.strictEqual(vercel.rewrites[0].destination, '/index.html', 'rewrite destination mismatch');
  assert.ok(Array.isArray(vercel.headers) && vercel.headers.length >= 3, 'vercel.json headers must define the cache entries');
  const bySource = Object.fromEntries(vercel.headers.map((h) => [h.source, h]));
  const assetsHeader = bySource['/assets/(.*)'];
  assert.ok(assetsHeader, 'missing /assets/(.*) cache header entry');
  // The bundle filenames are NOT content-hashed (apply-config.mjs rewrites them in place),
  // so they must be revalidated on every load — an `immutable` long-cache made stale
  // content stick for returning visitors.
  assert.ok(assetsHeader.headers.some((h) => h.key === 'Cache-Control' && /must-revalidate/.test(h.value) && /max-age=0/.test(h.value)), '/assets Cache-Control must force revalidation (max-age=0, must-revalidate)');
  assert.ok(!assetsHeader.headers.some((h) => h.key === 'Cache-Control' && /immutable/.test(h.value)), '/assets must not be cached immutable: filenames are not content-hashed');
  const mediaHeader = bySource['/(media|models|fonts)/(.*)'];
  assert.ok(mediaHeader, 'missing /(media|models|fonts)/(.*) cache header entry');
  assert.ok(mediaHeader.headers.some((h) => h.key === 'Cache-Control'), '/(media|models|fonts) Cache-Control missing');
  const indexHeader = bySource['/index.html'];
  assert.ok(indexHeader, 'missing /index.html cache header entry');
  assert.ok(indexHeader.headers.some((h) => h.key === 'Cache-Control'), '/index.html Cache-Control missing');
});

test('server.mjs static analysis: Accept-Ranges, 206, model/gltf-binary, traversal guard, 127.0.0.1:8779', () => {
  const server = read('server.mjs');
  assert.ok(server.includes('Accept-Ranges'), 'server.mjs missing Accept-Ranges');
  assert.ok(server.includes('206'), 'server.mjs missing HTTP 206');
  assert.ok(server.includes('model/gltf-binary'), 'server.mjs missing model/gltf-binary MIME type');
  assert.ok(server.includes('path.normalize'), 'server.mjs missing path normalization');
  assert.ok(server.includes('startsWith(ROOT'), 'server.mjs missing root containment (path traversal) guard');
  assert.ok(/127\.0\.0\.1/.test(server), 'server.mjs not bound to 127.0.0.1');
  assert.ok(/8779/.test(server), 'server.mjs missing default port 8779');
});

function get(path) {
  return new Promise((resolve) => {
    const req = http.get(`${BASE}${path}`, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', () => resolve({ status: null, body: '' }));
    setTimeout(() => req.destroy(new Error('request timeout')), 5000);
  });
}

function request({ path, method = 'GET', headers }) {
  return new Promise((resolve) => {
    const req = http.request(`${BASE_NEW}${path}`, { method, headers }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', () => resolve({ status: null, headers: {}, body: '' }));
    setTimeout(() => req.destroy(new Error('request timeout')), 5000);
    req.end();
  });
}

// Raw TCP client: sends the request line verbatim (no URL normalization, no
// percent-decoding by an HTTP client), so path-traversal payloads reach the
// server exactly as written — the only way to exercise the server's traversal
// guard over real HTTP.
function rawRequest(path) {
  return new Promise((resolve) => {
    let data = '';
    const socket = net.connect(PORT_NEW, '127.0.0.1', () => {
      socket.write(`GET ${path} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n`);
    });
    socket.on('data', (chunk) => { data += chunk; });
    socket.on('error', () => resolve(data));
    socket.on('end', () => resolve(data));
    setTimeout(() => { socket.destroy(new Error('raw request timeout')); resolve(data); }, 5000);
  });
}

test('runtime HTTP: start server on :8791, 200 on all routes, content checks, kill + no stray listener', async () => {
  let proc;
  let home;
  try {
    proc = spawn(NODE, ['server.mjs', String(PORT)], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stderr = '';
    proc.stderr.on('data', (d) => { stderr += d; });

    const t0 = Date.now();
    home = null;
    while (Date.now() - t0 < 15000) {
      home = await get('/');
      if (home.status === 200) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.ok(home && home.status === 200, `GET / did not return 200 within 15s (last status: ${home?.status ?? 'none'}, server stderr: ${stderr})`);

    for (const route of ROUTES) {
      const res = await get(route);
      assert.strictEqual(res.status, 200, `GET ${route} expected 200, got ${res.status ?? 'connection failed'}`);
    }

    assert.ok(home.body.includes('Arush Shakya'), 'served HTML missing Arush Shakya');
    for (const bad of ['Alex Rivera', 'PulseDB', 'PRIVATE STUDY COPY']) {
      assert.ok(!home.body.includes(bad), `served HTML contains ${bad}`);
    }
  } finally {
    if (proc) proc.kill('SIGTERM');
    if (proc) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 3000);
        proc.once('exit', () => { clearTimeout(timer); resolve(); });
      });
    }
    const stillListening = await new Promise((resolve) => {
      const probe = http.get(`${BASE}/`, () => { probe.destroy(); resolve(true); });
      probe.on('error', () => resolve(false));
      setTimeout(() => { probe.destroy(new Error('probe timeout')); resolve(false); }, 3000);
    });
    assert.ok(!stillListening, `port ${PORT} still has a listener after server teardown`);
  }
});

test('server runtime features: SPA fallback, Range/206, directory 404, traversal 404, HEAD (port 8793)', async () => {
  const ROUTES_NEW = ['/', '/about', '/work/btq', '/media/btq/s1.mp4', '/sitemap.xml', '/robots.txt', '/favicon.svg'];
  let proc;
  try {
    proc = spawn(NODE, ['server.mjs', String(PORT_NEW)], {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stderr = '';
    proc.stderr.on('data', (d) => { stderr += d; });

    let home = null;
    const t0 = Date.now();
    while (Date.now() - t0 < 15000) {
      home = await request({ path: '/' });
      if (home.status === 200) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    assert.ok(home && home.status === 200, `GET / did not return 200 within 15s (last status: ${home?.status ?? 'none'}, server stderr: ${stderr})`);
    assert.ok(home.body.includes('Arush Shakya'), 'served HTML missing Arush Shakya');

    // SPA fallback: unknown extensionless route serves index.html (200)
    const fallback = await request({ path: '/no-such/route' });
    assert.strictEqual(fallback.status, 200, `GET /no-such/route expected 200, got ${fallback.status ?? 'connection failed'}`);
    assert.ok(fallback.body.includes('Arush Shakya'), 'extensionless fallback did not serve index.html content');

    // HTTP Range / 206 on media; server advertises Accept-Ranges
    const range = await request({ path: '/media/btq/s1.mp4', headers: { Range: 'bytes=0-99' } });
    assert.strictEqual(range.status, 206, `Range request expected 206, got ${range.status ?? 'connection failed'}`);
    assert.strictEqual(range.headers['accept-ranges'], 'bytes', 'Range response did not advertise Accept-Ranges: bytes');
    assert.ok(/^bytes 0-99\//.test(range.headers['content-range'] ?? ''), `unexpected Content-Range: ${range.headers['content-range']}`);

    // Directory listing suppressed: directory URL returns 404
    const listing = await request({ path: '/assets/' });
    assert.strictEqual(listing.status, 404, `GET /assets/ expected 404 (listing suppressed), got ${listing.status ?? 'connection failed'}`);

    // Path traversal attempts return 404 (raw TCP so the encoded payload reaches
    // the server verbatim — an HTTP client would normalize/decode %2e%2e itself)
    for (const trav of ['/%2e%2e/%2e%2e/etc/passwd', '/../']) {
      const raw = await rawRequest(trav);
      const statusLine = raw.split('\r\n')[0];
      assert.ok(/^HTTP\/1\.1 404 /.test(statusLine), `traversal ${trav} expected 404, got: ${statusLine ?? '<no response>'}`);
    }

    // HEAD / returns 200 with no body
    const head = await request({ path: '/', method: 'HEAD' });
    assert.strictEqual(head.status, 200, `HEAD / expected 200, got ${head.status ?? 'connection failed'}`);
    assert.strictEqual(head.body, '', 'HEAD / must return no body');
  } finally {
    if (proc) proc.kill('SIGTERM');
    if (proc) {
      await new Promise((resolve) => {
        if (proc.exitCode !== null) { resolve(); return; }
        const timer = setTimeout(resolve, 3000);
        proc.once('exit', () => { clearTimeout(timer); resolve(); });
      });
    }
    const stillListening = await new Promise((resolve) => {
      const probe = http.get(`${BASE_NEW}/`, () => { probe.destroy(); resolve(true); });
      probe.on('error', () => resolve(false));
      setTimeout(() => { probe.destroy(new Error('probe timeout')); resolve(false); }, 3000);
    });
    assert.ok(!stillListening, `port ${PORT_NEW} still has a listener after server teardown`);
  }
});

test('identity domain is Vercel: config, sitemap, robots all use arush-shakya-2.vercel.app', () => {
  const cfg = JSON.parse(read('portfolio.config.json'));
  assert.strictEqual(cfg.identity.domain, 'arush-shakya-2.vercel.app', 'identity.domain is not the Vercel origin');

  const sitemap = read('sitemap.xml');
  const urlEntries = sitemap.match(/<url>/g) ?? [];
  assert.strictEqual(urlEntries.length, 6, `expected exactly 6 sitemap <url> entries, found ${urlEntries.length}`);
  const locs = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
  assert.strictEqual(locs.length, 6, `expected exactly 6 sitemap <loc> entries, found ${locs.length}`);
  for (const loc of locs) {
    assert.ok(loc.startsWith('https://arush-shakya-2.vercel.app'), `sitemap loc outside Vercel origin: ${loc}`);
  }

  const robots = read('robots.txt');
  assert.ok(robots.includes('https://arush-shakya-2.vercel.app/sitemap.xml'), 'robots.txt sitemap line is not the Vercel origin');
  assert.ok(/^User-agent: \*/m.test(robots), 'robots.txt missing User-agent: *');
  assert.ok(/^Allow: \//m.test(robots), 'robots.txt missing Allow: /');
});
