/**
 * Hill Gesture Racing - FINAL INTEGRATED SYSTEM
 * Architecture: Paralleled Physics & Manual Video Pipeline
 */

// Performance Monitoring
let frameCount = 0;
let lastFpsTime = 0;

console.log("System V9: Initializing...");

// ==================== GLOBAL STATE ====================
const state = {
    // Game Physics
    gameRunning: false,
    distance: 0,
    velocity: 0,
    fuel: 100,
    coins: 0,

    // Inputs (0-100)
    throttle: 0,
    inputSource: 'NONE', // 'HAND', 'KEY', 'MOUSE'

    // System Status
    cameraActive: false,
    trackingActive: false,
    loadingModel: false, // Fix: explicitly define
    lastFrameTime: 0,

    // Level System
    level: 1,
    nextLevelDist: 2000,

    // Stats
    startTime: 0,
    topSpeed: 0,
    hillsClimbed: 0,
    bestDist: localStorage.getItem('hgr_best') || 0
};

// ==================== DOM CACHE ====================
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const video = document.getElementById('camera-video');
const camCanvas = document.getElementById('camera-canvas');
const camCtx = camCanvas.getContext('2d');

// ==================== ASSETS ====================
const assets = {
    carBody: new Image(),
    carWheel: new Image(),
    sky: new Image(),
    hills: new Image(),
    loaded: 0
};
// Initialize sources (assume they are in /static/assets/)
assets.carBody.src = '/static/assets/car_body.png';
assets.carWheel.src = '/static/assets/car_wheel.png';
assets.sky.src = '/static/assets/sky_bg.png';
assets.hills.src = '/static/assets/hills_bg.png';
const ASSET_TOTAL = 4;
assets.carBody.onload =
    assets.carWheel.onload =
    assets.sky.onload =
    assets.hills.onload = () => { assets.loaded++; };

// ==================== INPUT MANAGER ====================
// Central hub for all controls. Priority: Mouse > Key > Hand
function updateThrottle(source, value) {
    if (source === 'MOUSE' || source === 'KEY') {
        state.throttle = value;
        state.inputSource = source;
    } else if (source === 'HAND') {
        // Only accept hand input if user isn't overriding with keys/mouse
        if (state.inputSource !== 'MOUSE' && state.inputSource !== 'KEY') {
            state.throttle = value;
            state.inputSource = 'HAND';
        }
    }
}

// ==================== MANUAL VIDEO PIPELINE ====================
// We do NOT use camera_utils.js anymore. We manage the stream manually.
let hands = null;

async function setupCamera() {
    try {
        console.log("Requesting Webcam...");
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480, frameRate: 30 }
        });
        video.srcObject = stream;
        await video.play();

        console.log("Webcam Started. Initializing AI...");
        document.getElementById('camera-message').innerText = "Camera OK. Loading AI...";
        state.cameraActive = true;

        // Start the AI loop immediately
        detectHandsLoop();

    } catch (e) {
        console.error("Camera Error:", e);
        alert("Camera failed to start. Please check permissions.");
        document.getElementById('camera-message').innerText = "CAMERA FAIL";
    }
}

async function detectHandsLoop() {
    if (!state.cameraActive) return;

    // 1. Draw Video to Canvas (Visual Feedback)
    camCtx.drawImage(video, 0, 0, camCanvas.width, camCanvas.height);

    // 2. AI Processing (If library loaded)
    if (hands) {
        try {
            await hands.send({ image: camCanvas });
        } catch (e) {
            // AI failed for this frame (maybe busy), ignore and continue
        }
    } else {
        // AI not ready yet, try to load it
        if (!state.loadingModel) initMediaPipe();
    }

    // Loop
    requestAnimationFrame(detectHandsLoop);
}

