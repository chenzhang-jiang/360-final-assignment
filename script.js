// UNWIND: classroom-based Canvas interaction, arrays, loops and animation.
const canvas = document.getElementById('space');
const ctx = canvas.getContext('2d');
const palette = ['#75c9ff', '#496fe8', '#b79aff', '#ee9bd7', '#ffd49f'];
// Six states: departure (-1), pressure (1), release (2), drift (3), create (4), archive (5).
const hints = ['', 'Catch any planet.', 'Pop every bubble.', 'Hold still to feed; tap to scatter.', 'Move to draw. Tap to make a planet.', ''];
let stage = -1, width = 0, height = 0, paused = false;
let shapes = [], sparks = [], stars = [], art = [], cards = [];
let mouseX = -1000, mouseY = -1000, lastMove = 0, lastSpawn = 0;
let stageStart = 0, clicks = 0, distance = 0, hintTimer;
let background = document.createElement('canvas');
let bg = background.getContext('2d');
let reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let gathered = false, scattered = false, scatterUntil = 0, connectStars = false;
const driftNext = document.getElementById('driftNext');
const backdrops = [];
for (let i = 0; i < 4; i++) {
    const img = new Image();
    img.src = 'assets/space-' + (i + 1) + '.jpg';
    backdrops.push(img);
}
function random(min, max) {
    return min + Math.random() * (max - min);
}
function color() {
    return palette[Math.floor(Math.random() * palette.length)];
}
function drawCircle(x, y, r, c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(.1, r), 0, Math.PI * 2);
    ctx.fill();
}
// A radial gradient is an extension of the classroom shape drawing examples.
function glow(context, x, y, r, c) {
    let g = context.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, 'transparent');
    context.fillStyle = g;
    context.fillRect(x - r, y - r, r * 2, r * 2);
}
function makeBackground() {
    background.width = width;
    background.height = height;
    bg.fillStyle = '#080d1c';
    bg.fillRect(0, 0, width, height);
    let scale = Math.max(width, height);
    glow(bg, width * .18, height * .65, scale * .56, '#183e8d');
    glow(bg, width * .8, height * .25, scale * .45, '#35215f');
    for (let i = 0; i < 140; i++) {
        let x = random(0, width), y = height * .73 - x / width * height * .43 + random(-height * .2, height * .2);
        glow(bg, x, y, random(20, scale * .16), ['#4369bd12', '#9e62da13', '#e4a0ed0b', '#75c9ff0e'][i % 4]);
    }
    stars = [];
    for (let i = 0; i < Math.min(900, Math.floor(width * height / 1500)); i++)
        stars.push({ x: random(0, width), y: random(0, height), r: random(.2, 1.5), phase: random(0, 6.28) });
}
function resize() {
    let ow = width || innerWidth, oh = height || innerHeight;
    width = canvas.width = innerWidth;
    height = canvas.height = innerHeight;
    for (let list of [shapes, sparks, art])
        for (let p of list) {
            p.x *= width / ow;
            p.y *= height / oh;
        }
    makeBackground();
}
window.addEventListener('resize', resize);
resize();
function particle(x, y, r) {
    return { x: x, y: y, r: r, vx: random(-1.4, 1.4), vy: random(-1.4, 1.4), color: color(), phase: random(0, 6.28), angle: random(0, 6.28), life: 1 };
}
function seed(n, min, max) {
    shapes = [];
    for (let i = 0; i < n; i++)
        shapes.push(particle(random(width * .12, width * .88), random(height * .18, height * .78), random(min, max)));
}
const music = document.getElementById('music');
const pop = document.getElementById('pop');
let soundOn = false;
function showHint() {
    clearTimeout(hintTimer);
    let el = document.getElementById('hint');
    el.textContent = hints[stage] || '';
    el.classList.toggle('visible', Boolean(hints[stage]));
    hintTimer = setTimeout(function () {
        el.classList.remove('visible');
    }, 2200);
}
function enter(n) {
    stage = n;
    stageStart = performance.now();
    lastMove = stageStart;
    clicks = 0;
    distance = 0;
    sparks = [];
    paused = false;
    document.getElementById('pause').textContent = 'Pause';
    document.getElementById('intro').hidden = n !== -1;
    driftNext.hidden = true;
    gathered = false;
    scattered = false;
    scatterUntil = 0;
    mouseX = -1000;
    mouseY = -1000;
    lastSpawn = 0;
    document.getElementById('studio').hidden = n !== 4;
    document.getElementById('archive').hidden = n !== 5;
    document.getElementById('skip').hidden = n < 1 || n >= 4;
    document.getElementById('pause').hidden = n < 1 || n === 5;
    document.getElementById('restart').hidden = n === -1;
    music.volume = n === 1 ? .27 : .16;
    if (n === 1) {
        seed(width < 600 ? 12 : 16, 18, Math.max(22, Math.min(45, width * .065)));
    }
    if (n === 2)
        seed(9, 22, Math.min(52, width * .09));
    if (n === 3) {
        seed(Math.min(85, Math.max(35, Math.floor(width * height / 11000))), 5, 10);
        for (let i = 0; i < shapes.length; i++) {
            let f = shapes[i];
            f.vx = random(-1.5, 1.5);
            f.vy = random(-1.5, 1.5);
            f.offsetX = random(-55, 55);
            f.offsetY = random(-42, 42);
        }
    }
    if (n === 4) {
        shapes = [];
        art = [];
        connectStars = false;
        document.getElementById('lines').textContent = 'Connect stars: off';
        document.getElementById('lines').setAttribute('aria-pressed', 'false');
    }
    if (n === 5) {
        shapes = [];
        renderCards();
    }
    if (n === -1) {
        shapes = [];
        art = [];
    }
    showHint();
}
function position(e) {
    let rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * canvas.width / rect.width, y: (e.clientY - rect.top) * canvas.height / rect.height };
}
function burst(x, y, c, n) {
    for (let i = 0; i < n; i++) {
        let p = particle(x, y, random(1, 3));
        let a = random(0, 6.28), v = random(1, 6);
        p.vx = Math.cos(a) * v;
        p.vy = Math.sin(a) * v;
        p.color = color();
        sparks.push(p);
    }
    if (sparks.length > 500)
        sparks.splice(0, sparks.length - 500);
}
// Class 11, Example 5c: random size and color at the mouse position.
function paint(x, y, kind) {
    let radius = 2 + Math.random() * 6;
    if (kind === 'planet') {
        radius = 14 + Math.random() * 30;
    }
    let index = Math.floor(Math.random() * palette.length);
    art.push({ x: x, y: y, r: radius, color: palette[index], kind: kind });
    if (art.length > 2400)
        art.splice(0, 1);
}
function move(event) {
    if (paused || stage < 1 || stage === 5)
        return;
    const p = position(event);
    mouseX = p.x;
    mouseY = p.y;
    lastMove = performance.now();
    if (stage === 4 && lastMove - lastSpawn > 24) {
        paint(mouseX, mouseY, 'circle');
        lastSpawn = lastMove;
    }
}
canvas.addEventListener('pointermove', move);
canvas.addEventListener('pointerdown', function (event) {
    if (paused || stage < 1 || stage === 5)
        return;
    const p = position(event);
    mouseX = p.x;
    mouseY = p.y;
    lastMove = performance.now();
    if (stage === 1 || stage === 2) {
        // Class 11: find the clicked position; test whether it is inside a circle.
        for (let i = shapes.length - 1; i >= 0; i--) {
            let b = shapes[i];
            if (Math.hypot(b.x - p.x, b.y - p.y) <= b.r + 5) {
                if (stage === 1) {
                    enter(2);
                }
                else {
                    shapes.splice(i, 1);
                    burst(b.x, b.y, b.color, 60);
                }
                if (soundOn) {
                    pop.currentTime = 0;
                    pop.play().catch(function () {
                    });
                }
                break;
            }
        }
    }
    else if (stage === 3) {
        // A click is like dropping a stone: every fish swims away.
        scatterUntil = performance.now() + 2800;
        if (gathered) {
            scattered = true;
            driftNext.hidden = false;
        }
        burst(p.x, p.y, '#75c9ff', 28);
        for (let i = 0; i < shapes.length; i++) {
            let f = shapes[i];
            let dx = f.x - p.x;
            let dy = f.y - p.y;
            let d = Math.max(1, Math.hypot(dx, dy));
            f.vx = dx / d * 6 + random(-1, 1);
            f.vy = dy / d * 6 + random(-1, 1);
        }
    }
    else if (stage === 4) {
        paint(p.x, p.y, 'planet');
        drawBackdrop();
        drawArt();
    }
});
canvas.addEventListener('pointerleave', function () {
    mouseX = -1000;
    mouseY = -1000;
});
driftNext.onclick = function () {
    if (stage === 3)
        enter(4);
};
function bounce(p) {
    if (p.x < p.r) {
        p.x = p.r;
        p.vx = Math.abs(p.vx);
    }
    if (p.x > width - p.r) {
        p.x = width - p.r;
        p.vx = -Math.abs(p.vx);
    }
    if (p.y < p.r) {
        p.y = p.r;
        p.vy = Math.abs(p.vy);
    }
    if (p.y > height - p.r) {
        p.y = height - p.r;
        p.vy = -Math.abs(p.vy);
    }
}
// Simple circles, outlines and highlights.
function orb(p, t) {
    let r = p.r * (1 + .045 * Math.sin(t * .003 + p.phase));
    drawCircle(p.x, p.y, r, p.color);
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(.1, r - 2), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawCircle(p.x - r * .3, p.y - r * .3, r * .17, 'rgba(255,255,255,.25)');
}
// Original train illustration: basic geometric shapes and gradients.
function drawDeparture(t) {
    ctx.save();
    let scale = Math.max(width / 900, height / 550);
    ctx.translate((width - 900 * scale) / 2, (height - 550 * scale) / 2);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#6032d6';
    ctx.fillRect(0, 0, 900, 550);
    let sky = ctx.createLinearGradient(0, 100, 0, 370);
    sky.addColorStop(0, '#354fe0');
    sky.addColorStop(.55, '#f052b4');
    sky.addColorStop(1, '#ff9973');
    function windowFrame(x, w) {
        ctx.fillStyle = '#ffad69';
        ctx.beginPath();
        ctx.roundRect(x, 65, w, 400, 54);
        ctx.fill();
        ctx.fillStyle = '#24265c';
        ctx.beginPath();
        ctx.roundRect(x + 9, 74, w - 18, 382, 45);
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x + 17, 82, w - 34, 366, 38);
        ctx.clip();
        ctx.fillStyle = sky;
        ctx.fillRect(x, 82, w, 366);
        ctx.fillStyle = '#347fb6';
        ctx.fillRect(x, 330, w, 125);
        for (let i = 0; i < 16; i++) {
            ctx.fillStyle = '#9ccdf944';
            ctx.fillRect(x + (i * 97 + t * .025) % w, 338 + i * 7, 55, 1.5);
        }
        let q = x + w * .50 + Math.sin(t * .00025) * 12;
        ctx.fillStyle = '#253e70';
        ctx.beginPath();
        ctx.moveTo(q - 145, 418);
        ctx.lineTo(q - 95, 374);
        ctx.lineTo(q - 30, 356);
        ctx.lineTo(q + 55, 364);
        ctx.lineTo(q + 145, 418);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#b74e70';
        ctx.fillRect(q - 40, 307, 100, 62);
        ctx.fillStyle = '#ed847b';
        ctx.beginPath();
        ctx.moveTo(q - 52, 308);
        ctx.lineTo(q - 15, 281);
        ctx.lineTo(q + 38, 281);
        ctx.lineTo(q + 72, 308);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd39b';
        ctx.fillRect(q - 24, 321, 18, 23);
        ctx.fillStyle = '#514587';
        ctx.fillRect(q + 8, 321, 28, 23);
        ctx.restore();
    }
    windowFrame(-35, 665);
    windowFrame(720, 280);
    ctx.fillStyle = '#362879';
    ctx.fillRect(309, 0, 15, 550);
    ctx.fillRect(0, 487, 900, 63);
    for (let i = 0; i < 20; i++) {
        ctx.fillStyle = '#7960d344';
        ctx.fillRect(i * 47, 501, 23, 36);
    }
    ctx.fillStyle = '#15102c33';
    ctx.fillRect(0, 0, 900, 550);
    ctx.restore();
}
function fish(p, t) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r, p.r * .43, 0, 0, 6.283);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-p.r * .65, 0);
    ctx.lineTo(-p.r * 1.7, -p.r * .5 + Math.sin(t * .009 + p.phase) * 2);
    ctx.lineTo(-p.r * 1.7, p.r * .5 + Math.sin(t * .009 + p.phase) * 2);
    ctx.closePath();
    ctx.fill();
    drawCircle(p.r * .55, -p.r * .12, .9, '#080d1c');
    ctx.restore();
}
// Class 10: circles and straight lines. Class 11: redraw the canvas.
function drawArt(context = ctx) {
    let previous = null;
    // Draw lines first, so planets remain visible above them.
    if (connectStars) {
        for (let i = 0; i < art.length; i++) {
            let p = art[i];
            if (p.kind === 'planet') {
                if (previous !== null) {
                    context.beginPath();
                    context.moveTo(previous.x, previous.y);
                    context.lineTo(p.x, p.y);
                    context.strokeStyle = '#e4d6ff99';
                    context.lineWidth = 1.5;
                    context.stroke();
                }
                previous = p;
            }
        }
    }
    // Small circles and large planets use the same classroom drawing method.
    for (let i = 0; i < art.length; i++) {
        let p = art[i];
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        context.fill();
    }
}
function drawBackdrop() {
    let index = Math.min(3, Math.max(0, stage - 1));
    let img = backdrops[index];
    if (img.complete && img.naturalWidth > 0) {
        let scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
        let w = img.naturalWidth * scale;
        let h = img.naturalHeight * scale;
        ctx.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
    }
    else {
        ctx.drawImage(background, 0, 0);
    }
}
function limitSpeed(p, maxSpeed) {
    let speed = Math.hypot(p.vx, p.vy);
    if (speed > maxSpeed) {
        p.vx = p.vx / speed * maxSpeed;
        p.vy = p.vy / speed * maxSpeed;
    }
}
let lastFrame = 0;
function animate(t) {
    requestAnimationFrame(animate);
    let dt = Math.min(2, (t - lastFrame) / 16.67 || 1);
    lastFrame = t;
    if (paused)
        return;
    let motion = reduced ? .45 : 1;
    ctx.clearRect(0, 0, width, height);
    if (stage === -1) {
        drawDeparture(t);
        return;
    }
    drawBackdrop();
    if (stage === 2 && shapes.length === 0 && sparks.length === 0)
        enter(3);
    let nearby = 0;
    let still = t - lastMove > 450;
    for (let i = 0; i < shapes.length; i++) {
        let p = shapes[i];
        let dx = p.x - mouseX;
        let dy = p.y - mouseY;
        let d = Math.max(1, Math.hypot(dx, dy));
        if (stage === 1) {
            // Repel instead of follow: an extension of Class 11 Example 6b.
            if (mouseX >= 0 && d < 155) {
                p.vx += dx / d * .25 * dt;
                p.vy += dy / d * .25 * dt;
            }
            p.vx *= .985;
            p.vy *= .985;
            if (Math.hypot(p.vx, p.vy) < .25) {
                p.vx += Math.cos(p.phase) * .12;
                p.vy += Math.sin(p.phase) * .12;
            }
            limitSpeed(p, 3.2);
        }
        else if (stage === 3) {
            if (t < scatterUntil) {
                p.vx *= .985;
                p.vy *= .985;
                limitSpeed(p, 6);
            }
            else if (mouseX >= 0 && (still || d < 210)) {
                // Each fish approaches its own small random offset, not an orbit.
                let targetX = Math.max(12, Math.min(width - 12, mouseX + p.offsetX));
                let targetY = Math.max(12, Math.min(height - 12, mouseY + p.offsetY));
                p.vx = p.vx * .84 + (targetX - p.x) * .025;
                p.vy = p.vy * .84 + (targetY - p.y) * .025;
                limitSpeed(p, 3.6);
                if (d < 95)
                    nearby++;
            }
            else {
                p.vx += Math.sin(t * .001 + p.phase) * .035;
                p.vy += Math.cos(t * .0013 + p.phase) * .035;
                if (Math.hypot(p.vx, p.vy) < .35) {
                    p.vx += .1;
                    p.vy += .1;
                }
                limitSpeed(p, 1.7);
            }
        }
        p.x += p.vx * dt * motion;
        p.y += p.vy * dt * motion;
        bounce(p);
        if (stage === 3)
            fish(p, t);
        else
            orb(p, t);
    }
    if (stage === 3 && nearby >= Math.ceil(shapes.length * .75) && !gathered) {
        gathered = true;
        // The visible cue explains what to do next; no automatic transition.
        let hint = document.getElementById('hint');
        clearTimeout(hintTimer);
        hint.textContent = 'Tap the water to scatter the fish.';
        hint.classList.add('visible');
        hintTimer = setTimeout(function () {
            hint.classList.remove('visible');
        }, 2200);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
        let p = sparks[i];
        p.x += p.vx * dt * motion;
        p.y += p.vy * dt * motion;
        p.life -= .012 * dt;
        if (p.life <= 0) {
            sparks.splice(i, 1);
            continue;
        }
        ctx.globalAlpha = p.life;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        drawCircle(p.x, p.y, p.r, p.color);
        ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
    if (stage === 4)
        drawArt();
}
// Capturing a Canvas image is an additional technique beyond the confirmed slides.
function renderCards() {
    let container = document.getElementById('cards');
    container.innerHTML = '';
    for (let i = 0; i < cards.length; i++) {
        let card = document.createElement('article');
        card.className = 'artcard';
        let img = document.createElement('img');
        img.src = cards[i];
        img.alt = 'Your captured universe ' + (i + 1);
        let label = document.createElement('p');
        label.textContent = 'UNIVERSE / ' + String(i + 1).padStart(2, '0');
        let a = document.createElement('a');
        a.href = cards[i];
        a.download = 'unwind-universe-' + (i + 1) + '.png';
        a.textContent = 'Download artwork ↓';
        card.appendChild(img);
        card.appendChild(label);
        card.appendChild(a);
        container.appendChild(card);
    }
}
function start() {
    enter(1);
}
document.getElementById('begin').onclick = start;
canvas.addEventListener('click', function () {
    if (stage === -1)
        start();
});
document.getElementById('hint').onclick = function () {
    burst(width / 2, height / 2, '#b79aff', 55);
    this.classList.remove('visible');
    clearTimeout(hintTimer);
};
document.getElementById('help').onclick = showHint;
document.getElementById('sound').onclick = function () {
    soundOn = !soundOn;
    this.textContent = soundOn ? 'Sound on' : 'Sound off';
    if (soundOn)
        music.play().catch(function () {
        });
    else
        music.pause();
};
document.getElementById('skip').onclick = function () {
    if (stage >= 1 && stage < 4)
        enter(stage + 1);
};
document.getElementById('pause').onclick = function () {
    paused = !paused;
    this.textContent = paused ? 'Resume' : 'Pause';
    if (!paused) {
        lastMove = performance.now();
        stageStart = lastMove;
    }
};
document.getElementById('restart').onclick = function () {
    enter(-1);
};
document.getElementById('clear').onclick = function () {
    art = [];
};
document.getElementById('lines').onclick = function () {
    connectStars = !connectStars;
    this.textContent = 'Connect stars: ' + (connectStars ? 'on' : 'off');
    this.setAttribute('aria-pressed', String(connectStars));
};
document.getElementById('return').onclick = function () {
    enter(4);
};
function capture() {
    if (stage !== 4)
        return;
    if (art.length === 0) {
        let hint = document.getElementById('hint');
        clearTimeout(hintTimer);
        hint.textContent = 'Draw something first.';
        hint.classList.add('visible');
        hintTimer = setTimeout(function () {
            hint.classList.remove('visible');
        }, 2200);
        return;
    }
    // Local JPG files may taint a canvas in some browsers. Use a clean export canvas.
    drawBackdrop();
    drawArt();
    let image;
    try {
        image = canvas.toDataURL('image/png');
    }
    catch (error) {
        // Draw the original artwork on a fresh canvas without local image pixels.
        let exportCanvas = document.createElement('canvas');
        exportCanvas.width = width;
        exportCanvas.height = height;
        let exportCtx = exportCanvas.getContext('2d');
        exportCtx.drawImage(background, 0, 0);
        drawArt(exportCtx);
        image = exportCanvas.toDataURL('image/png');
    }
    cards.push(image);
    enter(5);
}
document.getElementById('save').onclick = capture;
requestAnimationFrame(animate);
