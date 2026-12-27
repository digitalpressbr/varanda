// Floresta: céu, chão, caminhos, árvores, capim, pedras, caixotes de munição, árvores que pegam fogo e caem.
import * as THREE from 'three';
import { mat, texturaBola } from './modelos.js';
import { tex } from './texturas.js';
import { tocar, fogo as somFogo } from './som.js';
import { municaoDaFase } from './config.js';
import { geoRaio, criarJipeCapotado } from './modelos4.js';
import { relogio, carregarPinturas, materialPedra, materialFolhas, plantar, recortarUV, texturaFolha, pecaDe, ceuPintado, malhaCeu, mataDoHorizonte, criarAr, feixesENevoa, materialAgua } from './pintura.js';

const c = (x, z, r) => ({ t: 'c', ax: x, az: z, bx: x, bz: z, r });
const s = (ax, az, bx, bz, r) => ({ t: 's', ax, az, bx, bz, r });

// Desenho da fase 1: trilha larga, duas clareiras e a bifurcação antes da arena.
export const DESENHO_FASE1 = {
  formas: [
    c(0, 0, 9), s(0, 0, 4, -35, 5), c(4, -35, 11), s(4, -35, 0, -62, 5), c(0, -62, 8),
    s(0, -62, -14, -78, 4.6), s(-14, -78, -14, -102, 4.6), s(-14, -102, 0, -118, 4.6),
    s(0, -62, 14, -78, 4.6), s(14, -78, 14, -102, 4.6), s(14, -102, 0, -118, 4.6),
    c(0, -118, 9), s(0, -118, -5, -150, 5), c(-5, -150, 10), s(-5, -150, 0, -177, 5), c(0, -200, 24),
  ],
  inicio: { x: 0, z: 4 },
  tanque: { x: 9, z: -39, rumo: 0 },
  checkpoints: [{ x: 0, z: 3 }, { x: 3, z: -31 }, { x: 0, z: -60 }, { x: 0, z: -116 }, { x: -5, z: -147 }],
  entradaArena: { x: 0, z: -178 },
  arena: { x: 0, z: -200, r: 24 },
  // bifurcação: só UMA das árvores marcadas cai; o outro caminho fica sempre livre.
  // Elas ficam logo na entrada de cada caminho, bem na frente de quem chega, para a queda ser vista.
  bifurcacao: {
    gatilhoZ: -46,
    arvores: [
      { x: -12.54, z: -67.98, ang: 0.718, ramo: 'esquerdo' },             // cai atravessando o caminho da esquerda
      { x: 12.54, z: -67.98, ang: Math.PI - 0.718, ramo: 'direito' },     // cai atravessando o caminho da direita
    ],
  },
  arvoresDecorativas: [{ x: 12, z: -136, ang: 0, gatilhoZ: -122 }],      // cai para fora do caminho
  pedras: [{ x: 9, z: -194, r: 1.3 }, { x: -10, z: -207, r: 1.5 }, { x: -6, z: -40, r: 1.1 }],
  caixas: [
    { tipo: 'ak', x: 2, z: -12 }, { tipo: 'ak', x: -1, z: -36 }, { tipo: 'canhao', x: 6, z: -31 },
    { tipo: 'ak', x: 3, z: -58 }, { tipo: 'ak', x: -14, z: -103 }, { tipo: 'ak', x: 14, z: -103 },
    { tipo: 'canhao', x: 3, z: -119 }, { tipo: 'ak', x: -3, z: -120 }, { tipo: 'ak', x: -8, z: -152 },
    { tipo: 'canhao', x: -1, z: -153 },
    { tipo: 'ak', x: 14, z: -192 }, { tipo: 'ak', x: -14, z: -195 }, { tipo: 'ak', x: 6, z: -214 }, { tipo: 'ak', x: -5, z: -184 },
    { tipo: 'canhao', x: 15, z: -207 }, { tipo: 'canhao', x: -15, z: -205 },
  ],
  ondas: [
    { gatilhoZ: -16, n: 2, x: 4, z: -44 },
    { gatilhoZ: -72, n: 2, x: 0, z: -98 },
    { gatilhoZ: -110, n: 3, x: -3, z: -138 },
    { gatilhoZ: -146, n: 3, x: -3, z: -170 },
  ],
};

// Desenho da fase 2: estrada estreita no meio da mata, pátio do trilho de trem abandonado, a reta do trilho,
// a estação velha (bifurcação: seguir o trilho ou entrar na estrada), o pontilhão do riacho e a clareira das pedras.
const TRILHO = { ax: -26, az: -58, ux: 0.6644, uz: -0.7474 };            // linha do trem: passa pelo pátio e pela estação
const noTrilho = d => ({ x: +(TRILHO.ax + TRILHO.ux * d).toFixed(2), z: +(TRILHO.az + TRILHO.uz * d).toFixed(2) });
export const DESENHO_FASE2 = {
  formas: [
    c(0, 0, 8), s(0, 0, -10, -22, 3.5), s(-10, -22, -24, -34, 3.5), s(-24, -34, -26, -58, 3.5),
    c(-26, -58, 9.5), s(-26, -58, 22, -112, 4.6), c(22, -112, 8.5),
    s(22, -112, 6, -122, 4.4), s(6, -122, -2, -142, 4.4), s(-2, -142, 10, -160, 4.4),                 // ramo esquerdo: estrada na mata
    s(22, -112, 35.29, -126.95, 4.4), s(35.29, -126.95, 28, -150, 4.4), s(28, -150, 10, -160, 4.4),   // ramo direito: segue o trilho
    c(10, -160, 8), s(10, -160, 0, -192, 4.3), c(0, -214, 24),
  ],
  inicio: { x: 0, z: 3 },
  tanque: { x: -31, z: -62, rumo: -0.7266 },
  checkpoints: [{ x: 0, z: 3 }, { x: -25, z: -54 }, { x: -2, z: -85 }, { x: 21, z: -110 }, { x: 10, z: -158 }],
  entradaArena: { x: 0, z: -192 },
  arena: { x: 0, z: -214, r: 24 },
  bifurcacao: {
    gatilhoZ: -98,
    arvores: [
      { x: 9.33, z: -112.49, ang: 1.0122, ramo: 'esquerdo' },
      { x: 34.02, z: -116.03, ang: 2.415, ramo: 'direito' },
    ],
  },
  arvoresDecorativas: [{ x: 10.5, z: -183, ang: 0, gatilhoZ: -166 }],
  // pedras grandes na arena: dá para se esconder atrás delas quando o chefe lança os desentupidores
  pedras: [{ x: -9, z: -206, r: 1.7 }, { x: 10, z: -209, r: 1.8 }, { x: -8, z: -223, r: 1.6 }, { x: 9, z: -225, r: 1.7 }, { x: -20, z: -52, r: 1.2 }],
  caixas: [
    { tipo: 'ak', x: 2, z: -6 }, { tipo: 'ak', x: -25, z: -42 }, { tipo: 'canhao', x: -21, z: -55 },
    { tipo: 'ak', x: 3, z: -92 }, { tipo: 'canhao', x: 19, z: -115 },
    { tipo: 'ak', x: -1, z: -140 }, { tipo: 'ak', x: 30, z: -146 }, { tipo: 'ak', x: 11, z: -158 },
    { tipo: 'ak', x: -15, z: -207 }, { tipo: 'ak', x: 14, z: -221 }, { tipo: 'canhao', x: -13, z: -222 },
  ],
  ondas: [
    { gatilhoZ: -14, n: 2, x: -18, z: -34 },
    { gatilhoZ: -50, n: 2, x: -10, z: -78, lobos: 1 },
    { gatilhoZ: -84, n: 3, x: 18, z: -108 },
    { gatilhoZ: -124, n: 3, x: 12, z: -152, lobos: 2 },
    { gatilhoZ: -164, n: 3, x: 3, z: -188 },
  ],
  // enfeites que só esta fase tem
  trilhos: [{ de: noTrilho(-30), ate: noTrilho(112.25) }],
  vagao: noTrilho(105.5),
  riacho: { pontos: [[-58, -168], [-22, -173.5], [5.16, -175.5], [32, -172.5], [66, -178]], largura: 4.6, ponte: { x: 5.16, z: -175.5, dx: -10, dz: -32, largura: 8.5, comp: 7 } },
};

