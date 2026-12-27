// Lobo e urso de verdade: pele inteiriça presa a um esqueleto (coluna, pescoço, cabeça, mandíbula, orelhas, cauda e quatro
// pernas com ombro, cotovelo, pulso e pata). As patas são calculadas a partir do chão, então nunca entram na terra.
// O bicho olha para -z. As medidas estão em metros, antes da escala.
import * as THREE from 'three';
import { pintar } from './pintura.js';

const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, suave = THREE.MathUtils.smoothstep;
// ossos: nome, pai, y, z (e x das pernas). Cada espécie tem as suas medidas e o seu jeito de andar.
function especie(o) {
  o.ossos = [['quadril', -1, ...o.coluna[0]], ['coluna', 0, ...o.coluna[1]], ['peito', 1, ...o.coluna[2]], ['pescoco', 2, ...o.coluna[3]], ['cabeca', 3, ...o.coluna[4]], ['queixo', 4, ...o.coluna[5]],
    ['rabo1', 0, ...o.rabo[0]], ['rabo2', 6, ...o.rabo[1]], ['rabo3', 7, ...o.rabo[2]], ['orelhaE', 4, o.orelha[0], o.orelha[1], -o.orelha[2]], ['orelhaD', 4, ...o.orelha]];
  o.pernas = [[o.frente, -1, true], [o.frente, 1, true], [o.tras, -1, false], [o.tras, 1, false]].map(([P, lado, frente]) => ({ ...P, lado, frente }));
  for (const P of o.pernas) {
    P.osso = o.ossos.length; P.L = []; P.a = [];
    P.p.forEach(([y, z], k) => o.ossos.push(['perna', k ? P.osso + k - 1 : P.frente ? 2 : 0, y, z, P.x * P.lado]));
    for (let k = 0; k < 3; k++) { const dy = P.p[k + 1][0] - P.p[k][0], dz = P.p[k + 1][1] - P.p[k][1]; P.L.push(Math.hypot(dy, dz)); P.a.push(Math.atan2(-dz, -dy)); }
  }
  return o;
}
const LOBO = especie({ nome: 'lobo', esc: 1.22, coluna: [[0.74, 0.36], [0.76, 0.1], [0.76, -0.14], [0.8, -0.42], [0.95, -0.72], [0.915, -0.83]], rabo: [[0.8, 0.5], [0.73, 0.64], [0.54, 0.745]], orelha: [1.045, -0.742, 0.066],
  frente: { x: 0.092, p: [[0.66, -0.30], [0.47, -0.235], [0.215, -0.27], [0.06, -0.285]] }, tras: { x: 0.09, p: [[0.70, 0.36], [0.47, 0.262], [0.24, 0.462], [0.06, 0.428]] },
  galope: [3.6, 5.4], trote: 1.7, passo: [0.95, 1.5, 3.5], passoG: 2.1, amp: 0.27, alt: [0.075, 0.17], tam: 1, dedo: 0.095, olho: [0.0555, 1.003, -0.8705, 0.075] });
const URSO = especie({ nome: 'urso', esc: 1, coluna: [[1.0, 0.6], [1.03, 0.2], [1.04, -0.2], [1.08, -0.8], [1.04, -1.25], [0.93, -1.42]], rabo: [[1.1, 0.93], [1.06, 1.0], [1.02, 1.05]], orelha: [1.235, -1.27, 0.165],
  frente: { x: 0.25, p: [[0.98, -0.6], [0.62, -0.5], [0.2, -0.56], [0.08, -0.6]] }, tras: { x: 0.24, p: [[0.95, 0.62], [0.55, 0.42], [0.2, 0.7], [0.08, 0.64]] },
  galope: [5.6, 8.5], trote: 99, passo: [1.5, 2.3, 5], passoG: 3.2, amp: 0.42, alt: [0.13, 0.26], tam: 2, dedo: 0.33, olho: [0.138, 1.142, -1.497, 0.14] });

