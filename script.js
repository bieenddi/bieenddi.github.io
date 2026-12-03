/*******************************************************************
 * FLIP BOOK
 * One source of truth: `page` (1..TOTAL_PAGES), shared by the spread
 * view (landscape) and the single page view (portrait / phones).
 * To change the book, update TOTAL_PAGES and the images in
 * assets/images/pages (full size) and assets/images/pages/sm (1000px).
 *******************************************************************/

const TOTAL_PAGES = 74;
const CONTENT_SHEETS = Math.ceil(TOTAL_PAGES / 2);
const SHEETS = CONTENT_SHEETS + 1; // + back cover, turned last to close the book
const BACK = TOTAL_PAGES + 1; // position "back cover" (book closed at the end)
const FLIP_MS = 600; // keep in sync with --flip-duration in style.css
const PAGES_DIR = "./assets/images/pages";
const SIZES = "(max-aspect-ratio: 1/1) 100vw, 45vw";

const fullSrc = (n) => `${PAGES_DIR}/page${n}.webp`;
const smallSrc = (n) => `${PAGES_DIR}/sm/page${n}.webp`;
const srcset = (n) => `${smallSrc(n)} 1000w, ${fullSrc(n)} 1929w`;

const $ = (sel) => document.querySelector(sel);
const book = $("#book");
const sheetsEl = $("#sheets");
const jumpInput = $("#jump_input");
const pageLabel = $("#page_label");
const zoom = $("#zoom");
const zoomPages = $("#zoom_pages");
const modeBtn = $("#mode_btn");

const portrait = window.matchMedia("(max-aspect-ratio: 1/1)");
const isSingle = () => portrait.matches;

let page = 1;

/* ---------- Helpers ---------- */

const clamp = (n) => Math.min(BACK, Math.max(1, n));
// Number of sheets turned to the left when `p` is visible.
const sheetOf = (p) => (p >= BACK ? SHEETS : Math.min(CONTENT_SHEETS, Math.floor(p / 2)));
// First visible position when `s` sheets are turned.
const firstOfSpread = (s) => (s <= 0 ? 1 : s >= SHEETS ? BACK : Math.min(TOTAL_PAGES, 2 * s));

// Content pages currently on screen, in reading order (none on the back cover).
function visiblePages() {
	if (page === BACK) return [];
	if (isSingle()) return [page];
	const s = sheetOf(page);
	return [2 * s, 2 * s + 1].filter((n) => n >= 1 && n <= TOTAL_PAGES);
}

/* ---------- Build the sheets ---------- */

const sheetImgs = []; // sheetImgs[pageNumber] = <img>
const sheets = [];

function face(side, n) {
	const div = document.createElement("div");
	div.className = `face ${side}`;
	if (n > TOTAL_PAGES) return div;

	const img = document.createElement("img");
	img.className = "content";
	img.alt = `Trang ${n}`;
	img.sizes = SIZES;
	img.decoding = "async";
	img.draggable = false;
	sheetImgs[n] = img;

	const shade = document.createElement("img");
	shade.className = "shade";
	shade.src = `./assets/images/${side}_page_edge_shading.webp`;
	shade.alt = "";
	shade.setAttribute("aria-hidden", "true");
	shade.draggable = false;

	div.append(img, shade);
	return div;
}

for (let i = 1; i <= CONTENT_SHEETS; i++) {
	const sheet = document.createElement("div");
	sheet.className = "sheet";
	sheet.append(face("front", 2 * i - 1), face("back", 2 * i));
	sheets.push(sheet);
}

// Back cover: inside on the right after the last page, outside once the book is closed.
const backCoverArt = $("#back_cover_art");
{
	const sheet = document.createElement("div");
	sheet.className = "sheet cover_sheet";
	const inside = document.createElement("div");
	inside.className = "face front cover_inside";
	const outside = document.createElement("div");
	outside.className = "face back cover_outside";
	outside.append(backCoverArt.content.cloneNode(true));
	sheet.append(inside, outside);
	sheets.push(sheet);
}
sheetsEl.append(...sheets);

/* ---------- Image loading: only what is near the current page ---------- */

const preloaded = new Set();

function loadImages() {
	if (isSingle()) {
		for (const n of [page + 1, page + 2, page - 1]) {
			if (n < 1 || n > TOTAL_PAGES || preloaded.has(n)) continue;
			const im = new Image();
			im.sizes = "100vw";
			im.srcset = srcset(n);
			preloaded.add(n);
		}
	} else {
		// Current spread, the one behind it and the next two.
		const s = sheetOf(page);
		for (let n = 2 * s - 2; n <= 2 * s + 5; n++) {
			const img = sheetImgs[n];
			if (img && !img.srcset) {
				img.srcset = srcset(n);
				img.src = smallSrc(n);
			}
		}
	}
}

/* ---------- Rendering ---------- */

