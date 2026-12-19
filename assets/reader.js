import * as pdfjsLib from '../vendor/pdfjs/pdf.min.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).toString();

const $ = (id) => document.getElementById(id);
const canvas = $('pagecanvas');
const ctx = canvas.getContext('2d', { alpha: false });
const loading = $('loading');
const titleEl = $('title');
const posEl = $('pos');
const slider = $('slider');
const jump = $('jump');
const prevBtn = $('prev');
const nextBtn = $('next');
const themeBtn = $('theme');
const stage = $('stage');
const tocBtn = $('tocbtn');
const sheet = $('sheet');
const sheetClose = $('sheetclose');
const tocList = $('toclist');

const savedTheme = localStorage.getItem('br:theme');
if (savedTheme === 'dark') document.documentElement.dataset.theme = 'dark';

let doc = null;
let docReady = false;
let book = null;
let total = 0;
let current = 1;
let renderToken = 0;
let renderTimer = null;

function setLoading(on, text) {
  if (on) { loading.textContent = text || '载入中…'; loading.hidden = false; }
  else { loading.hidden = true; }
}

function saveProgress() {
  if (!book) return;
  try {
    localStorage.setItem('bookreader:progress:' + book.id, JSON.stringify({ page: current, total: total, at: Date.now() }));
  } catch (e) { /* private mode */ }
}

function updateUI() {
  posEl.textContent = current + ' / ' + total;
  slider.max = String(total);
  slider.value = String(current);
  jump.placeholder = String(current);
  prevBtn.disabled = current <= 1;
  nextBtn.disabled = current >= total;
}

async function renderPage(num) {
  const token = ++renderToken;
  setLoading(true, '第 ' + num + ' 页 载入中…');
  try {
    const page = await doc.getPage(num);
    if (token !== renderToken) return;

    const base = page.getViewport({ scale: 1 });
    const avail = Math.min(stage.clientWidth - 24, 1040);
    const scale = Math.max(0.25, avail / base.width);
    const vp = page.getViewport({ scale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    canvas.width = Math.floor(vp.width * dpr);
    canvas.height = Math.floor(vp.height * dpr);
    canvas.style.width = Math.floor(vp.width) + 'px';
    canvas.style.height = 'auto';

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, vp.width, vp.height);

    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    if (token !== renderToken) return;

    current = num;
    updateUI();
    saveProgress();
    setLoading(false);
    stage.scrollTop = 0;

    // warm the next page in pdf.js cache
    if (num < total) doc.getPage(num + 1).catch(() => {});
  } catch (err) {
    if (token === renderToken) setLoading(true, '这一页载入失败，翻到下一页试试');
    console.error(err);
  }
}

function go(num) {
  if (!total) return;
  const n = Math.max(1, Math.min(total, Math.round(num)));
  if (n === current && canvas.width > 0) return;
  renderPage(n);
}

function scheduleRender(num) {
  clearTimeout(renderTimer);
  renderTimer = setTimeout(() => go(num), 180);
}

prevBtn.addEventListener('click', () => go(current - 1));
nextBtn.addEventListener('click', () => go(current + 1));
slider.addEventListener('input', () => scheduleRender(Number(slider.value)));
jump.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { go(Number(jump.value)); jump.blur(); }
});
jump.addEventListener('blur', () => { jump.value = ''; });

themeBtn.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'light' : 'dark';
  localStorage.setItem('br:theme', dark ? 'light' : 'dark');
  canvas.style.background = '';
});

window.addEventListener('keydown', (e) => {
  if (e.target === jump) return;
  if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(current - 1); }
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); go(current + 1); }
});

// swipe
let startX = 0, startY = 0;
stage.addEventListener('touchstart', (e) => {
  startX = e.touches[0].clientX; startY = e.touches[0].clientY;
}, { passive: true });
stage.addEventListener('touchend', (e) => {
  const dx = e.changedTouches[0].clientX - startX;
  const dy = e.changedTouches[0].clientY - startY;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    go(current + (dx < 0 ? 1 : -1));
  }
}, { passive: true });

tocBtn.addEventListener('click', () => { sheet.hidden = false; });
sheetClose.addEventListener('click', () => { sheet.hidden = true; });
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });

async function loadToc() {
  if (!book.toc) { tocList.innerHTML = '<p class="sub" style="padding:16px 20px">这本书没有目录</p>'; return; }
  try {
    const items = await (await fetch(book.toc)).json();
    tocList.innerHTML = items.map((it) =>
      '<button class="sheet-item" data-l="' + (it.l || 1) + '" data-p="' + it.p + '">' +
        '<span class="num">' + it.p + '</span><span>' + it.t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]) + '</span>' +
      '</button>').join('');
    tocList.addEventListener('click', (e) => {
      const b = e.target.closest('.sheet-item');
      if (!b) return;
      sheet.hidden = true;
      go(Number(b.dataset.p));
    });
  } catch (err) {
    tocList.innerHTML = '<p class="sub" style="padding:16px 20px">目录载入失败</p>';
  }
}

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (doc && current) renderPage(current); }, 250);
});

async function boot() {
  const id = new URLSearchParams(location.search).get('id');
  const books = await (await fetch('books.json')).json();
  book = books.find((b) => b.id === id) || books[0];
  if (!book) { titleEl.textContent = '没有这本书'; setLoading(true, '书架是空的'); return; }

  document.title = book.title + ' · ' + (book.author || '');
  titleEl.textContent = book.title;

  setLoading(true, '打开《' + book.title + '》…');
  const task = pdfjsLib.getDocument({ url: book.file, cMapUrl: './vendor/pdfjs/cmaps/', cMapPacked: true });
  task.onProgress = (p) => {
    if (!docReady && p.total) setLoading(true, '载入中 ' + Math.round((p.loaded / p.total) * 100) + '%');
  };
  doc = await task.promise;
  docReady = true;
  total = doc.numPages;
  updateUI();
  loadToc();

  let start = 1;
  try {
    const saved = JSON.parse(localStorage.getItem('bookreader:progress:' + book.id) || 'null');
    if (saved && saved.page >= 1 && saved.page <= total) start = saved.page;
  } catch (e) { /* ignore */ }

  await renderPage(start);
}

boot().catch((err) => {
  console.error(err);
  setLoading(true, '打不开这本书：网络断了，或文件不在。');
});
