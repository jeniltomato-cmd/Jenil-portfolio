"use client";
import React, { useState, useEffect, useRef, JSX } from "react";
import {
  Github,
  Linkedin,
  Instagram,
  Play,
  Box,
  Lightbulb,
  Glasses,
  Sun,
  Moon,
  ArrowUpRight,
  Gamepad2,
  Smartphone,
  Shapes,
  Atom,
  BrainCircuit,
  Dices,
  Map,
  Code2,
} from "lucide-react";
import GamePlayground from "../components/GamePlayground";

/* ------------------------------------------
   TYPES
------------------------------------------- */

interface Skill {
  icon: JSX.Element;
  name: string;
}

interface Project {
  name: string;
  year: string;
  icon: JSX.Element;
  desc: string;
  link: string | null;
  platform: string;
  image: string | null;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface WireframeShape {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
}

/* ------------------------------------------
   GAME ENGINE PHYSICS + 3D WIREFRAME CANVAS
------------------------------------------- */

function PhysicsField({ isDarkTheme }: { isDarkTheme: boolean }): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -1000,
    y: -1000,
    active: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const particleCount = Math.min(46, Math.floor((width * height) / 30000));
    const particles: Particle[] = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      radius: Math.random() * 1.4 + 0.8,
    }));

    // Subtle floating 3D wireframe cubes (Unity Scene feel)
    const shapes: WireframeShape[] = Array.from({ length: 4 }, (_, i) => ({
      x: ((i + 0.5) / 4) * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.18,
      vy: (Math.random() - 0.5) * 0.18,
      size: 22 + Math.random() * 18,
      rx: Math.random() * Math.PI,
      ry: Math.random() * Math.PI,
      rz: Math.random() * Math.PI,
      vrx: 0.004 + Math.random() * 0.004,
      vry: 0.005 + Math.random() * 0.004,
    }));

    const shockwaves: Shockwave[] = [];

    const cubeVertices: [number, number, number][] = [
      [-1, -1, -1],
      [1, -1, -1],
      [1, 1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
    ];
    const cubeEdges: [number, number][] = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
    ];

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY, active: true };
    };

    const handleMouseLeave = () => {
      mouseRef.current.active = false;
    };

    // Click-to-emit physics impulse wave
    const handleClick = (e: MouseEvent) => {
      shockwaves.push({
        x: e.clientX,
        y: e.clientY,
        radius: 4,
        maxRadius: 190,
        alpha: 0.35,
      });
      for (const p of particles) {
        const dx = p.x - e.clientX;
        const dy = p.y - e.clientY;
        const dist = Math.hypot(dx, dy);
        if (dist < 220 && dist > 0) {
          const impulse = ((220 - dist) / 220) * 3.2;
          p.vx += (dx / dist) * impulse;
          p.vy += (dy / dist) * impulse;
        }
      }
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseleave", handleMouseLeave);
    window.addEventListener("click", handleClick);

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      const rgb = isDarkTheme ? "255, 255, 255" : "24, 24, 27";
      const mouse = mouseRef.current;

      // 1. Render subtle 3D wireframe cubes
      for (const s of shapes) {
        s.x += s.vx;
        s.y += s.vy;
        s.rx += s.vrx;
        s.ry += s.vry;

        if (s.x < -60) s.x = width + 60;
        if (s.x > width + 60) s.x = -60;
        if (s.y < -60) s.y = height + 60;
        if (s.y > height + 60) s.y = -60;

        const cosX = Math.cos(s.rx);
        const sinX = Math.sin(s.rx);
        const cosY = Math.cos(s.ry);
        const sinY = Math.sin(s.ry);

        const projected = cubeVertices.map(([vx, vy, vz]) => {
          // Rotate X
          const y1 = vy * cosX - vz * sinX;
          const z1 = vy * sinX + vz * cosX;
          // Rotate Y
          const x2 = vx * cosY + z1 * sinY;
          const z2 = -vx * sinY + z1 * cosY;
          const scale = s.size / (3.2 - z2 * 0.45);
          return [s.x + x2 * scale, s.y + y1 * scale];
        });

        ctx.beginPath();
        for (const [a, b] of cubeEdges) {
          ctx.moveTo(projected[a][0], projected[a][1]);
          ctx.lineTo(projected[b][0], projected[b][1]);
        }
        ctx.strokeStyle = `rgba(${rgb}, ${isDarkTheme ? 0.08 : 0.06})`;
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      // 2. Render click physics shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.radius += 5.5;
        sw.alpha *= 0.94;

        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb}, ${sw.alpha})`;
        ctx.lineWidth = 1;
        ctx.stroke();

        if (sw.radius >= sw.maxRadius || sw.alpha < 0.01) {
          shockwaves.splice(i, 1);
        }
      }

      // 3. Render spatial physics particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 140 && dist > 0) {
            const force = ((140 - dist) / 140) * 0.09;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        p.vx *= 0.985;
        p.vy *= 0.985;
        if (Math.abs(p.vx) < 0.12) p.vx += (Math.random() - 0.5) * 0.03;
        if (Math.abs(p.vy) < 0.12) p.vy += (Math.random() - 0.5) * 0.03;

        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${isDarkTheme ? 0.28 : 0.18})`;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
          if (dist < 125) {
            const alpha = (1 - dist / 125) * (isDarkTheme ? 0.11 : 0.08);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }

        if (mouse.active) {
          const mDist = Math.hypot(p.x - mouse.x, p.y - mouse.y);
          if (mDist < 155) {
            const alpha = (1 - mDist / 155) * (isDarkTheme ? 0.22 : 0.14);
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseleave", handleMouseLeave);
      window.removeEventListener("click", handleClick);
    };
  }, [isDarkTheme]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0"
      aria-hidden="true"
    />
  );
}

