// Texturas feitas na hora (nenhuma imagem baixada): grama, terra, casca, folhagem, agulhas de pinheiro,
// camuflagem do tanque, aço riscado, madeira e tecido. Cada uma é montada uma vez e reaproveitada.
import * as THREE from 'three';

const cache = new Map();
function unica(nome, fn) { if (!cache.has(nome)) cache.set(nome, fn()); return cache.get(nome); }

function semente(s) { let v = s; return () => { v = (v * 16807) % 2147483647; return (v - 1) / 2147483646; }; }

// ruído suave que se repete nas bordas (a textura pode ser ladrilhada sem emenda)
function ruidoLadrilho(n, celulas, r) {
  const g = new Float32Array(celulas * celulas);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(n * n), s = x => x * x * (3 - 2 * x);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x / n * celulas, fy = y / n * celulas, x0 = fx | 0, y0 = fy | 0, tx = s(fx - x0), ty = s(fy - y0);
    const a = g[(y0 % celulas) * celulas + (x0 % celulas)], b = g[(y0 % celulas) * celulas + ((x0 + 1) % celulas)];
    const c = g[((y0 + 1) % celulas) * celulas + (x0 % celulas)], d = g[((y0 + 1) % celulas) * celulas + ((x0 + 1) % celulas)];
    out[y * n + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  }
  return out;
}
function fbm(n, r, oitavas = [4, 8, 16, 32, 64], pesos = [0.4, 0.25, 0.17, 0.11, 0.07]) {
  const out = new Float32Array(n * n);
  oitavas.forEach((c, i) => { const o = ruidoLadrilho(n, c, r); for (let k = 0; k < out.length; k++) out[k] += o[k] * pesos[i]; });
  return out;
}
function tela(n, m = n) { const c = document.createElement('canvas'); c.width = n; c.height = m; return c; }
function pronta(c, opc = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opc.dado ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opc.repetir !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = opc.aniso ?? 4;
  return t;
}
// pinta um canvas a partir de um ruído: cor = mistura de uma lista de cores pela altura do ruído
function pintar(n, campo, cores, extra) {
  const c = tela(n), x = c.getContext('2d'), img = x.createImageData(n, n), d = img.data;
  for (let i = 0; i < n * n; i++) {
    let v = Math.min(0.9999, Math.max(0, campo[i])) * (cores.length - 1);
    const a = cores[v | 0], b = cores[Math.min(cores.length - 1, (v | 0) + 1)], t = v - (v | 0);
    d[i * 4] = a[0] + (b[0] - a[0]) * t; d[i * 4 + 1] = a[1] + (b[1] - a[1]) * t; d[i * 4 + 2] = a[2] + (b[2] - a[2]) * t; d[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  if (extra) extra(x, n);
  return c;
}
const esticar = (campo, lo, hi) => campo.map(v => (v - lo) / (hi - lo));

export const tex = {
  // capim visto de cima: manchas de verde e muitos fiapos
  grama: () => unica('grama', () => {
    const n = 512, r = semente(21);
    const c = pintar(n, esticar(fbm(n, r), 0.25, 0.75), [[38, 62, 24], [58, 88, 34], [78, 108, 44], [104, 128, 58]], (x) => {
      for (let i = 0; i < 9000; i++) {
        const px = r() * n, py = r() * n, l = 3 + r() * 7, a = -1.57 + (r() - 0.5) * 1.3, v = r();
        x.strokeStyle = `rgba(${40 + v * 90 | 0},${70 + v * 90 | 0},${24 + v * 40 | 0},${0.35 + r() * 0.4})`; x.lineWidth = 1;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
      }
      for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(${150 + r() * 40 | 0},${140 + r() * 30 | 0},${80 + r() * 30 | 0},0.35)`; x.fillRect(r() * n, r() * n, 2 + r() * 3, 1); }   // palha seca
    });
    return pronta(c, { aniso: 8 });
  }),
  // terra batida do caminho: grãos, pedrinhas e marcas
  terra: () => unica('terra', () => {
    const n = 512, r = semente(5);
    const c = pintar(n, esticar(fbm(n, r), 0.2, 0.8), [[74, 56, 38], [102, 80, 56], [128, 104, 76], [150, 126, 96]], (x) => {
      for (let i = 0; i < 5000; i++) { const v = r(); x.fillStyle = `rgba(${60 + v * 120 | 0},${48 + v * 100 | 0},${34 + v * 80 | 0},${0.3 + r() * 0.4})`; const s = 1 + r() * 2.2; x.fillRect(r() * n, r() * n, s, s); }
      for (let i = 0; i < 220; i++) {
        const px = r() * n, py = r() * n, rx = 2 + r() * 5, ry = 1.5 + r() * 3.5, v = 110 + r() * 80;
        x.fillStyle = 'rgba(30,22,14,0.35)'; x.beginPath(); x.ellipse(px + 1.5, py + 1.5, rx, ry, r() * 3, 0, 6.3); x.fill();
        x.fillStyle = `rgb(${v * 0.8 | 0},${v * 0.76 | 0},${v * 0.68 | 0})`; x.beginPath(); x.ellipse(px, py, rx, ry, r() * 3, 0, 6.3); x.fill();
      }
    });
    return pronta(c, { aniso: 8 });
  }),
  // casca de árvore: sulcos na vertical
  casca: () => unica('casca', () => {
    const n = 256, r = semente(9);
    const base = fbm(n, r, [3, 6, 12, 24], [0.4, 0.3, 0.2, 0.1]);
    const campo = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const sulco = Math.abs(Math.sin((x / n) * 44 + base[y * n + x] * 9 + Math.sin(y / n * 6.28 * 2) * 0.8));
      campo[y * n + x] = sulco * 0.75 + base[((y * 5) % n) * n + x] * 0.35;
    }
    return pronta(pintar(n, campo, [[30, 22, 16], [62, 46, 32], [92, 72, 52], [118, 98, 76]]));
  }),
  pedra: () => unica('pedra', () => {
    const n = 256, r = semente(31);
    return pronta(pintar(n, esticar(fbm(n, r), 0.2, 0.8), [[70, 72, 74], [104, 106, 106], [136, 136, 132], [164, 162, 154]], (x) => {
      for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(40,40,40,0.35)'; x.lineWidth = 1; let px = r() * n, py = r() * n; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (r() - 0.5) * 30; py += (r() - 0.5) * 30; x.lineTo(px, py); } x.stroke(); }
      for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(${70 + r() * 40 | 0},${96 + r() * 40 | 0},${50 + r() * 20 | 0},0.25)`; x.beginPath(); x.arc(r() * n, r() * n, 3 + r() * 9, 0, 6.3); x.fill(); }   // musgo
    }));
  }),
  // ramo com folhas (fundo transparente): usado em muitos planos cruzados para formar a copa
  folhagem: () => unica('folhagem', () => {
    const n = 256, c = tela(n), x = c.getContext('2d'), r = semente(3);
    for (let i = 0; i < 520; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * n * 0.46, px = n / 2 + Math.cos(a) * d, py = n / 2 + Math.sin(a) * d * 0.92;
      const l = 9 + r() * 10, w = l * (0.36 + r() * 0.16), rot = r() * 6.28, v = r();
      x.save(); x.translate(px, py); x.rotate(rot);
      x.fillStyle = `rgb(${34 + v * 70 | 0},${72 + v * 80 | 0},${22 + v * 36 | 0})`;
      x.beginPath(); x.moveTo(-l / 2, 0); x.quadraticCurveTo(0, -w, l / 2, 0); x.quadraticCurveTo(0, w, -l / 2, 0); x.fill();
      x.strokeStyle = 'rgba(20,40,12,0.45)'; x.lineWidth = 0.7; x.beginPath(); x.moveTo(-l / 2, 0); x.lineTo(l / 2, 0); x.stroke();
      x.restore();
    }
    return pronta(c, { repetir: false });
  }),
  // galho de pinheiro com agulhas (fundo transparente); a base do galho fica na esquerda
  pinheiro: () => unica('pinheiro', () => {
    const w = 256, h = 128, c = tela(w, h), x = c.getContext('2d'), r = semente(13);
    const galho = (x0, y0, ang, comp, nivel) => {
      const x1 = x0 + Math.cos(ang) * comp, y1 = y0 + Math.sin(ang) * comp;
      x.strokeStyle = 'rgb(58,40,26)'; x.lineWidth = Math.max(1, 4 - nivel * 1.4); x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
      const passos = comp / 2.2 | 0;
      for (let i = 2; i < passos; i++) {
        const t = i / passos, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t, v = r();
        for (const lado of [-1, 1]) {
          const a = ang + lado * (0.9 + r() * 0.5), l = (7 + r() * 6) * (1 - t * 0.45);
          x.strokeStyle = `rgba(${20 + v * 40 | 0},${58 + v * 62 | 0},${26 + v * 30 | 0},0.95)`; x.lineWidth = 1.1;
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
        }
        if (nivel < 2 && r() < 0.085) galho(px, py, ang + (r() < 0.5 ? -1 : 1) * (0.45 + r() * 0.35), comp * (1 - t) * 0.7, nivel + 1);
      }
    };
    galho(4, h / 2, 0, w - 14, 0);
    galho(30, h / 2, -0.42, 150, 1); galho(30, h / 2, 0.42, 150, 1);
    galho(80, h / 2, -0.5, 100, 1); galho(80, h / 2, 0.5, 100, 1);
    return pronta(c, { repetir: false });
  }),
  // tufo de capim de lado (fundo transparente)
  capim: () => unica('capim', () => {
    const w = 128, h = 128, c = tela(w, h), x = c.getContext('2d'), r = semente(17);
    for (let i = 0; i < 46; i++) {
      const bx = 14 + r() * (w - 28), alt = 40 + r() * 80, inc = (r() - 0.5) * 46, v = r();
      const g = x.createLinearGradient(0, h, 0, h - alt);
      g.addColorStop(0, `rgb(${24 + v * 20 | 0},${42 + v * 24 | 0},${16 + v * 8 | 0})`); g.addColorStop(1, `rgb(${62 + v * 46 | 0},${92 + v * 40 | 0},${34 + v * 22 | 0})`);
      x.strokeStyle = g; x.lineWidth = 1.6 + r() * 1.8; x.lineCap = 'round';
      x.beginPath(); x.moveTo(bx, h); x.quadraticCurveTo(bx + inc * 0.2, h - alt * 0.6, bx + inc, h - alt); x.stroke();
    }
    return pronta(c, { repetir: false });
  }),
  // pintura camuflada do tanque, com sujeira e riscos
  camuflagem: () => unica('camuflagem', () => {
    const n = 512, r = semente(41);
    const a = fbm(n, r, [3, 6, 12], [0.55, 0.3, 0.15]), b = fbm(n, r, [4, 9, 18], [0.5, 0.3, 0.2]), suj = fbm(n, r);
    const c = tela(n), x = c.getContext('2d'), img = x.createImageData(n, n), d = img.data;
    for (let i = 0; i < n * n; i++) {
      let cor = [78, 88, 52];                                   // verde-oliva
      if (a[i] > 0.56) cor = [52, 60, 38];                      // verde-escuro
      else if (b[i] > 0.6) cor = [104, 92, 62];                 // terra
      else if (a[i] < 0.36) cor = [36, 38, 30];                 // quase preto
      const k = 0.78 + suj[i] * 0.4;
      d[i * 4] = cor[0] * k; d[i * 4 + 1] = cor[1] * k; d[i * 4 + 2] = cor[2] * k; d[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(${150 + r() * 50 | 0},${150 + r() * 40 | 0},${130 + r() * 30 | 0},${0.1 + r() * 0.2})`; x.lineWidth = 0.8; const px = r() * n, py = r() * n; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 34, py + (r() - 0.5) * 10); x.stroke(); }
    for (let i = 0; i < 26; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 30 + r() * 40); g.addColorStop(0, 'rgba(70,52,34,0.35)'); g.addColorStop(1, 'rgba(70,52,34,0)'); x.save(); x.translate(r() * n, r() * n); x.fillStyle = g; x.fillRect(-70, -70, 140, 140); x.restore(); }
    return pronta(c);
  }),
  // aço escuro escovado, com riscos claros
  aco: () => unica('aco', () => {
    const n = 256, r = semente(55), f = fbm(n, r, [2, 8, 32, 64], [0.3, 0.3, 0.25, 0.15]);
    return pronta(pintar(n, esticar(f, 0.2, 0.8), [[34, 36, 40], [52, 55, 60], [72, 76, 82]], (x) => {
      for (let i = 0; i < 520; i++) { x.strokeStyle = `rgba(${130 + r() * 90 | 0},${134 + r() * 90 | 0},${140 + r() * 90 | 0},${0.05 + r() * 0.16})`; x.lineWidth = 0.6; const px = r() * n, py = r() * n, l = 6 + r() * 40; x.beginPath(); x.moveTo(px, py); x.lineTo(px + l, py + (r() - 0.5) * 3); x.stroke(); }
    }));
  }),
  // esteira: sapatas de aço com pinos (repete ao longo do comprimento)
  esteira: () => unica('esteira', () => {
    const w = 64, h = 128, c = tela(w, h), x = c.getContext('2d');
    x.fillStyle = '#17181a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const y = i * 32;
      const g = x.createLinearGradient(0, y, 0, y + 26); g.addColorStop(0, '#4a4c50'); g.addColorStop(0.5, '#2c2e31'); g.addColorStop(1, '#1b1c1e');
      x.fillStyle = g; x.fillRect(2, y + 3, w - 4, 24);
      x.fillStyle = '#5c5f64'; x.fillRect(8, y + 9, 12, 12); x.fillRect(w - 20, y + 9, 12, 12);
      x.fillStyle = '#0e0e0f'; x.fillRect(26, y + 6, 12, 18);
    }
    return pronta(c);
  }),
  // madeira envernizada (coronha e guarda-mão)
  madeira: () => unica('madeira', () => {
    const n = 256, r = semente(77), base = fbm(n, r, [2, 4, 8], [0.5, 0.3, 0.2]), campo = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) campo[y * n + x] = 0.5 + 0.5 * Math.sin((y / n) * 70 + base[y * n + x] * 16 + Math.sin(x / n * 6.28) * 1.2);
    return pronta(pintar(n, campo, [[82, 42, 18], [124, 68, 30], [158, 96, 46], [184, 124, 66]]));
  }),
  // farda camuflada (manga do soldado): manchas de mato em quatro tons, com a trama do tecido por cima
  farda: () => unica('farda', () => {
    const n = 256, c = tela(n), x = c.getContext('2d'), r = semente(4711);
    const a = fbm(n, r, [3, 6, 12, 24], [0.45, 0.28, 0.17, 0.1]), b = fbm(n, r, [4, 9, 18, 36], [0.45, 0.28, 0.17, 0.1]), g = fbm(n, r, [32, 64, 128], [0.5, 0.3, 0.2]);
    const img = x.createImageData(n, n), d = img.data;
    const tons = [[74, 86, 52], [44, 56, 36], [108, 96, 66], [26, 28, 22]];             // verde-oliva, verde-escuro, cáqui, quase preto
    for (let i = 0; i < n * n; i++) {
      let t = tons[0];
      if (a[i] > 0.56) t = tons[1];
      if (b[i] > 0.6) t = tons[2];
      if (a[i] < 0.36 && b[i] < 0.47) t = tons[3];
      const px = i % n, py = (i / n) | 0, trama = ((px + py) % 4 < 2 ? 1.04 : 0.95) * (px % 2 ? 1.02 : 0.97), k = (0.86 + g[i] * 0.3) * trama;
      d[i * 4] = t[0] * k; d[i * 4 + 1] = t[1] * k; d[i * 4 + 2] = t[2] * k; d[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return pronta(c);
  }),
  // pele (antebraço e dedos): tom de base com manchas bem suaves
  pele: () => unica('pele', () => {
    const n = 128, c = tela(n), x = c.getContext('2d'), r = semente(909), f = fbm(n, r, [4, 8, 16, 32], [0.4, 0.3, 0.2, 0.1]), g = fbm(n, r, [32, 64], [0.6, 0.4]);
    const img = x.createImageData(n, n), d = img.data;
    for (let i = 0; i < n * n; i++) {
      const k = 0.93 + f[i] * 0.14, v = (g[i] - 0.5) * 10;
      d[i * 4] = Math.min(255, 214 * k + v); d[i * 4 + 1] = Math.min(255, 164 * k + v * 0.8); d[i * 4 + 2] = Math.min(255, 132 * k + v * 0.7); d[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return pronta(c);
  }),
  // trama clara de náilon (luva): a cor vem do material
  trama: () => unica('trama', () => {
    const n = 64, c = tela(n), x = c.getContext('2d'), r = semente(313);
    x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < n; i += 2) { x.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.1})`; x.fillRect(i, 0, 1, n); x.fillStyle = `rgba(0,0,0,${0.12 + r() * 0.1})`; x.fillRect(0, i, n, 1); }
    return pronta(c);
  }),
  // tecido (manga do paletó)
  tecido: () => unica('tecido', () => {
    const n = 128, c = tela(n), x = c.getContext('2d'), r = semente(88);
    x.fillStyle = '#23262c'; x.fillRect(0, 0, n, n);
    for (let i = 0; i < n; i += 2) { x.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.04})`; x.fillRect(i, 0, 1, n); x.fillStyle = `rgba(0,0,0,${0.06 + r() * 0.08})`; x.fillRect(0, i, n, 1); }
    return pronta(c);
  }),
  // nuvens
  nuvem: () => unica('nuvem', () => {
    const w = 256, h = 128, c = tela(w, h), x = c.getContext('2d'), r = semente(101), f = fbm(256, r, [3, 6, 12, 24], [0.45, 0.28, 0.17, 0.1]);
    const img = x.createImageData(w, h), d = img.data;
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const ex = (px / w - 0.5) * 2, ey = (py / h - 0.55) * 2.6, borda = Math.max(0, 1 - (ex * ex + ey * ey));
      const v = Math.max(0, f[(py * 2 % 256) * 256 + px] * 1.5 - 0.42) * borda * 2.6, i = (py * w + px) * 4, sombra = 0.82 + 0.18 * (1 - py / h);
      d[i] = 255 * sombra; d[i + 1] = 255 * sombra; d[i + 2] = 255 * Math.min(1, sombra + 0.04); d[i + 3] = Math.min(255, v * 255);
    }
    x.putImageData(img, 0, 0);
    return pronta(c, { repetir: false });
  }),
  // tela de TV com linhas (robôs)
  telaTV: () => unica('telaTV', () => {
    const n = 64, c = tela(n), x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 3) { x.fillStyle = 'rgba(0,0,0,0.28)'; x.fillRect(0, y, n, 1); }
    const g = x.createRadialGradient(n / 2, n / 2, n * 0.2, n / 2, n / 2, n * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
    x.fillStyle = g; x.fillRect(0, 0, n, n);
    return pronta(c, { repetir: false });
  }),
};

// ---------------- árvores inteiras desenhadas num plano (usadas em planos cruzados: leve e com cara de árvore de verdade)
tex.pinheiroInteiro = () => unica('pinheiroInteiro', () => {
  const w = 256, h = 512, c = tela(w, h), x = c.getContext('2d'), r = semente(61);
  const topo = 14, base = h * 0.93, cx = w / 2;
  // tronco por trás dos galhos
  const gt = x.createLinearGradient(cx - 6, 0, cx + 6, 0); gt.addColorStop(0, '#2c1f14'); gt.addColorStop(0.5, '#5a4230'); gt.addColorStop(1, '#2c1f14');
  x.fillStyle = gt; x.beginPath(); x.moveTo(cx - 1, topo); x.lineTo(cx + 1, topo); x.lineTo(cx + 7, h); x.lineTo(cx - 7, h); x.fill();
  const camadas = 30;
  for (let k = 0; k < camadas; k++) {
    const t = k / (camadas - 1), y = topo + 10 + t * (base - topo - 10);
    const meia = (8 + t * (w * 0.46 - 8)) * (0.82 + r() * 0.3);
    for (const lado of [-1, 1]) {
      const n = 2 + (r() * 2 | 0);
      for (let g = 0; g < n; g++) {
        const comp = meia * (0.6 + r() * 0.45), cai = comp * (0.26 + r() * 0.2), y0 = y + (r() - 0.5) * 8;
        x.strokeStyle = '#3a291b'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(cx, y0); x.quadraticCurveTo(cx + lado * comp * 0.5, y0 + cai * 0.2, cx + lado * comp, y0 + cai); x.stroke();
        const passos = comp / 1.6 | 0;
        for (let i = 0; i < passos; i++) {
          const u = i / passos, px = cx + lado * comp * u, py = y0 + cai * u * u, luz = 1 - t * 0.35 - (lado < 0 ? 0.12 : 0), v = r();
          for (let q = 0; q < 2; q++) {
            const a = Math.PI / 2 + (r() - 0.5) * 1.5 + lado * 0.35, l = (5 + r() * 9) * (1 - u * 0.4);
            x.strokeStyle = `rgba(${(18 + v * 34) * luz | 0},${(50 + v * 62) * luz | 0},${(24 + v * 26) * luz | 0},0.96)`; x.lineWidth = 1.3;
            x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l * (q ? 1 : -0.45)); x.stroke();
          }
        }
      }
    }
  }
  return pronta(c, { repetir: false });
});
tex.copaInteira = () => unica('copaInteira', () => {
  const n = 384, c = tela(n), x = c.getContext('2d'), r = semente(71);
  const cx = n / 2, lobos = [[0, -0.02, 0.33], [-0.2, 0.06, 0.24], [0.21, 0.04, 0.25], [-0.08, -0.2, 0.24], [0.12, -0.19, 0.23], [0, 0.16, 0.22]].map(l => [cx + l[0] * n, n * 0.44 + l[1] * n, l[2] * n]);
  // galhos
  x.strokeStyle = '#3b2a1c'; x.lineCap = 'round';
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.3, l = n * (0.22 + r() * 0.12); x.lineWidth = 3.6 - Math.abs(i - 2) * 0.7; x.beginPath(); x.moveTo(cx, n * 0.86); x.quadraticCurveTo(cx + Math.cos(a) * l * 0.3, n * 0.74, cx + Math.cos(a) * l, n * 0.76 + Math.sin(a) * l); x.stroke(); }
  for (let i = 0; i < 2600; i++) {
    const lb = lobos[(r() * lobos.length) | 0], a = r() * 6.28, d = Math.sqrt(r()) * lb[2];
    const px = lb[0] + Math.cos(a) * d, py = lb[1] + Math.sin(a) * d * 0.9;
    if (r() < 0.1) continue;
    const l = 7 + r() * 8, wl = l * (0.38 + r() * 0.16), luz = 0.62 + (1 - py / n) * 0.55 + (px - cx) / n * 0.25, v = r();
    x.save(); x.translate(px, py); x.rotate(r() * 6.28);
    x.fillStyle = `rgb(${Math.min(255, (40 + v * 58) * luz) | 0},${Math.min(255, (76 + v * 70) * luz) | 0},${Math.min(255, (26 + v * 30) * luz) | 0})`;
    x.beginPath(); x.moveTo(-l / 2, 0); x.quadraticCurveTo(0, -wl, l / 2, 0); x.quadraticCurveTo(0, wl, -l / 2, 0); x.fill();
    x.restore();
  }
  return pronta(c, { repetir: false });
});
// caixote de munição: madeira com faixa colorida e letreiro pintado
tex.caixote = (txt, faixa) => unica('caixote' + txt, () => {
  const n = 256, c = tela(n), x = c.getContext('2d'), r = semente(txt.length * 7 + 3);
  x.fillStyle = '#6a5136'; x.fillRect(0, 0, n, n);
  for (let i = 0; i < 4; i++) { const y = i * 64; const g = x.createLinearGradient(0, y, 0, y + 64); g.addColorStop(0, '#7b6040'); g.addColorStop(1, '#5a442c'); x.fillStyle = g; x.fillRect(0, y + 2, n, 60); for (let k = 0; k < 14; k++) { x.strokeStyle = `rgba(40,28,16,${0.1 + r() * 0.2})`; x.beginPath(); const yy = y + 4 + r() * 56; x.moveTo(0, yy); x.bezierCurveTo(80, yy + (r() - 0.5) * 6, 170, yy + (r() - 0.5) * 6, n, yy); x.stroke(); } }
  x.fillStyle = faixa; x.fillRect(0, 86, n, 84);
  x.fillStyle = 'rgba(0,0,0,0.3)'; x.fillRect(0, 86, n, 5); x.fillRect(0, 165, n, 5);
  x.fillStyle = '#17140f'; x.font = `900 ${txt.length > 3 ? 50 : 76}px "Arial Black", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, n / 2, 130);
  x.fillStyle = '#2a2c2e'; for (const [px, py] of [[0, 0], [n - 30, 0], [0, n - 30], [n - 30, n - 30]]) x.fillRect(px, py, 30, 30);       // cantoneiras
  x.fillStyle = '#8c9094'; for (const [px, py] of [[15, 15], [n - 15, 15], [15, n - 15], [n - 15, n - 15]]) { x.beginPath(); x.arc(px, py, 4, 0, 6.3); x.fill(); }
  return pronta(c, { repetir: false });
});

