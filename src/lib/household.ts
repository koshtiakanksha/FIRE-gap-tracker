/**
 * "Just me" or "Us two". The maths is the same either way (couples enter
 * combined numbers); only the wording changes so couples feel at home.
 */

export type Household = "me" | "us";

const KEY = "fire-gap-tracker:household";

export function loadHousehold(): Household {
  try {
    return localStorage.getItem(KEY) === "us" ? "us" : "me";
  } catch {
    return "me";
  }
}

export function saveHousehold(value: Household): void {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Storage can be blocked (private mode). The toggle still works for this visit.
  }
}

/** "You could stop working at" / "You could both stop working at". */
export function stopPhrase(household: Household): string {
  return household === "us" ? "You could both stop working at" : "You could stop working at";
}
