/* ------------------------------------------------------------------
 * Kedheon.pi Pass — 10개국어 문구
 * KR · EN · CN · JP · ES · VN · FR · PT · RU · ID
 * 각 문자열은 고정 10-tuple이라 언어가 빠지면 빌드가 실패한다
 * (pi-gate-i18n.ts · hangang/lib/i18n.ts 와 같은 규칙).
 * FactFilter만 KO/EN 두 칸을 쓴다.
 * ------------------------------------------------------------------ */

import type { GateLang } from './pi-gate-i18n';

export type PassLang = GateLang;
export type L10 = readonly [string, string, string, string, string, string, string, string, string, string];

export const PASS_LANG_INDEX: Record<PassLang, number> = {
  KR: 0, EN: 1, CN: 2, JP: 3, ES: 4, VN: 5, FR: 6, PT: 7, RU: 8, ID: 9
};

/** PassLang(대문자) → 공유 링크·앱 이동에 쓰는 `?lang=` 코드 */
export const PASS_LANG_CODE: Record<PassLang, string> = {
  KR: 'ko', EN: 'en', CN: 'zh', JP: 'ja', ES: 'es',
  VN: 'vi', FR: 'fr', PT: 'pt', RU: 'ru', ID: 'id'
};

export const PASS_TEXT = {
  /** 헤더 배지 — 미로그인·로그인 전 */
  badgeIdle: ['π PASS', 'π PASS', 'π PASS', 'π PASS', 'π PASS', 'π PASS', 'π PASS', 'π PASS', 'π PASS', 'π PASS'],
  /** 헤더 배지 — 없음 */
  badgeStart: [
    '패스 시작', 'Get Pass', '开通通行证', 'パス開始', 'Obtener pase', 'Mở Pass', 'Obtenir le Pass', 'Obter Pass', 'Получить Pass', 'Dapatkan Pass'
  ],
  /** 헤더 배지 — FactFilter 전용 미보유 상태(가격 노출) */
  badgePay: [
    '{p}π 패스', 'Pay {p}π', '{p}π 通行证', '{p}π パス', 'Pase {p}π', 'Pass {p}π', 'Pass {p}π', 'Passe {p}π', 'Pass {p}π', 'Pass {p}π'
  ],
  /** 시트 제목 */
  title: [
    'Kedheon.pi Pass · 30일',
    'Kedheon.pi Pass · 30 days',
    'Kedheon.pi Pass · 30 天',
    'Kedheon.pi Pass · 30日',
    'Kedheon.pi Pass · 30 días',
    'Kedheon.pi Pass · 30 ngày',
    'Kedheon.pi Pass · 30 jours',
    'Kedheon.pi Pass · 30 dias',
    'Kedheon.pi Pass · 30 дней',
    'Kedheon.pi Pass · 30 hari'
  ],
  /** 한 줄 범위 — 같은 Pi 계정으로 3앱이 하나의 패스를 쓴다(2026-12-23 P0 보강) */
  subtitle: [
    '한 번 결제로 Kedheon · FactFilter · Hangang (같은 Pi 계정)',
    'One payment covers Kedheon · FactFilter · Hangang (same Pi account)',
    '一次付费通行 Kedheon · FactFilter · Hangang（同一 Pi 账户）',
    '1回の支払いで Kedheon · FactFilter · Hangang（同じ Pi アカウント）',
    'Un solo pago para Kedheon · FactFilter · Hangang (misma cuenta Pi)',
    'Một lần thanh toán cho Kedheon · FactFilter · Hangang (cùng tài khoản Pi)',
    'Un seul paiement pour Kedheon · FactFilter · Hangang (même compte Pi)',
    'Um pagamento para Kedheon · FactFilter · Hangang (mesma conta Pi)',
    'Одна оплата — Kedheon · FactFilter · Hangang (один аккаунт Pi)',
    'Sekali bayar untuk Kedheon · FactFilter · Hangang (akun Pi yang sama)'
  ],
  statusActive: [
    '{date}까지 · D-{d}',
    'Active until {date} · D-{d}',
    '有效至 {date} · D-{d}',
    '{date} まで有効 · D-{d}',
    'Vigente hasta {date} · D-{d}',
    'Hiệu lực đến {date} · D-{d}',
    'Actif jusqu’au {date} · J-{d}',
    'Ativo até {date} · D-{d}',
    'Действует до {date} · D-{d}',
    'Aktif sampai {date} · D-{d}'
  ],
  statusExpired: [
    '{date}에 만료되었습니다',
    'Expired on {date}',
    '已于 {date} 到期',
    '{date} に期限切れ',
    'Caducó el {date}',
    'Đã hết hạn ngày {date}',
    'Expiré le {date}',
    'Expirou em {date}',
    'Истёк {date}',
    'Kedaluwarsa {date}'
  ],
  statusNone: [
    '아직 패스가 없습니다',
    'No pass yet',
    '还没有通行证',
    'まだパスがありません',
    'Aún no tienes pase',
    'Chưa có Pass',
    'Pas encore de Pass',
    'Ainda sem Pass',
    'Pass пока нет',
    'Belum punya Pass'
  ],
  statusPending: [
    '회원번호 발급 대기',
    'Member number pending',
    '会员号发放中',
    '会員番号発行待ち',
    'Número de miembro pendiente',
    'Đang cấp số thành viên',
    'Numéro de membre en attente',
    'Número de membro pendente',
    'Номер участника ожидается',
    'Nomor anggota tertunda'
  ],
  /**
   * 상태 칩 — 코드는 KYC 결과를 조회하지 않는다(로그인 시 uid·username만 확인).
   * 2026-12-23 P0-B: 'Human-Verified · Pi KYC' → 'Pi sign-in'. 비로그인 상태에도 뜨는 칩이라
   * 인증한 것처럼 보이지 않게 실제 확인 사실(Pi 로그인)만 적는다.
   */
  humanVerified: [
    'Pi 로그인',
    'Pi sign-in',
    'Pi 登录',
    'Pi ログイン',
    'Inicio de sesión Pi',
    'Đăng nhập Pi',
    'Connexion Pi',
    'Login Pi',
    'Вход через Pi',
    'Masuk dengan Pi'
  ],
  /** /pass 통합 허브로 이동 — 본진(kedheon.com/pass)에서 패스 상태·결제 내역을 본다 */
  hubLink: [
    'Kedheon 패스 허브에서 관리 →',
    'Manage at the Kedheon pass hub →',
    '前往 Kedheon 通行证中心管理 →',
    'Kedheon パスハブで管理 →',
    'Gestionar en el hub de pases de Kedheon →',
    'Quản lý tại trung tâm Pass của Kedheon →',
    'Gérer sur le hub Pass de Kedheon →',
    'Gerenciar no hub de passes do Kedheon →',
    'Управлять в хабе Pass Kedheon →',
    'Kelola di hub Pass Kedheon →'
  ],
  hubShort: ['패스 허브', 'Pass hub', '通行证中心', 'パスハブ', 'Hub de pases', 'Trung tâm Pass', 'Hub Pass', 'Hub de passes', 'Хаб Pass', 'Hub Pass'],
  benefitKedheon: [
    'Kedheon — BEOM 적립 ×1.5 · 통합 패스 관리',
    'Kedheon — BEOM rewards ×1.5 · unified pass control',
    'Kedheon — BEOM 累积 ×1.5 · 统一通行证管理',
    'Kedheon — BEOM 獲得 ×1.5 · 統合パス管理',
    'Kedheon — BEOM ×1.5 · control unificado del pase',
    'Kedheon — BEOM ×1,5 · quản lý pass hợp nhất',
    'Kedheon — BEOM ×1,5 · gestion unifiée du Pass',
    'Kedheon — BEOM ×1,5 · gestão unificada do Pass',
    'Kedheon — BEOM ×1,5 · единое управление Pass',
    'Kedheon — BEOM ×1,5 · kelola Pass terpadu'
  ],
  benefitFact: [
    'FactFilter — 우선 검증 요청 · 원장 필터·CSV',
    'FactFilter — priority verification · ledger filters & CSV',
    'FactFilter — 优先核实请求 · 原账筛选·CSV',
    'FactFilter — 優先検証リクエスト · 台帳フィルタ・CSV',
    'FactFilter — verificación prioritaria · filtros y CSV',
    'FactFilter — yêu cầu ưu tiên · lọc sổ & CSV',
    'FactFilter — vérification prioritaire · filtres et CSV',
    'FactFilter — verificação prioritária · filtros e CSV',
    'FactFilter — приоритетная проверка · фильтры и CSV',
    'FactFilter — verifikasi prioritas · filter & CSV'
  ],
  /** Hangang — 저장 무제한. 3일 코스는 누구나 무료이므로 패스 혜택에서 뺐다(D1=A). */
  benefitHangang: [
    'Hangang — 장소 저장 무제한',
    'Hangang — unlimited place saves',
    'Hangang — 地点收藏无限制',
    'Hangang — スポット保存無制限',
    'Hangang — guardados ilimitados',
    'Hangang — lưu địa điểm không giới hạn',
    'Hangang — favoris illimités',
    'Hangang — salvos ilimitados',
    'Hangang — без лимита сохранений',
    'Hangang — simpan tempat tanpa batas'
  ],
  counter: [
    '창립 멤버 자리 {r} / {l}',
    'Founding seats left {r} / {l}',
    '创始席位 {r} / {l}',
    '創設枠 {r} / {l}',
    'Plazas fundadoras {r} / {l}',
    'Suất sáng lập {r} / {l}',
    'Places fondatrices {r} / {l}',
    'Vagas fundadoras {r} / {l}',
    'Мест основателей {r} / {l}',
    'Kursi pendiri {r} / {l}'
  ],
  counterClosed: [
    '창립 마감 · Early Wave {e}자리',
    'Founding closed · {e} Early Wave seats',
    '创始已满 · Early Wave {e} 席',
    '創設終了 · Early Wave {e}枠',
    'Fundador cerrado · {e} plazas Early Wave',
    'Đã hết suất sáng lập · {e} suất Early Wave',
    'Fondateur clos · {e} places Early Wave',
    'Fundador encerrado · {e} vagas Early Wave',
    'Набор основателей закрыт · {e} мест Early Wave',
    'Pendiri ditutup · {e} kursi Early Wave'
  ],
  price: [
    '{p} Pi / 30일',
    '{p} Pi / 30 days',
    '{p} Pi / 30 天',
    '{p} Pi / 30日',
    '{p} Pi / 30 días',
    '{p} Pi / 30 ngày',
    '{p} Pi / 30 jours',
    '{p} Pi / 30 dias',
    '{p} Pi / 30 дней',
    '{p} Pi / 30 hari'
  ],
  priceFree: [
    'Genesis 첫 30일 무료',
    'First 30 days free for Genesis',
    'Genesis 前 30 天免费',
    'Genesis 最初の30日は無料',
    '30 días gratis para Genesis',
    '30 ngày đầu miễn phí cho Genesis',
    '30 premiers jours offerts aux Genesis',
    '30 dias grátis para Genesis',
    'Первые 30 дней бесплатно для Genesis',
    '30 hari pertama gratis untuk Genesis'
  ],
  tierGenesis: [
    'Genesis 1~3,141 · 첫 달 0 Pi, 이후 1 Pi / 30일',
    'Genesis 1–3,141 · first month 0 Pi, then 1 Pi / 30 days',
    'Genesis 1~3,141 · 首月 0 Pi，之后 1 Pi / 30 天',
    'Genesis 1〜3,141 · 初月 0 Pi、以降 1 Pi / 30日',
    'Genesis 1–3.141 · primer mes 0 Pi, luego 1 Pi / 30 días',
    'Genesis 1–3.141 · tháng đầu 0 Pi, sau đó 1 Pi / 30 ngày',
    'Genesis 1–3 141 · premier mois 0 Pi, puis 1 Pi / 30 jours',
    'Genesis 1–3.141 · 1º mês 0 Pi, depois 1 Pi / 30 dias',
    'Genesis 1–3 141 · первый месяц 0 Pi, затем 1 Pi / 30 дней',
    'Genesis 1–3.141 · bulan pertama 0 Pi, lalu 1 Pi / 30 hari'
  ],
  tierEarly: [
    'Early 3,142~31,415 · 1 Pi / 30일',
    'Early 3,142–31,415 · 1 Pi / 30 days',
    'Early 3,142~31,415 · 1 Pi / 30 天',
    'Early 3,142〜31,415 · 1 Pi / 30日',
    'Early 3.142–31.415 · 1 Pi / 30 días',
    'Early 3.142–31.415 · 1 Pi / 30 ngày',
    'Early 3 142–31 415 · 1 Pi / 30 jours',
    'Early 3.142–31.415 · 1 Pi / 30 dias',
    'Early 3 142–31 415 · 1 Pi / 30 дней',
    'Early 3.142–31.415 · 1 Pi / 30 hari'
  ],
  tierMember: [
    'Member 31,416+ · 1 Pi / 30일',
    'Member 31,416+ · 1 Pi / 30 days',
    'Member 31,416+ · 1 Pi / 30 天',
    'Member 31,416+ · 1 Pi / 30日',
    'Member 31.416+ · 1 Pi / 30 días',
    'Member 31.416+ · 1 Pi / 30 ngày',
    'Member 31 416+ · 1 Pi / 30 jours',
    'Member 31.416+ · 1 Pi / 30 dias',
    'Member 31 416+ · 1 Pi / 30 дней',
    'Member 31.416+ · 1 Pi / 30 hari'
  ],
  ctaStart: [
    'Pi로 시작하기',
    'Start with Pi',
    '用 Pi 开始',
    'Pi ではじめる',
    'Empezar con Pi',
    'Bắt đầu với Pi',
    'Commencer avec Pi',
    'Começar com Pi',
    'Начать с Pi',
    'Mulai dengan Pi'
  ],
  ctaBuy: [
    '{p} Pi로 30일 연장',
    'Add 30 days for {p} Pi',
    '支付 {p} Pi 延长 30 天',
    '{p} Pi で30日延長',
    'Añadir 30 días por {p} Pi',
    'Gia hạn 30 ngày với {p} Pi',
    'Ajouter 30 jours pour {p} Pi',
    'Adicionar 30 dias por {p} Pi',
    'Продлить на 30 дней за {p} Pi',
    'Tambah 30 hari dengan {p} Pi'
  ],
  ctaWait: [
    '결제 준비 중',
    'Payment not opened yet',
    '支付准备中',
    '決済準備中',
    'Pago en preparación',
    'Thanh toán chưa mở',
    'Paiement en préparation',
    'Pagamento em preparação',
    'Платёж готовится',
    'Pembayaran belum dibuka'
  ],
  note: [
    'Pi Browser 안에서만 결제됩니다 · 자동결제가 아니며 30일 후 직접 갱신합니다',
    'Payments run only inside Pi Browser · no auto-renewal, you renew after 30 days',
    '仅可在 Pi 浏览器内支付 · 不自动续费，30 天后需手动续期',
    'Pi ブラウザ内のみで決済 · 自動更新なし、30日後に手動更新',
    'Solo se paga dentro de Pi Browser · sin renovación automática, renuevas a los 30 días',
    'Chỉ thanh toán trong Pi Browser · không tự động gia hạn, bạn tự gia hạn sau 30 ngày',
    'Paiement uniquement dans Pi Browser · sans reconduction, vous renouvelez après 30 jours',
    'Pagamento só no Pi Browser · sem renovação automática, você renova após 30 dias',
    'Оплата только в Pi Browser · без автопродления, продлеваете сами через 30 дней',
    'Hanya bayar di Pi Browser · tanpa perpanjangan otomatis, Anda perpanjang setelah 30 hari'
  ],
  notReady: [
    '이 앱의 Pi 서버 키가 아직 설정되지 않아 유료 결제가 열리지 않았습니다. 창립 무료 이용권은 그대로 쓸 수 있습니다.',
    'This app’s Pi server key is not configured yet, so paid checkout is closed. Founding free access still works.',
    '本应用的 Pi 服务器密钥尚未配置，付费结账暂未开放。创始免费权益照常可用。',
    'このアプリの Pi サーバーキーが未設定のため、有料決済はまだ開いていません。創設無料枠はそのまま使えます。',
    'La clave de servidor Pi de esta app aún no está configurada, así que el pago está cerrado. El acceso fundador gratuito sigue disponible.',
    'Khóa máy chủ Pi của ứng dụng chưa được cấu hình nên thanh toán đang đóng. Quyền lợi sáng lập miễn phí vẫn dùng được.',
    'La clé serveur Pi de cette app n’est pas configurée : le paiement est fermé. L’accès fondateur gratuit reste actif.',
    'A chave de servidor Pi deste app ainda não está configurada, então o pagamento está fechado. O acesso fundador grátis continua.',
    'Серверный ключ Pi для этого приложения ещё не настроен — оплата закрыта. Бесплатный доступ основателя работает.',
    'Kunci server Pi aplikasi ini belum diatur, jadi pembayaran belum dibuka. Akses pendiri gratis tetap berlaku.'
  ],
  loginHint: [
    'Pi Browser에서 로그인하면 회원번호와 30일 이용권이 함께 발급됩니다.',
    'Sign in inside Pi Browser to receive your member number and 30-day pass.',
    '在 Pi 浏览器登录即可获得会员号和 30 天通行证。',
    'Pi ブラウザでログインすると会員番号と30日パスが発行されます。',
    'Inicia sesión en Pi Browser para recibir tu número y el pase de 30 días.',
    'Đăng nhập trong Pi Browser để nhận số thành viên và Pass 30 ngày.',
    'Connectez-vous dans Pi Browser pour recevoir votre numéro et le Pass de 30 jours.',
    'Entre no Pi Browser para receber seu número e o Pass de 30 dias.',
    'Войдите в Pi Browser, чтобы получить номер участника и Pass на 30 дней.',
    'Masuk di Pi Browser untuk menerima nomor anggota dan Pass 30 hari.'
  ],
  exportBtn: [
    '내 기록 CSV 내보내기',
    'Export my records (CSV)',
    '导出我的记录 CSV',
    '記録をCSVで書き出す',
    'Exportar mis registros (CSV)',
    'Xuất dữ liệu của tôi (CSV)',
    'Exporter mes données (CSV)',
    'Exportar meus registros (CSV)',
    'Экспорт моих записей (CSV)',
    'Ekspor catatan saya (CSV)'
  ],
  exportDenied: [
    '패스 사용 중에만 내보낼 수 있습니다.',
    'Export is available while your pass is active.',
    '仅在通行证有效期内可导出。',
    'パス有効中のみ書き出せます。',
    'Solo puedes exportar mientras el pase esté activo.',
    'Chỉ xuất được khi Pass còn hiệu lực.',
    'Export possible pendant la validité du Pass.',
    'Exporte apenas com o Pass ativo.',
    'Экспорт доступен при активном Pass.',
    'Ekspor hanya saat Pass aktif.'
  ],
  buyOk: [
    '30일이 추가되었습니다.',
    '30 days added.',
    '已增加 30 天。',
    '30日を追加しました。',
    'Se añadieron 30 días.',
    'Đã cộng 30 ngày.',
    '30 jours ajoutés.',
    '30 dias adicionados.',
    'Добавлено 30 дней.',
    '30 hari ditambahkan.'
  ],
  buyFail: [
    '결제가 완료되지 않았습니다',
    'Payment was not completed',
    '支付未完成',
    '決済が完了しませんでした',
    'El pago no se completó',
    'Thanh toán chưa hoàn tất',
    'Le paiement n’a pas abouti',
    'O pagamento não foi concluído',
    'Платёж не завершён',
    'Pembayaran tidak selesai'
  ],
  close: ['닫기', 'Close', '关闭', '閉じる', 'Cerrar', 'Đóng', 'Fermer', 'Fechar', 'Закрыть', 'Tutup'],
  more: ['자세히', 'Details', '详情', '詳細', 'Detalles', 'Chi tiết', 'Détails', 'Detalhes', 'Подробнее', 'Detail'],
  /** 스트립 우측 — FactFilter 전용 결제 진입 */
  payCta: [
    '결제하기', 'Pay with Pi', '用 Pi 支付', 'Pi で支払う', 'Pagar con Pi', 'Thanh toán bằng Pi', 'Payer avec Pi', 'Pagar com Pi', 'Оплатить через Pi', 'Bayar dengan Pi'
  ],
  /** 앱 상단 한 줄 스트립 */
  stripFact: [
    '패스 · 우선 검증 요청 + 원장 필터/CSV',
    'Pass · priority verification + ledger filters/CSV',
    '通行证 · 优先核实 + 原账筛选/CSV',
    'パス · 優先検証＋台帳フィルタ/CSV',
    'Pase · verificación prioritaria + filtros/CSV',
    'Pass · ưu tiên xác minh + lọc/CSV',
    'Pass · vérification prioritaire + filtres/CSV',
    'Pass · verificação prioritária + filtros/CSV',
    'Pass · приоритетная проверка + фильтры/CSV',
    'Pass · verifikasi prioritas + filter/CSV'
  ],
  stripHangang: [
    '패스 · 장소 저장 무제한 (3일 동선은 무료)',
    'Pass · unlimited saves (3-day routes are free)',
    '通行证 · 收藏无限制（3日路线免费）',
    'パス · 保存無制限（3日コースは無料）',
    'Pase · guardados ilimitados (rutas de 3 días gratis)',
    'Pass · lưu không giới hạn (lịch 3 ngày miễn phí)',
    'Pass · favoris illimités (parcours 3 jours gratuits)',
    'Pass · salvos ilimitados (roteiros de 3 dias grátis)',
    'Pass · без лимита сохранений (маршруты на 3 дня бесплатны)',
    'Pass · simpan tanpa batas (rute 3 hari gratis)'
  ],
  /** FactFilter 우선 검증 토글 */
  priorityLabel: [
    '우선 검증 요청',
    'Priority verification',
    '优先核实请求',
    '優先検証リクエスト',
    'Verificación prioritaria',
    'Yêu cầu ưu tiên',
    'Vérification prioritaire',
    'Verificação prioritária',
    'Приоритетная проверка',
    'Verifikasi prioritas'
  ],
  priorityHintPass: [
    '패스 사용자 — 접수 즉시 우선 큐 상단에 올립니다',
    'Pass holder — queued at the top for review',
    '通行证用户 — 提交后进入优先队列顶部',
    'パス会員 — 受付後すぐに優先キューの先頭へ',
    'Usuario con pase — se coloca en la cola prioritaria',
    'Người có Pass — vào đầu hàng đợi ưu tiên',
    'Titulaire du Pass — placé en tête de file',
    'Com Pass — entra no topo da fila prioritária',
    'С Pass — заявка идёт в начало приоритетной очереди',
    'Pemegang Pass — masuk antrean prioritas teratas'
  ],
  priorityHintFree: [
    '접수는 무료입니다 · 패스는 순번을 앞당깁니다',
    'Submitting is free · a pass moves you up the queue',
    '提交免费 · 通行证可提前排队',
    '受付は無料 · パスで順番が前になります',
    'Enviar es gratis · el pase adelanta tu turno',
    'Gửi miễn phí · Pass giúp bạn lên trước',
    'Envoi gratuit · le Pass vous fait passer devant',
    'Enviar é grátis · o Pass adianta sua vez',
    'Отправка бесплатна · Pass двигает очередь',
    'Kirim gratis · Pass memajukan antrean Anda'
  ],
  priorityDone: [
    '우선 큐에 접수되었습니다 ({q}번째)',
    'Added to the queue (#{q})',
    '已进入队列（第 {q} 位）',
    'キューに受付しました（{q}番目）',
    'Añadido a la cola (#{q})',
    'Đã vào hàng đợi (#{q})',
    'Ajouté à la file (#{q})',
    'Adicionado à fila (#{q})',
    'Принято в очередь (#{q})',
    'Masuk antrean (#{q})'
  ],
  /** FactFilter 원장 필터 */
  ledgerFilter: ['원장 필터', 'Ledger filters', '原账筛选', '台帳フィルタ', 'Filtros del registro', 'Bộ lọc sổ', 'Filtres du registre', 'Filtros do registro', 'Фильтры реестра', 'Filter catatan'],
  filterAll: ['전체', 'All', '全部', 'すべて', 'Todo', 'Tất cả', 'Tout', 'Tudo', 'Все', 'Semua'],
  filterVerified: ['검증 완료', 'Verified', '已验证', '検証済み', 'Verificado', 'Đã xác minh', 'Vérifié', 'Verificado', 'Проверено', 'Terverifikasi'],
  filterPending: ['조사 중', 'Under review', '调查中', '調査中', 'En revisión', 'Đang xem xét', 'En cours', 'Em análise', 'В проверке', 'Ditinjau'],
  csvBtn: ['CSV', 'CSV', 'CSV', 'CSV', 'CSV', 'CSV', 'CSV', 'CSV', 'CSV', 'CSV'],
  passOnly: ['패스', 'Pass', '通行证', 'パス', 'Pase', 'Pass', 'Pass', 'Pass', 'Pass', 'Pass'],
  /** Hangang 저장 상한 */
  saveLimit: [
    '무료 3곳 / 패스 무제한',
    'Free 3 saves / unlimited with Pass',
    '免费 3 处 / 通行证无限',
    '無料3件 / パス無制限',
    'Gratis 3 / ilimitado con pase',
    'Miễn phí 3 / không giới hạn với Pass',
    'Gratuit 3 / illimité avec le Pass',
    'Grátis 3 / ilimitado com Pass',
    'Бесплатно 3 / без лимита с Pass',
    'Gratis 3 / tanpa batas dengan Pass'
  ],
  saveLimitHit: [
    '무료 저장은 3곳까지입니다. 패스로 무제한 저장하세요.',
    'Free saves are limited to 3. Get the Pass for unlimited saves.',
    '免费收藏最多 3 处。开通通行证可无限收藏。',
    '無料保存は3件まで。パスで無制限に保存できます。',
    'El plan gratis permite 3 guardados. Con el pase, ilimitado.',
    'Miễn phí lưu 3 nơi. Dùng Pass để lưu không giới hạn.',
    '3 favoris en gratuit. Le Pass permet l’illimité.',
    'Grátis salva 3. Com o Pass, ilimitado.',
    'Бесплатно — 3 сохранения. С Pass — без лимита.',
    'Gratis simpan 3. Dengan Pass tanpa batas.'
  ],
  day: ['{n}일차', 'Day {n}', '第 {n} 天', '{n}日目', 'Día {n}', 'Ngày {n}', 'Jour {n}', 'Dia {n}', 'День {n}', 'Hari {n}'],
  budget: ['예산', 'Budget', '预算', '予算', 'Presupuesto', 'Ngân sách', 'Budget', 'Orçamento', 'Бюджет', 'Anggaran'],
  icsBtn: ['캘린더(.ics)로 저장', 'Save to calendar (.ics)', '保存到日历 (.ics)', 'カレンダー(.ics)に保存', 'Guardar en calendario (.ics)', 'Lưu vào lịch (.ics)', 'Enregistrer au calendrier (.ics)', 'Salvar no calendário (.ics)', 'Сохранить в календарь (.ics)', 'Simpan ke kalender (.ics)'],
  icsDone: ['캘린더 파일을 만들었습니다', 'Calendar file created', '已生成日历文件', 'カレンダーファイルを作成しました', 'Archivo de calendario creado', 'Đã tạo tệp lịch', 'Fichier calendrier créé', 'Arquivo de calendário criado', 'Файл календаря создан', 'Berkas kalender dibuat'],
  loginFirst: [
    '먼저 Pi로 로그인해 주세요',
    'Sign in with Pi first',
    '请先用 Pi 登录',
    '先に Pi でログインしてください',
    'Primero inicia sesión con Pi',
    'Hãy đăng nhập bằng Pi trước',
    'Connectez-vous d’abord avec Pi',
    'Entre primeiro com Pi',
    'Сначала войдите через Pi',
    'Masuk dengan Pi dulu'
  ],
  /* ── /pass 허브 (내 마패 · 해금 매트릭스 · 결제 내역 · 영수증 검증) ── */
  hubSubtitle: [
    '내 마패와 결제 내역',
    'My pass, apps and payments',
    '我的通行证与支付记录',
    'マイパスと支払い履歴',
    'Mi pase y mis pagos',
    'Pass và lịch sử thanh toán',
    'Mon Pass et mes paiements',
    'Meu Pass e pagamentos',
    'Мой Pass и платежи',
    'Pass dan pembayaran saya'
  ],
  hubMatrix: [
    '앱별 해금 상태',
    'What your pass unlocks',
    '各应用解锁状态',
    'アプリ別の解放状態',
    'Lo que desbloquea tu pase',
    'Quyền lợi theo ứng dụng',
    'Ce que débloque votre Pass',
    'O que o Pass libera',
    'Что открывает Pass',
    'Yang terbuka dengan Pass'
  ],
  hubPayments: [
    '내 결제 내역 ({n})',
    'My payments ({n})',
    '我的支付记录（{n}）',
    '支払い履歴（{n}）',
    'Mis pagos ({n})',
    'Thanh toán của tôi ({n})',
    'Mes paiements ({n})',
    'Meus pagamentos ({n})',
    'Мои платежи ({n})',
    'Pembayaran saya ({n})'
  ],
  hubEmpty: [
    '아직 결제 내역이 없습니다',
    'No payments yet',
    '还没有支付记录',
    '支払い履歴はまだありません',
    'Aún no hay pagos',
    'Chưa có thanh toán',
    'Aucun paiement pour l’instant',
    'Ainda sem pagamentos',
    'Платежей пока нет',
    'Belum ada pembayaran'
  ],
  hubFootnote: [
    '결제는 Pi Browser 안에서만 됩니다. 영수증은 Pi 원장과 대조해 검증합니다.',
    'Payments run only in Pi Browser. Receipts are checked against the Pi ledger.',
    '仅可在 Pi 浏览器内支付。收据与 Pi 账本核对验证。',
    '決済は Pi ブラウザ内のみ。領収書は Pi 台帳と照合して検証します。',
    'Solo se paga en Pi Browser. Los recibos se verifican con el libro de Pi.',
    'Chỉ thanh toán trong Pi Browser. Hóa đơn được đối chiếu với sổ cái Pi.',
    'Paiement uniquement dans Pi Browser. Les reçus sont vérifiés avec le registre Pi.',
    'Pagamento só no Pi Browser. Os recibos são conferidos com o registro Pi.',
    'Оплата только в Pi Browser. Чеки сверяются с реестром Pi.',
    'Pembayaran hanya di Pi Browser. Bukti dicek dengan buku besar Pi.'
  ],
  hubLedgerFallback: [
    '결제 원장 준비 전 — 패스 기록만 표시합니다',
    'Ledger not applied yet — showing pass records only',
    '账本尚未启用 — 仅显示通行证记录',
    '台帳が未適用 — パス記録のみ表示',
    'Registro aún no activo: solo se muestran los registros del pase',
    'Sổ cái chưa bật — chỉ hiển thị bản ghi Pass',
    'Registre pas encore actif — seuls les enregistrements du Pass s’affichent',
    'Registro ainda não ativo — apenas registros do Pass',
    'Реестр ещё не включён — показаны только записи Pass',
    'Buku besar belum aktif — hanya catatan Pass'
  ],
  hubVerify: ['검증', 'Verify', '验证', '検証', 'Verificar', 'Xác minh', 'Vérifier', 'Verificar', 'Проверить', 'Verifikasi'],
  hubUnlocked: ['해금', 'Unlocked', '已解锁', '解放済み', 'Desbloqueado', 'Đã mở', 'Débloqué', 'Liberado', 'Открыто', 'Terbuka'],
  hubFreeN: [
    '무료 {u}/{l}',
    'Free {u}/{l}',
    '免费 {u}/{l}',
    '無料 {u}/{l}',
    'Gratis {u}/{l}',
    'Miễn phí {u}/{l}',
    'Gratuit {u}/{l}',
    'Grátis {u}/{l}',
    'Бесплатно {u}/{l}',
    'Gratis {u}/{l}'
  ],
  hubSoon: ['준비 중', 'Coming soon', '准备中', '準備中', 'En preparación', 'Đang chuẩn bị', 'Bientôt', 'Em breve', 'Готовится', 'Segera'],
  hubTotal: [
    '누적 {p} Pi',
    'Total {p} Pi',
    '累计 {p} Pi',
    '累計 {p} Pi',
    'Total {p} Pi',
    'Tổng {p} Pi',
    'Total {p} Pi',
    'Total {p} Pi',
    'Всего {p} Pi',
    'Total {p} Pi'
  ],
  hubDetail: ['상세', 'Details', '详情', '詳細', 'Detalle', 'Chi tiết', 'Détail', 'Detalhes', 'Детали', 'Detail'],
  escrowHeld: ['보관 중', 'Held', '托管中', '保管中', 'En custodia', 'Đang giữ', 'Sous séquestre', 'Em custódia', 'На хранении', 'Ditahan'],
  escrowPending: [
    '환급 대기',
    'Refund pending',
    '退款待处理',
    '返金待ち',
    'Reembolso pendiente',
    'Chờ hoàn tiền',
    'Remboursement en attente',
    'Reembolso pendente',
    'Возврат ожидает',
    'Menunggu refund'
  ],
  escrowDone: ['지급 완료', 'Refunded', '已退款', '返金済み', 'Reembolsado', 'Đã hoàn tiền', 'Remboursé', 'Reembolsado', 'Возвращено', 'Dikembalikan'],
  hubVerifyTitle: [
    '영수증 검증',
    'Receipt verification',
    '收据验证',
    '領収書の検証',
    'Verificación del recibo',
    'Xác minh hóa đơn',
    'Vérification du reçu',
    'Verificação do recibo',
    'Проверка чека',
    'Verifikasi bukti'
  ],
  checkOnchain: ['Pi 원장', 'Pi ledger', 'Pi 账本', 'Pi 台帳', 'Libro de Pi', 'Sổ cái Pi', 'Registre Pi', 'Registro Pi', 'Реестр Pi', 'Buku besar Pi'],
  checkLedger: [
    '서버 기록',
    'Server record',
    '服务器记录',
    'サーバー記録',
    'Registro del servidor',
    'Bản ghi máy chủ',
    'Enregistrement serveur',
    'Registro do servidor',
    'Запись на сервере',
    'Catatan server'
  ],
  checkGrant: [
    '혜택 반영',
    'Benefit applied',
    '权益已生效',
    '特典の反映',
    'Beneficio aplicado',
    'Quyền lợi đã áp dụng',
    'Avantage appliqué',
    'Benefício aplicado',
    'Льгота применена',
    'Manfaat diterapkan'
  ],
  checkOk: ['확인됨', 'Confirmed', '已确认', '確認済み', 'Confirmado', 'Đã xác nhận', 'Confirmé', 'Confirmado', 'Подтверждено', 'Terkonfirmasi'],
  checkFail: [
    '확인 안 됨',
    'Not confirmed',
    '未确认',
    '未確認',
    'No confirmado',
    'Chưa xác nhận',
    'Non confirmé',
    'Não confirmado',
    'Не подтверждено',
    'Belum terkonfirmasi'
  ],
  /* 결제 내역의 상품·상태 라벨 (고유명사·숫자는 그대로) */
  kindPass: ['패스 30일', 'Pass 30 days', '通行证 30 天', 'パス30日', 'Pase 30 días', 'Pass 30 ngày', 'Pass 30 jours', 'Pass 30 dias', 'Pass 30 дней', 'Pass 30 hari'],
  kindDonation: [
    '시민 검증 풀 후원',
    'Verification pool donation',
    '验证池捐赠',
    '検証プールへの支援',
    'Donación al fondo de verificación',
    'Quyên góp quỹ xác minh',
    'Don au fonds de vérification',
    'Doação ao fundo de verificação',
    'Поддержка фонда проверки',
    'Donasi kumpulan verifikasi'
  ],
  kindEscrow: [
    '제보 에스크로',
    'Report escrow',
    '举报托管',
    '通報エスクロー',
    'Depósito de reporte',
    'Ký quỹ báo cáo',
    'Séquestre de signalement',
    'Custódia de denúncia',
    'Эскроу отчёта',
    'Escrow laporan'
  ],
  kindBoost: [
    '팬룸 부스트 24시간',
    'Fan room boost 24h',
    '粉丝房助推 24 小时',
    'ファンルームブースト24時間',
    'Impulso de fans 24 h',
    'Đẩy phòng fan 24 giờ',
    'Boost fan 24 h',
    'Impulso de fãs 24 h',
    'Буст фанрума 24 ч',
    'Boost fan 24 jam'
  ],
  kindQr: ['QR 결제', 'QR payment', 'QR 支付', 'QR決済', 'Pago QR', 'Thanh toán QR', 'Paiement QR', 'Pagamento QR', 'QR-платёж', 'Pembayaran QR'],
  payDone: ['완료', 'Completed', '已完成', '完了', 'Completado', 'Hoàn tất', 'Terminé', 'Concluído', 'Выполнено', 'Selesai'],
  payApproved: ['승인됨', 'Approved', '已批准', '承認済み', 'Aprobado', 'Đã duyệt', 'Approuvé', 'Aprovado', 'Одобрено', 'Disetujui'],
  payFailed: ['실패', 'Failed', '失败', '失敗', 'Fallido', 'Thất bại', 'Échoué', 'Falhou', 'Ошибка', 'Gagal'],
  payCancelled: ['취소', 'Cancelled', '已取消', 'キャンセル', 'Cancelado', 'Đã hủy', 'Annulé', 'Cancelado', 'Отменено', 'Dibatalkan'],
  refundRequest: ['환급 신청', 'Request refund', '申请退款', '返金を申請', 'Solicitar reembolso', 'Yêu cầu hoàn tiền', 'Demander un remboursement', 'Pedir reembolso', 'Запросить возврат', 'Minta refund'],
  refundRequested: [
    '환급 신청이 접수되었습니다. 확인 후 지갑으로 지급합니다.',
    'Refund requested. We pay to your wallet after review.',
    '退款申请已受理，确认后支付到钱包。',
    '返金を申請しました。確認後ウォレットに送金します。',
    'Solicitud recibida. Pagamos a tu billetera tras revisarla.',
    'Đã nhận yêu cầu. Chúng tôi trả về ví sau khi kiểm tra.',
    'Demande reçue. Paiement sur votre portefeuille après vérification.',
    'Pedido recebido. Pagamos na sua carteira após análise.',
    'Заявка принята. Вернём на кошелёк после проверки.',
    'Permintaan diterima. Kami kirim ke wallet setelah ditinjau.'
  ]
} as const;

export type PassTextKey = keyof typeof PASS_TEXT;

/** 언어 선택 + 변수 치환. 언어가 없으면 영어로 떨어진다. */
export function passT(lang: PassLang, key: PassTextKey, vars?: Record<string, string | number>): string {
  const tuple = PASS_TEXT[key] as L10;
  let text = tuple[PASS_LANG_INDEX[lang]] ?? tuple[1];
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }
  return text;
}

/** FactFilter(KO/EN)처럼 두 언어만 쓰는 화면용 */
export function passLangOf(ko: boolean): PassLang {
  return ko ? 'KR' : 'EN';
}
