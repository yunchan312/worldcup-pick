import { useState } from "react";

interface Props {
  register: (raw: string) => Promise<boolean>;
  registering: boolean;
  error: string | null;
}

export function NameGate({ register, registering, error }: Props) {
  const [value, setValue] = useState("");
  const submit = () => {
    void register(value);
  };

  return (
    <div className="gate">
      <div className="flag">🌐</div>
      <h2>월드컵 승부 예측</h2>
      <p>
        먼저 이름을 입력하세요.
        <br />이 이름으로 예측이 기록되며, <b>한 번 정하면 바꿀 수 없어요.</b>
      </p>
      <input
        value={value}
        maxLength={16}
        placeholder="이름 입력 (예: 윤)"
        autoComplete="off"
        autoFocus
        disabled={registering}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
        }}
      />
      <div className="err">{error ?? ""}</div>
      <button className="btn-primary" onClick={submit} disabled={registering}>
        {registering ? "확인 중…" : "시작하기"}
      </button>
    </div>
  );
}
