// Replay the recorded walkthrough: a pointer moves to the next click, then the
// screen that click really gave appears.
//
// The page already contains every screen. What is shown is a function of the
// elapsed time only, which is what lets the reader scrub or jump to a chapter.
// Without JavaScript, and for visitors who prefer reduced motion, the last
// screen stays as a still image.

function createDemoControls({ labels, chapters, duration }) {
  const controls = document.createElement("div");
  controls.className = "ez-demo__controls";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "md-button";
  const progress = document.createElement("input");
  progress.type = "range";
  progress.max = String(duration);
  progress.step = "100";
  progress.setAttribute("aria-label", labels.progress);
  const list = document.createElement("div");
  list.className = "ez-demo__chapters";
  const chapterButtons = chapters.map(({ label, start, end }) => {
    const chapter = document.createElement("button");
    chapter.type = "button";
    chapter.textContent = label;
    // Space the chapters like their screens on the slider above them.
    chapter.style.flexGrow = String(end - start);
    return chapter;
  });
  list.append(...chapterButtons);
  controls.append(button, progress, list);
  return { controls, button, progress, chapterButtons };
}

function mountAppDemo(demo, signal) {
  const model = JSON.parse(demo.querySelector("script").textContent);
  const { labels, chapters, screens, duration } = model;
  const images = [...demo.querySelectorAll(".ez-demo__screen img")];
  const caption = demo.querySelector("figcaption");
  const still = caption.textContent;
  const pointer = document.createElement("span");
  pointer.className = "ez-demo__pointer";
  images[0].parentElement.append(pointer);

  const { controls, button, progress, chapterButtons } = createDemoControls(model);
  demo.querySelector("figure").after(controls);
  demo.dataset.mounted = "";

  let elapsed = duration;
  let previous = null;
  let frame = 0;

  function render() {
    const index = screens.findLastIndex(({ start }) => start <= elapsed);
    const { image, start, end, click, text } = screens[index];
    images.forEach((item, position) => item.toggleAttribute("data-current", position === image));
    if (caption.textContent !== text) caption.textContent = text;

    // The pointer leaves the last click, and reaches the next one in time for
    // the reader to see it land.
    const share = (elapsed - start) / (end - start);
    const from = screens[index - 1]?.click ?? [50, 60];
    const glide = Math.min(Math.max((share - 0.35) / 0.4, 0), 1);
    const eased = glide * glide * (3 - 2 * glide);
    const [x, y] = (click ?? from).map((to, axis) => from[axis] + (to - from[axis]) * eased);
    pointer.style.left = `${x}%`;
    pointer.style.top = `${y}%`;
    pointer.hidden = !click;
    pointer.toggleAttribute("data-click", share > 0.82);

    const current = chapters.findLastIndex((chapter) => chapter.start <= elapsed);
    chapterButtons.forEach((chapter, position) =>
      chapter.toggleAttribute("aria-current", position === current),
    );
    progress.value = elapsed;
    progress.setAttribute("aria-valuetext", `${chapters[current].label}. ${text}`);
    const next = elapsed >= duration ? labels.replay : labels.play;
    button.textContent = frame ? labels.pause : next;
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    render();
  }

  function tick(now) {
    // Bounded, so that a tab left in the background resumes where it was.
    elapsed = Math.min(elapsed + Math.min(now - (previous ?? now), 100), duration);
    previous = now;
    frame = elapsed < duration ? requestAnimationFrame(tick) : 0;
    render();
  }

  function play() {
    cancelAnimationFrame(frame);
    if (elapsed >= duration) elapsed = 0;
    previous = null;
    frame = requestAnimationFrame(tick);
    render();
  }

  button.addEventListener("click", () => (frame ? pause() : play()), { signal });
  progress.addEventListener(
    "input",
    () => {
      elapsed = Number(progress.value);
      pause();
    },
    { signal },
  );
  // An arrow key moves by one screen: a tenth of a second is not noticeable.
  progress.addEventListener(
    "keydown",
    (event) => {
      const forward = ["ArrowRight", "ArrowUp"].includes(event.key);
      if (!forward && !["ArrowLeft", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      elapsed = forward
        ? (screens.find(({ start }) => start > elapsed)?.start ?? duration)
        : (screens.findLast(({ start }) => start < elapsed)?.start ?? 0);
      pause();
    },
    { signal },
  );
  chapterButtons.forEach((chapter, index) =>
    chapter.addEventListener(
      "click",
      () => {
        elapsed = chapters[index].start;
        play();
      },
      { signal },
    ),
  );

  // Start once, when the reader reaches the demo.
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        if (!frame && elapsed >= duration) play();
      }
    },
    { threshold: 0.4 },
  );
  observer.observe(demo);
  render();

  signal.addEventListener("abort", () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    for (const image of images) delete image.dataset.current;
    caption.textContent = still;
    delete demo.dataset.mounted;
    pointer.remove();
    controls.remove();
  });
}

// document$ emits on every page load, including instant navigation. Each
// emission stops the demo of the page being left before mounting the new one.
let demoLifetime = new AbortController();

document$.subscribe(() => {
  demoLifetime.abort();
  demoLifetime = new AbortController();
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  if (still.matches) return;

  const { signal } = demoLifetime;
  document.querySelectorAll(".ez-demo").forEach((demo) => mountAppDemo(demo, signal));
  still.addEventListener("change", () => demoLifetime.abort(), { signal });
});
