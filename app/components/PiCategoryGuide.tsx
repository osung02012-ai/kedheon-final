'use client';

import React, { useId, useState } from 'react';

/**
 * 🧭 Pi 앱·브라우저 카테고리 & 기능 가이드 — kedheon.com 홈(ROOKIE · Pi Network 시작하기) 상단
 * ------------------------------------------------------------------
 *  · **2단 접힘(아코디언)** —
 *    1단: 평소에는 **1줄짜리 접힌 버튼** 하나만 놓는다(무박스 · 1px 헤어라인 · 미니멀 모노크롬).
 *    2단: 버튼을 누르면 7개 카테고리가 **번호 · 이름 · 한 줄 요약(desc)** 만으로 7줄에 깔끔하게 펼쳐진다.
 *    3단: 행을 누르면 그 아래로 "기존 파이오니어도 놓치는 핵심(tip)"이 부드럽게 펼쳐지고, 다시 누르면 접힌다.
 *    두 단 모두 `aria-expanded` + `aria-controls` 로 상태를 노출한다.
 *  · 카테고리 이름은 Pi Browser 실제 탭 이름 그대로 영문으로 둔다.
 *  · 10개국어(KR · EN · CN · JP · ES · VN · FR · PT · RU · ID) — 고정 10-튜플이라
 *    언어가 빠지면 타입 검사에서 걸린다(pass-i18n · pi-gate-i18n 과 같은 규칙).
 *  · 내부 은어·시세·가격 언급은 쓰지 않는다. 색은 먹색 #191f28 · 쿨그레이 · 1px #e5e8eb 만.
 */

export type PiCategoryLang = 'KR' | 'EN' | 'CN' | 'JP' | 'ES' | 'VN' | 'FR' | 'PT' | 'RU' | 'ID';

type L10 = readonly [string, string, string, string, string, string, string, string, string, string];

const LANG_INDEX: Record<PiCategoryLang, number> = {
  KR: 0, EN: 1, CN: 2, JP: 3, ES: 4, VN: 5, FR: 6, PT: 7, RU: 8, ID: 9
};

function pick(value: L10, lang: PiCategoryLang): string {
  return value[LANG_INDEX[lang]] ?? value[1];
}

function normalizeLang(raw?: string): PiCategoryLang {
  const code = String(raw ?? '').trim().toUpperCase();
  return (code in LANG_INDEX ? code : 'EN') as PiCategoryLang;
}

/** 1줄 접힌 버튼 라벨 */
const TOGGLE: L10 = [
  'Pi 앱·브라우저 카테고리 & 기능 가이드',
  'Pi app & Browser — 7 categories',
  'Pi 应用与浏览器 7 大类别功能指南',
  'Pi ブラウザ 7カテゴリ機能ガイド',
  '7 categorías de Pi app y navegador',
  '7 hạng mục Pi app & trình duyệt',
  '7 catégories Pi app & navigateur',
  '7 categorias do app Pi e navegador',
  'Гид по 7 разделам Pi и браузера Pi',
  'Panduan 7 kategori Pi app & browser'
];

/** 펼쳤을 때 맨 위 한 줄 안내 */
const LEAD: L10 = [
  'Pi Browser의 7개 카테고리에서 무엇을 할 수 있는지, 기존 파이오니어도 자주 놓치는 핵심까지 한 줄로 정리했습니다.',
  'What each of the seven Pi Browser categories does — plus the one point even existing Pioneers often miss.',
  '七个 Pi Browser 类别各能做什么，连同老先锋也常忽略的要点，一次讲清。',
  'Pi Browser の7カテゴリで何ができるか、既存のパイオニアも見落としがちな要点まで一目で。',
  'Qué puedes hacer en las siete categorías de Pi Browser y el punto que incluso los pioneros ya existentes suelen pasar por alto.',
  'Bảy hạng mục trong Pi Browser làm được gì — kèm điểm mà ngay cả Pioneer lâu năm cũng hay bỏ sót.',
  'Ce que permettent les sept catégories de Pi Browser — et le point que même les Pioneers oublient souvent.',
  'O que cada uma das sete categorias do Pi Browser faz — e o ponto que até Pioneers antigos costumam esquecer.',
  'Что делают семь разделов Pi Browser — и то, что часто упускают даже опытные пионеры.',
  'Apa yang bisa dilakukan di tujuh kategori Pi Browser — plus hal yang sering terlewat bahkan oleh Pioneer lama.'
];

