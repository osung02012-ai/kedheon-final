/* ------------------------------------------------------------------
 * Hangang — 💬 팬심방 시드 가이드 (빈 방 안내)
 *
 *  · 글 수 0인 방에 'Hangang 공식 가이드' 카드 1~2장을 보여 준다.
 *    처음 들어온 해외 팬·여행객이 빈 화면 대신 바로 쓸 수 있는 정보를 만난다.
 *  · DB에 글을 심지 않는다 — 이 앱은 '그 방의 첫 글을 쓴 사람이 방장'이 되므로
 *    시드 글을 넣으면 가짜 방장·가짜 후기가 생긴다. 그래서 화면 레이어로만 얹고,
 *    글 수·방장·유입 집계에는 잡히지 않는다(방장 자리는 실제 사용자 몫).
 *  · 내용은 판매·광고가 아니라 공식 안내 성격의 실용 팁만 담는다.
 *    (2026-12 기준 확인: 기후동행카드 단기권 요금 · 공항철도 운임 · NOL World 인증/결제)
 *  · 10-tuple order: KR EN CN JP ES VN FR PT RU ID
 * ------------------------------------------------------------------ */

import type { L10 } from './i18n';
import type { FanTopic } from './fanroom';

export interface FanGuide {
  id: string;
  title: L10;
  body: L10;
}

export const FAN_GUIDE_LABEL = {
  title: [
    'Hangang 공식 가이드', 'Hangang official guide', 'Hangang 官方指南', 'Hangang 公式ガイド',
    'Guía oficial de Hangang', 'Hướng dẫn chính thức Hangang', 'Guide officiel Hangang',
    'Guia oficial do Hangang', 'Официальный гид Hangang', 'Panduan resmi Hangang'
  ],
  note: [
    '아직 글이 없는 방입니다. 아래는 Hangang이 준비한 공식 팁이고, 첫 글을 남기면 이 방의 방장이 됩니다.',
    'This room is still empty. The tips below are Hangang’s official notes — post first and you become the host.',
    '这个房间还没有帖子，下面是 Hangang 准备的官方贴士。发布第一篇，你就成为房主。',
    'まだ投稿のない部屋です。下はHangangが用意した公式ヒントで、最初に投稿するとこの部屋のオーナーになります。',
    'Esta sala aún está vacía. Los consejos de abajo son notas oficiales de Hangang: publica primero y serás el anfitrión.',
    'Phòng chưa có bài. Gợi ý dưới đây là ghi chú chính thức của Hangang — đăng đầu tiên bạn sẽ là chủ phòng.',
    'Cette salle est vide. Les conseils ci-dessous sont des notes officielles de Hangang : publiez le premier et vous devenez hôte.',
    'Esta sala ainda está vazia. As dicas abaixo são notas oficiais do Hangang — publique primeiro e você será o anfitrião.',
    'В комнате пока пусто. Ниже — официальные советы Hangang: напишите первым и станете хозяином комнаты.',
    'Ruangan ini masih kosong. Tips di bawah adalah catatan resmi Hangang — posting pertama dan Anda jadi tuan rumah.'
  ]
} satisfies Record<string, L10>;

