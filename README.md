# ⚽ 2026 월드컵 승부 예측 (v3)

월드컵 **104경기 전체**를 대상으로 하는 승부 예측 웹사이트.
**Vite + React + TypeScript** 프론트엔드가 **Supabase** API로 직접 CRUD 하며, 별도 백엔드 서버가 없다.

- 각 경기 **킥오프 1시간 전**에 예측이 열리고 **킥오프와 함께 마감**된다.
- 한 경기에는 **승 / 무 / 패 중 하나만** 선택할 수 있다(점수는 선택 입력).
- **한 번 한 선택은 변경되지 않는다(기록 불변).**
- 첫 진입에서 **이름**을 입력하면 그 이름으로 기록되고 **변경할 수 없다**. 이름은 **전역에서 unique**.
- 같은 Supabase 프로젝트를 보는 모두가 **실시간**으로 동일한 현황을 본다.

비즈니스 규칙(1시간 게이트·기록 불변·경기당 1표·이름 unique)은 모두 **Postgres 제약 + RLS 정책**으로
강제된다. 프론트는 anon 키로 직접 `select`/`insert` 만 한다 — 서버 코드가 필요 없는 이유.

---

## 1. 기술 스택

| 영역 | 사용 |
|------|------|
| 빌드/프론트 | Vite 5, React 18, TypeScript 5 |
| 데이터 | `@tanstack/react-query` + `@supabase/supabase-js`, 실시간은 Supabase Realtime |
| 검증 | `zod` (DB 응답 경계 검증) |
| DB | Supabase (Postgres) — 모든 규칙을 RLS/제약으로 강제 |
| 배포 | Vercel (프론트 정적 호스팅) + Supabase |

## 2. 디렉터리 구조

```
worldcup-pick/
├─ index.html              # Vite 엔트리
├─ src/
│  ├─ main.tsx             # QueryClientProvider + App 마운트
│  ├─ App.tsx              # 이름 게이트 / 보드 분기, 필터·목록 조합
│  ├─ lib/supabase.ts      # anon 클라이언트 (env 검증)
│  ├─ types.ts             # Match/Pick/Team + zod 스키마
│  ├─ hooks/               # usePlayer/useMatches/usePicks/usePlacePick/useClock
│  ├─ components/          # NameGate, FilterBar, MatchCard, PickEditor, ParticipantChips
│  ├─ utils/               # time.ts(시간), match.ts(필터·그룹핑)
│  └─ styles.css
├─ supabase/
│  ├─ migrations/0001_init.sql   # 테이블·RLS·뷰·Realtime
│  └─ seed/
│     ├─ _raw.json          # 원본 일정 (openfootball, CC0)
│     ├─ build.ts           # 원본 → matches 행 변환
│     └─ seed.ts            # service-role 로 matches upsert
├─ .env.example
└─ vite.config.ts
```

## 3. 환경 변수

`.env.example` 를 `.env` 로 복사해 채운다 (Supabase 대시보드 → Project Settings → API).

| 변수 | 용도 | 노출 |
|------|------|------|
| `VITE_SUPABASE_URL` | 프론트 | 공개 가능 |
| `VITE_SUPABASE_ANON_KEY` | 프론트 | 공개 가능 (보안은 RLS 가 담당) |
| `SUPABASE_URL` | 시드 스크립트 | 서버 전용 |
| `SUPABASE_SERVICE_ROLE_KEY` | 시드 스크립트 | **절대 커밋/노출 금지** |

## 4. 데이터베이스 준비

Supabase 프로젝트를 만든 뒤, 마이그레이션을 적용한다.

- **방법 A — 대시보드**: `supabase/migrations/0001_init.sql` 내용을 SQL Editor 에 붙여넣고 실행.
- **방법 B — Supabase CLI**:
  ```bash
  supabase link --project-ref <project-ref>
  supabase db push
  ```

그다음 경기 데이터를 적재한다(원본 → 변환 → upsert):
```bash
pnpm seed        # .env 의 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 사용
```
성공하면 `matches` 104건이 적재된다. 재실행은 `id` 기준 upsert 라 기존 `picks` 를 보존한다.

> Realtime: 마이그레이션이 `picks` 를 `supabase_realtime` 퍼블리케이션에 추가한다.
> 대시보드 Database → Replication 에서 활성 상태인지 확인한다.

## 5. 로컬 실행

```bash
pnpm install
cp .env.example .env   # VITE_SUPABASE_* 채우기
pnpm dev               # http://localhost:5173
```

기타 스크립트: `pnpm build`(타입체크+번들), `pnpm preview`, `pnpm lint`(`tsc -b`).

## 6. 동작 규칙 (DB 에서 강제)

| 규칙 | 강제 위치 |
|------|-----------|
| 오픈: 킥오프 − 1시간 / 마감: 킥오프 | `picks` INSERT 의 RLS `WITH CHECK` (matches.kickoff 참조) |
| 기록 불변 | `picks`/`players` 에 UPDATE·DELETE 정책 미부여 |
| 경기당 1표 | `UNIQUE(picks.match_id, picks.name)` |
| 이름 unique | `players.name` PRIMARY KEY (+ `picks.name` FK) |

시간 표시는 KST. 카운트다운은 `server_time` 뷰로 클라이언트 시계 오차를 보정한다.

## 7. 배포 (Vercel)

1. GitHub 에 푸시.
2. Vercel → New Project → 저장소 연결. Framework Preset: **Vite** 자동 인식.
3. Environment Variables 에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 추가.
4. Build Command `pnpm build` / Output `dist` (기본값) → Deploy.
5. Supabase 프로젝트에 4번(마이그레이션·시드)이 적용돼 있어야 한다.

## 8. 데이터 갱신 (녹아웃 대진 확정 시)

```bash
curl -L https://raw.githubusercontent.com/openfootball/worldcup.json/master/2026/worldcup.json \
  -o supabase/seed/_raw.json
pnpm seed          # 변경분만 upsert, picks 보존
```

## 9. 보안 메모

- anon 키는 클라이언트 노출이 정상이며 **모든 권한 통제는 RLS** 가 한다. 배포 전 RLS 정책이
  의도대로 동작하는지(오픈 전 INSERT 거부, picks UPDATE/DELETE 거부) 직접 확인할 것.
- 인증이 없어 이름은 곧 신원이다. localStorage 를 비우거나 다른 기기로 오면 본인 이름 재진입이
  막힐 수 있다(이미 점유된 것으로 간주). 더 강한 보장이 필요하면 Supabase 익명 인증 도입을 검토.

데이터 출처: openfootball/worldcup.json (public domain / CC0).
