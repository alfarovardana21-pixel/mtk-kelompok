// ==========================================
// KONFIGURASI SUPABASE PROYEK V2 & PASSWORD GURU
// ==========================================
const SUPABASE_URL = 'https://fvnehrhglzwubbvpwkfj.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_9ijwRnv61G-n59sXw0ENrg_Y1DnWSXg';
const TEACHER_PASSWORD = 'GURU-MTK2026'; // Password khusus guru
const WAKTU_PER_SOAL = 60;

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const GROUP_COLORS = [
  '#ef4444', // Kelompok 1 - Merah
  '#3b82f6', // Kelompok 2 - Biru
  '#10b981', // Kelompok 3 - Hijau
  '#f59e0b', // Kelompok 4 - Kuning/Oranye
  '#8b5cf6', // Kelompok 5 - Ungu
  '#06b6d4', // Kelompok 6 - Cyan
  '#ec4899'  // Kelompok 7 - Pink
];

let bankSoal = [];
let soalAktif = [];
let indexSoal = 0;
let skor = 0;
let jumlahBenar = 0;
let totalWaktuDetik = 0;
let sisaWaktu = WAKTU_PER_SOAL;
let timerInterval = null;
let jumlahKelompokAktif = 5;
let player = { nama: '', kelompok: 'Kelompok 1', materiLabel: 'Semua Materi' };

function renderMath(el = document.body) {
  if (typeof renderMathInElement === 'function') {
    renderMathInElement(el, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }
}

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  await loadQuestions();
  await loadLeaderboard();
  subscribeRealtime();
});

async function loadSettings() {
  const { data } = await db.from('game_settings').select('*').eq('id', 1).single();
  if (data && data.jumlah_kelompok) {
    jumlahKelompokAktif = data.jumlah_kelompok;
  }
  renderGroupDropdown();
}

function renderGroupDropdown() {
  document.getElementById('labelJumlahKelompok').textContent = jumlahKelompokAktif;
  document.getElementById('selectJumlahKelompok').value = String(jumlahKelompokAktif);

  const select = document.getElementById('selectKelompok');
  let optionsHtml = '';
  for (let i = 1; i <= jumlahKelompokAktif; i++) {
    optionsHtml += `<option value="Kelompok ${i}">Kelompok ${i}</option>`;
  }
  optionsHtml += `<option value="Individu">Individu (Tanpa Kelompok)</option>`;
  select.innerHTML = optionsHtml;
}

async function loadQuestions() {
  const btnStart = document.getElementById('btnStart');
  const { data, error } = await db.from('questions').select('*').order('id', { ascending: true });

  if (error) {
    console.error(error);
    btnStart.textContent = 'Gagal memuat database (Cek API Key)';
    return;
  }

  bankSoal = data || [];
  document.getElementById('adminQuestionCount').textContent = bankSoal.length;

  const materiUnik = [...new Set(bankSoal.map((q) => q.materi))].sort();
  const optgroup = document.getElementById('optgroupMateri');
  const filterAdmin = document.getElementById('filterManageMateri');

  optgroup.innerHTML = materiUnik
    .map((m) => `<option value="MATERI:${escapeHtml(m)}">${escapeHtml(m)}</option>`)
    .join('');

  filterAdmin.innerHTML = `<option value="ALL">Semua Soal (${bankSoal.length})</option>` +
    materiUnik.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');

  if (bankSoal.length === 0) {
    btnStart.disabled = true;
    btnStart.textContent = 'Belum ada soal (Guru silakan tambah)';
  } else {
    btnStart.disabled = false;
    btnStart.textContent = `Mulai Kuis (${bankSoal.length} Soal Tersedia)`;
  }

  renderAdminQuestionList();
}

