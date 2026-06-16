// openfootball/worldcup.json(2026) 원본(_raw.json) → matches 행 배열로 변환.
// 구 build-data.js 의 TS 포팅: 파일을 쓰는 대신 시드용 MatchRow[] 를 반환한다.
// 원본 라이선스: public domain (CC0).
import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface Team {
  raw: string;
  ko: string;
  flag: string;
  tbd: boolean;
}

export interface MatchRow {
  id: string;
  no: number;
  stage: string;
  is_group: boolean;
  knockout: boolean;
  korea: boolean;
  team1: Team;
  team2: Team;
  ground: string;
  ground_raw: string;
  kickoff: string; // UTC ISO
}

interface RawMatch {
  round: string;
  group?: string;
  team1: string;
  team2: string;
  ground: string;
  date: string;
  time: string;
}
interface RawFile {
  matches: RawMatch[];
}

// 팀 영문명 → [한국어, 국기]
const TEAM: Record<string, [string, string]> = {
  Mexico: ["멕시코", "🇲🇽"], "South Africa": ["남아공", "🇿🇦"], "South Korea": ["대한민국", "🇰🇷"], "Czech Republic": ["체코", "🇨🇿"],
  Canada: ["캐나다", "🇨🇦"], "Bosnia & Herzegovina": ["보스니아", "🇧🇦"], Qatar: ["카타르", "🇶🇦"], Switzerland: ["스위스", "🇨🇭"],
  Brazil: ["브라질", "🇧🇷"], Morocco: ["모로코", "🇲🇦"], Haiti: ["아이티", "🇭🇹"], Scotland: ["스코틀랜드", "🏴󠁧󠁢󠁳󠁣󠁴󠁿"],
  "United States": ["미국", "🇺🇸"], USA: ["미국", "🇺🇸"], Paraguay: ["파라과이", "🇵🇾"], Australia: ["호주", "🇦🇺"], Turkey: ["튀르키예", "🇹🇷"], "Türkiye": ["튀르키예", "🇹🇷"],
  Germany: ["독일", "🇩🇪"], "Curaçao": ["쿠라소", "🇨🇼"], Curacao: ["쿠라소", "🇨🇼"], "Ivory Coast": ["코트디부아르", "🇨🇮"], "Côte d'Ivoire": ["코트디부아르", "🇨🇮"], Ecuador: ["에콰도르", "🇪🇨"],
  Netherlands: ["네덜란드", "🇳🇱"], Japan: ["일본", "🇯🇵"], Sweden: ["스웨덴", "🇸🇪"], Tunisia: ["튀니지", "🇹🇳"],
  Belgium: ["벨기에", "🇧🇪"], Egypt: ["이집트", "🇪🇬"], Iran: ["이란", "🇮🇷"], "New Zealand": ["뉴질랜드", "🇳🇿"],
  Spain: ["스페인", "🇪🇸"], "Cape Verde": ["카보베르데", "🇨🇻"], "Saudi Arabia": ["사우디", "🇸🇦"], Uruguay: ["우루과이", "🇺🇾"],
  France: ["프랑스", "🇫🇷"], Senegal: ["세네갈", "🇸🇳"], Iraq: ["이라크", "🇮🇶"], Norway: ["노르웨이", "🇳🇴"],
  Argentina: ["아르헨티나", "🇦🇷"], Algeria: ["알제리", "🇩🇿"], Austria: ["오스트리아", "🇦🇹"], Jordan: ["요르단", "🇯🇴"],
  Portugal: ["포르투갈", "🇵🇹"], "DR Congo": ["콩고DR", "🇨🇩"], Uzbekistan: ["우즈베키스탄", "🇺🇿"], Colombia: ["콜롬비아", "🇨🇴"],
  England: ["잉글랜드", "🏴󠁧󠁢󠁥󠁮󠁧󠁿"], Croatia: ["크로아티아", "🇭🇷"], Ghana: ["가나", "🇬🇭"], Panama: ["파나마", "🇵🇦"],
};

