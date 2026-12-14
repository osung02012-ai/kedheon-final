/* ------------------------------------------------------------------
 * 🐾 범 도감 문구 — 10개국어 고정 튜플 (KR · EN · CN · JP · ES · VN · FR · PT · RU · ID)
 *
 *  · 문장은 앱의 다른 화면과 같은 톤: 짧게, 사실만, 되지 않는 결제를 약속하지 않는다.
 *  · 숫자·이름이 들어가는 곳은 `{n}`·`{cap}`·`{date}`·`{name}` 자리표시자를 쓰고
 *    화면이 fill() 로 채운다(언어마다 어순을 바꿀 수 있게).
 *  · BEOM 고지는 원문(BeomPoints) 그대로 — 임의로 줄이지 않는다.
 * ------------------------------------------------------------------ */

import { LANG_INDEX, type Lang, type L10 } from './i18n';

export const DEX_TEXT = {
  secTitle: [
    '범 도감',
    'Beom Dex',
    '虎豹图鉴',
    'トラ図鑑',
    'Dex de Beom',
    'Sổ tay Beom',
    'Dex Beom',
    'Dex Beom',
    'Бом-декс',
    'Dex Beom'
  ],
  secDesc: [
    '플레이로 모은 조각을 범 한 종에 넣어 아기 → 청소년 → 어른으로 키웁니다. 왕좌(실력)와는 별개입니다.',
    'Drop the shards you earn by playing into one species and raise it baby → teen → adult. Separate from the throne (skill).',
    '把游戏获得的碎片投入一个种类，从幼崽养成少年、成年。与王座（实力）无关。',
    'プレイで貯めた欠片を1種に入れて、子 → 青年 → 大人へ育てます。王座（実力）とは別です。',
    'Invierte los fragmentos que ganas jugando en una especie y súbela de cachorro a joven y adulto. Es independiente del trono (habilidad).',
    'Dùng mảnh kiếm được khi chơi để nuôi một loài: con → thiếu niên → trưởng thành. Tách riêng với ngai (kỹ năng).',
    'Placez les fragments gagnés en jouant dans une espèce et faites-la grandir : petit → jeune → adulte. Indépendant du trône (talent).',
    'Invista os fragmentos ganhos jogando em uma espécie e leve-a de filhote a jovem e adulto. Separado do trono (habilidade).',
    'Вкладывайте осколки, заработанные в игре, в один вид и растите его: детёныш → подросток → взрослый. Трон (мастерство) — отдельно.',
    'Taruh pecahan yang didapat dari bermain ke satu jenis dan besarkan dari bayi → remaja → dewasa. Terpisah dari takhta (kemampuan).'
  ],
  shard: ['조각', 'shards', '碎片', '欠片', 'fragmentos', 'mảnh', 'fragments', 'fragmentos', 'осколки', 'pecahan'],
  today: [
    '오늘 {n}/{cap}',
    'today {n}/{cap}',
    '今天 {n}/{cap}',
    '本日 {n}/{cap}',
    'hoy {n}/{cap}',
    'hôm nay {n}/{cap}',
    "aujourd'hui {n}/{cap}",
    'hoje {n}/{cap}',
    'сегодня {n}/{cap}',
    'hari ini {n}/{cap}'
  ],
  total: ['누적 {n}', 'total {n}', '累计 {n}', '累計 {n}', 'total {n}', 'tổng {n}', 'total {n}', 'total {n}', 'всего {n}', 'total {n}'],
  left: [
    '남은 조각 {n}',
    'shards left {n}',
    '剩余碎片 {n}',
    '残り欠片 {n}',
    'fragmentos libres {n}',
    'mảnh còn lại {n}',
    'fragments restants {n}',
    'fragmentos livres {n}',
    'свободных осколков {n}',
    'pecahan tersisa {n}'
  ],
  serverTag: ['서버 기록', 'server record', '服务器记录', 'サーバー記録', 'registro del servidor', 'bản ghi máy chủ', 'registre serveur', 'registro do servidor', 'запись на сервере', 'catatan server'],
  localTag: [
    '이 기기에만 저장',
    'this device only',
    '仅保存在本机',
    'この端末のみ',
    'solo en este dispositivo',
    'chỉ trên thiết bị này',
    'sur cet appareil seulement',
    'apenas neste aparelho',
    'только на этом устройстве',
    'hanya di perangkat ini'
  ],
  rules: [
    '승리 +2 · 아도 승리 +3 · 패배 +1 · 패스 0 · 하루 최대 20조각',
    'win +2 · ado win +3 · loss +1 · pass 0 · up to 20 a day',
    '胜利 +2 · 阿道胜 +3 · 失败 +1 · 弃权 0 · 每日最多 20 碎片',
    '勝利 +2 · アード勝ち +3 · 敗北 +1 · パス 0 · 1日最大 20欠片',
    'victoria +2 · victoria con ado +3 · derrota +1 · paso 0 · hasta 20 al día',
    'thắng +2 · thắng ado +3 · thua +1 · bỏ 0 · tối đa 20 mỗi ngày',
    'victoire +2 · victoire ado +3 · défaite +1 · passe 0 · max 20 par jour',
    'vitória +2 · vitória com ado +3 · derrota +1 · passe 0 · até 20 por dia',
    'победа +2 · победа с адо +3 · поражение +1 · пас 0 · до 20 в день',
    'menang +2 · menang ado +3 · kalah +1 · lewat 0 · maksimal 20 per hari'
  ],
  passCap: [
    '가속권 보유 시 하루 30조각',
    'with the growth pass: 30 a day',
    '持有加速券时每日 30 碎片',
    '加速券ありは1日30欠片',
    'con el pase: 30 al día',
    'có vé tăng tốc: 30 mỗi ngày',
    'avec le pass : 30 par jour',
    'com o passe: 30 por dia',
    'с ускорителем: 30 в день',
    'dengan pas: 30 per hari'
  ],
  stageBaby: ['아기', 'baby', '幼崽', '子', 'cachorro', 'con', 'petit', 'filhote', 'детёныш', 'bayi'],
  stageTeen: ['청소년', 'teen', '少年', '青年', 'joven', 'thiếu niên', 'jeune', 'jovem', 'подросток', 'remaja'],
  stageAdult: ['어른', 'adult', '成年', '大人', 'adulto', 'trưởng thành', 'adulte', 'adulto', 'взрослый', 'dewasa'],
  locked: ['잠김', 'locked', '未解锁', 'ロック', 'bloqueado', 'khoá', 'verrouillé', 'bloqueado', 'закрыто', 'terkunci'],
  pick: [
    '범을 골라 조각을 넣으세요',
    'Pick a beom to invest shards',
    '选择一种虎豹投入碎片',
    'トラを選んで欠片を入れる',
    'Elige un beom para invertir',
    'Chọn một loài để đầu tư',
    'Choisissez un Beom pour investir',
    'Escolha um Beom para investir',
    'Выберите Бома и вложите осколки',
    'Pilih Beom untuk menaruh pecahan'
  ],
  invest10: ['+10', '+10', '+10', '+10', '+10', '+10', '+10', '+10', '+10', '+10'],
  invest30: ['+30', '+30', '+30', '+30', '+30', '+30', '+30', '+30', '+30', '+30'],
  investAll: ['전부', 'all', '全部', '全部', 'todo', 'tất cả', 'tout', 'tudo', 'всё', 'semua'],
  investNote: [
    '조각은 게임으로만 쌓입니다. 결제 상품은 하루 상한을 늘리는 가속권뿐입니다.',
    'Shards come only from playing. The only paid item is the growth pass that raises the daily cap.',
    '碎片只能通过游戏积累。付费商品只有提高每日上限的加速券。',
    '欠片はプレイでのみ貯まります。有料商品は1日の上限を増やす加速券だけです。',
    'Los fragmentos solo se ganan jugando. El único producto de pago es el pase que sube el límite diario.',
    'Mảnh chỉ tích từ chơi game. Mặt hàng trả phí duy nhất là vé tăng hạn mức ngày.',
    'Les fragments ne viennent que du jeu. Le seul achat est le pass qui relève le plafond quotidien.',
    'Os fragmentos só vêm de jogar. O único item pago é o passe que eleva o limite diário.',
    'Осколки даёт только игра. Платный товар один — ускоритель, поднимающий дневной лимит.',
    'Pecahan hanya dari bermain. Satu-satunya item berbayar adalah pas yang menaikkan batas harian.'
  ],
  growthTitle: [
    '성장 가속 30일',
    'Growth pass · 30 days',
    '成长加速 30 天',
    '成長加速 30日',
    'Acelerador · 30 días',
    'Tăng tốc · 30 ngày',
    'Accélérateur · 30 jours',
    'Acelerador · 30 dias',
    'Ускоритель · 30 дней',
    'Percepatan · 30 hari'
  ],
  growthWhat: [
    '하루 조각 상한이 20 → 30으로 늘어납니다. 승률·왕좌와는 무관합니다.',
    'Raises your daily shard cap from 20 to 30. No effect on win rate or the throne.',
    '每日碎片上限由 20 提高到 30，与胜率、王座无关。',
    '1日の欠片上限が20→30に増えます。勝率・王座とは無関係です。',
    'Sube el límite diario de fragmentos de 20 a 30. No afecta la tasa de victoria ni el trono.',
    'Tăng hạn mức mảnh mỗi ngày từ 20 lên 30. Không ảnh hưởng tỉ lệ thắng hay ngai.',
    'Relève le plafond quotidien de 20 à 30 fragments. Sans effet sur le taux de victoire ni le trône.',
    'Eleva o limite diário de 20 para 30 fragmentos. Sem efeito na taxa de vitória nem no trono.',
    'Поднимает дневной лимит осколков с 20 до 30. На винрейт и трон не влияет.',
    'Menaikkan batas pecahan harian dari 20 ke 30. Tidak memengaruhi rasio menang atau takhta.'
  ],
  growthBuy: [
    '{n} π로 30일 시작',
    'Start 30 days for {n} π',
    '用 {n} π 开始 30 天',
    '{n} π で 30 日開始',
    'Empezar 30 días por {n} π',
    'Bắt đầu 30 ngày với {n} π',
    'Démarrer 30 jours pour {n} π',
    'Começar 30 dias por {n} π',
    'Начать 30 дней за {n} π',
    'Mulai 30 hari dengan {n} π'
  ],
  growthActive: [
    '가속 중 · {date}까지',
    'active until {date}',
    '加速中 · 至 {date}',
    '加速中 · {date} まで',
    'activo hasta {date}',
    'đang tăng tốc · đến {date}',
    'actif jusqu’au {date}',
    'ativo até {date}',
    'активно до {date}',
    'aktif hingga {date}'
  ],
  growthNotReady: [
    '준비 중 — 돈은 나가지 않습니다',
    'Preparing — no money will be charged',
    '准备中 — 不会扣款',
    '準備中 — お金はかかりません',
    'En preparación — no se cobrará dinero',
    'Đang chuẩn bị — sẽ không trừ tiền',
    'En préparation — aucun paiement',
    'Em preparação — nenhum pagamento',
    'Готовится — деньги не спишутся',
    'Menyiapkan — tidak ada uang yang keluar'
  ],
  growthWrongHost: [
    'XAEA12 앱(xaea12.kedheon.com)에서 결제할 수 있습니다 — 이 화면에서는 돈이 나가지 않습니다',
    'Payment opens in the XAEA12 app (xaea12.kedheon.com) — nothing is charged on this screen.',
    '可在 XAEA12 应用（xaea12.kedheon.com）中付款 — 本页面不会扣款。',
    'XAEA12 アプリ（xaea12.kedheon.com）で支払えます — この画面ではお金はかかりません。',
    'El pago se abre en la app XAEA12 (xaea12.kedheon.com) — aquí no se cobra nada.',
    'Thanh toán mở trong ứng dụng XAEA12 (xaea12.kedheon.com) — màn hình này không trừ tiền.',
    'Le paiement s’ouvre dans l’app XAEA12 (xaea12.kedheon.com) — rien n’est débité ici.',
    'O pagamento abre no app XAEA12 (xaea12.kedheon.com) — nada é cobrado aqui.',
    'Оплата открывается в приложении XAEA12 (xaea12.kedheon.com) — здесь деньги не списываются.',
    'Pembayaran dibuka di aplikasi XAEA12 (xaea12.kedheon.com) — tidak ada tagihan di layar ini.'
  ],
  growthPayPending: [
    '지갑 심사 대기 중 — 준비 중, 돈은 나가지 않습니다',
    'Wallet review pending — preparing, no money will be charged',
    '钱包审核中 — 准备中，不会扣款',
    'ウォレット審査中 — 準備中、お金はかかりません',
    'Revisión de cartera pendiente — en preparación, no se cobra',
    'Đang chờ duyệt ví — đang chuẩn bị, chưa trừ tiền',
    'Examen du portefeuille en cours — préparation, aucun débit',
    'Revisão da carteira pendente — em preparação, sem cobrança',
    'Проверка кошелька — готовится, деньги не списываются',
    'Peninjauan dompet — menyiapkan, belum ada tagihan'
  ],
  growthLedgerPending: [
    '서버 원장 준비 중 — 돈은 나가지 않습니다',
    'Server ledger is not live yet — no money will be charged',
    '服务器账本准备中 — 不会扣款',
    'サーバー台帳の準備中 — お金はかかりません',
    'El registro del servidor aún no está listo — no se cobra',
    'Sổ cái máy chủ chưa sẵn sàng — chưa trừ tiền',
    'Le registre serveur n’est pas encore actif — aucun débit',
    'O registro do servidor ainda não está pronto — sem cobrança',
    'Серверный реестр ещё не готов — деньги не списываются',
    'Ledger server belum siap — belum ada tagihan'
  ],
  specialTitle: [
    '특별 범 확률표',
    'Special Beom odds',
    '特殊虎豹概率表',
    '特別トラの確率表',
    'Probabilidades de Beom especial',
    'Tỉ lệ Beom đặc biệt',
    'Probabilités des Beom spéciaux',
    'Chances de Beom especial',
    'Шансы особых Бомов',
    'Peluang Beom spesial'
  ],
  specialDesc: [
    '종 하나가 단계에 도달할 때 1회 추첨합니다. 시즌 정원이 차면 그 칸은 나오지 않습니다.',
    'One draw each time a species reaches a stage. Once a season quota is full, that slot yields nothing.',
    '每个种类达到一个阶段时抽一次。赛季名额满了，该栏就不再出现。',
    '1種が段階に到達するたびに1回抽選します。シーズン枠が埋まるとその欄は出ません。',
    'Un sorteo cada vez que una especie alcanza una etapa. Si el cupo de la temporada se llena, esa casilla no sale.',
    'Mỗi lần một loài đạt một mốc sẽ rút thăm một lần. Khi hết suất mùa, ô đó không còn xuất hiện.',
    'Un tirage à chaque étape atteinte par une espèce. Quand le quota de la saison est plein, cette case ne sort plus.',
    'Um sorteio a cada etapa alcançada por uma espécie. Com a cota da temporada cheia, essa casa não sai.',
    'Один розыгрыш при достижении этапа видом. Когда квота сезона исчерпана, этот столбец не выпадает.',
    'Satu undian setiap kali satu jenis mencapai tahap. Jika kuota musim penuh, kolom itu tidak muncul.'
  ],
  colStage: ['단계 도달', 'stage reached', '达到阶段', '到達段階', 'etapa', 'mốc đạt', 'étape', 'etapa', 'этап', 'tahap'],
  colNone: ['꽝', 'none', '未中', 'はずれ', 'nada', 'không', 'rien', 'nada', 'нет', 'kosong'],
  quotaLine: [
    '시즌 정원 · 붉은 범 {r}명 · 청색 호랑이 {b}명 (시즌마다 리셋)',
    'Season quotas — Red Beom {r}, Blue Tiger {b} (reset each season)',
    '赛季名额 · 赤虎 {r} 名、青虎 {b} 名（每赛季重置）',
    'シーズン枠 · 赤虎 {r}名 · 青虎 {b}名（シーズンごとにリセット）',
    'Cupos de temporada · Beom rojo {r}, Tigre azul {b} (se reinician cada temporada)',
    'Suất mùa · Beom đỏ {r}, Hổ xanh {b} (đặt lại mỗi mùa)',
    'Quotas de saison · Beom rouge {r}, Tigre bleu {b} (réinitialisés chaque saison)',
    'Cotas da temporada · Beom vermelho {r}, Tigre azul {b} (redefinidas por temporada)',
    'Квоты сезона · Красный Бом {r}, Синий тигр {b} (сброс каждый сезон)',
    'Kuota musim · Beom merah {r}, Macan biru {b} (atur ulang tiap musim)'
  ],
  specialLocal: [
    '서버 원장이 열리면 추첨이 시작됩니다 — 지금은 확률만 공개합니다.',
    'The draw starts once the server ledger is live — for now only the odds are published.',
    '服务器账本启用后开始抽选 — 目前只公开概率。',
    'サーバー台帳が有効になると抽選が始まります — 今は確率のみ公開します。',
    'El sorteo empieza cuando el registro del servidor esté activo — por ahora solo se publican las probabilidades.',
    'Việc rút thăm bắt đầu khi sổ cái máy chủ hoạt động — hiện chỉ công bố tỉ lệ.',
    'Le tirage commence quand le registre serveur est actif — pour l’instant seules les probabilités sont publiées.',
    'O sorteio começa quando o registro do servidor estiver ativo — por ora só as chances são publicadas.',
    'Розыгрыш начнётся, когда заработает серверный реестр — пока публикуются только шансы.',
    'Undian dimulai saat ledger server aktif — untuk sekarang hanya peluang yang dipublikasikan.'
  ],
  throneLine: [
    '왕좌(명예의 전당)는 실력으로만 오릅니다 — 조각·가속권으로는 오르지 않습니다.',
    'The throne (Hall of Fame) moves on skill only — shards and the pass never raise it.',
    '王座（名人堂）只靠实力上升 — 碎片与加速券不会提升。',
    '王座（殿堂）は実力でのみ上がります — 欠片・加速券では上がりません。',
    'El trono (Salón de la Fama) sube solo por habilidad — los fragmentos y el pase no lo suben.',
    'Ngai (Bảng danh vọng) chỉ tăng bằng kỹ năng — mảnh và vé không nâng được.',
    'Le trône (Hall of Fame) ne monte que par le talent — fragments et pass n’y changent rien.',
    'O trono (Hall da Fama) sobe apenas por habilidade — fragmentos e passe não o elevam.',
    'Трон (Зал славы) растёт только от мастерства — осколки и ускоритель его не поднимают.',
    'Takhta (Hall of Fame) naik hanya dari kemampuan — pecahan dan pas tidak menaikkannya.'
  ],
  shardNote: [
    '조각·도감은 무료 활동 기록입니다. 현금 교환·출금·토큰 전환이 보장되지 않습니다.',
    'Shards and the dex are free activity records. Cash exchange, withdrawal and token conversion are not guaranteed.',
    '碎片与图鉴是免费活动记录，不保证现金兑换、提现或代币转换。',
    '欠片・図鑑は無料の活動記録です。現金交換・出金・トークン変換は保証されません。',
    'Los fragmentos y el dex son registros de actividad gratuitos. No se garantiza cambio a efectivo, retiro ni conversión a tokens.',
    'Mảnh và sổ tay là ghi nhận hoạt động miễn phí. Không bảo đảm đổi tiền mặt, rút hay chuyển đổi token.',
    'Fragments et dex sont des relevés d’activité gratuits. Aucun échange en espèces, retrait ou conversion en jetons n’est garanti.',
    'Fragmentos e dex são registros de atividade gratuitos. Não há garantia de troca por dinheiro, saque ou conversão em tokens.',
    'Осколки и декс — бесплатная запись активности. Обмен на деньги, вывод и конвертация в токены не гарантируются.',
    'Pecahan dan dex adalah catatan aktivitas gratis. Tidak dijamin penukaran uang, penarikan, atau konversi token.'
  ],
  beomNote: [
    'BEOM은 생태계 내 활동 기여도를 나타내는 비금전적 포인트로, 현금 교환·출금·토큰 전환이 보장되지 않습니다.',
    'BEOM is a non-monetary point that shows your contribution inside the ecosystem. Cash exchange, withdrawal and token conversion are not guaranteed.',
    'BEOM 是表示生态内贡献度的非货币积分，不保证现金兑换、提现或代币转换。',
    'BEOM はエコシステム内の貢献度を示す非金銭的ポイントで、現金交換・出金・トークン変換は保証されません。',
    'BEOM es un punto no monetario que muestra tu contribución en el ecosistema. No se garantiza cambio a efectivo, retiro ni conversión a tokens.',
    'BEOM là điểm phi tiền tệ thể hiện đóng góp trong hệ sinh thái. Không bảo đảm đổi tiền mặt, rút hay chuyển đổi token.',
    'BEOM est un point non monétaire qui reflète votre contribution dans l’écosystème. Aucun échange en espèces, retrait ou conversion en jetons n’est garanti.',
    'BEOM é um ponto não monetário que mostra sua contribuição no ecossistema. Não há garantia de troca por dinheiro, saque ou conversão em tokens.',
    'BEOM — немонетарные баллы, показывающие вклад в экосистему. Обмен на деньги, вывод и конвертация в токены не гарантируются.',
    'BEOM adalah poin nonmoneter yang menunjukkan kontribusi Anda di ekosistem. Tidak dijamin penukaran uang, penarikan, atau konversi token.'
  ],
  toastNoShards: [
    '조각이 없습니다 — 한 판 플레이하면 쌓입니다',
    'No shards yet — play a hand to earn some',
    '还没有碎片 — 玩一局就会累积',
    '欠片がありません — 1局プレイすると貯まります',
    'Sin fragmentos — juega una mano para ganarlos',
    'Chưa có mảnh — chơi một ván để tích',
    'Aucun fragment — jouez une main pour en gagner',
    'Sem fragmentos — jogue uma mão para ganhar',
    'Осколков нет — сыграйте раздачу, чтобы получить',
    'Belum ada pecahan — main satu putaran untuk mendapat'
  ],
  toastInvested: [
    '{n}조각을 {name}에 넣었습니다',
    'Put {n} shards into {name}',
    '已把 {n} 碎片投入 {name}',
    '{n}欠片を{name}に入れました',
    'Has puesto {n} fragmentos en {name}',
    'Đã bỏ {n} mảnh vào {name}',
    '{n} fragments placés dans {name}',
    'Colocou {n} fragmentos em {name}',
    'Вложено {n} осколков в {name}',
    '{n} pecahan dimasukkan ke {name}'
  ],
  toastAward: [
    '{name} 획득!',
    'Got {name}!',
    '获得 {name}！',
    '{name} を獲得！',
    '¡Has conseguido {name}!',
    'Nhận được {name}!',
    '{name} obtenu !',
    'Você ganhou {name}!',
    'Получен {name}!',
    'Mendapat {name}!'
  ],
  toastCapped: [
    '오늘 조각 상한에 닿았습니다 — 내일 다시 쌓입니다',
    "Today's shard cap is reached — it refills tomorrow",
    '今日碎片上限已到 — 明天再累积',
    '本日の欠片上限に達しました — 明日また貯まります',
    'Límite diario alcanzado — se repone mañana',
    'Đã đạt hạn mức hôm nay — mai tích tiếp',
    'Plafond du jour atteint — de nouveau demain',
    'Limite diário atingido — volta amanhã',
    'Дневной лимит достигнут — снова завтра',
    'Batas harian tercapai — besok terisi lagi'
  ]
} satisfies Record<string, L10>;

export type DexKey = keyof typeof DEX_TEXT;

export function dexText(key: DexKey, lang: Lang): string {
  const tuple = DEX_TEXT[key];
  return tuple[LANG_INDEX[lang] ?? 1] || tuple[1];
}

/** `{n}` 같은 자리표시자 채우기 */
export function fill(text: string, vars: Record<string, string | number>): string {
  let out = text;
  for (const [key, value] of Object.entries(vars)) {
    out = out.split(`{${key}}`).join(String(value));
  }
  return out;
}

/** 종 이름 — 표기 언어가 있으면 그 언어, 없으면 영어(고유명사처럼 쓴다) */
export function speciesNameOf(
  species: { ko: string; en: string; zh: string; ja: string },
  lang: Lang
): string {
  if (lang === 'KR') return species.ko;
  if (lang === 'CN') return species.zh;
  if (lang === 'JP') return species.ja;
  return species.en;
}
