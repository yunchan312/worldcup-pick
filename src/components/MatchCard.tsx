import { useState } from "react";
import type { Match, Outcome, Pick } from "../types";
import { outcomeLabels } from "../utils/match";
import { fmtKST, fmtRemain, matchOpenState } from "../utils/time";
import { usePlacePick } from "../hooks/usePlacePick";
import { ParticipantChips } from "./ParticipantChips";
import { PickEditor } from "./PickEditor";

const EMPTY: Record<Outcome, Pick[]> = { W: [], D: [], L: [] };

interface Props {
  match: Match;
  nowMs: number;
  byOutcome?: Record<Outcome, Pick[]>;
  myName: string;
}

export function MatchCard({ match, nowMs, byOutcome, myName }: Props) {
  const [editing, setEditing] = useState<Outcome | null>(null);
  const placePick = usePlacePick();

  const state = matchOpenState(match.kickoff, nowMs);
  const labels = outcomeLabels(match);
  const byO = byOutcome ?? EMPTY;

  // 내가 이 경기에서 이미 선택한 항목(경기당 1표)
  let mine: Pick | null = null;
  for (const k of ["W", "D", "L"] as const) {
    const found = byO[k].find((p) => p.name === myName);
    if (found) {
      mine = found;
      break;
    }
  }
  const canPick = state.isOpen && !state.started && !mine;

  const openEditor = (k: Outcome) => {
    placePick.reset();
    setEditing(k);
  };
  const confirm = (score: string) => {
    if (!editing) return;
    placePick.mutate(
      { matchId: match.id, outcome: editing, name: myName, score },
      { onSuccess: () => setEditing(null) },
    );
  };
  const cancel = () => {
    placePick.reset();
    setEditing(null);
  };

  let status;
  if (!state.isOpen)
    status = (
      <div className="status closed">
        예측 오픈까지 <span className="cd">{fmtRemain(state.openAt - nowMs)}</span>
      </div>
    );
  else if (!state.started)
    status = (
      <div className="status open">
        🟢 예측 가능 · 킥오프까지 <span className="cd">{fmtRemain(state.kickoff - nowMs)}</span>
      </div>
    );
  else status = <div className="status closed">⚽ 경기 시작됨</div>;

  return (
    <div className={"card" + (match.korea ? " kor" : "")}>
      <div className="cardhead">
        <span className="stage">
          {match.stage}
          {match.korea ? <span className="korbadge">대한민국</span> : null}
        </span>
        <span className="no">#{match.no}</span>
      </div>

      <div className="teams">
        <div className="team">
          <div className="fl">{match.team1.flag}</div>
          <div className={match.team1.tbd ? "nm tbd" : "nm"}>{match.team1.ko}</div>
        </div>
        <div className="vs">VS</div>
        <div className="team">
          <div className="fl">{match.team2.flag}</div>
          <div className={match.team2.tbd ? "nm tbd" : "nm"}>{match.team2.ko}</div>
        </div>
      </div>

      <div className="meta">
        <span>📍 {match.ground}</span>
        <span className="dot">·</span>
        <span>🕐 {fmtKST(match.kickoff)} (KST)</span>
      </div>

      {status}

      <div className="picks">
        {labels.map((o) => {
          const selected = mine?.outcome === o.k;
          const cls = "pick" + (selected ? " mine" : !canPick ? " disabled" : "");
          const sub = selected
            ? "내 선택"
            : state.isOpen && !state.started
              ? mine
                ? "선택함"
                : "눌러서 선택"
              : "잠김";
          return (
            <div
              key={o.k}
              className={cls}
              onClick={canPick ? () => openEditor(o.k) : undefined}
            >
              <div className="lab">{o.lab}</div>
              <div className="sub">{sub}</div>
              <ParticipantChips picks={byO[o.k]} myName={myName} />
            </div>
          );
        })}
      </div>

      {editing ? (
        <PickEditor
          label={labels.find((l) => l.k === editing)!.lab}
          submitting={placePick.isPending}
          error={placePick.error?.message ?? null}
          onConfirm={confirm}
          onCancel={cancel}
        />
      ) : null}

      {match.knockout ? (
        <div className="note">대진 확정 후 팀명이 자동으로 의미를 가집니다 (예: A조 1위).</div>
      ) : null}
    </div>
  );
}
