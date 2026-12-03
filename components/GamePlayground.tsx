"use client";
import React, { useState, useEffect, useRef, useCallback, JSX } from "react";
import { RotateCcw, Play, Sparkles, Crosshair, Trophy } from "lucide-react";

interface GamePlaygroundProps {
  isDarkTheme: boolean;
}

type GameId = "orbit" | "sentinel";

interface OrbitLevel {
  name: string;
  start: { x: number; y: number };
  goal: { x: number; y: number; r: number };
  wells: { x: number; y: number; mass: number; r: number }[];
  obstacles: { x: number; y: number; w: number; h: number; vy?: number; range?: number }[];
}

interface SentinelSeeker {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  collisionCooldown: number;
}

interface LeaderboardEntry {
  player_name: string;
  score: number;
  played_at: string;
}

const SENTINEL_BEST_SCORE_KEY = "jenil_sentinel_best_v2";

function getSentinelEdgeSpawn(
  width: number,
  height: number,
  edge = Math.floor(Math.random() * 4)
): { x: number; y: number } {
  const inset = 22;
  const randomX = inset + Math.random() * Math.max(1, width - inset * 2);
  const randomY = inset + Math.random() * Math.max(1, height - inset * 2);

  if (edge === 0) return { x: inset, y: randomY };
  if (edge === 1) return { x: width - inset, y: randomY };
  if (edge === 2) return { x: randomX, y: inset };
  return { x: randomX, y: height - inset };
}

const ORBIT_LEVELS: OrbitLevel[] = [
  {
    name: "01 / Orbital Intro",
    start: { x: 0.14, y: 0.5 },
    goal: { x: 0.86, y: 0.5, r: 20 },
    wells: [{ x: 0.5, y: 0.5, mass: 2600, r: 16 }],
    obstacles: [],
  },
  {
    name: "02 / Twin Wells",
    start: { x: 0.12, y: 0.72 },
    goal: { x: 0.88, y: 0.28, r: 20 },
    wells: [
      { x: 0.4, y: 0.35, mass: 2400, r: 15 },
      { x: 0.62, y: 0.68, mass: 2400, r: 15 },
    ],
    obstacles: [{ x: 0.5, y: 0.5, w: 12, h: 90 }],
  },
  {
    name: "03 / Moving Gate",
    start: { x: 0.12, y: 0.5 },
    goal: { x: 0.88, y: 0.5, r: 18 },
    wells: [{ x: 0.35, y: 0.28, mass: 2100, r: 14 }],
    obstacles: [{ x: 0.64, y: 0.5, w: 12, h: 110, vy: 1.8, range: 0.28 }],
  },
  {
    name: "04 / Slingshot Loop",
    start: { x: 0.14, y: 0.25 },
    goal: { x: 0.86, y: 0.75, r: 18 },
    wells: [
      { x: 0.5, y: 0.5, mass: 3400, r: 18 },
      { x: 0.72, y: 0.28, mass: -1800, r: 13 },
    ],
    obstacles: [{ x: 0.36, y: 0.68, w: 12, h: 95 }],
  },
];

function drawArenaGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  isDarkTheme: boolean
) {
  const step = 30;
  const alpha = isDarkTheme ? 0.22 : 0.24;
  const palette = [
    `rgba(14, 165, 233, ${alpha})`,  // sky
    `rgba(168, 85, 247, ${alpha})`,  // violet
    `rgba(16, 185, 129, ${alpha})`,  // emerald
    `rgba(245, 158, 11, ${alpha})`,  // amber
  ];
  let idx = 0;
  for (let x = step; x < width; x += step) {
    for (let y = step; y < height; y += step) {
      ctx.fillStyle = palette[idx % palette.length];
      ctx.fillRect(x, y, 1.6, 1.6);
      idx++;
    }
  }
}

/* ------------------------------------------
   GAME 1: ZERO-G ORBIT (Clean Flat UI + 60/120fps)
------------------------------------------- */

