const KATEGORI = ['Phone Service', 'Computer Service', 'TV Service'];
const STATUS = ['Order received', 'Device inspection', 'In progress', 'Completed'];

// Tiap menu: judul, kolom [kunci, label, tipe/pilihan], dan data contoh
const MENU = {
  layanan: {
    judul: 'Layanan',
    kolom: [['nama', 'Nama layanan'], ['kategori', 'Kategori', KATEGORI], ['harga', 'Harga (IDR)', 'number']],
    contoh: [
      { nama: 'Ganti layar', kategori: 'Phone Service', harga: 620000 },
      { nama: 'Instal ulang', kategori: 'Computer Service', harga: 150000 },
      { nama: 'Perbaikan panel', kategori: 'TV Service', harga: 450000 }
    ]
  },
  pelanggan: {
    judul: 'Pelanggan',
    kolom: [['nama', 'Nama'], ['email', 'Email', 'email'], ['telepon', 'Telepon', 'tel']],
    contoh: [{ nama: 'Andi', email: 'andi@example.com', telepon: '081200000001' }]
  },
  pesanan: {
    judul: 'Pesanan',
    kolom: [['kode', 'Kode'], ['perangkat', 'Perangkat'], ['status', 'Status', STATUS]],
    contoh: [{ kode: 'RV-261217-1001', perangkat: 'iPhone 13', status: 'Order received' }]
  }
};

const $id = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const baca = (key, cadangan) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? cadangan; } catch { return cadangan; }
};
const tulis = (key, data) => localStorage.setItem(key, JSON.stringify(data));

let aktif = 'layanan';
let editId = null;

function ambil() {
  const list = baca('admin_' + aktif, MENU[aktif].contoh.map((d, i) => ({ id: i + 1, ...d })));
  if (aktif === 'pesanan') {
    // gabungkan booking yang dibuat dari frontend
    (baca('revero_app_state_v2', {}).recentOrders || []).forEach((o) => {
      const data = { kode: o.code, perangkat: o.device, status: o.status };
      const lama = list.find((d) => d.kode === o.code);
      if (lama) Object.assign(lama, data);
      else list.unshift({ id: o.code, ...data });
    });
  }
  return list;
}

// Ubah/hapus pesanan ikut diteruskan ke data frontend
function sinkron(kodeLama, baru) {
  const state = baca('revero_app_state_v2', null);
  const i = state?.recentOrders?.findIndex((o) => o.code === kodeLama) ?? -1;
  if (i < 0) return;
  if (baru) Object.assign(state.recentOrders[i], { code: baru.kode, device: baru.perangkat, status: baru.status });
  else state.recentOrders.splice(i, 1);
  tulis('revero_app_state_v2', state);
}

function input([key, label, tipe], nilai) {
  const kontrol = Array.isArray(tipe)
    ? `<select class="form-control" name="${key}">${tipe.map((t) => `<option ${t === nilai ? 'selected' : ''}>${t}</option>`).join('')}</select>`
    : `<input class="form-control" name="${key}" type="${tipe || 'text'}" value="${esc(nilai)}" required ${tipe === 'number' ? 'min="0"' : ''}>`;
  return `<div class="col-md-4 form-group"><label>${label}</label>${kontrol}</div>`;
}

function tampilForm(data = {}) {
  editId = data.id ?? null;
  $id('judul-form').textContent = (editId === null ? 'Tambah ' : 'Ubah ') + MENU[aktif].judul;
  $id('fields').innerHTML = MENU[aktif].kolom.map((k) => input(k, data[k[0]])).join('');
}

function tampilTabel() {
  const { kolom } = MENU[aktif];
  const q = $id('cari').value.toLowerCase();
  const list = ambil().filter((d) => kolom.some(([k]) => String(d[k]).toLowerCase().includes(q)));
  $id('kepala').innerHTML = `<tr>${kolom.map((k) => `<th>${k[1]}</th>`).join('')}<th>Aksi</th></tr>`;
  $id('isi').innerHTML = list.map((d) => `<tr>${kolom.map(([k]) => `<td>${esc(d[k])}</td>`).join('')}
    <td class="text-nowrap"><button class="btn btn-sm btn-warning" data-edit="${esc(d.id)}">Ubah</button>
    <button class="btn btn-sm btn-danger" data-hapus="${esc(d.id)}">Hapus</button></td></tr>`).join('')
    || `<tr><td colspan="${kolom.length + 1}" class="text-center">Data tidak ditemukan</td></tr>`;
}

function buka() {
  aktif = MENU[location.hash.slice(1)] ? location.hash.slice(1) : 'layanan';
  $id('judul').textContent = 'Data ' + MENU[aktif].judul;
  $id('cari').value = '';
  $id('menu').innerHTML = Object.entries(MENU).map(([k, m]) =>
    `<li class="nav-item"><a href="#${k}" class="nav-link ${k === aktif ? 'active' : ''}"><p>${m.judul}</p></a></li>`).join('');
  tampilForm();
  tampilTabel();
}

$id('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const isian = Object.fromEntries(new FormData(e.target));
  const list = ambil();
  const lama = list.find((d) => d.id === editId);
  if (lama) {
    if (aktif === 'pesanan') sinkron(lama.kode, isian);
    Object.assign(lama, isian);
  } else {
    list.unshift({ id: Date.now(), ...isian });
  }
  tulis('admin_' + aktif, list);
  tampilForm();
  tampilTabel();
});

$id('isi').addEventListener('click', (e) => {
  const { edit, hapus } = e.target.dataset;
  const list = ambil();
  const data = list.find((d) => String(d.id) === (edit ?? hapus));
  if (!data) return;
  if (edit !== undefined) return tampilForm(data);
  if (!confirm('Hapus data ini?')) return;
  if (aktif === 'pesanan') sinkron(data.kode);
  tulis('admin_' + aktif, list.filter((d) => d !== data));
  tampilForm();
  tampilTabel();
});

$id('cari').addEventListener('input', tampilTabel);
$id('batal').addEventListener('click', () => tampilForm());
window.addEventListener('hashchange', buka);
buka();
