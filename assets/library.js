(function () {
  const savedTheme = localStorage.getItem('br:theme');
  if (savedTheme === 'dark') document.documentElement.dataset.theme = 'dark';

  const grid = document.getElementById('grid');
  const sub = document.getElementById('sub');
  const cont = document.getElementById('continue');
  let latest = null;

  function readProgress(id) {
    try {
      const raw = localStorage.getItem('bookreader:progress:' + id);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) { return null; }
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  fetch('books.json').then(r => r.json()).then(function (books) {
    sub.textContent = books.length + ' 本 · 点开即读，进度自动记住';
    books.forEach(function (b) {
      const prog = readProgress(b.id);
      const pct = prog && prog.total ? Math.min(1, prog.page / prog.total) : 0;
      const a = document.createElement('a');
      a.className = 'book';
      a.href = 'reader.html?id=' + encodeURIComponent(b.id);
      a.innerHTML =
        '<div class="cover" style="background:' + esc(b.color || '#2b3a32') + ';color:' + esc(b.ink || '#efe7d6') + '">' +
          '<span class="kicker">' + esc(b.kicker || '') + '</span>' +
          '<span>' +
            '<span class="t">' + esc(b.title) + '</span>' +
            '<div class="a">' + esc(b.author || '') + '</div>' +
          '</span>' +
          (pct > 0 ? '<span class="bar"><i style="width:' + (pct * 100).toFixed(1) + '%"></i></span>' : '') +
        '</div>' +
        '<div class="meta">' +
          '<div class="mt">' + esc(b.title) + '</div>' +
          '<div class="ms">' + (prog ? '读到第 ' + prog.page + ' 页' + (b.pages ? ' / 共 ' + b.pages + ' 页' : '') : (b.pages ? '共 ' + b.pages + ' 页' : esc(b.author || ''))) + '</div>' +
        '</div>';
      grid.appendChild(a);

      if (prog && prog.at && (!latest || prog.at > latest.at)) {
        latest = { id: b.id, at: prog.at, title: b.title, page: prog.page };
      }
    });

    if (latest) {
      cont.hidden = false;
      cont.href = 'reader.html?id=' + encodeURIComponent(latest.id);
      cont.textContent = '继续读 · 第 ' + latest.page + ' 页';
    }
  }).catch(function () {
    grid.innerHTML = '<p class="sub">书架清单载入失败，刷新再试。</p>';
  });
})();
