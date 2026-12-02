/* Exhibit pages. Slides, the essay, and the video live in data/exhibits.json.
   A slide is { "src", "alt", "title", "caption" }. src is relative to docs/. */
(function () {
  "use strict";

  const exhibit = document.querySelector("[data-exhibit]");
  if (!exhibit) return;

  const root = document.body.dataset.root || "./";
  const key = exhibit.dataset.exhibit;
  const viewport = exhibit.querySelector(".viewport");
  const track = exhibit.querySelector(".track");
  const prev = exhibit.querySelector("[data-prev]");
  const next = exhibit.querySelector("[data-next]");
  const count = exhibit.querySelector("[data-count]");
  let index = 0;

  function show(nextIndex) {
    const slides = track.querySelectorAll(".slide");
    const total = slides.length || 1;
    index = (nextIndex + total) % total;
    track.style.transform = "translateX(" + (-index * 100) + "%)";
    count.textContent = (index + 1) + " of " + total;
    const lone = total < 2;
    prev.disabled = lone;
    next.disabled = lone;
  }

  prev.addEventListener("click", () => show(index - 1));
  next.addEventListener("click", () => show(index + 1));
  exhibit.querySelector(".carousel").addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") show(index + 1);
    if (event.key === "ArrowLeft") show(index - 1);
  });

  let startX = null;
  viewport.addEventListener("pointerdown", (event) => { startX = event.clientX; });
  viewport.addEventListener("pointerup", (event) => {
    if (startX === null) return;
    const delta = event.clientX - startX;
    if (delta > 50) show(index - 1);
    if (delta < -50) show(index + 1);
    startX = null;
  });

  show(0);

  function sitePath(src) {
    if (!src || /^(https?:|data:)/.test(src)) return src;
    return root + src.replace(/^\//, "");
  }

  fetch(root + "data/exhibits.json")
    .then((response) => {
      if (!response.ok) throw new Error("missing exhibits");
      return response.json();
    })
    .then((data) => {
      const entry = data.exhibits && data.exhibits[key];
      if (!entry) return;

      if (entry.slides && entry.slides.length) {
        track.replaceChildren();
        for (const slide of entry.slides) {
          const figure = document.createElement("figure");
          figure.className = "slide";
          const frame = document.createElement("div");
          frame.className = "frame";
          const image = document.createElement("img");
          image.src = sitePath(slide.src);
          image.alt = slide.alt || "";
          frame.append(image);
          const caption = document.createElement("figcaption");
          const title = document.createElement("h3");
          title.textContent = slide.title || "";
          const text = document.createElement("p");
          text.textContent = slide.caption || "";
          caption.append(title, text);
          figure.append(frame, caption);
          track.append(figure);
        }
        show(0);
      }

      if (entry.essay && entry.essay.length) {
        const body = exhibit.querySelector(".essay-body");
        body.replaceChildren();
        for (const paragraph of entry.essay) {
          const p = document.createElement("p");
          p.textContent = paragraph;
          body.append(p);
        }
      }

      const video = entry.video || {};
      const caption = exhibit.querySelector(".film .caption");
      if (video.caption && caption) caption.textContent = video.caption;
      if (!video.src) return;

      const frame = exhibit.querySelector(".film-frame");
      frame.classList.remove("is-empty");
      frame.replaceChildren();
      const youtube = String(video.src).match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
      if (youtube) {
        const iframe = document.createElement("iframe");
        iframe.src = "https://www.youtube-nocookie.com/embed/" + youtube[1];
        iframe.title = video.title || "Exhibit video";
        iframe.allowFullscreen = true;
        frame.append(iframe);
        return;
      }
      const player = document.createElement("video");
      player.controls = true;
      player.preload = "metadata";
      player.src = sitePath(video.src);
      frame.append(player);
    })
    .catch(() => { /* The placeholder copy in the page stays. */ });
})();