async function loadLeaderboard() {
  const { data, error } = await db
    .from('leaderboard')
    .select('*')
    .order('skor', { ascending: false })
    .order('waktu_detik', { ascending: true });

  if (error) return console.error(error);

  const rows = data || [];
  const teamStats = [];

  for (let i = 1; i <= jumlahKelompokAktif; i++) {
    const namaKel = `Kelompok ${i}`;
    const anggota = rows.filter((r) => r.kelompok === namaKel);
    const totalSkor = anggota.reduce((sum, r) => sum + r.skor, 0);
    teamStats.push({
      nama: namaKel,
      color: GROUP_COLORS[i - 1],
      totalSkor,
      jumlahMain: anggota.length
    });
  }

  teamStats.sort((a, b) => b.totalSkor - a.totalSkor);
  const maxTeamScore = Math.max(...teamStats.map((t) => t.totalSkor), 1);

  const teamHtml = teamStats.map((t, idx) => {
    const pct = t.totalSkor > 0 ? Math.max(8, Math.round((t.totalSkor / maxTeamScore) * 100)) : 3;
    const medal = idx === 0 && t.totalSkor > 0 ? '👑 ' : `#${idx + 1} `;
    return `
      <div class="team-row">
        <div class="team-row-top">
          <div class="team-name-wrap">
            <span class="team-dot" style="background:${t.color}"></span>
            <span>${medal}${t.nama}</span>
          </div>
          <div>
            <strong>${t.totalSkor.toLocaleString('id-ID')} poin</strong>
            <span class="team-meta">(${t.jumlahMain} pemain)</span>
          </div>
        </div>
        <div class="team-bar-bg">
          <div class="team-bar-fill" style="width:${pct}%; background:${t.color};"></div>
        </div>
      </div>
    `;
  }).join('');

  document.getElementById('teamLeaderboardLobby').innerHTML = teamHtml;
  document.getElementById('teamLeaderboardResult').innerHTML = teamHtml;

  const topSolo = rows.slice(0, 10);
  document.getElementById('lobbySoloBody').innerHTML = topSolo.length
    ? topSolo.map((r, i) => `
        <tr>
          <td>${i + 1}</td>
          <td><strong>${escapeHtml(r.nama)}</strong></td>
          <td>${escapeHtml(r.kelompok)}</td>
          <td>${escapeHtml(r.materi)}</td>
          <td><strong>${r.skor}</strong></td>
        </tr>
      `).join('')
    : '<tr><td colspan="5" class="text-center">Belum ada skor individu.</td></tr>';
}

function subscribeRealtime() {
  db.channel('matharena-v2-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'leaderboard' }, () => {
      loadLeaderboard();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'game_settings' }, async () => {
      await loadSettings();
      await loadLeaderboard();
    })
    .subscribe();
}

document.getElementById('tabTeamLobby').addEventListener('click', () => {
  document.getElementById('tabTeamLobby').classList.add('active');
  document.getElementById('tabSoloLobby').classList.remove('active');
  document.getElementById('teamLeaderboardLobby').classList.remove('hidden');
  document.getElementById('soloLeaderboardLobby').classList.add('hidden');
});

document.getElementById('tabSoloLobby').addEventListener('click', () => {
  document.getElementById('tabSoloLobby').classList.add('active');
  document.getElementById('tabTeamLobby').classList.remove('active');
  document.getElementById('soloLeaderboardLobby').classList.remove('hidden');
  document.getElementById('teamLeaderboardLobby').classList.add('hidden');
});

document.getElementById('formStart').addEventListener('submit', (e) => {
  e.preventDefault();
  player.nama = document.getElementById('inputNama').value.trim();
  player.kelompok = document.getElementById('selectKelompok').value;

  const filterVal = document.getElementById('selectMateri').value;
  let filteredSoal = [...bankSoal];

  if (filterVal.startsWith('TINGKAT:')) {
    const t = filterVal.replace('TINGKAT:', '');
    filteredSoal = bankSoal.filter((q) => q.tingkat === t);
    player.materiLabel = t;
  } else if (filterVal.startsWith('MATERI:')) {
    const m = filterVal.replace('MATERI:', '');
    filteredSoal = bankSoal.filter((q) => q.materi === m);
    player.materiLabel = m;
  } else {
    player.materiLabel = 'Campuran';
  }

  if (filteredSoal.length === 0) {
    alert('Belum ada soal untuk kategori materi yang dipilih.');
    return;
  }

  soalAktif = shuffle(filteredSoal);
  indexSoal = 0;
  skor = 0;
  jumlahBenar = 0;
  totalWaktuDetik = 0;

  const badge = document.getElementById('hudGroupBadge');
  badge.textContent = player.kelompok;
  const kelNum = parseInt(player.kelompok.replace('Kelompok ', ''), 10);
  badge.style.background = !isNaN(kelNum) ? GROUP_COLORS[kelNum - 1] : '#475569';

  document.getElementById('viewLobby').classList.add('hidden');
  document.getElementById('viewResult').classList.add('hidden');
  document.getElementById('viewQuiz').classList.remove('hidden');

  tampilkanSoal();
});

