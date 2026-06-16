import { useState } from "react";
import { NameGate } from "./components/NameGate";
import { FilterBar } from "./components/FilterBar";
import { MatchCard } from "./components/MatchCard";
import { useClock } from "./hooks/useClock";
import { useMatches } from "./hooks/useMatches";
import { usePicks } from "./hooks/usePicks";
import { usePlayer } from "./hooks/usePlayer";
import { filterMatches, type FilterKey } from "./utils/match";

export default function App() {
  const { name, register, registering, error } = usePlayer();

  return (
    <div className="wrap">
      {name ? (
        <Board name={name} />
      ) : (
        <NameGate register={register} registering={registering} error={error} />
      )}
    </div>
  );
}

function Board({ name }: { name: string }) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [groupSel, setGroupSel] = useState("");
  const nowMs = useClock();
  const matches = useMatches();
  const picks = usePicks();

  return (
    <>
      <header className="top">
        <h1>
          월드컵 승부 <span>예측</span>
        </h1>
        <div className="whoami">
          접속: <b>{name}</b>
        </div>
      </header>

      <FilterBar
        filter={filter}
        groupSel={groupSel}
        onChange={(f, g) => {
          setFilter(f);
          setGroupSel(g);
        }}
      />

      <Content
        name={name}
        nowMs={nowMs}
        filter={filter}
        groupSel={groupSel}
        matchesData={matches.data}
        isLoading={matches.isLoading}
        isError={matches.isError}
        byMatch={picks.byMatch}
      />

      <div className="footnote">
        예측은 경기 <b>1시간 전</b>에 열리고 <b>킥오프와 함께 마감</b>됩니다. 한 경기에는
        승/무/패 중 <b>하나만</b> 선택할 수 있고, 한 번 한 선택은 변경되지 않습니다.
        <br />같은 서버에 접속한 모두가 같은 현황을 실시간으로 봅니다.
      </div>
    </>
  );
}

interface ContentProps {
  name: string;
  nowMs: number;
  filter: FilterKey;
  groupSel: string;
  matchesData: ReturnType<typeof useMatches>["data"];
  isLoading: boolean;
  isError: boolean;
  byMatch: ReturnType<typeof usePicks>["byMatch"];
}

function Content({
  name,
  nowMs,
  filter,
  groupSel,
  matchesData,
  isLoading,
  isError,
  byMatch,
}: ContentProps) {
  if (isLoading) return <div className="statusmsg">경기를 불러오는 중…</div>;
  if (isError || !matchesData)
    return (
      <div className="statusmsg error">
        경기 데이터를 불러오지 못했어요. 환경변수(VITE_SUPABASE_*)와 네트워크를 확인해 주세요.
      </div>
    );

  const list = filterMatches(matchesData, filter, groupSel, nowMs);

  return (
    <>
      <div className="count">{list.length}경기 표시 중</div>
      {list.length === 0 ? (
        <div className="empty">표시할 경기가 없어요.</div>
      ) : (
        list.map((m) => (
          <MatchCard key={m.id} match={m} nowMs={nowMs} byOutcome={byMatch[m.id]} myName={name} />
        ))
      )}
    </>
  );
}
