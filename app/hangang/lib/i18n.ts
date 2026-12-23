/* ------------------------------------------------------------------
 * Hangang — 10-language layer
 * KR · EN · CN · JP · ES · VN · FR · PT · RU · ID
 * Every string is a fixed 10-tuple so a missing language fails the build.
 * ------------------------------------------------------------------ */

export type Lang = 'KR' | 'EN' | 'CN' | 'JP' | 'ES' | 'VN' | 'FR' | 'PT' | 'RU' | 'ID';

export type L10 = readonly [
  string, string, string, string, string,
  string, string, string, string, string
];

export const LANG_ORDER: Lang[] = ['KR', 'EN', 'CN', 'JP', 'ES', 'VN', 'FR', 'PT', 'RU', 'ID'];

export const LANG_INDEX: Record<Lang, number> = {
  KR: 0, EN: 1, CN: 2, JP: 3, ES: 4, VN: 5, FR: 6, PT: 7, RU: 8, ID: 9
};

export const LANG_TAG: Record<Lang, string> = {
  KR: 'ko', EN: 'en', CN: 'zh', JP: 'ja', ES: 'es',
  VN: 'vi', FR: 'fr', PT: 'pt', RU: 'ru', ID: 'id'
};

export const LANGS: { code: Lang; flag: string; label: string }[] = [
  { code: 'KR', flag: '🇰🇷', label: 'KR' },
  { code: 'EN', flag: '🇺🇸', label: 'EN' },
  { code: 'CN', flag: '🇨🇳', label: 'CN' },
  { code: 'JP', flag: '🇯🇵', label: 'JP' },
  { code: 'ES', flag: '🇪🇸', label: 'ES' },
  { code: 'VN', flag: '🇻🇳', label: 'VN' },
  { code: 'FR', flag: '🇫🇷', label: 'FR' },
  { code: 'PT', flag: '🇵🇹', label: 'PT' },
  { code: 'RU', flag: '🇷🇺', label: 'RU' },
  { code: 'ID', flag: '🇮🇩', label: 'ID' }
];

/**
 * `?lang=` 으로 들어오는 URL 언어 코드 → 앱 언어.
 * 앱 본문(HangangApp)과 서버 메타데이터(app/hangang/page.tsx)가 같은 표를 쓴다 —
 * 한쪽만 늘어나면 `?lang=es` 링크는 스페인어 화면인데 카드는 국문으로 뜨는 식으로 어긋난다.
 */
export const LANG_PARAM: Record<string, Lang> = {
  ko: 'KR', kr: 'KR', en: 'EN', zh: 'CN', cn: 'CN', ja: 'JP', jp: 'JP',
  es: 'ES', vi: 'VN', vn: 'VN', fr: 'FR', pt: 'PT', ru: 'RU', id: 'ID'
};

/** 사용자가 직접 고른 언어 — localStorage 키. `?lang=` 공유 링크가 있으면 그쪽이 먼저다. */
export const LANG_STORE_KEY = 'hangang:lang';

/** 저장된 선택이 없으면 null — 그때만 브라우저 언어로 자동 감지한다. */
export function readSavedLang(): Lang | null {
  try {
    const raw = window.localStorage.getItem(LANG_STORE_KEY);
    if (!raw) return null;
    const code = raw.trim().toUpperCase();
    return (LANG_ORDER as string[]).includes(code) ? (code as Lang) : null;
  } catch {
    return null;
  }
}

/** 언어 선택을 이 브라우저에 남긴다 — 다음 방문부터는 감지 대신 이 값을 쓴다. */
export function saveLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_STORE_KEY, lang);
  } catch {
    /* 사생활 보호 모드·저장소 차단 — 이번 방문만 적용되고 넘어간다 */
  }
}

/** Read one language out of a 10-tuple. */
export function tr(v: L10, lang: Lang): string {
  return v[LANG_INDEX[lang]] ?? v[1];
}

/** Detect the visitor's browser language once, on mount. */
export function detectLang(): Lang {
  if (typeof navigator === 'undefined') return 'EN';
  const list = (navigator.languages && navigator.languages.length
    ? navigator.languages
    : [navigator.language || 'en']
  ).map(l => l.toLowerCase());
  for (const raw of list) {
    const l = raw.split('-')[0];
    if (l === 'ko') return 'KR';
    if (l === 'en') return 'EN';
    /* 중국어는 간체·번체 모두 CN 한 화면으로 받는다(zh-CN · zh-TW · zh-HK). */
    if (l === 'in' || l === 'id') return 'ID';
    if (l === 'zh') return 'CN';
    if (l === 'ja') return 'JP';
    if (l === 'es') return 'ES';
    if (l === 'vi') return 'VN';
    if (l === 'fr') return 'FR';
    if (l === 'pt') return 'PT';
    if (l === 'ru') return 'RU';
    if (l === 'id') return 'ID';
  }
  return 'EN';
}

/* ------------------------------------------------------------------
 * UI dictionary — one line per label, 10 languages each.
 * ------------------------------------------------------------------ */
