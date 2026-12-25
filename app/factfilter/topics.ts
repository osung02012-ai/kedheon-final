/**
 * FactFilter 팩트체크 토픽 메타데이터 — 사이트맵·공유 메타가 함께 쓰는 단일 목록.
 *
 *  · 카드 본문은 app/factfilter/page.tsx(클라이언트)의 LATEST_CHECKS 가 갖고 있고,
 *    이 파일은 검색·공유에 필요한 슬러그·제목·요약만 서버 쪽에 따로 둔다.
 *  · 새 팩트체크 카드를 추가하면 page.tsx 의 LATEST_CHECKS 와 이 목록에 함께 추가한다.
 *  · `?topic=<slug>` 주소의 canonical·OpenGraph·사이트맵 항목이 이 값을 쓴다.
 */
export interface FactTopic {
  /** `?topic=<slug>` 키 — page.tsx 의 CheckBlock.slug 와 같아야 한다. */
  slug: string;
  /** 카드 게시일 (YYYY.MM.DD) */
  date: string;
  /** 검색 결과 제목 (한국어) — 브랜드명은 붙이지 않고 호출부에서 붙인다. */
  titleKo: string;
  titleEn: string;
  /** 메타 description (한국어, 120~160자) */
  descKo: string;
  descEn: string;
  /** 토픽 전용 공유 이미지(public 기준 경로). 없으면 사이트 기본 OG(factfilter-og.png / -en.png)를 쓴다. */
  ogImage?: { url: string; width: number; height: number; type: string };
}

