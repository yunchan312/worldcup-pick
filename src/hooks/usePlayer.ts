// 사용자 이름: 첫 진입에서 등록 → localStorage 저장 → 변경 불가.
// 이름은 전역 unique(players.name PK). 중복 시 친절한 안내.
import { useCallback, useState } from "react";
import { PG_UNIQUE_VIOLATION, supabase } from "../lib/supabase";

const STORAGE_KEY = "wc_name";

export interface UsePlayer {
  name: string | null;
  register: (raw: string) => Promise<boolean>;
  registering: boolean;
  error: string | null;
}

export function usePlayer(): UsePlayer {
  const [name, setName] = useState<string | null>(() =>
    typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);

  const register = useCallback(async (raw: string): Promise<boolean> => {
    const candidate = raw.trim().slice(0, 16);
    if (!candidate) {
      setError("이름을 입력해 주세요.");
      return false;
    }
    setRegistering(true);
    setError(null);

    const { error: e } = await supabase.from("players").insert({ name: candidate });
    setRegistering(false);

    if (e) {
      setError(
        e.code === PG_UNIQUE_VIOLATION
          ? "이미 사용 중인 이름입니다. 다른 이름을 입력해 주세요."
          : "등록에 실패했어요. 잠시 후 다시 시도해 주세요.",
      );
      return false;
    }

    localStorage.setItem(STORAGE_KEY, candidate);
    setName(candidate);
    return true;
  }, []);

  return { name, register, registering, error };
}
