import type { ContentData, DayOfWeek } from './types.js';
import { getIsoDateString, getTurkishDayOfWeek } from './schedule.js';

function offsetIsoDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return getIsoDateString(d);
}

function makeSampleSvgBanner(
  title: string,
  subtitle: string,
  bgA: string,
  bgB: string,
  accent: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bgA}"/>
      <stop offset="100%" stop-color="${bgB}"/>
    </linearGradient>
    <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M 64 0 L 0 0 0 64" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1280" height="720" fill="url(#g)"/>
  <rect width="1280" height="720" fill="url(#grid)"/>
  <circle cx="1090" cy="180" r="190" fill="${accent}" opacity="0.14"/>
  <circle cx="1090" cy="180" r="115" fill="none" stroke="${accent}" stroke-width="2" opacity="0.35"/>
  <rect x="88" y="470" width="92" height="5" rx="2.5" fill="${accent}"/>
  <text x="88" y="250" fill="rgba(255,255,255,0.68)" font-family="Segoe UI, system-ui, sans-serif" font-size="24" font-weight="600" letter-spacing="4">DÖRTYOL FEN LİSESİ</text>
  <text x="88" y="340" fill="#FFFFFF" font-family="Georgia, serif" font-size="60" font-weight="700">${title}</text>
  <text x="88" y="410" fill="rgba(255,255,255,0.82)" font-family="Segoe UI, system-ui, sans-serif" font-size="30">${subtitle}</text>
  <text x="88" y="535" fill="rgba(255,255,255,0.55)" font-family="Segoe UI, system-ui, sans-serif" font-size="20">Örnek görsel · Yönetim Panelinden kendi fotoğraflarınızı yükleyebilirsiniz</text>
</svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function createSeedContent(): ContentData {
  const todayDay: DayOfWeek = getTurkishDayOfWeek();
  const weekdays: DayOfWeek[] = ['pazartesi', 'sali', 'carsamba', 'persembe', 'cuma'];
  const allDays: DayOfWeek[] = [...weekdays, 'cumartesi', 'pazar'];

  const bellSchedule = [
    { period: 1, label: '1. Ders', start: '08:20', end: '09:00' },
    { period: 2, label: '2. Ders', start: '09:10', end: '09:50' },
    { period: 3, label: '3. Ders', start: '10:00', end: '10:40' },
    { period: 4, label: '4. Ders', start: '10:50', end: '11:30' },
    { period: 5, label: '5. Ders', start: '11:40', end: '12:20' },
    { period: 0, label: 'Öğle Arası', start: '12:20', end: '13:10', isBreak: true },
    { period: 6, label: '6. Ders', start: '13:10', end: '13:50' },
    { period: 7, label: '7. Ders', start: '14:00', end: '14:40' },
    { period: 8, label: '8. Ders', start: '14:50', end: '15:30' },
  ];

  // Her hafta içi günü için gerçekçi sınıf dersleri
  const classTemplates = [
    { className: '9-A', subjects: ['Matematik', 'Fizik', 'Türk Dili ve Ed.', 'Kimya', 'İngilizce', 'Biyoloji', 'Tarih', 'Coğrafya'], room: 'Z-01' },
    { className: '9-B', subjects: ['Fizik', 'Matematik', 'Biyoloji', 'Türk Dili ve Ed.', 'Tarih', 'İngilizce', 'Kimya', 'Bilişim'], room: 'Z-02' },
    { className: '10-A', subjects: ['Kimya', 'Biyoloji', 'Matematik', 'Fizik', 'Felsefe', 'Türk Dili ve Ed.', 'İngilizce', 'Matematik'], room: '1-01' },
    { className: '10-B', subjects: ['Türk Dili ve Ed.', 'Tarih', 'Kimya', 'Matematik', 'Fizik', 'Almanca', 'Biyoloji', 'Edebiyat'], room: '1-02' },
    { className: '11-A', subjects: ['Matematik', 'Fizik', 'Fizik', 'Kimya', 'Biyoloji', 'Türk Dili ve Ed.', 'İngilizce', 'Rehberlik'], room: '2-01' },
    { className: '12-A', subjects: ['AYT Matematik', 'AYT Fizik', 'AYT Kimya', 'AYT Biyoloji', 'Matematik', 'Türk Dili ve Ed.', 'Fizik Lab.', 'Etüt'], room: '2-04' },
  ];

  const teacherBySubject: Record<string, string> = {
    'Matematik': 'Ahmet Yılmaz',
    'AYT Matematik': 'Selma Karahan',
    'Fizik': 'Mehmet Demir',
    'AYT Fizik': 'Mehmet Demir',
    'Fizik Lab.': 'Burak Şahin',
    'Kimya': 'Ayşe Kaya',
    'AYT Kimya': 'Ayşe Kaya',
    'Biyoloji': 'Zeynep Arslan',
    'AYT Biyoloji': 'Zeynep Arslan',
    'Türk Dili ve Ed.': 'Fatma Çelik',
    'Edebiyat': 'Fatma Çelik',
    'Tarih': 'Mustafa Aydın',
    'Coğrafya': 'Emine Özkan',
    'İngilizce': 'Elif Koç',
    'Almanca': 'Canan Yıldız',
    'Felsefe': 'Hakan Kurt',
    'Bilişim': 'Emre Doğan',
    'Rehberlik': 'Derya Aksoy',
    'Etüt': 'Selma Karahan',
  };

  const lessons = weekdays.flatMap((day, dayIdx) =>
    classTemplates.flatMap((cls) =>
      cls.subjects.map((baseSubj, pIdx) => {
        const shiftedSubj = cls.subjects[(pIdx + dayIdx) % cls.subjects.length];
        const subject = pIdx === 0 && dayIdx === 0 ? baseSubj : shiftedSubj;
        return {
          id: `lsn-${day}-${cls.className}-${pIdx + 1}`,
          day,
          period: pIdx + 1,
          className: cls.className,
          subject,
          teacher: teacherBySubject[subject] ?? 'Öğretmen',
          room: cls.room,
        };
      })
    )
  );

  // Eğer sistem hafta sonu test ediliyorsa boş görünmemesi için açıklama yerine yine Pazartesi verisi saklanır;
  // widget hafta içi gününü otomatik gösterir.
  const dutyPool = [
    ['Zemin Kat', 'Ahmet Yılmaz', '08:00 – 15:40', 'Ana giriş & koridor'],
    ['1. Kat', 'Ayşe Kaya', '08:00 – 15:40', '10. sınıflar koridoru'],
    ['2. Kat', 'Mehmet Demir', '08:00 – 15:40', '11-12. sınıflar & Lab'],
    ['Bahçe', 'Mustafa Aydın', '08:00 – 15:40', 'Tören alanı & spor sahası'],
  ];

  const dutyTeachers = weekdays.flatMap((day, dIdx) =>
    dutyPool.map((row, rIdx) => {
      const teachers = [
        'Ahmet Yılmaz',
        'Ayşe Kaya',
        'Mehmet Demir',
        'Mustafa Aydın',
        'Zeynep Arslan',
        'Fatma Çelik',
        'Emine Özkan',
        'Hakan Kurt',
        'Elif Koç',
        'Burak Şahin',
      ];
      return {
        id: `duty-${day}-${rIdx}`,
        day,
        area: row[0],
        teacher: teachers[(dIdx * 2 + rIdx) % teachers.length],
        timeRange: row[2],
        note: row[3],
      };
    })
  );

  const dormDutyNames = [
    ['Kemal Öztürk', 'Belletmen', '16:30 – 08:00', 'Erkek Pansiyonu'],
    ['Sevgi Aktaş', 'Belletmen', '16:30 – 08:00', 'Kız Pansiyonu'],
    ['Halil İbrahim Güneş', 'Nöbetçi Öğretmen', '17:00 – 22:30', 'Etüt Salonu'],
  ];

  const dormDuties = allDays.flatMap((day, idx) =>
    dormDutyNames.map((item, j) => {
      const altMale = ['Kemal Öztürk', 'Murat Çetin', 'Oğuzhan Erdoğan', 'İsmail Yalçın'];
      const altFemale = ['Sevgi Aktaş', 'Nihal Kılıç', 'Betül Güler', 'Sinem Polat'];
      const teacher =
        j === 0 ? altMale[idx % altMale.length] : j === 1 ? altFemale[idx % altFemale.length] : item[0];
      return {
        id: `dduty-${day}-${j}`,
        day,
        teacher,
        role: item[1],
        shift: item[2],
        floor: item[3],
      };
    })
  );

  const menuTemplates = [
    {
      breakfast: ['Beyaz Peynir & Kaşar', 'Siyah/Yeşil Zeytin', 'Haşlanmış Yumurta', 'Domates – Salatalık', 'Bal & Tereyağı', 'Çay / Süt'],
      breakfastCalories: 640,
      lunch: ['Mercimek Çorbası', 'Izgara Tavuk Göğsü', 'Pirinç Pilavı', 'Mevsim Salata', 'Ayran'],
      lunchCalories: 780,
      dinner: ['Ezogelin Çorbası', 'Etli Kuru Fasulye', 'Bulgur Pilavı', 'Cacık', 'Elma'],
      dinnerCalories: 820,
    },
    {
      breakfast: ['Tost (Kaşarlı)', 'Zeytin Çeşitleri', 'Domates – Biber', 'Tahin & Pekmez', 'Çay'],
      breakfastCalories: 610,
      lunch: ['Tarhana Çorbası', 'İzmir Köfte', 'Şehriyeli Pilav', 'Yoğurt', 'Portakal'],
      lunchCalories: 810,
      dinner: ['Yayla Çorbası', 'Sebzeli Makarna', 'Zeytinyağlı Taze Fasulye', 'Salata', 'Sütlaç'],
      dinnerCalories: 760,
    },
    {
      breakfast: ['Omlet', 'Beyaz Peynir', 'Zeytin', 'Reçel & Tereyağı', 'Mevsim Yeşillikleri', 'Çay'],
      breakfastCalories: 660,
      lunch: ['Domates Çorbası', 'Orman Kebabı', 'Pirinç Pilavı', 'Mevsim Salata', 'Ayran'],
      lunchCalories: 840,
      dinner: ['Şehriye Çorbası', 'Tavuk Sote', 'Bulgur Pilavı', 'Haydari', 'Muz'],
      dinnerCalories: 790,
    },
    {
      breakfast: ['Simit & Poğaça', 'Krem Peynir', 'Zeytin', 'Haşlanmış Yumurta', 'Domates', 'Çay / Meyve Suyu'],
      breakfastCalories: 690,
      lunch: ['Mercimek Çorbası', 'Fırın Makarna', 'Mevsim Salata', 'Yoğurt', 'Mandalina'],
      lunchCalories: 740,
      dinner: ['Sebze Çorbası', 'Karnıyarık', 'Pirinç Pilavı', 'Cacık', 'Revani'],
      dinnerCalories: 860,
    },
    {
      breakfast: ['Menemen', 'Beyaz Peynir', 'Zeytin', 'Bal & Kaymak', 'Salatalık', 'Çay'],
      breakfastCalories: 670,
      lunch: ['Balık / Izgara Köfte', 'Patates Püresi', 'Roka Salata', 'Tahin Helvası', 'Ayran'],
      lunchCalories: 830,
      dinner: ['Tarhana Çorbası', 'Nohut Yemeği', 'Bulgur Pilavı', 'Turşu', 'Armut'],
      dinnerCalories: 770,
    },
  ];

  // Bu haftanın ve önümüzdeki günlerin menülerini doldur
  const dormMenus = allDays.map((day, idx) => {
    const t = menuTemplates[idx % menuTemplates.length];
    return {
      id: `menu-${day}`,
      date: offsetIsoDate(idx - (allDays.indexOf(todayDay) >= 0 ? allDays.indexOf(todayDay) : 0)),
      dayOfWeek: day,
      ...t,
    };
  });

  return {
    announcements: [
      {
        id: 'ann-1',
        title: '1. Dönem 2. Ortak Sınav Takvimi',
        body: 'Matematik, Fizik ve Türk Dili ve Edebiyatı ortak sınavları gelecek hafta itibarıyla sabah 09.10’da başlayacaktır. Sınav salon listeleri sınıf panolarına asılmıştır.',
        priority: 'acil',
        category: 'Sınav',
        date: offsetIsoDate(0),
        active: true,
        pinned: true,
      },
      {
        id: 'ann-2',
        title: 'TÜBİTAK 2204-A Proje Başvuruları',
        body: 'Lise öğrencileri araştırma projeleri yarışması için danışman öğretmenlerle taslak raporların Cuma 16.00’ya kadar Proje Koordinasyon Odasına teslim edilmesi gerekmektedir.',
        priority: 'onemli',
        category: 'Bilim',
        date: offsetIsoDate(-1),
        active: true,
      },
      {
        id: 'ann-3',
        title: 'Kütüphane ve Çalışma Salonu Saatleri',
        body: 'Okul kütüphanesi hafta içi 08.30 – 16.45 saatleri arasında açık olacaktır. Sessiz çalışma bölümünde ödünç kitap alma işlemi öğle arası da devam etmektedir.',
        priority: 'normal',
        category: 'Genel',
        date: offsetIsoDate(-2),
        active: true,
      },
      {
        id: 'ann-4',
        title: 'Pansiyon Etüt Düzenlemesi',
        body: 'Yatılı öğrencilerimiz için 1. Etüt 18.30 – 20.00, 2. Etüt 20.15 – 21.30 saatleri arasında ilgili sınıf çalışma odalarında yapılacaktır.',
        priority: 'onemli',
        category: 'Pansiyon',
        date: offsetIsoDate(-3),
        active: true,
      },
    ],
    photos: [
      {
        id: 'ph-1',
        title: 'Bilim ve Araştırma Ruhu',
        caption: 'Fizik, Kimya ve Biyoloji laboratuvarlarımızda deneysel eğitim.',
        imageUrl: makeSampleSvgBanner(
          'Bilimle Geleceğe',
          'Laboratuvar çalışmaları ve proje tabanlı öğrenme',
          '#0F2B52',
          '#1D467D',
          '#C9A243'
        ),
        order: 1,
        active: true,
      },
      {
        id: 'ph-2',
        title: 'TÜBİTAK Proje Atölyesi',
        caption: 'Bölge ve Türkiye finallerine hazırlanan öğrenci ekiplerimiz.',
        imageUrl: makeSampleSvgBanner(
          'Proje Atölyesi',
          'TÜBİTAK 2204-A ve TEKNOFEST hazırlık grupları',
          '#1F3D34',
          '#355B4C',
          '#D8A26A'
        ),
        order: 2,
        active: true,
      },
      {
        id: 'ph-3',
        title: 'Akademik Başarı Geleneği',
        caption: 'Disiplinli çalışma ve güçlü rehberlik desteğiyle yüksek hedefler.',
        imageUrl: makeSampleSvgBanner(
          'Güçlü Akademik Kadro',
          'Dörtyol Fen Lisesi · Hatay / Dörtyol',
          '#231F26',
          '#4B202C',
          '#D2A65A'
        ),
        order: 3,
        active: true,
      },
    ],
    videos: [],
    news: [
      {
        id: 'news-1',
        title: 'Öğrencilerimizden Bölge Matematik Olimpiyatı Derecesi',
        summary: 'Okulumuz 11. sınıf öğrencileri bölge finalinde bireysel ve takım kategorilerinde önemli başarı elde etti.',
        category: 'Başarı',
        date: offsetIsoDate(-1),
        imageUrl: makeSampleSvgBanner(
          'Olimpiyat Başarısı',
          'Matematik Bölge Finalinde Gurur Veren Sonuç',
          '#12315C',
          '#204F8E',
          '#E2B74B'
        ),
        author: 'Okul Müdürlüğü',
        active: true,
      },
      {
        id: 'news-2',
        title: 'Robotik ve Kodlama Kulübü Çalışmaları Başladı',
        summary: 'Bilişim Laboratuvarında her Çarşamba ve Cuma günleri algoritma, elektronik devre ve sensör programlama atölyeleri düzenleniyor.',
        category: 'Etkinlik',
        date: offsetIsoDate(-4),
        imageUrl: makeSampleSvgBanner(
          'Kodlama Atölyesi',
          'Algoritma ve Gömülü Sistem Çalışmaları',
          '#1B2A38',
          '#2F4858',
          '#5FA8D3'
        ),
        author: 'Bilişim Zümresi',
        active: true,
      },
      {
        id: 'news-3',
        title: 'Üniversite Tanıtım ve Kariyer Söyleşisi',
        summary: 'Mezunlarımız, mühendislik ve tıp fakültesi deneyimleriyle 11 ve 12. sınıf öğrencilerimizin sorularını yanıtladı.',
        category: 'Rehberlik',
        date: offsetIsoDate(-6),
        imageUrl: makeSampleSvgBanner(
          'Kariyer Günleri',
          'Mezunlarımızla Üniversite ve Meslek Sohbeti',
          '#2A463B',
          '#416858',
          '#E2B17A'
        ),
        author: 'Rehberlik Servisi',
        active: true,
      },
    ],
    bellSchedule,
    lessons,
    dutyTeachers,
    staff: [
      { id: 'st-1', name: 'Yusuf Karataş', role: 'Okul Müdürü', branch: 'Yönetim', group: 'yonetim', order: 1, active: true },
      { id: 'st-2', name: 'Nermin Özdemir', role: 'Müdür Yardımcısı', branch: 'Akademik İşler', group: 'yonetim', order: 2, active: true },
      { id: 'st-3', name: 'Serkan Yavuz', role: 'Müdür Yardımcısı', branch: 'Pansiyon ve İdari', group: 'yonetim', order: 3, active: true },
      { id: 'st-4', name: 'Ahmet Yılmaz', role: 'Matematik Öğretmeni', branch: 'Matematik', group: 'ogretmen', order: 4, active: true },
      { id: 'st-5', name: 'Selma Karahan', role: 'Matematik Öğretmeni', branch: 'Matematik', group: 'ogretmen', order: 5, active: true },
      { id: 'st-6', name: 'Mehmet Demir', role: 'Fizik Öğretmeni', branch: 'Fizik', group: 'ogretmen', order: 6, active: true },
      { id: 'st-7', name: 'Ayşe Kaya', role: 'Kimya Öğretmeni', branch: 'Kimya', group: 'ogretmen', order: 7, active: true },
      { id: 'st-8', name: 'Zeynep Arslan', role: 'Biyoloji Öğretmeni', branch: 'Biyoloji', group: 'ogretmen', order: 8, active: true },
      { id: 'st-9', name: 'Fatma Çelik', role: 'Türk Dili ve Ed. Öğr.', branch: 'Edebiyat', group: 'ogretmen', order: 9, active: true },
      { id: 'st-10', name: 'Derya Aksoy', role: 'Rehber Öğretmen', branch: 'Psikolojik Danışma', group: 'rehberlik', order: 10, active: true },
    ],
    calendarEvents: [
      { id: 'ev-1', title: 'Matematik Ortak Sınavı', date: offsetIsoDate(3), type: 'sinav', location: 'Tüm Sınıflar' },
      { id: 'ev-2', title: 'Fizik Laboratuvar Uygulama Günü', date: offsetIsoDate(5), type: 'etkinlik', location: 'Fizik Lab.' },
      { id: 'ev-3', title: 'Veli Bilgilendirme Toplantısı', date: offsetIsoDate(9), type: 'toplanti', location: 'Konferans Salonu' },
      { id: 'ev-4', title: 'TÜBİTAK Proje Ön Değerlendirme', date: offsetIsoDate(12), type: 'etkinlik', location: 'Proje Salonu' },
      { id: 'ev-5', title: '1. Dönem Karne ve Tören', date: offsetIsoDate(22), type: 'toren', location: 'Okul Bahçesi' },
      { id: 'ev-6', title: 'Yarıyıl Tatili Başlangıcı', date: offsetIsoDate(23), type: 'tatil', location: 'Genel' },
    ],
    dormMenus,
    dormDuties,
  };
}
