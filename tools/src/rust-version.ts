import { TOML } from 'bun';

import { isRecord } from './bootstrap';
import type { PinChange } from './update-deps';

// The policy of the Rust version that the languages/rust layer pins: which
// release update-deps moves it to, and how rust-toolchain.toml takes it. Pure:
// run-update-deps.ts reads the files and fetches the list of releases.

// The list of the channel manifests that Rust has published. The Rust Forge's
// page "The Rust Release Channel Layout"
// (https://forge.rust-lang.org/infra/channel-layout.html) documents it, the
// manifest that each release has, channel-rust-x.yy.z.toml, and the archive
// folder of each day, named YYYY-MM-DD. The page calls itself descriptive
// rather than normative, so a list without a release in that form is a
// problem, never "up to date".
export const RUST_MANIFESTS_URL = 'https://static.rust-lang.org/manifests.txt';

// The name that reports and the commit message give the pin.
const pinName = 'Rust';

const releaseManifest =
  /^static\.rust-lang\.org\/dist\/(\d{4}-\d{2}-\d{2})\/channel-rust-(\d+\.\d+\.\d+)\.toml$/;

const channelLine = /^channel = "([^"]*)"$/gm;

const secondMs = 1000;
const dayMs = 24 * 60 * 60 * secondMs;

// What rustChange decides from.
export interface RustSources {
  // The text of the Rust layer's rust-toolchain.toml.
  readonly toolchain: string;
  // The text of the tooling layer's bunfig.toml, whose minimumReleaseAge
  // applies to Rust too.
  readonly bunfig: string;
  // The text at RUST_MANIFESTS_URL.
  readonly manifests: string;
  // The current time, in milliseconds since the epoch.
  readonly now: number;
}

export const RUST_CHANGE_KINDS = ['change', 'problem'] as const;
export type RustChangeKind = (typeof RUST_CHANGE_KINDS)[number];

export interface RustChangeBase {
  readonly kind: RustChangeKind;
}

export interface RustChangeChange extends RustChangeBase {
  readonly kind: 'change';
  // The move to a newer version, or undefined when there is none to make.
  readonly change: PinChange | undefined;
}

export interface RustChangeProblem extends RustChangeBase {
  readonly kind: 'problem';
  readonly message: string;
}

// How the pinned Rust version moves, or why that cannot be decided.
export type RustChange = RustChangeChange | RustChangeProblem;

// The move of the pinned Rust version to the newest stable release that is at
// least as old as the minimum release age. It never moves the version down.
export function rustChange(sources: RustSources): RustChange {
  const pinned = pinnedVersionOrUndefined(sources.toolchain);
  if (pinned === undefined) {
    return problem(
      'The Rust layer\'s rust-toolchain.toml must have one line such as channel = "1.90.0".',
    );
  }
  const minimumAge = minimumReleaseAgeOrUndefined(sources.bunfig);
  if (minimumAge === undefined) {
    return problem(
      "The tooling layer's bunfig.toml must set install.minimumReleaseAge to a number of seconds.",
    );
  }
  const releases = releaseDays(sources.manifests);
  if (releases.size === 0) {
    return problem(`${RUST_MANIFESTS_URL} lists no Rust release in the documented form.`);
  }
  // The list gives only the day of a release, so its age counts from the end
  // of that day.
  const newest = [...releases]
    .filter(([, day]) => day + dayMs + minimumAge * secondMs <= sources.now)
    .map(([version]) => version)
    .toSorted(compareVersions)
    .at(-1);
  return {
    kind: 'change',
    change:
      newest !== undefined && compareVersions(newest, pinned) > 0
        ? { name: pinName, from: pinned, to: newest }
        : undefined,
  };
}

// The text of a rust-toolchain.toml with its pinned version replaced.
export function withRustVersion(toolchain: string, version: string): string {
  return toolchain.replaceAll(channelLine, `channel = "${version}"`);
}

function problem(message: string): RustChangeProblem {
  return { kind: 'problem', message };
}

// The version that a rust-toolchain.toml pins, or undefined when it does not
// have exactly one channel line with a full version.
function pinnedVersionOrUndefined(toolchain: string): string | undefined {
  const channels = [...toolchain.matchAll(channelLine)].map(([, channel]) => channel);
  const [version] = channels;
  return channels.length === 1 && version !== undefined && /^\d+\.\d+\.\d+$/.test(version)
    ? version
    : undefined;
}

// The minimumReleaseAge of a bunfig.toml, in seconds, or undefined when it
// sets none that is usable.
function minimumReleaseAgeOrUndefined(bunfig: string): number | undefined {
  let parsed: unknown;
  try {
    parsed = TOML.parse(bunfig);
  } catch {
    return undefined;
  }
  const install = isRecord(parsed) ? parsed['install'] : undefined;
  const age = isRecord(install) ? install['minimumReleaseAge'] : undefined;
  return typeof age === 'number' && age >= 0 ? age : undefined;
}

// The day that each stable release in the list was published, as the start of
// the day in milliseconds since the epoch, by version. A release published
// again on a later day counts from that day. A line whose day does not exist
// is left out.
function releaseDays(manifests: string): ReadonlyMap<string, number> {
  const days = new Map<string, number>();
  for (const line of manifests.split('\n')) {
    const [, date, version] = releaseManifest.exec(line.trim()) ?? [];
    const day = date === undefined ? undefined : dayStartOrUndefined(date);
    if (day !== undefined && version !== undefined) {
      days.set(version, Math.max(day, days.get(version) ?? day));
    }
  }
  return days;
}

// The start of a day such as 2026-02-28 in UTC, in milliseconds since the
// epoch, or undefined when there is no such day, such as 2026-02-30.
function dayStartOrUndefined(date: string): number | undefined {
  try {
    return Temporal.Instant.from(`${date}T00:00:00Z`).epochMilliseconds;
  } catch (error) {
    if (error instanceof RangeError) {
      return undefined;
    }
    throw error;
  }
}

// Orders two versions of three numbers, the older first.
function compareVersions(left: string, right: string): number {
  const rightParts = right.split('.').map(Number);
  const differences = left.split('.').map((part, index) => Number(part) - (rightParts[index] ?? 0));
  return differences.find((difference) => difference !== 0) ?? 0;
}
