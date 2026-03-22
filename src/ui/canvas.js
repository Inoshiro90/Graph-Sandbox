/* ═══════════════════════════════════════════════════════════════
   §12  CANVAS EVENT ROUTING
═══════════════════════════════════════════════════════════════ */
function _initCanvas() {
  const wrapper = document.getElementById('canvas-wrapper');

  // ── Pointer move → edge preview + snap indicator ──
  wrapper.addEventListener('pointermove', e => {
    const {x: cx, y: cy} = getCanvasXY(e);

    if (S.connecting) _updateEdgePreview(cx, cy);

    if (S.addMode) {
      const sc = Grid.snapCol(cx), sl = Grid.snapLevel(cy);
      const occ = Grid.isOccupied(sc, sl);
      const ind = document.getElementById('snap-ind');
      ind.style.left   = Grid.toX(sc) + 'px';
      ind.style.top    = Grid.toY(sl) + 'px';
      ind.style.width  = PX.COL + 'px';
      ind.style.height = PX.CLUSTER_H + 'px';
      ind.classList.toggle('bad', occ);
      ind.classList.add('vis');
    }

    // Box-select drag
    if (BoxSel.active) BoxSel.move(cx, cy);
  });

  // ── Pointer down on background → start box-select ──
  wrapper.addEventListener('pointerdown', e => {
    if (S.addMode || S.connecting) return;
    const onBg = _isBackground(e.target);
    if (!onBg) return;
    if (e.button !== 0) return;

    const {x, y} = getCanvasXY(e);
    BoxSel.start(x, y, e.pointerId, wrapper);
  });

  // ── Click on canvas background ──
  wrapper.addEventListener('click', e => {
    const onBg = _isBackground(e.target);

    if (S.addMode && onBg) {
      const {x: cx, y: cy} = getCanvasXY(e);
      const sc = Grid.snapCol(cx), sl = Grid.snapLevel(cy);
      const id = clusterCreate(sc, sl);
      if (id === false) {
        toast('Position occupied');
      } else {
        clusterSetColor(id, CFG.COLORS[S.colorIdx]);
        History.push();
      }
      setAddMode(false);
      return;
    }

    if (onBg && !BoxSel.didSelect) {
      _clearMultiSel();
      clusterSelect(null);
      if (S.connecting) _cancelConnect();
      if (S.selWaypoint != null) {
        S.selWaypoint = null;
        _renderAllEdges();
        _updateDeleteBtn();
      }
      if (S.selEdge != null) {
        S.selEdge = null;
        _showResetBtn(null);
        _renderAllEdges();
        _updateDeleteBtn();
        setHint('Click ＋ Cluster to add · Click handles to connect · Del to delete selection');
      }
    }
  });

  wrapper.addEventListener('pointerleave', () => {
    if (S.addMode) document.getElementById('snap-ind').classList.remove('vis');
    if (S.connecting) document.getElementById('e-preview').setAttribute('d','');
  });

  // ── Wheel zoom ──
  wrapper.addEventListener('wheel', e => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1.1 : 0.9;
    const {x: cx, y: cy} = getCanvasXY(e);
    Zoom.zoomAt(S.zoom * delta, cx, cy, e);
  }, { passive: false });
}

function _isBackground(t) {
  return t.id === 'canvas-wrapper'
      || t.id === 'canvas'
      || t.id === 'canvas-inner'
      || t.id === 'grid-layer'
      || t.classList.contains('gutter-band')
      || t.classList.contains('col-line')
      || t.classList.contains('row-line')
      || t.classList.contains('level-line')
      || t.classList.contains('dbg-snap-zone')
      || t.classList.contains('dbg-label');
}