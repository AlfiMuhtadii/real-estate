import { requestJson } from "@/lib/api/client/http";
import type { PublicUnitDetailDto, PublicUnitSummaryDto } from "@/lib/api/client/types";

export async function fetchUnitList(slug: string): Promise<PublicUnitSummaryDto[]> {
  const data = await requestJson<{ units: PublicUnitSummaryDto[] }>(
    `/api/public/projects/${encodeURIComponent(slug)}/units`,
  );
  return data.units;
}

export async function fetchUnitDetail(slug: string, unitId: string): Promise<PublicUnitDetailDto> {
  const data = await requestJson<{ unit: PublicUnitDetailDto }>(
    `/api/public/projects/${encodeURIComponent(slug)}/units/${encodeURIComponent(unitId)}`,
  );
  return data.unit;
}
