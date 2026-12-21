export function gestures(stage, { preview, release, step }) {
  let drag;
  let suppressUntil = 0;

  function cancel() {
    if (drag?.locked) release(false);
    drag = null;
  }

  stage.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') return;
    if (!event.isPrimary || drag) return cancel();
    suppressUntil = 0;
    if (event.clientX < 22 || event.clientX > innerWidth - 22 || !getSelection().isCollapsed) return;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      width: stage.clientWidth, start: event.timeStamp,
    };
  });

  stage.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.locked) {
      const dy = event.clientY - drag.y;
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) <= Math.abs(dy) * 1.15 || !getSelection().isCollapsed) return cancel();
      drag.locked = true;
      drag.direction = -Math.sign(dx);
      if (stage.hasPointerCapture(event.pointerId) || event.target.hasPointerCapture(event.pointerId)) {
        stage.setPointerCapture(event.pointerId);
      }
    }
    const distance = Math.max(0, -dx * drag.direction);
    drag.progress = Math.min(1, distance / drag.width);
    preview(drag.direction, drag.progress);
  });

  stage.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    if (drag.locked) {
      suppressUntil = performance.now() + 400;
      const distance = drag.progress * drag.width;
      const quick = distance >= 36 && distance > (event.timeStamp - drag.start) * 0.55;
      release(drag.progress >= 0.25 || quick);
    }
    drag = null;
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    stage.addEventListener(type, event => {
      if (event.pointerId === drag?.id && (type === 'pointercancel' || event.target === stage)) cancel();
    });
  }
  stage.addEventListener('click', event => {
    if (event.detail && performance.now() < suppressUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  let sum = 0;
  let locked = false;
  let last = -Infinity;
  stage.addEventListener('wheel', event => {
    if (event.ctrlKey || drag) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientWidth : 1;
    const dx = event.deltaX * unit;
    if (!dx || Math.abs(dx) <= Math.abs(event.deltaY * unit) * 1.6) return;
    if (event.timeStamp - last > 210) {
      locked = false;
      sum = 0;
    }
    last = event.timeStamp;
    if (event.cancelable) event.preventDefault();
    if (locked) return;
    if (dx * sum < 0) sum = 0;
    sum += dx;
    if (Math.abs(sum) >= 45) {
      locked = true;
      step(Math.sign(sum));
    }
  }, { passive: false });

  return () => { drag = null; };
}
