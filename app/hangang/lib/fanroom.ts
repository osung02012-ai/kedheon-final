/* ------------------------------------------------------------------
 * Hangang — 💬 팬심방 (Fan Rooms)
 *
 *  · 방 하나 = (국가 × 주제). 방 열쇠는 `국가-주제` (예: KR-KPOP, US-DRAMA).
 *    DB 스키마를 새로 만들지 않고 기존 `hangang_fan_posts.zone`(옛 권역 칸)에 방 열쇠를,
 *    `topic` 에 주제를 담는다. 옛 글(zone='ALL', topic=idol·kdh·concert…)은 아래
 *    normalize 함수가 지금 주제로 조용히 옮겨 읽는다.
 *  · 방은 따로 '등록'하지 않는다 — 첫 글을 남긴 사람이 그 방의 방장이 된다(무료).
 *    그래서 방 개설·참여에 서버 테이블도, 결제도 필요 없다.
 *  · 유입 = 방장을 뺀, 그 방에 글을 남기거나 공감한 사람 수. 글·공감은 이미 DB에 있어 그대로 센다.
 *  · 10-tuple order: KR EN CN JP ES VN FR PT RU ID
 * ------------------------------------------------------------------ */

import type { L10 } from './i18n';

/** 7대 주제 — 라우트가 이 키만 받는다. */
export type FanTopic = 'kpop' | 'beauty' | 'film' | 'drama' | 'food' | 'travel' | 'free';

export const FAN_TOPIC_ORDER: FanTopic[] = ['kpop', 'beauty', 'film', 'drama', 'food', 'travel', 'free'];

export const FAN_TOPIC_EMOJI: Record<FanTopic, string> = {
  kpop: '🎤',
  beauty: '✨',
  film: '🎬',
  drama: '📺',
  food: '🍜',
  travel: '✈️',
  free: '💬'
};

export const FAN_TOPICS: Record<FanTopic, L10> = {
  kpop: ['K-팝', 'K-pop', 'K-Pop', 'K-POP', 'K-pop', 'K-pop', 'K-pop', 'K-pop', 'K-pop', 'K-pop'],
  beauty: ['뷰티', 'Beauty', '美妆', 'ビューティー', 'Belleza', 'Làm đẹp', 'Beauté', 'Beleza', 'Красота', 'Kecantikan'],
  film: ['영화', 'Movies', '电影', '映画', 'Cine', 'Điện ảnh', 'Cinéma', 'Cinema', 'Кино', 'Film'],
  drama: ['드라마', 'Dramas', '电视剧', 'ドラマ', 'Series', 'Phim bộ', 'Séries', 'Séries', 'Сериалы', 'Drama'],
  food: ['푸드', 'Food', '美食', 'グルメ', 'Comida', 'Ẩm thực', 'Food', 'Comida', 'Еда', 'Kuliner'],
  travel: ['여행', 'Travel', '旅行', '旅行', 'Viajes', 'Du lịch', 'Voyage', 'Viagens', 'Путешествия', 'Perjalanan'],
  free: ['자유', 'Free talk', '自由聊', 'フリートーク', 'Libre', 'Tự do', 'Libre', 'Livre', 'Свободно', 'Bebas']
};

/** 국가별 커뮤니티방 — 글로벌 + 주요 6개국. (필요하면 이 배열에만 나라를 더한다) */
export type FanCountry = 'GLOBAL' | 'KR' | 'US' | 'JP' | 'CN' | 'PH' | 'VN';

export const FAN_COUNTRY_ORDER: FanCountry[] = ['GLOBAL', 'KR', 'US', 'JP', 'CN', 'PH', 'VN'];

export const FAN_COUNTRY_FLAG: Record<FanCountry, string> = {
  GLOBAL: '🌐', KR: '🇰🇷', US: '🇺🇸', JP: '🇯🇵', CN: '🇨🇳', PH: '🇵🇭', VN: '🇻🇳'
};

