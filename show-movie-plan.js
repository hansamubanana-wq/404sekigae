"use strict";

const ShowMoviePlan = (() => {
  const { bpm, phase, markers } = DirectorMainPlan;
  const seconds = beat => Math.round((phase + beat * 60 / bpm) * 1000) / 1000;
  const firstScenes = ["space", "freeze", "turnback", "swap"];
  const firstRounds = firstScenes.map((scene, index) => {
    const round = index + 1;
    const marker = type => markers.find(m => m.track === "main" &&
      m.occurrence === 1 && m.round === round && m.type === type).time;
    const entranceBeat = Math.round((marker("entrance") - phase) * bpm / 60);
    const land = marker("land");
    return {
      scene, round, track: "main", occurrence: 1, start: seconds(entranceBeat),
      reveal: marker("reveal"), land, end: seconds(Math.round((land - phase) * bpm / 60) + 2),
    };
  });
  // Four ordinary slots finish the first pass. Subsequent passes have ten slots.
  const firstPass = [80, 92, 104, 116];

  function build(rounds, frontKey, loopSeconds) {
    const last = rounds.at(-1);
    const vault = last?.includes(frontKey) ? last : null;
    const ordinary = vault ? rounds.slice(0, -1) : rounds;
    const scenes = ordinary.map((keys, index) => {
      let cue = firstRounds[index];
      if (!cue) {
        const afterFirstFour = index - firstRounds.length;
        const repeat = afterFirstFour - firstPass.length;
        const beat = repeat < 0 ? firstPass[afterFirstFour] : 8 + (repeat % 10) * 12;
        const occurrence = repeat < 0 ? 1 : 2 + Math.floor(repeat / 10);
        cue = {
          scene: "pair", round: index + 1, track: "main", occurrence,
          start: seconds(beat), reveal: seconds(beat + 4), land: seconds(beat + 8), end: seconds(beat + 10),
        };
      }
      const offset = (cue.occurrence - 1) * loopSeconds;
      return {
        ...cue, keys, offset,
        finalPair: !vault && cue.scene === "pair" && index === ordinary.length - 1,
      };
    });
    return { scenes, vault };
  }
  return { build, firstRounds };
})();
