/**
 * /qr 결제 화면 문구 (10개국어)
 *  · QR 발급 시 언어 코드(l=KR…)를 링크에 실어 보내면 그 언어로, 없으면 브라우저 언어로 보여 준다.
 *  · 결제 실행(π)과 검증 결과는 언어와 무관하게 같은 서버 규칙을 따른다.
 */

export type QrLang = 'KR' | 'EN' | 'CN' | 'JP' | 'ES' | 'VN' | 'FR' | 'PT' | 'RU' | 'ID';

export interface QrDict {
  title: string;
  lead: string;
  verifying: string;
  verifiedBadge: string;
  payee: string;
  kindPersonal: string;
  kindBusiness: string;
  amount: string;
  memo: string;
  noMemo: string;
  remaining: string;
  expired: string;
  invalid: string;
  failed: string;
  home: string;
  pay: string;
  webHint: string;
  cancelHint: string;
  failHint: string;
  liveNote: string;
  demoBadge: string;
  demoNote: string;
  demoPay: string;
  payerNote: string;
  paid: string;
  secure: string;
}

export const QR_DICT: Record<QrLang, QrDict> = {
  KR: {
    title: '스마트 보안 QR 결제',
    lead: '지갑 주소를 노출하지 않는 일회용 결제 QR입니다.',
    verifying: '보안 토큰을 검증하는 중입니다…',
    verifiedBadge: '지갑 주소 미노출 · 서명 토큰 검증 완료',
    payee: '수취인',
    kindPersonal: '개인 지갑',
    kindBusiness: '사업자',
    amount: '결제 금액',
    memo: '메모',
    noMemo: '메모 없음',
    remaining: '남은 유효시간',
    expired: '만료된 QR입니다. 발급자에게 새 QR을 요청하세요.',
    invalid: '유효하지 않은 QR 링크입니다. 서명이 맞지 않거나 폐기된 링크입니다.',
    failed: '토큰을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    home: 'kedheon.com에서 새 QR 발급',
    pay: 'π로 결제하기',
    webHint: 'Pi 결제는 Pi Browser 앱 안에서만 실행됩니다.',
    cancelHint: '결제를 취소했습니다.',
    failHint: '결제를 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    liveNote: 'Pi 인증에 연결된 수취 계정으로 정산에 기록됩니다.',
    demoBadge: '체험용 QR',
    demoNote: '체험용 QR입니다. 실제 수취 연결은 Pi Browser 로그인 후 발급할 때 자동 적용됩니다.',
    demoPay: '체험용 QR은 실제 결제가 실행되지 않습니다. Pi Browser에서 로그인한 뒤 새 QR을 발급하세요.',
    payerNote: '수취인 이름은 발급자가 입력한 값입니다. 결제는 Kedheon Pi 앱 결제창에서 실행됩니다.',
    paid: 'π 결제가 완료되었습니다. Pi 지갑 내역에서 확인할 수 있습니다.',
    secure: '지갑 주소는 QR과 이 화면 어디에도 표시되지 않습니다.'
  },
  EN: {
    title: 'Smart Security QR Payment',
    lead: 'A one-time payment QR that never exposes a wallet address.',
    verifying: 'Verifying the security token…',
    verifiedBadge: 'No wallet address exposed · signed token verified',
    payee: 'Payee',
    kindPersonal: 'Personal wallet',
    kindBusiness: 'Business',
    amount: 'Amount',
    memo: 'Memo',
    noMemo: 'No memo',
    remaining: 'Time left',
    expired: 'This QR has expired. Ask the issuer for a new one.',
    invalid: 'This QR link is not valid — the signature does not match or it was discarded.',
    failed: 'Could not verify the token. Please try again shortly.',
    home: 'Issue a new QR at kedheon.com',
    pay: 'Pay with π',
    webHint: 'Pi payments work only inside the Pi Browser app.',
    cancelHint: 'Payment cancelled.',
    failHint: 'The payment could not be completed. Please try again shortly.',
    liveNote: 'Settlement is recorded to the payee account linked by Pi authentication.',
    demoBadge: 'DEMO QR',
    demoNote: 'Demo QR. A real payee link is applied automatically when issued after signing in with Pi Browser.',
    demoPay: 'A demo QR does not run a real payment. Sign in with Pi Browser and issue a new QR.',
    payerNote: 'The payee name is entered by the issuer. Payment runs in the Kedheon Pi app payment sheet.',
    paid: 'π payment completed. You can check it in your Pi wallet history.',
    secure: 'No wallet address appears in the QR or on this screen.'
  },
  CN: {
    title: '智能安全 QR 支付',
    lead: '不暴露钱包地址的一次性支付 QR。',
    verifying: '正在验证安全令牌…',
    verifiedBadge: '未暴露钱包地址 · 签名令牌验证通过',
    payee: '收款方',
    kindPersonal: '个人钱包',
    kindBusiness: '商户',
    amount: '支付金额',
    memo: '备注',
    noMemo: '无备注',
    remaining: '剩余时间',
    expired: 'QR 已过期，请向发起者索取新的 QR。',
    invalid: '无效的 QR 链接，签名不匹配或链接已作废。',
    failed: '无法验证令牌，请稍后重试。',
    home: '前往 kedheon.com 重新生成 QR',
    pay: '用 π 支付',
    webHint: 'Pi 支付只能在 Pi Browser 应用内进行。',
    cancelHint: '支付已取消。',
    failHint: '支付未能完成，请稍后重试。',
    liveNote: '款项将记录到 Pi 认证绑定的收款账户进行结算。',
    demoBadge: '体验用 QR',
    demoNote: '体验用 QR。使用 Pi Browser 登录后生成时，会自动绑定真实收款账户。',
    demoPay: '体验用 QR 不会执行真实支付。请在 Pi Browser 登录后生成新的 QR。',
    payerNote: '收款方名称由发起者填写。支付在 Kedheon Pi 应用支付窗口中执行。',
    paid: 'π 支付已完成，可在 Pi 钱包记录中查看。',
    secure: 'QR 与本页面均不显示钱包地址。'
  },
  JP: {
    title: 'スマートセキュリティ QR 決済',
    lead: 'ウォレットアドレスを公開しない一回限りの決済 QR です。',
    verifying: 'セキュリティトークンを検証しています…',
    verifiedBadge: 'ウォレットアドレス非公開 · 署名トークン検証済み',
    payee: '受取人',
    kindPersonal: '個人ウォレット',
    kindBusiness: '事業者',
    amount: '決済金額',
    memo: 'メモ',
    noMemo: 'メモなし',
    remaining: '残り時間',
    expired: '期限切れの QR です。発行者に新しい QR を依頼してください。',
    invalid: '無効な QR リンクです。署名が一致しないか、破棄されたリンクです。',
    failed: 'トークンを確認できませんでした。しばらくしてから再度お試しください。',
    home: 'kedheon.com で新しい QR を発行',
    pay: 'π で支払う',
    webHint: 'Pi 決済は Pi Browser アプリ内でのみ実行できます。',
    cancelHint: '決済をキャンセルしました。',
    failHint: '決済を完了できませんでした。しばらくしてから再度お試しください。',
    liveNote: 'Pi 認証で紐づいた受取アカウントに精算として記録されます。',
    demoBadge: '体験用 QR',
    demoNote: '体験用 QR です。Pi Browser でログインして発行すると受取アカウントが自動で紐づきます。',
    demoPay: '体験用 QR では実際の決済は実行されません。Pi Browser でログインし、新しい QR を発行してください。',
    payerNote: '受取人名は発行者が入力した値です。決済は Kedheon Pi アプリの決済画面で実行されます。',
    paid: 'π 決済が完了しました。Pi ウォレット履歴で確認できます。',
    secure: 'ウォレットアドレスは QR にもこの画面にも表示されません。'
  },
  ES: {
    title: 'Pago con QR de seguridad inteligente',
    lead: 'Un QR de pago de un solo uso que nunca expone la dirección de tu billetera.',
    verifying: 'Verificando el token de seguridad…',
    verifiedBadge: 'Sin dirección de billetera · token firmado verificado',
    payee: 'Beneficiario',
    kindPersonal: 'Billetera personal',
    kindBusiness: 'Empresa',
    amount: 'Importe',
    memo: 'Nota',
    noMemo: 'Sin nota',
    remaining: 'Tiempo restante',
    expired: 'Este QR ha caducado. Pide uno nuevo al emisor.',
    invalid: 'Enlace QR no válido: la firma no coincide o el enlace fue descartado.',
    failed: 'No se pudo verificar el token. Inténtalo de nuevo en un momento.',
    home: 'Emitir un nuevo QR en kedheon.com',
    pay: 'Pagar con π',
    webHint: 'Los pagos con Pi solo funcionan dentro de la app Pi Browser.',
    cancelHint: 'Pago cancelado.',
    failHint: 'No se pudo completar el pago. Inténtalo de nuevo en un momento.',
    liveNote: 'La liquidación se registra en la cuenta receptora vinculada por la autenticación Pi.',
    demoBadge: 'QR de prueba',
    demoNote: 'QR de prueba. El vínculo real con el beneficiario se aplica al emitirlo tras iniciar sesión en Pi Browser.',
    demoPay: 'Un QR de prueba no ejecuta pagos reales. Inicia sesión en Pi Browser y emite un nuevo QR.',
    payerNote: 'El nombre del beneficiario lo introduce el emisor. El pago se ejecuta en la hoja de pago de la app Kedheon Pi.',
    paid: 'Pago con π completado. Puedes verlo en el historial de tu billetera Pi.',
    secure: 'La dirección de la billetera no aparece en el QR ni en esta pantalla.'
  },
  VN: {
    title: 'Thanh toán QR bảo mật',
    lead: 'QR thanh toán dùng một lần, không lộ địa chỉ ví.',
    verifying: 'Đang xác minh mã bảo mật…',
    verifiedBadge: 'Không lộ địa chỉ ví · đã xác minh mã ký',
    payee: 'Người nhận',
    kindPersonal: 'Ví cá nhân',
    kindBusiness: 'Doanh nghiệp',
    amount: 'Số tiền',
    memo: 'Ghi chú',
    noMemo: 'Không có ghi chú',
    remaining: 'Thời gian còn lại',
    expired: 'QR đã hết hạn. Hãy yêu cầu người phát hành tạo QR mới.',
    invalid: 'Liên kết QR không hợp lệ: chữ ký không khớp hoặc liên kết đã bị hủy.',
    failed: 'Không thể xác minh mã. Vui lòng thử lại sau.',
    home: 'Tạo QR mới tại kedheon.com',
    pay: 'Thanh toán bằng π',
    webHint: 'Thanh toán Pi chỉ chạy trong ứng dụng Pi Browser.',
    cancelHint: 'Đã hủy thanh toán.',
    failHint: 'Không thể hoàn tất thanh toán. Vui lòng thử lại sau.',
    liveNote: 'Khoản thanh toán được ghi nhận vào tài khoản nhận đã liên kết qua xác thực Pi.',
    demoBadge: 'QR dùng thử',
    demoNote: 'QR dùng thử. Liên kết người nhận thật được áp dụng tự động khi tạo sau khi đăng nhập Pi Browser.',
    demoPay: 'QR dùng thử không thực hiện thanh toán thật. Hãy đăng nhập Pi Browser và tạo QR mới.',
    payerNote: 'Tên người nhận do người phát hành nhập. Thanh toán chạy trong cửa sổ thanh toán của ứng dụng Kedheon Pi.',
    paid: 'Đã hoàn tất thanh toán π. Bạn có thể xem trong lịch sử ví Pi.',
    secure: 'Địa chỉ ví không xuất hiện trong QR hay trên màn hình này.'
  },
  FR: {
    title: 'Paiement QR sécurisé',
    lead: 'Un QR de paiement à usage unique qui n’expose jamais l’adresse du portefeuille.',
    verifying: 'Vérification du jeton de sécurité…',
    verifiedBadge: 'Adresse non exposée · jeton signé vérifié',
    payee: 'Bénéficiaire',
    kindPersonal: 'Portefeuille personnel',
    kindBusiness: 'Entreprise',
    amount: 'Montant',
    memo: 'Note',
    noMemo: 'Sans note',
    remaining: 'Temps restant',
    expired: 'Ce QR a expiré. Demandez-en un nouveau à l’émetteur.',
    invalid: 'Lien QR invalide : la signature ne correspond pas ou le lien a été annulé.',
    failed: 'Impossible de vérifier le jeton. Réessayez dans un instant.',
    home: 'Émettre un nouveau QR sur kedheon.com',
    pay: 'Payer avec π',
    webHint: 'Les paiements Pi fonctionnent uniquement dans l’application Pi Browser.',
    cancelHint: 'Paiement annulé.',
    failHint: 'Le paiement n’a pas pu être finalisé. Réessayez dans un instant.',
    liveNote: 'Le règlement est enregistré sur le compte bénéficiaire lié par l’authentification Pi.',
    demoBadge: 'QR de démo',
    demoNote: 'QR de démo. Le lien bénéficiaire réel s’applique automatiquement lors d’une émission après connexion via Pi Browser.',
    demoPay: 'Un QR de démo n’exécute aucun paiement réel. Connectez-vous via Pi Browser et émettez un nouveau QR.',
    payerNote: 'Le nom du bénéficiaire est saisi par l’émetteur. Le paiement s’exécute dans la fenêtre de paiement de l’app Kedheon Pi.',
    paid: 'Paiement π terminé. Vous pouvez le consulter dans l’historique de votre portefeuille Pi.',
    secure: 'L’adresse du portefeuille n’apparaît ni dans le QR ni sur cet écran.'
  },
  PT: {
    title: 'Pagamento por QR seguro',
    lead: 'Um QR de pagamento de uso único que nunca expõe o endereço da carteira.',
    verifying: 'Verificando o token de segurança…',
    verifiedBadge: 'Endereço não exposto · token assinado verificado',
    payee: 'Beneficiário',
    kindPersonal: 'Carteira pessoal',
    kindBusiness: 'Empresa',
    amount: 'Valor',
    memo: 'Observação',
    noMemo: 'Sem observação',
    remaining: 'Tempo restante',
    expired: 'Este QR expirou. Peça um novo ao emissor.',
    invalid: 'Link QR inválido: a assinatura não confere ou o link foi descartado.',
    failed: 'Não foi possível verificar o token. Tente novamente em instantes.',
    home: 'Emitir um novo QR em kedheon.com',
    pay: 'Pagar com π',
    webHint: 'Pagamentos Pi funcionam apenas no aplicativo Pi Browser.',
    cancelHint: 'Pagamento cancelado.',
    failHint: 'Não foi possível concluir o pagamento. Tente novamente em instantes.',
    liveNote: 'A liquidação é registrada na conta recebedora vinculada pela autenticação Pi.',
    demoBadge: 'QR de teste',
    demoNote: 'QR de teste. O vínculo real com o beneficiário é aplicado ao emitir após entrar no Pi Browser.',
    demoPay: 'Um QR de teste não executa pagamento real. Entre no Pi Browser e emita um novo QR.',
    payerNote: 'O nome do beneficiário é informado pelo emissor. O pagamento é executado na janela de pagamento do app Kedheon Pi.',
    paid: 'Pagamento π concluído. Você pode conferir no histórico da carteira Pi.',
    secure: 'O endereço da carteira não aparece no QR nem nesta tela.'
  },
  RU: {
    title: 'Платёж по защищённому QR',
    lead: 'Одноразовый платёжный QR, который не раскрывает адрес кошелька.',
    verifying: 'Проверяем токен безопасности…',
    verifiedBadge: 'Адрес не раскрыт · подпись токена проверена',
    payee: 'Получатель',
    kindPersonal: 'Личный кошелёк',
    kindBusiness: 'Бизнес',
    amount: 'Сумма',
    memo: 'Примечание',
    noMemo: 'Без примечания',
    remaining: 'Осталось времени',
    expired: 'Срок действия QR истёк. Попросите отправителя выпустить новый.',
    invalid: 'Недействительная ссылка QR: подпись не совпадает или ссылка отозвана.',
    failed: 'Не удалось проверить токен. Повторите попытку позже.',
    home: 'Выпустить новый QR на kedheon.com',
    pay: 'Оплатить π',
    webHint: 'Платежи Pi работают только в приложении Pi Browser.',
    cancelHint: 'Платёж отменён.',
    failHint: 'Не удалось завершить платёж. Повторите попытку позже.',
    liveNote: 'Расчёт записывается на счёт получателя, привязанный через аутентификацию Pi.',
    demoBadge: 'Тестовый QR',
    demoNote: 'Тестовый QR. Реальная привязка получателя применяется автоматически при выпуске после входа в Pi Browser.',
    demoPay: 'Тестовый QR не выполняет реальный платёж. Войдите в Pi Browser и выпустите новый QR.',
    payerNote: 'Имя получателя вводит отправитель. Платёж выполняется в окне оплаты приложения Kedheon Pi.',
    paid: 'Платёж π завершён. Его можно посмотреть в истории кошелька Pi.',
    secure: 'Адрес кошелька не отображается ни в QR, ни на этом экране.'
  },
  ID: {
    title: 'Pembayaran QR Keamanan',
    lead: 'QR pembayaran sekali pakai yang tidak pernah membuka alamat dompet.',
    verifying: 'Memverifikasi token keamanan…',
    verifiedBadge: 'Alamat dompet tidak dibuka · token tanda tangan terverifikasi',
    payee: 'Penerima',
    kindPersonal: 'Dompet pribadi',
    kindBusiness: 'Usaha',
    amount: 'Jumlah',
    memo: 'Catatan',
    noMemo: 'Tanpa catatan',
    remaining: 'Sisa waktu',
    expired: 'QR ini sudah kedaluwarsa. Minta QR baru kepada penerbit.',
    invalid: 'Tautan QR tidak valid: tanda tangan tidak cocok atau tautan sudah dibatalkan.',
    failed: 'Tidak dapat memverifikasi token. Coba lagi sebentar lagi.',
    home: 'Terbitkan QR baru di kedheon.com',
    pay: 'Bayar dengan π',
    webHint: 'Pembayaran Pi hanya berjalan di aplikasi Pi Browser.',
    cancelHint: 'Pembayaran dibatalkan.',
    failHint: 'Pembayaran tidak dapat diselesaikan. Coba lagi sebentar lagi.',
    liveNote: 'Penyelesaian dicatat ke akun penerima yang terhubung lewat autentikasi Pi.',
    demoBadge: 'QR uji coba',
    demoNote: 'QR uji coba. Tautan penerima sebenarnya diterapkan otomatis saat diterbitkan setelah masuk dengan Pi Browser.',
    demoPay: 'QR uji coba tidak menjalankan pembayaran nyata. Masuk dengan Pi Browser lalu terbitkan QR baru.',
    payerNote: 'Nama penerima diisi oleh penerbit. Pembayaran berjalan di jendela pembayaran aplikasi Kedheon Pi.',
    paid: 'Pembayaran π selesai. Anda dapat melihatnya di riwayat dompet Pi.',
    secure: 'Alamat dompet tidak muncul di QR maupun di layar ini.'
  }
};

const BROWSER_LANG: Array<[RegExp, QrLang]> = [
  [/^ko/i, 'KR'],
  [/^zh/i, 'CN'],
  [/^ja/i, 'JP'],
  [/^es/i, 'ES'],
  [/^vi/i, 'VN'],
  [/^fr/i, 'FR'],
  [/^pt/i, 'PT'],
  [/^ru/i, 'RU'],
  [/^id/i, 'ID']
];

export function normalizeQrLang(raw: string | null | undefined): QrLang | null {
  if (!raw) return null;
  const value = raw.trim().toUpperCase();
  if (value in QR_DICT) return value as QrLang;
  return null;
}

export function qrLangFromAcceptLanguage(header: string | null): QrLang {
  if (!header) return 'EN';
  for (const part of header.split(',')) {
    const tag = part.split(';')[0].trim();
    for (const [pattern, lang] of BROWSER_LANG) {
      if (pattern.test(tag)) return lang;
    }
  }
  return 'EN';
}
