// Estilo pintado da capa: metal com chapas e rebites, pedra com musgo ou neve, árvores e plantas desenhadas que
// balançam no vento, mata no horizonte, folhas e poeira de luz no ar, raios de sol e névoa rasteira.
import * as THREE from 'three';

export const relogio = { value: 0 };                       // segundos do cenário: move o vento, a água e as folhas
const carregador = new THREE.TextureLoader(), guardadas = new Map();
function textura(arquivo, { cor = true, repetir = false, aniso = 4 } = {}) {
  if (guardadas.has(arquivo)) return guardadas.get(arquivo);
  const t = carregador.load('img/tex/' + arquivo, undefined, undefined, () => {});
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; guardadas.set(arquivo, t);
  return t;
}
export function carregarPinturas(neve) {                   // pede tudo logo no começo da fase
  for (const f of ['chapas', 'liso']) textura(f + '.webp', { cor: false, repetir: true });
  textura('amarelo.webp', { repetir: true });
  textura(neve ? 'arvores_neve.webp' : 'arvores.webp'); textura('plantas.webp'); textura('mata.webp');
}

// ---------------- pintura das peças: a textura é projetada pelos três lados, então serve em qualquer forma
const VERT_POS = 'varying vec3 vPosP;\nvarying vec3 vNorP;\n';
const TRES = `
vec3 tresLados( sampler2D t, vec3 p, vec3 n ) {
  vec3 w = pow( abs( normalize( n ) ), vec3( 5.0 ) ); w /= ( w.x + w.y + w.z );
  return texture2D( t, p.zy ).rgb * w.x + texture2D( t, p.xz ).rgb * w.y + texture2D( t, p.xy ).rgb * w.z;
}`;
// luz de contorno e sombra pintada: clareia em cima, escurece e esfria embaixo
const LUZ = `
  vec3 nMundo = inverseTransformDirection( normal, viewMatrix );
  float bordaP = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
  outgoingLight *= mix( vec3( 0.70, 0.74, 0.84 ), vec3( 1.14, 1.11, 1.04 ), smoothstep( -0.7, 0.9, nMundo.y ) );
  outgoingLight += ( diffuseColor.rgb * 0.75 + 0.05 ) * corContorno * bordaP * ( 0.45 + 0.55 * saturate( nMundo.y + 0.4 ) );
  #include <opaque_fragment>`;
