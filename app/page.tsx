"use client";

import { useEffect, useMemo, useState } from "react";

type FoodSafetyRow = Record<string, unknown>;

type PenaltyRecord = {
  id: string;
  business: string;
  law: string;
  violation: string;
  address: string;
  industry: string;
  decisionDate: string;
  startDate: string;
  endDate: string;
  disposition: string;
  dispositionDetail: string;
  authority: string;
  sequence: string;
  foodTypes: string[];
};

type FoodTypeMenuItem = {
  id: string;
  label: string;
  icon: string;
  match: (record: PenaltyRecord) => boolean;
};

type DispositionMenuItem = {
  id: string;
  label: string;
  match: (record: PenaltyRecord) => boolean;
};

const FOOD_TYPE_MENU: FoodTypeMenuItem[] = [
  { id: "all", label: "전체", icon: "all", match: () => true },
  {
    id: "alcohol",
    label: "주류",
    icon: "bottle",
    match: (record) =>
      includes(record.industry, "주류") ||
      includesAny(record.violation, ["탁주", "막걸리", "동동주", "맥주", "양조"])
  },
  { id: "liquidTea", label: "액상차", icon: "drink", match: (record) => includes(record.violation, "액상차") },
  { id: "coffee", label: "커피", icon: "coffee", match: (record) => includes(record.violation, "커피") },
  {
    id: "beverageBase",
    label: "음료베이스",
    icon: "drink",
    match: (record) => includes(record.violation, "음료베이스")
  },
  {
    id: "grainProcessed",
    label: "곡류가공품",
    icon: "grain",
    match: (record) => includes(record.violation, "곡류가공품")
  },
  {
    id: "otherProcessed",
    label: "기타가공품",
    icon: "cookie",
    match: (record) => includes(record.violation, "기타가공품")
  },
  {
    id: "seasoning",
    label: "복합조미식품",
    icon: "seasoning",
    match: (record) => includes(record.violation, "복합조미식품")
  },
  {
    id: "chocolate",
    label: "초콜릿가공품",
    icon: "cookie",
    match: (record) => includes(record.violation, "초콜릿가공품") || includes(record.violation, "초콜릿")
  },
  {
    id: "nuts",
    label: "땅콩 또는 견과류가공품",
    icon: "peanut",
    match: (record) => includesAny(record.violation, ["땅콩", "견과류가공품", "견과류"])
  }
];

const DISPOSITION_MENU: DispositionMenuItem[] = [
  { id: "all", label: "전체", match: () => true },
  {
    id: "itemStop",
    label: "품목제조정지",
    match: (record) => normalize(record.disposition) === normalize("품목제조정지")
  },
  {
    id: "classStop",
    label: "품목류제조정지",
    match: (record) => normalize(record.disposition) === normalize("품목류제조정지")
  },
  {
    id: "businessStop",
    label: "영업정지",
    match: (record) => normalize(record.disposition) === normalize("영업정지")
  },
  {
    id: "cancel",
    label: "영업허가·등록취소",
    match: (record) => normalize(record.disposition) === normalize("영업허가·등록취소")
  },
  {
    id: "closure",
    label: "영업소폐쇄",
    match: (record) => normalize(record.disposition) === normalize("영업소폐쇄")
  },
  {
    id: "disposeProduct",
    label: "해당제품 폐기",
    match: (record) => /해당\s*제품.*폐기|해당제품.*폐기|제품\s*및\s*원료\s*폐기/.test(record.dispositionDetail)
  }
];

