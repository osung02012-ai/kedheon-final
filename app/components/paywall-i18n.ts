/* ------------------------------------------------------------------
 * Paywall(맥락형 잠금 안내) — 10개국어 문구
 * KR · EN · CN · JP · ES · VN · FR · PT · RU · ID (고정 10-tuple)
 *
 * 규칙: 제목·본문 합쳐 2줄, 전체 5줄 이내 · 이중부정 금지 · 금액은 서버가 준 값만.
 * ------------------------------------------------------------------ */

import type { PassLang } from './pass-i18n';

export type L10 = readonly [string, string, string, string, string, string, string, string, string, string];

export const PAYWALL_LANG_INDEX: Record<PassLang, number> = {
  KR: 0, EN: 1, CN: 2, JP: 3, ES: 4, VN: 5, FR: 6, PT: 7, RU: 8, ID: 9
};

export const PAYWALL_TEXT = {
  titleLimit: [
    '저장 3곳을 모두 썼어요',
    'All 3 free saves are used',
    '3 处免费收藏已用完',
    '無料保存3件を使い切りました',
    'Ya usaste los 3 guardados gratis',
    'Đã dùng hết 3 lượt lưu miễn phí',
    'Vos 3 favoris gratuits sont utilisés',
    'Você usou os 3 salvos grátis',
    'Все 3 бесплатных сохранения заняты',
    '3 simpanan gratis sudah terpakai'
  ],
  bodyLimit: [
    '이곳을 저장하려면 패스가 필요합니다',
    'A pass is needed to save this place',
    '收藏此处需要通行证',
    'この場所を保存するにはパスが必要です',
    'Necesitas un pase para guardar este lugar',
    'Cần Pass để lưu địa điểm này',
    'Un Pass est nécessaire pour enregistrer ce lieu',
    'É preciso um Pass para salvar este lugar',
    'Чтобы сохранить это место, нужен Pass',
    'Perlu Pass untuk menyimpan tempat ini'
  ],
  titlePass: [
    '패스 기능이에요',
    'This is a Pass feature',
    '这是通行证功能',
    'パス機能です',
    'Es una función del pase',
    'Đây là tính năng của Pass',
    'Fonction du Pass',
    'Recurso do Pass',
    'Это функция Pass',
    'Ini fitur Pass'
  ],
  bodyPass: [
    '패스로 원장과 내 기록을 파일로 받을 수 있습니다',
    'With a pass you can export the ledger and your records',
    '开通后可导出账本与我的记录',
    'パスで台帳と自分の記録を書き出せます',
    'Con el pase puedes exportar el registro y tus datos',
    'Với Pass bạn xuất được sổ cái và dữ liệu của mình',
    'Avec le Pass, exportez le registre et vos données',
    'Com o Pass você exporta o registro e seus dados',
    'С Pass можно выгрузить реестр и свои записи',
    'Dengan Pass Anda bisa mengekspor catatan'
  ],
  titleExpired: [
    '패스가 {date}에 끝났어요',
    'Your pass ended on {date}',
    '通行证已于 {date} 到期',
    'パスは {date} に終了しました',
    'Tu pase terminó el {date}',
    'Pass đã kết thúc ngày {date}',
    'Votre Pass a pris fin le {date}',
    'Seu Pass terminou em {date}',
    'Pass закончился {date}',
    'Pass berakhir {date}'
  ],
  bodyExpired: [
    '남은 기록은 그대로 있고, 다시 열면 이어서 쓸 수 있습니다',
    'Your saved records stay — reopen to continue',
    '已有记录保留，重新开通即可继续',
    '保存した記録は残り、再開すれば続けられます',
    'Tus registros siguen ahí; al reabrir continúas',
    'Dữ liệu vẫn còn; mở lại là dùng tiếp',
    'Vos données restent ; rouvrez pour continuer',
    'Seus registros continuam; reabra para seguir',
    'Записи сохраняются — откройте снова и продолжайте',
    'Catatan tetap ada — buka lagi untuk lanjut'
  ],
  titleLogin: [
    'Pi로 로그인하면 바로 저장됩니다',
    'Sign in with Pi to save',
    '用 Pi 登录即可收藏',
    'Pi でログインすれば保存できます',
    'Inicia sesión con Pi para guardar',
    'Đăng nhập Pi để lưu',
    'Connectez-vous avec Pi pour enregistrer',
    'Entre com Pi para salvar',
    'Войдите через Pi, чтобы сохранять',
    'Masuk dengan Pi untuk menyimpan'
  ],
  bodyLogin: [
    '1탭 로그인 후 같은 화면으로 돌아옵니다',
    'One tap, and you come back to this screen',
    '一键登录后回到此页面',
    '1タップでログインし、この画面に戻ります',
    'Un toque y vuelves a esta pantalla',
    'Một chạm rồi quay lại màn hình này',
    'Un geste et vous revenez ici',
    'Um toque e você volta a esta tela',
    'Одно нажатие — и вы вернётесь сюда',
    'Sekali ketuk, kembali ke layar ini'
  ],
  titleUnavailable: [
    '지금은 열 수 없어요',
    'Not available right now',
    '现在无法打开',
    '今は開けません',
    'No disponible ahora',
    'Hiện chưa mở được',
    'Indisponible pour le moment',
    'Indisponível agora',
    'Сейчас недоступно',
    'Belum tersedia sekarang'
  ],
  bodyUnavailable: [
    '잠시 후 다시 시도해 주세요',
    'Please try again in a moment',
    '请稍后再试',
    'しばらくしてからもう一度お試しください',
    'Inténtalo de nuevo en un momento',
    'Vui lòng thử lại sau',
    'Réessayez dans un instant',
    'Tente de novo em instantes',
    'Попробуйте чуть позже',
    'Coba lagi sebentar lagi'
  ],
  cta: [
    '30일 패스 보기',
    'See the 30-day pass',
    '查看 30 天通行证',
    '30日パスを見る',
    'Ver el pase de 30 días',
    'Xem Pass 30 ngày',
    'Voir le Pass 30 jours',
    'Ver o Pass de 30 dias',
    'Посмотреть Pass на 30 дней',
    'Lihat Pass 30 hari'
  ],
  ctaLogin: [
    'Pi 로그인',
    'Sign in with Pi',
    '用 Pi 登录',
    'Pi でログイン',
    'Entrar con Pi',
    'Đăng nhập Pi',
    'Se connecter avec Pi',
    'Entrar com Pi',
    'Войти через Pi',
    'Masuk dengan Pi'
  ],
  skip: ['지금은 넘어가기', 'Not now', '暂时跳过', '今はしない', 'Ahora no', 'Để sau', 'Pas maintenant', 'Agora não', 'Не сейчас', 'Nanti saja'],
  keep: [
    '이미 저장한 3곳은 그대로 남습니다',
    'The 3 places you saved stay as they are',
    '已收藏的 3 处会保留',
    '保存済みの3件はそのまま残ります',
    'Los 3 lugares guardados siguen ahí',
    '3 nơi đã lưu vẫn còn',
    'Les 3 lieux enregistrés restent',
    'Os 3 lugares salvos continuam',
    'Три сохранённых места остаются',
    '3 tempat tersimpan tetap ada'
  ],
  priceLine: [
    '{p} Pi · 30일 · 세 앱 모두',
    '{p} Pi · 30 days · all three apps',
    '{p} Pi · 30 天 · 三个应用',
    '{p} Pi · 30日 · 3アプリ',
    '{p} Pi · 30 días · tres apps',
    '{p} Pi · 30 ngày · ba ứng dụng',
    '{p} Pi · 30 jours · trois apps',
    '{p} Pi · 30 dias · três apps',
    '{p} Pi · 30 дней · три приложения',
    '{p} Pi · 30 hari · tiga aplikasi'
  ],
  hub: [
    '패스 허브에서 보기',
    'Open the pass hub',
    '打开通行证中心',
    'パスハブを開く',
    'Abrir el centro del pase',
    'Mở trung tâm Pass',
    'Ouvrir le hub du Pass',
    'Abrir o hub do Pass',
    'Открыть центр Pass',
    'Buka hub Pass'
  ]
} as const;

export type PaywallTextKey = keyof typeof PAYWALL_TEXT;

export function paywallT(lang: PassLang, key: PaywallTextKey, vars?: Record<string, string | number>): string {
  const tuple = PAYWALL_TEXT[key] as L10;
  let text = tuple[PAYWALL_LANG_INDEX[lang]] ?? tuple[1];
  if (vars) {
    for (const [name, value] of Object.entries(vars)) text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}
