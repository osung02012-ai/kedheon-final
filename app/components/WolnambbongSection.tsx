'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BANK_KEY,
  TABLE_KEY,
  chipsNow,
  FOOTPRINT_CHIPS,
  FOOTPRINT_DAILY_MAX,
  INVITE_CHIPS,
  INVITE_DAILY_MAX,
  LOW_CHIPS,
  MISSION_MIN_AWAY_MS,
  START_CHIPS,
  ensureDevice,
  ensureStartChips,
  grantChips,
  inviteUrl,
  kstDay,
  missionsLeft,
  readLoop,
  rollDay,
  writeLoop,
  type LoopBox,
  type MissionId
} from '../lib/wolnambbongChips';

/**
 * 월남뽕 · 케데헌 본진 합류 (kedheon.com 첫 화면)
 * ------------------------------------------------------------------
 *  · 게임(public/wolnambbong.html)을 이 화면 안에서 전체 화면으로 연다(iframe).
 *    같은 오리진이라 지갑(wnb.bank_v1)을 그대로 함께 쓴다 — 설치·로그인 없이 한 판.
 *  · 무료 칩 순환 루프
 *      ① 신규 방문자 웰컴 칩 20,000 (기기당 1회, 자동)
 *      ② 칩이 부족하면 발자국 미션 — FactFilter · Hangang을 20초 이상 둘러보고 돌아오면
 *         앱당 10,000 칩(하루 3회)
 *      ③ 친구 유입 보상 — 내 링크로 들어온 친구가 한 판 하면 20,000 칩(하루 5명)
 *  · 코어팀 규정: 칩·BEOM은 100% 무료 활동 점수. 환전·출금·현금화 불가,
 *    Pi 결제·도박·베팅과 무관. 이 카드에는 Pi 결제 요소를 두지 않는다.
 *  · 문구는 KR/EN 두 벌, 나머지 언어는 EN 폴백(본진 HERO와 같은 규칙).
 */

type L2 = 'KR' | 'EN';
type TabId = 'play' | 'chips' | 'invite';

