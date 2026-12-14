/* ------------------------------------------------------------------
 * Hangang 팬방 — 권한·개설·안내 문구 (10개국어 고정 10-tuple)
 *
 *  · 기존 `FAN_LABEL`(팬방 본문)과 분리해 두어, 이번 단계에서 늘어난 문구만 모아 본다.
 *    언어가 하나라도 비면 타입이 깨진다 — `FAN_LABEL` 과 같은 규칙.
 *  · 뜻을 바꾸지 않고 문장만 다듬을 때는 여기만 고치면 화면 전체가 함께 바뀐다.
 *  · KR/EN 은 완전 문장, 나머지 8개 언어는 같은 뜻의 짧은 문장이다.
 * ------------------------------------------------------------------ */

import type { L10 } from './i18n';

export const FAN_ACCESS_LABEL = {
  /* ── 시스템 소개(방문자용, 목록 상단) ─────────────────────────── */
  guideTitle: [
    '팬방 안내',
    'How fan rooms work',
    '粉丝房说明',
    'ファンルームの案内',
    'Cómo funcionan las salas',
    'Cách phòng fan hoạt động',
    'Comment marchent les salles',
    'Como funcionam as salas',
    'Как работают комнаты',
    'Cara kerja ruang fan'
  ],
  guideHost: [
    '새 방을 열거나 첫 글을 쓰면 방장 — 공지 고정 · 글·댓글 관리, 새 유입 1명당 +2 BEOM, 10명이면 인기 방장 배지.',
    'Open a room or post first and you are its host — pin a notice, manage posts and comments, +2 BEOM per new fan, a Popular host badge at 10.',
    '开房或第一个发帖即成为房主 — 置顶公告 · 管理帖子和评论，每新增 1 人 +2 BEOM，满 10 人获人气房主徽章。',
    '部屋を開くか最初に投稿するとオーナーに — お知らせ固定・投稿とコメントの管理、新規流入1人ごとに +2 BEOM、10人で人気オーナーバッジ。',
    'Abre una sala o publica primero y serás su anfitrión: fija un aviso, gestiona posts y comentarios, +2 BEOM por cada fan nuevo y la insignia de anfitrión popular a los 10.',
    'Mở phòng hoặc đăng bài đầu tiên là bạn thành chủ phòng — ghim thông báo, quản lý bài và bình luận, +2 BEOM mỗi người mới, huy hiệu chủ phòng nổi bật khi đủ 10.',
    'Ouvrez une salle ou publiez en premier et vous en êtes l’hôte : épinglez une annonce, gérez posts et commentaires, +2 BEOM par nouveau fan, badge d’hôte populaire à 10.',
    'Abra uma sala ou publique primeiro e você é o anfitrião: fixe um aviso, gerencie posts e comentários, +2 BEOM por fã novo e o selo de anfitrião popular aos 10.',
    'Откройте комнату или напишите первым — вы её хозяин: закрепите объявление, управляйте записями и комментариями, +2 BEOM за нового фаната, значок популярного хозяина на 10.',
    'Buka ruangan atau posting pertama dan kamu jadi tuan rumah — sematkan pengumuman, kelola posting dan komentar, +2 BEOM per penggemar baru, lencana tuan rumah populer di 10.'
  ],
  guideGate: [
    '입장·개설은 마패 3등급 · Pass · 누적 500 BEOM이면 무료, 아니면 Pi로 0.5 π(7일 입장) · 1 π(30일 개설).',
    'Entry and opening are free with Mapae grade 3+, a Pass, or 500+ BEOM; otherwise 0.5 π for 7-day entry or 1 π for a 30-day opening in Pi.',
    '入场和开房：马牌 3 级以上 · Pass · 累计 500 BEOM 免费，否则用 Pi 支付 0.5 π（7 天入场）· 1 π（30 天开房）。',
    '入場・開設はマフェ3以上 · Pass · 累計500 BEOM なら無料、それ以外は Pi で 0.5 π（7日入場）· 1 π（30日開設）。',
    'Entrar y abrir es gratis con Mapae 3+, un Pass o 500+ BEOM; si no, 0,5 π por 7 días de entrada o 1 π por 30 días de apertura en Pi.',
    'Vào và mở phòng miễn phí với Mapae cấp 3+, Pass hoặc 500+ BEOM; nếu không là 0,5 π cho 7 ngày vào hoặc 1 π cho 30 ngày mở phòng bằng Pi.',
    'Entrer et ouvrir est gratuit avec Mapae 3+, un Pass ou 500+ BEOM ; sinon 0,5 π pour 7 jours d’entrée ou 1 π pour 30 jours d’ouverture en Pi.',
    'Entrar e abrir é grátis com Mapae 3+, um Pass ou 500+ BEOM; caso contrário, 0,5 π por 7 dias de entrada ou 1 π por 30 dias de abertura em Pi.',
    'Вход и открытие бесплатны с мапхэ 3+, Pass или 500+ BEOM; иначе 0,5 π за 7 дней входа или 1 π за 30 дней открытия в Pi.',
    'Masuk dan membuka gratis dengan Mapae level 3+, Pass, atau 500+ BEOM; kalau tidak, 0,5 π untuk masuk 7 hari atau 1 π untuk membuka 30 hari dengan Pi.'
  ],
  guideRead: [
    '읽기는 누구나. 결제는 서버 원장이 준비된 뒤에만 열리고, 그전에는 준비 중으로 알려 드립니다.',
    'Reading is open to everyone. Payment opens only once the server ledger is ready; until then we say it is preparing — no Pi moves.',
    '阅读对所有人开放。只有服务器账本就绪后才开放支付，此前显示准备中，不会扣费。',
    '読むのは誰でも。決済はサーバー台帳の準備後にのみ開き、それまでは準備中と表示します（引き落としなし）。',
    'Leer es libre. El pago abre solo cuando el libro del servidor está listo; hasta entonces indicamos «en preparación» y no se mueve Pi.',
    'Đọc thì ai cũng được. Thanh toán chỉ mở khi sổ cái máy chủ sẵn sàng; trước đó hiển thị đang chuẩn bị, không mất Pi.',
    'La lecture est libre. Le paiement n’ouvre qu’une fois le registre serveur prêt ; d’ici là nous affichons « en préparation », sans mouvement de Pi.',
    'Ler é livre. O pagamento abre só quando o registro do servidor estiver pronto; até lá mostramos «preparando», sem mover Pi.',
    'Читать может любой. Оплата открывается только когда серверный реестр готов; до этого пишем «готовится» — Pi не списывается.',
    'Membaca bebas untuk semua. Pembayaran hanya terbuka saat buku besar server siap; sebelum itu kami tulis sedang disiapkan, Pi tidak dipotong.'
  ],

  /* ── 프리미엄 방 · 입장 ─────────────────────────────────────── */
  premium: [
    '프리미엄 방',
    'Premium room',
    '高级房',
    'プレミアムルーム',
    'Sala premium',
    'Phòng cao cấp',
    'Salle premium',
    'Sala premium',
    'Премиум-комната',
    'Ruang premium'
  ],
  premiumBy: ['개설자', 'opened by', '开房者', '開設者', 'abierta por', 'mở bởi', 'ouverte par', 'aberta por', 'открыл', 'dibuka oleh'],
  entryTitle: [
    '입장 · 발언권',
    'Entry to post',
    '入场·发言权',
    '入場・投稿権',
    'Entrada para publicar',
    'Quyền vào và đăng',
    'Entrée pour publier',
    'Entrada para publicar',
    'Вход и право писать',
    'Akses untuk posting'
  ],
  entryRule: [
    '마패 3등급 · Pass · 누적 500 BEOM 중 하나면 무료',
    'Free with Mapae grade 3+, a Pass, or 500+ BEOM',
    '马牌 3 级以上 · Pass · 累计 500 BEOM 之一即免费',
    'マフェ3以上 · Pass · 累計500 BEOM のいずれかで無料',
    'Gratis con Mapae 3+, un Pass o 500+ BEOM',
    'Miễn phí với Mapae cấp 3+, Pass hoặc 500+ BEOM',
    'Gratuit avec Mapae 3+, un Pass ou 500+ BEOM',
    'Grátis com Mapae 3+, um Pass ou 500+ BEOM',
    'Бесплатно с мапхэ 3+, Pass или 500+ BEOM',
    'Gratis dengan Mapae level 3+, Pass, atau 500+ BEOM'
  ],
  entryNeed: [
    '이 방에 글·댓글을 남기려면 입장이 필요합니다. 읽기는 그대로 무료입니다.',
    'Posting and comments here need entry. Reading stays free.',
    '在此发帖和评论需要入场，阅读仍然免费。',
    'この部屋への投稿・コメントには入場が必要です。閲覧は無料です。',
    'Publicar y comentar aquí requiere entrada. Leer sigue siendo gratis.',
    'Đăng bài và bình luận ở đây cần vào phòng. Đọc vẫn miễn phí.',
    'Publier et commenter ici demande une entrée. La lecture reste libre.',
    'Publicar e comentar aqui exige entrada. Ler continua grátis.',
    'Для записей и комментариев нужен вход. Чтение остаётся бесплатным.',
    'Posting dan komentar di sini perlu akses. Membaca tetap gratis.'
  ],
  entryBuy: ['π로 입장', 'Enter with Pi', '用 Pi 入场', 'Pi で入場', 'Entrar con Pi', 'Vào bằng Pi', 'Entrer avec Pi', 'Entrar com Pi', 'Войти за Pi', 'Masuk dengan Pi'],
  entryHave: [
    '입장권 있음',
    'Entry active',
    '已入场',
    '入場済み',
    'Entrada activa',
    'Đã có quyền vào',
    'Entrée active',
    'Entrada ativa',
    'Вход активен',
    'Akses aktif'
  ],
  entryDone: [
    '입장권이 열렸습니다 — 이제 글과 댓글을 남길 수 있습니다.',
    'Entry is open — you can post and comment now.',
    '已入场 — 现在可以发帖和评论。',
    '入場しました — 投稿とコメントができます。',
    'Entrada abierta: ya puedes publicar y comentar.',
    'Đã mở quyền vào — bạn có thể đăng và bình luận.',
    'Entrée ouverte : vous pouvez publier et commenter.',
    'Entrada aberta: já pode publicar e comentar.',
    'Вход открыт — можно писать и комментировать.',
    'Akses terbuka — kamu bisa posting dan berkomentar.'
  ],
  myStatus: ['지금 내 조건', 'My status', '我的条件', '現在の条件', 'Mi estado', 'Điều kiện của tôi', 'Mon état', 'Meu status', 'Мои условия', 'Status saya'],
  none: ['없음', 'none', '无', 'なし', 'ninguno', 'chưa có', 'aucun', 'nenhum', 'нет', 'belum'],
  free: ['무료', 'Free', '免费', '無料', 'Gratis', 'Miễn phí', 'Gratuit', 'Grátis', 'Бесплатно', 'Gratis'],

  /* ── 준비 중(결제를 열지 않는 이유) ─────────────────────────── */
  prep: ['준비 중', 'Preparing', '准备中', '準備中', 'En preparación', 'Đang chuẩn bị', 'En préparation', 'Preparando', 'Готовится', 'Sedang disiapkan'],
  prepLedger: [
    '서버 원장이 준비되면 열립니다. 지금은 결제창을 열지 않았습니다 — 돈은 나가지 않습니다.',
    'It opens once the server ledger is ready. We did not open the payment window — no Pi moves.',
    '服务器账本就绪后开放。现在没有打开支付窗口 — 不会扣费。',
    'サーバー台帳の準備後に開きます。今は決済画面を開いていません — 引き落としなし。',
    'Se abre cuando el libro del servidor esté listo. No abrimos el pago: no se mueve Pi.',
    'Mở khi sổ cái máy chủ sẵn sàng. Hiện chưa mở thanh toán — không mất Pi.',
    'Cela ouvrira quand le registre serveur sera prêt. Nous n’avons pas ouvert le paiement : aucun Pi débité.',
    'Abre quando o registro do servidor estiver pronto. Não abrimos o pagamento: nenhum Pi é movido.',
    'Откроется, когда серверный реестр будет готов. Окно оплаты не открывали — Pi не списан.',
    'Terbuka saat buku besar server siap. Kami tidak membuka pembayaran — Pi tidak dipotong.'
  ],
  prepWeb: [
    '결제는 Pi Browser 앱 안에서만 열립니다.',
    'Payment opens only inside the Pi Browser app.',
    '支付仅在 Pi Browser 应用内开放。',
    '決済は Pi Browser アプリ内でのみ開きます。',
    'El pago se abre solo dentro de la app Pi Browser.',
    'Thanh toán chỉ mở trong ứng dụng Pi Browser.',
    'Le paiement ne s’ouvre que dans l’app Pi Browser.',
    'O pagamento abre só no app Pi Browser.',
    'Оплата открывается только в приложении Pi Browser.',
    'Pembayaran hanya terbuka di aplikasi Pi Browser.'
  ],

  /* ── 방장 관리(모더레이션) ─────────────────────────────────── */
  hostTools: [
    '방장 관리',
    'Host tools',
    '房主管理',
    'オーナー管理',
    'Herramientas del anfitrión',
    'Quản lý của chủ phòng',
    'Outils de l’hôte',
    'Ferramentas do anfitrião',
    'Инструменты хозяина',
    'Alat tuan rumah'
  ],
  hide: ['숨김', 'Hide', '隐藏', '非表示', 'Ocultar', 'Ẩn', 'Masquer', 'Ocultar', 'Скрыть', 'Sembunyikan'],
  unhide: ['되살리기', 'Unhide', '恢复显示', '再表示', 'Mostrar', 'Hiện lại', 'Réafficher', 'Mostrar', 'Показать', 'Tampilkan'],
  moderDone: ['처리했습니다.', 'Done.', '已处理。', '処理しました。', 'Hecho.', 'Đã xử lý.', 'C’est fait.', 'Feito.', 'Готово.', 'Selesai.'],
  moderFail: ['처리하지 못했습니다.', 'Could not do that.', '处理失败。', '処理できませんでした。', 'No se pudo.', 'Không xử lý được.', 'Impossible.', 'Não foi possível.', 'Не удалось.', 'Gagal.'],
  notHost: [
    '방장만 할 수 있습니다.',
    'Only the host can do that.',
    '只有房主可以。',
    'オーナーのみ可能です。',
    'Solo el anfitrión puede.',
    'Chỉ chủ phòng mới làm được.',
    'Seul l’hôte peut.',
    'Só o anfitrião pode.',
    'Может только хозяин.',
    'Hanya tuan rumah yang bisa.'
  ],
  hostFirst: [
    '방장을 정하는 첫 글은 숨길 수 없습니다 — 삭제로 처리해 주세요.',
    'The first post decides the host, so it cannot be hidden — delete it instead.',
    '决定房主的第一帖不能隐藏，请用删除。',
    'オーナーを決める最初の投稿は非表示にできません。削除してください。',
    'El primer post define al anfitrión: no se puede ocultar, bórralo.',
    'Bài đầu tiên quyết định chủ phòng nên không ẩn được — hãy xóa.',
    'Le premier post désigne l’hôte : impossible de le masquer, supprimez-le.',
    'O primeiro post define o anfitrião: não pode ser ocultado, exclua.',
    'Первую запись нельзя скрыть — она определяет хозяина; удалите её.',
    'Posting pertama menentukan tuan rumah, jadi tidak bisa disembunyikan — hapus saja.'
  ],

  /* ── 커스텀 방 개설 ────────────────────────────────────────── */
  customTitle: [
    '커스텀 방',
    'Custom rooms',
    '自定义房',
    'カスタムルーム',
    'Salas propias',
    'Phòng tự tạo',
    'Salles personnalisées',
    'Salas próprias',
    'Свои комнаты',
    'Ruang buatan'
  ],
  newRoom: [
    '새 팬방 개설',
    'Open a new fan room',
    '开设新粉丝房',
    '新しいファンルームを開く',
    'Abrir una sala nueva',
    'Mở phòng fan mới',
    'Ouvrir une nouvelle salle',
    'Abrir uma sala nova',
    'Открыть новую комнату',
    'Buka ruang fan baru'
  ],
  newRoomRule: [
    '1 π · 30일 (등급 충족 시 무료)',
    '1 π · 30 days (free when your grade qualifies)',
    '1 π · 30 天（等级符合则免费）',
    '1 π・30日（等級条件を満たせば無料）',
    '1 π · 30 días (gratis si tu grado cumple)',
    '1 π · 30 ngày (miễn phí nếu đủ điều kiện)',
    '1 π · 30 jours (gratuit si votre grade suffit)',
    '1 π · 30 dias (grátis se sua categoria qualifica)',
    '1 π · 30 дней (бесплатно при подходящем уровне)',
    '1 π · 30 hari (gratis bila level memenuhi)'
  ],
  roomName: ['방 이름', 'Room name', '房间名称', '部屋の名前', 'Nombre de la sala', 'Tên phòng', 'Nom de la salle', 'Nome da sala', 'Название комнаты', 'Nama ruangan'],
  roomNamePh: [
    '예: 서울 재즈 팬방',
    'e.g. Seoul jazz fans',
    '例：首尔爵士粉丝房',
    '例：ソウル・ジャズファン',
    'Ej.: fans del jazz de Seúl',
    'VD: fan jazz Seoul',
    'Ex. : fans de jazz à Séoul',
    'Ex.: fãs de jazz de Seul',
    'Напр.: фанаты джаза Сеула',
    'Contoh: penggemar jazz Seoul'
  ],
  roomKey: ['방 주소', 'Room address', '房间地址', '部屋のアドレス', 'Dirección de la sala', 'Địa chỉ phòng', 'Adresse de la salle', 'Endereço da sala', 'Адрес комнаты', 'Alamat ruangan'],
  roomKeyPh: ['영문·숫자 2~10자', '2–10 letters or digits', '2–10 位字母或数字', '英数字2〜10字', '2–10 letras o números', '2–10 chữ hoặc số', '2 à 10 lettres ou chiffres', '2–10 letras ou números', '2–10 латинских букв или цифр', '2–10 huruf atau angka'],
  openBtn: ['방 개설', 'Open room', '开设房间', '部屋を開く', 'Abrir sala', 'Mở phòng', 'Ouvrir la salle', 'Abrir sala', 'Открыть', 'Buka ruang'],
  openDone: ['방을 열었습니다.', 'Room opened.', '房间已开设。', '部屋を開きました。', 'Sala abierta.', 'Đã mở phòng.', 'Salle ouverte.', 'Sala aberta.', 'Комната открыта.', 'Ruangan dibuka.'],
  keyTaken: [
    '이미 쓰는 방 주소입니다. 다른 주소로 해 주세요.',
    'That address is taken — pick another.',
    '该地址已被使用，请换一个。',
    'そのアドレスは使用中です。別のものに。',
    'Esa dirección ya existe: elige otra.',
    'Địa chỉ này đã dùng — chọn địa chỉ khác.',
    'Cette adresse est prise : choisissez-en une autre.',
    'Esse endereço já existe: escolha outro.',
    'Такой адрес занят — выберите другой.',
    'Alamat itu sudah dipakai — pilih yang lain.'
  ],
  nameShort: [
    '방 이름을 2자 이상 적어 주세요.',
    'Write at least 2 characters for the name.',
    '请填写至少 2 个字的房名。',
    '部屋の名前を2文字以上で。',
    'Escribe al menos 2 caracteres.',
    'Viết tên ít nhất 2 ký tự.',
    'Écrivez au moins 2 caractères.',
    'Escreva ao menos 2 caracteres.',
    'Название — не короче 2 символов.',
    'Tulis nama minimal 2 karakter.'
  ],
  keyInvalid: [
    '방 주소는 영문·숫자 2~10자입니다.',
    'The address must be 2–10 letters or digits.',
    '地址需为 2–10 位字母或数字。',
    'アドレスは英数字2〜10字です。',
    'La dirección: 2–10 letras o números.',
    'Địa chỉ: 2–10 chữ hoặc số.',
    'L’adresse : 2 à 10 lettres ou chiffres.',
    'O endereço: 2–10 letras ou números.',
    'Адрес: 2–10 латинских букв или цифр.',
    'Alamat: 2–10 huruf atau angka.'
  ],
  openNeeded: [
    '개설에는 등급 충족이나 1 π 결제가 필요합니다.',
    'Opening needs a qualifying grade or a 1 π payment.',
    '开设需要等级条件或 1 π 支付。',
    '開設には等級条件か 1 π 決済が必要です。',
    'Abrir requiere un grado válido o un pago de 1 π.',
    'Mở phòng cần đủ điều kiện hoặc thanh toán 1 π.',
    'Ouvrir demande un grade suffisant ou un paiement de 1 π.',
    'Abrir exige categoria válida ou pagamento de 1 π.',
    'Для открытия нужен подходящий уровень или оплата 1 π.',
    'Membuka perlu level yang memenuhi atau pembayaran 1 π.'
  ],
  day: ['일', 'd', '天', '日', 'd', 'ngày', 'j', 'd', 'дн.', 'hari']
} satisfies Record<string, L10>;

export type FanAccessLabelKey = keyof typeof FAN_ACCESS_LABEL;