const GROUND: Record<string, string> = {
  "Mexico City": "멕시코시티", "Guadalajara (Zapopan)": "과달라하라", "Monterrey (Guadalupe)": "몬테레이",
  Atlanta: "애틀랜타", Toronto: "토론토", "San Francisco Bay Area (Santa Clara)": "샌프란시스코",
  "Los Angeles (Inglewood)": "로스앤젤레스", Vancouver: "밴쿠버", Seattle: "시애틀",
  "New York/New Jersey (East Rutherford)": "뉴욕/뉴저지", "Boston (Foxborough)": "보스턴",
  Philadelphia: "필라델피아", "Miami (Miami Gardens)": "마이애미", Houston: "휴스턴",
  "Kansas City": "캔자스시티", "Dallas (Arlington)": "댈러스",
};

const STAGE: Record<string, string> = {
  "Round of 32": "32강", "Round of 16": "16강", "Quarter-final": "8강",
  "Semi-final": "4강", "Match for third place": "3·4위전", Final: "결승",
};

// 녹아웃 placeholder 토큰 → 한국어 설명
function glossToken(t: string): string {
  if (TEAM[t]) return TEAM[t][0];
  let m: RegExpExecArray | null;
  if ((m = /^([12])([A-L])$/.exec(t))) return `${m[2]}조 ${m[1]}위`;
  if ((m = /^3([A-L/]+)$/.exec(t))) return `3위(${m[1].replace(/\//g, "·")}조)`;
  if ((m = /^W(\d+)$/.exec(t))) return `${m[1]}경기 승자`;
  if ((m = /^L(\d+)$/.exec(t))) return `${m[1]}경기 패자`;
  if ((m = /^RU([A-L])$/.exec(t))) return `${m[1]}조 2위`;
  return t; // 알 수 없으면 원본
}

function teamObj(t: string): Team {
  const known = TEAM[t];
  return { raw: t, ko: known ? known[0] : glossToken(t), flag: known ? known[1] : "🏳️", tbd: !known };
}

// "HH:MM UTC-6" + "2026-06-11" → UTC ISO
function toUTC(date: string, time: string): string {
  const [hm, off] = time.split(/\s+/);
  const [H, M] = hm.split(":").map(Number);
  const o = parseInt(off.replace("UTC", ""), 10); // 예: -6
  const [Y, Mo, D] = date.split("-").map(Number);
  const ms = Date.UTC(Y, Mo - 1, D, H - o, M); // UTC = local - offset
  return new Date(ms).toISOString();
}

export function buildMatches(rawPath = join(process.cwd(), "supabase", "seed", "_raw.json")): {
  matches: MatchRow[];
  unknownGroupTeams: string[];
} {
  const raw = JSON.parse(readFileSync(rawPath, "utf8")) as RawFile;
  const unknown = new Set<string>();

  const matches: MatchRow[] = raw.matches.map((m, i) => {
    const isGroup = /^Matchday/.test(m.round);
    const stage = isGroup
      ? m.group
        ? m.group.replace("Group ", "") + "조"
        : "조별리그"
      : STAGE[m.round] || m.round;
    const t1 = teamObj(m.team1);
    const t2 = teamObj(m.team2);
    if (isGroup) {
      if (t1.tbd) unknown.add(m.team1);
      if (t2.tbd) unknown.add(m.team2);
    }
    const korea = m.team1 === "South Korea" || m.team2 === "South Korea";
    return {
      id: "m" + String(i + 1).padStart(3, "0"),
      no: i + 1,
      stage,
      is_group: isGroup,
      knockout: !isGroup,
      korea,
      team1: t1,
      team2: t2,
      ground: GROUND[m.ground] || m.ground,
      ground_raw: m.ground,
      kickoff: toUTC(m.date, m.time),
    };
  });

  return { matches, unknownGroupTeams: [...unknown] };
}
