// Bichos da floresta (modelos próprios): lobo e urso com corpo de bicho de verdade. O corpo é uma pele contínua
// (do quadril ao focinho), com a anatomia do animal, pelagem em camadas e as cores naturais (dorso escuro, barriga clara).
// De máquina eles só têm os olhos vermelhos acesos e a coleira de aço com uma luz.
// O bicho olha para -z. Cada parte vira duas malhas (pele + pelagem), para o celular desenhar vários sem pesar.
import * as THREE from 'three';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color(), _c = new THREE.Color();
const ruido = (i, j, s) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

// ---------------- pele em anéis: cada anel tem centro, largura (rx), altura para cima (ryT) e para baixo (ryB) e as
// cores do dorso (cT), do lado (cL) e de baixo (cB). Os anéis são ligados numa superfície lisa.
function pele(aneis, o = {}) {
  const seg = o.seg || 14, ref = V(o.ref || [0, 1, 0]), dens = o.dens || 2.4, sem = o.semente || 1;
  const n = aneis.length, pos = [], cor = [], uv = [], idx = [];
  const t = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(), P = new THREE.Vector3();
  let comp = 0, raioMedio = 0;
  for (const a of aneis) raioMedio += (a.rx + ((a.ryT ?? a.ry ?? a.rx) + (a.ryB ?? a.ry ?? a.rx)) / 2) / 2 / n;
  const voltas = Math.max(1, Math.round(2 * Math.PI * raioMedio * dens));
  for (let i = 0; i < n; i++) {
    const a = aneis[i], p = V(a.p), p0 = V(aneis[Math.max(0, i - 1)].p), p1 = V(aneis[Math.min(n - 1, i + 1)].p);
    if (i > 0) comp += p.distanceTo(p0);
    t.subVectors(p1, p0).normalize();
    S.crossVectors(ref, t); if (S.lengthSq() < 1e-6) S.set(1, 0, 0); S.normalize();
    U.crossVectors(t, S).normalize();
    const ryT = a.ryT ?? a.ry ?? a.rx, ryB = a.ryB ?? a.ry ?? a.rx;
    _c1.set(a.cT ?? a.c ?? 0x808080); _c2.set(a.cL ?? a.c ?? a.cT ?? 0x808080); _c3.set(a.cB ?? a.c ?? a.cL ?? 0x808080);
    for (let j = 0; j <= seg; j++) {
      const ang = -Math.PI / 2 + (j / seg) * Math.PI * 2, co = Math.cos(ang), si = Math.sin(ang);
      P.copy(p).addScaledVector(S, co * a.rx).addScaledVector(U, si * (si >= 0 ? ryT : ryB));
      pos.push(P.x, P.y, P.z);
      if (si > 0.3) _c.copy(_c2).lerp(_c1, Math.min(1, (si - 0.3) / 0.55)); else if (si < -0.3) _c.copy(_c2).lerp(_c3, Math.min(1, (-si - 0.3) / 0.5)); else _c.copy(_c2);
      const k = 0.9 + 0.2 * ruido(i, j % seg, sem);          // manchas leves: nenhum bicho tem a cor chapada
      cor.push(_c.r * k, _c.g * k, _c.b * k);
      uv.push((j / seg) * voltas, comp * dens);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * (seg + 1) + j, b = a + seg + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // normais: a pele pode sair virada conforme o sentido dos anéis; confere pelo primeiro anel largo e desvira
  g.computeVertexNormals();
  const N = g.attributes.normal, mi = Math.floor(n / 2) * (seg + 1) + Math.floor(seg / 4), c = V(aneis[Math.floor(n / 2)].p);
  const fora = new THREE.Vector3(pos[mi * 3] - c.x, pos[mi * 3 + 1] - c.y, pos[mi * 3 + 2] - c.z);
  if (fora.dot(new THREE.Vector3(N.getX(mi), N.getY(mi), N.getZ(mi))) < 0) {
    for (let k = 0; k < idx.length; k += 3) { const x = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = x; }
    g.setIndex(idx); g.computeVertexNormals();
  }
  return g;
}
// peça dura (focinho, dente, garra, coleira) com uma cor só
function peca(geo, cor, pos = [0, 0, 0], rot = [0, 0, 0], esc = [1, 1, 1]) {
  const g = geo.index ? geo.clone() : geo.clone();
  g.applyMatrix4(new THREE.Matrix4().compose(V(pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(esc)));
  _c.set(cor); const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.userData.dura = true;
  return g;
}
function unir(lista, tam = 3) {
  const pos = [], nor = [], cor = [], uv = [], idx = []; let base = 0;
  for (const g of lista) {
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, Uv = g.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i));
      cor.push(C.getX(i), C.getY(i), C.getZ(i)); if (tam === 4) cor.push(C.itemSize === 4 ? C.getW(i) : 1);
      uv.push(Uv ? Uv.getX(i) : 0, Uv ? Uv.getY(i) : 0);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i);
    base += P.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(cor, tam));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx); out.computeBoundingSphere();
  return out;
}
// pelagem: cópias da pele empurradas para fora, cada camada com menos fios (a transparência do vértice cai) e a ponta
// mais clara. Com a textura de fios, a beirada do bicho fica felpuda em vez de lisa.
function pelagem(peles, alt, clarear = 1.16) {
  const camadas = [{ d: alt * 0.34, a: 1.0, b: 1.0 }, { d: alt * 0.68, a: 0.8, b: (1 + clarear) / 2 }, { d: alt, a: 0.64, b: clarear }];
  const lista = [];
  for (const g of peles) for (const cam of camadas) {
    const h = g.clone(), P = h.attributes.position, N = h.attributes.normal, C = h.attributes.color, c4 = new Float32Array(P.count * 4);
    for (let i = 0; i < P.count; i++) {
      P.setXYZ(i, P.getX(i) + N.getX(i) * cam.d, P.getY(i) + N.getY(i) * cam.d - cam.d * 0.3, P.getZ(i) + N.getZ(i) * cam.d + cam.d * 0.35);     // o pelo cai um pouco e deita para trás
      c4[i * 4] = Math.min(1, C.getX(i) * cam.b); c4[i * 4 + 1] = Math.min(1, C.getY(i) * cam.b); c4[i * 4 + 2] = Math.min(1, C.getZ(i) * cam.b); c4[i * 4 + 3] = cam.a;
    }
    h.setAttribute('color', new THREE.BufferAttribute(c4, 4));
    lista.push(h);
  }
  return unir(lista, 4);
}
const mover = (g, d) => { g.translate(d[0], d[1], d[2]); return g; };

