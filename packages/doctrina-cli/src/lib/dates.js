// @ts-check
// Date helpers. Single source so the CLI emits consistent YYYY-MM-DD strings.

// `DOCTRINA_TODAY=YYYY-MM-DD` is the date the CLI writes when the machine's
// clock is wrong (field report P33: a sandbox clock two days behind dated
// three ADRs wrong, and nothing said so). Only when no date is passed in.
export function today(now = /** @type {Date | undefined} */ (undefined)) {
  const pinned = process.env.DOCTRINA_TODAY;
  if (now === undefined && pinned && /^\d{4}-\d{2}-\d{2}$/.test(pinned)) return pinned;
  now = now ?? new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function slugify(s) {
  return String(s)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function padNumber(n, width = 4) {
  return String(n).padStart(width, "0");
}
