type ScrollBody = Pick<HTMLElement, "classList">;

const locks = new WeakMap<ScrollBody, { count: number; alreadyLocked: boolean }>();

/** Keep scrolling locked until every open drawer or dialog has released it. */
export function lockBodyScroll(body: ScrollBody = document.body) {
  let state = locks.get(body);
  if (!state) {
    state = { count: 0, alreadyLocked: body.classList.contains("!overflow-hidden") };
    locks.set(body, state);
  }
  state.count += 1;
  body.classList.add("!overflow-hidden");

  let released = false;
  return () => {
    if (released) return;
    released = true;
    state.count -= 1;
    if (state.count > 0) return;
    if (!state.alreadyLocked) body.classList.remove("!overflow-hidden");
    locks.delete(body);
  };
}