// One-time AI Loader
async function initMediaPipe() {
    state.loadingModel = true;
    try {
        console.log("Loading MediaPipe Hand Model...");
        hands = new Hands({
            locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
        });

        hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 0, // Lite mode for speed
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        hands.onResults(onHandResults);
        console.log("MediaPipe AI Ready!");
        state.trackingActive = true;
        document.getElementById('camera-overlay').classList.add('hidden');
        document.getElementById('camera-btn-text').innerText = "🔴 Disable";

    } catch (e) {
        console.error("MediaPipe Download Failed:", e);
        document.getElementById('camera-message').innerHTML = "AI DOWNLOAD FAILED<br>Use Keyboard/Mouse";
        state.loadingModel = false; // Allow retry?
    }
}

function onHandResults(results) {
    // Draw landmarks
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const lm = results.multiHandLandmarks[0];

        // DRAW SKELETON
        if (window.drawConnectors) {
            drawConnectors(camCtx, lm, HAND_CONNECTIONS, { color: '#00FF00', lineWidth: 2 });
            drawLandmarks(camCtx, lm, { color: '#FF0000', lineWidth: 1 });
        }

        // COUNT FINGERS logic
        let f = 0;
        const tips = [8, 12, 16, 20];
        const pips = [6, 10, 14, 18]; // PIP joints
        // 4 fingers check
        for (let i = 0; i < 4; i++) {
            if (lm[tips[i]].y < lm[pips[i]].y) f++;
        }
        // Thumb check (x-axis distance)
        if (Math.abs(lm[4].x - lm[2].x) > 0.05) f++;

        // Update Game Input
        const thr = (f / 5) * 100;
        updateThrottle('HAND', thr);

        // UI Debug & Gesture Feedback
        const statusEl = document.getElementById('status-display');
        const gestureEl = document.getElementById('gesture-display');

        statusEl.innerText = "TRACKING";
        statusEl.style.color = '#00ff88';

        // Update Finger Dots
        const dots = document.querySelectorAll('.finger-dot');
        dots.forEach((dot, i) => {
            if (i < f) dot.classList.add('active');
            else dot.classList.remove('active');
        });

        // Update Gesture Text
        if (f >= 4) gestureEl.innerText = "FULL GAS";
        else if (f >= 2) gestureEl.innerText = "CRUISING";
        else if (f > 0) gestureEl.innerText = "SLOW";
        else gestureEl.innerText = "BRAKE / IDLE";
        gestureEl.style.color = f > 0 ? '#00f0ff' : '#ff4444';

    } else {
        // No hand found
        if (state.inputSource === 'HAND') state.throttle *= 0.8; // Decay

        document.getElementById('status-display').innerText = "SCANNING...";
        document.getElementById('status-display').style.color = 'orange';
        document.getElementById('gesture-display').innerText = "--";

        // Clear dots
        document.querySelectorAll('.finger-dot').forEach(d => d.classList.remove('active'));
    }
}

// ==================== GAME PHYSICS ENGINE ====================
// Completely independent from Camera Loop