function ZeroGOrbit({ isDarkTheme }: { isDarkTheme: boolean }): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shotsDomRef = useRef<HTMLSpanElement | null>(null);

  const [levelIdx, setLevelIdx] = useState(0);
  const [wonShots, setWonShots] = useState(0);
  const [won, setWon] = useState(false);

  const stateRef = useRef({
    orb: { x: 0, y: 0, vx: 0, vy: 0, active: false },
    drag: { active: false, x: 0, y: 0 },
    trail: [] as { x: number; y: number }[],
    bursts: [] as { x: number; y: number; r: number; alpha: number; color: string }[],
    time: 0,
    shots: 0,
    won: false,
  });

  const resetOrb = (lvlIndex: number, width: number, height: number) => {
    const lvl = ORBIT_LEVELS[lvlIndex];
    stateRef.current.orb = {
      x: lvl.start.x * width,
      y: lvl.start.y * height,
      vx: 0,
      vy: 0,
      active: false,
    };
    stateRef.current.trail = [];
    stateRef.current.drag.active = false;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = canvas.clientWidth;
    let height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    stateRef.current.won = false;
    stateRef.current.shots = 0;
    if (shotsDomRef.current) shotsDomRef.current.textContent = "0";
    resetOrb(levelIdx, width, height);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      resetOrb(levelIdx, width, height);
    };
    window.addEventListener("resize", handleResize);

    let rafId = 0;
    let lastTime = performance.now();
    const lvl = ORBIT_LEVELS[levelIdx];

    const stepPhysics = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      dt: number
    ) => {
      let ax = 0;
      let ay = 0;
      for (const w of lvl.wells) {
        const wx = w.x * width;
        const wy = w.y * height;
        const dx = wx - x;
        const dy = wy - y;
        const distSq = Math.max(450, dx * dx + dy * dy);
        const dist = Math.sqrt(distSq);
        const force = (w.mass / distSq) * dt;
        ax += (dx / dist) * force;
        ay += (dy / dist) * force;
      }
      const nvx = vx + ax;
      const nvy = vy + ay;
      return { x: x + nvx * dt, y: y + nvy * dt, vx: nvx, vy: nvy };
    };

    const render = (now: number) => {
      const dt = Math.min(2.2, Math.max(0.25, (now - lastTime) / 16.667));
      lastTime = now;

      const s = stateRef.current;
      s.time += dt;
      ctx.clearRect(0, 0, width, height);
      drawArenaGrid(ctx, width, height, isDarkTheme);

      const goalX = lvl.goal.x * width;
      const goalY = lvl.goal.y * height;

      // Draw crisp flat gravity wells
      for (const w of lvl.wells) {
        const wx = w.x * width;
        const wy = w.y * height;
        const isRepulsor = w.mass < 0;
        const colorRgb = isRepulsor ? "244, 63, 94" : "14, 165, 233";

        ctx.beginPath();
        ctx.arc(wx, wy, w.r + Math.sin(s.time * 0.05) * 1.8, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${colorRgb}, 0.65)`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(wx, wy, w.r * 2.1, 0, Math.PI * 2);
        ctx.setLineDash([3, 5]);
        ctx.strokeStyle = `rgba(${colorRgb}, 0.25)`;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(wx, wy, 4, 0, Math.PI * 2);
        ctx.fillStyle = `rgb(${colorRgb})`;
        ctx.fill();
      }

      // Compute & draw obstacles
      const activeObstacles = lvl.obstacles.map((ob) => {
        const oy = ob.vy
          ? (ob.y + Math.sin(s.time * 0.028 * ob.vy) * (ob.range || 0.2)) * height
          : ob.y * height;
        const ox = ob.x * width;
        return { x: ox - ob.w / 2, y: oy - ob.h / 2, w: ob.w, h: ob.h };
      });

      for (const ob of activeObstacles) {
        ctx.fillStyle = isDarkTheme ? "rgba(245, 158, 11, 0.18)" : "rgba(245, 158, 11, 0.2)";
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(ob.x, ob.y, ob.w, ob.h, 3);
        ctx.fill();
        ctx.stroke();
      }

      // Draw Emerald Goal Portal
      ctx.beginPath();
      ctx.arc(goalX, goalY, lvl.goal.r + Math.sin(s.time * 0.08) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(goalX, goalY, lvl.goal.r * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = "#10b981";
      ctx.fill();

      // Trajectory preview while dragging
      if (s.drag.active && !s.orb.active) {
        const launchVx = (s.orb.x - s.drag.x) * 0.11;
        const launchVy = (s.orb.y - s.drag.y) * 0.11;

        ctx.beginPath();
        ctx.moveTo(s.orb.x, s.orb.y);
        ctx.lineTo(s.drag.x, s.drag.y);
        ctx.strokeStyle = "#0ea5e9";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        let px = s.orb.x;
        let py = s.orb.y;
        let pvx = launchVx;
        let pvy = launchVy;
        for (let step = 0; step < 34; step++) {
          const next = stepPhysics(px, py, pvx, pvy, 1);
          px = next.x;
          py = next.y;
          pvx = next.vx;
          pvy = next.vy;
          if (step % 2 === 0) {
            ctx.beginPath();
            ctx.arc(px, py, 1.8, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(14, 165, 233, ${0.8 - step * 0.02})`;
            ctx.fill();
          }
        }
      }

      // Step active orb
      if (s.orb.active && !s.won) {
        const next = stepPhysics(s.orb.x, s.orb.y, s.orb.vx, s.orb.vy, dt);
        s.orb.x = next.x;
        s.orb.y = next.y;
        s.orb.vx = next.vx;
        s.orb.vy = next.vy;

        s.trail.push({ x: s.orb.x, y: s.orb.y });
        if (s.trail.length > 24) s.trail.shift();

        if (Math.hypot(s.orb.x - goalX, s.orb.y - goalY) < lvl.goal.r + 6) {
          s.bursts.push({ x: goalX, y: goalY, r: 8, alpha: 1, color: "16, 185, 129" });
          s.orb.active = false;
          s.won = true;
          setWonShots(s.shots);
          setWon(true);
        }

        const hitObstacle = activeObstacles.some(
          (ob) =>
            s.orb.x + 6 > ob.x &&
            s.orb.x - 6 < ob.x + ob.w &&
            s.orb.y + 6 > ob.y &&
            s.orb.y - 6 < ob.y + ob.h
        );
        const outOfBounds =
          s.orb.x < -20 || s.orb.x > width + 20 || s.orb.y < -20 || s.orb.y > height + 20;

        if (hitObstacle || outOfBounds) {
          s.bursts.push({ x: s.orb.x, y: s.orb.y, r: 4, alpha: 0.9, color: "244, 63, 94" });
          resetOrb(levelIdx, width, height);
        }
      }

      // Draw Flat Ribbon Trail
      for (let i = 0; i < s.trail.length; i++) {
        const pt = s.trail[i];
        const ratio = i / s.trail.length;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ratio * 4.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(14, 165, 233, ${ratio * 0.6})`;
        ctx.fill();
      }

      // Draw Orb
      if (!s.won) {
        ctx.beginPath();
        ctx.arc(s.orb.x, s.orb.y, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = isDarkTheme ? "#ffffff" : "#18181b";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#0ea5e9";
        ctx.stroke();
      }

      // Draw Bursts
      for (let i = s.bursts.length - 1; i >= 0; i--) {
        const b = s.bursts[i];
        b.r += 3.8 * dt;
        b.alpha *= Math.pow(0.92, dt);
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${b.color}, ${b.alpha})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        if (b.alpha < 0.02) s.bursts.splice(i, 1);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, [levelIdx, isDarkTheme]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    if (stateRef.current.won || stateRef.current.orb.active) return;
    const pos = getPointerPos(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    stateRef.current.drag = { active: true, x: pos.x, y: pos.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stateRef.current.drag.active) return;
    const pos = getPointerPos(e);
    stateRef.current.drag.x = pos.x;
    stateRef.current.drag.y = pos.y;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stateRef.current.drag.active) return;
    const s = stateRef.current;
    const dx = s.orb.x - s.drag.x;
    const dy = s.orb.y - s.drag.y;
    s.drag.active = false;
    if (Math.hypot(dx, dy) > 8) {
      s.orb.vx = dx * 0.11;
      s.orb.vy = dy * 0.11;
      s.orb.active = true;
      s.shots += 1;
      if (shotsDomRef.current) shotsDomRef.current.textContent = String(s.shots);
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleNextLevel = () => {
    setWon(false);
    setLevelIdx((prev) => (prev + 1) % ORBIT_LEVELS.length);
  };

  const handleReset = () => {
    const canvas = canvasRef.current;
    stateRef.current.won = false;
    stateRef.current.shots = 0;
    if (shotsDomRef.current) shotsDomRef.current.textContent = "0";
    setWon(false);
    if (canvas) {
      resetOrb(levelIdx, canvas.clientWidth, canvas.clientHeight);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-500 font-medium">
            {ORBIT_LEVELS[levelIdx].name}
          </span>
          <span
            className={`px-2.5 py-1 rounded-md border ${
              isDarkTheme
                ? "border-zinc-800 text-zinc-300 bg-zinc-900"
                : "border-zinc-200 text-zinc-700 bg-zinc-50"
            }`}
          >
            SHOTS: <span ref={shotsDomRef}>0</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] sm:text-xs text-zinc-500">
            Drag to slingshot into portal
          </span>
          <button
            onClick={handleReset}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-colors cursor-pointer ${
              isDarkTheme
                ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white hover:border-zinc-700"
                : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:text-zinc-950 hover:border-zinc-300"
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div
        className={`relative w-full h-64 sm:h-80 rounded-xl overflow-hidden border-2 touch-none ${
          isDarkTheme
            ? "border-sky-500/35 bg-[#0b1224]"
            : "border-sky-500/40 bg-[#eef6ff]"
        }`}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full h-full block cursor-crosshair"
        />

        {won && (
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center gap-3 backdrop-blur-xs ${
              isDarkTheme ? "bg-zinc-950/85" : "bg-white/85"
            }`}
          >
            <div className="text-xs font-mono uppercase tracking-widest text-emerald-500">
              Portal Reached
            </div>
            <div className="text-lg font-semibold">
              Completed in {wonShots} {wonShots === 1 ? "shot" : "shots"}
            </div>
            <button
              onClick={handleNextLevel}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-mono uppercase tracking-wider bg-emerald-500 hover:bg-emerald-600 text-white transition-colors cursor-pointer"
            >
              <Play className="w-3 h-3" />
              <span>
                {levelIdx + 1 < ORBIT_LEVELS.length ? "Next Level" : "Play Again"}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------
   GAME 2: SENTINEL DODGE (Clean Flat UI + 60/120fps)
