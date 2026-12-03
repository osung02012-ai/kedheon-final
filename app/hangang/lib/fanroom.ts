/* ------------------------------------------------------------------
 * Hangang — 💜 K-컬처 팬심방 (Fan Room)
 * 6대 K-팬 주제로 응원 글을 남기고 서로 공감(♥)한다. 글·공감은 실DB에 남는다.
 * 권역(zone)은 화면에서 뺐다 — DB 컬럼은 옛 글 호환을 위해 'ALL'로 조용히 채운다.
 * 10-tuple order: KR EN CN JP ES VN FR PT RU ID
 * ------------------------------------------------------------------ */

import type { L10 } from './i18n';

/** 주제 태그 — 라우트가 이 키만 받는다. */
export type FanTopic = 'idol' | 'kdh' | 'drama' | 'concert' | 'culture' | 'beauty';

export const FAN_TOPIC_ORDER: FanTopic[] = ['idol', 'kdh', 'drama', 'concert', 'culture', 'beauty'];

/** 주제별 표식(언어 공통) */
export const FAN_TOPIC_EMOJI: Record<FanTopic, string> = {
  idol: '🎤',
  kdh: '🐆',
  drama: '🎬',
  concert: '🎵',
  culture: '🇰🇷',
  beauty: '✨'
};

export const FAN_TOPICS: Record<FanTopic, L10> = {
  idol: [
    '아이돌·팬덤', 'Idols & fandom', '偶像·粉丝团', 'アイドル・ファンダム',
    'Idols y fandom', 'Idol & fandom', 'Idols et fandom', 'Ídolos e fandom',
    'Айдолы и фандом', 'Idol & fandom'
  ],
  kdh: [
    '케데헌', 'K-Pop Demon Hunters', 'K-Pop Demon Hunters', 'K-Pop Demon Hunters',
    'K-Pop Demon Hunters', 'K-Pop Demon Hunters', 'K-Pop Demon Hunters', 'K-Pop Demon Hunters',
    'K-Pop Demon Hunters', 'K-Pop Demon Hunters'
  ],
  drama: [
    '드라마·영화', 'Dramas & films', '电视剧·电影', 'ドラマ・映画',
    'Series y películas', 'Phim truyền hình & điện ảnh', 'Séries et films', 'Séries e filmes',
    'Сериалы и фильмы', 'Drama & film'
  ],
  concert: [
    '콘서트·공연', 'Concerts & shows', '演唱会·演出', 'コンサート・公演',
    'Conciertos y shows', 'Concert & biểu diễn', 'Concerts et spectacles', 'Shows e concertos',
    'Концерты и шоу', 'Konser & pertunjukan'
  ],
  culture: [
    '한글·한국 문화', 'Hangul & K-culture', '韩文·韩国文化', 'ハングル・韓国文化',
    'Hangul y cultura coreana', 'Hangul & văn hóa Hàn', 'Hangul et culture coréenne', 'Hangul e cultura coreana',
    'Хангыль и корейская культура', 'Hangul & budaya Korea'
  ],
  beauty: [
    'K-뷰티·성형·패션', 'K-Beauty, Aesthetics & Fashion', 'K-美妆·整形·时尚', 'Kビューティー・整形・ファッション',
    'K-Beauty, estética y moda', 'K-Beauty, thẩm mỹ & thời trang', 'K-Beauty, esthétique et mode', 'K-Beauty, estética e moda',
    'K-Beauty, эстетика и мода', 'K-Beauty, estetika & mode'
  ]
};

/** 옛 DB 글의 레거시 topic 키 → 새 주제. (권역·여행·맛집·굿즈는 한국 문화로 모은다) */
export const FAN_LEGACY_TOPICS = ['travel', 'food', 'goods'] as const;

const LEGACY_TOPIC: Record<string, FanTopic> = {
  travel: 'culture',
  food: 'culture',
  goods: 'culture'
};

