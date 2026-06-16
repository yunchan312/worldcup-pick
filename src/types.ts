// 도메인 타입 + Supabase 응답 검증 스키마(zod).
// 외부 경계(DB 응답)에서 들어오는 데이터는 parse 로 검증한 뒤 사용한다.
import { z } from "zod";

export const outcomeSchema = z.enum(["W", "D", "L"]);
export type Outcome = z.infer<typeof outcomeSchema>;

export const teamSchema = z.object({
  raw: z.string(),
  ko: z.string(),
  flag: z.string(),
  tbd: z.boolean(),
});
export type Team = z.infer<typeof teamSchema>;

export const matchSchema = z.object({
  id: z.string(),
  no: z.number(),
  stage: z.string(),
  is_group: z.boolean(),
  knockout: z.boolean(),
  korea: z.boolean(),
  team1: teamSchema,
  team2: teamSchema,
  ground: z.string(),
  ground_raw: z.string(),
  kickoff: z.string(), // UTC ISO
});
export type Match = z.infer<typeof matchSchema>;

export const pickSchema = z.object({
  id: z.number(),
  match_id: z.string(),
  name: z.string(),
  outcome: outcomeSchema,
  score: z.string(),
  created_at: z.string(),
});
export type Pick = z.infer<typeof pickSchema>;

export const serverTimeSchema = z.object({ now: z.string() });

// 한 경기에서 outcome 별 참여자 목록 (UI 표시용 파생 구조)
export type PicksByMatch = Record<string, Record<Outcome, Pick[]>>;
