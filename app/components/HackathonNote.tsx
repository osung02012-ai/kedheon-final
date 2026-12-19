/**
 * 해커톤 본체 3앱 / 연계 확장 앱 구분 — 앱 하단 공통 한 줄 (2026-12-15)
 *
 *  · Pi Next 해커톤 제출 본체는 **Kedheon · FactFilter · Hangang 3개 앱**이고,
 *    Civil · Vendor · XAEA12 는 심사에 제출하지 않은 연계 확장 앱 → `준비 중`(SoonBadge)으로 표시한다.
 *    월남뽕 K-놀이도 제출 대상은 아니지만 지금 무료로 플레이할 수 있어 06 머리글에 `무료 체험`(FreePlayBadge).
 *  · 허브 안내(HomeApp hubNote) · 범 도우미 FAQ · Civil 푸터와 **같은 문장**을 쓴다.
 *    앱마다 표현이 달라지면 심사에서 '본체가 몇 개인가'가 흔들린다.
 *  · 월남뽕과 XAEA12 는 이름·설명을 붙이지 않는다(2026-12-15 주군 지시) — 문장에서도 따로 둔다.
 */
export default function HackathonNote({ ko, className = '' }: { ko: boolean; className?: string }) {
  return (
    <p className={`text-center t-tag text-[#6b7684] leading-[1.6] break-keep ${className}`}>
      {ko
        ? 'Pi Next 해커톤 제출 본체는 Kedheon · FactFilter · Hangang 3개 앱입니다. Civil · Vendor · XAEA12는 심사에 제출하지 않은 연계 확장 앱이라 ‘준비 중’으로 표시합니다. 월남뽕 K-놀이도 제출 대상은 아니지만 06 K-놀이에서 지금 무료로 체험할 수 있습니다.'
        : 'The apps submitted to the Pi Next hackathon are Kedheon, FactFilter and Hangang. Civil, Vendor and XAEA12 are linked extension apps that were not submitted for review, so they are marked ‘Coming soon’. The Wolnambbong K-play is not part of the submission either, but it is open now as a free play in the K-play section 06.'}
    </p>
  );
}
