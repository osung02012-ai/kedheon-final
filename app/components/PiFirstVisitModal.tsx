'use client';

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { usePi } from './PiProvider';
import { useDialogFocusTrap } from './useDialogFocusTrap';
import { chooseFirstVisitLang, type FirstVisitLang } from '../lib/firstVisitLang';

/* ------------------------------------------------------------------
 * 🚪 PiFirstVisitModal — 5개 앱 첫 진입 Pi 로그인 팝업 (2026-12-15)
 *
 * 적용 범위
 *  · Kedheon(kedheon.com /) · FactFilter · Hangang · Civil · XAEA12
 *    (월남뽕은 public/wolnambbong.html 의 게임 화면이라 이 팝업을 띄우지 않는다 — XAEA12 와 이름을 붙이지 않는
 *     2026-12-15 주군 지시에 따라 둘은 서로 다른 화면으로 둔다)
 *  · 레이아웃(app/layout.tsx)에서 한 번만 마운트하고, 호스트(서브도메인)와 경로로 앱을 판별한다.
 *    (hangang.kedheon.com 은 미들웨어가 /hangang 으로 리라이트하므로 호스트 판별이 먼저다 — BeomGuideBot 과 같은 규칙)
 *  · Vendor 는 이번 승인 범위가 아니라 일부러 빼 두었다(넣고 싶으면 MODAL_APPS 에 한 줄 추가).
 *
 * 절대 뜨지 않는 곳 (주군 지시 · 심사 안전)
 *  · 이미 Pi 로그인된 상태 (username · accessToken · uid 중 하나라도 있으면)
 *  · 안내·검증 문서: /privacy · /terms · /about · /qr · /verify · /pass
 *  · 공유 딥링크로 특정 글·투표·방을 바로 보러 온 URL
 *    (?topic= · ?t= · ?vote= · ?room= · ?section= · ?s= · ?tab= · #해시)
 *    → 본문 열람을 팝업으로 막지 않는다.
 *  · 앱의 첫 화면이 아닌 하위 경로
 *
 * 재노출 방지
 *  · [일반 화면 보기] · ✕ · Escape · 배경 클릭으로 닫으면 이 앱 기준 7일간 다시 뜨지 않는다.
 *    (localStorage: kd.pi.firstVisit.<app>.until = 만료 타임스탬프)
 *  · '7일간 다시 보지 않기' 체크(기본 체크)를 스스로 풀면 이 탭에서만 닫고 다음 방문에는 다시 묻는다
 *    (sessionStorage: kd.pi.firstVisit.<app>.session). 체크한 채 닫으면 7일 저장 — 둘 다 정직하게 동작한다.
 *
 * 디자인 (케데헌 기준: 무박스 · 모노크롬 1px 선)
 *  · 회색 띠·색 박스 없이 흰 바탕 + 1px 선 + 먹색 글자. 강조는 [Pi 로그인] 버튼 하나(검은 채움)뿐.
 *  · 390×844 에서 한 화면에 다 들어오고, ✕ 와 보조 버튼까지 44px 이상 터치 영역.
 *  · 글자 크기는 모두 calc(px * var(--pi-scale)) — Pi Browser 글자 배율 보정(piTextScale)과 같은 규칙.
 *  · 접근성: role="dialog" · aria-modal="true" · aria-labelledby/describedby · Escape 닫기 ·
 *    포커스 트랩(useDialogFocusTrap) · 배경 클릭 닫기 · 스크린리더용 제목·설명 연결.
 *
 * 문구
 *  · 언어는 **배경 화면과 같아야 한다**: ① `?lang=` 공유 링크 ② 이 앱에서 직접 고른 언어
 *    (localStorage, 예: kedheon:lang) ③ 지금 문서의 <html lang> — 배경 페이지(HomeApp 등)와 같은 언어
 *    ④ 지원하지 않는 문서 언어면 영어 ⑤ 문서 언어가 없을 때만 브라우저 언어
 *    (ko/en/zh/ja/es/vi/fr/pt/ru/id). 그 밖의 언어는 영어로.
 *  · 2026-12-19 주군 지적: 팝업이 배경과 다른 언어로 떠서 한영이 섞여 보인다 → 문서 언어를
 *    기기 언어보다 먼저 읽어 배경과 팝업이 같은 언어로 보이게 한다.
 * ------------------------------------------------------------------ */