export const FACT_TOPICS: FactTopic[] = [
  {
    slug: 'ousd-x402-cex-2026',
    date: '2026.12.25',
    titleKo: 'OUSD 15.3억 달러 · Pi 테스트넷 x402 · CEX.IO 종료: 과장과 실제 레일 구분',
    titleEn: 'OUSD $1.53B, Pi Testnet x402 & CEX.IO Exit: Separating Rails From Rumors',
    descKo:
      'OUSD는 12주 만에 15.3억 달러로 3.4배 늘었고 OpenRouter AI 에이전트는 Tempo에서 OUSD로 크레딧을 충전합니다. RoboPay의 Pi 테스트넷 x402 시연은 확인되지만 메인넷 제휴는 미확정이고, CEX.IO 거래 종료는 거래소 잔액에만 해당합니다.',
    descEn:
      'OUSD tripled to $1.53B in 12 weeks and OpenRouter agents top up with OUSD on Tempo. RoboPay demoed x402 on Pi Testnet but no Mainnet deal is confirmed; CEX.IO’s exit hits exchange balances, not Pi Mainnet wallets.',
    ogImage: {
      url: '/og/factfilter-ousd-x402-cex-2026-en.jpg',
      width: 1200,
      height: 675,
      type: 'image/jpeg',
    },
  },
  {
    slug: 'keta-arrival-fees-2026',
    date: '2026.12.23',
    titleKo: '한국 입국, 돈 내는 사이트가 공식인가? — K-ETA·전자입국신고서 공식 창구와 수수료',
    titleEn: 'Is a Paid Korea Entry Site Official? — K-ETA and e-Arrival Card Fees and Official Channels',
    descKo:
      'K-ETA는 공식 수수료 1인 10,000원(k-eta.go.kr·공식 앱)이고 전자입국신고서는 무료(e-arrivalcard.go.kr)입니다. K-ETA 한시 면제 22개 국가·지역은 2027년 12월 31일까지 연장됐고, 유효한 K-ETA 승인이 있으면 전자입국신고서는 내지 않습니다.',
    descEn:
      'K-ETA costs KRW 10,000 at k-eta.go.kr or the official app; the e-Arrival Card is free at e-arrivalcard.go.kr. The temporary K-ETA exemption for 22 countries and regions runs to 31 December 2027, and a valid K-ETA exempts you from the e-Arrival Card.',
  },
  {
    slug: 'pi-weekly-fees-730k-2026',
    date: '2026.12.22',
    titleKo: '파이 주간 수수료 730,407 PI “실사용 폭증”? — 수치는 사실, 원인은 대부분 실패 트랜잭션',
    titleEn: 'Fact-Check: Pi Weekly Fees of 730,407 PI — the Number Is Real, the “Utility Surge” Is Not',
    descKo:
      '파이 주간 수수료가 730,407 PI로 늘어난 것은 사실입니다. 전주 대비 73%, 55주 평균의 약 4배입니다. 다만 991개 레저 표본에서 실패 트랜잭션 50건 이상인 레저가 수수료의 약 90%를 냈고, 기본 수수료는 0.01 PI 그대로입니다.',
    descEn:
      'Pi’s weekly fees really rose by 730,407 PI — up 73% on the week and about 4× the 55-week average. But in a 991-ledger sample, ledgers with 50+ failed transactions carried about 90% of the fees, and the base fee is unchanged at 0.01 PI.',
  },
  {
    slug: 'pi-reel-truth-2026',
    date: '2026.12.17',
    titleKo: '인스타 릴스 “파이코인의 진짜 실체” 팩트체크 — 사건은 실제, 확정 판정은 아니다',
    titleEn: 'Fact-Check: The Viral “What Pi Coin Really Is” Reel — Real Events, Not Settled Verdicts',
    descKo:
      '릴스가 묶은 2021년 17GB 유출, 440만 Pi 결제 요청 사기, 미국 1,000만 달러 소송을 1차 원문과 대조했습니다. 사건은 대부분 실재하지만 17GB 출처는 미확정, 440만 Pi는 커뮤니티 집계, 소송의 도난 주장은 원고 측이고 법원은 2026년 1월 증권 청구를 기각했습니다.',
    descEn:
      'We checked the claims a viral reel bundles together — the 2021 17GB leak, the 4.4 million Pi payment-request scam and a $10 million US lawsuit — against primary sources. Most of it happened, but the 17GB source is unconfirmed, the Pi total is a community figure, and the court dismissed the securities claims in January 2026.',
  },
  {
    slug: 'pi-surge-enterprise-2026',
    date: '2026.12.14',
    titleKo: '$PI +20% 급등 배경: 기업 유틸리티 vs 미확인 루머',
    titleEn: 'Why $PI Surged +20%: Enterprise Utility vs. Unconfirmed Rumors',
    descKo:
      '$PI가 24시간 만에 20% 넘게 올랐습니다. OKX 현물 $0.0648, 거래대금 423만 달러, 온체인 수수료 하루 약 9만 PI는 사실입니다. 다만 원인을 Pi DataLab으로 단정하거나 어떤 기업이 샀다는 명단은 아직 공개되지 않았습니다.',
    descEn:
      '$PI rose more than 20% in 24 hours. The $0.0648 print on OKX, the $4.23M turnover and about 90,000 PI of daily on-chain fees are real; a causal link to Pi DataLab and a list of enterprise buyers are not published anywhere.',
  },
  {
    slug: 'quantum-21sec-2026',
    date: '2026.12.09',
    titleKo: '구글 양자 AI “비트코인 키 21초 복구” 논문 팩트체크 — 수치는 사실, 오늘 뚫린 키는 없다',
    titleEn: 'Fact-Check: Google Quantum AI’s “21-Second Bitcoin Key Recovery” — the Numbers Are Real, and No Key Is Broken Today',
    descKo:
      '구글 양자 AI의 21초 키 복구 논문은 실재하고 수치도 원문 그대로입니다. 다만 미래 내결함성 하드웨어와 사전 프라이밍을 전제한 조건부 추정이고, 현재 풀린 키는 없습니다.',
    descEn:
      'Google Quantum AI’s 21-second key-recovery paper is real and its figures match the text — but it assumes fast fault-tolerant hardware plus advance priming, and no key is broken today.',
  },
  {
    slug: 'pi-node-mainnet-relay-2026',
    date: '2026.12.09',
    titleKo: 'Pi 노드 “메인넷 승인 중” 팩트체크 — 릴레이는 사실, 검증인 선정은 아직',
    titleEn: 'Fact-Check: Pi Nodes Running Mainnet Relays Are Real — “Mass Mainnet Node Selection” Is Not Announced',
    descKo:
      '노드 앱에 mainnet_relay가 뜨고 블록 높이가 메인넷과 일치하는 것은 사실입니다. 그 컴퓨터는 메인넷을 중계하는 릴레이로 도는 것이고, 검증인(SuperNode) 선정은 아닙니다. 같은 화면도 아직 후보(candidate)라고 명시합니다. 노드 0.6.4는 10월 23일 나온 프로토콜 28 클라이언트로, 업데이트가 메인넷 승인은 아닙니다.',
    descEn:
      'Screens showing mainnet_relay with a block height matching Mainnet are real: that machine relays the Mainnet chain. It is not a consensus validator, and the same screen still calls the node a candidate that has not been selected. Node 0.6.4 is the Protocol 28 client released on 23 October — updating it is not a Mainnet approval.',
  },
  {
    slug: 'ecny-2027-rumor-2026',
    date: '2026.12.07',
    titleKo: '중국 디지털 위안 2027년 1월 1일 전면 강제·현금 폐지 루머 팩트체크 — 날짜도 내용도 반대다',
    titleEn: 'Fact-Check: “China Forces the Digital Yuan and Bans Cash on 1 January 2027” — Wrong Date, Opposite Policy',
    descKo:
      '2027년 1월 1일 중국이 디지털 위안만 쓰게 하고 현금을 폐지한다는 주장은 사실이 아닙니다. 개편은 2026년 1월 1일 이미 시행된 예금 화폐 전환이고, 중국은 2026년 2월부터 현금 거절을 금지·처벌합니다. 위챗·알리페이·은행 예금의 자동 전환 규정도 없습니다.',
    descEn:
      'China did not force everyone onto the digital yuan or ban cash on 1 January 2027. The reform took effect on 1 January 2026 and turned the e-CNY into deposit money, and since February 2026 China has penalised shops that refuse cash. No rule converts WeChat, Alipay or bank deposits automatically.',
  },
  {
    slug: 'satoshi-50btc-2026',
    date: '2026.12.07',
    titleKo: '사토시 지갑 이동 루머 팩트체크 — 50 BTC는 움직였지만 사토시는 아니었다',
    titleEn: 'Fact-Check: Satoshi’s Wallet Did Not Move — 50 BTC Moved, and So Did One Arkham Label',
    descKo:
      '사토시 지갑이 17년 만에 50 BTC를 옮겼다는 소문은 사실이 아닙니다. 2009년 채굴 보상이 새 지갑으로 간 것이고, 아캄은 그 주소의 사토시 표기를 지우며 같은 초기 채굴자의 이동이라 밝혔습니다. “아캄 해킹” 주장도 허위 정보입니다.',
    descEn:
      'Satoshi’s wallet did not move: a 50 BTC reward from 2009 went to a fresh self-custody address under a mislabelled Arkham tag, which Arkham removed while attributing the coins to another early miner. The “Arkham was hacked” story is also false.',
  },
  {
    slug: 'openai-pbqp-2026',
    date: '2026.12.05',
    titleKo: 'OpenAI P=BQP 증명 루머 팩트체크 — 공식 부인, P-256은 비트코인 곡선 아니다',
    titleEn: 'Fact-Check: OpenAI Did Not Prove P=BQP — and P-256 Is Not Bitcoin’s Curve',
    descKo:
      'OpenAI가 P=BQP를 증명해 암호가 뚫렸다는 주장은 사실이 아닙니다. CRO 마크 첸과 댄 로버츠가 공식 부인했고 논문·알고리즘도 없습니다. 지목된 P-256은 비트코인 서명 곡선(secp256k1)과 다른 곡선입니다.',
    descEn:
      'OpenAI has not proved P=BQP. CRO Mark Chen and Dan Roberts denied it publicly, and no paper or code exists. The P-256 curve named in the rumour is not the secp256k1 curve Bitcoin signs with.',
  },
  {
    slug: 'bnp-bopi-coixa-2026',
    date: '2026.12.04',
    titleKo: 'BNPi $BOPI·Coixa·Pi DEX 팩트체크 — 상장 확정 아닌 코어팀 승인 대기 계획',
    titleEn: 'Fact-Check: BNPi $BOPI, Coixa and Pi DEX — a Plan, Not a Confirmed Listing',
    descKo:
      'BNPi가 $BOPI를 Pi DEX와 Coixa로 연결하겠다는 계획은 개발자가 밝힌 공식 방향이지만 상장 확정은 아닙니다. 날짜도 코어팀 승인도 없고, 지금 $BOPI를 사고팔 수 있는 거래소는 확인되지 않습니다.',
    descEn:
      'BNPi’s plan to connect $BOPI to Pi DEX and Coixa is an official direction, not a confirmed listing: no date, no Core Team approval, and no exchange where $BOPI trades today.',
  },
  {
    slug: 'quantum-pqc-2026',
    date: '2026.12.02',
    titleKo: 'AI·양자컴퓨터가 암호를 뚫었다? — 미 정부·빅테크가 말한 건 전환 일정',
    titleEn: 'Fact-Check: “AI and Quantum Broke Encryption”? What Was Said Was “Migrate Now”',
    descKo:
      '“AI·양자컴퓨터가 현용 암호를 뚫었다”는 주장은 과장입니다. 미 정부와 빅테크가 밝힌 것은 양자내성암호로의 전환 일정이며, 실제 서명·암호화가 깨졌다는 발표가 아닙니다.',
    descEn:
      'Claims that AI and quantum computers have broken today’s encryption are overstated. The U.S. government and Big Tech announced a migration schedule to post-quantum cryptography, not a break.',
  },
  {
    slug: 'mrpool',
    date: '2026.12.02',
    titleKo: '12월 7일 연준·국세청 폐쇄? EBS 긴급방송? — 거짓 주장 팩트체크',
    titleEn: 'Fact-Check: Dec 7 Fed/IRS Shutdown and Dec 3 EBS Broadcast Are False',
    descKo:
      '미국 연방 회계연도는 9월 30일 종료됩니다. 12월 7일 연준·국세청 폐쇄, 12월 3일 EBS 긴급방송, QFS·134개국 1:1 금본위제 전환을 예고한 공식 발표는 없습니다.',
    descEn:
      'The U.S. federal fiscal year ends on 30 September. No official body announced a 7 December Fed/IRS shutdown, a 3 December EBS broadcast, or a 134-country gold reset.',
  },
  {
    slug: 'pi-growth',
    date: '2026.12.02',
    titleKo: '파이 재단 App Growth Initiative — 최대 2,000만 Pi 예산 배정 공식 발표',
    titleEn: 'Official: Pi Foundation Allocates Up to 20M Pi for App Growth Initiative',
    descKo:
      '파이 재단이 생태계 앱 활성화를 위해 최대 2,000만 Pi 규모 마케팅 예산을 걸었습니다. KYC 파이오니어가 적격 앱을 쓰고 초대하면 재단 예산에서 Pi 보상을 받는 구조이며, 세부 요건은 아직 공지 전입니다.',
    descEn:
      'The Pi Foundation has put up a marketing budget of up to 20 million Pi for ecosystem apps. KYC-verified Pioneers earn Pi from that budget for using eligible apps and inviting others; exact rules are not announced yet.',
  },
  {
    slug: 'budget',
    date: '2026.12.02',
    titleKo: '162조 미래대응기금 여야 공방 — 원문·수치 대조 팩트체크',
    titleEn: 'Fact-Check: The 162 Trillion Won Future Response Fund — Both Sides vs. the Numbers',
    descKo:
      '162조 원 미래대응기금을 둘러싼 여야 주장을 예산안 원문과 공식 수치로 대조했습니다. 어느 발언이 원문과 맞고 어디서 어긋나는지, 104.4조 적립과 45.3625조 사업비를 항목별로 나눕니다.',
    descEn:
      'We checked both sides’ claims on Korea’s 162 trillion won Future Response Fund against the budget text and official figures — 104.4tn in reserves, 45.3625tn in projects — item by item.',
  },
  {
    slug: 'flappypi',
    date: '2026.12.01',
    titleKo: 'FlappyPi 개발 중단과 Pi 생태계 빌더 선별 — 원문 대조',
    titleEn: 'Fact-Check: FlappyPi Stops Building — and Who Keeps Building on Pi',
    descKo:
      'FlappyPi 개발 중단과 파이 생태계 빌더 선별 소식을 1차 원문으로 확인했습니다. 누가 계속 만들고 있는지, 무엇이 사실이고 무엇이 추측인지 구분해 정리합니다.',
    descEn:
      'We checked the FlappyPi shutdown and Pi’s builder selection against primary sources — who is still building, what is confirmed, and what is speculation.',
  },
  {
    slug: 'cexio',
    date: '2026.11.30',
    titleKo: 'CEX.IO 파이 상폐 · WLFI 급락 · USAID Files — 3건 원문 대조',
    titleEn: 'Fact-Check: CEX.IO Pi Delisting · WLFI Crash · USAID Files',
    descKo:
      'CEX.IO의 파이 상폐, WLFI 급락, USAID Files 248건 공개를 각각 1차 원문과 대조했습니다. 거래소 공지와 문서 원본을 기준으로 사실과 과장을 나눕니다.',
    descEn:
      'CEX.IO’s Pi delisting, the WLFI crash and the release of 248 USAID Files, each checked against the exchange notice and primary documents — fact separated from exaggeration.',
  },
];

/** `?topic=` 값 정규화 — page.tsx 의 normalizeTopicSlug 와 같은 규칙. */
export const normalizeFactTopicSlug = (raw: string): string =>
  raw
    .trim()
    .toLowerCase()
    .replace(/^#/, '')
    .replace(/^topic-/, '')
    .replace(/[_\s]+/g, '-');

export const findFactTopic = (raw: string | null | undefined): FactTopic | undefined => {
  if (!raw) return undefined;
  const slug = normalizeFactTopicSlug(raw);
  if (!slug) return undefined;
  return FACT_TOPICS.find(t => t.slug === slug);
};

/** 사이트맵·canonical 에 쓰는 FactFilter 의 정식 주소. */
export const FACTFILTER_ORIGIN = 'https://factfilter.kedheon.com';

export const factTopicUrl = (slug: string): string => `${FACTFILTER_ORIGIN}/?topic=${slug}`;
