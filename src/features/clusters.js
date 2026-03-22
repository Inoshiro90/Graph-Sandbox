/* ═══════════════════════════════════════════════════════════════
   §5  CLUSTER OPERATIONS
═══════════════════════════════════════════════════════════════ */
function clusterCreate(gridCol, level) {
	if (Grid.isGutter(gridCol)) return false;
	if (Grid.isOccupied(gridCol, level)) return false;

	const id = S.idSeq++;
	const color = CFG.COLORS[S.colorIdx];
	const x = Grid.toX(gridCol);
	const y = Grid.toY(level);

	const cluster = {id, gridCol, level, color, x, y, el: null, cardEls: [], handleEls: {}};
	S.clusters.set(id, cluster);

	const el = _buildClusterEl(cluster);
	document.getElementById('clusters-layer').appendChild(el);

	_updateStatus();
	return id;
}

function clusterDelete(id) {
	const c = S.clusters.get(id);
	if (!c) return;

	// Remove edges connected to this cluster
	for (const [eid, e] of S.edges) {
		if (e.src === id || e.tgt === id) {
			(e.grp || e.el)?.remove();
			if (S.selWaypoint?.eid === eid) S.selWaypoint = null;
			S.edges.delete(eid);
		}
	}

	c.el?.remove();
	S.clusters.delete(id);
	if (S.selCluster === id) S.selCluster = null;
	_updateStatus();
	_renderAllEdges();
}

function clusterSetColor(id, color) {
	const c = S.clusters.get(id);
	if (!c) return;
	c.color = color;
	_applyClusterStyle(c);
	// Recolor source edges
	for (const e of S.edges.values()) {
		if (e.src === id) {
			e.color = color;
			_renderEdge(e);
		}
	}
}

function clusterSelect(id) {
	const prev = S.clusters.get(S.selCluster);
	if (prev) prev.el?.classList.remove('sel');
	S.selCluster = id;
	if (id != null) {
		// A cluster is now active — clear edge / waypoint selection
		S.selEdge = null;
		S.selWaypoint = null;
	}
	if (id != null) S.clusters.get(id)?.el?.classList.add('sel');
	_renderAllEdges();
	_updateDeleteBtn();
}

function clusterMove(id, gridCol, level) {
	const c = S.clusters.get(id);
	if (!c) return;
	c.gridCol = gridCol;
	c.level = level;
	c.x = Grid.toX(gridCol);
	c.y = Grid.toY(level);
	c.el.style.left = c.x + 'px';
	c.el.style.top = c.y + 'px';
	_renderAllEdges();
}

/* ═══════════════════════════════════════════════════════════════
   §6  CLUSTER DOM BUILD
═══════════════════════════════════════════════════════════════ */
function _buildClusterEl(cluster) {
	const el = document.createElement('div');
	el.className = 'cluster';
	el.dataset.cid = cluster.id;
	el.style.left = cluster.x + 'px';
	el.style.top = cluster.y + 'px';
	el.style.width = PX.COL + 'px';
	el.style.height = PX.CLUSTER_H + 'px';
	cluster.el = el;

	// Cards
	cluster.cardEls = [];
	for (let i = 0; i < CFG.CLUSTER_ROWS; i++) {
		const card = document.createElement('div');
		card.className = `c-card ${i === 0 ? 'primary' : 'secondary'}`;
		card.style.left = '0';
		card.style.top = i * PX.ROW + 'px';
		card.style.width = PX.COL + 'px';
		card.style.height = PX.ROW + 'px';
		el.appendChild(card);
		cluster.cardEls.push(card);
	}

	// Debug badge
	const badge = document.createElement('div');
	badge.className = 'c-badge';
	badge.textContent = `#${cluster.id}`;
	el.appendChild(badge);
	cluster.badgeEl = badge;

	// Debug bounding box
	const bbox = document.createElement('div');
	bbox.className = 'c-bbox';
	bbox.style.left = '-2px';
	bbox.style.top = '-2px';
	bbox.style.width = PX.COL + 4 + 'px';
	bbox.style.height = PX.CLUSTER_H + 4 + 'px';
	el.appendChild(bbox);
	cluster.bboxEl = bbox;

	// Handles
	cluster.handleEls = {};
	for (const def of HANDLE_DEFS) {
		const h = document.createElement('div');
		h.className = 'handle';
		h.dataset.cid = cluster.id;
		h.dataset.hid = def.id;
		h.style.left = def.rx + 'px';
		h.style.top = def.ry + 'px';
		el.appendChild(h);
		cluster.handleEls[def.id] = h;
	}

	_applyClusterStyle(cluster);
	_attachDrag(el, cluster.id);

	return el;
}

function _applyClusterStyle(cluster) {
	const {color, cardEls, bboxEl, badgeEl} = cluster;
	cardEls.forEach((card, i) => {
		card.style.background = _rgba(color, i === 0 ? 0.28 : 0.16);
		card.style.borderColor = _rgba(color, 0.38);
	});
	if (bboxEl) bboxEl.style.display = S.debug ? 'block' : 'none';
	if (badgeEl) badgeEl.style.display = S.debug ? 'block' : 'none';
}

function _rgba(hex, a) {
	const r = parseInt(hex.slice(1, 3), 16);
	const g = parseInt(hex.slice(3, 5), 16);
	const b = parseInt(hex.slice(5, 7), 16);
	return `rgba(${r},${g},${b},${a})`;
}