// Desenho da fase 3: mata fechada com três clareiras de árvores velhas e grossas. As árvores grossas ficam DENTRO
// do caminho: dá para dar a volta nelas, e é atrás delas que os atiradores se escondem.
export const DESENHO_FASE3 = {
  formas: [
    c(0, 0, 8), s(0, 0, -8, -26, 4.2), c(-8, -34, 13),                                               // 1ª clareira
    s(-8, -34, 8, -62, 4.4), c(8, -68, 12),                                                          // 2ª clareira (tanque)
    s(8, -68, 4, -96, 4.6), c(4, -96, 8),
    s(4, -96, -10, -112, 4.6), s(-10, -112, -10, -136, 4.6), s(-10, -136, 4, -152, 4.6),             // ramo esquerdo
    s(4, -96, 18, -112, 4.6), s(18, -112, 18, -136, 4.6), s(18, -136, 4, -152, 4.6),                 // ramo direito
    c(4, -152, 9), s(4, -152, -2, -176, 4.8), c(-2, -182, 13),                                       // 3ª clareira
    s(-2, -182, 0, -208, 5), c(0, -234, 25),
  ],
  inicio: { x: 0, z: 3 },
  tanque: { x: 14, z: -71, rumo: 0 },
  checkpoints: [{ x: 0, z: 3 }, { x: -7, z: -23 }, { x: 7, z: -58 }, { x: 4, z: -93 }, { x: 4, z: -150 }, { x: -1, z: -168 }],
  entradaArena: { x: 0, z: -210 },
  tuneis: [{ ax: -0.96, az: -195.5, bx: 0.03, bz: -208.4, r: 5 }],          // túnel de pedra na chegada da arena
  arena: { x: 0, z: -234, r: 25 },
  bifurcacao: {
    gatilhoZ: -80,
    arvores: [
      { x: -8.54, z: -101.98, ang: 0.718, ramo: 'esquerdo' },
      { x: 16.54, z: -101.98, ang: Math.PI - 0.718, ramo: 'direito' },
    ],
  },
  arvoresDecorativas: [{ x: 14, z: -166, ang: 0, gatilhoZ: -154 }],
  // árvores grossas (esconderijo dos atiradores): 0-2 na 1ª clareira, 3-5 na 2ª, 6 e 7 nos ramos, 8-11 na 3ª
  arvoresGrossas: [
    { x: -15, z: -33 }, { x: -12, z: -42 }, { x: -1.5, z: -31 },
    { x: 0, z: -66 }, { x: 1.5, z: -76 }, { x: 15, z: -61 },
    { x: -13, z: -124 }, { x: 21, z: -124 },
    { x: -10, z: -178 }, { x: 6, z: -183 }, { x: -8.5, z: -189 }, { x: 5.5, z: -192 },
  ],
  // pedras grandes na arena: dá para se abrigar da onda de som atrás delas
  pedras: [{ x: -11, z: -224 }, { x: 12, z: -226 }, { x: -13, z: -243 }, { x: 11, z: -246 }, { x: 0, z: -221 }].map((p, i) => ({ ...p, r: 1.7 + (i % 3) * 0.15 })),
  caixas: [
    { tipo: 'ak', x: 2, z: -8 }, { tipo: 'ak', x: -4, z: -40 }, { tipo: 'ak', x: -14, z: -27 }, { tipo: 'canhao', x: 12, z: -64 },
    { tipo: 'ak', x: 5, z: -72 }, { tipo: 'ak', x: 5, z: -90 }, { tipo: 'ak', x: -10, z: -118 }, { tipo: 'ak', x: 18, z: -118 },
    { tipo: 'canhao', x: -9, z: -134 }, { tipo: 'canhao', x: 17, z: -134 }, { tipo: 'ak', x: 4, z: -150 }, { tipo: 'ak', x: -4, z: -176 },
    { tipo: 'ak', x: 2, z: -190 }, { tipo: 'ak', x: -1, z: -204 },
    { tipo: 'ak', x: -17, z: -228 }, { tipo: 'ak', x: 17, z: -230 }, { tipo: 'ak', x: -6, z: -252 }, { tipo: 'ak', x: 8, z: -216 },
    { tipo: 'canhao', x: -15, z: -240 }, { tipo: 'canhao', x: 16, z: -242 },
  ],
  // em cada onda: "n" voadores, "soldados" a pé e os atiradores (número da árvore grossa em que cada um se esconde)
  ondas: [
    { gatilhoZ: -12, n: 1, x: -8, z: -36, soldados: 1, atiradores: [0], lobos: 1 },
    { gatilhoZ: -46, n: 2, x: 8, z: -70, soldados: 1, atiradores: [3, 5] },
    { gatilhoZ: -86, n: 1, x: 4, z: -122, soldados: 2, atiradores: [6, 7], lobos: 2 },
    { gatilhoZ: -140, n: 1, x: -2, z: -180, soldados: 2, atiradores: [8, 9], ursos: 1 },
    { gatilhoZ: -176, n: 2, x: 0, z: -202, soldados: 2, atiradores: [11] },
  ],
};
// Fase 4: estrada da ponte, debaixo de tempestade. Um riacho corta o caminho de lado a lado e só dá para passar pela
// ponte de madeira (o tanque também passa). Depois da ponte, um raio derruba uma árvore e fecha um dos dois lados.
// Jipes capotados no meio das clareiras servem de abrigo. No fim a chuva passa e o sol aparece na arena.
export const DESENHO_FASE4 = {
  formas: [
    c(0, 0, 8), s(0, 0, 6, -30, 4.4), c(6, -38, 12),                                                 // 1ª clareira (jipe capotado)
    s(6, -38, -6, -66, 4.4), c(-6, -72, 11),                                                         // clareira do tanque
    s(-6, -72, 0, -93, 4.6), s(0, -93, 0, -117.5, 3.0), c(0, -121, 8),                                 // ponte sobre o riacho
    s(0, -121, -14, -137, 4.6), s(-14, -137, -14, -161, 4.6), s(-14, -161, 0, -177, 4.6),            // lado esquerdo
    s(0, -121, 14, -137, 4.6), s(14, -137, 14, -161, 4.6), s(14, -161, 0, -177, 4.6),                // lado direito
    c(0, -177, 9), s(0, -177, 4, -197, 4.8), c(4, -204, 12),                                         // 3ª clareira (jipe capotado)
    s(4, -204, 0, -228, 5), s(0, -228, 0, -236, 5), c(0, -254, 25),      // os trechos entram nas clareiras para o tanque não travar na emenda
  ],
  inicio: { x: 0, z: 3 },
  tanque: { x: -12, z: -75, rumo: 0 },
  checkpoints: [{ x: 0, z: 3 }, { x: 5, z: -27 }, { x: -4, z: -60 }, { x: 0, z: -92 }, { x: 0, z: -118 }, { x: 0, z: -175 }, { x: 3, z: -194 }],
  entradaArena: { x: 0, z: -230 },
  arena: { x: 0, z: -254, r: 25 },
  riacho: {
    corta: true, largura: 7.4,
    pontos: [[-80, -97], [-40, -106], [-12, -103], [0, -103], [12, -103], [40, -99], [80, -106]],
    ponte: { x: 0, z: -103, dx: 0, dz: 1, largura: 6.6, comp: 12 },
  },
  bifurcacao: {
    tipo: 'raio', gatilhoZ: -106,
    arvores: [
      { x: -12.54, z: -126.98, ang: 0.718, ramo: 'esquerdo' },
      { x: 12.54, z: -126.98, ang: Math.PI - 0.718, ramo: 'direito' },
    ],
  },
  arvoresDecorativas: [{ x: -11, z: -190, ang: Math.PI, gatilhoZ: -178 }],
  // árvores grossas (esconderijo dos atiradores): 0-2 na 1ª clareira, 3 e 4 na do tanque, 5 depois da ponte, 6 e 7 nos lados, 8-11 na 3ª
  arvoresGrossas: [
    { x: 13, z: -34 }, { x: 0, z: -33 }, { x: 11, z: -47 },
    { x: -13, z: -67 }, { x: 1, z: -76 },
    { x: -5, z: -124 },
    { x: -17, z: -149 }, { x: 17, z: -149 },
    { x: -4, z: -198 }, { x: 12, z: -197 }, { x: 10, z: -211 }, { x: -3, z: -209 },
  ],
  // jipes capotados (pneus para cima): não dá para atravessar e os tiros param neles
  jipes: [{ x: 3, z: -43, ang: 0.6 }, { x: 8, z: -205, ang: -0.5 }, { x: -11, z: -247, ang: 1.1 }],
  // pedras grandes na arena: abrigo contra os lasers da cabeça
  pedras: [{ x: 11, z: -243 }, { x: -12, z: -264 }, { x: 12, z: -265 }, { x: 0, z: -240 }].map((p, i) => ({ ...p, r: 1.7 + (i % 3) * 0.15 })),
  caixas: [
    { tipo: 'ak', x: 2, z: -9 }, { tipo: 'ak', x: 10, z: -36 }, { tipo: 'ak', x: 0, z: -47 }, { tipo: 'canhao', x: -10, z: -68 },
    { tipo: 'ak', x: -2, z: -79 }, { tipo: 'ak', x: 0, z: -91 }, { tipo: 'ak', x: 0, z: -117 }, { tipo: 'ak', x: -14, z: -142 }, { tipo: 'ak', x: 14, z: -142 },
    { tipo: 'canhao', x: -13, z: -158 }, { tipo: 'canhao', x: 13, z: -158 }, { tipo: 'ak', x: 0, z: -176 }, { tipo: 'ak', x: 9, z: -198 },
    { tipo: 'ak', x: 0, z: -207 }, { tipo: 'ak', x: 1, z: -222 },
    { tipo: 'ak', x: -17, z: -248 }, { tipo: 'ak', x: 17, z: -250 }, { tipo: 'ak', x: -6, z: -272 }, { tipo: 'ak', x: 8, z: -236 },
    { tipo: 'canhao', x: -15, z: -260 }, { tipo: 'canhao', x: 16, z: -262 },
  ],
  // em cada onda: "n" voadores, "soldados" a pé e os atiradores (número da árvore grossa em que cada um se esconde)
  ondas: [
    { gatilhoZ: -14, n: 1, x: 6, z: -40, soldados: 1, atiradores: [0] },
    { gatilhoZ: -48, n: 1, x: -6, z: -74, soldados: 1, atiradores: [3], lobos: 2 },
    { gatilhoZ: -88, n: 1, x: 0, z: -122, soldados: 2, atiradores: [5] },
    { gatilhoZ: -126, n: 1, x: 0, z: -150, soldados: 2, atiradores: [6, 7], lobos: 1 },
    { gatilhoZ: -168, n: 1, x: 4, z: -204, soldados: 2, atiradores: [8, 9], ursos: 1 },
    { gatilhoZ: -200, n: 2, x: 2, z: -220, soldados: 2, atiradores: [11] },
  ],
};
// Fase 5: floresta de neve. A trilha passa por cima de um lago congelado (no gelo o jogador escorrega), depois um raio
// derruba uma árvore e fecha um dos dois lados (na neve a árvore cai sem pegar fogo). Robôs de escudo aparecem a partir do lago.
export const DESENHO_FASE5 = {
  formas: [
    c(0, 0, 8), s(0, 0, -6, -28, 4.4), c(-6, -36, 12),                                               // 1ª clareira (jipe capotado)
    s(-6, -36, 4, -60, 4.4), c(4, -78, 17),                                                          // lago congelado
    s(4, -78, -4, -106, 4.6), c(-4, -113, 11),                                                       // clareira do tanque
    s(-4, -113, 0, -134, 4.6), c(0, -138, 8),
    s(0, -138, -14, -154, 4.6), s(-14, -154, -14, -178, 4.6), s(-14, -178, 0, -194, 4.6),            // lado esquerdo
    s(0, -138, 14, -154, 4.6), s(14, -154, 14, -178, 4.6), s(14, -178, 0, -194, 4.6),                // lado direito
    c(0, -194, 9), s(0, -194, -4, -214, 4.8), c(-4, -221, 12),                                       // 3ª clareira (jipe capotado)
    s(-4, -221, 0, -245, 5), s(0, -245, 0, -253, 5), c(0, -271, 25),
  ],
  inicio: { x: 0, z: 3 },
  tanque: { x: -11, z: -116, rumo: 0 },
  checkpoints: [{ x: 0, z: 3 }, { x: -5, z: -25 }, { x: 3, z: -58 }, { x: 1, z: -97 }, { x: -1, z: -131 }, { x: 0, z: -192 }, { x: -3, z: -211 }],
  entradaArena: { x: 0, z: -247 },
  tuneis: [{ ax: -1.95, az: -233.3, bx: 0, bz: -245.4, r: 5 }],        // túnel de pedra na chegada da arena
  arena: { x: 0, z: -271, r: 25 },
  gelo: [{ x: 4, z: -78, r: 12.5 }],
  bifurcacao: {
    tipo: 'raio', gatilhoZ: -123,
    arvores: [
      { x: -12.54, z: -143.98, ang: 0.718, ramo: 'esquerdo' },
      { x: 12.54, z: -143.98, ang: Math.PI - 0.718, ramo: 'direito' },
    ],
  },
  arvoresDecorativas: [{ x: 10, z: -207, ang: 0, gatilhoZ: -195 }],
  // árvores grossas (esconderijo dos atiradores): 0-2 na 1ª clareira, 3 e 4 na beira do lago, 5 na do tanque, 6 e 7 nos lados, 8-11 na 3ª
  arvoresGrossas: [
    { x: -13, z: -34 }, { x: 0, z: -32 }, { x: -9, z: -45 },
    { x: -10, z: -72 }, { x: 17, z: -86 },
    { x: 3, z: -116 },
    { x: -17, z: -166 }, { x: 17, z: -166 },
    { x: -12, z: -215 }, { x: 4, z: -214 }, { x: 2, z: -228 }, { x: -11, z: -226 },
  ],
  jipes: [{ x: -3, z: -41, ang: 0.6 }, { x: -1, z: -224, ang: -0.5 }, { x: 11, z: -264, ang: 1.1 }],
  // pedras grandes na arena: abrigo contra os lasers (contra a espada girando não adiantam: é correr para longe)
  pedras: [{ x: -11, z: -260 }, { x: 12, z: -282 }, { x: -12, z: -283 }, { x: 0, z: -257 }].map((p, i) => ({ ...p, r: 1.7 + (i % 3) * 0.15 })),
  caixas: [
    { tipo: 'ak', x: 2, z: -9 }, { tipo: 'ak', x: -10, z: -34 }, { tipo: 'ak', x: -2, z: -47 }, { tipo: 'ak', x: 4, z: -66 }, { tipo: 'ak', x: 12, z: -84 },
    { tipo: 'ak', x: 0, z: -98 }, { tipo: 'canhao', x: -8, z: -110 }, { tipo: 'ak', x: -1, z: -120 }, { tipo: 'ak', x: 0, z: -136 },
    { tipo: 'ak', x: -14, z: -159 }, { tipo: 'ak', x: 14, z: -159 }, { tipo: 'canhao', x: -13, z: -175 }, { tipo: 'canhao', x: 13, z: -175 },
    { tipo: 'ak', x: 0, z: -193 }, { tipo: 'ak', x: -9, z: -218 }, { tipo: 'ak', x: 1, z: -220 }, { tipo: 'ak', x: -2, z: -239 },
    { tipo: 'ak', x: -17, z: -265 }, { tipo: 'ak', x: 17, z: -267 }, { tipo: 'ak', x: -6, z: -289 }, { tipo: 'ak', x: 8, z: -253 },
    { tipo: 'canhao', x: -15, z: -277 }, { tipo: 'canhao', x: 16, z: -279 },
  ],
  // em cada onda: "n" voadores, "soldados" a pé, "escudos" (robôs de escudo) e os atiradores (número da árvore grossa)
  ondas: [
    { gatilhoZ: -14, n: 1, x: -6, z: -38, soldados: 1, atiradores: [0], lobos: 1 },
    { gatilhoZ: -52, n: 2, x: 4, z: -80, soldados: 1, escudos: 1, atiradores: [3], lobos: 1 },
    { gatilhoZ: -92, n: 1, x: -4, z: -114, escudos: 1, atiradores: [5], ursos: 1 },
    { gatilhoZ: -142, n: 2, x: 0, z: -168, soldados: 2, atiradores: [6, 7], lobos: 1 },
    { gatilhoZ: -184, n: 1, x: -4, z: -221, escudos: 1, atiradores: [8, 9], lobos: 2 },
    { gatilhoZ: -216, n: 2, x: -2, z: -237, soldados: 1, escudos: 1, atiradores: [11], ursos: 1 },
  ],
};
// Fase 6 — "Vale do Pé-Grande": montanha de neve no fim da tarde. Depois da clareira do tanque o caminho entra numa
// caverna de gelo comprida (com curva), onde pontas de gelo caem do teto. Na saída fica o vale do primeiro Pé-Grande;
// depois vem a bifurcação (o raio derruba uma árvore), o lago congelado do segundo Pé-Grande e a arena.
export const DESENHO_FASE6 = {
  formas: [
    c(0, 0, 8), s(0, 0, 5, -26, 4.4), c(6, -36, 12),                                                 // 1ª clareira (jipe capotado)
    s(6, -36, -4, -60, 4.6), c(-4, -72, 12),                                                         // clareira do tanque
    s(-4, -72, 0, -92, 4.8),
    s(0, -92, 0, -116, 5), s(0, -116, 8, -140, 5), s(8, -140, 8, -152, 5),                           // caverna de gelo
    c(8, -168, 18),                                                                                  // vale do Pé-Grande
    s(8, -168, 0, -196, 4.6), c(0, -200, 8),
    s(0, -200, -14, -216, 4.6), s(-14, -216, -14, -240, 4.6), s(-14, -240, 0, -256, 4.6),            // lado esquerdo
    s(0, -200, 14, -216, 4.6), s(14, -216, 14, -240, 4.6), s(14, -240, 0, -256, 4.6),                // lado direito
    c(0, -256, 9), s(0, -256, -3, -276, 4.8), c(-3, -290, 15),                                       // lago congelado (segundo Pé-Grande)
    s(-3, -290, 0, -312, 5), s(0, -312, 0, -320, 5), c(0, -338, 25),
  ],
  inicio: { x: 0, z: 3 },
  tanque: { x: -11, z: -76, rumo: 0 },
  checkpoints: [{ x: 0, z: 3 }, { x: 5, z: -24 }, { x: -3, z: -58 }, { x: 0, z: -90 }, { x: 8, z: -153 }, { x: 1, z: -194 }, { x: 0, z: -254 }, { x: -2, z: -274 }, { x: -1, z: -308 }],
  entradaArena: { x: 0, z: -314 },
  // caverna de gelo em três trechos emendados (a boca de pedra só aparece na entrada e na saída)
  tuneis: [
    { ax: 0, az: -94, bx: 0, bz: -116.6, r: 5, gelo: true, semBocaB: true },
    { ax: -0.2, az: -115.4, bx: 8.2, bz: -140.6, r: 5, gelo: true, semBocaA: true, semBocaB: true },
    { ax: 8, az: -139.4, bx: 8, bz: -150, r: 5, gelo: true, semBocaA: true },
  ],
  // pontas de gelo que caem do teto da caverna quando alguém passa por baixo (espalhadas: sempre sobra lado para desviar)
  estalactites: [
    { x: -2, z: -99 }, { x: 2.2, z: -104 }, { x: -0.5, z: -109 }, { x: -2.5, z: -114 }, { x: 3.2, z: -120 },
    { x: 1, z: -125 }, { x: 6.5, z: -130 }, { x: 4.5, z: -135 }, { x: 9.5, z: -141 }, { x: 6.3, z: -146 },
  ],
  arena: { x: 0, z: -338, r: 25 },
  gelo: [{ x: -3, z: -290, r: 10.5 }],
  bifurcacao: {
    tipo: 'raio', gatilhoZ: -185,
    arvores: [
      { x: -12.54, z: -205.98, ang: 0.718, ramo: 'esquerdo' },
      { x: 12.54, z: -205.98, ang: Math.PI - 0.718, ramo: 'direito' },
    ],
  },
  arvoresDecorativas: [{ x: 10, z: -269, ang: 0, gatilhoZ: -257 }],
  // árvores grossas (esconderijo dos atiradores): 0 e 1 na 1ª clareira, 2 e 3 na do tanque, 4 e 5 no vale, 6 e 7 nos lados, 8 e 9 no lago
  arvoresGrossas: [
    { x: -3, z: -32 }, { x: 13, z: -40 },
    { x: -12, z: -68 }, { x: 4, z: -78 },
    { x: 22, z: -160 }, { x: -6, z: -176 },
    { x: -17, z: -228 }, { x: 17, z: -228 },
    { x: -14, z: -284 }, { x: 9, z: -296 },
  ],
  jipes: [{ x: 9, z: -41, ang: 0.6 }, { x: 15, z: -173, ang: -0.4 }, { x: 11, z: -331, ang: 1.1 }],
  // pedras grandes: duas no vale do Pé-Grande e quatro na arena (abrigo contra a luz das lanternas)
  pedras: [{ x: 2, z: -161 }, { x: 13, z: -180 }, { x: -11, z: -327 }, { x: 12, z: -349 }, { x: -12, z: -350 }, { x: 0, z: -324 }].map((p, i) => ({ ...p, r: 1.7 + (i % 3) * 0.15 })),
  caixas: [
    { tipo: 'ak', x: 2, z: -9 }, { tipo: 'ak', x: 10, z: -34 }, { tipo: 'ak', x: 1, z: -45 }, { tipo: 'ak', x: -2, z: -62 }, { tipo: 'canhao', x: -8, z: -68 },
    { tipo: 'ak', x: 2, z: -84 }, { tipo: 'ak', x: 0, z: -112 }, { tipo: 'ak', x: 7, z: -143 }, { tipo: 'ak', x: 3, z: -158 }, { tipo: 'canhao', x: 19, z: -166 }, { tipo: 'ak', x: 21, z: -176 }, { tipo: 'ak', x: -5, z: -167 },
    { tipo: 'ak', x: 12, z: -183 }, { tipo: 'ak', x: 0, z: -198 }, { tipo: 'ak', x: -14, z: -221 }, { tipo: 'ak', x: 14, z: -221 },
    { tipo: 'canhao', x: -13, z: -237 }, { tipo: 'canhao', x: 13, z: -237 }, { tipo: 'ak', x: 0, z: -255 }, { tipo: 'ak', x: -13, z: -280 },
    { tipo: 'ak', x: 7, z: -299 }, { tipo: 'ak', x: 9, z: -282 }, { tipo: 'ak', x: -15, z: -297 }, { tipo: 'ak', x: -1, z: -306 }, { tipo: 'ak', x: -17, z: -332 }, { tipo: 'ak', x: 17, z: -334 }, { tipo: 'ak', x: -6, z: -356 },
    { tipo: 'ak', x: 8, z: -320 }, { tipo: 'canhao', x: -15, z: -344 }, { tipo: 'canhao', x: 16, z: -346 },
  ],
  // "yetis" = Pé-Grande; "semExtra" = a onda não ganha os voadores a mais da fase (na caverna e nas lutas com o Pé-Grande)
  ondas: [
    { gatilhoZ: -14, n: 1, x: 6, z: -38, soldados: 1, atiradores: [0], lobos: 1 },
    { gatilhoZ: -48, n: 1, x: -4, z: -72, escudos: 1, atiradores: [2], ursos: 1 },
    { gatilhoZ: -98, n: 0, semExtra: true, x: 3, z: -124, lobos: 2 },
    { gatilhoZ: -147, n: 2, semExtra: true, x: 8, z: -170, yetis: 1, atiradores: [4] },
    { gatilhoZ: -204, n: 1, x: 0, z: -230, soldados: 1, atiradores: [6, 7], lobos: 1, ursos: 1 },
    { gatilhoZ: -262, n: 1, semExtra: true, x: -3, z: -288, yetis: 1, escudos: 1, lobos: 1, atiradores: [9] },
    { gatilhoZ: -300, n: 1, x: 0, z: -312, soldados: 1, escudos: 1 },
  ],
};
export const DESENHOS = { 1: DESENHO_FASE1, 2: DESENHO_FASE2, 3: DESENHO_FASE3, 4: DESENHO_FASE4, 5: DESENHO_FASE5, 6: DESENHO_FASE6 };