// ---------------- texturas de pelo (desenhadas pelo jogo): fios para a cor e tufos para o recorte da pelagem
let _fios = null, _tufos = null, _mPele = null, _mPelo = null;
function texturas() {
  if (_fios) return;
  const faz = (pintar) => { const c = document.createElement('canvas'); c.width = c.height = 256; pintar(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  _fios = faz(x => {
    x.fillStyle = '#c9c9c9'; x.fillRect(0, 0, 256, 256); x.lineCap = 'round';
    for (let i = 0; i < 5200; i++) {
      const px = rnd() * 256, py = rnd() * 256, L = 9 + rnd() * 20, inc = (rnd() - 0.5) * 0.5, v = 120 + Math.floor(rnd() * 135);
      x.strokeStyle = `rgba(${v},${v},${v},${0.28 + rnd() * 0.3})`; x.lineWidth = 0.8 + rnd() * 1.3;
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + Math.sin(inc) * L, py + oy + Math.cos(inc) * L); x.stroke(); }
    }
  });
  _fios.colorSpace = THREE.SRGBColorSpace;
  _tufos = faz(x => {
    x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) {
      const px = rnd() * 256, py = rnd() * 256, r = 2.6 + rnd() * 3.6;
      for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
        const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = g; x.beginPath(); x.ellipse(px + ox, py + oy, r * 0.75, r * 1.5, 0, 0, 6.3); x.fill();
      }
    }
  });
  _mPele = new THREE.MeshStandardMaterial({ vertexColors: true, map: _fios, bumpMap: _fios, bumpScale: 0.6, roughness: 0.96, metalness: 0 });
  _mPelo = new THREE.MeshStandardMaterial({ vertexColors: true, map: _fios, alphaMap: _tufos, alphaTest: 0.5, roughness: 1, metalness: 0 });
}

const cache = {};
const esf = (r, s = 10) => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0));
const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);

