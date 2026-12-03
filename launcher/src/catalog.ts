export const manifestUrl = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';

export interface Release {
  id: string;
  releaseTime: string;
}

type ManifestEntry = Release & { type: string };

function isManifestEntry(value: unknown): value is ManifestEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Partial<ManifestEntry>;
  return typeof entry.id === 'string' && typeof entry.type === 'string' &&
    typeof entry.releaseTime === 'string' && Number.isFinite(Date.parse(entry.releaseTime));
}

export function readReleases(value: unknown): Release[] {
  if (typeof value !== 'object' || value === null || !('versions' in value) ||
      !Array.isArray(value.versions) || !value.versions.every(isManifestEntry)) {
    throw new Error('Nieprawidłowy manifest wersji.');
  }
  const releases = value.versions.filter(entry => {
    if (entry.type !== 'release' || !/^(?:1\.\d+(?:\.\d+)?|\d{2,}\.\d+(?:\.\d+)?)$/.test(entry.id)) return false;
    const [major, minor, patch = 0] = entry.id.split('.').map(Number);
    return major > 1 || minor > 8 || (minor === 8 && patch >= 9);
  });

  return Array.from(new Map(releases.map(({ id, releaseTime }) => [id, { id, releaseTime }])).values())
    .sort((first, second) => Date.parse(second.releaseTime) - Date.parse(first.releaseTime));
}