------------------------------------------- */

function SentinelDodge({ isDarkTheme }: { isDarkTheme: boolean }): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scoreDomRef = useRef<HTMLSpanElement | null>(null);
  const bestDomRef = useRef<HTMLSpanElement | null>(null);

  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const [isNamePromptOpen, setIsNamePromptOpen] = useState(false);
  const [playerNameInput, setPlayerNameInput] = useState("");
  const [nameError, setNameError] = useState("");
  const [activePlayerName, setActivePlayerName] = useState("");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardStatus, setLeaderboardStatus] = useState<
    "loading" | "ready" | "offline"
  >("loading");
  const [scoreSaveStatus, setScoreSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [scoreSaveError, setScoreSaveError] = useState("");
  const [bestScore, setBestScore] = useState(() => {
    if (typeof window === "undefined") return 0;
    try {
      return Number(localStorage.getItem(SENTINEL_BEST_SCORE_KEY)) || 0;
    } catch {
      return 0;
    }
  });

  const gameRef = useRef({
    player: { x: 150, y: 150, tx: 150, ty: 150, vx: 0, vy: 0, dashCd: 0 },
    trail: [] as { x: number; y: number }[],
    seekers: [] as SentinelSeeker[],
    sparks: [] as { x: number; y: number; vx: number; vy: number; alpha: number; color: string }[],
    popups: [] as { x: number; y: number; text: string; alpha: number }[],
    playerName: "",
    timeAcc: 0,
    spawnAcc: 0,
    score: 0,
    running: false,
    gameOver: false,
  });

  const loadLeaderboard = useCallback(async () => {
    setLeaderboardStatus("loading");
    try {
      const response = await fetch("/api/sentinel-leaderboard", {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Leaderboard unavailable");
      const entries = (await response.json()) as LeaderboardEntry[];
      setLeaderboard(entries);
      setLeaderboardStatus("ready");
    } catch {
      setLeaderboardStatus("offline");
    }
  }, []);

  const submitScore = useCallback(
    async (playerName: string, score: number) => {
      setScoreSaveStatus("saving");
      setScoreSaveError("");
      try {
        const response = await fetch("/api/sentinel-leaderboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ playerName, score }),
        });
        const result = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        if (!response.ok) {
          throw new Error(result?.error ?? "Could not save score.");
        }
        await loadLeaderboard();
        setScoreSaveStatus("saved");
      } catch (error) {
        setScoreSaveStatus("error");
        setScoreSaveError(
          error instanceof Error ? error.message : "Could not save score."
        );
      }
    },
    [loadLeaderboard]
  );

  useEffect(() => {
    const loadTimer = window.setTimeout(() => {
      void loadLeaderboard();
    }, 0);
    return () => window.clearTimeout(loadTimer);
  }, [loadLeaderboard]);

  const openNamePrompt = () => {
    setPlayerNameInput("");
    setNameError("");
    setIsNamePromptOpen(true);
  };

  const startGame = (playerName: string) => {
    const canvas = canvasRef.current;
    const w = canvas ? canvas.clientWidth : 400;
    const h = canvas ? canvas.clientHeight : 300;
    gameRef.current = {
      player: { x: w / 2, y: h / 2, tx: w / 2, ty: h / 2, vx: 0, vy: 0, dashCd: 0 },
      trail: [],
      seekers: [
        { x: 24, y: 24, vx: 0, vy: 0, speed: 2.2, collisionCooldown: 0 },
        { x: w - 24, y: h - 24, vx: 0, vy: 0, speed: 2.3, collisionCooldown: 0 },
      ],
      sparks: [],
      popups: [],
      playerName,
      timeAcc: 0,
      spawnAcc: 0,
      score: 0,
      running: true,
      gameOver: false,
    };
    if (scoreDomRef.current) scoreDomRef.current.textContent = "0";
    setScoreSaveStatus("idle");
    setScoreSaveError("");
    setGameOver(false);
    setRunning(true);
  };

  const handleNameSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const playerName = playerNameInput.trim().replace(/\s+/g, " ");
    if (playerName.length < 2) {
      setNameError("At least 2 characters ka name likho.");
      return;
    }
    setActivePlayerName(playerName);
    setIsNamePromptOpen(false);
    startGame(playerName);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = canvas.clientWidth;
    let height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    window.addEventListener("resize", handleResize);

    let rafId = 0;
    let lastTime = performance.now();
    const sparkPalette = ["14, 165, 233", "16, 185, 129", "245, 158, 11", "244, 63, 94"];

    const render = (now: number) => {
      const dt = Math.min(2.2, Math.max(0.25, (now - lastTime) / 16.667));
      lastTime = now;

      const g = gameRef.current;
      ctx.clearRect(0, 0, width, height);
      drawArenaGrid(ctx, width, height, isDarkTheme);

      if (g.running && !g.gameOver) {
        g.timeAcc += dt;
        g.spawnAcc += dt;

        if (g.timeAcc >= 6) {
          g.timeAcc -= 6;
          g.score += 1;
          if (scoreDomRef.current) scoreDomRef.current.textContent = String(g.score);
        }

        if (g.spawnAcc >= 300 && g.seekers.length < 7) {
          g.spawnAcc = 0;
          const spawn = getSentinelEdgeSpawn(width, height);
          g.seekers.push({
            ...spawn,
            vx: 0,
            vy: 0,
            speed: 2.1 + Math.min(1.4, g.seekers.length * 0.18),
            collisionCooldown: 0,
          });
        }

        const prevX = g.player.x;
        const prevY = g.player.y;
        const follow = 1 - Math.pow(0.76, dt);
        g.player.x += (g.player.tx - g.player.x) * follow;
        g.player.y += (g.player.ty - g.player.y) * follow;
        g.player.vx = (g.player.x - prevX) / dt;
        g.player.vy = (g.player.y - prevY) / dt;
        if (g.player.dashCd > 0) g.player.dashCd = Math.max(0, g.player.dashCd - dt);

        g.trail.push({ x: g.player.x, y: g.player.y });
        if (g.trail.length > 14) g.trail.shift();

        const steerLerp = 1 - Math.pow(0.93, dt);
        for (let i = 0; i < g.seekers.length; i++) {
          const s = g.seekers[i];
          if (s.collisionCooldown > 0) {
            s.collisionCooldown = Math.max(0, s.collisionCooldown - dt);
          }
          const predictX = Math.max(10, Math.min(width - 10, g.player.x + g.player.vx * 11));
          const predictY = Math.max(10, Math.min(height - 10, g.player.y + g.player.vy * 11));

          const dx = predictX - s.x;
          const dy = predictY - s.y;
          const dist = Math.hypot(dx, dy) || 1;

          s.vx += ((dx / dist) * s.speed - s.vx) * steerLerp;
          s.vy += ((dy / dist) * s.speed - s.vy) * steerLerp;
          s.x += s.vx * dt;
          s.y += s.vy * dt;

          ctx.beginPath();
          ctx.setLineDash([3, 5]);
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(predictX, predictY);
          ctx.strokeStyle = "rgba(244, 63, 94, 0.25)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.setLineDash([]);

          if (Math.hypot(s.x - g.player.x, s.y - g.player.y) < 13) {
            g.gameOver = true;
            g.running = false;
            setFinalScore(g.score);
            setGameOver(true);
            setRunning(false);
            if (g.playerName) {
              void submitScore(g.playerName, g.score);
            }
            setBestScore((prev) => {
              const nextBest = Math.max(prev, g.score);
              if (bestDomRef.current) bestDomRef.current.textContent = String(nextBest);
              try {
                localStorage.setItem(SENTINEL_BEST_SCORE_KEY, String(nextBest));
              } catch {
                // ignore
              }
              return nextBest;
            });
            break;
          }
        }

        for (let i = 0; i < g.seekers.length; i++) {
          for (let j = i + 1; j < g.seekers.length; j++) {
            const a = g.seekers[i];
            const b = g.seekers[j];
            if (
              a.collisionCooldown <= 0 &&
              b.collisionCooldown <= 0 &&
              Math.hypot(a.x - b.x, a.y - b.y) < 15
            ) {
              g.score += 25;
              if (scoreDomRef.current) scoreDomRef.current.textContent = String(g.score);
              g.popups.push({ x: a.x, y: a.y - 8, text: "+25", alpha: 1 });
              for (let k = 0; k < 14; k++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 1.6 + Math.random() * 2.8;
                g.sparks.push({
                  x: a.x,
                  y: a.y,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  alpha: 1,
                  color: sparkPalette[k % sparkPalette.length],
                });
              }
              // Give each seeker a different edge and a brief grace period.
              // Without this, an overlapping pair was reset into the same two
              // predictable corners and awarded points again every frame.
              const firstEdge = Math.floor(Math.random() * 4);
              const aSpawn = getSentinelEdgeSpawn(width, height, firstEdge);
              const bSpawn = getSentinelEdgeSpawn(width, height, (firstEdge + 2) % 4);
              Object.assign(a, aSpawn, { vx: 0, vy: 0, collisionCooldown: 42 });
              Object.assign(b, bSpawn, { vx: 0, vy: 0, collisionCooldown: 42 });

              // A safety cap keeps the canvas responsive even if several pairs
              // collide during the same frame.
              if (g.sparks.length > 120) {
                g.sparks.splice(0, g.sparks.length - 120);
              }
            }
          }
        }
      }

      // Draw sparks
      for (let i = g.sparks.length - 1; i >= 0; i--) {
        const sp = g.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.alpha *= Math.pow(0.92, dt);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${sp.color}, ${sp.alpha})`;
        ctx.fill();
        if (sp.alpha < 0.03) g.sparks.splice(i, 1);
      }

      // Draw "+25" popups
      for (let i = g.popups.length - 1; i >= 0; i--) {
        const pop = g.popups[i];
        pop.y -= 0.7 * dt;
        pop.alpha *= Math.pow(0.95, dt);
        ctx.font = "600 12px monospace";
        ctx.fillStyle = `rgba(16, 185, 129, ${pop.alpha})`;
        ctx.fillText(pop.text, pop.x - 12, pop.y);
        if (pop.alpha < 0.04) g.popups.splice(i, 1);
      }

      // Draw flat crisp AI Seekers
      for (const s of g.seekers) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = "#f43f5e";
        ctx.fill();
      }

      // Draw Player Trail
      for (let i = 0; i < g.trail.length; i++) {
        const pt = g.trail[i];
        const ratio = i / g.trail.length;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ratio * 4.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(14, 165, 233, ${ratio * 0.45})`;
        ctx.fill();
      }

      // Draw Player & Dash Cooldown Ring
      ctx.beginPath();
      ctx.arc(g.player.x, g.player.y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = "#0ea5e9";
      ctx.fill();

      const readyRatio = 1 - g.player.dashCd / 60;
      ctx.beginPath();
      ctx.arc(
        g.player.x,
        g.player.y,
        12.5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * readyRatio
      );
      ctx.strokeStyle =
        g.player.dashCd <= 0.1 ? "#10b981" : "rgba(161, 161, 170, 0.45)";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, [isDarkTheme, submitScore]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!gameRef.current.running) return;
    const rect = e.currentTarget.getBoundingClientRect();
    gameRef.current.player.tx = Math.max(12, Math.min(rect.width - 12, e.clientX - rect.left));
    gameRef.current.player.ty = Math.max(12, Math.min(rect.height - 12, e.clientY - rect.top));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    const g = gameRef.current;
    if (!g.running) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (g.player.dashCd <= 0.1) {
      const rect = e.currentTarget.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const dx = mx - g.player.x;
      const dy = my - g.player.y;
      const dist = Math.hypot(dx, dy) || 1;
      g.player.tx = Math.max(12, Math.min(rect.width - 12, g.player.x + (dx / dist) * 95));
      g.player.ty = Math.max(12, Math.min(rect.height - 12, g.player.y + (dy / dist) * 95));
      g.player.dashCd = 60;
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="flex items-center gap-2.5">
          <span className="px-2.5 py-1 rounded-md bg-rose-500/15 text-rose-500 font-medium">
            SCORE: <span ref={scoreDomRef}>0</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-500 font-medium">
            <Trophy className="w-3 h-3" />
            BEST: <span ref={bestDomRef}>{bestScore}</span>
          </span>
          {activePlayerName && (
            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-md bg-sky-500/15 text-sky-500 font-medium">
              PLAYER: {activePlayerName}
            </span>
          )}
        </div>
        <span className="text-[11px] sm:text-xs text-zinc-500">
          Move to dodge · Tap to dash · Crash red orbs (+25)
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_12.5rem]">
        <div
          className={`relative w-full h-64 sm:h-80 rounded-xl overflow-hidden border-2 touch-none ${
            isDarkTheme
              ? "border-rose-500/35 bg-[#1a0f1f]"
              : "border-rose-500/40 bg-[#fff1f5]"
          }`}
        >
          <canvas
            ref={canvasRef}
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerDown}
            className={`w-full h-full block ${running ? "cursor-none" : "cursor-pointer"}`}
          />

          {(!running || gameOver) && (
            <div
              className={`absolute inset-0 flex flex-col items-center justify-center gap-3 backdrop-blur-xs ${
                isDarkTheme ? "bg-zinc-950/85" : "bg-white/85"
              }`}
            >
              {gameOver && (
                <div className="space-y-1 text-center">
                  <div className="text-lg font-semibold">Final Score: {finalScore}</div>
                  {scoreSaveStatus === "saving" && (
                    <p className="text-xs text-zinc-500">Saving score...</p>
                  )}
                  {scoreSaveStatus === "saved" && (
                    <p className="text-xs text-emerald-500">Score saved to the online leaderboard.</p>
                  )}
                  {scoreSaveStatus === "error" && (
                    <p className="max-w-xs text-xs leading-relaxed text-rose-500">
                      Score save nahi hua: {scoreSaveError}
                    </p>
                  )}
                </div>
              )}
              <button
                onClick={openNamePrompt}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-mono uppercase tracking-wider bg-rose-500 hover:bg-rose-600 text-white transition-colors cursor-pointer"
              >
                <Play className="w-3 h-3" />
                <span>{gameOver ? "Retry Arena" : "Start Arena"}</span>
              </button>
            </div>
          )}

          {isNamePromptOpen && (
            <div className={`absolute inset-0 z-10 flex items-center justify-center p-4 backdrop-blur-sm ${isDarkTheme ? "bg-zinc-950/90" : "bg-white/90"}`}>
              <form
                onSubmit={handleNameSubmit}
                className={`w-full max-w-xs rounded-xl border p-5 space-y-4 shadow-xl ${
                  isDarkTheme ? "border-zinc-700 bg-zinc-900" : "border-zinc-200 bg-white"
                }`}
              >
                <div>
                  <p className="text-xs font-mono uppercase tracking-widest text-rose-500">Sentinel Dodge</p>
                  <h3 className="mt-1 font-display text-lg font-semibold">Enter your player name</h3>
                  <p className="mt-1 text-xs text-zinc-500">Score top 5 online leaderboard mein save hoga.</p>
                </div>
                <div>
                  <label htmlFor="sentinel-player-name" className="sr-only">Player name</label>
                  <input
                    id="sentinel-player-name"
                    autoFocus
                    value={playerNameInput}
                    onChange={(event) => {
                      setPlayerNameInput(event.target.value.slice(0, 18));
                      setNameError("");
                    }}
                    maxLength={18}
                    placeholder="e.g. Jenil"
                    className={`w-full rounded-lg border bg-transparent px-3 py-2 text-sm outline-none transition-colors focus:border-rose-500 ${
                      isDarkTheme ? "border-zinc-700 placeholder:text-zinc-600" : "border-zinc-300 placeholder:text-zinc-400"
                    }`}
                  />
                  {nameError && <p className="mt-1.5 text-xs text-rose-500">{nameError}</p>}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsNamePromptOpen(false)}
                    className="rounded-lg px-3 py-2 text-xs font-mono text-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-mono font-medium text-white hover:bg-rose-600 transition-colors"
                  >
                    Play now
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        <aside className={`rounded-xl border p-4 ${isDarkTheme ? "border-zinc-800 bg-zinc-950/40" : "border-zinc-200 bg-white/70"}`}>
          <div className="flex items-center justify-between gap-2 border-b border-zinc-500/15 pb-3">
            <div className="flex items-center gap-2">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              <h3 className="text-xs font-mono font-medium uppercase tracking-wider">Top 5</h3>
            </div>
            <span className={`h-1.5 w-1.5 rounded-full ${leaderboardStatus === "ready" ? "bg-emerald-500" : "bg-zinc-500"}`} />
          </div>

          <div className="mt-3 space-y-2">
            {leaderboardStatus === "loading" && (
              <p className="text-xs text-zinc-500">Loading scores...</p>
            )}
            {leaderboardStatus === "offline" && (
              <p className="text-xs leading-relaxed text-zinc-500">Leaderboard is getting ready. Play score will still count locally.</p>
            )}
            {leaderboardStatus === "ready" && leaderboard.length === 0 && (
              <p className="text-xs leading-relaxed text-zinc-500">Be the first player on the board.</p>
            )}
            {leaderboard.map((entry, index) => (
              <div key={`${entry.player_name}-${entry.score}-${entry.played_at}`} className="flex items-center gap-2 text-xs font-mono">
                <span className="w-4 text-zinc-500">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{entry.player_name}</span>
                  <span className="block text-[10px] text-zinc-500">
                    {new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short" }).format(new Date(entry.played_at))}
                  </span>
                </span>
                <span className="text-emerald-500">{entry.score}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 border-t border-zinc-500/15 pt-3 text-[10px] leading-relaxed text-zinc-500">
            Highest score per player · live online
          </p>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------
   CLEAN FLAT PLAYGROUND WRAPPER (NO GRADIENTS)
------------------------------------------- */

export default function GamePlayground({
  isDarkTheme,
}: GamePlaygroundProps): JSX.Element {
  const [activeGame, setActiveGame] = useState<GameId>("orbit");

  return (
    <div
      className={`rounded-2xl border-2 p-3.5 sm:p-6 transition-colors duration-300 ${
        isDarkTheme
          ? activeGame === "orbit"
            ? "bg-[#080d1a] border-sky-500/30"
            : "bg-[#120a18] border-rose-500/30"
          : activeGame === "orbit"
          ? "bg-[#f6faff] border-sky-500/35 shadow-sm"
          : "bg-[#fff8fa] border-rose-500/35 shadow-sm"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-5 pb-3.5 sm:pb-4 border-b border-zinc-500/15">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Colorful Arcade Console Dots */}
          <div className="hidden sm:flex items-center gap-1.5 mr-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          </div>

          <div
            className={`grid grid-cols-2 sm:inline-flex p-1 rounded-xl border w-full sm:w-auto ${
              isDarkTheme
                ? "bg-zinc-950/90 border-zinc-800"
                : "bg-white border-zinc-200"
            }`}
          >
          <button
            onClick={() => setActiveGame("orbit")}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-mono transition-colors cursor-pointer ${
              activeGame === "orbit"
                ? "bg-sky-500 text-white"
                : isDarkTheme
                ? "text-zinc-400 hover:text-white"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">01 / Zero-G Orbit</span>
          </button>

          <button
            onClick={() => setActiveGame("sentinel")}
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-mono transition-colors cursor-pointer ${
              activeGame === "sentinel"
                ? "bg-rose-500 text-white"
                : isDarkTheme
                ? "text-zinc-400 hover:text-white"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">02 / Sentinel Dodge</span>
          </button>
        </div>
        </div>
      </div>

      {activeGame === "orbit" ? (
        <ZeroGOrbit isDarkTheme={isDarkTheme} />
      ) : (
        <SentinelDodge isDarkTheme={isDarkTheme} />
      )}
    </div>
  );
}