const T = {
  KR: {
    identity: 'AI 2~4인 · 오프라인 2~6인 · 기록은 이 브라우저에만',
    cardNote: 'AI 2~4인 · 오프라인 2~6인 · 기록은 이 브라우저에만',
    reassure: '닉네임 연동 전용 · 비밀번호·비밀구절(24단어) 미요구 · 무료 체험(결제 없음)',
    chipLabel: '내 칩',
    chipNote: '게임과 같은 지갑',
    lowBadge: '칩 부족',
    tabAria: '월남뽕 메뉴',
    tabs: {
      play: { icon: '🃏', label: '지금 플레이', sub: '30초 한 판' },
      chips: { icon: '🎟️', label: '칩 충전', sub: '무료 칩' },
      invite: { icon: '📨', label: '친구 초대', sub: '1명 +2만' }
    },
    playTitle: '게임 방법',
    playStart: '지금 플레이',
    playRules: '두 패 사이의 숫자가 나오면 승리!',
    playModes: '칩이 떨어지면 발자국 미션으로 충전하세요.',
    playImgAlt: '화투 세 장 — 가운데 7이 두 패(2·10) 사이에 들어온 승리 예시',
    playNote: '칩은 무료 활동 점수입니다. 판 기록은 이 브라우저에만 남습니다.',
    invitedArrival: '친구 초대 링크로 도착했습니다 — 한 판 하면 초대한 친구에게 칩이 갑니다.',
    lowTitle: '칩이 부족합니다',
    lowBody: '발자국 미션으로 무료 칩을 충전하고 이어서 하세요.',
    lowCta: '충전하러 가기',
    walletTitle: '지갑 칩',
    walletNote: '게임과 같은 지갑입니다. 판이 끝나면 남은 칩이 지갑으로 돌아옵니다.',
    bonusTitle: 'Pi 로그인 보너스 · 일일 출석 칩',
    bonusDesc: 'Pi 로그인하면 보너스 칩(25,000)과 명예 좌석을 드립니다. 일일 출석·부활 칩(15,000)은 로그인한 계정에 하루 1회 드립니다.',
    noCash: '칩은 현금화·양도할 수 없습니다',
    welcomeDone: (n: string) => `시작 머니 ${n} 지급 완료`,
    welcomeBtn: (n: string) => `시작 머니 ${n} 받기`,
    missionTitle: '발자국 충전 미션',
    missionDesc: 'FactFilter · Hangang을 20초 이상 둘러보고 이 화면으로 돌아오면 앱당 10,000 칩을 드립니다.',
    missionToday: (done: number, max: number) => `오늘 ${done} / ${max}회`,
    missionDone: '완료',
    missionGo: '다녀오기',
    missionAway: (left: number) => `조금만 더 둘러보고 오세요 — ${left}초 남았습니다.`,
    missionGranted: (label: string, n: string) => `${label} 발자국 확인 · +${n} 칩 충전`,
    missionLeft: '오늘 미션을 모두 마쳤습니다. 내일 다시 열립니다.',
    inviteTitle: '친구 유입 보상',
    inviteDesc: '내 링크로 친구가 들어와 한 판 하면 20,000 칩. 하루 5명까지 드립니다.',
    inviteCopy: '초대 링크 복사',
    inviteCopied: '초대 링크를 복사했습니다. 붙여넣기로 보내 주세요.',
    inviteFail: '복사하지 못했습니다. 아래 링크를 길게 눌러 복사해 주세요.',
    inviteCount: (joined: number, paid: number, max: number) => `유입 ${joined}명 · 오늘 보상 ${paid}/${max}`,
    inviteChecking: '유입 집계 확인 중…',
    inviteOff: '집계 서버에 연결하지 못했습니다. 링크는 그대로 동작하고, 확인되는 대로 칩이 들어옵니다.',
    inviteReward: (n: number, amount: string) => `친구 ${n}명 유입 · +${amount} 칩`,
    inviteCap: '오늘 보상 한도(5명)를 채웠습니다. 남은 유입은 내일 정산됩니다.',
    ariaName: '월남뽕 · K-HWATU BETWEEN',
    rule: '월남뽕 칩과 🐾 BEOM은 100% 무료 활동 점수입니다. Pi·현금으로 환전·출금·현금화할 수 없고, Pi 결제·도박·베팅과 무관합니다.',
    close: '게임 닫기',
    gameAria: '월남뽕 · K-HWATU BETWEEN 게임',
    missions: {
      factfilter: { name: 'FactFilter', task: '오늘 이슈 하나 확인하고 오기' },
      hangul: { name: 'Hangang · 한글 체험', task: '한글 도우미 한 바퀴 둘러보기' },
      fan: { name: 'Hangang · 팬심방', task: '팬심방에서 인사 한 줄 남기기' }
    }
  },
  EN: {
    identity: 'AI 2–4 players · pass-and-play 2–6 · records stay in this browser',
    cardNote: 'AI 2–4 players · pass-and-play 2–6 · records stay in this browser',
    reassure: 'Username only — never asks for password or passphrase · free play (no payments)',
    chipLabel: 'MY CHIPS',
    chipNote: 'same wallet as the game',
    lowBadge: 'LOW',
    tabAria: 'Wolnambbong menu',
    tabs: {
      play: { icon: '🃏', label: 'Play now', sub: '30 sec a round' },
      chips: { icon: '🎟️', label: 'Refill', sub: 'free chips' },
      invite: { icon: '📨', label: 'Invite', sub: '+20k per friend' }
    },
    playTitle: 'How to play',
    playStart: 'Play now',
    playRules: 'Win when the third card lands between the two hands!',
    playModes: 'Out of chips? Refill with a footprint mission.',
    playImgAlt: 'Three hwatu cards — the middle 7 lands between the two hands (2 and 10)',
    playNote: 'Chips are free activity points. Match records stay in this browser.',
    invitedArrival: 'You arrived from a friend’s invite — finish one round and your friend earns chips.',
    lowTitle: 'Out of chips',
    lowBody: 'Refill with a footprint mission and keep playing.',
    lowCta: 'Go refill',
    walletTitle: 'Wallet chips',
    walletNote: 'The same wallet the game uses. Chips left over return here after a round.',
    bonusTitle: 'Pi sign-in bonus · daily chips',
    bonusDesc: 'Sign in with Pi to get bonus chips (25,000) and an honor seat. Daily attendance / revive chips (15,000) go to a signed-in account once a day.',
    noCash: 'Chips cannot be cashed out or transferred.',
    welcomeDone: (n: string) => `Starting chips ${n} credited`,
    welcomeBtn: (n: string) => `Claim starting chips ${n}` ,
    missionTitle: 'Footprint refill',
    missionDesc: 'Browse FactFilter or Hangang for 20 seconds and come back — 10,000 chips per app.',
    missionToday: (done: number, max: number) => `${done} / ${max} today`,
    missionDone: 'DONE',
    missionGo: 'Visit',
    missionAway: (left: number) => `A little longer — ${left}s to go.`,
    missionGranted: (label: string, n: string) => `${label} footprint confirmed · +${n} chips`,
    missionLeft: 'All missions done today. They reopen tomorrow.',
    inviteTitle: 'Friend referral reward',
    inviteDesc: 'When a friend joins with your link and plays one round, you get 20,000 chips — up to 5 a day.',
    inviteCopy: 'Copy invite link',
    inviteCopied: 'Invite link copied. Paste it to send.',
    inviteFail: 'Could not copy. Press and hold the link below to copy it.',
    inviteCount: (joined: number, paid: number, max: number) => `${joined} joined · paid today ${paid}/${max}`,
    inviteChecking: 'Checking referral count…',
    inviteOff: 'The counting server is unreachable. Your link still works and chips arrive once it answers.',
    inviteReward: (n: number, amount: string) => `${n} friend(s) joined · +${amount} chips`,
    inviteCap: 'Daily cap (5) reached. Remaining joins settle tomorrow.',
    ariaName: 'Wolnambbong · K-HWATU BETWEEN',
    rule: 'Wolnambbong chips and 🐾 BEOM are 100% free activity points. They cannot be exchanged, withdrawn or cashed out, and have nothing to do with Pi payments, gambling or betting.',
    close: 'Close game',
    gameAria: 'Wolnambbong · K-HWATU BETWEEN game',
    missions: {
      factfilter: { name: 'FactFilter', task: 'Check one issue today' },
      hangul: { name: 'Hangang · Hangul', task: 'Browse the Hangul helper' },
      fan: { name: 'Hangang · Fan room', task: 'Say hello in the fan room' }
    }
  }
} as const;

