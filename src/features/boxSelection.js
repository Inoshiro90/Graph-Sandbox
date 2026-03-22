/* ═══════════════════════════════════════════════════════════════
   §21  BOX SELECTION
═══════════════════════════════════════════════════════════════ */
const BoxSel = (() => {
  let startX = 0, startY = 0, pid = null;
  let _active = false;
  let _didSelect = false;

  function start(x, y, pointerId, wrapper) {
    startX = x; startY = y;
    pid = pointerId;
    _active = false;
    _didSelect = false;
    wrapper.setPointerCapture(pointerId);
  }

  function move(cx, cy) {
    const dx = cx - startX, dy = cy - startY;
    if (!_active && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
      _active = true;
      _clearMultiSel();
      clusterSelect(null);
    }
    if (!_active) return;

    const el = document.getElementById('box-sel');
    el.style.display = 'block';
    el.style.left   = (Math.min(startX, cx)) + 'px';
    el.style.top    = (Math.min(startY, cy)) + 'px';
    el.style.width  = Math.abs(dx) + 'px';
    el.style.height = Math.abs(dy) + 'px';

    // Live-highlight enclosed clusters
    const x1 = Math.min(startX, cx), x2 = Math.max(startX, cx);
    const y1 = Math.min(startY, cy), y2 = Math.max(startY, cy);
    S.multiSel.clear();
    for (const c of S.clusters.values()) {
      const cx2 = c.x + PX.COL, cy2 = c.y + PX.CLUSTER_H;
      if (c.x < x2 && cx2 > x1 && c.y < y2 && cy2 > y1) S.multiSel.add(c.id);
    }
    _refreshMultiSelVisuals();
  }

  function end() {
    if (_active) {
      document.getElementById('box-sel').style.display = 'none';
      _didSelect = S.multiSel.size > 0;
      if (_didSelect) {
        _updateDeleteBtn();
        const n = S.multiSel.size;
        document.getElementById('st-multisel').textContent = `${n} selected`;
        toast(`${n} cluster${n !== 1 ? 's' : ''} selected — drag to move group`);
      }
    }
    _active = false;
    pid = null;
  }

  function initEvents(wrapper) {
    wrapper.addEventListener('pointerup',     () => end(), { passive: true });
    wrapper.addEventListener('pointercancel', () => end(), { passive: true });
  }

  // ── FIX: expose _active / _didSelect as getters on the returned object.
  // Previously these were Object.defineProperty(BoxSel, ...) calls inside the
  // IIFE body, which read `BoxSel` while it was still in the Temporal Dead Zone
  // (const binding not yet assigned → ReferenceError on page load).
  return {
    start, move, end, initEvents,
    get active()    { return _active;    },
    get didSelect() { return _didSelect; },
  };
})();