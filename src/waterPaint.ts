export const hairPaintLife = 60 * 60_000;
export const surfacePaintLife = 5_000;
export const hairPaintGrid = 8;
const cellCount = hairPaintGrid ** 2;

export type HairPaint = Readonly<Record<number, number>>;

export function validHairCell(cell: unknown): cell is number {
 return typeof cell === 'number' && Number.isInteger(cell) && cell >= 0 && cell < cellCount;
}

export function hairCell(x: number, y: number) {
 return Math.min(hairPaintGrid - 1, Math.max(0, Math.floor(y * hairPaintGrid))) * hairPaintGrid
  + Math.min(hairPaintGrid - 1, Math.max(0, Math.floor(x * hairPaintGrid)));
}

export function activeHairPaint(value: unknown, now: number): HairPaint {
 const current: Record<number, number> = {};
 if (!value || typeof value !== 'object' || Array.isArray(value)) return current;
 for (const [key, expires] of Object.entries(value)) {
  const cell = Number(key);
  if (String(cell) === key && validHairCell(cell) && Number.isSafeInteger(expires) && expires > now && expires <= now + hairPaintLife + 60_000) {
   current[cell] = expires;
  }
 }
 return current;
}

export function addHairPaint(previous: HairPaint | undefined, cells: unknown, now: number): HairPaint | undefined {
 if (!Array.isArray(cells) || cells.length === 0 || cells.length > cellCount || !cells.every(validHairCell)) return previous;
 const next = {...activeHairPaint(previous, now)};
 for (const cell of cells) next[cell] = now + hairPaintLife;
 return next;
}
