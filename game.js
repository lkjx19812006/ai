const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const statusEl = document.getElementById("status");
const leftCountEl = document.getElementById("leftCount");
const totalCountEl = document.getElementById("totalCount");

const state = {
  worldW: 36,
  worldH: 36,
  tile: 32,
  camera: { x: 18, y: 18 },
  player: {
    x: 18,
    y: 18,
    r: 0.42,
    speed: 4.2,
    dashSpeed: 7.6,
  },
  grass: [],
  cutCount: 0,
  totalGrass: 0,
  won: false,
  wind: 0,
  time: 0,
};

const keys = new Set();

function seedGrass() {
  const density = 0.58;
  for (let y = 0; y < state.worldH; y += 1) {
    for (let x = 0; x < state.worldW; x += 1) {
      const edge = x === 0 || y === 0 || x === state.worldW - 1 || y === state.worldH - 1;
      if (edge) continue;
      if (Math.random() < density) {
        state.grass.push({
          x: x + (Math.random() - 0.5) * 0.36,
          y: y + (Math.random() - 0.5) * 0.36,
          phase: Math.random() * Math.PI * 2,
          cut: false,
        });
      }
    }
  }
  state.totalGrass = state.grass.length;
  leftCountEl.textContent = String(state.totalGrass);
  totalCountEl.textContent = String(state.totalGrass);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function update(dt) {
  state.time += dt;
  state.wind = Math.sin(state.time * 1.8) * 0.15;

  let mx = 0;
  let my = 0;

  if (keys.has("arrowup") || keys.has("w")) my -= 1;
  if (keys.has("arrowdown") || keys.has("s")) my += 1;
  if (keys.has("arrowleft") || keys.has("a")) mx -= 1;
  if (keys.has("arrowright") || keys.has("d")) mx += 1;

  const len = Math.hypot(mx, my) || 1;
  mx /= len;
  my /= len;

  const isDash = keys.has(" ");
  const speed = isDash ? state.player.dashSpeed : state.player.speed;

  state.player.x = clamp(state.player.x + mx * speed * dt, 1, state.worldW - 2);
  state.player.y = clamp(state.player.y + my * speed * dt, 1, state.worldH - 2);

  state.camera.x += (state.player.x - state.camera.x) * 0.08;
  state.camera.y += (state.player.y - state.camera.y) * 0.08;

  if (!state.won) {
    let thisFrameCuts = 0;
    for (const g of state.grass) {
      if (g.cut) continue;
      const d = Math.hypot(g.x - state.player.x, g.y - state.player.y);
      if (d < 0.85) {
        g.cut = true;
        thisFrameCuts += 1;
      }
    }
    if (thisFrameCuts > 0) {
      state.cutCount += thisFrameCuts;
      const left = state.totalGrass - state.cutCount;
      leftCountEl.textContent = String(left);
      statusEl.textContent = `唰唰唰！本次割掉 ${thisFrameCuts} 丛`; 
      if (left <= 0) {
        state.won = true;
        statusEl.textContent = "全部割完，草坪焕然一新！🎉 按 R 重新开始";
      }
    } else if (!state.won) {
      statusEl.textContent = isDash ? "冲刺中！割草效率提升" : "开始割草吧 🌿";
    }
  }
}

function worldToScreen(x, y) {
  const relX = x - state.camera.x;
  const relY = y - state.camera.y;
  const sx = canvas.width * 0.5 + (relX - relY) * state.tile;
  const sy = canvas.height * 0.22 + (relX + relY) * state.tile * 0.5;
  return { x: sx, y: sy };
}

function drawGround() {
  const radius = 14;
  for (let y = Math.floor(state.camera.y - radius); y <= Math.ceil(state.camera.y + radius); y += 1) {
    for (let x = Math.floor(state.camera.x - radius); x <= Math.ceil(state.camera.x + radius); x += 1) {
      if (x < 0 || y < 0 || x >= state.worldW || y >= state.worldH) continue;
      const p = worldToScreen(x, y);
      const pR = worldToScreen(x + 1, y);
      const pB = worldToScreen(x, y + 1);
      const pBR = worldToScreen(x + 1, y + 1);

      const hue = ((x + y) % 2 === 0) ? "#2f5b3f" : "#2b543a";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.lineTo(pBR.x, pBR.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.closePath();
      ctx.fillStyle = hue;
      ctx.fill();
    }
  }
}

function drawGrass() {
  const drawList = [];
  for (const g of state.grass) {
    const p = worldToScreen(g.x, g.y);
    drawList.push({ ...g, sx: p.x, sy: p.y, depth: g.x + g.y });
  }
  drawList.sort((a, b) => a.depth - b.depth);

  for (const g of drawList) {
    if (g.sx < -40 || g.sx > canvas.width + 40 || g.sy < -40 || g.sy > canvas.height + 60) continue;

    if (!g.cut) {
      const sway = Math.sin(state.time * 3 + g.phase) * 4 + state.wind * 8;
      const h = 17;
      ctx.strokeStyle = "#9af58f";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(g.sx, g.sy + 2);
      ctx.lineTo(g.sx - 5 + sway * 0.18, g.sy - h);
      ctx.lineTo(g.sx + 2 + sway * 0.15, g.sy - h + 4);
      ctx.lineTo(g.sx + 6 + sway * 0.18, g.sy - h + 1);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#8e9f5a";
      ctx.fillRect(g.sx - 5, g.sy + 1, 10, 2);
    }
  }
}

function drawPlayer() {
  const p = worldToScreen(state.player.x, state.player.y);
  const bob = Math.sin(state.time * 8) * 2;
  ctx.fillStyle = "#2d9cf5";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 22 + bob, 14, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#e6f6ff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + 5, p.y - 18 + bob);
  ctx.lineTo(p.x + 20, p.y - 31 + bob);
  ctx.stroke();

  ctx.fillStyle = "#1d2c3c";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 6, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#263744");
  sky.addColorStop(0.45, "#1e2f35");
  sky.addColorStop(1, "#182a22");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawGround();
  drawGrass();
  drawPlayer();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.03);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    e.preventDefault();
  }

  if (key === "r") {
    restart();
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.key.toLowerCase());
});

function restart() {
  state.grass = [];
  state.cutCount = 0;
  state.totalGrass = 0;
  state.won = false;
  state.player.x = 18;
  state.player.y = 18;
  state.camera.x = 18;
  state.camera.y = 18;
  statusEl.textContent = "重新开始，冲呀！";
  seedGrass();
}

seedGrass();
requestAnimationFrame(loop);
