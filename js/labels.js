const NS = 'http://www.w3.org/2000/svg';
const COL_LEFT = 0.16; // fraction of stage width where left-hand labels end
const COL_RIGHT = 0.84; // fraction where right-hand labels begin
const GAP = 8;

/**
 * Leader-line labels. Positions are written straight to the DOM every frame
 * (via scene.onFrame), so nothing re-renders during animation.
 *
 * items: [{ id, partKey, text, side: 'left' | 'right', anchor: [x, y, z] }]
 */
export class Labels {
  constructor(root, scene, { onHover, onPick } = {}) {
    this.root = root;
    this.scene = scene;
    this.onHover = onHover;
    this.onPick = onPick;
    this.rows = [];

    this.svg = document.createElementNS(NS, 'svg');
    this.svg.setAttribute('class', 'labels-svg');
    this.svg.setAttribute('aria-hidden', 'true');
    root.append(this.svg);

    scene.onFrame = () => this.frame();
  }

  /** Replace the label set. */
  set(items, interactive) {
    this.colW = null; // force the column widths to be re-measured
    this.rows.forEach((r) => {
      r.g.remove();
      r.btn.remove();
    });
    this.rows = items.map((it) => {
      const g = document.createElementNS(NS, 'g');
      const line = document.createElementNS(NS, 'line');
      const dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('r', '2');
      g.append(line, dot);
      this.svg.append(g);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'label';
      btn.textContent = it.text;
      btn.disabled = !interactive;
      btn.tabIndex = interactive ? 0 : -1;
      btn.addEventListener('pointerenter', () => this.onHover?.(it.partKey));
      btn.addEventListener('pointerleave', () => this.onHover?.(null));
      btn.addEventListener('click', () => this.onPick?.(it.partKey));
      this.root.append(btn);

      return { it, g, line, dot, btn };
    });
    this.scene.invalidate(); // positions are written in the frame callback
  }

  /** Highlight one part's labels and dim the rest (null clears). */
  highlight(key) {
    this.rows.forEach((r) => {
      const hot = key && r.it.partKey === key;
      const dim = key && !hot;
      r.btn.classList.toggle('hot', !!hot);
      r.btn.classList.toggle('dim', !!dim);
      r.g.classList.toggle('dim', !!dim);
    });
  }

  show(on) {
    this.root.classList.toggle('on', on);
  }

  /** Column positions: the usual fractions, pulled inward on narrow screens so no label clips. */
  columns(w) {
    if (this.colW !== w || this.colN !== this.rows.length) {
      this.colW = w;
      this.colN = this.rows.length;
      let left = 0;
      let right = 0;
      for (const r of this.rows) {
        const bw = r.btn.offsetWidth + GAP + 4;
        if (r.it.side === 'left') left = Math.max(left, bw);
        else right = Math.max(right, bw);
      }
      this.colL = Math.max(COL_LEFT * w, left);
      this.colR = Math.min(COL_RIGHT * w, w - right);
    }
    return [this.colL, this.colR];
  }

  frame() {
    const w = this.scene.width;
    const [colLeft, colRight] = this.columns(w);
    for (const r of this.rows) {
      const { it } = r;
      const p = this.scene.project(it.partKey, it.anchor);
      const colX = it.side === 'left' ? colLeft : colRight;
      const x1 = it.side === 'left' ? colX + GAP : colX - GAP;
      r.line.setAttribute('x1', x1);
      r.line.setAttribute('x2', p.x);
      r.line.setAttribute('y1', p.y);
      r.line.setAttribute('y2', p.y);
      r.dot.setAttribute('cx', p.x);
      r.dot.setAttribute('cy', p.y);
      r.btn.style.transform = `translate(${colX}px, ${p.y}px) translate(${
        it.side === 'left' ? '-100%' : '0'
      }, -50%)`;
    }
  }
}
