/* ═══════════════════════════════════════════════════════════════
   §4  HANDLE DEFINITIONS (relative to cluster top-left)
═══════════════════════════════════════════════════════════════ */
function getHandleDefs() {
	const defs = [];
	const W = PX.COL,
		H = PX.ROW;

	// Primary card (card 0): 3 left + 3 right
	for (let i = 0; i < 3; i++) {
		const ry = (H * (i + 1)) / 4;
		defs.push({id: `pl${i}`, rx: 0, ry, side: 'L'});
		defs.push({id: `pr${i}`, rx: W, ry, side: 'R'});
	}
	// Secondary cards (cards 1-4): 1 left + 1 right each
	for (let s = 0; s < 4; s++) {
		const baseY = (s + 1) * H;
		defs.push({id: `sl${s}`, rx: 0, ry: baseY + H / 2, side: 'L'});
		defs.push({id: `sr${s}`, rx: W, ry: baseY + H / 2, side: 'R'});
	}
	return defs;
}

const HANDLE_DEFS = getHandleDefs(); // static, same for every cluster

function handleAbsPos(cluster, hid) {
	const def = HANDLE_DEFS.find((d) => d.id === hid);
	if (!def) return null;
	return {x: cluster.x + def.rx, y: cluster.y + def.ry};
}


/* ═══════════════════════════════════════════════════════════════
   §8  HANDLE CONNECTION SYSTEM
═══════════════════════════════════════════════════════════════ */
function _initHandles() {
	document.getElementById('clusters-layer').addEventListener('click', (e) => {
		if (!e.target.classList.contains('handle')) return;
		e.stopPropagation();

		const cid = parseInt(e.target.dataset.cid);
		const hid = e.target.dataset.hid;

		if (!S.connecting) {
			// Start connection
			S.connecting = {cid, hid};
			e.target.classList.add('h-src');
			setMode('conn');
			setHint('Now click another handle to connect · ESC to cancel');
		} else {
			// End connection
			const {cid: sc, hid: sh} = S.connecting;

			// Same handle → cancel
			if (sc === cid && sh === hid) {
				_cancelConnect();
				return;
			}

			// Duplicate check
			const dup = [...S.edges.values()].some(
				(ed) =>
					(ed.src === sc && ed.shid === sh && ed.tgt === cid && ed.thid === hid) ||
					(ed.src === cid && ed.shid === hid && ed.tgt === sc && ed.thid === sh),
			);
			if (dup) {
				toast('Edge already exists');
				_cancelConnect();
				return;
			}

			// Create edge
			const srcCluster = S.clusters.get(sc);
			const eid = S.idSeq++;
			const edge = {
				id: eid,
				src: sc,
				shid: sh,
				tgt: cid,
				thid: hid,
				color: srcCluster.color,
				el: null,
				grp: null,
				wpGrp: null,
				waypoints: [],
				isManual: false,
			};
			S.edges.set(eid, edge);
			_renderEdge(edge);

			_cancelConnect();
			_updateStatus();
			History.push();
			Minimap.draw();
			toast('Edge created');
		}
	});
}

function _cancelConnect() {
	if (S.connecting) {
		const c = S.clusters.get(S.connecting.cid);
		if (c?.handleEls[S.connecting.hid]) {
			c.handleEls[S.connecting.hid].classList.remove('h-src');
		}
		S.connecting = null;
	}
	document.getElementById('e-preview').setAttribute('d', '');
	setMode('ready');
	setHint('Click ＋ Cluster to add · Click handles to connect · Del to delete selection');
}

/* ═══════════════════════════════════════════════════════════════
   §9-B  EDGE RENDERING + WAYPOINT INTERACTION
═══════════════════════════════════════════════════════════════ */
function _getEdgePoints(edge) {
  const src = S.clusters.get(edge.src);
  const tgt = S.clusters.get(edge.tgt);
  if (!src || !tgt) return null;
  const sp = handleAbsPos(src, edge.shid);
  const tp = handleAbsPos(tgt, edge.thid);
  if (!sp || !tp) return null;
  return (edge.isManual && edge.waypoints?.length > 0)
    ? manualRoute(sp, tp, edge.waypoints)
    : autoRoute(sp, tp, src, tgt, edge.shid);
}

