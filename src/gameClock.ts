// Elapsed browser time is monotonic and does not follow manual clock changes.
let wallAnchor = Date.now();
let gameAnchor = wallAnchor;
let measuredAt = performance.now();

export function syncGameClock(wallTime: number, gameTime: number) {
 if (!Number.isFinite(wallTime) || !Number.isFinite(gameTime)) return;
 wallAnchor = wallTime;
 gameAnchor = gameTime;
 measuredAt = performance.now();
}

export function serverNow() {
 return wallAnchor + Math.max(0, performance.now() - measuredAt);
}

export function gameNow() {
 return gameAnchor + Math.max(0, performance.now() - measuredAt);
}