/** 핵심 포인트 라벨 */
const TIP_LABEL: L10 = [
  '핵심 포인트',
  'Easy to miss',
  '易忽略要点',
  '見落としがちなポイント',
  'Punto clave',
  'Điểm dễ bỏ sót',
  'À ne pas oublier',
  'Ponto esquecido',
  'Частая ошибка',
  'Sering terlewat'
];

interface GuideCategory {
  /** Pi Browser 탭 이름(영문 그대로) */
  name: string;
  /** 괄호 안에 붙는 짧은 현지어 이름 */
  tag: L10;
  /** 무엇을 하는 곳인지 */
  desc: L10;
  /** 기존 파이오니어도 잘 놓치는 핵심 */
  tip: L10;
}

const CATEGORIES: readonly GuideCategory[] = [
  {
    name: 'Wallet',
    tag: ['지갑', 'Keys & transfers', '钱包', 'ウォレット', 'Cartera', 'Ví', 'Portefeuille', 'Carteira', 'Кошелёк', 'Dompet'],
    desc: [
      '메인넷·테스트넷 전환, 24단어 비밀구절(Passphrase) 보관, Pi 송수신과 락업(Lockup) 비율 확인.',
      'Switch between Mainnet and Testnet, keep your 24-word passphrase, send and receive Pi, and check your lockup ratio.',
      '主网/测试网切换，保管 24 个单词的密码短语（Passphrase），Pi 转账收款与锁仓（Lockup）比例查看。',
      'メインネット／テストネットの切り替え、24語のパスフレーズ保管、Pi の送受信とロックアップ（Lockup）比率の確認。',
      'Cambia entre Mainnet y Testnet, guarda tu frase de 24 palabras, envía y recibe Pi y revisa tu proporción de bloqueo (Lockup).',
      'Chuyển giữa Mainnet và Testnet, giữ cụm từ bí mật 24 từ, gửi và nhận Pi, xem tỷ lệ khóa (Lockup).',
      'Basculer entre Mainnet et Testnet, conserver votre phrase secrète de 24 mots, envoyer et recevoir des Pi, vérifier votre ratio de verrouillage (Lockup).',
      'Alternar entre Mainnet e Testnet, guardar sua frase de 24 palavras, enviar e receber Pi e ver sua proporção de bloqueio (Lockup).',
      'Переключение между Mainnet и Testnet, хранение секретной фразы из 24 слов, отправка и получение Pi, проверка доли блокировки (Lockup).',
      'Beralih antara Mainnet dan Testnet, menyimpan frasa rahasia 24 kata, mengirim dan menerima Pi, serta memeriksa rasio kunci (Lockup).'
    ],
    tip: [
      '비밀구절 24단어는 Pi 서버에도 저장되지 않습니다 — 분실하면 누구도 복구할 수 없습니다. 테스트넷은 연습용이며 실제 π가 아닙니다.',
      'Pi never stores your 24-word passphrase — lose it and no one can recover the wallet. Testnet Pi is practice only, not real Pi.',
      'Pi 不会保存你的 24 个密码短语单词——一旦丢失，任何人都无法找回钱包。测试网只供练习，不是真正的 π。',
      '24語のパスフレーズは Pi にも保存されません——紛失すると誰も復元できません。テストネットは練習用で、実際の π ではありません。',
      'Pi nunca guarda tu frase de 24 palabras: si la pierdes, nadie puede recuperar la billetera. La Testnet es solo práctica, no es π real.',
      'Pi không bao giờ lưu cụm từ 24 từ của bạn — mất là không ai khôi phục được ví. Testnet chỉ để luyện tập, không phải π thật.',
      'Pi ne conserve jamais votre phrase de 24 mots — si vous la perdez, personne ne peut récupérer le portefeuille. Le Testnet n’est que pour s’entraîner, pas de vrais π.',
      'A Pi nunca guarda sua frase de 24 palavras — se perdê-la, ninguém consegue recuperar a carteira. A Testnet é só para praticar, não é π real.',
      'Pi нигде не хранит вашу фразу из 24 слов — если потеряете её, кошелёк уже никто не восстановит. Testnet — только для тренировки, это не настоящие π.',
      'Pi tidak pernah menyimpan frasa 24 kata Anda — jika hilang, tidak ada yang bisa memulihkan dompet. Testnet hanya untuk latihan, bukan π asli.'
    ]
  },
  {
    name: 'KYC',
    tag: ['신원 인증', 'Identity', '身份认证', '本人確認', 'Identidad', 'Xác minh danh tính', 'Vérification d’identité', 'Verificação de identidade', 'Проверка личности', 'Verifikasi identitas'],
    desc: [
      '본인 인증 신청, 잠정(Tentative) 상태 대기 시 보안 점검(비밀번호·이메일·휴대폰), 메인넷 체크리스트 9단계.',
      'Apply for identity verification, run a security check (password, email, phone) while in Tentative status, and finish the 9-step Mainnet Checklist.',
      '申请本人身份认证；处于暂定（Tentative）状态时检查安全设置（密码、邮箱、手机）；完成主网检查清单 9 个步骤。',
      '本人確認の申請、仮承認（Tentative）待機中のセキュリティ点検（パスワード・メール・電話番号）、メインネットチェックリスト9ステップ。',
      'Solicita la verificación de identidad, revisa tu seguridad (contraseña, correo, teléfono) si estás en estado Tentative y completa la lista de 9 pasos para Mainnet.',
      'Đăng ký xác minh danh tính, kiểm tra bảo mật (mật khẩu, email, điện thoại) khi đang ở trạng thái Tentative và hoàn tất danh sách kiểm tra Mainnet 9 bước.',
      'Demander la vérification d’identité, contrôler votre sécurité (mot de passe, e-mail, téléphone) en attente du statut Tentative, et compléter la liste Mainnet en 9 étapes.',
      'Solicitar a verificação de identidade, revisar a segurança (senha, e-mail, telefone) enquanto estiver em Tentative e concluir a lista da Mainnet em 9 etapas.',
      'Подача заявки на верификацию личности, проверка безопасности (пароль, e-mail, телефон) в статусе Tentative и чек-лист Mainnet из 9 шагов.',
      'Ajukan verifikasi identitas, periksa keamanan (kata sandi, email, telepon) selama berstatus Tentative, dan selesaikan daftar periksa Mainnet 9 langkah.'
    ],
    tip: [
      'KYC 승인만으로 끝이 아닙니다 — 메인넷 체크리스트 9단계까지 마쳐야 채굴한 π가 지갑으로 옮겨집니다. 잠정(Tentative) 상태가 길어지면 계정의 비밀번호·이메일·휴대폰 인증을 점검하세요.',
      'KYC approval alone is not the finish line — complete all 9 Mainnet Checklist steps so your mined π can move to your wallet. If Tentative status drags on, check your account password, email and phone verification.',
      'KYC 通过还不算结束——完成主网检查清单全部 9 步后，挖到的 π 才能转入钱包。暂定（Tentative）状态拖得久时，请检查账号的密码、邮箱和手机验证。',
      'KYC の承認だけでは終わりません——メインネットチェックリストの9ステップを終えると、マイニングした π がウォレットへ移せます。仮承認が長引くときは、パスワード・メール・電話番号の認証を見直しましょう。',
      'Aprobar el KYC no es el final: completa los 9 pasos de la lista de Mainnet para poder pasar tus π minados a la billetera. Si el estado Tentative se alarga, revisa la contraseña, el correo y el teléfono de tu cuenta.',
      'Được duyệt KYC chưa phải là xong — phải hoàn tất cả 9 bước trong danh sách kiểm tra Mainnet thì π đã đào mới chuyển được vào ví. Nếu trạng thái Tentative kéo dài, hãy kiểm tra lại mật khẩu, email và điện thoại của tài khoản.',
      'Être validé au KYC ne suffit pas : il faut terminer les 9 étapes de la liste Mainnet pour que vos π minés passent dans le portefeuille. Si le statut Tentative dure, vérifiez le mot de passe, l’e-mail et le téléphone du compte.',
      'Ter o KYC aprovado não é o fim — conclua as 9 etapas da lista da Mainnet para levar seus π minerados à carteira. Se o status Tentative demorar, verifique senha, e-mail e telefone da conta.',
      'Одобрения KYC недостаточно — пройдите все 9 шагов чек-листа Mainnet, чтобы добытые π перешли в кошелёк. Если статус Tentative затянулся, проверьте пароль, e-mail и телефон аккаунта.',
      'KYC disetujui belum berarti selesai — tuntaskan 9 langkah daftar periksa Mainnet agar π hasil tambang bisa masuk ke dompet. Jika status Tentative lama, periksa kata sandi, email, dan telepon akun Anda.'
    ]
  },
  {
    name: 'Ecosystem',
    tag: ['생태계 앱', 'Apps', '生态应用', 'エコシステムアプリ', 'Apps', 'Ứng dụng', 'Applications', 'Aplicativos', 'Приложения', 'Aplikasi'],
    desc: [
      '검증된 메인넷 앱과 해커톤(미인증) 앱 구분, Pi Browser 안에서의 Pi 결제 흐름.',
      'Tell verified Mainnet apps apart from hackathon (unverified) apps, and see how Pi payments work inside Pi Browser.',
      '区分已验证的主网应用和黑客松（未认证）应用，了解 Pi Browser 内的 Pi 支付流程。',
      '検証済みメインネットアプリとハッカソン（未検証）アプリの区別、Pi Browser 内での Pi 決済の流れ。',
      'Distingue las apps verificadas de Mainnet de las del hackathon (sin verificar) y conoce cómo se paga con Pi dentro de Pi Browser.',
      'Phân biệt ứng dụng Mainnet đã xác minh với ứng dụng hackathon (chưa xác minh), và quy trình thanh toán Pi trong Pi Browser.',
      'Distinguer les applications Mainnet vérifiées des applications du hackathon (non vérifiées), et comprendre le paiement Pi dans Pi Browser.',
      'Distinguir apps da Mainnet verificados dos apps do hackathon (não verificados) e entender o pagamento com Pi dentro do Pi Browser.',
      'Отличайте проверенные приложения Mainnet от приложений хакатона (без проверки) и разберитесь, как проходит оплата Pi в Pi Browser.',
      'Bedakan aplikasi Mainnet terverifikasi dengan aplikasi hackathon (belum terverifikasi), dan pahami alur pembayaran Pi di dalam Pi Browser.'
    ],
    tip: [
      '같은 앱 목록에 있어도 메인넷 검증 앱과 해커톤(미인증) 앱은 다릅니다. Pi 결제는 Pi Browser 안에서만 진행되며, 서명 전에 결제 내용과 금액을 확인하세요.',
      'Being listed does not mean verified — check for Mainnet verification before you trust an app. Pi payments run inside Pi Browser only; review the amount and details before you sign.',
      '出现在同一个列表里并不代表已验证——使用前先确认主网验证标识。Pi 支付只在 Pi Browser 内进行，签名前请核对金额与内容。',
      '同じ一覧にあっても、メインネット検証済みアプリとハッカソン（未検証）アプリは別物です。Pi 決済は Pi Browser 内だけで行われます——署名の前に金額と内容を確認してください。',
      'Estar en la lista no significa estar verificado: busca la verificación de Mainnet antes de confiar en una app. Los pagos con Pi solo ocurren dentro de Pi Browser; revisa el importe y los detalles antes de firmar.',
      'Có trong danh sách không có nghĩa là đã xác minh — hãy tìm dấu xác minh Mainnet trước khi tin một ứng dụng. Thanh toán Pi chỉ diễn ra trong Pi Browser; kiểm tra số tiền và nội dung trước khi ký.',
      'Être listé ne veut pas dire vérifié — cherchez la validation Mainnet avant de faire confiance. Les paiements Pi se font uniquement dans Pi Browser ; vérifiez le montant et le détail avant de signer.',
      'Estar na lista não significa estar verificado — procure a verificação da Mainnet antes de confiar. Pagamentos com Pi só acontecem dentro do Pi Browser; confira valor e detalhes antes de assinar.',
      'Наличие в списке не значит проверку — ищите отметку Mainnet, прежде чем доверять приложению. Оплата Pi проходит только внутри Pi Browser; сверьте сумму и детали перед подписью.',
      'Ada di daftar belum berarti terverifikasi — cari tanda verifikasi Mainnet sebelum memercayai aplikasi. Pembayaran Pi hanya terjadi di dalam Pi Browser; periksa jumlah dan detail sebelum menandatangani.'
    ]
  },
  {
    name: 'Fireside',
    tag: ['파이어사이드', 'Community', '炉边社区', 'ファイアサイド', 'Comunidad', 'Cộng đồng', 'Communauté', 'Comunidade', 'Сообщество', 'Komunitas'],
    desc: [
      '토큰(Fire)으로 글을 올리고 응원하는 Pi 공식 커뮤니티.',
      'Pi’s official community — post and support others with the Fire token.',
      '用代币（Fire）发帖和应援的 Pi 官方社区。',
      'トークン（Fire）で投稿し、応援し合う Pi 公式コミュニティ。',
      'La comunidad oficial de Pi: publica y apoya a otros con el token Fire.',
      'Cộng đồng chính thức của Pi — đăng bài và ủng hộ bằng token Fire.',
      'La communauté officielle de Pi — publier et soutenir avec le jeton Fire.',
      'A comunidade oficial da Pi — publicar e apoiar com o token Fire.',
      'Официальное сообщество Pi — публикации и поддержка с помощью токена Fire.',
      'Komunitas resmi Pi — mengunggah dan memberi dukungan dengan token Fire.'
    ],
    tip: [
      '글을 올리거나 응원할 때 Fire 토큰이 쓰이고, 응원을 받은 글이 더 위에 보입니다.',
      'Posting and tipping use Fire tokens, and posts that receive more support rise higher in the feed.',
      '发帖和应援都会消耗 Fire 代币，获得更多应援的帖子会排在更前面。',
      '投稿や応援には Fire トークンが使われ、応援が多い投稿ほど上位に表示されます。',
      'Publicar y apoyar usa tokens Fire, y las publicaciones con más apoyo suben en el feed.',
      'Đăng bài và ủng hộ đều dùng token Fire, bài có nhiều người ủng hộ sẽ nổi lên đầu bảng tin.',
      'Publier et soutenir consomment des jetons Fire, et les publications les plus soutenues remontent dans le fil.',
      'Publicar e apoiar usam tokens Fire, e as publicações com mais apoio sobem no feed.',
      'Публикации и поддержка расходуют токены Fire, а посты с большей поддержкой поднимаются выше в ленте.',
      'Mengunggah dan mendukung memakai token Fire, dan unggahan dengan dukungan terbanyak naik ke atas.'
    ]
  },
  {
    name: 'Brainstorm & App Studio',
    tag: ['아이디어·개발', 'Ideas & build', '创意与开发', 'アイデア・開発', 'Ideas y desarrollo', 'Ý tưởng & phát triển', 'Idées et développement', 'Ideias e desenvolvimento', 'Идеи и разработка', 'Ide & pengembangan'],
    desc: [
      '생태계 아이디어 제안과 해커톤 프로젝트 탐색, App Studio 개발자 도구.',
      'Propose and vote on ecosystem ideas, explore hackathon projects, and use developer tools in App Studio.',
      '提出生态创意、浏览黑客松项目，并使用 App Studio 开发者工具。',
      'エコシステムのアイデア提案とハッカソンプロジェクトの閲覧、App Studio の開発者ツール。',
      'Propón y vota ideas del ecosistema, explora proyectos del hackathon y usa las herramientas para desarrolladores de App Studio.',
      'Đề xuất và bình chọn ý tưởng hệ sinh thái, khám phá dự án hackathon và dùng công cụ lập trình của App Studio.',
      'Proposer et voter des idées pour l’écosystème, explorer les projets du hackathon et utiliser les outils de développement d’App Studio.',
      'Propor e votar ideias do ecossistema, explorar projetos do hackathon e usar as ferramentas de desenvolvimento do App Studio.',
      'Предлагайте и оценивайте идеи экосистемы, изучайте проекты хакатона и пользуйтесь инструментами разработчика в App Studio.',
      'Usulkan dan pilih ide ekosistem, jelajahi proyek hackathon, dan gunakan alat pengembang di App Studio.'
    ],
    tip: [
      'Brainstorm에서 아이디어에 투표해 생태계 방향에 참여하고, App Studio에서는 Pi SDK로 앱을 만들 수 있습니다.',
      'Vote on ideas in Brainstorm to shape the ecosystem, and build apps with the Pi SDK in App Studio.',
      '在 Brainstorm 为创意投票参与生态方向，在 App Studio 用 Pi SDK 创建应用。',
      'Brainstorm でアイデアに投票して生態系の方向に関わり、App Studio では Pi SDK でアプリを作れます。',
      'Vota ideas en Brainstorm para influir en el rumbo del ecosistema y crea apps con el SDK de Pi en App Studio.',
      'Bình chọn ý tưởng ở Brainstorm để góp phần định hướng hệ sinh thái, và tạo ứng dụng bằng Pi SDK trong App Studio.',
      'Votez pour des idées dans Brainstorm pour orienter l’écosystème, et créez des applications avec le SDK Pi dans App Studio.',
      'Vote em ideias no Brainstorm para influenciar o ecossistema e crie apps com o Pi SDK no App Studio.',
      'Голосуйте за идеи в Brainstorm, чтобы влиять на развитие экосистемы, а в App Studio создавайте приложения с Pi SDK.',
      'Pilih ide di Brainstorm untuk ikut menentukan arah ekosistem, dan buat aplikasi dengan Pi SDK di App Studio.'
    ]
  },
  {
    name: 'Domains',
    tag: ['.pi 도메인', '.pi domains', '.pi 域名', '.pi ドメイン', 'Dominios .pi', 'Tên miền .pi', 'Domaines .pi', 'Domínios .pi', 'Домены .pi', 'Domain .pi'],
    desc: [
      '.pi 도메인 경매와 클레임 — 앱 체크리스트와 KYC 인증 사용자 5명 이용 조건을 확인하세요.',
      '.pi domain auctions and claims — check the app checklist and the condition of five KYC-verified users using the app.',
      '.pi 域名竞拍与认领——请确认应用检查清单和 5 名 KYC 认证用户的使用条件。',
      '.pi ドメインの競売とクレーム——アプリチェックリストと KYC 認証ユーザー5名の利用条件を確認。',
      'Subastas y reclamos de dominios .pi: comprueba la lista de la app y el requisito de cinco usuarios verificados por KYC.',
      'Đấu giá và nhận tên miền .pi — kiểm tra danh sách kiểm tra ứng dụng và điều kiện 5 người dùng đã KYC.',
      'Enchères et réclamations de domaines .pi — vérifiez la liste de l’application et la condition de cinq utilisateurs vérifiés KYC.',
      'Leilões e resgates de domínios .pi — confira a lista do app e a condição de cinco usuários verificados por KYC.',
      'Аукционы и получение доменов .pi — проверьте чек-лист приложения и условие о пяти пользователях с KYC.',
      'Lelang dan klaim domain .pi — periksa daftar periksa aplikasi dan syarat lima pengguna terverifikasi KYC.'
    ],
    tip: [
      '낙찰만으로 내 것이 되지 않습니다 — 앱 체크리스트 완료와 KYC 인증 사용자 5명의 이용을 확인해야 최종 클레임됩니다.',
      'Winning the auction is not the last step — you must complete the app checklist and have five KYC-verified users before the domain is finally claimed.',
      '竞拍成功不是终点——需完成应用检查清单，并有 5 名 KYC 认证用户使用，才能最终认领域名。',
      '落札しただけでは終わりません——アプリチェックリストの完了と、KYC 認証ユーザー5名の利用が必要です。',
      'Ganar la subasta no es el último paso: necesitas completar la lista de la app y que cinco usuarios verificados por KYC la usen para reclamar el dominio.',
      'Thắng đấu giá chưa phải bước cuối — bạn cần hoàn tất danh sách kiểm tra ứng dụng và có 5 người dùng đã KYC sử dụng thì mới nhận được tên miền.',
      'Remporter l’enchère n’est pas la dernière étape : il faut compléter la liste de l’application et avoir cinq utilisateurs vérifiés KYC pour réclamer enfin le domaine.',
      'Ganhar o leilão não é o último passo — é preciso cumprir a lista do app e ter cinco usuários verificados por KYC para resgatar o domínio.',
      'Выиграть аукцион — не последний шаг: нужно выполнить чек-лист приложения и заручиться пятью пользователями с KYC, чтобы окончательно получить домен.',
      'Menang lelang bukan langkah terakhir — daftar periksa aplikasi harus tuntas dan lima pengguna terverifikasi KYC harus memakainya untuk mengklaim domain.'
    ]
  },
  {
    name: 'Mine & Node',
    tag: ['채굴·노드', 'Mining & Node', '挖矿·节点', 'マイニング・ノード', 'Minería y nodo', 'Đào & Node', 'Minage et nœud', 'Mineração e nó', 'Майнинг и нода', 'Penambangan & Node'],
    desc: [
      '24시간 번개 채굴, 보안서클(5명), 유틸리티 보너스와 노드 보너스.',
      '24-hour lightning mining, security circle (5 people), utility bonus and node bonus.',
      '24 小时闪电挖矿、安全圈（5 人）、实用型奖励与节点奖励。',
      '24時間ごとの稲妻マイニング、セキュリティサークル（5名）、ユーティリティボーナスとノードボーナス。',
      'Minería con el rayo cada 24 horas, círculo de seguridad (5 personas), bono de utilidad y bono de nodo.',
      'Đào bằng tia sét mỗi 24 giờ, vòng bảo mật (5 người), thưởng tiện ích và thưởng node.',
      'Minage à l’éclair toutes les 24 heures, cercle de sécurité (5 personnes), bonus d’utilité et bonus de nœud.',
      'Mineração no raio a cada 24 horas, círculo de segurança (5 pessoas), bônus de utilidade e bônus de nó.',
      'Майнинг молнией каждые 24 часа, круг безопасности (5 человек), бонус за использование и бонус ноды.',
      'Penambangan kilat tiap 24 jam, lingkaran keamanan (5 orang), bonus utilitas dan bonus node.'
    ],
    tip: [
      '채굴은 24시간마다 번개를 눌러 다시 시작해야 이어집니다. 보안서클 5명은 직접 추가해야 하며, 노드 보너스는 PC 노드 가동과 스테이킹에 따라 달라집니다.',
      'Tap the lightning every 24 hours to restart mining. You must add your security circle yourself, and the node bonus depends on running a PC node and staking.',
      '每 24 小时要再点一次闪电才会继续挖矿。安全圈 5 人需要自己添加，节点奖励取决于 PC 节点运行和质押情况。',
      'マイニングは24時間ごとに稲妻をタップして再開する必要があります。セキュリティサークル5名は自分で追加し、ノードボーナスは PC ノードの稼働とステーキングで決まります。',
      'Toca el rayo cada 24 horas para reanudar la minería. Debes añadir tu círculo de seguridad tú mismo y el bono de nodo depende de tener un nodo PC en marcha y con staking.',
      'Phải bấm tia sét mỗi 24 giờ để đào tiếp. Vòng bảo mật 5 người do bạn tự thêm, và thưởng node tùy vào việc chạy node PC và staking.',
      'Touchez l’éclair toutes les 24 heures pour relancer le minage. C’est à vous d’ajouter votre cercle de sécurité, et le bonus de nœud dépend d’un nœud PC actif et du staking.',
      'Toque no raio a cada 24 horas para retomar a mineração. O círculo de segurança você mesmo adiciona, e o bônus de nó depende de um nó de PC ativo e do staking.',
      'Каждые 24 часа нужно снова нажать молнию. Круг безопасности из 5 человек вы добавляете сами, а бонус ноды зависит от работы ноды на ПК и стейкинга.',
      'Ketuk kilat setiap 24 jam untuk melanjutkan penambangan. Lingkaran keamanan 5 orang Anda tambahkan sendiri, dan bonus node bergantung pada node PC yang aktif serta staking.'
    ]
  }
];

