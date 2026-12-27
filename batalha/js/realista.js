// Tanque e AK-47 com silhueta e materiais mais próximos dos de verdade (modelos próprios, nada baixado).
import * as THREE from 'three';
import { pintar } from './pintura.js';
import { caixaRedonda, texturaClarao } from './modelos.js';
import { tex } from './texturas.js';

const malha = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); return o; };
const cil = (r1, r2, h, s = 16) => new THREE.CylinderGeometry(r1, r2, h, s);
const girar = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
// cilindro deitado ao longo do eixo z (cano, tubo)
const tubo = (r1, r2, comp, m, x, y, z, s = 14) => { const o = malha(cil(r1, r2, comp, s), m, x, y, z); o.rotation.x = Math.PI / 2; return o; };
// cilindro deitado ao longo do eixo x (eixo de roda, pino)
const pino = (r, comp, m, x, y, z, s = 12) => { const o = malha(cil(r, r, comp, s), m, x, y, z); o.rotation.z = Math.PI / 2; return o; };

// Peça recortada de perfil (vista de lado: z para a frente negativa, y para cima) e com espessura em x.
function perfil(pontos, espessura, bisel = 0) {
  const s = new THREE.Shape();
  pontos.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: espessura - bisel * 2, bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 2, curveSegments: 4 });
  g.rotateY(-Math.PI / 2);                   // perfil vai para o plano z-y; a espessura fica em x
  g.translate(espessura / 2 - bisel, 0, 0);
  return g;
}

const cache = new Map();
function material(nome, fn) { if (!cache.has(nome)) cache.set(nome, fn()); return cache.get(nome); }
const mAco = (cor = 0x24272c, rug = 0.34) => material('aco' + cor + rug, () => new THREE.MeshStandardMaterial({ color: cor, map: tex.riscos(), metalness: 0.9, roughness: rug }));
const mMadeira = () => material('madeira', () => new THREE.MeshStandardMaterial({ color: 0x9a6238, map: tex.madeira(), metalness: 0, roughness: 0.4 }));
const mBaquelite = () => material('baquelite', () => new THREE.MeshStandardMaterial({ color: 0x5a2a16, map: tex.riscos(), metalness: 0.1, roughness: 0.36 }));
const mBorracha = () => material('borracha', () => new THREE.MeshStandardMaterial({ color: 0x131414, metalness: 0.1, roughness: 0.9 }));
function texCamo() { const t = tex.camuflagem(); t.repeat.set(0.3, 0.3); return t; }
const mCamo = () => material('camo', () => new THREE.MeshStandardMaterial({ map: texCamo(), metalness: 0.3, roughness: 0.72 }));
// mesma pintura, mas a cor de cada ponto escurece ou empoeira a chapa (parte de baixo suja de terra)
const mCamoSujo = () => material('camoSujo', () => new THREE.MeshStandardMaterial({ map: texCamo(), metalness: 0.2, roughness: 0.85, vertexColors: true }));
// pinta poeira de terra nos pontos baixos de uma geometria (altura em metros, já no lugar final)
function empoeirar(geo, yBase, yTopo) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.clamp((p.getY(i) + yBase - 0.45) / (yTopo - 0.45), 0, 1), s = k * k * (3 - 2 * k);
    c[i * 3] = 1.25 + (1 - 1.25) * s; c[i * 3 + 1] = 1.02 + (1 - 1.02) * s; c[i * 3 + 2] = 0.72 + (1 - 0.72) * s;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}
// letreiro pintado na torre (número do carro e estrela), em cima de fundo transparente
function texLetreiro() {
  return material('letreiro', () => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
    x.fillStyle = 'rgba(232,230,220,0.9)'; x.font = '900 74px "Arial Black", Arial, sans-serif'; x.textBaseline = 'middle'; x.fillText('07', 118, 50);
    x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 15 : 38; x.lineTo(58 + Math.cos(a) * r, 48 + Math.sin(a) * r); } x.closePath(); x.fill();
    for (let i = 0; i < 260; i++) x.clearRect(Math.random() * 256, Math.random() * 96, 1 + Math.random() * 3, 1 + Math.random() * 2);   // tinta gasta
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  });
}

