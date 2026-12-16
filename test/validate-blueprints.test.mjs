import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildBundle } from '../scripts/build-bundle.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXPECTED_SLUGS = [
  '01-youtube-shorts-auto-factory',
  '02-shopify-product-photo-to-video-ad',
  '03-blog-post-to-2k-og-cover',
  '04-telegram-bot-ai-video-studio',
  '05-slack-creative-team-bot',
  '06-rss-news-to-daily-explainer',
  '07-real-estate-photo-to-cinematic-tour',
  '08-podcast-episode-to-suno-intro-and-cover',
  '09-google-sheets-bulk-ad-generator',
  '10-webhook-media-pipeline-with-refund-check',
];

const EVERGREEN_NOTE =
  'Powered by aiboom.ai — 59 AI models via REST API v1 & MCP (credits billed via upfront signed quotes; 45 starter credits after verified sign-in), $9/mo Wholesale Club studio pricing (60–80% cheaper than Higgsfield & Runway), eternal USD wallet, 100% auto-refund on technical/timeout failures.';

const FORBIDDEN_MARKETING_PATTERNS = [
  /API\s*\+\s*20%/i,
  /0%\s*markup/i,
  /zero\s*markup/i,
  /no\s*markup/i,
  /at\s*cost/i,
];

const SECRET_LEAK_PATTERNS = [
  /\bmcp_[A-Za-z0-9_-]{12,}\b/,
  /\bsk-[A-Za-z0-9]{16,}\b/,
  /\bgh[opsu]_[A-Za-z0-9]{20,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /-----BEGIN [A-Z ]+ PRIVATE KEY-----/,
  /Bearer\s+(?!<|\{\{REPLACE_WITH_)[A-Za-z0-9._~+/=-]{16,}/i,
];

const ALLOWED_MAKE_OPERATORS = new Set([
  'text:equal',
  'text:notequal',
  'text:pattern',
  'text:notpattern',
  'number:equal',
  'number:greater',
  'number:greaterorequal',
  'number:less',
  'number:lessorequal',
  'boolean:equal',
  'boolean:notequal',
]);

function collectMakeModules(flow, out = []) {
  for (const mod of flow || []) {
    out.push(mod);
    if (Array.isArray(mod.routes)) {
      for (const route of mod.routes) {
        collectMakeModules(route.flow, out);
      }
    }
  }
  return out;
}

function extractN8nNodeRefs(text) {
  const refs = [];
  const regex = /\$\((['"])([^'"]+)\1\)/g;
  let m;
  while ((m = regex.exec(text)) !== null) {
    refs.push(m[2]);
  }
  return refs;
}

function isStrictAiboomUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  const exprMatch = /^=\{\{\s*"(https:\/\/[^"]+)"/.exec(s);
  const candidate = exprMatch ? exprMatch[1] : s;
  try {
    const u = new URL(candidate);
    return u.protocol === 'https:' && u.hostname === 'aiboom.ai' && u.pathname.startsWith('/api/v1/');
  } catch {
    return false;
  }
}

test('inventory: all 10 required n8n and Make.com blueprints exist', async () => {
  const n8nFiles = (await readdir(path.join(REPO_ROOT, 'n8n'))).filter((f) => f.endsWith('.json')).sort();
  const makeFiles = (await readdir(path.join(REPO_ROOT, 'make'))).filter((f) => f.endsWith('.json')).sort();
  const expectedFiles = EXPECTED_SLUGS.map((s) => `${s}.json`).sort();

  assert.deepEqual(n8nFiles, expectedFiles);
  assert.deepEqual(makeFiles, expectedFiles);
});

for (const slug of EXPECTED_SLUGS) {
  test(`n8n blueprint schema, wiring & safety: ${slug}`, async () => {
    const filePath = path.join(REPO_ROOT, 'n8n', `${slug}.json`);
    const raw = await readFile(filePath, 'utf8');
    const wf = JSON.parse(raw);

    assert.equal(typeof wf.name, 'string');
    assert.ok(wf.name.length > 5);
    assert.equal(wf.active, false, 'Imported templates must default to active: false');
    assert.equal(wf.settings?.executionOrder, 'v1');
    assert.equal(wf.meta?.aiboomBlueprintId, slug);
    assert.equal(wf.meta?.aiboomApiVersion, 'v1');
    assert.equal(wf.meta?.companionNode, 'n8n-nodes-aiboom@1.0.2');
    assert.equal(wf.meta?.templateCredsSetupCompleted, false);
    assert.ok(Array.isArray(wf.nodes) && wf.nodes.length >= 10);
    assert.equal(typeof wf.connections, 'object');

    const ids = new Set();
    const names = new Set();
    const byName = new Map();
    let hasStickyWithCompanion = false;
    let hasQuote = false;
    let hasStart = false;
    let hasPoll = false;
    let hasBudgetGuard = false;

    for (const node of wf.nodes) {
      assert.equal(typeof node.id, 'string');
      assert.ok(!ids.has(node.id), `Duplicate node id ${node.id} in ${slug}`);
      ids.add(node.id);

      assert.equal(typeof node.name, 'string');
      assert.ok(!names.has(node.name), `Duplicate node name ${node.name} in ${slug}`);
      names.add(node.name);
      byName.set(node.name, node);

      assert.equal(typeof node.type, 'string');
      assert.ok(Array.isArray(node.position) && node.position.length === 2);

      if (node.type === 'n8n-nodes-base.stickyNote') {
        if (String(node.parameters?.content || '').includes('n8n-nodes-aiboom@1.0.2')) {
          hasStickyWithCompanion = true;
        }
      }

      if (node.type === 'n8n-nodes-base.webhook') {
        if (node.parameters?.authentication === 'headerAuth') {
          assert.match(
            String(node.credentials?.httpHeaderAuth?.id || ''),
            /^REPLACE_WITH_/,
            `Webhook '${node.name}' must use a placeholder credential ID`,
          );
        } else {
          // Non-headerAuth webhook MUST enable rawBody and connect directly to an HMAC timingSafeEqual verifier (e.g. Slack)
          assert.equal(node.parameters?.options?.rawBody, true, `Webhook '${node.name}' without headerAuth must enable rawBody`);
          const nextEdge = wf.connections[node.name]?.main?.[0]?.[0]?.node;
          const nextNode = wf.nodes.find((n) => n.name === nextEdge);
          assert.equal(nextNode?.type, 'n8n-nodes-base.code', `Webhook '${node.name}' must connect directly to HMAC verifier Code node`);
          const js = String(nextNode?.parameters?.jsCode || '');
          assert.ok(js.includes('createHmac') && js.includes('timingSafeEqual'), `HMAC verifier on '${slug}' must use createHmac + timingSafeEqual`);
        }
      }

      if (node.type === 'n8n-nodes-base.if') {
        const serialized = JSON.stringify(node.parameters);
        if (serialized.includes('credits') && serialized.includes('lte')) {
          hasBudgetGuard = true;
        }
      }

      if (node.type === 'n8n-nodes-base.httpRequest') {
        const url = String(node.parameters?.url || '');
        const followRedirects = node.parameters?.options?.redirect?.redirect?.followRedirects;
        assert.equal(followRedirects, false, `HTTP node '${node.name}' must set followRedirects: false`);

        if (isStrictAiboomUrl(url)) {
          assert.equal(node.parameters?.authentication, 'genericCredentialType');
          assert.equal(node.parameters?.genericAuthType, 'httpHeaderAuth');
          assert.match(
            String(node.credentials?.httpHeaderAuth?.id || ''),
            /^REPLACE_WITH_/,
            `Aiboom HTTP node '${node.name}' must use a credential placeholder`,
          );
          if (url.includes('/api/v1/quotes')) hasQuote = true;
          if (url.endsWith('/api/v1/generations') && node.parameters?.method === 'POST') {
            hasStart = true;
            assert.equal(node.retryOnFail, false, `Paid start node '${node.name}' must NOT retryOnFail`);
            assert.ok(
              String(node.parameters?.jsonBody || '').includes('maxCredits'),
              `Start node '${node.name}' must pass maxCredits to POST /api/v1/generations`,
            );
          }
          if (url.includes('/api/v1/generations/') && node.parameters?.method === 'GET') {
            hasPoll = true;
            assert.ok(url.includes('encodeURIComponent'), `Poll node '${node.name}' must URL-encode jobId`);
            assert.equal(node.retryOnFail, true, `Poll node '${node.name}' must set retryOnFail: true`);
          }
        } else {
          // Outbound non-aiboom webhook must NEVER attach aiboom auth credentials or target aiboom.ai
          assert.equal(url.includes('aiboom.ai'), false, `Non-API node '${node.name}' must not reference aiboom.ai`);
          assert.equal(node.parameters?.authentication, 'none');
          assert.equal(node.credentials, undefined);
          assert.ok(
            url.startsWith('https://example.com/webhooks/REPLACE_WITH_'),
            `Outbound webhook '${node.name}' must use a static admin-configured HTTPS placeholder`,
          );
        }
      }
    }

    assert.ok(hasStickyWithCompanion, `${slug}: stickyNote must mention companion n8n-nodes-aiboom@1.0.2`);
    assert.ok(hasQuote, `${slug}: must call POST /api/v1/quotes`);
    assert.ok(hasBudgetGuard, `${slug}: must enforce a credits <= maxCredits guard node`);
    assert.ok(hasStart, `${slug}: must call POST /api/v1/generations with maxCredits`);
    assert.ok(hasPoll, `${slug}: must poll GET /api/v1/generations/:jobId`);

    // Validate every connection references existing nodes & zero orphan executable nodes
    const connected = new Set();
    for (const [src, cfg] of Object.entries(wf.connections)) {
      assert.ok(names.has(src), `${slug}: connection source '${src}' does not exist`);
      connected.add(src);
      for (const branch of cfg.main || []) {
        for (const edge of branch || []) {
          assert.ok(names.has(edge.node), `${slug}: connection target '${edge.node}' does not exist`);
          connected.add(edge.node);
        }
      }
    }
    for (const node of wf.nodes) {
      if (node.type === 'n8n-nodes-base.stickyNote') continue;
      assert.ok(connected.has(node.name), `${slug}: orphan node '${node.name}' is not connected`);
    }

    // Validate every $('Node Name') expression reference resolves to an existing node
    for (const ref of extractN8nNodeRefs(raw)) {
      assert.ok(names.has(ref), `${slug}: expression references missing node '${ref}'`);
    }
  });
}

for (const slug of EXPECTED_SLUGS) {
  test(`Make.com blueprint schema, operators & safety: ${slug}`, async () => {
    const filePath = path.join(REPO_ROOT, 'make', `${slug}.json`);
    const raw = await readFile(filePath, 'utf8');
    const bp = JSON.parse(raw);

    assert.equal(typeof bp.name, 'string');
    assert.ok(Array.isArray(bp.flow) && bp.flow.length >= 3);
    assert.equal(bp.metadata?.version, 1);
    assert.equal(typeof bp.metadata?.scenario, 'object');
    assert.equal(bp.metadata?.zone, undefined, `${slug}: must not hardcode eu2.make.com zone`);
    assert.equal(/\{\{[^{}]*\{\{/.test(raw), false, `${slug}: must not contain nested Make {{...{{...}}}} expressions`);

    const mods = collectMakeModules(bp.flow);
    assert.ok(mods.length >= 10, `${slug}: Make blueprint should contain at least 10 modules`);
    const ids = new Set();
    let hasQuote = false;
    let hasStart = false;
    let hasPoll = false;
    let hasBudgetFilter = false;
    let hasRepeater = false;
    let hasDedupGet = false;
    let hasDedupSet = false;

    // Webhook-triggered Make blueprints MUST verify inbound shared secret on module 2
    if (bp.flow[0]?.module === 'gateway:CustomWebHook') {
      const f2 = JSON.stringify(bp.flow[1]?.filter || {});
      assert.ok(
        f2.includes('REPLACE_WITH_INBOUND_WEBHOOK_SECRET'),
        `${slug}: CustomWebHook must verify inbound shared secret on module 2`,
      );
    }

    for (const mod of mods) {
      assert.ok(Number.isInteger(mod.id) && mod.id > 0, `${slug}: invalid module id ${mod.id}`);
      assert.ok(!ids.has(mod.id), `${slug}: duplicate Make module id ${mod.id}`);
      ids.add(mod.id);
      assert.equal(typeof mod.module, 'string');

      if (mod.module === 'builtin:BasicRepeater') hasRepeater = true;
      if (mod.module === 'util:GetVariable2') hasDedupGet = true;
      if (mod.module === 'util:SetVariable2') {
        const val = String(mod.mapper?.value || '');
        if (val === 'true') hasDedupSet = true;
      }

      if (mod.filter) {
        for (const group of mod.filter.conditions || []) {
          for (const cond of group || []) {
            assert.ok(
              ALLOWED_MAKE_OPERATORS.has(cond.o),
              `${slug} mod ${mod.id}: disallowed/invalid Make filter operator '${cond.o}'`,
            );
          }
        }
        const fStr = JSON.stringify(mod.filter);
        if (fStr.includes('credits') && fStr.includes('number:lessorequal')) {
          hasBudgetFilter = true;
        }
      }

      if (mod.module === 'http:ActionSendData') {
        const url = String(mod.mapper?.url || '');
        assert.equal(mod.mapper?.followRedirect, false, `${slug} mod ${mod.id}: followRedirect must be false`);
        assert.equal(mod.mapper?.followAllRedirects, false, `${slug} mod ${mod.id}: followAllRedirects must be false`);
        assert.equal(mod.mapper?.rejectUnauthorized, true, `${slug} mod ${mod.id}: rejectUnauthorized must be true`);

        if (isStrictAiboomUrl(url)) {
          const authHeader = (mod.mapper?.headers || []).find((h) => h.name === 'Authorization');
          assert.equal(
            authHeader?.value,
            'Bearer {{REPLACE_WITH_AIBOOM_API_KEY}}',
            `${slug} mod ${mod.id}: must use API key placeholder`,
          );
          if (url === 'https://aiboom.ai/api/v1/quotes') hasQuote = true;
          if (url === 'https://aiboom.ai/api/v1/generations' && mod.mapper?.method === 'post') {
            hasStart = true;
            const body = String(mod.mapper?.data || '');
            assert.ok(body.includes('maxCredits'), `${slug}: start must include maxCredits`);
            assert.ok(
              /"maxCredits":(?:\d+|\{\{parseNumber\()/.test(body),
              `${slug} mod ${mod.id}: maxCredits in JSON must be a numeric literal or parseNumber(...)`,
            );
          }
          if (url.startsWith('https://aiboom.ai/api/v1/generations/') && mod.mapper?.method === 'get') {
            hasPoll = true;
            assert.ok(url.includes('encodeURL('), `${slug} mod ${mod.id}: status poll must encodeURL(jobId)`);
          }
        } else {
          assert.equal(url.includes('aiboom.ai'), false, `${slug} mod ${mod.id}: non-API URL must not reference aiboom.ai`);
          const authHeader = (mod.mapper?.headers || []).find((h) => /^authorization$/i.test(h.name));
          assert.equal(authHeader, undefined, `${slug} mod ${mod.id}: must never send Authorization to external webhook`);
          assert.ok(
            url.startsWith('https://example.com/webhooks/REPLACE_WITH_'),
            `${slug} mod ${mod.id}: external webhook must be a static HTTPS placeholder`,
          );
          // Validate Make callback JSON template parses cleanly once {{...}} expressions are replaced by safe tokens
          const dataStr = String(mod.mapper?.data || '');
          const synthetic = dataStr
            .replace(/"\{\{[^}]+\}\}"/g, '"PLACEHOLDER"')
            .replace(/\{\{[^}]+\}\}/g, 'true');
          assert.doesNotThrow(
            () => JSON.parse(synthetic),
            `${slug} mod ${mod.id}: callback JSON template must be valid JSON (got ${dataStr})`,
          );
        }
      }
    }

    assert.ok(hasQuote, `${slug}: Make blueprint must call /api/v1/quotes`);
    assert.ok(hasBudgetFilter, `${slug}: Make blueprint must enforce credits <= maxCredits filter`);
    assert.ok(hasStart, `${slug}: Make blueprint must call /api/v1/generations`);
    assert.ok(hasPoll, `${slug}: Make blueprint must poll /api/v1/generations/{{encodeURL(...)}}`);
    assert.ok(hasRepeater && hasDedupGet && hasDedupSet, `${slug}: Make polling loop must use bounded Repeater + terminal dedup`);
  });
}

test('blueprint-specific security & architecture invariants (01, 02, 04, 05, 06, 07, 08, 09, 10)', async () => {
  const readBp = async (dir, slug) => readFile(path.join(REPO_ROOT, dir, `${slug}.json`), 'utf8');

  // 01 & 08: Dual quote before either start in both n8n & Make
  for (const slug of ['01-youtube-shorts-auto-factory', '08-podcast-episode-to-suno-intro-and-cover']) {
    const n8nRaw = await readBp('n8n', slug);
    assert.ok(n8nRaw.includes('Dual Budget Guard'), `n8n/${slug} must enforce dual quote before starting either job`);
    const makeRaw = await readBp('make', slug);
    assert.ok(makeRaw.includes('Dual Budget Cap Guard'), `make/${slug} must enforce dual quote before starting either job`);
  }

  // 02: Native Shopify trigger in n8n + Public HTTPS image URL guard in Make
  const n8n02 = JSON.parse(await readBp('n8n', '02-shopify-product-photo-to-video-ad'));
  assert.ok(n8n02.nodes.some((n) => n.type === 'n8n-nodes-base.shopifyTrigger'));
  const make02 = await readBp('make', '02-shopify-product-photo-to-video-ad');
  assert.ok(make02.includes('Public HTTPS Product Image Guard'));

  // 04: Telegram /video gate + user allowlist in both n8n & Make
  assert.ok((await readBp('n8n', '04-telegram-bot-ai-video-studio')).includes('ALLOWED_USER_IDS'));
  const make04 = await readBp('make', '04-telegram-bot-ai-video-studio');
  assert.ok(make04.includes('^/video') && make04.includes('REPLACE_WITH_ALLOWED_TELEGRAM_USER_ID'));

  // 05: Slack HMAC in n8n (binary rawBody + $env) + photo/video branches + allowlist in both
  const n8n05 = await readBp('n8n', '05-slack-creative-team-bot');
  assert.ok(n8n05.includes('timingSafeEqual') && n8n05.includes('ALLOWED_SLACK_USER_IDS') && n8n05.includes('getBinaryDataBuffer'));
  const make05 = await readBp('make', '05-slack-creative-team-bot');
  assert.ok(make05.includes('vivix_w12') && make05.includes('nano_banana_3') && make05.includes('REPLACE_WITH_ALLOWED_SLACK_USER_ID'));

  // 06: Make polls keyframe with a BasicRepeater (not a single poll) + n8n pairedItem
  const n8n06 = await readBp('n8n', '06-rss-news-to-daily-explainer');
  assert.ok(n8n06.includes('pairedItem'));
  const make06 = JSON.parse(await readBp('make', '06-rss-news-to-daily-explainer'));
  const repeaters06 = collectMakeModules(make06.flow).filter((m) => m.module === 'builtin:BasicRepeater');
  assert.equal(repeaters06.length, 2, 'make/06 must use bounded polling loops for BOTH keyframe and video');

  // 07: Public HTTPS guard + realistic Kling 4.5 1080p default cap (350 >= 315) + 480p support
  const make07 = await readBp('make', '07-real-estate-photo-to-cinematic-tour');
  assert.ok(make07.includes('text:notpattern') && make07.includes('350') && make07.includes('480p'));

  // 09: Processing lock before spend + fixed rowTerminal + skipped_over_budget + timeout write-back
  const n8n09 = await readBp('n8n', '09-google-sheets-bulk-ad-generator');
  assert.ok(n8n09.includes('Mark Row Processing') && n8n09.includes('timeout_check_aiboom') && n8n09.includes('pairedItem'));
  const make09 = await readBp('make', '09-google-sheets-bulk-ad-generator');
  assert.ok(
    make09.includes('processing') &&
      make09.includes('"rowTerminal"') &&
      make09.includes('skipped_over_budget') &&
      make09.includes('timeout_check_aiboom'),
  );

  // 10: 409 price_changed + quote_stale + catch-all start failure alert + exponential backoff + auto-refund
  for (const dir of ['n8n', 'make']) {
    const raw10 = await readBp(dir, '10-webhook-media-pipeline-with-refund-check');
    assert.ok(raw10.includes('price_changed') && raw10.includes('quote_stale'));
    assert.ok(raw10.includes('refunded') && raw10.includes('refundPending'));
    assert.ok(/pow\(2/i.test(raw10));
  }
  const make10 = await readBp('make', '10-webhook-media-pipeline-with-refund-check');
  assert.ok(make10.includes('generation_start_failed') && make10.includes('budget_cap_exceeded'));
});

test('security & copy hygiene: zero secrets, zero http:// URLs, zero forbidden copy, exact evergreen note', async () => {
  const filesToScan = [
    path.join(REPO_ROOT, 'README.md'),
    path.join(REPO_ROOT, 'package.json'),
    path.join(REPO_ROOT, 'scripts/build-bundle.mjs'),
    path.join(REPO_ROOT, '.github/workflows/ci.yml'),
    ...EXPECTED_SLUGS.map((s) => path.join(REPO_ROOT, 'n8n', `${s}.json`)),
    ...EXPECTED_SLUGS.map((s) => path.join(REPO_ROOT, 'make', `${s}.json`)),
  ];

  const readme = await readFile(path.join(REPO_ROOT, 'README.md'), 'utf8');
  assert.ok(readme.includes(EVERGREEN_NOTE), 'README.md must contain the exact evergreen offer');
  assert.ok(readme.includes('n8n-nodes-aiboom@1.0.2'), 'README.md must include companion n8n-nodes-aiboom@1.0.2 note');

  for (const fp of filesToScan) {
    const content = await readFile(fp, 'utf8');
    for (const pat of FORBIDDEN_MARKETING_PATTERNS) {
      assert.equal(pat.test(content), false, `Forbidden marketing phrase matched ${pat} in ${fp}`);
    }
    for (const pat of SECRET_LEAK_PATTERNS) {
      assert.equal(pat.test(content), false, `Potential hardcoded secret matched ${pat} in ${fp}`);
    }
    assert.equal(/\bhttp:\/\//i.test(content), false, `Plaintext http:// URL found in ${fp}`);
  }
});

test('bundle script creates valid deterministic cross-platform ZIP with exact 22 manifest files', async () => {
  const tmp1 = await mkdtemp(path.join(tmpdir(), 'aiboom-blueprints-zip1-'));
  const tmp2 = await mkdtemp(path.join(tmpdir(), 'aiboom-blueprints-zip2-'));
  try {
    const r1 = await buildBundle({ outDir: tmp1 });
    const r2 = await buildBundle({ outDir: tmp2 });
    assert.equal(r1.count, 22);
    assert.ok(r1.bytes > 5000, 'ZIP bundle should be non-empty');

    // Byte-for-byte deterministic
    const b1 = await readFile(r1.zipPath);
    const b2 = await readFile(r2.zipPath);
    assert.equal(Buffer.compare(b1, b2), 0, 'ZIP bundle must be byte-for-byte deterministic');

    // Verify integrity via unzip -t and exact listing
    execFileSync('unzip', ['-t', r1.zipPath], { stdio: 'pipe' });
    const listing = execFileSync('unzip', ['-Z1', r1.zipPath], { encoding: 'utf8' });
    const entries = new Set(listing.trim().split('\n'));
    assert.equal(entries.size, 22);
    assert.ok(entries.has('README.md'));
    assert.ok(entries.has('LICENSE'));
    for (const slug of EXPECTED_SLUGS) {
      assert.ok(entries.has(`n8n/${slug}.json`), `ZIP missing n8n/${slug}.json`);
      assert.ok(entries.has(`make/${slug}.json`), `ZIP missing make/${slug}.json`);
    }
  } finally {
    await rm(tmp1, { recursive: true, force: true });
    await rm(tmp2, { recursive: true, force: true });
  }
});
