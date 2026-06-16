import type { Pick } from "../types";

interface Props {
  picks: Pick[];
  myName: string | null;
}

// 한 outcome 의 참여자 칩 목록. 내 이름은 파란색 강조.
export function ParticipantChips({ picks, myName }: Props) {
  if (picks.length === 0) return null;
  return (
    <>
      <div className="cnt">{picks.length}명</div>
      <div className="names">
        {picks.map((p) => (
          <span key={p.id} className={"nmtag" + (p.name === myName ? " me" : "")}>
            {p.name}
            {p.score ? <span className="sc">{p.score}</span> : null}
          </span>
        ))}
      </div>
    </>
  );
}
