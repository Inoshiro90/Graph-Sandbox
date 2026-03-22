/* ═══════════════════════════════════════════════════════════════
   §20  MINIMAP
═══════════════════════════════════════════════════════════════ */
const Minimap = (() => {
	const W = 180,
		H = 120;
	const SCALE_X = W / PX.GRID_W;
	const SCALE_Y = H / PX.GRID_H;

	function draw() {
		const cv = document.getElementById('minimap-canvas');
		if (!cv) return;
		const ctx = cv.getContext('2d');
		ctx.clearRect(0, 0, W, H);

		// Background
		ctx.fillStyle = 'rgba(11,11,20,0.95)';
		ctx.fillRect(0, 0, W, H);

		// Gutter columns
		ctx.fillStyle = 'rgba(255,255,255,0.025)';
		for (let col = 0; col < CFG.NUM_TOTAL_COLS; col++) {
			if (!Grid.isGutter(col)) continue;
			ctx.fillRect(Grid.toX(col) * SCALE_X, 0, PX.COL * SCALE_X, H);
		}

		// Level lines
		ctx.strokeStyle = 'rgba(255,255,255,0.06)';
		ctx.lineWidth = 0.5;
		for (let lvl = 0; lvl <= CFG.NUM_LEVELS; lvl++) {
			const y = Grid.toY(lvl) * SCALE_Y;
			ctx.beginPath();
			ctx.moveTo(0, y);
			ctx.lineTo(W, y);
			ctx.stroke();
		}

		// Edges
		for (const e of S.edges.values()) {
			const pts = e._cachedPts;
			if (!pts || pts.length < 2) continue;
			ctx.strokeStyle = e.color + 'aa';
			ctx.lineWidth = 1;
			ctx.beginPath();
			ctx.moveTo(pts[0].x * SCALE_X, pts[0].y * SCALE_Y);
			for (let i = 1; i < pts.length; i++) {
				const a = pts[i - 1],
					b = pts[i];
				if (Math.abs(a.x - b.x) < 0.5) ctx.lineTo(b.x * SCALE_X, b.y * SCALE_Y);
				else if (Math.abs(a.y - b.y) < 0.5) ctx.lineTo(b.x * SCALE_X, b.y * SCALE_Y);
				else {
					ctx.lineTo(b.x * SCALE_X, a.y * SCALE_Y);
					ctx.lineTo(b.x * SCALE_X, b.y * SCALE_Y);
				}
			}
			ctx.stroke();
		}

		// Clusters
		for (const c of S.clusters.values()) {
			const isSel = S.selCluster === c.id || S.multiSel.has(c.id);
			const mx = c.x * SCALE_X,
				my = c.y * SCALE_Y;
			const mw = PX.COL * SCALE_X,
				mh = PX.CLUSTER_H * SCALE_Y;
			ctx.fillStyle = c.color + (isSel ? 'cc' : '55');
			ctx.fillRect(mx, my, mw, mh);
			if (isSel) {
				ctx.strokeStyle = '#ffffff99';
				ctx.lineWidth = 1;
				ctx.strokeRect(mx, my, mw, mh);
			}
		}

		// Viewport indicator
		const wrapper = document.getElementById('canvas-wrapper');
		const vx = (wrapper.scrollLeft / S.zoom) * SCALE_X;
		const vy = (wrapper.scrollTop / S.zoom) * SCALE_Y;
		const vw = (wrapper.clientWidth / S.zoom) * SCALE_X;
		const vh = (wrapper.clientHeight / S.zoom) * SCALE_Y;
		ctx.strokeStyle = 'rgba(0,255,170,0.5)';
		ctx.lineWidth = 1;
		ctx.strokeRect(vx, vy, Math.min(vw, W - vx), Math.min(vh, H - vy));
	}

	function initClick() {
		const cv = document.getElementById('minimap-canvas');
		cv.addEventListener('click', (e) => {
			const rect = cv.getBoundingClientRect();
			const px = (e.clientX - rect.left) / SCALE_X;
			const py = (e.clientY - rect.top) / SCALE_Y;
			const wrapper = document.getElementById('canvas-wrapper');
			wrapper.scrollLeft = px * S.zoom - wrapper.clientWidth / 2;
			wrapper.scrollTop = py * S.zoom - wrapper.clientHeight / 2;
			draw();
		});
		// Redraw minimap on wrapper scroll
		document
			.getElementById('canvas-wrapper')
			.addEventListener('scroll', () => draw(), {passive: true});
	}

	return {draw, initClick};
})();