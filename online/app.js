{
const $ = id => document.getElementById(id);
const JAM = 36e5, HARI = 24 * JAM, MAKS = 15 * HARI;
const BULAN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

// Semua waktu dihitung sebagai UTC supaya bebas dari pergeseran zona waktu.
const keMs = (tgl, jam = '00:00') => Date.parse(`${tgl}T${jam}:00Z`);
const keTgl = ms => new Date(ms).toISOString().slice(0, 10);
const jamMs = jam => { const [h, m] = jam.split(':'); return h * JAM + m * 6e4; };
const awalHari = ms => Math.floor(ms / HARI) * HARI;
const fmt = (ms, tahun = true) => {
  const d = new Date(ms);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${BULAN[d.getUTCMonth()]}${tahun ? ' ' + d.getUTCFullYear() : ''}`;
};

/* Aturan: puasa satu hari batal bila haid menyentuh rentang Subuh–Maghrib.
   Haid dihitung maksimal 15 x 24 jam; sisanya istihadhah. Di bawah 24 jam bukan haid. */
function hitung(mulai, selesai, subuh, maghrib) {
  const lama = selesai - mulai;
  const status = lama < HARI ? 'kurang' : lama > MAKS ? 'lebih' : 'normal';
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
let hasil = null;

function periksa() {
  const v = ['tgl-mulai', 'jam-mulai', 'tgl-selesai', 'jam-selesai', 'subuh', 'maghrib'].map(i => $(i).value);
  if (v.some(x => !x)) return { kosong: true, galat: 'Lengkapi semua tanggal dan jam terlebih dahulu.' };
  const mulai = keMs(v[0], v[1]), selesai = keMs(v[2], v[3]), subuh = jamMs(v[4]), maghrib = jamMs(v[5]);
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
  $('hasil').hidden = !hasil;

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
    `<li class="${x.jenis}"><div><b>H-${i + 1}</b><span>${fmt(x.tgl, false)}</span></div>${x.ket}</li>`).join('');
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
const keBaris = x => ({ ...x, mulai: new Date(x.mulai).toISOString().slice(0, 19), selesai: new Date(x.selesai).toISOString().slice(0, 19) });
const dariBaris = x => ({ ...x, mulai: Date.parse(x.mulai + 'Z'), selesai: Date.parse(x.selesai + 'Z') });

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
async function buang(id) {
  if (!pengguna) return tulisLokal(bacaLokal().filter(x => x.id !== id));
  const { error } = await db.from('siklus').delete().eq('id', id);
  return !error;
}

function tampilRiwayat() {
  $('jumlah').textContent = riwayat.length;
  const pendek = { normal: 'Haid Normal', lebih: 'Istihadhah', kurang: 'Bukan Haid' };
  $('daftar').innerHTML = riwayat.map(x => `
    <article class="card item">
      <div>
        <div class="title"><h3>${aman(x.label)}</h3><span class="badge mini${x.status === 'normal' ? '' : ' alert'}">${pendek[x.status] || ''}</span></div>
        <p class="span">${fmt(x.mulai)} – ${fmt(x.selesai)}</p>
      </div>
      <div class="nums">
        <div><span class="small">Durasi</span><b class="red">${+x.total} Hari</b></div>
        <div><span class="small">Qadha</span><b>${+x.qadha} Hari</b></div>
        <button type="button" class="trash" data-id="${aman(x.id)}" aria-label="Hapus catatan ${aman(x.label)}"><img src="assets/hapus.svg" alt=""></button>
      </div>
    </article>`).join('') || '<p class="empty muted">Belum ada catatan. Isi jadwal lalu tekan “Simpan ke Riwayat”.</p>';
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

/* ---------- Akun ---------- */
const KET_KELUAR = $('akun-ket').textContent;
function tampilAkun() {
  const n = bacaLokal().length;
  $('masuk').hidden = !!pengguna;
  $('sudah-masuk').hidden = !pengguna;
  $('siapa').textContent = pengguna?.email || '';
  $('pindah').hidden = !n;
  $('pindah').textContent = `Pindahkan ${n} catatan dari browser ini`;
  $('akun-ket').textContent = pengguna ? 'Riwayat tersimpan di akunmu dan hanya kamu yang bisa melihatnya.' : KET_KELUAR;
}

if (db) {
  $('akun').hidden = false;
  if (/error_code=/.test(location.hash)) {
    toast('Link masuk tidak berlaku atau sudah kedaluwarsa. Minta link baru.');
    history.replaceState(null, '', location.pathname);
  }
  db.auth.onAuthStateChange((_, sesi) => {
    const lama = pengguna?.id;
    pengguna = sesi?.user || null;
    if (pengguna?.id === lama && lama) return;
    riwayat = [];
    tampilAkun();
    // Panggilan Supabase tidak boleh ditunggu di dalam callback ini.
    setTimeout(muat);
  });
  $('masuk').addEventListener('submit', async e => {
    e.preventDefault();
    $('kirim').disabled = true;
    const email = $('email').value.trim();
    const { error } = await db.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
    $('kirim').disabled = false;
    $('akun-ket').textContent = !error ? `Link masuk dikirim ke ${email}. Buka email itu di perangkat ini.`
      : error.status === 429 ? 'Terlalu banyak permintaan. Tunggu beberapa saat lalu coba lagi.'
      : 'Link gagal dikirim. Periksa alamat email lalu coba lagi.';
  });
  $('keluar').addEventListener('click', async () => {
    const { error } = await db.auth.signOut({ scope: 'local' });
    if (error) toast('Gagal keluar. Coba lagi.');
  });
  $('pindah').addEventListener('click', async () => {
    $('pindah').disabled = true;
    const ok = await tambah(bacaLokal());
    $('pindah').disabled = false;
    if (!ok) return toast('Gagal memindahkan. Catatan di browser ini tetap aman.');
    tulisLokal([]);
    tampilAkun();
    toast('Catatan dipindahkan ke akunmu.');
    muat();
  });
}

perbarui();
muat();
}
