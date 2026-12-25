(() => {
  const root = document.getElementById("timeline");
  const all = (s) => [...root.querySelectorAll(s)];
  const legs = all(".leg"),
    routes = all("[data-route]"),
    train = root.querySelector(".traveller");
  const net = root.querySelector(".network"),
    fly = root.querySelector(".fly");
  const motion = root.querySelector(".motion"),
    reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let muted = reduce.matches,
    hover = -1,
    pin = -1,
    current = -1,
    frame = 0,
    dirty = true;
  let stops = [],
    paths = [],
    lastStop;
  function paint() {
    const n = hover >= 0 ? hover : pin >= 0 ? pin : current;
    legs.forEach((leg, i) => {
      leg.classList.toggle("hot", n === i);
      leg.querySelector(".track").setAttribute("aria-pressed", pin === i);
    });
    routes.forEach((b) => b.classList.toggle("hot", +b.dataset.route === n));
  }
  function measure() {
    const box = net.getBoundingClientRect();
    paths = legs.map((leg) => {
      const dot = leg.querySelector("circle").getBoundingClientRect();
      return {
        y: dot.top + dot.height / 2 - box.top,
        x: dot.left + dot.width / 2 - box.left,
        color: getComputedStyle(leg).getPropertyValue("--c"),
      };
    });
    stops = all(".leg .stoprow:not([hidden])").map((row) => ({
      row,
      y: row.getBoundingClientRect().top - box.top + 25,
    }));
    dirty = false;
  }
  // Always use the browser's own scroll position. No synthetic momentum or scroll lock.
  function ride() {
    frame = 0;
    if (dirty) measure();
    const r = net.getBoundingClientRect();
    const limit = Math.max(
      1,
      document.documentElement.scrollHeight - innerHeight,
    );
    const bottom = Math.max(
      0,
      1 - (limit - scrollY) / Math.max(1, innerHeight * 0.45),
    );
    const aim = innerHeight * 0.43 - r.top;
    const y = Math.max(
      paths[0].y,
      Math.min(r.height, aim + bottom * Math.max(0, r.height - aim)),
    );
    let index = paths.findLastIndex((p) => p.y <= y);
    if (index < 0) index = 0;
    const a = paths[index],
      next = paths[index + 1];
    let x = a.x;
    if (next)
      x += (next.x - a.x) * Math.min(1, Math.max(0, (y - next.y + 34) / 30));
    const active = r.top < innerHeight * 0.92 && r.bottom > 0 && !muted;
    train.hidden = !active;
    if (active) {
      train.style.transform = `translate3d(${x}px,${y}px,0)`;
      train.style.setProperty("--signal", a.color);
    }
    const n = active ? index : -1;
    if (n !== current) {
      current = n;
      paint();
    }
    const near = active ? stops.find((s) => Math.abs(s.y - y) < 22)?.row : null;
    if (near !== lastStop) {
      lastStop?.classList.remove("arriving");
      near?.classList.add("arriving");
      lastStop = near;
    }
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(ride);
  }
  function layout() {
    dirty = true;
    queue();
  }
  function setMotion(off) {
    muted = off;
    motion.textContent = off ? "Motion off" : "Motion on";
    motion.setAttribute("aria-pressed", !off);
    root.classList.toggle("quiet", off);
    layout();
  }
  motion.hidden = false;
  motion.onclick = () => setMotion(!muted);
  setMotion(muted);
  // Quarto's smooth-scroll handler doesn't account for the fixed navbar here.
  document.querySelector(".career-jump")?.addEventListener("click", (event) => {
    if (
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    if (location.hash !== "#timeline") history.pushState(null, "", "#timeline");
    root.focus({ preventScroll: true });
    root.scrollIntoView({
      block: "start",
      behavior: muted ? "instant" : "smooth",
    });
  });
  reduce.addEventListener("change", (e) => setMotion(e.matches));
  legs.forEach((leg, i) => {
    const track = leg.querySelector(".track");
    track.onpointerenter = () => {
      hover = i;
      paint();
    };
    track.onpointerleave = () => {
      hover = -1;
      paint();
    };
    track.onclick = () => {
      pin = pin === i ? -1 : i;
      paint();
    };
  });
  routes.forEach((b) => {
    const i = +b.dataset.route;
    b.onpointerenter = b.onfocus = () => {
      hover = i;
      fly.textContent = all(".seg")[i].getAttribute("aria-label");
      fly.hidden = false;
      paint();
    };
    b.onpointerleave = b.onblur = () => {
      hover = -1;
      fly.hidden = true;
      paint();
    };
    b.onclick = () => {
      pin = -1;
      legs[i].querySelector(".linehead").focus({ preventScroll: true });
      legs[i].scrollIntoView({
        block: "start",
        behavior: muted ? "instant" : "smooth",
      });
    };
  });
  all("button.event,.linehead").forEach((b, i) => {
    const note = b.nextElementSibling;
    note.id = "career-note-" + i;
    note.hidden = true;
    b.setAttribute("aria-expanded", false);
    b.setAttribute("aria-controls", note.id);
    b.onclick = () => {
      note.hidden = !note.hidden;
      b.setAttribute("aria-expanded", !note.hidden);
      b.querySelector("b").textContent = note.hidden ? "+" : "−";
      layout();
    };
  });
  all("[data-filter]").forEach(
    (b) =>
      (b.onclick = () => {
        all("[data-filter]").forEach((a) =>
          a.setAttribute("aria-pressed", a === b),
        );
        all("[data-type]").forEach(
          (e) =>
            (e.hidden =
              b.dataset.filter !== "all" &&
              e.dataset.type !== b.dataset.filter),
        );
        layout();
      }),
  );
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      hover = pin = -1;
      fly.hidden = true;
      paint();
    }
  });
  root.classList.add("ready");
  const observer = new ResizeObserver(layout);
  observer.observe(net);
  legs.forEach((l) => observer.observe(l));
  addEventListener("resize", layout);
  addEventListener("scroll", queue, { passive: true });
  document.fonts.ready.then(layout);
  layout();
})();
