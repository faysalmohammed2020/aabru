import assert from "node:assert/strict";
import test from "node:test";
import { toCssLength } from "../lib/css-values.ts";
import { lockBodyScroll } from "../lib/body-scroll-lock.ts";

test("runtime lengths retain React pixel units and existing CSS units", () => {
  assert.equal(toCssLength(0), "0px");
  assert.equal(toCssLength(18.5), "18.5px");
  assert.equal(toCssLength(-12), "-12px");
  for (const value of ["70%", "2rem", "calc(100% - 12px)", "var(--size)"]) {
    assert.equal(toCssLength(value), value);
  }
  assert.equal(toCssLength(undefined), undefined);
  assert.equal(toCssLength(null), undefined);
});

function createBody(initial = []) {
  const classes = new Set(initial);
  return {
    classList: {
      contains: (name) => classes.has(name),
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
    },
  };
}

test("nested drawers retain their scroll lock until the last release", () => {
  const body = createBody(["existing-class"]);
  const releaseMenu = lockBodyScroll(body);
  const releaseBag = lockBodyScroll(body);
  releaseMenu();
  releaseMenu();
  assert.equal(body.classList.contains("!overflow-hidden"), true);
  releaseBag();
  assert.equal(body.classList.contains("!overflow-hidden"), false);
  assert.equal(body.classList.contains("existing-class"), true);
});

test("releasing a drawer preserves a pre-existing Tailwind scroll lock", () => {
  const body = createBody(["!overflow-hidden"]);
  lockBodyScroll(body)();
  assert.equal(body.classList.contains("!overflow-hidden"), true);
});
