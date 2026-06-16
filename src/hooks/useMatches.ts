// 경기 목록 조회 (정적 데이터 → 무기한 캐시). 응답은 zod 로 검증.
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { matchSchema } from "../types";
import { sortByKickoff } from "../utils/match";

export function useMatches() {
  return useQuery({
    queryKey: ["matches"],
    queryFn: async () => {
      const { data, error } = await supabase.from("matches").select("*");
      if (error) throw error;
      const matches = z.array(matchSchema).parse(data);
      return sortByKickoff(matches);
    },
    staleTime: Infinity,
  });
}
