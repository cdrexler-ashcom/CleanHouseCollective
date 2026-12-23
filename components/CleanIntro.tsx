"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/data/site";
import { LogoMark } from "./LogoMark";

const PASSES = 2;
// Keep in sync with the timing variables in globals.css (.chc-intro).
const TOTAL_MS = 1750;
// Phones remove the overlay when the last mop animation ends. This is only the
// fallback (counted from when the animation is released) in case that event
// never fires.
const PHONE_FALLBACK_MS = 3500;
// Phones wait until the page is reported visible, then this long with the logo
// showing before the mop starts. Browsers can report "visible" well before the
// screen appears (opening from Google, in-app views, tab switches).
const PHONE_SETTLE_MS = 2000;

// A round string-mop head: two rings of strands radiating from the hub. The
// uneven lengths give the shaggy outline. Lengths are % of the head diameter.
const STRANDS_PER_RING = 24;
const strands = (offsetDeg: number, base: number, ring: "back" | "front") =>
  Array.from({ length: STRANDS_PER_RING }, (_, i) => ({
    ring,
    angle: offsetDeg + (i * 360) / STRANDS_PER_RING,
    len: base + ((i * 7) % 5) * 2,
  }));
const MOP_STRANDS = [...strands(7.5, 38, "back"), ...strands(0, 41, "front")];

// Water flicked over the top of the mop. x = px offset from the head centre,
// dx/dy = where it drifts (dx is "behind" the mop, flipped for right-to-left).
const DROPLETS = [
  { x: -18, s: 5, dx: -70, dy: -34, c: "#5aa9d6" },
  { x: -6, s: 4, dx: -110, dy: -48, c: "#8cc8ea" },
  { x: 8, s: 6, dx: -140, dy: -28, c: "#4a95c4" },
  { x: -28, s: 3, dx: -90, dy: -58, c: "#a9d8f0" },
  { x: 16, s: 5, dx: -160, dy: -40, c: "#6fb6df" },
  { x: 2, s: 4, dx: -60, dy: -52, c: "#5aa9d6" },
];

/**
 * First-load intro: the page starts covered in "grime" and a mop wipes it
 * away in a few alternating passes (left to right, right to left, ...), so the
 * page is revealed band by band. The mop enters from, and exits off, the
 * side of the screen, flicking a little water over its top as it goes.
 *
 * The overlay is server-rendered so there is no flash of unveiled content, and
 * the animation is pure CSS (see `.chc-intro` in globals.css). This component
 * only unmounts the overlay once it has finished. It is skipped entirely under
 * `prefers-reduced-motion`.
 */
export function CleanIntro() {
  const [done, setDone] = useState(false);
  const phoneRef = useRef(false);

  useEffect(() => {
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const phone = window.matchMedia?.("(max-width: 640px)").matches;
    const root = document.documentElement;
    phoneRef.current = Boolean(phone);

    if (reduced) {
      root.classList.remove("chc-wait");
      setDone(true);
      return;
    }

    // Phones: do not wait for load, fonts or idle, but do not start until the
    // page is really on screen. Opening the site from Google (or an in-app
    // browser) loads it while the browser is still transitioning to the tab,
    // and the time-based animation would otherwise be mostly over by the time
    // it is visible. The solid cover shows meanwhile. The overlay is removed by
    // the mop's animationend (below), with a timer only as a fallback.
    if (phone) {
      let released = false;
      let settle: number | undefined;
      let fallback: number | undefined;
      // This effect now owns the release, so cancel the timer from layout.tsx:
      // it would start the mop even if the page were still hidden. Re-adding
      // the class covers React running this effect twice in development.
      window.clearTimeout((window as any).__chcWaitTimer);
      root.classList.add("chc-wait");
      const release = () => {
        if (released) return;
        released = true;
        document.removeEventListener("visibilitychange", check);
        document.removeEventListener("prerenderingchange", check);
        root.classList.remove("chc-wait");
        fallback = window.setTimeout(() => setDone(true), PHONE_FALLBACK_MS);
      };
      const check = () => {
        const doc = document as Document & { prerendering?: boolean };
        if (document.visibilityState !== "visible" || doc.prerendering) return;
        window.clearTimeout(settle);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            settle = window.setTimeout(release, PHONE_SETTLE_MS);
          })
        );
      };
      document.addEventListener("visibilitychange", check);
      document.addEventListener("prerenderingchange", check);
      check();
      return () => {
        released = true;
        document.removeEventListener("visibilitychange", check);
        document.removeEventListener("prerenderingchange", check);
        window.clearTimeout(settle);
        window.clearTimeout(fallback);
        root.classList.remove("chc-wait");
      };
    }

    const total = TOTAL_MS;

    // Hold the animation (html.chc-wait) until the page, fonts and hydration
    // have settled, then start it on a clean frame so it does not stutter.
    let cancelled = false;
    let timer: number | undefined;
    const loaded =
      document.readyState === "complete"
        ? Promise.resolve()
        : new Promise<void>((r) =>
            window.addEventListener("load", () => r(), { once: true })
          );
    const ready = Promise.all([loaded, document.fonts?.ready]);
    const giveUp = new Promise((r) => window.setTimeout(r, 2500));
    Promise.race([ready, giveUp]).then(() => {
      if (cancelled) return;
      const go = () =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (cancelled) return;
            root.classList.remove("chc-wait");
            timer = window.setTimeout(() => setDone(true), total);
          })
        );
      if ("requestIdleCallback" in window) {
        (window as any).requestIdleCallback(go, { timeout: 400 });
      } else {
        go();
      }
    });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      root.classList.remove("chc-wait");
    };
  }, []);

  if (done) return null;

  return (
    <div className="chc-intro" aria-hidden="true">
      {/* Phones only: shown while the mop is held, fades out as it starts. */}
      <div className="chc-splash">
        <span className="chc-splash-mark">
          <LogoMark />
        </span>
        <span className="chc-splash-name">{site.name}</span>
      </div>
      {Array.from({ length: PASSES }, (_, i) => {
        const rtl = i % 2 === 1;
        const last = i === PASSES - 1;
        return (
          <div
            key={i}
            onAnimationEnd={
              last
                ? (e) => {
                    if (
                      phoneRef.current &&
                      (e.target as HTMLElement).classList.contains("chc-mop")
                    )
                      setDone(true);
                  }
                : undefined
            }
            className={`chc-band ${rtl ? "chc-rtl" : "chc-ltr"}`}
            style={{ ["--i" as any]: i }}
          >
            <div className="chc-cover" />
            <div className="chc-mop">
              <div className="chc-mop-flip">
                <span className="chc-head">
                  <span className="chc-foam" />
                  {MOP_STRANDS.map((st, n) => (
                    <i
                      key={n}
                      className={`chc-strand chc-strand-${st.ring}`}
                      style={{
                        ["--a" as any]: `${st.angle}deg`,
                        ["--len" as any]: `${st.len}%`,
                      }}
                    />
                  ))}
                  <span className="chc-handle" />
                  <span className="chc-hub" />
                  {DROPLETS.map((d, k) => (
                    <span
                      key={k}
                      className="chc-droplet"
                      style={{
                        ["--k" as any]: k,
                        ["--x" as any]: `${d.x}px`,
                        ["--s" as any]: `${d.s}px`,
                        ["--dx" as any]: `${d.dx}px`,
                        ["--dy" as any]: `${d.dy}px`,
                        ["--c" as any]: d.c,
                      }}
                    />
                  ))}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
