# ⚽ 2026 월드컵 승부 찜하기

월드컵 **104경기 전체**를 대상으로 하는 선착순 승부 예측 웹사이트입니다.

- 각 경기 **킥오프 1시간 전**에 예측이 열립니다. 그 전에는 잠겨 있고, 오픈까지 카운트다운이 표시됩니다.
- **승 / 무 / 패** 중 하나를 **한 사람이 찜하면 그 항목은 잠기고**, 누른 사람 이름이 표시됩니다(선착순).
- 찜할 때 **예상 스코어**(예: `2:1`)도 함께 기록할 수 있습니다(선택).
- 같은 서버에 접속한 **모든 사람이 동일한 찜 현황**을 봅니다.
- 의존성 설치가 필요 없습니다. Node.js 내장 모듈만 사용합니다.

---

## 1. 요구 사항

- Node.js 18 이상 (확인: `node -v`)
- 없으면 https://nodejs.org 에서 LTS 버전 설치

## 2. 로컬에서 실행

```bash
cd worldcup-pool
node server.js
```

브라우저에서 http://localhost:3000 접속.

포트를 바꾸려면(예: 8080):

```bash
# Mac/Linux
PORT=8080 node server.js
# Windows (cmd)
set PORT=8080 && node server.js
# Windows (PowerShell)
$env:PORT=8080; node server.js
```

같은 와이파이의 친구와 쓰려면 서버 PC의 내부 IP를 확인해(예: `192.168.0.5`) 친구가 `http://192.168.0.5:3000` 으로 접속하면 됩니다.

## 3. 사용법

1. 접속하면 먼저 **이름**을 입력합니다(브라우저에 저장되어 다음엔 자동 입력).
2. 상단 필터로 경기를 추립니다: **전체 / 🇰🇷대한민국 / 지금 가능 / 조별리그 / 토너먼트 / 조 선택(A~L)**.
3. 예측이 열린 경기에서 **승 / 무 / 패** 중 하나를 누르면 스코어 입력칸이 나옵니다. 스코어는 비워도 됩니다.
4. **확정**을 누르면 그 항목이 잠기고 내 이름이 표시됩니다.

## 4. 동작 규칙

- **오픈 시점**: `킥오프 시각 − 1시간`. 서버가 시간을 기준으로 직접 판정합니다(클라이언트 시계 조작 불가).
- **선착순 잠금**: 한 항목(승/무/패)은 한 명만 가능. 이미 찜된 항목을 누르면 거부됩니다.
- 시간은 화면에 **한국시간(KST)** 으로 표시됩니다.

## 5. 디렉터리 구조

```
worldcup-pool/
├─ server.js          # Node 내장 http 서버 (정적 파일 + 찜 API + 1시간 게이트)
├─ build-data.js      # 원본 일정 → data/matches.json 변환기
├─ package.json
├─ README.md
├─ .gitignore
├─ data/
│  ├─ matches.json    # 104경기 데이터(팀/경기장/킥오프 UTC)  ← 배포에 필요
│  ├─ claims.json     # 찜 기록(서버 실행 중 자동 생성·갱신)  ← 커밋 안 함
│  └─ _raw.json       # 원본 일정(openfootball, public domain)
└─ public/
   ├─ index.html
   ├─ style.css
   └─ app.js
```

## 6. API

- `GET /api/state` → `{ now, openBeforeMs, matches, claims }`
- `POST /api/claim` body: `{ matchId, outcome("W"|"D"|"L"), name, score }`
  - 경기 1시간 전부터만 허용(아니면 `403`)
  - 이미 찜된 항목이면 `409`

`outcome` 의미: `W` = team1(왼쪽 팀) 승, `D` = 무승부, `L` = team2(오른쪽 팀) 승.

## 7. 데이터 갱신 (중요)

경기 데이터는 `data/matches.json`에 들어 있고, `data/_raw.json`(openfootball 원본)을 `build-data.js`로 변환해 만든 것입니다.

