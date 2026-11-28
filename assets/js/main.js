(() => {
  const root = document.documentElement;
  root.classList.add("has-js");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGsap = typeof window.gsap !== "undefined";
  const NS = "http://www.w3.org/2000/svg";
  const fmt = (n, d = 0) => n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const hhmm = (h) => {
    const t = ((h % 24) + 24) % 24;
    const H = Math.floor(t);
    const M = Math.round((t - H) * 60);
    return `${String(M === 60 ? H + 1 : H).padStart(2, "0")}:${String(M === 60 ? 0 : M).padStart(2, "0")}`;
  };
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  // Semidiurnal tide for Ubatuba (example data): highs ~11:52, lows ~18:05.
  const tide = (t) => 0.815 + 0.605 * Math.cos((2 * Math.PI * (t - 11.87)) / 12.42);
  const tideRising = (t) => tide(t + 0.05) > tide(t);
  const nowHours = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

  /* ---------- Hero tide chart ---------- */
  function drawTide() {
    const svg = document.getElementById("tide-svg");
    if (!svg) return;
    const W = 1200, H = 240, top = 30, bottom = 210, maxM = 1.6;
    const x = (t) => (t / 24) * W;
    const y = (m) => bottom - (m / maxM) * (bottom - top);

    [0.5, 1.0, 1.5].forEach((m) => el("line", { class: "tide-grid", x1: 0, x2: W, y1: y(m), y2: y(m) }, svg));

    let d = "";
    for (let i = 0; i <= 240; i++) {
      const t = (i / 240) * 24;
      d += `${i ? "L" : "M"}${x(t).toFixed(1)},${y(tide(t)).toFixed(1)}`;
    }
    el("path", { class: "tide-area", d: `${d}L${W},${H}L0,${H}Z` }, svg);
    const line = el("path", { class: "tide-line", d }, svg);
    const nowLine = el("line", { class: "tide-now-line", x1: 0, x2: 0, y1: top - 10, y2: H }, svg);

    const chart = svg.parentElement;
    const labels = document.createElement("div");
    labels.className = "tide-labels";
    chart.appendChild(labels);
    const pct = (px, total) => `${(px / total) * 100}%`;
    const addLabel = (cls, text, left, topPx) => {
      const s = document.createElement("span");
      s.className = cls; s.textContent = text;
      if (left != null) s.style.left = left;
      if (topPx != null) s.style.top = pct(topPx, H);
      labels.appendChild(s);
      return s;
    };
    [3, 6, 9, 12, 15, 18, 21].forEach((h) => addLabel("hr", `${String(h).padStart(2, "0")}h`, pct(x(h), W)));
    [0.5, 1.0, 1.5].forEach((m) => addLabel("y", `${fmt(m, 1)} m`, null, y(m) - 9));

    // Extremes, found by sampling each minute.
    for (let i = 1; i < 1440; i++) {
      const a = tide((i - 1) / 60), b = tide(i / 60), c = tide((i + 1) / 60);
      if ((b > a && b > c) || (b < a && b < c)) {
        const t = i / 60;
        if (t < 1 || t > 23) continue;
        const hi = b > a;
        addLabel("mk", `${hi ? "cheia" : "seca"} ${hhmm(t)} · ${fmt(b, 2)} m`, pct(x(t), W), y(b) - 4);
      }
    }

    const dot = document.createElement("span");
    dot.className = "tide-dot";
    chart.appendChild(dot);
    const nowEl = document.getElementById("tide-now");
    const place = (t) => {
      dot.style.left = pct(x(t), W);
      dot.style.top = pct(y(tide(t)), H);
      nowLine.setAttribute("x1", x(t)); nowLine.setAttribute("x2", x(t));
    };
    const target = nowHours();
    const label = () => {
      if (nowEl) nowEl.textContent = `agora ${hhmm(target)} · ${fmt(tide(target), 2)} m · ${tideRising(target) ? "enchendo" : "vazando"}`;
    };

    if (hasGsap && !reduce) {
      const len = line.getTotalLength();
      gsap.set(line, { strokeDasharray: len, strokeDashoffset: len });
      const p = { t: 0 };
      place(0);
      gsap.timeline({ delay: 0.5 })
        .to(line, { strokeDashoffset: 0, duration: 1.6, ease: "power2.inOut" })
        .from(labels.children, { opacity: 0, y: 6, stagger: 0.03, duration: 0.4 }, "-=0.8")
        .to(p, { t: target, duration: 1.4, ease: "power3.out", onUpdate: () => place(p.t), onComplete: label }, "-=0.6");
    } else {
      place(target); label();
    }
  }

  /* ---------- Hero phone: hourly swell bars ---------- */
  const swell = [1.0, 1.1, 1.3, 1.4, 1.4, 1.5, 1.6, 1.5, 1.4, 1.3, 1.2, 1.1, 1.0]; // 06h..18h
  function drawHeroBars() {
    const svg = document.querySelector(".scr-bars");
    if (!svg) return;
    const W = 260, base = 56, maxM = 2, bw = W / swell.length;
    const bars = swell.map((m, i) => {
      const h = (m / maxM) * 50;
      const r = el("rect", { x: i * bw + 3, y: base - h, width: bw - 6, height: h, rx: 3, fill: i >= 1 && i <= 3 ? "var(--buoy)" : "var(--screen-tide)", opacity: i >= 1 && i <= 3 ? 1 : 0.55 }, svg);
      return r;
    });
    [6, 12, 18].forEach((h) => {
      const t = el("text", { x: (h - 6) * bw + bw / 2, y: 68, "text-anchor": "middle", fill: "var(--screen-muted)", "font-size": 9, "font-family": "JetBrains Mono, monospace" }, svg);
      t.textContent = `${h}h`;
    });
    if (hasGsap && !reduce) gsap.from(bars, { scaleY: 0, transformOrigin: "50% 100%", stagger: 0.04, duration: 0.6, ease: "back.out(1.6)", delay: 1.1 });
  }

  /* ---------- Feature screens ---------- */
  function drawSwellChart() {
    const svg = document.getElementById("chart-swell");
    if (!svg) return;
    const W = 260, top = 14, bottom = 128, maxM = 2, left = 26;
    const bw = (W - left) / swell.length;
    const y = (m) => bottom - (m / maxM) * (bottom - top);
    [0.5, 1, 1.5, 2].forEach((m) => {
      el("line", { x1: left, x2: W, y1: y(m), y2: y(m), stroke: "rgba(255,255,255,.08)" }, svg);
      el("text", { x: 0, y: y(m) + 3 }, svg).textContent = `${fmt(m, 1)}`;
    });
    swell.forEach((m, i) => {
      el("rect", { x: left + i * bw + 2, y: y(m), width: bw - 4, height: bottom - y(m), rx: 3, fill: "var(--screen-tide)", opacity: m >= 1.5 ? 1 : 0.6 }, svg);
      if (i % 3 === 0) el("text", { x: left + i * bw + bw / 2, y: 144, "text-anchor": "middle" }, svg).textContent = `${6 + i}h`;
    });
    const peak = swell.indexOf(Math.max(...swell));
    el("text", { class: "v", x: left + peak * bw + bw / 2, y: y(swell[peak]) - 5, "text-anchor": "middle" }, svg).textContent = `${fmt(swell[peak], 1)} m`;
  }

  function drawWind() {
    const ul = document.getElementById("wind-list");
    if (!ul) return;
    // Beach faces SE; offshore (terral) blows from the NW quadrant.
    const rows = [[6, 315, 6], [8, 320, 8], [10, 340, 7], [12, 90, 9], [14, 120, 13], [16, 135, 15], [18, 140, 12]];
    const card = (deg) => ["N", "NE", "L", "SE", "S", "SO", "O", "NO"][Math.round(deg / 45) % 8];
    rows.forEach(([h, deg, kn]) => {
      const off = Math.abs(((deg - 315 + 540) % 360) - 180) <= 60;
      const li = document.createElement("li");
      li.innerHTML = `<span>${String(h).padStart(2, "0")}:00</span>
        <svg class="arrow" viewBox="0 0 16 16" style="transform:rotate(${deg + 180}deg)" aria-hidden="true"><path d="M8 1v14M8 1 3.5 6M8 1l4.5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        <span>${kn} nós ${card(deg)}</span>
        <span class="kind ${off ? "kind--off" : "kind--on"}">${off ? "terral" : "maral"}</span>`;
      ul.appendChild(li);
    });
  }

  function drawMiniTide() {
    const svg = document.getElementById("chart-tide");
    if (!svg) return;
    const W = 260, top = 18, bottom = 124, maxM = 1.6, left = 26;
    const x = (t) => left + (t / 24) * (W - left);
    const y = (m) => bottom - (m / maxM) * (bottom - top);
    [0.5, 1, 1.5].forEach((m) => {
      el("line", { x1: left, x2: W, y1: y(m), y2: y(m), stroke: "rgba(255,255,255,.08)" }, svg);
      el("text", { x: 0, y: y(m) + 3 }, svg).textContent = fmt(m, 1);
    });
    let d = "";
    for (let i = 0; i <= 96; i++) { const t = i / 4; d += `${i ? "L" : "M"}${x(t).toFixed(1)},${y(tide(t)).toFixed(1)}`; }
    el("path", { d: `${d}L${x(24)},${bottom}L${x(0)},${bottom}Z`, fill: "rgba(92,198,196,.15)" }, svg);
    el("path", { d, fill: "none", stroke: "var(--screen-tide)", "stroke-width": 2 }, svg);
    [0, 6, 12, 18, 24].forEach((h) => el("text", { x: x(h), y: 142, "text-anchor": "middle" }, svg).textContent = `${h}h`);
    el("circle", { cx: x(11.87), cy: y(tide(11.87)), r: 4, fill: "var(--buoy)" }, svg);
    el("text", { class: "v", x: x(11.87), y: y(tide(11.87)) - 8, "text-anchor": "middle" }, svg).textContent = "11:52";
  }

  function setupSteps() {
    const steps = [...document.querySelectorAll(".step")];
    const screens = [...document.querySelectorAll(".scr")];
    if (!steps.length) return;
    let current = "swell";
    const show = (key) => {
      if (key === current) return;
      const prev = screens.find((s) => s.dataset.for === current);
      const next = screens.find((s) => s.dataset.for === key);
      current = key;
      steps.forEach((s) => s.classList.toggle("is-active", s.dataset.screen === key));
      screens.forEach((s) => s.classList.toggle("is-active", s === next));
      if (hasGsap && !reduce) {
        screens.forEach((s) => {
          gsap.killTweensOf(s);
          if (s === next) gsap.fromTo(s, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: "power2.out" });
          else gsap.to(s, { autoAlpha: 0, y: s === prev ? -16 : 0, duration: 0.25 });
        });
      }
    };
    steps[0].classList.add("is-active");
    if (hasGsap && window.ScrollTrigger) {
      steps.forEach((s) => ScrollTrigger.create({
        trigger: s, start: "top 60%", end: "bottom 60%",
        onToggle: (self) => self.isActive && show(s.dataset.screen),
      }));
    } else {
      const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && show(e.target.dataset.screen)), { rootMargin: "-40% 0px -40% 0px" });
      steps.forEach((s) => io.observe(s));
    }
  }

  /* ---------- Motion ---------- */
  function motion() {
    if (!hasGsap) return;
    if (window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(SplitText);

    const nav = document.querySelector(".nav");
    const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();

    if (reduce) return;

    // Hero entrance: one orchestrated moment.
    const title = document.querySelector(".hero__title");
    const run = () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      if (window.SplitText) {
        const split = SplitText.create(title, { type: "lines,words", mask: "lines" });
        tl.from(split.words, { yPercent: 110, duration: 0.9, stagger: 0.04 });
      } else {
        tl.from(title, { y: 30, opacity: 0, duration: 0.8 });
      }
      tl.from(".hero .eyebrow", { y: 10, opacity: 0, duration: 0.5 }, 0)
        .from([".hero__lede", ".hero__ctas", ".hero__note"], { y: 18, opacity: 0, duration: 0.6, stagger: 0.08 }, 0.35)
        .from(".hero__phone .phone", { y: 60, rotate: 4, opacity: 0, duration: 1.1, ease: "expo.out" }, 0.2);
    };
    document.fonts && document.fonts.ready ? document.fonts.ready.then(run) : run();

    // Ticker: endless drift.
    const track = document.querySelector(".ticker__track");
    const list = track && track.querySelector(".ticker__list");
    if (list) {
      const clone = list.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      track.appendChild(clone);
      const loop = gsap.to(track, { xPercent: -50, ease: "none", duration: 40, repeat: -1 });
      track.addEventListener("mouseenter", () => gsap.to(loop, { timeScale: 0.15, duration: 0.6 }));
      track.addEventListener("mouseleave", () => gsap.to(loop, { timeScale: 1, duration: 0.6 }));
    }

    if (!window.ScrollTrigger) return;

    gsap.to(".hero__phone .phone", { yPercent: -8, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });

    // Counters count up when they enter; resting text already shows the real value.
    document.querySelectorAll(".stat [data-count]").forEach((n) => {
      const end = parseFloat(n.dataset.count);
      const dec = parseInt(n.dataset.decimals || "0", 10);
      const o = { v: 0 };
      ScrollTrigger.create({
        trigger: n, start: "top 85%", once: true,
        onEnter: () => gsap.to(o, { v: end, duration: 1.6, ease: "power2.out", onUpdate: () => (n.textContent = fmt(o.v, dec)) }),
      });
    });

    gsap.utils.toArray(".plan, .faq details, .section-title").forEach((t) => {
      gsap.from(t, { y: 28, opacity: 0.2, duration: 0.8, ease: "power2.out", scrollTrigger: { trigger: t, start: "top 90%", once: true } });
    });

    const cta = document.querySelector(".cta__title");
    if (cta && window.SplitText) {
      const s = SplitText.create(cta, { type: "words" });
      gsap.from(s.words, { yPercent: 40, opacity: 0.15, stagger: 0.06, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: cta, start: "top 85%", once: true } });
    }
  }

  drawTide();
  drawHeroBars();
  drawSwellChart();
  drawWind();
  drawMiniTide();
  setupSteps();
  motion();
})();