function renderSpread(animate) {
	const s = sheetOf(page);
	const forward = animate === "forward";

	sheets.forEach((sheet, idx) => {
		const i = idx + 1;
		const flipped = i <= s;
		const changed = sheet.classList.contains("flipped") !== flipped;
		const finalZ = flipped ? i : SHEETS - i + 1;
		sheet.classList.toggle("flipped", flipped);

		if (changed && animate) {
			// Keep the turning sheet above everything until it lands.
			sheet.style.zIndex = 2 * SHEETS + (forward ? i : SHEETS - i);
			clearTimeout(sheet._landing);
			sheet._landing = setTimeout(() => {
				sheet.style.zIndex = finalZ;
				sheet._landing = null;
			}, FLIP_MS);
		} else if (!sheet._landing || changed) {
			clearTimeout(sheet._landing);
			sheet._landing = null;
			sheet.style.zIndex = finalZ;
		}
	});

	book.dataset.state = s === 0 ? "closed" : s === SHEETS ? "end" : "open";
}

/* Single page view: the page turns around its left edge like a notebook leaf. */

const singleStage = $("#single_stage");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let singleCurrent = null; // element showing `singleShown`
let singleShown = null;

function singlePageEl(p) {
	const el = document.createElement("div");
	el.className = "single_page";
	if (p === BACK) {
		el.classList.add("cover_outside");
		el.append(backCoverArt.content.cloneNode(true));
	} else {
		const img = document.createElement("img");
		img.sizes = "100vw";
		img.srcset = srcset(p);
		img.src = smallSrc(p);
		img.alt = `Trang ${p}`;
		img.draggable = false;
		el.append(img);
	}
	return el;
}

function renderSingle(direction) {
	if (!isSingle() || singleShown === page) return;
	// Finish any turn still running: keep only the current page.
	for (const child of [...singleStage.children]) {
		if (child !== singleCurrent) child.remove();
		else {
			child.getAnimations().forEach((a) => a.cancel());
			child.classList.remove("leaf");
		}
	}

	const incoming = singlePageEl(page);
	const outgoing = singleCurrent;
	singleCurrent = incoming;
	singleShown = page;

	if (!outgoing || !direction || reducedMotion.matches) {
		singleStage.replaceChildren(incoming);
		return;
	}

	const timing = { duration: FLIP_MS, easing: "cubic-bezier(0.45, 0.05, 0.35, 1)" };
	const open = { transform: "rotateY(0deg)", filter: "brightness(1)" };
	const turned = { transform: "rotateY(-180deg)", filter: "brightness(0.6)" };

	if (direction === "forward") {
		// New page waits underneath; the current page turns away to the left.
		singleStage.prepend(incoming);
		outgoing.classList.add("leaf");
		outgoing.animate([open, turned], timing).finished.then(() => outgoing.remove(), () => {});
	} else {
		// The previous page turns back in on top of the current one.
		singleStage.append(incoming);
		incoming.classList.add("leaf");
		incoming.animate([turned, open], timing).finished.then(
			() => {
				incoming.classList.remove("leaf");
				outgoing.remove();
			},
			() => {},
		);
	}
}

function renderToolbar() {
	const shown = visiblePages();
	const onBack = page === BACK;
	jumpInput.max = TOTAL_PAGES;
	jumpInput.hidden = onBack;
	$("#jump label").hidden = onBack;
	if (document.activeElement !== jumpInput && !onBack) jumpInput.value = shown[0];
	pageLabel.textContent = onBack ? "Bìa sau" : (shown[1] ? `–${shown[1]}` : "") + ` / ${TOTAL_PAGES}`;

	const atStart = page === 1;
	$("[data-action=first]").disabled = atStart;
	$("[data-action=prev]").disabled = atStart;
	$("[data-action=next]").disabled = onBack;
	$("[data-action=last]").disabled = onBack || shown.includes(TOTAL_PAGES);
	$("[data-action=zoom]").disabled = onBack;
}

function render(animate = false, singleDirection = false) {
	renderSpread(animate);
	renderSingle(singleDirection);
	loadImages();
	renderToolbar();
	if (!zoom.hidden) fillZoom();
}

/* ---------- Navigation ---------- */

function goTo(p, { animate = true } = {}) {
	p = clamp(p);
	const oldPage = page;
	const oldSheet = sheetOf(page);
	page = p;

	const dir = (step) => (animate && Math.abs(step) === 1 ? (step > 0 ? "forward" : "backward") : false);
	render(dir(sheetOf(page) - oldSheet), dir(page - oldPage));
	const hash = page === 1 ? location.pathname : page === BACK ? "#bia-sau" : `#trang=${page}`;
	history.replaceState(null, "", hash);
}

function next() {
	if (isSingle()) goTo(page + 1);
	else if (sheetOf(page) < SHEETS) goTo(firstOfSpread(sheetOf(page) + 1));
}