### (A) 최신 원본 받아 다시 변환
조별리그 결과가 나오면 녹아웃(32강~결승)의 `A조 1위`, `101경기 승자` 같은 자리표시가 실제 팀명으로 채워집니다. 최신 원본으로 갱신하려면:

```bash
# Windows(cmd) / Mac / Linux 공통 — Windows 10+에는 curl이 기본 포함
curl -L https://raw.githubusercontent.com/openfootball/worldcup.json/master/2026/worldcup.json -o data/_raw.json
node build-data.js
```

> PowerShell에서는 `curl`이 다른 명령으로 동작하므로 `curl.exe` 라고 정확히 입력하세요.

### (B) 특정 경기만 직접 수정
`data/matches.json`을 열어 해당 경기의 다음 값만 고치면 됩니다.

```jsonc
{
  "id": "m085",                         // ← 바꾸지 마세요(찜 기록과 연결되는 키)
  "stage": "8강",
  "team1": { "ko": "프랑스", "flag": "🇫🇷", "tbd": false },
  "team2": { "ko": "브라질", "flag": "🇧🇷", "tbd": false },
  "kickoff": "2026-07-11T19:00:00.000Z" // ← UTC 기준 ISO. 화면엔 KST로 표시됨
}
```

- `kickoff`는 **UTC** 시각입니다. 한국시간 19:00 경기라면 UTC로는 `10:00:00.000Z`(KST = UTC+9).
- `id`(m001~m104)는 찜 기록(`claims.json`)과 연결되는 키이므로 **바꾸지 마세요.**

### 갱신 후 배포 반영
로컬에서 데이터를 고쳤다면 GitHub에 다시 올리면 됩니다(아래 8번 참고). Render는 새 커밋을 감지해 자동으로 재배포합니다.

## 8. GitHub 업로드 & Render 배포 (공개 링크 만들기)

### GitHub에 올리기 (git 사용 시)
```bash
git init
git add .
git commit -m "init: worldcup pick"
git branch -M main
git remote add origin https://github.com/<아이디>/worldcup-pool.git
git push -u origin main
```

### Render 배포
1. https://render.com 에서 **Sign in with GitHub** 로 가입
2. **New +** → **Web Service** → 위 저장소 선택
3. Region: **Singapore**, Branch: `main`, Build Command: `npm install`, **Start Command: `node server.js`**, Instance Type: **Free**
4. **Create Web Service** → 1~2분 후 `https://<이름>.onrender.com` 공개 링크 생성

서버가 `process.env.PORT`를 읽으므로 포트 설정은 자동 처리됩니다.

## 9. 데이터 영속성 주의

찜 기록은 서버 폴더의 `claims.json` **파일**에 저장됩니다. **Render 무료 티어를 포함한 대부분의 무료 호스팅은 디스크가 임시(ephemeral)** 라서, 서버가 잠들었다 깨거나 재배포될 때 이 파일이 초기화될 수 있습니다. 월드컵 기간 내내 기록을 유지하려면 무료 DB(Supabase/MongoDB Atlas/Turso 등) 연동으로 바꾸는 것이 안전합니다.

## 10. 문제 해결

- **`git`을 찾을 수 없음**: Git 미설치. https://git-scm.com/download/win 설치 후 **새 터미널**을 열어 `git --version` 확인.
- **`node`를 찾을 수 없음**: Node.js 미설치. https://nodejs.org LTS 설치.
- **포트 사용 중(EADDRINUSE)**: 다른 프로그램이 3000 포트 사용 중. `PORT=8080`으로 실행.
- **Render 빌드 실패**: Render의 **Logs** 탭 메시지를 확인. Start Command가 `node server.js`인지, `data/matches.json`이 저장소에 올라갔는지 확인.

---

데이터 출처: openfootball/worldcup.json (public domain / CC0). 시간은 한국시간(KST)으로 표시됩니다.