// ---------------- LOBO (lobo-cinzento): dorso cinza-escuro, lados cinza-pardos, barriga e focinho creme
function geosLobo(neve) {
  const chave = neve ? 'loboNeve' : 'lobo';
  if (cache[chave]) return cache[chave];
  // lobo-cinzento na mata; lobo-ártico (branco, dorso cinza-claro) na neve
  const [D, L, B, D2, CR, PATA] = neve ? [0xb4b1a8, 0xe6e2d8, 0xf6f3ec, 0xcdc9c0, 0xf8f5ee, 0xeeeade] : [0x2f2e2c, 0x8e8370, 0xd2c8b4, 0x4d4a45, 0xe2d9c6, 0xbcab8a];
  const PR = 0x17171a, ORE = neve ? 0x9c9890 : D;
  const Q = [0, 0.78, 0.5];
  const tronco = pele([
    { p: [0, 0.8, 0.67], rx: 0.02, c: D },
    { p: [0, 0.8, 0.6], rx: 0.125, ryT: 0.13, ryB: 0.14, cT: D, cL: L, cB: B },
    { p: [0, 0.8, 0.46], rx: 0.165, ryT: 0.165, ryB: 0.175, cT: D, cL: L, cB: B },
    { p: [0, 0.805, 0.26], rx: 0.155, ryT: 0.15, ryB: 0.145, cT: D, cL: L, cB: B },            // cintura fina
    { p: [0, 0.8, 0.02], rx: 0.175, ryT: 0.165, ryB: 0.2, cT: D, cL: L, cB: B },
    { p: [0, 0.79, -0.24], rx: 0.195, ryT: 0.185, ryB: 0.27, cT: D, cL: L, cB: B },            // peito fundo
    { p: [0, 0.81, -0.44], rx: 0.2, ryT: 0.215, ryB: 0.27, cT: D, cL: D2, cB: B },             // cernelha
    { p: [0, 0.86, -0.58], rx: 0.19, ryT: 0.2, ryB: 0.23, cT: D, cL: L, cB: CR },              // juba do pescoço
    { p: [0, 0.93, -0.7], rx: 0.175, ryT: 0.17, ryB: 0.2, cT: D, cL: L, cB: CR },
    { p: [0, 1.0, -0.8], rx: 0.155, ryT: 0.135, ryB: 0.16, cT: D2, cL: L, cB: CR },
    { p: [0, 1.04, -0.89], rx: 0.15, ryT: 0.118, ryB: 0.125, cT: D2, cL: L, cB: CR },          // crânio largo e bochechas
    { p: [0, 1.04, -0.98], rx: 0.125, ryT: 0.105, ryB: 0.1, cT: D2, cL: CR, cB: CR },          // testa, altura dos olhos
    { p: [0, 1.012, -1.045], rx: 0.07, ryT: 0.062, ryB: 0.06, cT: D2, cL: CR, cB: CR },        // degrau da testa para o focinho
    { p: [0, 1.0, -1.13], rx: 0.058, ryT: 0.048, ryB: 0.05, cT: L, cL: CR, cB: CR },
    { p: [0, 0.992, -1.215], rx: 0.048, ryT: 0.04, ryB: 0.04, cT: L, cL: CR, cB: CR },
    { p: [0, 0.992, -1.24], rx: 0.01, c: PR },
  ], { seg: 16, semente: 3 });
  const cauda = pele([
    { p: [0, 0.86, 0.6], rx: 0.04, c: D },
    { p: [0, 0.83, 0.72], rx: 0.062, cT: B, cL: L, cB: D },
    { p: [0, 0.72, 0.86], rx: 0.08, cT: B, cL: L, cB: D },
    { p: [0, 0.58, 0.95], rx: 0.078, cT: L, cL: L, cB: D },
    { p: [0, 0.46, 0.99], rx: 0.055, c: D },
    { p: [0, 0.38, 1.0], rx: 0.01, c: PR },
  ], { seg: 10, ref: [1, 0, 0], semente: 5 });
  const orelha = (lado) => pele([
    { p: [lado * 0.085, 1.12, -0.865], rx: 0.062, ryT: 0.022, ryB: 0.03, cT: 0xb9a79a, cL: ORE, cB: ORE },
    { p: [lado * 0.098, 1.19, -0.858], rx: 0.048, ryT: 0.014, ryB: 0.024, cT: 0xb9a79a, cL: ORE, cB: ORE },
    { p: [lado * 0.108, 1.262, -0.85], rx: 0.008, c: PR },
  ], { seg: 8, ref: [0, 0, -1], semente: 9 });
  const queixo = pele([
    { p: [0, 0.972, -1.02], rx: 0.058, ryT: 0.012, ryB: 0.034, cT: 0x3a1512, cL: CR, cB: CR },
    { p: [0, 0.955, -1.11], rx: 0.045, ryT: 0.01, ryB: 0.026, cT: 0x3a1512, cL: CR, cB: CR },
    { p: [0, 0.944, -1.19], rx: 0.033, ryT: 0.008, ryB: 0.018, cT: 0x3a1512, cL: CR, cB: CR },
    { p: [0, 0.942, -1.205], rx: 0.006, c: CR },
  ], { seg: 8, semente: 11 });
  const duras = [
    peca(esf(0.036), PR, [0, 1.0, -1.238], [0, 0, 0], [1, 0.8, 0.85]),                            // nariz
    peca(esf(0.034), 0x161514, [0.088, 1.078, -0.985], [0, 0.5, 0], [0.75, 1, 0.75]), peca(esf(0.034), 0x161514, [-0.088, 1.078, -0.985], [0, -0.5, 0], [0.75, 1, 0.75]),   // contorno escuro dos olhos
    peca(new THREE.TorusGeometry(0.185, 0.018, 6, 20), 0x4b5058, [0, 0.925, -0.715], [0.6, 0, 0]),   // coleira de aço
    peca(new THREE.BoxGeometry(0.055, 0.04, 0.03), 0x2d3036, [0, 0.772, -0.612], [0.6, 0, 0]),
  ];
  for (const x of [-0.036, 0.036]) {
    duras.push(peca(cone(0.009, 0.05, 5), 0xf2eee2, [x, 0.966, -1.18], [Math.PI, 0, 0]));        // presas de cima
    duras.push(peca(cone(0.008, 0.038, 5), 0xf2eee2, [x * 0.8, 0.968, -1.165], [0, 0, 0]));      // presas de baixo
  }
  const peles = [tronco, cauda, orelha(1), orelha(-1), queixo];
  const menosQ = [-Q[0], -Q[1], -Q[2]];
  const corpo = mover(unir([...peles, ...duras]), menosQ), pelo = mover(pelagem([tronco, cauda], 0.042), menosQ);
  const luz = mover(unir([peca(esf(0.024), 0xffffff, [0.097, 1.08, -1.0]), peca(esf(0.024), 0xffffff, [-0.097, 1.08, -1.0]), peca(new THREE.BoxGeometry(0.026, 0.016, 0.012), 0xffffff, [0, 0.762, -0.63], [0.6, 0, 0])]), menosQ);
  const ref = [0, 0, -1];
  const garras = (z, y) => [-0.022, 0, 0.022].map(x => peca(cone(0.007, 0.03, 4), PR, [x, y, z], [-1.75, 0, 0]));
  const fCima = pele([
    { p: [0, 0.12, 0], rx: 0.07, ryT: 0.09, ryB: 0.1, c: L }, { p: [0, -0.04, 0], rx: 0.075, ryT: 0.085, ryB: 0.1, cT: L, cL: L, cB: D2 },
    { p: [0, -0.2, 0.015], rx: 0.058, ryT: 0.06, ryB: 0.07, cT: PATA, cL: L, cB: L }, { p: [0, -0.36, 0.03], rx: 0.046, ryT: 0.046, ryB: 0.054, c: PATA }, { p: [0, -0.385, 0.03], rx: 0.014, c: PATA },
  ], { seg: 10, ref, semente: 13 });
  const fBaixoP = pele([
    { p: [0, 0.03, 0], rx: 0.044, ry: 0.05, c: PATA }, { p: [0, -0.15, -0.015], rx: 0.037, ry: 0.04, c: PATA }, { p: [0, -0.32, -0.03], rx: 0.034, ry: 0.037, c: PATA },
    { p: [0, -0.385, -0.05], rx: 0.052, ryT: 0.07, ryB: 0.04, c: CR }, { p: [0, -0.413, -0.055], rx: 0.05, ryT: 0.07, ryB: 0.034, cT: CR, cL: CR, cB: PR }, { p: [0, -0.42, -0.055], rx: 0.014, c: PR },
  ], { seg: 10, ref, semente: 15 });
  const tCima = pele([
    { p: [0, 0.12, 0.0], rx: 0.075, ryT: 0.115, ryB: 0.115, c: L }, { p: [0, -0.05, -0.02], rx: 0.085, ryT: 0.12, ryB: 0.125, cT: L, cL: L, cB: D2 },
    { p: [0, -0.2, -0.06], rx: 0.066, ryT: 0.082, ryB: 0.092, c: L }, { p: [0, -0.33, -0.1], rx: 0.05, ryT: 0.058, ryB: 0.06, c: PATA }, { p: [0, -0.352, -0.105], rx: 0.014, c: PATA },
  ], { seg: 10, ref, semente: 17 });
  const tBaixoP = pele([
    { p: [0, 0.03, -0.005], rx: 0.048, ry: 0.056, c: PATA }, { p: [0, -0.12, 0.07], rx: 0.04, ry: 0.047, c: PATA }, { p: [0, -0.22, 0.12], rx: 0.034, ry: 0.039, c: PATA },     // jarrete
    { p: [0, -0.36, 0.09], rx: 0.032, ry: 0.035, c: PATA }, { p: [0, -0.418, 0.045], rx: 0.05, ryT: 0.066, ryB: 0.038, c: CR }, { p: [0, -0.442, 0.035], rx: 0.048, ryT: 0.066, ryB: 0.034, cT: CR, cL: CR, cB: PR }, { p: [0, -0.45, 0.035], rx: 0.014, c: PR },
  ], { seg: 10, ref, semente: 19 });
  const parte = (peleG, extra, alt) => ({ pele: unir([peleG, ...extra]), pelo: pelagem([peleG], alt) });
  return cache[chave] = {
    quadril: Q, corpo, pelo, luz, corLuz: 0xff2414, escala: 1.15,
    pernas: [
      { x: -0.14, y: 0.78, z: -0.44, frente: true, joelho: [0, -0.36, 0.03], cima: parte(fCima, [], 0.024), baixo: parte(fBaixoP, garras(-0.126, -0.41), 0.014) },
      { x: 0.14, y: 0.78, z: -0.44, frente: true },
      { x: -0.115, y: 0.78, z: 0.5, frente: false, joelho: [0, -0.33, -0.1], cima: parte(tCima, [], 0.022), baixo: parte(tBaixoP, garras(-0.03, -0.438), 0.014) },
      { x: 0.115, y: 0.78, z: 0.5, frente: false },
    ],
  };
}

