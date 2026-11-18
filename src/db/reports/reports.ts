// ---------------------------------------------------------------------------
// Activity Log and Dashboard: the vehicle types and the weekdays their numbers are grouped by.
// The numbers themselves are computed from the sessions (activity-stats.ts, dashboard-stats.ts).
// ---------------------------------------------------------------------------

export const ACTIVITY_VEHICLE_TYPES = ["sedan", "suv", "pickup", "hatchback", "van", "ev"] as const;
export type ActivityVehicleType = (typeof ACTIVITY_VEHICLE_TYPES)[number];
export const ACTIVITY_DAYS = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."] as const;

// ---------------------------------------------------------------------------
// Financial Overview: the types of its numbers. They are computed from the payments (financial-live-data.ts).
// ---------------------------------------------------------------------------

export type FinancialPeriod =
  | { kind: "day"; date: string }
  | { kind: "month"; month: string }
  | { kind: "year"; year: number };

/** `text` is the wording; `pct` is absent when there is no previous period to compare with. */
export type FinancialDelta = { pct?: number; text: string };

export const FINANCIAL_SERIES_UNITS = ["hour", "day", "month"] as const;
export type FinancialSeriesUnit = (typeof FINANCIAL_SERIES_UNITS)[number];

/** Keys are slot-type ids from slot-types.json. Values are baht. */
export const FINANCIAL_SLOT_TYPES = ["car", "ev", "accessible", "vip"] as const;
export type FinancialSlotType = (typeof FINANCIAL_SLOT_TYPES)[number];

export const FINANCIAL_DURATIONS = ["le1h", "1to3h", "3to6h", "gt6h"] as const;
export type FinancialDurationId = (typeof FINANCIAL_DURATIONS)[number];

export type FinancialData = {
  period: FinancialPeriod;
  /** The period label printed in the header, e.g. "จ. 16 พ.ย. 2026". */
  label: string;
  kpis: {
    /** Baht. */
    revenue: number;
    payments: number;
    /** Baht per payment. */
    avgFee: number;
    /** The "ช่วงรายรับสูงสุด" card: the slice label as printed, its baht and its share of revenue in percent. */
    peak: { label: string; revenue: number; sharePct: number };
    comparison: { revenue: FinancialDelta; payments: FinancialDelta; avgFee: FinancialDelta };
  };
  /**
   * The revenue chart: hours 0–23 for a day (up to the last full hour), days 1–31 for a month,
   * months 1–12 for a year. Only the slices Figma shows are stored (2025 has Oct–Dec only).
   */
  series: { unit: FinancialSeriesUnit; points: readonly { x: number; revenue: number }[] };
  bySlotType: Readonly<Record<FinancialSlotType, number>>;
  byDuration: readonly { id: FinancialDurationId; label: string; revenue: number; count: number }[];
};