function tampilkanSoal() {
  const q = soalAktif[indexSoal];
  sisaWaktu = WAKTU_PER_SOAL;

  document.getElementById('hudProgress').textContent = `${indexSoal + 1}/${soalAktif.length}`;
  document.getElementById('hudScore').textContent = skor;
  document.getElementById('hudTimer').textContent = sisaWaktu;
  document.getElementById('progressBar').style.width = `${(indexSoal / soalAktif.length) * 100}%`;

  document.getElementById('questionMeta').textContent = `${q.tingkat} • ${q.materi}`;
  document.getElementById('questionText').innerHTML = q.pertanyaan;
  document.getElementById('textOptA').innerHTML = q.opsi_a;
  document.getElementById('textOptB').innerHTML = q.opsi_b;
  document.getElementById('textOptC').innerHTML = q.opsi_c;
  document.getElementById('textOptD').innerHTML = q.opsi_d;

  document.querySelectorAll('.option-btn').forEach((btn) => {
    btn.disabled = false;
    btn.classList.remove('correct', 'wrong', 'dimmed');
  });
  document.getElementById('feedbackBox').classList.add('hidden');

  renderMath(document.getElementById('viewQuiz'));

  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    sisaWaktu--;
    document.getElementById('hudTimer').textContent = sisaWaktu;
    if (sisaWaktu <= 0) {
      clearInterval(timerInterval);
      prosesJawaban(null);
    }
  }, 1000);
}

document.querySelectorAll('.option-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    clearInterval(timerInterval);
    prosesJawaban(btn.dataset.opt);
  });
});

function prosesJawaban(pilihanUser) {
  const q = soalAktif[indexSoal];
  totalWaktuDetik += (WAKTU_PER_SOAL - sisaWaktu);

  const isBenar = pilihanUser === q.kunci_jawaban;
  let poinDidapat = 0;

  if (isBenar) {
    jumlahBenar++;
    poinDidapat = 1000 + Math.round((sisaWaktu / WAKTU_PER_SOAL) * 500);
    skor += poinDidapat;
    document.getElementById('hudScore').textContent = skor;
  }

  document.querySelectorAll('.option-btn').forEach((btn) => {
    btn.disabled = true;
    const opt = btn.dataset.opt;
    if (opt === q.kunci_jawaban) btn.classList.add('correct');
    else if (opt === pilihanUser && !isBenar) btn.classList.add('wrong');
    else btn.classList.add('dimmed');
  });

  const fbTitle = document.getElementById('feedbackTitle');
  if (pilihanUser === null) {
    fbTitle.textContent = `⏰ Waktu Habis! Jawaban benar: ${q.kunci_jawaban}`;
    fbTitle.style.color = '#fbbf24';
  } else if (isBenar) {
    fbTitle.textContent = `✅ Benar! (+${poinDidapat} poin untuk ${player.kelompok})`;
    fbTitle.style.color = '#10b981';
  } else {
    fbTitle.textContent = `❌ Kurang Tepat! Jawaban benar: ${q.kunci_jawaban}`;
    fbTitle.style.color = '#ef4444';
  }

  const fbExp = document.getElementById('feedbackExplanation');
  fbExp.innerHTML = `<strong>Pembahasan:</strong> ${q.pembahasan}`;
  renderMath(fbExp);

  document.getElementById('btnNext').textContent =
    indexSoal === soalAktif.length - 1 ? 'Lihat Klasemen Akhir →' : 'Soal Berikutnya →';
  document.getElementById('feedbackBox').classList.remove('hidden');
}

