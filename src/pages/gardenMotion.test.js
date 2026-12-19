import assert from "node:assert/strict";
import test from "node:test";
import { advancePlayer, bubblePosition, gardenLayout, guestAt, overlaps, spawn, terracePoint, walk, walkingSpeed } from "./gardenMotion.js";

test("continuous movement ramps up, caps, then returns to walking after stopping", () => {
  for (const scale of [1, gardenLayout(100).scale]) {
    let actor = spawn({ x: 100, y: 600 });
    const goal = { x: 1500, y: 600 };
    let previous = 0;
    for (let i = 0; i < 180; i++) {
      const next = advancePlayer(actor, goal, 1 / 60, scale);
      const speed = (next.x - actor.x) * scale * 60;
      if (i <= 72) assert.ok(Math.abs(speed - walkingSpeed) < 1e-6);
      if (i === 108) assert.ok(Math.abs(speed - walkingSpeed * 1.75) < 1e-6);
      if (i >= 144) assert.ok(Math.abs(speed - walkingSpeed * 2.5) < 1e-6);
      assert.ok(speed >= previous - 1e-6);
      previous = speed;
      actor = next;
    }
    const turned = advancePlayer(actor, { x: actor.x, y: 800 }, 0.05, scale);
    assert.ok((turned.y - actor.y) * scale > walkingSpeed * 0.05);
    const stopped = advancePlayer(turned, { x: turned.x + 1, y: turned.y }, 0.05, scale);
    assert.equal(stopped.walking, false);
    const resumed = advancePlayer(stopped, { x: 1500, y: stopped.y }, 0.05, scale);
    assert.ok(Math.abs((resumed.x - stopped.x) * scale - walkingSpeed * 0.05) < 1e-6);
    assert.deepEqual(advancePlayer(actor, goal, Infinity, scale), spawn(goal));
  }
});

test("garden expands without collisions through 100 wishes plus a featured guest", () => {
  let previous = 1;
  for (let size = 0; size <= 101; size++) {
    const { spots, scale } = gardenLayout(size);
    assert.equal(spots.length, size);
    assert.ok(scale >= previous);
    previous = scale;
    for (const [i, { x, y }] of spots.entries()) {
      assert.deepEqual(terracePoint(x, y), { x, y });
      assert.equal(overlaps(spots[i], spots, i, scale), false);
    }
  }
});

test("wishes near the edges fit the current view and leave the zoom controls clear", () => {
  for (const width of [320, 390, 1024]) {
    const view = { width, height: 560 };
    const tools = { left: width - 55, bottom: 155 };
    const bubble = { width: 240, height: 120 };
    for (const x of [5, width / 2, width - 5]) {
      for (const top of [5, 150, 430]) {
        const pos = bubblePosition({ x, top, bottom: top + 110 }, bubble, view, tools);
        assert.ok(pos.left >= 10 && pos.left + bubble.width <= width - 10);
        assert.ok(pos.top >= 10 && pos.top + bubble.height <= view.height - 10);
        assert.ok(pos.top >= tools.bottom + 10 || pos.left + bubble.width <= tools.left - 10);
        assert.ok(pos.tip >= 20 && pos.tip <= bubble.width - 20);
        assert.equal(pos.flip, top === 5);
      }
    }
  }
});

test("18 guests and the featured wish have separate starting positions", () => {
  const guests = Array.from({ length: 19 }, (_, i) => guestAt(i));
  for (const [i, guest] of guests.entries()) {
    assert.equal(overlaps(guest, guests, i), false);
  }
});

test("walks from the steps to both corners stay on the terrace and stop", () => {
  for (const x of [0, 1600]) {
    for (const y of [0, 1000]) {
      const goal = terracePoint(x, y);
      let actor = spawn(terracePoint(800, 933));
      for (let i = 0; i < 200; i++) {
        actor = walk(actor, goal, 10);
        assert.deepEqual(terracePoint(actor.x, actor.y), { x: actor.x, y: actor.y });
        if (!actor.walking) break;
      }
      assert.deepEqual(actor, spawn(goal));
    }
  }
});

test("stride follows distance and reduced motion goes straight to the goal", () => {
  const goal = { x: 800, y: 400 };
  const step = walk(spawn(), goal, 45);
  assert.equal(step.phase, Math.PI);
  assert.equal(Math.cos(step.heading), -1);
  assert.deepEqual(walk(step, goal, Infinity), spawn(goal));
});

test("side steps mirror each other and reverse without flashing the rear view", () => {
  const left = { x: 300, y: 700 };
  const right = { x: 1300, y: 700 };
  const start = spawn({ x: 800, y: 700 });
  let a = start, b = start;
  for (let i = 0; i < 24; i++) {
    const prev = a;
    a = walk(a, i < 9 ? left : right, 3);
    b = walk(b, i < 9 ? right : left, 3);
    assert.ok(Math.abs(a.heading + b.heading) < 1e-6);
    assert.ok(Math.abs(a.heading - prev.heading) <= 0.301);
    assert.ok(Math.cos(a.heading) >= 0);
    assert.equal(a.phase, b.phase);
  }
  assert.equal(a.heading, Math.PI / 2);
});
