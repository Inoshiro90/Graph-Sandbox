/* ═══════════════════════════════════════════════════════════════
   §16  DEMO SETUP
═══════════════════════════════════════════════════════════════ */
function _addDemo() {
	// Place a few demo clusters across different levels and columns
	const placements = [
		[0, 0, 0], // [contentColIdx*2, level, colorIdx]
		[4, 0, 1],
		[8, 0, 2],
		[0, 1, 3],
		[4, 1, 4],
		[8, 2, 5],
	];

	const ids = [];
	placements.forEach(([gridCol, level, ci]) => {
		S.colorIdx = ci;
		const id = clusterCreate(gridCol, level);
		if (id !== false) ids.push({id, color: CFG.COLORS[ci]});
	});
	S.colorIdx = 0; // reset color

	// Wire some demo edges if we got enough clusters
	if (ids.length >= 4) {
		const mkEdge = (si, sh, ti, th) => {
			const src = S.clusters.get(ids[si]?.id);
			const tgt = S.clusters.get(ids[ti]?.id);
			if (!src || !tgt) return;
			const eid = S.idSeq++;
			const edge = {
				id: eid,
				src: src.id,
				shid: sh,
				tgt: tgt.id,
				thid: th,
				color: src.color,
				el: null,
				grp: null,
				wpGrp: null,
				waypoints: [],
				isManual: false,
			};
			S.edges.set(eid, edge);
			_renderEdge(edge);
		};
		mkEdge(0, 'pr1', 1, 'pl1'); // cluster 0 right → cluster 1 left
		mkEdge(1, 'pr0', 2, 'pl0'); // cluster 1 right → cluster 2 left
		mkEdge(0, 'sr2', 3, 'sl2'); // cluster 0 secondary right → cluster 3 left
		_updateStatus();
	}
}

/* ═══════════════════════════════════════════════════════════════
   §19  UNDO / REDO HISTORY
═══════════════════════════════════════════════════════════════ */
const History = (() => {
	const stack = []; // array of JSON snapshots
	let cursor = -1; // current position
	const MAX = 60;

	function _snapshot() {
		// Deep-clone clusters and edges, stripping all DOM refs
		const clusters = [];
		for (const c of S.clusters.values()) {
			clusters.push({
				id: c.id,
				gridCol: c.gridCol,
				level: c.level,
				color: c.color,
				x: c.x,
				y: c.y,
			});
		}
		const edges = [];
		for (const e of S.edges.values()) {
			edges.push({
				id: e.id,
				src: e.src,
				shid: e.shid,
				tgt: e.tgt,
				thid: e.thid,
				color: e.color,
				waypoints: JSON.parse(JSON.stringify(e.waypoints || [])),
				isManual: !!e.isManual,
			});
		}
		return JSON.stringify({clusters, edges, idSeq: S.idSeq});
	}

	function _restore(snap) {
		S._restoring = true;
		const {clusters, edges, idSeq} = JSON.parse(snap);

		// Clear existing DOM
		for (const c of S.clusters.values()) c.el?.remove();
		for (const e of S.edges.values()) (e.grp || e.el)?.remove();
		S.clusters.clear();
		S.edges.clear();
		// Reset ALL selection state — including multiSel, which is not serialised
		// but must be cleared so stale IDs from before the restore don't linger.
		S.selCluster = null;
		S.selEdge = null;
		S.selWaypoint = null;
		S.multiSel.clear();
		S.idSeq = idSeq;

		// Re-create clusters (DOM-less first, then build elements)
		for (const cd of clusters) {
			const cluster = {...cd, el: null, cardEls: [], handleEls: {}};
			S.clusters.set(cd.id, cluster);
			const el = _buildClusterEl(cluster);
			document.getElementById('clusters-layer').appendChild(el);
		}

		// Re-create edges
		for (const ed of edges) {
			const edge = {...ed, el: null, grp: null, wpGrp: null};
			S.edges.set(ed.id, edge);
			_renderEdge(edge);
		}

		S._restoring = false;
		_updateStatus();
		_updateDeleteBtn();
		_showResetBtn(null);
		Minimap.draw();
		_refreshMultiSelVisuals();
	}

	function push() {
		if (S._restoring) return;
		// Discard forward history when new action taken
		if (cursor < stack.length - 1) stack.splice(cursor + 1);
		stack.push(_snapshot());
		if (stack.length > MAX) stack.shift();
		cursor = stack.length - 1;
		_updateBtns();
	}

	function undo() {
		if (cursor <= 0) return;
		cursor--;
		_restore(stack[cursor]);
		_updateBtns();
		toast('Undo');
	}

	function redo() {
		if (cursor >= stack.length - 1) return;
		cursor++;
		_restore(stack[cursor]);
		_updateBtns();
		toast('Redo');
	}

	function _updateBtns() {
		const u = document.getElementById('btn-undo');
		const r = document.getElementById('btn-redo');
		u?.classList.toggle('can-act', cursor > 0);
		r?.classList.toggle('can-act', cursor < stack.length - 1);
	}

	return {push, undo, redo};
})();



