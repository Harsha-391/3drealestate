import assert from "node:assert/strict";
import { test } from "node:test";
import { initialState, reduce, stateUrl, type Event, type State } from "../../components/experience/machine";

const run = (s: State, ...events: Event[]) => events.reduce(reduce, s);
const facade = initialState(null);
const enter: Event = { type: "ENTER", floorId: "f1", roomId: "a", clip: true };

test("enter waits for both the clip and the panorama", () => {
  const s1 = run(facade, enter, { type: "CLIP_DONE" });
  assert.equal(s1.phase, "entering");
  assert.equal(run(s1, { type: "PANO_SETTLED" }).phase, "tour");
  assert.equal(run(facade, enter, { type: "PANO_SETTLED" }, { type: "CLIP_DONE" }).phase, "tour");
});

test("without a clip, the panorama alone finishes entering", () => {
  assert.equal(run(facade, { ...enter, clip: false } as Event, { type: "PANO_SETTLED" }).phase, "tour");
});

test("skip always reaches the tour", () => {
  assert.equal(run(facade, enter, { type: "SKIP" }).phase, "tour");
});

test("repeat clicks during a transition are ignored", () => {
  const s = run(facade, enter);
  assert.equal(reduce(s, { ...enter, floorId: "f2" } as Event), s);
  assert.equal(reduce(s, { type: "GO_ROOM", roomId: "b" }), s);
  assert.equal(reduce(s, { type: "SELECT", floorId: "f2" }), s);
});

test("back walks the room trail, then exits to the facade", () => {
  const tour = run(facade, enter, { type: "SKIP" }, { type: "GO_ROOM", roomId: "b" }, { type: "GO_ROOM", roomId: "c" });
  const back1 = run(tour, { type: "BACK" });
  assert.deepEqual(back1, { phase: "tour", floorId: "f1", roomId: "b", trail: ["a"] });
  const out = run(back1, { type: "BACK" }, { type: "BACK" });
  assert.equal(out.phase, "exiting");
  assert.deepEqual(run(out, { type: "EXIT_DONE" }), facade);
});

test("deep links and browser navigation skip the clip", () => {
  assert.deepEqual(initialState({ floorId: "f1", roomId: "b" }), { phase: "tour", floorId: "f1", roomId: "b", trail: [] });
  const s = run(facade, { type: "URL", route: { floorId: "f1", roomId: "b" } });
  assert.equal(s.phase, "tour");
  assert.equal(run(s, { type: "URL", route: null }).phase, "exiting");
});

test("browser back inside a floor pops the trail instead of growing it", () => {
  const tour = run(initialState({ floorId: "f1", roomId: "a" }), { type: "GO_ROOM", roomId: "b" });
  assert.deepEqual(run(tour, { type: "URL", route: { floorId: "f1", roomId: "a" } }), {
    phase: "tour",
    floorId: "f1",
    roomId: "a",
    trail: [],
  });
});

test("state maps to the right URL", () => {
  assert.equal(stateUrl(facade), "/");
  assert.equal(stateUrl(run(facade, enter)), "/floor/f1/a");
  assert.equal(stateUrl({ phase: "exiting", floorId: "f1" }), "/");
});