// ---------------- montagem da pele: tubos lisos que passam pelos pontos de controle
const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const mancha = (x, y, z) => { const a = z + Math.sin(z * 5.3 + y * 7) * 0.09, b = y + Math.sin(z * 9.1) * 0.03; return Math.sin(x * 23 + a * 13) * Math.sin(b * 27 - a * 16) * 0.55 + Math.sin(x * 11 - b * 19 + a * 29) * 0.45 * Math.sin(a * 3.7 + 1); };
class Couro {
  constructor() { this.P = []; this.N = []; this.C = []; this.U = []; this.I = []; this.W = []; this.F = []; this.D = []; this.T = []; }
  // linha: [y, z, largura, cima, baixo, osso (com fração = mistura), pelo]
  tubo(linhas, { x = 0, seg = 24, passos = 4, ossos, cor, voltas = 5, dens = 9, pente = 1, sulco = 0, tam = 1 }) {
    const an = [], n = linhas.length;
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < (i === n - 2 ? passos + 1 : passos); s++) {
      const t = s / passos, q = [linhas[Math.max(0, i - 1)], linhas[i], linhas[i + 1], linhas[Math.min(n - 1, i + 2)]];
      an.push(linhas[i].map((_, k) => { const v = cat(q[0][k] ?? 0, q[1][k] ?? 0, q[2][k] ?? 0, q[3][k] ?? 0, t); return k >= 2 ? (k === 5 ? clamp(v, Math.min(q[1][5], q[2][5]), Math.max(q[1][5], q[2][5])) : Math.max(0.0015, v)) : v; }));
    }
    const base = this.P.length / 3, m = an.length, pos = [], co = new THREE.Color(); let comp = 0;
    for (let i = 0; i < m; i++) {
      const [cy, cz, w, t, b, o, pelo] = an[i], a0 = an[Math.max(0, i - 1)], a1 = an[Math.min(m - 1, i + 1)];
      let ty = a1[0] - a0[0], tz = a1[1] - a0[1]; const L = Math.hypot(ty, tz) || 1; ty /= L; tz /= L;
      const uy = -tz, uz = ty;                                             // lado "de cima" do tubo
      if (i) comp += Math.hypot(cy - an[i - 1][0], cz - an[i - 1][1]);
      const o0 = Math.floor(o + 1e-6), f = suave(o - o0, 0.12, 0.88), b0 = ossos[Math.min(o0, ossos.length - 1)], b1 = ossos[Math.min(o0 + 1, ossos.length - 1)];
      for (let j = 0; j <= seg; j++) {
        const ang = -Math.PI / 2 + j / seg * TAU, c = Math.cos(ang), s = Math.sin(ang);
        const g = 1 + sulco * Math.sin(ang * 7 + i * 1.7) * Math.min(1, (pelo || 0) * 18), h = s * (s >= 0 ? t : b) * g, px = x + c * w * g, py = Math.max(0.002, cy + uy * h), pz = cz + uz * h;
        pos.push(px, py, pz); this.P.push(px, py, pz);
        cor(co, { x: px - x, y: py, z: pz, c, s, k: i / (m - 1), m: mancha(px / tam, py / tam, pz / tam) }); this.C.push(co.r, co.g, co.b);
        this.U.push(j / seg * voltas, comp * dens); this.W.push([b0, b1, f]); this.F.push(pelo || 0); this.D.push(ty * pente, tz * pente);
      }
    }
    const v = (i, j) => i * (seg + 1) + j, nor = new Float32Array(pos.length), A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Vector3();
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) for (const [p, q, r] of [[v(i, j), v(i, j + 1), v(i + 1, j)], [v(i, j + 1), v(i + 1, j + 1), v(i + 1, j)]]) {
      this.I.push(base + p, base + q, base + r);
      Q.fromArray(pos, p * 3); A.fromArray(pos, q * 3).sub(Q); B.fromArray(pos, r * 3).sub(Q); A.cross(B);
      for (const k of [p, q, r]) { nor[k * 3] += A.x; nor[k * 3 + 1] += A.y; nor[k * 3 + 2] += A.z; }
    }
    for (let i = 0; i < m; i++) { const p = v(i, 0) * 3, q = v(i, seg) * 3; for (let k = 0; k < 3; k++) nor[p + k] = nor[q + k] = nor[p + k] + nor[q + k]; }
    let fora = 0; const meio = Math.floor(m / 2); for (let j = 0; j < seg; j++) { const p = v(meio, j) * 3; fora += nor[p] * (pos[p] - x); }
    if (fora < 0) { for (let k = this.I.length - (m - 1) * seg * 6; k < this.I.length; k += 3) { const y = this.I[k]; this.I[k] = this.I[k + 1]; this.I[k + 1] = y; } for (let k = 0; k < nor.length; k++) nor[k] *= -1; }
    for (let k = 0; k < nor.length; k += 3) { A.fromArray(nor, k).normalize(); this.N.push(A.x, A.y, A.z); }
    return this;
  }
  peca(g, osso, cor, pos = [0, 0, 0], rot = [0, 0, 0], esc = [1, 1, 1]) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...esc)); g = g.clone().applyMatrix4(m);
    const base = this.P.length / 3, c = new THREE.Color(cor), p = g.attributes.position, n = g.attributes.normal, cg = g.attributes.color;
    for (let i = 0; i < p.count; i++) { this.P.push(p.getX(i), p.getY(i), p.getZ(i)); this.N.push(n.getX(i), n.getY(i), n.getZ(i)); this.C.push(cg ? cg.getX(i) : c.r, cg ? cg.getY(i) : c.g, cg ? cg.getZ(i) : c.b); this.U.push(0.5, 0.5); this.W.push([osso, osso, 0]); this.F.push(0); this.D.push(0, 0); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.I.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.I.push(base + i);
    return this;
  }
  geo() { return montarGeo(this.P, this.N, this.C, 3, this.U, this.W, this.I); }
  // pelagem: cópias da pele cada vez mais afastadas e mais ralas, penteadas para trás e caindo um pouco
  pelagem(camadas) {
    const P = [], N = [], C = [], U = [], W = [], I = [], n = this.P.length / 3;
    for (let c = 1; c <= camadas; c++) {
      const h = c / camadas, base = P.length / 3, corte = 0.1 + 0.78 * h, luz = 0.74 + 0.42 * h;
      for (let i = 0; i < n; i++) {
        const f = this.F[i] * h, dobra = this.F[i] * h * h * 0.75;
        P.push(this.P[i * 3] + this.N[i * 3] * f, this.P[i * 3 + 1] + this.N[i * 3 + 1] * f + this.D[i * 2] * dobra - dobra * 0.35, this.P[i * 3 + 2] + this.N[i * 3 + 2] * f + this.D[i * 2 + 1] * dobra);
        N.push(this.N[i * 3], this.N[i * 3 + 1], this.N[i * 3 + 2]); C.push(this.C[i * 3] * luz, this.C[i * 3 + 1] * luz, this.C[i * 3 + 2] * luz, 0.5 / corte); U.push(this.U[i * 2], this.U[i * 2 + 1]); W.push(this.W[i]);
      }
      for (let k = 0; k < this.I.length; k += 3) { const a = this.I[k], b = this.I[k + 1], d = this.I[k + 2]; if (this.F[a] + this.F[b] + this.F[d] > 0.012 && (c % 2 === camadas % 2 || this.F[a] > 0.012)) I.push(base + a, base + b, base + d); }
    }
    return montarGeo(P, N, C, 4, U, W, I);
  }
}
function montarGeo(P, N, C, tc, U, W, I) {
  const g = new THREE.BufferGeometry(), si = new Uint16Array(W.length * 4), sw = new Float32Array(W.length * 4);
  W.forEach(([a, b, f], i) => { si[i * 4] = a; si[i * 4 + 1] = b; sw[i * 4] = 1 - f; sw[i * 4 + 1] = f; });
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, tc)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, -0.2), 2.4); return g;
}

// ---------------- textura dos fios (altura de cada fio no recorte, claro e escuro na cor)
let _mat = null;
function materiais() {
  if (_mat) return _mat;
  let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const N = 256, faz = (fundo, qtd, pinta, srgb) => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = fundo; x.fillRect(0, 0, N, N); x.lineCap = 'round'; for (let i = 0; i < qtd; i++) pinta(x, i / qtd); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const fio = (x, cor, larg, L) => { const px = rnd() * N, py = rnd() * N, d = (rnd() - 0.5) * L * 0.5; x.strokeStyle = cor; x.lineWidth = larg; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.quadraticCurveTo(px + ox + d * 0.2, py + oy + L * 0.5, px + ox + d, py + oy + L); x.stroke(); } };
  const cor = faz('#c4c4c4', 1500, (x, k) => { const v = 135 + rnd() * 120 | 0; fio(x, `rgba(${v},${v},${v},${0.35 + rnd() * 0.3})`, 1.5 + rnd() * 3.5, 26 + rnd() * 44); }, true);
  const alt = faz('#181818', 1700, (x, k) => { const v = 40 + k * 215 | 0; fio(x, `rgb(${v},${v},${v})`, 3.4 - k * 1.2, 20 + rnd() * 34); }, false);
  const pele = pintar(new THREE.MeshStandardMaterial({ vertexColors: true, map: cor, roughness: 0.92, metalness: 0 }), null, 1, 1);
  const pelo = pintar(new THREE.MeshStandardMaterial({ vertexColors: true, map: cor, alphaMap: alt, alphaTest: 0.5, roughness: 1, metalness: 0 }), null, 1, 2);
  return _mat = { pele, pelo };
}

