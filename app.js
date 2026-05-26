const foodTypeOptions = [
  { value: "전체", icon: "./assets/icons/all.svg" },
  { value: "주류", icon: "./assets/icons/alcohol.svg" },
  { value: "액상차", icon: "./assets/icons/tea.svg" },
  { value: "커피", icon: "./assets/icons/coffee.svg" },
  { value: "음료베이스", icon: "./assets/icons/beverage.svg" },
  { value: "곡류가공품", icon: "./assets/icons/grain.svg" },
  { value: "기타가공품", icon: "./assets/icons/processed.svg" },
  { value: "복합조미식품", icon: "./assets/icons/seasoning.svg" },
  { value: "초콜릿가공품", icon: "./assets/icons/chocolate.svg" },
  { value: "땅콩 또는 견과류가공품", icon: "./assets/icons/nuts.svg" },
];

const dispositionOptions = [
  "전체",
  "품목제조정지",
  "품목류제조정지",
  "영업정지",
  "영업허가·등록취소",
  "영업소폐쇄",
  "해당제품 폐기",
];

const violationTypeOptions = [
  { value: "전체", keywords: [] },
  { value: "자가품질검사 미실시", keywords: ["자가품질검사"] },
  { value: "표시·광고 위반", keywords: ["표시", "광고", "부당한 표시"] },
  { value: "알레르기 표시 위반", keywords: ["알레르기"] },
  { value: "기준·규격 부적합", keywords: ["기준 및 규격", "기준규격", "부적합"] },
  { value: "이물 혼입", keywords: ["이물", "금속", "볼트"] },
  { value: "식품첨가물 위반", keywords: ["식품첨가물", "보존료", "소브산칼륨"] },
  { value: "소비기한 경과", keywords: ["소비기한 경과"] },
  { value: "생산·작업기록 서류 위반", keywords: ["생산 및 작업기록"] },
  { value: "원료출납 서류 위반", keywords: ["원료출납"] },
  { value: "시설기준 위반", keywords: ["시설", "철거", "멸실"] },
  {
    value: "무단 휴업 / 폐업신고 미이행",
    keywords: ["6개월 이상 계속 휴업", "6개월 이상 휴업", "6개월이상 무단 휴업", "장기폐문", "폐업신고", "폐업 후"],
  },
  { value: "기타", keywords: [] },
];

const state = {
  foodType: "전체",
  disposition: "전체",
  violationType: "전체",
  query: "",
};

let records = [];

const foodFilters = document.querySelector("#food-type-filters");
const dispositionFilters = document.querySelector("#disposition-filters");
const violationTypeFilters = document.querySelector("#violation-type-filters");
const searchInput = document.querySelector("#case-search");
const caseList = document.querySelector("#case-list");
const emptyResult = document.querySelector("#empty-result");
const resultCount = document.querySelector("#result-count");