document.getElementById('btnNext').addEventListener('click', async () => {
  indexSoal++;
  if (indexSoal < soalAktif.length) {
    tampilkanSoal();
  } else {
    await selesaikanKuis();
  }
});

async function selesaikanKuis() {
  document.getElementById('progressBar').style.width = '100%';
  document.getElementById('viewQuiz').classList.add('hidden');
  document.getElementById('viewResult').classList.remove('hidden');

  document.getElementById('resultPlayerInfo').textContent =
    `${player.nama} (${player.kelompok}) • Materi: ${player.materiLabel}`;
  document.getElementById('resScore').textContent = skor;
  document.getElementById('resCorrect').textContent = `${jumlahBenar}/${soalAktif.length}`;
  document.getElementById('resTime').textContent = `${totalWaktuDetik}d`;

  await db.from('leaderboard').insert([{
    nama: player.nama,
    kelompok: player.kelompok,
    materi: player.materiLabel,
    skor: skor,
    benar: jumlahBenar,
    total_soal: soalAktif.length,
    waktu_detik: totalWaktuDetik
  }]);

  await loadLeaderboard();
}

document.getElementById('btnRestart').addEventListener('click', () => {
  document.getElementById('viewResult').classList.add('hidden');
  document.getElementById('viewLobby').classList.remove('hidden');
});

// ==========================================
// PANEL KONTROL GURU (PASSWORD KHUSUS)
// ==========================================
const modalAdmin = document.getElementById('modalAdmin');
let activeMathField = document.getElementById('inPertanyaan');

document.getElementById('btnOpenAdmin').addEventListener('click', () => {
  const pass = prompt('Masukkan Password Khusus Guru:');
  if (pass === TEACHER_PASSWORD) {
    modalAdmin.classList.remove('hidden');
    renderAdminQuestionList();
  } else if (pass !== null) {
    alert('Password salah! Akses ditolak.');
  }
});

document.getElementById('btnCloseAdmin').addEventListener('click', () => {
  modalAdmin.classList.add('hidden');
});

function switchAdminTab(tabName) {
  ['Add', 'Manage', 'Settings'].forEach((name) => {
    document.getElementById(`tabBtn${name}`).classList.toggle('active', name === tabName);
    document.getElementById(`adminTab${name}`).classList.toggle('hidden', name !== tabName);
  });
}

document.getElementById('tabBtnAdd').addEventListener('click', () => switchAdminTab('Add'));
document.getElementById('tabBtnManage').addEventListener('click', () => switchAdminTab('Manage'));
document.getElementById('tabBtnSettings').addEventListener('click', () => switchAdminTab('Settings'));

document.querySelectorAll('.math-input').forEach((field) => {
  field.addEventListener('focus', () => { activeMathField = field; });
  field.addEventListener('input', updateAdminPreview);
});

document.querySelectorAll('.tool-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!activeMathField) activeMathField = document.getElementById('inPertanyaan');

    const start = activeMathField.selectionStart ?? activeMathField.value.length;
    const end = activeMathField.selectionEnd ?? activeMathField.value.length;
    const currentVal = activeMathField.value;
    const selectedText = currentVal.substring(start, end);

    let insertText = '';
    let newCursorPos = start;

    if (btn.dataset.wrap) {
      const w = btn.dataset.wrap;
      insertText = `${w}${selectedText}${w}`;
      newCursorPos = selectedText ? start + insertText.length : start + w.length;
    } else {
      insertText = btn.dataset.latex || '';
      const offset = parseInt(btn.dataset.offset || insertText.length, 10);
      newCursorPos = start + offset;
    }

    activeMathField.value = currentVal.slice(0, start) + insertText + currentVal.slice(end);
    activeMathField.focus();
    activeMathField.setSelectionRange(newCursorPos, newCursorPos);
    updateAdminPreview();
  });
});

