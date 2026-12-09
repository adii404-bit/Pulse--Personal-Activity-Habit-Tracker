import { escapeHtml } from './utils.js';

export function renderBarChart({
  stageEl,
  barsEl,
  tooltipEl,
  bars,
  showComparison = true,
  selectedDateKey = null,
  onBarClick = () => {},
}) {
  const isDense = bars.length > 14;
  barsEl.classList.toggle('is-dense', isDense);

  const signature = `${bars.map((b) => b.id).join('|')}::${showComparison ? 'cmp' : 'nocmp'}`;
  const isSameLayout = barsEl.dataset.signature === signature && barsEl.children.length === bars.length;

  if (isSameLayout) {
    bars.forEach((bar, idx) => {
      const col = barsEl.children[idx];
      col.classList.toggle('is-today', Boolean(bar.isToday));
      col.classList.toggle('is-future', Boolean(bar.isFuture));
      col.classList.toggle(
        'is-active',
        Boolean(selectedDateKey && bar.drillType === 'day' && bar.drillTarget === selectedDateKey)
      );
      col.classList.toggle('show-value', !isDense && !bar.isFuture && bar.percent > 0);
      col._barData = bar;

      const valueTop = col.querySelector('.bar-value-top');
      if (valueTop) valueTop.textContent = bar.isFuture ? '' : `${bar.percent}%`;

      const fill = col.querySelector('.bar-fill');
      if (fill) {
        fill.style.height =
          bar.isFuture || bar.percent === 0 ? '0%' : `${Math.max(4, bar.percent)}%`;
      }

      const ghost = col.querySelector('.bar-prev-ghost');
      if (ghost) {
        ghost.style.height = bar.prevPercent > 0 ? `${Math.max(2, bar.prevPercent)}%` : '0%';
      }

      if (!bar.isFuture) {
        col.setAttribute(
          'aria-label',
          `${bar.fullTitle}: ${bar.percent}% (${bar.done} of ${bar.total} tasks)`
        );
      }
    });
    return;
  }

  barsEl.dataset.signature = signature;
  barsEl.innerHTML = '';
  hideTooltip(tooltipEl);

  bars.forEach((bar, idx) => {
    const col = document.createElement('div');
    col.className = 'bar-col';
    col._barData = bar;
    if (bar.isToday) col.classList.add('is-today');
    if (bar.isFuture) col.classList.add('is-future');
    if (selectedDateKey && bar.drillType === 'day' && bar.drillTarget === selectedDateKey) {
      col.classList.add('is-active');
    }
    if (!isDense && !bar.isFuture && bar.percent > 0) {
      col.classList.add('show-value');
    }

    const showLabel =
      !isDense ||
      idx === 0 ||
      idx === bars.length - 1 ||
      (idx + 1) % 5 === 0 ||
      bar.isToday;

    const plotArea = document.createElement('div');
    plotArea.className = 'bar-plot-area';

    const valueTop = document.createElement('span');
    valueTop.className = 'bar-value-top tabular';
    valueTop.textContent = bar.isFuture ? '' : `${bar.percent}%`;

    const track = document.createElement('div');
    track.className = 'bar-track';

    if (showComparison) {
      const ghost = document.createElement('div');
      ghost.className = 'bar-prev-ghost';
      ghost.style.height = '0%';
      ghost.dataset.targetHeight = bar.prevPercent > 0 ? `${Math.max(2, bar.prevPercent)}%` : '0%';
      track.appendChild(ghost);
    }

    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    fill.style.height = '0%';
    fill.dataset.targetHeight = bar.isFuture || bar.percent === 0 ? '0%' : `${Math.max(4, bar.percent)}%`;
    track.appendChild(fill);

    plotArea.appendChild(valueTop);
    plotArea.appendChild(track);

    const xlabel = document.createElement('span');
    xlabel.className = 'bar-xlabel tabular';
    xlabel.textContent = showLabel ? bar.label : '\u00A0';

    col.appendChild(plotArea);
    col.appendChild(xlabel);

    col.addEventListener('mouseenter', () =>
      showTooltip(stageEl, tooltipEl, col, col._barData, showComparison)
    );
    col.addEventListener('mousemove', () => positionTooltip(stageEl, tooltipEl, col));
    col.addEventListener('mouseleave', () => hideTooltip(tooltipEl));

    if (!bar.isFuture) {
      col.tabIndex = 0;
      col.setAttribute('role', 'button');
      col.setAttribute(
        'aria-label',
        `${bar.fullTitle}: ${bar.percent}% (${bar.done} of ${bar.total} tasks)`
      );
      col.addEventListener('focus', () =>
        showTooltip(stageEl, tooltipEl, col, col._barData, showComparison)
      );
      col.addEventListener('blur', () => hideTooltip(tooltipEl));
      col.addEventListener('click', () => onBarClick(col._barData));
      col.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onBarClick(col._barData);
        }
      });
    }

    barsEl.appendChild(col);
  });

  requestAnimationFrame(() => {
    barsEl.querySelectorAll('.bar-fill, .bar-prev-ghost').forEach((el) => {
      el.style.height = el.dataset.targetHeight || '0%';
    });
  });
}

function showTooltip(stageEl, tooltipEl, colEl, bar, showComparison) {
  const diff = bar.percent - bar.prevPercent;
  const diffStr = diff > 0 ? `+${diff}%` : `${diff}%`;

  let html = `<div class="tooltip-title">${escapeHtml(bar.fullTitle)}</div>`;
  if (bar.isFuture) {
    html += `<div class="tooltip-row"><span>Upcoming</span><span>—</span></div>`;
  } else {
    html += `
      <div class="tooltip-row">
        <span>Completion</span>
        <span class="tooltip-accent tabular">${bar.percent}%</span>
      </div>
      <div class="tooltip-row">
        <span>Tasks done</span>
        <span class="tabular">${bar.done} / ${bar.total}</span>
      </div>
    `;
    if (showComparison) {
      html += `
        <div class="tooltip-row">
          <span>Previous</span>
          <span class="tabular">${bar.prevPercent}% (${diffStr})</span>
        </div>
      `;
    }
  }

  tooltipEl.innerHTML = html;
  positionTooltip(stageEl, tooltipEl, colEl);
  tooltipEl.classList.add('is-visible');
}

function positionTooltip(stageEl, tooltipEl, colEl) {
  const stageRect = stageEl.getBoundingClientRect();
  const colRect = colEl.getBoundingClientRect();
  const rawLeft = colRect.left - stageRect.left + colRect.width / 2;
  const halfWidth = 82;
  const clampedLeft = Math.max(halfWidth, Math.min(stageRect.width - halfWidth, rawLeft));

  tooltipEl.style.left = `${clampedLeft}px`;
  tooltipEl.style.top = `14px`;
}

function hideTooltip(tooltipEl) {
  tooltipEl.classList.remove('is-visible');
}