function pontoNoSegmento(px, pz, f, out) {
  const dx = f.bx - f.ax, dz = f.bz - f.az;
  const L = dx * dx + dz * dz;
  let t = L > 0 ? ((px - f.ax) * dx + (pz - f.az) * dz) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  out.x = f.ax + dx * t; out.z = f.az + dz * t; out.t = t;
  return out;
}
const _q = { x: 0, z: 0, t: 0 };

// Planos cruzados com a mesma textura (árvore, moita, capim). Cada plano é desenhado dos dois lados com a
// MESMA normal (apontando para fora e para cima), para a luz não inverter quando se olha por trás.
function planosCruzados(n, largura, altura, yBase, opc = {}) {
  const pos = [], nor = [], uv = [], ind = [];
  const inclinado = opc.inclinado || 0;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI + (opc.giro || 0), ca = Math.cos(a), sa = Math.sin(a);
    const b = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const lx = (u - 0.5) * largura, y = yBase + v * altura;
      const fora = inclinado * (v - 0.5) * altura;                       // inclina o plano para dar volume
      pos.push(ca * lx - sa * fora, y, sa * lx + ca * fora);
      const nx = ca * lx * 0.7, nz = sa * lx * 0.7, ny = opc.normalCima ?? (0.5 + v * 0.8);
      const m = Math.hypot(nx, ny, nz) || 1; nor.push(nx / m, ny / m, nz / m);
      uv.push(u, v);
    }
    ind.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  return g;
}