export const FAN_COUNTRIES: Record<FanCountry, L10> = {
  GLOBAL: ['글로벌', 'Global', '全球', 'グローバル', 'Global', 'Toàn cầu', 'Mondial', 'Global', 'Глобальный', 'Global'],
  KR: ['한국', 'Korea', '韩国', '韓国', 'Corea', 'Hàn Quốc', 'Corée', 'Coreia', 'Корея', 'Korea'],
  US: ['미국', 'USA', '美国', 'アメリカ', 'EE. UU.', 'Mỹ', 'États-Unis', 'EUA', 'США', 'AS'],
  JP: ['일본', 'Japan', '日本', '日本', 'Japón', 'Nhật Bản', 'Japon', 'Japão', 'Япония', 'Jepang'],
  CN: ['중국', 'China', '中国', '中国', 'China', 'Trung Quốc', 'Chine', 'China', 'Китай', 'Tiongkok'],
  PH: ['필리핀', 'Philippines', '菲律宾', 'フィリピン', 'Filipinas', 'Philippines', 'Philippines', 'Filipinas', 'Филиппины', 'Filipina'],
  VN: ['베트남', 'Vietnam', '越南', 'ベトナム', 'Vietnam', 'Việt Nam', 'Viêt Nam', 'Vietnã', 'Вьетнам', 'Vietnam']
};

/** 옛 topic 키 → 새 주제. (케데헌·아이돌·콘서트는 K-팝, 한글·문화·굿즈는 자유) */
const LEGACY_TOPIC: Record<string, FanTopic> = {
  idol: 'kpop',
  kdh: 'kpop',
  concert: 'kpop',
  culture: 'free',
  goods: 'free'
};

export function normalizeFanTopic(key: string | null | undefined): FanTopic {
  const k = (key ?? '').trim().toLowerCase();
  if ((FAN_TOPIC_ORDER as string[]).includes(k)) return k as FanTopic;
  return LEGACY_TOPIC[k] ?? 'free';
}

/** 방 열쇠 — `KR-KPOP`. zone 칸은 16자 제한이므로 이 형식을 벗어나지 않는다. */
export function roomIdOf(country: string, topic: string): string {
  const c = normalizeFanCountry(country);
  const t = normalizeFanTopic(topic);
  return `${c}-${t.toUpperCase()}`;
}

export function normalizeFanCountry(value: string | null | undefined): FanCountry {
  const c = (value ?? '').trim().toUpperCase();
  return (FAN_COUNTRY_ORDER as string[]).includes(c) ? (c as FanCountry) : 'GLOBAL';
}

export interface RoomRef {
  key: string;
  country: FanCountry;
  topic: FanTopic;
}

/** 방 열쇠를 국가·주제로 푼다. 옛 글(zone='ALL')은 글로벌 방으로 읽는다. */
export function parseRoom(value: string | null | undefined, topicFallback?: string): RoomRef {
  const raw = (value ?? '').trim().toUpperCase();
  const m = /^([A-Z]+)-([A-Z]+)$/.exec(raw);
  if (m) {
    const country = normalizeFanCountry(m[1]);
    const topic = normalizeFanTopic(m[2]);
    return { key: roomIdOf(country, topic), country, topic };
  }
  const topic = normalizeFanTopic(topicFallback);
  return { key: roomIdOf('GLOBAL', topic), country: 'GLOBAL', topic };
}

/** 부스트 1회 = 0.5 Pi · 24시간 목록 맨 위. (실제 Pi 결제가 붙는 유일한 팬심방 상품) */
export const BOOST_PI = 0.5;
export const BOOST_HOURS = 24;
/** 방장 유입 보상 — 유입 1명당 2 BEOM, 10명이면 인기 방장 배지 */
export const INFLOW_BEOM = 2;
export const HOST_BADGE_AT = 10;

