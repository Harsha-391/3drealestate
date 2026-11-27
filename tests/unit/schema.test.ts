import assert from "node:assert/strict";
import { test } from "node:test";
import sample from "../../content/project";
import { parseProject, type ProjectInput } from "../../lib/schema";

const clone = (): ProjectInput => structuredClone(sample);

test("the sample project is valid", () => {
  assert.doesNotThrow(() => parseProject(sample));
});

test("duplicate ids fail", () => {
  const c = clone();
  c.rooms.push({ ...c.rooms[0] });
  assert.throws(() => parseProject(c), /duplicate room id "l1-living"/);
});

test("links to unknown rooms fail", () => {
  const c = clone();
  c.links.push({ from: "l1-living", to: "nowhere", hotspot: { yaw: 0, pitch: 0 }, arrivalView: { yaw: 0, pitch: 0 } });
  assert.throws(() => parseProject(c), /unknown room "nowhere"/);
});

test("a start room on another floor fails", () => {
  const c = clone();
  c.floors[0].startRoomId = "l2-living";
  assert.throws(() => parseProject(c), /is on floor "level-02"/);
});

test("polygon points outside the hero fail", () => {
  const c = clone();
  c.floors[0].polygon = [[0, 0], [9999, 0], [0, 10]];
  assert.throws(() => parseProject(c), /points must lie inside the 2752×1536 hero/);
});

test("absolute or parent asset paths fail", () => {
  const c = clone();
  c.rooms[0].panorama = "../secret.jpg";
  assert.throws(() => parseProject(c), /relative path/);
});