class World {
    constructor() {
        this.pts = []; this.items = []; this.off = 0; this.sum = 0;
        for (let i = 0; i < 40; i++) this.pts.push(this.genH(i));
    }
    genH(i) {
        const x = (i + this.sum / 100) * 100;
        return Math.sin(x * 0.005) * 35 + Math.sin(x * 0.015) * 10;
    }
    update(v) {
        this.off += v; this.sum += v;
        while (this.off >= 100) { this.off -= 100; this.pts.shift(); this.pts.push(this.genH(this.pts.length)); }
        while (this.off < 0) { this.off += 100; this.pts.pop(); this.pts.unshift(this.genH(-1)); }

        this.items.forEach(it => it.x -= v);
        this.items = this.items.filter(it => it.x > -100 && !it.used);

        // Spawn Items
        if (this.sum % 800 < 20 && this.items.length < 2) {
            this.items.push({ x: canvas.width + 100, type: Math.random() > 0.8 ? 'fuel' : 'coin', used: false });
        }
    }
    getY(x) {
        const i = Math.floor((x + this.off) / 100);
        const p = ((x + this.off) % 100) / 100;
        const idx = Math.max(0, Math.min(i, this.pts.length - 2));
        return this.pts[idx] + (this.pts[idx + 1] - this.pts[idx]) * p;
    }
    draw() {
        // 0. Base Sky Fill (Prevents transparency gaps)
        ctx.fillStyle = "#87CEEB";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // 1. SKY BACKGROUND (Parallax 0.1x speed)
        const skyW = canvas.width;  // Assume image is wide enough or stretched
        const skyOff = (this.sum * 0.1) % skyW;
        if (assets.loaded === ASSET_TOTAL) {
            ctx.drawImage(assets.sky, -skyOff, 0, skyW, canvas.height);
            ctx.drawImage(assets.sky, skyW - skyOff, 0, skyW, canvas.height);
        }

        // 2. HILLS BACKGROUND (Parallax 0.3x speed)
        const hillW = canvas.width;
        const hillOff = (this.sum * 0.3) % hillW;
        // Draw lower on screen
        if (assets.loaded === ASSET_TOTAL) {
            const hBy = canvas.height * 0.5; // Scale hills up slightly
            const hY = canvas.height - hBy;
            ctx.drawImage(assets.hills, -hillOff, hY, hillW, hBy);
            ctx.drawImage(assets.hills, hillW - hillOff, hY, hillW, hBy);
        }

        // 3. TERRAIN
        const gy = canvas.height - 150;

        ctx.beginPath();
        // Start from bottom left to ensure full closure
        ctx.moveTo(0, canvas.height);
        ctx.lineTo(0, gy - this.pts[0]);

        // Draw the surface line
        for (let i = 0; i < this.pts.length; i++) {
            ctx.lineTo(i * 100 - this.off, gy - this.pts[i]);
        }

        // Close the shape at the bottom right
        ctx.lineTo(canvas.width + 200, canvas.height);
        ctx.closePath();

        // Realistic Soil Gradient
        const gr = ctx.createLinearGradient(0, gy - 50, 0, canvas.height);
        gr.addColorStop(0, "#4caf50");     // Grass Top
        gr.addColorStop(0.05, "#388e3c");  // Grass Bottom
        gr.addColorStop(0.06, "#795548");  // Brown Soil Top
        gr.addColorStop(0.3, "#5d4037");   // Darker Soil
        gr.addColorStop(1, "#3e2723");     // Deep Earth

        ctx.fillStyle = gr;
        ctx.fill();

        // Thick Grass Border Line
        ctx.strokeStyle = "#2e7d32";
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.stroke();

        // 4. ITEMS (Coins/Fuel)
        this.items.forEach(it => {
            // Calculate exact ground height at item position
            const groundY = gy - this.getY(it.x);
            // Height offset so item sits ON ground (radius ~15)
            const h = groundY - 20;

            // Shadow on ground
            ctx.fillStyle = "rgba(0,0,0,0.3)";
            ctx.beginPath();
            // Shadow follows slope slightly? Simplified ellipse
            ctx.ellipse(it.x, groundY - 2, 12, 4, 0, 0, Math.PI * 2);
            ctx.fill();

            if (it.type === 'coin') {
                // Gold Coin (Vector Style)
                ctx.save();
                ctx.translate(it.x, h);
                // Outer Ring
                ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2);
                ctx.fillStyle = "#FFD700"; ctx.fill();
                ctx.strokeStyle = "#DAA520"; ctx.lineWidth = 2; ctx.stroke();
                // Inner Shine
                ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2);
                ctx.fillStyle = "#FFC107"; ctx.fill();
                // text symbol
                ctx.fillStyle = "#B38F00"; ctx.font = "bold 10px sans-serif";
                ctx.textAlign = "center"; ctx.textBaseline = "middle";
                ctx.fillText("$", 0, 1);
                ctx.restore();
            } else {
                // Jerry Can (Red)
                ctx.save();
                ctx.translate(it.x, h);
                ctx.fillStyle = "#e53935"; // Red body
                ctx.beginPath();
                ctx.roundRect(-10, -12, 20, 24, 4);
                ctx.fill();
                // Cap/Handle
                ctx.fillStyle = "#424242";
                ctx.beginPath(); ctx.rect(-5, -16, 10, 4); ctx.fill();
                ctx.beginPath(); ctx.rect(-8, -16, 2, 8); ctx.fill(); // Handle part
                // Label
                ctx.fillStyle = "#ffcdd2";
                ctx.font = "bold 8px Arial";
                ctx.textAlign = "center";
                ctx.fillText("GAS", 0, 2);
                ctx.restore();
            }
        });
    }
}

