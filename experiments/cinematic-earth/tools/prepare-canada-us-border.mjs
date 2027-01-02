// Offline extraction from the same public-domain outlines as the flag fills.
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const source = await readFile(new URL("../../../public/world-countries.json", import.meta.url));
const countries = JSON.parse(source);
function edges(country) {
  const polygons = country.type === "MultiPolygon" ? country.coordinates : [country.coordinates];
  const result = new Map();
  for (const polygon of polygons) for (const ring of polygon) {
    for (let i = 0; i < ring.length - 1; i++) {
      const ends = [ring[i], ring[i + 1]].map(point => point.map(n => Number(n.toFixed(6))))
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      result.set(JSON.stringify(ends), ends);
    }
  }
  return result;
}
const canada = edges(countries.find(country => country.name === "Canada"));
const usa = edges(countries.find(country => country.name === "United States of America"));
const segments = [...canada.keys()].filter(key => usa.has(key)).sort().map(key => canada.get(key));
if (segments.length !== 89) throw new Error("Shared border data changed; review the extracted boundary.");
const output = {
  source: "Natural Earth, existing public/world-countries.json",
  sourceSHA256: createHash("sha256").update(source).digest("hex"),
  licence: "Public domain",
  segments,
};
await writeFile(new URL("../src/data/canada-us-border.json", import.meta.url), JSON.stringify(output) + "\n");
console.log(`Extracted ${segments.length} shared Canada–USA edges, including Alaska.`);