/* ═══════════════════════════════════════════════════════════════
   §7  DRAG SYSTEM
═══════════════════════════════════════════════════════════════ */
function _attachDrag(el, cid) {
	let active = false,
		ox = 0,
		oy = 0,
		sx = 0,
		sy = 0;
	let groupOffsets = null; // { id → {ox,oy,sx,sy} } for multi-select

	el.addEventListener('pointerdown', (e) => {
		if (e.target.classList.contains('handle')) return;
		if (e.target.classList.contains('wp-circle')) return;
		e.stopPropagation();
		e.preventDefault();

		// Multi-select: shift+click toggles cluster into selection set
		if (e.shiftKey) {
			_toggleMultiSel(cid);
			return;
		}

		const c = S.clusters.get(cid);
		if (!c) return;

		// If cid not in multiSel, clear multi-sel and select only this cluster
		if (!S.multiSel.has(cid)) {
			_clearMultiSel();
			clusterSelect(cid);
		} else {
			// Keep multiSel, just start drag
			clusterSelect(null); // visual only — don't wipe multiSel
		}

		active = true;
		const cp = getCanvasXY(e);
		ox = cp.x - c.x;
		oy = cp.y - c.y;
		sx = c.x;
		sy = c.y;

		// Capture offsets for all selected clusters
		groupOffsets = {};
		const selSet = S.multiSel.size > 0 ? S.multiSel : new Set([cid]);
		for (const id of selSet) {
			const cc = S.clusters.get(id);
			if (cc) groupOffsets[id] = {ox: cp.x - cc.x, oy: cp.y - cc.y, sx: cc.x, sy: cc.y};
		}

		el.setPointerCapture(e.pointerId);
		el.classList.add('dragging');
		document.getElementById('canvas-wrapper').style.touchAction = 'none';
	});

	el.addEventListener('pointermove', (e) => {
		if (!active) return;
		const c = S.clusters.get(cid);
		if (!c) return;

		const cp = getCanvasXY(e);
		const rawX = cp.x - ox;
		const rawY = cp.y - oy;

		if (groupOffsets && Object.keys(groupOffsets).length > 1) {
			// Move all selected clusters freely
			for (const [id, off] of Object.entries(groupOffsets)) {
				const cc = S.clusters.get(+id);
				if (!cc) continue;
				cc.el.style.left = cp.x - off.ox + 'px';
				cc.el.style.top = cp.y - off.oy + 'px';
			}
		} else {
			el.style.left = rawX + 'px';
			el.style.top = rawY + 'px';
		}

		const snapCol = Grid.snapCol(rawX);
		const snapLvl = Grid.snapLevel(rawY);
		const occupied = Grid.isOccupied(snapCol, snapLvl, cid);
		const ind = document.getElementById('snap-ind');
		ind.style.left = Grid.toX(snapCol) + 'px';
		ind.style.top = Grid.toY(snapLvl) + 'px';
		ind.style.width = PX.COL + 'px';
		ind.style.height = PX.CLUSTER_H + 'px';
		ind.classList.toggle('bad', occupied);
		ind.classList.add('vis');

		_renderAllEdges();
		Minimap.draw();
	});

	const onUp = (e) => {
		if (!active) return;
		active = false;
		el.classList.remove('dragging');
		document.getElementById('canvas-wrapper').style.touchAction = '';

		const c = S.clusters.get(cid);
		if (!c) return;

		const isGroup = groupOffsets && Object.keys(groupOffsets).length > 1;

		if (isGroup) {
			// Snap each cluster in the group
			let anyFail = false;
			const moves = [];
			for (const [id, off] of Object.entries(groupOffsets)) {
				const cc = S.clusters.get(+id);
				if (!cc) continue;
				const rx = parseFloat(cc.el.style.left);
				const ry = parseFloat(cc.el.style.top);
				const sc2 = Grid.snapCol(rx);
				const sl2 = Grid.snapLevel(ry);
				if (Grid.isOccupied(sc2, sl2, +id)) {
					anyFail = true;
					break;
				}
				moves.push({id: +id, sc: sc2, sl: sl2, sx: off.sx, sy: off.sy});
			}
			if (anyFail) {
				for (const [id, off] of Object.entries(groupOffsets)) {
					const cc = S.clusters.get(+id);
					if (cc) {
						cc.el.style.left = off.sx + 'px';
						cc.el.style.top = off.sy + 'px';
					}
				}
				toast('One or more positions occupied – group reverted');
			} else {
				for (const mv of moves) clusterMove(mv.id, mv.sc, mv.sl);
				History.push();
			}
		} else {
			const rawX = parseFloat(el.style.left);
			const rawY = parseFloat(el.style.top);
			const snapCol = Grid.snapCol(rawX);
			const snapLvl = Grid.snapLevel(rawY);
			if (Grid.isOccupied(snapCol, snapLvl, cid)) {
				el.style.left = sx + 'px';
				el.style.top = sy + 'px';
				toast('Position occupied – reverted');
			} else {
				clusterMove(cid, snapCol, snapLvl);
				History.push();
			}
		}

		groupOffsets = null;
		document.getElementById('snap-ind').classList.remove('vis');
		_renderAllEdges();
		Minimap.draw();
	};

	el.addEventListener('pointerup', onUp);
	el.addEventListener('pointercancel', onUp);
}