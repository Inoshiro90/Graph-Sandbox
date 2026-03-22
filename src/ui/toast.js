/* ═══════════════════════════════════════════════════════════════
   §15  UI HELPERS
═══════════════════════════════════════════════════════════════ */
function setHint(msg) {
	document.getElementById('hint').textContent = msg;
}

function setMode(mode) {
	const dot = document.getElementById('mode-dot');
	const txt = document.getElementById('mode-txt');
	const map = {
		ready: {cls: 'green', label: 'ready'},
		add: {cls: 'yellow', label: 'placing…'},
		conn: {cls: 'yellow', label: 'connecting…'},
	};
	const m = map[mode] || map.ready;
	dot.className = `s-dot ${m.cls}`;
	txt.textContent = m.label;
}

function _updateStatus() {
	const nc = S.clusters.size;
	const ne = S.edges.size;
	const nm = [...S.edges.values()].filter((e) => e.isManual).length;
	document.getElementById('st-clusters').textContent = `${nc} cluster${nc !== 1 ? 's' : ''}`;
	document.getElementById('st-edges').textContent =
		`${ne} edge${ne !== 1 ? 's' : ''}${nm ? ` (${nm} manual)` : ''}`;
}

let _toastTimer = null;
function toast(msg) {
	const el = document.getElementById('toast');
	el.textContent = msg;
	el.classList.add('vis');
	clearTimeout(_toastTimer);
	_toastTimer = setTimeout(() => el.classList.remove('vis'), 2000);
}
