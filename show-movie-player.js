"use strict";

const SHOW_MOVIE_TIMING = new URLSearchParams(location.search).has("showTiming");

async function playShowMovie(rounds, mc) {
  const ctx = SND.ctx;
  let track = BGM.playing;
  // The MC may have used the opening seconds of main in his own sequence.
  // Restart from the head if the movie's first entrance would be too close.
  if (track?.name !== "main" || TIME_SCALE !== 1 ||
      ctx.currentTime - track.playbackStart > ShowMoviePlan.firstRounds[0].start - .5) {
    track = await bgm("main", BGM_VOLUME.main, null, { restart: true, rate: TIME_SCALE });
  }
  const plan = ShowMoviePlan.build(rounds, FRONT_ROW.key, track?.src.buffer.duration ?? 69.822);
  if (!plan.scenes.length) return plan.vault;

  const rate = track?.src.playbackRate.value ?? TIME_SCALE;
  const audioClock = ctx?.state === "running" && !!track;
  const wallStart = show2Now();
  const now = () => audioClock ? (audioOutputTime(ctx) - track.playbackStart) * rate :
    (show2Now() - wallStart) * rate / 1000;
  const sounds = [];
  if (audioClock) {
    function book(name, volume, seconds) {
      const at = track.playbackStart + seconds / rate;
      if (at <= ctx.currentTime) return;
      const handle = directorPreviewSfx(name, volume, at);
      if (handle) sounds.push(handle);
    }
    for (const cue of plan.scenes) {
      book(cue.scene === "freeze" ? "stop" : "whoosh", .26, cue.offset + cue.start);
      book("jingle_reveal", .52, cue.offset + cue.reveal);
      book("land", .57, cue.offset + cue.land);
    }
    if (mc?.quick) {
      const hit = mcTransitionSfx("hit", { vol: .32, at: track.playbackStart + plan.scenes[0].start / rate });
      if (hit) sounds.push(hit);
    }
  }

  const last = plan.scenes.at(-1);
  const handoff = last.offset + last.end;
  const old = { rig: V.camRig, fixed: V.fixedView, paused: show2State.canPauseNow };
  let aspect = V.camera.aspect;
  let wide = arenaPose("wide"), side = arenaPose("side");
  let index = 0, shot = null, revealed = false, landed = false, finished = false, step;
  let previousEnd = 0, elapsed = -Infinity;
  let nameShownAt = -Infinity;
  const logCue = (cue, type) => {
    if (!SHOW_MOVIE_TIMING) return;
    // Measure after the animation callback has submitted this frame to WebGL.
    queueMicrotask(() => {
      const actual = now() - cue.offset;
      const target = cue[type];
      console.info("[show-movie]", JSON.stringify({
        round: cue.round, type, track: cue.track, occurrence: cue.occurrence,
        target, actual: +actual.toFixed(3), deltaMs: Math.round((actual - target) * 1000 / rate),
      }));
    });
  };

  function drawBetween(t, next) {
    const gap = next.offset + next.start - previousEnd;
    const progress = clamp01((t - previousEnd) / gap);
    const blend = show2Config.camera && gap > 1.5 && index > 0 ?
      Math.sin(Math.PI * progress) ** 2 * .8 : 0;
    const pose = index < plan.scenes.length / 2 ? wide : side;
    V.camera.position.copy(V.homePos).add(V.camOffset).lerp(pose.pos, blend);
    V.camera.quaternion.copy(V.homeQuat).slerp(pose.quat, blend);
    arenaSetWide(blend > .12);
  }

  show2State.canPauseNow = true;
  V.fixedView = true;
  V.camRig = () => {};
  V.shakeAmt = 0;
  try {
    await new Promise((resolve, reject) => {
      step = () => {
        if (show2State.paused || (audioClock && ctx.state !== "running")) return;
        if (show2State.pauseRequested) {
          show2PauseNow();
          return;
        }
        try {
          elapsed = Math.max(elapsed, now());
          if (V.camera.aspect !== aspect) {
            aspect = V.camera.aspect;
            wide = arenaPose("wide");
            side = arenaPose("side");
            if (shot) {
              shot.dispose();
              shot = createShowMovieScene(plan.scenes[index]);
            }
          }
          while (index < plan.scenes.length) {
            const cue = plan.scenes[index];
            const t = elapsed - cue.offset;
            if (t < cue.start) {
              drawBetween(elapsed, cue);
              return;
            }
            if (!shot) {
              focusAnnouncement(cue.keys, true);
              show2Round();
              crowdReact("round", index);
              shot = createShowMovieScene(cue);
            }
            const revealNow = !revealed && t >= cue.reveal;
            const landNow = !landed && t >= cue.land;
            if (revealNow) {
              revealed = true;
              nameShownAt = elapsed;
              show2SetPhase("reveal", "NOW REVEALING", cue.keys.map(key => seats[key].name));
            }
            if (landNow) {
              landed = true;
              shot.land();
              pairCount += cue.keys.length;
            }
            shot.draw(t);
            if (revealNow) logCue(cue, "reveal");
            if (landNow) {
              logCue(cue, "land");
              show2State.done = show2State.total - hidden.size;
              show2Publish();
              show2React();
            }
            // Keep the names on the board if the reveal frame was skipped during a stall.
            if (t < cue.end || (index < plan.scenes.length - 1 &&
                elapsed < plan.scenes[index + 1].offset + plan.scenes[index + 1].start &&
                elapsed - nameShownAt < .75)) return;
            shot.dispose();
            shot = null;
            focusAnnouncement([], true);
            previousEnd = cue.offset + cue.end;
            revealed = landed = false;
            index++;
          }
          if (elapsed >= handoff) {
            finished = true;
            resolve();
            activeTweens.delete(step);
          }
        } catch (error) {
          activeTweens.delete(step);
          reject(error);
        }
      };
      activeTweens.add(step);
    });
  } finally {
    activeTweens.delete(step);
    shot?.dispose();
    if (!finished) for (const handle of sounds) handle.stop(.06);
    V.camRig = old.rig;
    V.fixedView = old.fixed;
    V.camera.position.copy(V.homePos).add(V.camOffset);
    V.camera.quaternion.copy(V.homeQuat);
    V.shakeAmt = 0;
    arenaSetWide(false);
    focusAnnouncement([], true);
    show2State.canPauseNow = old.paused;
  }
  return plan.vault;
}
