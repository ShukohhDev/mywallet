export interface TourStep {
  selector: string;
  titleId: string;
  bodyId: string;
  titleEn: string;
  bodyEn: string;
}

export const TOUR_STEPS_BY_PAGE: Record<string, TourStep[]> = {
  'nav-beranda': [
    {
      selector: '#slot-beranda-react',
      titleId: 'Ringkasan Utama',
      bodyId: 'Di sini kamu bisa lihat sisa uang yang aman dipakai hari ini, total uangmu, dan tombol cepat catat.',
      titleEn: 'Main Summary',
      bodyEn: 'See how much money is safe to spend today, your total assets, and quick record buttons.',
    },
    {
      selector: '#slot-allowance-card',
      titleId: 'Uang Jajan',
      bodyId: 'Masukkan uang saku mingguan atau bulananmu. Kamu bisa pilih mode Otomatis atau isi sendiri lewat Manual.',
      titleEn: 'Pocket Money',
      bodyEn: 'Enter your weekly or monthly allowance. Choose Auto mode or fill each pocket yourself in Manual mode.',
    },
    {
      selector: '#slot-challenge',
      titleId: 'Tantangan Hemat',
      bodyId: 'Di bawah Total Aset ada misi hemat buat kamu! Usahakan belanjamu di bawah 80% biar dapat streak.',
      titleEn: 'Savings Challenge',
      bodyEn: 'Right below Total Assets is your saving mission! Keep spending under 80% to build a streak.',
    },
    {
      selector: '#slot-wallet-cards',
      titleId: 'Kartu Saku',
      bodyId: 'Setiap kategori punya kartu sendiri di kanan supaya kamu tahu mana yang masih aman dan mana yang hampir habis.',
      titleEn: 'Pocket Cards',
      bodyEn: 'Each category has its own card on the right so you can quickly spot what is safe or almost empty.',
    },
  ],
  'nav-catat': [
    {
      selector: '#slot-expenses',
      titleId: 'Catat Pengeluaran',
      bodyId: 'Setiap kali jajan atau beli sesuatu, catat di sini. Pilih dompetnya dulu biar saldomu langsung terhitung.',
      titleEn: 'Log Expenses',
      bodyEn: 'Every time you buy something, write it here. Pick the wallet first so your balance updates accurately.',
    },
    {
      selector: '#slot-income',
      titleId: 'Catat Pemasukan',
      bodyId: 'Kalau dapat uang tambahan, hadiah, atau hasil jualan, masukkan di kotak ini ya.',
      titleEn: 'Log Income',
      bodyEn: 'Whenever you get extra money or allowance, record it right in this box.',
    },
    {
      selector: '#slot-whatsapp',
      titleId: 'Catat dari WhatsApp',
      bodyId: 'Tempel pesan seperti "keluar 15rb makan siang", nanti langsung otomatis terisi jadi catatan!',
      titleEn: 'Log from WhatsApp',
      bodyEn: 'Paste a short chat like "spend 15k lunch" and it turns into a transaction automatically!',
    },
  ],
  'nav-kewajiban': [
    {
      selector: '#slot-obligations',
      titleId: 'Tagihan & Utang',
      bodyId: 'Catat bayaran rutin seperti kuota, kos, atau cicilan biar kamu tidak lupa tanggal bayarnya.',
      titleEn: 'Bills & Debts',
      bodyEn: 'Track regular bills like internet, rent, or installments so you never miss a due date.',
    },
  ],
  'nav-analisis': [
    {
      selector: '#slot-health',
      titleId: 'Skor Kesehatan Uang',
      bodyId: 'Lihat nilai kesehatan keuanganmu. Makin tinggi nilainya, makin jago kamu mengatur uang.',
      titleEn: 'Health Score',
      bodyEn: 'Check your money health score. The higher it is, the better you manage your budget.',
    },
    {
      selector: '#slot-heatmap',
      titleId: 'Kalender Pengeluaran',
      bodyId: 'Klik tanggal di kalender untuk cek jajan apa saja di hari itu dan jadwal tagihan.',
      titleEn: 'Expense Calendar',
      bodyEn: 'Click any date on the calendar to see what you spent and which bills are due.',
    },
    {
      selector: '#slot-monthcompare',
      titleId: 'Bulan Ini vs Bulan Lalu',
      bodyId: 'Bandingkan belanjamu bulan ini dengan bulan lalu biar tahu kamu makin hemat atau boros.',
      titleEn: 'This vs Last Month',
      bodyEn: 'Compare your spending with last month to see if you are saving more.',
    },
  ],
  'nav-tabungan': [
    {
      selector: '#slot-endsavings',
      titleId: 'Tabungan Akhir Periode',
      bodyId: 'Sisa uang jajan yang tidak terpakai akan masuk ke riwayat sini saat ganti minggu atau bulan.',
      titleEn: 'End-of-Period Savings',
      bodyEn: 'Leftover allowance is saved in your history here whenever a new week or month starts.',
    },
    {
      selector: '#slot-dompet',
      titleId: 'Dompet & E-wallet',
      bodyId: 'Atur saldo rekening, e-wallet, dan uang tunaimu di sini biar total aset selalu pas.',
      titleEn: 'Wallets & E-wallets',
      bodyEn: 'Update your bank, e-wallet, and cash balances here so your total assets stay accurate.',
    },
  ],
  'nav-laporan': [
    {
      selector: '#slot-laporan-react',
      titleId: 'Ringkasan & Infografis',
      bodyId: 'Klik tombol Infografis di kanan untuk mengunduh gambar rangkuman lengkap (lingkaran, batang, & skor)!',
      titleEn: 'Summary & Infographic',
      bodyEn: 'Click Infographic on the right to download your visual summary image (donut, bar chart & score)!',
    },
    {
      selector: '#slot-report',
      titleId: 'Laporan Bulanan',
      bodyId: 'Salin atau cetak laporan lengkap pemasukan dan pengeluaranmu dengan rapi.',
      titleEn: 'Monthly Report',
      bodyEn: 'Copy or print a clean report of your monthly income and expenses.',
    },
  ],
  'nav-data': [
    {
      selector: '#slot-data-controls',
      titleId: 'Cadangkan & Sinkron Data',
      bodyId: 'Simpan cadangan file JSON/Excel atau sinkronkan datamu ke cloud biar tidak hilang.',
      titleEn: 'Backup & Sync',
      bodyEn: 'Save JSON/Excel backups or sync your data to the cloud so nothing gets lost.',
    },
    {
      selector: '#slot-report-issue',
      titleId: 'Laporkan Masalah',
      bodyId: 'Nemu bug atau punya ide keren? Kirim pesan langsung ke pembuat website di sebelah kiri.',
      titleEn: 'Report an Issue',
      bodyEn: 'Found a bug or have a cool idea? Send feedback directly from the left card.',
    },
    {
      selector: '#slot-activity',
      titleId: 'Catatan Aktivitas',
      bodyId: 'Semua riwayat masuk, keluar, dan catatan terbaru tampil di sebelah kanan.',
      titleEn: 'Activity Log',
      bodyEn: 'See your latest login and transaction history on the right card.',
    },
  ],
  'nav-pengaturan': [
    {
      selector: '#slot-account-security',
      titleId: 'Keamanan Akun',
      bodyId: 'Di kanan Info Akun, kamu bisa ganti kata sandi kapan saja supaya akunmu tetap aman.',
      titleEn: 'Account Security',
      bodyEn: 'Right beside Account Info, update your password anytime to keep your account safe.',
    },
    {
      selector: '#slot-theme-picker',
      titleId: 'Ganti Tema Warna',
      bodyId: 'Pilih warna favoritmu dan mode terang atau gelap sesuai selera.',
      titleEn: 'Color Theme',
      bodyEn: 'Pick your favorite color palette and light or dark mode.',
    },
    {
      selector: '#slot-settings-bg',
      titleId: 'Pilih Background',
      bodyId: 'Unggah fotomu sendiri buat jadi latar website. Atur juga blur dan gelapnya biar tulisan tetap jelas.',
      titleEn: 'Choose Background',
      bodyEn: 'Upload your own photo as the website background and adjust blur and dim sliders.',
    },
  ],
  'nav-admin': [
    {
      selector: '#slot-admin',
      titleId: 'Panel Admin',
      bodyId: 'Khusus pemilik website untuk memantau pengguna dan membalas laporan yang masuk.',
      titleEn: 'Admin Panel',
      bodyEn: 'Owner area to manage users and reply to submitted reports.',
    },
  ],
};
