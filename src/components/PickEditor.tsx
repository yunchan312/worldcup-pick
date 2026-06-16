import { useState } from "react";

interface Props {
  label: string;
  submitting: boolean;
  error: string | null;
  onConfirm: (score: string) => void;
  onCancel: () => void;
}

export function PickEditor({ label, submitting, error, onConfirm, onCancel }: Props) {
  const [score, setScore] = useState("");

  return (
    <div className="editor">
      <div className="hint">
        <b>{label}</b> 선택 · 예상 스코어 입력(선택)
      </div>
      <div className="row">
        <input
          value={score}
          maxLength={9}
          placeholder="예: 2:1 (비워도 됨)"
          autoComplete="off"
          autoFocus
          disabled={submitting}
          onChange={(e) => setScore(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onConfirm(score);
          }}
        />
        <button className="confirm" onClick={() => onConfirm(score)} disabled={submitting}>
          {submitting ? "…" : "확정"}
        </button>
        <button className="cancel" onClick={onCancel} disabled={submitting}>
          취소
        </button>
      </div>
      {error ? <div className="err">{error}</div> : null}
    </div>
  );
}
