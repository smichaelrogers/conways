const canvas = document.getElementById('gridCanvas');
const ctx = canvas.getContext('2d', { alpha: false }); // Optimize for no transparency

const width = 512;
const height = 512;
const totalCells = width * height;

// State buffers
let currentGrid = new Uint8Array(totalCells);
let nextGrid = new Uint8Array(totalCells);

// Canvas ImageData for fast rendering
const imageData = ctx.createImageData(width, height);
// Initialize alpha channel to 255 (opaque)
for (let i = 3; i < imageData.data.length; i += 4) {
    imageData.data[i] = 255;
}

// Control State
let isRunning = false;
let animationId = null;
let lastFrameTime = 0;
let targetFPS = 30;

let generation = 0;
let liveCells = 0;

// Automata Rules: standard is B3/S23
// Using boolean arrays for O(1) lookup
let bornRule = new Array(9).fill(false);
let surviveRule = new Array(9).fill(false);

// Initialize standard rules
bornRule[3] = true;
surviveRule[2] = true;
surviveRule[3] = true;

// UI Elements
const playPauseBtn = document.getElementById('playPauseBtn');
const stepBtn = document.getElementById('stepBtn');
const resetBtn = document.getElementById('resetBtn');
const randomizeBtn = document.getElementById('randomizeBtn');
const speedSlider = document.getElementById('speedSlider');
const speedValue = document.getElementById('speedValue');
const generationCount = document.getElementById('generationCount');
const liveCellsCount = document.getElementById('liveCellsCount');

const bornInput = document.getElementById('bornRule');
const surviveInput = document.getElementById('surviveRule');
const applyRulesBtn = document.getElementById('applyRulesBtn');
const ruleError = document.getElementById('ruleError');

// --- Core Logic ---

function getIndex(x, y) {
    return y * width + x;
}

function computeNextGeneration() {
    liveCells = 0;
    
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            let neighbors = 0;
            
            // Loop through 3x3 neighborhood, using toroidal wrapping
            for (let dy = -1; dy <= 1; dy++) {
                let ny = y + dy;
                if (ny < 0) ny = height - 1;
                else if (ny >= height) ny = 0;
                
                let rowOffset = ny * width;
                
                for (let dx = -1; dx <= 1; dx++) {
                    if (dx === 0 && dy === 0) continue;
                    
                    let nx = x + dx;
                    if (nx < 0) nx = width - 1;
                    else if (nx >= width) nx = 0;
                    
                    if (currentGrid[rowOffset + nx]) {
                        neighbors++;
                    }
                }
            }
            
            const idx = getIndex(x, y);
            const isAlive = currentGrid[idx] === 1;
            
            if (isAlive) {
                if (surviveRule[neighbors]) {
                    nextGrid[idx] = 1;
                    liveCells++;
                } else {
                    nextGrid[idx] = 0;
                }
            } else {
                if (bornRule[neighbors]) {
                    nextGrid[idx] = 1;
                    liveCells++;
                } else {
                    nextGrid[idx] = 0;
                }
            }
        }
    }
    
    // Swap buffers
    let temp = currentGrid;
    currentGrid = nextGrid;
    nextGrid = temp;
    
    generation++;
}

function render() {
    const data = imageData.data;
    const len = totalCells;
    
    // Vibrant Neon Accent: #38bdf8 -> rgb(56, 189, 248)
    // Dark bg: #000000
    
    let aliveColorR = 56, aliveColorG = 189, aliveColorB = 248;
    let deadColor = 0;
    
    for (let i = 0; i < len; i++) {
        const isAlive = currentGrid[i];
        const offset = i * 4;
        
        if (isAlive) {
            data[offset]     = aliveColorR; // R
            data[offset + 1] = aliveColorG; // G
            data[offset + 2] = aliveColorB; // B
            // Alpha is already 255
        } else {
            data[offset]     = deadColor;
            data[offset + 1] = deadColor;
            data[offset + 2] = deadColor;
        }
    }
    
    ctx.putImageData(imageData, 0, 0);
    
    generationCount.textContent = generation;
    liveCellsCount.textContent = liveCells;
}

