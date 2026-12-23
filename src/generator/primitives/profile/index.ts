import type {
  ProfileInstance,
  ProfileInstanceSnapshot,
  ProfileOptions,
} from "./types";

export const DEFAULT_PROFILE_COLOR = "#60a5fa";
export const DEFAULT_PROFILE_POSITIVE_COLOR = "#26a69a";
export const DEFAULT_PROFILE_NEGATIVE_COLOR = "#ef5350";
export const DEFAULT_PROFILE_MAX_WIDTH = 140;
export const DEFAULT_PROFILE_OPACITY = 0.8;

const PROFILE_METRICS = new Set(["volume", "delta", "value"]);
const PROFILE_SIDES = new Set(["left", "right"]);
const PROFILE_COLOR_PATTERN =
  /^(#[0-9a-f]{3,4}|#[0-9a-f]{6}|#[0-9a-f]{8}|[a-z]{1,24})$/i;

export function cloneProfileInstances(
  profiles: readonly ProfileInstance[],
): ProfileInstance[] {
  return profiles.map((profile) => ({
    ...profile,
    placement: { ...profile.placement },
    bins: profile.bins.map((bin) => ({ ...bin })),
  }));
}

export function normalizeProfileInstances(
  profiles: readonly ProfileInstance[],
  options: ProfileOptions,
): ProfileInstanceSnapshot[] {
  if (!Array.isArray(profiles) || profiles.length === 0) {
    throw new RangeError("A profile series must contain at least one profile");
  }

  const ids = new Set<string>();
  return profiles.map((profile, profileIndex) => {
    if (!profile || typeof profile !== "object") {
      throw new TypeError(`Profile at index ${profileIndex} must be an object`);
    }
    const id = profile.id ?? `profile-${profileIndex + 1}`;
    if (typeof id !== "string" || !id.trim() || ids.has(id)) {
      throw new TypeError(`Profile IDs must be non-empty and unique: '${id}'`);
    }
    ids.add(id);

    const metric = profile.metric ?? "volume";
    if (!PROFILE_METRICS.has(metric)) {
      throw new TypeError(`Unsupported profile metric '${metric}'`);
    }
    const placement = normalizePlacement(profile.placement, id);
    if (!Array.isArray(profile.bins) || profile.bins.length === 0) {
      throw new RangeError(`Profile '${id}' must contain at least one price bin`);
    }

    const bins = profile.bins.map((bin, binIndex) => {
      if (
        !bin ||
        !Number.isFinite(bin.low) ||
        !Number.isFinite(bin.high) ||
        !Number.isFinite(bin.value) ||
        bin.low >= bin.high
      ) {
        throw new TypeError(
          `Profile '${id}' has an invalid price bin at index ${binIndex}`,
        );
      }
      if (metric !== "delta" && bin.value < 0) {
        throw new RangeError(
          `Non-delta profile '${id}' cannot contain negative values`,
        );
      }
      return { low: bin.low, high: bin.high, value: bin.value };
    });

    const sortedBins = [...bins].sort((a, b) => a.low - b.low);
    for (let index = 1; index < sortedBins.length; index += 1) {
      if (sortedBins[index]!.low < sortedBins[index - 1]!.high) {
        throw new RangeError(`Profile '${id}' price bins must not overlap`);
      }
    }

    return {
      id,
      bins: sortedBins,
      placement,
      metric,
      color: validateColor(
        profile.color ?? options.color ?? DEFAULT_PROFILE_COLOR,
      ),
      positiveColor: validateColor(
        profile.positiveColor ??
          options.positiveColor ??
          DEFAULT_PROFILE_POSITIVE_COLOR,
      ),
      negativeColor: validateColor(
        profile.negativeColor ??
          options.negativeColor ??
          DEFAULT_PROFILE_NEGATIVE_COLOR,
      ),
    };
  });
}

export function validateProfileOptions(options: ProfileOptions): {
  maxWidth: number;
  opacity: number;
} {
  if (options.color !== undefined) validateColor(options.color);
  if (options.positiveColor !== undefined) validateColor(options.positiveColor);
  if (options.negativeColor !== undefined) validateColor(options.negativeColor);
  const maxWidth = options.maxWidth ?? DEFAULT_PROFILE_MAX_WIDTH;
  const opacity = options.opacity ?? DEFAULT_PROFILE_OPACITY;
  if (!Number.isFinite(maxWidth) || maxWidth <= 0 || maxWidth > 1000) {
    throw new RangeError("Profile maxWidth must be between 0 and 1000 pixels");
  }
  if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
    throw new RangeError("Profile opacity must be between 0 and 1");
  }
  return { maxWidth, opacity };
}

function normalizePlacement(
  placement: ProfileInstance["placement"],
  id: string,
): ProfileInstanceSnapshot["placement"] {
  if (!placement || typeof placement !== "object") {
    throw new TypeError(`Profile '${id}' must specify a placement`);
  }

  if (placement.type === "range") {
    if (
      !Number.isFinite(placement.startTime) ||
      !Number.isFinite(placement.endTime) ||
      placement.startTime >= placement.endTime
    ) {
      throw new RangeError(
        `Profile '${id}' range must have finite timestamps with startTime before endTime`,
      );
    }
    const align = placement.align ?? "left";
    if (!PROFILE_SIDES.has(align)) {
      throw new TypeError(`Profile '${id}' range align must be left or right`);
    }
    return {
      type: "range",
      startTime: placement.startTime,
      endTime: placement.endTime,
      align,
    };
  }

  if (placement.type === "edge") {
    const side = placement.side ?? "right";
    if (!PROFILE_SIDES.has(side)) {
      throw new TypeError(`Profile '${id}' edge side must be left or right`);
    }
    return { type: "edge", side };
  }

  throw new TypeError(`Profile '${id}' placement must be range or edge`);
}

function validateColor(color: string): string {
  if (
    typeof color !== "string" ||
    color.length > 32 ||
    !PROFILE_COLOR_PATTERN.test(color)
  ) {
    throw new TypeError("Profile colors must be CSS color keywords or hex colors");
  }
  return color;
}
