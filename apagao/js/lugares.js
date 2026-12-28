// Medidas de cada cômodo (as mesmas do 3D em fontes/) e onde cada sinal do crime aparece. x cresce para o leste, y para o norte, z para cima, em metros.
const QU = [1, .75, .42], FR = [.6, .8, 1.1];
const l = (tipo, lon, lat, raio, cor = QU) => ({ tipo, lon, lat, raio, cor });
// arma, relogio e papel: [x, y, z]. sangue: [x, y]. pegadas: de onde [x, y] para onde [x, y]. remo: [x, y, giro em graus]
export const COMODO = {
  sala: { sala: [8, 6, 3.1], olho: [4, 2.95, 1.5], inicio: 1, tv: [1.2, -12.9, 6.2, 4.8], janela: [0, 5, 52, 22], luzes: [l('abajur', -118, -6, 24), l('fogo', 90.5, -17, 20), l('fogo', 90, -30, 16), l('tv', 1.2, -14, 22, [.6, .85, 1.1])],
    moveis: [['Sofá', .57, 2.75, .7], ['Estante', 2.9, .2, 1.2], ['TV', 4.1, 5.6, .9], ['Poltrona', 6.1, 4.75, .5], ['Lareira', 7.7, 2.9, .6], ['Aparador', 6, .3, .8], ['Mesinha', 2.06, 2.8, .37]],
    arma: [2.23, 3.07, .38], papel: [5.6, 3.9, 0], pegadas: [[6, 2.1], [7.1, .8]], remo: [4.3, 4.6, 0], sangue: [6.3, 3.05], relogio: [6, 3.6, 0] },
  cozinha: { sala: [6.4, 4.8, 3], olho: [3.2, 2.75, 1.5], inicio: 0, janela: [0, 6, 22, 20], luzes: [l('abajur', 180, 14, 26)],
    moveis: [['Fogão', .4, 2.5, .9], ['Geladeira', .4, 3.5, 1], ['Pia', 3.3, 4.5, .9], ['Armário', 6.1, 3, .95], ['Mesa', 3.15, 1.2, .8], ['Guarda-louça', 5.25, .25, 1]],
    arma: [3.2, 1.45, .79], papel: [1.55, 3.75, 0], sangue: [4.8, 3.2], relogio: [5.2, 2.6, 0], pegadas: [[4.3, 2.3], [5.7, 1.1]], remo: [1.6, 2.4, 90] },
  adega: { sala: [6.8, 5.2, 2.6], olho: [3.4, 2.7, 1.5], inicio: 20, janela: [0, 8, 10, 8], luzes: [l('abajur', 0, 24, 26), l('fogo', 116, -14, 14)],
    moveis: [['Barris', 1.75, 4.7, .6], ['Escada', -.2, 4.3, .6], ['Garrafas', 6.6, 2.7, 1], ['Mesa', 4.6, 1.75, .77], ['Caixas', 5.6, 3.95, .6], ['Prateleira', .25, 1.9, 1]],
    arma: [4.5, 1.95, .77], papel: [4.9, 3.3, 0], sangue: [2, 3.4], relogio: [2.5, 3.9, 0], pegadas: [[2.7, 1.9], [1.5, .7]], remo: [3.6, 4.1, 0] },
  estufa: { sala: [8, 6, 3.3], olho: [4, 2.9, 1.5], inicio: 0, janela: [0, 30, 180, 40], luzes: [l('abajur', 0, 33, 22), l('abajur', 111, 15, 16)],
    moveis: [['Canteiro', 1.5, 1.1, .3], ['Palmeira', 1.4, 4.8, .8], ['Porta', 4, 5.9, 1], ['Samambaia', 5.9, 4.8, .5], ['Bancada', 7.5, 1.8, .9], ['Mesinha', 5.85, .6, .6]],
    arma: [6.1, 2, .02], papel: [4.3, 4.7, .02], sangue: [5.4, 2.8], relogio: [6, 3.2, .02], pegadas: [[2.9, 2.9], [1, 2.85]], remo: [4.2, 1.1, 0] },
  relogios: { sala: [7, 5.2, 3.1], olho: [3.5, 2.6, 1.5], inicio: 0, janela: [-75, 4, 14, 16], luzes: [l('abajur', 64, -4, 18), l('abajur', -131, 21, 18)],
    moveis: [['Poltrona', 1.15, 4.3, .5], ['Relógio de pé', 3.6, 4.95, 1.2], ['Escrivaninha', 6.5, 3, .8], ['Cômoda', 5.4, .25, .95], ['Janela', .1, 3.25, 1.5], ['Tapete', 3.5, 2.3, 0]],
    arma: [4.9, 4.3, 0], papel: [1.2, 2.9, 0], sangue: [2.7, 3.9], relogio: [3.3, 4.1, 0], pegadas: [[5.2, 1.9], [6.5, .9]], remo: [1.7, 1.9, 90] },
  revelacao: { sala: [6.2, 4.6, 2.8], olho: [3.1, 2.2, 1.5], inicio: 0, luzes: [l('abajur', 0, 45, 30, [1, .25, .15]), l('abajur', -27, 3, 14, [1, .25, .15])],
    moveis: [['Bancada', 4.5, 4.2, .85], ['Varal', 1.6, 3.7, 1.9], ['Banquinho', 2, 2.9, .6], ['Arquivo', 5.9, 3, 1], ['Mesinha', 4.6, .4, .8], ['Cortina', .1, 3, 1.4]],
    arma: [2.05, 2.868, .61], papel: [4.9, 1.7, 0], sangue: [4.2, 3], relogio: [4.7, 2.5, 0], pegadas: [[2.2, 1.7], [.7, 1]], remo: [3.3, .95, 0] },
  garagem: { sala: [8, 6.4, 3.5], olho: [2.9, 3.1, 1.5], inicio: 30, janela: [38, -2, 16, 16], luzes: [l('fogo', 25, 24, 20), l('fogo', -170, 22, 20)],
    moveis: [['Bancada', .45, 4.5, .9], ['Baú', 1.85, 5.75, .45], ['Lancha', 5.65, 3.8, 0], ['Portão', 5.7, 6.3, 1], ['Armário', 6, .3, 1], ['Caixas', 3.5, .55, .6]],
    arma: [1.85, 5.7, .46], papel: [3.2, 5.5, 0], sangue: [1.4, 2.6], relogio: [1.2, 3.1, 0], pegadas: [[3, 2], [2.4, .4]], remo: [2.8, 4.7, 0] },
  sotao: { sala: [8, 6, 3.4], olho: [4, 2.7, 1.5], inicio: 0, janela: [0, 5, 12, 12], luzes: [l('fogo', 0, -28, 22)],
    moveis: [['Baú', 4, 4.2, .5], ['Janela', 4, 5.9, 1.7], ['Espelho', 1.35, 2.55, .9], ['Lençóis', 6.7, 5.1, .8], ['Malas', .95, 5.2, .7], ['Livros', 5.5, 4.85, .4]],
    arma: [3.68, 4.04, .53], papel: [6.6, 2.2, .46], sangue: [5.5, 3.4], relogio: [5, 3.8, 0], pegadas: [[4.8, 1.65], [6.2, .95]], remo: [2.7, 1.7, 0] },
};
for (const k in COMODO) { const c = COMODO[k]; c.altura = 13.6 * Math.max(c.sala[0] / 8, c.sala[1] / 6); c.lente = 50; c.sensor = 36; }
// tamanho de cada pista em metros (largura, altura), um pouco maior que o real para dar para enxergar
export const TAMANHO = { taca: [.4, .324], faca: [.44, .3], tesoura: [.36, .274], estatueta: [.38, .305], peso: [.32, .276], revolver: [.36, .367], remo: [1.7, .265], sangue: [.8, .782], relogio: [.2, .253], papel: [.3, .383], pegadas: [.42, 1.67] };
