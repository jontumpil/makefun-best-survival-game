// input.js — keyboard and mouse, gathered in one place. The rest of
// the game asks questions (left()? attackPressed?) instead of
// listening to events itself. One-shot presses are queued by the
// event handlers and drained once per frame by the game loop.

export function makeInput(canvas) {
  const held = new Set();
  const pressedQueue = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, worldX: 0, worldY: 0 };

  const down = (code) => held.has(code);
  const tap = (code) => {
    if (!pressedQueue.has(code)) return false;
    pressedQueue.delete(code);
    return true;
  };

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressedQueue.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) { mouse.down = true; mouse.clicked = true; }
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    left: () => down('KeyA') || down('ArrowLeft'),
    right: () => down('KeyD') || down('ArrowRight'),
    up: () => down('KeyW') || down('ArrowUp'),
    down: () => down('KeyS') || down('ArrowDown'),
    interact: () => tap('KeyE'),
    eat: () => tap('KeyF'),
    craftToggle: () => tap('KeyC') || tap('KeyB'),
    cancel: () => tap('Escape'),
    confirm: () => tap('Enter') || tap('Space'),
    recipeTap: () => {
      for (const code of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5']) {
        if (tap(code)) return code.slice(-1);
      }
      return null;
    },
    aimX: 0,
    aimY: 0,
    mouse,
    endFrame() {
      mouse.clicked = false;
      pressedQueue.clear();
    },
  };
}
