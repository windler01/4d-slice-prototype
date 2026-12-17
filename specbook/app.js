// SpecBook — Zero-dependency Interactive Game Design Notebook & Async Antigravity Interface
// Supports Markdown editing/preview, inline images & HTML5 audio players,
// GitHub Contents API commit-on-save (iPad Safari friendly), LCS version diffing & rollback,
// and structured READY FOR AG / IMPLEMENTED handoffs.

(function () {
  'use strict';

  const LS_CFG_KEY = 'specbook_cfg_v1';
  const LS_DRAFTS_KEY = 'specbook_drafts_v1';
  const LS_HIST_KEY = 'specbook_local_hist_v1';

  // ---- DOM Refs ----
  const btnToggleNav = document.getElementById('btnToggleNav');
  const navSidebar = document.getElementById('navSidebar');
  const connPill = document.getElementById('connPill');
  const chapterListEl = document.getElementById('chapterList');
  const chapterStatusEl = document.getElementById('chapterStatus');
  const activeDocTitle = document.getElementById('activeDocTitle');
  const activeDocFile = document.getElementById('activeDocFile');
  const dirtyBadge = document.getElementById('dirtyBadge');
  const panesWrap = document.getElementById('panesWrap');
  const mdEditor = document.getElementById('mdEditor');
  const mdPreview = document.getElementById('mdPreview');

  const btnSave = document.getElementById('btnSave');
  const btnHistory = document.getElementById('btnHistory');
  const btnAssets = document.getElementById('btnAssets');
  const btnQuickAsset = document.getElementById('btnQuickAsset');
  const btnCopyPrompt = document.getElementById('btnCopyPrompt');
  const btnSettings = document.getElementById('btnSettings');
  const btnNewChapter = document.getElementById('btnNewChapter');
  const btnExportMd = document.getElementById('btnExportMd');
  const btnRefreshRepo = document.getElementById('btnRefreshRepo');

  // Modals
  const modalSave = document.getElementById('modalSave');
  const saveModeInfo = document.getElementById('saveModeInfo');
  const commitMessage = document.getElementById('commitMessage');
  const chkMarkReady = document.getElementById('chkMarkReady');
  const btnConfirmSave = document.getElementById('btnConfirmSave');

  const modalHistory = document.getElementById('modalHistory');
  const histDocLabel = document.getElementById('histDocLabel');
  const historyList = document.getElementById('historyList');
  const diffHeader = document.getElementById('diffHeader');
  const diffViewer = document.getElementById('diffViewer');
  const btnRestoreOnly = document.getElementById('btnRestoreOnly');
  const btnRestoreForAG = document.getElementById('btnRestoreForAG');

  const modalAssets = document.getElementById('modalAssets');
  const inputUploadImg = document.getElementById('inputUploadImg');
  const inputUploadAudio = document.getElementById('inputUploadAudio');
  const uploadStatus = document.getElementById('uploadStatus');
  const refTitle = document.getElementById('refTitle');
  const refUrl = document.getElementById('refUrl');
  const refNote = document.getElementById('refNote');
  const btnInsertRef = document.getElementById('btnInsertRef');
  const imageGallery = document.getElementById('imageGallery');
  const audioGallery = document.getElementById('audioGallery');

  const modalNewChapter = document.getElementById('modalNewChapter');
  const newChapTitle = document.getElementById('newChapTitle');
  const newChapFile = document.getElementById('newChapFile');
  const newChapSummary = document.getElementById('newChapSummary');
  const btnCreateChapter = document.getElementById('btnCreateChapter');

  const modalSettings = document.getElementById('modalSettings');
  const cfgOwner = document.getElementById('cfgOwner');
  const cfgRepo = document.getElementById('cfgRepo');
  const cfgBranch = document.getElementById('cfgBranch');
  const cfgToken = document.getElementById('cfgToken');
  const connTestResult = document.getElementById('connTestResult');
  const btnClearToken = document.getElementById('btnClearToken');
  const btnTestSaveCfg = document.getElementById('btnTestSaveCfg');

  const sbToast = document.getElementById('sbToast');

  // ---- App State ----
  let manifest = {
    title: '4D Game — SpecBook',
    repo: { owner: 'windler01', name: '4d-slice-prototype', branch: 'main', basePath: 'specbook' },
    chapters: [],
  };

  let cfg = {
    owner: 'windler01',
    repo: '4d-slice-prototype',
    branch: 'main',
    basePath: 'specbook',
    token: '',
  };

  let activeChapter = null;
  let savedText = '';
  let isDirty = false;
  let selectedHistoryItem = null;
  let assetUrlCache = {}; // relPath -> live download_url
  let toastTimer = null;

  // ---- Helpers ----

  function toast(msg, tone = 'info') {
    sbToast.textContent = msg;
    sbToast.dataset.tone = tone;
    sbToast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => sbToast.classList.remove('visible'), 3200);
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const clean = (b64 || '').replace(/\s+/g, '');
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function statusClass(st) {
    if (st === 'READY FOR AG') return 'READY';
    if (st === 'IN REVIEW') return 'REVIEW';
    if (st === 'IMPLEMENTED') return 'IMPLEMENTED';
    return 'DRAFT';
  }

  function loadStoredCfg() {
    try {
      const raw = localStorage.getItem(LS_CFG_KEY);
      if (raw) Object.assign(cfg, JSON.parse(raw));
    } catch (_) {}
    updateConnPill();
  }

  function saveStoredCfg() {
    localStorage.setItem(LS_CFG_KEY, JSON.stringify(cfg));
    updateConnPill();
  }

  function updateConnPill() {
    if (cfg.token) {
      connPill.textContent = `GitHub: ${cfg.owner}/${cfg.repo}`;
      connPill.className = 'conn-pill online';
    } else {
      connPill.textContent = 'Local / Read-Only';
      connPill.className = 'conn-pill offline';
    }
  }

  function getDrafts() {
    try { return JSON.parse(localStorage.getItem(LS_DRAFTS_KEY) || '{}'); }
    catch (_) { return {}; }
  }

  function setDraft(file, text) {
    const d = getDrafts();
    if (text === null) delete d[file];
    else d[file] = text;
    localStorage.setItem(LS_DRAFTS_KEY, JSON.stringify(d));
  }

  function getLocalHistory(file) {
    try {
      const all = JSON.parse(localStorage.getItem(LS_HIST_KEY) || '{}');
      return all[file] || [];
    } catch (_) { return []; }
  }

  function pushLocalHistory(file, text, message) {
    try {
      const all = JSON.parse(localStorage.getItem(LS_HIST_KEY) || '{}');
      const list = all[file] || [];
      list.unshift({
        source: 'local',
        sha: 'local-' + Date.now(),
        message: message || 'Local snapshot',
        date: new Date().toISOString(),
        author: 'Local Browser',
        content: text,
      });
      all[file] = list.slice(0, 25);
      localStorage.setItem(LS_HIST_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  // ---- GitHub REST API ----

  function ghHeaders(extra = {}) {
    const h = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...extra,
    };
    if (cfg.token) h.Authorization = `Bearer ${cfg.token}`;
    return h;
  }

  function fullRepoPath(relPath) {
    const base = (cfg.basePath || 'specbook').replace(/^\/+|\/+$/g, '');
    const clean = relPath.replace(/^\/+/, '');
    return base ? `${base}/${clean}` : clean;
  }

  async function ghGetContents(relPath, ref = null) {
    const path = fullRepoPath(relPath);
    const q = ref ? `?ref=${encodeURIComponent(ref)}` : `?ref=${encodeURIComponent(cfg.branch)}`;
    const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${path}${q}`;
    const res = await fetch(url, { headers: ghHeaders(), cache: 'no-store' });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`GitHub GET ${res.status}: ${txt.slice(0, 140)}`);
    }
    return res.json();
  }

  async function ghPutContents(relPath, base64Content, message) {
    if (!cfg.token) throw new Error('No GitHub token configured.');
    const path = fullRepoPath(relPath);
    let sha = undefined;
    try {
      const existing = await ghGetContents(relPath);
      if (existing && existing.sha) sha = existing.sha;
    } catch (_) {
      // New file
    }
    const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${path}`;
    const body = {
      message,
      content: base64Content,
      branch: cfg.branch,
    };
    if (sha) body.sha = sha;
    const res = await fetch(url, {
      method: 'PUT',
      headers: ghHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `GitHub PUT failed (${res.status})`);
    }
    return res.json();
  }

  async function ghListCommits(relPath) {
    const path = fullRepoPath(relPath);
    const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/commits?sha=${encodeURIComponent(cfg.branch)}&path=${encodeURIComponent(path)}&per_page=25`;
    const res = await fetch(url, { headers: ghHeaders(), cache: 'no-store' });
    if (!res.ok) throw new Error(`Commits fetch failed (${res.status})`);
    return res.json();
  }

  async function fetchTextFile(relPath) {
    // Prefer GitHub API when connected so freshly saved commits appear instantly (zero Pages cache lag!)
    if (cfg.token) {
      try {
        const data = await ghGetContents(relPath);
        if (data && data.content) return base64ToUtf8(data.content);
      } catch (e) {
        console.warn('GitHub API read fallback to static:', e.message);
      }
    }
    const res = await fetch(`./${relPath}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Could not load ${relPath} (${res.status})`);
    return res.text();
  }

  // ---- Markdown Renderer (Zero Dependencies) ----

  function resolveAssetSrc(rawSrc) {
    const s = (rawSrc || '').trim();
    if (/^https?:\/\//i.test(s) || /^data:/i.test(s)) return s;
    const norm = s.replace(/^\.\//, '');
    if (assetUrlCache[norm]) return assetUrlCache[norm];
    return `./${norm}`;
  }

  function renderInline(line) {
    let out = escapeHtml(line);
    // Inline code first (protect content inside backticks)
    const codeSlots = [];
    out = out.replace(/`([^`]+)`/g, (_, c) => {
      codeSlots.push(`<code>${c}</code>`);
      return `\u0000CODE${codeSlots.length - 1}\u0000`;
    });

    // Images & Audio embeds: ![alt](src)
    out = out.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => {
      const cleanSrc = resolveAssetSrc(src);
      const isAudio = /^audio:/i.test(alt) || /\.(mp3|wav|ogg|m4a|aac|flac)(\?.*)?$/i.test(src);
      if (isAudio) {
        const label = alt.replace(/^audio:\s*/i, '') || src.split('/').pop();
        return `<div class="md-audio-card"><span>🔊 ${label}</span><audio controls preload="metadata" src="${escapeHtml(cleanSrc)}"></audio></div>`;
      }
      return `<img src="${escapeHtml(cleanSrc)}" alt="${alt}" loading="lazy" />`;
    });

    // Links: [text](url)
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => {
      const safeUrl = url.trim();
      if (/^javascript:/i.test(safeUrl)) return text;
      const ext = /^https?:\/\//i.test(safeUrl) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${escapeHtml(safeUrl)}"${ext}>${text}</a>`;
    });

    // Bold & Italic
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    // Status pills
    out = out.replace(/\bREADY FOR AG\b/g, '<span class="md-tag ready">READY FOR AG</span>');
    out = out.replace(/\bIMPLEMENTED\b/g, '<span class="md-tag impl">IMPLEMENTED</span>');
    out = out.replace(/\bIN REVIEW\b/g, '<span class="md-tag review">IN REVIEW</span>');

    // Restore code slots
    out = out.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeSlots[Number(idx)]);
    return out;
  }

  function renderMarkdown(md) {
    // Strip HTML comments like template examples
    const cleaned = (md || '').replace(/<!--[\s\S]*?-->/g, '');
    const lines = cleaned.replace(/\r\n/g, '\n').split('\n');
    const html = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Fenced code block
      if (/^\s*```/.test(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) {
          buf.push(escapeHtml(lines[i]));
          i++;
        }
        i++;
        html.push(`<pre><code>${buf.join('\n')}</code></pre>`);
        continue;
      }

      // Blank line
      if (/^\s*$/.test(line)) { i++; continue; }

      // Horizontal rule
      if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) {
        html.push('<hr />');
        i++;
        continue;
      }

      // Headings
      const hMatch = line.match(/^(#{1,3})\s+(.*)$/);
      if (hMatch) {
        const lvl = hMatch[1].length;
        html.push(`<h${lvl}>${renderInline(hMatch[2])}</h${lvl}>`);
        i++;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(line)) {
        const bq = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          bq.push(renderInline(lines[i].replace(/^>\s?/, '')));
          i++;
        }
        html.push(`<blockquote>${bq.join('<br />')}</blockquote>`);
        continue;
      }

      // Markdown table
      if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*[-:]+/.test(lines[i + 1])) {
        const parseRow = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const headers = parseRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && !/^\s*$/.test(lines[i])) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        let tbl = '<table><thead><tr>' + headers.map((h) => `<th>${renderInline(h)}</th>`).join('') + '</tr></thead><tbody>';
        for (const r of rows) {
          tbl += '<tr>' + r.map((c) => `<td>${renderInline(c)}</td>`).join('') + '</tr>';
        }
        tbl += '</tbody></table>';
        html.push(tbl);
        continue;
      }

      // Unordered list / checklist
      if (/^\s*[-*]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
          let body = lines[i].replace(/^\s*[-*]\s+/, '');
          if (/^\[ \]\s+/.test(body)) {
            body = '☐ ' + body.replace(/^\[ \]\s+/, '');
          } else if (/^\[[xX]\]\s+/.test(body)) {
            body = '☑ ' + body.replace(/^\[[xX]\]\s+/, '');
          }
          items.push(`<li>${renderInline(body)}</li>`);
          i++;
        }
        html.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\s*\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          const body = lines[i].replace(/^\s*\d+\.\s+/, '');
          items.push(`<li>${renderInline(body)}</li>`);
          i++;
        }
        html.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      // Paragraph
      const para = [];
      while (
        i < lines.length &&
        !/^\s*$/.test(lines[i]) &&
        !/^(#{1,3}\s|>\s?|\s*[-*]\s+|\s*\d+\.\s+|\s*```|\s*---+\s*$)/.test(lines[i])
      ) {
        para.push(renderInline(lines[i]));
        i++;
      }
      html.push(`<p>${para.join('<br />')}</p>`);
    }

    return html.join('\n');
  }

  // ---- LCS Line Diff Engine ----

  function computeLineDiff(oldText, newText) {
    const a = (oldText || '').replace(/\r\n/g, '\n').split('\n');
    const b = (newText || '').replace(/\r\n/g, '\n').split('\n');
    const n = a.length;
    const m = b.length;

    // Guard for huge files
    if (n * m > 350000) {
      return [
        ...a.map((text) => ({ type: 'del', text })),
        ...b.map((text) => ({ type: 'add', text })),
      ];
    }

    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
        else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }

    const diff = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        diff.push({ type: 'eq', text: a[i] });
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        diff.push({ type: 'del', text: a[i] });
        i++;
      } else {
        diff.push({ type: 'add', text: b[j] });
        j++;
      }
    }
    while (i < n) { diff.push({ type: 'del', text: a[i++] }); }
    while (j < m) { diff.push({ type: 'add', text: b[j++] }); }
    return diff;
  }

  // ---- Core Notebook UI ----

  function renderChapterList() {
    chapterListEl.innerHTML = '';
    const drafts = getDrafts();
    for (const ch of manifest.chapters) {
      const btn = document.createElement('button');
      btn.className = 'chapter-item' + (activeChapter && activeChapter.id === ch.id ? ' active' : '');
      const hasDraft = drafts[ch.file] !== undefined;
      btn.innerHTML = `
        <div class="chap-row">
          <span class="chap-name">${escapeHtml(ch.title)}${hasDraft ? ' ●' : ''}</span>
          <span class="status-dot ${statusClass(ch.status)}" title="${escapeHtml(ch.status)}"></span>
        </div>
        <span class="chap-summary">${escapeHtml(ch.summary || '')}</span>
      `;
      btn.addEventListener('click', () => {
        openChapter(ch);
        if (window.innerWidth <= 900) navSidebar.classList.add('collapsed');
      });
      chapterListEl.appendChild(btn);
    }
  }

  function updateDirtyUI() {
    isDirty = mdEditor.value !== savedText;
    dirtyBadge.classList.toggle('hidden', !isDirty);
    if (activeChapter) {
      setDraft(activeChapter.file, isDirty ? mdEditor.value : null);
    }
    mdPreview.innerHTML = renderMarkdown(mdEditor.value);
  }

  async function openChapter(ch) {
    activeChapter = ch;
    activeDocTitle.textContent = ch.title;
    activeDocFile.textContent = ch.file;
    chapterStatusEl.value = ch.status || 'DRAFT';
    renderChapterList();

    try {
      const text = await fetchTextFile(ch.file);
      savedText = text;
      const drafts = getDrafts();
      if (drafts[ch.file] !== undefined && drafts[ch.file] !== text) {
        mdEditor.value = drafts[ch.file];
        toast('Restored unsaved local draft for this chapter.', 'info');
      } else {
        mdEditor.value = text;
      }
      updateDirtyUI();
    } catch (err) {
      mdEditor.value = `# ${ch.title}\n\n*(Could not load file: ${err.message})*`;
      savedText = '';
      updateDirtyUI();
      toast(err.message, 'warn');
    }
  }

  async function loadManifestAndStart() {
    try {
      const raw = await fetchTextFile('manifest.json');
      manifest = JSON.parse(raw);
      if (manifest.repo && !localStorage.getItem(LS_CFG_KEY)) {
        cfg.owner = manifest.repo.owner || cfg.owner;
        cfg.repo = manifest.repo.name || cfg.repo;
        cfg.branch = manifest.repo.branch || cfg.branch;
        cfg.basePath = manifest.repo.basePath || cfg.basePath;
      }
    } catch (err) {
      toast('Failed to load manifest.json: ' + err.message, 'warn');
    }
    renderChapterList();
    if (manifest.chapters.length > 0) {
      await openChapter(manifest.chapters[0]);
    }
    refreshAssetCacheQuietly();
  }

  async function refreshAssetCacheQuietly() {
    for (const sub of ['assets/images', 'assets/audio']) {
      try {
        const list = await ghGetContents(sub);
        if (Array.isArray(list)) {
          for (const item of list) {
            if (item.type === 'file' && item.download_url) {
              assetUrlCache[`${sub}/${item.name}`] = item.download_url;
            }
          }
        }
      } catch (_) {}
    }
    mdPreview.innerHTML = renderMarkdown(mdEditor.value);
  }

  // ---- View Mode Tabs ----
  function setViewMode(mode) {
    panesWrap.className = `panes-wrap mode-${mode}`;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === mode);
    });
  }
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => setViewMode(btn.dataset.view));
  });

  // ---- Formatting Toolbar ----
  function insertAtCursor(before, after = '', placeholder = '') {
    const start = mdEditor.selectionStart;
    const end = mdEditor.selectionEnd;
    const sel = mdEditor.value.slice(start, end) || placeholder;
    const rep = before + sel + after;
    mdEditor.value = mdEditor.value.slice(0, start) + rep + mdEditor.value.slice(end);
    mdEditor.focus();
    mdEditor.selectionStart = start + before.length;
    mdEditor.selectionEnd = start + before.length + sel.length;
    updateDirtyUI();
  }

  document.querySelectorAll('.tb-btn[data-md]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cmd = btn.dataset.md;
      if (cmd === 'h2') insertAtCursor('\n## ', '\n', 'Section Heading');
      else if (cmd === 'bold') insertAtCursor('**', '**', 'bold text');
      else if (cmd === 'italic') insertAtCursor('*', '*', 'italic text');
      else if (cmd === 'check') insertAtCursor('\n- [ ] ', '', 'Idea or task');
      else if (cmd === 'link') insertAtCursor('[', '](https://)', 'Reference Link');
      else if (cmd === 'req') {
        const id = 'REQ-' + String(Math.floor(100 + Math.random() * 900));
        insertAtCursor(
          `\n### [${id}] `,
          `\n- **Status:** READY FOR AG\n- **Details:** Describe the change you want Antigravity to build.\n`,
          'Short Request Title'
        );
      }
    });
  });

  // ---- Save & Commit ----
  function openModal(el) { el.classList.remove('hidden'); }
  function closeModal(el) { el.classList.add('hidden'); }

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(document.getElementById(btn.dataset.close)));
  });

  btnSave.addEventListener('click', () => {
    if (!activeChapter) return;
    commitMessage.value = `Update ${activeChapter.title}`;
    chkMarkReady.checked = activeChapter.status === 'READY FOR AG';
    saveModeInfo.innerHTML = cfg.token
      ? `Connected to <strong>${escapeHtml(cfg.owner)}/${escapeHtml(cfg.repo)}</strong> (${escapeHtml(cfg.branch)}). Saving creates a real Git commit.`
      : `No GitHub token connected yet — saving stores a local browser version snapshot. Click <strong>⚙</strong> to enable direct GitHub commits from your iPad.`;
    btnConfirmSave.textContent = cfg.token ? 'Save & Commit to GitHub' : 'Save Local Snapshot';
    openModal(modalSave);
  });

  async function saveChapterNow(text, msg, newStatus = null) {
    if (!activeChapter) return;
    const statusChanged = newStatus && newStatus !== activeChapter.status;
    if (newStatus) {
      activeChapter.status = newStatus;
      chapterStatusEl.value = newStatus;
    }

    pushLocalHistory(activeChapter.file, text, msg);

    if (cfg.token) {
      btnConfirmSave.disabled = true;
      btnConfirmSave.textContent = 'Committing…';
      try {
        await ghPutContents(activeChapter.file, utf8ToBase64(text), `[SpecBook] ${msg}`);
        if (statusChanged) {
          await ghPutContents('manifest.json', utf8ToBase64(JSON.stringify(manifest, null, 2) + '\n'), `[SpecBook] Set ${activeChapter.id} status to ${activeChapter.status}`);
        }
        savedText = text;
        setDraft(activeChapter.file, null);
        updateDirtyUI();
        renderChapterList();
        toast('Committed version to GitHub!', 'success');
      } catch (err) {
        toast('GitHub save failed: ' + err.message, 'warn');
        throw err;
      } finally {
        btnConfirmSave.disabled = false;
      }
    } else {
      savedText = text;
      setDraft(activeChapter.file, null);
      updateDirtyUI();
      renderChapterList();
      toast('Saved local version snapshot (connect GitHub ⚙ to push).', 'info');
    }
  }

  btnConfirmSave.addEventListener('click', async () => {
    const msg = commitMessage.value.trim() || `Update ${activeChapter.title}`;
    const newStatus = chkMarkReady.checked ? 'READY FOR AG' : chapterStatusEl.value;
    try {
      await saveChapterNow(mdEditor.value, msg, newStatus);
      closeModal(modalSave);
    } catch (_) {}
  });

  chapterStatusEl.addEventListener('change', async () => {
    if (!activeChapter) return;
    activeChapter.status = chapterStatusEl.value;
    renderChapterList();
    if (cfg.token) {
      try {
        await ghPutContents('manifest.json', utf8ToBase64(JSON.stringify(manifest, null, 2) + '\n'), `[SpecBook] Status ${activeChapter.id} → ${activeChapter.status}`);
        toast(`Status updated to ${activeChapter.status}`, 'success');
      } catch (err) {
        toast('Status sync failed: ' + err.message, 'warn');
      }
    }
  });

  // ---- History & Diff Drawer ----

  async function openHistoryDrawer() {
    if (!activeChapter) return;
    histDocLabel.textContent = activeChapter.title;
    historyList.innerHTML = '<div class="muted-note" style="padding:8px;">Loading commit history…</div>';
    diffHeader.textContent = 'Select a version on the left to inspect changes vs. your current editor text';
    diffViewer.innerHTML = '';
    btnRestoreOnly.disabled = true;
    btnRestoreForAG.disabled = true;
    selectedHistoryItem = null;
    openModal(modalHistory);

    const items = [];
    // 1. GitHub commits
    try {
      const commits = await ghListCommits(activeChapter.file);
      for (const c of commits) {
        items.push({
          source: 'git',
          sha: c.sha,
          shortSha: c.sha.slice(0, 7),
          message: (c.commit && c.commit.message) || 'Commit',
          date: c.commit && c.commit.author ? c.commit.author.date : '',
          author: c.commit && c.commit.author ? c.commit.author.name : 'git',
        });
      }
    } catch (err) {
      items.push({
        source: 'error',
        message: 'Could not fetch GitHub commits (' + err.message + ')',
        date: '',
        author: '',
      });
    }

    // 2. Local snapshots
    const locals = getLocalHistory(activeChapter.file);
    for (const l of locals) items.push(l);

    historyList.innerHTML = '';
    if (items.length === 0) {
      historyList.innerHTML = '<div class="muted-note" style="padding:8px;">No saved versions yet.</div>';
      return;
    }

    items.forEach((item) => {
      if (item.source === 'error') {
        const div = document.createElement('div');
        div.className = 'muted-note';
        div.style.padding = '6px';
        div.textContent = item.message;
        historyList.appendChild(div);
        return;
      }
      const btn = document.createElement('button');
      btn.className = 'hist-item';
      const when = item.date ? new Date(item.date).toLocaleString() : '';
      const tag = item.source === 'git' ? `git:${item.shortSha}` : 'local';
      btn.innerHTML = `
        <span class="hist-msg">${escapeHtml(item.message.split('\n')[0])}</span>
        <span class="hist-meta">${escapeHtml(tag)} · ${escapeHtml(item.author)} · ${escapeHtml(when)}</span>
      `;
      btn.addEventListener('click', () => selectHistoryVersion(item, btn));
      historyList.appendChild(btn);
    });
  }

  async function selectHistoryVersion(item, btnEl) {
    historyList.querySelectorAll('.hist-item').forEach((b) => b.classList.remove('active'));
    btnEl.classList.add('active');
    diffHeader.textContent = 'Loading version…';
    diffViewer.innerHTML = '';

    try {
      let oldContent = item.content;
      if (item.source === 'git') {
        const data = await ghGetContents(activeChapter.file, item.sha);
        oldContent = base64ToUtf8(data.content);
      }
      selectedHistoryItem = { ...item, content: oldContent };
      const diff = computeLineDiff(oldContent, mdEditor.value);
      let adds = 0, dels = 0;
      diffViewer.innerHTML = diff.map((d) => {
        if (d.type === 'add') adds++;
        if (d.type === 'del') dels++;
        const prefix = d.type === 'add' ? '+ ' : d.type === 'del' ? '− ' : '  ';
        return `<div class="diff-line diff-${d.type}">${escapeHtml(prefix + d.text)}</div>`;
      }).join('');
      const label = item.source === 'git' ? item.shortSha : 'Local Snapshot';
      diffHeader.textContent = `Comparing ${label} → Current (+${adds} / −${dels} lines)`;
      btnRestoreOnly.disabled = false;
      btnRestoreForAG.disabled = false;
    } catch (err) {
      diffHeader.textContent = 'Failed to load version: ' + err.message;
    }
  }

  btnRestoreOnly.addEventListener('click', () => {
    if (!selectedHistoryItem) return;
    mdEditor.value = selectedHistoryItem.content;
    updateDirtyUI();
    closeModal(modalHistory);
    toast('Loaded older version into editor. Review and hit Save Version when ready.', 'info');
  });

  btnRestoreForAG.addEventListener('click', async () => {
    if (!selectedHistoryItem || !activeChapter) return;
    const refLabel = selectedHistoryItem.shortSha || 'local snapshot';
    mdEditor.value = selectedHistoryItem.content;
    updateDirtyUI();
    closeModal(modalHistory);

    try {
      await saveChapterNow(
        mdEditor.value,
        `Restore ${activeChapter.title} to ${refLabel} (re-implement)`,
        'READY FOR AG'
      );
      // Also append rollback entry to 04-ag-requests.md if connected and not already on it
      if (cfg.token && activeChapter.file !== 'docs/04-ag-requests.md') {
        try {
          const reqText = await fetchTextFile('docs/04-ag-requests.md');
          const entry = `\n### [ROLLBACK] Re-implement ${activeChapter.title} from ${refLabel}\n- **Status:** READY FOR AG\n- **File:** \`${activeChapter.file}\`\n- **Details:** Restored previous version (${refLabel}) in SpecBook; please re-implement the game to match it.\n`;
          await ghPutContents('docs/04-ag-requests.md', utf8ToBase64(reqText + entry), `[SpecBook] Log rollback request for ${activeChapter.id}`);
        } catch (_) {}
      }
      toast(`Restored ${refLabel} & marked READY FOR AG!`, 'success');
    } catch (_) {}
  });

  btnHistory.addEventListener('click', openHistoryDrawer);

  // ---- Assets & Reference Hub ----

  async function openAssetsDrawer() {
    openModal(modalAssets);
    await refreshAssetsGalleries();
  }

  async function refreshAssetsGalleries() {
    imageGallery.innerHTML = '<div class="muted-note">Loading images…</div>';
    audioGallery.innerHTML = '<div class="muted-note">Loading audio…</div>';

    // Images
    try {
      const imgs = await ghGetContents('assets/images');
      const files = Array.isArray(imgs) ? imgs.filter((f) => f.type === 'file' && !f.name.startsWith('.')) : [];
      imageGallery.innerHTML = '';
      if (files.length === 0) {
        imageGallery.innerHTML = '<div class="muted-note">No images yet — upload a sketch or background above!</div>';
      } else {
        for (const f of files) {
          const rel = `assets/images/${f.name}`;
          if (f.download_url) assetUrlCache[rel] = f.download_url;
          const card = document.createElement('div');
          card.className = 'asset-card';
          card.innerHTML = `
            <img src="${escapeHtml(f.download_url || './' + rel)}" alt="${escapeHtml(f.name)}" loading="lazy" />
            <div class="asset-card-foot">
              <span class="asset-name">${escapeHtml(f.name)}</span>
              <button class="btn-accent btn-sm">Insert into Doc</button>
            </div>
          `;
          card.querySelector('button').addEventListener('click', () => {
            insertAtCursor(`\n![${f.name.replace(/\.[^.]+$/, '')}](${rel})\n`);
            closeModal(modalAssets);
            toast(`Inserted ${f.name}`, 'success');
          });
          imageGallery.appendChild(card);
        }
      }
    } catch (_) {
      // Offline / static fallback with starter SVG
      imageGallery.innerHTML = `
        <div class="asset-card">
          <img src="./assets/images/4d-axes-reference.svg" alt="4d-axes-reference.svg" />
          <div class="asset-card-foot">
            <span class="asset-name">4d-axes-reference.svg</span>
            <button id="fallbackInsImg" class="btn-accent btn-sm">Insert into Doc</button>
          </div>
        </div>
      `;
      const fb = document.getElementById('fallbackInsImg');
      if (fb) fb.addEventListener('click', () => {
        insertAtCursor('\n![4D Axes Reference](assets/images/4d-axes-reference.svg)\n');
        closeModal(modalAssets);
      });
    }

    // Audio
    try {
      const auds = await ghGetContents('assets/audio');
      const files = Array.isArray(auds) ? auds.filter((f) => f.type === 'file' && !f.name.startsWith('.')) : [];
      audioGallery.innerHTML = '';
      if (files.length === 0) {
        audioGallery.innerHTML = '<div class="muted-note">No audio clips yet — upload .mp3, .wav, or .ogg files above!</div>';
      } else {
        for (const f of files) {
          const rel = `assets/audio/${f.name}`;
          if (f.download_url) assetUrlCache[rel] = f.download_url;
          const row = document.createElement('div');
          row.className = 'audio-row';
          row.innerHTML = `
            <span class="asset-name">🔊 ${escapeHtml(f.name)}</span>
            <audio controls preload="metadata" src="${escapeHtml(f.download_url || './' + rel)}"></audio>
            <button class="btn-accent btn-sm">Insert Player</button>
          `;
          row.querySelector('button').addEventListener('click', () => {
            insertAtCursor(`\n![audio: ${f.name.replace(/\.[^.]+$/, '')}](${rel})\n`);
            closeModal(modalAssets);
            toast(`Inserted audio player for ${f.name}`, 'success');
          });
          audioGallery.appendChild(row);
        }
      }
    } catch (_) {
      audioGallery.innerHTML = '<div class="muted-note">Connect GitHub (⚙) to upload and browse audio files in assets/audio/.</div>';
    }
  }

  function handleAssetUpload(file, folder) {
    if (!file) return;
    if (!cfg.token) {
      toast('Connect your GitHub token (⚙) first to upload media files.', 'warn');
      return;
    }
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').toLowerCase();
    const relPath = `assets/${folder}/${safeName}`;
    uploadStatus.textContent = `Uploading ${safeName}…`;

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result || '');
        const b64 = dataUrl.split(',')[1] || '';
        const res = await ghPutContents(relPath, b64, `[SpecBook] Upload asset ${relPath}`);
        if (res && res.content && res.content.download_url) {
          assetUrlCache[relPath] = res.content.download_url;
        }
        uploadStatus.textContent = `Uploaded ${safeName}!`;
        toast(`Uploaded ${safeName} to GitHub!`, 'success');
        await refreshAssetsGalleries();
      } catch (err) {
        uploadStatus.textContent = 'Upload error: ' + err.message;
        toast('Upload failed: ' + err.message, 'warn');
      }
    };
    reader.readAsDataURL(file);
  }

  inputUploadImg.addEventListener('change', (e) => {
    handleAssetUpload(e.target.files[0], 'images');
    e.target.value = '';
  });
  inputUploadAudio.addEventListener('change', (e) => {
    handleAssetUpload(e.target.files[0], 'audio');
    e.target.value = '';
  });

  btnInsertRef.addEventListener('click', () => {
    const t = refTitle.value.trim() || 'Reference';
    const u = refUrl.value.trim();
    const n = refNote.value.trim();
    if (!u) { toast('Paste a URL first.', 'warn'); return; }
    insertAtCursor(`\n- [${t}](${u})${n ? ' — ' + n : ''}\n`);
    refTitle.value = '';
    refUrl.value = '';
    refNote.value = '';
    closeModal(modalAssets);
    toast('Inserted reference link!', 'success');
  });

  btnAssets.addEventListener('click', openAssetsDrawer);
  btnQuickAsset.addEventListener('click', openAssetsDrawer);

  // ---- New Chapter ----
  btnNewChapter.addEventListener('click', () => {
    const nextNum = String(manifest.chapters.length).padStart(2, '0');
    newChapTitle.value = `${nextNum} · `;
    newChapFile.value = `${nextNum}-new-chapter.md`;
    newChapSummary.value = '';
    openModal(modalNewChapter);
  });

  btnCreateChapter.addEventListener('click', async () => {
    const title = newChapTitle.value.trim();
    let fname = newChapFile.value.trim().replace(/^docs\//, '').replace(/[^a-zA-Z0-9._-]/g, '-');
    if (!title || !fname) { toast('Enter both title and filename.', 'warn'); return; }
    if (!fname.endsWith('.md')) fname += '.md';
    const rel = `docs/${fname}`;
    const ch = {
      id: fname.replace(/\.md$/, ''),
      file: rel,
      title,
      status: 'DRAFT',
      summary: newChapSummary.value.trim(),
    };
    const starter = `# ${title}\n\n${ch.summary ? '> ' + ch.summary + '\n\n' : ''}*(Start writing your spec notes here…)*\n`;
    manifest.chapters.push(ch);

    if (cfg.token) {
      try {
        await ghPutContents(rel, utf8ToBase64(starter), `[SpecBook] Create chapter ${title}`);
        await ghPutContents('manifest.json', utf8ToBase64(JSON.stringify(manifest, null, 2) + '\n'), `[SpecBook] Add ${title} to manifest`);
        toast(`Created ${title} on GitHub!`, 'success');
      } catch (err) {
        toast('GitHub create failed: ' + err.message, 'warn');
        manifest.chapters.pop();
        return;
      }
    } else {
      setDraft(rel, starter);
      toast('Created local chapter (connect GitHub ⚙ to commit it).', 'info');
    }

    closeModal(modalNewChapter);
    renderChapterList();
    activeChapter = ch;
    activeDocTitle.textContent = ch.title;
    activeDocFile.textContent = ch.file;
    chapterStatusEl.value = ch.status;
    savedText = starter;
    mdEditor.value = starter;
    updateDirtyUI();
  });

  // ---- Copy AG Handoff Prompt ----
  btnCopyPrompt.addEventListener('click', async () => {
    const ready = manifest.chapters.filter((c) => c.status === 'READY FOR AG');
    const targets = ready.length > 0 ? ready : (activeChapter ? [activeChapter] : []);
    const list = targets.map((c) => `${c.title} (specbook/${c.file})`).join(', ');
    const promptText = `Please git pull and check SpecBook. Review the latest changes in: ${list}. Implement the requested updates, update statuses to IN REVIEW / IMPLEMENTED, and push to main.`;
    try {
      await navigator.clipboard.writeText(promptText);
      toast('Copied AG handoff prompt to clipboard!', 'success');
    } catch (_) {
      window.prompt('Copy this prompt and send to Antigravity:', promptText);
    }
  });

  // ---- Settings Modal ----
  function openSettingsModal() {
    cfgOwner.value = cfg.owner;
    cfgRepo.value = cfg.repo;
    cfgBranch.value = cfg.branch;
    cfgToken.value = cfg.token || '';
    connTestResult.textContent = '';
    openModal(modalSettings);
  }
  btnSettings.addEventListener('click', openSettingsModal);
  connPill.addEventListener('click', openSettingsModal);

  btnTestSaveCfg.addEventListener('click', async () => {
    cfg.owner = cfgOwner.value.trim() || 'windler01';
    cfg.repo = cfgRepo.value.trim() || '4d-slice-prototype';
    cfg.branch = cfgBranch.value.trim() || 'main';
    cfg.token = cfgToken.value.trim();
    saveStoredCfg();

    connTestResult.textContent = 'Testing GitHub access…';
    try {
      const data = await ghGetContents('manifest.json');
      if (data && data.sha) {
        connTestResult.textContent = cfg.token
          ? '✓ Connected! Ready to commit changes and upload media from this device.'
          : '✓ Repo reachable (Read-Only — paste a PAT to enable saving).';
        toast('GitHub settings saved!', 'success');
        await loadManifestAndStart();
      }
    } catch (err) {
      connTestResult.textContent = '✕ Connection error: ' + err.message;
    }
  });

  btnClearToken.addEventListener('click', () => {
    cfg.token = '';
    cfgToken.value = '';
    saveStoredCfg();
    connTestResult.textContent = 'Disconnected token from this browser.';
    toast('GitHub token removed from localStorage.', 'info');
  });

  // ---- Misc Controls ----
  btnToggleNav.addEventListener('click', () => navSidebar.classList.toggle('collapsed'));
  mdEditor.addEventListener('input', updateDirtyUI);

  btnExportMd.addEventListener('click', () => {
    if (!activeChapter) return;
    const blob = new Blob([mdEditor.value], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = activeChapter.file.split('/').pop();
    a.click();
    URL.revokeObjectURL(a.href);
  });

  btnRefreshRepo.addEventListener('click', async () => {
    toast('Pulling latest SpecBook files…', 'info');
    await loadManifestAndStart();
    toast('Loaded latest versions!', 'success');
  });

  // Keyboard shortcut Cmd/Ctrl+S
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      btnSave.click();
    }
  });

  // Responsive initial layout for iPad portrait vs landscape/desktop
  if (window.innerWidth <= 900) {
    navSidebar.classList.add('collapsed');
    setViewMode('preview');
  }

  // ---- Boot ----
  loadStoredCfg();
  loadManifestAndStart();
})();
