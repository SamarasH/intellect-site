const canvas = document.querySelector('.workflow-flow');
const context = canvas?.getContext('2d');

if (context) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const font = getComputedStyle(canvas).fontFamily;
  const colors = {
    ink: '#163628',
    muted: '#4d695b',
    line: '#adccba',
    signal: '#278158',
    bright: '#86dfaa',
    card: '#fbfdfa',
    engine: '#122d22',
  };
  const marketSamples = [17, 19, 18, 21, 23, 22, 25, 24, 22, 23, 21, 19, 20, 18];
  const apiEndpoints = ['/markets', '/sources', '/signals'];
  const offerSamples = [
    ['A17', '$24.90'], ['B04', '$37.45'], ['C38', '$56.20'], ['D52', '$18.75'],
    ['E09', '$42.60'], ['F71', '$31.25'], ['G26', '$63.80'],
  ];
  const dashboardOffers = [
    { name: 'A', prices: [23, 26, 24, 27, 25], interval: 1320, offset: 0, color: '#19734e' },
    { name: 'B', prices: [30, 28, 32, 29, 31], interval: 1690, offset: 215, color: '#3c647e' },
  ];
  let width;
  let height;
  let frame = 0;
  let time = 0;
  let previousTick;
  let visible = false;

  function panel(x, y, w, h, radius, fill, border) {
    context.beginPath();
    context.roundRect(x, y, w, h, radius);
    context.fillStyle = fill;
    context.fill();
    if (border) {
      context.strokeStyle = border;
      context.stroke();
    }
  }

  function text(value, x, y, size, weight = 550, color = colors.ink) {
    context.fillStyle = color;
    context.font = `${weight} ${size}px ${font}`;
    context.fillText(value, x, y);
  }

  function dot(x, y, radius, color) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
  }

  function sparkline(samples, x, y, w, h) {
    const points = samples.map(([position, value]) => [x + w * position, y + h * (1 - value / 34)]);
    context.beginPath();
    context.moveTo(x, y + h);
    for (const point of points) context.lineTo(...point);
    context.lineTo(x + w, y + h);
    context.closePath();
    context.fillStyle = '#e3f1e7';
    context.fill();

    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.strokeStyle = colors.signal;
    context.stroke();
    const [lastX, lastY] = points.at(-1);
    dot(lastX, lastY, 2.5, colors.signal);
  }

  function marketChart(x, y, w, h, active) {
    const position = active ? time / 560 : 0;
    const start = Math.floor(position);
    const fraction = position - start;
    const intervals = 7;
    const sampleAt = index => marketSamples[(start + index) % marketSamples.length];
    const interpolate = index => sampleAt(index) + fraction * (sampleAt(index + 1) - sampleAt(index));
    const points = [[0, interpolate(0)]];
    for (let index = 1; index <= intervals; index++) {
      points.push([(index - fraction) / intervals, sampleAt(index)]);
    }
    if (fraction) points.push([1, interpolate(intervals)]);
    sparkline(points, x, y, w, h);
  }

  function line(fromX, fromY, toX, toY, color) {
    context.beginPath();
    context.moveTo(fromX, fromY);
    context.lineTo(toX, toY);
    context.strokeStyle = color;
    context.stroke();
  }

  function apiTrace(x, y, w, h, active) {
    const wide = w >= 120;
    const interval = 2100;
    const phase = active ? time % interval / interval : 1;
    const endpoint = apiEndpoints[active ? Math.floor(time / interval) % apiEndpoints.length : 0];
    const waiting = phase < .28;
    const glow = active ? .55 + .45 * Math.sin(time / 160) : 1;
    const inset = wide ? 10 : 5;
    const railY = y + h * .82;
    panel(x, y, w, h, 0, '#e8f1ec');
    panel(x + inset, y + h * .12, wide ? 32 : 20, wide ? 17 : 13, 3, '#d2e7da');
    context.globalAlpha = .6 + .4 * glow;
    text('API', x + inset + (wide ? 7 : 4), y + h * .12 + (wide ? 12 : 9), wide ? 9 : 7, 720, colors.signal);
    context.globalAlpha = 1;
    if (wide) text(`GET ${endpoint}`, x + inset + 41, y + h * .12 + 12, 12, 630);
    else text(endpoint, x + inset, y + h * .49, 8, 620);
    text(waiting ? (wide ? 'Request sent…' : 'Request…') : (wide ? '200 OK · JSON' : '200 OK'),
      x + inset, y + h * (wide ? .61 : .68), wide ? 11 : 8, 650, colors.signal);
    line(x + inset, railY, x + w - inset, railY, '#b7cfc0');
    const progress = Math.min(1, phase / .6);
    dot(x + inset + progress * (w - inset * 2), railY, wide ? 3 : 2, colors.signal);
  }

  function priceTable(x, y, w, h, active) {
    const headerHeight = Math.min(15, h * .16);
    const bodyY = y + headerHeight;
    const bodyHeight = h - headerHeight;
    const rowHeight = bodyHeight / offerSamples.length;
    const fontSize = Math.min(11, rowHeight * .78);
    const divider = x + w * .42;
    panel(x, y, w, h, 3, '#eef6ef');
    context.save();
    context.clip();
    context.fillStyle = '#d1e6d7';
    context.fillRect(x, y, w, headerHeight);
    const headerBaseline = y + headerHeight * .75;
    text('Code', x + 3, headerBaseline, fontSize, 680);
    context.textAlign = 'right';
    text('Price', x + w - 3, headerBaseline, fontSize, 680);
    context.textAlign = 'left';
    context.beginPath();
    context.rect(x, bodyY, w, bodyHeight);
    context.clip();

    const elapsed = active ? time : 0;
    const rowInterval = 820;
    const first = Math.floor(elapsed / rowInterval);
    const transition = Math.max(0, (elapsed % rowInterval - 360) / (rowInterval - 360));
    const shift = rowHeight * transition ** 2 * (3 - 2 * transition);
    const visibleRows = offerSamples.length + Number(shift > 0);
    for (let index = 0; index < visibleRows; index++) {
      const sample = (first + index) % offerSamples.length;
      const [code, price] = offerSamples[sample];
      const row = bodyY + index * rowHeight - shift;
      if (sample % 2 === 0) {
        context.fillStyle = '#e5f0e7';
        context.fillRect(x, row, w, rowHeight);
      }
      line(x, row + rowHeight, x + w, row + rowHeight, colors.line);
      text(code, x + 3, row + rowHeight * .76, fontSize, 500, colors.muted);
      context.textAlign = 'right';
      text(price, x + w - 3, row + rowHeight * .76, fontSize, 650);
      context.textAlign = 'left';
    }
    line(divider, bodyY, divider, y + h, colors.line);
    context.restore();
  }

  function battery(x, y, w, h, active) {
    const charge = active ? Math.min(1, (time % 4200 + 220) / 3400) : 1;
    panel(x + w + 1, y + h * .31, 4, h * .38, 1, '#86b69b');
    panel(x, y, w, h, 4, '#244638', '#83b598');
    const slot = (w - 8) / 5;
    for (let index = 0; index < 5; index++) {
      const fill = Math.max(0, Math.min(1, charge * 5 - index));
      panel(x + 4 + index * slot, y + 4, slot - 2, h - 8, 1, '#365d4c');
      if (fill > 0) panel(x + 4 + index * slot, y + 4, (slot - 2) * fill, h - 8, 1, fill < 1 ? colors.bright : '#60c38a');
    }
  }

  function offerPrice(offer, step) {
    const count = offer.prices.length;
    return offer.prices[((step % count) + count) % count];
  }

  function priceHistory(offer, x, y, w, h, end) {
    const window = 6750;
    const start = end - window;
    let step = Math.floor((start + offer.offset) / offer.interval);
    const priceY = price => y + h * (32.7 - price) / 10.4;
    const xAt = instant => x + w * (instant - start) / window;
    context.beginPath();
    context.moveTo(x, priceY(offerPrice(offer, step)));
    let instant = (step + 1) * offer.interval - offer.offset;
    while (instant <= end) {
      context.lineTo(xAt(instant), priceY(offerPrice(offer, step)));
      step++;
      context.lineTo(xAt(instant), priceY(offerPrice(offer, step)));
      instant += offer.interval;
    }
    const endpointY = priceY(offerPrice(offer, step));
    context.lineTo(x + w, endpointY);
    context.strokeStyle = offer.color;
    context.lineWidth = 1.5;
    context.stroke();
    dot(x + w, endpointY, 2, offer.color);
    context.lineWidth = 1;
  }

  function dashboard(x, y, w, h, compact, active) {
    const readoutWidth = Math.min(w * .47, compact ? 44 : 104);
    const chartWidth = w - readoutWidth - (compact ? 8 : 15);
    const readoutX = x + w - readoutWidth;
    for (const fraction of [.2, .5, .8]) {
      line(x, y + h * fraction, x + chartWidth, y + h * fraction, '#dfe9e2');
    }
    line(readoutX - 4, y, readoutX - 4, y + h, colors.line);

    const end = active ? time : 0;
    const rowHeight = h / 2;
    const fontSize = Math.min(compact ? 9 : 14, rowHeight * .8);
    dashboardOffers.forEach((offer, index) => {
      priceHistory(offer, x, y + 2, chartWidth, h - 4, end);
      const elapsed = end + offer.offset;
      const step = Math.floor(elapsed / offer.interval);
      const age = step ? elapsed % offer.interval : 540;
      const flash = age < 540 ? (1 - age / 540) * (.58 + .42 * Math.cos(age / 540 * Math.PI * 4)) : 0;
      const row = y + index * rowHeight;
      if (flash) panel(readoutX, row + 1, readoutWidth, rowHeight - 2, 3, `rgba(134, 223, 170, ${flash * .35})`);
      const baseline = row + rowHeight * .76;
      text(offer.name, readoutX + 3, baseline, fontSize * .78, 700, offer.color);
      context.textAlign = 'right';
      text(`$${offerPrice(offer, step)}`, readoutX + readoutWidth - 3, baseline, fontSize, 680, flash > .25 ? offer.color : colors.ink);
      context.textAlign = 'left';
    });
  }

  function marketReport(x, y, w, h, compact, active) {
    const pieRadius = Math.min(h / 2 - 1, w * .2);
    const pieWidth = Math.max(pieRadius * 2 + 8, w * .28);
    const divider = x + w - pieWidth;
    const base = y + h;
    const barGap = (w - pieWidth - (compact ? 5 : 12)) / 7;
    for (let item = 0; item < 7; item++) {
      const baseline = 8 + (item * 7) % 21;
      const movement = active ? 2 * Math.sin(time / 520 + item * .65) : 0;
      const barHeight = Math.min(h, (baseline + movement) * (compact ? .65 : 1));
      panel(x + item * barGap, base - barHeight, barGap * .59, barHeight, 2, item % 2 ? '#90c6a9' : colors.signal);
    }
    line(divider, y, divider, base, colors.line);

    const phase = active ? time / 670 : 0;
    const lead = .48 + .1 * Math.sin(phase);
    const middle = .30 + .07 * Math.sin(phase + 2.2);
    const slices = [[lead, colors.signal], [middle, '#90c6a9'], [1 - lead - middle, '#c6e0d0']];
    const centerX = divider + pieWidth / 2;
    const centerY = y + h / 2;
    let angle = -Math.PI / 2;
    for (const [share, color] of slices) {
      const end = angle + share * 2 * Math.PI;
      context.beginPath();
      context.moveTo(centerX, centerY);
      context.arc(centerX, centerY, pieRadius, angle, end);
      context.closePath();
      context.fillStyle = color;
      context.fill();
      context.strokeStyle = colors.card;
      context.stroke();
      angle = end;
    }
  }

  function flow(fromX, fromY, toX, toY, phase, speed, active) {
    const middle = (fromY + toY) / 2;
    const point = t => {
      const remaining = 1 - t;
      const start = remaining ** 3;
      const first = 3 * remaining ** 2 * t;
      const second = 3 * remaining * t ** 2;
      const end = t ** 3;
      return [(start + first) * fromX + (second + end) * toX, start * fromY + (first + second) * middle + end * toY];
    };
    context.beginPath();
    context.moveTo(fromX, fromY);
    context.bezierCurveTo(fromX, middle, toX, middle, toX, toY);
    context.strokeStyle = colors.line;
    context.lineWidth = 1.5;
    context.stroke();
    if (!active) return;

    for (const offset of [0, .48]) {
      const progress = (time / speed + phase + offset) % 1;
      const fade = Math.sin(Math.PI * progress);
      const [x, y] = point(progress);
      for (let index = 7; index >= 0; index--) {
        const [trailX, trailY] = point(Math.max(0, progress - index * .014));
        context.globalAlpha = fade * (1 - index / 8) * .68;
        dot(trailX, trailY, 2 + (7 - index) * .25, colors.signal);
      }
      context.globalAlpha = fade;
      dot(x, y, 3.2, colors.bright);
      context.globalAlpha = 1;
    }
  }

  function draw() {
    if (!width || !height) return;
    const compact = width < 600;
    const active = !reducedMotion.matches;
    const center = width / 2;
    const side = Math.max(12, width * .075);
    const gap = compact ? 7 : width * .025;
    const inputWidth = (width - 2 * side - 2 * gap) / 3;
    const inputY = Math.max(16, height * .065);
    const inputHeight = compact ? 115 : 156;
    const engineWidth = Math.min(width * .68, 294);
    const engineY = Math.max(height * .43, inputY + inputHeight + 24);
    const engineHeight = compact ? 52 : 76;
    const outGap = compact ? 12 : width * .085;
    const outWidth = (width - 2 * side - outGap) / 2;
    const outHeight = Math.min(compact ? 93 : 126, height * .22);
    const outY = height - outHeight - Math.max(16, height * .075);
    context.clearRect(0, 0, width, height);
    context.lineCap = 'round';
    context.lineJoin = 'round';

    const inputs = [
      { label: 'Market data', detail: 'Demand & supply', chart: (x, y, w, h) => marketChart(x, y, w, h, active) },
      { label: 'Research APIs', detail: 'Sources & evidence', chart: (x, y, w, h) => apiTrace(x, y, w, h, active) },
      { label: 'Pricing data', detail: 'Sample offers', chart: (x, y, w, h) => priceTable(x, y, w, h, active) },
    ];
    inputs.forEach((_, index) => {
      const x = side + index * (inputWidth + gap);
      const source = x + inputWidth / 2;
      const destination = center + (index - 1) * engineWidth * .28;
      flow(source, inputY + inputHeight, destination, engineY, index * .23, 2700 + index * 190, active);
    });
    for (let index = 0; index < 2; index++) {
      const source = center + (index ? 1 : -1) * engineWidth * .26;
      const destination = side + index * (outWidth + outGap) + outWidth / 2;
      flow(source, engineY + engineHeight, destination, outY, .31 + index * .26, 2350 + index * 230, active);
    }

    context.lineWidth = 1;
    inputs.forEach(({ label, detail, chart }, index) => {
      const x = side + index * (inputWidth + gap);
      const pad = compact ? 7 : 16;
      const chartTop = compact ? 25 : 54;
      panel(x, inputY, inputWidth, inputHeight, 0, colors.card);
      text(label, x + pad, inputY + (compact ? 17 : 26), compact ? 10 : 16, 660, '#000');
      if (!compact) text(detail, x + pad, inputY + 44, 11, 450, colors.muted);
      chart(x + pad, inputY + chartTop, inputWidth - 2 * pad, inputHeight - chartTop - 8);
      dot(x + inputWidth / 2, inputY + inputHeight, 2.5, colors.signal);
    });

    panel(center - engineWidth / 2, engineY, engineWidth, engineHeight, 0, colors.engine);
    const engineX = center - engineWidth / 2 + (compact ? 11 : 19);
    text('Intellect', engineX, engineY + (compact ? 21 : 30), compact ? 14 : 21, 680, '#fff');
    text('Model & analyse', engineX, engineY + (compact ? 37 : 52), compact ? 9 : 12, 450, '#abd2bd');
    const batteryWidth = compact ? 44 : 65;
    const batteryHeight = compact ? 17 : 24;
    battery(center + engineWidth / 2 - batteryWidth - (compact ? 14 : 22), engineY + (engineHeight - batteryHeight) / 2, batteryWidth, batteryHeight, active);

    for (let index = 0; index < 2; index++) {
      const x = side + index * (outWidth + outGap);
      const pad = compact ? 8 : 16;
      const showDetail = outHeight >= 90;
      const chartTop = compact ? 23 : showDetail ? 55 : 34;
      panel(x, outY, outWidth, outHeight, 0, colors.card);
      dot(x + outWidth / 2, outY, 2.5, colors.signal);
      text(index ? 'Pricing dashboard' : 'Market report', x + pad, outY + (compact ? 18 : 28), compact ? 10 : 16, 660, '#000');
      if (showDetail) text(index ? 'Competitor price comparison' : 'Market sizing & scenarios', x + pad, outY + 47, 11, 450, colors.muted);
      const chartWidth = outWidth - pad * 2;
      const bottomPad = compact ? 8 : 12;
      const chart = index ? dashboard : marketReport;
      chart(x + pad, outY + chartTop, chartWidth, outHeight - chartTop - bottomPad, compact, active);
    }
  }

  function tick(now) {
    if (previousTick !== undefined) time += now - previousTick;
    previousTick = now;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function syncMotion() {
    if (visible && !document.hidden && !reducedMotion.matches) {
      if (!frame) frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTick = undefined;
      draw();
    }
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const density = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    context.setTransform(density, 0, 0, density, 0, 0);
    draw();
  }

  resize();
  document.fonts.ready.then(draw);
  new ResizeObserver(resize).observe(canvas);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncMotion();
    });
    observer.observe(canvas);
  }
  reducedMotion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
}