function _renderEdge(edge) {
  const src = S.clusters.get(edge.src);
  const tgt = S.clusters.get(edge.tgt);
  if (!src || !tgt) return;
  const sp = handleAbsPos(src, edge.shid);
  const tp = handleAbsPos(tgt, edge.thid);
  if (!sp || !tp) return;

  const pts = (edge.isManual && edge.waypoints?.length > 0)
    ? manualRoute(sp, tp, edge.waypoints)
    : autoRoute(sp, tp, src, tgt, edge.shid);
  edge._cachedPts = pts;

  const d = pointsToD(pts);
  const edgesG = document.getElementById('edges-g');

  // ── First-time SVG group creation ──
  if (!edge.grp) {
    const grp = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    grp.dataset.eid = edge.id;
    edgesG.appendChild(grp);
    edge.grp = grp;

    // Wide invisible hitbox for easy clicking
    const hitbox = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    hitbox.setAttribute('fill',   'none');
    hitbox.setAttribute('stroke', 'transparent');
    hitbox.setAttribute('stroke-width', '14');
    hitbox.style.cursor        = 'pointer';
    hitbox.style.pointerEvents = 'stroke';
    grp.appendChild(hitbox);
    edge.hitboxEl = hitbox;

    // Visible stroke
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.classList.add('e-path');
    path.dataset.eid = edge.id;
    grp.appendChild(path);
    edge.el = path;

    // Waypoint circles container
    const wpG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    grp.appendChild(wpG);
    edge.wpGrp = wpG;

    // Click handler shared by hitbox + path
    const onEdgeClick = ev => {
      ev.stopPropagation();
      if (S.connecting) return;

      if (S.selEdge === edge.id) {
        // Edge already selected → insert waypoint at click position
        const {x, y} = getCanvasXY(ev);
        _insertWaypoint(edge, x, y);
      } else {
        _edgeSelect(edge.id);
      }
    };
    hitbox.addEventListener('click', onEdgeClick);
    path.addEventListener('click',   onEdgeClick);
  }

  edge.hitboxEl.setAttribute('d', d);
  edge.el.setAttribute('d',      d);
  edge.el.setAttribute('stroke', edge.color);
  edge.el.setAttribute('stroke-dasharray', edge.isManual ? '6 2' : '');
  edge.el.classList.toggle('e-sel', S.selEdge === edge.id);
  edge.el.setAttribute('stroke-width', S.selEdge === edge.id ? '2.5' : '1.5');

  _renderWaypoints(edge);
}

function _renderWaypoints(edge) {
  const wpG = edge.wpGrp;
  if (!wpG) return;
  wpG.innerHTML = '';
  if (S.selEdge !== edge.id || !edge.waypoints?.length) return;

  edge.waypoints.forEach((wp, idx) => {
    const isSelWp = S.selWaypoint?.eid === edge.id && S.selWaypoint?.idx === idx;
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx',           wp.x);
    c.setAttribute('cy',           wp.y);
    c.setAttribute('r',            isSelWp ? 8 : 6);
    c.setAttribute('fill',         isSelWp ? edge.color : 'rgba(8,8,16,0.92)');
    c.setAttribute('stroke',       edge.color);
    c.setAttribute('stroke-width', isSelWp ? '3' : '2');
    c.classList.add('wp-circle');
    if (isSelWp) c.classList.add('wp-sel');
    c.dataset.eid  = edge.id;
    c.dataset.widx = idx;
    _attachWaypointDrag(c, edge.id, idx);
    wpG.appendChild(c);
  });
}

