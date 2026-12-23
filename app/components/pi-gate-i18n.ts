/* ------------------------------------------------------------------
 * Pi 실행 권한 게이트 — 10개국어 문구
 * KR · EN · CN · JP · ES · VN · FR · PT · RU · ID
 * Each string is a fixed 10-tuple, so a missing language fails the build
 * (same rule as app/hangang/lib/i18n.ts).
 * ------------------------------------------------------------------ */

export type GateLang = 'KR' | 'EN' | 'CN' | 'JP' | 'ES' | 'VN' | 'FR' | 'PT' | 'RU' | 'ID';

export type L10 = readonly [
  string, string, string, string, string,
  string, string, string, string, string
];

export const GATE_LANG_INDEX: Record<GateLang, number> = {
  KR: 0, EN: 1, CN: 2, JP: 3, ES: 4, VN: 5, FR: 6, PT: 7, RU: 8, ID: 9
};

/** Read one language out of a 10-tuple (falls back to English). */
export function gate(v: L10, lang: GateLang): string {
  return v[GATE_LANG_INDEX[lang]] ?? v[1];
}

export const GATE = {
  /** 읽기 전용 배지 */
  readOnly: [
    '읽기 전용',
    'Read-only',
    '只读',
    '閲覧のみ',
    'Solo lectura',
    'Chỉ đọc',
    'Lecture seule',
    'Somente leitura',
    'Только чтение',
    'Hanya baca'
  ] as L10,

  /** 안내 패널 제목 (2026-12-23 P0-B: 실제 권한 username·payments — ‘로그인’으로 통일) */
  title: [
    'Pi 로그인이 필요합니다',
    'Sign in with Pi required',
    '需要 Pi 登录',
    'Pi ログインが必要です',
    'Se requiere iniciar sesión con Pi',
    'Cần đăng nhập bằng Pi',
    'Connexion avec Pi requise',
    'Login com Pi necessário',
    'Требуется вход через Pi',
    'Perlu masuk dengan Pi'
  ] as L10,

  /** 눌린 액션 안내 — {a} 자리에 액션 이름이 들어간다 */
  action: [
    '‘{a}’은(는) Pi 로그인 후에 실행됩니다.',
    '“{a}” runs only after signing in with Pi.',
    '“{a}”需登录 Pi 后才能执行。',
    '「{a}」は Pi ログイン後に実行できます。',
    '«{a}» se ejecuta tras iniciar sesión con Pi.',
    '“{a}” chỉ chạy sau khi đăng nhập bằng Pi.',
    '« {a} » s’exécute après connexion avec Pi.',
    '“{a}” só é executado após login com Pi.',
    '«{a}» выполняется после входа через Pi.',
    '“{a}” hanya berjalan setelah masuk dengan Pi.'
  ] as L10,

  /** 무엇이 열려 있고 무엇이 잠기는지 */
  body: [
    '둘러보기·통계·안건·원장·관광 정보는 지금도 자유롭게 열람할 수 있습니다. 투표, 안건 제안, 청원, 제보 등록, 결제·예약만 Pi 로그인이 있어야 원장에 기록됩니다.',
    'Browsing, statistics, agendas, ledgers and travel guides stay open to everyone. Voting, proposals, petitions, reports and payments are recorded only when you are signed in with Pi.',
    '浏览、统计、提案与账本始终开放；投票、提案、请愿、举报与支付需 Pi 登录后才会记录。',
    '閲覧・統計・議案・台帳・観光情報は誰でも自由に。投票・提案・請願・報告・決済のみ Pi ログインが必要です。',
    'La navegación, las estadísticas, las agendas y las guías siguen abiertas. Votar, proponer, firmar, reportar y pagar exigen iniciar sesión con Pi.',
    'Duyệt, thống kê, đề mục và sổ cái luôn mở. Bỏ phiếu, đề xuất, kiến nghị, tố cáo và thanh toán cần đăng nhập bằng Pi.',
    'La navigation, les statistiques et les registres restent ouverts. Voter, proposer, signer, signaler et payer exigent une connexion avec Pi.',
    'A navegação, estatísticas e registros seguem abertos. Votar, propor, assinar, denunciar e pagar exigem login com Pi.',
    'Просмотр, статистика и реестры открыты всем. Голосование, предложения, петиции, жалобы и платежи требуют входа через Pi.',
    'Penelusuran, statistik, agenda, dan buku besar tetap terbuka. Voting, usulan, petisi, laporan, dan pembayaran butuh masuk dengan Pi.'
  ] as L10,

  /** Pi Browser 안에서 로그인이 아직 안 끝난 경우 */
  piBrowserHint: [
    'Pi Browser가 감지되었습니다. 한 번 로그인하면 모든 실행 권한이 열립니다.',
    'Pi Browser detected. Sign in once to unlock every action.',
    '已检测到 Pi Browser。登录一次即可解锁全部操作。',
    'Pi Browser を検出しました。一度ログインすれば全ての操作が可能です。',
    'Pi Browser detectado. Inicia sesión una vez para desbloquear todo.',
    'Đã nhận diện Pi Browser. Đăng nhập một lần để mở mọi thao tác.',
    'Pi Browser détecté. Connectez-vous une fois pour tout débloquer.',
    'Pi Browser detectado. Entre uma vez para liberar tudo.',
    'Pi Browser обнаружен. Войдите один раз, чтобы открыть все действия.',
    'Pi Browser terdeteksi. Masuk sekali untuk membuka semua aksi.'
  ] as L10,

  authBtn: [
    'Pi로 로그인',
    'Sign in with Pi',
    '用 Pi 登录',
    'Pi でログイン',
    'Iniciar sesión con Pi',
    'Đăng nhập bằng Pi',
    'Se connecter avec Pi',
    'Entrar com Pi',
    'Войти через Pi',
    'Masuk dengan Pi'
  ] as L10,

  connecting: [
    'Pi 로그인 중…',
    'Signing in…',
    '正在登录…',
    'ログイン中…',
    'Iniciando sesión…',
    'Đang đăng nhập…',
    'Connexion…',
    'Entrando…',
    'Вход…',
    'Sedang masuk…'
  ] as L10,

  step1: [
    '폰에서 Pi Browser 앱을 엽니다.',
    'Open the Pi Browser app on your phone.',
    '在手机上打开 Pi Browser。',
    'スマホで Pi Browser を開きます。',
    'Abre la app Pi Browser en tu teléfono.',
    'Mở ứng dụng Pi Browser trên điện thoại.',
    'Ouvrez l’app Pi Browser sur votre téléphone.',
    'Abra o app Pi Browser no celular.',
    'Откройте приложение Pi Browser на телефоне.',
    'Buka aplikasi Pi Browser di ponsel.'
  ] as L10,

  step2: [
    '아래 주소를 그대로 입력합니다.',
    'Enter the address below.',
    '输入下方地址。',
    '下のアドレスを入力します。',
    'Introduce la dirección de abajo.',
    'Nhập địa chỉ bên dưới.',
    'Saisissez l’adresse ci-dessous.',
    'Digite o endereço abaixo.',
    'Введите адрес ниже.',
    'Masukkan alamat di bawah.'
  ] as L10,

  step3: [
    'Pi로 로그인합니다.',
    'Sign in with Pi.',
    '用 Pi 登录。',
    'Pi でログインします。',
    'Inicia sesión con Pi.',
    'Đăng nhập bằng Pi.',
    'Connectez-vous avec Pi.',
    'Entre com Pi.',
    'Войдите через Pi.',
    'Masuk dengan Pi.'
  ] as L10,

  copy: [
    '복사', 'copy', '复制', 'コピー', 'copiar', 'sao chép', 'copier', 'copiar', 'копировать', 'salin'
  ] as L10,

  copied: [
    '복사됨', 'copied', '已复制', 'コピー済み', 'copiado', 'đã chép', 'copié', 'copiado', 'скопировано', 'tersalin'
  ] as L10,

  guide: [
    '케데헌 루키 가이드 열기 (kedheon.com)',
    'Open the Kedheon rookie guide (kedheon.com)',
    '打开 Kedheon 新手指南 (kedheon.com)',
    'Kedheon ルーキーガイドを開く (kedheon.com)',
    'Abrir la guía para novatos de Kedheon (kedheon.com)',
    'Mở hướng dẫn tân binh Kedheon (kedheon.com)',
    'Ouvrir le guide débutant Kedheon (kedheon.com)',
    'Abrir o guia iniciante da Kedheon (kedheon.com)',
    'Открыть гид новичка Kedheon (kedheon.com)',
    'Buka panduan pemula Kedheon (kedheon.com)'
  ] as L10,

  close: [
    '닫기', 'Close', '关闭', '閉じる', 'Cerrar', 'Đóng', 'Fermer', 'Fechar', 'Закрыть', 'Tutup'
  ] as L10,

  /** 페이지 상단 읽기 전용 띠 — 40px 안팎의 슬림 바에 맞춘 짧은 문구(2026-12-07) */
  banner: [
    '읽기 전용 — 둘러보기 자유, 실행은 Pi 로그인 후',
    'Read-only — browse freely, sign in with Pi to act',
    '只读 — 可自由浏览，执行需 Pi 登录',
    '閲覧のみ — 閲覧は自由、実行は Pi ログイン後',
    'Solo lectura — navega libre; actuar requiere iniciar sesión con Pi',
    'Chỉ đọc — tự do xem; cần đăng nhập Pi để thực hiện',
    'Lecture seule — naviguez librement ; agir après connexion Pi',
    'Somente leitura — navegue livre; agir exige login com Pi',
    'Только чтение — действия после входа через Pi',
    'Hanya baca — bebas melihat; aksi butuh masuk dengan Pi'
  ] as L10,

  bannerBtn: [
    '로그인 방법',
    'How to sign in',
    '登录方法',
    'ログイン方法',
    'Cómo iniciar sesión',
    'Cách đăng nhập',
    'Comment se connecter',
    'Como entrar',
    'Как войти',
    'Cara masuk'
  ] as L10,

  /** 안심 문구 — 3대 앱의 Pi.authenticate 스코프(username·payments)와 100% 일치 (2026-12-19)
   *  payments 권한을 요청하므로 옛 '지갑 권한 없음' 표현은 쓰지 않는다. */
  reassure: [
    '닉네임·결제 요청용 · 비밀번호·비밀구절(24단어) 미요구 · 결제는 직접 승인할 때만 진행',
    'Username & payment approval only — never asks for password or passphrase; payments run only when you approve',
    '仅用于用户名与支付授权 · 不索取密码或 24 词密码短语 · 仅在本人批准时才进行支付',
    'ユーザー名と支払い承認のみ · パスワード・24語のパスフレーズは要求しません · 支払いは本人が承認したときだけ実行',
    'Solo nombre de usuario y aprobación de pagos · nunca pide contraseña ni frase de 24 palabras · los pagos solo se ejecutan cuando tú los apruebas',
    'Chỉ dùng tên người dùng và phê duyệt thanh toán · không bao giờ hỏi mật khẩu hay cụm từ 24 từ · giao dịch chỉ chạy khi bạn tự duyệt',
    'Nom d’utilisateur et approbation des paiements uniquement · ne demande jamais de mot de passe ni de phrase de 24 mots · les paiements ne s’exécutent que lorsque vous les approuvez',
    'Apenas nome de usuário e aprovação de pagamentos · nunca pede senha nem frase de 24 palavras · os pagamentos só ocorrem quando você aprova',
    'Только имя пользователя и подтверждение платежей · пароль и фразу из 24 слов не запрашиваем · платёж проходит только после вашего подтверждения',
    'Hanya nama pengguna dan persetujuan pembayaran · tidak pernah meminta kata sandi atau frasa 24 kata · pembayaran hanya berjalan saat Anda menyetujuinya'
  ] as L10,

  /** 인증 완료 상태 문구 (배지·안내 공용) — 2026-12-23 P0-B: ‘Pi 로그인됨’ */
  verified: [
    'Pi 로그인됨',
    'Signed in with Pi',
    '已用 Pi 登录',
    'Pi でログイン済み',
    'Sesión iniciada con Pi',
    'Đã đăng nhập bằng Pi',
    'Connecté avec Pi',
    'Conectado com Pi',
    'Вход через Pi выполнен',
    'Sudah masuk dengan Pi'
  ] as L10,

  /** 안심 문구 아래 1줄 — 실제로 확인하는 것(닉네임·uid)과 받지 않는 것(KYC 결과) 고지.
   *  
   *  자세히 → https://kedheon.com/about?lang=<ko|en>#verify */
  scopeNote: [
    'Pi 로그인은 닉네임·uid만 확인합니다 · KYC 결과는 받지 않습니다 · 자세히 →',
    'Signing in with Pi checks only your username and uid · no KYC result is received · Details →',
    'Pi 登录仅确认用户名与 uid · 不接收 KYC 结果 · 详情 →',
    'Pi ログインはユーザー名と uid のみ確認 · KYC 結果は受け取りません · 詳細 →',
    'Iniciar sesión con Pi solo confirma tu nombre de usuario y uid · no recibe resultado de KYC · Detalles →',
    'Đăng nhập bằng Pi chỉ xác nhận tên người dùng và uid · không nhận kết quả KYC · Chi tiết →',
    'La connexion Pi confirme seulement le nom d’utilisateur et l’uid · aucun résultat KYC reçu · Détails →',
    'Entrar com Pi confere apenas nome de usuário e uid · nenhum resultado de KYC é recebido · Detalhes →',
    'Вход через Pi проверяет только имя пользователя и uid · результат KYC не передаётся · Подробнее →',
    'Masuk dengan Pi hanya memeriksa nama pengguna dan uid · hasil KYC tidak diterima · Detail →'
  ] as L10
};

/** {a} 자리에 액션 이름을 넣어 문장을 만든다. */
export function gateActionLine(lang: GateLang, action?: string | null): string {
  if (!action) return '';
  return gate(GATE.action, lang).replace('{a}', action);
}