/* ═══════════════════════════════════════════════════════════════
   §22  MULTI-SELECT HELPERS
═══════════════════════════════════════════════════════════════ */
function _toggleMultiSel(cid) {
	if (S.multiSel.has(cid)) S.multiSel.delete(cid);
	else S.multiSel.add(cid);
	clusterSelect(null);
	_refreshMultiSelVisuals();
	_updateDeleteBtn();
	const n = S.multiSel.size;
	document.getElementById('st-multisel').textContent = n > 0 ? `${n} selected` : '';
}

function _clearMultiSel() {
	S.multiSel.clear();
	_refreshMultiSelVisuals();
	document.getElementById('st-multisel').textContent = '';
	_updateDeleteBtn();
}

function _refreshMultiSelVisuals() {
	for (const [id, c] of S.clusters) {
		c.el?.classList.toggle('multi-sel', S.multiSel.has(id));
	}
}

/* ═══════════════════════════════════════════════════════════════
   §23  JSON EXPORT / IMPORT
═══════════════════════════════════════════════════════════════ */
const Exporter = (() => {
	function exportJSON() {
		const clusters = [];
		for (const c of S.clusters.values()) {
			clusters.push({id: c.id, gridCol: c.gridCol, level: c.level, color: c.color});
		}
		const edges = [];
		for (const e of S.edges.values()) {
			edges.push({
				id: e.id,
				src: e.src,
				shid: e.shid,
				tgt: e.tgt,
				thid: e.thid,
				color: e.color,
				waypoints: JSON.parse(JSON.stringify(e.waypoints || [])),
				isManual: !!e.isManual,
			});
		}
		const payload = JSON.stringify({version: 2, idSeq: S.idSeq, clusters, edges}, null, 2);
		const blob = new Blob([payload], {type: 'application/json'});
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `graph-${Date.now()}.json`;
		a.click();
		URL.revokeObjectURL(a.href);
		toast('Graph exported as JSON');
	}

	function importJSON(file) {
		const reader = new FileReader();
		reader.onload = (ev) => {
			try {
				const data = JSON.parse(ev.target.result);
				if (!data.clusters) throw new Error('Missing clusters');

				// Clear canvas
				for (const c of S.clusters.values()) c.el?.remove();
				for (const e of S.edges.values()) (e.grp || e.el)?.remove();
				S.clusters.clear();
				S.edges.clear();
				S.selCluster = null;
				S.selEdge = null;
				S.selWaypoint = null;
				S.multiSel.clear();
				S.idSeq = data.idSeq || 1;

				// Restore clusters
				for (const cd of data.clusters) {
					const x = Grid.toX(cd.gridCol);
					const y = Grid.toY(cd.level);
					const cluster = {
						id: cd.id,
						gridCol: cd.gridCol,
						level: cd.level,
						color: cd.color,
						x,
						y,
						el: null,
						cardEls: [],
						handleEls: {},
					};
					S.clusters.set(cd.id, cluster);
					const el = _buildClusterEl(cluster);
					document.getElementById('clusters-layer').appendChild(el);
				}

				// Restore edges
				for (const ed of data.edges) {
					const edge = {
						...ed,
						el: null,
						grp: null,
						wpGrp: null,
						waypoints: ed.waypoints || [],
						isManual: !!ed.isManual,
					};
					S.edges.set(ed.id, edge);
					_renderEdge(edge);
				}

				_updateStatus();
				_updateDeleteBtn();
				_showResetBtn(null);
				History.push();
				Minimap.draw();
				Zoom.fit();
				toast(`Imported ${data.clusters.length} clusters, ${data.edges.length} edges`);
			} catch (err) {
				toast('Import failed: ' + err.message);
			}
		};
		reader.readAsText(file);
	}

	return {exportJSON, importJSON};
})();

/* ═══════════════════════════════════════════════════════════════
   §17  MAIN INIT
═══════════════════════════════════════════════════════════════ */
(function init() {
	// Size outer canvas shell (will be resized by Zoom.set)
	const canvas = document.getElementById('canvas');
	const inner = document.getElementById('canvas-inner');
	const svg = document.getElementById('edges-svg');

	inner.style.width = PX.GRID_W + 'px';
	inner.style.height = PX.GRID_H + 'px';
	canvas.style.width = PX.GRID_W + 'px';
	canvas.style.height = PX.GRID_H + 'px';

	svg.setAttribute('width', PX.GRID_W);
	svg.setAttribute('height', PX.GRID_H);
	svg.setAttribute('viewBox', `0 0 ${PX.GRID_W} ${PX.GRID_H}`);

	renderGrid();
	_initToolbar();
	_initHandles();
	_initCanvas();
	_initKeyboard();

	// Init BoxSel on wrapper
	BoxSel.initEvents(document.getElementById('canvas-wrapper'));

	// Init minimap click-to-navigate
	Minimap.initClick();

	setHint(
		'＋ to add · handles to connect · click selected edge to add waypoint · Shift-click/drag to multi-select',
	);
	setMode('ready');
	_updateStatus();

	// Demo content
	_addDemo();

	// Apply initial zoom (1×) — sizes canvas correctly
	Zoom.set(1);

	// Push initial snapshot so undo stack starts populated
	History.push();

	setTimeout(
		() => toast('Sandbox ready  ·  Ctrl+Z undo  ·  ⊡ Fit  ·  Scroll wheel to zoom'),
		500,
	);
})();