// ---------------- URSO (urso-pardo): corpo marrom, corcova nos ombros com as pontas do pelo mais claras, pernas
// mais escuras, focinho claro, patas largas de sola com garras compridas
function geosUrso(neve) {
  const chave = neve ? 'ursoNeve' : 'urso';
  if (cache[chave]) return cache[chave];
  // urso-pardo na mata; urso-polar (branco-creme, sem corcova, garras escuras) na neve
  const [D, L, B, GR, PE, FO, GA] = neve ? [0xe9e3d0, 0xf2eddd, 0xd6cdb6, 0xf6f2e6, 0xe0d8c2, 0xe8e1cd, 0x2a2622] : [0x6a4527, 0x7d532d, 0x4c321d, 0xab7f45, 0x553820, 0xc29e68, 0xd8ccb2];
  const PR = 0x141110, CORC = neve ? 0.84 : 1;
  const Q = [0, 0.96, 0.6];
  const tronco = pele([
    { p: [0, 0.98, 1.0], rx: 0.03, c: D },
    { p: [0, 1.0, 0.92], rx: 0.3, ryT: 0.28, ryB: 0.3, cT: D, cL: L, cB: B },
    { p: [0, 1.03, 0.68], rx: 0.41, ryT: 0.39, ryB: 0.42, cT: D, cL: L, cB: B },               // garupa
    { p: [0, 1.03, 0.36], rx: 0.44, ryT: 0.39, ryB: 0.43, cT: D, cL: L, cB: B },
    { p: [0, 1.02, 0.02], rx: 0.45, ryT: 0.4, ryB: 0.44, cT: D, cL: L, cB: B },                // barriga
    { p: [0, 1.04, -0.32], rx: 0.44, ryT: 0.45 * (neve ? 0.93 : 1), ryB: 0.44, cT: GR, cL: L, cB: B },
    { p: [0, 1.08, -0.6], rx: 0.41, ryT: 0.52 * CORC, ryB: 0.45, cT: GR, cL: L, cB: B },       // corcova dos ombros (o polar quase não tem)
    { p: [0, 1.08, -0.86], rx: 0.33, ryT: 0.38, ryB: 0.36, cT: GR, cL: L, cB: B },
    { p: [0, 1.04, -1.06], rx: 0.275, ryT: 0.28, ryB: 0.28, cT: D, cL: L, cB: B },             // pescoço
    { p: [0, 1.03, -1.2], rx: 0.255, ryT: 0.24, ryB: 0.23, cT: D, cL: L, cB: L },
    { p: [0, 1.04, -1.34], rx: 0.3, ryT: 0.265, ryB: 0.23, cT: D, cL: L, cB: L },           // crânio largo
    { p: [0, 1.03, -1.47], rx: 0.25, ryT: 0.215, ryB: 0.19, cT: L, cL: L, cB: L },              // olhos
    { p: [0, 0.985, -1.59], rx: 0.14, ryT: 0.115, ryB: 0.115, cT: L, cL: FO, cB: FO },          // focinho claro
    { p: [0, 0.972, -1.72], rx: 0.115, ryT: 0.095, ryB: 0.095, cT: FO, cL: FO, cB: FO },
    { p: [0, 0.966, -1.81], rx: 0.09, ryT: 0.072, ryB: 0.075, cT: FO, cL: FO, cB: FO },
    { p: [0, 0.962, -1.84], rx: 0.012, c: PR },
  ], { seg: 18, semente: 23 });
  const rabo = pele([{ p: [0, 1.12, 0.9], rx: 0.06, c: D }, { p: [0, 1.1, 1.02], rx: 0.085, c: D }, { p: [0, 1.04, 1.1], rx: 0.02, c: D }], { seg: 8, ref: [1, 0, 0], semente: 25 });
  const orelha = (lado) => pele([
    { p: [lado * 0.2, 1.2, -1.3], rx: 0.1, ryT: 0.04, ryB: 0.055, cT: PE, cL: D, cB: D },
    { p: [lado * 0.225, 1.3, -1.29], rx: 0.1, ryT: 0.036, ryB: 0.05, cT: PE, cL: D, cB: D },
    { p: [lado * 0.235, 1.375, -1.285], rx: 0.065, ryT: 0.024, ryB: 0.036, c: D },
    { p: [lado * 0.237, 1.398, -1.285], rx: 0.01, c: D },
  ], { seg: 8, ref: [0, 0, -1], semente: 27 });
  const queixo = pele([
    { p: [0, 0.9, -1.52], rx: 0.11, ryT: 0.02, ryB: 0.06, cT: 0x3a1512, cL: L, cB: L },
    { p: [0, 0.875, -1.66], rx: 0.088, ryT: 0.016, ryB: 0.048, cT: 0x3a1512, cL: FO, cB: FO },
    { p: [0, 0.86, -1.78], rx: 0.065, ryT: 0.012, ryB: 0.036, cT: 0x3a1512, cL: FO, cB: FO },
    { p: [0, 0.858, -1.8], rx: 0.01, c: FO },
  ], { seg: 8, semente: 29 });
  const duras = [
    peca(esf(0.068), PR, [0, 0.985, -1.83], [0, 0, 0], [1, 0.75, 0.8]),                            // nariz
    peca(esf(0.045), 0x1c1512, [0.152, 1.135, -1.535], [0, 0.45, 0], [0.8, 1, 0.7]), peca(esf(0.045), 0x1c1512, [-0.152, 1.135, -1.535], [0, -0.45, 0], [0.8, 1, 0.7]),
    peca(new THREE.TorusGeometry(0.305, 0.03, 6, 22), 0x4b5058, [0, 1.045, -1.03], [0.18, 0, 0]),   // coleira de aço
    peca(new THREE.BoxGeometry(0.1, 0.07, 0.05), 0x2d3036, [0, 0.74, -0.975], [0.18, 0, 0]),
  ];
  for (const x of [-0.06, 0.06]) {
    duras.push(peca(cone(0.016, 0.085, 5), 0xf2eee2, [x, 0.905, -1.76], [Math.PI, 0, 0]));
    duras.push(peca(cone(0.014, 0.065, 5), 0xf2eee2, [x * 0.85, 0.905, -1.73], [0, 0, 0]));
  }
  const menosQ = [-Q[0], -Q[1], -Q[2]];
  const corpo = mover(unir([tronco, rabo, orelha(1), orelha(-1), queixo, ...duras]), menosQ), pelo = mover(pelagem([tronco, rabo], 0.06, 1.22), menosQ);
  const luz = mover(unir([peca(esf(0.032), 0xffffff, [0.163, 1.137, -1.558]), peca(esf(0.032), 0xffffff, [-0.163, 1.137, -1.558]), peca(new THREE.BoxGeometry(0.045, 0.028, 0.02), 0xffffff, [0, 0.728, -1.0], [0.18, 0, 0])]), menosQ);
  const ref = [0, 0, -1];
  const garras = (z, y) => [-0.085, -0.043, 0, 0.043, 0.085].map(x => peca(cone(0.016, 0.1, 5), GA, [x, y, z - Math.abs(x) * -0.12], [-1.72, 0, 0]));
  const fCima = pele([
    { p: [0, 0.16, 0], rx: 0.16, ryT: 0.19, ryB: 0.2, c: L }, { p: [0, -0.08, 0], rx: 0.165, ryT: 0.19, ryB: 0.2, cT: L, cL: L, cB: PE },
    { p: [0, -0.3, 0.02], rx: 0.14, ryT: 0.15, ryB: 0.16, c: PE }, { p: [0, -0.5, 0.03], rx: 0.12, ryT: 0.125, ryB: 0.13, c: PE }, { p: [0, -0.53, 0.03], rx: 0.03, c: PE },
  ], { seg: 12, ref, semente: 31 });
  const fBaixo = pele([
    { p: [0, 0.04, 0], rx: 0.12, ry: 0.125, c: PE }, { p: [0, -0.2, -0.01], rx: 0.105, ry: 0.11, c: PE }, { p: [0, -0.35, -0.03], rx: 0.1, ry: 0.105, c: PE },
    { p: [0, -0.42, -0.07], rx: 0.13, ryT: 0.19, ryB: 0.1, c: PE }, { p: [0, -0.452, -0.08], rx: 0.125, ryT: 0.19, ryB: 0.09, cT: PE, cL: PE, cB: PR }, { p: [0, -0.46, -0.08], rx: 0.03, c: PR },
  ], { seg: 12, ref, semente: 33 });
  const tCima = pele([
    { p: [0, 0.16, 0], rx: 0.17, ryT: 0.23, ryB: 0.23, c: L }, { p: [0, -0.08, -0.03], rx: 0.19, ryT: 0.24, ryB: 0.25, cT: L, cL: L, cB: PE },
    { p: [0, -0.28, -0.08], rx: 0.15, ryT: 0.17, ryB: 0.18, c: PE }, { p: [0, -0.44, -0.12], rx: 0.125, ryT: 0.13, ryB: 0.14, c: PE }, { p: [0, -0.47, -0.125], rx: 0.03, c: PE },
  ], { seg: 12, ref, semente: 35 });
  const tBaixo = pele([
    { p: [0, 0.04, -0.005], rx: 0.125, ry: 0.13, c: PE }, { p: [0, -0.16, 0.06], rx: 0.11, ry: 0.115, c: PE }, { p: [0, -0.3, 0.09], rx: 0.1, ry: 0.1, c: PE },
    { p: [0, -0.42, 0.05], rx: 0.105, ryT: 0.12, ryB: 0.1, c: PE }, { p: [0, -0.465, -0.01], rx: 0.13, ryT: 0.21, ryB: 0.12, c: PE }, { p: [0, -0.492, -0.02], rx: 0.125, ryT: 0.21, ryB: 0.11, cT: PE, cL: PE, cB: PR }, { p: [0, -0.5, -0.02], rx: 0.03, c: PR },
  ], { seg: 12, ref, semente: 37 });
  const parte = (peleG, extra, alt) => ({ pele: unir([peleG, ...extra]), pelo: pelagem([peleG], alt, 1.12) });
  return cache[chave] = {
    quadril: Q, corpo, pelo, luz, corLuz: 0xff2a10, escala: 1,
    pernas: [
      { x: -0.27, y: 0.96, z: -0.58, frente: true, joelho: [0, -0.5, 0.03], cima: parte(fCima, [], 0.045), baixo: parte(fBaixo, garras(-0.27, -0.44), 0.03) },
      { x: 0.27, y: 0.96, z: -0.58, frente: true },
      { x: -0.27, y: 0.94, z: 0.62, frente: false, joelho: [0, -0.44, -0.12], cima: parte(tCima, [], 0.045), baixo: parte(tBaixo, garras(-0.235, -0.48), 0.03) },
      { x: 0.27, y: 0.94, z: 0.62, frente: false },
    ],
  };
}