/* ------------------------------------------
   SMOOTH TARGETING RETICLE CURSOR (Desktop)
------------------------------------------- */

function TargetingReticle({ isDarkTheme }: { isDarkTheme: boolean }): JSX.Element {
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Skip on touch devices
    if (window.matchMedia("(pointer: coarse)").matches) return;

    let targetX = -100;
    let targetY = -100;
    let currentX = -100;
    let currentY = -100;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      setVisible(true);
    };

    const onLeave = () => setVisible(false);

    const update = () => {
      currentX += (targetX - currentX) * 0.55;
      currentY += (targetY - currentY) * 0.55;
      if (reticleRef.current) {
        reticleRef.current.style.transform = `translate3d(${currentX - 16}px, ${
          currentY - 16
        }px, 0)`;
      }
      rafId = requestAnimationFrame(update);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseleave", onLeave);
    rafId = requestAnimationFrame(update);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={reticleRef}
      aria-hidden="true"
      className={`pointer-events-none fixed top-0 left-0 z-50 w-8 h-8 transition-opacity duration-300 hidden md:flex items-center justify-center ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Minimal PS5 DualSense Controller */}
      <svg
        viewBox="0 0 64 44"
        fill="none"
        className={`w-8 h-8 drop-shadow-xs ${
          isDarkTheme ? "text-zinc-100" : "text-zinc-900"
        }`}
      >
        {/* DualSense Body */}
        <path
          d="M19 8h26c6.5 0 11 4.5 12.6 11.2l2.2 10.6c1 4.8-2.2 8.2-6.2 8.2-2.8 0-5-1.7-6.6-4.7L44.2 28H19.8L17 33.3C15.4 36.3 13.2 38 10.4 38c-4 0-7.2-3.4-6.2-8.2L6.4 19.2C8 12.5 12.5 8 19 8Z"
          fill={isDarkTheme ? "rgba(24,24,27,0.85)" : "rgba(255,255,255,0.92)"}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Touchpad + PS5 Lightbar */}
        <path
          d="M24 10h16l-1.5 8h-13L24 10Z"
          stroke="#0ea5e9"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        {/* D-Pad */}
        <path
          d="M16 17v6M13 20h6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Face Buttons */}
        <circle cx="48" cy="17" r="1.2" fill="currentColor" />
        <circle cx="51" cy="20" r="1.2" fill="currentColor" />
        <circle cx="48" cy="23" r="1.2" fill="currentColor" />
        <circle cx="45" cy="20" r="1.2" fill="currentColor" />
        {/* Dual Analog Sticks */}
        <circle cx="24" cy="25" r="2.7" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="40" cy="25" r="2.7" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    </div>
  );
}

/* ------------------------------------------
   SOFT BACKGROUND GAMING OBJECTS
------------------------------------------- */

function BackgroundGamingObjects({
  isDarkTheme,
}: {
  isDarkTheme: boolean;
}): JSX.Element {
  const alpha = isDarkTheme ? 0.14 : 0.16;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* 1. Gaming Controller (Upper Left - Sky Blue) */}
      <svg
        viewBox="0 0 120 80"
        fill="none"
        className="absolute top-[10%] left-[3%] w-16 sm:w-32 lg:w-44 animate-drift-1"
        style={{ color: `rgba(14, 165, 233, ${alpha})` }}
      >
        <path
          d="M30 22h60c11 0 19 8 21 19l3 18c1 8-5 14-12 14-5 0-9-3-12-8l-5-8H35l-5 8c-3 5-7 8-12 8-7 0-13-6-12-14l3-18c2-11 10-19 21-19Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* D-Pad */}
        <path
          d="M32 34v12M26 40h12"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Face Buttons */}
        <circle cx="84" cy="34" r="2.2" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="91" cy="40" r="2.2" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="84" cy="46" r="2.2" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="77" cy="40" r="2.2" stroke="currentColor" strokeWidth="1.4" />
        {/* Analog Sticks */}
        <circle cx="46" cy="48" r="5" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="71" cy="48" r="5" stroke="currentColor" strokeWidth="1.4" />
      </svg>

      {/* 2. Racing Steering Wheel (Upper Right - Rose) */}
      <svg
        viewBox="0 0 100 100"
        fill="none"
        className="absolute top-[20%] right-[4%] w-16 sm:w-28 lg:w-40 animate-steer"
        style={{ color: `rgba(244, 63, 94, ${alpha})` }}
      >
        <circle cx="50" cy="50" r="38" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="50" cy="50" r="31" stroke="currentColor" strokeWidth="1.1" />
        <circle cx="50" cy="50" r="9" stroke="currentColor" strokeWidth="1.6" />
        {/* Spokes */}
        <path
          d="M19 46h22M59 46h22M50 59v22"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Top Racing Marker */}
        <path d="M50 10v6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>

      {/* 3. Arcade Joystick (Mid Left - Amber) */}
      <svg
        viewBox="0 0 90 90"
        fill="none"
        className="absolute top-[52%] left-[3%] w-14 sm:w-24 lg:w-32 animate-drift-2"
        style={{ color: `rgba(245, 158, 11, ${alpha})` }}
      >
        {/* Base */}
        <rect
          x="16"
          y="58"
          width="58"
          height="18"
          rx="5"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <ellipse cx="45" cy="58" rx="14" ry="4" stroke="currentColor" strokeWidth="1.2" />
        {/* Stick & Ball Top */}
        <path d="M45 58L52 28" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <circle cx="53" cy="22" r="7.5" stroke="currentColor" strokeWidth="1.6" />
        {/* Arcade Buttons */}
        <circle cx="28" cy="67" r="2.5" stroke="currentColor" strokeWidth="1.3" />
        <circle cx="62" cy="67" r="2.5" stroke="currentColor" strokeWidth="1.3" />
      </svg>

      {/* 4. VR Headset (Lower Right - Violet) */}
      <svg
        viewBox="0 0 110 70"
        fill="none"
        className="absolute bottom-[16%] right-[4%] w-16 sm:w-28 lg:w-36 animate-drift-3"
        style={{ color: `rgba(168, 85, 247, ${alpha})` }}
      >
        <rect
          x="16"
          y="18"
          width="78"
          height="36"
          rx="12"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path
          d="M44 54c4-7 18-7 22 0"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M16 32H8M94 32h8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="38" cy="35" r="6" stroke="currentColor" strokeWidth="1.3" />
        <circle cx="72" cy="35" r="6" stroke="currentColor" strokeWidth="1.3" />
      </svg>

      {/* 5. Play / Action Symbols Cluster (Bottom Left - Emerald) */}
      <svg
        viewBox="0 0 90 90"
        fill="none"
        className="absolute bottom-[10%] left-[5%] w-14 sm:w-24 animate-drift-1"
        style={{ color: `rgba(16, 185, 129, ${alpha})` }}
      >
        <polygon points="24,14 34,30 14,30" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="64" cy="22" r="8" stroke="currentColor" strokeWidth="1.5" />
        <path d="M17 56l14 14M31 56L17 70" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="56" y="56" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

/* ------------------------------------------
   3D TILT PROJECT CARD + GIZMO CORNERS
------------------------------------------- */

function TiltProjectCard({
  project,
  isDarkTheme,
  surfaceCard,
  strongText,
  mutedText,
  subtleText,
}: {
  project: Project;
  isDarkTheme: boolean;
  surfaceCard: string;
  strongText: string;
  mutedText: string;
  subtleText: string;
}): JSX.Element {
  const cardRef = useRef<HTMLAnchorElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  const isExternal = Boolean(project.link);

  const handleMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 8,
      ry: (px - 0.5) * 8,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  };

  const gizmoBorder = isDarkTheme ? "border-zinc-400" : "border-zinc-900";

  return (
    <a
      ref={cardRef}
      href={project.link || "#projects"}
      target={isExternal ? "_blank" : undefined}
      rel={isExternal ? "noopener noreferrer" : undefined}
      onClick={(e) => {
        if (!isExternal) e.preventDefault();
      }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${
          tilt.active ? "-4px" : "0px"
        })`,
        transition: tilt.active
          ? "transform 80ms ease-out, border-color 200ms, background-color 200ms"
          : "transform 450ms cubic-bezier(0.22, 1, 0.36, 1), border-color 200ms, background-color 200ms",
      }}
      className={`group relative border rounded-2xl overflow-hidden flex flex-col will-change-transform ${surfaceCard} ${
        isExternal ? "cursor-pointer" : "cursor-default"
      }`}
    >
      {/* Unity Scene Selection Gizmo Corners */}
      <span
        className={`pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ${gizmoBorder}`}
      />
      <span
        className={`pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ${gizmoBorder}`}
      />
      <span
        className={`pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ${gizmoBorder}`}
      />
      <span
        className={`pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r z-30 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ${gizmoBorder}`}
      />

      {/* Specular Shader Glare */}
      <div
        className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
        style={{
          opacity: tilt.active ? 1 : 0,
          background: `radial-gradient(340px circle at ${tilt.gx}% ${tilt.gy}%, ${
            isDarkTheme ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.045)"
          }, transparent 70%)`,
        }}
      />

      <div
        className={`aspect-16/10 relative overflow-hidden ${
          isDarkTheme ? "bg-zinc-900" : "bg-zinc-100"
        }`}
      >
        {project.image ? (
          <img
            src={project.image}
            alt={project.name}
            className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-500"
          />
        ) : (
          <div
            className={`flex items-center justify-center h-full transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 ${
              isDarkTheme
                ? "text-zinc-700 group-hover:text-zinc-400"
                : "text-zinc-300 group-hover:text-zinc-600"
            }`}
          >
            {project.icon}
          </div>
        )}
        <div
          className={`absolute top-3 right-3 text-[11px] font-mono px-2.5 py-1 rounded-full backdrop-blur-md border ${
            project.image
              ? "bg-black/60 text-white border-white/10"
              : isDarkTheme
              ? "bg-zinc-950/70 text-zinc-300 border-zinc-800"
              : "bg-white/80 text-zinc-700 border-zinc-200"
          }`}
        >
          {project.platform}
        </div>
      </div>

      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4 relative z-10">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3
              className={`font-display text-base sm:text-lg font-medium tracking-tight flex items-center gap-1.5 ${strongText}`}
            >
              <span>{project.name}</span>
              {isExternal && (
                <ArrowUpRight
                  className={`w-4 h-4 opacity-0 -translate-x-1 translate-y-1 group-hover:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 transition-all duration-200 ${subtleText}`}
                />
              )}
            </h3>
            <span className={`text-xs font-mono ${subtleText}`}>
              {project.year}
            </span>
          </div>
          <p className={`text-sm leading-relaxed ${mutedText}`}>
            {project.desc}
          </p>
        </div>
      </div>
    </a>
  );
}