function element(name, className, text) {
  const node = document.createElement(name);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function readField(row, name) {
  return row.querySelector(name)?.textContent.trim() ?? "";
}

function getFoodTypes(record) {
  const combined = `${record.industry} ${record.violation}`;
  return foodTypeOptions
    .slice(1)
    .map((option) => option.value)
    .filter((type) => {
      if (type === "주류") {
        return combined.includes("주류") || combined.includes("탁주");
      }
      return combined.includes(type);
    });
}

function includesKeyword(text, keyword) {
  const compactText = text.replace(/\s+/g, "");
  const compactKeyword = keyword.replace(/\s+/g, "");
  return text.includes(keyword) || compactText.includes(compactKeyword);
}

function getViolationTypes(record) {
  const types = violationTypeOptions
    .slice(1, -1)
    .filter((option) =>
      option.keywords.some((keyword) => includesKeyword(record.violation, keyword))
    )
    .map((option) => option.value);

  return types.length ? types : ["기타"];
}

function parseRows(xmlText) {
  const xml = new DOMParser().parseFromString(xmlText, "application/xml");
  if (xml.querySelector("parsererror")) {
    throw new Error("XML 데이터를 읽을 수 없습니다.");
  }

  return Array.from(xml.querySelectorAll("row")).map((row) => {
    const record = {
      id: row.getAttribute("id"),
      business: readField(row, "PRCSCITYPOINT_BSSHNM"),
      president: readField(row, "PRSDNT_NM"),
      licenseNo: readField(row, "LCNS_NO"),
      agency: readField(row, "DSPS_INSTTCD_NM"),
      law: readField(row, "LAWORD_CD_NM"),
      violation: readField(row, "VILTCN"),
      address: readField(row, "ADDR"),
      publicDate: readField(row, "PUBLIC_DT"),
      industry: readField(row, "INDUTY_CD_NM"),
      decisionDate: readField(row, "DSPS_DCSNDT"),
      startDate: readField(row, "DSPS_BGNDT"),
      endDate: readField(row, "DSPS_ENDDT"),
      dispositionType: readField(row, "DSPS_TYPECD_NM"),
      dispositionContent: readField(row, "DSPSCN"),
    };
    record.foodTypes = getFoodTypes(record);
    record.violationTypes = getViolationTypes(record);
    return record;
  });
}

function formatDate(value) {
  if (!value || value === "-") return value || "-";
  const digits = value.match(/^(\d{4})[-.]?(\d{2})[-.]?(\d{2})/);
  return digits ? `${digits[1]}.${digits[2]}.${digits[3]}` : value;
}

function createFilterButton(label, icon, kind) {
  const button = element("button", "filter-button");
  button.type = "button";
  button.dataset.value = label;
  button.setAttribute("aria-pressed", String(state[kind] === label));

  if (icon) {
    const image = document.createElement("img");
    image.src = icon;
    image.alt = "";
    button.append(image);
  }

  button.append(document.createTextNode(label));
  button.append(element("span", "filter-count", "0"));
  button.addEventListener("click", () => {
    state[kind] = label;
    syncFilterStates();
    renderResults();
  });
  return button;
}

function syncFilterStates() {
  foodFilters.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.value === state.foodType));
  });
  dispositionFilters.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.value === state.disposition));
  });
  violationTypeFilters.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.value === state.violationType));
  });
}

function renderFilters() {
  foodFilters.replaceChildren(
    ...foodTypeOptions.map((option) =>
      createFilterButton(option.value, option.icon, "foodType")
    )
  );
  dispositionFilters.replaceChildren(
    ...dispositionOptions.map((option) =>
      createFilterButton(option, null, "disposition")
    )
  );
  violationTypeFilters.replaceChildren(
    ...violationTypeOptions.map((option) =>
      createFilterButton(option.value, null, "violationType")
    )
  );
  syncFilterStates();
}

function isProductDisposal(record) {
  return /해당\s*제품.*폐기/.test(record.dispositionContent);
}

function matchesFoodType(record, selected = state.foodType) {
  return selected === "전체" || record.foodTypes.includes(selected);
}

function matchesDispositionType(record, selected = state.disposition) {
  return (
    selected === "전체" ||
    (selected === "해당제품 폐기"
      ? isProductDisposal(record)
      : record.dispositionType === selected)
  );
}

function matchesViolationType(record, selected = state.violationType) {
  return selected === "전체" || record.violationTypes.includes(selected);
}

function matchesQuery(record) {
  const searchable = [
    record.business,
    record.foodTypes.join(" "),
    record.violationTypes.join(" "),
    record.industry,
    record.violation,
    record.dispositionContent,
    record.dispositionType,
  ]
    .join(" ")
    .toLocaleLowerCase();
  return searchable.includes(state.query.toLocaleLowerCase());
}

function matchesFilters(record) {
  return (
    matchesFoodType(record) &&
    matchesDispositionType(record) &&
    matchesViolationType(record) &&
    matchesQuery(record)
  );
}