export const corContorno = { value: new THREE.Color(0.9, 1.0, 1.05) };
export function pintar(m, tipo = 'chapas', escala = 1, forca = 1) {
  const amarelo = tipo === 'amarelo', t = tipo ? textura(tipo + '.webp', { cor: amarelo, repetir: true }) : null;
  m.onBeforeCompile = sh => {
    sh.uniforms.corContorno = corContorno;
    if (t) sh.uniforms.tPint = { value: t };
    sh.vertexShader = (t ? VERT_POS : '') + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + (t ? '\n vPosP = position; vNorP = normal;' : ''));
    sh.fragmentShader = 'uniform vec3 corContorno;\n' + (t ? 'uniform sampler2D tPint;\n' + VERT_POS + TRES : '') + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (!t ? '' : amarelo
        ? `diffuseColor.rgb *= tresLados( tPint, vPosP * ${(1 / escala).toFixed(3)}, vNorP ) * 1.35;`
        : `diffuseColor.rgb *= mix( vec3( 1.0 ), tresLados( tPint, vPosP * ${(1 / escala).toFixed(3)}, vNorP ) * 2.0, ${forca.toFixed(2)} );`))
      .replace('#include <opaque_fragment>', LUZ);
  };
  m.customProgramCacheKey = () => 'pint' + tipo + escala + forca;
  return m;
}
// pedra pintada: musgo (ou neve) assentado na parte de cima
export function materialPedra(neve, opc = {}) {
  const m = new THREE.MeshLambertMaterial({ color: opc.cor ?? 0xffffff });
  const t = textura(neve ? 'pedra_neve.webp' : 'pedra.webp', { repetir: true }), cima = textura(neve ? 'neve.webp' : 'grama.webp', { repetir: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { corContorno, tPint: { value: t }, tCima: { value: cima } });
    sh.vertexShader = VERT_POS + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPosP = position; vNorP = normal;');
    sh.fragmentShader = 'uniform vec3 corContorno;\nuniform sampler2D tPint;\nuniform sampler2D tCima;\n' + VERT_POS + TRES + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 pedraP = tresLados( tPint, vPosP * ${(opc.escala ?? 0.45).toFixed(2)}, vNorP );
        vec3 cimaP = texture2D( tCima, vPosP.xz * 0.8 ).rgb;
        float assenta = smoothstep( ${neve ? '0.45, 0.72' : '0.62, 0.92'}, normalize( vNorP ).y + ( pedraP.g - 0.25 ) * 0.7 );
        diffuseColor.rgb *= mix( pedraP * 1.15, cimaP * ${neve ? '1.05' : '0.95'}, assenta * ${neve ? '0.95' : '0.8'} );`)
      .replace('#include <opaque_fragment>', LUZ);
  };
  m.customProgramCacheKey = () => 'pedra' + !!neve + (opc.escala ?? 0.45);
  return m;
}

// ---------------- folhas de desenho: cada planta é um recorte que olha sempre para a câmera e balança no vento.
// Todas as plantas de uma folha saem num desenho só (cada uma com o seu pedaço da textura).
const PECAS = {
  arvores: [[0.10938, 0.50293, 0.28125, 0.49414, 0.5692, 0.4991], [0.59766, 0.50293, 0.30469, 0.49365, 0.6172, 0.5061], [0.03613, 0.00293, 0.42773, 0.49414, 0.8656, 0.5071], [0.60449, 0.00293, 0.29102, 0.49365, 0.5895, 0.5055]],
  arvores_neve: [[0.10889, 0.50293, 0.28174, 0.49414, 0.5702, 0.5019], [0.59814, 0.50293, 0.30371, 0.49414, 0.6146, 0.5061], [0.03613, 0.00293, 0.42773, 0.49414, 0.8656, 0.5064], [0.60498, 0.00293, 0.29004, 0.49414, 0.587, 0.5065]],
  // capim alto, capim baixo, samambaia, moita redonda, moita larga, muda de pinheiro, flores brancas, flores roxas, cogumelos
  plantas: [[0.00391, 0.67057, 0.32552, 0.27018, 1.2048, 0.5], [0.33724, 0.67057, 0.32552, 0.18294, 1.7794, 0.5], [0.67057, 0.67057, 0.32552, 0.23633, 1.3774, 0.5], [0.00391, 0.33724, 0.32552, 0.27409, 1.1876, 0.5], [0.33724, 0.33724, 0.32552, 0.18099, 1.7986, 0.5], [0.6862, 0.33724, 0.29362, 0.32552, 0.902, 0.5], [0.00391, 0.00391, 0.32552, 0.22852, 1.4245, 0.5], [0.33724, 0.00391, 0.32552, 0.21745, 1.497, 0.5], [0.67057, 0.00391, 0.32552, 0.26237, 1.2407, 0.5]],
};
export const pecaDe = (folha, i) => PECAS[folha][i];
let _gFolha = null;
function geoFolha() {
  if (_gFolha) return _gFolha;
  const g = new THREE.PlaneGeometry(1, 1, 1, 5); g.translate(0, 0.5, 0);
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return _gFolha = g;
}
function virarFolha(sh, vento) {
  sh.uniforms.relogio = relogio;
  sh.vertexShader = 'attribute vec4 aCel;\nattribute vec2 aEixo;\nuniform float relogio;\n' + sh.vertexShader
    .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = aCel.xy + uv * aCel.zw;')
    .replace('#include <begin_vertex>', `
      vec3 pe = ( modelMatrix * instanceMatrix[ 3 ] ).xyz;
      vec2 dirC = normalize( cameraPosition.xz - pe.xz + vec2( 0.0001 ) );
      float ladoF = ( position.x + 0.5 - ( aEixo.x > 0.0 ? aEixo.x : 1.0 + aEixo.x ) );
      float faseV = pe.x * 0.35 + pe.z * 0.27;
      float curva = position.y * position.y * ${vento.toFixed(3)};
      ladoF += ( sin( relogio * 1.15 + faseV ) + 0.45 * sin( relogio * 2.7 + faseV * 2.3 + position.y * 3.0 ) ) * curva;
      vec3 transformed = vec3( dirC.y * ladoF, position.y, - dirC.x * ladoF );`);
}
export function materialFolhas(folha, { vento = 0.02, corte = 0.42, neve = 0 } = {}) {
  const map = textura(folha + '.webp', { aniso: 2 });
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: corte });
  m.onBeforeCompile = sh => {
    virarFolha(sh, vento);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec2 dxF = dFdx( vMapUv ) * 2048.0, dyF = dFdy( vMapUv ) * 2048.0;
      diffuseColor.a *= 1.0 + 0.3 * max( 0.0, 0.5 * log2( max( dot( dxF, dxF ), dot( dyF, dyF ) ) ) );    // de longe a folha não some
      diffuseColor.rgb = pow( diffuseColor.rgb, vec3( 0.84 ) ) * 1.18;
      ${neve ? `diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.91, 1.0 ), smoothstep( 0.06, 0.32, diffuseColor.g ) * ${neve.toFixed(2)} );` : ''}`);
  };
  m.customProgramCacheKey = () => 'folha' + vento + neve;
  const s = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: corte });
  s.onBeforeCompile = sh => virarFolha(sh, vento); s.customProgramCacheKey = () => 'folhaSombra' + vento;
  m.userData.sombra = s;
  return m;
}
// lista: { x, y, z, alt (altura em metros), peca (índice na folha), cor (THREE.Color), espelho }
export function plantar(material, folha, lista, sombra) {
  if (!lista.length) return null;
  const g = geoFolha().clone(), n = lista.length, cel = new Float32Array(n * 4), eixo = new Float32Array(n * 2);
  const im = new THREE.InstancedMesh(g, material, n), m4 = new THREE.Matrix4(), branco = new THREE.Color(1, 1, 1);
  lista.forEach((p, i) => {
    const [u, v, l, a, prop, ex] = PECAS[folha][p.peca], larg = p.alt * prop * (p.largo ?? 1);
    cel.set(p.espelho ? [u + l, v, -l, a] : [u, v, l, a], i * 4); eixo.set([p.espelho ? 1 - ex : ex, 0], i * 2);
    m4.makeScale(larg, p.alt, larg); m4.setPosition(p.x, p.y, p.z); im.setMatrixAt(i, m4);
    im.setColorAt(i, p.cor || branco);
  });
  g.setAttribute('aCel', new THREE.InstancedBufferAttribute(cel, 4)); g.setAttribute('aEixo', new THREE.InstancedBufferAttribute(eixo, 2));
  im.computeBoundingSphere(); im.boundingSphere.radius += 8;
  im.castShadow = !!sombra; im.customDepthMaterial = material.userData.sombra;
  return im;
}
// planos cruzados com um pedaço da folha (árvore que cai, copa das árvores grossas): recorta a uv da geometria
export function recortarUV(g, folha, i, y0 = 0) {
  const [u, v, l, a] = PECAS[folha][i], t = g.attributes.uv;
  for (let k = 0; k < t.count; k++) t.setXY(k, u + t.getX(k) * l, v + (y0 + t.getY(k) * (1 - y0)) * a);
  return g;
}
export const texturaFolha = folha => textura(folha + '.webp', { aniso: 2 });

