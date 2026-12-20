"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/** Decorative, local art. The form and workspace are usable while the scene loads. */
export default function PacificCrossing({ login = false }: { login?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(.33);
  const [paused, setPaused] = useState(true);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPaused(motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const node = canvas.current;
    const context = node?.getContext("2d", { alpha: false });
    if (!node || !context) return;
    let frame: number, previous = 0, visible = true, disposed = false;
    let paint: (seconds: number, viewport: number) => void;

    function draw(now: number) {
      if (!paint || disposed || !visible || document.hidden || !node.width || !node.height) return;
      if (!previous || now - previous >= 1000 / 24) { // 24 fps is smooth for slow scenery
        if (previous) elapsed.current += Math.min(.074, (now - previous) / 1000) * .63;
        previous = now;
        paint(elapsed.current, window.innerWidth);
      }
      if (!paused) frame = requestAnimationFrame(draw);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      previous = 0;
      const { width, height } = node.getBoundingClientRect();
      const ratio = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(1300000 / (width * height)));
      node.width = Math.round(width * ratio);
      node.height = Math.round(height * ratio);
      draw(0);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    const size = new ResizeObserver(refresh);
    const truck = new Image();
    truck.src = "/pacific-truck.svg";
    Promise.all([import("./paintCrossing"), truck.decode()]).then(([module]) => {
      if (disposed) return;
      paint = module.createPainter(context, truck, login);
      refresh();
      setAvailable(true);
      size.observe(node);
      observer.observe(node);
      document.addEventListener("visibilitychange", refresh);
    }).catch(() => { if (!disposed) setAvailable(false); });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [login, paused]);

  return <>
    <div className="crossing" aria-hidden="true">
      <canvas ref={canvas} style={{ opacity: available ? 1 : 0 }} />
    </div>
    {available && <div className="scenic-control">
      <button type="button" aria-label={paused ? "Play animation" : "Pause animation"} onClick={() => setPaused(!paused)}>
        {paused ? <Play size={15} /> : <Pause size={15} />}
      </button>
      {login && <span>Pacific crossing<small>San Francisco, California</small></span>}
    </div>}
  </>;
}