type ModalApp = 'kedheon' | 'civil' | 'factfilter' | 'hangang' | 'xaea12';
/** 화면 언어 코드 — 판정 규칙은 lib/firstVisitLang.ts 가 정본이다. */
type LangCode = FirstVisitLang;
type NoteKind = 'outside' | 'unavailable' | 'failed';

/** 팝업을 띄우는 5개 앱 — Vendor 는 승인 범위 밖이라 제외 */
const MODAL_APPS: ModalApp[] = ['kedheon', 'civil', 'factfilter', 'hangang', 'xaea12'];

const APP_LABEL: Record<ModalApp, string> = {
  kedheon: 'Kedheon',
  civil: 'Civil',
  factfilter: 'FactFilter',
  hangang: 'Hangang',
  xaea12: 'XAEA12'
};

/** 안내·검증 문서 — 어느 호스트에서든 팝업 금지 */
const SKIP_PATH = /^\/(privacy|terms|about|qr|verify|pass|vendor)(\/|$)/;

/** 공유 딥링크 파라미터 — 특정 글·투표·방을 바로 보러 온 경우 */
const CONTENT_PARAMS = ['topic', 't', 'vote', 'room', 'section', 's', 'tab'];

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
const hideKey = (app: ModalApp) => `kd.pi.firstVisit.${app}.until`;
const sessionKey = (app: ModalApp) => `kd.pi.firstVisit.${app}.session`;

/* ── 문구 ──────────────────────────────────────────────────────── */

interface Copy {
  title: string;
  body: string;
  pi: string;
  guest: string;
  hide7: string;
  /** 안심 문구 — 실제 Pi.authenticate 스코프(username·payments)와 일치 (2026-12-19) */
  reassure: string;
  privacy: string;
  terms: string;
  close: string;
}