/**
 * 어떤 topic 값이 와도 화면이 깨지지 않게 새 6개 키로 정규화한다.
 * 모르는 값·빈 값은 'culture'로 조용히 폴백한다.
 */
export function normalizeFanTopic(key: string | null | undefined): FanTopic {
  const k = (key ?? '').trim().toLowerCase();
  if ((FAN_TOPIC_ORDER as string[]).includes(k)) return k as FanTopic;
  return LEGACY_TOPIC[k] ?? 'culture';
}

export const FAN_LABEL = {
  title: [
    'K-컬처 팬심방', 'K-Culture Fan Room', 'K-文化粉丝房', 'Kカルチャー・ファン部屋',
    'Sala de fans K-Culture', 'Phòng fan K-Culture', 'Fan room K-Culture', 'Fan room K-Culture',
    'Фан-комната K-культуры', 'Fan room K-Culture'
  ],
  desc: [
    '주제를 고르고 응원 한 줄을 남기세요. 글과 공감은 서버 원장에 남아 모든 방문자가 함께 봅니다.',
    'Pick a topic and leave a cheer. Posts and likes stay in the server ledger for every visitor.',
    '选一个主题，留下一句应援。帖子和点赞都保存在服务器账本，所有访客共享。',
    'トピックを選んで応援をひとこと。投稿と共感はサーバー台帳に残り、全訪問者が共有します。',
    'Elige un tema y deja un mensaje. Publicaciones y apoyos quedan en el registro del servidor para todos.',
    'Chọn một chủ đề rồi để lại một lời cổ vũ. Bài viết và lượt thích lưu trên máy chủ cho mọi người.',
    'Choisissez un thème et laissez un message. Posts et soutiens restent sur le serveur pour tous.',
    'Escolha um tema e deixe um recado. Posts e apoios ficam no servidor para todos.',
    'Выберите тему и оставьте пару слов. Записи и лайки хранятся на сервере для всех.',
    'Pilih topik, lalu tinggalkan pesan. Postingan dan dukungan tersimpan di server untuk semua.'
  ],
  topic: ['주제', 'Topic', '主题', 'トピック', 'Tema', 'Chủ đề', 'Thème', 'Tema', 'Тема', 'Topik'],
  allTopics: ['전체 보기', 'Show all', '查看全部', 'すべて表示', 'Ver todo', 'Xem tất cả', 'Tout voir', 'Ver tudo', 'Показать все', 'Lihat semua'],
  mine: ['내 글', 'My post', '我的帖子', '自分の投稿', 'Mi mensaje', 'Bài của tôi', 'Mon post', 'Meu post', 'Моя запись', 'Postingan saya'],
  write: ['응원 한 줄', 'Your cheer', '一句应援', '応援ひとこと', 'Tu mensaje', 'Lời cổ vũ', 'Votre message', 'Seu recado', 'Пара слов', 'Pesan dukungan'],
  writePh: [
    '예: 이번 주말 잠실 콘서트, 응원봉 색 꼭 확인하세요!',
    'e.g. Jamsil show this weekend — check your lightstick colour!',
    '例：这周末蚕室演唱会，记得确认应援棒颜色！',
    '例：今週末の蚕室公演、ペンライトの色を確認してね！',
    'Ej.: concierto en Jamsil este fin de semana, ¡revisa el color del lightstick!',
    'VD: show ở Jamsil cuối tuần này, nhớ kiểm tra màu lightstick!',
    'Ex. : concert à Jamsil ce week-end, vérifiez la couleur du lightstick !',
    'Ex.: show em Jamsil neste fim de semana, confira a cor do lightstick!',
    'Напр.: концерт в Чамсиле в эти выходные — проверьте цвет лайтстика!',
    'Contoh: konser di Jamsil akhir pekan ini, cek warna lightstick!'
  ],
  submit: ['응원 남기기', 'Post cheer', '发布应援', '応援を投稿', 'Publicar', 'Đăng cổ vũ', 'Publier', 'Publicar', 'Отправить', 'Kirim dukungan'],
  like: ['공감', 'Cheer', '点赞', '共感', 'Apoyar', 'Đồng cảm', 'Soutenir', 'Apoiar', 'Поддержать', 'Dukung'],
  liked: ['공감함', 'Cheered', '已点赞', '共感済み', 'Apoyado', 'Đã đồng cảm', 'Soutenu', 'Apoiado', 'Поддержано', 'Didukung'],
  empty: [
    '아직 이 주제의 응원이 없습니다. 첫 한 줄을 남겨 주세요.',
    'No cheers here yet — be the first.',
    '这个主题还没有应援，来做第一个吧。',
    'このトピックの応援はまだありません。最初のひとことを。',
    'Aún no hay mensajes: sé el primero.',
    'Chưa có lời cổ vũ nào — hãy là người đầu tiên.',
    'Aucun message encore : soyez le premier.',
    'Nada aqui ainda: seja o primeiro.',
    'Пока пусто — будьте первым.',
    'Belum ada — jadilah yang pertama.'
  ],
  saved: [
    '응원이 원장에 저장되었습니다.',
    'Your cheer is saved in the ledger.',
    '应援已保存到账本。',
    '応援を台帳に保存しました。',
    'Tu mensaje quedó guardado.',
    'Lời cổ vũ đã được lưu.',
    'Votre message est enregistré.',
    'Seu recado foi salvo.',
    'Запись сохранена.',
    'Pesan tersimpan.'
  ],
  needBody: [
    '응원 내용을 2자 이상 적어 주세요.',
    'Please write at least 2 characters.',
    '请至少写 2 个字。',
    '2文字以上で入力してください。',
    'Escribe al menos 2 caracteres.',
    'Vui lòng viết ít nhất 2 ký tự.',
    'Écrivez au moins 2 caractères.',
    'Escreva pelo menos 2 caracteres.',
    'Напишите хотя бы 2 символа.',
    'Tulis minimal 2 karakter.'
  ],
  shared: [
    '글·공감은 서버 원장에 남습니다. 욕설·개인정보·광고는 예고 없이 숨김 처리됩니다.',
    'Posts and cheers stay on the server. Abuse, personal data and ads are hidden without notice.',
    '帖子和点赞保存在服务器。辱骂、个人信息和广告将被无预告隐藏。',
    '投稿と共感はサーバーに残ります。暴言・個人情報・広告は予告なく非表示にします。',
    'Los mensajes y apoyos quedan en el servidor. Insultos, datos personales y publicidad se ocultan sin aviso.',
    'Bài viết và lượt thích lưu trên máy chủ. Xúc phạm, thông tin cá nhân và quảng cáo sẽ bị ẩn không báo trước.',
    'Posts et soutiens restent sur le serveur. Insultes, données personnelles et publicités sont masquées sans préavis.',
    'Posts e apoios ficam no servidor. Ofensas, dados pessoais e anúncios são ocultados sem aviso.',
    'Записи и лайки хранятся на сервере. Оскорбления, личные данные и реклама скрываются без предупреждения.',
    'Postingan dan dukungan tersimpan di server. Umpatan, data pribadi, dan iklan disembunyikan tanpa pemberitahuan.'
  ]
} satisfies Record<string, L10>;

/** 지금 내 응원이 반영되지 않았을 때(로그인 전) 안내 */
export const FAN_LOGIN_HINT: L10 = [
  'π KYC 로그인 후 글과 공감이 저장됩니다.',
  'Sign in with π KYC to post and cheer.',
  'π KYC 登录后可发布与点赞。',
  'π KYC ログイン後に投稿・共感できます。',
  'Inicia sesión con π KYC para publicar y apoyar.',
  'Đăng nhập π KYC để đăng và đồng cảm.',
  'Connectez-vous avec π KYC pour publier et soutenir.',
  'Entre com π KYC para publicar e apoiar.',
  'Войдите через π KYC, чтобы писать и поддерживать.',
  'Masuk dengan π KYC untuk memposting dan mendukung.'
] as const;
