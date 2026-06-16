// 스큐 보정된 현재 시각(ms)을 intervalMs 마다 갱신해 반환.
// 게이트 자체는 서버(RLS)가 강제하므로 스큐는 카운트다운 "표시"용이다.
import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { serverTimeSchema } from "../types";

export function useClock(intervalMs = 1000): number {
  const skew = useRef(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // 서버 시각 1회 조회 → 스큐 계산
  useEffect(() => {
    let active = true;
    void supabase
      .from("server_time")
      .select("now")
      .single()
      .then(({ data }) => {
        if (!active || !data) return;
        const parsed = serverTimeSchema.safeParse(data);
        if (parsed.success) {
          skew.current = new Date(parsed.data.now).getTime() - Date.now();
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // 1초 틱
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now() + skew.current), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return nowMs;
}