export const FAN_LABEL = {
  title: ['팬심방', 'Fan rooms', '粉丝房', 'ファンルーム', 'Salas de fans', 'Phòng fan', 'Salles de fans', 'Salas de fãs', 'Фан-комнаты', 'Ruang fan'],
  desc: [
    '나라와 주제로 방을 고르고 한 줄 남기세요. 첫 글을 남긴 사람이 그 방의 방장이 됩니다.',
    'Pick a country and a topic, then leave a line. Whoever posts first becomes that room’s host.',
    '按国家和主题选房，留一句话。第一个发帖的人成为该房房主。',
    '国とトピックで部屋を選び、ひとこと。最初に投稿した人がその部屋のオーナーになります。',
    'Elige país y tema y deja un mensaje. Quien publica primero es el anfitrión de la sala.',
    'Chọn quốc gia và chủ đề rồi để lại một dòng. Người đăng đầu tiên là chủ phòng.',
    'Choisissez un pays et un thème puis laissez un message. Le premier à publier devient hôte de la salle.',
    'Escolha país e tema e deixe um recado. Quem publica primeiro vira anfitrião da sala.',
    'Выберите страну и тему и оставьте строку. Первый автор становится хозяином комнаты.',
    'Pilih negara dan topik, lalu tinggalkan pesan. Yang posting pertama jadi tuan rumah ruangan.'
  ],
  country: ['국가', 'Country', '国家', '国', 'País', 'Quốc gia', 'Pays', 'País', 'Страна', 'Negara'],
  topic: ['주제', 'Topic', '主题', 'トピック', 'Tema', 'Chủ đề', 'Thème', 'Tema', 'Тема', 'Topik'],
  sort: ['정렬', 'Sort', '排序', '並び順', 'Orden', 'Sắp xếp', 'Tri', 'Ordem', 'Сортировка', 'Urutkan'],
  sortPopular: ['인기순', 'Popular', '最热', '人気順', 'Populares', 'Nổi bật', 'Populaires', 'Populares', 'Популярные', 'Populer'],
  sortInflow: ['유입순', 'New fans', '按引流', '流入順', 'Por llegada', 'Theo lượt vào', 'Par afflux', 'Por chegada', 'По притоку', 'Menurut pendatang'],
  sortNew: ['최신순', 'Newest', '最新', '新着順', 'Recientes', 'Mới nhất', 'Récents', 'Recentes', 'Новые', 'Terbaru'],
  posts: ['글', 'posts', '帖', '投稿', 'posts', 'bài', 'posts', 'posts', 'записей', 'posting'],
  inflow: ['유입', 'new fans', '引流', '流入', 'llegadas', 'lượt vào', 'afflux', 'chegadas', 'приток', 'pendatang'],
  host: ['방장', 'host', '房主', 'オーナー', 'anfitrión', 'chủ phòng', 'hôte', 'anfitrião', 'хозяин', 'tuan rumah'],
  myRoom: ['내 방', 'My room', '我的房', '自分の部屋', 'Mi sala', 'Phòng của tôi', 'Ma salle', 'Minha sala', 'Моя комната', 'Ruangan saya'],
  share: ['공유 링크 복사', 'Copy share link', '复制分享链接', '共有リンクをコピー', 'Copiar enlace', 'Sao chép liên kết', 'Copier le lien', 'Copiar link', 'Скопировать ссылку', 'Salin tautan'],
  copied: ['공유 링크를 복사했습니다.', 'Share link copied.', '已复制分享链接。', '共有リンクをコピーしました。', 'Enlace copiado.', 'Đã sao chép liên kết.', 'Lien copié.', 'Link copiado.', 'Ссылка скопирована.', 'Tautan disalin.'],
  openFirst: [
    '아직 글이 없습니다. 첫 글을 남기면 이 방의 방장이 됩니다.',
    'No posts yet. Post first and become this room’s host.',
    '还没有帖子。第一个发帖就成为房主。',
    'まだ投稿がありません。最初の投稿でオーナーになれます。',
    'Aún no hay mensajes. Publica primero y serás el anfitrión.',
    'Chưa có bài. Đăng đầu tiên để thành chủ phòng.',
    'Aucun message. Publiez le premier et devenez hôte.',
    'Ainda sem posts. Publique primeiro e seja o anfitrião.',
    'Записей нет. Напишите первым и станьте хозяином.',
    'Belum ada postingan. Posting dulu dan jadi tuan rumah.'
  ],
  write: ['이 방에 한 줄', 'Write in this room', '在本房留言', 'この部屋にひとこと', 'Escribe en esta sala', 'Viết trong phòng này', 'Écrire dans cette salle', 'Escrever nesta sala', 'Написать в комнату', 'Tulis di ruangan ini'],
  writePh: [
    '예: 이번 주 잠실 콘서트 같이 가실 분?',
    'e.g. Anyone going to the Jamsil show this week?',
    '例：这周蚕室演唱会有人一起去吗？',
    '例：今週の蚕室公演、一緒に行く人いますか？',
    'Ej.: ¿Alguien va al show de Jamsil esta semana?',
    'VD: Tuần này có ai đi show Jamsil không?',
    'Ex. : quelqu’un va au show de Jamsil cette semaine ?',
    'Ex.: alguém vai ao show de Jamsil esta semana?',
    'Напр.: кто-нибудь идёт на концерт в Чамсиле на этой неделе?',
    'Contoh: ada yang ke konser Jamsil minggu ini?'
  ],
  submit: ['남기기', 'Post', '发布', '投稿', 'Publicar', 'Đăng', 'Publier', 'Publicar', 'Отправить', 'Kirim'],
  like: ['공감', 'Cheer', '点赞', '共感', 'Apoyar', 'Đồng cảm', 'Soutenir', 'Apoiar', 'Поддержать', 'Dukung'],
  liked: ['공감함', 'Cheered', '已点赞', '共感済み', 'Apoyado', 'Đã đồng cảm', 'Soutenu', 'Apoiado', 'Поддержано', 'Didukung'],
  mine: ['내 글', 'My post', '我的帖子', '自分の投稿', 'Mi mensaje', 'Bài của tôi', 'Mon post', 'Meu post', 'Моя запись', 'Postingan saya'],
  empty: [
    '아직 이 방에 글이 없습니다. 첫 한 줄을 남겨 주세요.',
    'No cheers here yet — be the first.',
    '这个房间还没有留言，来做第一个吧。',
    'この部屋の投稿はまだありません。最初のひとことを。',
    'Aún no hay mensajes: sé el primero.',
    'Chưa có lời nào — hãy là người đầu tiên.',
    'Aucun message : soyez le premier.',
    'Nada aqui ainda: seja o primeiro.',
    'Пока пусто — будьте первым.',
    'Belum ada — jadilah yang pertama.'
  ],
  saved: ['원장에 저장되었습니다.', 'Saved in the ledger.', '已保存到账本。', '台帳に保存しました。', 'Guardado en el registro.', 'Đã lưu vào sổ.', 'Enregistré dans le registre.', 'Salvo no registro.', 'Сохранено в реестре.', 'Tersimpan di catatan.'],
  needBody: ['한 줄을 2자 이상 적어 주세요.', 'Please write at least 2 characters.', '请至少写 2 个字。', '2文字以上で入力してください。', 'Escribe al menos 2 caracteres.', 'Viết ít nhất 2 ký tự.', 'Écrivez au moins 2 caractères.', 'Escreva pelo menos 2 caracteres.', 'Напишите хотя бы 2 символа.', 'Tulis minimal 2 karakter.'],
  shared: [
    '글·공감은 서버 원장에 남습니다. 욕설·개인정보·광고는 예고 없이 숨김 처리됩니다.',
    'Posts and cheers stay on the server. Abuse, personal data and ads are hidden without notice.',
    '帖子和点赞保存在服务器。辱骂、个人信息和广告将被无预告隐藏。',
    '投稿と共感はサーバーに残ります。暴言・個人情報・広告は予告なく非表示にします。',
    'Los mensajes quedan en el servidor. Insultos, datos personales y publicidad se ocultan sin aviso.',
    'Bài viết và lượt thích lưu trên máy chủ. Xúc phạm, dữ liệu cá nhân và quảng cáo bị ẩn.',
    'Posts et soutiens restent sur le serveur. Insultes, données personnelles et publicité masquées.',
    'Posts e apoios ficam no servidor. Ofensas, dados pessoais e anúncios são ocultados.',
    'Записи и лайки хранятся на сервере. Оскорбления, личные данные и реклама скрываются.',
    'Postingan dan dukungan tersimpan di server. Umpatan, data pribadi, iklan disembunyikan.'
  ],
  loginHint: [
    'π KYC 로그인 후 글과 공감이 저장됩니다.',
    'Sign in with π KYC to post and cheer.',
    'π KYC 登录后可发布与点赞。',
    'π KYC ログイン後に投稿・共感できます。',
    'Inicia sesión con π KYC para publicar y apoyar.',
    'Đăng nhập π KYC để đăng và đồng cảm.',
    'Connectez-vous avec π KYC pour publier.',
    'Entre com π KYC para publicar e apoiar.',
    'Войдите через π KYC, чтобы писать.',
    'Masuk dengan π KYC untuk memposting.'
  ],
  /* ── 상단 부스트 (0.5 Pi) ─────────────────────────────── */
  boost: ['상단 부스트', 'Top boost', '置顶推广', 'トップブースト', 'Impulso', 'Đẩy lên đầu', 'Boost', 'Impulso', 'Буст', 'Boost'],
  boostPrice: ['0.5 Pi · 24시간', '0.5 Pi · 24 h', '0.5 Pi · 24 小时', '0.5 Pi・24時間', '0.5 Pi · 24 h', '0.5 Pi · 24 giờ', '0.5 Pi · 24 h', '0.5 Pi · 24 h', '0.5 Pi · 24 ч', '0.5 Pi · 24 jam'],
  boostRule: [
    '부스트한 방은 24시간 동안 목록 맨 위에 🔥 배지로 노출됩니다.',
    'A boosted room sits at the top with a 🔥 badge for 24 hours.',
    '推广的房 24 小时内带 🔥 置顶展示。',
    'ブーストした部屋は24時間 🔥 バッジ付きで最上部に表示されます。',
    'La sala impulsada aparece 24 h arriba con la insignia 🔥.',
    'Phòng được đẩy lên nằm đầu danh sách 24 giờ với huy hiệu 🔥.',
    'Une salle boostée reste 24 h en tête avec le badge 🔥.',
    'A sala impulsionada fica 24 h no topo com o selo 🔥.',
    'Комната с бустом 24 ч висит вверху со значком 🔥.',
    'Ruangan yang di-boost 24 jam di atas dengan lencana 🔥.'
  ],
  boostOnlyHost: [
    '부스트는 방장만 누를 수 있습니다.',
    'Only the room’s host can boost it.',
    '只有房主可以推广。',
    'ブーストはオーナーのみ可能です。',
    'Solo el anfitrión puede impulsarla.',
    'Chỉ chủ phòng mới đẩy lên được.',
    'Seul l’hôte peut booster.',
    'Só o anfitrião pode impulsionar.',
    'Бустить может только хозяин.',
    'Hanya tuan rumah yang bisa boost.'
  ],
  boostActive: [
    '부스트 진행 중',
    'Boost active',
    '推广中',
    'ブースト中',
    'Impulso activo',
    'Đang đẩy lên',
    'Boost actif',
    'Impulso ativo',
    'Буст активен',
    'Boost aktif'
  ],
  boostDone: [
    '부스트를 켰습니다 — 24시간 맨 위 노출.',
    'Boost on — top of the list for 24 hours.',
    '已开启推广 — 24 小时置顶。',
    'ブースト開始 — 24時間トップ表示。',
    'Impulso activado: 24 h arriba.',
    'Đã bật đẩy lên — đầu danh sách 24 giờ.',
    'Boost activé : 24 h en tête.',
    'Impulso ativo: 24 h no topo.',
    'Буст включён — 24 ч наверху.',
    'Boost aktif — 24 jam di atas.'
  ],
  /* ── 방장 유입 보상 ─────────────────────────────────── */
  hostReward: ['방장 유입 보상', 'Host inflow reward', '房主引流奖励', 'オーナー流入特典', 'Premio del anfitrión', 'Thưởng chủ phòng', 'Prime hôte', 'Prêmio do anfitrião', 'Награда хозяину', 'Hadiah tuan rumah'],
  hostRule: [
    '유입 1명당 +2 BEOM · 10명을 채우면 인기 방장 배지.',
    '+2 BEOM per new fan · 10 new fans earn the Popular host badge.',
    '每引流 1 人 +2 BEOM，满 10 人获人气房主徽章。',
    '流入1人ごとに +2 BEOM・10人で人気オーナー badge。',
    '+2 BEOM por cada fan nuevo · 10 fans = insignia de anfitrión popular.',
    '+2 BEOM mỗi fan mới · 10 fan nhận huy hiệu chủ phòng nổi bật.',
    '+2 BEOM par nouveau fan · 10 fans = badge hôte populaire.',
    '+2 BEOM por fã novo · 10 fãs = selo de anfitrião popular.',
    '+2 BEOM за нового фаната · 10 фанатов — значок популярного хозяина.',
    '+2 BEOM per penggemar baru · 10 penggemar = lencana tuan rumah populer.'
  ],
  claim: ['보상 받기', 'Claim reward', '领取奖励', '特典を受け取る', 'Reclamar premio', 'Nhận thưởng', 'Réclamer', 'Receber prêmio', 'Получить награду', 'Klaim hadiah'],
  claimNone: [
    '아직 새로 온 팬이 없습니다. 방을 공유해 보세요.',
    'No new fans yet — share the room.',
    '还没有新粉丝，先分享房间吧。',
    'まだ新しいファンがいません。部屋を共有しましょう。',
    'Aún no hay fans nuevos: comparte la sala.',
    'Chưa có fan mới — hãy chia sẻ phòng.',
    'Pas encore de nouveaux fans : partagez la salle.',
    'Ainda sem fãs novos: compartilhe a sala.',
    'Новых фанатов пока нет — поделитесь комнатой.',
    'Belum ada penggemar baru — bagikan ruangan.'
  ],
  claimDone: [
    '명분 +BEOM를 적립했습니다.',
    ' fans credited with +BEOM.',
    ' 名 +BEOM 已到账。',
    ' 人分 +BEOM を加算しました。',
    ' fans acreditados con +BEOM.',
    ' fan được cộng +BEOM.',
    ' fans crédités de +BEOM.',
    ' fãs creditados com +BEOM.',
    ' фанатов зачислено +BEOM.',
    ' penggemar dikreditkan +BEOM.'
  ],
  popularHost: ['인기 방장', 'Popular host', '人气房主', '人気オーナー', 'Anfitrión popular', 'Chủ phòng nổi bật', 'Hôte populaire', 'Anfitrião popular', 'Популярный хозяин', 'Tuan rumah populer'],
  roomOf: ['방', 'room', '房间', '部屋', 'sala', 'phòng', 'salle', 'sala', 'комната', 'ruangan']
} satisfies Record<string, L10>;