export default function PiCategoryGuide({
  lang,
  className = ''
}: {
  /** 홈 화면 언어 코드 (KR · EN · CN · JP · ES · VN · FR · PT · RU · ID) */
  lang?: string;
  className?: string;
}) {
  const g = normalizeLang(lang);
  const [open, setOpen] = useState(false);
  /** 3단 — 핵심 포인트가 펼쳐진 행(여러 행 동시 펼침 허용) */
  const [openRows, setOpenRows] = useState<Record<number, boolean>>({});
  const uidRaw = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = uidRaw || 'x';
  const panelId = `pi-category-guide-${uid}`;

  const toggleRow = (i: number) => setOpenRows(prev => ({ ...prev, [i]: !prev[i] }));

  return (
    <section className={`border-t border-[#e5e8eb] text-left ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(v => !v)}
        className="w-full min-h-[44px] flex items-center justify-between gap-3 py-3 text-left group cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span translate="no" className="notranslate shrink-0 font-mono t-tag font-bold text-[#6b7684] leading-none">
            {g === 'KR' ? '가이드' : 'GUIDE'}
          </span>
          <span className="min-w-0 t-card font-semibold leading-snug text-[#191f28] break-keep">
            {pick(TOGGLE, g)}
          </span>
        </span>
        <span aria-hidden="true" className="shrink-0 t-tag text-[#6b7684] group-hover:text-[#191f28] transition-colors">
          {open ? '▴' : '▾'}
        </span>
      </button>

      <div id={panelId} hidden={!open} className="pb-1">
        <p className="t-tag text-[#6b7684] leading-[1.65] break-keep pb-3">{pick(LEAD, g)}</p>
        <ol className="border-t border-[#e5e8eb] divide-y divide-[#e5e8eb]">
          {CATEGORIES.map((c, i) => {
            const rowOpen = Boolean(openRows[i]);
            const tipId = `${panelId}-tip-${i}`;
            return (
              <li key={c.name}>
                <button
                  type="button"
                  aria-expanded={rowOpen}
                  aria-controls={tipId}
                  onClick={() => toggleRow(i)}
                  className="w-full min-h-[44px] flex flex-col gap-1 py-3 text-left group cursor-pointer"
                >
                  <span className="relative w-full flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pr-5">
                    <span translate="no" className="notranslate shrink-0 font-mono font-bold t-tag text-[#6b7684] leading-none">
                      0{i + 1}
                    </span>
                    <span translate="no" className="notranslate t-card font-bold text-[#191f28] leading-snug break-keep">
                      {c.name}
                    </span>
                    <span className="t-tag text-[#6b7684] break-keep">{pick(c.tag, g)}</span>
                    <span
                      aria-hidden="true"
                      className="absolute right-0 top-0 t-tag text-[#6b7684] group-hover:text-[#191f28] transition-colors"
                    >
                      {rowOpen ? '▴' : '▾'}
                    </span>
                  </span>
                  <span className="w-full t-body text-[#4e5968] leading-[1.65] break-keep">
                    {pick(c.desc, g)}
                  </span>
                </button>
                <div
                  id={tipId}
                  aria-hidden={!rowOpen}
                  className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                    rowOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div className="border-l-2 border-[#191f28] pl-2.5 mb-3">
                      <p className="t-tag font-bold text-[#6b7684] leading-none">{pick(TIP_LABEL, g)}</p>
                      <p className="t-sub text-[#191f28] leading-[1.6] mt-1 break-keep">{pick(c.tip, g)}</p>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
