/**
 * 해커톤 본체 3앱 / 연계 확장 앱 구분 — 앱 하단 공통 한 줄 (2026-12-15)
 *
 *  · Pi Next 해커톤 제출 본체는 **Kedheon · FactFilter · Hangang 3개 앱**이고,
 *    Civil · Vendor · XAEA12 는 심사에 제출하지 않은 연계 확장 앱, 월남뽕 K-놀이도 제출 대상이 아니다.
 *    → 제출하지 않은 앱은 허브 목록·앱 헤더에 `준비 중`(SoonBadge)으로 표시한다.
 *  · 허브 안내(HomeApp hubNote) · 범 도우미 FAQ · Civil 푸터와 **같은 문장**을 쓴다.
 *    앱마다 표현이 달라지면 심사에서 '본체가 몇 개인가'가 흔들린다.
 *  · 월남뽕과 XAEA12 는 이름·설명을 붙이지 않는다(2026-12-15 주군 지시) — 문장에서도 따로 둔다.
 */
export default function HackathonNote({ ko, className = '' }: { ko: boolean; className?: string }) {
  return (
    <p className={`text-center t-tag text-[#6b7684] leading-[1.6] break-keep ${className}`}>
      {ko
        ? 'Pi Next 해커톤 제출 본체는 Kedheon · FactFilter · Hangang 3개 앱입니다. Civil · Vendor · XAEA12는 심사에 제출하지 않은 연계 확장 앱이고, 월남뽕 K-놀이도 제출 대상이 아니어서 모두 ‘준비 중’으로 표시합니다.'
        : 'The apps submitted to the Pi Next hackathon are Kedheon, FactFilter and Hangang. Civil, Vendor and XAEA12 are linked extension apps that were not submitted for review, and the Wolnambbong K-play is not part of the submission either — all of them are marked ‘Coming soon’.'}
    </p>
  );
}