export default function Page() {
  const [records, setRecords] = useState<PenaltyRecord[]>([]);
  const [foodType, setFoodType] = useState("all");
  const [disposition, setDisposition] = useState("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(12);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dataStatus, setDataStatus] = useState("불러오는 중");

  useEffect(() => {
    let ignore = false;

    async function loadRecords() {
      try {
        setLoading(true);
        setError("");
        const response = await fetch("/api/food-manufacturing", {
          headers: { Accept: "application/json" },
          cache: "no-store"
        });
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(payload.message || payload.error || `API 오류 (${response.status})`);
        }

        const rows = Array.isArray(payload.rows) ? payload.rows : [];
        const nextRecords = rows.map(rowToRecord);

        if (!ignore) {
          setRecords(nextRecords);
          setDataStatus(`내부 API ${nextRecords.length.toLocaleString("ko-KR")}건 로드`);
        }
      } catch (caught) {
        if (!ignore) {
          setError(caught instanceof Error ? caught.message : "데이터를 불러오지 못했습니다.");
          setDataStatus("데이터 로드 실패");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadRecords();

    return () => {
      ignore = true;
    };
  }, []);

  const filteredRecords = useMemo(() => {
    return records.filter((record) => matchesRecord(record, foodType, disposition, query));
  }, [records, foodType, disposition, query]);

  const latestDecision = useMemo(() => {
    return [...records]
      .map((record) => record.decisionDate)
      .filter(Boolean)
      .sort()
      .slice(-1)[0];
  }, [records]);

  const closureCount = filteredRecords.filter((record) => /취소|폐쇄/.test(record.disposition)).length;
  const identifiedCount = filteredRecords.filter((record) => record.foodTypes.length > 0).length;
  const visibleRecords = filteredRecords
    .slice()
    .sort((a, b) => String(b.decisionDate).localeCompare(String(a.decisionDate)))
    .slice(0, limit);

  function resetFilters() {
    setFoodType("all");
    setDisposition("all");
    setQuery("");
    setLimit(12);
  }

  return (
    <>
      <header className="site-header">
        <a className="brand" href="#" aria-label="SafeNutri 홈">
          <span className="brand-mark">SN</span>
          <span>
            <strong>SafeNutri</strong>
            <small>식품 행정처분 사례</small>
          </span>
        </a>
        <nav className="main-nav" aria-label="주요 메뉴">
          <a href="#filters">유형별</a>
          <a href="#cases">사례 카드</a>
        </nav>
        <button className="header-reset" type="button" onClick={resetFilters}>
          필터 초기화
        </button>
      </header>

      <main>
        <section className="hero" aria-label="서비스 소개">
          <div className="hero-copy">
            <p className="eyebrow">식품안전나라 I0480 행정처분 데이터</p>
            <h1>
              비슷한 제품의 처분 사례를
              <br />
              유형별로 빠르게 확인하세요
            </h1>
            <p className="hero-description">
              식품유형과 처분종류를 동시에 선택해 경쟁 제품군에서 반복되는 위반내용과 처분내용을 카드 형태로
              살펴볼 수 있습니다.
            </p>
            <div className="source-note">
              <span className="live-dot" />
              데이터 상태:
              <strong>{dataStatus}</strong>
            </div>
          </div>

          <div className="summary-board" aria-label="현재 결과 요약">
            <p className="summary-label">현재 결과</p>
            <strong className="summary-number">{filteredRecords.length.toLocaleString("ko-KR")}</strong>
            <span className="summary-unit">건의 행정처분 사례</span>
            <div className="stat-row">
              <div>
                <b>{closureCount.toLocaleString("ko-KR")}</b>
                <small>취소·폐쇄</small>
              </div>
              <div>
                <b>{identifiedCount.toLocaleString("ko-KR")}</b>
                <small>식품유형 매칭</small>
              </div>
              <div>
                <b>{formatDate(latestDecision)}</b>
                <small>최신 결정일</small>
              </div>
            </div>
          </div>
        </section>

        <section className="panel filter-panel" id="filters" aria-label="상단 필터 메뉴">
          <div className="filter-menu-row">
            <div className="filter-row-title">식품유형별 메뉴</div>
            <div className="filter-menu-grid food-menu">
              {FOOD_TYPE_MENU.map((item) => (
                <button
                  className={`filter-pill product-button${foodType === item.id ? " is-selected" : ""}`}
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setFoodType(item.id);
                    setLimit(12);
                  }}
                >
                  <span className="product-icon">
                    <ProductIcon name={item.icon} />
                  </span>
                  <span>
                    <span className="product-name">{item.label}</span>
                    <span className="product-count">{countFoodType(records, item, disposition, query)}건</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="filter-menu-row">
            <div className="filter-row-title">처분종류별 메뉴</div>
            <div className="filter-menu-grid disposition-menu">
              {DISPOSITION_MENU.map((item) => (
                <button
                  className={`filter-pill disposition-pill${disposition === item.id ? " is-selected" : ""}`}
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setDisposition(item.id);
                    setLimit(12);
                  }}
                >
                  <span className="product-name">{item.label}</span>
                  <span className="product-count">{countDisposition(records, item, foodType, query)}건</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="panel results-panel" id="cases">
          <div className="results-header">
            <div>
              <p className="section-kicker">사례 카드</p>
              <h2>
                <span>{filteredRecords.length.toLocaleString("ko-KR")}</span>건이 표시됩니다
              </h2>
            </div>
            <div className="search-controls">
              <label className="search-box">
                <span className="sr-only">검색</span>
                <input
                  type="search"
                  placeholder="업체명, 식품유형, 위반내용, 처분내용 검색"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setLimit(12);
                  }}
                />
              </label>
              <button className="outline-button" type="button" onClick={resetFilters}>
                초기화
              </button>
            </div>
          </div>

          <div className="active-filters" aria-live="polite">
            <ActiveFilterChips foodType={foodType} disposition={disposition} query={query} />
          </div>

          {loading ? (
            <div className="empty-result">식품안전나라 행정처분 데이터를 불러오는 중입니다.</div>
          ) : error ? (
            <div className="empty-result">오류: {error}</div>
          ) : filteredRecords.length === 0 ? (
            <div className="empty-result">조건에 맞는 사례가 없습니다.</div>
          ) : (
            <>
              <div className="case-grid">
                {visibleRecords.map((record) => (
                  <CaseCard key={`${record.sequence}-${record.id}`} record={record} />
                ))}
              </div>
              {filteredRecords.length > limit ? (
                <button className="load-more" type="button" onClick={() => setLimit((value) => value + 12)}>
                  사례 더 보기 ({(filteredRecords.length - limit).toLocaleString("ko-KR")}건 남음)
                </button>
              ) : null}
            </>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <p>
          프론트는 식품안전나라를 직접 호출하지 않고 <code>/api/food-manufacturing</code> 내부 API만 호출합니다.
        </p>
        <p>실제 인증키 값은 GitHub 코드에 넣지 않고 Vercel 환경변수 FOOD_API_KEY로만 관리합니다.</p>
      </footer>
    </>
  );
}

function CaseCard({ record }: { record: PenaltyRecord }) {
  const foodTags = record.foodTypes.length > 0 ? record.foodTypes.map(foodTypeLabel) : ["식품유형 미확인"];
  const period = `${formatDate(record.startDate)} ~ ${formatDate(record.endDate)}`;

  return (
    <article className="case-card">
      <div className="case-top">
        <div>
          <h3 className="business-name">{record.business || "업체명 없음"}</h3>
          <p className="case-meta">
            결정일 {formatDate(record.decisionDate)} · {record.authority}
          </p>
        </div>
        <span className="disposition-badge">{record.disposition || "처분 미상"}</span>
      </div>
      <div className="case-tags">
        {foodTags.map((tag) => (
          <span key={tag}>{tag}</span>
        ))}
        <span>{record.dispositionDetail || "처분내용 없음"}</span>
      </div>
      <p className="case-violation">{record.violation || "위반내용 없음"}</p>
      <div className="case-footer">
        <span>{period}</span>
        <span>{record.address}</span>
      </div>
    </article>
  );
}

function ActiveFilterChips({
  foodType,
  disposition,
  query
}: {
  foodType: string;
  disposition: string;
  query: string;
}) {
  const chips = [];

  if (foodType !== "all") {
    chips.push(`식품유형: ${foodTypeLabel(foodType)}`);
  }
  if (disposition !== "all") {
    chips.push(`처분종류: ${dispositionLabel(disposition)}`);
  }
  if (query.trim()) {
    chips.push(`검색: "${query.trim()}"`);
  }

  if (chips.length === 0) {
    return <span className="filter-placeholder">식품유형과 처분종류를 선택하면 두 필터가 동시에 적용됩니다.</span>;
  }

  return (
    <>
      {chips.map((chip) => (
        <span className="filter-chip" key={chip}>
          {chip}
        </span>
      ))}
    </>
  );
}

function ProductIcon({ name }: { name: string }) {
  const common = {
    viewBox: "0 0 40 40",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true
  };

  switch (name) {
    case "bottle":
      return (
        <svg {...common}>
          <path d="M16 5h8v7l3 4v17H13V16l3-4z" />
          <path d="M16 10h8M16 21h8" />
        </svg>
      );
    case "drink":
      return (
        <svg {...common}>
          <path d="M11 12h18l-2 22H13z" />
          <path d="M19 12 26 5" />
          <path d="M14 19h12" />
        </svg>
      );
    case "coffee":
      return (
        <svg {...common}>
          <path d="M8 15h21v11a8 8 0 0 1-8 8h-5a8 8 0 0 1-8-8z" />
          <path d="M29 18h3a5 5 0 0 1 0 10h-3" />
          <path d="M14 10c0-2 2-2 2-4M21 10c0-2 2-2 2-4" />
        </svg>
      );
    case "grain":
      return (
        <svg {...common}>
          <path d="M8 22h24c-1 8-6 12-12 12S9 30 8 22z" />
          <path d="M14 18c0-4 3-7 6-7v11M20 14c3-4 6-4 7-2-1 4-4 6-7 7" />
        </svg>
      );
    case "cookie":
      return (
        <svg {...common}>
          <circle cx="20" cy="20" r="13" />
          <circle cx="15" cy="16" r="1.4" />
          <circle cx="24" cy="14" r="1.4" />
          <circle cx="24" cy="25" r="1.4" />
          <circle cx="15" cy="25" r="1.4" />
        </svg>
      );
    case "seasoning":
      return (
        <svg {...common}>
          <path d="M15 10h10l3 7v17H12V17z" />
          <path d="M16 6h8v4M12 19h16M17 25h6" />
        </svg>
      );
    case "peanut":
      return (
        <svg {...common}>
          <path d="M14 6c5-1 7 4 7 8 3-3 8-2 10 2 3 7-3 17-10 18-5 1-6-4-6-8-3 3-8 2-9-3C4 13 9 7 14 6z" />
          <path d="m13 13 14 12M11 19l10 10M18 10l11 10" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M8 12h24v20H8z" />
          <path d="M12 8h16" />
          <path d="M14 18h12M14 23h9" />
        </svg>
      );
  }
}

function rowToRecord(row: FoodSafetyRow, index: number): PenaltyRecord {
  const record: PenaltyRecord = {
    id: pick(row, ["id", "DSPSDTLS_SEQ"]) || String(index),
    business: pick(row, ["PRCSCITYPOINT_BSSHNM", "business"]),
    law: pick(row, ["LAWORD_CD_NM", "law"]),
    violation: pick(row, ["VILTCN", "violation"]),
    address: pick(row, ["ADDR", "address"]),
    industry: pick(row, ["INDUTY_CD_NM", "industry"]),
    decisionDate: pick(row, ["DSPS_DCSNDT", "decisionDate"]),
    startDate: pick(row, ["DSPS_BGNDT", "startDate"]),
    endDate: pick(row, ["DSPS_ENDDT", "endDate"]),
    disposition: pick(row, ["DSPS_TYPECD_NM", "disposition"]),
    dispositionDetail: pick(row, ["DSPSCN", "dispositionDetail"]),
    authority: pick(row, ["DSPS_INSTTCD_NM", "authority"]),
    sequence: pick(row, ["DSPSDTLS_SEQ", "sequence"]),
    foodTypes: []
  };

  record.foodTypes = FOOD_TYPE_MENU.filter((item) => item.id !== "all" && item.match(record)).map((item) => item.id);
  return record;
}

function matchesRecord(record: PenaltyRecord, foodType: string, disposition: string, query: string) {
  if (foodType !== "all" && !record.foodTypes.includes(foodType)) {
    return false;
  }

  if (disposition !== "all") {
    const item = DISPOSITION_MENU.find((menu) => menu.id === disposition);
    if (item && !item.match(record)) {
      return false;
    }
  }

  const keyword = query.trim().toLowerCase();
  if (keyword) {
    const foodLabels = record.foodTypes.map(foodTypeLabel).join(" ");
    const searchable = [
      record.business,
      foodLabels,
      record.industry,
      record.violation,
      record.disposition,
      record.dispositionDetail,
      record.law
    ]
      .join(" ")
      .toLowerCase();

    if (!searchable.includes(keyword)) {
      return false;
    }
  }

  return true;
}

function countFoodType(records: PenaltyRecord[], item: FoodTypeMenuItem, disposition: string, query: string) {
  return records.filter((record) => {
    const dispositionItem = DISPOSITION_MENU.find((menu) => menu.id === disposition);
    const dispositionMatches = disposition === "all" || !dispositionItem || dispositionItem.match(record);
    const queryMatches = matchesRecord(record, "all", "all", query);
    return dispositionMatches && queryMatches && (item.id === "all" || record.foodTypes.includes(item.id));
  }).length;
}

function countDisposition(records: PenaltyRecord[], item: DispositionMenuItem, foodType: string, query: string) {
  return records.filter((record) => {
    const foodTypeMatches = foodType === "all" || record.foodTypes.includes(foodType);
    const queryMatches = matchesRecord(record, "all", "all", query);
    return foodTypeMatches && queryMatches && item.match(record);
  }).length;
}

function foodTypeLabel(id: string) {
  return FOOD_TYPE_MENU.find((item) => item.id === id)?.label ?? id;
}

function dispositionLabel(id: string) {
  return DISPOSITION_MENU.find((item) => item.id === id)?.label ?? id;
}

function pick(row: FoodSafetyRow, keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== null) {
      return String(value).trim();
    }
  }
  return "";
}

function includes(value: string, keyword: string) {
  return value.includes(keyword);
}

function includesAny(value: string, keywords: string[]) {
  return keywords.some((keyword) => includes(value, keyword));
}

function normalize(value: string) {
  return value.replace(/ㆍ/g, "·").replace(/\s+/g, "").trim();
}

function formatDate(value?: string) {
  if (!value || value === "-") {
    return "-";
  }

  const digits = value.replace(/[^\d]/g, "").slice(0, 8);
  if (digits.length !== 8) {
    return value;
  }

  return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6, 8)}`;
}
