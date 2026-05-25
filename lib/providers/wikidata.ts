import type { Source } from "@/lib/types";
import { generateId } from "@/lib/utils";

export interface WikidataEntity {
  id: string;
  label: string;
  description?: string;
  aliases?: string[];
  url: string;
  properties: Record<string, WikidataValue[]>;
}

export interface WikidataValue {
  value: string;
  label?: string;
  type: string;
}

export async function searchWikidata(query: string): Promise<{ entities: WikidataEntity[]; source: Source }> {
  const source: Source = {
    id: generateId(),
    provider: "Wikidata",
    url: `https://www.wikidata.org/w/index.php?search=${encodeURIComponent(query)}`,
    capturedAt: new Date().toISOString(),
    confidence: 0.85,
    method: "api",
  };

  try {
    // Search for entities
    const searchRes = await fetch(
      `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&limit=5&format=json&origin=*`,
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!searchRes.ok) throw new Error(`Wikidata search error: ${searchRes.status}`);
    const searchData = await searchRes.json();

    if (!searchData.search?.length) return { entities: [], source };

    // Get details for top results
    const ids = searchData.search.slice(0, 3).map((r: { id: string }) => r.id).join("|");

    const detailRes = await fetch(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids}&languages=en&format=json&origin=*&props=labels|descriptions|aliases|claims`,
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!detailRes.ok) throw new Error(`Wikidata detail error: ${detailRes.status}`);
    const detailData = await detailRes.json();

    const entities: WikidataEntity[] = Object.entries(detailData.entities || {}).map(([id, entity]) => {
      const e = entity as Record<string, unknown>;
      const labels = e.labels as Record<string, { value: string }>;
      const descriptions = e.descriptions as Record<string, { value: string }>;
      const aliases = e.aliases as Record<string, Array<{ value: string }>>;

      const label = labels?.en?.value || id;
      const description = descriptions?.en?.value;
      const aliasArr = aliases?.en?.map((a) => a.value) || [];

      // Extract key claims/properties
      const claims = (e.claims as Record<string, unknown[]>) || {};
      const properties: Record<string, WikidataValue[]> = {};

      // Map commonly useful Wikidata property IDs
      const propertyMap: Record<string, string> = {
        P569: "birth_date",
        P570: "death_date",
        P19: "birth_place",
        P20: "death_place",
        P21: "gender",
        P106: "occupation",
        P27: "nationality",
        P625: "coordinates",
        P856: "website",
        P18: "image",
        P17: "country",
        P31: "instance_of",
        P159: "headquarters",
        P452: "industry",
        P749: "parent_company",
      };

      Object.entries(propertyMap).forEach(([pid, pname]) => {
        if (claims[pid]) {
          properties[pname] = claims[pid]
            .slice(0, 3)
            .map((claim: unknown) => {
              const c = claim as Record<string, unknown>;
              const mv = (c.mainsnak as Record<string, unknown>)?.datavalue as Record<string, unknown>;
              if (!mv) return null;

              let value = "";
              let type = mv.type as string;

              if (mv.type === "string") value = mv.value as string;
              else if (mv.type === "time") value = (mv.value as Record<string, string>).time;
              else if (mv.type === "wikibase-entityid") {
                value = ((mv.value as Record<string, unknown>).id as string) || "";
                type = "entity";
              } else if (mv.type === "globecoordinate") {
                const coords = mv.value as Record<string, number>;
                value = `${coords.latitude},${coords.longitude}`;
              } else {
                value = JSON.stringify(mv.value);
              }

              return { value, type } as WikidataValue;
            })
            .filter(Boolean) as WikidataValue[];
        }
      });

      return {
        id,
        label,
        description,
        aliases: aliasArr,
        url: `https://www.wikidata.org/wiki/${id}`,
        properties,
      };
    });

    return { entities, source };
  } catch (err) {
    console.error("Wikidata error:", err);
    return { entities: [], source: { ...source, confidence: 0.3 } };
  }
}