/** 안내 문장은 그릴 때 현재 언어로 만든다 — 언어를 바꿔도 한국어가 남지 않는다 */
function noticeText(n: Notice, t: (typeof T)['KR'] | (typeof T)['EN']): string {
  switch (n.k) {
    case 'welcome':
      return t.welcomeDone(fmt(START_CHIPS));
    case 'missionAway':
      return t.missionAway(n.sec);
    case 'missionGranted':
      return t.missionGranted(t.missions[n.id].name, fmt(FOOTPRINT_CHIPS));
    case 'missionLeft':
      return t.missionLeft;
    case 'inviteReward':
      return t.inviteReward(n.n, fmt(n.n * INVITE_CHIPS));
    case 'inviteCap':
      return t.inviteCap;
    case 'copy':
      return n.ok ? t.inviteCopied : t.inviteFail;
    case 'low':
      return t.lowBody;
    default:
      return '';
  }
}

const MISSION_URL: Record<MissionId, string> = {
  factfilter: 'https://factfilter.kedheon.com/?from=kedheon-wnb',
  hangul: 'https://hangang.kedheon.com/?tab=hangul',
  fan: 'https://hangang.kedheon.com/?tab=fan'
};

const MISSION_ORDER: MissionId[] = ['factfilter', 'hangul', 'fan'];

const fmt = (n: number) => Math.max(0, Math.floor(n)).toLocaleString('en-US');