function updateAdminPreview() {
  const preview = document.getElementById('latexPreview');
  const q = document.getElementById('inPertanyaan').value.trim();
  const a = document.getElementById('inA').value.trim();
  const b = document.getElementById('inB').value.trim();
  const c = document.getElementById('inC').value.trim();
  const d = document.getElementById('inD').value.trim();

  if (!q && !a && !b && !c && !d) {
    preview.textContent = '-';
    return;
  }

  let html = `<div>${q || '<em>(Pertanyaan kosong)</em>'}</div>`;
  if (a || b || c || d) {
    html += `<div style="margin-top:0.45rem; font-size:0.88rem; color:#94a3b8;">
      A: ${a || '-'} | B: ${b || '-'} | C: ${c || '-'} | D: ${d || '-'}
    </div>`;
  }
  preview.innerHTML = html;
  renderMath(preview);
}

document.getElementById('formAddQuestion').addEventListener('submit', async (e) => {
  e.preventDefault();
  const newQ = {
    tingkat: document.getElementById('inTingkat').value,
    materi: document.getElementById('inMateri').value.trim(),
    pertanyaan: document.getElementById('inPertanyaan').value.trim(),
    opsi_a: document.getElementById('inA').value.trim(),
    opsi_b: document.getElementById('inB').value.trim(),
    opsi_c: document.getElementById('inC').value.trim(),
    opsi_d: document.getElementById('inD').value.trim(),
    kunci_jawaban: document.getElementById('inKunci').value,
    pembahasan: document.getElementById('inPembahasan').value.trim()
  };

  const { error } = await db.from('questions').insert([newQ]);
  if (error) {
    alert('Gagal menyimpan soal: ' + error.message);
    return;
  }

  alert('Soal berhasil ditambahkan!');
  e.target.reset();
  document.getElementById('latexPreview').textContent = '-';
  await loadQuestions();
});

document.getElementById('filterManageMateri').addEventListener('change', renderAdminQuestionList);

function renderAdminQuestionList() {
  const container = document.getElementById('adminQuestionList');
  const filter = document.getElementById('filterManageMateri').value;
  const list = filter === 'ALL' ? bankSoal : bankSoal.filter((q) => q.materi === filter);

  if (list.length === 0) {
    container.innerHTML = '<p class="text-center subtitle">Tidak ada soal pada filter ini.</p>';
    return;
  }

  container.innerHTML = list.map((q) => `
    <div class="manage-item">
      <div class="manage-item-info">
        <span class="manage-tag">${escapeHtml(q.tingkat)} • ${escapeHtml(q.materi)} (Kunci: ${q.kunci_jawaban})</span>
        <div class="math-content">${q.pertanyaan}</div>
      </div>
      <button type="button" class="btn-del-small" onclick="hapusSoal(${q.id})">Hapus</button>
    </div>
  `).join('');

  renderMath(container);
}

window.hapusSoal = async function (id) {
  if (!confirm('Yakin ingin menghapus soal ini secara permanen?')) return;
  const { error } = await db.from('questions').delete().eq('id', id);
  if (error) {
    alert('Gagal menghapus soal: ' + error.message);
    return;
  }
  await loadQuestions();
};

document.getElementById('btnSaveSettings').addEventListener('click', async () => {
  const jml = parseInt(document.getElementById('selectJumlahKelompok').value, 10);
  const { error } = await db.from('game_settings').update({ jumlah_kelompok: jml }).eq('id', 1);
  if (error) {
    alert('Gagal menyimpan pengaturan: ' + error.message);
    return;
  }
  jumlahKelompokAktif = jml;
  renderGroupDropdown();
  await loadLeaderboard();
  alert(`Pengaturan diperbarui: Kelas menggunakan ${jml} Kelompok.`);
});

document.getElementById('btnResetLeaderboard').addEventListener('click', async () => {
  if (!confirm('Reset seluruh skor kelompok dan individu untuk memulai babak baru?')) return;
  const { error } = await db.from('leaderboard').delete().neq('id', 0);
  if (error) {
    alert('Gagal mereset klasemen: ' + error.message);
    return;
  }
  await loadLeaderboard();
  alert('Klasemen berhasil di-reset ke 0!');
});

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}