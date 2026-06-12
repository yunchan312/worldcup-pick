// 2026 월드컵 승부 찜하기 — Node.js 백엔드 (의존성 0, 내장 모듈만)
// 실행: node server.js   →   http://localhost:3000
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const OPEN_BEFORE_MS = 60 * 60 * 1000; // 경기 1시간 전 오픈
const DATA_DIR = path.join(__dirname, "data");
const PUBLIC_DIR = path.join(__dirname, "public");
const CLAIMS_FILE = path.join(DATA_DIR, "claims.json");

// 경기 데이터 로드(고정)
const MATCHES = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "matches.json"), "utf8"));
const MATCH_BY_ID = Object.fromEntries(MATCHES.map(m => [m.id, m]));

// 찜 데이터 로드/저장 (claims[matchId][W|D|L] = {name, score, ts})
let claims = {};
try { claims = JSON.parse(fs.readFileSync(CLAIMS_FILE, "utf8")); } catch (_) { claims = {}; }
function saveClaims() {
  try { fs.writeFileSync(CLAIMS_FILE, JSON.stringify(claims, null, 1)); }
  catch (e) { console.error("claims 저장 실패:", e.message); }
}

const TYPES = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8",
  ".js":"application/javascript; charset=utf-8", ".json":"application/json; charset=utf-8" };

function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(body);
}
function sendFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(buf);
  });
}
function readBody(req) {
  return new Promise(resolve => {
    let data = ""; req.on("data", c => { data += c; if (data.length > 1e5) req.destroy(); });
    req.on("end", () => { try { resolve(JSON.parse(data || "{}")); } catch { resolve(null); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const p = url.pathname;

  // --- API: 전체 상태 ---
  if (p === "/api/state" && req.method === "GET") {
    return sendJSON(res, 200, { now: Date.now(), openBeforeMs: OPEN_BEFORE_MS, matches: MATCHES, claims });
  }

  // --- API: 찜하기 ---
  if (p === "/api/claim" && req.method === "POST") {
    const body = await readBody(req);
    if (!body) return sendJSON(res, 400, { error: "잘못된 요청입니다." });
    const { matchId, outcome, name, score } = body;
    const match = MATCH_BY_ID[matchId];
    if (!match) return sendJSON(res, 404, { error: "존재하지 않는 경기입니다." });
    if (!["W", "D", "L"].includes(outcome)) return sendJSON(res, 400, { error: "잘못된 선택입니다." });
    const nm = (name || "").trim();
    if (!nm) return sendJSON(res, 400, { error: "이름이 필요합니다." });

    const openAt = new Date(match.kickoff).getTime() - OPEN_BEFORE_MS;
    if (Date.now() < openAt) return sendJSON(res, 403, { error: "아직 예측이 열리지 않았습니다." });

    claims[matchId] = claims[matchId] || {};
    if (claims[matchId][outcome]) {
      return sendJSON(res, 409, { error: `이미 ${claims[matchId][outcome].name}님이 찜했습니다.`, claim: claims[matchId] });
    }
    claims[matchId][outcome] = { name: nm.slice(0, 16), score: String(score || "").slice(0, 9), ts: Date.now() };
    saveClaims();
    return sendJSON(res, 200, { ok: true, claim: claims[matchId] });
  }

  // --- 정적 파일 ---
  if (req.method === "GET") {
    if (p === "/" ) return sendFile(res, path.join(PUBLIC_DIR, "index.html"));
    const safe = path.normalize(p).replace(/^(\.\.[/\\])+/, "");
    const file = path.join(PUBLIC_DIR, safe);
    if (file.startsWith(PUBLIC_DIR) && fs.existsSync(file)) return sendFile(res, file);
  }

  res.writeHead(404); res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`\n⚽ 월드컵 승부 찜하기 서버 실행 중`);
  console.log(`   → http://localhost:${PORT}`);
  console.log(`   경기 ${MATCHES.length}개 로드됨 · 찜 ${Object.keys(claims).length}경기 기록\n`);
});
