// Harbor Cup: keyboard and mouse, read into one small input state the match
// step consumes. One file, one job: what the human is pressing right now.

/** The actions the match understands, as key names and mouse buttons. */
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_SHOOT = 'shoot';
export const ACTION_PASS = 'pass';
export const ACTION_SPRINT = 'sprint';

const KEY_ACTIONS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: ACTION_SHOOT,
  KeyX: ACTION_PASS,
  KeyZ: ACTION_PASS,
  ShiftLeft: ACTION_SPRINT,
  ShiftRight: ACTION_SPRINT,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
};

/**
 * Listen on `element` (the canvas) and `window`, and return the live input
 * state plus one-shot action flags the loop drains each frame. `toPitch`
 * converts a mouse position on the canvas into pitch coordinates, or null
 * when the click lands outside the pitch.
 */
export function createInput(element, toPitch) {
  const held = new Set();
  const pressed = new Set();
  let mouseTarget = null;
  let mouseDown = false;

  function codeOf(event) {
    return event.code;
  }

  function onKeyDown(event) {
    const action = KEY_ACTIONS[codeOf(event)];
    if (!action) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(codeOf(event))) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(action);
    held.add(action);
  }

  function onKeyUp(event) {
    const action = KEY_ACTIONS[codeOf(event)];
    if (!action) return;
    held.delete(action);
  }

  function onMouseDown(event) {
    mouseDown = true;
    const target = toPitch(event.clientX, event.clientY);
    if (target) mouseTarget = target;
  }

  function onMouseUp() {
    mouseDown = false;
  }

  function onBlur() {
    held.clear();
    mouseDown = false;
  }

  element.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    /** Movement this frame: -1..1 on each axis, from keys held down. */
    moveVector() {
      const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      const y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      return { x, y };
    },

    /** The match step's input for this frame; one-shot flags are drained. */
    read() {
      const move = this.moveVector();
      const state = {
        moveX: move.x,
        moveY: move.y,
        sprint: held.has(ACTION_SPRINT),
        shoot: pressed.has(ACTION_SHOOT),
        pass: pressed.has(ACTION_PASS) || mouseDown,
        passTarget: mouseTarget,
      };
      pressed.clear();
      mouseTarget = null;
      return state;
    },

    /** True once when an action key was pressed since the last drain. */
    takeAction(action) {
      const had = pressed.has(action);
      if (had) pressed.delete(action);
      return had;
    },

    /** Clear every held key and pending press (on pause, on focus loss). */
    clear() {
      held.clear();
      pressed.clear();
      mouseDown = false;
      mouseTarget = null;
    },
  };
}
