// 전체 picks 조회 + Realtime 구독(폴링 대체). 응답은 zod 로 검증.
import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { pickSchema } from "../types";
import { groupPicks } from "../utils/match";

const PICKS_KEY = ["picks"] as const;

export function usePicks() {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: PICKS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase.from("picks").select("*");
      if (error) throw error;
      return z.array(pickSchema).parse(data);
    },
  });

  // picks INSERT 를 구독해 다른 사람의 투표를 즉시 반영
  useEffect(() => {
    const channel = supabase
      .channel("picks-changes")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "picks" },
        () => {
          void qc.invalidateQueries({ queryKey: PICKS_KEY });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [qc]);

  const byMatch = useMemo(() => groupPicks(query.data ?? []), [query.data]);

  return { ...query, byMatch };
}
