// ============================================================
//  GRINCH GIFT GRAB  —  80s Arcade  |  Built with q5play
//  Inspired by PAC-MAN (Namco, 1980)
// ============================================================
//
//  HOW TO PLAY
//    Arrow Keys → move the Grinch through the Christmas maze
//    🎁  Catch a Gift          +100 pts
//    🎄  Hit a Christmas Tree  −100 pts
//    Clear every gift to LEVEL UP  (+200 bonus, faster!)
//    Score reaches 0 → GAME OVER
//
//  STARTING SCORE: 500
//
//  80s INSPIRATION
//    Just like PAC-MAN (1980), the player navigates a top-down
//    maze of "walls" (Christmas trees), eating pellets (presents)
//    to clear the level. The Grinch replaces Pac-Man, trees stand
//    in for the maze walls, and gifts are the dots — all wrapped
//    in a Christmas theme for the holidays.
// ============================================================

(async () => {
await Canvas(800, 600);

// Top-down game — no gravity.
world.gravity.x = 0;
world.gravity.y = 0;

// Preload arcade font.
try { await document.fonts.load('16px "Press Start 2P"'); } catch (e) {}
try { textFont('Press Start 2P'); } catch (e) {}

// ── Color Palette (CSS strings — q5 passes these directly to the canvas) ──
// Numeric tuples like fill(16, 22, 52) get clamped in q5, so we use hex/rgba.
const C = {
	bg:        '#0A0F26',     // dark Christmas night sky
	floor:     '#0F1734',     // playfield floor (slightly lighter)
	wallRed:   '#E5233C',     // candy-cane red wall
	wallGrn:   '#3CC864',     // Christmas green accent
	wallGold:  '#FFDC50',     // gold highlight
	white:     '#FFFFFF',
	dark:      '#00001E',
	scoreClr:  '#6EFFA0',     // bright green for SCORE
	scoreSh:   '#003C1E',
	levelClr:  '#FFB446',     // orange for LEVEL
	levelSh:   '#502800',
	giftClr:   '#FFE65A',     // gold for GIFTS LEFT
	giftSh:    '#6E3C00',
	bestClr:   '#82DCFF',     // cyan for BEST
	bestSh:    '#00325A',
	warnClr:   '#FF5A64',     // red for warnings
	warnSh:    '#50000A',
	titleGrn:  '#78FF82',
	titleRed:  '#FF5F64',
	creditPnk: '#FFB4C8',
	creditSh:  '#500028',
	hudBar:    'rgba(0, 0, 0, 0.85)',
	overlay:   'rgba(0, 0, 0, 0.78)',
	redGlow:   'rgba(229, 35, 60, 0.4)'
};

// ── Game State ───────────────────────────────────────────────
let gameState = "title";   // "title" | "play" | "levelclear" | "gameover"
let score     = 500;
let highScore = 0;
let lastScore = 0;
let level     = 1;
let tick      = 0;
let giftsLeft = 0;
let iframes   = 0;
let walkPhase = 0;
let facing    = 'right';

// Independent tracker for which gifts have been collected — avoids
// any custom-property quirks on q5play Sprites.
const collectedGifts = new Set();

// ── Title-screen twinkling stars ─────────────────────────────
const stars = [];
for (let i = 0; i < 90; i++) {
	stars.push({
		x: random(-395, 0),  // upper half only
		y: random(-295, 50),
		sz: random(1, 2.5),
		phase: random(0, 100)
	});
}
// mirror to the right half
const starsCount = stars.length;
for (let i = 0; i < starsCount; i++) {
	stars.push({
		x: -stars[i].x,
		y: stars[i].y + random(-10, 10),
		sz: stars[i].sz,
		phase: stars[i].phase + 17
	});
}

// ── Snowflakes drifting on every screen ──────────────────────
const flakes = [];
for (let i = 0; i < 25; i++) {
	flakes.push({
		x: random(-395, 395),
		y: random(-295, 295),
		drift: random(0.3, 0.8),
		size: random(2, 4),
		wob: random(0, TWO_PI)
	});
}

// ════════════════════════════════════════════════════════════
//  CODED SPRITE ART (no emojis — every sprite drawn from
//  primitives in its own draw function with origin (0,0))
// ════════════════════════════════════════════════════════════

function paintStar(cx, cy, rIn, rOut, pts) {
	const step = TWO_PI / pts;
	const half = step / 2;
	beginShape();
	for (let i = 0; i < pts; i++) {
		const a = -HALF_PI + i * step;
		vertex(cx + cos(a) * rOut, cy + sin(a) * rOut);
		vertex(cx + cos(a + half) * rIn, cy + sin(a + half) * rIn);
	}
	endShape(CLOSE);
}

// THE GRINCH — green head, mean red eyes, Santa hat, walking legs
function drawGrinchArt() {
	noStroke();
	// Walking legs animation
	const lY = sin(walkPhase) * 2;
	fill('#286E32');
	rect(-7, 12 + lY, 5, 6, 1);
	rect( 2, 12 - lY, 5, 6, 1);

	// Head shadow
	fill('#2D823C');
	ellipse(0, 4, 30, 22);

	// Head (bright Grinch green)
	fill('#64D76E');
	ellipse(0, 0, 30, 28);

	// Cheek shading
	fill('#46AF50');
	ellipse(-10, 4, 8, 5);
	ellipse( 10, 4, 8, 5);

	// Hairy fringe
	fill('#32823C');
	for (let i = -10; i <= 10; i += 4) {
		triangle(i - 2, -10, i + 2, -10, i, -14);
	}

	// Eye whites
	fill('#FFFFF0');
	ellipse(-6, -1, 9, 10);
	ellipse( 6, -1, 9, 10);

	// Red pupils (look in `facing` direction)
	const dx = facing === 'left'  ? -1.8 : facing === 'right' ? 1.8 : 0;
	const dy = facing === 'up'    ? -1.8 : facing === 'down'  ? 1.8 : 0;
	fill('#C81923');
	ellipse(-6 + dx, -1 + dy, 4.2, 4.2);
	ellipse( 6 + dx, -1 + dy, 4.2, 4.2);
	// pupil shine
	fill('#FFF0F0');
	ellipse(-6 + dx - 1, -2 + dy, 1.2, 1.2);
	ellipse( 6 + dx - 1, -2 + dy, 1.2, 1.2);

	// Wicked grin
	stroke('#320000'); strokeWeight(1.8); noFill();
	arc(0, 7, 14, 7, 0, PI);
	noStroke();

	// Santa hat
	fill('#DC2332');
	triangle(-13, -10, 13, -10, 8, -23);
	fill('#FAFAFA');
	ellipse(0, -10, 30, 6);
	ellipse(9, -23, 6, 6);
}

// CHRISTMAS TREE — brown trunk, 3 layered green triangles, star, ornaments
function drawTreeArt() {
	noStroke();
	// Trunk
	fill('#643C1E');
	rect(-5, 14, 10, 9);

	// 3 foliage layers (darker → brighter, back → front)
	fill('#1E6E37');
	triangle(-22, 14, 22, 14, 0, -2);
	fill('#2D964B');
	triangle(-18, 4, 18, 4, 0, -12);
	fill('#41B95F');
	triangle(-14, -6, 14, -6, 0, -22);

	// Yellow star on top
	fill('#FFE13C');
	paintStar(0, -22, 2.5, 6, 5);

	// Ornaments
	fill('#E11E1E'); ellipse(-8,  2,  5, 5);
	fill('#3C96DC'); ellipse( 7,  8,  5, 5);
	fill('#FF5AC8'); ellipse(-4, -8,  4, 4);
	fill('#FFDC3C'); ellipse( 9, -2,  4, 4);

	// Gold garland (single curve)
	stroke('#FFD732'); strokeWeight(1.2); noFill();
	arc(0, 5, 28, 14, PI + 0.4, TWO_PI - 0.4);
	noStroke();
}

// GIFT — red box, yellow ribbon, bow
function drawGiftArt() {
	noStroke();
	// Box
	fill('#DC2337');
	rect(-10, -8, 20, 16, 1.5);
	// Top highlight
	fill('#FF5F6E');
	rect(-10, -8, 20, 3.5);
	// Vertical ribbon
	fill('#FFDC3C');
	rect(-2.5, -8, 5, 16);
	// Horizontal ribbon
	rect(-10, -2.5, 20, 3.5);
	// Bow loops
	fill('#FFC81E');
	ellipse(-4.5, -9, 6, 4.5);
	ellipse( 4.5, -9, 6, 4.5);
	fill('#FFEB64');
	ellipse(0, -9, 3.5, 3.5);
}

// SKULL — game-over icon
function drawSkullArt() {
	noStroke();
	fill('#F0F0FA');
	ellipse(0, -8, 95, 85);
	rect(-24, 10, 48, 26, 4);
	stroke('#323232'); strokeWeight(2.5);
	line(-13, 10, -13, 36);
	line(  0, 10,   0, 36);
	line( 13, 10,  13, 36);
	noStroke();
	fill('#190000');
	ellipse(-17, -12, 24, 24);
	ellipse( 17, -12, 24, 24);
	// red pupil glow
	fill('#DC2828');
	ellipse(-17, -12, 6, 6);
	ellipse( 17, -12, 6, 6);
	fill('#190000');
	triangle(-5, 6, 5, 6, 0, -1);
}

// ── Player: The Grinch ───────────────────────────────────────
let player = new Sprite();
player.x = 0;
player.y = 0;
player.w = 30;
player.h = 30;
player.collider = "dynamic";
player.rotationLock = true;
player.draw = drawGrinchArt;
player.visible = false;

// ── Pac-Man Style Maze ───────────────────────────────────────
// 11 cols × 7 rows; each cell = 60px.
//   'T' = tree (wall)   '.' = gift (pellet)
// Two vertical "tree walls" at cols 3 and 7 split the maze
// into three regions, with crossings at the top and bottom rows.
const MAZE = [
	".T.......T.",
	"...T...T...",
	"...T...T...",
	"T.TT...TT.T",
	"...T...T...",
	"...T...T...",
	".T.......T."
];
const CELL = 60;
const X0   = -300;   // center-x of leftmost column
const Y0   = -180;   // center-y of top row

// Trees: STATIC colliders → true maze walls.
let trees = new Group();
trees.collider = "static";

// Gifts: NONE collider → no physical block, picked up via distance check.
let gifts = new Group();
gifts.collider = "none";

for (let r = 0; r < MAZE.length; r++) {
	for (let c = 0; c < MAZE[r].length; c++) {
		const x = X0 + c * CELL;
		const y = Y0 + r * CELL;
		const ch = MAZE[r][c];
		if (ch === 'T') {
			const t = new trees.Sprite();
			t.x = x; t.y = y;
			t.w = 38; t.h = 38;
			t.draw = drawTreeArt;
			t.visible = false;
		} else if (ch === '.') {
			const g = new gifts.Sprite();
			g.x = x; g.y = y;
			g.w = 22; g.h = 22;
			g.draw = drawGiftArt;
			g.collected = false;
			g.visible = false;
		}
	}
}

// ── Game-Over Skull ──────────────────────────────────────────
let deadSprite = new Sprite();
deadSprite.x = 0;
deadSprite.y = -20;
deadSprite.w = 95;
deadSprite.h = 95;
deadSprite.collider = "none";
deadSprite.draw = drawSkullArt;
deadSprite.visible = false;

// ════════════════════════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════════════════════════

// Drop-shadow arcade text (matches the frog game's classic look)
function arcadeText(msg, x, y, main, shadow, size, align = CENTER, off = 3) {
	textAlign(align, CENTER);
	textSize(size);
	noStroke();
	fill(shadow);
	text(msg, x + off, y + off);
	fill(main);
	text(msg, x, y);
}

// Soft drifting snow on every screen
function drawSnow() {
	noStroke();
	fill('rgba(255, 255, 255, 0.85)');
	for (const f of flakes) {
		f.y += f.drift;
		f.wob += 0.03;
		if (f.y > 310) { f.y = -310; f.x = random(-395, 395); }
		circle(f.x + sin(f.wob) * 1.2, f.y, f.size);
	}
}

// Twinkling stars (title only)
function drawStars() {
	noStroke();
	for (const s of stars) {
		const b = 0.55 + 0.35 * sin((tick + s.phase) * 0.04);
		fill('rgba(255, 240, 240, ' + b.toFixed(2) + ')');
		circle(s.x, s.y, s.sz);
	}
}

// Retro perspective grid for the title screen (Christmas-red lines)
function drawPerspectiveGrid() {
	stroke('rgba(180, 40, 60, 0.55)');
	strokeWeight(1);
	// horizontal lines from y=70 down to y=300
	for (let i = 0; i < 12; i++) {
		const y = 70 + i * 22;
		line(-400, y, 400, y);
	}
	// vertical lines fanning out from the horizon
	for (let i = -10; i <= 10; i++) {
		const x = i * 40;
		line(x, 70, x * 4, 300);
	}
	noStroke();
}

// Bright candy-cane frame around the maze
function drawMazeFrame() {
	const cols = MAZE[0].length;
	const rows = MAZE.length;
	const w = cols * CELL + 28;
	const h = rows * CELL + 28;
	const x = X0 - CELL / 2 - 14;
	const y = Y0 - CELL / 2 - 14;

	// Solid floor inside the border (slightly lighter than bg)
	noStroke();
	fill(C.floor);
	rect(x + 4, y + 4, w - 8, h - 8, 6);

	// Outer red glow
	noFill();
	stroke(C.redGlow);
	strokeWeight(10);
	rect(x, y, w, h, 10);

	// Main red border
	stroke(C.wallRed);
	strokeWeight(4);
	rect(x, y, w, h, 8);

	// Inner green stripe
	stroke(C.wallGrn);
	strokeWeight(2);
	rect(x + 5, y + 5, w - 10, h - 10, 6);

	// Gold inner highlight
	stroke(C.wallGold);
	strokeWeight(1);
	rect(x + 8, y + 8, w - 16, h - 16, 5);

	noStroke();
}

// ════════════════════════════════════════════════════════════
//  LIFECYCLE
// ════════════════════════════════════════════════════════════
function resetLevel() {
	player.x = 0;
	player.y = 0;
	player.vel.x = 0;
	player.vel.y = 0;
	iframes = 45;
	facing = 'right';
	collectedGifts.clear();
	for (const g of gifts) g.visible = true;
	giftsLeft = gifts.length;
}

function startGame() {
	score = 500;
	level = 1;
	for (const t of trees) t.visible = true;
	deadSprite.visible = false;
	resetLevel();
	player.visible = true;
	gameState = "play";
}

function nextLevel() {
	level++;
	score += 200;
	resetLevel();
	player.visible = true;
	gameState = "play";
}

function endGame() {
	lastScore = Math.max(0, score);
	if (score > highScore) highScore = score;
	player.visible = false;
	for (const t of trees) t.visible = false;
	for (const g of gifts) g.visible = false;
	deadSprite.visible = true;
	gameState = "gameover";
}

// ════════════════════════════════════════════════════════════
//  MAIN LOOP
// ════════════════════════════════════════════════════════════
q5.update = function () {
	tick++;

	// ═══════════════════════ TITLE ═══════════════════════════
	if (gameState === "title") {
		background(C.bg);
		drawStars();
		drawPerspectiveGrid();

		// HIGH SCORE (top center, frog-game style)
		arcadeText("HIGH SCORE",      0, -260, C.creditPnk, C.creditSh, 14);
		arcadeText(String(highScore), 0, -232, C.white,     C.dark,     18);

		// Big stacked marquee title
		arcadeText("GRINCH",    0, -90, C.titleGrn, '#005A1E', 64);
		arcadeText("GIFT GRAB", 0, -20, C.titleRed, C.warnSh,  56);

		// Blinking PRESS SPACE prompt just under the title
		if (tick % 60 < 38) {
			arcadeText("PRESS  SPACE  TO  START", 0, 35, C.giftClr, C.giftSh, 18);
		}

		// One subtle inspiration line, then the perspective grid takes over
		arcadeText("INSPIRED BY PAC-MAN  *  NAMCO 1980",
		           0, 60, C.bestClr, C.bestSh, 10);

		// LAST SCORE just above the bottom credit row
		arcadeText("LAST SCORE: " + lastScore, 0, 268, C.white, C.dark, 11);

		// Bottom-corner credits
		arcadeText("CREDIT 00",         -380, 285, C.creditPnk, C.creditSh, 10, LEFT);
		arcadeText("(C) HOLIDAY ARCADE", 380, 285, C.creditPnk, C.creditSh, 10, RIGHT);

		if (kb.presses("space")) startGame();
		return;
	}

	// ═══════════════════════ PLAY ════════════════════════════
	if (gameState === "play") {
		background(C.bg);
		drawSnow();
		drawMazeFrame();

		// Movement
		player.vel.x = 0;
		player.vel.y = 0;
		const speed = 3.5 + (level - 1) * 0.5;
		let moving = false;
		if (kb.pressing("left"))  { player.vel.x = -speed; facing = 'left';  moving = true; }
		if (kb.pressing("right")) { player.vel.x =  speed; facing = 'right'; moving = true; }
		if (kb.pressing("up"))    { player.vel.y = -speed; facing = 'up';    moving = true; }
		if (kb.pressing("down"))  { player.vel.y =  speed; facing = 'down';  moving = true; }
		if (moving) walkPhase += 0.4;

		// Stay inside the maze area
		player.x = constrain(player.x, -360, 360);
		player.y = constrain(player.y, -230, 230);

		// I-frame blink after a tree hit
		if (iframes > 0) iframes--;
		player.visible = (iframes === 0) || (Math.floor(iframes / 4) % 2 === 0);

		// Tree collisions (−100 per hit, with brief i-frames)
		if (iframes === 0) {
			for (const t of trees) {
				if (player.collides(t)) {
					score -= 100;
					iframes = 35;
					break;
				}
			}
		}

		// Gift pickups — AABB overlap check (more forgiving than dist,
		// and the Set tracker avoids any sprite-property quirks)
		const pHalfW = player.w / 2;
		const pHalfH = player.h / 2;
		for (let i = 0; i < gifts.length; i++) {
			if (collectedGifts.has(i)) continue;
			const g = gifts[i];
			const gHalfW = g.w / 2;
			const gHalfH = g.h / 2;
			if (Math.abs(player.x - g.x) < pHalfW + gHalfW &&
			    Math.abs(player.y - g.y) < pHalfH + gHalfH) {
				collectedGifts.add(i);
				g.visible = false;
				score    += 100;
				giftsLeft--;
			}
		}

		// HUD bars — solid dark bands at top + bottom
		noStroke();
		fill(C.hudBar);
		rect(-400, -300, 800, 42);
		rect(-400,  258, 800, 42);

		// Top HUD: SCORE | LEVEL | GIFTS LEFT
		arcadeText("SCORE",          -390, -284, C.scoreClr, C.scoreSh, 10, LEFT);
		arcadeText(String(score),    -390, -264, C.white,    C.scoreSh, 16, LEFT);
		arcadeText("LEVEL " + level,    0, -274, C.levelClr, C.levelSh, 16);
		arcadeText("GIFTS LEFT",      390, -284, C.giftClr,  C.giftSh,  10, RIGHT);
		arcadeText(String(giftsLeft), 390, -264, C.white,    C.giftSh,  16, RIGHT);

		// Bottom HUD: BEST / HOLLY-DAY MAZE / 80'S ARCADE
		arcadeText("BEST  " + highScore, -390, 285, C.bestClr, C.bestSh, 11, LEFT);
		arcadeText("* HOLLY-DAY MAZE *",    0, 285, C.white,   C.dark,   11);
		arcadeText("80'S  ARCADE",        390, 285, C.warnClr, C.warnSh, 11, RIGHT);

		// Transitions
		if (score <= 0)     { endGame(); return; }
		if (giftsLeft <= 0) { gameState = "levelclear"; tick = 0; player.visible = false; return; }
		return;
	}

	// ═════════════════════ LEVEL CLEAR ═══════════════════════
	if (gameState === "levelclear") {
		background(C.bg);
		drawSnow();
		drawMazeFrame();

		// Dim overlay so the text reads on top
		noStroke();
		fill(C.overlay);
		rect(-400, -300, 800, 600);

		arcadeText("LEVEL " + level + " CLEAR", 0, -55, C.scoreClr, C.scoreSh, 28);
		arcadeText("BONUS  +200 PTS",            0,  10, C.giftClr,  C.giftSh,  18);
		arcadeText("SCORE  " + score,            0,  50, C.white,    C.dark,    18);

		if (tick % 60 < 38) {
			arcadeText("PRESS SPACE FOR NEXT LEVEL", 0, 150, C.warnClr, C.warnSh, 15);
		}

		if (kb.presses("space")) nextLevel();
		return;
	}

	// ════════════════════ GAME OVER ══════════════════════════
	if (gameState === "gameover") {
		background(C.bg);
		drawSnow();

		// Flashing red border
		if (tick % 30 < 15) {
			noFill();
			stroke(C.warnClr);
			strokeWeight(8);
			rect(-394, -294, 788, 588, 8);
			noStroke();
		}

		arcadeText("GAME", 0, -160, C.warnClr, C.warnSh, 64);
		arcadeText("OVER", 0,  -98, C.warnClr, C.warnSh, 64);

		// skull (deadSprite) sits at (0, -20)
		arcadeText("THE GRINCH STOLE NOTHING",         0,  88, C.white,    C.dark,    11);
		arcadeText("FINAL SCORE  " + Math.max(0, score), 0, 130, C.giftClr,  C.giftSh,  18);
		arcadeText("HIGH  SCORE  " + highScore,        0, 162, C.scoreClr, C.scoreSh, 18);

		if (tick % 60 < 38) {
			arcadeText("PRESS  R  TO PLAY AGAIN", 0, 245, C.creditPnk, C.creditSh, 15);
		}

		if (kb.presses("r")) startGame();
	}
};
})();
