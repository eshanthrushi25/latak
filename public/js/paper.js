// The front page of THE DAILY LATAK, as a picture to send to friends.
const INK = '#17130f';
function wrap(g, text, width) { const out = []; let l = ''; for (const w of text.split(' ')) { if (l && g.measureText(`${l} ${w}`).width > width) { out.push(l); l = w; } else l = l ? `${l} ${w}` : w; } return [...out, l]; }
export async function paperImage({ shot, head, roast, score, title, code, name }) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1080; c.height = 1350; await document.fonts?.ready;
  g.fillStyle = '#fff3d6'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = INK; g.textAlign = 'center'; g.font = '84px "Bowlby One", sans-serif'; g.fillText('THE DAILY LATAK', 540, 120);
  g.fillRect(60, 148, 960, 5); g.font = '700 28px "Baloo 2", sans-serif'; g.fillText(`${title}   |   Price: one chappal`, 540, 188); g.fillRect(60, 206, 960, 5);
  let size = 74, lines; do { g.font = `${size}px "Bowlby One", sans-serif`; lines = wrap(g, head, 950); size -= 4; } while (lines.length > 3 && size > 40); lines.forEach((l, i) => g.fillText(l, 540, 290 + i * (size + 12)));
  const y = 290 + lines.length * (size + 12) - 34, h = Math.min(560, 1350 - y - 330); if (shot) { const w = 960, sh = (640 * h) / 640; g.drawImage(shot, 0, Math.max(0, (640 - sh) / 2), 960, Math.min(640, sh), 60, y, w, h); } g.lineWidth = 7; g.strokeStyle = INK; g.strokeRect(60, y, 960, h);
  g.font = '800 38px "Baloo 2", sans-serif'; wrap(g, roast, 940).slice(0, 3).forEach((l, i) => g.fillText(l, 540, y + h + 58 + i * 44));
  g.fillStyle = '#ffc814'; g.fillRect(60, 1168, 960, 122); g.strokeRect(60, 1168, 960, 122); g.fillStyle = INK; g.textAlign = 'left'; g.font = '62px "Bowlby One", sans-serif'; g.fillText(score, 90, 1251); g.textAlign = 'right'; g.font = '800 34px "Baloo 2", sans-serif'; g.fillText(name ? `by ${name}` : 'Beat this', 990, 1219); g.fillText(code ? `${location.host}, code ${code}` : location.host, 990, 1262);
  return new File([await new Promise((r) => c.toBlob(r, 'image/png'))], 'daily-latak.png', { type: 'image/png' });
}
