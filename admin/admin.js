/* Panel admin REVERO (AdminLTE 3 + Bootstrap 4). Semua data lewat API backend Node.js. */
(function () {
  const API = String(window.REVERO_API_BASE || '').replace(/\/$/, '') + '/api/admin';

  const MENU = [
    { key: 'dashboard', label: 'Dashboard', href: 'index.html', icon: 'fa-tachometer-alt' },
    { key: 'layanan', label: 'Layanan', href: 'layanan.html', icon: 'fa-tools' },
    { key: 'pelanggan', label: 'Pelanggan', href: 'pelanggan.html', icon: 'fa-users' },
    { key: 'pesanan', label: 'Pesanan', href: 'pesanan.html', icon: 'fa-clipboard-list' }
  ];
  const STATUS_COLOR = {
    'Order received': 'secondary', 'Device inspection': 'info', 'In progress': 'warning', Completed: 'success'
  };

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupiah = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  const badge = (text, color) => `<span class="badge badge-${color}">${esc(text)}</span>`;

  async function api(method, path, body) {
    let res;
    try {
      res = await fetch(API + path, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (err) {
      throw new Error('Tidak dapat terhubung ke server. Pastikan backend sudah berjalan.');
    }
    let data = {};
    try { data = await res.json(); } catch (err) { /* respons kosong */ }
    if (res.status === 401 && !/login\.html$/.test(location.pathname)) {
      location.href = 'login.html';
      throw new Error(data.error || 'Sesi berakhir.');
    }
    if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan pada server.');
    return data;
  }

  function shell(active, title) {
    document.title = `${title} — REVERO Admin`;
    document.body.className = 'hold-transition sidebar-mini layout-fixed';
    document.body.innerHTML = `
    <div class="wrapper">
      <nav class="main-header navbar navbar-expand navbar-white navbar-light">
        <ul class="navbar-nav">
          <li class="nav-item"><a class="nav-link" data-widget="pushmenu" href="#" role="button"><i class="fas fa-bars"></i></a></li>
        </ul>
        <ul class="navbar-nav ml-auto">
          <li class="nav-item"><span class="nav-link text-muted" id="admin-name"></span></li>
          <li class="nav-item"><a class="nav-link" href="#" id="btn-logout"><i class="fas fa-sign-out-alt"></i> Logout</a></li>
        </ul>
      </nav>
      <aside class="main-sidebar sidebar-dark-primary elevation-4">
        <a href="index.html" class="brand-link"><span class="brand-text font-weight-bold pl-3">REVERO Admin</span></a>
        <div class="sidebar">
          <nav class="mt-2">
            <ul class="nav nav-pills nav-sidebar flex-column" role="menu">
              ${MENU.map((m) => `<li class="nav-item"><a href="${m.href}" class="nav-link${m.key === active ? ' active' : ''}">
                <i class="nav-icon fas ${m.icon}"></i><p>${m.label}</p></a></li>`).join('')}
            </ul>
          </nav>
        </div>
      </aside>
      <div class="content-wrapper">
        <section class="content-header"><div class="container-fluid"><h1>${esc(title)}</h1></div></section>
        <section class="content"><div class="container-fluid" id="page-content"></div></section>
      </div>
      <footer class="main-footer"><strong>REVERO</strong> — Admin Panel</footer>
    </div>`;

    document.getElementById('btn-logout').addEventListener('click', async (e) => {
      e.preventDefault();
      try { await api('POST', '/logout', {}); } catch (err) { /* abaikan */ }
      location.href = 'login.html';
    });
    api('GET', '/me').then((d) => {
      document.getElementById('admin-name').textContent = d.admin.name;
    }).catch(() => {});
    return document.getElementById('page-content');
  }

  // ------------------------------------------------------------
  // Halaman CRUD generik: tabel + pencarian + filter + pagination + modal tambah/ubah/hapus
  // ------------------------------------------------------------
  function crud(cfg) {
    const root = shell(cfg.key, cfg.title);
    const state = { page: 1, q: '', filter: '', items: [], editing: null, deleting: null, options: {} };

    root.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="row">
            <div class="col-md-5 mb-2 mb-md-0">
              <div class="input-group">
                <input type="search" id="crud-search" class="form-control" placeholder="${esc(cfg.searchPlaceholder || 'Cari...')}">
                <div class="input-group-append"><span class="input-group-text"><i class="fas fa-search"></i></span></div>
              </div>
            </div>
            <div class="col-md-3 mb-2 mb-md-0">
              ${cfg.filter ? `<select id="crud-filter" class="form-control"><option value="">${esc(cfg.filter.label)}</option>
                ${cfg.filter.options.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select>` : ''}
            </div>
            <div class="col-md-4 text-md-right">
              <button type="button" id="crud-add" class="btn btn-primary"><i class="fas fa-plus"></i> Tambah ${esc(cfg.singular)}</button>
            </div>
          </div>
        </div>
        <div class="card-body table-responsive p-0">
          <div id="crud-alert" class="alert alert-danger m-3 d-none"></div>
          <table class="table table-hover text-nowrap">
            <thead><tr><th style="width:50px">#</th>${cfg.columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}<th style="width:120px">Aksi</th></tr></thead>
            <tbody id="crud-body"></tbody>
          </table>
        </div>
        <div class="card-footer d-flex justify-content-between align-items-center">
          <small class="text-muted" id="crud-info"></small>
          <ul class="pagination pagination-sm m-0" id="crud-pages"></ul>
        </div>
      </div>

      <div class="modal fade" id="crud-modal" tabindex="-1" role="dialog" aria-hidden="true">
        <div class="modal-dialog" role="document">
          <form class="modal-content" id="crud-form" novalidate>
            <div class="modal-header">
              <h5 class="modal-title" id="crud-modal-title"></h5>
              <button type="button" class="close" data-dismiss="modal" aria-label="Tutup"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body">
              <div id="crud-form-error" class="alert alert-danger d-none"></div>
              ${cfg.fields.map((f) => `<div class="form-group" data-field="${f.key}">
                <label for="f-${f.key}">${esc(f.label)}</label>${fieldHtml(f)}</div>`).join('')}
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-default" data-dismiss="modal">Batal</button>
              <button type="submit" class="btn btn-primary" id="crud-save">Simpan</button>
            </div>
          </form>
        </div>
      </div>

      <div class="modal fade" id="crud-delete-modal" tabindex="-1" role="dialog" aria-hidden="true">
        <div class="modal-dialog modal-sm" role="document">
          <div class="modal-content">
            <div class="modal-header"><h5 class="modal-title">Hapus ${esc(cfg.singular)}?</h5>
              <button type="button" class="close" data-dismiss="modal" aria-label="Tutup"><span aria-hidden="true">&times;</span></button></div>
            <div class="modal-body"><p id="crud-delete-text" class="mb-0"></p></div>
            <div class="modal-footer">
              <button type="button" class="btn btn-default" data-dismiss="modal">Batal</button>
              <button type="button" class="btn btn-danger" id="crud-delete-confirm">Hapus</button>
            </div>
          </div>
        </div>
      </div>`;

    const $el = (id) => document.getElementById(id);
    const showError = (msg) => { const a = $el('crud-alert'); a.textContent = msg; a.classList.toggle('d-none', !msg); };

    function fieldHtml(f) {
      const id = `f-${f.key}`;
      const req = f.required ? ' required' : '';
      if (f.type === 'select') {
        return `<select id="${id}" class="form-control"${req}>${(f.options || []).map((o) => {
          const v = typeof o === 'object' ? o.value : o;
          const l = typeof o === 'object' ? o.label : o;
          return `<option value="${esc(v)}">${esc(l)}</option>`;
        }).join('')}</select>`;
      }
      if (f.type === 'textarea') return `<textarea id="${id}" class="form-control" rows="3"></textarea>`;
      return `<input id="${id}" class="form-control" type="${f.type || 'text'}"${req}${f.type === 'number' ? ' min="0" step="1"' : ''}>`;
    }

    function fillSelect(key, options) {
      const sel = $el(`f-${key}`);
      sel.innerHTML = options.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
    }

    async function loadFieldOptions() {
      for (const f of cfg.fields) {
        if (f.optionsFrom) {
          try {
            const d = await api('GET', f.optionsFrom.url);
            fillSelect(f.key, d.items.map((r) => ({ value: r[f.optionsFrom.value], label: f.optionsFrom.label(r) })));
          } catch (err) { showError(err.message); }
        }
      }
    }

    async function load() {
      const params = new URLSearchParams({ page: state.page, limit: 10 });
      if (state.q) params.set('q', state.q);
      if (state.filter) params.set('filter', state.filter);
      try {
        const d = await api('GET', `${cfg.endpoint}?${params}`);
        showError('');
        if (d.page > d.pages) { state.page = d.pages; return load(); }
        state.items = d.items;
        renderTable(d);
      } catch (err) { showError(err.message); }
    }

    function renderTable(d) {
      const start = (d.page - 1) * d.limit;
      $el('crud-body').innerHTML = d.items.length ? d.items.map((row, i) => `<tr>
        <td>${start + i + 1}</td>
        ${cfg.columns.map((c) => `<td>${c.render ? c.render(row) : esc(row[c.key])}</td>`).join('')}
        <td>
          <button type="button" class="btn btn-xs btn-warning" data-act="edit" data-i="${i}" title="Ubah"><i class="fas fa-edit"></i></button>
          <button type="button" class="btn btn-xs btn-danger" data-act="del" data-i="${i}" title="Hapus"><i class="fas fa-trash"></i></button>
        </td></tr>`).join('')
        : `<tr><td colspan="${cfg.columns.length + 2}" class="text-center text-muted py-4">Tidak ada data.</td></tr>`;

      $el('crud-info').textContent = d.total ? `Menampilkan ${start + 1}–${start + d.items.length} dari ${d.total} data` : '0 data';
      let pages = '';
      if (d.pages > 1) {
        const p = (n, label, disabled, active) => `<li class="page-item${disabled ? ' disabled' : ''}${active ? ' active' : ''}">
          <a class="page-link" href="#" data-page="${n}">${label}</a></li>`;
        pages += p(d.page - 1, '&laquo;', d.page === 1);
        for (let n = 1; n <= d.pages; n++) {
          if (n === 1 || n === d.pages || Math.abs(n - d.page) <= 1) pages += p(n, n, false, n === d.page);
          else if (Math.abs(n - d.page) === 2) pages += p(n, '…', true);
        }
        pages += p(d.page + 1, '&raquo;', d.page === d.pages);
      }
      $el('crud-pages').innerHTML = pages;
    }

    // ---- modal tambah / ubah ----
    function openForm(row) {
      state.editing = row || null;
      $el('crud-modal-title').textContent = row ? `Ubah ${cfg.singular}` : `Tambah ${cfg.singular}`;
      $el('crud-form-error').classList.add('d-none');
      cfg.fields.forEach((f) => {
        const input = $el(`f-${f.key}`);
        const group = input.closest('.form-group');
        group.style.display = (f.createOnly && row) ? 'none' : '';
        if (f.hintOnEdit) {
          let hint = group.querySelector('small');
          if (!hint) { hint = document.createElement('small'); hint.className = 'form-text text-muted'; group.appendChild(hint); }
          hint.textContent = row ? f.hintOnEdit : '';
        }
        if (row) input.value = row[f.key] == null ? '' : (f.noPrefill ? '' : row[f.key]);
        else input.value = f.default != null ? f.default : (input.tagName === 'SELECT' ? (input.options[0] ? input.options[0].value : '') : '');
        if (f.required && f.requiredOnCreateOnly) input.required = !row;
      });
      window.jQuery('#crud-modal').modal('show');
    }

    $el('crud-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $el('crud-form-error');
      const body = {};
      for (const f of cfg.fields) {
        const input = $el(`f-${f.key}`);
        if (f.createOnly && state.editing) continue;
        if (input.required && !String(input.value).trim()) {
          errBox.textContent = `${f.label} wajib diisi.`;
          errBox.classList.remove('d-none');
          input.focus();
          return;
        }
        body[f.key] = f.type === 'number' && input.value !== '' ? Number(input.value) : input.value;
      }
      const btn = $el('crud-save');
      btn.disabled = true;
      try {
        if (state.editing) await api('PUT', `${cfg.endpoint}/${state.editing.id}`, body);
        else { await api('POST', cfg.endpoint, body); state.page = 1; }
        window.jQuery('#crud-modal').modal('hide');
        await load();
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('d-none');
      } finally { btn.disabled = false; }
    });

    // ---- hapus ----
    $el('crud-delete-confirm').addEventListener('click', async () => {
      if (!state.deleting) return;
      try {
        await api('DELETE', `${cfg.endpoint}/${state.deleting.id}`, undefined);
        window.jQuery('#crud-delete-modal').modal('hide');
        await load();
      } catch (err) {
        window.jQuery('#crud-delete-modal').modal('hide');
        showError(err.message);
      }
    });

    // ---- event tabel ----
    $el('crud-body').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (!btn) return;
      const row = state.items[Number(btn.dataset.i)];
      if (!row) return;
      if (btn.dataset.act === 'edit') openForm(row);
      else {
        state.deleting = row;
        $el('crud-delete-text').textContent = `${cfg.deleteLabel(row)} akan dihapus permanen.${cfg.deleteNote ? ' ' + cfg.deleteNote : ''}`;
        window.jQuery('#crud-delete-modal').modal('show');
      }
    });
    $el('crud-pages').addEventListener('click', (e) => {
      e.preventDefault();
      const a = e.target.closest('a[data-page]');
      if (!a || a.parentElement.classList.contains('disabled')) return;
      state.page = Number(a.dataset.page);
      load();
    });
    let timer;
    $el('crud-search').addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => { state.q = e.target.value.trim(); state.page = 1; load(); }, 300);
    });
    if (cfg.filter) {
      $el('crud-filter').addEventListener('change', (e) => { state.filter = e.target.value; state.page = 1; load(); });
    }
    $el('crud-add').addEventListener('click', () => openForm(null));

    loadFieldOptions().then(load);
  }

  // ------------------------------------------------------------
  // Dashboard
  // ------------------------------------------------------------
  function dashboard() {
    const root = shell('dashboard', 'Dashboard');
    root.innerHTML = '<div id="dash-alert" class="alert alert-danger d-none"></div><div class="row" id="dash-cards"></div><div class="card"><div class="card-header"><h3 class="card-title">Pesanan terbaru</h3></div><div class="card-body table-responsive p-0"><table class="table"><thead><tr><th>Kode</th><th>Pelanggan</th><th>Perangkat</th><th>Status</th><th>Tanggal</th></tr></thead><tbody id="dash-latest"></tbody></table></div></div>';
    api('GET', '/stats').then((d) => {
      const box = (n, label, color, icon, href) => `<div class="col-lg-3 col-6"><div class="small-box bg-${color}">
        <div class="inner"><h3>${esc(n)}</h3><p>${esc(label)}</p></div><div class="icon"><i class="fas ${icon}"></i></div>
        <a href="${href}" class="small-box-footer">Kelola <i class="fas fa-arrow-circle-right"></i></a></div></div>`;
      document.getElementById('dash-cards').innerHTML =
        box(d.layanan, 'Layanan', 'info', 'fa-tools', 'layanan.html') +
        box(d.pelanggan, 'Pelanggan', 'success', 'fa-users', 'pelanggan.html') +
        box(d.pesanan, 'Total pesanan', 'warning', 'fa-clipboard-list', 'pesanan.html') +
        box(d.byStatus.Completed, 'Pesanan selesai', 'primary', 'fa-check-circle', 'pesanan.html');
      document.getElementById('dash-latest').innerHTML = d.terbaru.length ? d.terbaru.map((o) => `<tr>
        <td>${esc(o.code)}</td><td>${esc(o.customer)}</td><td>${esc(o.device)}</td>
        <td>${badge(o.status, STATUS_COLOR[o.status] || 'secondary')}</td><td>${esc(o.booked)}</td></tr>`).join('')
        : '<tr><td colspan="5" class="text-center text-muted py-3">Belum ada pesanan.</td></tr>';
    }).catch((err) => {
      const a = document.getElementById('dash-alert');
      a.textContent = err.message; a.classList.remove('d-none');
    });
  }

  window.Admin = { api, crud, dashboard, esc, rupiah, badge, STATUS_COLOR };
})();
