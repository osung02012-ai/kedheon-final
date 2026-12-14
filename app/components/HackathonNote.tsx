/**
 * 해커톤 본체 3앱 / 연계 확장 앱 구분 — 앱 하단 공통 한 줄 (2026-12-15)
 *
 *  · Pi Next 해커톤 제출 본체는 **Kedheon · FactFilter · Hangang 3개 앱**이고,
 *    Civil · XAEA12 · Vendor 는 같은 π 계정으로 이어지는 연계 확장 앱이다.
 *  · 허브 안내(HomeApp hubNote) · 범 도우미 FAQ · Civil 푸터와 **같은 문장**을 쓴다.
 *    앱마다 표현이 달라지면 심사에서 '본체가 몇 개인가'가 흔들린다.
 */
export default function HackathonNote({ ko, className = '' }: { ko: boolean; className?: string }) {
  return (
    <p className={`text-center t-tag text-[#6b7684] leading-[1.6] break-keep ${className}`}>
      {ko
        ? 'Pi Next 해커톤 제출 본체는 Kedheon · FactFilter · Hangang 3개 앱이며, Civil · XAEA12 · Vendor는 같은 π 계정으로 이어지는 연계 확장 앱입니다.'
        : 'The apps submitted to the Pi Next hackathon are Kedheon, FactFilter and Hangang; Civil, XAEA12 and Vendor are linked extension apps carried by the same π account.'}
    </p>
  );
}
