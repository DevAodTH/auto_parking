/** Plate helpers shared by /pay and the Kiosk Demo. A plate is any text: its shape is not validated. */

/** The form stored and shown: trimmed, with every run of whitespace turned into one space. */
export function formatPlate(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/** The form used to compare two plates: no whitespace at all, upper case. "กข 1234" equals "กข1234". */
export function normalizePlate(value: string): string {
  return value.replace(/\s+/g, "").toLocaleUpperCase("th-TH");
}