// pedra com forma irregular (esfera amassada por ondas)
function geoPedra(seed = 1, det = 2) {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.16 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.7 + seed * 2) + 0.1 * Math.sin(v.y * 5.3 + seed * 3) + 0.07 * Math.sin((v.x + v.z) * 7.1);
    v.multiplyScalar(k); v.y *= 0.66;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  // cantos macios: junta as normais dos pontos que estão no mesmo lugar e guarda um pouco da quina
  const nor = g.attributes.normal, soma = new Map(), ch = i => Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500);
  for (let i = 0; i < p.count; i++) { const k = ch(i), a = soma.get(k) || [0, 0, 0]; a[0] += nor.getX(i); a[1] += nor.getY(i); a[2] += nor.getZ(i); soma.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = soma.get(ch(i)), L = Math.hypot(...a) || 1; v.set(a[0] / L * 0.72 + nor.getX(i) * 0.28, a[1] / L * 0.72 + nor.getY(i) * 0.28, a[2] / L * 0.72 + nor.getZ(i) * 0.28).normalize(); nor.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

export function criarMundo(cena, fase, qualidade) {
  const D = DESENHOS[fase.numero] || DESENHO_FASE1;
  const cen = fase.cenario, mata = cen.mata || {};
  const mun = municaoDaFase(fase.numero);
  const mundo = {
    formas: D.formas, obstaculos: [], caixas: [], arvoresFogo: [], bolas: [], chamas: [], raios: [],
    desenho: D, arena: D.arena, objetos: new THREE.Group(),
  };
  cena.add(mundo.objetos);
  carregarPinturas(!!cen.neve);

  // distância (com sinal) até a área andável: < 0 = dentro
  mundo.distCaminho = (x, z) => {
    let m = Infinity;
    for (const f of mundo.formas) { pontoNoSegmento(x, z, f, _q); const d = Math.hypot(x - _q.x, z - _q.z) - f.r; if (d < m) m = d; }
    return m;
  };

  // quem voa ou é grande demais para o "limitar" também não entra em pedra, tronco nem jipe: escorrega em volta.
  // yBase é a altura da parte de baixo do corpo: por cima da pedra ele passa livre.
  mundo.desviar = (p, raio, yBase) => {
    for (const o of mundo.obstaculos) {
      if (!o.ativo || o.t !== 'c') continue;
      let r = o.r;
      if (o.pedra) { const k = (Math.max(yBase, o.r * 0.4) - o.r * 0.4) / (o.r * 1.5); if (k >= 1) continue; r = o.r * 1.12 * Math.sqrt(1 - k * k); }
      else if (yBase > (o.alt || 9)) continue;
      const dx = p.x - o.ax, dz = p.z - o.az, d = Math.hypot(dx, dz) || 0.001, falta = r + raio - d;
      if (falta <= 0) continue;
      const lado = Math.sign(dx + dz) || 1; p.x += dx / d * falta - dz / d * falta * 0.25 * lado; p.z += dz / d * falta + dx / d * falta * 0.25 * lado;
    }
  };

  // mantém um corpo de raio "e" dentro dos caminhos e fora dos obstáculos
  mundo.limitar = (p, e) => {
    prenderNaArea(p, e);
    for (const o of mundo.obstaculos) {
      if (!o.ativo) continue;
      pontoNoSegmento(p.x, p.z, o, _q);
      const min = o.r + e;
      const dx = p.x - _q.x, dz = p.z - _q.z, d = Math.hypot(dx, dz);
      if (d >= min) continue;
      if (o.t === 's' && _q.t > 0.001 && _q.t < 0.999) {
        // tronco caído: empurra para o lado de onde o corpo veio
        const sx = o.bx - o.ax, sz = o.bz - o.az, L = Math.hypot(sx, sz);
        const nx = -sz / L, nz = sx / L;
        const lado = Math.sign(dx * nx + dz * nz) || 1;
        p.x = _q.x + nx * lado * min; p.z = _q.z + nz * lado * min;
      } else if (d > 1e-4) {
        p.x = _q.x + dx / d * min; p.z = _q.z + dz / d * min;
      } else { p.x += min; }
    }
    prenderNaArea(p, e);
    return p;
  };
  function prenderNaArea(p, e) {
    let melhor = null, md = Infinity, mqx = 0, mqz = 0, mdist = 0;
    for (const f of mundo.formas) {
      pontoNoSegmento(p.x, p.z, f, _q);
      const dist = Math.hypot(p.x - _q.x, p.z - _q.z);
      const d = dist - f.r;
      if (d <= -e) return;
      if (d < md) { md = d; melhor = f; mqx = _q.x; mqz = _q.z; mdist = dist; }
    }
    if (!melhor || mdist < 1e-5) return;
    const k = (melhor.r - e) / mdist;
    p.x = mqx + (p.x - mqx) * k; p.z = mqz + (p.z - mqz) * k;
  }

  let semente = 7;
  const rnd = () => { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; };
  // trilho de trem e riacho (só nas fases que têm): o chão fica plano debaixo do trilho e afunda no leito do riacho
  const trilhos = (D.trilhos || []).map(t => ({ ax: t.de.x, az: t.de.z, bx: t.ate.x, bz: t.ate.z }));
  const distTrilho = (x, z) => { let m = Infinity; for (const t of trilhos) { pontoNoSegmento(x, z, t, _q); m = Math.min(m, Math.hypot(x - _q.x, z - _q.z)); } return m; };
  const leito = [];
  if (D.riacho) {
    const P = D.riacho.pontos.map(p => new THREE.Vector3(p[0], 0, p[1]));
    const curva = new THREE.CatmullRomCurve3(P, false, 'catmullrom', 0.5).getPoints(36);
    for (let i = 0; i < curva.length - 1; i++) leito.push({ ax: curva[i].x, az: curva[i].z, bx: curva[i + 1].x, bz: curva[i + 1].z });
  }
  // riacho que corta o caminho de lado a lado: o chão afunda também na estrada e só dá para atravessar pela ponte
  const corta = !!(D.riacho && D.riacho.corta), margem = corta ? D.riacho.ponte.comp / 2 - 0.4 : 6.5;
  const distRiacho = (x, z) => { let m = Infinity; for (const t of leito) { pontoNoSegmento(x, z, t, _q); m = Math.min(m, Math.hypot(x - _q.x, z - _q.z)); } return m; };
  // distância até o terreno plano (caminho ou faixa do trilho)
  const distPlano = (x, z, d) => trilhos.length ? Math.min(d, distTrilho(x, z) - 1.7) : d;
  const alturaChao = (x, z, d) => {
    const dp = distPlano(x, z, d);
    let h = dp > 1.5 ? Math.min(2.5, (dp - 1.5) * 0.12) * (0.6 + 0.4 * Math.sin(x * 0.2 + z * 0.17)) : 0;
    if (leito.length && (corta || d > 0.2)) {
      const dr = distRiacho(x, z);
      if (dr < margem) { const k = THREE.MathUtils.smoothstep(margem - dr, 0, margem * 0.62) * (corta ? 1 : Math.min(1, (d - 0.2) / 1.6)); h += ((corta ? -1.2 : -0.85) - h) * k; }
    }
    return h;
  };

  // ---------------- céu: cúpula com degradê, sol e nuvens (acompanha a câmera)
  const ceu = new THREE.Group(); mundo.ceu = ceu; mundo.objetos.add(ceu);
  ceu.rotation.y = (cen.luz && cen.luz.giro) || 0;          // o sol do céu acompanha a direção da luz da fase
  {
    const g = new THREE.SphereGeometry(135, 24, 14);
    const corAlto = new THREE.Color(cen.ceu).lerp(new THREE.Color(0x2a6fc4), 0.6), corMeio = new THREE.Color(cen.ceu).lerp(new THREE.Color(0xffffff), 0.25);
    const corHor = new THREE.Color(cen.ceu).lerp(new THREE.Color(0xfff6e6), 0.72);
    const cores = new Float32Array(g.attributes.position.count * 3), t = new THREE.Color();
    for (let i = 0; i < g.attributes.position.count; i++) {
      const k = THREE.MathUtils.clamp(g.attributes.position.getY(i) / 135, 0, 1);
      if (k < 0.25) t.copy(corHor).lerp(corMeio, k / 0.25); else t.copy(corMeio).lerp(corAlto, Math.pow((k - 0.25) / 0.75, 0.7));
      cores[i * 3] = t.r; cores[i * 3 + 1] = t.g; cores[i * 3 + 2] = t.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    const cupula = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
    cupula.renderOrder = -10; ceu.add(cupula); mundo.cupula = cupula;
    mundo.corHorizonte = corHor.clone().lerp(new THREE.Color(cen.nevoa), 0.35);
    const mSol = new THREE.SpriteMaterial({ map: texturaBola(), color: 0xfff1c8, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const sol = new THREE.Sprite(mSol); sol.position.set(48, 62, 30).normalize().multiplyScalar(125); sol.scale.setScalar(15); sol.renderOrder = -9; ceu.add(sol);
    const halo = new THREE.Sprite(mSol.clone()); halo.material.opacity = 0.3; halo.position.copy(sol.position); halo.scale.setScalar(80); halo.renderOrder = -9; ceu.add(halo);
    const mNuvem = new THREE.SpriteMaterial({ map: tex.nuvem(), fog: false, depthWrite: false, transparent: true, opacity: 0.92, toneMapped: false });
    for (let i = 0; i < qualidade.nuvens; i++) {
      const n = new THREE.Sprite(mNuvem), a = rnd() * 6.28, y = 24 + rnd() * 46;
      n.position.set(Math.cos(a) * 118, y, Math.sin(a) * 118);
      const l = 46 + rnd() * 52; n.scale.set(l, l * 0.42, 1); n.renderOrder = -8; ceu.add(n);
    }
    mundo.horizonteMata = mataDoHorizonte(cena, { neve: !!cen.neve, tom: mata.tom }); ceu.add(mundo.horizonteMata);
    // céu pintado: quando carrega, entra no lugar do céu desenhado (o sol da foto já está na direção da luz do jogo)
    if (cen.ceuFoto) {
      mundo.corHorizonte = new THREE.Color(cen.ceuFoto.horizonte);
      ceuPintado(t => {
        if (!ceu.parent) return;                                  // a fase já foi trocada
        const foto = malhaCeu(t, cen.ceuFoto.tom ?? 0xffffff);
        for (const o of [...ceu.children]) if (o !== sol && o !== halo && o !== mundo.horizonteMata) ceu.remove(o);
        ceu.add(foto); mundo.cupula = foto;
        if (mundo.aoTrocarCeu) mundo.aoTrocarCeu();
      });
    }
  }

  // ---------------- chão: capim e terra de verdade (duas texturas misturadas pela máscara do caminho)
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const f of D.formas) { x0 = Math.min(x0, f.ax - f.r, f.bx - f.r); x1 = Math.max(x1, f.ax + f.r, f.bx + f.r); z0 = Math.min(z0, f.az - f.r, f.bz - f.r); z1 = Math.max(z1, f.az + f.r, f.bz + f.r); }
  const W = Math.max(130, x1 - x0 + 90), H = z1 - z0 + 84, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const chaoGeo = new THREE.PlaneGeometry(W, H, Math.round(qualidade.chaoSeg[0] * W / 130), Math.round(qualidade.chaoSeg[1] * H / 290));
  chaoGeo.rotateX(-Math.PI / 2);
  chaoGeo.translate(cx, 0, cz);
  const cores = new Float32Array(chaoGeo.attributes.position.count * 3);
  const pos = chaoGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const d = mundo.distCaminho(x, z);
    const dt = trilhos.length ? Math.min(d, distTrilho(x, z) - 1.5) : d;                             // a faixa do trilho também é de terra e brita
    cores[i * 3] = THREE.MathUtils.clamp(0.5 - dt / 2.0, 0, 1);                                     // r = quanto é caminho
    cores[i * 3 + 1] = 0.92 + (Math.sin(x * 0.31) * Math.cos(z * 0.27) + Math.sin(x * 0.11 + z * 0.13)) * 0.09;   // g = claro/escuro
    cores[i * 3 + 2] = THREE.MathUtils.clamp(1 - Math.abs(d) / 1.2, 0, 1);                           // b = beirada do caminho
    pos.setY(i, alturaChao(x, z, d));
  }
  chaoGeo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  chaoGeo.computeVertexNormals();
  const tGrama = cen.neve ? tex.neve() : tex.grama(), tTerra = cen.neve ? tex.nevePisada() : tex.terra();
  tGrama.repeat.set(W / 5.5, H / 5.5); tGrama.anisotropy = tTerra.anisotropy = qualidade.anisotropia;
  const mChao = new THREE.MeshLambertMaterial({ vertexColors: true, map: tGrama, color: cen.tomChao ?? 0xffffff });
  mChao.onBeforeCompile = sh => {
    sh.uniforms.mapaTerra = { value: tTerra };
    sh.uniforms.fatorLonge = { value: cen.neve ? new THREE.Vector2(0.8, 0.24) : new THREE.Vector2(0.62, 2.1) };
    sh.fragmentShader = '#define TERRA_CLARA ' + (cen.neve ? '0.42' : '2.4') + '\n#define TERRA_LUZ ' + (cen.neve ? '1.0' : '1.3') + '\nuniform sampler2D mapaTerra;\nuniform vec2 fatorLonge;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace('#include <map_fragment>', `
        vec4 corGrama = texture2D( map, vMapUv );
        vec4 corLonge = texture2D( map, vMapUv * 0.19 );                 // amostra grande: quebra a repetição do capim
        corGrama.rgb *= fatorLonge.x + corLonge.g * fatorLonge.y;
        vec4 corTerra = texture2D( mapaTerra, vMapUv * 1.25 );
        corTerra.rgb *= 0.72 + texture2D( mapaTerra, vMapUv * 0.23 ).g * TERRA_CLARA;
        float caminho = smoothstep( 0.36, 0.64, vColor.r + ( corGrama.g - 0.16 ) * - 0.9 );
        diffuseColor *= mix( corGrama * vec4( vec3( 1.3 ), 1.0 ), vec4( pow( corTerra.rgb, vec3( 0.86 ) ) * TERRA_LUZ, 1.0 ), caminho );
        diffuseColor.rgb *= vColor.g * ( 1.0 - vColor.b * 0.16 );`);
  };
  mChao.customProgramCacheKey = () => 'chaoPintado' + !!cen.neve;
  mundo.matChao = mChao;
  const chao = new THREE.Mesh(chaoGeo, mChao);
  chao.receiveShadow = true;
  mundo.objetos.add(chao);
  mundo.limites = { x0, x1, z0, z1 };

  // ---------------- árvores que caem: lista primeiro, para reservar o espaço delas
  const arvFogoDef = [
    ...D.bifurcacao.arvores.map(a => ({ ...a, bloqueia: true })),
    ...D.arvoresDecorativas.map(a => ({ ...a, bloqueia: false })),
  ];
  const COMP = 12.6;
  for (const a of arvFogoDef) { a.bx = a.x + Math.cos(a.ang) * COMP; a.bz = a.z - Math.sin(a.ang) * COMP; }
  const pertoDeTunel = (px, pz, folga) => (D.tuneis || []).some(T => { pontoNoSegmento(px, pz, T, _q); return Math.hypot(px - _q.x, pz - _q.z) < T.r + folga; });
  const pertoDaQueda = (px, pz) => arvFogoDef.some(a => {
    pontoNoSegmento(px, pz, { ax: a.x, az: a.z, bx: a.bx, bz: a.bz }, _q);
    return Math.hypot(px - _q.x, pz - _q.z) < 2.6;
  }) || (trilhos.length && distTrilho(px, pz) < 2.3) || (leito.length && distRiacho(px, pz) < (corta ? margem + 0.8 : 3.4))
    || (D.vagao && Math.hypot(px - D.vagao.x, pz - D.vagao.z) < 5);

  // ---------------- árvores (instanciadas e separadas em faixas: o que está longe não é desenhado)
  const pontos = [];
  const passo = qualidade.passoArvore;
  const borda = qualidade.faixaArvore + 8;
  for (let x = x0 - borda; x <= x1 + borda; x += passo) {
    for (let z = z0 - borda; z <= z1 + borda; z += passo) {
      const px = x + (rnd() - 0.5) * passo * 0.9, pz = z + (rnd() - 0.5) * passo * 0.9;
      const d = mundo.distCaminho(px, pz);
      if (d < 1.9 || d > qualidade.faixaArvore) continue;
      if (rnd() > 1.1 - d / qualidade.faixaArvore * 0.5) continue;
      if (pertoDaQueda(px, pz) || pertoDeTunel(px, pz, 3.6)) continue;
      pontos.push({ x: px, z: pz, y: alturaChao(px, pz, d) - 0.15, h: 0.85 + rnd() * 0.7, tipo: rnd() < (mata.pinho ?? 0.58) ? 0 : 1, cor: rnd() });
    }
  }
  const tCasca = tex.casca();
  const mTronco = new THREE.MeshLambertMaterial({ map: tCasca });
  const folhaArv = cen.neve ? 'arvores_neve' : 'arvores';
  const mArvore = materialFolhas(folhaArv, { vento: 0.016 });
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v4 = new THREE.Vector3(), e4 = new THREE.Vector3();
  const cor = new THREE.Color();
  function instanciar(geo, material, lista, corFn, opc = {}) {
    if (!lista.length) return null;
    const im = new THREE.InstancedMesh(geo, material, lista.length);
    lista.forEach((p, i) => {
      q4.setFromAxisAngle(v4.set(0, 1, 0), p.cor * 6.28);
      const sy = p.h * (opc.achatar ?? 1);
      m4.compose(e4.set(p.x, p.y ?? 0, p.z), q4, v4.set(p.h * (opc.largo ?? 1), sy, p.h * (opc.largo ?? 1)));
      im.setMatrixAt(i, m4);
      if (corFn) im.setColorAt(i, corFn(p));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.castShadow = !!opc.sombra; im.receiveShadow = !!opc.recebe;
    im.computeBoundingSphere();
    mundo.objetos.add(im);
    return im;
  }
  // a cor de cada árvore só clareia ou escurece um pouco a textura (umas mais secas, outras mais novas)
  const tm = mata.tom || [1, 1, 1], tc = mata.capim || [1, 1, 1];           // cada fase tem a sua mata: mais verde, mais seca...
  const tom = p => cor.setRGB((0.92 + p.cor * 0.26) * tm[0], (0.94 + ((p.cor * 7) % 1) * 0.2) * tm[1], (0.88 + ((p.cor * 3) % 1) * 0.2) * tm[2]);
  const FAIXA = 45;
  const faixas = new Map();
  for (const p of pontos) { const k = Math.floor((30 - p.z) / FAIXA); if (!faixas.has(k)) faixas.set(k, []); faixas.get(k).push(p); }
  // gerador separado só para os enfeites: a posição das coisas que valem no jogo não muda
  let sem2 = 4711; const enf = () => { sem2 = (sem2 * 16807) % 2147483647; return (sem2 - 1) / 2147483646; };
  const ALT = [10.2, 12.4, 9.4, 9.8];                                     // altura de cada tipo: abeto, pinheiro, copada, bétula
  for (const lista of faixas.values()) {
    mundo.objetos.add(plantar(mArvore, folhaArv, lista.map(p => {
      const peca = p.tipo === 0 ? (enf() < 0.62 ? 0 : 1) : (enf() < 0.66 ? 2 : 3);
      return { x: p.x, y: p.y - 0.1, z: p.z, alt: ALT[peca] * (0.72 + p.h * 0.32), peca, cor: tom(p).clone(), espelho: enf() < 0.5, largo: 0.94 + enf() * 0.2 };
    }), true));
  }
  mundo.qtdArvores = pontos.length;

  // ---------------- capim, moitas e flores na beira do caminho
  {
    const capim = [], moitas = [], flores = [];
    let tent = 0;
    const qtdCapim = cen.neve ? Math.round(qualidade.grama * 0.28) : qualidade.grama;
    while (capim.length < qtdCapim && tent++ < qtdCapim * 12) {
      const f = D.formas[(rnd() * D.formas.length) | 0], t = rnd(), a = rnd() * 6.28;
      const r = f.r - 1.1 + rnd() * 7.5;
      const px = f.ax + (f.bx - f.ax) * t + Math.cos(a) * r, pz = f.az + (f.bz - f.az) * t + Math.sin(a) * r;
      const d = mundo.distCaminho(px, pz);
      if (d < -0.9 || d > 6.5) continue;
      if ((trilhos.length && distTrilho(px, pz) < 1.5) || (leito.length && distRiacho(px, pz) < (corta ? margem : 2.6))) continue;
      const y = alturaChao(px, pz, d);
      capim.push({ x: px, z: pz, y, h: 0.7 + rnd() * 1.1, cor: rnd() });
      if (d > 0.9 && rnd() < 0.085) moitas.push({ x: px + 0.6, z: pz - 0.4, y, h: 0.6 + rnd() * 0.7, cor: rnd() });
      if (!cen.neve && d > -0.4 && rnd() < 0.05) flores.push({ x: px + 0.3, z: pz + 0.3, y: y + 0.3, h: 0.8 + rnd() * 0.6, cor: rnd() });
    }
    const mPlanta = materialFolhas('plantas', { vento: 0.05, corte: 0.36, neve: cen.neve ? 0.85 : 0 });
    const FG = 45, fg = new Map(), por = p => { const k = Math.floor((30 - p.z) / FG); if (!fg.has(k)) fg.set(k, []); fg.get(k).push(p); };
    const corCapim = p => cor.setRGB((0.95 + p.cor * 0.3) * tc[0], (0.95 + p.cor * 0.24) * tc[1], (0.9 + p.cor * 0.22) * tc[2]).clone();
    for (const p of capim) {
      const s = enf(), d = mundo.distCaminho(p.x, p.z), fora = d > 0.7;
      let peca = s < 0.5 ? 0 : 1, alt = peca ? 0.24 + p.h * 0.2 : 0.3 + p.h * 0.3;
      if (fora && s > 0.8 && s < 0.9) { peca = 2; alt = 0.6 + p.h * 0.35; }                       // samambaia
      else if (fora && s > 0.985) { peca = 8; alt = 0.24 + p.h * 0.12; }                          // cogumelos
      else if (fora && d > 1.6 && s > 0.955) { peca = 5; alt = 1.1 + p.h * 0.9; }                 // muda de pinheiro
      if (!fora) alt *= 0.62;                                                                    // dentro do caminho o capim é baixo: não tapa a visão
      por({ x: p.x, z: p.z, y: p.y - 0.03, alt, peca, cor: corCapim(p), espelho: enf() < 0.5 });
    }
    for (const p of moitas) { const peca = p.cor < 0.55 ? 3 : 4; por({ x: p.x, z: p.z, y: p.y - 0.08, alt: (peca === 3 ? 1.35 : 1.0) * (0.45 + p.h * 0.6), peca, cor: corCapim(p), espelho: enf() < 0.5 }); }
    for (const p of flores) por({ x: p.x, z: p.z, y: p.y - 0.33, alt: 0.3 + p.h * 0.2, peca: p.cor < 0.55 ? 6 : 7, cor: new THREE.Color(1.1, 1.1, 1.1), espelho: enf() < 0.5 });
    for (const lista of fg.values()) mundo.objetos.add(plantar(mPlanta, 'plantas', lista, false));
  }

  // pedras na beira do caminho (enfeite) e pedras de proteção (bloqueiam)
  const pedrasEnfeite = [];
  for (let i = 0; i < 90; i++) {
    const f = D.formas[(rnd() * D.formas.length) | 0];
    const t = rnd(), a = rnd() * 6.28;
    const bx = f.ax + (f.bx - f.ax) * t, bz = f.az + (f.bz - f.az) * t;
    const r = f.r + 0.6 + rnd() * 1.5;
    const px = bx + Math.cos(a) * r, pz = bz + Math.sin(a) * r;
    if (mundo.distCaminho(px, pz) < 0.4 || pertoDaQueda(px, pz)) continue;
    pedrasEnfeite.push({ x: px, z: pz, y: 0.05, h: 0.3 + rnd() * 0.6, cor: rnd() });
  }
  const gPedra = geoPedra(1.7);
  const tPedra = tex.pedra();
  const mPedra = materialPedra(!!cen.neve), mPedraGrande = materialPedra(!!cen.neve, { escala: 0.55 });
  instanciar(gPedra, mPedra, pedrasEnfeite, p => cor.setRGB(0.92 + p.cor * 0.3, 0.92 + p.cor * 0.3, 0.92 + p.cor * 0.28), { sombra: true, recebe: true });
  D.pedras.forEach((p, i) => {
    const m = new THREE.Mesh(geoPedra(3 + i * 2.3, 6), mPedraGrande);
    m.position.set(p.x, p.r * 0.4, p.z); m.scale.set(p.r * 1.15, p.r * 1.5, p.r * 1.15); m.rotation.y = p.x;
    m.castShadow = true; m.receiveShadow = true;
    mundo.objetos.add(m);
    mundo.obstaculos.push({ t: 'c', ax: p.x, az: p.z, bx: p.x, bz: p.z, r: p.r, ativo: true, pedra: true });
  });

  // ---------------- árvores grossas e velhas: ficam dentro do caminho, dá para dar a volta nelas e os tiros param no tronco
  mundo.troncos = [];
  if ((D.arvoresGrossas || []).length) {
    const mCopaG = new THREE.MeshLambertMaterial({ map: texturaFolha(folhaArv), alphaTest: 0.42 }); mCopaG.color.setRGB(tm[0], tm[1], tm[2]);
    const gCopaG = recortarUV(planosCruzados(Math.max(4, qualidade.planosArvore + 1), 11.5, 8.6, 4.6, { inclinado: 0.1 }), folhaArv, 2, 0.3);
    const esticar = (g, kx, ky) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * kx, u.getY(i) * ky); return g; };
    D.arvoresGrossas.forEach((a, i) => {
      const r = a.r || 0.62, alt = 7.4 + (i % 3) * 0.5;
      const g = new THREE.Group(); g.position.set(a.x, 0, a.z); g.rotation.y = i * 1.7;
      const tronco = new THREE.Mesh(esticar(new THREE.CylinderGeometry(r * 0.72, r, alt, 12, 1, true), 2, 4), mTronco); tronco.position.y = alt / 2;
      const raiz = new THREE.Mesh(esticar(new THREE.CylinderGeometry(r * 0.98, r * 1.8, 1.0, 12, 1, true), 2, 0.6), mTronco); raiz.position.y = 0.45;
      const copa = new THREE.Mesh(gCopaG, mCopaG); copa.scale.setScalar(0.92 + (i % 4) * 0.06);
      for (let k = 0; k < 3; k++) {                                   // galhos grossos saindo do tronco
        const galho = new THREE.Mesh(esticar(new THREE.CylinderGeometry(0.09, 0.2, 3.2, 6, 1, true), 1, 2), mTronco);
        const ang = k * 2.1 + i; galho.position.set(Math.cos(ang) * 1.1, alt - 1.4 + k * 0.5, Math.sin(ang) * 1.1);
        galho.rotation.set(Math.sin(ang) * 0.95, 0, -Math.cos(ang) * 0.95); g.add(galho);
      }
      tronco.castShadow = raiz.castShadow = copa.castShadow = true; tronco.receiveShadow = true;
      g.add(tronco, raiz, copa);
      mundo.objetos.add(g);
      mundo.obstaculos.push({ t: 'c', ax: a.x, az: a.z, bx: a.x, bz: a.z, r: r + 0.12, ativo: true, alt });
      mundo.troncos.push({ x: a.x, z: a.z, r, alt });
    });
  }

  // ---------------- jipes capotados: barreira de verdade (ninguém atravessa) e abrigo contra os tiros
  mundo.jipes = [];
  for (const jp of D.jipes || []) {
    const ang = jp.ang || 0, g = criarJipeCapotado();
    g.position.set(jp.x, 0, jp.z); g.rotation.y = ang; mundo.objetos.add(g);
    for (const zl of [-1.5, -0.15, 1.2]) {                        // três círculos ao longo do comprimento do jipe
      const x = jp.x + Math.sin(ang) * zl, z = jp.z + Math.cos(ang) * zl;
      mundo.obstaculos.push({ t: 'c', ax: x, az: z, bx: x, bz: z, r: 1.04, ativo: true, alt: 1.3 });
      mundo.troncos.push({ x, z, r: 1.0, alt: 1.3, metal: true });
    }
    mundo.jipes.push({ x: jp.x, z: jp.z, ang, g });
  }

  // ---------------- árvores que pegam fogo (pinheiros iguais aos outros, mas cada um com a sua cor para queimar)
  // Na tempestade quem derruba a árvore é um raio (o fogo dura pouco, por causa da chuva); na neve nada pega fogo.
  const porRaio = D.bifurcacao.tipo === 'raio' || !!cen.neve, semFogo = !!cen.neve;
  function criarArvoreFogo(a) {
    const g = new THREE.Group(); g.position.set(a.x, 0, a.z);
    const giro = new THREE.Group(); g.add(giro);      // gira para cair
    const tMat = new THREE.MeshLambertMaterial({ map: tex.cascaPinho() });
    const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.5, 7.4, 9, 1, true), tMat);
    tronco.position.y = 3.7;
    const fMat = new THREE.MeshLambertMaterial({ map: texturaFolha(folhaArv), alphaTest: 0.42, color: 0xffffff, emissive: 0x000000 });
    const copa = new THREE.Mesh(recortarUV(planosCruzados(4, 6.6, 12.2, 0), folhaArv, 0), fMat);
    tronco.castShadow = copa.castShadow = true;
    giro.add(tronco, copa);
    mundo.objetos.add(g);
    const marca = new THREE.Mesh(new THREE.CircleGeometry(2.8, 18), new THREE.MeshBasicMaterial({ color: 0x120d09, transparent: true, opacity: 0, depthWrite: false }));
    marca.rotation.x = -Math.PI / 2; marca.position.set(a.x, 0.04, a.z); mundo.objetos.add(marca);
    const arv = {
      g, giro, fMat, tMat, marca, x: a.x, z: a.z, ang: a.ang, bloqueia: a.bloqueia, estado: 'em pe', t: 0, gatilhoZ: a.gatilhoZ,
      obst: { t: 's', ax: a.x, az: a.z, bx: a.bx, bz: a.bz, r: 0.85, ativo: false }, ramo: a.ramo, msg: a.msg, rangeu: false,
    };
    mundo.obstaculos.push(arv.obst);
    mundo.arvoresFogo.push(arv);
    return arv;
  }
  const todas = arvFogoDef.map(criarArvoreFogo);
  mundo.arvoresBifurcacao = todas.filter(a => a.bloqueia);

  // escolhe qual ramo será fechado nesta tentativa (nunca os dois)
  mundo.sortearRamo = () => { mundo.ramoFechado = mundo.arvoresBifurcacao[Math.random() < 0.5 ? 0 : 1]; };
  mundo.sortearRamo();

  // partida retomada: a árvore que já tinha caído antes do checkpoint aparece caída e queimada
  function cairJa(a) {
    a.estado = 'caida'; a.t = 60; a.rangeu = true;
    a.g.rotation.y = a.ang; a.giro.rotation.z = -(Math.PI / 2 - 0.05);
    a.obst.ativo = a.bloqueia;
    a.semFogo = semFogo; a.fogoBreve = porRaio && !semFogo;
    if (semFogo) return;                                          // na neve a árvore cai inteira, sem queimar
    a.fMat.color.set(0x24201c); a.fMat.emissive.set(0x000000); a.tMat.color.set(0x1c1612);
    a.marca.material.opacity = 0.55;
  }
  mundo.restaurar = (ramo, z) => {
    const a0 = mundo.arvoresBifurcacao.find(a => a.ramo === ramo);
    if (a0) mundo.ramoFechado = a0;
    if (z < D.bifurcacao.gatilhoZ) { mundo.bifDisparada = true; cairJa(mundo.ramoFechado); }
    for (const a of mundo.arvoresFogo) if (!a.bloqueia && z < a.gatilhoZ) cairJa(a);
  };

  // luz do fogo (uma só, vai para onde está queimando)
  const luzFogo = new THREE.PointLight(0xff8a30, 0, 38, 1.6);
  luzFogo.position.set(0, -50, 0); mundo.objetos.add(luzFogo); mundo.luzFogo = luzFogo;

  const texBola = texturaBola(), texCh = texturaChama();
  const mats = {
    fogo: new THREE.SpriteMaterial({ map: texCh, color: 0xffffff, depthWrite: false, transparent: true, toneMapped: false }),   // cor da própria textura: aparece laranja até contra o céu claro
    brasa: new THREE.SpriteMaterial({ map: texBola, color: 0xffd060, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    fumaca: new THREE.SpriteMaterial({ map: texBola, color: 0x55524e, depthWrite: false, transparent: true, opacity: 0.24 }),
    poeira: new THREE.SpriteMaterial({ map: texBola, color: 0xb59a78, depthWrite: false, transparent: true, opacity: 0.4 }),
    neve: new THREE.SpriteMaterial({ map: texBola, color: 0xf2f6ff, depthWrite: false, transparent: true, opacity: 0.55 }),
  };
  const mBolaBrilho = new THREE.SpriteMaterial({ map: texBola, color: 0xff6a10, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false });

  function soltarChama(x, y, z, tam, vida, tipo = 'fogo') {
    if (tipo === true) tipo = 'fumaca'; else if (tipo === false) tipo = 'fogo';
    let ch = mundo.chamas.find(k => !k.ativa);
    if (!ch) {
      if (mundo.chamas.length >= qualidade.maxChamas) return;
      ch = { s: new THREE.Sprite(mats[tipo]), ativa: false };
      mundo.objetos.add(ch.s); mundo.chamas.push(ch);
    }
    ch.s.material = mats[tipo]; ch.tipo = tipo;
    ch.ativa = true; ch.t = 0; ch.vida = vida; ch.tam = tam; ch.s.visible = true;
    ch.s.position.set(x, y, z);
    ch.vy = tipo === 'fogo' ? 2.8 : tipo === 'brasa' ? 4 + Math.random() * 3 : tipo === 'poeira' || tipo === 'neve' ? 0.8 : 1.7;
    ch.vx = tipo === 'brasa' || tipo === 'poeira' || tipo === 'neve' ? (Math.random() - 0.5) * 4 : (Math.random() - 0.5) * 0.5;
    ch.vz = tipo === 'brasa' || tipo === 'poeira' || tipo === 'neve' ? (Math.random() - 0.5) * 4 : (Math.random() - 0.5) * 0.5;
  }
  mundo.soltarChama = soltarChama;

  function lancarBola(arv) {
    arv.estado = 'mirada';
    const alvo = new THREE.Vector3(arv.x, 8.5, arv.z);
    const de = new THREE.Vector3(arv.x * 0.3, 40, arv.z - 72);       // vem do céu, lá da frente
    const bola = new THREE.Group();
    const nucleo = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff8a1e, fog: false, toneMapped: false }));
    const brilho = new THREE.Sprite(mBolaBrilho); brilho.scale.setScalar(11);
    bola.add(nucleo, brilho);
    bola.position.copy(de);
    mundo.objetos.add(bola);
    mundo.bolas.push({ bola, de, alvo, t: 0, dur: 2.3, arv, rastro: 0 });
    tocar.bolaFogo(2.3);
    if (mundo.aoLancarBola) mundo.aoLancarBola(arv);
  }

  // raio: cai do céu direto na árvore. Um clarão só, que apaga em meio segundo (sem pisca-pisca).
  function lancarRaio(arv, jog) {
    const topo = new THREE.Vector3(arv.x, 9.5, arv.z);
    const de = new THREE.Vector3(arv.x + (Math.random() - 0.5) * 34, 80, arv.z - 18 - Math.random() * 26);
    const m = new THREE.Mesh(geoRaio(de, topo, 1 + (Math.random() * 900 | 0)), new THREE.MeshBasicMaterial({ color: 0xeef4ff, transparent: true, opacity: 1, fog: false, toneMapped: false, depthWrite: false }));
    m.frustumCulled = false; m.renderOrder = 6; mundo.objetos.add(m);
    const brilho = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBola, color: 0xcfe0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false }));
    brilho.position.copy(topo); brilho.scale.setScalar(17); mundo.objetos.add(brilho);
    mundo.raios.push({ m, brilho, t: 0 });
    arv.estado = 'queimando'; arv.t = 0; arv.semFogo = semFogo; arv.fogoBreve = !semFogo;
    const d = Math.hypot(arv.x - jog.x, arv.z - jog.z);
    tocar.raio(d);
    for (let n = 0; n < 12; n++) soltarChama(arv.x + (Math.random() - 0.5) * 3.4, 6 + Math.random() * 5, arv.z + (Math.random() - 0.5) * 3.4, 2.6, 0.9, semFogo ? (n % 2 ? 'neve' : 'poeira') : n % 3 ? 'fogo' : 'brasa');
    if (mundo.aoCairRaio) mundo.aoCairRaio(arv, d);
  }
  const lancar = porRaio ? lancarRaio : lancarBola;

  // ---------------- caixotes de munição (cada um só pode ser pego uma vez por tentativa da fase)
  const texAK = tex.caixote('AK', '#e9c22e'), texCan = tex.caixote('CANHÃO', '#e2762f');
  const gCaixa = new THREE.BoxGeometry(0.95, 0.58, 0.62);
  const mAnel = new THREE.MeshBasicMaterial({ color: 0xffee88, transparent: true, opacity: 0.3, depthWrite: false });
  const gAnel = new THREE.RingGeometry(0.8, 1.02, 24); gAnel.rotateX(-Math.PI / 2);
  for (const cxa of D.caixas) {
    const g = new THREE.Group();
    const corpo = new THREE.Mesh(gCaixa, new THREE.MeshLambertMaterial({ map: cxa.tipo === 'ak' ? texAK : texCan }));
    corpo.position.y = 0.7; corpo.castShadow = true;
    const anel = new THREE.Mesh(gAnel, mAnel); anel.position.y = 0.05;
    // a caixa fica sempre onde dá para chegar: dentro do caminho, fora das pedras e longe de onde a árvore cai
    const p = { x: cxa.x, z: cxa.z };
    mundo.limitar(p, 1.1);
    for (const a of arvFogoDef) {
      if (!a.bloqueia) continue;
      pontoNoSegmento(p.x, p.z, { ax: a.x, az: a.z, bx: a.bx, bz: a.bz }, _q);
      const dx = p.x - _q.x, dz = p.z - _q.z, dd = Math.hypot(dx, dz);
      if (dd < 2.4) { const k = dd > 0.01 ? 2.4 / dd : 1; p.x = _q.x + (dd > 0.01 ? dx * k : 2.4); p.z = _q.z + dz * k; mundo.limitar(p, 1.1); }
    }
    g.add(corpo, anel); g.position.set(p.x, 0, p.z);
    mundo.objetos.add(g);
    mundo.caixas.push({ ...cxa, x: p.x, z: p.z, g, corpo, ativa: true, qtd: cxa.tipo === 'ak' ? mun.caixaAK : mun.caixaCanhao });
  }

  // ---------------- trilho de trem abandonado: dois trilhos de aço e os dormentes de madeira
  for (const t of trilhos) {
    const dx = t.bx - t.ax, dz = t.bz - t.az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ang = Math.atan2(ux, uz);
    const mx = (t.ax + t.bx) / 2, mz = (t.az + t.bz) / 2;
    const mAco = mat(0x6a5a50, { metal: 0.7, rugosidade: 0.45 });
    for (const lado of [-0.72, 0.72]) {
      const tr = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, L), mAco);
      tr.position.set(mx + uz * lado, 0.185, mz - ux * lado); tr.rotation.y = ang; tr.receiveShadow = true; mundo.objetos.add(tr);
    }
    const n = Math.floor(L / 0.78), mDor = new THREE.MeshLambertMaterial({ map: tex.madeira(), color: 0x7a6650 });
    const dor = new THREE.InstancedMesh(new THREE.BoxGeometry(2.35, 0.13, 0.26), mDor, n);
    for (let i = 0; i < n; i++) {
      const d = (i + 0.5) * L / n, torto = (rnd() - 0.5) * 0.09;
      q4.setFromAxisAngle(v4.set(0, 1, 0), ang + torto);
      m4.compose(e4.set(t.ax + ux * d, 0.065, t.az + uz * d), q4, v4.set(1, 1, 1)); dor.setMatrixAt(i, m4);
    }
    dor.receiveShadow = true; dor.computeBoundingSphere(); mundo.objetos.add(dor);
    mundo.angTrilho = ang;
  }
  // vagão velho parado no fim do trilho (fica fora do caminho, não bloqueia nada)
  if (D.vagao && trilhos.length) {
    const g = new THREE.Group(); g.position.set(D.vagao.x, 0, D.vagao.z); g.rotation.y = mundo.angTrilho;
    const mCx = new THREE.MeshStandardMaterial({ map: tex.madeira(), color: 0xa0503a, roughness: 0.9, metalness: 0 });
    const mFe = mat(0x2e2a28, { metal: 0.6, rugosidade: 0.6 });
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.4, 7.2), mCx); corpo.position.y = 2.15;
    const teto = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 7.5, 14, 1, false, -0.92, 1.84), mFe); teto.rotation.x = -Math.PI / 2; teto.position.y = 2.29;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 7.4), mFe); base.position.y = 0.88;
    const porta = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 2.0), new THREE.MeshStandardMaterial({ map: tex.madeira(), color: 0x7a3a2a, roughness: 0.95 })); porta.position.set(1.37, 2.05, 0.6);
    g.add(corpo, teto, base, porta);
    for (const z of [-2.5, 2.5]) for (const x of [-0.72, 0.72]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 14), mFe); r.rotation.z = Math.PI / 2; r.position.set(x, 0.66, z); g.add(r);
    }
    g.rotation.z = 0.045;                                      // meio tombado, de tanto tempo parado
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    mundo.objetos.add(g);
  }
  // riacho e pontilhão de madeira
  if (D.riacho) {
    const R = D.riacho, meia = R.largura / 2, pos = [], ind = [], ya = corta ? -0.5 : -0.3, nT = corta ? 22 : 12;
    leito.forEach((t, i) => {
      const dx = t.bx - t.ax, dz = t.bz - t.az, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      if (i === 0) pos.push(t.ax + nx * meia, ya, t.az + nz * meia, t.ax - nx * meia, ya, t.az - nz * meia);
      pos.push(t.bx + nx * meia, ya, t.bz + nz * meia, t.bx - nx * meia, ya, t.bz - nz * meia);
      const b = i * 2; ind.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    });
    const ga = new THREE.BufferGeometry(); ga.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ga.setIndex(ind); ga.computeVertexNormals();
    const agua = new THREE.Mesh(ga, materialAgua(0x4a9a9c));
    agua.receiveShadow = true; mundo.objetos.add(agua);
    const P = R.ponte, pl = Math.hypot(P.dx, P.dz), g = new THREE.Group();
    g.position.set(P.x, 0, P.z); g.rotation.y = Math.atan2(P.dx / pl, P.dz / pl);
    const mTab = new THREE.MeshLambertMaterial({ map: tex.madeira(), color: 0xb89a74 });
    for (let i = 0; i < nT; i++) {                              // tábuas do piso, uma a uma, um pouco tortas
      const tb = new THREE.Mesh(new THREE.BoxGeometry(P.largura, 0.1, P.comp / nT - 0.04), mTab);
      tb.position.set(0, 0.06 + (i % 3) * 0.008, -P.comp / 2 + (i + 0.5) * P.comp / nT); tb.rotation.y = ((i * 7) % 5 - 2) * 0.006; tb.receiveShadow = true; g.add(tb);
    }
    for (const lado of [-1, 1]) {                               // corrimão dos dois lados
      const x = lado * (P.largura / 2 - 0.12);
      for (let i = 0; i < 4; i++) { const po = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.16), mTab); po.position.set(x, 0.6, -P.comp / 2 + 0.3 + i * (P.comp - 0.6) / 3); po.castShadow = true; g.add(po); }
      for (const y of [0.62, 1.1]) { const vg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, P.comp), mTab); vg.position.set(x, y, 0); vg.castShadow = true; g.add(vg); }
    }
    if (corta) {                                                // ponte de verdade sobre a água: vigas por baixo e pilares fincados no leito
      const mVig = new THREE.MeshLambertMaterial({ map: tex.madeira(), color: 0x6f5b45 });
      for (const x of [-P.largura / 2 + 0.3, 0, P.largura / 2 - 0.3]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, P.comp + 0.6), mVig); v.position.set(x, -0.16, 0); g.add(v); }
      for (const z of [-P.comp * 0.24, P.comp * 0.24]) {
        for (const x of [-P.largura / 2 + 0.3, P.largura / 2 - 0.3]) { const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 1.6, 8), mVig); pl.position.set(x, -0.95, z); g.add(pl); }
        const tr = new THREE.Mesh(new THREE.BoxGeometry(P.largura - 0.2, 0.2, 0.2), mVig); tr.position.set(0, -0.42, z); g.add(tr);
      }
    }
    mundo.objetos.add(g);
  }

  // ---------------- lago congelado: placa de gelo lisa (em cima dela o jogador escorrega) com a beirada de neve
  mundo.gelos = D.gelo || [];
  for (const G of mundo.gelos) {
    const mGelo = new THREE.MeshStandardMaterial({ map: tex.gelo(), color: 0xd4ecf7, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.94, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const placa = new THREE.Mesh(new THREE.CircleGeometry(G.r, 44), mGelo);
    placa.rotation.x = -Math.PI / 2; placa.position.set(G.x, 0.03, G.z); placa.receiveShadow = true; mundo.objetos.add(placa);
    const mBeira = new THREE.MeshLambertMaterial({ color: 0xf6f9fc });
    for (let i = 0; i < 26; i++) {                                // montinhos de neve em volta, de tamanhos diferentes
      const a = i / 26 * Math.PI * 2 + rnd() * 0.12, rr = G.r + 0.25 + rnd() * 0.5, tam = 0.7 + rnd() * 0.7;
      const mo = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), mBeira);
      mo.position.set(G.x + Math.cos(a) * rr, -0.05, G.z + Math.sin(a) * rr); mo.scale.set(tam * 1.3, 0.3 + rnd() * 0.16, tam); mo.rotation.y = a;
      mo.receiveShadow = true; mundo.objetos.add(mo);
    }
  }
  mundo.noGelo = (x, z) => { for (const G of mundo.gelos) if (Math.hypot(x - G.x, z - G.z) < G.r - 0.3) return true; return false; };

  // ---------------- túneis de pedra: o caminho passa por dentro de um morro de pedras. Por dentro é escuro, com arcos
  // de aço e lâmpadas no teto. As paredes ficam fora da faixa do caminho: quem passa a pé passa de tanque.
  mundo.tuneis = D.tuneis || [];
  for (const T of mundo.tuneis) {
    const dxT = T.bx - T.ax, dzT = T.bz - T.az, L = Math.hypot(dxT, dzT), R = T.r + 0.45;
    const g = new THREE.Group(); g.position.set((T.ax + T.bx) / 2, 0, (T.az + T.bz) / 2); g.rotation.y = Math.atan2(dxT, dzT);     // o túnel corre no eixo z do grupo
    const tAb = tPedra.clone(); tAb.wrapS = tAb.wrapT = THREE.RepeatWrapping; tAb.repeat.set(5, Math.max(2, Math.round(L / 3.5))); tAb.needsUpdate = true;
    const gAb = new THREE.CylinderGeometry(R, R, L + (T.gelo ? 2.6 : 0), 18, 1, true, Math.PI / 2, Math.PI); gAb.rotateX(Math.PI / 2);      // na caverna os trechos se sobrepõem, para não abrir fresta na curva
    const ab = new THREE.Mesh(gAb, new THREE.MeshLambertMaterial({ map: tAb, color: T.gelo ? 0x8fbfe6 : 0x77736c, emissive: T.gelo ? 0x0c2238 : 0x000000, side: THREE.DoubleSide }));
    ab.receiveShadow = true; g.add(ab);
    const mTopo = mPedraGrande;
    const pedra = (x, y, z, sx, sy, sz, m, semente) => {
      const p = new THREE.Mesh(geoPedra(semente), m); p.position.set(x, y, z); p.scale.set(sx, sy, sz); p.rotation.y = semente * 1.3;
      p.castShadow = true; p.receiveShadow = true; g.add(p);
    };
    const n = Math.max(3, Math.round(L / (T.gelo ? 3.3 : 2.7)));
    for (let k = 0; k < n; k++) {                                   // o morro: pedras grandes dos dois lados e em cima
      const z = -L / 2 + (k + 0.5) * L / n, s0 = 11 + k * 3.1 + T.ax;
      pedra(-(R + 3.2), 1.2, z, 3.3, 5.2 + (k % 2) * 0.8, 3.4, mPedraGrande, s0);
      pedra(R + 3.2, 1.2, z, 3.3, 5.0 + ((k + 1) % 2) * 0.9, 3.4, mPedraGrande, s0 + 1.7);
      pedra(-(R * 0.71 + 1.9), R * 0.71 + 1.5, z, 2.9, 3.0, 3.2, mPedraGrande, s0 + 0.9);       // ombros do morro
      pedra(R * 0.71 + 1.9, R * 0.71 + 1.4, z, 2.9, 3.0, 3.2, mPedraGrande, s0 + 3.6);
      pedra(-R * 0.4, R + 1.25, z, 3.6, 2.0, 3.2, mTopo, s0 + 2.9);
      pedra(R * 0.4, R + 1.3, z, 3.6, 1.9, 3.2, mTopo, s0 + 4.3);
    }
    for (const lado of [-1, 1]) for (let k = 0; k <= 8; k++) {       // boca do túnel: arco de pedras em volta da entrada
      if (lado < 0 ? T.semBocaA : T.semBocaB) continue;
      const a = Math.PI * k / 8, rr = R + 1.25;
      pedra(Math.cos(a) * rr, Math.max(0.5, Math.sin(a) * rr), lado * (L / 2 + 0.1), 1.5, 2.0 + (k % 3) * 0.25, 1.3, k > 1 && k < 7 ? mTopo : mPedraGrande, 31 + k * 2.3 + lado);
    }
    if (T.gelo) {
      // caverna de gelo: no lugar dos arcos e das lâmpadas, cristais azuis acesos nas paredes e pontas de gelo no teto
      const mCristal = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, fog: false });
      const mHaloG = new THREE.MeshBasicMaterial({ color: 0x6fcfff, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const gCristal = new THREE.OctahedronGeometry(0.22), gHaloG = new THREE.SphereGeometry(0.75, 8, 6);
      const nC = Math.max(2, Math.round(L / 4.2));
      for (let k = 0; k < nC; k++) {
        const z = -L / 2 + (k + 0.5) * L / nC, lado = k % 2 ? 1 : -1, a = 0.3 + ((k * 7) % 5) * 0.09;
        for (let j = 0; j < 3; j++) {
          const cr = new THREE.Mesh(gCristal, mCristal);
          cr.position.set(lado * Math.cos(a) * (R - 0.25) - lado * j * 0.12, Math.sin(a) * (R - 0.25) + (j - 1) * 0.32, z + (j - 1) * 0.3);
          cr.scale.set(0.6, 1.5 + j * 0.5, 0.6); cr.rotation.set(0.3 * (j - 1), k, lado * (0.5 + j * 0.2)); g.add(cr);
        }
        const halo = new THREE.Mesh(gHaloG, mHaloG); halo.position.set(lado * Math.cos(a) * (R - 0.4), Math.sin(a) * (R - 0.4), z); g.add(halo);
      }
      const nP = Math.round(L * 1.4), gPonta = new THREE.ConeGeometry(0.16, 1, 6);
      const pontas = new THREE.InstancedMesh(gPonta, new THREE.MeshLambertMaterial({ color: 0xcfeaff, emissive: 0x12324a }), nP);
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), P = new THREE.Vector3(), S = new THREE.Vector3();
      for (let k = 0; k < nP; k++) {
        const a = Math.PI * (0.22 + 0.56 * rnd()), comp = 0.45 + rnd() * 1.1, z = -L / 2 + rnd() * L;
        P.set(Math.cos(a) * (R - 0.1), Math.sin(a) * (R - 0.1) - comp / 2, z); S.set(0.7 + rnd() * 0.9, comp, 0.7 + rnd() * 0.9);
        M.compose(P, Q, S); pontas.setMatrixAt(k, M);
      }
      pontas.instanceMatrix.needsUpdate = true; g.add(pontas);
      mundo.objetos.add(g); continue;
    }
    const mArco = new THREE.MeshStandardMaterial({ color: 0x5b4a3c, metalness: 0.55, roughness: 0.6 });
    const mLamp = new THREE.MeshBasicMaterial({ color: 0xffd38a, fog: false });
    const mHalo = new THREE.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const gArco = new THREE.TorusGeometry(R - 0.14, 0.13, 6, 18, Math.PI), gLamp = new THREE.SphereGeometry(0.13, 8, 6), gHalo = new THREE.SphereGeometry(0.42, 8, 6);
    const arcos = Math.max(2, Math.round(L / 3.6));
    for (let k = 0; k < arcos; k++) {                               // arcos de aço que seguram o teto, cada um com uma lâmpada
      const z = -L / 2 + (k + 0.5) * L / arcos;
      const arco = new THREE.Mesh(gArco, mArco); arco.position.z = z; g.add(arco);
      const lamp = new THREE.Mesh(gLamp, mLamp); lamp.position.set(0, R - 0.42, z); g.add(lamp);
      const halo = new THREE.Mesh(gHalo, mHalo); halo.position.copy(lamp.position); g.add(halo);
      const fio = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 4), mArco); fio.position.set(0, R - 0.2, z); g.add(fio);
    }
    mundo.objetos.add(g);
  }
  mundo.noTunel = (x, z) => {
    for (const T of mundo.tuneis) { pontoNoSegmento(x, z, T, _q); if (_q.t > 0.03 && _q.t < 0.97 && Math.hypot(x - _q.x, z - _q.z) < T.r + 0.7) return true; }
    return false;
  };

  // ---------------- marcos de checkpoint (poste com luz)
  mundo.marcos = D.checkpoints.map(cp => {
    const g = new THREE.Group(); g.position.set(cp.x + 4.2, 0, cp.z);
    // na beira do caminho mais perto, onde o jogador não passa: ninguém atravessa o poste
    for (let q = 2.6; q < 16; q += 0.2) { const l = [1, -1].find(i => mundo.distCaminho(cp.x + i * q, cp.z) > -0.3); if (l) { g.position.x = cp.x + l * q; break; } }
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.9, 8), mat(0x3a3d42, { metal: 0.7, rugosidade: 0.4 }));
    poste.position.y = 0.95; poste.castShadow = true;
    const luzM = new THREE.MeshBasicMaterial({ color: 0x777777 });
    const luz = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), luzM); luz.position.y = 2.0;
    g.add(poste, luz); mundo.objetos.add(g);
    return { luzM };
  });

  // ---------------- ar vivo: folhas caindo, poeira de luz, raios de sol entre as árvores e névoa rasteira na beira da mata
  {
    const feixes = [], nevoa = [], leve = qualidade.planosArvore < 4;
    for (let z = z1 - 14; z > z0; z -= leve ? 9 : 6.5) {
      const f = D.formas[(enf() * D.formas.length) | 0]; let lado = enf() < 0.5 ? -1 : 1, x = cx, ok = false;
      for (let k = 0; k < 40 && !ok; k++) { x = x0 + enf() * (x1 - x0); const d = mundo.distCaminho(x, z); ok = d > 0.4 && d < 3.2; }
      if (!ok || (mundo.noTunel && mundo.noTunel(x, z))) continue;
      const y = alturaChao(x, z, 1.5);
      if (enf() < 0.6) feixes.push({ x, y: y - 0.4, z, l: 1.6 + enf() * 2.2, a: 9 + enf() * 3 });
      nevoa.push({ x: x + lado * 0.6, y: y - 0.35, z: z + enf() * 3, l: 7 + enf() * 6, a: 1.7 + enf() * 1.2 });
    }
    const escura = !!cen.clima, L = cen.luz || {};
    mundo.brilhos = feixesENevoa({ feixes: escura ? [] : feixes, nevoa, corFeixe: L.sol ?? 0xffeebb, corNevoa: mundo.corHorizonte.clone().lerp(new THREE.Color(0xffffff), 0.35), forca: 0.15, forcaNevoa: cen.neve ? 0.34 : 0.3 });
    mundo.objetos.add(mundo.brilhos);
    mundo.ar = criarAr({ neve: !!cen.neve, folhas: leve ? 46 : 80, luzes: escura ? 0 : leve ? 60 : 110 }); mundo.objetos.add(mundo.ar);
  }

  // ---------------- atualização por quadro
  mundo.atualizar = (dt, jog, cam) => {
    if (cam) ceu.position.set(cam.x, 0, cam.z);
    relogio.value += dt;
    const dist = a => Math.hypot(a.x - jog.x, a.z - jog.z);
    // dispara as bolas de fogo quando o jogador passa do ponto (sempre longe dele)
    if (!mundo.bifDisparada && jog.z < D.bifurcacao.gatilhoZ) { mundo.bifDisparada = true; lancar(mundo.ramoFechado, jog); }
    for (const a of mundo.arvoresFogo) if (!a.bloqueia && a.estado === 'em pe' && jog.z < a.gatilhoZ) lancar(a, jog);
    for (let i = mundo.raios.length - 1; i >= 0; i--) {            // o raio aparece inteiro e apaga devagar
      const r = mundo.raios[i]; r.t += dt;
      const k = Math.max(0, 1 - r.t / 0.55);
      r.m.material.opacity = k; r.brilho.material.opacity = k * k;
      if (k <= 0) { mundo.objetos.remove(r.m, r.brilho); r.m.geometry.dispose(); mundo.raios.splice(i, 1); }
    }

    let luzX = 0, luzY = -50, luzZ = 0, luzF = 0, somF = 0;
    for (let i = mundo.bolas.length - 1; i >= 0; i--) {
      const b = mundo.bolas[i];
      b.t += dt;
      const k = Math.min(1, b.t / b.dur);
      b.bola.position.lerpVectors(b.de, b.alvo, k * k * 0.35 + k * 0.65);
      b.rastro -= dt;
      if (b.rastro <= 0) { b.rastro = 0.035; soltarChama(b.bola.position.x, b.bola.position.y, b.bola.position.z, 3.4, 0.7, 'fogo'); }
      luzX = b.bola.position.x; luzY = b.bola.position.y; luzZ = b.bola.position.z; luzF = 5;
      if (k >= 1) {
        mundo.objetos.remove(b.bola); mundo.bolas.splice(i, 1);
        const a = b.arv; a.estado = 'queimando'; a.t = 0;
        tocar.impactoFogo(dist(a));
        for (let n = 0; n < 14; n++) soltarChama(a.x + (Math.random() - 0.5) * 4, 6 + Math.random() * 5, a.z + (Math.random() - 0.5) * 4, 3.2, 0.9, n % 3 ? 'fogo' : 'brasa');
        if (mundo.aoAcertarArvore) mundo.aoAcertarArvore(a, dist(a));
      }
    }
    for (const a of mundo.arvoresFogo) {
      if (a.estado === 'em pe' || a.estado === 'mirada') continue;
      a.t += dt;
      const d = dist(a), perto = 1 / (1 + d / 16);
      if (a.estado === 'queimando' && a.semFogo) {
        // na neve: o raio racha o tronco, sobe um pouco de fumaça e a árvore cai sem pegar fogo
        if (Math.random() < dt * 7) soltarChama(a.x + (Math.random() - 0.5) * 2, 7 + Math.random() * 4, a.z + (Math.random() - 0.5) * 2, 2.4, 1.6, 'fumaca');
        if (Math.random() < dt * 9) soltarChama(a.x + (Math.random() - 0.5) * 4, 4 + Math.random() * 6, a.z + (Math.random() - 0.5) * 4, 1.2, 1.2, 'neve');
        if (!a.rangeu && a.t > 0.3) { a.rangeu = true; tocar.arvoreRangendo(d); }
        if (a.t > 1.6) { a.estado = 'caindo'; a.t = 0; }
      } else if (a.estado === 'queimando') {
        const pisca = 0.65 + Math.sin(a.t * 19) * 0.2 + Math.random() * 0.1;
        a.fMat.emissive.setRGB(pisca, pisca * 0.34, 0.02);
        a.fMat.color.lerp(cor.set(0x6a4420), dt * 0.5);
        if (Math.random() < dt * 22) soltarChama(a.x + (Math.random() - 0.5) * 3.4, 5.5 + Math.random() * 6, a.z + (Math.random() - 0.5) * 3.4, 2.6, 0.8, 'fogo');
        if (Math.random() < dt * 6) soltarChama(a.x + (Math.random() - 0.5) * 2, 9 + Math.random() * 3, a.z + (Math.random() - 0.5) * 2, 0.5, 1.4, 'brasa');
        if (Math.random() < dt * 5) soltarChama(a.x, 12, a.z, 3.5, 2.2, 'fumaca');
        luzX = a.x; luzY = 8; luzZ = a.z; luzF = Math.max(luzF, 4 + pisca * 2); somF = Math.max(somF, perto);
        if (!a.rangeu && a.t > 1.5) { a.rangeu = true; tocar.arvoreRangendo(d); }
        if (a.t > (a.fogoBreve ? 2.0 : 2.8)) { a.estado = 'caindo'; a.t = 0; }
      } else if (a.estado === 'caindo') {
        const k = Math.min(1, a.t / 1.4);
        const ang = (k * k) * (Math.PI / 2 - 0.05);
        a.g.rotation.y = a.ang;
        a.giro.rotation.z = -ang;
        const topo = Math.sin(ang) * 9, alt = Math.cos(ang) * 9;
        if (!a.semFogo) {
          a.fMat.emissive.setRGB(0.55, 0.17, 0);
          if (Math.random() < dt * 16) soltarChama(a.x + Math.cos(a.ang) * topo, alt + 0.5, a.z - Math.sin(a.ang) * topo, 2.4, 0.7, 'fogo');
          luzX = a.x + Math.cos(a.ang) * topo * 0.7; luzY = alt * 0.6 + 2; luzZ = a.z - Math.sin(a.ang) * topo * 0.7; luzF = Math.max(luzF, 4); somF = Math.max(somF, perto);
        }
        if (k > 0.55 && a.bloqueia) a.obst.ativo = true;
        if (k >= 1) {
          a.estado = 'caida'; a.t = 0; a.obst.ativo = a.bloqueia;
          tocar.arvoreCaiu(d);
          for (let n = 0; n < 12; n++) { const u = Math.random() * 12; soltarChama(a.x + Math.cos(a.ang) * u, 0.5, a.z - Math.sin(a.ang) * u, 3, 1.3, a.semFogo ? 'neve' : n % 2 ? 'poeira' : 'brasa'); }
          if (mundo.aoCairArvore) mundo.aoCairArvore(a, d);
        }
      } else if (a.estado === 'caida' && a.t < 60 && !a.semFogo) {
        const k = Math.min(1, a.t / (a.fogoBreve ? 4.5 : 12));   // o fogo diminui e vira brasa (na chuva apaga bem mais depressa)
        a.fMat.color.lerp(cor.set(0x24201c), dt * 0.6);
        a.fMat.emissive.setRGB(0.42 * (1 - k), 0.12 * (1 - k), 0);
        a.tMat.color.lerp(cor.set(0x1c1612), dt * 0.6);
        a.marca.material.opacity = Math.min(0.55, a.t * 0.2);
        if (Math.random() < dt * (14 * (1 - k) + 1.2)) {
          const u = 1 + Math.random() * 10.5;
          soltarChama(a.x + Math.cos(a.ang) * u + (Math.random() - 0.5), 0.9, a.z - Math.sin(a.ang) * u + (Math.random() - 0.5), 1.4 + (1 - k) * 1.2, 0.9, k < 0.85 ? 'fogo' : 'fumaca');
        }
        if (Math.random() < dt * 2.5) { const u = 2 + Math.random() * 9; soltarChama(a.x + Math.cos(a.ang) * u, 1.6, a.z - Math.sin(a.ang) * u, 2.4, 2.4, 'fumaca'); }
        if (k < 1) { luzX = a.x + Math.cos(a.ang) * 6; luzY = 2.2; luzZ = a.z - Math.sin(a.ang) * 6; luzF = Math.max(luzF, (3.2 + Math.random()) * (1 - k)); }
        somF = Math.max(somF, perto * Math.max(0.22, 1 - k));
      }
    }
    luzFogo.position.set(luzX, luzY, luzZ);
    luzFogo.intensity += (luzF * 14 - luzFogo.intensity) * Math.min(1, dt * 12);
    somFogo(somF);

    for (const ch of mundo.chamas) {
      if (!ch.ativa) continue;
      ch.t += dt;
      const k = ch.t / ch.vida;
      if (k >= 1) { ch.ativa = false; ch.s.visible = false; continue; }
      if (ch.tipo === 'brasa') ch.vy -= 6 * dt;
      ch.s.position.x += ch.vx * dt; ch.s.position.y += ch.vy * dt; ch.s.position.z += ch.vz * dt;
      const e = ch.tipo === 'fogo' ? ch.tam * (1 - k * 0.7) : ch.tipo === 'brasa' ? ch.tam * (1 - k) : ch.tam * (0.5 + k * 1.2);
      if (ch.tipo === 'fogo') ch.s.scale.set(e, e * 1.5, 1); else ch.s.scale.setScalar(Math.max(0.01, e));
    }
    // caixotes giram devagar no lugar
    const agora = performance.now() * 0.003;
    for (const cxa of mundo.caixas) if (cxa.ativa) { cxa.corpo.rotation.y += dt * 0.9; cxa.corpo.position.y = 0.7 + Math.sin(agora + cxa.x) * 0.06; }
  };

  mundo.distRiacho = distRiacho;
  return mundo;
}

let _texChama = null;
function texturaChama() {
  if (_texChama) return _texChama;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 96;
  const x = cv.getContext('2d');
  x.translate(32, 60); x.scale(1, 1.45);
  const g = x.createRadialGradient(0, 4, 1, 0, 0, 24);
  g.addColorStop(0, 'rgba(255,240,170,1)'); g.addColorStop(0.3, 'rgba(255,190,60,0.95)'); g.addColorStop(0.65, 'rgba(255,110,20,0.6)'); g.addColorStop(1, 'rgba(230,50,0,0)');
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, 24, 0, 6.3); x.fill();
  _texChama = new THREE.CanvasTexture(cv);
  return _texChama;
}
