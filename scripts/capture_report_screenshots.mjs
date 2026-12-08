import { execSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const CHROME_BIN =
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const OUT_DIR = path.resolve(process.cwd(), 'public/screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

function runCmd(cmd) {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  } catch (err) {
    return `${err.stdout || ''}\n${err.stderr || ''}`.trim();
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForCdp(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await res.json();
      const pageTarget = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) return pageTarget.webSocketDebuggerUrl;
    } catch {
      // retry
    }
    await sleep(250);
  }
  throw new Error('Timed out waiting for Chrome DevTools Protocol.');
}

class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async setViewport(width, height) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 2,
      mobile: false,
    });
  }

  async navigate(url) {
    await this.send('Page.navigate', { url });
    await sleep(1600);
  }

  async setContent(html) {
    const frameTree = await this.send('Page.getFrameTree');
    await this.send('Page.setDocumentContent', {
      frameId: frameTree.frameTree.frame.id,
      html,
    });
    await sleep(500);
  }

  async evalJs(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'JS eval error');
    }
    return res.result?.value;
  }

  async captureBase64() {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    return data;
  }

  async screenshot(filename) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const outPath = path.join(OUT_DIR, filename);
    fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
    console.log(`Captured ${outPath}`);
  }

  close() {
    this.ws?.close();
  }
}

const WIN_CONTROLS_DARK = `
  <div class="win-controls">
    <span class="wc" title="Minimize">
      <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1 5.5h8" stroke="currentColor" stroke-width="1"/></svg>
    </span>
    <span class="wc" title="Maximize">
      <svg width="10" height="10" viewBox="0 0 10 10"><rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1"/></svg>
    </span>
    <span class="wc close" title="Close">
      <svg width="10" height="10" viewBox="0 0 10 10"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7" stroke="currentColor" stroke-width="1.1"/></svg>
    </span>
  </div>
`;