const COPY: Record<LangCode, Copy> = {
  ko: {
    title: 'Pi 로그인하시겠습니까?',
    body: 'Pi 계정으로 연결하면 BEOM 기록·투표·참여가 내 계정에 안전하게 저장됩니다.',
    pi: 'Pi 로그인',
    guest: '일반 화면 보기',
    hide7: '7일간 다시 보지 않기',
    reassure: '닉네임·결제 요청용 · 비밀번호·비밀구절(24단어) 미요구 · 결제는 직접 승인할 때만 진행',
    privacy: '개인정보처리방침',
    terms: '이용약관',
    close: '닫기'
  },
  en: {
    title: 'Sign in with Pi?',
    body: 'Connect your Pi account and your BEOM record, votes and activity stay safely in your account.',
    pi: 'Pi Sign-In',
    guest: 'Browse as Guest',
    hide7: "Don't show for 7 days",
    reassure: 'Username & payment approval only — never asks for password or passphrase; payments run only when you approve',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    close: 'Close'
  },
  zh: {
    title: '要使用 Pi 登录吗？',
    body: '连接 Pi 账户后，BEOM 记录、投票和参与记录都会安全保存到你的账户。',
    pi: 'Pi 登录',
    guest: '以访客身份浏览',
    hide7: '7 天内不再显示',
    reassure: '仅用于用户名与支付授权 · 不索取密码或 24 词密码短语 · 仅在本人批准时才进行支付',
    privacy: '隐私政策',
    terms: '服务条款',
    close: '关闭'
  },
  ja: {
    title: 'Pi でログインしますか？',
    body: 'Pi アカウントで接続すると、BEOM の記録・投票・参加がご自身のアカウントに安全に保存されます。',
    pi: 'Pi ログイン',
    guest: 'ゲストとして見る',
    hide7: '7 日間表示しない',
    reassure: 'ユーザー名と支払い承認のみ · パスワード・24語のパスフレーズは要求しません · 支払いは本人が承認したときだけ実行',
    privacy: 'プライバシーポリシー',
    terms: '利用規約',
    close: '閉じる'
  },
  es: {
    title: '¿Iniciar sesión con Pi?',
    body: 'Conecta tu cuenta Pi y tu registro de BEOM, tus votos y tu actividad se guardan de forma segura en tu cuenta.',
    pi: 'Iniciar sesión con Pi',
    guest: 'Ver como invitado',
    hide7: 'No mostrar durante 7 días',
    reassure: 'Solo nombre de usuario y aprobación de pagos · nunca pide contraseña ni frase de 24 palabras · los pagos solo se ejecutan cuando tú los apruebas',
    privacy: 'Política de privacidad',
    terms: 'Términos del servicio',
    close: 'Cerrar'
  },
  vi: {
    title: 'Đăng nhập bằng Pi?',
    body: 'Kết nối tài khoản Pi để hồ sơ BEOM, lượt bình chọn và hoạt động của bạn được lưu an toàn trong tài khoản.',
    pi: 'Đăng nhập Pi',
    guest: 'Xem với tư cách khách',
    hide7: 'Không hiện lại trong 7 ngày',
    reassure: 'Chỉ dùng tên người dùng và phê duyệt thanh toán · không bao giờ hỏi mật khẩu hay cụm từ 24 từ · giao dịch chỉ chạy khi bạn tự duyệt',
    privacy: 'Chính sách quyền riêng tư',
    terms: 'Điều khoản dịch vụ',
    close: 'Đóng'
  },
  fr: {
    title: 'Se connecter avec Pi ?',
    body: 'Connectez votre compte Pi : votre historique BEOM, vos votes et votre activité restent enregistrés en sécurité dans votre compte.',
    pi: 'Connexion Pi',
    guest: 'Parcourir en invité',
    hide7: 'Ne plus afficher pendant 7 jours',
    reassure: 'Nom d’utilisateur et approbation des paiements uniquement · ne demande jamais de mot de passe ni de phrase de 24 mots · les paiements ne s’exécutent que lorsque vous les approuvez',
    privacy: 'Politique de confidentialité',
    terms: "Conditions d'utilisation",
    close: 'Fermer'
  },
  pt: {
    title: 'Entrar com o Pi?',
    body: 'Conecte a sua conta Pi e o seu registo BEOM, os seus votos e a sua atividade ficam guardados em segurança na conta.',
    pi: 'Entrar com Pi',
    guest: 'Ver como visitante',
    hide7: 'Não mostrar durante 7 dias',
    reassure: 'Apenas nome de usuário e aprovação de pagamentos · nunca pede senha nem frase de 24 palavras · os pagamentos só ocorrem quando você aprova',
    privacy: 'Política de Privacidade',
    terms: 'Termos de Serviço',
    close: 'Fechar'
  },
  ru: {
    title: 'Войти с Pi?',
    body: 'Подключите аккаунт Pi — записи BEOM, голоса и активность будут надёжно сохранены в вашем аккаунте.',
    pi: 'Вход с Pi',
    guest: 'Смотреть как гость',
    hide7: 'Не показывать 7 дней',
    reassure: 'Только имя пользователя и подтверждение платежей · пароль и фразу из 24 слов не запрашиваем · платёж проходит только после вашего подтверждения',
    privacy: 'Политика конфиденциальности',
    terms: 'Условия использования',
    close: 'Закрыть'
  },
  id: {
    title: 'Masuk dengan Pi?',
    body: 'Hubungkan akun Pi Anda dan catatan BEOM, suara, serta aktivitas tersimpan aman di akun Anda.',
    pi: 'Masuk Pi',
    guest: 'Lihat sebagai tamu',
    hide7: 'Jangan tampilkan 7 hari',
    reassure: 'Hanya nama pengguna dan persetujuan pembayaran · tidak pernah meminta kata sandi atau frasa 24 kata · pembayaran hanya berjalan saat Anda menyetujuinya',
    privacy: 'Kebijakan Privasi',
    terms: 'Ketentuan Layanan',
    close: 'Tutup'
  }
};

