/* Highway timeline. Lanes come from data/timeline.json.
   Add an event later as:
   { "id", "year", "layer", "title", "endYear?", "summary?", "href?" }
   Turning a layer off removes its lane. The pavement still runs 1890–2026. */
(function () {
  "use strict";

  const mount = document.querySelector("[data-timeline]");
  if (!mount) return;

  const root = document.body.dataset.root || "./";
  const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  fetch(root + "data/timeline.json")
    .then((response) => {
      if (!response.ok) throw new Error("missing timeline");
      return response.json();
    })
    .then(render)
    .catch(() => {
      const note = document.createElement("p");
      note.className = "timeline-error";
      note.textContent = "The highway could not be loaded.";
      mount.replaceChildren(note);
    });

  function render(data) {
    const start = data.start;
    const end = data.end;
    const span = end - start;
    mount.style.setProperty("--start", start);
    mount.style.setProperty("--end", end);

    const requested = new URLSearchParams(location.search).get("layers");
    const active = new Set(
      requested
        ? requested.split(",").filter((id) => data.layers.some((layer) => layer.id === id))
        : data.layers.map((layer) => layer.id)
    );

    const toggles = document.createElement("div");
    toggles.className = "layer-bar";
    toggles.setAttribute("role", "group");
    toggles.setAttribute("aria-label", "Highway lanes");

    const legend = document.createElement("ul");
    legend.className = "era-legend";
    for (const era of data.eras) {
      const item = document.createElement("li");
      const swatch = document.createElement("span");
      swatch.className = "swatch " + era.id;
      swatch.setAttribute("aria-hidden", "true");
      item.append(swatch, document.createTextNode(era.name));
      legend.append(item);
    }

    const decades = document.createElement("div");
    decades.className = "decade-rail";
    decades.setAttribute("role", "group");
    decades.setAttribute("aria-label", "Jump to a year");
    const decadeYears = [];
    for (let year = start; year < end; year += 10) decadeYears.push(year);
    if (decadeYears[decadeYears.length - 1] !== end) decadeYears.push(end);
    for (const year of decadeYears) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.year = String(year);
      button.textContent = String(year);
      button.addEventListener("click", () => scrollToYear(year));
      decades.append(button);
    }

    const note = document.createElement("p");
    note.className = "travel-note";
    const readout = document.createElement("span");
    const hint = (data.events || []).length
      ? " · Drag, or use the arrow keys, to travel the road."
      : " · Drag, or use the arrow keys, to travel the road. Events are not on it yet.";
    note.append(readout, hint);

    const scroller = document.createElement("div");
    scroller.className = "highway-scroll";
    scroller.tabIndex = 0;
    scroller.setAttribute("role", "region");
    scroller.setAttribute("aria-label", "Highway from " + start + " to " + end);

    const highway = document.createElement("div");
    highway.className = "highway";

    const ruler = document.createElement("div");
    ruler.className = "ruler";
    ruler.append(document.createElement("div"));
    ruler.firstChild.className = "shoulder-space";
    const rulerTrack = document.createElement("div");
    rulerTrack.className = "ruler-track";
    for (const year of decadeYears) {
      const tick = document.createElement("span");
      tick.className = "tick";
      tick.style.left = ((year - start) / span * 100) + "%";
      if (year === start) tick.style.transform = "none";
      if (year === end) tick.style.transform = "translateX(-100%)";
      tick.textContent = String(year);
      rulerTrack.append(tick);
    }
    ruler.append(rulerTrack);

    const eraRow = document.createElement("div");
    eraRow.className = "era-names";
    const eraSpace = document.createElement("div");
    eraSpace.className = "shoulder-space";
    const eraTrack = document.createElement("div");
    eraTrack.className = "era-track";
    for (const era of data.eras) {
      const label = document.createElement("span");
      label.className = "era-name";
      label.style.left = ((era.start - start) / span * 100) + "%";
      label.style.width = ((era.end - era.start) / span * 100) + "%";
      label.textContent = era.name;
      eraTrack.append(label);
    }
    eraRow.append(eraSpace, eraTrack);

    const lanes = document.createElement("div");
    lanes.className = "lanes";

    for (const layer of data.layers) {
      const lane = document.createElement("div");
      lane.className = "lane";
      lane.dataset.layer = layer.id;
      if (!active.has(layer.id)) lane.classList.add("is-off");

      const sign = document.createElement("div");
      sign.className = "lane-sign";
      const plate = layer.exhibit ? document.createElement("a") : document.createElement("span");
      plate.className = "guide-sign";
      plate.textContent = layer.name;
      if (layer.exhibit) {
        plate.href = root + layer.exhibit;
        plate.title = "Open the exhibit";
      }
      sign.append(plate);

      const bed = document.createElement("div");
      bed.className = "lane-bed";
      for (const era of data.eras) {
        const seg = document.createElement("div");
        seg.className = "seg " + era.id;
        seg.style.left = ((era.start - start) / span * 100) + "%";
        seg.style.width = ((era.end - era.start) / span * 100) + "%";
        for (const part of ["edge-top", "divider", "outer-bottom"]) {
          const line = document.createElement("span");
          line.className = part;
          line.setAttribute("aria-hidden", "true");
          seg.append(line);
        }
        bed.append(seg);
      }

      const events = (data.events || []).filter((event) => event.layer === layer.id);
      if (!events.length) {
        const empty = document.createElement("p");
        empty.className = "empty-lane";
        empty.textContent = "Open lane";
        bed.append(empty);
      }
      for (const event of events) {
        if (event.endYear && event.endYear > event.year) {
          const bar = document.createElement("span");
          bar.className = "span-bar";
          bar.style.left = ((event.year - start) / span * 100) + "%";
          bar.style.width = ((Math.min(event.endYear, end) - event.year) / span * 100) + "%";
          bed.append(bar);
        }
        const marker = document.createElement("button");
        marker.type = "button";
        marker.className = "marker";
        marker.style.left = ((event.year - start) / span * 100) + "%";
        const when = event.endYear ? event.year + "–" + event.endYear : String(event.year);
        marker.setAttribute("aria-label", event.title + ", " + when);
        const label = document.createElement("span");
        label.className = "marker-label";
        label.textContent = event.year + " · " + event.title;
        marker.append(label);
        if (event.href) {
          marker.addEventListener("click", () => { location.href = event.href; });
        }
        bed.append(marker);
      }

      lane.append(sign, bed);
      lanes.append(lane);

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "layer-toggle";
      toggle.textContent = layer.name;
      toggle.setAttribute("aria-pressed", active.has(layer.id) ? "true" : "false");
      toggle.addEventListener("click", () => {
        const on = toggle.getAttribute("aria-pressed") !== "true";
        toggle.setAttribute("aria-pressed", on ? "true" : "false");
        lane.classList.toggle("is-off", !on);
        if (on) active.add(layer.id);
        else active.delete(layer.id);
        writeLayers();
        updateReadout();
      });
      toggles.append(toggle);
    }

    highway.append(ruler, eraRow, lanes);
    scroller.append(highway);
    mount.replaceChildren(toggles, legend, decades, note, scroller);

    scroller.addEventListener("keydown", (event) => {
      const step = Math.max(220, scroller.clientWidth * 0.35);
      if (event.key === "ArrowRight") {
        scroller.scrollBy({ left: step, behavior: motion ? "smooth" : "auto" });
        event.preventDefault();
      } else if (event.key === "ArrowLeft") {
        scroller.scrollBy({ left: -step, behavior: motion ? "smooth" : "auto" });
        event.preventDefault();
      }
    });

    let frame = 0;
    scroller.addEventListener("scroll", () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateReadout);
    }, { passive: true });

    function yearAt(clientX) {
      const trackRect = rulerTrack.getBoundingClientRect();
      const ratio = (clientX - trackRect.left) / trackRect.width;
      return start + ratio * span;
    }

    function scrollToYear(year) {
      const scrollerRect = scroller.getBoundingClientRect();
      const sign = lanes.querySelector(".lane-sign");
      const signWidth = sign ? sign.getBoundingClientRect().width : 0;
      // The sign sticks to the left edge once the road moves, so aim at that
      // parked position rather than wherever the sign sits before scrolling.
      const targetX = scrollerRect.left + signWidth + 16;
      const delta = ((year - yearAt(targetX)) / span) * rulerTrack.getBoundingClientRect().width;
      scroller.scrollBy({ left: delta, behavior: motion ? "smooth" : "auto" });
    }

    function updateReadout() {
      const sign = lanes.querySelector(".lane-sign");
      const leftEdge = sign ? sign.getBoundingClientRect().right : scroller.getBoundingClientRect().left;
      const rightEdge = scroller.getBoundingClientRect().right;
      const year0 = yearAt(leftEdge);
      const year1 = yearAt(rightEdge);
      const a = Math.max(start, Math.round(year0));
      const b = Math.min(end, Math.round(year1));
      const open = lanes.querySelectorAll(".lane:not(.is-off)").length;
      const laneWord = open === 1 ? "lane" : "lanes";
      readout.textContent = a + "–" + b + " · " + open + " " + laneWord + " open";
      const here = decadeYears.reduce((best, year) => (year <= a ? year : best), decadeYears[0]);
      decades.querySelectorAll("button").forEach((button) => {
        button.classList.toggle("is-here", Number(button.dataset.year) === here);
      });
    }

    function writeLayers() {
      const params = new URLSearchParams(location.search);
      if (active.size === data.layers.length) params.delete("layers");
      else params.set("layers", [...active].join(","));
      const query = params.toString();
      history.replaceState(null, "", query ? "?" + query : location.pathname);
    }

    updateReadout();
  }
})();