// riscos e manchas claras: multiplicada pela cor do metal, deixa o aço com cara de usado sem escurecer
tex.riscos = () => unica('riscos', () => {
  const n = 256, r = semente(91), f = fbm(n, r, [3, 9, 27, 64], [0.35, 0.3, 0.2, 0.15]);
  return pronta(pintar(n, esticar(f, 0.2, 0.8), [[176, 176, 178], [214, 214, 216], [246, 246, 246]], (x) => {
    for (let i = 0; i < 380; i++) { x.strokeStyle = `rgba(255,255,255,${0.08 + r() * 0.22})`; x.lineWidth = 0.6; const px = r() * n, py = r() * n, l = 5 + r() * 34, a = r() * 6.28; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(40,36,30,${0.05 + r() * 0.12})`; x.beginPath(); x.arc(r() * n, r() * n, 2 + r() * 10, 0, 6.3); x.fill(); }
  }));
});
// esteira com as sapatas ao longo do comprimento (para rolar quando o tanque anda)
tex.esteiraH = () => unica('esteiraH', () => {
  const w = 128, h = 64, c = tela(w, h), x = c.getContext('2d');
  x.fillStyle = '#141516'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    const px = i * 32;
    const g = x.createLinearGradient(px, 0, px + 26, 0); g.addColorStop(0, '#55585c'); g.addColorStop(0.5, '#313437'); g.addColorStop(1, '#1c1d1f');
    x.fillStyle = g; x.fillRect(px + 3, 2, 24, h - 4);
    x.fillStyle = '#686b70'; x.fillRect(px + 9, 8, 12, 12); x.fillRect(px + 9, h - 20, 12, 12);
    x.fillStyle = '#0c0c0d'; x.fillRect(px + 6, 26, 18, 12);
  }
  return pronta(c);
});


// ---------------- fotos de uso livre (Poly Haven, CC0) por cima das texturas desenhadas
// A textura desenhada aparece na hora; quando a foto termina de carregar, entra no lugar. Sem a foto
// (arquivo faltando, aparelho sem memória), o jogo continua com a desenhada.
const carregador = new THREE.TextureLoader();
function foto(arquivo, base) {
  carregador.load('img/tex/' + arquivo, t => { base.dispose(); base.image = t.image; base.needsUpdate = true; }, undefined, () => {});
  return base;
}
for (const [nome, arquivo] of [['grama', 'grama.webp'], ['terra', 'terra.webp'], ['casca', 'casca.webp'], ['pedra', 'pedra.webp'], ['madeira', 'madeira.webp'], ['camuflagem', 'camuflagem.jpg']]) {
  const desenhada = tex[nome]; let pedida = false;
  tex[nome] = () => { const t = desenhada(); if (!pedida) { pedida = true; foto(arquivo, t); } return t; };
}
function corLisa(cor) { const c = tela(4); const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, 4, 4); return c; }
tex.cascaPinho = () => unica('cascaPinho', () => foto('casca_pinho.webp', pronta(corLisa('#5a4030'))));
tex.chapa = () => unica('chapa', () => foto('chapa.jpg', pronta(corLisa('#3a3a36'))));
tex.pedraRelevo = () => unica('pedraRelevo', () => { const t = carregador.load('img/tex/pedra_relevo.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
// céu de foto (360 graus); devolve a textura por aviso, quando terminar de carregar
let _ceuFoto = null;                                     // uma textura só, reaproveitada em todas as fases
tex.ceuFoto = (pronto) => {
  if (_ceuFoto) { Promise.resolve().then(() => pronto(_ceuFoto)); return; }
  carregador.load('img/tex/ceu.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; _ceuFoto = _ceuFoto || t; pronto(_ceuFoto); }, undefined, () => {});
};

// ---------------- neve (desenhada pelo jogo): chão coberto, caminho pisado e árvore com neve por cima
tex.neve = () => unica('neve', () => {
  const n = 512, r = semente(77);
  const c = pintar(n, esticar(fbm(n, r), 0.2, 0.8), [[192, 205, 224], [220, 229, 240], [240, 244, 250], [252, 253, 255]], (x) => {
    for (let i = 0; i < 46; i++) { x.fillStyle = `rgba(140,164,196,${0.08 + r() * 0.12})`; x.beginPath(); x.ellipse(r() * n, r() * n, 8 + r() * 26, 3 + r() * 9, r() * 3, 0, 6.3); x.fill(); }   // sombra azulada das ondulações
    for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`; x.fillRect(r() * n, r() * n, 1, 1); }    // brilho dos cristais
  });
  return pronta(c, { aniso: 8 });
});
tex.nevePisada = () => unica('nevePisada', () => {
  const n = 512, r = semente(78);
  const c = pintar(n, esticar(fbm(n, r), 0.2, 0.8), [[146, 148, 152], [180, 184, 190], [206, 211, 218], [226, 230, 236]], (x) => {
    for (let i = 0; i < 520; i++) { x.fillStyle = `rgba(${90 + r() * 40 | 0},${80 + r() * 30 | 0},${70 + r() * 30 | 0},${0.12 + r() * 0.2})`; x.beginPath(); x.ellipse(r() * n, r() * n, 2 + r() * 7, 1 + r() * 4, r() * 3, 0, 6.3); x.fill(); }   // terra aparecendo
  });
  return pronta(c, { aniso: 8 });
});
// gelo do lago: azul-claro, com manchas brancas de neve soprada, rachaduras e riscos
tex.gelo = () => unica('gelo', () => {
  const n = 512, r = semente(91);
  const c = pintar(n, esticar(fbm(n, r), 0.2, 0.8), [[150, 190, 214], [176, 210, 230], [202, 228, 242], [232, 244, 250]], (x) => {
    for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.16})`; x.beginPath(); x.ellipse(r() * n, r() * n, 14 + r() * 46, 5 + r() * 16, r() * 3, 0, 6.3); x.fill(); }
    x.lineCap = 'round';
    for (let i = 0; i < 16; i++) {                                 // rachaduras: linha quebrada com um ou dois ramos
      let px = r() * n, py = r() * n, ang = r() * 6.3;
      x.strokeStyle = `rgba(255,255,255,${0.45 + r() * 0.35})`; x.lineWidth = 0.8 + r() * 1.2; x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 7; k++) { ang += (r() - 0.5) * 1.1; px += Math.cos(ang) * (12 + r() * 22); py += Math.sin(ang) * (12 + r() * 22); x.lineTo(px, py); }
      x.stroke();
    }
    for (let i = 0; i < 90; i++) {                                 // riscos finos
      const px = r() * n, py = r() * n, ang = r() * 6.3, L = 6 + r() * 26;
      x.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.2})`; x.lineWidth = 0.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(ang) * L, py + Math.sin(ang) * L); x.stroke();
    }
  });
  return pronta(c, { aniso: 8 });
});
for (const [nome, arquivo] of [['neve', 'neve.webp'], ['nevePisada', 'neve_pisada.webp'], ['gelo', 'gelo.webp']]) {
  const desenhada = tex[nome]; let pedida = false;
  tex[nome] = () => { const t = desenhada(); if (!pedida) { pedida = true; foto(arquivo, t); } return t; };
}
// copia a textura de uma árvore e põe neve na parte de cima de cada camada de galhos (os galhos continuam verdes por baixo)
function nevar(base, nome, forca = 1) {
  return unica(nome, () => {
    const src = base.image, w = src.width, h = src.height, c = tela(w, h), x = c.getContext('2d'), r = semente(w + h);
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-atop';                  // montinhos de neve só em cima do que já é galho
    for (let i = 0; i < 150 * forca; i++) {
      x.fillStyle = `rgba(244,248,255,${0.55 + r() * 0.4})`;
      x.beginPath(); x.ellipse(r() * w, r() * h, (7 + r() * 20) * forca, 2.5 + r() * 5, (r() - 0.5) * 0.5, 0, 6.3); x.fill();
    }
    x.globalCompositeOperation = 'source-over';
    const img = x.getImageData(0, 0, w, h), d = img.data, N = Math.round(h * 0.03 * forca);
    for (let px = 0; px < w; px++) {
      let resto = 0, vazio = 9;
      for (let py = 0; py < h; py++) {
        const i = (py * w + px) * 4;
        if (d[i + 3] > 110) {
          if (vazio >= 3) resto = N;                               // borda de cima de uma camada: a neve assenta ali
          if (resto > 0) { const k = Math.min(1, resto / N * 1.3); d[i] += (246 - d[i]) * k; d[i + 1] += (249 - d[i + 1]) * k; d[i + 2] += (255 - d[i + 2]) * k; resto--; }
          vazio = 0;
        } else vazio++;
      }
    }
    x.putImageData(img, 0, 0);
    return pronta(c, { repetir: false });
  });
}
tex.pinheiroNeve = () => nevar(tex.pinheiroInteiro(), 'pinheiroNeve');
tex.copaNeve = () => nevar(tex.copaInteira(), 'copaNeve', 1.4);
