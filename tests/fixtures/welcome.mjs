// Runs in the browser. The same composition can be exported at different scales.
export function welcome({
  offset = 0,
  scale = 1,
  houses = false,
  dark = false,
  shorter = false,
  missing = false,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 375 * scale;
  canvas.height = 812 * scale;
  const c = canvas.getContext('2d');
  c.scale(scale, scale);
  const ink = dark ? '#fffaf2' : '#20231f';
  const paper = dark ? '#123932' : '#fffaf2';
  function box(x, y, w, h, color, r = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function text(str, x, y, font, color = ink) {
    c.fillStyle = color;
    c.font = font + ' Arial';
    c.fillText(str, x, y);
  }
  box(0, 0, 375, 812, paper);
  text(dark ? '9:41' : '15:58', 24, 25, 'bold 12px');
  box(321, 15, 23, 10, ink, 3);
  text('5G', 271, 25, 'bold 12px');
  box(90, 15, 11, 10, ink, 3);
  if (!dark) text('grove', 24, 79, 'bold 26px');
  text('Sign in', 299, 78, 'bold 15px');
  const y = dark ? 165 : 114;
  if (!dark) box(24, y, 327, 252, houses ? '#f6e8c6' : '#cee5de', 24);
  box(245, y + 25, 54, 54, '#ecae59', 27);
  for (let i = 0; i < 3; i++) {
    const x = 53 + 91 * i,
      top = y + 81 - (i % 2) * 24;
    if (houses) {
      box(x, top + 32, 86, y + 210 - top - 32, ['#e0aa81', '#bb7259', '#80a098'][i]);
      c.beginPath();
      c.moveTo(x - 4, top + 33);
      c.lineTo(x + 43, top - 7);
      c.lineTo(x + 90, top + 33);
      c.fillStyle = '#805649';
      c.fill();
      for (let j = 0; j < 4; j++)
        box(x + 12 + 43 * (j % 2), top + 42 + 27 * Math.floor(j / 2), 18, 20, '#fff3cf', 2);
      box(x + 30, y + 172, 26, 38, '#5f5948', 3);
    } else {
      box(x + 38, top, 10, y + 207 - top, '#926840');
      for (let j = 0; j < 5; j++)
        box(
          x + 16 + (j % 2) * 23,
          top - 29 + 15 * j,
          47,
          44,
          ['#518473', '#395e56', '#77a988', '#93b997', '#5c9474'][j],
          22,
        );
    }
  }
  box(40, y + 210, 295, 9, '#ad985d', 5);
  text(dark ? 'Welcome home!' : 'A little closer.', 24, dark ? 501 : 426, 'bold 31px');
  if (!dark) text('A lot more local.', 24, 462, 'bold 31px');
  text(dark ? 'Meet the people around you.' : 'Share a little. Ask for a hand.', 24, dark ? 534 : 506, '16px');
  if (!dark) {
    if (!missing) box(24, 551, 20, 20, '#328360', 4);
    text('Discover your neighbourhood', 56, 567, '15px');
    box(24, 591, 20, 20, '#cc9650', 4);
    text('Find a helping hand', 56, 607, '15px');
  }
  box(24 + offset, 678, 327, shorter ? 44 : 52, ink, 22);
  text('Continue with Apple', 111 + offset, 709, 'bold 16px', paper);
  text('Terms of use     ·     Privacy policy', 85, 775, '14px');
  return canvas.toDataURL().split(',')[1];
}
