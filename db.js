// 저장소 추상화
//  - DATABASE_URL 환경변수가 있으면 PostgreSQL(영구 저장, 배포용)
//  - 없으면 data/claims.json 파일(로컬 테스트용)
// 공통 규칙: (경기, 승/무/패, 이름) 한 건은 한 번만 기록되고 "갱신되지 않음".
const fs = require("fs");
const path = require("path");

const DATABASE_URL = process.env.DATABASE_URL;

function pgBackend() {
  const { Pool } = require("pg");
  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }, // Supabase/Neon 등 호스팅 PG는 SSL 필요
    max: 5,
  });

  async function init() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS claims (
        id        BIGSERIAL PRIMARY KEY,
        match_id  TEXT   NOT NULL,
        outcome   TEXT   NOT NULL,
        name      TEXT   NOT NULL,
        score     TEXT   NOT NULL DEFAULT '',
        ts        BIGINT NOT NULL,
        UNIQUE (match_id, outcome, name)
      );
    `);
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_claims_match ON claims(match_id);`);
  }

  function group(rows) {
    const out = {};
    for (const r of rows) {
      (out[r.match_id] = out[r.match_id] || {});
      (out[r.match_id][r.outcome] = out[r.match_id][r.outcome] || [])
        .push({ name: r.name, score: r.score || "", ts: Number(r.ts) });
    }
    return out;
  }

  async function getAll() {
    const { rows } = await pool.query(
      "SELECT match_id, outcome, name, score, ts FROM claims ORDER BY ts ASC");
    return group(rows);
  }

  async function getMatch(matchId) {
    const { rows } = await pool.query(
      "SELECT match_id, outcome, name, score, ts FROM claims WHERE match_id=$1 ORDER BY ts ASC",
      [matchId]);
    return group(rows)[matchId] || {};
  }

  // 이미 같은 (경기,항목,이름) 기록이 있으면 무시 → 기존 기록 유지(갱신 X)
  async function addClaim(matchId, outcome, name, score, ts) {
    const r = await pool.query(
      `INSERT INTO claims (match_id, outcome, name, score, ts)
       VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (match_id, outcome, name) DO NOTHING`,
      [matchId, outcome, name, score, ts]);
    return { inserted: r.rowCount > 0 };
  }

  console.log("🗄️  저장소: PostgreSQL (영구)");
  return { init, getAll, getMatch, addClaim };
}

function fileBackend() {
  const FILE = path.join(__dirname, "data", "claims.json");
  let data = {};
  try { data = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (_) { data = {}; }
  // 구버전(항목당 1명, 객체) → 배열 정규화
  for (const mid in data) for (const k of ["W", "D", "L"]) {
    const v = data[mid][k]; if (v && !Array.isArray(v)) data[mid][k] = [v];
  }
  function save() {
    try { fs.writeFileSync(FILE, JSON.stringify(data, null, 1)); }
    catch (e) { console.error("claims 저장 실패:", e.message); }
  }
  async function init() {}
  async function getAll() { return data; }
  async function getMatch(matchId) { return data[matchId] || {}; }
  async function addClaim(matchId, outcome, name, score, ts) {
    data[matchId] = data[matchId] || {};
    let arr = data[matchId][outcome];
    if (!Array.isArray(arr)) arr = data[matchId][outcome] = (arr ? [arr] : []);
    if (arr.some(p => p.name === name)) return { inserted: false }; // 갱신 X
    arr.push({ name, score, ts }); save();
    return { inserted: true };
  }
  console.log("🗄️  저장소: 로컬 파일 data/claims.json (테스트용, DATABASE_URL 미설정)");
  return { init, getAll, getMatch, addClaim };
}

module.exports = DATABASE_URL ? pgBackend() : fileBackend();