export const UI = {
  heroTitle: [
    '번호도 카드도 없이, 서울에서 제주까지',
    'No number, no card — Seoul to Jeju',
    '无需号码与银行卡，首尔到济州',
    '番号もカードもいらず、ソウルから済州へ',
    'Sin número ni tarjeta — de Seúl a Jeju',
    'Không số, không thẻ — Seoul đến Jeju',
    'Sans numéro ni carte — de Séoul à Jeju',
    'Sem número nem cartão — de Seul a Jeju',
    'Без номера и карты — от Сеула до Чеджу',
    'Tanpa nomor & kartu — Seoul ke Jeju'
  ],
  appIdentity: [
    '한강·K-컬처·한글을 체험하는 한국 팬 가이드',
    'A Korea fan guide for Hangang, K-culture and Hangul',
    '体验汉江、K-文化、韩语的韩国粉丝指南',
    '漢江・K-カルチャー・ハングルを体験する韓国ファンガイド',
    'Guía para fans de Corea: Hangang, K-cultura y hangul',
    'Cẩm nang fan Hàn Quốc: Hangang, K-culture và Hangul',
    'Guide fan de Corée : Hangang, K-culture et hangul',
    'Guia de fã da Coreia: Hangang, K-cultura e hangul',
    'Гид фаната Кореи: Ханган, K-культура и хангыль',
    'Panduan penggemar Korea: Hangang, K-budaya, dan Hangul'
  ],
  moreLabel: [
    '자세히', 'More', '详情', '詳細', 'Más', 'Chi tiết', 'Plus', 'Mais', 'Подробнее', 'Detail'
  ],
  appSummary: [
    '7개 권역 숙소·공연·맛집·교통 정보를 한곳에',
    'Stays, shows, food and transit info for 7 regions, in one place',
    '7 大圈住宿·演出·美食·交通信息一站看',
    '7エリアの宿・公演・グルメ・交通情報をひとつに',
    'Alojamiento, shows, comida y transporte de 7 regiones, en un lugar',
    'Lưu trú, show, ẩm thực, di chuyển 7 vùng trong một nơi',
    'Hébergement, spectacles, food et transports de 7 régions au même endroit',
    'Hospedagem, shows, comida e transporte de 7 regiões em um só lugar',
    'Жильё, концерты, еда и транспорт 7 регионов в одном месте',
    'Info penginapan, pertunjukan, kuliner, transportasi 7 wilayah di satu tempat'
  ],
  heroDesc: [
    '공항 도착부터 공연·맛집·궁궐까지, 7개 권역 여행 정보를 한곳에 모았습니다.',
    'From airport arrival to shows, food and palaces — travel info for 7 regions in one place.',
    '从落地机场到演出、美食、宫殿，7 大圈旅行信息汇总一处。',
    '空港到着から公演・グルメ・宮殿まで、7エリアの旅行情報をひとつに。',
    'De la llegada al aeropuerto a shows, comida y palacios: información de 7 regiones en un lugar.',
    'Từ sân bay đến show, ẩm thực, cung điện — thông tin 7 vùng ở một nơi.',
    'De l’arrivée à l’aéroport aux spectacles, restos et palais : 7 régions au même endroit.',
    'Da chegada ao aeroporto a shows, comida e palácios: 7 regiões em um lugar.',
    'От прилёта до концертов, еды и дворцов — информация 7 регионов в одном месте.',
    'Dari bandara sampai pertunjukan, kuliner, istana — info 7 wilayah di satu tempat.'
  ],
  heroTag1: [
    '7개 권역 · 서울~제주',
    '7 regions · Seoul to Jeju',
    '7 大圈 · 首尔到济州',
    '7エリア · ソウル〜済州',
    '7 regiones · Seúl a Jeju',
    '7 vùng · Seoul đến Jeju',
    '7 régions · Séoul à Jeju',
    '7 regiões · Seul a Jeju',
    '7 регионов · Сеул–Чеджу',
    '7 wilayah · Seoul–Jeju'
  ],
  heroTag2: [
    'Pi 로그인 · 같은 계정 기준',
    'Pi sign-in · same account',
    'Pi 登录 · 同一账号',
    'Pi ログイン · 同じアカウント',
    'Sesión Pi · misma cuenta',
    'Đăng nhập Pi · cùng tài khoản',
    'Connexion Pi · même compte',
    'Login Pi · mesma conta',
    'Вход Pi · один аккаунт',
    'Masuk Pi · akun sama'
  ],
  sec1Title: [
    '권역별 추천 장소·동선', 'Places & routes by region', '分区推荐地点与路线', 'エリア別おすすめの場所と動線',
    'Lugares y rutas por región', 'Địa điểm & lộ trình theo vùng', 'Lieux et trajets par région',
    'Lugares e rotas por região', 'Места и маршруты по регионам', 'Tempat & rute per wilayah'
  ],
  zoneOptionsDesc: [
    '이 권역에서 바로 쓸 수 있는 숙소·문화·음식·교통 12곳',
    '12 places to use right away in this region',
    '本区可直接使用的住宿·文化·美食·交通 12 处',
    'このエリアで使える宿・文化・グルメ・交通12か所',
    '12 lugares de la región: alojamiento, cultura, comida y transporte',
    '12 địa điểm dùng ngay tại vùng này',
    '12 lieux à utiliser dans cette région',
    '12 lugares para usar nesta região',
    '12 мест в этом регионе: жильё, культура, еда, транспорт',
    '12 tempat siap pakai di wilayah ini'
  ],
  skipMain: [
    '본문으로 건너뛰기', 'Skip to main content', '跳到正文', '本文へスキップ', 'Ir al contenido', 'Bỏ qua đến nội dung', 'Aller au contenu', 'Pular para o conteúdo', 'Перейти к содержимому', 'Lompat ke konten'
  ],
  qsNav: [
    '빠른 길잡이', 'Quick start', '快速指引', 'クイック案内', 'Inicio rápido', 'Lối tắt', 'Accès rapide', 'Atalho', 'Быстрый старт', 'Pintasan'
  ],
  qsTitle: [
    '지금 어디에 계신가요?', 'Where are you right now?', '您现在在哪里？', '今どこにいますか？', '¿Dónde está ahora?', 'Bạn đang ở đâu?', 'Où êtes-vous maintenant ?', 'Onde você está agora?', 'Где вы сейчас?', 'Anda sekarang di mana?'
  ],
  qsHint: [
    '버튼 하나로 그 구간의 안내로 바로 갑니다.',
    'One button takes you straight to that part of the guide.',
    '按一个按钮直接到该部分的指引。',
    'ボタンひとつでその区間の案内へ。',
    'Un botón le lleva directo a esa parte de la guía.',
    'Một nút đưa bạn thẳng tới phần hướng dẫn đó.',
    'Un bouton mène directement à cette partie du guide.',
    'Um botão leva direto a essa parte do guia.',
    'Одна кнопка ведёт сразу к нужному разделу.',
    'Satu tombol langsung menuju bagian panduan itu.'
  ],
  qsArrival: [
    '공항 도착', 'Airport arrival', '到达机场', '空港到着', 'Llegada al aeropuerto', 'Đến sân bay', 'Arrivée aéroport', 'Chegada ao aeroporto', 'Прилёт в аэропорт', 'Tiba di bandara'
  ],
  qsTransit: [
    '시내 이동·결제', 'City transit & pay', '市内交通·支付', '市内移動・決済', 'Transporte y pago', 'Di chuyển & thanh toán', 'Transport et paiement', 'Transporte e pagamento', 'Транспорт и оплата', 'Transportasi & bayar'
  ],
  qsTickets: [
    '공연·맛집', 'Shows & food', '演出·美食', '公演・グルメ', 'Shows y comida', 'Show & món ăn', 'Spectacles et restos', 'Shows e comida', 'Шоу и еда', 'Pertunjukan & kuliner'
  ],
  qsSafety: [
    '긴급 112·1330', 'Emergency 112·1330', '紧急 112·1330', '緊急 112・1330', 'Emergencia 112·1330', 'Khẩn cấp 112·1330', 'Urgence 112·1330', 'Emergência 112·1330', 'Экстренно 112·1330', 'Darurat 112·1330'
  ],
  saveFailed: [
    '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    'Could not save. Please try again in a moment.',
    '保存失败，请稍后再试。',
    '保存できませんでした。少し後で再試行を。',
    'No se pudo guardar. Inténtelo en un momento.',
    'Không lưu được. Vui lòng thử lại sau.',
    'Échec de l’enregistrement. Réessayez dans un instant.',
    'Não foi possível salvar. Tente de novo em instantes.',
    'Не удалось сохранить. Повторите чуть позже.',
    'Gagal menyimpan. Coba lagi sebentar.'
  ],
  cooldownWait: [
    '잠시 후 다시 시도해 주세요(연속 저장 방지).',
    'Please wait a moment before trying again.',
    '请稍后再试（防重复提交）。',
    '少し待ってから再試行してください（連投防止）。',
    'Espere un momento antes de reintentar.',
    'Vui lòng đợi một chút rồi thử lại.',
    'Patientez un instant avant de réessayer.',
    'Aguarde um instante antes de tentar de novo.',
    'Подождите немного и повторите.',
    'Tunggu sebentar lalu coba lagi.'
  ],
  serverLedger: [
    '서버 원장 저장', 'server ledger', '服务器账本', 'サーバー台帳', 'registro del servidor', 'máy chủ lưu trữ', 'registre serveur', 'registro do servidor', 'серверный реестр', 'catatan server'
  ],
  statFee: [
    '가이드 이용', 'to use the guide', '指南使用', 'ガイド利用',
    'uso de la guía', 'dùng cẩm nang', 'usage du guide', 'uso do guia', 'пользование гидом', 'pakai panduan'
  ],
  statFeeValue: [
    '무료', 'FREE', '免费', '無料', 'gratis', 'MIỄN PHÍ', 'GRATUIT', 'GRÁTIS', 'БЕСПЛ.', 'GRATIS'
  ],
  /* 지표 바로 아래 한 줄 — '0%'만 보고 환전·결제까지 무료로 오해하지 않도록 실제 구조를 적는다.
     (2026-12-12 P1-1: Hangang 가이드 이용은 무료, 환전·결제·유심 요금은 각 사업자 기준) */
  statFeeNote: [
    'Hangang 가이드 이용은 무료입니다. 환전·결제·유심 요금은 각 사업자·카드사 기준으로 별도입니다.',
    'Using the Hangang guide is free. Exchange, payment and SIM charges follow each provider or card issuer.',
    '使用 Hangang 指南免费。换钱、支付、手机卡费用按各服务商·发卡机构标准另计。',
    'Hangang ガイドの利用は無料です。両替・決済・SIM の手数料は各事業者・カード会社の基準で別途かかります。',
    'Usar la guía Hangang es gratis. El cambio, los pagos y la SIM siguen las tarifas de cada proveedor o emisor.',
    'Dùng cẩm nang Hangang miễn phí. Phí đổi tiền, thanh toán và SIM theo quy định của từng nhà cung cấp hoặc ngân hàng phát hành thẻ.',
    'L’usage du guide Hangang est gratuit. Le change, les paiements et la SIM suivent les tarifs de chaque prestataire ou émetteur de carte.',
    'Usar o guia Hangang é grátis. Câmbio, pagamentos e chip seguem as tarifas de cada fornecedor ou emissor do cartão.',
    'Гид Hangang бесплатен. Комиссии за обмен, оплату и SIM зависят от провайдера или банка-эмитента.',
    'Panduan Hangang gratis. Biaya tukar uang, pembayaran, dan SIM mengikuti ketentuan tiap penyedia atau penerbit kartu.'
  ],
  statZones: [
    '전국 7개 권역', '7 regions', '全国 7 大圈', '全国7エリア',
    '7 regiones', '7 vùng', '7 régions', '7 regiões', '7 регионов', '7 wilayah'
  ],
  statHotline: [
    '관광 통역 07:00~24:00', 'hotline 07–24', '旅游翻译 07–24', '観光通訳 07–24',
    'turismo 07–24', 'du lịch 07–24', 'tourisme 07–24', 'turismo 07–24', 'туризм 07–24', 'wisata 07–24'
  ],
  statBeom: [
    'BEOM 기여', 'BEOM contribution', 'BEOM 贡献', 'BEOM 貢献',
    'contribución BEOM', 'đóng góp BEOM', 'contribution BEOM', 'contribuição BEOM', 'вклад BEOM', 'kontribusi BEOM'
  ],
  // 모바일 1줄 통계 스트립용 짧은 라벨 (좁은 폰에서 4칸이 한 줄에 들어가도록)
  statFeeS: [
    '이용', 'to use', '免费', '無料',
    'gratis', 'miễn phí', 'gratuit', 'grátis', 'бесплатно', 'gratis'
  ],
  statZonesS: [
    '권역', 'regions', '大圈', 'エリア',
    'regiones', 'vùng', 'régions', 'regiões', 'регионы', 'wilayah'
  ],
  statHotlineS: [
    '07~24시', '07–24', '07–24', '07–24',
    '07–24', '07–24', '07–24', '07–24', '07–24', '07–24'
  ],
  statBeomS: [
    'BEOM', 'BEOM', 'BEOM', 'BEOM',
    'BEOM', 'BEOM', 'BEOM', 'BEOM', 'BEOM', 'BEOM'
  ],
  /** 범 캐릭터 이름표·한 줄 뀄션 — 2026-12-15 범 컨셉 통합.
   *  '범(Beom)'은 브랜드 고유명이라 라틴 표기 그대로 두고 앞뒤 설명만 번역한다. */
  beomName: [
    '안식처의 범', 'Beom of Rest', '安息处的 Beom', '安らぎの Beom',
    'El Beom del descanso', 'Beom của nghỉ ngơi', 'Le Beom du repos',
    'O Beom do descanso', 'Бом покоя', 'Beom tempat istirahat'
  ],
  beomCaption: [
    '쉼과 일상의 안식처 · 곁에 있기 때문에 지킨다',
    'A haven of rest and daily life · guards because it stays beside you',
    '休憩与日常的栖处 · 因相伴而守护',
    '憩いと日常の安らぎ · そばにいるから守る',
    'Un refugio de descanso y vida cotidiana · protege porque está a tu lado',
    'Nơi nghỉ và đời thường · giữ gìn vì luôn ở bên',
    'Un havre de repos et de quotidien · il protège parce qu’il reste à vos côtés',
    'Um refúgio de descanso e vida cotidiana · protege porque fica ao seu lado',
    'Островок отдыха и повседневности · хранит, потому что рядом',
    'Tempat istirahat dan keseharian · menjaga karena selalu di samping'
  ],
  pickStay: ['숙박', 'STAY', '住宿', '宿泊', 'Alojamiento', 'Lưu trú', 'Hébergement', 'Hospedagem', 'Жильё', 'Penginapan'],
  pickCulture: ['문화·관광', 'CULTURE', '文化·观光', '文化・観光', 'Cultura', 'Văn hoá', 'Culture', 'Cultura', 'Культура', 'Budaya'],
  pickFood: ['음식', 'FOOD', '美食', 'グルメ', 'Comida', 'Ẩm thực', 'Gastronomie', 'Gastronomia', 'Еда', 'Kuliner'],
  pickTransit: ['교통', 'TRANSIT', '交通', '交通', 'Transporte', 'Di chuyển', 'Transport', 'Transporte', 'Транспорт', 'Transportasi'],
  tipsLabel: [
    '실속 이동·로컬 팁', 'Practical transit & local tips', '实用交通·本地贴士', '実用アクセス・ローカル情報',
    'Transporte y consejos prácticos', 'Di chuyển & mẹo thực tế', 'Transport et conseils pratiques',
    'Transporte e dicas práticas', 'Транспорт и местные советы', 'Transportasi & tips praktis'
  ],
  sec3Title: [
    '한국 여행 실속 정보', 'Korea travel utility pack', '韩国旅行实用包', '韓国旅行 実用パック',
    'Pack práctico de viaje', 'Bộ tiện ích du lịch', 'Pack pratique de voyage', 'Kit prático de viagem',
    'Практичный набор туриста', 'Paket praktis wisata'
  ],
  sec3Desc: [
    '교통카드·전압·택스리펀·휴관일 — 도착 전에 알아야 할 것만 모았습니다.',
    'Transit card, voltage, tax refund, closing days — only what you need before landing.',
    '交通卡、电压、退税、闭馆日——只留出发前真正要用的。',
    '交通カード・電圧・免税還付・休館日 — 到着前に必要な情報だけ。',
    'Tarjeta de transporte, voltaje, devolución de impuestos y días de cierre: solo lo esencial.',
    'Thẻ giao thông, điện áp, hoàn thuế, ngày đóng cửa — chỉ những gì cần trước khi đến.',
    'Carte de transport, tension, détaxe, jours de fermeture : l’essentiel avant d’arriver.',
    'Cartão de transporte, voltagem, restituição de imposto e dias de fechamento: só o essencial.',
    'Транспортная карта, напряжение, tax free, выходные дни — только нужное до прилёта.',
    'Kartu transportasi, tegangan, pengembalian pajak, hari tutup — hanya yang perlu sebelum tiba.'
  ],
  util1Title: ['교통카드', 'Transit card', '交通卡', '交通カード', 'Tarjeta de transporte', 'Thẻ giao thông', 'Carte de transport', 'Cartão de transporte', 'Транспортная карта', 'Kartu transportasi'],
  util1Body: [
    '티머니 2,500~4,000원(편의점) 충전식. 서울만 다니면 기후동행카드 단기권 1일 5,000·3일 10,000·5일 15,000·7일 20,000원(카드값 3,000원, 1~8호선 발매기에서 해외카드 결제, 서울 밖·신분당선·GTX 불가). 2026-03-17부터는 해외 발행 카드로도 구매·충전됩니다.',
    'T-money costs ₩2,500–4,000 at convenience stores and is rechargeable. Staying in Seoul? The Climate Card short pass is ₩5,000/1 day, ₩10,000/3 days, ₩15,000/5 days, ₩20,000/7 days (card ₩3,000; buy at Line 1–8 vending machines with a foreign card; Seoul only, no Shinbundang Line or GTX). From 2026-03-17 foreign-issued cards can buy and top it up.',
    'T-money 卡 2,500~4,000 韩元（便利店购买）可充值。只在首尔活动就买气候同行卡短期券：1 日 5,000、3 日 10,000、5 日 15,000、7 日 20,000 韩元（卡费 3,000 韩元，1~8 号线售票机可用海外卡支付，首尔以外及新盆唐线、GTX 不可用）。 2026-03-17 起也可用海外发行卡购买·充值。',
    'T-money は 2,500〜4,000ウォン（コンビニ）で購入しチャージ式。ソウル中心なら気候同行カード短期券が1日5,000・3日10,000・5日15,000・7日20,000ウォン（カード3,000ウォン、1〜8号線の券売機で海外カード決済可、ソウル外・新盆唐線・GTXは不可）。 2026-03-17からは海外発行カードでも購入・チャージできます。',
    'La T-money cuesta ₩2,500–4,000 en tiendas y se recarga. Si te quedas en Seúl, el pase corto Climate Card cuesta ₩5,000/1 día, ₩10,000/3 días, ₩15,000/5 días y ₩20,000/7 días (tarjeta ₩3,000; se compra en máquinas de líneas 1–8 con tarjeta extranjera; solo Seúl, sin Shinbundang ni GTX). Desde el 2026-03-17 también se compra y recarga con tarjeta extranjera.',
    'Thẻ T-money giá 2.500–4.000 KRW (mua ở cửa hàng tiện lợi), nạp tiền. Nếu chỉ ở Seoul, vé ngắn hạn Climate Card: 1 ngày 5.000, 3 ngày 10.000, 5 ngày 15.000, 7 ngày 20.000 KRW (thẻ 3.000 KRW, mua ở máy bán vé tuyến 1–8 bằng thẻ nước ngoài; chỉ trong Seoul, không dùng tuyến Shinbundang hay GTX). Từ 17-03-2026 mua và nạp được bằng thẻ nước ngoài.',
    'La T-money coûte 2 500–4 000 ₩ en supérette et se recharge. Si vous restez à Séoul, le pass court Climate Card est à 5 000 ₩/1 j, 10 000 ₩/3 j, 15 000 ₩/5 j, 20 000 ₩/7 j (carte 3 000 ₩, achat aux distributeurs des lignes 1–8 par carte étrangère ; Séoul uniquement, hors Shinbundang et GTX). Depuis le 17-03-2026, achat et recharge aussi par carte étrangère.',
    'O T-money custa ₩2.500–4.000 em lojas e é recarregável. Ficando em Seul, o passe curto Climate Card custa ₩5.000/1 dia, ₩10.000/3 dias, ₩15.000/5 dias e ₩20.000/7 dias (cartão ₩3.000; compra nas máquinas das linhas 1–8 com cartão estrangeiro; só Seul, sem Shinbundang nem GTX). Desde 17-03-2026 também compra e recarrega com cartão estrangeiro.',
    'T-money стоит 2 500–4 000 вон в магазинах, пополняется. Если вы только в Сеуле — короткий проездной Climate Card: 5 000 вон/1 день, 10 000/3 дня, 15 000/5 дней, 20 000/7 дней (карта 3 000 вон, покупка в автоматах линий 1–8 иностранной картой; только Сеул, без Shinbundang и GTX). С 17.03.2026 покупка и пополнение также зарубежной картой.',
    'T-money ₩2.500–4.000 di toko dan bisa diisi ulang. Kalau hanya di Seoul, pass pendek Climate Card: ₩5.000/1 hari, ₩10.000/3 hari, ₩15.000/5 hari, ₩20.000/7 hari (kartu ₩3.000, beli di mesin jalur 1–8 dengan kartu asing; hanya Seoul, tanpa Shinbundang dan GTX). Mulai 17-03-2026 bisa juga dibeli dan diisi dengan kartu asing.'
  ],
  util2Title: ['전압·콘센트', 'Power & plugs', '电压·插座', '電圧・コンセント', 'Voltaje y enchufes', 'Điện áp & ổ cắm', 'Tension et prises', 'Voltagem e tomadas', 'Напряжение и розетки', 'Tegangan & colokan'],
  util2Body: [
    '220V·60Hz, 둥근 2핀(C/F). 110V 기기가 아니면 변압기 없이 그대로 사용. 멀티탭 하나면 충분합니다.',
    '220 V / 60 Hz, round two-pin (type C/F). Anything not 110 V plugs straight in — one multi-socket is enough.',
    '220V·60Hz，圆形两脚（C/F）。非 110V 电器可直接使用，无需变压器，一个多功能插排就够。',
    '220V・60Hz、丸型2ピン（C/F）。110V 機器でなければ変圧器なしでそのまま使えます。電源タップ1つで十分。',
    '220 V / 60 Hz, dos clavijas redondas (tipo C/F). Todo lo que no sea 110 V se enchufa directo; con una regleta basta.',
    '220 V / 60 Hz, phích tròn 2 chấu (C/F). Thiết bị không phải 110 V cắm trực tiếp, không cần biến áp; một ổ chia là đủ.',
    '220 V / 60 Hz, fiche ronde à deux broches (C/F). Tout appareil non 110 V se branche directement ; une multiprise suffit.',
    '220 V / 60 Hz, dois pinos redondos (tipo C/F). Aparelhos que não sejam 110 V ligam direto; uma régua basta.',
    '220 В / 60 Гц, круглая вилка (тип C/F). Всё, кроме 110 В, включается напрямую — хватит одного удлинителя.',
    '220 V / 60 Hz, colokan bulat dua pin (C/F). Perangkat non-110 V bisa langsung dipakai; satu terminal cukup.'
  ],
  util3Title: ['택스리펀', 'Tax refund', '退税', '免税還付', 'Devolución de IVA', 'Hoàn thuế', 'Détaxe', 'Restituição de imposto', 'Tax free', 'Pengembalian pajak'],
  util3Body: [
    '영수증 1건 15,000원 이상 + 여권 필수. 즉시환급은 1회 100만원 미만·총 500만원 이하, 실제 환급액은 구매액의 5~8%. 구매 3개월 내, 출국 3개월 전 조건입니다.',
    '₩15,000+ per receipt and your passport. Instant refund up to ₩1,000,000 per purchase and ₩5,000,000 in total; you get back about 5–8%. Conditions: bought within 3 months, departure within 3 months.',
    '单张发票满 15,000 韩元并出示护照。即时退税单次 100 万韩元以下、累计 500 万韩元以下，实际退税额约为消费额的 5~8%。 条件：购买后 3 个月内、出境前 3 个月内。',
    '1レシート15,000ウォン以上＋パスポート必須。即時還付は1回100万ウォン未満・合計500万ウォン以下、実際の還付は購入額の5〜8%程度。 購入から3か月以内・出国3か月前までの条件です。',
    'Desde ₩15.000 por recibo y con pasaporte. La devolución inmediata admite hasta ₩1.000.000 por compra y ₩5.000.000 en total; recuperas un 5–8 %. Condiciones: compra en los últimos 3 meses y salida en los próximos 3.',
    'Từ 15.000 KRW/hóa đơn và cần hộ chiếu. Hoàn thuế ngay tối đa 1.000.000 KRW/lần và 5.000.000 KRW tổng; thực nhận khoảng 5–8%. Điều kiện: mua trong 3 tháng, xuất cảnh trong 3 tháng.',
    'À partir de 15 000 ₩ par ticket, passeport obligatoire. Détaxe immédiate jusqu’à 1 000 000 ₩ par achat et 5 000 000 ₩ au total ; vous récupérez 5–8 %. Conditions : achat de moins de 3 mois, départ dans les 3 mois.',
    'A partir de ₩15.000 por recibo e com passaporte. A restituição imediata vai até ₩1.000.000 por compra e ₩5.000.000 no total; você recebe 5–8%. Condições: compra em até 3 meses e saída em até 3 meses.',
    'От 15 000 вон в чеке и паспорт. Мгновенный возврат — до 1 000 000 вон за покупку и 5 000 000 вон всего; реально возвращают 5–8%. Условия: покупка не старше 3 месяцев, вылет в течение 3 месяцев.',
    'Minimal ₩15.000 per struk dan wajib paspor. Pengembalian langsung maksimal ₩1.000.000 per pembelian dan ₩5.000.000 total; yang kembali sekitar 5–8%. Syarat: beli dalam 3 bulan, berangkat dalam 3 bulan.'
  ],
  util4Title: ['휴관일', 'Closing days', '闭馆日', '休館日', 'Días de cierre', 'Ngày đóng cửa', 'Jours de fermeture', 'Dias de fechamento', 'Выходные дни', 'Hari tutup'],
  util4Body: [
    '경복궁·종묘 화요일, 창덕궁·덕수궁·창경궁 월요일 휴관. 국립중앙박물관은 1월 1일·설·추석만 휴관(수·토 21시까지).',
    'Gyeongbokgung and Jongmyo close Tuesdays; Changdeokgung, Deoksugung and Changgyeonggung close Mondays. The National Museum closes only Jan 1, Seollal and Chuseok (open to 21:00 on Wed/Sat).',
    '景福宫、宗庙周二闭馆；昌德宫、德寿宫、昌庆宫周一闭馆。国立中央博物馆仅 1 月 1 日、春节、中秋闭馆（周三·周六开放至 21 时）。',
    '景福宮・宗廟は火曜、昌徳宮・徳寿宮・昌慶宮は月曜休館。国立中央博物館は1月1日・旧正月・秋夕のみ休館（水・土は21時まで）。',
    'Gyeongbokgung y Jongmyo cierran los martes; Changdeokgung, Deoksugung y Changgyeonggung, los lunes. El Museo Nacional solo cierra el 1 de enero, Seollal y Chuseok (mié/sáb hasta las 21:00).',
    'Gyeongbokgung và Jongmyo đóng cửa thứ Ba; Changdeokgung, Deoksugung, Changgyeonggung đóng thứ Hai. Bảo tàng Quốc gia chỉ đóng 1/1, Tết Âm lịch và Trung thu (thứ Tư/thứ Bảy mở đến 21:00).',
    'Gyeongbokgung et Jongmyo ferment le mardi ; Changdeokgung, Deoksugung et Changgyeonggung le lundi. Le Musée national ne ferme que le 1er janvier, Seollal et Chuseok (mer/sam jusqu’à 21 h).',
    'Gyeongbokgung e Jongmyo fecham às terças; Changdeokgung, Deoksugung e Changgyeonggung às segundas. O Museu Nacional só fecha em 1º de janeiro, Seollal e Chuseok (qua/sáb até 21h).',
    'Кёнбоккун и Чонмё закрыты по вторникам; Чхандоккун, Токсугун и Чхангёнгун — по понедельникам. Национальный музей закрыт только 1 января, в Соллаль и Чхусок (ср/сб до 21:00).',
    'Gyeongbokgung dan Jongmyo tutup Selasa; Changdeokgung, Deoksugung, Changgyeonggung tutup Senin. Museum Nasional hanya tutup 1 Januari, Seollal, dan Chuseok (Rabu/Sabtu sampai 21.00).'
  ],
  sec4Title: [
    '전국 안전 안내', 'Nationwide safety shield', '全国安全盾', '全国セーフティシールド',
    'Escudo de seguridad nacional', 'Khiên an toàn toàn quốc', 'Bouclier sécurité national',
    'Escudo de segurança nacional', 'Щит безопасности по всей стране', 'Perisai keselamatan nasional'
  ],
  sec4Desc: [
    '여행 중 혼자 남지 않도록 — 24시간 긴급(112·119)과 관광 통역 1330(07:00~24:00), 공식 안전망을 한 화면에 모았습니다.',
    'So no one is left alone on the road: 24-hour emergency lines (112/119), the 1330 travel hotline (07:00–24:00) and official safety networks on one screen.',
    '旅途中不让你独自应对——24 小时紧急电话(112·119)、旅游翻译 1330(07:00~24:00) 与官方安全网络集中在一屏。',
    '旅先で一人にならないように — 24時間の緊急(112・119)、観光通訳1330(07:00〜24:00)、公式安全網を1画面に。',
    'Para que nadie quede solo: emergencias 24 h (112/119), la línea 1330 (07:00–24:00) y redes oficiales en una pantalla.',
    'Để bạn không phải xử lý một mình: khẩn cấp 24h (112/119), tổng đài 1330 (07:00–24:00) và mạng an toàn chính thức trên một màn hình.',
    'Pour ne jamais rester seul : urgences 24 h (112/119), ligne 1330 (07:00–24:00) et réseaux officiels sur un écran.',
    'Para ninguém ficar sozinho: emergências 24 h (112/119), linha 1330 (07:00–24:00) e redes oficiais em uma tela.',
    'Чтобы вы не остались одни: экстренные линии 24 ч (112/119), линия 1330 (07:00–24:00) и официальные службы на одном экране.',
    'Agar tidak sendirian: darurat 24 jam (112/119), hotline 1330 (07:00–24:00), dan jaringan resmi dalam satu layar.'
  ],
  hotlinePolice: ['경찰 신고', 'Police', '报警', '警察', 'Policía', 'Cảnh sát', 'Police', 'Polícia', 'Полиция', 'Polisi'],
  hotlineAmbulance: ['응급·구조', 'Ambulance', '急救', '救急', 'Ambulancia', 'Cấp cứu', 'Urgences', 'Ambulância', 'Скорая', 'Ambulans'],
  hotlineTour: ['관광 통역·관광경찰', 'Travel hotline', '旅游翻译', '観光通訳', 'Turismo', 'Du lịch', 'Tourisme', 'Turismo', 'Туризм', 'Wisata'],
  hotlineSeoul: ['서울 다산콜', 'Seoul 120', '首尔 120', 'ソウル120', 'Seúl 120', 'Seoul 120', 'Séoul 120', 'Seul 120', 'Сеул 120', 'Seoul 120'],
  hotlinePoliceSub: ['24시간', '24h', '24 小时', '24時間', '24 h', '24h', '24 h', '24 h', '24 ч', '24 jam'],
  hotlineAmbulanceSub: ['24시간', '24h', '24 小时', '24時間', '24 h', '24h', '24 h', '24 h', '24 ч', '24 jam'],
  hotlineTourSub: ['07:00~24:00 · 8개 언어', '07:00–24:00 · 8 languages', '07:00~24:00 · 8 种语言', '07:00〜24:00・8言語', '07:00–24:00 · 8 idiomas', '07:00–24:00 · 8 ngôn ngữ', '07:00–24:00 · 8 langues', '07:00–24:00 · 8 idiomas', '07:00–24:00 · 8 языков', '07:00–24:00 · 8 bahasa'],
  hotlineSeoulSub: ['야간·공휴일', 'nights & holidays', '夜间·公休日', '夜間・祝日', 'noches y festivos', 'đêm & ngày lễ', 'nuits et jours fériés', 'noites e feriados', 'ночью и в праздники', 'malam & libur'],
  safetyNote: [
    '응급은 112·119, 언어가 막히면 1330(07:00~24:00·8개 언어). 서울에서는 120으로 심야 안심귀가 동행(평일 22시~01시)을 요청할 수 있습니다. DMZ·판문점은 여권과 사전 예약이 필수입니다.',
    'Emergency: 112 / 119. Language help: 1330 (07:00–24:00, 8 languages). In Seoul, call 120 for a late-night safe-return escort (weekdays 22:00–01:00). The DMZ and Panmunjom require your passport and advance booking.',
    '紧急拨打 112·119，语言不通拨 1330（07:00~24:00·8 种语言）。首尔可拨 120 申请深夜安心回家陪伴（平日 22 时~01 时）。DMZ·板门店必须携带护照并提前预约。',
    '緊急は112・119、言葉に困ったら1330（07:00〜24:00・8言語）。ソウルでは120で深夜の安心帰宅同行（平日22時〜01時）を依頼できます。DMZ・板門店はパスポートと事前予約が必須です。',
    'Emergencias: 112 / 119. Ayuda idiomática: 1330 (07:00–24:00, 8 idiomas). En Seúl, llama al 120 para un acompañamiento nocturno de regreso (laborables 22:00–01:00). La DMZ y Panmunjom exigen pasaporte y reserva previa.',
    'Khẩn cấp: 112 / 119. Trợ giúp ngôn ngữ: 1330 (07:00–24:00, 8 ngôn ngữ). Tại Seoul, gọi 120 để được hộ tống về đêm (ngày thường 22:00–01:00). DMZ và Bàn Môn Điếm bắt buộc hộ chiếu và đặt trước.',
    'Urgences : 112 / 119. Aide linguistique : 1330 (07:00–24:00, 8 langues). À Séoul, appelez le 120 pour un accompagnement nocturne (en semaine 22 h–1 h). DMZ et Panmunjom exigent passeport et réservation.',
    'Emergências: 112 / 119. Ajuda em idiomas: 1330 (07:00–24:00, 8 idiomas). Em Seul, ligue 120 para acompanhamento noturno de volta (dias úteis 22h–1h). DMZ e Panmunjom exigem passaporte e reserva antecipada.',
    'Экстренно: 112 / 119. Языковая помощь: 1330 (07:00–24:00, 8 языков). В Сеуле звоните 120 для ночного сопровождения (будни 22:00–01:00). Для DMZ и Пханмунджома нужны паспорт и бронь заранее.',
    'Darurat: 112 / 119. Bantuan bahasa: 1330 (07:00–24:00, 8 bahasa). Di Seoul, hubungi 120 untuk pengantaran pulang malam (hari kerja 22.00–01.00). DMZ dan Panmunjom wajib paspor dan reservasi.'
  ],
  alertSoon: [
    ' 서비스 준비 중입니다.', ' service is coming soon.', ' 服务正在准备中。', ' サービスは準備中です。',
    ' en preparación.', ' đang được chuẩn bị.', ' bientôt disponible.', ' em preparação.', ' скоро появится.', ' segera hadir.'
  ],
  footerTag: [
    '케데헌 생태계 실물 경제 레이어', 'real-world economy layer of the Kedheon ecosystem',
    'Kedheon 生态的现实经济层', 'Kedheon エコシステムの実経済レイヤー',
    'capa de economía real del ecosistema Kedheon', 'tầng kinh tế thực của hệ sinh thái Kedheon',
    'couche d’économie réelle de l’écosystème Kedheon', 'camada de economia real do ecossistema Kedheon',
    'слой реальной экономики экосистемы Kedheon', 'lapisan ekonomi nyata ekosistem Kedheon'
  ],
  imgAlt: [
    '한강 수호신 까치호랑이 — 갓과 붉은 한복을 입은 범, 소나무 가지의 까치와 달밤 한강 물결, 하단 hangang.pi 명패',
    'Hangang tiger guardian — a classic Korean minhwa painting of a tiger in a gat and red hanbok with a magpie on a pine branch over the Han River, with a hangang.pi nameplate',
    '汉江守护神鹊虎图 — 戴笠着红袍的老虎、松枝喜鹊与月夜汉江，底部 hangang.pi 铭牌',
    '漢江の守り神・鵲虎図 — 笠と赤い韓服の虎、松の枝の鵲、月夜の漢江、下部に hangang.pi の銘板',
    'Tigre guardián del Hangang: minhwa clásica con tigre de gat y hanbok rojo, urraca en el pino y el río de noche, con placa hangang.pi',
    'Hổ thần Hangang — tranh minhwa cổ điển: hổ đội gat, áo hanbok đỏ, chim khách trên cành thông, sông Hangang đêm, có bảng tên hangang.pi',
    'Tigre gardien du Hangang — minhwa classique : tigre au gat et hanbok rouge, pie sur une branche de pin, fleuve de nuit, plaque hangang.pi',
    'Tigre guardião do Hangang — minhwa clássica: tigre de gat e hanbok vermelho, pega no pinheiro, rio à noite, com placa hangang.pi',
    'Тигр-хранитель Хангана — классическая минхва: тигр в кат и красном ханбоке, сорока на сосне, ночная река, табличка hangang.pi',
    'Macan penjaga Hangang — minhwa klasik: macan bergat dan hanbok merah, burung murai di dahan pinus, sungai malam, dengan papan nama hangang.pi'
  ],
  imgCaption: [
    '까치호랑이 · Hangang Guardian',
    'Magpie & Tiger · Hangang Guardian',
    '鹊虎图 · Hangang Guardian',
    '鵲虎図 · Hangang Guardian',
    'Urraca y tigre · Hangang Guardian',
    'Khách và hổ · Hangang Guardian',
    'Pie et tigre · Hangang Guardian',
    'Pega e tigre · Hangang Guardian',
    'Сорока и тигр · Hangang Guardian',
    'Murai dan macan · Hangang Guardian'
  ],
  /* ── 클릭형 4탭 허브 (2026-12-06) ───────────────────────── */
  hubHint: [
    '탭 하나를 고르면 그 내용만 열립니다.',
    'Pick one tab — only that part opens.',
    '选一个选项卡，只展开该内容。',
    'タブをひとつ選ぶと、その中身だけ開きます。',
    'Elige una pestaña: solo se abre esa parte.',
    'Chọn một tab — chỉ phần đó mở ra.',
    'Choisissez un onglet : seule cette partie s’ouvre.',
    'Escolha uma aba: só essa parte abre.',
    'Выберите вкладку — откроется только она.',
    'Pilih satu tab — hanya bagian itu terbuka.'
  ],
  hubGuide: ['여행 가이드', 'Travel guide', '旅行指南', '旅行ガイド', 'Guía de viaje', 'Cẩm nang du lịch', 'Guide de voyage', 'Guia de viagem', 'Гид по стране', 'Panduan wisata'],
  hubHangul: ['한글 도우미', 'Hangul helper', '韩语助手', 'ハングル補助', 'Ayuda con hangul', 'Trợ giúp Hangul', 'Aide hangul', 'Ajuda com hangul', 'Помощь с хангылем', 'Bantuan Hangul'],
  hubFan: ['팬심방', 'Fan rooms', '粉丝房', 'ファンルーム', 'Salas de fans', 'Phòng fan', 'Salles de fans', 'Salas de fãs', 'Фан-комнаты', 'Ruang fan'],
  hubCourse: ['3일 코스', '3-day course', '3 日路线', '3日コース', 'Ruta de 3 días', 'Lịch 3 ngày', 'Parcours 3 jours', 'Roteiro de 3 dias', 'Маршрут на 3 дня', 'Rute 3 hari'],
  modeWhere: ['지금 어디에 계신가요?', 'Where are you now?', '您现在在哪里？', '今どこですか？', '¿Dónde está ahora?', 'Bạn đang ở đâu?', 'Où êtes-vous ?', 'Onde está agora?', 'Где вы сейчас?', 'Anda di mana?'],
  modeOrder: ['여정 순서대로', 'In trip order', '按行程顺序', '旅の順番に', 'En orden del viaje', 'Theo thứ tự hành trình', 'Dans l’ordre du voyage', 'Na ordem da viagem', 'По порядку поездки', 'Sesuai urutan perjalanan'],
  chooseSection: [
    '위에서 구간을 하나 고르면 그 안내만 여기에 열립니다.',
    'Pick one stop above — only that guide opens here.',
    '在上面选一个环节，只在此处展开该指引。',
    '上で区間をひとつ選ぶと、その案内だけがここに開きます。',
    'Elige un tramo arriba y aquí solo se abre esa guía.',
    'Chọn một chặng ở trên — chỉ phần hướng dẫn đó mở ra đây.',
    'Choisissez une étape ci-dessus : seule cette partie s’ouvre ici.',
    'Escolha uma etapa acima: só esse guia abre aqui.',
    'Выберите этап выше — здесь откроется только он.',
    'Pilih satu tahap di atas — hanya panduannya yang terbuka di sini.'
  ],
  statFeeLabel: ['앱 이용 무료', 'free to use', '免费使用', '利用無料', 'uso gratis', 'miễn phí', 'gratuit', 'grátis', 'бесплатно', 'gratis'],
  /* ── 01~06 전체 지도 (2026-12-07) ─────────────────────────
   * 4탭 허브를 없애고 첫 화면에 01부터 06까지 지도처럼 늘어놓는다.
   * 제목·설명·태그·짧은 칩 이름을 10개 언어로 모두 채운다. */
  mapHint: [
    '01부터 06까지 — 위에서 아래로, 필요한 번호를 눌러 그 자리에서 쓰세요.',
    '01 to 06 — top to bottom, tap a number and use it right there.',
    '01 到 06——从上到下，按号码点开即用。',
    '01から06へ — 上から順に、必要な番号を押せばその場で使えます。',
    'Del 01 al 06: de arriba abajo, toca un número y úsalo al instante.',
    'Từ 01 đến 06 — từ trên xuống, chạm số là dùng được ngay tại đó.',
    'De 01 à 06 : de haut en bas, touchez un numéro et servez-vous.',
    'De 01 a 06: de cima para baixo, toque no número e use na hora.',
    '01–06: сверху вниз, нажмите номер и пользуйтесь на месте.',
    '01 sampai 06 — dari atas ke bawah, ketuk nomor dan langsung pakai.'
  ],
  mapOpen: ['열기', 'Open', '展开', '開く', 'Abrir', 'Mở', 'Ouvrir', 'Abrir', 'Открыть', 'Buka'],
  mapClose: ['접기', 'Close', '收起', '閉じる', 'Cerrar', 'Đóng', 'Fermer', 'Fechar', 'Свернуть', 'Tutup'],
  mapShort01: ['입국·유심', 'Arrival', '入境', '入国', 'Llegada', 'Nhập cảnh', 'Arrivée', 'Chegada', 'Прилёт', 'Kedatangan'],
  mapShort02: ['교통·이동', 'Transit', '交通', '交通', 'Transporte', 'Đi lại', 'Transports', 'Transporte', 'Транспорт', 'Transportasi'],
  mapShort03: ['서울 가이드', 'Seoul', '首尔', 'ソウル', 'Seúl', 'Seoul', 'Séoul', 'Seul', 'Сеул', 'Seoul'],
  mapShort04: ['한글·닉네임', 'Hangul', '韩语', 'ハングル', 'Hangul', 'Hangul', 'Hangul', 'Hangul', 'Хангыль', 'Hangul'],
  mapShort05: ['팬심방', 'Fan rooms', '粉丝房', 'ファン', 'Fans', 'Phòng fan', 'Fans', 'Fãs', 'Фаны', 'Fan'],
  mapShort06: ['3일 코스', '3-day', '3 日', '3日', '3 días', '3 ngày', '3 jours', '3 dias', '3 дня', '3 hari'],
  mapTitle01: [
    '입국 & 유심·환전', 'Arrival · SIM & money', '入境·手机卡与换钱', '入国・SIMと両替',
    'Llegada · SIM y dinero', 'Nhập cảnh · SIM & đổi tiền', 'Arrivée · SIM et change',
    'Chegada · chip e câmbio', 'Прилёт · SIM и обмен', 'Kedatangan · SIM & tukar uang'
  ],
  mapTitle02: [
    '교통 & 서울 이동', 'Transit & getting around', '交通与市内移动', '交通・ソウル移動',
    'Transporte y moverse', 'Giao thông & đi lại', 'Transports et déplacements',
    'Transporte e deslocamento', 'Транспорт и передвижение', 'Transportasi & mobilitas'
  ],
  mapTitle03: [
    '서울 가이드', 'Seoul guide', '首尔指南', 'ソウルガイド',
    'Guía de Seúl', 'Cẩm nang Seoul', 'Guide de Séoul',
    'Guia de Seul', 'Гид по Сеулу', 'Panduan Seoul'
  ],
  mapTitle04: [
    '한글 도우미 & 닉네임', 'Hangul helper & nicknames', '韩语助手与昵称', 'ハングル補助・ニックネーム',
    'Ayuda con hangul y apodos', 'Trợ giúp Hangul & biệt danh', 'Aide hangul et pseudos',
    'Ajuda com hangul e apelidos', 'Хангыль и ники', 'Bantuan Hangul & nama panggilan'
  ],
  mapTitle05: [
    'K-컬처 팬심방', 'K-culture fan rooms', 'K-文化粉丝房', 'K-カルチャー ファンルーム',
    'Salas de fans K-culture', 'Phòng fan K-culture', 'Salles de fans K-culture',
    'Salas de fãs K-culture', 'Фан-комнаты K-культуры', 'Ruang fan K-culture'
  ],
  mapTitle06: [
    '무료 3일 서울 코스', 'Free 3-day Seoul course', '免费首尔 3 日路线', '無料ソウル3日コース',
    'Ruta gratis de 3 días', 'Lịch Seoul 3 ngày miễn phí', 'Parcours Séoul 3 jours gratuit',
    'Roteiro grátis de 3 dias', 'Бесплатный маршрут на 3 дня', 'Rute Seoul 3 hari gratis'
  ],
  mapDesc01: [
    '공항에 내리면 여기부터. 유심·eSIM 개통, 환전 안내(수수료는 환전소·카드사 기준), 입국 체크리스트를 그 자리에서 끝내세요.',
    'Start here when you land: SIM or eSIM, money-exchange tips (fees follow the exchange or card issuer) and the arrival checklist, done on the spot.',
    '落地就从这里开始：开通 SIM·eSIM、换钱指南（手续费按兑换点·发卡机构标准）、入境清单，当场办完。',
    '空港に着いたらここから。SIM・eSIM 開通、両替の案内（手数料は両替所・カード会社の基準）、入国チェックリストをその場で。',
    'Al aterrizar, empieza aquí: SIM o eSIM, guía de cambio (las comisiones dependen de la casa de cambio o del emisor) y la lista de llegada, en el momento.',
    'Bắt đầu ngay khi xuống sân bay: kích hoạt SIM/eSIM, hướng dẫn đổi tiền (phí theo điểm đổi hoặc ngân hàng phát hành thẻ) và danh sách nhập cảnh.',
    'Dès l’atterrissage : SIM ou eSIM, conseils de change (frais selon le bureau ou l’émetteur de carte) et la checklist d’arrivée, sur place.',
    'Ao aterrissar, comece aqui: chip ou eSIM, dicas de câmbio (taxas conforme a casa de câmbio ou o emissor do cartão) e a lista de chegada, na hora.',
    'Сразу после прилёта: SIM или eSIM, советы по обмену (комиссию задаёт обменник или банк-эмитент) и список для въезда — на месте.',
    'Begitu mendarat, mulai di sini: SIM/eSIM, panduan tukar uang (biaya mengikuti tempat penukaran atau penerbit kartu), dan checklist kedatangan.'
  ],
  mapDesc02: [
    '공항철도·티머니·기후동행카드로 서울까지, 숙소까지 — 이동 동선을 순서대로 확인하고 바로 타세요.',
    'Airport rail, T-money and the Climate Card to Seoul and your stay — check the route, then go.',
    '用机场铁路、T-money、气候同行卡去首尔和住处——按顺序确认动线，直接上车。',
    '空港鉄道・T-money・気候同行カードでソウルへ、宿へ — 動線を順に確認してそのまま乗車。',
    'Del aeropuerto a Seúl y a tu alojamiento con tren, T-money y Climate Card: mira la ruta y sube.',
    'Từ sân bay về Seoul và chỗ ở bằng tàu, T-money, Climate Card — xem lộ trình rồi đi ngay.',
    'De l’aéroport à Séoul et à votre logement : train, T-money, Climate Card — vérifiez puis partez.',
    'Do aeroporto a Seul e à hospedagem com trem, T-money e Climate Card: veja a rota e vá.',
    'Из аэропорта в Сеул и до жилья: аэроэкспресс, T-money, Climate Card — проверьте маршрут и поезжайте.',
    'Dari bandara ke Seoul dan penginapan dengan kereta, T-money, Climate Card — cek rute lalu berangkat.'
  ],
  mapDesc03: [
    '아래 5개 탭에서 공연 예매, 로컬 맛집 지도, 긴급전화 1330, 성수·홍대·한강 7대 권역, 생활 팁을 골라 확인하세요.',
    'Five tabs below: show tickets, the local food map, the 1330 emergency line, the seven Seoul zones and daily tips.',
    '下方 5 个标签：演出购票、本地美食地图、紧急电话 1330、圣水·弘大·汉江 7 大区、生活贴士。',
    '下の5タブから、公演予約・ローカルグルメ地図・緊急1330・聖水・弘大・漢江の7エリア・生活情報を。',
    'Cinco pestañas: entradas, mapa de comida local, teléfono 1330, las 7 zonas de Seúl y consejos.',
    'Năm tab bên dưới: vé show, bản đồ ăn địa phương, tổng đài 1330, 7 vùng Seoul và mẹo sinh hoạt.',
    'Cinq onglets : billets, carte gourmande locale, ligne 1330, les 7 zones de Séoul et astuces.',
    'Cinco abas: ingressos, mapa de comida local, telefone 1330, as 7 zonas de Seul e dicas.',
    'Пять вкладок: билеты, карта местной еды, линия 1330, 7 районов Сеула и советы.',
    'Lima tab: tiket pertunjukan, peta kuliner lokal, hotline 1330, 7 wilayah Seoul, dan tips harian.'
  ],
  mapDesc04: [
    '레고처럼 한글을 조합하고, 상황별 한국어 문구 6개를 음성으로 듣고, 한자·숫자 아이디를 한글 닉네임으로 바꿔 보세요.',
    'Build Hangul like Lego, hear six situation phrases out loud, and turn a hanja or number ID into a Korean nickname.',
    '像拼乐高一样拼韩文，听 6 个场景韩语短句，把汉字·数字 ID 换成韩语昵称。',
    'レゴのようにハングルを組み、場面別フレーズ6つを音声で聞き、漢字・数字のIDを韓国語ニックネームに。',
    'Arma hangul como Lego, escucha seis frases por situación y convierte un ID en hanja o números en apodo coreano.',
    'Ghép Hangul như Lego, nghe 6 câu theo tình huống, đổi ID chữ Hán hoặc số thành biệt danh tiếng Hàn.',
    'Assemblez le hangul comme des Lego, écoutez six phrases et transformez un ID en hanja ou chiffres en pseudo coréen.',
    'Monte o hangul como Lego, ouça seis frases por situação e transforme um ID em hanja ou números em apelido coreano.',
    'Собирайте хангыль как конструктор, слушайте 6 фраз и превращайте ID из иероглифов или цифр в корейский ник.',
    'Susun Hangul seperti Lego, dengarkan 6 frasa situasi, dan ubah ID hanja atau angka jadi nama panggilan Korea.'
  ],
  mapDesc05: [
    'K-팝·뷰티·영화·드라마·푸드·여행 방에서 글·사진·유튜브를 올리고 팬을 모아 보세요. 상단 부스트는 0.5 Pi입니다.',
    'Post text, photos and YouTube in the K-pop, beauty, film, drama, food and travel rooms, and gather fans. Top boost: 0.5 Pi.',
    '在 K-팝·美妆·电影·电视剧·美食·旅行房间发文字、照片、YouTube，聚集粉丝。置顶推广 0.5 Pi。',
    'K-POP・ビューティー・映画・ドラマ・フード・旅行の部屋に文章・写真・YouTubeを投稿してファンを集めましょう。上部ブーストは0.5 Pi。',
    'Publica textos, fotos y YouTube en las salas de K-pop, belleza, cine, drama, comida y viaje, y reúne fans. Impulso: 0.5 Pi.',
    'Đăng bài, ảnh, YouTube trong phòng K-pop, làm đẹp, phim, drama, ẩm thực, du lịch và gom fan. Đẩy bài: 0.5 Pi.',
    'Publiez textes, photos et YouTube dans les salles K-pop, beauté, cinéma, drama, food et voyage, et réunissez des fans. Boost : 0,5 Pi.',
    'Publique textos, fotos e YouTube nas salas de K-pop, beleza, cinema, drama, comida e viagem, e reúna fãs. Impulso: 0,5 Pi.',
    'Пишите, публикуйте фото и YouTube в комнатах K-pop, красоты, кино, дорам, еды и путешествий и собирайте фанатов. Буст: 0,5 Pi.',
    'Unggah teks, foto, dan YouTube di ruang K-pop, kecantikan, film, drama, kuliner, dan travel, lalu kumpulkan fan. Boost atas: 0,5 Pi.'
  ],
  mapDesc06: [
    '첫 서울 방문자를 위한 1~3일차 추천 동선 — 시간대별 핵심 스팟을 그대로 따라가면 됩니다. 무료입니다.',
    'A day 1–3 route for first-time visitors: follow the key spots hour by hour. Free.',
    '为首次到访者准备的 1~3 日推荐路线——按时间跟着核心景点走即可，免费。',
    '初めてのソウル向け1〜3日目のモデル動線 — 時間帯ごとの要点をたどるだけ。無料です。',
    'Ruta de los días 1 a 3 para quien visita Seúl por primera vez: sigue los puntos clave por horas. Gratis.',
    'Lộ trình ngày 1–3 cho người lần đầu đến Seoul — đi theo điểm chính từng khung giờ. Miễn phí.',
    'Un parcours jours 1 à 3 pour une première visite : suivez les étapes heure par heure. Gratuit.',
    'Roteiro dos dias 1 a 3 para quem vem a Seul pela primeira vez: siga os pontos por horário. Grátis.',
    'Маршрут на 1–3-й день для первого визита: идите по ключевым точкам по часам. Бесплатно.',
    'Rute hari 1–3 untuk pertama kali ke Seoul — ikuti titik utama per jam. Gratis.'
  ],
  mapTags01: [
    '유심·eSIM · 환전 안내 · 입국 체크', 'SIM·eSIM · exchange tips · arrival check', 'SIM·eSIM · 换钱指南 · 入境清单', 'SIM・eSIM · 両替案内 · 入国チェック',
    'SIM·eSIM · cambio guiado · llegada', 'SIM·eSIM · đổi tiền · nhập cảnh', 'SIM·eSIM · conseils change · arrivée',
    'chip·eSIM · câmbio · chegada', 'SIM·eSIM · обмен · прилёт', 'SIM·eSIM · tukar uang · kedatangan'
  ],
  mapTags02: [
    '공항철도 · 티머니 · 기후동행카드', 'airport rail · T-money · Climate Card', '机场铁路 · T-money · 气候同行卡', '空港鉄道 · T-money · 気候同行カード',
    'tren aeropuerto · T-money · Climate Card', 'tàu sân bay · T-money · Climate Card', 'train aéroport · T-money · Climate Card',
    'trem aeroporto · T-money · Climate Card', 'аэроэкспресс · T-money · Climate Card', 'kereta bandara · T-money · Climate Card'
  ],
  mapTags03: [
    '티켓 · 맛집 · 1330 · 7대 존 · 생활팁', 'tickets · food · 1330 · 7 zones · tips', '购票 · 美食 · 1330 · 7 大区 · 贴士', 'チケット · グルメ · 1330 · 7エリア · 生活情報',
    'entradas · comida · 1330 · 7 zonas · consejos', 'vé · ăn uống · 1330 · 7 vùng · mẹo', 'billets · restos · 1330 · 7 zones · astuces',
    'ingressos · comida · 1330 · 7 zonas · dicas', 'билеты · еда · 1330 · 7 зон · советы', 'tiket · kuliner · 1330 · 7 zona · tips'
  ],
  mapTags04: [
    '한글 조합 · 음성 듣기 · 닉네임', 'Hangul builder · audio · nickname', '韩文组合 · 语音 · 昵称', 'ハングル組み · 音声 · ニックネーム',
    'hangul · audio · apodo', 'ghép Hangul · nghe · biệt danh', 'hangul · audio · pseudo',
    'hangul · áudio · apelido', 'хангыль · аудио · ник', 'Hangul · audio · nama panggilan'
  ],
  mapTags05: [
    'K-팝 · 뷰티 · 영화 · 드라마 · 푸드 · 여행', 'K-pop · beauty · film · drama · food · travel', 'K-팝 · 美妆 · 电影 · 剧集 · 美食 · 旅行', 'K-POP · コスメ · 映画 · ドラマ · フード · 旅行',
    'K-pop · belleza · cine · drama · comida · viaje', 'K-pop · làm đẹp · phim · drama · ẩm thực · du lịch', 'K-pop · beauté · cinéma · drama · food · voyage',
    'K-pop · beleza · cinema · drama · comida · viagem', 'K-pop · красота · кино · дорамы · еда · путешествия', 'K-pop · kecantikan · film · drama · kuliner · travel'
  ],
  mapTags06: [
    '1~3일차 · 시간대별 동선 · 무료', 'day 1–3 · hour by hour · free', '第 1~3 天 · 按时段 · 免费', '1〜3日目 · 時間帯別 · 無料',
    'días 1–3 · por horas · gratis', 'ngày 1–3 · theo giờ · miễn phí', 'jours 1–3 · heure par heure · gratuit',
    'dias 1–3 · por horário · grátis', 'дни 1–3 · по часам · бесплатно', 'hari 1–3 · per jam · gratis'
  ],
  seoulTabTickets: ['티켓', 'Tickets', '购票', 'チケット', 'Entradas', 'Vé', 'Billets', 'Ingressos', 'Билеты', 'Tiket'],
  seoulTabFood: ['맛집', 'Food', '美食', 'グルメ', 'Comida', 'Ăn uống', 'Restos', 'Comida', 'Еда', 'Kuliner'],
  seoulTabSafety: ['안전', 'Safety', '安全', '安全', 'Seguridad', 'An toàn', 'Sécurité', 'Segurança', 'Безопасность', 'Keamanan'],
  seoulTabZones: ['7대 존', '7 zones', '7 大区', '7エリア', '7 zonas', '7 vùng', '7 zones', '7 zonas', '7 зон', '7 zona'],
  seoulTabTips: ['생활팁', 'Tips', '贴士', '生活情報', 'Consejos', 'Mẹo', 'Astuces', 'Dicas', 'Советы', 'Tips'],

  /* ── 만 18세 미만 · Pi 지갑·결제 제한 안내 (상단 고정 문구) ────────── */
  minorTitle: [
    '만 18세 미만 · Pi 지갑·결제 제한',
    'Under 18 · Pi wallet & payments',
    '未满 18 岁 · Pi 钱包与支付限制',
    '18歳未満 · Piウォレット・決済の制限',
    'Menores de 18 · cartera y pagos Pi',
    'Dưới 18 tuổi · ví & thanh toán Pi',
    'Moins de 18 ans · portefeuille et paiements Pi',
    'Menores de 18 · carteira e pagamentos Pi',
    'До 18 лет · кошелёк и платежи Pi',
    'Di bawah 18 · dompet & pembayaran Pi'
  ],
  minorNotice: [
    '만 18세 미만 미성년자는 파이 네트워크 시작은 가능하지만, 메인넷 지갑 생성 및 Pi 결제는 성인(KYC 완료) 전까지 제한됩니다. 무료 여행 가이드·한글 도우미·BEOM 활동은 누구나 이용할 수 있습니다.',
    'Users under 18 can start Pi Network, but Mainnet wallet creation and Pi payments are restricted until adulthood (KYC). Free travel guides, Hangul helper, and BEOM activities are open to everyone.',
    '未满18岁的用户可以开始使用 Pi Network，但在成年（完成 KYC）之前，主网钱包创建和 Pi 支付受到限制。免费旅行指南、韩语助手和 BEOM 活动对所有人开放。',
    '18歳未満のユーザーはPi Networkを始められますが、成人（KYC完了）までメインネットウォレットの作成とPi決済は制限されます。無料の旅行ガイド・ハングルヘルパー・BEOMアクティビティはどなたでも利用できます。',
    'Los menores de 18 años pueden empezar en Pi Network, pero la creación de la billetera Mainnet y los pagos con Pi están restringidos hasta la mayoría de edad (KYC). Las guías de viaje gratuitas, el asistente de hangul y las actividades BEOM están abiertos a todos.',
    'Người dưới 18 tuổi có thể bắt đầu với Pi Network, nhưng việc tạo ví Mainnet và thanh toán bằng Pi bị hạn chế cho đến khi đủ tuổi trưởng thành (KYC). Cẩm nang du lịch miễn phí, trợ lý Hangul và hoạt động BEOM mở cho tất cả mọi người.',
    'Les personnes de moins de 18 ans peuvent démarrer sur Pi Network, mais la création d’un portefeuille Mainnet et les paiements en Pi sont limités jusqu’à la majorité (KYC). Les guides de voyage gratuits, l’assistant hangul et les activités BEOM sont ouverts à tous.',
    'Menores de 18 anos podem começar na Pi Network, mas a criação da carteira Mainnet e os pagamentos em Pi ficam restritos até a maioridade (KYC). Guias de viagem gratuitos, o assistente de hangul e as atividades BEOM estão abertos a todos.',
    'Пользователи младше 18 лет могут начать в Pi Network, но создание кошелька Mainnet и платежи в Pi ограничены до совершеннолетия (KYC). Бесплатные путеводители, помощник по хангылю и активности BEOM доступны всем.',
    'Pengguna di bawah 18 tahun dapat memulai Pi Network, tetapi pembuatan dompet Mainnet dan pembayaran Pi dibatasi hingga dewasa (KYC). Panduan perjalanan gratis, asisten Hangul, dan aktivitas BEOM terbuka untuk semua.'
  ],

  /* ── 04 한글 도우미 · 큰 글씨 보기 / PNG 카드 저장 ───────────────── */
  bigShow: [
    '큰 글씨 보기', 'Show big', '大字显示', '大きく表示', 'Ver en grande',
    'Xem cỡ lớn', 'Afficher en grand', 'Ver grande', 'Показать крупно', 'Lihat besar'
  ],
  bigClose: [
    '닫기', 'Close', '关闭', '閉じる', 'Cerrar',
    'Đóng', 'Fermer', 'Fechar', 'Закрыть', 'Tutup'
  ],
  savePng: [
    '이미지로 저장', 'Save PNG', '保存为图片', '画像で保存', 'Guardar PNG',
    'Lưu PNG', 'Enregistrer PNG', 'Salvar PNG', 'Сохранить PNG', 'Simpan PNG'
  ],
  cardSaved: [
    '카드를 저장했습니다. 사진첩·다운로드 폴더를 확인해 주세요.',
    'Card saved — check your photos or downloads.',
    '卡片已保存，请查看相册或下载文件夹。',
    'カードを保存しました。写真・ダウンロードフォルダをご確認ください。',
    'Tarjeta guardada: revisa tus fotos o descargas.',
    'Đã lưu thẻ — kiểm tra thư viện ảnh hoặc mục tải về.',
    'Carte enregistrée : voir vos photos ou téléchargements.',
    'Cartão salvo — confira suas fotos ou downloads.',
    'Карточка сохранена — проверьте галерею или загрузки.',
    'Kartu disimpan — cek galeri atau folder unduhan.'
  ],
  cardFailed: [
    '카드를 만들지 못했습니다. 다시 시도해 주세요.',
    'Could not create the card. Please try again.',
    '无法生成卡片，请重试。',
    'カードを作成できませんでした。もう一度お試しください。',
    'No se pudo crear la tarjeta. Inténtalo de nuevo.',
    'Không tạo được thẻ. Vui lòng thử lại.',
    'Impossible de créer la carte. Réessayez.',
    'Não foi possível criar o cartão. Tente novamente.',
    'Не удалось создать карточку. Попробуйте снова.',
    'Gagal membuat kartu. Coba lagi.'
  ],
  cardMeaning: ['뜻', 'Meaning', '意思', '意味', 'Significado', 'Nghĩa', 'Sens', 'Significado', 'Значение', 'Arti'],
  cardSay: [
    '이렇게 읽어요', 'Say it like this', '这样读', '読み方', 'Pronunciación',
    'Cách đọc', 'Prononciation', 'Pronúncia', 'Произношение', 'Cara baca'
  ]
} satisfies Record<string, L10>;

export type UIKey = keyof typeof UI;

export function ui(key: UIKey, lang: Lang): string {
  return tr(UI[key], lang);
}
