// Lumen Drift v4 — keyboard and mouse.
// One job: turn raw events into one clean input frame the ship can read.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  const pressed = new Set(); // edge-triggered keys, consumed once per frame

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    pressed.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  };
  const up = (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const move = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
  };
  const click = (e) => {
    move(e);
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('click', click);

  function frame() {
    const f = {
      thrust: keys.has('w') || keys.has('ArrowUp'),
      left: keys.has('a') || keys.has('ArrowLeft'),
      right: keys.has('d') || keys.has('ArrowRight'),
      boost: keys.has('Shift'),
      scan: keys.has('e'),
      pause: pressed.has('p'),
      confirm: pressed.has('Enter'),
      refuel: pressed.has('r'),
      buy1: pressed.has('1'),
      buy2: pressed.has('2'),
      buy3: pressed.has('3'),
      // Snapshot the click now: mouse is one shared object, so reading its
      // flag after this frame would see the cleared value.
      click: mouse.clicked ? { x: mouse.clickX, y: mouse.clickY } : null,
      mouse,
    };
    pressed.clear();
    mouse.clicked = false;
    return f;
  }

  return { frame, keys };
}
