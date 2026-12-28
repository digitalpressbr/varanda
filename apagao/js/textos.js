export const PESSOA = {
  violeta: ['Violeta', 'Cantora de rádio'], icaro: ['Ícaro', 'Piloto'], celeste: ['Celeste', 'Governanta'], benicio: ['Benício', 'Relojoeiro'],
  lorena: ['Lorena', 'Restauradora de quadros'], nina: ['Nina', 'Fotógrafa'], dante: ['Dante', 'Mágico'], ramiro: ['Ramiro', 'Cozinheiro'],
  aurora: ['Aurora', 'Detetive'], tobias: ['Tobias', 'Detetive'], iara: ['Iara', 'Detetive'], vicente: ['Vicente', 'Detetive'],
};
export const ARMA = { taca: 'Taça envenenada', faca: 'Faca de cozinha', tesoura: 'Tesoura de poda', remo: 'Remo', estatueta: 'Estatueta de bronze', peso: 'Peso de relógio', revolver: 'Revólver' };
export const MOTIVO = {
  heranca: ['Herança', 'Queria a fortuna de Otávio.'], ciume: ['Ciúme', 'Um amor mal resolvido.'], divida: ['Dívida', 'Devia mais do que podia pagar.'],
  vinganca: ['Vingança', 'Esperou anos por esta noite.'], segredo: ['Segredo', 'Otávio sabia demais.'], inveja: ['Inveja', 'Queria a vida que era dele.'],
};
// nome, com "em", com "para", som de sempre, som diferente
export const LUGAR = {
  sala: ['Sala', 'na sala', 'para a sala', 'A TV chia baixinho, como sempre.', 'A TV está em outro canal. Alguém esbarrou no botão.'],
  cozinha: ['Cozinha', 'na cozinha', 'para a cozinha', 'Só a água da torneira e a geladeira.', 'Uma panela ainda balança no gancho.'],
  adega: ['Adega', 'na adega', 'para a adega', 'Passos no andar de cima e mais nada.', 'Uma garrafa rola devagar pelo chão.'],
  estufa: ['Estufa', 'na estufa', 'para a estufa', 'A chuva bate no vidro.', 'A porta de vidro ficou aberta e está batendo.'],
  relogios: ['Sala dos relógios', 'na sala dos relógios', 'para a sala dos relógios', 'Todos os relógios batem no compasso.', 'Um dos relógios saiu do compasso.'],
  revelacao: ['Quarto de revelação', 'no quarto de revelação', 'para o quarto de revelação', 'O ventilador gira sem parar.', 'O ventilador está raspando em alguma coisa.'],
  garagem: ['Garagem de barcos', 'na garagem de barcos', 'para a garagem de barcos', 'A água bate no casco do barco.', 'Uma corrente solta bate na madeira.'],
  sotao: ['Sótão', 'no sótão', 'para o sótão', 'O vento passa pelas telhas.', 'Uma caixinha de música toca sozinha.'],
};
// posição de cada lugar na planta (em %), do nosso casarão
export const PLANTA = { sotao: [18, 12], revelacao: [60, 14], relogios: [30, 38], estufa: [80, 40], sala: [44, 64], garagem: [84.5, 72], cozinha: [15, 82], adega: [54, 90] };
export const HORA = r => { const m = (r - 1) * 30; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
export const RELOGIO = m => '23:' + (52 + m);
