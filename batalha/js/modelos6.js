// Bichos da floresta (modelos próprios): Pé-Grande (o lobo e o urso estão em lobo.js), com corpo de bicho de verdade. O corpo é uma pele contínua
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
