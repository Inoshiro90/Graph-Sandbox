/* ═══════════════════════════════════════════════════════════════
   §11  ADD MODE
═══════════════════════════════════════════════════════════════ */
let _addModePreviewCoords = null;

function setAddMode(on) {
	S.addMode = on;
	const btn = document.getElementById('btn-add');
	const wrapper = document.getElementById('canvas-wrapper');
	btn.classList.toggle('mode-active', on);
	wrapper.classList.toggle('mode-add', on);

	if (on) {
		setMode('add');
		setHint('Click the grid to place cluster · ESC to cancel');
		if (S.connecting) _cancelConnect();
	} else {
		setMode('ready');
		setHint('Click ＋ Cluster to add · Click handles to connect · Del to delete selection');
		document.getElementById('snap-ind').classList.remove('vis');
	}
}

/* ═══════════════════════════════════════════════════════════════
   §13  TOOLBAR SETUP
═══════════════════════════════════════════════════════════════ */
function _initToolbar() {
	// ＋ Cluster
	document.getElementById('btn-add').addEventListener('click', () => setAddMode(!S.addMode));

	// Undo / Redo
	document.getElementById('btn-undo').addEventListener('click', () => History.undo());
	document.getElementById('btn-redo').addEventListener('click', () => History.redo());

	// Zoom
	document.getElementById('btn-zoom-in').addEventListener('click', () => Zoom.step(+1));
	document.getElementById('btn-zoom-out').addEventListener('click', () => Zoom.step(-1));
	document.getElementById('btn-zoom-fit').addEventListener('click', () => Zoom.fit());

	// Debug
	document.getElementById('btn-debug').addEventListener('click', () => {
		S.debug = !S.debug;
		document.getElementById('btn-debug').classList.toggle('active', S.debug);
		renderGrid();
		for (const c of S.clusters.values()) _applyClusterStyle(c);
	});

	// Clear edges
	document.getElementById('btn-clr-edges').addEventListener('click', () => {
		for (const e of S.edges.values()) (e.grp || e.el)?.remove();
		S.edges.clear();
		S.selEdge = null;
		S.selWaypoint = null;
		_updateStatus();
		_updateDeleteBtn();
		_showResetBtn(null);
		History.push();
		Minimap.draw();
		toast('All edges cleared');
	});

	// Reset selected manual edge
	document.getElementById('btn-reset-edge').addEventListener('click', () => {
		const e = S.edges.get(S.selEdge);
		if (!e) return;
		e.waypoints = [];
		e.isManual = false;
		S.selWaypoint = null;
		_renderEdge(e);
		_updateDeleteBtn();
		_showResetBtn(e);
		History.push();
		_updateStatus();
		toast('Edge reset to auto-routing');
	});

	// Delete selection
	document.getElementById('btn-del').addEventListener('click', () => _deleteSelection());

	// Export JSON
	document.getElementById('btn-export').addEventListener('click', () => Exporter.exportJSON());

	// Import JSON
	document
		.getElementById('btn-import')
		.addEventListener('click', () => document.getElementById('file-input').click());
	document.getElementById('file-input').addEventListener('change', (e) => {
		const file = e.target.files[0];
		if (file) Exporter.importJSON(file);
		e.target.value = '';
	});

	// Color palette
	const pal = document.getElementById('palette');
	CFG.COLORS.forEach((col, i) => {
		const sw = document.createElement('div');
		sw.className = 'swatch' + (i === 0 ? ' sel' : '');
		sw.style.background = col;
		sw.title = col;
		sw.addEventListener('click', () => {
			S.colorIdx = i;
			pal.querySelectorAll('.swatch').forEach((s, si) => s.classList.toggle('sel', si === i));
			if (S.selCluster != null) {
				clusterSetColor(S.selCluster, col);
				History.push();
			}
			// Apply to all multi-selected clusters
			for (const id of S.multiSel) {
				clusterSetColor(id, col);
			}
			if (S.multiSel.size > 0) History.push();
		});
		pal.appendChild(sw);
	});
}

function _deleteSelection() {
	if (S.selWaypoint != null) {
		const {eid, idx} = S.selWaypoint;
		const edge = S.edges.get(eid);
		if (edge) {
			edge.waypoints.splice(idx, 1);
			if (edge.waypoints.length === 0) edge.isManual = false;
			S.selWaypoint = null;
			_renderEdge(edge);
			_updateDeleteBtn();
			_showResetBtn(edge);
			History.push();
			_updateStatus();
			toast('Waypoint removed');
		}
		return;
	}
	if (S.selEdge != null) {
		_edgeDelete(S.selEdge);
		History.push();
		toast('Edge deleted');
		return;
	}
	// Delete all multi-selected clusters
	if (S.multiSel.size > 0) {
		const ids = [...S.multiSel];
		_clearMultiSel();
		ids.forEach((id) => clusterDelete(id));
		History.push();
		toast(`Deleted ${ids.length} clusters`);
		return;
	}
	if (S.selCluster != null) {
		const id = S.selCluster;
		clusterDelete(id);
		History.push();
		toast('Cluster deleted');
	}
}

function _updateDeleteBtn() {
	const has = S.selCluster != null || S.selEdge != null || S.selWaypoint != null;
	const btn = document.getElementById('btn-del');
	btn.classList.toggle('visible', has);
	if (S.selWaypoint != null) btn.textContent = 'Del WP';
	else btn.textContent = 'Delete';
}
