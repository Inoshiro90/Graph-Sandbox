/* ═══════════════════════════════════════════════════════════════
   §9-A  ROUTING ENGINE  (obstacle-aware + early-bend)
═══════════════════════════════════════════════════════════════ */
const ROUTE_MARGIN = CFG.UNIT * 2;   // 20px safety margin

function getObstacleBoxes(srcId, tgtId) {
  const boxes = [];
  for (const [id, c] of S.clusters) {
    if (id === srcId || id === tgtId) continue;
    boxes.push({
      x: c.x - ROUTE_MARGIN,
      y: c.y - ROUTE_MARGIN,
      r: c.x + PX.COL + ROUTE_MARGIN,
      b: c.y + PX.CLUSTER_H + ROUTE_MARGIN,
    });
  }
  return boxes;
}

function hSegHits(x1, x2, y, boxes) {
  const mn = Math.min(x1,x2), mx = Math.max(x1,x2);
  return boxes.some(b => y > b.y && y < b.b && mn < b.r && mx > b.x);
}

function vSegHits(x, y1, y2, boxes) {
  const mn = Math.min(y1,y2), mx = Math.max(y1,y2);
  return boxes.some(b => x > b.x && x < b.r && mn < b.b && mx > b.y);
}

function zClear(sx, sy, bx, tx, ty, boxes) {
  return !hSegHits(sx, bx, sy, boxes)
      && !vSegHits(bx, sy, ty, boxes)
      && !hSegHits(bx, tx, ty, boxes);
}

function snapUnit(v) { return Math.round(v / CFG.UNIT) * CFG.UNIT; }

// Build SVG path D from array of {x,y} – auto-inserts H→V bends
function pointsToD(pts) {
  if (!pts || pts.length < 2) return '';
  let d = `M ${pts[0].x},${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const q = pts[i-1], p = pts[i];
    const dx = Math.abs(p.x - q.x), dy = Math.abs(p.y - q.y);
    if      (dx < 0.5)  d += ` V ${p.y}`;
    else if (dy < 0.5)  d += ` H ${p.x}`;
    else                d += ` H ${p.x} V ${p.y}`;
  }
  return d;
}

// Auto-route: obstacle-aware Z-shape with early-bend logic
function autoRoute(sp, tp, srcCluster, tgtCluster, shid) {
  const boxes = getObstacleBoxes(srcCluster.id, tgtCluster.id);
  const def   = HANDLE_DEFS.find(d => d.id === shid);
  const side  = def ? def.side : 'R';

  // Early-bend logic:
  //   relPos=0 → primary top   → bend at midpoint  (factor 0.50)
  //   relPos=1 → lowest card   → early bend        (factor 0.15 / 0.85)
  const relPos    = Math.max(0, Math.min(1, (sp.y - srcCluster.y) / PX.CLUSTER_H));
  const bendFactor = side === 'R'
    ? 0.50 - relPos * 0.35   // 0.50 → 0.15
    : 0.50 + relPos * 0.35;  // 0.50 → 0.85

  // Candidate bend-X values in preference order
  const cands = [];
  const addCand = f => cands.push(snapUnit(sp.x + (tp.x - sp.x) * f));
  [bendFactor, 0.5, 0.25, 0.75, 0.15, 0.85, 0.35, 0.65, 0.1, 0.9]
    .forEach(addCand);

  // Also inject gutter-lane centres (safe routing corridors)
  for (let col = 0; col < CFG.NUM_TOTAL_COLS; col++) {
    const gx = Grid.toX(col) + PX.COL / 2;
    if (gx >= Math.min(sp.x, tp.x) - PX.COL * 3 &&
        gx <= Math.max(sp.x, tp.x) + PX.COL * 3) {
      cands.push(snapUnit(gx));
    }
  }

  for (const bx of cands) {
    if (zClear(sp.x, sp.y, bx, tp.x, tp.y, boxes)) {
      return [sp, {x: bx, y: sp.y}, {x: bx, y: tp.y}, tp];
    }
  }

  // U-shape: horizontal lane above/below both clusters
  const topLane = snapUnit(Math.min(srcCluster.y, tgtCluster.y) - ROUTE_MARGIN * 2);
  const botLane = snapUnit(Math.max(
    srcCluster.y + PX.CLUSTER_H,
    tgtCluster.y + PX.CLUSTER_H) + ROUTE_MARGIN * 2);
  for (const lane of [topLane, botLane]) {
    if (!vSegHits(sp.x, sp.y, lane, boxes) &&
        !hSegHits(sp.x, tp.x, lane, boxes) &&
        !vSegHits(tp.x, lane, tp.y, boxes)) {
      return [sp, {x: sp.x, y: lane}, {x: tp.x, y: lane}, tp];
    }
  }

  // Fallback: raw midpoint Z (accepts overlap in degenerate layouts)
  const fbx = snapUnit((sp.x + tp.x) / 2);
  return [sp, {x: fbx, y: sp.y}, {x: fbx, y: tp.y}, tp];
}

function manualRoute(sp, tp, waypoints) {
  return [sp, ...waypoints, tp];
}

// Expand point pairs into flat axis-aligned segments with gap index
function _expandSegments(pts) {
  const segs = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i+1];
    const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
    if (dx < 0.5 || dy < 0.5) {
      segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, gapIdx: i });
    } else {
      // H-first bend creates two segments
      segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: a.y, gapIdx: i });
      segs.push({ x1: b.x, y1: a.y, x2: b.x, y2: b.y, gapIdx: i });
    }
  }
  return segs;
}

function _ptSegDist(p, seg) {
  const dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1;
  const len2 = dx*dx + dy*dy;
  if (len2 < 1) return Math.hypot(p.x - seg.x1, p.y - seg.y1);
  const t = Math.max(0, Math.min(1, ((p.x-seg.x1)*dx + (p.y-seg.y1)*dy) / len2));
  return Math.hypot(p.x - (seg.x1 + t*dx), p.y - (seg.y1 + t*dy));
}
