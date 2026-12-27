// Configuração das dez fases e dos números do jogo.
// "implementada: true" = a fase existe e dá para jogar.
// "implementada: false" = fase planejada, ainda em construção.
// "referencia" = imagem de consulta em Jogos\cameraman-referencias (fora do jogo; ver docs/referencias-visuais.md).

export const VERSAO = '0.23.0';

export const BASE = {
  energiaJogador: 100,
  energiaPorMelhoria: 50,        // cada melhoria vale metade a mais: 100 -> 150 -> 200
  danoAK: 10,
  danoAKPorMelhoria: 5,          // 10 -> 15 -> 20 (o robô pequeno cai com 2 tiros em vez de 3)
  resistenciaTanque: 200,
  resistenciaPorMelhoria: 100,   // 200 -> 300 -> 400
  vidasPorFase: 4,
  municaoMaximaAK: 240,
  balasCanhaoMaximas: 20,
  cadenciaAK: 0.11,              // segundos entre tiros
  danoGolpe: 30,
  alcanceGolpe: 2.8,
  intervaloGolpe: 0.45,
  danoCanhao: 70,
  raioExplosaoCanhao: 4.2,
  intervaloCanhao: 1.1,
  velocidadeJogador: 6,
  velocidadeTanque: 8.5,
  giroTanque: 2.1,
  danoAliado: 9,                 // por tiro de escopeta (somando os chumbos)
  intervaloAliado: 1.5,
  aliadoChefeMinimo: 0.3,        // o aliado não leva o chefe abaixo de 30%: o fim é do jogador
  protecaoAoReaparecer: 3,       // segundos sem levar dano depois de reaparecer
  blindagemChefe: 0.6,           // fora da hora certa (tonto, esfriando, cansado) o tiro no chefe vale só 60%
  chefeRecupera: 0.1,            // quanto da energia total o chefe recupera cada vez que o jogador perde uma vida na arena
  distanciaMaximaRobo: 42,       // robô voador que ficou para trás reaparece perto do jogador: correr não livra ninguém deles
};

// Regra de reaparecer (igual em todas as fases):
// - energia do jogador volta cheia;
// - munição: fica a que tinha, com um mínimo garantido que diminui a cada fase (ver municaoDaFase); caixa já pega não volta;
// - tanque: volta consertado ao lado do checkpoint (desativado ou não);
// - chefe: o dano feito fica, mas a cada vida perdida na arena ele recupera um pouco (BASE.chefeRecupera da energia total);
// - robôs pequenos: os que estavam atrás do jogador somem; os da luta com o chefe voltam aos poucos;
// - perdeu as quatro vidas: a fase atual recomeça do zero, com quatro vidas.

// Munição: fica mais escassa a cada fase (menos tiros no começo, caixas menores, robôs deixam cair menos).
export function municaoDaFase(n) {
  const k = Math.max(0, Math.min(9, n - 1));
  return {
    ak: [60, 55, 50, 48, 45, 42, 40, 38, 36, 35][k],                 // tiros da AK no começo da fase
    caixaAK: [30, 26, 24, 22, 20, 19, 18, 17, 16, 15][k],            // tiros em cada caixa amarela
    minimoAK: [40, 36, 34, 32, 30, 28, 26, 25, 24, 24][k],           // mínimo garantido ao reaparecer
    balas: [6, 6, 5, 5, 5, 4, 4, 4, 4, 4][k],                        // balas de canhão no começo
    caixaCanhao: [3, 3, 3, 3, 2, 2, 2, 2, 2, 2][k],                  // balas em cada caixa laranja
    minimoBalas: [4, 3, 3, 3, 3, 2, 2, 2, 2, 2][k],
    chanceDrop: [0.6, 0.55, 0.52, 0.5, 0.46, 0.43, 0.4, 0.37, 0.35, 0.33][k],   // chance do robô derrubado deixar um caixotinho
    drop: [15, 14, 13, 13, 12, 11, 11, 10, 10, 9][k],
  };
}

// Pontuação: robôs derrubados, chefe, vidas que sobraram, pontaria e tempo (quanto mais rápido, mais pontos).
// Temporada do ranking online: sobe quando a dificuldade muda (zera o ranking e os recordes guardados nos aparelhos).
export const TEMPORADA = 6;
// Reinício geral: quando este número sobe, os jogadores guardados em cada aparelho são apagados e cada um escolhe o nome de novo
// (o som e os ajustes ficam). Sobe junto com a limpeza da tabela do ranking no servidor.
export const REINICIO = 3;
// Fases que ficaram mais difíceis em cada temporada: só os recordes DELAS deixam de valer; os das outras fases continuam
// no ranking. Temporada que não está na lista zera todas as fases.
export const MUDOU = { 4: [2, 3, 4, 5], 5: [5], 6: [2, 3, 4, 5] };

