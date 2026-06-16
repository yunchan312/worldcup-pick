// 시간 표시/계산 유틸 (구 public/app.js 에서 이식, 순수 함수로 재작성).

// 예측 오픈: 킥오프 1시간 전
export const OPEN_BEFORE_MS = 60 * 60 * 1000;

// UTC ISO → 한국시간(KST) 표시 문자열
export function fmtKST(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

// 남은 시간(ms) → "D일 HH:MM:SS" / "HH:MM:SS"
export function fmtRemain(ms: number): string {
  if (ms < 0) ms = 0;
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return (d > 0 ? d + "일 " : "") + p(h) + ":" + p(m) + ":" + p(sec);
}

export interface OpenState {
  openAt: number; // 오픈 시각(ms)
  kickoff: number; // 킥오프 시각(ms)
  isOpen: boolean; // 예측 가능
  started: boolean; // 킥오프 지남
}

// 경기의 오픈/시작 상태. nowMs 는 스큐 보정된 현재 시각.
export function matchOpenState(
  kickoffIso: string,
  nowMs: number,
  openBeforeMs: number = OPEN_BEFORE_MS,
): OpenState {
  const kickoff = new Date(kickoffIso).getTime();
  const openAt = kickoff - openBeforeMs;
  return {
    openAt,
    kickoff,
    isOpen: nowMs >= openAt,
    started: nowMs >= kickoff,
  };
}