function countForFilter(kind, value) {
  return records.filter((record) => {
    const foodMatches =
      kind === "foodType" ? matchesFoodType(record, value) : matchesFoodType(record);
    const dispositionMatches =
      kind === "disposition"
        ? matchesDispositionType(record, value)
        : matchesDispositionType(record);
    const violationMatches =
      kind === "violationType"
        ? matchesViolationType(record, value)
        : matchesViolationType(record);

    return foodMatches && dispositionMatches && violationMatches && matchesQuery(record);
  }).length;
}

function updateFilterCounts(container, kind) {
  container.querySelectorAll("button").forEach((button) => {
    button.querySelector(".filter-count").textContent = String(
      countForFilter(kind, button.dataset.value)
    );
  });
}

function updateAllFilterCounts() {
  updateFilterCounts(foodFilters, "foodType");
  updateFilterCounts(dispositionFilters, "disposition");
  updateFilterCounts(violationTypeFilters, "violationType");
}

function createFoodBadge(type) {
  const info = foodTypeOptions.find((option) => option.value === type);
  const badge = element("span", "food-badge");
  const image = document.createElement("img");
  image.src = info.icon;
  image.alt = "";
  badge.append(image, document.createTextNode(type));
  return badge;
}

function detail(label, text, extraClass = "") {
  const container = element("div", extraClass);
  container.append(element("p", "detail-label", label));
  container.append(element("p", "detail-value", text || "-"));
  return container;
}

function createCard(record) {
  const card = element("article", "case-card");
  const header = element("header", "card-header");
  const heading = element("div", "card-heading");
  heading.append(element("p", "case-id", `CASE ${record.id.padStart(3, "0")}`));
  heading.append(element("h3", "", record.business));
  header.append(heading);
  header.append(element("span", "disposition-badge", record.dispositionType));

  const badges = element("div", "food-badges");
  if (record.foodTypes.length) {
    badges.append(...record.foodTypes.map(createFoodBadge));
  } else {
    badges.append(element("span", "food-badge unknown", "유형 정보 없음"));
  }

  const violationBadges = element("div", "violation-badges");
  violationBadges.append(
    ...record.violationTypes.map((type) => element("span", "violation-badge", type))
  );

  const keyInfo = element("dl", "key-info");
  const agency = element("div");
  agency.append(element("dt", "", "처분기관"), element("dd", "", record.agency));
  const period = element("div");
  const periodText =
    record.endDate === "-"
      ? formatDate(record.startDate)
      : `${formatDate(record.startDate)} - ${formatDate(record.endDate)}`;
  period.append(element("dt", "", "처분기간"), element("dd", "", periodText));
  keyInfo.append(agency, period);

  const details = element("div", "card-details");
  details.append(detail("처분내용", record.dispositionContent));
  details.append(detail("위반법령", record.law));
  details.append(detail("위반내용", record.violation, "violation"));
  details.append(detail("주소", record.address));

  card.append(header, badges, violationBadges, keyInfo, details);
  return card;
}

function renderResults() {
  const filtered = records.filter(matchesFilters);
  updateAllFilterCounts();
  resultCount.replaceChildren();
  resultCount.append(
    document.createTextNode(
      `식품유형: ${state.foodType} / 처분종류: ${state.disposition} / 위반유형: ${state.violationType} / 총 `
    ),
    element("strong", "", String(filtered.length)),
    document.createTextNode("건")
  );
  caseList.replaceChildren(...filtered.map(createCard));
  emptyResult.hidden = filtered.length !== 0;
}

function renderLoadError(message) {
  resultCount.textContent = "데이터를 불러오지 못했습니다.";
  caseList.replaceChildren(element("p", "load-error", message));
}

async function initialize() {
  renderFilters();
  searchInput.addEventListener("input", (event) => {
    state.query = event.target.value.trim();
    renderResults();
  });

  try {
    let xmlText = window.I0480_XML;
    if (!xmlText) {
      const response = await fetch("./data.xml");
      if (!response.ok) throw new Error("행정처분 데이터 파일을 찾을 수 없습니다.");
      xmlText = await response.text();
    }
    records = parseRows(xmlText);
    renderResults();
  } catch (error) {
    renderLoadError(error.message);
  }
}

initialize();