const cache = {};
function couroLobo(neve) {
  if (cache['lobo' + neve]) return cache['lobo' + neve];
  const H = h => new THREE.Color(h), K = neve
    ? { dorso: H(0xb9b7b2), meio: H(0xe4e0d8), baixo: H(0xf7f4ee), testa: H(0xc9c5bd), cara: H(0xf8f5ef), pata: H(0xefeadf), sela: H(0x9c9a97), ponta: H(0xa9a7a3) }
    : { dorso: H(0x45403d), meio: H(0xa28e74), baixo: H(0xe6d9c2), testa: H(0x6b5d50), cara: H(0xf1e7d6), pata: H(0xc9a877), sela: H(0x1f1d1e), ponta: H(0x1f1d1f) };
  const NARIZ = H(0x141316), LABIO = H(0x1d1718), g = new Couro();
  const corpo = (c, v) => {
    const a = v.s + v.m * 0.16;
    c.copy(K.baixo).lerp(K.meio, suave(a, -0.62, -0.12)).lerp(K.dorso, suave(a, 0.1, 0.62)).lerp(K.sela, suave(a, 0.62, 0.98) * 0.75 * (1 - suave(v.z, 0.3, 0.55) * 0.5));
    c.lerp(K.baixo, suave(-v.z, 0.40, 0.62) * (1 - suave(a, -0.5, 0.35)) * 0.9);                       // peito e garganta claros
    if (v.z < -0.66) {                                                                               // máscara do rosto
      const f = suave(-v.z, 0.66, 0.76), b = suave(-v.z, 0.855, 0.92), cc = new THREE.Color();
      cc.copy(K.cara).lerp(K.testa, suave(v.s + v.m * 0.08, 0.3 + b * 0.25, 0.72 + b * 0.12)); if (b > 0) cc.lerp(LABIO, b * suave(-v.s, 0.55, 0.8) * 0.9); c.lerp(cc, f);
      c.lerp(NARIZ, suave(-v.z, 1.018, 1.034) * suave(v.s, -0.5, 0.1));
    }
    c.multiplyScalar(1 + v.m * 0.07);
  };
  // tronco, pescoço e cabeça numa pele só, da garupa ao focinho
  g.tubo([[0.765, 0.548, 0.01, 0.01, 0.01, 0, 0.02], [0.76, 0.525, 0.075, 0.066, 0.085, 0, 0.026], [0.757, 0.44, 0.112, 0.098, 0.13, 0, 0.026], [0.752, 0.32, 0.12, 0.104, 0.135, 0.1, 0.026], [0.757, 0.18, 0.112, 0.092, 0.138, 0.6, 0.026],
    [0.758, 0.04, 0.124, 0.092, 0.185, 1, 0.028], [0.752, -0.12, 0.137, 0.102, 0.24, 1.6, 0.03], [0.752, -0.27, 0.142, 0.122, 0.272, 2, 0.038], [0.768, -0.39, 0.136, 0.122, 0.25, 2.1, 0.052], [0.815, -0.485, 0.128, 0.118, 0.2, 2.6, 0.06],
    [0.87, -0.565, 0.119, 0.11, 0.162, 3, 0.022], [0.925, -0.64, 0.114, 0.097, 0.132, 3.4, 0.066], [0.965, -0.712, 0.112, 0.088, 0.112, 4, 0.05], [0.974, -0.775, 0.104, 0.086, 0.098, 4, 0.032], [0.969, -0.828, 0.087, 0.08, 0.082, 4, 0.014],
    [0.953, -0.872, 0.062, 0.062, 0.058, 4, 0.006], [0.938, -0.912, 0.0475, 0.0475, 0.042, 4, 0.004], [0.932, -0.965, 0.0425, 0.041, 0.035, 4, 0.003], [0.929, -1.012, 0.0385, 0.037, 0.03, 4, 0], [0.929, -1.038, 0.028, 0.028, 0.021, 4, 0], [0.94, -1.034, 0.003, 0.003, 0.003, 4, 0]],
  { seg: 24, passos: 3, ossos: [0, 1, 2, 3, 4], cor: corpo, voltas: 7, dens: 8, pente: -1, sulco: 0.02 });
  // cauda peluda, com a ponta escura
  g.tubo([[0.81, 0.49, 0.012, 0.012, 0.012, 0, 0.02], [0.8, 0.53, 0.03, 0.03, 0.03, 0, 0.03], [0.768, 0.595, 0.034, 0.034, 0.034, 0.3, 0.045], [0.705, 0.66, 0.038, 0.038, 0.038, 1, 0.055], [0.61, 0.715, 0.04, 0.04, 0.04, 1.4, 0.06], [0.5, 0.752, 0.038, 0.038, 0.038, 2, 0.058], [0.4, 0.772, 0.028, 0.028, 0.028, 2, 0.046], [0.335, 0.778, 0.004, 0.004, 0.004, 2, 0.02]],
    { seg: 14, passos: 3, ossos: [6, 7, 8], voltas: 4, dens: 8, sulco: 0.05, cor: (c, v) => { c.copy(K.meio).lerp(K.baixo, suave(v.s, 0.0, 0.8) * 0.7).lerp(K.dorso, suave(-v.s, 0.2, 0.8)).lerp(K.ponta, suave(v.k, 0.7, 0.92)); } });
  // pernas inteiras, do ombro ou da coxa até a pata
  for (const P of LOBO.pernas) {
    const o = [0, 1, 2, 3].map(k => P.osso + k), f = P.frente;
    const linhas = f ? [[0.75, -0.285, 0.02, 0.03, 0.03, 0, 0.02], [0.69, -0.298, 0.05, 0.085, 0.08, 0, 0.026], [0.585, -0.275, 0.052, 0.07, 0.075, 0, 0.02], [0.49, -0.243, 0.04, 0.045, 0.057, 0.45, 0.013], [0.425, -0.242, 0.032, 0.035, 0.041, 0.95, 0.016], [0.32, -0.256, 0.025, 0.027, 0.03, 1, 0.01], [0.215, -0.27, 0.0245, 0.028, 0.026, 1.5, 0.007], [0.14, -0.278, 0.021, 0.022, 0.022, 2, 0.007], [0.08, -0.285, 0.0245, 0.027, 0.024, 2.5, 0.007], [0.045, -0.298, 0.033, 0.046, 0.034, 3, 0.006], [0.018, -0.303, 0.036, 0.05, 0.036, 3, 0.004], [0.004, -0.303, 0.03, 0.042, 0.03, 3, 0], [0.002, -0.303, 0.003, 0.003, 0.003, 3, 0]]
      : [[0.8, 0.36, 0.02, 0.04, 0.03, 0, 0.02], [0.735, 0.36, 0.052, 0.108, 0.1, 0, 0.026], [0.63, 0.33, 0.06, 0.1, 0.108, 0, 0.028], [0.535, 0.288, 0.05, 0.07, 0.088, 0.1, 0.026], [0.462, 0.278, 0.039, 0.044, 0.062, 0.55, 0.014], [0.385, 0.334, 0.031, 0.034, 0.045, 1, 0.014], [0.305, 0.405, 0.0245, 0.026, 0.03, 1.05, 0.009], [0.24, 0.458, 0.0235, 0.024, 0.029, 1.55, 0.007], [0.15, 0.446, 0.0205, 0.021, 0.021, 2, 0.007], [0.08, 0.431, 0.0235, 0.026, 0.023, 2.5, 0.007], [0.045, 0.417, 0.031, 0.045, 0.032, 3, 0.006], [0.018, 0.412, 0.034, 0.049, 0.034, 3, 0.004], [0.004, 0.412, 0.028, 0.041, 0.028, 3, 0], [0.002, 0.412, 0.003, 0.003, 0.003, 3, 0]];
    g.tubo(linhas, { x: P.x * P.lado, seg: 12, passos: 2, ossos: o, voltas: 4, dens: 9, cor: (c, v) => {
      c.copy(K.meio).lerp(K.dorso, suave(v.y, 0.62, 0.74) * 0.55).lerp(K.pata, 1 - suave(v.y, 0.34, 0.54)).lerp(K.baixo, (1 - suave(v.c * P.lado, -0.7, 0.1)) * 0.3).lerp(K.baixo, (1 - suave(v.y, 0.03, 0.2)) * 0.55); c.multiplyScalar(1 + v.m * 0.05); } });
    const zp = f ? -0.345 : 0.371, ox = P.x * P.lado;                                               // dedos e unhas
    for (const [dx, dz] of [[-0.024, 0.012], [-0.009, 0], [0.009, 0], [0.024, 0.012]]) {
      g.peca(new THREE.SphereGeometry(0.0125, 8, 6), o[3], neve ? 0xf1ede4 : 0xd3c3a5, [ox + dx, 0.016, zp + dz], [0, 0, 0], [0.9, 1.05, 1.5]);
      g.peca(new THREE.ConeGeometry(0.0042, 0.02, 5), o[3], 0x1a1819, [ox + dx, 0.011, zp + dz - 0.022], [-1.9, 0, 0]);
    }
  }
  // mandíbula, língua e dentes
  const verm = H(0x5a1c1c);
  g.tubo([[0.908, -0.82, 0.014, 0.004, 0.014, 0, 0], [0.904, -0.85, 0.046, 0.008, 0.032, 0, 0.005], [0.9, -0.905, 0.038, 0.007, 0.026, 0, 0.004], [0.897, -0.96, 0.0315, 0.006, 0.021, 0, 0.003], [0.896, -1.0, 0.024, 0.006, 0.016, 0, 0], [0.896, -1.016, 0.003, 0.003, 0.003, 0, 0]],
    { seg: 12, passos: 3, ossos: [5], voltas: 2, dens: 9, cor: (c, v) => { c.copy(K.cara).lerp(LABIO, suave(v.s, -0.15, 0.15)).lerp(verm, suave(v.s, 0.35, 0.7)); } });
  g.peca(new THREE.SphereGeometry(0.02, 10, 6), 5, 0xb8545a, [0, 0.909, -0.935], [0.05, 0, 0], [0.95, 0.24, 3.4]);
  for (const l of [-1, 1]) {
    g.peca(new THREE.ConeGeometry(0.0052, 0.03, 6), 4, 0xf3eee0, [0.026 * l, 0.892, -0.99], [Math.PI, 0, 0]).peca(new THREE.ConeGeometry(0.0046, 0.024, 6), 5, 0xf3eee0, [0.021 * l, 0.909, -0.984]);
    for (let i = 0; i < 4; i++) g.peca(new THREE.ConeGeometry(0.0042, 0.012, 5), 4, 0xeee8d8, [(0.03 + i * 0.0025) * l, 0.896, -0.955 + i * 0.022], [Math.PI, 0, 0]);
    orelha(g, l, LOBO, { r: 0.05, alt: 0.112, ponta: 0.62, lug: [0.06 * l, 1.034, -0.755], gira: [-0.08, -0.42 * l, -0.2 * l], fora: neve ? 0xbab6ae : 0x5e5144, cima: K.ponta, dentro: neve ? 0xe6ded2 : 0xd2bfa4 });
    olho(g, l, LOBO, 0x121012);
  }
  g.peca(new THREE.SphereGeometry(0.0185, 12, 9), 4, 0x121114, [0, 0.946, -1.036], [0.25, 0, 0], [1.12, 0.8, 0.72]);
  for (const l of [-1, 1]) g.peca(new THREE.SphereGeometry(0.0052, 6, 5), 4, 0x000000, [0.009 * l, 0.944, -1.0485]);
  // coleira de aço (é o que ele tem de máquina), por cima do pelo
  coleira(g, 3, [0, 0.848, -0.553], 0.72, 0.136, 1.14, 0.011);
  return cache['lobo' + neve] = { pele: g.geo(), pelo: g.pelagem(5), longe: g.pelagem(2), olhos: luzes(LOBO, [0, 0.848, -0.553], 0.72, 0.136, 1.14, 0.011) };
}
// ---------------- peças da cabeça e coleira
function orelha(g, l, S, o) {                                                                      // concha: escura por fora, clara por dentro
  const conc = dentro => { const q = new THREE.PlaneGeometry(1, 1, 8, 7), p = q.attributes.position, cs = new Float32Array(p.count * 3), a = new THREE.Color(dentro ? o.dentro : o.fora), b = dentro ? new THREE.Color(0x6d5550) : o.cima;
    for (let i = 0; i < p.count; i++) { const s = p.getX(i) * 2, h = p.getY(i) + 0.5, w = o.r * Math.pow(1 - h * 0.985, o.ponta) * (1 + 0.25 * Math.sin(h * 3)), an = s * 1.25; p.setXYZ(i, Math.sin(an) * w, h * o.alt * (dentro ? 0.95 : 1), Math.cos(an) * w * 0.55 - (dentro ? 0.004 * S.tam : 0) + h * o.alt * 0.1); const cc = a.clone().lerp(b, dentro ? (1 - Math.abs(s)) * 0.7 : suave(h, 0.45, 1) * 0.7); cc.toArray(cs, i * 3); }
    if (dentro) { const ix = q.index; for (let k = 0; k < ix.count; k += 3) { const y = ix.getX(k); ix.setX(k, ix.getX(k + 1)); ix.setX(k + 1, y); } }
    q.setAttribute('color', new THREE.BufferAttribute(cs, 3)); q.computeVertexNormals(); return q; };
  const osso = l < 0 ? 9 : 10; g.peca(conc(false), osso, 0, o.lug, o.gira).peca(conc(true), osso, 0, o.lug, o.gira);
}
const giroOlho = l => [0.3, -0.75 * l, 0.42 * l];
function olho(g, l, S, cor) { const [x, y, z] = S.olho, k = S.tam === 1 ? 1 : 1.9; g.peca(new THREE.SphereGeometry(0.0175 * k, 12, 8), 4, cor, [x * l * 0.93, y, z + 0.004 * k], giroOlho(l), [1.35, 0.8, 0.6]); }
function coleira(g, osso, c, inc, r, ovo, esp) {
  g.peca(new THREE.TorusGeometry(r, esp, 8, 30), osso, 0x565c66, c, [inc, 0, 0], [1, ovo, 1.7]);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.31, d = r + esp * 0.9; g.peca(new THREE.SphereGeometry(esp * 0.75, 6, 5), osso, 0xa7adb6, [Math.cos(a) * d, c[1] + Math.sin(a) * d * ovo * Math.cos(inc), c[2] + Math.sin(a) * d * ovo * Math.sin(inc)]); }
  const d = r * ovo + esp * 1.3; g.peca(new THREE.BoxGeometry(esp * 4, esp * 3.6, esp * 2.4), osso, 0x25282e, [0, c[1] - d * Math.cos(inc), c[2] - d * Math.sin(inc)], [inc, 0, 0]);
}
function luzes(S, c, inc, r, ovo, esp) {
  const o = new Couro(), [x, y, z] = S.olho, k = S.tam === 1 ? 1 : 1.9; for (const l of [-1, 1]) o.peca(new THREE.SphereGeometry((k > 1 ? 0.0118 : 0.0098) * k, 10, 8), 4, 0xffffff, [x * l, y, z - 0.003 * k], giroOlho(l), [1.3, 0.7, 0.75]);
  const d = r * ovo + esp * 1.3; o.peca(new THREE.BoxGeometry(esp * 2, esp * 1.4, esp * 0.8), 3, 0xffffff, [0, c[1] - d * Math.cos(inc) - Math.sin(inc) * esp * -0.0, c[2] - d * Math.sin(inc) - esp * 1.2], [inc, 0, 0]);
  return o.geo();
}

