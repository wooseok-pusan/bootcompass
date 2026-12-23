// BootCompass 화면 캡처 — Playwright(Chromium headless)로 찍는다.
// 실행: npm run build && npm run screenshots          → vite preview(AI 없음)를 띄워 찍는다
//       SHOT_URL=<배포 주소> npm run screenshots      → 배포 사이트(AI 켜짐)를 찍는다
// (환경에 Playwright 브라우저가 없으면 `npx playwright install chromium-headless-shell`,
//  또는 CHROME_PATH에 설치된 Chrome·Edge 경로를 넣는다)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'screenshots');
const PORT = 4173;
const REMOTE = (process.env.SHOT_URL || '').trim();
const URL = REMOTE ? REMOTE.replace(/\/?$/, '/') : `http://127.0.0.1:${PORT}/`;
// Gemini 무료 등급은 분당 요청 수가 적다. 질문 하나에 호출이 1~2회 들어가므로 배포 사이트를 찍을 때는 질문 사이를 띄운다.
const GAP_MS = Number(process.env.SHOT_GAP_MS || (REMOTE ? 12000 : 0));

fs.mkdirSync(OUT, { recursive: true });

let server = null;
if (!REMOTE) {
  server = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => process.stdout.write(`[preview] ${d}`));
  server.stderr.on('data', (d) => process.stderr.write(`[preview] ${d}`));
}

async function waitForServer(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(URL);
      if (r.ok) return;
    } catch (e) { /* 아직 준비 전 */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(REMOTE ? `${URL} 에 접속하지 못했습니다` : 'vite preview server timeout');
}

