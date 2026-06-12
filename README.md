# ⚽ 2026 월드컵 승부 예측 (v2)

월드컵 **104경기 전체**를 대상으로 하는 승부 예측 웹사이트입니다.

- 각 경기 **킥오프 1시간 전**에 예측이 열립니다. 그 전에는 잠겨 있고 오픈까지 카운트다운이 표시됩니다.
- 승 / 무 / 패 각각에 **여러 명이 참여**할 수 있고, 선택한 사람들의 이름(+스코어)이 모두 나열됩니다.
- **한 번 한 선택은 변경되지 않습니다(기록 불변).** 같은 사람이 같은 항목을 다시 눌러도 기존 기록이 유지됩니다.
- 같은 서버에 접속한 모두가 동일한 현황을 봅니다.
- 저장소는 **PostgreSQL(영구)**. `DATABASE_URL` 환경변수가 없으면 로컬 파일로 동작(테스트용).

---

## 1. 요구 사항
- Node.js 18 이상 (`node -v`)
- (배포 시) PostgreSQL 데이터베이스 1개 — 무료: Supabase, Neon 등

## 2. 로컬에서 실행
```bash
cd worldcup-pool
npm install        # pg 등 의존성 설치 (최초 1회)
node server.js     # http://localhost:3000
```
DATABASE_URL을 설정하지 않으면 `data/claims.json` 파일에 저장됩니다(테스트용).
DB로 테스트하려면:
```bash
# Mac/Linux
DATABASE_URL="postgres://...." node server.js
# Windows(PowerShell)
$env:DATABASE_URL="postgres://...."; node server.js
```

## 3. 사용법
1. 이름 입력(브라우저에 저장)
2. 상단 필터: 전체 / 🇰🇷대한민국 / 지금 가능 / 조별리그 / 토너먼트 / 조 선택(A~L)
3. 열린 경기에서 승/무/패를 누르고 스코어(선택) 입력 후 확정
4. 항목 아래에 참여자 명단이 칩으로 표시됨(내 이름은 파란색)

## 4. 동작 규칙
- 오픈 시점: `킥오프 − 1시간` (서버가 직접 판정)
- 한 (경기, 항목, 이름) 조합은 한 번만 기록되고 **갱신되지 않음**
- 시간은 한국시간(KST) 표시

## 5. 디렉터리 구조
```
worldcup-pool/
├─ server.js          # HTTP 서버 (정적 + 찜 API + 1시간 게이트)
├─ db.js              # 저장소: DATABASE_URL 있으면 Postgres, 없으면 파일
├─ build-data.js      # 원본 일정 → data/matches.json 변환기
├─ package.json       # 의존성: pg
├─ .gitignore
├─ data/
│  ├─ matches.json    # 104경기 데이터 (배포에 필요)
│  └─ _raw.json       # 원본(openfootball, public domain)
└─ public/
   ├─ index.html / style.css / app.js
```
> `node_modules/`, `data/claims.json`은 .gitignore로 제외됩니다.

## 6. API
- `GET /api/state` → `{ now, openBeforeMs, matches, claims }`
  - `claims[matchId][outcome]` = `[ { name, score, ts }, ... ]` (배열)
- `POST /api/claim` `{ matchId, outcome("W"|"D"|"L"), name, score }`
  - 1시간 전부터만 허용(403). 이미 기록된 (경기,항목,이름)이면 `inserted:false`로 무시(기존 유지).

## 7. 데이터베이스 만들기 (무료, 택1)

### Supabase
1. https://supabase.com → New project 생성(비밀번호 기억)
2. 좌측 **Project Settings → Database → Connection string → URI** 복사
3. 그 문자열이 `DATABASE_URL` 값입니다. (테이블은 서버가 처음 켜질 때 자동 생성)

### Neon
1. https://neon.tech → New Project
2. 대시보드의 **Connection string**(postgresql://...) 복사 → `DATABASE_URL`

표(claims)는 `db.js`의 `init()`이 서버 시작 시 자동으로 만듭니다. 따로 SQL 실행할 필요 없습니다.

## 8. 배포 (Render + DB)
1. GitHub에 푸시
2. Render → New → **Web Service** → 저장소 연결
3. Region: Singapore / Branch: main / Build: `npm install` / **Start: `node server.js`** / Free
4. **Environment → Add Environment Variable** 에 `DATABASE_URL` = 위에서 복사한 연결 문자열 추가 ← 중요
5. Create Web Service → `https://<이름>.onrender.com` 링크 생성

`DATABASE_URL`을 넣으면 무료 티어가 재시작·재배포돼도 선택 기록이 DB에 그대로 남습니다.

## 9. 데이터 갱신
녹아웃 대진이 채워지면 최신 원본으로 갱신:
```bash
curl -L https://raw.githubusercontent.com/openfootball/worldcup.json/master/2026/worldcup.json -o data/_raw.json
node build-data.js
git add . && git commit -m "update data" && git push   # Render 자동 재배포
```
특정 경기만 고치려면 `data/matches.json`에서 `team1.ko/team2.ko/kickoff`만 수정(`id`는 변경 금지, `kickoff`는 UTC).

## 10. 문제 해결
- DB 연결 실패: Render의 `DATABASE_URL` 값과 SSL(호스팅 PG는 SSL 필요, 코드에서 처리됨) 확인.
- `git`/`node` 미설치: 각각 git-scm.com / nodejs.org 에서 설치 후 새 터미널.
- 빌드 실패: Render **Logs** 확인, Start Command가 `node server.js`인지 점검.

데이터 출처: openfootball/worldcup.json (public domain / CC0).
