import type { Archive } from "./EloArchive";
import correction from "./elo-identity-repair.json" with { type: "json" };
// Diff of two exports from the same state, before and after the full-name fix.
// Retire this migration when the 2026-11-22 archive has aged out of caches.
function restore<T extends [string, ...unknown[]]>(
  rows: T[],
  change: { size: number; remove: string[]; add: T[] },
) {
  if (rows.length !== change.size) return rows;
  const names = new Set(rows.map((r) => r[0]));
  if (
    change.add.some((r) => names.has(r[0])) ||
    change.remove.some((n) => !names.has(n))
  )
    return rows;
  return rows.filter((r) => !change.remove.includes(r[0])).concat(change.add);
}

export function archiveFeed(archive: Archive) {
  if (archive.stateAsOf !== correction.stateAsOf) return archive;
  for (const [year, patch] of Object.entries(correction.seasons)) {
    const rows = archive.seasons[year];
    if (rows)
      archive.seasons[year] = restore(rows, {
        ...patch,
        add: patch.add as Archive["current"],
      });
  }
  for (const surface of Object.keys(
    archive.peaks,
  ) as (keyof typeof archive.peaks)[]) {
    archive.peaks[surface] = restore(archive.peaks[surface], {
      ...correction.peaks[surface],
      add: correction.peaks[surface].add as Archive["peaks"]["Overall"],
    });
  }
  return archive;
}
