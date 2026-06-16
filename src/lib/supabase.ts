// Supabase 브라우저 클라이언트. anon 키는 공개되어도 안전하며,
// 모든 보안은 DB 의 RLS 정책에 의존한다(supabase/migrations 참고).
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    "환경변수 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 가 설정되지 않았습니다. " +
      ".env 파일을 확인하세요 (.env.example 참고).",
  );
}

export const supabase = createClient(url, anonKey, {
  auth: { persistSession: false },
});

// Postgres unique_violation
export const PG_UNIQUE_VIOLATION = "23505";
