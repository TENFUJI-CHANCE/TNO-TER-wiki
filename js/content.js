/* ============================================================
 * 内容页：读取 data/content.md → 右侧快速导航 + 单节正文
 * ------------------------------------------------------------
 * 点右侧哪个按钮，就只显示那一节内容。
 * 目录只有一份：右侧 .side-nav-list（竖排，宽屏吸顶、窄屏置顶）。
 * 新增一节内容 = 在 data/content.md 里加一段 "## 标题"，无需改本文件。
 * 注：fetch 本地文件需通过 HTTP 服务打开（python3 -m http.server）
 * ============================================================ */

const DATA_URL = './data/content.md';

const bodyEl = document.querySelector('.content-body');
const sideNavEl = document.querySelector('.side-nav-list');
const sideBlockEl = document.querySelector('.side-nav');
const sideTipEl = document.querySelector('.side-nav-tip');

let sections = [];        // [{ id, title, el, sideBtn }]
let currentId = null;

/* ========== 状态提示 ========== */
function showHint(html) {
  if (sideBlockEl) sideBlockEl.hidden = true;
  bodyEl.innerHTML = `<p class="content-hint">${html}</p>`;
}

/* ========== 生成导航按钮 + 面板 ========== */
function buildSections(list) {
  const sideFrag = document.createDocumentFragment();
  const bodyFrag = document.createDocumentFragment();
  const items = [];

  list.forEach((raw, index) => {
    const id = raw.id;

    // 右侧：竖排快速导航按钮（序号 + 标题）
    const sideBtn = document.createElement('button');
    sideBtn.type = 'button';
    sideBtn.className = 'side-nav-btn';
    sideBtn.dataset.target = id;
    sideBtn.setAttribute('aria-controls', `panel-${id}`);

    const num = document.createElement('span');
    num.className = 'nav-num';
    num.textContent = String(index + 1).padStart(2, '0');

    const txt = document.createElement('span');
    txt.className = 'nav-txt';
    txt.textContent = raw.title;

    sideBtn.append(num, txt);

    // 内容面板
    const panel = document.createElement('section');
    panel.className = 'doc-section';
    panel.id = `panel-${id}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-label', raw.title);

    const title = document.createElement('h2');
    title.className = 'doc-title';
    title.textContent = raw.title;

    const md = document.createElement('div');
    md.className = 'md-body';
    md.innerHTML = raw.html;            // 内容来自本站 Markdown，可信

    panel.append(title, md);
    sideFrag.appendChild(sideBtn);
    bodyFrag.appendChild(panel);

    items.push({ id, title: raw.title, el: panel, sideBtn });
  });

  bodyEl.replaceChildren(bodyFrag);

  if (sideNavEl) sideNavEl.replaceChildren(sideFrag);
  if (sideTipEl) sideTipEl.textContent = `共 ${items.length} 节 · 点击切换`;

  return items;
}

/* ========== 切换：只显示选中那一节 ========== */
function showSection(id, options) {
  options = options || {};
  if (!sections.length) return;

  const target = sections.find(item => item.id === id) || sections[0];

  sections.forEach(item => {
    const on = item === target;
    item.el.classList.toggle('is-active', on);

    // 快速导航：高亮 + 标记当前项，读屏也能听出位置
    if (item.sideBtn) {
      item.sideBtn.classList.toggle('is-active', on);
      if (on) item.sideBtn.setAttribute('aria-current', 'true');
      else item.sideBtn.removeAttribute('aria-current');
    }
  });

  currentId = target.id;

  // 切换后如果面板顶部已经跑到视口上方，把它拉回可视区
  if (options.scroll !== false) {
    const top = bodyEl.getBoundingClientRect().top;
    if (top < 80) window.scrollTo({ top: window.scrollY + top - 110, behavior: 'smooth' });
  }

  // 记住当前小节：刷新或分享链接都能回到同一节
  if (options.updateHash !== false) {
    history.replaceState(null, '', '#' + target.id);
  }
}

/* ========== 启动 ========== */
async function boot() {
  if (!bodyEl) return;

  let parsed = [];
  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    parsed = MDSections.parse(await res.text());
  } catch (err) {
    console.error('[content] 内容加载失败：', err);
    showHint(location.protocol === 'file:'
      ? '浏览器不允许 file:// 页面读取 <code>data/content.md</code>，请通过本地服务访问：<br><code>python3 -m http.server 8000</code>'
      : '未能读取 <code>data/content.md</code>，请检查文件是否存在。');
    return;
  }

  if (!parsed.length) {
    showHint('暂无内容，请在 <code>data/content.md</code> 中添加 "## 标题" 小节。');
    return;
  }

  sections = buildSections(parsed);

  // 点击按钮切换
  if (sideNavEl) {
    sideNavEl.addEventListener('click', e => {
      const btn = e.target.closest('.side-nav-btn');
      if (btn) showSection(btn.dataset.target);
    });

    // 竖排列表：上下方向键切换并移动焦点
    sideNavEl.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      const index = sections.findIndex(item => item.id === currentId);
      if (index < 0) return;

      const step = e.key === 'ArrowDown' ? 1 : -1;
      const next = sections[(index + step + sections.length) % sections.length];

      e.preventDefault();
      showSection(next.id);
      next.sideBtn.focus();
    });
  }

  // 初始：优先取地址栏 #锚点，否则第一节
  const initial = decodeURIComponent(location.hash.slice(1));
  showSection(initial || sections[0].id, { updateHash: false, scroll: false });
}

boot();