// ---------------- céu pintado e mata no horizonte (acompanham a câmera)
export function ceuPintado(pronto) {
  const t = textura('ceu_pintado.webp', { aniso: 1 }); t.wrapS = THREE.RepeatWrapping;
  if (t.image && t.image.complete !== false && t.image.width) { Promise.resolve().then(() => pronto(t)); return; }
  carregador.load('img/tex/ceu_pintado.webp', x => { x.colorSpace = THREE.SRGBColorSpace; x.wrapS = THREE.RepeatWrapping; guardadas.set('ceu_pintado.webp', x); pronto(x); }, undefined, () => {});
}
export function malhaCeu(t, tom) {
  const g = new THREE.SphereGeometry(134, 40, 18, 0, Math.PI * 2, 0, THREE.MathUtils.degToRad(98)); g.scale(-1, 1, 1);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, color: tom, fog: false, depthWrite: false, toneMapped: false }));
  m.renderOrder = -10; return m;
}
export function mataDoHorizonte(cena, { neve = false, tom = [1, 1, 1] } = {}) {
  const g = new THREE.CylinderGeometry(122, 122, 27, 48, 1, true); g.translate(0, 7.5, 0); g.scale(-1, 1, 1);
  const map = textura('mata.webp', { aniso: 2 }); map.wrapS = THREE.RepeatWrapping; map.repeat.set(7, 1);
  const cor = { value: new THREE.Color(1, 1, 1) };
  const m = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(...tom), transparent: true, fog: false, depthWrite: false, toneMapped: false });
  m.onBeforeCompile = sh => {
    sh.uniforms.corAr = cor;
    sh.vertexShader = 'varying float vAlt;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAlt = uv.y;');
    sh.fragmentShader = 'uniform vec3 corAr;\nvarying float vAlt;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      ${neve ? 'diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.86, 0.96 ), smoothstep( 0.04, 0.3, diffuseColor.g ) * 0.7 );' : ''}
      diffuseColor.rgb = mix( diffuseColor.rgb, corAr, mix( 0.93, 0.5, smoothstep( 0.05, 0.75, vAlt ) ) );`);
  };
  const o = new THREE.Mesh(g, m); o.renderOrder = -7; o.frustumCulled = false;
  o.onBeforeRender = () => { if (cena.fog) cor.value.copy(cena.fog.color); };
  return o;
}

// ---------------- ar vivo: folhas que caem e pontinhos de luz em volta da câmera (na neve, só a névoa)
export function criarAr({ neve = false, folhas = 70, luzes = 90, corLuz = 0xffe6a0 } = {}) {
  const grupo = new THREE.Group(), CX = 26, CY = 9;
  const faz = (n, frag, tam, uni) => {
    const p = new Float32Array(n * 3), s = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * CX; p[i * 3 + 1] = Math.random() * CY; p[i * 3 + 2] = Math.random() * CX; s[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { relogio, escala: { value: 500 }, ...uni }, transparent: true, depthWrite: false, blending: uni.soma ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute float aS; uniform float relogio, escala; varying float vS, vA;
        void main() {
          float t = relogio; vS = aS; vec3 q = position;
          q += vec3( t * ( 0.35 + aS * 0.3 ) + sin( t * 0.9 + aS * 40.0 ) * 0.5, - t * ${uni.soma ? '0.05' : '( 0.45 + aS * 0.35 )'}, t * 0.2 + cos( t * 0.7 + aS * 25.0 ) * 0.4 );
          vec3 c = cameraPosition - vec3( ${CX / 2}.0, 0.0, ${CX / 2}.0 ); c.y = 0.0;
          q.xz = c.xz + mod( q.xz - c.xz, ${CX}.0 ); q.y = mod( q.y, ${CY}.0 );
          vec4 mv = viewMatrix * vec4( q, 1.0 ); float d = - mv.z;
          vA = smoothstep( 13.0, 8.0, d ) * smoothstep( 0.8, 2.2, d ) * smoothstep( 0.0, 0.5, q.y );
          gl_PointSize = ${tam} * ( 0.6 + aS * 0.7 ) * escala / max( d, 0.5 ); gl_Position = projectionMatrix * mv;
        }`, fragmentShader: frag,
    });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.onBeforeRender = r => { m.uniforms.escala.value = r.domElement.height * 0.7; }; grupo.add(o); return o;
  };
  if (!neve && folhas) faz(folhas, `uniform float relogio; varying float vS, vA;
    void main() {
      float a = relogio * ( 1.2 + vS * 2.0 ) + vS * 40.0; vec2 p = gl_PointCoord - 0.5; p = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * p * 2.0;
      p.y *= 1.5 + 1.2 * abs( sin( a * 1.3 ) ); float f = 1.0 - smoothstep( 0.78, 0.95, abs( p.y ) / max( 0.001, ( 1.0 - p.x * p.x ) * 0.9 ) ); if ( abs( p.x ) > 0.97 || f < 0.05 ) discard;
      vec3 c = mix( vec3( 0.80, 0.42, 0.10 ), vec3( 0.55, 0.62, 0.16 ), step( 0.55, vS ) ); c = mix( c, vec3( 0.90, 0.68, 0.18 ), step( 0.8, vS ) );
      c *= 0.75 + 0.35 * step( 0.0, p.y ); gl_FragColor = vec4( c, f * vA ); 
      #include <colorspace_fragment>
    }`, '0.12', {});
  if (luzes) faz(luzes, `uniform vec3 cor; uniform float relogio; varying float vS, vA;
    void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; float k = pow( max( 0.0, 1.0 - d ), 2.2 ) * ( 0.55 + 0.45 * sin( relogio * ( 0.8 + vS ) + vS * 60.0 ) ); gl_FragColor = vec4( cor * k * vA * 0.9, 1.0 ); }`, '0.075', { cor: { value: new THREE.Color(corLuz) }, soma: true });
  return grupo;
}
// feixes de sol inclinados e névoa rasteira na beira da mata (recortes macios que olham para a câmera)
export function feixesENevoa({ feixes = [], nevoa = [], corFeixe = 0xffeebb, corNevoa = 0xe8f0e4, forca = 0.16, forcaNevoa = 0.3, inclina = 0.4 }) {
  const grupo = new THREE.Group();
  const faz = (lista, frag, uni, vert) => {
    if (!lista.length) return;
    const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0);
    const m = new THREE.ShaderMaterial({ uniforms: { relogio, ...uni }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: uni.soma ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `uniform float relogio; varying vec2 vU; varying float vF, vA;
        void main() { vU = uv; vec3 pe = instanceMatrix[ 3 ].xyz; vec3 t = vec3( instanceMatrix[ 0 ].x, instanceMatrix[ 1 ].y, 0.0 ); vF = fract( pe.x * 0.37 + pe.z * 0.71 );
          vec2 d = normalize( cameraPosition.xz - pe.xz ); float l = position.x * t.x; ${vert}
          vec3 q = pe + vec3( d.y * l, position.y * t.y, - d.x * l ); float dist = distance( cameraPosition.xz, pe.xz ); vA = smoothstep( 1.5, 6.0, dist ) * smoothstep( 60.0, 34.0, dist );
          gl_Position = projectionMatrix * viewMatrix * vec4( q, 1.0 ); }`, fragmentShader: 'uniform vec3 cor; uniform float forca, relogio; varying vec2 vU; varying float vF, vA;\n' + frag });
    const im = new THREE.InstancedMesh(g, m, lista.length), m4 = new THREE.Matrix4();
    lista.forEach((p, i) => { m4.makeScale(p.l, p.a, 1); m4.setPosition(p.x, p.y, p.z); im.setMatrixAt(i, m4); }); im.computeBoundingSphere(); im.boundingSphere.radius += 6; im.renderOrder = 3; grupo.add(im); return m;
  };
  grupo.userData.feixe = faz(feixes, `void main() { float x = abs( vU.x - 0.5 ) * 2.0; float k = pow( 1.0 - x, 1.6 ) * smoothstep( 0.0, 0.3, vU.y ) * smoothstep( 1.0, 0.7, vU.y );
    k *= 0.7 + 0.3 * sin( relogio * 0.35 + vF * 30.0 ); gl_FragColor = vec4( cor * k * forca * vA, 1.0 ); }`, { cor: { value: new THREE.Color(corFeixe) }, forca: { value: forca }, soma: true }, `l += position.y * t.y * ${inclina.toFixed(2)} * d.y;`);
  grupo.userData.nevoa = faz(nevoa, `void main() { vec2 p = vec2( ( vU.x - 0.5 ) * 2.0, ( vU.y - 0.32 ) * ( vU.y < 0.32 ? 3.1 : 1.47 ) );
    float o = sin( vU.x * 9.0 + relogio * 0.25 + vF * 20.0 ) * 0.16 + sin( vU.x * 17.0 - relogio * 0.2 + vF * 9.0 ) * 0.08; float k = 1.0 - smoothstep( 0.1, 1.0, length( p ) + o * vU.y );
    gl_FragColor = vec4( cor, k * forca * vA ); }`, { cor: { value: new THREE.Color(corNevoa) }, forca: { value: forcaNevoa } }, 'l += sin( relogio * 0.12 + vF * 12.0 ) * 1.2;');
  return grupo;
}
// água pintada: ondas claras que correm e brilho do céu
export function materialAgua(cor = 0x3f8f96) {
  const m = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.16, metalness: 0.2, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.relogio = relogio;
    sh.vertexShader = 'varying vec3 vMun;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMun = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    sh.fragmentShader = 'varying vec3 vMun;\nuniform float relogio;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 a = vMun.xz; float t = relogio;
      float o1 = sin( a.x * 2.1 + sin( a.y * 1.3 + t * 0.9 ) * 1.4 + t * 1.6 ), o2 = sin( a.y * 3.3 + sin( a.x * 1.9 - t * 0.7 ) * 1.2 - t * 1.1 );
      float risco = smoothstep( 0.86, 0.99, o1 * 0.55 + o2 * 0.55 + 0.1 );
      diffuseColor.rgb *= 0.86 + 0.2 * ( o1 * 0.5 + 0.5 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.97, 0.96 ), risco * 0.75 );`);
  };
  m.customProgramCacheKey = () => 'aguaP';
  return m;
}