// Dificuldade: a cada fase as ondas de robôs ficam maiores, chegam de mais lados e ganham reforço.
export function dificuldadeDaFase(n) {
  const k = Math.max(0, Math.min(9, n - 1));
  return {
    extra: [1, 2, 2, 3, 3, 4, 4, 5, 5, 6][k],          // robôs a mais em cada onda
    lados: [3, 3, 4, 4, 4, 4, 4, 4, 4, 4][k],          // de quantos lados a onda chega: frente, direita, esquerda, costas
    reforco: [1, 1, 1, 2, 2, 3, 3, 3, 4, 4][k],        // robôs que chegam alguns segundos depois, por trás
    chefeAjuda: [0, 1, 1, 2, 2, 2, 2, 3, 0, 3][k],     // robôs voadores que ajudam o chefe ao mesmo tempo (na fase 9 o próprio chefe chama os dele)
    chefeAjudaCada: [0, 13, 12, 12, 10, 9, 8, 8, 0, 7][k],   // de quantos em quantos segundos chega um ajudante
  };
}
export const PONTOS = {
  robo: 100, roboGolpe: 150, roboAliado: 0,    // robô derrubado com tiro / com o golpe de perto / pelo aliado (não vale ponto)
  soldado: 150, atirador: 200, escudeiro: 200, // soldado-robô a pé / atirador escondido atrás da árvore / robô de escudo
  lobo: 200, urso: 700, yeti: 1200,                        // lobo-robô (corre e pula) / urso-robô (aguenta muito tiro e investe)
  chefe: 1000, chefePorFase: 250,
  vida: 300,                     // por vida que sobrou no fim
  pontariaMax: 1000,             // 100% dos tiros no alvo
  tempoMax: 3000,                // bônus de tempo: vai caindo até zerar no "tempoAlvo" da fase
};
export function pontosDoTempo(seg, alvo) { return Math.max(0, Math.round(PONTOS.tempoMax * (1 - seg / alvo) / 10) * 10); }
export function pontosDaPontaria(tiros, acertos) { return tiros > 0 ? Math.round(PONTOS.pontariaMax * Math.min(1, acertos / tiros) / 10) * 10 : 0; }
export function estrelasDe(fase, pontos) { const e = fase.estrelas || [3500, 5000]; return pontos >= e[1] ? 3 : pontos >= e[0] ? 2 : 1; }