function couroUrso(neve) {
  if (cache['urso' + neve]) return cache['urso' + neve];
  const H = h => new THREE.Color(h), K = neve
    ? { dorso: H(0xe6dfcb), meio: H(0xf4efe0), baixo: H(0xdcd3bd), ouro: H(0xfaf6ea), cara: H(0xefe8d6), pata: H(0xe9e1cd), garra: 0x2a2622, dentro: 0xcfc3ae }
    : { dorso: H(0x5a3820), meio: H(0x7c4f2a), baixo: H(0x452b18), ouro: H(0xb58446), cara: H(0xc7a06a), pata: H(0x432a18), garra: 0xd8ccb2, dentro: 0x8a6240 };
  const NARIZ = H(0x141110), LABIO = H(0x1f1614), g = new Couro();
  g.tubo([[1.02, 1.0, 0.02, 0.02, 0.02, 0, 0.03], [1.0, 0.94, 0.2, 0.2, 0.2, 0, 0.06], [1.02, 0.78, 0.33, 0.32, 0.35, 0, 0.07], [1.03, 0.55, 0.365, 0.35, 0.4, 0.1, 0.07], [1.02, 0.25, 0.375, 0.345, 0.42, 0.8, 0.07], [1.02, -0.05, 0.38, 0.36, 0.42, 1.3, 0.07],
    [1.04, -0.35, 0.365, 0.4, 0.41, 1.9, 0.075], [1.07, -0.6, 0.34, neve ? 0.38 : 0.46, 0.41, 2, 0.08], [1.07, -0.83, 0.285, neve ? 0.31 : 0.35, 0.34, 2.6, 0.08], [1.05, -1.0, 0.25, 0.265, 0.27, 3, 0.075], [1.05, -1.14, 0.24, 0.235, 0.235, 3.5, 0.07], [1.06, -1.27, 0.24, 0.222, 0.21, 4, 0.05],
    [1.058, -1.385, 0.22, 0.205, 0.185, 4, 0.03], [1.03, -1.48, 0.165, 0.155, 0.14, 4, 0.014], [0.997, -1.55, 0.132, 0.12, 0.11, 4, 0.008], [0.982, -1.62, 0.12, 0.106, 0.094, 4, 0.006], [0.977, -1.69, 0.106, 0.094, 0.08, 4, 0.003], [0.976, -1.735, 0.075, 0.066, 0.055, 4, 0], [0.99, -1.715, 0.004, 0.004, 0.004, 4, 0]],
  { seg: 24, passos: 3, ossos: [0, 1, 2, 3, 4], voltas: 8, dens: 4, pente: -1, sulco: 0.018, tam: 2.2, cor: (c, v) => {
    const a = v.s + v.m * 0.16; c.copy(K.baixo).lerp(K.meio, suave(a, -0.6, 0.0)).lerp(K.dorso, suave(a, 0.35, 0.9) * 0.8).lerp(K.ouro, suave(a, 0.1, 0.8) * suave(-v.z, 0.15, 0.55) * (1 - suave(-v.z, 1.0, 1.25)) * 0.62);
    if (v.z < -1.4) { const cc = K.cara.clone().lerp(K.dorso, suave(v.s, 0.55, 0.95) * 0.35).lerp(LABIO, suave(-v.s, 0.6, 0.85) * suave(-v.z, 1.5, 1.6) * 0.9); c.lerp(cc, suave(-v.z, 1.44, 1.56)); c.lerp(NARIZ, suave(-v.z, 1.7, 1.73) * suave(v.s, -0.5, 0.1)); }
    c.multiplyScalar(1 + v.m * 0.08); } });
  g.tubo([[1.12, 0.9, 0.03, 0.03, 0.03, 0, 0.04], [1.1, 0.98, 0.05, 0.05, 0.05, 0.5, 0.06], [1.04, 1.04, 0.04, 0.04, 0.04, 1, 0.05], [1.0, 1.06, 0.004, 0.004, 0.004, 2, 0.02]], { seg: 10, passos: 2, ossos: [6, 7, 8], voltas: 3, dens: 4, cor: c => c.copy(K.dorso) });
  for (const P of URSO.pernas) {
    const o = [0, 1, 2, 3].map(k => P.osso + k), f = P.frente;
    const linhas = f ? [[1.14, -0.58, 0.05, 0.07, 0.07, 0, 0.05], [1.02, -0.6, 0.13, 0.19, 0.19, 0, 0.065], [0.82, -0.56, 0.145, 0.17, 0.18, 0, 0.065], [0.64, -0.51, 0.13, 0.135, 0.155, 0.45, 0.055], [0.48, -0.515, 0.115, 0.12, 0.125, 0.95, 0.05], [0.32, -0.54, 0.105, 0.108, 0.108, 1, 0.045], [0.2, -0.56, 0.104, 0.11, 0.1, 1.5, 0.035], [0.13, -0.59, 0.112, 0.13, 0.105, 2.2, 0.025], [0.078, -0.628, 0.124, 0.165, 0.125, 3, 0.012], [0.034, -0.638, 0.128, 0.175, 0.135, 3, 0.004], [0.006, -0.64, 0.11, 0.155, 0.125, 3, 0], [0.003, -0.64, 0.01, 0.01, 0.01, 3, 0]]
      : [[1.16, 0.62, 0.05, 0.08, 0.08, 0, 0.05], [1.02, 0.62, 0.135, 0.24, 0.22, 0, 0.065], [0.8, 0.56, 0.155, 0.22, 0.23, 0, 0.065], [0.6, 0.47, 0.14, 0.15, 0.19, 0.4, 0.06], [0.46, 0.505, 0.12, 0.12, 0.145, 0.95, 0.05], [0.32, 0.605, 0.106, 0.108, 0.11, 1.05, 0.045], [0.2, 0.69, 0.103, 0.115, 0.095, 1.6, 0.03], [0.13, 0.635, 0.112, 0.18, 0.12, 2.3, 0.022], [0.078, 0.6, 0.12, 0.205, 0.165, 3, 0.012], [0.034, 0.594, 0.124, 0.215, 0.19, 3, 0.004], [0.006, 0.592, 0.106, 0.19, 0.18, 3, 0], [0.003, 0.592, 0.01, 0.01, 0.01, 3, 0]];
    g.tubo(linhas, { x: P.x * P.lado, seg: 14, passos: 2, ossos: o, voltas: 5, dens: 4, tam: 2.2, cor: (c, v) => { c.copy(K.meio).lerp(K.pata, 1 - suave(v.y, 0.42, 0.9)); c.multiplyScalar(1 + v.m * 0.07); } });
    for (let i = 0; i < 5; i++) { const dx = (i - 2) * 0.047, zp = (f ? -0.79 : 0.4) + Math.abs(i - 2) * 0.016; g.peca(new THREE.SphereGeometry(0.031, 8, 6), o[3], '#' + K.pata.getHexString(), [P.x * P.lado + dx, 0.04, zp], [0, 0, 0], [0.9, 1.05, 1.4]).peca(new THREE.ConeGeometry(0.0115, f ? 0.085 : 0.06, 6), o[3], K.garra, [P.x * P.lado + dx, 0.044, zp - (f ? 0.072 : 0.058)], [-1.78, 0, 0]); }
  }
  const verm = H(0x5a1c1c);
  g.tubo([[0.905, -1.42, 0.03, 0.01, 0.03, 0, 0.01], [0.9, -1.49, 0.112, 0.016, 0.075, 0, 0.012], [0.888, -1.565, 0.1, 0.014, 0.062, 0, 0.007], [0.882, -1.63, 0.085, 0.012, 0.05, 0, 0.004], [0.88, -1.685, 0.064, 0.01, 0.038, 0, 0], [0.881, -1.71, 0.005, 0.005, 0.005, 0, 0]],
    { seg: 14, passos: 3, ossos: [5], voltas: 3, dens: 4, cor: (c, v) => { c.copy(K.cara).lerp(LABIO, suave(v.s, -0.15, 0.15)).lerp(verm, suave(v.s, 0.35, 0.7)); } });
  g.peca(new THREE.SphereGeometry(0.05, 12, 7), 5, 0xb8545a, [0, 0.904, -1.585], [0.05, 0, 0], [1.05, 0.22, 2.3]);
  for (const l of [-1, 1]) {
    g.peca(new THREE.ConeGeometry(0.0135, 0.075, 6), 4, 0xf3eee0, [0.07 * l, 0.866, -1.652], [Math.PI, 0, 0]).peca(new THREE.ConeGeometry(0.0125, 0.062, 6), 5, 0xf3eee0, [0.056 * l, 0.915, -1.64]);
    for (let i = 0; i < 4; i++) g.peca(new THREE.ConeGeometry(0.0095, 0.024, 5), 4, 0xeee8d8, [(0.08 + i * 0.006) * l, 0.882, -1.59 + i * 0.04], [Math.PI, 0, 0]);
    orelha(g, l, URSO, { r: 0.1, alt: 0.135, ponta: 0.34, lug: [0.158 * l, 1.225, -1.27], gira: [-0.12, -0.35 * l, -0.42 * l], fora: '#' + K.dorso.getHexString(), cima: K.meio, dentro: K.dentro });
    olho(g, l, URSO, 0x17110f); g.peca(new THREE.SphereGeometry(0.005 * 2, 6, 5), 4, 0x000000, [0.025 * l, 1.002, -1.762]);
  }
  g.peca(new THREE.SphereGeometry(0.056, 14, 10), 4, 0x161213, [0, 1.004, -1.715], [0.25, 0, 0], [1.15, 0.8, 0.78]);
  coleira(g, 3, [0, 1.05, -1.0], 0.12, 0.288, 1.05, 0.022);
  return cache['urso' + neve] = { pele: g.geo(), pelo: g.pelagem(5), longe: g.pelagem(2), olhos: luzes(URSO, [0, 1.05, -1.0], 0.12, 0.288, 1.05, 0.022) };
}

