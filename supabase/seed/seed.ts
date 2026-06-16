// matches 테이블 시드: _raw.json → buildMatches() → Supabase upsert.
// service_role 키로 실행하므로 RLS 를 우회한다 (서버 환경 전용, 브라우저 금지).
//
// 실행:
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... pnpm seed
// 또는 .env 에 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 를 채운 뒤 `pnpm seed`.
import { createClient } from "@supabase/supabase-js";
import { buildMatches } from "./build.ts";

// .env 가 있으면 자동 로드(Node 20.6+ 내장). 없으면 무시하고 process.env 사용.
try {
  process.loadEnvFile();
} catch {
  /* .env 없음 — 셸 환경변수로 동작 */
}

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "❌ SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 환경변수가 필요합니다.\n" +
      "   예: SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=eyJ... pnpm seed",
  );
  process.exit(1);
}

async function main(): Promise<void> {
  const { matches, unknownGroupTeams } = buildMatches();
  const supabase = createClient(url!, serviceKey!, {
    auth: { persistSession: false },
  });

  console.log(`⚽ ${matches.length}경기 upsert 시작…`);
  // id 기준 upsert → 재실행 시 갱신(킥오프/팀명 수정 반영). 기존 picks 는 보존.
  const { error } = await supabase
    .from("matches")
    .upsert(matches, { onConflict: "id" });

  if (error) {
    console.error("❌ 시드 실패:", error.message);
    process.exit(1);
  }

  const { count } = await supabase
    .from("matches")
    .select("*", { count: "exact", head: true });

  console.log(`✅ 완료. matches 총 ${count ?? "?"}건.`);
  const korea = matches.filter((m) => m.korea);
  console.log(
    "🇰🇷 한국 경기:\n   " +
      korea.map((m) => `${m.team1.ko} vs ${m.team2.ko} (${m.kickoff})`).join("\n   "),
  );
  if (unknownGroupTeams.length) {
    console.log("⚠️ 조별리그 미매핑 팀명:", unknownGroupTeams.join(", "));
  } else {
    console.log("조별리그 팀명 전부 매핑됨 👍");
  }
}

main().catch((e) => {
  console.error("시드 오류:", e);
  process.exit(1);
});