function _attachWaypointDrag(circle, eid, wIdx) {
  let active = false;

  circle.addEventListener('pointerdown', e => {
    e.stopPropagation();
    e.preventDefault();
    active = true;
    S.selWaypoint = { eid, idx: wIdx };
    circle.setPointerCapture(e.pointerId);
    circle.classList.add('wp-dragging');
    document.getElementById('canvas-wrapper').style.touchAction = 'none';
    const edge = S.edges.get(eid);
    if (edge) _renderWaypoints(edge);
    _updateDeleteBtn();
  });

  circle.addEventListener('pointermove', e => {
    if (!active) return;
    const edge = S.edges.get(eid);
    if (!edge?.waypoints) return;
    const cp = getCanvasXY(e);
    edge.waypoints[wIdx] = { x: snapUnit(cp.x), y: snapUnit(cp.y) };
    edge.isManual = true;
    _renderEdge(edge);
    _showResetBtn(edge);
    Minimap.draw();
  });

  const onUp = () => {
    if (!active) return;
    active = false;
    circle.classList.remove('wp-dragging');
    document.getElementById('canvas-wrapper').style.touchAction = '';
    History.push();
    _updateStatus();
  };
  circle.addEventListener('pointerup',     onUp);
  circle.addEventListener('pointercancel', onUp);

  // Click on waypoint selects it (prevents edge deselection)
  circle.addEventListener('click', e => {
    e.stopPropagation();
    S.selWaypoint = { eid, idx: wIdx };
    const edge = S.edges.get(eid);
    if (edge) _renderWaypoints(edge);
    _updateDeleteBtn();
  });
}

function _insertWaypoint(edge, mx, my) {
  if (!edge.waypoints) edge.waypoints = [];
  const pts = edge._cachedPts || _getEdgePoints(edge);
  if (!pts) return;

  const segs = _expandSegments(pts);
  let bestSeg = null, bestDist = Infinity;
  segs.forEach(seg => {
    const d = _ptSegDist({x: mx, y: my}, seg);
    if (d < bestDist) { bestDist = d; bestSeg = seg; }
  });
  if (!bestSeg || bestDist > 24) {
    toast('Click closer to the edge line to insert a waypoint');
    return;
  }

  // pts = [sp, wp[0], ..., wp[n-1], tp]
  // bestSeg.gapIdx = i means between pts[i] and pts[i+1]
  // wp insert index = gapIdx  (since wps are pts[1..n])
  const insertIdx = bestSeg.gapIdx;
  edge.waypoints.splice(insertIdx, 0, { x: snapUnit(mx), y: snapUnit(my) });
  edge.isManual = true;
  S.selWaypoint = { eid: edge.id, idx: insertIdx };
  _renderEdge(edge);
  _updateDeleteBtn();
  _showResetBtn(edge);
  History.push();
  _updateStatus();
  toast('Waypoint added — drag to reposition · Del to remove');
}

function _renderAllEdges() {
  for (const e of S.edges.values()) _renderEdge(e);
}

function _edgeSelect(eid) {
  // Clear cluster selection without going through clusterSelect (avoids side-effects)
  const prevC = S.clusters.get(S.selCluster);
  if (prevC) prevC.el?.classList.remove('sel');
  S.selCluster  = null;
  S.selEdge     = eid;
  S.selWaypoint = null;
  _renderAllEdges();
  _updateDeleteBtn();
  _showResetBtn(S.edges.get(eid));
  setHint('Click edge again to add waypoint · Drag ○ waypoints · Del to delete · ESC to deselect');
}

function _edgeDelete(eid) {
  const e = S.edges.get(eid);
  if (!e) return;
  (e.grp || e.el)?.remove();
  S.edges.delete(eid);
  if (S.selEdge        === eid) S.selEdge     = null;
  if (S.selWaypoint?.eid === eid) S.selWaypoint = null;
  _updateStatus();
  _updateDeleteBtn();
  _showResetBtn(null);
}

function _updateEdgePreview(tx, ty) {
  const prev = document.getElementById('e-preview');
  if (!S.connecting) { prev.setAttribute('d',''); return; }
  const c  = S.clusters.get(S.connecting.cid);
  if (!c) return;
  const sp = handleAbsPos(c, S.connecting.hid);
  if (!sp) return;
  const bx = (sp.x + tx) / 2;
  prev.setAttribute('d', pointsToD([sp, {x:bx,y:sp.y}, {x:bx,y:ty}, {x:tx,y:ty}]));
  prev.setAttribute('stroke', c.color);
}

function _showResetBtn(edge) {
  const btn = document.getElementById('btn-reset-edge');
  if (btn) btn.style.display = (edge?.isManual) ? '' : 'none';
}