/** 인증이 불가능한 환경의 정직한 안내 — 한국어·영어만 두고 다른 언어는 영어로 (짧은 문장) */
const NOTE: Record<'ko' | 'en', Record<NoteKind | 'copy' | 'copied' | 'connecting', string>> = {
  ko: {
    outside:
      'Pi 로그인은 Pi Browser 앱 안에서만 열립니다. 지금은 일반 브라우저라 주소만 복사해 두고, Pi Browser에서 열면 로그인할 수 있습니다.',
    unavailable: 'Pi Browser 안이지만 Pi 연결을 아직 불러오지 못했습니다. 잠시 뒤 다시 시도하거나 화면을 새로고침해 주세요.',
    failed: 'Pi 로그인이 완료되지 않았습니다. 다시 시도하거나 일반 화면으로 계속 보실 수 있습니다.',
    copy: '주소 복사',
    copied: '복사했습니다',
    connecting: 'Pi에 연결하는 중…'
  },
  en: {
    outside:
      'Pi sign-in works only inside the Pi Browser app. You are in a normal browser — copy the address below and open it in Pi Browser to sign in.',
    unavailable: 'You are in Pi Browser, but the Pi connection has not loaded yet. Try again in a moment or reload the page.',
    failed: 'Pi sign-in did not complete. You can try again, or keep browsing the normal screen.',
    copy: 'Copy address',
    copied: 'Copied',
    connecting: 'Connecting to Pi…'
  }
};

/* ── 언어·앱 판별 ──────────────────────────────────────────────── */

/** 이 앱이 사용자가 직접 고른 언어를 남기는 localStorage 키 — 앱마다 자기 것만 읽는다. */
const APP_LANG_KEY: Record<ModalApp, string> = {
  kedheon: 'kedheon:lang',
  civil: 'civil:lang',
  factfilter: 'factfilter:lang',
  hangang: 'hangang:lang',
  xaea12: 'xaea12:lang'
};

/**
 * 이 앱에서 직접 고른 언어(localStorage) — 없으면 null.
 * 다른 앱의 저장값(예: kedheon:lang)은 이 앱 배경과 다를 수 있으므로 읽지 않는다.
 * (배경이 영어인데 지난번 다른 앱에서 고른 한국어 팝업이 뜨면 다시 한영이 섞인다)
 */
function readSavedLang(app: ModalApp): string | null {
  try {
    return window.localStorage.getItem(APP_LANG_KEY[app]);
  } catch {
    return null;
  }
}

/** 지금 화면의 언어 — 순수 판정은 lib 에 있고, 여기서는 브라우저 값만 모아 넘긴다. */
function readDocLang(app: ModalApp): LangCode {
  if (typeof window === 'undefined') return 'en';
  let urlLang: string | null = null;
  try {
    urlLang = new URLSearchParams(window.location.search).get('lang');
  } catch {
    /* URL 을 읽지 못하면 다음 단계로 */
  }
  const navLangs =
    typeof navigator !== 'undefined' && navigator.languages && navigator.languages.length
      ? [...navigator.languages]
      : typeof navigator !== 'undefined'
        ? [navigator.language]
        : [];

  return chooseFirstVisitLang({
    urlLang,
    savedLang: readSavedLang(app),
    docLang: document.documentElement.lang,
    navLangs
  });
}

/**
 * 호스트·경로·쿼리로 지금 화면이 어느 앱의 '첫 화면'인지 판별한다.
 * 첫 화면이 아니거나, 안내 문서이거나, 공유 딥링크면 null(팝업 없음).
 */
