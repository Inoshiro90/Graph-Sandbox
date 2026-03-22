/* ═══════════════════════════════════════════════════════════════
   §3-B  COORDINATE HELPERS (zoom-aware)
═══════════════════════════════════════════════════════════════ */
function getCanvasXY(e) {
	const inner = document.getElementById('canvas-inner');
	const rect = inner.getBoundingClientRect();
	return {
		x: (e.clientX - rect.left) / S.zoom,
		y: (e.clientY - rect.top) / S.zoom,
	};
}

/* ═══════════════════════════════════════════════════════════════
   §18  ZOOM SYSTEM
═══════════════════════════════════════════════════════════════ */
const Zoom = (() => {
  const MIN = 0.25, MAX = 2.0;
  const STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

  function set(v, pivotCanvasX, pivotCanvasY) {
    const clamped = Math.max(MIN, Math.min(MAX, v));
    const wrapper = document.getElementById('canvas-wrapper');
    const inner   = document.getElementById('canvas-inner');

    // If a pivot is given, keep that canvas point under the cursor
    if (pivotCanvasX != null) {
      const scrollX = wrapper.scrollLeft;
      const scrollY = wrapper.scrollTop;
      // pixel of pivot in wrapper before zoom change
      const pxBefore = pivotCanvasX * S.zoom;
      const pyBefore = pivotCanvasY * S.zoom;
      S.zoom = clamped;
      inner.style.transform = `scale(${S.zoom})`;
      // pixel of pivot in wrapper after zoom change
      const pxAfter = pivotCanvasX * S.zoom;
      const pyAfter = pivotCanvasY * S.zoom;
      wrapper.scrollLeft = scrollX + (pxAfter - pxBefore);
      wrapper.scrollTop  = scrollY + (pyAfter - pyBefore);
    } else {
      S.zoom = clamped;
      inner.style.transform = `scale(${S.zoom})`;
    }

    // Expand outer #canvas to hold zoomed inner so scrollbars are correct
    const canvas = document.getElementById('canvas');
    canvas.style.width  = (PX.GRID_W * S.zoom) + 'px';
    canvas.style.height = (PX.GRID_H * S.zoom) + 'px';

    document.getElementById('zoom-label').textContent = Math.round(S.zoom * 100) + '%';
    Minimap.draw();
  }

  function step(dir) {
    const cur = S.zoom;
    let idx = STEPS.findIndex(s => s >= cur - 0.001);
    if (idx < 0) idx = STEPS.length - 1;
    const next = dir > 0
      ? STEPS[Math.min(idx + 1, STEPS.length - 1)]
      : STEPS[Math.max(idx - 1, 0)];
    set(next);
  }

  function zoomAt(v, cx, cy) {
    set(v, cx, cy);
  }

  function fit() {
    if (S.clusters.size === 0) { set(1); return; }
    const wrapper = document.getElementById('canvas-wrapper');
    const ww = wrapper.clientWidth, wh = wrapper.clientHeight;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const c of S.clusters.values()) {
      minX = Math.min(minX, c.x);        minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + PX.COL); maxY = Math.max(maxY, c.y + PX.CLUSTER_H);
    }
    const pad = 60;
    const fw = ww / (maxX - minX + pad * 2);
    const fh = wh / (maxY - minY + pad * 2);
    const fz = Math.max(MIN, Math.min(MAX, Math.min(fw, fh)));
    S.zoom = fz;
    const inner = document.getElementById('canvas-inner');
    inner.style.transform = `scale(${S.zoom})`;
    const canvas = document.getElementById('canvas');
    canvas.style.width  = (PX.GRID_W * S.zoom) + 'px';
    canvas.style.height = (PX.GRID_H * S.zoom) + 'px';
    wrapper.scrollLeft = (minX - pad) * S.zoom;
    wrapper.scrollTop  = (minY - pad) * S.zoom;
    document.getElementById('zoom-label').textContent = Math.round(S.zoom * 100) + '%';
    Minimap.draw();
  }

  return { set, step, zoomAt, fit };
})();