class Car {
    constructor(w) { this.w = w; this.x = 200; this.v = 0; this.wr = 0; }
    update(thr) {
        const sl = Math.atan2(this.w.getY(this.x - 10) - this.w.getY(this.x + 10), 20);
        this.v += (thr / 100 * 0.5) - Math.sin(sl) * 0.2;
        this.v *= 0.98; // Friction
        this.v = Math.min(Math.max(this.v, -5), 25);
        this.wr += this.v * 0.15;

        // Collisions
        this.w.items.forEach(it => {
            if (!it.used && Math.abs(this.x - it.x) < 40) {
                it.used = true;
                if (it.type === 'coin') state.coins++; else state.fuel = Math.min(100, state.fuel + 40);
            }
        });
        state.velocity = this.v;
    }
    draw() {
        const y = canvas.height - 150 - this.w.getY(this.x);
        const sl = Math.atan2(this.w.getY(this.x - 10) - this.w.getY(this.x + 10), 20);

        ctx.save();
        ctx.translate(this.x, y - 35); // Raise body slightly higher
        ctx.rotate(-sl);

        // Ground Shadow
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.beginPath();
        // Dynamic shadow based on rotation
        ctx.ellipse(0, 45, 50, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        if (assets.loaded === ASSET_TOTAL) {
            // Draw Car Body
            const w = 120; // Slightly larger
            const h = 75;
            ctx.drawImage(assets.carBody, -w / 2, -h / 2 - 15, w, h);

            // Suspension & Wheels
            const wheelSize = 42; // Big tires
            const wheelYOffset = 25; // How far down wheels are from body center

            [-32, 32].forEach(wx => {
                // Draw Suspension Arm (Dark grey bar connecting body to wheel)
                ctx.strokeStyle = "#424242";
                ctx.lineWidth = 6;
                ctx.beginPath();
                ctx.moveTo(wx * 0.8, 10); // Mount point on body
                ctx.lineTo(wx, wheelYOffset); // Wheel center
                ctx.stroke();

                // Draw Wheel
                ctx.save();
                ctx.translate(wx, wheelYOffset);
                ctx.rotate(this.wr); // Spin
                ctx.drawImage(assets.carWheel, -wheelSize / 2, -wheelSize / 2, wheelSize, wheelSize);
                ctx.restore();
            });

        } else {
            // Fallback
            ctx.fillStyle = "red";
            ctx.fillRect(-30, -15, 60, 30);
        }

        ctx.restore();
    }
}

let W, C;

function gameLoop(timestamp) {
    if (!state.gameRunning) return;

    // FPS Calculation
    frameCount++;
    if (timestamp - lastFpsTime >= 1000) {
        document.getElementById('fps-display').innerText = frameCount;
        frameCount = 0;
        lastFpsTime = timestamp;
    }

    // Physics
    W.draw();
    C.update(state.throttle);
    W.update(state.velocity);
    C.draw();

    // Logic
    if (state.velocity > 0) {
        state.distance += state.velocity * 0.05;
        // Check for new stats
        if (state.velocity * 10 > state.topSpeed) state.topSpeed = Math.floor(state.velocity * 10);
    }

    // Fuel Burn
    state.fuel -= 0.015 + (state.throttle / 100) * 0.02;

    // Game Over Check
    if (state.fuel <= 0) {
        endGame();
        return; // Stop loop
    }

    // Level Logic
    if (state.distance > state.level * state.nextLevelDist) {
        state.level++;
        state.hillsClimbed++;
    }

    // HUD Updates
    updateHUD();

    requestAnimationFrame(gameLoop);
}

function updateHUD() {
    // Score & Coins
    document.getElementById('score-display').innerText = Math.floor(state.distance);
    document.getElementById('coin-display').innerText = state.coins;
    document.getElementById('level-display').innerText = state.level;

    // Fuel Visuals
    const fu = Math.max(0, state.fuel);
    document.getElementById('fuel-fill').style.width = fu + '%';
    document.getElementById('fuel-percentage').innerText = Math.floor(fu) + '%';

    // Speed Gauge
    const speed = Math.floor(Math.abs(state.velocity * 10)); // 0-250 roughly
    document.getElementById('speed-value').innerText = speed;

    // Gauge Arc: 314 total. 0 speed = 314 offset. Max speed (say 200) = 0 offset.
    const maxSpeed = 200;
    const offset = 314 - (Math.min(speed, maxSpeed) / maxSpeed) * 314;
    document.getElementById('speed-gauge-fill').style.strokeDashoffset = offset;

    // Throttle Bar
    document.getElementById('throttle-fill').style.width = state.throttle + '%';

    // Stats Panel
    document.getElementById('top-speed').innerText = state.topSpeed;
    document.getElementById('hills-climbed').innerText = state.hillsClimbed;
    document.getElementById('best-distance').innerText = Math.floor(state.bestDist);

    // Time
    const elapsed = Math.floor((Date.now() - state.startTime) / 1000);
    const m = Math.floor(elapsed / 60);
    const s = elapsed % 60;
    document.getElementById('game-time').innerText = `${m}:${s.toString().padStart(2, '0')}`;

    // Slope
    const currentSlope = Math.atan2(W.getY(C.x - 10) - W.getY(C.x + 10), 20);
    const deg = Math.round(currentSlope * (180 / Math.PI));
    document.getElementById('slope-value').innerText = deg + "°";
    document.getElementById('slope-arrow').style.transform = `rotate(${-deg}deg)`;
}

function endGame() {
    state.gameRunning = false;
    document.getElementById('game-over-overlay').classList.remove('hidden');
    const dist = Math.floor(state.distance);
    document.getElementById('final-score').innerText = dist;

    // Save Best
    if (dist > state.bestDist) {
        state.bestDist = dist;
        localStorage.setItem('hgr_best', dist);
    }
}

function startGame() {
    state.gameRunning = true;
    state.fuel = 100;
    state.distance = 0;
    state.coins = 0;
    state.velocity = 0;

    state.startTime = Date.now();
    state.topSpeed = 0;
    state.hillsClimbed = 0;

    W = new World(); C = new Car(W);
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('game-over-overlay').classList.add('hidden');

    requestAnimationFrame(gameLoop);
}

// ==================== EVENTS ====================
window.onload = () => {
    // Resize
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;

    // Buttons
    document.getElementById('camera-toggle').onclick = () => {
        if (!state.cameraActive) setupCamera();
    };
    document.getElementById('start-btn').onclick = startGame;
    document.getElementById('restart-btn').onclick = startGame;

    // Keyboard (Up/Space)
    window.onkeydown = (e) => {
        if (e.code === 'ArrowUp' || e.code === 'Space') updateThrottle('KEY', 100);
    };
    window.onkeyup = (e) => {
        if (e.code === 'ArrowUp' || e.code === 'Space') updateThrottle('KEY', 0);
        state.inputSource = 'NONE';
    };

    // Mouse
    canvas.onmousedown = () => updateThrottle('MOUSE', 100);
    canvas.onmouseup = () => { updateThrottle('MOUSE', 0); state.inputSource = 'NONE'; };

    console.log("System V9 Ready.");
};