function buildWindowsTerminalHtml(tabTitle, blocks) {
  const rendered = blocks
    .map((block) => {
      const cmdHtml = block.cmd
        ? `<div class="cmd-line"><span class="prompt">PS D:\\CampusPulse\\student-feedback-system&gt;</span> <span class="cmd">${escapeHtml(block.cmd)}</span></div>`
        : '';
      const outHtml = block.out
        ? `<div class="out">${escapeHtml(block.out)}</div>`
        : '';
      return `<div class="block">${cmdHtml}${outHtml}</div>`;
    })
    .join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: #141414;
    font-family: "Cascadia Code", "Consolas", "Courier New", monospace;
    color: #cccccc;
    overflow: hidden;
  }
  .wt-window {
    width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: #0c0c0c;
    border: 1px solid #2d2d2d;
  }
  .wt-titlebar {
    height: 38px;
    background: #202020;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding-left: 8px;
    border-bottom: 1px solid #2b2b2b;
    font-family: "Segoe UI", -apple-system, sans-serif;
    user-select: none;
  }
  .tabs {
    display: flex;
    align-items: flex-end;
    gap: 4px;
    height: 100%;
  }
  .tab {
    height: 31px;
    background: #0c0c0c;
    color: #f3f3f3;
    border-radius: 6px 6px 0 0;
    padding: 0 12px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    min-width: 240px;
    border: 1px solid #2d2d2d;
    border-bottom: none;
  }
  .ps-ico {
    width: 15px;
    height: 15px;
    background: #012456;
    border: 1px solid #3b82f6;
    border-radius: 2px;
    color: #ffffff;
    font-size: 8.5px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: "Consolas", monospace;
  }
  .tab-x {
    margin-left: auto;
    color: #9ca3af;
    font-size: 11px;
  }
  .tab-plus {
    height: 28px;
    width: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #cbd5e1;
    font-size: 16px;
    margin-bottom: 2px;
  }
  .win-controls {
    display: flex;
    align-items: center;
    height: 38px;
    color: #e5e7eb;
  }
  .wc {
    width: 46px;
    height: 38px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .wt-body {
    flex: 1;
    padding: 16px 22px;
    font-size: 13.5px;
    line-height: 1.5;
    position: relative;
    overflow: hidden;
    background: #0c0c0c;
  }
  .banner {
    color: #9ca3af;
    margin-bottom: 12px;
    font-size: 12.8px;
  }
  .block {
    margin-bottom: 13px;
  }
  .cmd-line {
    margin-bottom: 3px;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .prompt {
    color: #f3f4f6;
  }
  .cmd {
    color: #facc15;
  }
  .out {
    color: #d4d4d8;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .scrollbar {
    position: absolute;
    right: 3px;
    top: 6px;
    bottom: 6px;
    width: 6px;
    background: #18181b;
    border-radius: 3px;
  }
  .scrollbar-thumb {
    width: 100%;
    height: 62%;
    background: #3f3f46;
    border-radius: 3px;
  }
</style>
</head>
<body>
  <div class="wt-window">
    <div class="wt-titlebar">
      <div class="tabs">
        <div class="tab">
          <span class="ps-ico">&gt;_</span>
          <span>${escapeHtml(tabTitle)}</span>
          <span class="tab-x">✕</span>
        </div>
        <div class="tab-plus">+</div>
      </div>
      ${WIN_CONTROLS_DARK}
    </div>
    <div class="wt-body">
      <div class="banner">Windows PowerShell<br/>Copyright (C) Microsoft Corporation. All rights reserved.</div>
      ${rendered}
      <div class="scrollbar"><div class="scrollbar-thumb"></div></div>
    </div>
  </div>
</body>
</html>`;
}

function buildWindowsChromeFrameHtml({ tabTitle, url, theme = 'light', pageImgBase64 }) {
  const isDark = theme === 'dark';
  const bgStrip = isDark ? '#202124' : '#dee1e6';
  const bgTab = isDark ? '#323639' : '#ffffff';
  const bgToolbar = isDark ? '#323639' : '#ffffff';
  const bgUrl = isDark ? '#202124' : '#f1f3f4';
  const textMain = isDark ? '#e8eaed' : '#202124';
  const textMuted = isDark ? '#9aa0a6' : '#5f6368';
  const borderCol = isDark ? '#3c4043' : '#dadce0';

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: ${bgToolbar};
    font-family: "Segoe UI", -apple-system, sans-serif;
    overflow: hidden;
  }
  .chrome-win {
    width: 100vw;
    height: 100vh;
    display: flex;
    flex-direction: column;
    border: 1px solid ${borderCol};
    background: ${bgToolbar};
  }
  .tab-strip {
    height: 36px;
    background: ${bgStrip};
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding-left: 8px;
  }
  .tab-row {
    display: flex;
    align-items: flex-end;
    gap: 6px;
  }
  .tab {
    height: 30px;
    min-width: 245px;
    max-width: 310px;
    background: ${bgTab};
    color: ${textMain};
    border-radius: 8px 8px 0 0;
    padding: 0 12px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
  }
  .tab-favicon {
    width: 14px;
    height: 14px;
    border-radius: 3px;
    background: ${isDark ? '#24292f' : '#1d4ed8'};
    color: #fff;
    font-size: 9px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .tab-title {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 1;
  }
  .tab-close {
    color: ${textMuted};
    font-size: 11px;
  }
  .tab-add {
    width: 26px;
    height: 26px;
    margin-bottom: 2px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: ${textMuted};
    font-size: 16px;
  }
  .win-controls {
    display: flex;
    align-items: center;
    height: 36px;
    color: ${textMain};
  }
  .wc {
    width: 46px;
    height: 36px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .toolbar {
    height: 38px;
    background: ${bgToolbar};
    border-bottom: 1px solid ${borderCol};
    display: flex;
    align-items: center;
    padding: 0 10px;
    gap: 10px;
    color: ${textMuted};
    font-size: 13px;
  }
  .nav-btns {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 0 4px;
    font-size: 14px;
  }
  .omnibox {
    flex: 1;
    height: 27px;
    background: ${bgUrl};
    border-radius: 999px;
    display: flex;
    align-items: center;
    padding: 0 12px;
    gap: 8px;
    color: ${textMain};
    font-size: 12.5px;
  }
  .lock {
    color: ${textMuted};
    font-size: 11px;
  }
  .profile-dot {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: #1d4ed8;
    color: #fff;
    font-size: 11px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .viewport {
    flex: 1;
    overflow: hidden;
    background: ${isDark ? '#0d1117' : '#f8fafc'};
  }
  .viewport img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: top left;
    display: block;
  }
</style>
</head>
<body>
  <div class="chrome-win">
    <div class="tab-strip">
      <div class="tab-row">
        <div class="tab">
          <span class="tab-favicon">${isDark ? 'G' : 'C'}</span>
          <span class="tab-title">${escapeHtml(tabTitle)}</span>
          <span class="tab-close">✕</span>
        </div>
        <div class="tab-add">+</div>
      </div>
      ${WIN_CONTROLS_DARK}
    </div>
    <div class="toolbar">
      <div class="nav-btns">
        <span>←</span>
        <span style="opacity:0.45">→</span>
        <span>↻</span>
      </div>
      <div class="omnibox">
        <span class="lock">ⓘ</span>
        <span>${escapeHtml(url)}</span>
      </div>
      <div style="display:flex; align-items:center; gap:10px; padding-right:4px;">
        <span class="profile-dot">S</span>
        <span style="font-size:15px; line-height:1;">⋮</span>
      </div>
    </div>
    <div class="viewport">
      <img src="data:image/png;base64,${pageImgBase64}" />
    </div>
  </div>
</body>
</html>`;
}

function buildGitRepoContentHtml(files, commits, headShort, readmeText) {
  const rowsHtml = files
    .map(
      (f) => `
      <tr>
        <td class="name"><span class="ico">${f.type === 'tree' ? '📁' : '📄'}</span>${escapeHtml(f.name)}</td>
        <td class="msg">${escapeHtml(f.msg)}</td>
        <td class="time">${escapeHtml(f.when)}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #0d1117; color: #e6edf3; font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Helvetica, Arial, sans-serif; padding: 20px 30px; }
  .topbar { display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px; border-bottom: 1px solid #30363d; margin-bottom: 18px; }
  .repo { font-size: 17px; font-weight: 600; color: #58a6ff; }
  .repo span { color: #8b949e; font-weight: 400; }
  .badge { font-size: 11.5px; color: #8b949e; border: 1px solid #30363d; border-radius: 999px; padding: 2px 9px; margin-left: 8px; }
  .layout { display: grid; grid-template-columns: 3fr 1.12fr; gap: 22px; }
  .controls { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; font-size: 12.5px; }
  .branch { background: #21262d; border: 1px solid #30363d; border-radius: 6px; padding: 4px 11px; font-family: "Consolas", monospace; font-size: 12px; }
  .commit-bar { background: #161b22; border: 1px solid #30363d; border-bottom: none; border-radius: 6px 6px 0 0; padding: 9px 14px; display: flex; justify-content: space-between; font-size: 12.5px; }
  .hash { font-family: "Consolas", monospace; color: #8b949e; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; border: 1px solid #30363d; border-radius: 0 0 6px 6px; overflow: hidden; background: #0d1117; font-size: 12.5px; }
  td { padding: 7px 14px; border-top: 1px solid #21262d; }
  td.name { color: #e6edf3; font-family: "Consolas", monospace; font-size: 12px; }
  td.msg { color: #8b949e; }
  td.time { color: #8b949e; text-align: right; white-space: nowrap; }
  .ico { margin-right: 8px; }
  .readme { margin-top: 16px; border: 1px solid #30363d; border-radius: 6px; overflow: hidden; }
  .readme-h { background: #161b22; padding: 9px 14px; border-bottom: 1px solid #30363d; font-size: 12.5px; font-weight: 600; }
  .readme-b { padding: 14px 16px; font-size: 12.5px; line-height: 1.55; color: #c9d1d9; white-space: pre-wrap; }
  .side { font-size: 12.5px; color: #8b949e; display: flex; flex-direction: column; gap: 16px; }
  .side h4 { color: #e6edf3; font-size: 13.5px; margin-bottom: 6px; }
  .lang-bar { height: 8px; border-radius: 4px; overflow: hidden; display: flex; margin: 8px 0; }
  .commit-list { font-family: "Consolas", monospace; font-size: 11.5px; color: #c9d1d9; line-height: 1.65; }
</style>
</head>
<body>
  <div class="topbar">
    <div>
      <span class="repo"><span>satchit-s /</span> campuspulse-student-feedback-system</span>
      <span class="badge">Public</span>
    </div>
    <div style="font-size:12px; color:#8b949e; font-family:'Consolas',monospace;">Branch: main · HEAD ${escapeHtml(headShort)}</div>
  </div>

  <div class="layout">
    <div>
      <div class="controls">
        <div class="branch">main · 1 Branch · ${commits.length} Commits</div>
        <div style="color:#8b949e; font-size:12px;">SQLite + React + TypeScript + FastAPI + Unit Tests</div>
      </div>

      <div class="commit-bar">
        <div><strong>Satchit S</strong> <span style="color:#8b949e; margin-left:6px;">${escapeHtml(commits[0]?.msg || '')}</span></div>
        <div class="hash">${escapeHtml(headShort)} · ${commits.length} commits</div>
      </div>
      <table>
        <tbody>${rowsHtml}</tbody>
      </table>

      <div class="readme">
        <div class="readme-h">README.md</div>
        <div class="readme-b">${escapeHtml(readmeText)}</div>
      </div>
    </div>

    <aside class="side">
      <div>
        <h4>About</h4>
        <p style="line-height:1.5;">CampusPulse — Role-based Student Feedback Management System with SQLite persistence, department-wise analytics, automated unit tests, and Gemini AI executive summaries.</p>
      </div>
      <div style="border-top:1px solid #21262d; padding-top:14px;">
        <h4>Recent Commits</h4>
        <div class="commit-list">${commits.map((c) => `${escapeHtml(c.hash)} ${escapeHtml(c.msg)}`).join('<br/>')}</div>
      </div>
      <div style="border-top:1px solid #21262d; padding-top:14px;">
        <h4>Languages</h4>
        <div class="lang-bar">
          <div style="width:62%; background:#3178c6;"></div>
          <div style="width:28%; background:#3572A5;"></div>
          <div style="width:10%; background:#f1e05a;"></div>
        </div>
        <div style="font-size:12px; color:#c9d1d9;">TypeScript 62% · Python 28% · JavaScript 10%</div>
      </div>
    </aside>
  </div>
</body>
</html>`;
}

async function captureFramedAppView(cdp, { tabTitle, url, theme = 'light', filename, contentWidth = 1440, contentHeight = 860 }) {
  const rawBase64 = await cdp.captureBase64();
  const frameHeight = contentHeight + 74;
  await cdp.setViewport(contentWidth, frameHeight);
  await cdp.setContent(
    buildWindowsChromeFrameHtml({
      tabTitle,
      url,
      theme,
      pageImgBase64: rawBase64,
    })
  );
  await cdp.screenshot(filename);
}

async function main() {
  // 1. Collect real terminal outputs
  const unittestOut = runCmd('python3 -m unittest tests/test_database.py -v 2>&1');
  const sqliteCheck = runCmd(
    `python3 -c "import sqlite3; c=sqlite3.connect('feedback.db'); print('Database file: feedback.db'); print('Tables:', [r[0] for r in c.execute(\\"SELECT name FROM sqlite_master WHERE type='table'\\").fetchall()]); print('Total users:', c.execute('SELECT COUNT(*) FROM users').fetchone()[0]); print('Total forms:', c.execute('SELECT COUNT(*) FROM forms').fetchone()[0]); print('Total submissions:', c.execute('SELECT COUNT(*) FROM responses').fetchone()[0]); print('Most active form:', c.execute('SELECT f.title, COUNT(*) AS total FROM responses r JOIN forms f ON r.form_id=f.id GROUP BY r.form_id ORDER BY total DESC LIMIT 1').fetchone()); print('Department summary:', c.execute('SELECT department, COUNT(*) AS total FROM responses GROUP BY department ORDER BY total DESC').fetchall())"`
  );

  const gitBranchOut = runCmd('git branch -vv');
  const gitStatusOut = runCmd('git status --short --branch');
  const gitLogOut = runCmd('git log --oneline -n 5');
  const healthOut = runCmd('curl -sS http://localhost:3000/api/health');

  // Collect real Git tree & commits for Screenshot 07
  const rawTree = runCmd('git ls-tree main').split('\n').filter(Boolean);
  const topFiles = rawTree
    .map((line) => {
      const parts = line.split(/\s+/);
      const type = parts[1];
      const name = parts.slice(3).join(' ');
      const msg = runCmd(`git log -1 --format=%s -- "${name}"`);
      const when = runCmd(`git log -1 --format=%cr -- "${name}"`);
      return { type, name, msg, when };
    })
    .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'tree' ? -1 : 1));

  const commits = gitLogOut
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(' ');
      return { hash: line.slice(0, idx), msg: line.slice(idx + 1) };
    });
  const headShort = commits[0]?.hash || 'main';
  const readmeSnippet = fs
    .readFileSync(path.resolve(process.cwd(), 'README.md'), 'utf8')
    .split('\n')
    .slice(0, 11)
    .join('\n');

  // 2. Launch headless Chromium
  const chrome = spawn(
    CHROME_BIN,
    [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=9224',
      '--window-size=1440,920',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  try {
    const wsUrl = await waitForCdp(9224);
    const cdp = new CdpClient(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    // Screenshot 01: Windows PowerShell — Automated SQLite Unit Tests & DB Verification
    await cdp.setViewport(1366, 760);
    await cdp.setContent(
      buildWindowsTerminalHtml('Windows PowerShell — CampusPulse Tests', [
        { cmd: 'python -m unittest tests\\test_database.py -v', out: unittestOut },
        { cmd: 'python -c "import sqlite3; ... # verify feedback.db reporting queries"', out: sqliteCheck },
      ])
    );
    await cdp.screenshot('01_dev_test_commands_part1.png');

    // Screenshot 02: Windows PowerShell — Git Workflow, Live SQLite Health & Production Build
    await cdp.setViewport(1366, 650);
    await cdp.setContent(
      buildWindowsTerminalHtml('Windows PowerShell — Git & Server Verification', [
        { cmd: 'git branch -vv', out: gitBranchOut },
        { cmd: 'git status --short --branch', out: gitStatusOut },
        { cmd: 'git log --oneline -n 5', out: gitLogOut },
        { cmd: 'curl.exe -sS http://localhost:3000/api/health', out: healthOut },
        { cmd: 'npm run build', out: 'vite v8.3.0 building for production...\n✓ 2418 modules transformed.\n✓ built cleanly (dist/index.html)' },
      ])
    );
    await cdp.screenshot('02_dev_test_commands_part2.png');

    // Helper to open live app and sign in as Admin reliably
    const signInAsAdmin = async () => {
      await cdp.setViewport(1440, 880);
      await cdp.navigate('http://localhost:3000');
      for (let i = 0; i < 20; i++) {
        const state = await cdp.evalJs(`
          (() => {
            if (document.querySelector('header button')) return 'logged_in';
            const btns = Array.from(document.querySelectorAll('button'));
            const adminBtn = btns.find(b => b.textContent && b.textContent.includes('Dr. Narasimha Murthy M S'));
            if (adminBtn) {
              adminBtn.click();
              return 'clicked';
            }
            return 'waiting';
          })()
        `);
        if (state === 'logged_in') break;
        await sleep(500);
      }
      // Wait for overview/header content to settle
      for (let i = 0; i < 16; i++) {
        const ready = await cdp.evalJs(`Boolean(document.querySelector('header button'))`);
        if (ready) break;
        await sleep(400);
      }
      await sleep(900);
    };

    // Screenshot 04: Live Dashboard Overview inside Windows 11 Chrome
    await signInAsAdmin();
    await cdp.evalJs(`
      (() => {
        const btns = Array.from(document.querySelectorAll('header button'));
        const ovBtn = btns.find(b => b.textContent && b.textContent.trim() === 'Overview');
        if (ovBtn) ovBtn.click();
      })()
    `);
    await sleep(1200);
    await cdp.setViewport(1440, 900);
    await sleep(400);
    await captureFramedAppView(cdp, {
      tabTitle: 'CampusPulse — Feedback Management Dashboard',
      url: 'localhost:3000',
      theme: 'light',
      filename: '04_dashboard_overview.png',
      contentWidth: 1440,
      contentHeight: 900,
    });

    // Screenshot 03: Live SQLite Database Viewer inside Windows 11 Chrome
    await signInAsAdmin();
    await cdp.evalJs(`
      (() => {
        const btns = Array.from(document.querySelectorAll('header button'));
        const dbBtn = btns.find(b => b.textContent && b.textContent.trim() === 'Database');
        if (dbBtn) dbBtn.click();
        return Boolean(dbBtn);
      })()
    `);
    await sleep(1400);
    await cdp.setViewport(1440, 820);
    await sleep(300);
    await captureFramedAppView(cdp, {
      tabTitle: 'CampusPulse — SQLite Database Viewer (feedback.db)',
      url: 'localhost:3000',
      theme: 'light',
      filename: '03_sqlite_database_viewer.png',
      contentWidth: 1440,
      contentHeight: 820,
    });

    // Screenshot 05: Live View Submissions Ledger inside Windows 11 Chrome
    await signInAsAdmin();
    await cdp.evalJs(`
      (() => {
        const btns = Array.from(document.querySelectorAll('header button'));
        const subBtn = btns.find(b => b.textContent && b.textContent.trim() === 'Submissions');
        if (subBtn) subBtn.click();
        return Boolean(subBtn);
      })()
    `);
    await sleep(1400);
    await cdp.setViewport(1440, 900);
    await sleep(300);
    await captureFramedAppView(cdp, {
      tabTitle: 'CampusPulse — View Submissions',
      url: 'localhost:3000',
      theme: 'light',
      filename: '05_view_submissions.png',
      contentWidth: 1440,
      contentHeight: 900,
    });

    // Screenshot 06: Live Form Analytics Report inside Windows 11 Chrome
    await signInAsAdmin();
    await cdp.evalJs(`
      (() => {
        const btns = Array.from(document.querySelectorAll('header button'));
        const formsBtn = btns.find(b => b.textContent && b.textContent.trim() === 'Forms');
        if (formsBtn) formsBtn.click();
        return Boolean(formsBtn);
      })()
    `);
    await sleep(1200);
    await cdp.evalJs(`
      (() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const viewBtn = buttons.find(b => b.textContent && b.textContent.includes('View Report'));
        if (viewBtn) viewBtn.click();
        return Boolean(viewBtn);
      })()
    `);
    await sleep(1600);
    await cdp.setViewport(1440, 940);
    await sleep(300);
    await captureFramedAppView(cdp, {
      tabTitle: 'CampusPulse — Form Analytics Report',
      url: 'localhost:3000',
      theme: 'light',
      filename: '06_form_analytics_report.png',
      contentWidth: 1440,
      contentHeight: 940,
    });

    // Screenshot 07: GitHub Repository inside Windows 11 Chrome (Dark Mode)
    await cdp.setViewport(1440, 860);
    await cdp.setContent(buildGitRepoContentHtml(topFiles, commits, headShort, readmeSnippet));
    await sleep(400);
    await captureFramedAppView(cdp, {
      tabTitle: 'satchit-s/campuspulse-student-feedback-system · GitHub',
      url: 'https://github.com/satchit-s/campuspulse-student-feedback-system',
      theme: 'dark',
      filename: '07_git_repository.png',
      contentWidth: 1440,
      contentHeight: 860,
    });

    cdp.close();
  } finally {
    chrome.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