function montar(G) {
  texturas();
  const g = new THREE.Group(), f = new THREE.Group(); f.scale.setScalar(G.escala || 1); g.add(f);
  const corpo = new THREE.Group(); corpo.position.set(...G.quadril); f.add(corpo);       // tronco, cabeça e pernas da frente giram em volta do quadril
  const pelo = (geo) => { const m = new THREE.Mesh(geo, _mPelo); m.userData.semSombra = true; return m; };
  corpo.add(new THREE.Mesh(G.corpo, _mPele), pelo(G.pelo));
  const luzMat = new THREE.MeshBasicMaterial({ color: G.corLuz, fog: false });
  corpo.add(new THREE.Mesh(G.luz, luzMat));
  const pernas = [];
  let mod = null;
  for (const p of G.pernas) {
    if (p.cima) mod = p;
    const q = new THREE.Group(), j = new THREE.Group();
    q.add(new THREE.Mesh(mod.cima.pele, _mPele), pelo(mod.cima.pelo));
    j.position.set(...mod.joelho); j.add(new THREE.Mesh(mod.baixo.pele, _mPele), pelo(mod.baixo.pelo)); q.add(j);
    if (p.frente) { q.position.set(p.x - G.quadril[0], p.y - G.quadril[1], p.z - G.quadril[2]); corpo.add(q); }
    else { q.position.set(p.x, p.y, p.z); f.add(q); }
    pernas.push({ q, j, frente: p.frente, lado: Math.sign(p.x) });
  }
  g.userData = { fig: f, corpo, pernas, luzMat, corLuz: G.corLuz };
  return g;
}
export function criarLoboRobo(neve) { return montar(geosLobo(neve)); }
export function criarUrsoRobo(neve) { return montar(geosUrso(neve)); }