function gameLoop(timestamp) {
    if (!isRunning) return;
    
    if (timestamp - lastFrameTime >= 1000 / targetFPS) {
        computeNextGeneration();
        render();
        lastFrameTime = timestamp;
    }
    
    animationId = requestAnimationFrame(gameLoop);
}

// --- Controls ---

function togglePlay() {
    isRunning = !isRunning;
    if (isRunning) {
        playPauseBtn.textContent = 'Pause';
        playPauseBtn.style.backgroundColor = 'var(--btn-danger)';
        playPauseBtn.style.color = '#fff';
        lastFrameTime = performance.now();
        animationId = requestAnimationFrame(gameLoop);
    } else {
        playPauseBtn.textContent = 'Start';
        playPauseBtn.style.backgroundColor = 'var(--btn-primary)';
        playPauseBtn.style.color = '#0f172a';
        if (animationId) cancelAnimationFrame(animationId);
    }
}

playPauseBtn.addEventListener('click', togglePlay);

stepBtn.addEventListener('click', () => {
    if (isRunning) togglePlay();
    computeNextGeneration();
    render();
});

resetBtn.addEventListener('click', () => {
    if (isRunning) togglePlay();
    currentGrid.fill(0);
    nextGrid.fill(0);
    generation = 0;
    liveCells = 0;
    render();
});

randomizeBtn.addEventListener('click', () => {
    if (isRunning) togglePlay();
    liveCells = 0;
    for (let i = 0; i < totalCells; i++) {
        const alive = Math.random() < 0.2 ? 1 : 0;
        currentGrid[i] = alive;
        if (alive) liveCells++;
    }
    generation = 0;
    render();
});

speedSlider.addEventListener('input', (e) => {
    targetFPS = parseInt(e.target.value);
    speedValue.textContent = `${targetFPS} FPS`;
});

applyRulesBtn.addEventListener('click', () => {
    const bStr = bornInput.value.trim();
    const sStr = surviveInput.value.trim();
    
    const bValid = /^[0-8]*$/.test(bStr);
    const sValid = /^[0-8]*$/.test(sStr);
    
    if (!bValid || !sValid) {
        ruleError.textContent = "Rules must contain only digits 0-8.";
        return;
    }
    
    ruleError.textContent = "";
    
    bornRule.fill(false);
    for (let char of bStr) {
        bornRule[parseInt(char)] = true;
    }
    
    surviveRule.fill(false);
    for (let char of sStr) {
        surviveRule[parseInt(char)] = true;
    }
});

// --- Mouse Interaction ---

let isDrawing = false;
let isErasing = false;

function handleMouse(e) {
    if (!isDrawing && !isErasing) return;
    
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    // Exact pixel coordinates on the 512x512 canvas
    const cx = Math.floor((e.clientX - rect.left) * scaleX);
    const cy = Math.floor((e.clientY - rect.top) * scaleY);
    
    if (cx >= 0 && cx < width && cy >= 0 && cy < height) {
        // Draw a small 3x3 brush for easier drawing
        for(let dy=-1; dy<=1; dy++) {
            for(let dx=-1; dx<=1; dx++) {
                const nx = cx + dx;
                const ny = cy + dy;
                if(nx >= 0 && nx < width && ny >= 0 && ny < height) {
                    const idx = getIndex(nx, ny);
                    if (isDrawing && currentGrid[idx] === 0) {
                        currentGrid[idx] = 1;
                        liveCells++;
                    } else if (isErasing && currentGrid[idx] === 1) {
                        currentGrid[idx] = 0;
                        liveCells--;
                    }
                }
            }
        }
        render();
    }
}

canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) isDrawing = true;       // Left click
    else if (e.button === 2) isErasing = true;  // Right click
    handleMouse(e);
});

canvas.addEventListener('mousemove', handleMouse);

window.addEventListener('mouseup', () => {
    isDrawing = false;
    isErasing = false;
});

canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault(); // Prevent context menu on right click to allow erasing
});

// Initial Render
randomizeBtn.click();