type NoticeKind = 'ok' | 'info' | 'error';
/** 떠 있는 안내 — 문장이 아니라 '무슨 일이 있었는지'를 담아 두고 그릴 때 현재 언어로 만든다 */
type Notice =
  | { kind: NoticeKind; k: 'welcome' }
  | { kind: NoticeKind; k: 'missionAway'; sec: number }
  | { kind: NoticeKind; k: 'missionGranted'; id: MissionId }
  | { kind: NoticeKind; k: 'missionLeft' }
  | { kind: NoticeKind; k: 'inviteReward'; n: number }
  | { kind: NoticeKind; k: 'inviteCap' }
  | { kind: NoticeKind; k: 'copy'; ok: boolean }
  | { kind: NoticeKind; k: 'low' };

export default function WolnambbongSection({ lang }: { lang: string }) {
  const L = T[(lang === 'KR' ? 'KR' : 'EN') as L2];

  const [mounted, setMounted] = useState(false);
  const [tab, setTab] = useState<TabId>('play');
  const [chips, setChips] = useState(0);
  const [box, setBox] = useState<LoopBox>({ day: '', welcome: 0, missions: {}, invitesPaid: 0, invitesToday: 0, granted: 0 });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [copied, setCopied] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [frameSrc, setFrameSrc] = useState('');
  const [refCode, setRefCode] = useState('');
  const [device, setDevice] = useState('');
  const [joined, setJoined] = useState(0);
  const [inviteState, setInviteState] = useState<'idle' | 'loading' | 'ok' | 'off'>('idle');
  const [pendingId, setPendingId] = useState<MissionId | null>(null);

  const boxRef = useRef<LoopBox>(box);
  const pendingRef = useRef<{ id: MissionId; startedAt: number; away: number; awayAt: number } | null>(null);
  const playingRef = useRef(false);
  const inviteAt = useRef(0);

  const commit = useCallback((next: LoopBox) => {
    boxRef.current = next;
    writeLoop(next);
    setBox(next);
  }, []);

  /** 칩 충전 — 지갑에 더하고 루프 상태(받은 합계)도 함께 남긴다 */
  const give = useCallback(
    (amount: number, base?: LoopBox): LoopBox => {
      grantChips(amount);
      setChips(chipsNow());
      const from = base || boxRef.current;
      const next = { ...from, granted: from.granted + amount };
      commit(next);
      return next;
    },
    [commit]
  );

  /* ── 첫 진입: 지갑·루프 복원 + 시작 머니 1회 지급(게임과 같은 규칙) ───────── */
  useEffect(() => {
    const dev = ensureDevice();
    setDevice(dev);
    let b = rollDay(readLoop(), kstDay());
    /* ★ 게임 bankInit 과 같은 규칙 — 지갑이 비어 있을 때만 max(보유, 50,000) 을 넣고
       seedDay 는 건드리지 않는다. 예전에는 본진 20,000 + 게임 시드 50,000 으로
       단독판(xaea12)과 시작 금액이 달라졌다. */
    const start = ensureStartChips();
    setChips(start.chips);
    if (start.granted && !b.welcome) {
      b = { ...b, welcome: Date.now() };
      commit({ ...b, granted: b.granted + start.amount });
      setNotice({ kind: 'ok', k: 'welcome' });
    } else {
      commit(b);
    }
    try {
      const m = /[?&]ref=([a-z0-9]{8,40})/i.exec(window.location.search || '');
      if (m && m[1].toLowerCase() !== dev) setRefCode(m[1].toLowerCase());
    } catch {
      /* 주소를 읽지 못하면 초대 도착 안내만 생략한다 */
    }
    setMounted(true);
    // 언어가 바뀌어도 웰컴 칩은 다시 지급하지 않는다(최초 1회).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── 지갑 동기화: 게임이 지갑을 고치면(다른 창·iframe) 바로 반영 ───── */
  useEffect(() => {
    const sync = () => setChips(chipsNow());
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === BANK_KEY || e.key === TABLE_KEY) sync();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', sync);
    };
  }, []);

  /* ── 발자국 미션: 다른 앱에 다녀온 시간을 재서 20초 이상이면 인정 ──── */
  const completeMission = useCallback(
    (id: MissionId) => {
      const today = kstDay();
      const cur = rollDay(boxRef.current, today);
      if (cur.missions[id] || missionsLeft(cur) <= 0) {
        pendingRef.current = null;
        setPendingId(null);
        return;
      }
      const next = { ...cur, missions: { ...cur.missions, [id]: Date.now() } };
      pendingRef.current = null;
      setPendingId(null);
      give(FOOTPRINT_CHIPS, next);
      setNotice({ kind: 'ok', k: 'missionGranted', id });
    },
    [give, L]
  );

  useEffect(() => {
    const complete = (id: MissionId) => completeMission(id);
    const leave = () => {
      const p = pendingRef.current;
      if (!p || p.awayAt || playingRef.current) return;
      p.awayAt = Date.now();
    };
    /* 돌아오면 끝난다 — ① 탭이 다시 보이거나 창에 초점이 오면(주 경로)
       ② 그래도 안 잡히는 브라우저(헤드리스·일부 WebView)를 위해, 화면을 한 번
          누르거나 스크롤하면 그때 다녀온 시간을 다시 센다(보조 경로). */
    const back = () => {
      const p = pendingRef.current;
      if (!p || !p.awayAt) return;
      p.away += Math.max(0, Date.now() - p.awayAt);
      p.awayAt = 0;
      if (playingRef.current) return;
      if (p.away >= MISSION_MIN_AWAY_MS) complete(p.id);
      else
        setNotice({ kind: 'info', k: 'missionAway', sec: Math.ceil((MISSION_MIN_AWAY_MS - p.away) / 1000) });
    };
    const touch = () => {
      const p = pendingRef.current;
      if (!p || playingRef.current) return;
      /* 떠난 시각이 없으면(가시성 사건이 안 온 환경) 누른 순간까지를 체류로 본다 */
      const away = p.away + (p.awayAt ? Math.max(0, Date.now() - p.awayAt) : Math.max(0, Date.now() - p.startedAt));
      if (away >= MISSION_MIN_AWAY_MS) complete(p.id);
    };
    const onVis = () => (document.visibilityState === 'hidden' ? leave() : back());
    window.addEventListener('blur', leave);
    window.addEventListener('focus', back);
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('pointerdown', touch, { passive: true });
    document.addEventListener('keydown', touch);
    return () => {
      window.removeEventListener('blur', leave);
      window.removeEventListener('focus', back);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('pointerdown', touch);
      document.removeEventListener('keydown', touch);
    };
  }, [completeMission, L]);

  const startMission = (id: MissionId) => {
    if (box.missions[id]) return;
    if (missionsLeft(box) <= 0) {
      setNotice({ kind: 'info', k: 'missionLeft' });
      return;
    }
    pendingRef.current = { id, startedAt: Date.now(), away: 0, awayAt: 0 };
    setPendingId(id);
    setNotice({ kind: 'info', k: 'missionAway', sec: Math.ceil(MISSION_MIN_AWAY_MS / 1000) });
  };

  /* ── 친구 유입 보상: 서버 집계(me.invites)와 지급 기록을 맞춘다 ────── */
  const loadInvites = useCallback(async () => {
    const dev = device || ensureDevice();
    if (!dev) return;
    if (Date.now() - inviteAt.current < 20_000 && inviteState === 'ok') return;
    inviteAt.current = Date.now();
    setInviteState('loading');
    try {
      const res = await fetch(`/api/wolnambbong/board?device=${encodeURIComponent(dev)}`, { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; available?: boolean; me?: { invites?: number } | null }
        | null;
      if (!data || !data.available) {
        setInviteState('off');
        return;
      }
      const total = Math.max(0, Math.floor(Number(data.me?.invites) || 0));
      setJoined(total);
      setInviteState('ok');
      const cur = rollDay(boxRef.current, kstDay());
      const due = Math.max(0, total - cur.invitesPaid);
      const room = Math.max(0, INVITE_DAILY_MAX - cur.invitesToday);
      const pay = Math.min(due, room);
      if (pay > 0) {
        const next = {
          ...cur,
          invitesPaid: cur.invitesPaid + pay,
          invitesToday: cur.invitesToday + pay
        };
        give(pay * INVITE_CHIPS, next);
        setNotice({ kind: 'ok', k: 'inviteReward', n: pay });
      } else if (due > 0 && room === 0) {
        commit(cur);
        setNotice({ kind: 'info', k: 'inviteCap' });
      } else {
        commit(cur);
      }
    } catch {
      setInviteState('off');
    }
  }, [device, inviteState, give, commit, L]);

  useEffect(() => {
    if (tab !== 'invite' || !mounted) return;
    void loadInvites();
    // 탭을 다시 열 때만 새로 확인한다(과도한 호출 방지).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, mounted]);

  /* ── 게임 전체 화면(iframe) ──────────────────────────────────────── */
  const openPlay = () => {
    const params = new URLSearchParams({ embed: '1' });
    if (refCode) params.set('ref', refCode);
    setFrameSrc(`/wolnambbong.html?${params.toString()}`);
    setChips(chipsNow());
    setPlaying(true);
  };

  const closePlay = useCallback(
    (toChips?: boolean) => {
      setPlaying(false);
      setFrameSrc('');
      setChips(chipsNow());
      if (toChips) {
        setTab('chips');
        setNotice({ kind: 'info', k: 'low' });
      }
    },
    [L]
  );

  useEffect(() => {
    playingRef.current = playing;
    if (!playing) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePlay();
    };
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; reason?: string } | null;
      if (d && d.type === 'wnb:exit') closePlay(d.reason === 'chips');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('message', onMsg);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMsg);
    };
  }, [playing, closePlay]);

  /* ── 초대 링크 ────────────────────────────────────────────────────── */
  const copyInvite = async () => {
    const url = inviteUrl(device || ensureDevice());
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      try {
        const el = document.createElement('textarea');
        el.value = url;
        el.setAttribute('readonly', '');
        el.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0';
        document.body.appendChild(el);
        el.select();
        ok = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        ok = false;
      }
    }
    setCopied(ok);
    setNotice({ kind: ok ? 'ok' : 'error', k: 'copy', ok });
  };

  const low = chips < LOW_CHIPS;
  const doneCount = Object.keys(box.missions).length;
  const left = missionsLeft(box);

  const tabBtn = (id: TabId) => {
    const on = tab === id;
    const t = L.tabs[id];
    return (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={on}
        aria-controls={`wnb-panel-${id}`}
        id={`wnb-tab-${id}`}
        onClick={() => setTab(id)}
        className={`min-h-[56px] md:min-h-[44px] px-1 md:px-3 pb-1.5 pt-2 border-b-2 flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-1.5 transition-colors active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#191f28] ${
          on ? 'border-[#191f28] text-[#191f28]' : 'border-transparent text-[#6b7684] hover:text-[#191f28]'
        }`}
      >
        <span aria-hidden translate="no" className="notranslate leading-none text-[length:calc(16px*var(--pi-scale))]">
          {t.icon}
        </span>
        <span className="t-tag font-bold leading-tight">{t.label}</span>
        <span className="t-tag leading-tight opacity-60">{t.sub}</span>
      </button>
    );
  };

  return (
    <section
      id="wolna"
      aria-label={L.ariaName}
      className="scroll-mt-24 text-left"
    >
      {/* 1단 · 지갑 상태 (게임과 같은 지갑) + 한 줄 정체성 — 박스 없음 */}
      <div className="pb-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="t-tag font-bold text-[#6b7684]">{L.chipLabel}</span>
          <strong translate="no" className="notranslate t-card font-mono leading-none text-[#191f28]">
            {mounted ? fmt(chips) : '—'}
          </strong>
          {low && mounted && (
            <span translate="no" className="notranslate t-tag font-bold text-[#dc2626] leading-none">
              {L.lowBadge}
            </span>
          )}
          <span className="t-tag text-[#6b7684]">{L.chipNote}</span>
          {low && mounted && (
            <button
              type="button"
              onClick={() => setTab('chips')}
              className="ml-auto t-tag font-bold text-[#dc2626] hover:text-[#191f28] transition-colors"
            >
              {L.lowCta} →
            </button>
          )}
        </div>
        <p className="t-tag text-[#6b7684] mt-1.5">{L.identity}</p>
        {/* 안심 문구 — 무료 체험은 Pi.authenticate(['username'])만 쓴다(2026-12-19): 지갑 권한·결제 없음 */}
        <p className="t-tag text-[#6b7684] mt-1 leading-[1.5] break-keep">{L.reassure}</p>
      </div>

      <div className="border-t border-[#e5e8eb]" aria-hidden="true" />

      {/* 3단 · 밑줄 탭 3개 — 고른 하나만 아래에 그린다 */}
      <div role="tablist" aria-label={L.tabAria} className="grid grid-cols-3 gap-2 md:flex md:justify-start md:gap-3">
        {(['play', 'chips', 'invite'] as TabId[]).map(tabBtn)}
      </div>

      <div className="pt-4 pb-1">
        {/* ── 지금 플레이 ─────────────────────────────────────────── */}
        {tab === 'play' && (
          <div role="tabpanel" id="wnb-panel-play" aria-labelledby="wnb-tab-play" className="space-y-2.5">
            {refCode && (
              <p className="t-sub text-[#4e5968] border-l-2 border-[#8b95a1] pl-2.5 py-0.5">
                {L.invitedArrival}
              </p>
            )}
            <button
              type="button"
              onClick={openPlay}
              className="w-full md:w-auto bg-[#191f28] text-white t-btn px-5 md:px-7 py-3.5 rounded-md hover:bg-[#2b3340] transition-colors active:scale-[0.99]"
            >
              {L.playStart} →
            </button>
            {/* 도해는 사진 썸네일로 남기고, 겉상자는 없애 글과 나란히 놓는다 */}
            <div className="md:flex md:items-start md:gap-4">
              <img
                src="/wolnambbong-preview.webp"
                alt={L.playImgAlt}
                width={640}
                height={336}
                loading="lazy"
                decoding="async"
                className="block w-full h-auto border border-[#e5e8eb] md:w-[52%] md:shrink-0"
              />
              <div className="pt-2.5 md:pt-0 md:flex-1 md:min-w-0">
                <p className="t-tag font-bold text-[#6b7684]">{L.playTitle}</p>
                <p className="t-card text-[#191f28] leading-snug mt-1">{L.playRules}</p>
                <p className="t-sub-snug text-[#4e5968] leading-[1.55] mt-1">{L.playModes}</p>
              </div>
            </div>
            {low && mounted && (
              <div className="border-l-2 border-[#dc2626] pl-2.5 py-0.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="t-card text-[#191f28]">{L.lowTitle}</p>
                  <p className="t-sub text-[#4e5968] mt-0.5">{L.lowBody}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('chips')}
                  className="shrink-0 self-center t-tag font-bold text-[#dc2626] hover:text-[#191f28] transition-colors"
                >
                  {L.lowCta} →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── 칩 충전 (무료 칩 + 발자국 미션) ───────────────────────── */}
        {tab === 'chips' && (
          <div role="tabpanel" id="wnb-panel-chips" aria-labelledby="wnb-tab-chips" className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#e5e8eb] pb-1.5">
              <p className="t-card text-[#191f28]">{L.walletTitle}</p>
              <p translate="no" className="notranslate t-card font-mono text-[#191f28]">
                {mounted ? fmt(chips) : '—'}
              </p>
            </div>
            <p className="t-sub text-[#6b7684]">{L.walletNote}</p>
            <p className="t-tag text-[#4e5968]">{L.welcomeDone(fmt(START_CHIPS))}</p>

            <div className="border-t border-[#e5e8eb] pt-2">
              <p className="t-card text-[#191f28]">{L.bonusTitle}</p>
              <p className="t-sub text-[#4e5968] mt-0.5 leading-[1.55]">{L.bonusDesc}</p>
              <p className="t-tag text-[#6b7684] mt-1">{L.noCash}</p>
            </div>

            <div className="pt-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="t-card text-[#191f28]">{L.missionTitle}</p>
                <span translate="no" className="notranslate t-tag text-[#6b7684]">
                  {L.missionToday(doneCount, FOOTPRINT_DAILY_MAX)}
                </span>
              </div>
              <p className="t-sub text-[#6b7684] mt-0.5">{L.missionDesc}</p>
            </div>

            <ul className="divide-y divide-[#e5e8eb] border-t border-[#e5e8eb]">
              {MISSION_ORDER.map(id => {
                const done = Boolean(box.missions[id]);
                const waiting = pendingId === id;
                return (
                  <li
                    key={id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className={`t-card truncate ${done ? 'text-[#6b7684]' : 'text-[#191f28]'}`}>{L.missions[id].name}</p>
                      <p className="t-tag text-[#6b7684] leading-snug">{L.missions[id].task}</p>
                    </div>
                    {done ? (
                      <span className="shrink-0 t-tag font-bold text-[#6b7684]">✓ {L.missionDone}</span>
                    ) : left <= 0 ? (
                      <span className="shrink-0 t-tag text-[#6b7684]">—</span>
                    ) : (
                      <a
                        href={MISSION_URL[id]}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => startMission(id)}
                        className={`shrink-0 t-tag font-bold underline decoration-1 underline-offset-[3px] transition-colors ${
                          waiting
                            ? 'text-[#6b7684] decoration-[#8b95a1]'
                            : 'text-[#191f28] decoration-[#c9cdd2] hover:text-[#2b3340] hover:decoration-[#191f28]'
                        }`}
                      >
                        {L.missionGo} ↗
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
            {left <= 0 && <p className="t-tag text-[#6b7684]">{L.missionLeft}</p>}
          </div>
        )}

        {/* ── 친구 초대 (유입 보상) ─────────────────────────────────── */}
        {tab === 'invite' && (
          <div role="tabpanel" id="wnb-panel-invite" aria-labelledby="wnb-tab-invite" className="space-y-2.5">
            <div>
              <p className="t-card text-[#191f28]">{L.inviteTitle}</p>
              <p className="t-sub text-[#4e5968] mt-0.5">{L.inviteDesc}</p>
            </div>
            <div className="border-y border-[#e5e8eb] py-2">
              <p translate="no" className="notranslate t-tag font-mono text-[#4e5968] break-all">
                {device ? inviteUrl(device) : '—'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyInvite()}
              className="w-full md:w-auto md:min-w-[280px] bg-[#191f28] text-white t-btn px-4 py-3 rounded-md hover:bg-[#2b3340] transition-colors active:scale-[0.99]"
            >
              {copied ? `✓ ${L.inviteCopy}` : L.inviteCopy}
            </button>
            <p translate="no" className="notranslate t-tag text-[#4e5968]">
              {inviteState === 'loading'
                ? L.inviteChecking
                : inviteState === 'ok'
                  ? L.inviteCount(joined, box.invitesToday, INVITE_DAILY_MAX)
                  : inviteState === 'off'
                    ? L.inviteOff
                    : ''}
            </p>
          </div>
        )}

        {/* 안내 — 접근성: alert() 없이 이 줄에서 읽어 준다 */}
        <div aria-live="polite" role="status" className="min-h-[1px]">
          {notice && (
            <p
              className={`t-sub mt-2 border-l-2 pl-2.5 py-0.5 ${
                notice.kind === 'error'
                  ? 'text-[#dc2626] border-[#dc2626]'
                  : notice.kind === 'ok'
                    ? 'text-[#191f28] border-black'
                    : 'text-[#4e5968] border-[#8b95a1]'
              }`}
            >
              {noticeText(notice, L)}
            </p>
          )}
        </div>

        <p className="t-tag text-[#6b7684] border-t border-[#e5e8eb] mt-3 pt-2 leading-relaxed">{L.rule}</p>
      </div>

      {/* 게임 전체 화면 — 같은 오리진 iframe 이라 지갑(localStorage)을 함께 쓴다 */}
      {playing && (
        <div role="dialog" aria-modal="true" aria-label={L.gameAria} className="fixed inset-0 z-[2200] bg-[#191f28]">
          <iframe
            src={frameSrc}
            title={L.gameAria}
            className="w-full h-full border-0 bg-[#191f28]"
            allow="clipboard-write; fullscreen"
          />
          <button
            type="button"
            onClick={() => closePlay()}
            className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[2300] focus:bg-white focus:text-[#191f28] focus:px-3 focus:py-2 focus:rounded-lg t-tag"
          >
            {L.close}
          </button>
        </div>
      )}
    </section>
  );
}