let _halo = null;
function texHalo() { if (_halo) return _halo; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.25, '#8a8a8a'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return _halo = new THREE.CanvasTexture(c); }
export const criarLoboRobo = neve => montar(LOBO, couroLobo(!!neve), 0xff2414), criarUrsoRobo = neve => montar(URSO, couroUrso(!!neve), 0xff2a10);
function montar(S, G, corLuz) {
  const m = materiais(), g = new THREE.Group(), fig = new THREE.Group(); fig.scale.setScalar(S.esc); g.add(fig);
  const ossos = S.ossos.map(o => { const b = new THREE.Bone(); b.name = o[0]; return b; });
  S.ossos.forEach(([, pai, y, z, x = 0], i) => { const p = pai < 0 ? null : S.ossos[pai]; ossos[i].position.set(x - (p ? p[4] || 0 : 0), y - (p ? p[2] : 0), z - (p ? p[3] : 0)); if (p) ossos[pai].add(ossos[i]); });
  fig.add(ossos[0]); g.updateMatrixWorld(true);
  const esq = new THREE.Skeleton(ossos), luzMat = new THREE.MeshBasicMaterial({ color: corLuz, fog: false });
  const partes = [];                                       // de perto a pelagem tem 5 camadas; de longe, 2 (o celular agradece)
  for (const [geo, mat, semSombra] of [[G.pele, m.pele], [G.pelo, m.pelo, true], [G.longe, m.pelo, true], [G.olhos, luzMat, true]]) {
    const s = new THREE.SkinnedMesh(geo, mat); s.boundingSphere = geo.boundingSphere.clone(); if (semSombra) s.userData.semSombra = true; fig.add(s); s.updateMatrixWorld(true); s.bind(esq, s.matrixWorld); partes.push(s);
  }
  const halo = new THREE.SpriteMaterial({ map: texHalo(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.42, fog: false }); halo.color = luzMat.color;
  for (const l of [-1, 1]) { const s = new THREE.Sprite(halo), [x, y, z, t] = S.olho; s.position.set(x * 1.12 * l, y - S.ossos[4][2], z - 0.014 * S.tam - S.ossos[4][3]); s.scale.setScalar(t * 0.8); s.userData.semSombra = true; ossos[4].add(s); }
  partes[2].visible = false;
  g.userData = { S, partes, fig, ossos, luzMat, corLuz, an: { ph: Math.random(), v: 0, yaw: null, giro: 0, ar: 0, ag: 0, pe: 0, boca: 0, orelha: 0, t: Math.random() * 9, off: [0, 0.5, 0.5, 0] } };
  animarBicho(g, 0.016, {});
  return g;
}

// ---------------- andar, trote e galope. e: { v (m/s), agachar, bote (0 a 1, ou null), erguer (urso em pé, 0 a 1), yaw, dano }
const giraYZ = (y, z, a) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
export function animarBicho(g, dt, e) {
  const u = g.userData, S = u.S, OSSOS = S.ossos, A = u.an, B = u.ossos, T = S.tam, k = (r) => Math.min(1, dt * r), v = e.v || 0;
  if (e.dist != null) { const perto = e.dist < (u.partes[1].visible ? 9 : 8) * T ** 0.4; u.partes[1].visible = perto; u.partes[2].visible = !perto; }
  A.t += dt; A.v += (v - A.v) * k(8); const V = A.v;
  const galope = suave(V, ...S.galope), andando = suave(V, 0.15, 0.9), passo = lerp(lerp(S.passo[0], S.passo[1], suave(V, 0.8, S.passo[2])), S.passoG + Math.max(0, V - 5) * 0.14, galope);
  A.ph = (A.ph + V / passo * dt) % 1;
  const alvo = galope > 0.5 ? [0, 0.13, 0.52, 0.64] : V > S.trote ? [0, 0.5, 0.5, 0] : [0.25, 0.75, 0, 0.5];
  for (let i = 0; i < 4; i++) { let d = alvo[i] - A.off[i]; d -= Math.round(d); A.off[i] += d * k(7); }
  A.ag += ((e.agachar ? 1 : 0) - A.ag) * k(11); A.ar += ((e.bote != null ? 1 : 0) - A.ar) * k(16); A.pe += ((e.erguer || 0) - A.pe) * k(9);
  if (e.yaw != null) { if (A.yaw == null) A.yaw = e.yaw; let d = e.yaw - A.yaw; d -= TAU * Math.round(d / TAU); A.yaw = e.yaw; A.giro += (clamp(d / Math.max(dt, 1e-3) * 0.11, -0.4, 0.4) - A.giro) * k(6); }
  const W = A.ph * TAU, chao = 1 - A.ar, resp = Math.sin(A.t * (2.2 + V * 0.5)) * 0.008, gl = galope * chao, b = e.bote ?? 0.5;
  // corpo: sobe e desce, balança e a coluna dobra e estica no galope
  const flex = gl * 0.2 * Math.sin(W - 1.2) - A.ar * lerp(-0.12, 0.2, b), sobe = gl * (0.035 * Math.sin(W * 2 + 0.6) + 0.01) + (1 - galope) * andando * 0.012 * Math.sin(W * 2) - A.ag * (T > 1 ? 0.13 : 0.2) + resp * 0.4 - galope * 0.035 - A.pe * 0.05;
  const aQ = gl * 0.09 * Math.sin(W + 2.3) - flex * 0.8 + A.ar * lerp(0.5, -0.38, b) + A.ag * (T > 1 ? -0.12 : -0.1) + A.pe * 1.0, aC = aQ + flex, aP = aC + flex * 0.8;
  B[0].position.y = OSSOS[0][2] + sobe * T; B[0].rotation.set(aQ, -A.giro * 0.25, 0); B[1].rotation.set(flex, A.giro * 0.4, 0); B[2].rotation.set(flex * 0.8, A.giro * 0.45, 0);
  // pescoço estica para a frente na corrida e a cabeça fica firme no alvo
  const pesc = -0.16 * galope - 0.42 * A.ag - 0.12 * A.ar + 0.05 * andando * Math.sin(W * 2 + 1) * (1 - A.ag), aN = pesc - (aP - 0) * 0.55, mira = -0.05 - 0.04 * galope + A.pe * 0.12 + (e.dano || 0) * 0.35 + 0.03 * Math.sin(A.t * 1.3) * (1 - andando);
  B[3].rotation.set(aN, A.giro * 0.5, 0); B[4].rotation.set(mira - (aP + aN), A.giro * 0.35, A.giro * -0.15 + 0.03 * Math.sin(A.t * 0.9));
  const boca = A.pe > 0.3 ? 0.5 * A.pe + 0.05 * Math.sin(A.t * 23) : e.bote != null ? 0.62 * suave(b, 0.0, 0.25) * (1 - suave(b, 0.8, 1)) + 0.12 : e.agachar ? (T > 1 ? 0.24 + 0.08 * Math.sin(A.t * 7) : 0.2 + 0.05 * Math.sin(A.t * 31)) : galope * (0.13 + 0.04 * Math.sin(W * 2)) + 0.015; A.boca += (boca - A.boca) * k(16); B[5].rotation.x = -A.boca;
  const bravo = Math.max(A.ag, A.ar, galope * 0.55); A.orelha += (bravo - A.orelha) * k(9);
  for (const [i, l] of [[9, -1], [10, 1]]) B[i].rotation.set(A.orelha * 0.75, 0, -l * A.orelha * 0.35 + (1 - bravo) * 0.06 * Math.max(0, Math.sin(A.t * 1.7 + l * 2) - 0.8) * 5);
  // cauda: solta parado, esticada para trás na corrida, reta no bote
  const ergue = -(0.62 * galope + 0.35 * andando * (1 - galope) + 0.5 * A.ar + 0.25 * A.ag), bal = Math.sin(A.t * 1.6) * 0.1 * (1 - galope);
  B[6].rotation.set((ergue * 0.95) - aQ * 0.5 + gl * 0.12 * Math.sin(W - 0.8), bal - A.giro * 0.6, 0); B[7].rotation.set((ergue * 0.55) + gl * 0.16 * Math.sin(W - 1.7), bal * 1.4 - A.giro * 0.5, 0); B[8].rotation.set((ergue * 0.3) + gl * 0.2 * Math.sin(W - 2.6), bal * 1.8 - A.giro * 0.4, 0);
  // pernas: cada pata tem o seu lugar no chão; ombro, cotovelo e pulso são calculados até ela
  const qy = B[0].position.y, qz = OSSOS[0][3], pontoPeito = (() => { const c = giraYZ(OSSOS[1][2] - OSSOS[0][2], OSSOS[1][3] - OSSOS[0][3], aQ), d = giraYZ(OSSOS[2][2] - OSSOS[1][2], OSSOS[2][3] - OSSOS[1][3], aC); return [qy + c[0] + d[0], qz + c[1] + d[1]]; })();
  const apoio = lerp(lerp(0.64, 0.5, suave(V, 0.9, 2)), 0.3, galope), amp = Math.min(S.amp, passo / S.esc * apoio * 0.5) * andando, alt = lerp(S.alt[0], S.alt[1], galope) * andando;
  S.pernas.forEach((P, i) => {
    const pai = P.frente ? aP : aQ, base = P.frente ? pontoPeito : [qy, qz], oP = P.frente ? OSSOS[2] : OSSOS[0], h = giraYZ(P.p[0][0] - oP[2], P.p[0][1] - oP[3], pai), hy = base[0] + h[0], hz = base[1] + h[1];
    const ph = ((A.ph + A.off[i]) % 1 + 1) % 1; let fy = 0, fz, dob = 0, pata = 0;
    if (ph < apoio) { const s = ph / apoio; fz = lerp(-amp, amp, s); const sai = suave(s, 0.72, 1) * andando; pata = -0.7 * sai; dob = -0.45 * sai; }
    else { const s = (ph - apoio) / (1 - apoio), q = 0.5 - 0.5 * Math.cos(Math.PI * s); fz = lerp(amp, -amp, q); const m = Math.sin(Math.PI * Math.min(1, s * 1.05)); fy = Math.max(0, m) * alt; dob = (P.frente ? -1.15 : -0.75) * Math.max(0, m) * andando - 0.45 * (1 - suave(s, 0, 0.3)) * andando; pata = -0.9 * Math.sin(Math.PI * Math.pow(s, 0.7)) * andando - 0.3 * (1 - suave(s, 0, 0.3)) * andando; }
    if (T > 1) pata *= 0.62;
    fy += S.dedo * Math.sin(-Math.min(0, pata));                                              // a ponta dos dedos levanta junto: a unha não entra na terra
    let py = P.p[3][0] + fy, pz = P.p[3][1] + fz + ((P.frente ? -0.1 : 0.03) * A.ag - (P.frente ? 0.03 : 0.02) * galope) * T;
    if (A.ar > 0.001) {                                                                     // no ar: estica as da frente e empurra com as de trás; no fim recolhe para pousar
      const l = P.lado * 0.03, y2 = P.frente ? lerp(0.5, 0.2, suave(b, 0.35, 1)) + l : lerp(0.08, 0.3, suave(b, 0.1, 0.55)), z2 = P.frente ? lerp(-0.62, -0.66, b) - l : lerp(0.86, 0.36, suave(b, 0.35, 1)) + l;
      py = lerp(py, y2 + (hy - P.p[0][0]) * 0.8, A.ar); pz = lerp(pz, z2, A.ar); dob = lerp(dob, P.frente ? lerp(-0.7, 0.3, b) : lerp(-0.75, 0.1, b), A.ar); pata = lerp(pata, P.frente ? -0.5 : -1.1 + b, A.ar);
    }
    if (A.pe > 0.001 && P.frente) {                                                          // em pé: as patas da frente ficam no ar, batendo
      const bate = Math.sin(A.t * 8 + P.lado * 1.3) * 0.14; py = lerp(py, hy - 0.42 + bate, A.pe); pz = lerp(pz, hz - 0.62 - bate * 0.5, A.pe); dob = lerp(dob, 0.5, A.pe); pata = lerp(pata, 0.35 + bate, A.pe);
    }
    const a3 = P.a[2] + dob, ky = py + P.L[2] * Math.cos(a3), kz = pz + P.L[2] * Math.sin(a3);
    let dy = ky - hy, dz = kz - hz, D = Math.hypot(dy, dz); const mx = (P.L[0] + P.L[1]) * 0.995, mn = Math.abs(P.L[0] - P.L[1]) * 1.15 + 0.03; const Dc = clamp(D, mn, mx);
    const a0 = Math.atan2(-dz, -dy), be = Math.acos(clamp((P.L[0] ** 2 + Dc * Dc - P.L[1] ** 2) / (2 * P.L[0] * Dc), -1, 1)), a1 = a0 + (P.frente ? -be : be);
    const jy = hy - Math.cos(a1) * P.L[0], jz = hz - Math.sin(a1) * P.L[0], ey = hy + dy / D * Dc, ez = hz + dz / D * Dc, a2 = Math.atan2(-(ez - jz), -(ey - jy)), o = P.osso;
    B[o].rotation.x = a1 - P.a[0] - pai; B[o + 1].rotation.x = (a2 - P.a[1]) - (a1 - P.a[0]); B[o + 2].rotation.x = dob - (a2 - P.a[1]); B[o + 3].rotation.x = pata - dob;
    B[o].rotation.z = P.lado * 0.05 * galope;
  });
}