// ---------------- PÉ-GRANDE (monstro das neves): gigante de 4,8 m, em pé, coberto de pelo branco comprido, com o rosto,
// as mãos e os pés de pele azul-acinzentada, braços compridos e olhos azuis acesos. Pega neve do chão e joga bolas.
function geosYeti() {
  if (cache.yeti) return cache.yeti;
  const W = 0xffffff, S = 0xd3dceb, B = 0xffffff, F = 0x55647c, F2 = 0x3c475a, PR = 0x161a22, DEN = 0xe9e4d4;
  const ref = [0, 0, -1];
  // tronco e cabeça numa pele só, de baixo para cima (a frente é o lado "de cima" de cada anel)
  const tronco = pele([
    { p: [0, 1.72, 0.05], rx: 0.1, c: S },
    { p: [0, 1.9, 0.05], rx: 0.74, ryT: 0.52, ryB: 0.56, cT: W, cL: S, cB: S },
    { p: [0, 2.3, 0.02], rx: 0.88, ryT: 0.66, ryB: 0.62, cT: B, cL: W, cB: S },                // barriga
    { p: [0, 2.8, 0], rx: 0.98, ryT: 0.68, ryB: 0.64, cT: B, cL: W, cB: S },
    { p: [0, 3.3, -0.04], rx: 1.12, ryT: 0.72, ryB: 0.68, cT: W, cL: W, cB: S },               // peito
    { p: [0, 3.68, -0.06], rx: 1.15, ryT: 0.64, ryB: 0.68, cT: W, cL: W, cB: S },              // ombros
    { p: [0, 3.95, -0.1], rx: 0.74, ryT: 0.52, ryB: 0.58, cT: W, cL: W, cB: S },               // pescoço grosso
    { p: [0, 4.15, -0.16], rx: 0.52, ryT: 0.5, ryB: 0.48, cT: F, cL: W, cB: W },               // queixo e boca
    { p: [0, 4.4, -0.18], rx: 0.52, ryT: 0.52, ryB: 0.5, cT: F, cL: W, cB: W },                // olhos
    { p: [0, 4.62, -0.14], rx: 0.44, ryT: 0.42, ryB: 0.44, cT: W, cL: W, cB: W },              // testa
    { p: [0, 4.78, -0.1], rx: 0.22, ryT: 0.22, ryB: 0.22, c: W },
    { p: [0, 4.83, -0.1], rx: 0.02, c: W },
  ], { seg: 16, ref, semente: 41, dens: 1.5 });
  const esf = (r, s = 10) => new THREE.SphereGeometry(r, s, Math.max(6, s * 0.75 | 0));
  const cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
  const duras = [
    peca(esf(0.3), F2, [0, 4.3, -0.55], [0, 0, 0], [1.25, 0.55, 0.6]),                           // sobrancelha pesada
    peca(esf(0.13), F2, [0, 4.26, -0.69], [0, 0, 0], [1.2, 0.8, 0.7]),                           // nariz chato
    peca(esf(0.22), PR, [0, 4.07, -0.6], [0, 0, 0], [1.25, 0.5, 0.55]),                          // boca aberta
  ];
  for (const x of [-0.17, 0.17]) duras.push(peca(cone(0.045, 0.16, 5), DEN, [x, 4.04, -0.69], [0, 0, 0]));          // presas de baixo
  for (const x of [-0.09, 0.09]) duras.push(peca(cone(0.035, 0.11, 5), DEN, [x, 4.13, -0.7], [Math.PI, 0, 0]));     // dentes de cima
  const Q = [0, 2.0, 0], menosQ = [-Q[0], -Q[1], -Q[2]];
  const corpo = mover(unir([tronco, ...duras]), menosQ), pelo = mover(pelagem([tronco], 0.1, 1.06), menosQ);
  const luz = mover(unir([peca(esf(0.075), 0xffffff, [0.2, 4.36, -0.66]), peca(esf(0.075), 0xffffff, [-0.2, 4.36, -0.66])]), menosQ);
  const parte = (peleG, extra, alt) => ({ pele: unir([peleG, ...extra]), pelo: pelagem([peleG], alt, 1.06) });
  // braço: bem comprido, com mão grande de pele azul-acinzentada
  const bCima = pele([
    { p: [0, 0.22, 0], rx: 0.2, ry: 0.2, c: W }, { p: [0, 0.05, 0], rx: 0.4, ry: 0.42, c: W }, { p: [0, -0.5, 0], rx: 0.38, ry: 0.4, cT: W, cL: W, cB: S },
    { p: [0, -1.1, 0], rx: 0.33, ry: 0.34, cT: W, cL: W, cB: S }, { p: [0, -1.3, 0], rx: 0.1, c: S },
  ], { seg: 10, ref, semente: 43, dens: 1.5 });
  const bBaixo = pele([
    { p: [0, 0.12, 0], rx: 0.3, ry: 0.3, c: W }, { p: [0, -0.4, -0.02], rx: 0.36, ry: 0.36, c: W }, { p: [0, -0.95, -0.04], rx: 0.3, ry: 0.3, cT: W, cL: W, cB: S },
    { p: [0, -1.2, -0.05], rx: 0.24, ry: 0.24, c: F }, { p: [0, -1.45, -0.08], rx: 0.3, ry: 0.22, c: F }, { p: [0, -1.68, -0.12], rx: 0.26, ry: 0.18, c: F2 }, { p: [0, -1.76, -0.13], rx: 0.04, c: F2 },
  ], { seg: 10, ref, semente: 45, dens: 1.5 });
  const dedos = [-0.17, 0, 0.17].map(x => peca(new THREE.CapsuleGeometry(0.075, 0.2, 3, 6), F2, [x, -1.82, -0.18], [0.5, 0, 0]));
  // perna: coxa grossa, canela e o pé enorme
  const pCima = pele([
    { p: [0, 0.2, 0], rx: 0.3, ry: 0.34, c: W }, { p: [0, 0, 0], rx: 0.46, ry: 0.5, c: W }, { p: [0, -0.5, -0.02], rx: 0.42, ry: 0.46, cT: W, cL: W, cB: S },
    { p: [0, -0.95, -0.04], rx: 0.34, ry: 0.36, c: W }, { p: [0, -1.1, -0.04], rx: 0.1, c: S },
  ], { seg: 10, ref, semente: 47, dens: 1.5 });
  const pBaixo = pele([
    { p: [0, 0.12, 0], rx: 0.3, ry: 0.32, c: W }, { p: [0, -0.35, 0.03], rx: 0.34, ry: 0.36, c: W }, { p: [0, -0.75, 0.04], rx: 0.29, ry: 0.3, cT: W, cL: W, cB: S }, { p: [0, -0.9, 0.03], rx: 0.1, c: S },
  ], { seg: 10, ref, semente: 49, dens: 1.5 });
  const pe = pele([                                                   // o pé vai do calcanhar para a ponta (para -z)
    { p: [0, -0.86, 0.36], rx: 0.04, c: F2 }, { p: [0, -0.86, 0.3], rx: 0.24, ryT: 0.2, ryB: 0.17, c: F }, { p: [0, -0.84, 0], rx: 0.3, ryT: 0.26, ryB: 0.19, c: F },
    { p: [0, -0.9, -0.4], rx: 0.36, ryT: 0.17, ryB: 0.13, c: F }, { p: [0, -0.93, -0.72], rx: 0.4, ryT: 0.13, ryB: 0.1, c: F }, { p: [0, -0.94, -0.84], rx: 0.05, c: F2 },
  ], { seg: 10, semente: 51 });
  const dedosPe = [-0.26, -0.09, 0.09, 0.26].map(x => peca(esf(0.1, 8), F2, [x, -0.93, -0.84], [0, 0, 0], [1, 0.8, 1.3]));
  return cache.yeti = {
    quadril: Q, corpo, pelo, luz, corLuz: 0x6fdcff,
    braco: { cima: parte(bCima, [], 0.09), baixo: { pele: unir([bBaixo, ...dedos]), pelo: pelagem([bBaixo], 0.07, 1.06) }, cotovelo: [0, -1.25, 0] },
    perna: { cima: parte(pCima, [], 0.09), baixo: { pele: unir([pBaixo, pe, ...dedosPe]), pelo: pelagem([pBaixo], 0.08, 1.06) }, joelho: [0, -1.05, 0] },
  };
}
export function criarYeti() {
  texturas();
  const G = geosYeti();
  const g = new THREE.Group(), f = new THREE.Group(); g.add(f);
  const pelo = (geo) => { const m = new THREE.Mesh(geo, _mPelo); m.userData.semSombra = true; return m; };
  const tronco = new THREE.Group(); tronco.position.set(...G.quadril); f.add(tronco);       // tronco, cabeça e braços dobram em volta do quadril
  tronco.add(new THREE.Mesh(G.corpo, _mPele), pelo(G.pelo));
  const luzMat = new THREE.MeshBasicMaterial({ color: G.corLuz, fog: false });
  tronco.add(new THREE.Mesh(G.luz, luzMat));
  const membro = (M, junta, pai, x, y, z) => {
    const q = new THREE.Group(), j = new THREE.Group();
    q.add(new THREE.Mesh(M.cima.pele, _mPele), pelo(M.cima.pelo));
    j.position.set(...junta); j.add(new THREE.Mesh(M.baixo.pele, _mPele), pelo(M.baixo.pelo)); q.add(j);
    q.position.set(x, y, z); pai.add(q); return { q, j, lado: Math.sign(x) };
  };
  const bracos = [membro(G.braco, G.braco.cotovelo, tronco, -1.22, 1.62, -0.05), membro(G.braco, G.braco.cotovelo, tronco, 1.22, 1.62, -0.05)];
  const pernas = [membro(G.perna, G.perna.joelho, f, -0.5, 2.0, 0.02), membro(G.perna, G.perna.joelho, f, 0.5, 2.0, 0.02)];
  const mao = new THREE.Object3D(); mao.position.set(0, -1.75, -0.3); bracos[1].j.add(mao);           // onde a bola de neve fica na mão direita
  // barra de energia em cima da cabeça (some quando ele cai)
  const barra = new THREE.Group(); barra.position.y = 5.5;
  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.26), new THREE.MeshBasicMaterial({ color: 0x10141c, fog: false, transparent: true, opacity: 0.8, depthWrite: false }));
  const cheio = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.17), new THREE.MeshBasicMaterial({ color: 0x6fdcff, fog: false })); cheio.position.z = 0.01;
  barra.add(fundo, cheio); g.add(barra);
  g.userData = { fig: f, tronco, bracos, pernas, mao, luzMat, corLuz: G.corLuz, barra, cheio };
  return g;
}
