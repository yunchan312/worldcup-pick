// 경기 도메인 헬퍼: 승/무/패 라벨, 필터링 (구 public/app.js 이식).
import type { Match, Outcome, Pick, PicksByMatch } from "../types";
import { matchOpenState } from "./time";

// 평탄한 picks 배열 → matchId → outcome → Pick[] 구조 (created_at 오름차순).
export function groupPicks(picks: Pick[]): PicksByMatch {
  const out: PicksByMatch = {};
  const ordered = picks
    .slice()
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const p of ordered) {
    const byOutcome = (out[p.match_id] ??= { W: [], D: [], L: [] });
    byOutcome[p.outcome].push(p);
  }
  return out;
}

// 특정 경기에서 내가 이미 한 선택(없으면 null) — 경기당 1표 UI 잠금에 사용.
export function myPickFor(
  picksByMatch: PicksByMatch,
  matchId: string,
  name: string | null,
): Pick | null {
  if (!name) return null;
  const byOutcome = picksByMatch[matchId];
  if (!byOutcome) return null;
  for (const k of ["W", "D", "L"] as const) {
    const found = byOutcome[k].find((p) => p.name === name);
    if (found) return found;
  }
  return null;
}

export type FilterKey = "all" | "kor" | "open" | "group" | "knockout" | "groupsel";

export interface OutcomeLabel {
  k: Outcome;
  lab: string;
}

export function outcomeLabels(m: Match): OutcomeLabel[] {
  return [
    { k: "W", lab: m.team1.ko + " 승" },
    { k: "D", lab: "무승부" },
    { k: "L", lab: m.team2.ko + " 승" },
  ];
}

// 킥오프 오름차순 정렬(원본 배열 불변)
export function sortByKickoff(matches: Match[]): Match[] {
  return matches
    .slice()
    .sort((a, b) => new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime());
}

export function filterMatches(
  matches: Match[],
  filter: FilterKey,
  groupSel: string,
  nowMs: number,
): Match[] {
  return matches.filter((m) => {
    switch (filter) {
      case "kor":
        return m.korea;
      case "knockout":
        return m.knockout;
      case "group":
        return m.is_group;
      case "open": {
        const s = matchOpenState(m.kickoff, nowMs);
        return s.isOpen && !s.started;
      }
      case "groupsel":
        return m.stage === groupSel;
      default:
        return true; // all
    }
  });
}
