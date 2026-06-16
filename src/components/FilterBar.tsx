import type { FilterKey } from "../utils/match";

interface Props {
  filter: FilterKey;
  groupSel: string;
  onChange: (filter: FilterKey, groupSel: string) => void;
}

const BUTTONS: ReadonlyArray<[FilterKey, string]> = [
  ["all", "전체"],
  ["kor", "🇰🇷 대한민국"],
  ["open", "지금 가능"],
  ["group", "조별리그"],
  ["knockout", "토너먼트"],
];

const GROUPS = "ABCDEFGHIJKL".split("");

export function FilterBar({ filter, groupSel, onChange }: Props) {
  return (
    <div className="filters">
      {BUTTONS.map(([key, label]) => (
        <button
          key={key}
          className={filter === key ? "active" : ""}
          onClick={() => onChange(key, "")}
        >
          {label}
        </button>
      ))}
      <select
        value={filter === "groupsel" ? groupSel : ""}
        onChange={(e) =>
          e.target.value ? onChange("groupsel", e.target.value) : onChange("all", "")
        }
      >
        <option value="">조 선택</option>
        {GROUPS.map((g) => (
          <option key={g} value={g + "조"}>
            {g}조
          </option>
        ))}
      </select>
    </div>
  );
}
