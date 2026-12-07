/* Highway timeline. Lanes come from data/timeline.json.
   Add an event later as:
   { "id", "year", "layer", "title", "endYear?", "ongoing?", "summary?", "href?", "image?" }
   Each event is a dot at its year. A vehicle caption says the years it was
   on sale: a span, a single year, or through the present when ongoing is set.
   Hover or focus a dot for its photograph. Turning a layer off removes its lane. */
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

    const search = document.createElement("form");
    search.className = "vehicle-search";
    search.setAttribute("role", "search");
    search.addEventListener("submit", (event) => event.preventDefault());
    const searchLabel = document.createElement("label");
    searchLabel.textContent = "Search for a vehicle";
    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.placeholder = "Make or model";
    searchInput.autocomplete = "off";
    searchInput.spellcheck = false;
    searchInput.setAttribute("aria-label", "Search for a vehicle");
    const searchCount = document.createElement("p");
    searchCount.className = "search-count";
    searchCount.setAttribute("aria-live", "polite");
    searchLabel.append(searchInput);
    search.append(searchLabel, searchCount);
    const marks = [];
    const controls = [];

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

      const events = (data.events || []).filter((event) => event.layer === layer.id)
        .slice()
        .sort((a, b) => a.year - b.year);
      if (!events.length) {
        const empty = document.createElement("p");
        empty.className = "empty-lane";
        empty.textContent = "Open lane";
        bed.append(empty);
      }
      events.forEach((event, index) => {
        let slot = 0;
        for (let earlier = index - 1; earlier >= 0 && event.year - events[earlier].year <= 2; earlier--) {
          slot += 1;
        }
        const marker = document.createElement("button");
        marker.type = "button";
        marker.className = "marker";
        marker.style.left = ((event.year - start) / span * 100) + "%";
        marker.style.top = "calc(50% + " + ((slot % 3) * 22 - 11) + "px)";
        const when = whenOf(event);
        const titledWithYear = String(event.title).startsWith(String(event.year));
        marker.setAttribute("aria-label", titledWithYear ? event.title : event.title + ", " + when);
        if (event.image || event.layer === "vehicles") {
          watch(marker, event);
        } else {
          const label = document.createElement("span");
          label.className = "marker-label";
          label.textContent = titledWithYear ? event.title : when + " · " + event.title;
          marker.append(label);
        }
        if (event.href) {
          marker.addEventListener("click", () => { location.href = event.href; });
        }
        marks.push({ marker: marker, event: event });
        bed.append(marker);
      });

      lane.append(sign, bed);
      lanes.append(lane);

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "layer-toggle";
      toggle.textContent = layer.name;
      toggle.setAttribute("aria-pressed", active.has(layer.id) ? "true" : "false");
      toggle.addEventListener("click", () => {
        setLane(layer.id, toggle.getAttribute("aria-pressed") !== "true");
      });
      controls.push({ id: layer.id, lane: lane, toggle: toggle });
      toggles.append(toggle);
    }

    function setLane(id, on) {
      const control = controls.find((item) => item.id === id);
      if (!control || active.has(id) === on) return;
      control.toggle.setAttribute("aria-pressed", on ? "true" : "false");
      control.lane.classList.toggle("is-off", !on);
      if (on) active.add(id);
      else active.delete(id);
      writeLayers();
      updateReadout();
    }

    highway.append(ruler, eraRow, lanes);
    scroller.append(highway);
    mount.replaceChildren(search, toggles, legend, decades, note, scroller);

    let shownYear = null;
    let searchTimer = 0;
    searchInput.addEventListener("input", () => {
      const result = paintSearch();
      clearTimeout(searchTimer);
      if (!result.query) {
        shownYear = null;
        return;
      }
      searchTimer = setTimeout(() => {
        if (result.firstYear == null || result.firstYear === shownYear) return;
        shownYear = result.firstYear;
        result.layers.forEach((id) => setLane(id, true));
        const lane = lanes.querySelector('.lane[data-layer="vehicles"]');
        if (lane && result.layers.has("vehicles")) {
          lane.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
        scrollToYear(result.firstYear);
      }, 220);
    });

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

    const preview = document.createElement("div");
    preview.className = "marker-preview";
    preview.hidden = true;
    const previewImage = document.createElement("img");
    previewImage.alt = "";
    const previewText = document.createElement("p");
    preview.append(previewImage, previewText);
    document.body.append(preview);
    let openMarker = null;

    function normName(value) {
      return String(value)
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .replace(/\s+/g, " ");
    }

    function searchWords(query) {
      return normName(query)
        .replace(/\bchevy\b/g, "chevrolet")
        .replace(/\bvw\b/g, "volkswagen")
        .split(" ")
        .filter(Boolean);
    }

    function titleMatches(title, query) {
      const words = searchWords(query);
      if (words.join("").length < 2) return false;
      const hayWords = normName(title).split(" ").filter(Boolean);
      return words.every((word) => hayWords.some((hay, index) => {
        if (hay === word || (word.length >= 2 && hay.startsWith(word))) return true;
        let joined = "";
        for (let i = index; i < hayWords.length && joined.length < word.length; i++) {
          joined += hayWords[i];
          if (joined === word) return true;
        }
        return false;
      }));
    }

    function paintSearch() {
      const query = searchInput.value;
      const words = searchWords(query);
      const searching = words.join("").length >= 2;
      let vehicles = 0;
      let others = 0;
      let firstYear = null;
      const layers = new Set();
      marks.forEach((item) => {
        const hit = searching && titleMatches(item.event.title, query);
        item.marker.classList.toggle("is-hit", hit);
        item.marker.classList.toggle("is-dim", searching && !hit);
        if (!hit) return;
        if (item.event.layer === "vehicles") vehicles += 1;
        else others += 1;
        layers.add(item.event.layer);
        if (firstYear == null || item.event.year < firstYear) firstYear = item.event.year;
      });
      if (!searching) searchCount.textContent = "";
      else if (!vehicles && !others) searchCount.textContent = "No vehicle by that name";
      else if (!others) searchCount.textContent = vehicles + (vehicles === 1 ? " vehicle" : " vehicles");
      else searchCount.textContent = vehicles + (vehicles === 1 ? " vehicle" : " vehicles") + ", " + others + (others === 1 ? " other mark" : " other marks");
      return { query: searching, firstYear: firstYear, layers: layers };
    }

    function saleYears(event) {
      if (event.ongoing) return event.year + "–present";
      if (event.endYear && event.endYear !== event.year) return event.year + "–" + event.endYear;
      return String(event.year);
    }

    function whenOf(event) {
      const years = saleYears(event);
      return event.layer === "vehicles" ? "on sale " + years : years;
    }

    function watch(node, event) {
      node.addEventListener("mouseenter", () => showPreview(node, event));
      node.addEventListener("mouseleave", () => hidePreview(node));
      node.addEventListener("focus", () => showPreview(node, event));
      node.addEventListener("blur", () => hidePreview(node));
    }

    function showPreview(marker, event) {
      openMarker = marker;
      if (event.image) {
        previewImage.hidden = false;
        previewImage.src = root + String(event.image).replace(/^\//, "");
      } else {
        previewImage.hidden = true;
        previewImage.removeAttribute("src");
      }
      if (event.layer === "vehicles") {
        previewText.replaceChildren(event.title);
        previewText.append(document.createElement("br"), "On sale " + saleYears(event));
      } else {
        previewText.replaceChildren(event.year + " · " + event.title);
      }
      if (event.summary) {
        previewText.append(document.createElement("br"), event.summary);
      }
      preview.hidden = false;
      placePreview();
    }

    function hidePreview(marker) {
      if (openMarker !== marker) return;
      openMarker = null;
      preview.hidden = true;
    }

    function placePreview() {
      if (!openMarker) return;
      const mark = openMarker.getBoundingClientRect();
      const road = scroller.getBoundingClientRect();
      const sign = lanes.querySelector(".lane:not(.is-off) .lane-sign");
      const signRight = sign ? sign.getBoundingClientRect().right : road.left;
      const visibleLeft = Math.max(mark.left, signRight + 4);
      const visibleRight = Math.min(mark.right, road.right - 4);
      const visibleTop = Math.max(mark.top, road.top);
      const visibleBottom = Math.min(mark.bottom, road.bottom);
      if (visibleRight <= visibleLeft || visibleBottom <= visibleTop) {
        preview.hidden = true;
        return;
      }
      preview.hidden = false;
      const card = preview.getBoundingClientRect();
      let left = (visibleLeft + visibleRight) / 2 - card.width / 2;
      let top = visibleTop - card.height - 10;
      if (top < 8) top = visibleBottom + 10;
      left = Math.max(8, Math.min(left, window.innerWidth - card.width - 8));
      preview.style.left = left + "px";
      preview.style.top = top + "px";
    }

    let frame = 0;
    scroller.addEventListener("scroll", () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        updateReadout();
        placePreview();
      });
    }, { passive: true });
    window.addEventListener("scroll", () => placePreview(), { passive: true });
    window.addEventListener("resize", () => placePreview());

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