const shots = [];
async function shot(page, name, { fullPage = true } = {}) {
  const file = path.join(OUT, name);
  if (fullPage) {
    // sticky 헤더·사이드 열이 스크롤 위치에 따라 중간에 그려지지 않도록 항상 맨 위에서 촬영
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
  }
  await page.screenshot({ path: file, fullPage });
  shots.push(name);
  console.log('📸', name);
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'ko-KR' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error('[console]', m.text()); });

  const tab = (name) => page.getByRole('navigation', { name: '주요 메뉴', exact: true }).getByRole('button', { name, exact: true }).click();
  // 배포 사이트에서는 /api/ask 응답의 ai 값(ok·fallback)을 기록해 화면이 실제 AI 답변인지 확인한다
  const aiLog = [];
  let lastAsk = 0;
  const viaServer = async (label, trigger) => {
    if (!REMOTE) return trigger();
    const wait = lastAsk + GAP_MS - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    lastAsk = Date.now();
    const resP = page.waitForResponse((r) => r.url().includes('api/ask') && r.request().method() === 'POST', { timeout: 30000 }).catch(() => null);
    await trigger();
    const res = await resP;
    const d = res ? await res.json().catch(() => null) : null;
    aiLog.push({ label, ai: d?.ai ?? (res ? `HTTP ${res.status()}` : '요청 없음'), mode: d?.mode ?? '-' });
  };
  const ask = async (q) => {
    const n = await page.locator('[data-turn-done]').count();
    await viaServer(q, async () => {
      await page.getByLabel('질문 입력').fill(q);
      await page.getByRole('button', { name: '질문', exact: true }).click();
    });
    await page.waitForFunction((k) => document.querySelectorAll('[data-turn-done]').length > k, n);
  };

  // 01 첫 화면
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  if (REMOTE) await page.waitForSelector('text=Google Gemini로 전송'); // AI가 켜진 상태의 안내 문구
  await page.waitForTimeout(300);
  await shot(page, '01-home-desktop.png');

  // 02 한 문장으로 상황 진단
  await viaServer('첫 화면 진단', async () => {
    await page.getByLabel('내 상황이나 질문').fill('전자공학과 3학년이고 2025년에 데이터마이닝 들었어. 이제 뭐 들어야 돼?');
    await page.getByRole('button', { name: '확인하기' }).click();
  });
  await page.waitForSelector('text=이렇게 이해했어요');
  await page.waitForTimeout(500);
  await shot(page, '02-plan-desktop.png');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await shot(page, '03-plan-mobile.png');
  await page.setViewportSize({ width: 1440, height: 900 });

  // 04 신청 준비 (진단 카드에서 이동)
  await page.getByRole('button', { name: '딥러닝 PBL 신청 준비' }).click();
  await page.waitForSelector('text=준비할 것');
  await page.getByRole('button', { name: '온디바이스 AI PBL', exact: true }).click();
  await shot(page, '04-prep-desktop.png');

  // 05 근거 답변과 거절
  await tab('질문하기');
  await ask('인턴 하면 몇 점이야?');
  await ask('국가장학금이랑 같이 받을 수 있어?');
  await ask('융합 AI 트랙은 주차 지원돼?');
  await ask('결석하면 어떻게 돼?');
  await page.waitForTimeout(500);
  await shot(page, '05-ask-desktop.png');

  // 06 근거 원문 패널
  await page.getByRole('button', { name: /PPT 19p/ }).first().click();
  await page.waitForSelector('[role="dialog"]');
  await page.waitForTimeout(300);
  await shot(page, '06-source-drawer.png', { fullPage: false });
  await page.getByRole('button', { name: '근거 패널 닫기' }).click();

  // 07 사업단용 화면
  await page.getByRole('button', { name: '사업단용 화면' }).click();
  await page.waitForSelector('text=답하지 못한 질문');
  await shot(page, '07-ops-desktop.png');

  // 08 이수 확인·다음 학기
  await tab('이수 확인');
  await page.getByRole('button', { name: /컴퓨터공학전공 3학년/ }).click();
  await page.waitForTimeout(250);
  await shot(page, '08-diagnose-desktop.png');
  await tab('다음 학기');
  await page.waitForTimeout(250);
  await shot(page, '09-roadmap-desktop.png');

  // 10 마일스톤 1000점
  await tab('마일스톤');
  await page.waitForSelector('text=예상 마일스톤 점수');
  const clickAttr = async (sel, times = 1) => { for (let i = 0; i < times; i += 1) await page.locator(sel).click(); };
  await page.locator('[data-g="g_pcc"][data-value="lv3"]').click();
  await clickAttr('[data-g="g_contest"][data-part="award"][data-act="inc"]', 1);
  await clickAttr('[data-g="g_contest"][data-part="part"][data-act="inc"]', 2);
  await clickAttr('[data-g="g_cert"][data-part="n"][data-act="inc"]', 1);
  await clickAttr('[data-g="g_special"][data-part="n"][data-act="inc"]', 3);
  await clickAttr('[data-g="g_research"][data-part="patent"][data-act="inc"]', 1);
  await clickAttr('[data-g="g_research"][data-part="paper"][data-act="inc"]', 1);
  await clickAttr('[data-g="g_research"][data-part="talk"][data-act="inc"]', 1);
  await page.locator('[data-g="g_adv_track"][data-value="cond14"]').click();
  await page.locator('[data-g="g_mid_track"][data-value="imm"]').click();
  await page.locator('[data-g="g_intro_track"][data-value="course"]').click();
  await clickAttr('[data-g="g_job"][data-part="apply"][data-act="inc"]', 6);
  await clickAttr('[data-g="g_job"][data-part="pass"][data-act="inc"]', 1);
  await clickAttr('[data-g="g_fair"][data-part="n"][data-act="inc"]', 2);
  await clickAttr('[data-g="g_portfolio"][data-part="n"][data-act="inc"]', 1);
  await clickAttr('[data-g="g_english"][data-part="n"][data-act="inc"]', 1);
  await clickAttr('[data-g="g_intern"][data-part="n"][data-act="inc"]', 1);
  await clickAttr('[data-g="g_capstone"][data-part="n"][data-act="inc"]', 1);
  await page.locator('[data-g="g_club"][data-value="leader"]').click();
  await page.locator('[data-g="g_employ"][data-value="aisw"]').click();
  await clickAttr('[data-g="g_startup_course"][data-part="n"][data-act="inc"]', 2);
  await clickAttr('[data-g="g_extracur"][data-part="n"][data-act="inc"]', 3);
  await page.waitForTimeout(400);
  await shot(page, '10-milestone-desktop.png');

  // 09 모바일 마일스톤 상단(점수 요약)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await shot(page, '11-milestone-mobile.png', { fullPage: false });
  await page.setViewportSize({ width: 1440, height: 900 });

  // 10 모바일 첫 화면
  await page.getByRole('button', { name: /부트캠프 이수 나침반/ }).first().click().catch(() => {});
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  await shot(page, '12-home-mobile.png', { fullPage: false });

  console.log(`\n완료: ${shots.length}장 → ${OUT}`);
  if (REMOTE) {
    console.log(`\n${URL} 의 답변 출처(ai):`);
    for (const l of aiLog) console.log(`  ${l.ai === 'ok' ? 'ok      ' : `${l.ai}`.padEnd(8)} ${l.mode.padEnd(10)} ${l.label}`);
    const notOk = aiLog.filter((l) => l.ai !== 'ok');
    if (notOk.length) {
      console.error(`AI가 아닌 답변 ${notOk.length}개(대체 답변 등)가 화면에 들어갔습니다. 잠시 뒤 다시 찍으세요.`);
      process.exitCode = 1;
    }
  }
} catch (e) {
  console.error('screenshots 실패:', e);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) server.kill('SIGTERM');
}
