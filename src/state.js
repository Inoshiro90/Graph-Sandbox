/* ═══════════════════════════════════════════════════════════════
   §2  GLOBAL STATE
═══════════════════════════════════════════════════════════════ */
const S = {
	clusters: new Map(), // id → ClusterData
	edges: new Map(), // id → EdgeData
	idSeq: 1,

	selCluster: null, // selected cluster id
	selEdge: null, // selected edge id

	connecting: null, // { cid, hid } | null  – first handle clicked
	drag: null,

	debug: false,
	addMode: false,
	colorIdx: 0,
	selWaypoint: null, // { eid, idx } | null

	zoom: 1.0, // current canvas zoom level
	multiSel: new Set(), // set of cluster ids in multi-selection
	_restoring: false, // true during undo/redo restoration (suppress history push)
};
