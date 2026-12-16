/**
 * Math of the calculators. Rates are yearly percentages (12 means 12% a year).
 * Each function returns one row per year, for the chart and the table.
 */

const monthlyRate = (yearlyPercent: number) => yearlyPercent / 12 / 100;

export interface GrowthRow {
  year: number;
  /** Total paid in by the end of the year. */
  invested: number;
  /** Total value by the end of the year, minus `invested`. */
  gains: number;
  value: number;
}

export interface GrowthResult {
  invested: number;
  gains: number;
  value: number;
  rows: GrowthRow[];
}

const toResult = (rows: GrowthRow[]): GrowthResult => {
  const last = rows.at(-1) ?? { invested: 0, gains: 0, value: 0 };
  return { invested: last.invested, gains: last.gains, value: last.value, rows };
};

/**
 * SIP: an amount invested at the start of every month, growing at a monthly
 * rate of yearly / 12 (the usual way Indian fund houses quote it).
 * With `stepUpPercent`, the monthly amount rises by that much every year.
 */
export function sip(
  monthly: number,
  yearlyPercent: number,
  years: number,
  stepUpPercent = 0
): GrowthResult {
  const i = monthlyRate(yearlyPercent);
  const rows: GrowthRow[] = [];
  let value = 0;
  let invested = 0;
  let amount = monthly;
  for (let year = 1; year <= years; year++) {
    for (let m = 0; m < 12; m++) value = (value + amount) * (1 + i);
    invested += amount * 12;
    rows.push({ year, invested, gains: value - invested, value });
    amount *= 1 + stepUpPercent / 100;
  }
  return toResult(rows);
}

/** Monthly SIP needed to reach `target` in `years`. */
export function sipForGoal(target: number, yearlyPercent: number, years: number): number {
  // The SIP's final value grows in proportion to the monthly amount.
  const perRupee = sip(1, yearlyPercent, years).value;
  return perRupee > 0 ? target / perRupee : 0;
}

/** A one-time investment growing at a yearly rate (compounded yearly, like CAGR). */
export const lumpsum = (amount: number, yearlyPercent: number, years: number) =>
  compound(amount, yearlyPercent, years, 1);

/** Fixed deposit: compounded quarterly, as Indian banks do. */
export const fixedDeposit = (amount: number, yearlyPercent: number, years: number) =>
  compound(amount, yearlyPercent, years, 4);

/** Compounding periods a year, by name. */
export const COMPOUNDING = {
  Yearly: 1,
  'Half-yearly': 2,
  Quarterly: 4,
  Monthly: 12,
  Daily: 365
} as const;

export type Compounding = keyof typeof COMPOUNDING;

/** A one-time deposit, compounded `perYear` times a year. */
export function compound(
  principal: number,
  yearlyPercent: number,
  years: number,
  perYear: number
): GrowthResult {
  const rate = yearlyPercent / 100 / perYear;
  const rows: GrowthRow[] = [];
  for (let year = 1; year <= years; year++) {
    const value = principal * (1 + rate) ** (perYear * year);
    rows.push({ year, invested: principal, gains: value - principal, value });
  }
  return toResult(rows);
}

export interface LoanRow {
  year: number;
  /** Paid in this year, not in total. */
  principal: number;
  interest: number;
  /** Still owed at the end of the year. */
  balance: number;
}

export interface LoanResult {
  emi: number;
  totalInterest: number;
  totalPaid: number;
  rows: LoanRow[];
}

/** Loan repaid in equal monthly instalments (EMI), interest on the reducing balance. */
export function emi(loan: number, yearlyPercent: number, years: number): LoanResult {
  const i = monthlyRate(yearlyPercent);
  const months = Math.round(years * 12);
  if (loan <= 0 || months <= 0) return { emi: 0, totalInterest: 0, totalPaid: 0, rows: [] };

  const payment =
    i === 0 ? loan / months : (loan * i * (1 + i) ** months) / ((1 + i) ** months - 1);

  const rows: LoanRow[] = [];
  let balance = loan;
  let totalInterest = 0;
  let row: LoanRow | undefined;
  for (let m = 1; m <= months; m++) {
    if (m % 12 === 1) {
      row = { year: Math.ceil(m / 12), principal: 0, interest: 0, balance };
      rows.push(row);
    }
    if (!row) break;
    const interest = balance * i;
    const principal = payment - interest;
    balance = Math.max(0, balance - principal);
    row.interest += interest;
    row.principal += principal;
    row.balance = balance;
    totalInterest += interest;
  }
  return { emi: payment, totalInterest, totalPaid: loan + totalInterest, rows };
}

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});
const rupeesShort = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1
});

/** ₹12,34,567 */
export const formatMoney = (n: number) => rupees.format(n);
/** ₹12.3L, for chart axes. */
export const formatMoneyShort = (n: number) => rupeesShort.format(n);