// ---------------------------------------------------------------- AK-47
// Frente = -z. Medidas em metros; a origem fica no meio da caixa da culatra.
export function criarAK() {
  const g = new THREE.Group();
  // aço fosfatado (cinza-escuro fosco, com o brilho só nas quinas gastas) e madeira envernizada
  const aco = material('akAco', () => pintar(new THREE.MeshStandardMaterial({ color: 0x4a4e55, map: tex.riscos(), metalness: 0.45, roughness: 0.5 }), 'liso', 0.22, 0.8));
  const acoClaro = material('akAcoClaro', () => new THREE.MeshStandardMaterial({ color: 0x7d848e, map: tex.riscos(), metalness: 0.7, roughness: 0.36 }));
  const mad = mMadeira(), baq = mBaquelite(), preto = mBorracha();
  // caixa da culatra (com rebites) e tampa abaulada com nervuras
  g.add(malha(perfil([[-0.135, -0.036], [0.15, -0.036], [0.15, 0.018], [0.135, 0.03], [-0.135, 0.03]], 0.034, 0.003), aco));
  const tampa = tubo(0.019, 0.019, 0.245, aco, 0, 0.03, 0.012, 14); tampa.scale.y = 0.72; g.add(tampa);
  for (let i = 0; i < 5; i++) g.add(malha(new THREE.BoxGeometry(0.036, 0.004, 0.006), acoClaro, 0, 0.0445, -0.07 + i * 0.045));
  const gRebite = new THREE.SphereGeometry(0.0028, 6, 5);
  for (const lado of [-1, 1]) for (const [z, y] of [[-0.115, -0.02], [-0.115, 0.012], [-0.06, -0.026], [0.035, -0.026], [0.12, -0.02], [0.12, 0.008], [-0.01, 0.012]]) g.add(malha(gRebite, acoClaro, 0.0172 * lado, y, z));
  g.add(malha(new THREE.BoxGeometry(0.036, 0.012, 0.05), aco, 0, -0.03, -0.07));              // encaixe do carregador
  // alça de mira, bloco do cano e tubo de gás
  g.add(malha(new THREE.BoxGeometry(0.03, 0.022, 0.06), aco, 0, 0.038, -0.165));
  g.add(malha(new THREE.BoxGeometry(0.012, 0.01, 0.07), aco, 0, 0.056, -0.165));
  g.add(malha(new THREE.BoxGeometry(0.014, 0.014, 0.006), aco, 0, 0.064, -0.135));
  g.add(tubo(0.0115, 0.0115, 0.2, aco, 0, 0.046, -0.29));
  g.add(malha(new THREE.BoxGeometry(0.026, 0.05, 0.03), aco, 0, 0.03, -0.39));               // bloco de gás
  g.add(malha(new THREE.TorusGeometry(0.008, 0.002, 5, 10), acoClaro, -0.016, 0.01, -0.39)); // passador da bandoleira
  // cano, vareta, massa de mira e boca cortada em ângulo
  g.add(tubo(0.0088, 0.0088, 0.5, aco, 0, 0.012, -0.385));
  g.add(tubo(0.0035, 0.0035, 0.36, acoClaro, 0, -0.006, -0.47, 6));
  g.add(malha(new THREE.BoxGeometry(0.012, 0.05, 0.02), aco, 0, 0.038, -0.585));
  for (const lado of [-1, 1]) g.add(malha(new THREE.BoxGeometry(0.003, 0.03, 0.022), aco, 0.011 * lado, 0.068, -0.585));
  g.add(malha(new THREE.BoxGeometry(0.003, 0.022, 0.003), acoClaro, 0, 0.068, -0.585));
  g.add(tubo(0.0125, 0.0125, 0.04, aco, 0, 0.012, -0.652, 12));
  g.add(girar(malha(cil(0.0125, 0.0125, 0.012, 12), aco, 0, 0.016, -0.676), Math.PI / 2 - 0.5));
  g.add(tubo(0.0058, 0.0058, 0.002, preto, 0, 0.012, -0.6725, 10));                           // furo do cano
  // guarda-mão de madeira (embaixo, com os rasgos de ventilação, e em cima do tubo de gás)
  g.add(malha(perfil([[-0.345, -0.03], [-0.145, -0.037], [-0.145, 0.018], [-0.345, 0.018]], 0.046, 0.007), mad));
  for (const lado of [-1, 1]) for (const z of [-0.2, -0.29]) g.add(malha(new THREE.BoxGeometry(0.003, 0.009, 0.05), preto, 0.0232 * lado, 0.006, z));
  const guardaCima = tubo(0.02, 0.02, 0.15, mad, 0, 0.047, -0.26, 12); guardaCima.scale.y = 0.85; g.add(guardaCima);
  for (const z of [-0.185, -0.335]) g.add(malha(new THREE.BoxGeometry(0.05, 0.062, 0.008), aco, 0, 0.006, z));   // braçadeiras
  // carregador curvo com nervuras
  g.add(malha(perfil([[-0.103, -0.034], [-0.12, -0.1], [-0.152, -0.165], [-0.196, -0.218], [-0.13, -0.243], [-0.086, -0.182], [-0.054, -0.106], [-0.036, -0.034]], 0.027, 0.004), baq));
  for (let i = 0; i < 4; i++) g.add(girar(malha(new THREE.BoxGeometry(0.0285, 0.003, 0.06), aco, 0, -0.062 - i * 0.042, -0.08 - i * 0.017 - i * i * 0.006), 0.26 + i * 0.13));
  // guarda-mato, gatilho, empunhadura e coronha
  g.add(girar(malha(new THREE.TorusGeometry(0.024, 0.0032, 6, 14, Math.PI), aco, 0, -0.036, 0.0), 0, Math.PI / 2, Math.PI));
  g.add(girar(malha(new THREE.BoxGeometry(0.006, 0.022, 0.005), aco, 0, -0.048, 0.004), 0.3));
  g.add(malha(perfil([[0.026, -0.034], [0.064, -0.034], [0.097, -0.148], [0.06, -0.156]], 0.03, 0.007), baq));
  g.add(malha(perfil([[0.15, 0.024], [0.15, -0.026], [0.41, -0.092], [0.425, -0.01], [0.39, 0.012]], 0.038, 0.009), mad));
  g.add(girar(malha(new THREE.BoxGeometry(0.04, 0.088, 0.008), aco, 0, -0.05, 0.422), -0.17));
  g.add(malha(new THREE.TorusGeometry(0.009, 0.002, 5, 10), acoClaro, -0.021, -0.02, 0.2));  // passador de trás
  // alavanca de manejo com botão e registro de tiro (lado direito)
  g.add(pino(0.005, 0.03, acoClaro, 0.03, 0.02, -0.03, 8));
  g.add(malha(new THREE.SphereGeometry(0.0075, 8, 6), acoClaro, 0.046, 0.02, -0.03));
  g.add(malha(new THREE.BoxGeometry(0.003, 0.012, 0.11), acoClaro, 0.0185, 0.0, 0.05));
  // clarão do disparo
  const clarao = malha(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshBasicMaterial({ map: texturaClarao(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 0.014, -0.72);
  clarao.visible = false; g.add(clarao);
  g.userData = { clarao };
  return g;
}

// ---------------------------------------------------------------- tanque
// Frente = -z. Casco com frente inclinada, esteiras com rodas, torre com canhão que sobe e desce.
export function criarTanque() {
  const g = new THREE.Group();
  const camo = mCamo(), sujo = mCamoSujo(), aco = mAco(0x2a2d31, 0.5), acoEscuro = mAco(0x17181a, 0.55), borracha = mBorracha(), mad = mMadeira();
  const mVidro = material('vidro', () => new THREE.MeshStandardMaterial({ color: 0x0b1620, metalness: 0.9, roughness: 0.1 }));
  const mFarol = material('farol', () => new THREE.MeshBasicMaterial({ color: 0xfff0b8 }));
  const mTerra = material('terraSeca', () => new THREE.MeshStandardMaterial({ color: 0x6b5a44, roughness: 1, metalness: 0 }));
  // casco (a parte de baixo vai ficando empoeirada)
  const casco = malha(empoeirar(perfil([[-2.32, 0.6], [-2.45, 0.86], [-1.5, 1.3], [1.95, 1.3], [2.3, 1.14], [2.22, 0.52], [-1.95, 0.42]], 1.9, 0.03), 0, 1.15), sujo);
  g.add(casco);
  // paralamas, para-lamas dianteiros curvados para baixo e saias laterais em três chapas
  for (const lado of [-1, 1]) {
    g.add(malha(new THREE.BoxGeometry(0.66, 0.05, 4.5), camo, 1.22 * lado, 1.06, 0.04));
    g.add(girar(malha(new THREE.BoxGeometry(0.66, 0.05, 0.46), camo, 1.22 * lado, 0.97, -2.38), 0.55));
    g.add(girar(malha(new THREE.BoxGeometry(0.66, 0.05, 0.36), camo, 1.22 * lado, 1.0, 2.4), -0.5));
    for (let i = 0; i < 3; i++) g.add(malha(empoeirar(new THREE.BoxGeometry(0.045, 0.36, 1.16), 0.86, 1.2), sujo, 1.565 * lado, 0.86, -1.02 + i * 1.19));
    for (let i = 0; i < 4; i++) g.add(malha(new THREE.BoxGeometry(0.05, 0.38, 0.03), aco, 1.57 * lado, 0.86, -1.615 + i * 1.19));
    g.add(malha(new THREE.BoxGeometry(0.03, 0.03, 4.4), aco, 1.545 * lado, 1.085, 0.04));                // friso do paralama
  }
  // esteiras: cinta de aço com sapatas (a textura rola quando o tanque anda), rodas de apoio e roletes de cima
  const cinta = new THREE.Shape();
  { const c = 1.95, r = 0.37; cinta.moveTo(-c, -r); cinta.lineTo(c, -r); cinta.absarc(c, 0, r, -Math.PI / 2, Math.PI / 2, false); cinta.lineTo(-c, r); cinta.absarc(-c, 0, r, Math.PI / 2, Math.PI * 1.5, false); }
  const furo = new THREE.Path();
  { const c = 1.95, r = 0.3; furo.moveTo(-c, -r); furo.lineTo(-c, r); furo.lineTo(c, r); furo.absarc(c, 0, r, Math.PI / 2, -Math.PI / 2, true); furo.lineTo(-c, -r); }
  cinta.holes.push(furo);                    // a esteira é uma cinta oca: dá para ver as rodas por dentro
  const gCinta = new THREE.ExtrudeGeometry(cinta, { depth: 0.52, bevelEnabled: false, curveSegments: 8 });
  gCinta.rotateY(-Math.PI / 2); gCinta.translate(0.26, 0, 0);
  const tEsteira = tex.esteiraH().clone(); tEsteira.needsUpdate = true; tEsteira.repeat.set(1.1, 1.9);
  const mEsteira = new THREE.MeshStandardMaterial({ map: tEsteira, metalness: 0.65, roughness: 0.6 });
  const rodas = [];
  const gPneu = cil(0.29, 0.29, 0.2, 20), gAro = cil(0.21, 0.21, 0.21, 16), gCubo = cil(0.085, 0.1, 0.26, 10), gDente = cil(0.25, 0.25, 0.14, 14), gRolete = cil(0.1, 0.1, 0.2, 12);
  const gPorca = new THREE.SphereGeometry(0.02, 6, 5);
  for (const lado of [-1, 1]) {
    g.add(malha(gCinta, [acoEscuro, mEsteira], 1.24 * lado, 0.4, 0.03));
    g.add(malha(new THREE.BoxGeometry(0.4, 0.5, 3.7), acoEscuro, 1.2 * lado, 0.42, 0.03));               // fundo escuro atrás das rodas
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Group(); r.position.set(1.42 * lado, 0.33, -1.62 + i * 0.66);
      r.add(girar(malha(gPneu, borracha), 0, 0, Math.PI / 2), girar(malha(gAro, camo), 0, 0, Math.PI / 2), girar(malha(gCubo, aco), 0, 0, Math.PI / 2));
      for (let k = 0; k < 6; k++) r.add(malha(gPorca, aco, 0.108 * lado, Math.cos(k * 1.047) * 0.15, Math.sin(k * 1.047) * 0.15));
      g.add(r); rodas.push(r);
    }
    for (const z of [-2.0, 2.02]) {                       // roda motriz (frente) e roda tensora (trás)
      const r = new THREE.Group(); r.position.set(1.42 * lado, 0.5, z);
      r.add(girar(malha(gDente, aco), 0, 0, Math.PI / 2), girar(malha(gCubo, acoEscuro), 0, 0, Math.PI / 2));
      for (let k = 0; k < 10; k++) r.add(girar(malha(new THREE.BoxGeometry(0.12, 0.07, 0.045), aco, 0, Math.cos(k * 0.628) * 0.27, Math.sin(k * 0.628) * 0.27), -k * 0.628));
      g.add(r); rodas.push(r);
    }
    for (const z of [-1.0, 0.05, 1.1]) { const r = new THREE.Group(); r.position.set(1.42 * lado, 0.66, z); r.add(girar(malha(gRolete, aco), 0, 0, Math.PI / 2)); g.add(r); rodas.push(r); }
    // barro seco grudado atrás da esteira
    const barro = malha(new THREE.SphereGeometry(0.2, 7, 5), mTerra, 1.25 * lado, 0.3, 2.34); barro.scale.set(1.2, 0.5, 0.7); g.add(barro);
  }
  // frente: faróis com proteção, ganchos de reboque, elos de esteira de reserva, escotilha do motorista com periscópios
  for (const lado of [-1, 1]) {
    g.add(girar(malha(cil(0.085, 0.085, 0.08, 14), aco, 0.72 * lado, 1.12, -1.78), Math.PI / 2 - 0.42));
    g.add(girar(malha(new THREE.CircleGeometry(0.07, 14), mFarol, 0.72 * lado, 1.14, -1.818), 0.42, Math.PI, 0));
    g.add(girar(malha(new THREE.TorusGeometry(0.1, 0.012, 5, 12, Math.PI), aco, 0.72 * lado, 1.13, -1.82), -0.42, 0, 0));
    g.add(girar(malha(new THREE.TorusGeometry(0.07, 0.018, 6, 10), aco, 0.5 * lado, 0.72, -2.42), 0, Math.PI / 2, 0));
    g.add(girar(malha(new THREE.TorusGeometry(0.07, 0.018, 6, 10), aco, 0.55 * lado, 0.8, 2.3), 0, Math.PI / 2, 0));
  }
  for (let i = 0; i < 5; i++) g.add(girar(malha(new THREE.BoxGeometry(0.2, 0.05, 0.3), mEsteira, -0.42 + i * 0.21, 0.98, -2.02), -0.43));   // elos de reserva
  g.add(girar(malha(cil(0.27, 0.27, 0.04, 16), camo, -0.5, 1.31, -1.0), 0, 0, 0));
  for (const x of [-0.72, -0.5, -0.28]) { g.add(malha(new THREE.BoxGeometry(0.14, 0.07, 0.07), camo, x, 1.35, -1.3)); g.add(malha(new THREE.BoxGeometry(0.11, 0.04, 0.01), mVidro, x, 1.355, -1.337)); }
  // laterais e traseira: caixas de ferramenta, pá e cabo de aço, grade do motor, escapamentos e galões
  for (const lado of [-1, 1]) {
    g.add(malha(caixaRedonda(0.5, 0.2, 0.9, 0.03, 1), camo, 1.2 * lado, 1.2, 1.3));
    g.add(malha(new THREE.BoxGeometry(0.03, 0.05, 0.06), aco, 1.2 * lado + 0.2, 1.2, 0.84));
    g.add(girar(malha(cil(0.07, 0.075, 0.55, 12), acoEscuro, 0.75 * lado, 1.2, 2.3), 0.25));
    g.add(girar(malha(cil(0.052, 0.052, 0.02, 10), material('fuligem', () => new THREE.MeshBasicMaterial({ color: 0x050505 })), 0.75 * lado, 1.47, 2.37), 0.25));
  }
  g.add(tubo(0.018, 0.018, 1.1, mad, -1.2, 1.115, -0.5, 8));                                  // cabo da pá
  g.add(malha(new THREE.BoxGeometry(0.2, 0.012, 0.26), aco, -1.2, 1.1, -1.15));               // pá
  g.add(girar(malha(new THREE.TorusGeometry(0.2, 0.022, 6, 18), aco, 1.2, 1.1, -0.4), Math.PI / 2));   // cabo de aço enrolado
  g.add(girar(malha(new THREE.TorusGeometry(0.15, 0.022, 6, 16), aco, 1.2, 1.12, -0.4), Math.PI / 2));
  const mChapa = material('chapa', () => new THREE.MeshStandardMaterial({ map: tex.chapa(), metalness: 0.7, roughness: 0.55 }));
  g.add(malha(new THREE.BoxGeometry(1.5, 0.04, 0.9), mChapa, 0, 1.32, 1.5));
  for (let i = 0; i < 7; i++) g.add(malha(new THREE.BoxGeometry(1.46, 0.03, 0.04), aco, 0, 1.345, 1.12 + i * 0.125));
  for (const x of [-0.4, 0.4]) g.add(malha(caixaRedonda(0.3, 0.42, 0.14, 0.03, 1), material('galao', () => new THREE.MeshStandardMaterial({ color: 0x3d4a2c, metalness: 0.4, roughness: 0.6 })), x, 0.98, 2.38));

  // torre (gira com a mira)
  const torre = new THREE.Group(); torre.position.set(0, 1.3, 0.1); g.add(torre);
  const planta = new THREE.Shape();
  [[-0.5, 1.2], [0.5, 1.2], [0.98, 0.5], [1.02, -0.7], [0.62, -1.28], [-0.62, -1.28], [-1.02, -0.7], [-0.98, 0.5]].forEach(([x, y], i) => i ? planta.lineTo(x, y) : planta.moveTo(x, y));
  planta.closePath();
  const gTorre = new THREE.ExtrudeGeometry(planta, { depth: 0.46, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 3 });
  gTorre.rotateX(-Math.PI / 2);
  torre.add(malha(gTorre, camo, 0, 0.1, 0));
  torre.add(malha(cil(0.86, 0.9, 0.08, 24), aco, 0, 0.02, 0));                                // anel da torre
  // número e estrela pintados dos dois lados
  for (const lado of [-1, 1]) { const l = malha(new THREE.PlaneGeometry(0.8, 0.3), texLetreiro(), 1.125 * lado, 0.36, -0.08); l.rotation.y = lado > 0 ? Math.PI / 2 - 0.035 : -Math.PI / 2 + 0.035; torre.add(l); }
  // cúpula do comandante com periscópios e a tampa aberta, metralhadora, mira, ganchos, antenas, lançadores de fumaça e cesto
  torre.add(malha(cil(0.3, 0.33, 0.14, 18), camo, 0.38, 0.72, 0.42));
  for (let k = 0; k < 6; k++) { const a = -0.9 + k * 0.6; torre.add(girar(malha(new THREE.BoxGeometry(0.1, 0.05, 0.03), mVidro, 0.38 + Math.sin(a) * 0.3, 0.76, 0.42 - Math.cos(a) * 0.3), 0, -a, 0)); }
  torre.add(girar(malha(cil(0.28, 0.28, 0.035, 18), camo, 0.38, 0.98, 0.72), 1.25));
  torre.add(malha(cil(0.24, 0.26, 0.1, 16), camo, -0.42, 0.7, 0.32));
  torre.add(tubo(0.022, 0.022, 0.8, aco, -0.42, 0.9, -0.1, 8));
  torre.add(tubo(0.03, 0.03, 0.2, aco, -0.42, 0.9, -0.32, 8));
  torre.add(malha(new THREE.BoxGeometry(0.07, 0.1, 0.3), aco, -0.42, 0.88, 0.3));
  torre.add(malha(new THREE.BoxGeometry(0.12, 0.12, 0.16), acoEscuro, -0.33, 0.86, 0.25));    // caixa de munição
  torre.add(malha(caixaRedonda(0.24, 0.18, 0.3, 0.04, 1), camo, 0.55, 0.72, -0.75));          // mira do atirador
  torre.add(malha(new THREE.BoxGeometry(0.16, 0.1, 0.01), mVidro, 0.55, 0.73, -0.905));
  for (const [x, z] of [[-0.75, -0.6], [0.8, 0.9], [-0.7, 0.95]]) torre.add(malha(new THREE.TorusGeometry(0.06, 0.014, 5, 10, Math.PI), aco, x, 0.66, z));
  torre.add(malha(cil(0.008, 0.014, 1.7, 5), aco, -0.78, 1.5, 0.95));
  torre.add(malha(cil(0.006, 0.012, 1.2, 5), aco, 0.82, 1.25, 1.0));
  for (const lado of [-1, 1]) for (let i = 0; i < 3; i++) torre.add(girar(tubo(0.045, 0.045, 0.2, aco, 1.06 * lado, 0.42 + i * 0.11, -0.45 + i * 0.02, 8), Math.PI / 2 - 0.35, 0.5 * lado, 0));
  torre.add(malha(new THREE.BoxGeometry(1.3, 0.3, 0.4), acoEscuro, 0, 0.36, 1.48));
  for (const x of [-0.65, -0.33, 0, 0.33, 0.65]) torre.add(malha(new THREE.BoxGeometry(0.025, 0.34, 0.44), aco, x, 0.36, 1.48));
  torre.add(malha(caixaRedonda(0.5, 0.2, 0.3, 0.06, 1), material('lona', () => new THREE.MeshStandardMaterial({ color: 0x5b5a3c, roughness: 1, metalness: 0 })), 0.25, 0.4, 1.5));   // lona enrolada
  // canhão: sobe e desce com a mira; metralhadora ao lado
  const cano = new THREE.Group(); cano.position.set(0, 0.36, -1.15); torre.add(cano);
  cano.add(malha(caixaRedonda(0.78, 0.46, 0.5, 0.1, 2), camo, 0, 0, -0.1));                 // escudo do canhão
  for (const [x, y] of [[-0.3, 0.16], [0.3, 0.16], [-0.3, -0.16], [0.3, -0.16]]) cano.add(malha(new THREE.SphereGeometry(0.028, 6, 5), aco, x, y, -0.36));
  cano.add(tubo(0.105, 0.115, 1.1, camo, 0, 0, -0.85));
  cano.add(tubo(0.085, 0.098, 2.2, camo, 0, 0, -2.4));
  cano.add(tubo(0.135, 0.135, 0.5, camo, 0, 0, -1.75));                                      // extrator de fumaça
  for (const z of [-1.2, -1.5, -2.0, -2.3, -2.9, -3.3]) cano.add(tubo(0.108, 0.108, 0.04, aco, 0, 0, z));
  cano.add(tubo(0.13, 0.12, 0.34, acoEscuro, 0, 0, -3.62));                                  // freio de boca
  cano.add(malha(new THREE.BoxGeometry(0.3, 0.07, 0.12), acoEscuro, 0, 0, -3.6));
  cano.add(girar(malha(cil(0.07, 0.07, 0.02, 12), material('fuligem', () => new THREE.MeshBasicMaterial({ color: 0x050505 })), 0, 0, -3.795), Math.PI / 2));
  cano.add(tubo(0.02, 0.02, 0.5, aco, 0.26, 0.06, -0.5, 8));                                 // metralhadora ao lado do canhão
  g.userData = { torre, cano, casco, rodas, esteira: tEsteira, boca: new THREE.Vector3(0, 0, -3.8) };
  return g;
}