export const FAN_GUIDES: Record<FanTopic, FanGuide[]> = {
  kpop: [
    {
      id: 'kpop-booking',
      title: [
        '공연 예매·수령', 'Booking & pickup', '购票与取票', '予約と受け取り', 'Reserva y recogida',
        'Đặt & nhận vé', 'Réservation et retrait', 'Reserva e retirada', 'Бронь и получение', 'Pesan & ambil tiket'
      ],
      body: [
        '해외 팬은 NOL World(구 인터파크 글로벌, world.nol.com)에서 예매해요. ‘Verified Member Only’ 공연은 판매 1~2일 전까지 여권·얼굴 인증을 끝내 두고, 결제는 한국 밖에서 발급한 카드로만 됩니다.',
        'International fans book on NOL World (formerly Interpark Global, world.nol.com). For ‘Verified Member Only’ shows, finish the passport and face check 1–2 days before the sale, and pay with a card issued outside Korea.',
        '海外粉丝在 NOL World（原 Interpark Global，world.nol.com）购票。标有“Verified Member Only”的演出，请在开售前 1~2 天完成护照与人脸认证；付款仅限韩国以外发行的银行卡。',
        '海外ファンは NOL World（旧 Interpark Global、world.nol.com）で予約します。「Verified Member Only」の公演は販売開始の1〜2日前までにパスポートと顔の認証を済ませ、支払いは韓国国外発行のカードのみです。',
        'Los fans internacionales reservan en NOL World (antes Interpark Global, world.nol.com). En los espectáculos «Verified Member Only», completa la verificación de pasaporte y rostro 1–2 días antes de la venta y paga con una tarjeta emitida fuera de Corea.',
        'Fan quốc tế đặt vé trên NOL World (trước là Interpark Global, world.nol.com). Với show “Verified Member Only”, hãy xác minh hộ chiếu và khuôn mặt trước ngày mở bán 1–2 ngày, và chỉ thanh toán bằng thẻ phát hành ngoài Hàn Quốc.',
        'Les fans étrangers réservent sur NOL World (ex-Interpark Global, world.nol.com). Pour les spectacles « Verified Member Only », faites vérifier passeport et visage 1 à 2 jours avant la vente, et payez avec une carte émise hors de Corée.',
        'Fãs estrangeiros reservam no NOL World (ex-Interpark Global, world.nol.com). Nos shows “Verified Member Only”, conclua a verificação de passaporte e rosto 1–2 dias antes da venda e pague com cartão emitido fora da Coreia.',
        'Иностранные фанаты бронируют на NOL World (бывший Interpark Global, world.nol.com). Для спектаклей «Verified Member Only» пройдите проверку паспорта и лица за 1–2 дня до продажи, а оплачивайте картой, выпущенной вне Кореи.',
        'Penggemar luar negeri memesan di NOL World (dulu Interpark Global, world.nol.com). Untuk pertunjukan “Verified Member Only”, selesaikan verifikasi paspor dan wajah 1–2 hari sebelum penjualan, dan bayar dengan kartu terbitan luar Korea.'
      ]
    },
    {
      id: 'kpop-showday',
      title: [
        '공연 당일', 'Show day', '演出当天', '公演当日', 'Día del show',
        'Ngày diễn', 'Jour du show', 'Dia do show', 'День концерта', 'Hari pertunjukan'
      ],
      body: [
        '티켓 현장 수령은 공연 당일, 시작 1시간 전부터예요. 예매번호와 여권을 챙기고 응원봉은 미리 충전하세요. 잠실·고척은 행사가 겹치면 지하철이 아주 붐빕니다.',
        'On-site ticket pickup opens on the show day, one hour before the start. Bring your booking number and passport, and charge your light stick in advance. Jamsil and Gocheok get very crowded when events overlap.',
        '现场取票只在演出当天、开演前 1 小时开始。请带上预约号和护照，并提前给应援棒充电。蚕室、高尺一带活动重叠时地铁非常拥挤。',
        '当日のチケット受け取りは公演当日、開演1時間前からです。予約番号とパスポートを持ち、ペンライトは充電しておきましょう。蚕室・高尺はイベントが重なると地下鉄が大変混みます。',
        'La recogida en taquilla abre el mismo día del show, una hora antes. Lleva tu número de reserva y el pasaporte, y carga el light stick con antelación. Jamsil y Gocheok se llenan mucho cuando coinciden eventos.',
        'Nhận vé tại quầy chỉ vào ngày diễn, từ 1 giờ trước giờ bắt đầu. Mang theo mã đặt vé và hộ chiếu, sạc sẵn lightstick. Jamsil và Gocheok rất đông khi có nhiều sự kiện trùng nhau.',
        'Le retrait au guichet se fait le jour du spectacle, une heure avant le début. Prenez votre numéro de réservation et votre passeport, et chargez votre light stick à l’avance. Jamsil et Gocheok sont très bondés quand les événements se chevauchent.',
        'A retirada no guichê acontece no dia do show, uma hora antes do início. Leve o número da reserva e o passaporte, e carregue o light stick antes. Jamsil e Gocheok ficam muito cheios quando os eventos coincidem.',
        'Выдача билетов в кассе — только в день концерта, за час до начала. Возьмите номер брони и паспорт, а лайтстик зарядите заранее. В Чамсиле и Кочхоке метро очень переполнено, когда события совпадают.',
        'Ambil tiket di lokasi hanya pada hari pertunjukan, satu jam sebelum mulai. Bawa nomor pesanan dan paspor, dan cas light stick lebih dulu. Jamsil dan Gocheok sangat padat saat acara bertumpuk.'
      ]
    }
  ],

  beauty: [
    {
      id: 'beauty-taxfree',
      title: [
        '세금환불·드럭스토어', 'Tax refund & drugstores', '退税与美妆店', '免税還付・ドラッグストア',
        'Devolución de IVA', 'Hoàn thuế & cửa hàng', 'Détaxe et boutiques', 'Restituição de imposto',
        'Такс-фри и магазины', 'Refund pajak & toko'
      ],
      body: [
        '올리브영 같은 드럭스토어는 여권만 있으면 매장에서 바로 세금환불을 받을 수 있어요(1회 최소 금액 있음). 계산 전에 계산대의 ‘Tax refund’ 안내를 확인하세요.',
        'At drugstores like Olive Young you can get an immediate tax refund at the counter with your passport (a minimum per purchase applies). Check the ‘Tax refund’ sign before you pay.',
        '在 Olive Young 等美妆店，出示护照即可在店内即时退税（每次有最低金额）。结账前先看一下收银台的 “Tax refund” 标识。',
        'OLIVE YOUNG などのドラッグストアは、パスポートを見せればレジで即時免税還付が受けられます（1回あたり最低金額あり）。支払う前に「Tax refund」の表示を確認しましょう。',
        'En tiendas como Olive Young puedes obtener la devolución del IVA al momento en caja con el pasaporte (hay un mínimo por compra). Revisa el cartel «Tax refund» antes de pagar.',
        'Ở các cửa hàng như Olive Young, chỉ cần hộ chiếu là được hoàn thuế ngay tại quầy (có mức tối thiểu mỗi lần). Xem biển “Tax refund” trước khi thanh toán.',
        'Dans les drugstores comme Olive Young, le passeport suffit pour une détaxe immédiate en caisse (un minimum par achat s’applique). Repérez le panneau « Tax refund » avant de payer.',
        'Em lojas como a Olive Young, o passaporte basta para restituição imediata do imposto no caixa (há um valor mínimo por compra). Procure a placa “Tax refund” antes de pagar.',
        'В магазинах вроде Olive Young такс-фри оформляют сразу на кассе по паспорту (есть минимальная сумма за покупку). Проверьте табличку «Tax refund» до оплаты.',
        'Di toko seperti Olive Young, tunjukkan paspor untuk refund pajak langsung di kasir (ada nilai minimum per transaksi). Cek tanda “Tax refund” sebelum membayar.'
      ]
    },
    {
      id: 'beauty-booking',
      title: [
        '예약·시술 전 확인', 'Booking & before a treatment', '预约与术前确认', '予約と施術前の確認',
        'Reserva y antes del tratamiento', 'Đặt chỗ & trước khi làm', 'Réservation et avant un soin',
        'Reserva e antes do procedimento', 'Запись и перед процедурой', 'Pesan & sebelum perawatan'
      ],
      body: [
        '피부과·네일·헤어는 전화 대신 카카오톡 채널이나 인스타그램 DM으로 예약하면 영어로도 수월해요. 시술 전에는 알레르기와 임신 여부를 꼭 알리세요.',
        'For skin clinics, nails or hair, book through the shop’s KakaoTalk channel or Instagram DM instead of calling — English works better there. Always mention allergies and pregnancy before a treatment.',
        '皮肤科、美甲、美发用店家的 KakaoTalk 频道或 Instagram 私信预约，比打电话更顺利，用英语也能沟通。做项目前一定要说明过敏和怀孕情况。',
        '皮膚科・ネイル・ヘアは電話ではなくカカオトークのチャンネルやInstagramのDMで予約すると英語でもスムーズです。施術前にアレルギーと妊娠の有無を必ず伝えましょう。',
        'Para dermatología, uñas o peluquería, reserva por el canal de KakaoTalk o por DM de Instagram en vez de llamar: en inglés funciona mejor. Menciona siempre alergias y embarazo antes del tratamiento.',
        'Với da liễu, nail hay tóc, hãy đặt qua kênh KakaoTalk hoặc DM Instagram thay vì gọi điện — tiếng Anh dễ hơn. Luôn báo dị ứng và mang thai trước khi làm.',
        'Pour la dermatologie, les ongles ou les cheveux, réservez via le canal KakaoTalk ou en DM Instagram plutôt que par téléphone : l’anglais y passe mieux. Signalez toujours allergies et grossesse avant un soin.',
        'Para dermatologia, unhas ou cabelo, reserve pelo canal de KakaoTalk ou DM do Instagram em vez de ligar — o inglês funciona melhor. Sempre informe alergias e gravidez antes do procedimento.',
        'В клиники кожи, на ногти или в парикмахерскую записывайтесь через канал KakaoTalk или директ Instagram, а не по телефону — на английском так проще. Перед процедурой обязательно сообщите об аллергии и беременности.',
        'Untuk klinik kulit, kuku, atau rambut, pesan lewat kanal KakaoTalk atau DM Instagram daripada menelepon — bahasa Inggris lebih lancar. Selalu sebutkan alergi dan kehamilan sebelum perawatan.'
      ]
    }
  ],

  film: [
    {
      id: 'film-ticket',
      title: [
        '영화관 예매', 'Cinema tickets', '电影院购票', '映画館のチケット', 'Entradas de cine',
        'Vé rạp phim', 'Billets de cinéma', 'Ingressos de cinema', 'Билеты в кино', 'Tiket bioskop'
      ],
      body: [
        'CGV·롯데시네마 앱은 예매에 한국 휴대폰 번호가 필요해요. 외국인은 현장 키오스크(영어 지원)나 매표소에서 여권으로 표를 사면 됩니다.',
        'The CGV and Lotte Cinema apps ask for a Korean mobile number. Visitors can buy at the kiosk (English available) or the box office with a passport.',
        'CGV、乐天影院的 App 购票需要韩国手机号。外国游客可在现场自助机（支持英文）或售票窗口用护照购票。',
        'CGV・ロッテシネマのアプリ予約には韓国の携帯番号が必要です。旅行者は現地のキオスク（英語対応）や窓口でパスポートで購入できます。',
        'Las apps de CGV y Lotte Cinema piden un número de móvil coreano. Los visitantes pueden comprar en el kiosco (con inglés) o en taquilla con el pasaporte.',
        'Ứng dụng CGV và Lotte Cinema yêu cầu số điện thoại Hàn Quốc. Du khách có thể mua ở ki-ốt (có tiếng Anh) hoặc quầy vé bằng hộ chiếu.',
        'Les apps CGV et Lotte Cinema demandent un numéro de mobile coréen. Les visiteurs achètent au kiosque (interface anglaise) ou au guichet avec le passeport.',
        'Os apps da CGV e Lotte Cinema pedem um celular coreano. Visitantes compram no totem (com inglês) ou na bilheteria com o passaporte.',
        'Приложения CGV и Lotte Cinema требуют корейский номер телефона. Иностранцы покупают билет в киоске (есть английский) или в кассе по паспорту.',
        'Aplikasi CGV dan Lotte Cinema meminta nomor ponsel Korea. Pengunjung bisa membeli di kios (tersedia bahasa Inggris) atau loket dengan paspor.'
      ]
    },
    {
      id: 'film-subtitle',
      title: [
        '영어 자막 확인', 'Check for English subtitles', '确认英文字幕', '英語字幕の確認',
        'Comprueba los subtítulos', 'Kiểm tra phụ đề', 'Vérifier les sous-titres', 'Confira as legendas',
        'Проверьте субтитры', 'Cek subtitel'
      ],
      body: [
        '한국영화는 영어 자막이 없는 상영이 많아요. 상영관 정보의 ‘English subtitle’ 표시를 확인하거나, 자막 상영이 있는 영화제·아트하우스 극장을 노려 보세요.',
        'Many Korean films screen without English subtitles. Look for an ‘English subtitle’ note in the listing, or try a film festival or arthouse cinema that offers subtitled screenings.',
        '很多韩国电影的场次没有英文字幕。请确认场次信息里的“English subtitle”标注，或选择有字幕场的电影节、艺术影院。',
        '韓国映画は英語字幕なしの上映が多いです。上映情報の「English subtitle」表記を確認するか、字幕上映のある映画祭・アート系劇場を狙いましょう。',
        'Muchas películas coreanas se proyectan sin subtítulos en inglés. Busca la nota «English subtitle» en la cartelera o prueba un festival o cine de arte con pases subtitulados.',
        'Nhiều phim Hàn chiếu không có phụ đề tiếng Anh. Hãy tìm ghi chú “English subtitle” trong lịch chiếu, hoặc chọn liên hoan phim hay rạp nghệ thuật có suất phụ đề.',
        'Beaucoup de films coréens sortent sans sous-titres anglais. Cherchez la mention « English subtitle » dans la séance, ou visez un festival ou un cinéma d’art proposant des séances sous-titrées.',
        'Muitos filmes coreanos passam sem legendas em inglês. Veja a marcação “English subtitle” na sessão ou tente um festival ou cinema de arte com sessões legendadas.',
        'Многие корейские фильмы идут без английских субтитров. Ищите пометку «English subtitle» в расписании или выбирайте фестиваль либо арт-кинотеатр с субтитрами.',
        'Banyak film Korea diputar tanpa subtitel Inggris. Cari keterangan “English subtitle” di jadwal, atau coba festival film atau bioskop seni dengan sesi bersubtitel.'
      ]
    }
  ],

  drama: [
    {
      id: 'drama-location',
      title: [
        '촬영지 예절', 'At filming locations', '拍摄地礼仪', 'ロケ地でのマナー', 'En los lugares de rodaje',
        'Ở bối cảnh quay', 'Sur les lieux de tournage', 'Nos locais de gravação', 'На местах съёмок', 'Di lokasi syuting'
      ],
      body: [
        '북촌·남산골한옥마을 같은 촬영지는 실제 주민이 사는 동네예요. 낮은 목소리로 다니고, 주택 출입문 앞에서는 사진을 빠르게 찍고 비켜 주세요.',
        'Locations like Bukchon and Namsangol are real neighbourhoods. Keep your voice low, and take photos quickly and step aside in front of people’s gates.',
        '北村、南山谷韩屋村等拍摄地是居民真实生活的街区。请放低声音，在住宅门口快速拍完就让开。',
        '北村や南山谷韓屋村などのロケ地は、実際に住民が暮らす街です。声をひかえ、住宅の門の前では手早く撮って場所をあけましょう。',
        'Lugares como Bukchon o Namsangol son barrios reales. Habla bajo y, frente a las puertas de las casas, haz la foto rápido y apártate.',
        'Bukchon hay Namsangol là khu dân cư thật. Hãy nói nhỏ, chụp ảnh nhanh và tránh sang một bên trước cổng nhà dân.',
        'Bukchon ou Namsangol sont de vrais quartiers habités. Parlez bas et, devant les portails des maisons, prenez la photo vite puis écartez-vous.',
        'Bukchon e Namsangol são bairros reais. Fale baixo e, na frente dos portões das casas, tire a foto rápido e saia do caminho.',
        'Пукчхон и Намсанголь — жилые кварталы. Говорите тише, а у ворот домов фотографируйте быстро и отходите в сторону.',
        'Bukchon dan Namsangol adalah permukiman nyata. Bicara pelan, dan di depan gerbang rumah ambil foto cepat lalu minggir.'
      ]
    },
    {
      id: 'drama-popup',
      title: [
        '팝업스토어·굿즈', 'Pop-ups & goods', '快闪店与周边', 'ポップアップとグッズ', 'Pop-ups y merchandising',
        'Pop-up & goods', 'Pop-ups et produits', 'Pop-ups e produtos', 'Поп-апы и мерч', 'Pop-up & merchandise'
      ],
      body: [
        '드라마·아이돌 팝업스토어는 대부분 사전 예약제예요. 오픈 공지는 브랜드 인스타그램에 먼저 뜨니, 방문 전에 예약 링크와 운영 시간을 확인하세요.',
        'Most drama and idol pop-ups run on timed reservations. Announcements appear first on the brand’s Instagram, so check the booking link and opening hours before you go.',
        '电视剧、偶像快闪店大多需要提前预约。开放消息会先发在品牌 Instagram 上，出发前请确认预约链接和营业时间。',
        'ドラマやアイドルのポップアップは事前予約制がほとんどです。告知はブランドのInstagramに先に出るので、行く前に予約リンクと営業時間を確認しましょう。',
        'Casi todos los pop-ups de dramas e ídolos funcionan con reserva por franjas. Los anuncios salen primero en el Instagram de la marca: revisa el enlace y el horario antes de ir.',
        'Hầu hết pop-up của phim và idol đều đặt chỗ theo khung giờ. Thông báo đăng trước trên Instagram của thương hiệu, nên hãy kiểm tra link đặt chỗ và giờ mở cửa trước khi đến.',
        'La plupart des pop-ups de dramas et d’idols fonctionnent sur réservation horaire. Les annonces sortent d’abord sur l’Instagram de la marque : vérifiez le lien et les horaires avant d’y aller.',
        'Quase todos os pop-ups de dramas e ídolos usam reserva por horário. Os anúncios saem primeiro no Instagram da marca: confira o link e o horário antes de ir.',
        'Почти все поп-апы по дорамам и айдолам работают по записи на время. Анонсы появляются сначала в Instagram бренда — проверьте ссылку и часы до визита.',
        'Hampir semua pop-up drama dan idol memakai reservasi per jam. Pengumuman muncul dulu di Instagram brand, jadi cek tautan pesanan dan jam buka sebelum pergi.'
      ]
    }
  ],

  food: [
    {
      id: 'food-queue',
      title: [
        '대기·예약', 'Queues & reservations', '排队与预约', '待ちと予約', 'Colas y reservas',
        'Xếp hàng & đặt bàn', 'File et réservation', 'Fila e reserva', 'Очередь и бронь', 'Antrean & reservasi'
      ],
      body: [
        '웨이팅이 있는 맛집은 캐치테이블 같은 예약 앱이나 매장 앞 키오스크에서 대기 등록을 해요. 점심은 11시 30분 전, 저녁은 5시 전에 들어가면 기다림이 짧습니다.',
        'Popular places use booking apps like CatchTable or a queue kiosk at the door. Going in before 11:30 for lunch or before 5 pm for dinner keeps the wait short.',
        '需要排队的餐厅可用 CatchTable 等预约 App，或在门口自助机登记等位。午餐 11:30 前、晚餐 5 点前入店，等待时间更短。',
        '行列店は CatchTable などの予約アプリか、店頭のキオスクで順番待ちを登録します。昼は11時30分前、夜は5時前に入ると待ち時間が短くなります。',
        'Los sitios con cola usan apps como CatchTable o un tótem de espera en la puerta. Entrar antes de las 11:30 para comer o antes de las 17:00 para cenar reduce la espera.',
        'Quán đông khách dùng app như CatchTable hoặc ki-ốt lấy số ở cửa. Vào trước 11:30 cho bữa trưa hoặc trước 17:00 cho bữa tối sẽ ít phải chờ.',
        'Les adresses prisées utilisent des apps comme CatchTable ou une borne de file à l’entrée. Arriver avant 11 h 30 le midi ou avant 17 h le soir réduit l’attente.',
        'Lugares concorridos usam apps como o CatchTable ou um totem de fila na porta. Entrar antes das 11h30 no almoço ou antes das 17h no jantar reduz a espera.',
        'В популярных местах записываются в очередь через приложение вроде CatchTable или киоск у входа. Если прийти до 11:30 на обед или до 17:00 на ужин, ждать меньше.',
        'Tempat ramai memakai aplikasi seperti CatchTable atau kios antrean di pintu. Masuk sebelum 11.30 untuk makan siang atau sebelum 17.00 untuk makan malam membuat antrean lebih singkat.'
      ]
    },
    {
      id: 'food-manner',
      title: [
        '식당 이용 매너', 'Restaurant basics', '餐厅礼仪', '食堂でのマナー', 'Básicos en restaurantes',
        'Cách dùng bữa', 'Au restaurant', 'No restaurante', 'В ресторане', 'Etika di restoran'
      ],
      body: [
        '작은 노포는 현금만 받는 곳이 있어요. 물과 반찬은 보통 무료이고 계산은 카운터에서 합니다. 덜 맵게 달라고 하면 대부분 맞춰 줍니다.',
        'Small old-school places may take cash only. Water and side dishes are usually free, and you pay at the counter. Asking for ‘less spicy’ usually works.',
        '小店有时只收现金。水和配菜通常免费，结账在收银台。说“不要太辣”一般都会照做。',
        '小さな老舗は現金のみの店があります。水とおかずは通常無料で、会計はレジでします。「辛くしないで」と頼めば大抵対応してくれます。',
        'Los locales pequeños a veces solo aceptan efectivo. El agua y los acompañamientos suelen ser gratis y se paga en el mostrador. Pedir «menos picante» casi siempre funciona.',
        'Quán nhỏ kiểu cũ có thể chỉ nhận tiền mặt. Nước và món phụ thường miễn phí, thanh toán ở quầy. Nhờ “bớt cay” hầu như đều được.',
        'Les petits établissements peuvent n’accepter que les espèces. L’eau et les accompagnements sont souvent gratuits et l’on paie au comptoir. Demander « moins épicé » marche presque toujours.',
        'Lugares pequenos e antigos podem aceitar só dinheiro. Água e acompanhamentos costumam ser grátis e o pagamento é no balcão. Pedir “menos picante” quase sempre funciona.',
        'В маленьких старых заведениях иногда принимают только наличные. Вода и закуски обычно бесплатны, платят на кассе. Просьбу «поменьше остроты» почти всегда выполняют.',
        'Tempat kecil dan lawas kadang hanya menerima tunai. Air dan lauk biasanya gratis, dan bayar di kasir. Minta “tidak terlalu pedas” hampir selalu dituruti.'
      ]
    }
  ],

  travel: [
    {
      id: 'travel-arex',
      title: [
        '공항철도 요금', 'Airport rail fares', '机场铁路票价', '空港鉄道の運賃', 'Tarifas del tren al aeropuerto',
        'Giá tàu sân bay', 'Tarifs du train aéroport', 'Tarifas do trem do aeroporto', 'Тарифы аэроэкспресса', 'Tarif kereta bandara'
      ],
      body: [
        '공항철도 일반열차는 교통카드로 인천공항 T1 4,750원·T2 5,350원, 서울역까지 약 59~66분이에요. 직통열차는 13,000원·43분으로 지정 좌석입니다.',
        'On the all-stop Airport Railroad, a transit card costs ₩4,750 to T1 and ₩5,350 to T2, reaching Seoul Station in about 59–66 minutes. The express is ₩13,000, 43 minutes, with a reserved seat.',
        '机场铁路普通列车用交通卡到仁川机场 T1 4,750 韩元、T2 5,350 韩元，到首尔站约 59~66 分钟。直达列车 13,000 韩元、43 分钟，对号入座。',
        '空港鉄道の一般列車は交通カードで仁川空港T1まで4,750ウォン・T2まで5,350ウォン、ソウル駅まで約59〜66分です。直通列車は13,000ウォン・43分で座席指定です。',
        'En el tren parador del Airport Railroad, con tarjeta de transporte cuesta 4.750 ₩ a T1 y 5.350 ₩ a T2, y llega a Seúl en 59–66 min. El expreso cuesta 13.000 ₩, tarda 43 min y tiene asiento reservado.',
        'Tàu thường của Airport Railroad dùng thẻ giao thông: 4.750 KRW đến T1, 5.350 KRW đến T2, tới ga Seoul khoảng 59–66 phút. Tàu thẳng 13.000 KRW, 43 phút, có ghế chỉ định.',
        'Sur le train omnibus de l’Airport Railroad, la carte de transport coûte 4 750 ₩ jusqu’à T1 et 5 350 ₩ jusqu’à T2, pour Séoul en 59 à 66 min. L’express coûte 13 000 ₩, met 43 min et a une place assignée.',
        'No trem parador do Airport Railroad, o cartão de transporte custa ₩4.750 até T1 e ₩5.350 até T2, chegando a Seul em 59–66 min. O expresso custa ₩13.000, leva 43 min e tem assento marcado.',
        'В обычном поезде Airport Railroad по транспортной карте — 4 750 вон до T1 и 5 350 вон до T2, до Сеульского вокзала 59–66 минут. Экспресс — 13 000 вон, 43 минуты, с местом по билету.',
        'Di kereta biasa Airport Railroad, dengan kartu transportasi biayanya ₩4.750 ke T1 dan ₩5.350 ke T2, sampai Stasiun Seoul sekitar 59–66 menit. Kereta ekspres ₩13.000, 43 menit, dengan kursi bernomor.'
      ]
    },
    {
      id: 'travel-climate',
      title: [
        '기후동행카드 단기권', 'Climate Card short pass', '气候同行卡短期券', '気候同行カード短期券',
        'Pase corto Climate Card', 'Thẻ Climate ngắn hạn', 'Climate Card courte durée', 'Climate Card curto',
        'Climate Card на дни', 'Climate Card jangka pendek'
      ],
      body: [
        '서울에 1~7일 머문다면 기후동행카드 단기권(1일 5,000원~7일 20,000원)이 지하철·서울 버스 무제한이에요. 신분당선·GTX는 제외되고 인천공항 T1·T2에서는 내리기만 됩니다.',
        'For 1–7 days in Seoul, the Climate Card short pass (₩5,000 for one day up to ₩20,000 for seven) gives unlimited subway and Seoul bus rides. Sinbundang Line and GTX are excluded, and at Incheon T1/T2 you can only exit.',
        '在首尔停留 1~7 天，气候同行卡短期券（1 日 5,000 韩元至 7 日 20,000 韩元）可无限乘坐地铁和首尔公交。新盆唐线、GTX 除外，在仁川机场 T1·T2 只能出站。',
        'ソウルに1〜7日滞在するなら、気候同行カード短期券（1日5,000ウォン〜7日20,000ウォン）で地下鉄とソウル市内バスが乗り放題です。新盆唐線・GTXは対象外で、仁川空港T1・T2では降車のみできます。',
        'Si estás 1–7 días en Seúl, el pase corto Climate Card (5.000 ₩ un día, 20.000 ₩ siete) permite metro y buses de Seúl ilimitados. Quedan fuera Sinbundang y GTX, y en Incheon T1/T2 solo se puede salir.',
        'Nếu ở Seoul 1–7 ngày, thẻ Climate Card ngắn hạn (5.000 KRW/1 ngày đến 20.000 KRW/7 ngày) cho đi metro và xe buýt Seoul không giới hạn. Tuyến Sinbundang và GTX không áp dụng; ở Incheon T1/T2 chỉ được ra.',
        'Pour 1 à 7 jours à Séoul, le Climate Card courte durée (5 000 ₩ la journée, 20 000 ₩ les sept) offre métro et bus de Séoul en illimité. Sinbundang et GTX sont exclus, et à Incheon T1/T2 on ne peut que sortir.',
        'Para 1–7 dias em Seul, o Climate Card curto (₩5.000 por um dia, ₩20.000 por sete) dá metrô e ônibus de Seul ilimitados. Sinbundang e GTX ficam de fora, e em Incheon T1/T2 só é possível sair.',
        'Если вы в Сеуле 1–7 дней, короткий Climate Card (5 000 вон за день, 20 000 вон за семь) даёт неограниченный метро и сеульские автобусы. Линия Синбундан и GTX не входят, а на Incheon T1/T2 можно только выйти.',
        'Untuk 1–7 hari di Seoul, Climate Card jangka pendek (₩5.000 sehari sampai ₩20.000 tujuh hari) memberi metro dan bus Seoul tanpa batas. Sinbundang dan GTX tidak termasuk, dan di Incheon T1/T2 hanya bisa keluar.'
      ]
    }
  ],

  free: [
    {
      id: 'free-hotline',
      title: [
        '1330·긴급전화', '1330 & emergency numbers', '1330 与紧急电话', '1330・緊急電話',
        '1330 y emergencias', '1330 & số khẩn cấp', '1330 et urgences', '1330 e emergências',
        '1330 и экстренные номера', '1330 & nomor darurat'
      ],
      body: [
        '급할 때 1330(관광통역안내, 24시간·10개 언어)으로 전화하면 통역을 연결해 줍니다. 긴급 상황은 112(경찰), 119(구급·소방)입니다.',
        'Call 1330 (Tourism Interpretation Service, 24 hours, 10 languages) for live interpretation when you need help. For emergencies dial 112 (police) or 119 (ambulance and fire).',
        '需要时拨打 1330（旅游翻译咨询，24 小时、10 种语言）可接通口译。紧急情况拨 112（警察）、119（急救与消防）。',
        '困ったときは1330（観光通訳案内、24時間・10言語）に電話すれば通訳がつながります。緊急時は112（警察）、119（救急・消防）です。',
        'Llama al 1330 (información turística con interpretación, 24 h, 10 idiomas) para que te conecten con un intérprete. En emergencias marca 112 (policía) o 119 (ambulancia y bomberos).',
        'Khi cần, gọi 1330 (tổng đài phiên dịch du lịch, 24 giờ, 10 ngôn ngữ) để được nối phiên dịch. Trường hợp khẩn cấp gọi 112 (cảnh sát) hoặc 119 (cấp cứu, cứu hỏa).',
        'Appelez le 1330 (interprétation touristique, 24 h, 10 langues) pour être mis en relation avec un interprète. En urgence : 112 (police) ou 119 (secours, pompiers).',
        'Ligue para o 1330 (interpretação turística, 24 h, 10 idiomas) para falar com um intérprete. Em emergência, 112 (polícia) ou 119 (ambulância e bombeiros).',
        'Звоните 1330 (туристическая служба перевода, круглосуточно, 10 языков) — соединят с переводчиком. В экстренном случае — 112 (полиция) или 119 (скорая и пожарные).',
        'Telepon 1330 (layanan penerjemah wisata, 24 jam, 10 bahasa) untuk tersambung ke penerjemah. Untuk darurat, 112 (polisi) atau 119 (ambulans dan pemadam).'
      ]
    },
    {
      id: 'free-wifi',
      title: [
        '와이파이·분리수거', 'Wi-Fi & recycling', 'Wi-Fi 与垃圾分类', 'Wi-Fiとゴミ分別', 'Wi-Fi y reciclaje',
        'Wi-Fi & phân loại rác', 'Wi-Fi et tri', 'Wi-Fi e reciclagem', 'Wi-Fi и сортировка', 'Wi-Fi & pilah sampah'
      ],
      body: [
        '카페·편의점·지하철역 와이파이는 대부분 무료지만 로그인 화면이 뜨는 곳도 있어요. 쓰레기는 일반·재활용·음식물로 나눠 버려야 합니다.',
        'Wi-Fi in cafés, convenience stores and subway stations is mostly free, though some show a login page. Rubbish must be sorted into general, recyclable and food waste.',
        '咖啡店、便利店、地铁站的 Wi-Fi 大多免费，但有些会跳出登录页。垃圾要分为一般、可回收和厨余。',
        'カフェ・コンビニ・駅のWi-Fiはほぼ無料ですが、ログイン画面が出る所もあります。ゴミは一般・リサイクル・生ごみに分けて捨てます。',
        'El Wi-Fi en cafés, tiendas y estaciones suele ser gratis, aunque algunos piden iniciar sesión. La basura se separa en general, reciclable y restos de comida.',
        'Wi-Fi ở quán cà phê, cửa hàng tiện lợi và ga tàu hầu như miễn phí, nhưng có nơi hiện trang đăng nhập. Rác phải phân loại thành rác thường, tái chế và thức ăn thừa.',
        'Le Wi-Fi des cafés, supérettes et stations est souvent gratuit, mais certains demandent une connexion. Les déchets se trient en général, recyclable et alimentaire.',
        'O Wi-Fi em cafés, lojas de conveniência e estações costuma ser grátis, mas alguns pedem login. O lixo deve ser separado em comum, reciclável e restos de comida.',
        'Wi-Fi в кафе, магазинах у дома и на станциях обычно бесплатный, но кое-где просят войти. Мусор сортируют на обычный, перерабатываемый и пищевой.',
        'Wi-Fi di kafe, minimarket, dan stasiun biasanya gratis, tetapi sebagian meminta login. Sampah harus dipilah jadi umum, daur ulang, dan sisa makanan.'
      ]
    }
  ]
};