function prev() {
	if (isSingle()) goTo(page - 1);
	else if (sheetOf(page) > 0) goTo(firstOfSpread(sheetOf(page) - 1));
}

const actions = {
	first: () => goTo(1),
	prev,
	next,
	last: () => goTo(TOTAL_PAGES),
	zoom: openZoom,
	fullscreen: toggleFullscreen,
};

document.querySelectorAll("[data-action]").forEach((btn) => {
	btn.addEventListener("click", () => actions[btn.dataset.action]());
});

$("#jump").addEventListener("submit", (e) => {
	e.preventDefault();
	const n = parseInt(jumpInput.value, 10);
	if (!Number.isNaN(n)) goTo(n);
	jumpInput.blur();
});
jumpInput.addEventListener("blur", renderToolbar);

// Click: right half of the book = next, left half = previous.
book.addEventListener("click", (e) => {
	const spine = sheetsEl.getBoundingClientRect().left;
	if (e.clientX >= spine) next();
	else prev();
});

$("#single").addEventListener("click", (e) => {
	if (e.clientX >= window.innerWidth / 2) next();
	else prev();
});

// Swipe (both views). Ignore pinch-zoom and mostly vertical gestures.
let touch = null;
const main = $("main");
main.addEventListener(
	"touchstart",
	(e) => {
		touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
	},
	{ passive: true },
);
main.addEventListener("touchend", (e) => {
	if (!touch || window.visualViewport?.scale > 1.01) return;
	const dx = e.changedTouches[0].clientX - touch.x;
	const dy = e.changedTouches[0].clientY - touch.y;
	touch = null;
	if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
	e.preventDefault(); // swallow the click that would follow
	if (dx < 0) next();
	else prev();
});

// Keyboard.
document.addEventListener("keydown", (e) => {
	if (e.target === jumpInput || e.altKey || e.ctrlKey || e.metaKey) return;
	if (!zoom.hidden) {
		if (e.key === "Escape") closeZoom();
		return;
	}
	const keys = {
		ArrowRight: next,
		ArrowDown: next,
		PageDown: next,
		" ": next,
		ArrowLeft: prev,
		ArrowUp: prev,
		PageUp: prev,
		Home: actions.first,
		End: actions.last,
		f: toggleFullscreen,
		z: openZoom,
	};
	const fn = keys[e.key] || keys[e.key.toLowerCase()];
	if (fn) {
		e.preventDefault();
		fn();
	}
});

/* ---------- Zoom ---------- */

function fillZoom() {
	zoomPages.replaceChildren(
		...visiblePages().map((n) => {
			const img = document.createElement("img");
			img.src = fullSrc(n);
			img.alt = `Trang ${n}`;
			return img;
		}),
	);
}

function openZoom() {
	if (page === BACK) return;
	fillZoom();
	zoom.hidden = false;
	zoom.scrollTo(0, 0);
	$("#zoom_close").focus();
}

function closeZoom() {
	zoom.hidden = true;
	$("[data-action=zoom]").focus();
}

$("#zoom_close").addEventListener("click", closeZoom);

/* ---------- Fullscreen ---------- */

const fsBtn = $("[data-action=fullscreen]");
if (!document.fullscreenEnabled) fsBtn.hidden = true;

function toggleFullscreen() {
	if (!document.fullscreenEnabled) return;
	if (document.fullscreenElement) document.exitFullscreen();
	else document.documentElement.requestFullscreen();
}

document.addEventListener("fullscreenchange", () => {
	fsBtn.innerHTML = document.fullscreenElement
		? '<i class="ri-fullscreen-exit-line"></i>'
		: '<i class="ri-fullscreen-line"></i>';
});

/* ---------- Light / dark mode ---------- */

function applyMode(mode) {
	document.documentElement.dataset.mode = mode;
	modeBtn.innerHTML = mode === "dark" ? '<i class="ri-sun-line"></i>' : '<i class="ri-moon-line"></i>';
}

modeBtn.addEventListener("click", () => {
	const mode = document.documentElement.dataset.mode === "dark" ? "light" : "dark";
	applyMode(mode);
	localStorage.setItem("mode", `${mode}-mode`);
});

applyMode(document.documentElement.dataset.mode);

/* ---------- Start ---------- */

function pageFromHash() {
	if (location.hash === "#bia-sau") return BACK;
	const m = location.hash.match(/trang=(\d+)/);
	return m ? parseInt(m[1], 10) : 1;
}

// Rotating the phone keeps the same page.
portrait.addEventListener("change", () => goTo(page, { animate: false }));
window.addEventListener("hashchange", () => goTo(pageFromHash(), { animate: false }));

goTo(pageFromHash(), { animate: false });
requestAnimationFrame(() => requestAnimationFrame(() => book.classList.remove("no_anim")));
