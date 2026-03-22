/* ═══════════════════════════════════════════════════════════════
   §1  CONFIGURATION
═══════════════════════════════════════════════════════════════ */
const CFG = Object.freeze({
	UNIT: 10, // 1 grid unit = 10 px
	COL_UNITS: 6, // 1 column = 6 units wide
	ROW_UNITS: 4, // 1 row    = 4 units tall (= 1 card height)
	LEVEL_ROWS: 6, // rows per level  (5 cards + 1 gap)
	CLUSTER_ROWS: 5, // cards per cluster
	NUM_LEVELS: 7,
	NUM_TOTAL_COLS: 22, // 11 content + 11 gutter
	COLORS: [
		'#FF6B6B',
		'#4ECDC4',
		'#FFD93D',
		'#6BCB77',
		'#4D96FF',
		'#FF9A3C',
		'#C77DFF',
		'#FF6DB6',
		'#00F5D4',
		'#F72585',
	],
});

// Derived sizes (pixels)
const PX = Object.freeze({
	COL: CFG.COL_UNITS * CFG.UNIT, // 60
	ROW: CFG.ROW_UNITS * CFG.UNIT, // 40
	get LEVEL() {
		return CFG.LEVEL_ROWS * this.ROW;
	}, // 240
	get GRID_W() {
		return CFG.NUM_TOTAL_COLS * this.COL;
	}, // 1320
	get GRID_H() {
		return CFG.NUM_LEVELS * this.LEVEL;
	}, // 1680
	get CLUSTER_H() {
		return CFG.CLUSTER_ROWS * this.ROW;
	}, // 200
});
