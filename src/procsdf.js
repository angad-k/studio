// Figure 1 on /procsdf/: a loop that can be paused, and a button that puts the app itself in its place.
// The build strips comment lines and indentation, so keep every comment on its own line.
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const still = document.querySelector(".live__still");
  const video = still.querySelector("video");
  const pause = $("hero-pause");
  const attempt = $("hero-try");
  let frame = null;
  // whether the reader wants the loop to run; scrolling away only pauses it for a while
  let wanted = !matchMedia("(prefers-reduced-motion: reduce)").matches && !(navigator.connection && navigator.connection.saveData);
  let visible = false;

  const load = () => {
    if (video.dataset.ready) return;
    video.dataset.ready = "1";
    for (const type of ["webm", "mp4"]) {
      if (!video.dataset[type]) continue;
      const source = document.createElement("source");
      source.src = video.dataset[type];
      source.type = "video/" + type;
      video.append(source);
    }
    video.load();
  };
  const update = () => {
    pause.textContent = wanted ? "Pause" : "Play";
    pause.hidden = !!frame;
    if (wanted && visible && !frame) {
      load();
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };
  // the still stays until there is a frame to show
  video.addEventListener("playing", () => video.classList.add("is-shown"));
  pause.addEventListener("click", () => {
    wanted = !wanted;
    update();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(still);

  attempt.addEventListener("click", () => {
    if (frame) {
      frame.remove();
      frame = null;
    } else {
      frame = document.createElement("iframe");
      frame.src = attempt.dataset.app;
      frame.title = "ProcSDF: drag to turn the scene, scroll or pinch to zoom";
      still.after(frame);
    }
    still.hidden = !!frame;
    attempt.textContent = frame ? "Back to the video" : "Try it here";
    update();
  });
  update();
})();