function detectApp(
  hostname: string,
  pathname: string,
  search: string,
  hash: string
): ModalApp | null {
  const host = (hostname || '').toLowerCase();
  const rawPath = (pathname || '/').toLowerCase();
  const path = rawPath.replace(/\/+$/, '') || '/';

  if (SKIP_PATH.test(path)) return null;

  /* 공유 딥링크 — 특정 글·투표·방을 보러 온 방문자의 본문을 막지 않는다. */
  try {
    const params = new URLSearchParams(search || '');
    for (const key of CONTENT_PARAMS) {
      if ((params.get(key) || '').trim()) return null;
    }
  } catch {
    /* 쿼리를 읽지 못하면 경로만으로 판단한다 */
  }
  if ((hash || '').replace(/^#/, '').trim()) return null;

  /* 서브도메인(civil.kedheon.com 등) — 미들웨어가 앱을 루트로 리라이트한다. */
  const sub = host.match(/^([a-z0-9-]+)\.kedheon\.com$/)?.[1] ?? '';
  if (sub && sub !== 'www') {
    // 모달 대상이 아닌 서브도메인(vendor.kedheon.com 등)은 경로가 '/'여도 띄우지 않는다.
    if (!(MODAL_APPS as string[]).includes(sub)) return null;
    const app = sub as ModalApp;
    // 주소창은 '/', 리라이트 뒤 경로는 '/<app>' — 둘 다 그 앱의 첫 화면이다.
    if (path === '/' || path === `/${app}`) return app;
    return null;
  }

  /* 본도메인·미리보기·로컬 — 경로로 판별 */
  if (path === '/') return 'kedheon';
  const direct = path.match(/^\/(civil|factfilter|hangang|xaea12)$/)?.[1];
  if (direct) return direct as ModalApp;
  return null;
}

/* ── 마운트 판별 (서버 렌더와 어긋나지 않게) ───────────────────── */

const noSubscribe = () => () => {};
const getTrue = () => true;
const getFalse = () => false;
const getHost = () => window.location.hostname;
const getEmpty = () => '';

export default function PiFirstVisitModal() {
  const pathname = usePathname() || '/';
  const mounted = useSyncExternalStore(noSubscribe, getTrue, getFalse);
  const host = useSyncExternalStore(noSubscribe, getHost, getEmpty);

  /*
   * 쿼리·해시는 브라우저에만 있으므로 마운트된 뒤에만 읽는다(서버 렌더는 null → 하이드레이션 불일치 없음).
   * 렌더 중에 읽기만 하는 순수 판단이라 setState → effect 를 쓰지 않는다.
   */
  if (!mounted) return null;
  const app = detectApp(host, pathname, window.location.search, window.location.hash);
  if (!app) return null;
  return <FirstVisitDialog key={app} app={app} />;
}

/* ── 실제 팝업 ─────────────────────────────────────────────────── */

function FirstVisitDialog({ app }: { app: ModalApp }) {
  const { status, inPiBrowser, username, uid, accessToken, connect } = usePi();
  const signedIn = !!username || !!accessToken || !!uid;

  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<LangCode>('en');
  const [phase, setPhase] = useState<'ask' | 'note'>('ask');
  const [noteKind, setNoteKind] = useState<NoteKind>('outside');
  const [keepOff, setKeepOff] = useState(true);
  const [copied, setCopied] = useState(false);
  const [address, setAddress] = useState('');

  const panelRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const bodyId = useId();
  const triedRef = useRef(false);
  /* 체크박스 값은 ref 로도 들고 있는다 — 닫기 콜백의 정체성이 바뀌면
     포커스 트랩이 다시 걸려 체크할 때마다 포커스가 튄다. */
  const keepOffRef = useRef(true);

  const t = COPY[lang];
  const n = NOTE[lang === 'ko' ? 'ko' : 'en'];
  const appLabel = APP_LABEL[app];

  const dismiss = useCallback(() => {
    setOpen(false);
    try {
      // 같은 탭에서는 다시 띄우지 않는다(공유 링크로 다시 들어와도 성가시지 않게).
      window.sessionStorage.setItem(sessionKey(app), '1');
      if (keepOffRef.current) {
        window.localStorage.setItem(hideKey(app), String(Date.now() + SEVEN_DAYS));
      }
    } catch {
      /* 저장소가 막힌 브라우저(사생활 보호 모드) — 이번 화면만 닫고 넘어간다 */
    }
  }, [app]);

  useDialogFocusTrap(open, panelRef, dismiss);

  /* 띄울지 말지 — 인증 여부·저장된 재노출 금지·Pi 상태가 정해진 뒤에만 결정한다. */
  useEffect(() => {
    // 이미 로그인된 상태면 예약하지 않는다(렌더에서도 portal 을 그리지 않는다).
    if (signedIn) return;
    // Pi 상태를 아직 모르는 동안(detecting)이나 인증 진행 중에는 띄우지 않는다.
    if (status === 'detecting' || status === 'connecting') return;

    let blocked = false;
    try {
      const until = Number(window.localStorage.getItem(hideKey(app)) || 0);
      if (Number.isFinite(until) && until > Date.now()) blocked = true;
      if (window.sessionStorage.getItem(sessionKey(app)) === '1') blocked = true;
    } catch {
      /* 저장소를 못 읽으면 그냥 띄운다 — 판단은 사용자가 다시 한다 */
    }
    if (blocked) return;

    // 첫 페인트가 끝난 뒤 한 박자 쉬고 띄운다(히어로·이미지 로딩과 겹치지 않게).
    const timer = window.setTimeout(() => {
      setLang(readDocLang(app));
      try {
        setAddress(window.location.href);
      } catch {
        setAddress('');
      }
      setPhase('ask');
      setOpen(true);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [app, signedIn, status]);

  /* 앱이 언어를 바꾸면(Hangang·FactFilter 언어 선택) 팝업도 따라간다. */
  useEffect(() => {
    if (!open) return;
    const sync = () => setLang(readDocLang(app));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    return () => obs.disconnect();
  }, [open, app]);

  /* [Pi 로그인] 뒤 결과 — 성공하면 사라지고(렌더에서 닫힘), 끝내 안 되면 정직하게 안내한다. */
  useEffect(() => {
    if (!triedRef.current) return;
    if (signedIn) {
      triedRef.current = false;
      return;
    }
    if (status === 'connecting' || status === 'detecting') return;
    triedRef.current = false;
    /* 결과 문구는 다음 틱에 반영한다 — effect 본문에서 바로 setState 하면 연쇄 렌더가 생긴다. */
    const kind: NoteKind = status === 'unavailable' ? 'unavailable' : 'failed';
    const timer = window.setTimeout(() => {
      setNoteKind(kind);
      setPhase('note');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [status, signedIn]);

  const onLogin = useCallback(() => {
    if (status === 'connecting') return;
    if (!inPiBrowser) {
      setNoteKind('outside');
      setPhase('note');
      return;
    }
    if (status === 'unavailable') {
      setNoteKind('unavailable');
      setPhase('note');
      return;
    }
    triedRef.current = true;
    setPhase('ask'); // '연결 중…' 은 버튼이 보여 준다 — 결과가 정해진 뒤에 안내로 넘어간다
    connect();
  }, [connect, inPiBrowser, status]);

  /* SDK 가 응답하지 않아 상태가 그대로면 영원히 '연결 중'에 머문다 — 20초 뒤 정직하게 안내한다. */
  useEffect(() => {
    if (!triedRef.current || status !== 'connecting') return;
    const timer = window.setTimeout(() => {
      if (!triedRef.current) return;
      triedRef.current = false;
      setNoteKind('failed');
      setPhase('note');
    }, 20000);
    return () => window.clearTimeout(timer);
  }, [status]);

  const copyAddress = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(address || window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }, [address]);

  /** 버튼·본문이 함께 쓰는 '연결 중' 상태 — Pi Browser 안에서 authenticate() 가 도는 동안 */
  const connecting = status === 'connecting';

  const noteText = useMemo(() => n[noteKind], [n, noteKind]);

  if (!open || signedIn) return null;

  const panel = (
    <div
      className="fixed inset-0 z-[3600] flex items-center justify-center bg-black/45 px-4 py-6"
      onClick={dismiss}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-[21.5rem] rounded-xl border border-[#E5E7EB] bg-white px-4 pb-4 pt-3 text-left shadow-[0_18px_50px_rgba(16,24,40,0.24)] focus:outline-none sm:max-w-[23rem] sm:px-5 sm:pb-5"
      >
        {/* 머리 — 앱 이름 · 닫기 */}
        <div className="flex items-center justify-between gap-2">
          <p className="t-tag truncate text-[#8b95a1]">
            <span aria-hidden="true" className="mr-1">🐾</span>
            {appLabel}
          </p>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t.close}
            className="-mr-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#8b95a1] transition-colors hover:bg-neutral-100 hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          >
            <span aria-hidden="true" className="text-[length:calc(16px*var(--pi-scale))] leading-none">
              ✕
            </span>
          </button>
        </div>

        <h2
          id={titleId}
          className="mt-0.5 pr-2 text-[length:calc(17px*var(--pi-scale))] font-bold leading-[1.35] text-[#191f28] break-keep"
        >
          {t.title}
        </h2>
        <p
          id={bodyId}
          className="mt-1.5 text-[length:calc(13px*var(--pi-scale))] leading-[1.6] text-[#4e5968] break-keep"
        >
          {phase === 'ask' ? t.body : noteText}
        </p>

        {/* 지갑 권한 없음 안심 — 무박스 1줄, 회색 글자 */}
        <p className="mt-1.5 text-[length:calc(11.5px*var(--pi-scale))] leading-[1.5] text-[#6b7684] break-keep">
          {t.reassure}
        </p>

        {/* Pi Browser 밖이면 주소를 복사해 갈 수 있게 (정직한 안내 + 다음 행동) */}
        {phase === 'note' && noteKind === 'outside' && address && (
          <div className="mt-2.5 flex items-center justify-between gap-2 border-y border-[#E5E7EB] py-1.5">
            <code
              translate="no"
              className="notranslate min-w-0 flex-1 truncate font-mono text-[length:calc(11.5px*var(--pi-scale))] text-[#4e5968]"
            >
              {address.replace(/^https?:\/\//, '')}
            </code>
            <button
              type="button"
              onClick={copyAddress}
              className="relative inline-flex min-h-[44px] shrink-0 items-center px-2 text-[length:calc(12px*var(--pi-scale))] font-semibold text-[#191f28] underline underline-offset-[3px] decoration-[#191f28]/30 transition-colors hover:decoration-[#191f28]"
            >
              {copied ? n.copied : n.copy}
            </button>
          </div>
        )}

        {/* 버튼 — 이 팝업의 주인공은 하나뿐([Pi 로그인]) */}
        <div className="mt-3.5 space-y-2">
          <button
            type="button"
            onClick={onLogin}
            disabled={connecting}
            className="w-full min-h-[48px] rounded-lg bg-[#191f28] px-3 text-[length:calc(14px*var(--pi-scale))] font-bold text-white transition-colors hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#191f28] active:scale-[0.99] disabled:opacity-60"
          >
            {connecting ? n.connecting : t.pi}
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="w-full min-h-[44px] rounded-lg border border-[#d1d6db] bg-white px-3 text-[length:calc(13px*var(--pi-scale))] font-semibold text-[#333d4b] transition-colors hover:border-[#8b95a1] hover:text-[#191f28] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          >
            {t.guest}
          </button>
        </div>

        {/* 7일간 다시 보지 않기 — 누르기 쉬운 44px 줄 */}
        <label className="mt-1 flex min-h-[44px] cursor-pointer items-center gap-2 text-[length:calc(12.5px*var(--pi-scale))] text-[#6b7684]">
          <input
            type="checkbox"
            checked={keepOff}
            onChange={e => {
              keepOffRef.current = e.target.checked;
              setKeepOff(e.target.checked);
            }}
            className="h-4 w-4 shrink-0 accent-[#191f28] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          />
          <span className="break-keep">{t.hide7}</span>
        </label>

        {/* 법적 문서 — Pi 메인넷 리스팅 요건 */}
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 border-t border-[#E5E7EB] pt-2">
          <a
            href="/privacy"
            className="inline-flex min-h-[32px] items-center text-[length:calc(11.5px*var(--pi-scale))] text-[#8b95a1] underline underline-offset-2 decoration-[#d1d6db] transition-colors hover:text-[#191f28] hover:decoration-[#191f28]"
          >
            {t.privacy}
          </a>
          <span aria-hidden="true" className="text-[length:calc(11.5px*var(--pi-scale))] text-[#d1d6db]">
            ·
          </span>
          <a
            href="/terms"
            className="inline-flex min-h-[32px] items-center text-[length:calc(11.5px*var(--pi-scale))] text-[#8b95a1] underline underline-offset-2 decoration-[#d1d6db] transition-colors hover:text-[#191f28] hover:decoration-[#191f28]"
          >
            {t.terms}
          </a>
        </div>
      </div>
    </div>
  );

  return createPortal(panel, document.body);
}