export const FASES = [
  {
    numero: 1, referencia: 'fase-01-tv-man-roxo.jpg', implementada: true,
    chefe: 'TV Man Roxo Menor',
    resumo: 'Voa baixo, se aproxima e ataca com duas lâminas.',
    lugar: 'Estrada da clareira',
    cenario: { ceu: 0x8fc4ee, nevoa: 0xa9c9a0, chao: 0x5d7a3a, caminho: 0x967854, ceuFoto: { horizonte: 0xc7cad4 } },
    inimigos: { energia: 40, velocidade: 6.3, dano: 8, maxSimultaneos: 5 },
    chefeTipo: 'tvRoxo',
    chefeDados: { energia: 800, dano: 20, velocidadeInvestida: 19 },
    tempoAlvo: 480, estrelas: [4300, 5900],
    tutorial: true,
  },
  {
    numero: 2, referencia: null, implementada: true,
    chefe: 'Cameraman na Privada',
    resumo: 'Robô com cabeça de câmera numa privada voadora. É rápido e lança dois desentupidores com espinhos.',
    lugar: 'Trilho abandonado',
    // fim de tarde: luz dourada, mata mais fechada e seca, trilha estreita, trilho de trem e riacho
    cenario: {
      ceu: 0xe9b27c, nevoa: 0xd9b48a, chao: 0x587436, caminho: 0x86694a,
      ceuFoto: { horizonte: 0xd9b996, tom: 0xffd2a4 },
      luz: { sol: 0xffc680, forca: 2.9, hemiCeu: 0xffdcb4, hemiChao: 0x4a4630, hemiForca: 0.95, giro: 2.2, exposicao: 1.08, nevoaPerto: 24, nevoaLonge: 92 },
      mata: { pinho: 0.3, tom: [1.06, 0.93, 0.72], capim: [1.02, 0.92, 0.68] },
      tomChao: 0xf2e0c2,
    },
    inimigos: { tipo: 'serra', energia: 42, velocidade: 6.4, dano: 11, maxSimultaneos: 5 },
    chefeTipo: 'privada',
    chefeDados: { energia: 1200, dano: 20, velocidadeTiro: 20 },
    tempoAlvo: 600, estrelas: [5200, 7000],
  },
  {
    numero: 3, referencia: 'fase-03-caixa-de-som-gigante.png', implementada: true,
    chefe: 'Caixa de Som Gigante',
    resumo: 'Solta ondas de som pelo chão: passe pelas aberturas. Na segunda etapa, o braço dele cai e vira um fio elétrico. Não pise no fio, nem com o tanque.',
    lugar: 'Mata das árvores velhas',
    // manhã nublada na mata fechada: luz fria, neblina e árvores grossas no meio das clareiras
    cenario: {
      ceu: 0x9cb8d0, nevoa: 0x9db594, chao: 0x546f33, caminho: 0x806446,
      ceuFoto: { horizonte: 0xb4c2bd, tom: 0xd8e2e6 },
      luz: { sol: 0xeef4ff, forca: 2.15, hemiCeu: 0xd2e2ec, hemiChao: 0x3c4a30, hemiForca: 1.25, giro: -1.1, exposicao: 1.18, nevoaPerto: 20, nevoaLonge: 86 },
      mata: { pinho: 0.72, tom: [0.8, 0.94, 0.82], capim: [0.82, 0.96, 0.8] },
      tomChao: 0xcbd9c4,
    },
    // voadores dos dois tipos, soldados-robô a pé e atiradores escondidos atrás das árvores grossas
    inimigos: { tipo: 'misto', energia: 46, velocidade: 6.8, dano: 12, maxSimultaneos: 6 },
    soldado: { energia: 60, velocidade: 3.4, dano: 8, velocidadeTiro: 16.5, tiros: 2 },
    atirador: { energia: 50, dano: 10, velocidadeTiro: 18.5, giro: 1.05, pausa: 2.8 },
    chefeTipo: 'caixaSom',
    chefeDados: { energia: 1800, dano: 20, velocidadeOnda: 9, choque: 12 },
    tempoAlvo: 780, estrelas: [6900, 9200],
  },
  {
    numero: 4, referencia: null, implementada: true,
    chefe: 'TV Man de Cabeça Destacável',
    resumo: 'A cabeça dele sai do corpo e voa. Ela desvia de alguns tiros e atira laser pelas duas torretas. Fique atrás de uma pedra ou do jipe e atire quando ela cansar.',
    lugar: 'Ponte do riacho',
    // tempestade: céu fechado, chuva e raios. Depois da ponte a chuva vai parando e o sol aparece na arena.
    cenario: {
      ceu: 0xf0c9a0, nevoa: 0xd8c3a8, chao: 0x506a31, caminho: 0x7c6043,
      ceuFoto: { horizonte: 0xe3cdb4, tom: 0xffe2c2 },
      luz: { sol: 0xffd9a6, forca: 2.75, hemiCeu: 0xfde6c8, hemiChao: 0x46502f, hemiForca: 1.05, giro: 0.6, exposicao: 1.1, nevoaPerto: 26, nevoaLonge: 98 },
      mata: { pinho: 0.5, tom: [0.84, 0.98, 0.78], capim: [0.82, 1.0, 0.72] },
      tomChao: 0xc9d4b6,
      clima: {
        tipo: 'tempestade',
        fechado: { sol: 0x9aa7ba, forca: 1.15, hemiCeu: 0x9aa8ba, hemiChao: 0x46524a, hemiForca: 1.75, exposicao: 1.3, nevoaPerto: 12, nevoaLonge: 60, nevoa: 0x6c7982, ceu: 0x3d454e },
        // p = quanto da fase já foi andado (0 no começo, 1 na entrada da arena)
        etapas: [
          { p: 0, chuva: 0.55, escuro: 0.8, raios: 0.4 }, { p: 0.2, chuva: 1, escuro: 1, raios: 1 }, { p: 0.66, chuva: 1, escuro: 1, raios: 1 },
          { p: 0.82, chuva: 0.4, escuro: 0.5, raios: 0 }, { p: 0.97, chuva: 0, escuro: 0, raios: 0 },
        ],
      },
    },
    // voadores dos dois tipos, soldados-robô a pé e atiradores atrás das árvores grossas (mais fortes que na fase 3)
    inimigos: { tipo: 'misto', energia: 50, velocidade: 7.2, dano: 13, maxSimultaneos: 6 },
    soldado: { energia: 66, velocidade: 3.6, dano: 9, velocidadeTiro: 17, tiros: 3 },
    atirador: { energia: 56, dano: 11, velocidadeTiro: 19, giro: 1.1, pausa: 2.5 },
    chefeTipo: 'cabeca',
    chefeDados: { energia: 2000, dano: 16, velocidadeTiro: 20, velocidade: 8.5 },
    tempoAlvo: 860, estrelas: [8700, 11200],
  },
  {
    numero: 5, referencia: 'fase-05-tv-man-espadachim.webp', implementada: true,
    chefe: 'TV Man Espadachim',
    resumo: 'Tem dois lasers nos ombros e uma espada grande. Quando ele gira a espada, corra para longe. Quando a espada fica AZUL, ele rebate os tiros: pare de atirar e espere.',
    lugar: 'Floresta nevada',
    // floresta coberta de neve, com um lago congelado no caminho (no gelo o jogador escorrega). Na neve nada pega fogo:
    // o raio só derruba a árvore. As árvores continuam verdes por baixo da neve.
    cenario: {
      ceu: 0xbfd0e2, nevoa: 0xdde6f0, chao: 0xe8eef6, caminho: 0xb9bec6, neve: true,
      ceuFoto: { horizonte: 0xdfe7f0, tom: 0xe6eef8 },
      luz: { sol: 0xf4f7ff, forca: 2.3, hemiCeu: 0xe4eeff, hemiChao: 0x9aa6b8, hemiForca: 1.2, giro: -0.4, exposicao: 1.0, nevoaPerto: 22, nevoaLonge: 90 },
      mata: { pinho: 0.9, tom: [1.0, 1.04, 1.06], capim: [1.2, 1.25, 1.4] },
      tomChao: 0xffffff,
      clima: {
        tipo: 'neve',
        fechado: { sol: 0xcfd8e6, forca: 1.5, hemiCeu: 0xd4deee, hemiChao: 0x8e9aac, hemiForca: 1.15, exposicao: 0.98, nevoaPerto: 14, nevoaLonge: 70, nevoa: 0xcdd6e2, ceu: 0xb4bfce },
        etapas: [{ p: 0, chuva: 0.7, escuro: 0.6, raios: 0 }, { p: 0.5, chuva: 1, escuro: 0.9, raios: 0 }, { p: 1, chuva: 0.5, escuro: 0.5, raios: 0 }],
      },
    },
    // voadores dos dois tipos, soldados, atiradores e o robô de escudo (só leva tiro quando baixa o escudo para atirar)
    inimigos: { tipo: 'misto', energia: 54, velocidade: 7.4, dano: 14, maxSimultaneos: 6 },
    soldado: { energia: 72, velocidade: 3.7, dano: 10, velocidadeTiro: 17.5, tiros: 3 },
    atirador: { energia: 60, dano: 12, velocidadeTiro: 19.5, giro: 1.14, pausa: 2.3 },
    escudeiro: { energia: 80, velocidade: 3.0, dano: 11, velocidadeTiro: 17, tiros: 2 },
    chefeTipo: 'espadachim',
    // dano = cada laser; danoGiro = cada vez que a espada girando pega; danoRebate = tiro rebatido na defesa
    chefeDados: { energia: 2300, dano: 17, danoGiro: 20, danoRebate: 7, velocidadeTiro: 20, velocidadeGiro: 5.1, alcanceGiro: 5.5, blindagem: 0.42 },
    tempoAlvo: 940, estrelas: [9800, 12600],
  },
  {
    numero: 6, referencia: 'fase-06-gigante-das-lanternas.png', implementada: true,
    chefe: 'Gigante das Lanternas',
    resumo: 'No caminho mora o Pé-Grande, que joga bolas de neve: saia do círculo azul. O chefe acende as lanternas e depois dá um soco: saia do círculo vermelho e atire quando o punho ficar preso no chão.',
    lugar: 'Vale do Pé-Grande',
    // montanha de neve no fim da tarde (mais escura, para as lanternas do chefe aparecerem). No caminho tem uma caverna
    // de gelo comprida, com pontas de gelo que caem do teto, e dois Pés-Grandes que jogam bolas de neve.
    cenario: {
      ceu: 0x8e9fbe, nevoa: 0xb9c4d8, chao: 0xdfe6f0, caminho: 0xaab0ba, neve: true,
      ceuFoto: { horizonte: 0xc9b8c4, tom: 0xb4bedc },
      luz: { sol: 0xffd9b8, forca: 1.75, hemiCeu: 0xbccbee, hemiChao: 0x8690a6, hemiForca: 1.05, giro: 0.9, exposicao: 0.95, nevoaPerto: 20, nevoaLonge: 84 },
      mata: { pinho: 0.92, tom: [0.94, 0.99, 1.06], capim: [1.15, 1.2, 1.4] },
      tomChao: 0xeef2fa,
      clima: {
        tipo: 'neve',
        fechado: { sol: 0xb9c2d8, forca: 1.25, hemiCeu: 0xb8c4dc, hemiChao: 0x7c879c, hemiForca: 1.05, exposicao: 0.92, nevoaPerto: 13, nevoaLonge: 66, nevoa: 0xaab4c8, ceu: 0x97a3ba },
        etapas: [{ p: 0, chuva: 0.5, escuro: 0.4, raios: 0 }, { p: 0.45, chuva: 1, escuro: 0.9, raios: 0 }, { p: 0.8, chuva: 0.8, escuro: 0.8, raios: 0 }, { p: 1, chuva: 0.35, escuro: 0.6, raios: 0 }],
      },
    },
    inimigos: { tipo: 'misto', energia: 58, velocidade: 7.5, dano: 15, maxSimultaneos: 6 },
    soldado: { energia: 78, velocidade: 3.8, dano: 11, velocidadeTiro: 18, tiros: 3 },
    atirador: { energia: 64, dano: 13, velocidadeTiro: 20, giro: 1.16, pausa: 2.2 },
    escudeiro: { energia: 86, velocidade: 3.1, dano: 12, velocidadeTiro: 17.5, tiros: 2 },
    // Pé-Grande: aguenta bem mais que o urso, anda devagar e joga bolas de neve de longe (dano = cada bola; de perto, o pisão vale 1,6 vez)
    yeti: { energia: 1500, velocidade: 2.7, dano: 20, raioBola: 2.3, intervalo: 3.3 },
    estalactite: { dano: 12 },
    chefeTipo: 'lanternas',
    // dano = o soco; alcanceSoco = raio do círculo vermelho; clarao = força máxima da claridade na tela (0 a 1, nunca tela toda branca)
    chefeDados: { energia: 3300, dano: 26, alcanceSoco: 4.4, clarao: 0.7, blindagem: 0.4 },
    tempoAlvo: 1080, estrelas: [11200, 14400],
  },

  {
    numero: 7, referencia: null, implementada: false,
    chefe: 'TV Man Transformador',
    resumo: 'Parece uma caixa de som e ataca de perto com duas espadas laser.',
    cenario: { ceu: 0x8fa7bd, nevoa: 0x8ea486, chao: 0x4d652f, caminho: 0x795e43 },
    inimigos: { energia: 61, velocidade: 7.6, dano: 16, maxSimultaneos: 7 },
  },
  {
    numero: 8, referencia: null, implementada: false,
    chefe: 'Titã Cameraman',
    resumo: 'Cameraman gigante que voa e ataca com lança-chamas, golpes de braço e tiros.',
    cenario: { ceu: 0xd4a27a, nevoa: 0xb59a7c, chao: 0x56622d, caminho: 0x83654a },
    inimigos: { energia: 64, velocidade: 7.7, dano: 17, maxSimultaneos: 7 },
  },
  {
    numero: 9, referencia: null, implementada: false,
    chefe: 'TV Man Comandante',
    resumo: 'Chama robôs voadores que atiram. Vencer o comandante desliga todos eles.',
    cenario: { ceu: 0x7d8fb0, nevoa: 0x7f9180, chao: 0x48602c, caminho: 0x735a41 },
    inimigos: { energia: 67, velocidade: 7.8, dano: 18, maxSimultaneos: 7 },
  },
  {
    numero: 10, referencia: 'fase-10-tita-speakerman.png', implementada: false,
    chefe: 'Titã Speakerman',
    resumo: 'Chefe final preto e vermelho, com caixas de som e uma guitarra-machado que divide o campo com uma barreira.',
    cenario: { ceu: 0x5b4a5e, nevoa: 0x6b5a5a, chao: 0x403f28, caminho: 0x5e4a3a },
    inimigos: { energia: 70, velocidade: 7.9, dano: 19, maxSimultaneos: 8 },
    mensagemFinal: 'Parabéns, Theo! Você salvou a floresta!',
  },
];

export const MELHORIAS = [
  { id: 'energia', titulo: 'Mais energia', texto: '+50 de energia máxima', icone: '❤️' },
  { id: 'dano', titulo: 'AK-47 mais forte', texto: '+5 de dano por tiro', icone: '💥' },
  { id: 'tanque', titulo: 'Tanque mais resistente', texto: '+100 de resistência', icone: '🛡️' },
];