/* ------------------------------------------
   COMPONENT
------------------------------------------- */

export default function Portfolio(): JSX.Element {
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(true);
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const fpsDotRef = useRef<HTMLSpanElement | null>(null);
  const fpsBarsRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [activeSection, setActiveSection] = useState<string>("00 / HERO");
  const [roleText, setRoleText] = useState<string>("Unity Game Developer");
  const [heroLoaded, setHeroLoaded] = useState<boolean>(false);
  const [visibleSections, setVisibleSections] = useState<Record<string, boolean>>({});

  // Trigger hero entrance
  useEffect(() => {
    const t = setTimeout(() => setHeroLoaded(true), 60);
    return () => clearTimeout(t);
  }, []);

  // Scroll depth bar + active section index
  useEffect(() => {
    const sections = [
      { id: "hero", label: "00 / HERO" },
      { id: "about", label: "01 / ABOUT" },
      { id: "skills", label: "02 / SKILLS" },
      { id: "projects", label: "03 / PROJECTS" },
      { id: "playground", label: "04 / PLAYGROUND" },
      { id: "contact", label: "05 / CONTACT" },
    ];

    const onScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0) {
        setScrollProgress(
          Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100))
        );
      }

      const triggerY = window.innerHeight * 0.42;
      let current = sections[0].label;
      for (const sec of sections) {
        const el = document.getElementById(sec.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= triggerY) {
            current = sec.label;
          }
        }
      }
      setActiveSection(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Real-time dynamic FPS & frame-time HUD (zero React re-renders)
  useEffect(() => {
    let frames = 0;
    let lastSample = performance.now();
    let lastFrame = lastSample;
    const history: number[] = [60, 60, 60, 60, 60];
    let rafId = 0;

    const tick = (now: number) => {
      frames++;
      const elapsed = now - lastSample;
      lastFrame = now;

      if (elapsed >= 180) {
        const currentFps = Math.max(1, Math.round((frames * 1000) / elapsed));
        const frameMs = (elapsed / frames).toFixed(1);

        history.shift();
        history.push(currentFps);

        if (fpsTextRef.current) {
          fpsTextRef.current.textContent = `${currentFps} FPS · ${frameMs}ms`;
        }

        const color =
          currentFps >= 55
            ? "#10b981"
            : currentFps >= 30
            ? "#f59e0b"
            : "#f43f5e";

        if (fpsDotRef.current) {
          fpsDotRef.current.style.backgroundColor = color;
        }

        if (fpsBarsRef.current) {
          const bars = fpsBarsRef.current.children;
          for (let i = 0; i < bars.length; i++) {
            const bar = bars[i] as HTMLElement;
            const ratio = Math.min(1, Math.max(0.25, history[i] / 120));
            bar.style.height = `${Math.round(ratio * 12)}px`;
            bar.style.backgroundColor = color;
          }
        }

        frames = 0;
        lastSample = now;
      }

      void lastFrame;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Console-decode animation on role subtitle
  useEffect(() => {
    const target = "Unity Game Developer";
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_";
    let iteration = 0;

    const interval = setInterval(() => {
      setRoleText(
        target
          .split("")
          .map((char, idx) => {
            if (char === " ") return " ";
            if (idx < iteration) return target[idx];
            return chars[Math.floor(Math.random() * chars.length)];
          })
          .join("")
      );
      iteration += 0.6;
      if (iteration >= target.length) {
        setRoleText(target);
        clearInterval(interval);
      }
    }, 28);

    return () => clearInterval(interval);
  }, []);

  // Scroll-reveal observer for sections
  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("data-reveal");
            if (id) {
              setVisibleSections((prev) => ({ ...prev, [id]: true }));
            }
          }
        });
      },
      { threshold: 0.04, rootMargin: "0px 0px -20px 0px" }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const skills: Skill[] = [
    { icon: <Gamepad2 className="w-4 h-4" />, name: "Unity 2D/3D" },
    { icon: <Smartphone className="w-4 h-4" />, name: "Mobile Hyper-Casual" },
    { icon: <Shapes className="w-4 h-4" />, name: "Blender (Basics)" },
    { icon: <Atom className="w-4 h-4" />, name: "Physics Systems" },
    { icon: <BrainCircuit className="w-4 h-4" />, name: "AI Systems" },
    { icon: <Map className="w-4 h-4" />, name: "Level Design" },
    { icon: <Code2 className="w-4 h-4" />, name: "C# Programming" },
    { icon: <Glasses className="w-4 h-4" />, name: "AR - VR" },
  ];

  const projects: Project[] = [
    {
      name: "Basket Puzzle 3D",
      year: "2024",
      icon: <Box className="w-10 h-10" />,
      desc: "A physics-based puzzle experience where grains of sand turn into slam dunks",
      link: "https://apps.apple.com/de/app/basket-puzzle-3d/id6746782463",
      platform: "App Store",
      image:
        "https://res.cloudinary.com/dxgvsng4h/image/upload/v1763448945/ChatGPT_Image_Nov_18_2025_12_14_39_PM_h1y6hh.png",
    },
    {
      name: "Zero Gravity Birds",
      year: "2024",
      icon: <Play className="w-10 h-10" />,
      desc: "My first ever game - Zero Gravity Birds is now officially live on the App Store",
      link: "https://apps.apple.com/us/app/zero-gravity-birds/id6749266946",
      platform: "App Store",
      image:
        "https://res.cloudinary.com/dxgvsng4h/image/upload/v1763448945/ChatGPT_Image_Nov_18_2025_12_22_21_PM_rl2zkd.png",
    },
    {
      name: "Ludo Master King 2026",
      year: "2026",
      icon: <Dices className="w-10 h-10" />,
      desc: "A competitive Ludo experience built around double-color dice logic, adding a fresh strategic twist to every roll.",
      link: "https://play.unity.com/en/games/14265f37-f547-4296-b5de-5c5b2f875643/ludo-master-king",
      platform: "Unity Play",
      image:
        "https://play.unity.com/api/v1/files/file/74db6ad9-ce87-40ff-865f-8892537b1925/content",
    },
    {
      name: "AI Combat Mechanics",
      year: "2025",
      icon: <Lightbulb className="w-10 h-10" />,
      desc: "Intelligent enemy behavior and combat systems",
      link: null,
      platform: "Unity",
      image: null,
    },
  ];

  /* ------------------------------------------
     THEME TOKENS
  ------------------------------------------- */

  const pageBg = isDarkTheme ? "bg-zinc-950 text-zinc-100" : "bg-zinc-50 text-zinc-900";
  const borderHairline = isDarkTheme ? "border-zinc-800/80" : "border-zinc-200";
  const surfaceCard = isDarkTheme
    ? "bg-zinc-900/50 border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-900/80 backdrop-blur-xs"
    : "bg-white/90 border-zinc-200/90 hover:border-zinc-300 shadow-xs hover:shadow-sm backdrop-blur-xs";
  const mutedText = isDarkTheme ? "text-zinc-300" : "text-zinc-700";
  const subtleText = isDarkTheme ? "text-zinc-300" : "text-zinc-700";
  const strongText = isDarkTheme ? "text-zinc-50" : "text-zinc-950";

  const revealClass = (id: string) =>
    `transition-all duration-700 ease-out ${
      visibleSections[id] ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
    }`;

  return (
    <div
      className={`min-h-screen ${pageBg} font-sans antialiased transition-colors duration-300 selection:bg-zinc-500/20 relative overflow-x-hidden`}
    >
      <style>{`
        @keyframes spinSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes floatSlow {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes driftOne {
          0%, 100% { transform: translate(0px, 0px) rotate(-6deg); }
          50% { transform: translate(12px, -16px) rotate(5deg); }
        }
        @keyframes driftTwo {
          0%, 100% { transform: translate(0px, 0px) rotate(4deg); }
          50% { transform: translate(-10px, -14px) rotate(-7deg); }
        }
        @keyframes driftThree {
          0%, 100% { transform: translate(0px, 0px) rotate(-4deg); }
          50% { transform: translate(10px, 14px) rotate(6deg); }
        }
        @keyframes steerWheel {
          0%, 100% { transform: translateY(0px) rotate(-14deg); }
          50% { transform: translateY(-10px) rotate(14deg); }
        }
        .animate-spin-slow {
          animation: spinSlow 12s linear infinite;
        }
        .animate-float-slow {
          animation: floatSlow 5s ease-in-out infinite;
        }
        .animate-drift-1 {
          animation: driftOne 16s ease-in-out infinite;
        }
        .animate-drift-2 {
          animation: driftTwo 18s ease-in-out infinite;
        }
        .animate-drift-3 {
          animation: driftThree 20s ease-in-out infinite;
        }
        .animate-steer {
          animation: steerWheel 14s ease-in-out infinite;
        }
      `}</style>

      {/* Top Scroll Progress Bar Row with Inline Start Index */}
      <div
        className={`pointer-events-none fixed top-0 inset-x-0 h-6 z-50 border-b backdrop-blur-md flex items-center px-3 sm:px-6 ${
          isDarkTheme
            ? "bg-zinc-950/85 border-zinc-800/80"
            : "bg-white/85 border-zinc-200"
        }`}
      >
        {/* Progress Fill Along the Row */}
        <div
          className={`absolute inset-y-0 left-0 transition-all duration-150 ${
            isDarkTheme ? "bg-sky-500/20" : "bg-sky-500/15"
          }`}
          style={{ width: `${scrollProgress}%` }}
        />
        <div
          className="absolute bottom-0 left-0 h-[2px] bg-sky-500 transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />

        {/* Index Inline at Start of Progress Bar Row */}
        <div
          className={`relative z-10 flex items-center gap-1.5 text-[10px] font-mono tabular-nums ${
            isDarkTheme ? "text-zinc-200" : "text-zinc-800"
          }`}
        >
          <span className="text-sky-500 font-semibold">{activeSection}</span>
          <span className="opacity-40">·</span>
          <span>{Math.round(scrollProgress)}%</span>
        </div>
      </div>

      {/* Interactive 3D Wireframes + Zero-Gravity Physics Mesh */}
      <PhysicsField isDarkTheme={isDarkTheme} />

      {/* Soft Floating Gaming Objects (Controller, Racing Wheel, Joystick, VR) */}
      <BackgroundGamingObjects isDarkTheme={isDarkTheme} />

      {/* Precision Targeting Reticle */}
      <TargetingReticle isDarkTheme={isDarkTheme} />

      {/* Subtle Ambient Top Glow */}
      <div
        className={`pointer-events-none fixed inset-x-0 top-0 h-72 z-0 ${
          isDarkTheme
            ? "bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.04),transparent_70%)]"
            : "bg-[radial-gradient(ellipse_at_top,rgba(0,0,0,0.03),transparent_70%)]"
        }`}
      />

      {/* Minimal Engine HUD (Right: FPS + Theme) */}
      <div className="relative z-40 flex items-center justify-end gap-2 px-4 pt-8 sm:p-0 sm:fixed sm:top-8 sm:right-8 sm:gap-2.5">
        <div
          className={`flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full border backdrop-blur-md text-[10px] sm:text-[11px] font-mono tabular-nums ${
            isDarkTheme
              ? "bg-zinc-900/80 border-zinc-800 text-zinc-300"
              : "bg-white/80 border-zinc-200 text-zinc-700 shadow-2xs"
          }`}
        >
          <span
            ref={fpsDotRef}
            className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"
          />
          <span ref={fpsTextRef}>60 FPS · 16.7ms</span>
          <div
            ref={fpsBarsRef}
            className="hidden sm:flex items-end gap-[2px] h-3"
            aria-hidden="true"
          >
            <span className="w-[2px] h-2 rounded-full bg-emerald-500/80 transition-all duration-150" />
            <span className="w-[2px] h-2.5 rounded-full bg-emerald-500/80 transition-all duration-150" />
            <span className="w-[2px] h-1.5 rounded-full bg-emerald-500/80 transition-all duration-150" />
            <span className="w-[2px] h-3 rounded-full bg-emerald-500/80 transition-all duration-150" />
            <span className="w-[2px] h-2 rounded-full bg-emerald-500/80 transition-all duration-150" />
          </div>
        </div>

        <button
          onClick={() => setIsDarkTheme(!isDarkTheme)}
          aria-label="Toggle theme"
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border backdrop-blur-md flex items-center justify-center transition-all duration-300 cursor-pointer hover:scale-105 active:scale-95 ${
            isDarkTheme
              ? "bg-zinc-900/80 border-zinc-800 text-zinc-300 hover:text-white hover:border-zinc-600"
              : "bg-white/80 border-zinc-200 text-zinc-700 hover:text-zinc-950 hover:border-zinc-300 shadow-xs"
          }`}
        >
          {isDarkTheme ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <main className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 lg:px-10 pt-6 pb-14 sm:py-24">
        {/* HEADER */}
        <header id="hero" className="mb-14 sm:mb-28 lg:mb-32">
          <div className="flex flex-col-reverse md:flex-row items-center justify-between gap-6 sm:gap-10 md:gap-16 text-center md:text-left">
            <div
              className={`space-y-5 sm:space-y-6 transition-all duration-700 ease-out ${
                heroLoaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
              }`}
            >
              <div
                className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full border text-xs font-mono tracking-wider uppercase ${
                  isDarkTheme
                    ? "bg-zinc-900/70 border-zinc-800 text-zinc-300"
                    : "bg-white/90 border-zinc-200 text-zinc-700 shadow-2xs"
                }`}
              >
                <Box className="w-3.5 h-3.5 animate-spin-slow" />
                <span>Unity Certified</span>
              </div>

              <div className="space-y-2.5 sm:space-y-3">
                <h1
                  className={`font-display text-3xl sm:text-5xl lg:text-7xl font-semibold tracking-tight ${strongText}`}
                >
                  Jenil Kakadiya
                </h1>
                <p
                  className={`text-base sm:text-xl font-mono tracking-tight ${mutedText}`}
                >
                  {roleText}
                </p>
              </div>
            </div>

            <div
              className={`shrink-0 transition-all duration-700 delay-150 ease-out ${
                heroLoaded ? "opacity-100 scale-100" : "opacity-0 scale-95"
              }`}
            >
              <div className="group relative p-2">
                {/* Minimal Outer Viewfinder Frame */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 rounded-tl-sm transition-colors duration-300 ${
                    isDarkTheme
                      ? "border-zinc-600 group-hover:border-zinc-300"
                      : "border-zinc-400 group-hover:border-zinc-800"
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 rounded-tr-sm transition-colors duration-300 ${
                    isDarkTheme
                      ? "border-zinc-600 group-hover:border-zinc-300"
                      : "border-zinc-400 group-hover:border-zinc-800"
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 rounded-bl-sm transition-colors duration-300 ${
                    isDarkTheme
                      ? "border-zinc-600 group-hover:border-zinc-300"
                      : "border-zinc-400 group-hover:border-zinc-800"
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 rounded-br-sm transition-colors duration-300 ${
                    isDarkTheme
                      ? "border-zinc-600 group-hover:border-zinc-300"
                      : "border-zinc-400 group-hover:border-zinc-800"
                  }`}
                />

                <div
                  className={`relative w-32 h-32 sm:w-40 sm:h-40 lg:w-48 lg:h-48 rounded-2xl overflow-hidden border transition-all duration-300 ${
                    isDarkTheme
                      ? "border-zinc-800/90 bg-zinc-900/60 group-hover:border-zinc-600"
                      : "border-zinc-200 bg-white hover:border-zinc-300 shadow-2xs"
                  }`}
                >
                  <img
                    src="/profile.jpg"
                    alt="Jenil Kakadiya"
                    className="w-full h-full object-cover object-[50%_70%] scale-110 grayscale-[10%] group-hover:grayscale-0 group-hover:scale-115 transition-all duration-500"
                  />
                  {/* Minimal Status Indicator */}
                  <span
                    title="Online"
                    className={`absolute bottom-2.5 right-2.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ${
                      isDarkTheme ? "ring-zinc-950" : "ring-white"
                    }`}
                  />
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* ABOUT */}
        <section
          id="about"
          data-reveal="about"
          className={`py-16 sm:py-20 border-t ${borderHairline} ${revealClass("about")}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-12">
            <div className="md:col-span-3">
              <h2
                className={`text-xs font-mono uppercase tracking-widest ${subtleText}`}
              >
                About
              </h2>
            </div>
            <div className="md:col-span-9">
              <p
                className={`text-xl sm:text-2xl leading-relaxed font-normal ${mutedText}`}
              >
                Specialized in creating{" "}
                <span className={`font-medium ${strongText}`}>
                  mobile hyper-casual games
                </span>{" "}
                and implementing{" "}
                <span className={`font-medium ${strongText}`}>
                  advanced physics and AI systems
                </span>
                . Focused on gameplay mechanics and level design that deliver
                engaging player experiences.
              </p>
            </div>
          </div>
        </section>

        {/* SKILLS */}
        <section
          id="skills"
          data-reveal="skills"
          className={`py-16 sm:py-20 border-t ${borderHairline} ${revealClass("skills")}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12">
            <div className="md:col-span-3">
              <h2
                className={`text-xs font-mono uppercase tracking-widest ${subtleText}`}
              >
                Skills
              </h2>
            </div>
            <div className="md:col-span-9">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {skills.map((skill, idx) => (
                  <div
                    key={idx}
                    style={{ transitionDelay: `${idx * 40}ms` }}
                    className={`group relative overflow-hidden border rounded-xl p-4 transition-all duration-300 flex flex-col justify-between gap-4 hover:-translate-y-1 ${surfaceCard}`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6 w-fit ${subtleText}`}
                      >
                        {skill.icon}
                      </div>
                      <span
                        className={`text-[10px] font-mono opacity-70 group-hover:opacity-100 transition-opacity ${subtleText}`}
                      >
                        0{idx + 1}
                      </span>
                    </div>
                    <div className={`text-sm font-medium ${strongText}`}>
                      {skill.name}
                    </div>
                    <div
                      className={`absolute bottom-0 left-0 h-0.5 w-0 group-hover:w-full transition-all duration-300 ${
                        isDarkTheme ? "bg-zinc-400" : "bg-zinc-900"
                      }`}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* PROJECTS */}
        <section
          id="projects"
          data-reveal="projects"
          className={`py-16 sm:py-20 border-t ${borderHairline} ${revealClass("projects")}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12">
            <div className="md:col-span-3">
              <h2
                className={`text-xs font-mono uppercase tracking-widest ${subtleText}`}
              >
                Projects
              </h2>
            </div>
            <div className="md:col-span-9">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {projects.map((project, idx) => (
                  <TiltProjectCard
                    key={idx}
                    project={project}
                    isDarkTheme={isDarkTheme}
                    surfaceCard={surfaceCard}
                    strongText={strongText}
                    mutedText={mutedText}
                    subtleText={subtleText}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* PLAYGROUND */}
        <section
          id="playground"
          data-reveal="playground"
          className={`py-16 sm:py-20 border-t ${borderHairline} ${revealClass("playground")}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12">
            <div className="md:col-span-3">
              <h2
                className={`text-xs font-mono uppercase tracking-widest ${subtleText}`}
              >
                Playground
              </h2>
            </div>
            <div className="md:col-span-9">
              <GamePlayground isDarkTheme={isDarkTheme} />
            </div>
          </div>
        </section>

        {/* CONTACT */}
        <section
          id="contact"
          data-reveal="contact"
          className={`py-12 sm:py-20 border-t ${borderHairline} ${revealClass("contact")}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 md:gap-12">
            <div className="md:col-span-3">
              <h2
                className={`text-xs font-mono uppercase tracking-widest ${subtleText}`}
              >
                Contact
              </h2>
            </div>
            <div className="md:col-span-9">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-10">
                <div className="space-y-3 sm:space-y-4">
                  <div
                    className={`text-xs font-mono uppercase tracking-wider ${subtleText}`}
                  >
                    Direct
                  </div>
                  <a
                    href="mailto:kakadiyajenil98@gmail.com"
                    className={`block p-3.5 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 ${surfaceCard}`}
                  >
                    <div
                      className={`text-[10px] font-mono uppercase tracking-wider mb-1 ${subtleText}`}
                    >
                      Email
                    </div>
                    <div
                      className={`text-sm font-medium break-all ${strongText}`}
                    >
                      kakadiyajenil98@gmail.com
                    </div>
                  </a>
                  <a
                    href="tel:9558651318"
                    className={`block p-3.5 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 ${surfaceCard}`}
                  >
                    <div
                      className={`text-[10px] font-mono uppercase tracking-wider mb-1 ${subtleText}`}
                    >
                      Phone
                    </div>
                    <div className={`text-sm font-medium ${strongText}`}>
                      +91 9558651318
                    </div>
                  </a>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  <div
                    className={`text-xs font-mono uppercase tracking-wider ${subtleText}`}
                  >
                    Social
                  </div>
                  <div className="space-y-2.5">
                    {[
                      {
                        Icon: Github,
                        label: "GitHub",
                        url: "https://github.com/jenil1531",
                      },
                      {
                        Icon: Linkedin,
                        label: "LinkedIn",
                        url: "https://www.linkedin.com/in/jenil-kakadiya1531/",
                      },
                      {
                        Icon: Instagram,
                        label: "Instagram",
                        url: "https://instagram.com/mr_jenil_patel_official",
                      },
                    ].map(({ Icon, label, url }) => (
                      <a
                        key={label}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all duration-200 hover:-translate-y-0.5 group ${surfaceCard}`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className={`w-4 h-4 ${subtleText}`} />
                          <span className={`text-sm font-medium ${strongText}`}>
                            {label}
                          </span>
                        </div>
                        <ArrowUpRight
                          className={`w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${subtleText}`}
                        />
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer
          className={`pt-10 border-t ${borderHairline} ${subtleText} text-xs font-mono`}
        >
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            <div>© 2027 Jenil Kakadiya</div>
            <div className="flex items-center gap-2">
              <Box className="w-3.5 h-3.5" />
              <span>Made with Unity</span>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
