{
const $ = id => document.getElementById(id);
const JAM = 36e5, HARI = 24 * JAM, MAKS = 15 * HARI;
const BULAN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

// Semua waktu dihitung sebagai UTC supaya bebas dari pergeseran zona waktu.
const keMs = (tgl, jam = '00:00') => Date.parse(`${tgl}T${jam}:00Z`);
const keTgl = ms => new Date(ms).toISOString().slice(0, 10);
const jamMs = jam => { const [h, m] = jam.split(':'); return h * JAM + m * 6e4; };
const jamTeks = ms => new Date(ms).toISOString().slice(11, 16);
const awalHari = ms => Math.floor(ms / HARI) * HARI;
const fmt = (ms, tahun = true) => {
  const d = new Date(ms);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${BULAN[d.getUTCMonth()]}${tahun ? ' ' + d.getUTCFullYear() : ''}`;
};

const waktu = ms => `${fmt(ms)} ${jamTeks(ms)}`;
// Jam dinding pengguna saat ini, dalam bentuk yang sama dengan isian formulir.
const kini = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()); };

/* Aturan: puasa satu hari batal bila haid menyentuh rentang Subuh–Maghrib.
   Haid dihitung maksimal 15 x 24 jam; sisanya istihadhah. Di bawah 24 jam bukan haid. */
function hitung(mulai, selesai, subuh, maghrib, berjalan = false) {
  const lama = selesai - mulai;
  const status = lama < HARI && !berjalan ? 'kurang' : lama > MAKS ? 'lebih' : 'normal';
  const akhirHaid = status === 'kurang' ? mulai : Math.min(selesai, mulai + MAKS);
  const hari = [];
  for (let d = awalHari(mulai); d <= selesai; d += HARI) {
    const fajar = d + subuh, magrib = d + maghrib;
    let jenis, ket;
    if (status !== 'kurang' && mulai < magrib && akhirHaid > fajar) { jenis = 'haid'; ket = 'Haid (wajib qadha)'; }
    else if (mulai >= magrib) { jenis = 'suci'; ket = 'Mulai setelah Maghrib (puasa sah)'; }
    else if (selesai <= fajar) { jenis = 'suci'; ket = 'Suci sebelum Subuh (puasa sah)'; }
    else { jenis = 'isti'; ket = 'Istihadhah (tetap puasa)'; }
    hari.push({ tgl: d, jenis, ket });
  }
  const h = awalHari(akhirHaid);
  return {
    status, hari, akhirHaid,
    jam: Math.round(lama / JAM),
    total: Math.ceil(lama / HARI),
    qadha: hari.filter(x => x.jenis === 'haid').length,
    suciSebelumSubuh: akhirHaid <= h + subuh,
    kembali: akhirHaid <= h + subuh ? h : h + HARI
  };
}

/* ---------- Formulir & hasil ---------- */
const LABEL_STATUS = { normal: 'Haid Normal (≤ 15 Hari)', lebih: 'Melebihi 15 Hari (Istihadhah)', kurang: 'Kurang dari 24 Jam (Bukan Haid)' };
const PENDEK = { haid: 'Haid', suci: 'Suci', isti: 'Istihadhah' };
let hasil = null, mode = 'catat', baruSelesai = null;

function periksa() {
  const v = ['tgl-mulai', 'jam-mulai', 'tgl-selesai', 'jam-selesai', 'subuh', 'maghrib'].map(i => $(i).value);
  if (v.some(x => !x)) return { kosong: true, galat: 'Lengkapi semua tanggal dan jam terlebih dahulu.' };
  const mulai = keMs(v[0], v[1]), selesai = keMs(v[2], v[3]), subuh = jamMs(v[4]), maghrib = jamMs(v[5]);
  if (![mulai, selesai].every(Number.isFinite)) return { galat: 'Tanggal atau jamnya tidak valid. Periksa lagi.' };
  if (selesai <= mulai) return { galat: 'Waktu suci harus setelah waktu mulai menstruasi.' };
  if (selesai - mulai > 60 * HARI) return { galat: 'Rentangnya lebih dari 60 hari. Periksa lagi tanggalnya.' };
  if (subuh >= maghrib) return { galat: 'Jam Subuh harus lebih awal dari jam Maghrib.' };
  return { mulai, selesai, ...hitung(mulai, selesai, subuh, maghrib) };
}

function perbarui(tegas = false) {
  const r = periksa();
  hasil = r.galat ? null : r;
  $('error').hidden = !r.galat || (r.kosong && !tegas);
  $('error').textContent = r.galat || '';
  $('simpan').disabled = !hasil;
  $('hasil').hidden = !hasil || (mode === 'catat' && !baruSelesai);

  const selisih = (keMs($('tgl-selesai').value) - keMs($('tgl-mulai').value)) / HARI;
  document.querySelectorAll('[data-days]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.days === selisih));
  document.querySelectorAll('[data-time]').forEach(b => b.setAttribute('aria-pressed', $(b.dataset.for).value === b.dataset.time));
  if (!hasil) return;

  $('status').className = 'badge' + (r.status === 'normal' ? '' : ' alert');
  $('status').firstElementChild.hidden = r.status !== 'normal';
  $('status').lastElementChild.textContent = LABEL_STATUS[r.status];
  $('r-hari').textContent = r.status === 'kurang' ? '< 1 Hari' : r.total + ' Hari';
  $('r-jam').textContent = `(${r.jam} jam)`;
  $('r-rentang').textContent = `${fmt(r.mulai)} – ${fmt(r.selesai)}`;
  $('r-qadha').textContent = r.qadha + ' Hari';

  if (r.status === 'kurang') {
    $('r-qadha-ket').textContent = 'Darah di bawah 24 jam tidak dihitung haid. Puasa yang terlanjur ditinggalkan tetap wajib di-qadha.';
    $('r-kembali').textContent = 'Tetap berpuasa';
    $('r-kembali-ket').textContent = 'Jika darah keluar lagi dalam 15 hari, hitung ulang atau tanyakan kepada ustadz/ah.';
  } else {
    $('r-qadha-ket').textContent = r.status === 'lebih'
      ? 'Dihitung dari 15 hari pertama. Bila punya kebiasaan haid tetap, jumlahnya bisa berbeda; tanyakan kepada ustadz/ah.'
      : r.suciSebelumSubuh
        ? 'Suci sebelum Subuh pada hari terakhir; puasa hari tersebut sudah sah dan tidak perlu di-qadha.'
        : 'Suci setelah lewat Subuh pada hari terakhir; puasa hari tersebut tidak sah dan ikut di-qadha.';
    $('r-kembali').textContent = fmt(r.kembali);
    $('r-kembali-ket').textContent = r.status === 'lebih'
      ? 'Mandi wajib setelah batas 15 hari, lalu tetap berpuasa meski darah masih keluar.'
      : 'Segera mandi wajib & berniat puasa Ramadan sebelum terbit fajar.';
  }
  $('hari').innerHTML = r.hari.map((x, i) =>
    `<li class="${x.jenis}"><div><b>H-${i + 1}</b><span>${fmt(x.tgl, false)}</span></div><span class="panjang">${x.ket}</span><span class="pendek">${PENDEK[x.jenis]}</span></li>`).join('');
}

$('form').addEventListener('input', () => perbarui());
for (const i of ['subuh', 'maghrib']) $(i).addEventListener('input', () => perbarui());

$('form').addEventListener('click', e => {
  const b = e.target.closest('.chip');
  if (!b) return;
  if (b.dataset.time) $(b.dataset.for).value = b.dataset.time;
  else {
    if (!$('tgl-mulai').value) return $('tgl-mulai').focus();
    const n = +b.dataset.days;
    $('tgl-selesai').value = keTgl(keMs($('tgl-mulai').value) + n * HARI);
    // Jaga agar lamanya tidak melewati jumlah hari pada preset.
    if ($('jam-selesai').value > $('jam-mulai').value) $('jam-selesai').value = $('jam-mulai').value;
  }
  perbarui();
});

$('form').addEventListener('submit', e => {
  e.preventDefault();
  perbarui(true);
  const tenang = matchMedia('(prefers-reduced-motion:reduce)').matches;
  (hasil ? $('hasil') : $('error')).scrollIntoView({ behavior: tenang ? 'auto' : 'smooth', block: hasil ? 'start' : 'center' });
});
$('atur-ulang').addEventListener('click', () => { $('form').reset(); $('subuh').value = '04:30'; $('maghrib').value = '18:00'; perbarui(); });

/* ---------- Riwayat ----------
   Tanpa akun: disimpan di browser ini. Sudah masuk: disimpan di Supabase,
   dan RLS memastikan tiap orang hanya bisa membaca catatannya sendiri. */
const KUNCI = 'riwayat-haid-ramadan';
const { url, key } = window.KONFIG || {};
const db = url && key ? supabase.createClient(url, key) : null;
let pengguna = null, riwayat = [];

const aman = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const bacaLokal = () => { try { const s = JSON.parse(localStorage.getItem(KUNCI)); return Array.isArray(s) ? s : []; } catch { return []; } };
const tulisLokal = x => { try { localStorage.setItem(KUNCI, JSON.stringify(x)); return true; } catch { return false; } };

// Kolom waktu di database tanpa zona, sama seperti jam yang diisi pengguna.
const keTeks = ms => ms == null ? null : new Date(ms).toISOString().slice(0, 19);
const keBaris = x => ({ ...x, mulai: keTeks(x.mulai), selesai: keTeks(x.selesai) });
const dariBaris = x => ({ ...x, mulai: Date.parse(x.mulai + 'Z'), selesai: x.selesai && Date.parse(x.selesai + 'Z') });

async function muat() {
  const milik = pengguna?.id;
  if (!pengguna) { riwayat = bacaLokal(); return tampilRiwayat(); }
  const { data, error } = await db.from('siklus').select('id,label,mulai,selesai,total,qadha,status').order('mulai', { ascending: false });
  if (pengguna?.id !== milik) return;
  if (error) return toast('Riwayat gagal dimuat. Periksa koneksi lalu muat ulang halaman.');
  riwayat = data.map(dariBaris);
  tampilRiwayat();
}

async function tambah(daftar) {
  if (!pengguna) return tulisLokal([...daftar, ...bacaLokal()]);
  const { error } = await db.from('siklus').upsert(daftar.map(keBaris), { onConflict: 'id', ignoreDuplicates: true });
  return !error;
}
async function ubah(x) {
  if (!pengguna) return tulisLokal(bacaLokal().map(y => y.id === x.id ? x : y));
  const { id, ...isi } = keBaris(x);
  const { data, error } = await db.from('siklus').update(isi).eq('id', id).select('id');
  return !error && data.length === 1;
}
async function buang(id) {
  if (!pengguna) return tulisLokal(bacaLokal().filter(x => x.id !== id));
  const { error } = await db.from('siklus').delete().eq('id', id);
  return !error;
}

function tampilRiwayat() {
  const tuntas = riwayat.filter(x => x.selesai), jumlah = k => tuntas.reduce((n, x) => n + +x[k], 0);
  $('jumlah').textContent = riwayat.length;
  $('ringkas').hidden = !tuntas.length;
  $('ringkas').textContent = `${tuntas.length} siklus selesai, total qadha ${jumlah('qadha')} hari.`;
  const pendek = { normal: 'Haid Normal', lebih: 'Istihadhah', kurang: 'Bukan Haid' };
  $('daftar').innerHTML = riwayat.map(x => `
    <article class="card item">
      <div>
        <div class="title"><h3>${aman(x.label)}</h3><span class="badge mini${x.selesai && x.status === 'normal' ? '' : ' alert'}">${x.selesai ? pendek[x.status] || '' : 'Sedang Berlangsung'}</span></div>
        <p class="span">${waktu(x.mulai)} –${x.selesai ? ' ' + waktu(x.selesai) : ' sekarang'}</p>
      </div>
      <div class="nums">
        ${x.selesai ? `<div><span class="small">Durasi</span><b class="red">${x.status === 'kurang' ? '&lt; 1' : +x.total} Hari</b></div>
        <div><span class="small">Qadha</span><b>${+x.qadha} Hari</b></div>` : ''}
        <button type="button" class="trash" data-id="${aman(x.id)}" aria-label="Hapus catatan ${aman(x.label)}"><img src="assets/hapus.svg" alt=""></button>
      </div>
    </article>`).join('') || '<p class="empty muted">Belum ada catatan. Tekan “Catat Mulai Haid” saat haidmu dimulai.</p>';
  tampilCatat();
}

let waktuToast, urungkan;
function toast(teks, batal) {
  $('toast').firstElementChild.textContent = teks;
  $('toast').lastElementChild.hidden = !batal;
  urungkan = batal;
  $('toast').hidden = false;
  clearTimeout(waktuToast);
  waktuToast = setTimeout(() => $('toast').hidden = true, 6000);
}
$('toast').lastElementChild.addEventListener('click', async () => {
  $('toast').hidden = true;
  if (!await urungkan()) toast('Gagal mengurungkan. Coba lagi.');
  muat();
});

$('simpan').addEventListener('click', async () => {
  perbarui(true);
  if (!hasil) return;
  const { mulai, selesai, total, qadha, status } = hasil;
  const baru = { id: crypto.randomUUID(), label: $('label').value.trim() || `Siklus ${fmt(mulai)}`, mulai, selesai, total, qadha, status };
  $('simpan').disabled = true;
  const ok = await tambah([baru]);
  $('simpan').disabled = !hasil;
  toast(ok ? 'Tersimpan ke riwayat.' : 'Gagal menyimpan. Periksa koneksi lalu coba lagi.', ok && (() => buang(baru.id)));
  if (ok) muat();
});
$('daftar').addEventListener('click', async e => {
  const b = e.target.closest('.trash');
  if (!b) return;
  const x = riwayat.find(r => r.id === b.dataset.id);
  b.disabled = true;
  const ok = await buang(x.id);
  b.disabled = false;
  toast(ok ? 'Catatan dihapus.' : 'Gagal menghapus. Periksa koneksi lalu coba lagi.', ok && (() => tambah([x])));
  if (ok) muat();
});

/* ---------- Catat haid: mulai -> suci ---------- */
const JADWAL = 'jadwal-puasa';
try { const [a, b] = JSON.parse(localStorage.getItem(JADWAL)) || []; if (a && b) { $('subuh').value = a; $('maghrib').value = b; } } catch {}
const berjalan = () => riwayat.find(x => !x.selesai);
let langkah = '', sibuk = false, disentuh = false;

function isiWaktu(ms) { $('c-tgl').value = keTgl(ms); $('c-jam').value = jamTeks(ms); }

function keLangkah(baru, ms = kini()) {
  langkah = baru;
  disentuh = false;
  const selesai = baru === 'selesai', ganti = baru === 'ubah';
  $(selesai ? 'c-kanan' : 'c-kiri').append($('c-isian'));
  $('c-nanti').hidden = selesai;
  $('c-berjalan').hidden = !selesai;
  $('c-judul').textContent = selesai ? 'Haid Sedang Berlangsung' : ganti ? 'Ubah Waktu Mulai' : 'Catat Hari Pertama Haid';
  $('c-ket').textContent = selesai ? 'Sudah suci? Isi tanggal dan jamnya, lalu lamanya dihitung dan disimpan otomatis.'
    : ganti ? 'Perbaiki tanggal atau jam mulai haidmu.' : 'Isi tanggal dan jam saat darah pertama kali keluar.';
  $('c-l-tgl').textContent = selesai ? 'Tanggal Suci' : 'Tanggal Mulai';
  $('c-l-jam').textContent = selesai ? 'Jam Suci' : 'Jam Mulai';
  $('c-ok').textContent = selesai ? 'Catat Sudah Suci' : ganti ? 'Simpan Perubahan' : 'Catat Mulai Haid';
  $('c-ubah').hidden = !selesai;
  $('c-batal').hidden = !ganti;
  $('c-batal').textContent = 'Batal';
  $('c-galat').hidden = true;
  isiWaktu(ms);
}

function tampilCatat() {
  const x = berjalan();
  $('catat').hidden = mode !== 'catat';
  if (!x && langkah !== 'mulai') keLangkah('mulai');
  if (x && (!langkah || langkah === 'mulai')) keLangkah('selesai');
  $('c-awas').hidden = !x;
  if (!x) return;
  const lama = Math.max(kini() - x.mulai, 0);
  const r = hitung(x.mulai, x.mulai + lama, jamMs($('subuh').value || '04:30'), jamMs($('maghrib').value || '18:00'), true);
  $('c-hari').textContent = `Hari ke-${(awalHari(x.mulai + lama) - awalHari(x.mulai)) / HARI + 1}`;
  $('c-sejak').textContent = `Sejak ${waktu(x.mulai)} (${Math.floor(lama / JAM)} jam)`;
  $('c-qadha').textContent = `Puasa yang perlu di-qadha sejauh ini: ${r.qadha} hari.`;
  $('c-awas').hidden = lama <= MAKS;
  $('c-awas').textContent = 'Sudah lewat 15 hari. Darah setelah batas ini dihitung istihadhah: mandi wajib dan tetap berpuasa.';
}

function galatCatat(teks) { $('c-galat').textContent = teks; $('c-galat').hidden = false; }

$('c-kini').addEventListener('click', () => isiWaktu(kini()));
$('c-ubah').addEventListener('click', () => { keLangkah('ubah', berjalan().mulai); });
$('c-batal').addEventListener('click', () => { keLangkah('selesai'); tampilCatat(); });

$('catat').addEventListener('submit', async e => {
  e.preventDefault();
  if (sibuk) return;
  $('c-galat').hidden = true;
  if (!$('c-tgl').value || !$('c-jam').value) return galatCatat('Isi tanggal dan jamnya terlebih dahulu.');
  const ms = keMs($('c-tgl').value, $('c-jam').value), x = berjalan();
  if (!Number.isFinite(ms)) return galatCatat('Tanggal atau jamnya tidak valid. Periksa lagi.');
  if (ms > kini()) return galatCatat('Waktunya belum terjadi. Pilih waktu sekarang atau sebelumnya.');
  if (langkah !== 'selesai' && kini() - ms > 60 * HARI) return galatCatat('Itu lebih dari 60 hari yang lalu. Untuk siklus lama, pakai tab Hitung Manual.');
  let ok, pesan, batal;
  sibuk = true;
  if (langkah === 'mulai') {
    const baru = { id: crypto.randomUUID(), label: `Haid ${fmt(ms)}`, mulai: ms, selesai: null, total: null, qadha: null, status: null };
    ok = await tambah([baru]);
    pesan = 'Mulai haid tercatat.'; batal = () => buang(baru.id);
    if (ok) { baruSelesai = null; $('hasil').hidden = true; }
  } else if (langkah === 'ubah') {
    const label = x.label === `Haid ${fmt(x.mulai)}` ? `Haid ${fmt(ms)}` : x.label;
    ok = await ubah({ ...x, label, mulai: ms });
    pesan = 'Waktu mulai diperbarui.'; batal = () => ubah(x);
    if (ok) keLangkah('selesai');
  } else {
    if (ms <= x.mulai) { sibuk = false; return galatCatat(`Waktu suci harus setelah waktu mulai (${waktu(x.mulai)}).`); }
    // Pakai formulir hitung yang sama supaya hasilnya selalu sejalan.
    $('tgl-mulai').value = keTgl(x.mulai); $('jam-mulai').value = jamTeks(x.mulai);
    $('tgl-selesai').value = keTgl(ms); $('jam-selesai').value = jamTeks(ms);
    const r = periksa();
    if (r.galat) { sibuk = false; return galatCatat(r.galat); }
    const jadi = { ...x, selesai: ms, total: r.total, qadha: r.qadha, status: r.status };
    ok = await ubah(jadi);
    pesan = 'Alhamdulillah, waktu suci tercatat.';
    batal = () => { baruSelesai = null; $('hasil').hidden = true; return ubah(x); };
    if (ok) { baruSelesai = jadi; perbarui(); $('hasil').scrollIntoView({ block: 'start' }); }
  }
  sibuk = false;
  if (!ok) return galatCatat('Gagal menyimpan. Periksa koneksi lalu coba lagi.');
  toast(pesan, batal);
  muat();
});

function gantiMode(m) {
  mode = m;
  $('catat').hidden = m !== 'catat' || !langkah;
  $('form').hidden = m === 'catat';
  $('tab-catat').setAttribute('aria-pressed', m === 'catat');
  $('tab-manual').setAttribute('aria-pressed', m !== 'catat');
  if (baruSelesai) { baruSelesai = null; $('form').reset(); }
  perbarui();
}
$('tab-catat').addEventListener('click', () => gantiMode('catat'));
$('tab-manual').addEventListener('click', () => gantiMode('manual'));

// Jam Subuh/Maghrib diingat, dan catatan yang baru selesai ikut dihitung ulang.
for (const i of ['subuh', 'maghrib']) $(i).addEventListener('change', async () => {
  if (!$('subuh').value || !$('maghrib').value) return;
  try { localStorage.setItem(JADWAL, JSON.stringify([$('subuh').value, $('maghrib').value])); } catch {}
  if (baruSelesai && hasil) {
    baruSelesai = { ...baruSelesai, total: hasil.total, qadha: hasil.qadha, status: hasil.status };
    if (!await ubah(baruSelesai)) return toast('Gagal memperbarui catatan. Periksa koneksi lalu coba lagi.');
    muat();
  } else tampilCatat();
});
setInterval(tampilCatat, 6e4);
// Saat halaman dibuka lagi, segarkan waktunya kecuali pengguna sudah mengubahnya.
$('c-isian').addEventListener('input', () => { disentuh = true; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !langkah) return;
  if (!disentuh && langkah !== 'ubah') isiWaktu(kini());
  tampilCatat();
});

/* ---------- Akun ---------- */
const LEWATI = 'tanpa-akun';
const ingat = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
const pernahLewati = () => { try { return !!localStorage.getItem(LEWATI); } catch { return false; } };
let layar = 'masuk', mintaMasuk = false;

const LAYAR = {
  masuk: ['Masuk ke Akunmu', 'Catat haid dan qadha-mu, lalu buka lagi dari perangkat mana pun.', 'Masuk'],
  daftar: ['Buat Akun Baru', 'Gratis, cukup email dan kata sandi. Pengguna lain tidak bisa melihat catatanmu.', 'Daftar'],
  lupa: ['Lupa Kata Sandi', 'Masukkan emailmu. Kami kirim link untuk membuat kata sandi baru.', 'Kirim Link'],
  baru: ['Buat Kata Sandi Baru', 'Masukkan kata sandi baru untuk akunmu.', 'Simpan Kata Sandi']
};
const GALAT = {
  invalid_credentials: 'Email atau kata sandi salah.',
  email_not_confirmed: 'Email ini belum dikonfirmasi. Buka link konfirmasi yang dikirim ke emailmu.',
  user_already_exists: 'Email ini sudah terdaftar. Silakan masuk.',
  email_exists: 'Email ini sudah terdaftar. Silakan masuk.',
  weak_password: 'Kata sandi terlalu lemah. Pakai yang lebih panjang atau lebih unik.',
  same_password: 'Kata sandi baru harus berbeda dari yang lama.',
  email_address_invalid: 'Alamat email tidak valid.',
  email_address_not_authorized: 'Email dari situs ini belum aktif. Hubungi pengelola situs.',
  signup_disabled: 'Pendaftaran sedang ditutup.',
  over_email_send_rate_limit: 'Terlalu banyak email dikirim. Coba lagi sekitar satu jam lagi.',
  over_request_rate_limit: 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.'
};

function pesanMasuk(galat, info) {
  $('m-galat').hidden = !galat; $('m-galat').textContent = galat || '';
  $('m-info').hidden = !info; $('m-info').textContent = info || '';
}
function keLayar(l) {
  layar = l;
  [$('m-judul').textContent, $('m-ket').textContent, $('kirim').textContent] = LAYAR[l];
  $('m-masuk').setAttribute('aria-pressed', l === 'masuk');
  $('m-daftar').setAttribute('aria-pressed', l === 'daftar');
  $('m-tab').hidden = l === 'baru';
  $('m-k-email').hidden = l === 'baru';
  $('m-k-sandi').hidden = l === 'lupa';
  $('m-syarat').hidden = l === 'masuk';
  $('m-l-sandi').textContent = l === 'baru' ? 'Kata Sandi Baru' : 'Kata Sandi';
  $('sandi').autocomplete = l === 'masuk' ? 'current-password' : 'new-password';
  $('sandi').value = '';
  $('lupa').hidden = l !== 'masuk';
  $('lewati').parentElement.hidden = l === 'baru';
  pesanMasuk();
}

function tampilAkun() {
  const n = bacaLokal().length;
  const gerbang = db && (layar === 'baru' || (!pengguna && (mintaMasuk || (!pernahLewati() && !n))));
  $('layar').hidden = !gerbang;
  document.querySelector('main').hidden = !!gerbang;
  $('buka-atur').hidden = !!gerbang;
  $('akun').hidden = !db || (pengguna && !n);
  $('akun-ket').textContent = pengguna ? `Ada ${n} catatan di browser ini yang belum masuk ke akunmu.` : 'Riwayat hanya tersimpan di browser ini. Masuk supaya tidak hilang.';
  $('akun-aksi').textContent = pengguna ? 'Pindahkan ke Akun' : 'Masuk atau Daftar';
  $('a-akun').textContent = pengguna ? `Masuk sebagai ${pengguna.email}. Pengguna lain tidak bisa melihat catatanmu.` : 'Kamu belum masuk. Catatan hanya tersimpan di browser ini.';
  $('a-aksi').textContent = pengguna ? 'Keluar' : 'Masuk atau Daftar';
  $('a-aksi').hidden = !db;
}
function bukaMasuk() { $('atur').close(); mintaMasuk = true; keLayar('masuk'); tampilAkun(); scrollTo(0, 0); }

async function pindahkan() {
  $('akun-aksi').disabled = true;
  const ok = await tambah(bacaLokal());
  $('akun-aksi').disabled = false;
  if (!ok) return toast(berjalan() && bacaLokal().some(x => !x.selesai) ? 'Akunmu masih punya haid yang berlangsung. Catat sucinya dulu, lalu coba lagi.' : 'Gagal memindahkan. Catatan di browser ini tetap aman.');
  tulisLokal([]);
  tampilAkun();
  toast('Catatan dipindahkan ke akunmu.');
  muat();
}
$('akun-aksi').addEventListener('click', () => pengguna ? pindahkan() : bukaMasuk());

/* ---------- Pengaturan ---------- */
function tanyaReset(tampil) { $('yakin').hidden = !tampil; $('reset').hidden = tampil; }
$('buka-atur').addEventListener('click', () => {
  const n = riwayat.length + (pengguna ? bacaLokal().length : 0);
  $('a-reset').textContent = !n ? 'Belum ada catatan untuk dihapus.'
    : pengguna ? `Menghapus ${n} catatan haid di akunmu dan di browser ini. Akunmu tidak ikut terhapus.`
    : `Menghapus ${n} catatan haid di browser ini.`;
  $('reset').disabled = !n;
  tanyaReset(false);
  $('atur').showModal();
});
$('tutup-atur').addEventListener('click', () => $('atur').close());
$('atur').addEventListener('click', e => { if (e.target === $('atur')) $('atur').close(); });
$('reset').addEventListener('click', () => { tanyaReset(true); $('reset-batal').focus(); });
$('reset-batal').addEventListener('click', () => tanyaReset(false));
$('reset-ya').addEventListener('click', async () => {
  $('reset-ya').disabled = true;
  const lama = riwayat, lokal = bacaLokal(), pemilik = pengguna?.id;
  let ok = true;
  if (pengguna) ok = !(await db.from('siklus').delete().not('id', 'is', null)).error; // RLS membatasi ke milik sendiri.
  if (ok) ok = tulisLokal([]);
  if (!pengguna) ingat(LEWATI, '1'); // Tetap di halaman ini, jangan lompat ke layar masuk.
  $('reset-ya').disabled = false;
  $('atur').close();
  if (!ok) return toast('Gagal menghapus. Periksa koneksi lalu coba lagi.');
  baruSelesai = null;
  $('form').reset();
  perbarui();
  tampilAkun();
  toast('Semua catatan dihapus.', async () => {
    if (pengguna?.id !== pemilik) return false;
    const pulih = pemilik ? await tambah(lama) : true;
    const aman = tulisLokal(lokal);
    tampilAkun();
    return pulih && aman;
  });
  muat();
});
$('a-aksi').addEventListener('click', async () => {
  if (!pengguna) return bukaMasuk();
  const { error } = await db.auth.signOut({ scope: 'local' });
  $('atur').close();
  if (error) return toast('Gagal keluar. Coba lagi.');
  keLayar('masuk');
});

if (db) {
  if (/error_code=/.test(location.hash)) {
    mintaMasuk = true;
    history.replaceState(null, '', location.pathname);
    keLayar('masuk');
    pesanMasuk('Link tidak berlaku atau sudah kedaluwarsa. Minta link baru.');
  } else keLayar('masuk');

  db.auth.onAuthStateChange((kejadian, sesi) => {
    const lama = pengguna?.id;
    pengguna = sesi?.user || null;
    if (kejadian === 'PASSWORD_RECOVERY') { keLayar('baru'); tampilAkun(); }
    if (pengguna?.id === lama && lama) return;
    if (pengguna) { mintaMasuk = false; ingat(LEWATI, null); }
    riwayat = [];
    langkah = '';
    $('catat').hidden = true;
    baruSelesai = null;
    $('form').reset();
    perbarui();
    tampilAkun();
    // Panggilan Supabase tidak boleh ditunggu di dalam callback ini.
    setTimeout(muat);
  });

  $('m-masuk').addEventListener('click', () => keLayar('masuk'));
  $('m-daftar').addEventListener('click', () => keLayar('daftar'));
  $('lupa').addEventListener('click', () => keLayar('lupa'));
  $('lewati').addEventListener('click', () => { ingat(LEWATI, '1'); mintaMasuk = false; keLayar('masuk'); tampilAkun(); if (!$('layar').hidden) { $('layar').hidden = true; document.querySelector('main').hidden = false; } scrollTo(0, 0); });
  $('lihat').addEventListener('click', () => {
    const buka = $('sandi').type === 'password';
    $('sandi').type = buka ? 'text' : 'password';
    $('lihat').textContent = buka ? 'Tutup' : 'Lihat';
    $('lihat').setAttribute('aria-pressed', buka);
  });

  $('masuk').addEventListener('submit', async e => {
    e.preventDefault();
    if ($('kirim').disabled) return;
    const l = layar, email = $('email').value.trim(), password = $('sandi').value;
    pesanMasuk();
    if (l !== 'baru' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return pesanMasuk('Isi alamat email yang benar.');
    if (l !== 'lupa' && !password) return pesanMasuk('Isi kata sandinya.');
    if ((l === 'daftar' || l === 'baru') && password.length < 8) return pesanMasuk('Kata sandi minimal 8 karakter.');
    const kembali = location.origin + location.pathname;
    $('kirim').disabled = true;
    const { data, error } = l === 'masuk' ? await db.auth.signInWithPassword({ email, password })
      : l === 'daftar' ? await db.auth.signUp({ email, password, options: { emailRedirectTo: kembali } })
      : l === 'lupa' ? await db.auth.resetPasswordForEmail(email, { redirectTo: kembali })
      : await db.auth.updateUser({ password });
    $('kirim').disabled = false;
    if (error) return pesanMasuk(GALAT[error.code] || 'Tidak berhasil. Periksa koneksi lalu coba lagi.');
    $('sandi').value = '';
    if (l === 'lupa') return pesanMasuk('', `Kalau ${email} terdaftar, link untuk membuat kata sandi baru sudah dikirim.`);
    if (l === 'daftar' && !data.session) return pesanMasuk('', `Hampir selesai. Buka link konfirmasi yang dikirim ke ${email}, lalu masuk.`);
    if (l === 'baru') { keLayar('masuk'); tampilAkun(); }
    toast(l === 'baru' ? 'Kata sandi baru tersimpan.' : l === 'daftar' ? 'Akunmu sudah jadi. Selamat datang!' : 'Berhasil masuk.');
  });
}

perbarui();
if (!db) { tampilAkun(); muat(); } // Bila memakai Supabase, status masuk yang memicu pemuatan.
}
