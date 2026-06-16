// 투표 INSERT + 에러를 사용자 메시지로 매핑.
// RLS 가 게이트/마감을, UNIQUE(match_id,name) 가 경기당 1표를 강제하므로
// 여기서는 결과 에러만 해석한다.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PG_UNIQUE_VIOLATION, supabase } from "../lib/supabase";
import type { Outcome } from "../types";

export interface PlacePickInput {
  matchId: string;
  outcome: Outcome;
  name: string;
  score: string;
}

export class PlacePickError extends Error {}

export function usePlacePick() {
  const qc = useQueryClient();

  return useMutation<void, PlacePickError, PlacePickInput>({
    mutationFn: async ({ matchId, outcome, name, score }) => {
      const { error } = await supabase.from("picks").insert({
        match_id: matchId,
        outcome,
        name,
        score: score.trim().slice(0, 9),
      });
      if (error) {
        if (error.code === PG_UNIQUE_VIOLATION) {
          throw new PlacePickError("이미 이 경기에 투표했어요. 기록은 변경되지 않습니다.");
        }
        // RLS WITH CHECK 위반(42501) 등 → 게이트/마감
        throw new PlacePickError("아직 예측이 열리지 않았거나 마감된 경기예요.");
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["picks"] });
    },
  });
}
