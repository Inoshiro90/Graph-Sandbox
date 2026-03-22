/* ═══════════════════════════════════════════════════════════════
   §14  KEYBOARD SHORTCUTS
═══════════════════════════════════════════════════════════════ */
function _initKeyboard() {
  document.addEventListener('keydown', e => {
    if (['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)) return;

    // Undo / Redo
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); History.undo(); return; }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) {
      e.preventDefault(); History.redo(); return;
    }

    if (e.key === 'Escape') {
      if (S.connecting)     _cancelConnect();
      if (S.addMode)        setAddMode(false);
      _clearMultiSel();
      if (S.selWaypoint) {
        S.selWaypoint = null;
        _renderAllEdges();
        _updateDeleteBtn();
      } else if (S.selEdge != null) {
        S.selEdge = null;
        _showResetBtn(null);
        _renderAllEdges();
        _updateDeleteBtn();
        setHint('Click ＋ Cluster to add · Click handles to connect · Del to delete');
      }
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      _deleteSelection();
    }

    // Zoom: + / -
    if (e.key === '=' || e.key === '+') Zoom.step(+1);
    if (e.key === '-' || e.key === '_') Zoom.step(-1);
    if (e.key === '0')                  Zoom.fit();

    // D = toggle debug
    if (!e.ctrlKey && !e.metaKey && (e.key === 'd' || e.key === 'D'))
      document.getElementById('btn-debug').click();

    // A = add mode
    if (!e.ctrlKey && !e.metaKey && (e.key === 'a' || e.key === 'A'))
      setAddMode(!S.addMode);

    // Ctrl+A = select all clusters
    if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
      e.preventDefault();
      _clearMultiSel();
      for (const id of S.clusters.keys()) S.multiSel.add(id);
      _refreshMultiSelVisuals();
      toast(`Selected all ${S.multiSel.size} clusters`);
    }
  });
}
