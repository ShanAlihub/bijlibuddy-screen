/**
 * BijliBuddy tool: Pakistani electricity bill analysis.
 *
 * Same illustrative sample-tariff model as the standalone index.html demo:
 * progressive slabs, fuel price adjustment (FPA) of Rs 3.2/unit, 17% tax on
 * energy cost, and Rs 75 fixed charges. Rates are illustrative for the demo,
 * not an official DISCO/K-Electric tariff — the result says so explicitly.
 */

/** Shared tool metadata used by the framework adapters. */
export const analyzeElectricityBillTool = {
  type: "function" as const,
  name: "analyze_electricity_bill",
  description:
    "Analyze a Pakistani household electricity bill from units consumed. " +
    "Use whenever the user asks about their electricity bill, units, slabs, " +
    "where the money went, or how to cut next month's bill. Returns the " +
    "total, energy/FPA/tax/fixed breakdown, per-slab costs, an over-300-units " +
    "warning, and three savings actions with rupee estimates. Always call " +
    "this for bill numbers — never invent totals.",
  parameters: {
    type: "object",
    properties: {
      units: {
        type: "number",
        description: "Units (kWh) consumed in the billing month, e.g. 342.",
      },
      city: {
        type: "string",
        description: "Optional city, e.g. 'Lahore'.",
      },
      company: {
        type: "string",
        description: "Optional distribution company, e.g. 'LESCO' or 'K-Electric'.",
      },
    },
    required: ["units"],
    additionalProperties: false,
  },
  strict: false,
};

// Progressive slabs: [upper bound in units, Rs per unit]. Illustrative sample.
const SLABS: Array<[number, number]> = [
  [100, 16.48],
  [200, 22.95],
  [300, 27.14],
  [700, 32.03],
  [Number.POSITIVE_INFINITY, 35.22],
];
const FPA_PER_UNIT = 3.2;
const TAX_RATE = 0.17;
const FIXED_CHARGES = 75;

const roundRs = (n: number) => Math.round(n);

export interface BillAnalysis {
  units: number;
  city?: string;
  company?: string;
  currency: "PKR";
  tariff_note: string;
  total_rs: number;
  energy_cost_rs: number;
  fuel_adjustment_rs: number;
  tax_rs: number;
  fixed_charges_rs: number;
  energy_share_percent: number;
  slabs: Array<{
    label: string;
    units: number;
    rate_rs_per_unit: number;
    amount_rs: number;
  }>;
  over_300_warning: string | null;
  savings_actions: Array<{ action: string; estimated_saving_rs_per_month: number }>;
}

export function analyzeElectricityBill(
  units: number,
  city?: string,
  company?: string,
): BillAnalysis {
  let prev = 0;
  let energyCost = 0;
  const slabs: BillAnalysis["slabs"] = [];
  for (const [cap, rate] of SLABS) {
    const n = Math.max(0, Math.min(units, cap) - prev);
    if (n > 0) {
      slabs.push({
        label: `${prev}–${Number.isFinite(cap) ? cap : "700+"}`,
        units: n,
        rate_rs_per_unit: rate,
        amount_rs: roundRs(n * rate),
      });
      energyCost += n * rate;
    }
    prev = cap;
    if (units <= cap) break;
  }

  const fpa = units * FPA_PER_UNIT;
  const tax = energyCost * TAX_RATE;
  const total = energyCost + fpa + tax + FIXED_CHARGES;
  const over300 = Math.max(0, units - 300);

  return {
    units,
    ...(city ? { city } : {}),
    ...(company ? { company } : {}),
    currency: "PKR",
    tariff_note:
      "Illustrative sample tariff for demo (slab rates, FPA, tax and fixed " +
      "charges are estimates, not an official bill).",
    total_rs: roundRs(total),
    energy_cost_rs: roundRs(energyCost),
    fuel_adjustment_rs: roundRs(fpa),
    tax_rs: roundRs(tax),
    fixed_charges_rs: FIXED_CHARGES,
    energy_share_percent: Math.round((energyCost / total) * 100),
    slabs,
    over_300_warning:
      over300 > 0
        ? `You crossed 300 units — those ${over300} extra units are your most ` +
          `expensive. Dropping under 300 saves about Rs ${roundRs(over300 * 8)}/month.`
        : null,
    savings_actions: [
      {
        action: "AC at 26°C + fan, not 22°C alone",
        estimated_saving_rs_per_month: roundRs(units * 0.12 * 30),
      },
      {
        action: "Washing + ironing in one off-peak block",
        estimated_saving_rs_per_month: roundRs(units * 0.07 * 30),
      },
      {
        action: "Kill standby: TV, charger, microwave clock",
        estimated_saving_rs_per_month: 450,
      },
    ],
  };
}

export async function executeAnalyzeElectricityBill(
  argsJson: string,
): Promise<string> {
  let units: number;
  let city: string | undefined;
  let company: string | undefined;
  try {
    const args = JSON.parse(argsJson || "{}") as {
      units?: unknown;
      city?: unknown;
      company?: unknown;
    };
    if (typeof args.units !== "number" || !Number.isFinite(args.units) || args.units <= 0) {
      return JSON.stringify({ error: "units must be a positive number" });
    }
    units = args.units;
    if (typeof args.city === "string" && args.city.trim()) city = args.city.trim();
    if (typeof args.company === "string" && args.company.trim()) {
      company = args.company.trim();
    }
  } catch {
    return JSON.stringify({ error: "invalid JSON arguments" });
  }
  return JSON.stringify(analyzeElectricityBill(units, city, company));
}
