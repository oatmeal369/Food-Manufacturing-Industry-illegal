import { NextResponse } from "next/server";

const API_NAME = "I0480";
const PAGE_SIZE = 1000;

export const dynamic = "force-dynamic";

type FoodSafetyRow = Record<string, unknown>;

type FoodSafetyPayload =
  | {
      total_count?: string | number;
      totalCount?: string | number;
      total?: string | number;
      count?: string | number;
      RESULT?: { CODE?: string; MSG?: string };
      result?: { CODE?: string; MSG?: string };
      row?: FoodSafetyRow[] | FoodSafetyRow;
      rows?: FoodSafetyRow[] | FoodSafetyRow;
    }
  | Array<Record<string, unknown>>;

export async function GET() {
  const apiKey = process.env.FOOD_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "FOOD_API_KEY 환경변수가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  try {
    const firstPage = await fetchFoodSafetyRange(apiKey, 1, PAGE_SIZE);
    const totalCount = firstPage.total_count;
    const rows = [...firstPage.rows];

    for (let startIdx = PAGE_SIZE + 1; startIdx <= totalCount; startIdx += PAGE_SIZE) {
      const endIdx = Math.min(startIdx + PAGE_SIZE - 1, totalCount);
      const page = await fetchFoodSafetyRange(apiKey, startIdx, endIdx);
      rows.push(...page.rows);
    }

    return NextResponse.json(
      {
        source: "foodsafetykorea",
        api: API_NAME,
        total_count: totalCount,
        fetched_count: rows.length,
        page_size: PAGE_SIZE,
        generated_at: new Date().toISOString(),
        rows
      },
      {
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: "식품안전나라 OpenAPI 호출에 실패했습니다.",
        message: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 502 }
    );
  }
}

async function fetchFoodSafetyRange(apiKey: string, startIdx: number, endIdx: number) {
  const url = `http://openapi.foodsafetykorea.go.kr/api/${encodeURIComponent(
    apiKey
  )}/${API_NAME}/json/${startIdx}/${endIdx}`;

  const response = await fetch(url, {
    headers: {
      Accept: "application/json"
    },
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} (${startIdx}-${endIdx})`);
  }

  const json = await response.json();
  const payload = extractPayload(json);
  const result = extractResult(payload);

  if (result.CODE && result.CODE !== "INFO-000") {
    throw new Error(`${result.CODE}: ${result.MSG ?? "API 오류"}`);
  }

  const rows = extractRows(payload);

  return {
    total_count: extractTotalCount(payload, rows.length),
    rows
  };
}

function extractPayload(json: Record<string, unknown>): FoodSafetyPayload {
  return (json[API_NAME] ?? json[API_NAME.toLowerCase()] ?? json) as FoodSafetyPayload;
}

function extractResult(payload: FoodSafetyPayload) {
  if (Array.isArray(payload)) {
    const container = payload.find((item) => item.RESULT);
    return (container?.RESULT ?? {}) as { CODE?: string; MSG?: string };
  }

  return (payload.RESULT ?? payload.result ?? {}) as { CODE?: string; MSG?: string };
}

function extractRows(payload: FoodSafetyPayload): FoodSafetyRow[] {
  if (Array.isArray(payload)) {
    const container = payload.find((item) => item.row);
    return normalizeRows(container?.row);
  }

  return normalizeRows(payload.row ?? payload.rows);
}

function extractTotalCount(payload: FoodSafetyPayload, fallback: number) {
  let value: unknown;

  if (Array.isArray(payload)) {
    const container = payload.find((item) => item.total_count || item.totalCount);
    value = container?.total_count ?? container?.totalCount;
  } else {
    value = payload.total_count ?? payload.totalCount ?? payload.total ?? payload.count;
  }

  const total = Number(value);
  return Number.isFinite(total) && total >= 0 ? total : fallback;
}

function normalizeRows(rows: unknown): FoodSafetyRow[] {
  if (!rows) {
    return [];
  }

  return Array.isArray(rows) ? (rows as FoodSafetyRow[]) : [rows as FoodSafetyRow];
}
