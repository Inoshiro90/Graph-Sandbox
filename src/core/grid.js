/* ═══════════════════════════════════════════════════════════════
   §3  GRID HELPERS
═══════════════════════════════════════════════════════════════ */
const Grid = {
	isGutter(gridCol) {
		return gridCol % 2 === 1;
	},
	toX(gridCol) {
		return gridCol * PX.COL;
	},
	toY(level) {
		return level * PX.LEVEL;
	},
	contentCols() {
		const a = [];
		for (let i = 0; i < CFG.NUM_TOTAL_COLS; i++) if (!this.isGutter(i)) a.push(i);
		return a;
	},
	snapCol(rawX) {
		let best = 0,
			bestD = Infinity;
		for (const c of this.contentCols()) {
			const d = Math.abs(rawX - this.toX(c));
			if (d < bestD) {
				bestD = d;
				best = c;
			}
		}
		return best;
	},
	snapLevel(rawY) {
		return Math.max(0, Math.min(CFG.NUM_LEVELS - 1, Math.round(rawY / PX.LEVEL)));
	},
	isOccupied(gridCol, level, excludeId = null) {
		for (const [id, c] of S.clusters) {
			if (id === excludeId) continue;
			if (c.gridCol === gridCol && c.level === level) return true;
		}
		return false;
	},
};

/* ═══════════════════════════════════════════════════════════════
   §10  GRID RENDERING
═══════════════════════════════════════════════════════════════ */
function renderGrid() {
  const layer = document.getElementById('grid-layer');
  layer.innerHTML = '';

  // Gutter bands
  for (let col = 0; col < CFG.NUM_TOTAL_COLS; col++) {
    if (!Grid.isGutter(col)) continue;
    const el = document.createElement('div');
    el.className = 'gutter-band';
    el.style.left  = Grid.toX(col) + 'px';
    el.style.width = PX.COL + 'px';
    layer.appendChild(el);
  }

  // Column lines (between content columns only)
  for (let col = 1; col < CFG.NUM_TOTAL_COLS; col++) {
    if (Grid.isGutter(col) || Grid.isGutter(col - 1)) continue;
    const el = document.createElement('div');
    el.className = 'col-line';
    el.style.left = Grid.toX(col) + 'px';
    layer.appendChild(el);
  }

  // Row lines (sub-rows within each level)
  for (let lvl = 0; lvl < CFG.NUM_LEVELS; lvl++) {
    const lvlY = Grid.toY(lvl);
    for (let r = 1; r < CFG.LEVEL_ROWS; r++) {
      const el = document.createElement('div');
      el.className = 'row-line';
      el.style.top = (lvlY + r * PX.ROW) + 'px';
      layer.appendChild(el);
    }
  }

  // Level separator lines (thick)
  for (let lvl = 0; lvl <= CFG.NUM_LEVELS; lvl++) {
    const el = document.createElement('div');
    el.className = 'level-line';
    el.style.top = Grid.toY(lvl) + 'px';
    layer.appendChild(el);
  }

  if (S.debug) _renderDebugLayer(layer);
}

function _renderDebugLayer(layer) {
  // Column labels
  for (let col = 0; col < CFG.NUM_TOTAL_COLS; col++) {
    const lbl = document.createElement('div');
    lbl.className = 'dbg-label';
    lbl.textContent = Grid.isGutter(col) ? `G${col}` : `C${col}`;
    lbl.style.left = Grid.toX(col) + 3 + 'px';
    lbl.style.top  = '3px';
    lbl.style.color = Grid.isGutter(col) ? 'rgba(255,68,102,0.4)' : 'rgba(0,255,170,0.4)';
    layer.appendChild(lbl);
  }

  // Level labels
  for (let lvl = 0; lvl < CFG.NUM_LEVELS; lvl++) {
    const lbl = document.createElement('div');
    lbl.className = 'dbg-label';
    lbl.textContent = `L${lvl}`;
    lbl.style.left = '4px';
    lbl.style.top  = Grid.toY(lvl) + 4 + 'px';
    lbl.style.color = 'rgba(0,255,170,0.6)';
    lbl.style.fontWeight = '700';
    layer.appendChild(lbl);
  }

  // Snap zone overlays
  for (const col of Grid.contentCols()) {
    for (let lvl = 0; lvl < CFG.NUM_LEVELS; lvl++) {
      const zone = document.createElement('div');
      zone.className = 'dbg-snap-zone';
      zone.style.left   = Grid.toX(col) + 'px';
      zone.style.top    = Grid.toY(lvl) + 'px';
      zone.style.width  = PX.COL + 'px';
      zone.style.height = PX.CLUSTER_H + 'px';
      layer.appendChild(zone);
    }
  }
}

