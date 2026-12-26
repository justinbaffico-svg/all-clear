// Everything you see. The room is six pre-rendered faces around a fixed camera; the night, the wet glass,
// the levers and the diagram are live. Colours stay in display space from texture to screen.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { W as FW, H as FH, GLASS } from './fog.js';

THREE.ColorManagement.enabled = false;
const V3 = THREE.Vector3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
export const LEVER_X = [0, -.3375, -.2025, -.0675, .0675, .2025, .3375];
const REST = -.27, PULL = .15, COLOURS = ['', '#a5281f', '#234e86', '#23231f', '#6b4527', '#2f6844', '#e4dfcf'];
// Where things happen in the painted view, as fractions of the window.
export const PATH = { TUNNEL: [.302, .205], HOLD: [.432, .165], JUNCTION: [.55, .16], TOWN: [.80, .165], SPUR: [.585, -.2] };
const SIGNAL_X = .497;

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.25+vn(p*4.1+3.7)*.125+vn(p*8.3)*.0625;}`;
const FLAT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const WORLD = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

const OUTSIDE = `precision highp float;varying vec2 vUv;uniform sampler2D tNight,tDawn;uniform float uT,uDawn,uArm,uPoints,uMist,uCross,uLit;uniform vec2 uPlate;${NOISE}
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
void main(){vec2 q=vec2((vUv.x-.5)*uPlate.x+.5,(vUv.y-.5)*uPlate.y+.5);
 vec3 c=texture2D(tNight,q).rgb*1.18;if(uDawn>.001)c=mix(c,texture2D(tDawn,q).rgb,uDawn);
 float A=2.842;vec2 p=vec2(vUv.x*A,vUv.y);
 float m=fbm(vec2(p.x*1.6-uT*.035,p.y*5.+uT*.01));float band=smoothstep(.02,.26,vUv.y)*smoothstep(.62,.24,vUv.y);
 c=mix(c,mix(vec3(.20,.29,.32),vec3(.86,.74,.64),uDawn),clamp(band*(m-.28)*uMist*1.5,0.,.75));
 vec2 s=vec2(${SIGNAL_X}*A,.175);float post=smoothstep(.0085,.006,abs(p.x-s.x))*step(s.y,p.y)*step(p.y,.70);
 float lad=smoothstep(.004,.002,abs(p.x-s.x-.024))*step(s.y,p.y)*step(p.y,.62)+smoothstep(.003,.0015,abs(fract(p.y*42.)-.5)/42.)*step(s.x,p.x)*step(p.x,s.x+.024)*step(s.y,p.y)*step(p.y,.62);
 vec3 dark=mix(vec3(.035,.05,.055),vec3(.16,.13,.12),uDawn);c=mix(c,dark,clamp(post+lad*.8,0.,1.));
 float fin=smoothstep(.011,.0,length(p-vec2(s.x,.715)));c=mix(c,dark,fin);
 vec2 o=vec2(s.x,.655);float a=uArm*.86;vec2 d=vec2(-cos(a),sin(a));vec2 r=p-o;float u=dot(r,d),v=dot(r,vec2(-d.y,d.x));
 float arm=smoothstep(.0205,.0175,abs(v))*smoothstep(-.03,-.027,u)*smoothstep(.145,.142,u);
 vec3 ac=mix(vec3(.50,.075,.05),vec3(.72,.70,.62),smoothstep(.004,.002,abs(u-.112)-.007));c=mix(c,ac*mix(.95,1.5,uDawn),arm);
 vec2 lp=o+vec2(.031,-.004);float L=length(p-lp);vec3 lc=mix(vec3(1.,.14,.07),vec3(.16,1.,.55),step(.5,uArm));c=mix(c,lc*1.1,smoothstep(.0125,.009,L)*uLit);c+=lc*.13*exp(-L*24.)*uLit;
 vec2 jp=vec2(.603*A,.205);vec2 jq=p-jp;float bx=step(abs(jq.x),.017)*step(abs(jq.y),.021);c=mix(c,vec3(.03,.035,.035),bx);
 vec3 jc=mix(vec3(.92,.95,.88),vec3(1.,.62,.12),uPoints);float ang=uPoints*-.8;vec2 jr=mat2(cos(ang),-sin(ang),sin(ang),cos(ang))*jq;float bar=smoothstep(.0045,.003,abs(jr.y))*step(abs(jr.x),.0125);c=mix(c,jc*1.1,bar*uLit);c+=jc*.085*exp(-length(jq)*30.)*uLit;
 float sl=vn(vec2(p.x*170.+p.y*26.,p.y*5.+uT*7.));c+=vec3(.05,.065,.07)*smoothstep(.86,1.,sl)*(1.-uDawn);
 gl_FragColor=vec4(c,1.);}`;

const GLASSF = `precision highp float;varying vec2 vUv;uniform sampler2D tOut,tFig,tFog,tBack;uniform float uT,uLamp,uDawn,uReveal,uBelow;uniform vec2 uGrid;uniform vec4 uLan[3];uniform float uClose[3];${NOISE}
vec2 fg(vec2 uv){return texture2D(tFog,uv).rg;}
vec4 soft(sampler2D t,vec2 uv,float lod,float r){vec4 c=vec4(0.);float a=h21(gl_FragCoord.xy)*6.283;for(int i=0;i<9;i++){float f=(float(i)+.5)/9.;float g=a+float(i)*2.39996;c+=textureLod(t,uv+vec2(cos(g),sin(g)*2.842)*sqrt(f)*r,lod);}return c/9.;}
void main(){vec2 uv=vUv;vec2 px=1./uGrid;vec2 g=fg(uv);
 float fine=vn(uv*vec2(900.,316.)),mid=vn(uv*vec2(260.,92.));
 float fog=g.x;fog=smoothstep(.0,1.,clamp(fog+(mid-.5)*.34*fog*(1.-fog)*4.+(fine-.5)*.22*(1.-fog)*step(.02,fog)*4.*fog,0.,1.));
 vec2 grad=vec2(fg(uv+vec2(px.x,0.)).x-fg(uv-vec2(px.x,0.)).x,fg(uv+vec2(0.,px.y)).x-fg(uv-vec2(0.,px.y)).x);
 float wet=g.y;vec2 cell=uv*vec2(190.,67.);vec2 id=floor(cell);vec2 f=fract(cell)-.5;vec2 off=vec2(h21(id),h21(id+9.1))-.5;float sz=h21(id+3.3);float bead=smoothstep(.34*sz,.0,length(f-off*.5))*step(.52,sz)*clamp(wet*1.5+fog*.10,0.,1.);
 vec2 bn=(f-off*.5)*bead;vec2 ref=grad*vec2(.010,.028)+bn*vec2(.035,.09)+(vec2(vn(uv*vec2(60.,14.)+uT*.02),vn(uv*vec2(50.,12.)+5.))-.5)*wet*.008;
 vec3 clear=texture2D(tOut,uv+ref).rgb;vec4 cf=texture2D(tFig,uv+ref);clear=mix(clear,cf.rgb/max(cf.a,.001)*1.25,cf.a*uReveal);
 float refl=exp(-length((uv-vec2(.5,1.02))*vec2(2.6,1.5))*3.2);clear+=vec3(1.,.66,.32)*refl*.13*uLamp;vec2 rq=vec2(.5-(uv.x-.5)*2.7/1.6*1.3,.5+((uv.y*.95-.3)/1.6)*1.3)+ref*.5;float rin=smoothstep(0.,.08,rq.x)*smoothstep(1.,.92,rq.x)*smoothstep(1.,.92,rq.y);clear+=texture2D(tBack,rq).rgb*.105*uLamp*rin;clear*=1.-.10*wet;
 vec3 b=soft(tOut,uv,3.,.022).rgb;
 float lampy=uLamp*(.55+.45*exp(-length((uv-vec2(.5,.9))*vec2(1.7,1.))*1.3));
 vec3 veil=mix(vec3(.115,.165,.185),vec3(.56,.43,.29),lampy*.52);veil=mix(veil,vec3(.95,.78,.60),uDawn*.7);
 vec3 fogc=b*.74+veil*(.42+.10*(mid-.5)+.07*(fine-.5));
 float cl=max(uClose[0],max(uClose[1],uClose[2]));float fr=mix(.0085,.0095,cl);vec4 fgx=soft(tFig,uv+(vec2(mid,fine)-.5)*.0012,mix(2.2,2.6,cl),fr);
 float body=smoothstep(.04,.85,fgx.a);fogc=mix(fogc,vec3(.018,.026,.03)+veil*.07,body*(.80+.14*cl)*(1.-uDawn*.4)*(1.-uReveal*.45));fogc+=fgx.rgb*uReveal*.55;
 for(int i=0;i<3;i++){vec4 l=uLan[i];float d=length((uv-l.xy)*vec2(2.842,1.));fogc+=vec3(.90,.93,.80)*l.w*(exp(-d*d/(l.z*l.z*.10))*.85+exp(-d/(l.z*1.1))*.20);clear+=vec3(1.,.85,.6)*l.w*uReveal*exp(-d*d/(l.z*l.z*.2))*.4;}
 vec3 c=mix(clear,fogc,fog);
 float edge=clamp(length(grad)*2.4,0.,1.);c+=mix(vec3(.12,.17,.19),vec3(.55,.40,.22),lampy)*edge*.16*(1.-abs(fog-.5));
 c+=vec3(.75,.85,.9)*bead*max(0.,dot(normalize(vec3(bn*7.,.35)),normalize(vec3(-.35,.75,.5))))*.26*(.35+uLamp*.65+uDawn);
 float fr2=smoothstep(.10+.05*uBelow,.0,uv.y+(mid-.5)*.05)*uBelow*.12;c+=vec3(.5,.62,.66)*fr2*fine*fog;
 vec2 e=min(uv,1.-uv)*vec2(2.7,.95);c*=.72+.28*smoothstep(0.,.05,min(e.x,e.y));
 gl_FragColor=vec4(c,1.);}`;

const FACE = `precision highp float;varying vec2 vUv;uniform sampler2D tLamp,tMoon,tDawn;uniform float uLamp,uMoon,uDawn,uHas,uStove;
void main(){vec4 l=texture2D(tLamp,vUv),m=texture2D(tMoon,vUv);vec3 c=l.rgb*uLamp+m.rgb*uMoon*(1.-uLamp*.96);vec3 d=mix(l.rgb*vec3(1.05,.93,.80)+m.rgb*.5,texture2D(tDawn,vUv).rgb,uHas);c=mix(c,d,uDawn);gl_FragColor=vec4(c,l.a);}`;
const PROP = `precision highp float;varying vec2 vUv;uniform sampler2D map;uniform float uLamp,uMoon,uDawn,uGlow;uniform vec3 uTint;
void main(){vec3 t=texture2D(map,vUv).rgb;float g=dot(t,vec3(.3,.55,.15));vec3 c=t*uLamp+mix(vec3(g),t,.55)*vec3(.34,.50,.58)*.62*uMoon*(1.-uLamp*.96);c=mix(c,t*vec3(1.12,.98,.82),uDawn);c+=uTint*uGlow;gl_FragColor=vec4(c,1.);}`;
const POST = `precision highp float;varying vec2 vUv;uniform sampler2D t;uniform float uT,uFade,uDread,uTurn,uWarm;uniform vec2 uRes;${NOISE}
void main(){vec2 q=vUv-.5;vec3 c=vec3(0.);
 if(abs(uTurn)>.002){for(int i=0;i<10;i++)c+=texture2D(t,vUv+vec2((float(i)-4.5)*uTurn*.022,0.)).rgb;c*=.1;}
 else{float k=uDread*.0035*dot(q,q)*4.;c=vec3(texture2D(t,vUv+q*k).r,texture2D(t,vUv).g,texture2D(t,vUv-q*k).b);}
 float l=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(l)*vec3(.88,1.,1.04),uDread*.28);
 c=mix(c*c*(3.-2.*c),c,.45);float v=smoothstep(.80,.16,length(q*vec2(min(1.,uRes.x/uRes.y*1.3),1.)));c*=mix(1.,v,.62*(1.-uWarm)+uDread*.22);
 float n=h21(floor(gl_FragCoord.xy*.75)+fract(uT)*vec2(91.7,37.3))-.5;c+=n*(.030+.028*uDread)*(1.-l*.6);
 gl_FragColor=vec4(c*uFade,1.);}`;

const load = new THREE.TextureLoader();
function tex(url, mip = false) {
  return new Promise(ok => load.load(url, t => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = 4; ok(t); }, undefined, () => { console.warn('missing ' + url); ok(null); }));
}
const pixel = (r, g, b, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };

export async function createView(canvas, onProgress = () => {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.autoClear = true; gl.setClearColor(0x050809, 1);
  const names = ['front', 'back', 'left', 'right', 'up', 'down'], jobs = {}; let done = 0, total = 0;
  const want = (key, p) => { total++; jobs[key] = p.then(v => { onProgress(++done / total); return v; }); };
  for (const f of names) { want(f + 'L', tex(`assets/box/${f}_lamp.webp`)); want(f + 'M', tex(`assets/box/${f}_moon.webp`)); }
  want('frontD', tex('assets/box/front_dawn.webp')); want('backD', tex('assets/box/back_dawn.webp')); want('downD', tex('assets/box/down_dawn.webp'));
  want('night', tex('assets/paint/night.webp')); want('dawn', tex('assets/paint/dawn.webp'));
  for (const f of ['walk1', 'walk2', 'stand', 'raise', 'near', 'relief']) want(f, tex(`assets/paint/${f}.webp`, true));
  want('props', new GLTFLoader().loadAsync('assets/box/props.glb').catch(e => { console.warn('missing props', e); return null; }));
  const T = {}; for (const k in jobs) T[k] = await jobs[k];

  const light = { uLamp: { value: 1 }, uMoon: { value: 1 }, uDawn: { value: 0 } };
  const door = { value: 0 };
  const cam = new THREE.PerspectiveCamera(60, 1, .05, 30); cam.position.set(0, 1.55, 0); cam.rotation.order = 'YXZ';
  const scene = new THREE.Scene(), quad = new THREE.PlaneGeometry(2, 2);

  // ---- The night outside
  const mips = { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false };
  const outRT = new THREE.WebGLRenderTarget(1536, 540, mips), figRT = new THREE.WebGLRenderTarget(1024, 360, mips);
  const outMat = new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: OUTSIDE, depthTest: false, uniforms: { tNight: { value: T.night || pixel(20, 35, 42) }, tDawn: { value: T.dawn || pixel(230, 190, 150) }, uT: { value: 0 }, uDawn: light.uDawn, uArm: { value: 0 }, uPoints: { value: 0 }, uMist: { value: .8 }, uCross: { value: 0 }, uLit: { value: 1 }, uPlate: { value: new THREE.Vector2(1, 1) } } });
  if (T.night) { const a = T.night.image.width / T.night.image.height, w = 2.842; if (a > w) outMat.uniforms.uPlate.value.x = w / a; else outMat.uniforms.uPlate.value.y = a / w; }
  const outScene = new THREE.Scene(); outScene.add(new THREE.Mesh(quad, outMat)); const flatCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), dummy = new THREE.Camera();
  const POSE = { walk1: [.825, .437], walk2: [.886, .437], stand: [.12, .31], raise: [.28, .77], near: [.2, .3] };
  const figScene = new THREE.Scene(), figs = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, premultipliedAlpha: false })); m.visible = false; figScene.add(m); return m; });

  // ---- The window
  const fogTex = new THREE.DataTexture(new Uint8Array(FW * FH * 4), FW, FH, THREE.RGBAFormat); fogTex.magFilter = fogTex.minFilter = THREE.LinearFilter;
  const lan = [0, 1, 2].map(() => new THREE.Vector4(0, 0, .1, 0)), close = [0, 0, 0];
  const glassMat = new THREE.ShaderMaterial({ vertexShader: WORLD, fragmentShader: GLASSF, depthTest: false, depthWrite: false, uniforms: { tOut: { value: outRT.texture }, tFig: { value: figRT.texture }, tFog: { value: fogTex }, tBack: { value: T.backL || pixel(60, 45, 30) }, uT: outMat.uniforms.uT, uLamp: light.uLamp, uDawn: light.uDawn, uReveal: { value: 0 }, uBelow: { value: 0 }, uGrid: { value: new THREE.Vector2(FW, FH) }, uLan: { value: lan }, uClose: { value: close } } });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(GLASS.w, GLASS.h), glassMat); glass.position.set(0, 1.25 + GLASS.h / 2, -1.6); glass.renderOrder = 0; scene.add(glass);

  // ---- The room
  const D = 6, spin = { front: [0, 0, 0], back: [0, Math.PI, 0], left: [0, Math.PI / 2, 0], right: [0, -Math.PI / 2, 0], up: [Math.PI / 2, 0, 0], down: [-Math.PI / 2, 0, 0] }, faces = {};
  for (const f of names) {
    const mat = new THREE.ShaderMaterial({ vertexShader: WORLD, fragmentShader: FACE, transparent: true, depthTest: false, depthWrite: false, uniforms: { tLamp: { value: T[f + 'L'] || pixel(60, 45, 30, f === 'front' ? 0 : 255) }, tMoon: { value: T[f + 'M'] || pixel(12, 20, 24) }, tDawn: { value: T[f + 'D'] || pixel(200, 160, 120) }, uHas: { value: T[f + 'D'] ? 1 : 0 }, ...light, ...(f === 'back' || f === 'down' ? { uDawn: door } : {}) } });
    const m = faces[f] = new THREE.Mesh(new THREE.PlaneGeometry(D * 2.0005, D * 2.0005), mat); m.rotation.set(...spin[f]); m.position.set(0, 0, -D).applyEuler(m.rotation).add(new V3(0, 1.55, 0)); m.renderOrder = 1; scene.add(m);
  }
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: T.relief, transparent: true, depthTest: false, opacity: 0 })); relief.renderOrder = 2; relief.rotation.y = Math.PI; if (T.relief) { const h = 1.72; relief.scale.set(h * T.relief.image.width / T.relief.image.height, h, 1); } relief.position.set(.45, .86, 2.05); relief.visible = false; scene.add(relief);

  // ---- Moving parts
  const props = {}, propMat = map => new THREE.ShaderMaterial({ vertexShader: WORLD, fragmentShader: PROP, transparent: true, uniforms: { map: { value: map }, uGlow: { value: 0 }, uTint: { value: new THREE.Color(1, .7, .3) }, ...light } });
  const own = new THREE.Group(); scene.add(own);
  if (T.props) { const all = []; T.props.scene.updateMatrixWorld(true); T.props.scene.traverse(o => { if (/^(Lever_\d|Plunger|Bolt|Board)$/.test(o.name)) all.push(o); }); for (const o of all) { props[o.name] = o; own.attach(o); o.traverse(m => { if (m.isMesh) { const map = m.material.map || m.material.emissiveMap; if (map) map.colorSpace = THREE.NoColorSpace, map.needsUpdate = true; m.material = propMat(map || pixel(120, 100, 70)); m.renderOrder = 3; } }); } }
  const boardCanvas = Object.assign(document.createElement('canvas'), { width: 1160, height: 500 }), boardTex = new THREE.CanvasTexture(boardCanvas); boardTex.colorSpace = THREE.NoColorSpace; boardTex.anisotropy = 4;
  const board = new THREE.Group(); scene.add(board);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.08, .42), new THREE.MeshBasicMaterial({ map: boardTex, transparent: true })); face.renderOrder = 4; face.position.z = .035;
  if (props.Board) { props.Board.traverse(o => { if (o.name === 'BoardFace') o.visible = false; }); props.Board.position.set(0, 0, 0); board.add(props.Board); }
  board.add(face);
  const levers = LEVER_X.map((x, n) => {
    if (!n) return null; const g = props['Lever_' + n] || new THREE.Group(); if (!props['Lever_' + n]) { g.position.set(x, .2, -1.1); const b = new THREE.Mesh(new THREE.BoxGeometry(.03, .85, .02), new THREE.MeshBasicMaterial({ color: COLOURS[n] })); b.position.y = .42; b.renderOrder = 3; g.add(b); scene.add(g); }
    const c = Object.assign(document.createElement('canvas'), { width: 256, height: 176 }), x2 = c.getContext('2d'), names = ['', 'HOME', 'LOCK', 'POINTS', 'SPUR GATE', 'CROSSING', 'ALL CLEAR'], ink = n === 6 ? '#1d1c18' : '#f3ecd8';
    x2.fillStyle = '#0b0b0a'; x2.fillRect(0, 0, 256, 176); x2.fillStyle = COLOURS[n]; x2.fillRect(7, 7, 242, 162); x2.strokeStyle = ink; x2.lineWidth = 4; x2.strokeRect(16, 16, 224, 144);
    x2.fillStyle = ink; x2.textAlign = 'center'; x2.textBaseline = 'middle'; x2.font = '700 88px "Cabin Condensed", "Gill Sans", sans-serif'; x2.fillText(n, 128, 68); x2.font = `700 ${n === 6 || n === 4 ? 44 : 47}px "Cabin Condensed", "Gill Sans", sans-serif`; x2.fillText(names[n], 128, 130, 206);
    for (let i = 0; i < 240; i++) { x2.fillStyle = `rgba(${i % 3 ? '20,15,10' : '230,215,180'},${Math.random() * .13})`; x2.fillRect(Math.random() * 256, Math.random() * 176, Math.random() * 7, Math.random() * 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; const plate = new THREE.Mesh(new THREE.PlaneGeometry(.124, .085), propMat(t)); plate.position.set(0, .655, .026); plate.renderOrder = 4; g.add(plate);
    return { g, plate, lean: REST, target: REST, vel: 0, shake: 0, glow: 0 };
  });
  const seal = new THREE.Mesh(new THREE.CircleGeometry(.021, 18), new THREE.MeshBasicMaterial({ color: '#8e1f17', transparent: true })); seal.position.set(.05, .69, .034); seal.renderOrder = 5; levers[5].g.add(seal);

  // ---- Final pass
  let rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4 }); const postMat = new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: POST, depthTest: false, uniforms: { t: { value: rt.texture }, uT: outMat.uniforms.uT, uFade: { value: 0 }, uDread: { value: 0 }, uTurn: { value: 0 }, uWarm: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } } });
  const postScene = new THREE.Scene(); postScene.add(new THREE.Mesh(quad, postMat));

  const S = { yaw: 0, pitch: 0, side: 'front', turnT: 1, from: 0, wide: false, tanV: .9, shift: 0, calm: false, quality: 1 };
  let w = 0, h = 0, slow = 0, frames = 0;
  function resize() {
    w = innerWidth; h = innerHeight; const dpr = Math.min(devicePixelRatio || 1, 2) * S.quality; gl.setPixelRatio(dpr); gl.setSize(w, h, false); rt.setSize(Math.round(w * dpr), Math.round(h * dpr)); postMat.uniforms.uRes.value.set(w, h);
    const a = w / h; S.wide = a >= 1.7; S.tanV = S.wide ? .64 : Math.max(.88, .41 / a); S.shift = S.wide ? (h < 520 ? -.1 : -.13) : 0;
    if (S.wide) { const ht = S.tanV * a; board.position.set(-Math.min(.86, ht - .43) * 1.42, 1.93, -1.42); board.scale.setScalar(.9); board.rotation.y = .12; } else { board.position.set(0, 2.5, -1.45); board.scale.setScalar(1); board.rotation.y = 0; }
    for (let n = 1; n < 7; n++) levers[n].g.position.x = LEVER_X[n] * (S.wide && h < 520 ? 1.42 : 1);
  }
  addEventListener('resize', resize); resize();
  function aim(sway) {
    const back = ease(S.side === 'back' ? S.turnT : 1 - S.turnT); S.yaw = Math.PI * back; const pitch = mix(0, S.wide ? -.60 : -.55, back);
    cam.aspect = w / h; cam.fov = 2 * Math.atan(S.tanV) * 180 / Math.PI; cam.rotation.set(pitch + sway[1], S.yaw + sway[0], sway[2]); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] += S.shift / S.tanV * (1 - back); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
  }

  const ray = new THREE.Raycaster(), hit = new V3(), plane = new THREE.Plane();
  const onPlane = (x, y, normal, point) => { ray.setFromCamera({ x: x / w * 2 - 1, y: 1 - y / h * 2 }, cam); plane.setFromNormalAndCoplanarPoint(normal, point); return ray.ray.intersectPlane(plane, hit); };
  const Z = new V3(0, 0, 1), Y = new V3(0, 1, 0);

  const view = {
    S, light, door, levers, props, boardCanvas, boardTex, gl, cam, relief,
    uniforms: { out: outMat.uniforms, glass: glassMat.uniforms, post: postMat.uniforms },
    resize,
    setLever(n, on) { levers[n].target = on ? PULL : REST; },
    dragLever(n, k) { const l = levers[n]; l.drag = k; },                 // k 0..1 while held, null on release
    kick(n) { levers[n].shake = 1; },
    seal(on) { seal.visible = on; },
    turn(side) { if (side === S.side || S.turnT < 1) return false; S.side = side; S.turnT = 0; return true; },
    get turning() { return S.turnT < 1; },
    // Which thing is under a finger. The front wall is laid out in bands: window, sill, levers.
    pick(x, y) {
      if (S.turnT < 1) return null;
      if (S.side === 'front') {
        let p = onPlane(x, y, Z, new V3(0, 0, -1.3)), best = null; if (p && p.y < 1.08) for (let n = 1; n < 7; n++) { const q = view.where('lever', n) || { x: 1e9, y: 0 }, gap = Math.abs(view.where('lever', n === 6 ? 5 : n + 1)?.x - q.x) || 60, d = Math.abs(q.x - x); if (d < Math.max(30, gap * .62) && (!best || d < best.d)) best = { d, n }; } if (best) return { kind: 'lever', n: best.n };
        p = onPlane(x, y, Z, new V3(0, 0, -1.45)); if (p && p.y > 1.12 && p.y < 1.44) { if (Math.abs(p.x - .4) < .12) return { kind: 'bell' }; if (Math.abs(p.x + .4) < .15 && p.y < 1.42) return { kind: 'phone' }; }
        if (p && Math.abs(p.x - .1) < .16 && p.y > 1.06 && p.y < 1.245) return { kind: 'card' };
        const g = view.glassAt(x, y); if (g && g.u > -.03 && g.u < 1.03 && g.v > -.06 && g.v < 1.06) return { kind: 'glass', ...g };
      } else {
        let p = onPlane(x, y, Y, new V3(0, 0, 0)); if (p && Math.abs(p.x) < .5 && p.z > .8 && p.z < 1.7) return { kind: 'hatch' };
        p = onPlane(x, y, Z, new V3(0, 0, 1.95)); if (p && Math.abs(p.x - .45) < .5 && p.y > .1 && p.y < 2.2) return { kind: 'door' }; if (p && p.x < -.1 && p.x > -1.1 && p.y > .55 && p.y < 1.3) return { kind: 'book' };
      }
      return { kind: 'none' };
    },
    glassAt(x, y) { const p = onPlane(x, y, Z, new V3(0, 0, -1.6)); return p && p.z < 0 ? { u: p.x / GLASS.w + .5, v: (p.y - 1.25) / GLASS.h } : null; },
    // Screen position of a thing, for the hint ring.
    where(kind, n) {
      const at = { strip: () => new V3(0, 1.075, -1.42), lever: () => { const l = levers[n]; return new V3(0, .74, 0).applyMatrix4(l.g.matrixWorld); }, bell: () => new V3(.4, 1.34, -1.43), phone: () => new V3(-.4, 1.31, -1.43), card: () => new V3(.12, 1.17, -1.38), glass: () => new V3(0, 1.66, -1.6), hatch: () => new V3(0, .02, 1.25), door: () => new V3(.45, 1.1, 2), book: () => new V3(-.55, .85, 1.75) }[kind]();
      const p = at.project(cam); return p.z > 1 || Math.abs(p.x) > 1.12 || Math.abs(p.y) > 1.05 ? null : { x: (p.x * .5 + .5) * w, y: (.5 - p.y * .5) * h };
    },
    // figures: [{ x, y, h, pose, flip, lamp, close, dim }], in window fractions
    figures(list) {
      figs.forEach((m, i) => {
        const f = list[i], t = f && T[f.pose]; m.visible = !!t; lan[i].w = 0; close[i] = 0; if (!t) return;
        const wd = f.h * t.image.width / t.image.height / 2.842; m.material.map = t; m.material.opacity = f.dim ?? 1; m.scale.set(wd * (f.flip ? -1 : 1), f.h, 1); m.material.side = THREE.DoubleSide; m.position.set(f.x, f.y + f.h / 2, 0); close[i] = f.close || 0;
        const [lx, ly] = POSE[f.pose]; lan[i].set(f.x + (lx - .5) * wd * (f.flip ? -1 : 1), f.y + ly * f.h, .035 + f.h * .11, (f.lamp ?? 1) * (f.dim ?? 1));
      });
    },
    render(t, dt, fog, motion) {
      outMat.uniforms.uT.value = t % 600; if (S.turnT < 1) S.turnT = Math.min(1, S.turnT + dt / (S.calm ? .28 : .62));
      const k = S.calm ? 0 : 1, sway = [Math.sin(t * .31) * .0035 * k + (motion?.x || 0), Math.sin(t * .47 + 1) * .0028 * k + (motion?.y || 0), Math.sin(t * .23) * .0016 * k]; aim(sway);
      postMat.uniforms.uTurn.value = S.turnT < 1 && !S.calm ? Math.sin(S.turnT * Math.PI) * 2.2 : 0;
      for (const l of levers) if (l) {
        const goal = l.drag != null ? mix(REST, PULL, l.drag) : l.target; l.vel += (goal - l.lean) * (l.drag != null ? 900 : 420) * dt; l.vel *= Math.exp(-dt * (l.drag != null ? 40 : 17)); l.lean += l.vel * dt; l.shake = Math.max(0, l.shake - dt * 3);
        l.g.rotation.x = l.lean + Math.sin(l.shake * 34) * .035 * l.shake; l.plate.material.uniforms.uGlow.value = l.glow * (.10 + .08 * Math.sin(t * 4)); l.plate.material.uniforms.uTint.value.set(1, .75, .4);
      }
      fogTex.image.data.set(fog.data); fogTex.needsUpdate = true;
      const front = S.side === 'front' || S.turnT < 1;
      if (front) { gl.setRenderTarget(outRT); gl.render(outScene, dummy); gl.setRenderTarget(figRT); gl.setClearColor(0, 0); gl.clear(); gl.render(figScene, flatCam); gl.setClearColor(0x050809, 1); }
      gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null); gl.render(postScene, dummy);
      // Drop resolution once or twice on slow phones.
      if (++frames > 90 && dt < .2) { slow = mix(slow, dt, .02); if (slow > 1 / 38 && S.quality > .55 && document.visibilityState === 'visible') { S.quality *= .8; slow = 0; frames = 0; resize(); } }
    },
  };
  return view;
}
