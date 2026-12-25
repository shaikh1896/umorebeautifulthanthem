/* The garden. Every flower is a small picture (day + glowing night twin) standing in a 3D field. */
(() => {
const $ = id => document.getElementById(id), T = THREE;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const small = Math.min(innerWidth, innerHeight) < 600 || /Mobi|Android/i.test(navigator.userAgent);
const put = (box, words) => [...$(box).children].forEach((p, i) => p.textContent = words[i] || '');

/* ---------- words ---------- */
$('gate').querySelector('h1').textContent = GARDEN.title;
$('gate').querySelector('p').textContent = GARDEN.subtitle;
put('day', GARDEN.dayWords); put('night', GARDEN.nightWords);
document.title = GARDEN.title;
$('paper').querySelector('h2').textContent = GARDEN.noteTitle;
for (const s of GARDEN.note) { const p = document.createElement('p'); p.textContent = s; $('body').append(p); }
{ const p = document.createElement('p'); p.id = 'sign'; p.textContent = GARDEN.signature; $('body').append(p); }

/* ---------- renderer ---------- */
let R;
try { R = new T.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('go').disabled = false; $('go').textContent = GARDEN.button; $('go').onclick = () => { Music.start(); $('gate').classList.add('off'); $('veil').classList.add('on'); }; return; }
T.ColorManagement.enabled = false; R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .08, 400);
const U = { uTime: { value: 0 }, uN: { value: 0 }, uDay: { value: null }, uNight: { value: null }, uUp: { value: new T.Vector3() }, uRight: { value: new T.Vector3() }, uPx: { value: 1 }, uMoon: { value: new T.Vector3(0, .3, -1) } };

let seed = 11; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const LOOP = 90;                                         // the field repeats every 90 m, so the walk never ends
const pathX = z => 2.2 * Math.sin(z * 2 * Math.PI / LOOP) + .9 * Math.sin(z * 4 * Math.PI / LOOP + 1);

/* uN runs 0 (golden hour) .. 0.5 (sunset) .. 1 (night) */
const SKY = `
uniform float uTime,uN;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 mix3(vec3 a,vec3 b,vec3 c){return uN<.5?mix(a,b,uN*2.):mix(b,c,uN*2.-1.);}
vec3 horizon(){return mix3(vec3(1.,.74,.50),vec3(1.,.45,.30),vec3(.20,.22,.36));}
vec3 light(){return mix3(vec3(1.10,1.0,.86),vec3(1.06,.74,.66),vec3(.30,.37,.58));}
vec3 fogged(vec3 c,float d,float y){float f=1.-exp(-pow(d*mix(.0165,.0092,smoothstep(3.,16.,y)),1.7));return mix(c,horizon(),clamp(f,0.,1.));}`;

/* ---------- sky ---------- */
const sky = new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U,
  vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: SKY + `uniform vec3 uMoon;varying vec3 d;void main(){vec3 n=normalize(d);float y=max(n.y,0.);
  vec3 top=mix3(vec3(.62,.46,.54),vec3(.42,.20,.42),vec3(.035,.045,.13));
  vec3 mid=mix3(vec3(.95,.64,.50),vec3(.90,.34,.42),vec3(.09,.10,.24));
  vec3 c=mix(horizon(),mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.15,.85,y));
  vec2 q=n.xz/(y+.16);float cl=smoothstep(.45,.95,fbm(q*vec2(.7,1.5)+uTime*.006));
  c=mix(c,mix3(vec3(1.,.88,.72),vec3(1.,.56,.48),vec3(.16,.17,.32)),cl*.6*smoothstep(.02,.2,y));
  vec3 sun=normalize(vec3(-.45,mix(.20,-.06,min(uN*2.,1.)),-1.));float s=max(dot(n,sun),0.);
  c+=(vec3(1.,.72,.36)*pow(s,26.)*.30*(1.-uN*1.2)+vec3(1.,.9,.6)*pow(s,300.)*.7)*(1.-smoothstep(.4,.8,uN));
  float nt=smoothstep(.55,1.,uN);
  vec3 m=normalize(vec3(uMoon.x,mix(.08,uMoon.y,nt),uMoon.z));float md=dot(n,m);
  float disc=smoothstep(.99905,.99925,md);c+=nt*(vec3(.75,.80,1.)*(pow(max(md,0.),40.)*.16+pow(max(md,0.),700.)*.35));
  c=mix(c,vec3(1.35,1.3,1.18)*(.9+.14*fbm(n.xy*60.)),disc*nt);
  vec2 g=vec2(atan(n.x,-n.z)*46.,asin(n.y)*46.);vec2 id=floor(g);float r=h1(id+3.);vec2 o=vec2(h1(id+9.),h1(id+17.))*.7+.15;
  float st=smoothstep(.13*r,.0,length(fract(g)-o))*step(.55,r)*(.65+.35*sin(uTime*(1.+r*2.)+r*60.));
  c+=st*nt*1.3*(1.-disc)*smoothstep(.02,.2,y);
  gl_FragColor=vec4(c,1.);}` }));
scene.add(sky);

/* ---------- ground: soil and grass near, a carpet of colour far away ---------- */
const ground = new T.Mesh(new T.PlaneGeometry(600, 600), new T.ShaderMaterial({ uniforms: U,
  vertexShader: `varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader: SKY + `varying vec3 w;
  vec3 pal(float a){return a<.2?vec3(.86,.12,.20):a<.4?vec3(.96,.52,.66):a<.55?vec3(.98,.55,.28):a<.7?vec3(.99,.78,.20):a<.84?vec3(.95,.92,.86):vec3(.55,.35,.78);}
  void main(){float d=distance(w,cameraPosition);vec2 p=w.xz;
  vec3 c=mix(vec3(.10,.20,.07),vec3(.25,.38,.13),fbm(p*1.7))*(.75+.5*ns(p*14.));
  float far=smoothstep(14.,42.,d);vec2 g=p*2.1+vec2(fbm(p*.9),fbm(p*.9+9.))*2.5;vec2 id=floor(g),bi=id;float r=0.,bd=9.;
  for(int i=0;i<9;i++){vec2 o=vec2(float(i-3*(i/3)),float(i/3))-1.;vec2 e=id+o;float q=length(fract(g)-o-vec2(h1(e),h1(e+5.)));if(q<bd){bd=q;bi=e;}}id=bi;r=h1(id+2.);
  float dot_=smoothstep(.42,.24,bd)*step(.2,r);
  float patchy=fract(fbm(p*.06+4.)*2.6+(h1(id+31.)-.5)*.22);
  vec3 fl=pal(patchy)*(.7+.45*h1(id+13.));fl=mix(fl,mix(vec3(.16,.3,.1),fl,.55),smoothstep(60.,130.,d));
  float lit=mix(1.,1.9,smoothstep(.6,1.,uN));
  c=mix(c*light(),fl*light()*lit,max(dot_,smoothstep(50.,110.,d)*.75)*far);
  gl_FragColor=vec4(fogged(c,d,cameraPosition.y),1.);}` }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; scene.add(ground);

/* ---------- flowers ---------- */
// order in the picture sheet: 0 rose 1 peony 2 ranunculus 3 marigold 4 cosmos 5 anemone 6 lotus 7 lily
//                             8 tulip 9 lavender 10 daisy 11 jasmine 12 blush rose 13 sprig 14 fern 15 grass
const kinds = [0,0,0,1,1,1,2,2,3,4,4,5,6,7,8,8,9,10,11,12,12], leafy = [13,14,15,15];
const smooth = (x, z) => { const s = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); }; const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, q = t => t * t * (3 - 2 * t); return (s(i,j) * (1 - q(f)) + s(i+1,j) * q(f)) * (1 - q(g)) + (s(i,j+1) * (1 - q(f)) + s(i+1,j+1) * q(f)) * q(g); };
function flowers(n) {
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1, 1, 4); q.translate(0, .5, 0);
  g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
  const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const z = -rnd() * LOOP, side = rnd() < .5 ? -1 : 1, near = i < n * .5;
    const off = near ? .34 + 4.4 * rnd() ** 1.35 : 4 + 36 * rnd() ** 1.15, x = pathX(z) + side * off;
    const green = rnd() < (near ? .20 : .10);
    let k = green ? leafy[rnd() * 4 | 0] : kinds[rnd() * kinds.length | 0];
    if (!near && !green && rnd() < .8) k = kinds[(smooth(x * .13 + 50, z * 9 / LOOP + 20) * 1.6 % 1) * kinds.length | 0];   // far flowers grow in drifts of one kind
    let h = (green ? .75 : .98) * (.78 + .5 * rnd()); if (near) h *= .62 + .38 * Math.min(1, off / 1.7); if (!near) h *= 1.12;
    a.set([x, z, h, k], i * 4); b.set([rnd(), rnd(), rnd() < .5 ? -1 : 1, (rnd() - .5) * .3], i * 4);
  }
  g.setAttribute('a', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new T.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec4 a,b;uniform float uTime;uniform vec3 uUp,uRight;varying vec2 v;varying vec4 s;varying float d,hy;
    void main(){float e=cameraPosition.z+4.+2.4*max(cameraPosition.y-2.,0.),z=e-mod(e-a.y,${LOOP}.);vec3 o=vec3(a.x,-.04,z);
    float dd=distance(o.xz,cameraPosition.xz),grow=smoothstep(.42,1.15,dd+max(cameraPosition.y-2.,0.));
    vec3 up=normalize(mix(vec3(0,1,0),uUp,.55));float y=position.y,x=position.x*b.z;
    float c=cos(b.w),n=sin(b.w);vec2 p=vec2(x*.6667*c+y*n,y*c-x*.6667*n)*a.z*mix(.25,1.,grow)*1.18;
    float w=sin(uTime*1.1+a.x*.7+z*.5)*.035+sin(uTime*2.3+b.x*40.)*.014;p.x+=w*y*y*a.z*1.6;
    vec3 P=o+uRight*p.x+up*p.y;v=uv;s=vec4(a.w,b.x,b.y,grow);hy=y;d=distance(P,cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader: SKY + `uniform sampler2D uDay,uNight;varying vec2 v;varying vec4 s;varying float d,hy;
    vec3 hue(vec3 c,float a){const vec3 k=vec3(.57735);return c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a));}
    void main(){float k=floor(s.x+.5);vec2 q=(vec2(mod(k,4.),3.-floor(k/4.))+clamp(v,.004,.996))/4.;
    vec4 a=texture2D(uDay,q),n=texture2D(uNight,q);float t=smoothstep(0.,.22,uN-.52-s.y*.26);
    float al=mix(a.a,n.a,t);vec2 px=q*vec2(2048.,3072.);float lod=max(0.,log2(max(length(dFdx(px)),length(dFdy(px)))));
    al*=1.+lod*.28;al=clamp((al-.5)/max(fwidth(al),.0001)+.5,0.,1.);if(al<.25)discard;
    float leaf=step(12.5,k),shade=mix(.34,1.,smoothstep(.05,.62,hy));
    vec3 c=hue(a.rgb,(s.z-.5)*.22*(1.-leaf))*(.86+.28*s.y)*light()*shade;
    vec3 g=hue(n.rgb,(s.z-.5)*.3*(1.-leaf))*mix(1.12,.9,leaf)*mix(.4,1.,shade);
    c=mix(c,g,t);gl_FragColor=vec4(fogged(c,d,cameraPosition.y),al);}` }));
  m.frustumCulled = false; scene.add(m);
}
flowers(small ? 5600 : 9000);

/* ---------- grass ---------- */
function grass(n, area) {
  const g = new T.InstancedBufferGeometry(), v = [], ix = [];
  for (let i = 0; i < 4; i++) { const t = i / 4; v.push(-1 + t * .5, t, 0, 1 - t * .5, t, 0); } v.push(0, 1, 0);
  for (let i = 0; i < 3; i++) ix.push(i*2, i*2+1, i*2+2, i*2+1, i*2+3, i*2+2); ix.push(6, 7, 8);
  g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  const a = new Float32Array(n * 4), b = new Float32Array(n * 2); let cx = 0, cz = 0, ch = 1;
  for (let i = 0; i < n; i++) { if (i % 14 === 0) { cx = rnd() * area; cz = rnd() * area; ch = .6 + rnd() * .8; }   // blades grow in tufts
    a.set([cx + (rnd() - .5) * .42, cz + (rnd() - .5) * .42, ch * (.55 + .45 * rnd()) * .42, rnd() * 6.283], i * 4); b.set([rnd(), .15 + rnd() * .55], i * 2); }
  g.setAttribute('a', new T.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new T.InstancedBufferAttribute(b, 2)); g.instanceCount = n;
  const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide,
    vertexShader: `attribute vec4 a;attribute vec2 b;uniform float uTime;varying float y,r,d;
    void main(){float A=${area.toFixed(1)};vec2 c=cameraPosition.xz-vec2(0.,A*.36);vec2 o=c+mod(a.xy-c,A)-A*.5;y=position.y;r=b.x;
    float e=length(o-c)/(A*.5);float H=a.z*(1.-smoothstep(.75,1.,e));vec2 f=vec2(cos(a.w),sin(a.w));
    float w=sin(uTime*1.3+o.x*.8+o.y*.6)*.10+sin(uTime*3.+r*30.)*.03;
    float W=.0050*(1.+.35*distance(o,cameraPosition.xz));
    vec3 P=vec3(o.x,y*H-.02,o.y);P.xz+=vec2(-f.y,f.x)*position.x*W+f*b.y*y*y*H+vec2(w,w*.4)*y*y*H*2.;
    d=distance(P,cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader: SKY + `varying float y,r,d;void main(){vec3 c=mix(vec3(.07,.15,.04),mix(vec3(.36,.52,.15),vec3(.58,.66,.26),r*r),y);
    gl_FragColor=vec4(fogged(c*light()*mix(1.,.75,smoothstep(.6,1.,uN)),d,cameraPosition.y),1.);}` }));
  m.frustumCulled = false; scene.add(m);
}
grass(small ? 38000 : 80000, small ? 13 : 17);

/* ---------- pollen by day, fireflies by night ---------- */
{ const n = small ? 1300 : 2200, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([(rnd() - .5) * 44, .35 + 7 * rnd() ** 1.7, -rnd() * 44], i * 3); s[i] = rnd(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('s', new T.BufferAttribute(s, 1));
  const m = new T.Points(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute float s;uniform float uTime,uN,uPx;varying float k,t;void main(){vec3 p=position;float q=uTime*(.25+s*.3)+s*90.;
    p+=vec3(sin(q)*.9,sin(q*1.7)*.35,cos(q*.8)*.9);p.x=cameraPosition.x+mod(p.x-cameraPosition.x+22.,44.)-22.;p.z=cameraPosition.z+2.-mod(cameraPosition.z+2.-p.z,44.);
    t=smoothstep(.6+s*.25,.75+s*.25,uN);k=mix(.22,.5+.6*pow(.5+.5*sin(uTime*(.9+s)+s*70.),3.),t);
    vec4 v=viewMatrix*vec4(p,1.);k*=smoothstep(.5,2.,-v.z);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uPx*mix(.03,.17,t)/max(-v.z,.4),1.5,uPx*.05);}`,
    fragmentShader: `varying float k,t;void main(){float r=length(gl_PointCoord-.5)*2.;float c=smoothstep(1.,0.,r);gl_FragColor=vec4(mix(vec3(1.,.95,.8),vec3(1.,.86,.42),t)*(pow(c,2.5)*.8+smoothstep(.32,.12,r))*k,1.);}` }));
  m.frustumCulled = false; scene.add(m); }

/* ---------- butterflies ---------- */
const flies = []; { const col = ['#8a6cf0', '#f7a03c', '#f4f0ff', '#f06a9c', '#5aa8f0'];
  for (let i = 0; i < 9; i++) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), k = col[i % 5];
    x.fillStyle = k; x.beginPath(); x.ellipse(34, 21, 28, 15, -.55, 0, 7); x.fill(); x.beginPath(); x.ellipse(24, 45, 18, 13, .6, 0, 7); x.fill();
    x.strokeStyle = 'rgba(30,14,50,.75)'; x.lineWidth = 3; x.beginPath(); x.ellipse(34, 21, 28, 15, -.55, 0, 7); x.stroke(); x.beginPath(); x.ellipse(24, 45, 18, 13, .6, 0, 7); x.stroke();
    x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.arc(50, 13, 3, 0, 7); x.arc(44, 24, 4, 0, 7); x.fill();
    const t = new T.CanvasTexture(c), g = new T.PlaneGeometry(.13, .13); g.translate(.065, 0, 0); g.rotateX(-Math.PI / 2);
    const m = new T.MeshBasicMaterial({ map: t, side: T.DoubleSide, alphaTest: .4 }), o = new T.Group(), l = new T.Mesh(g, m), r = new T.Mesh(g, m); const h = new T.Group(); h.scale.x = -1; h.add(r); o.add(l, h);
    o.userData = { l, r, p: rnd() * 60, x: (rnd() - .5) * 5, z: 2.5 + rnd() * 7, y: 1.15 + rnd() * .75, m }; flies.push(o); scene.add(o); } }

/* ---------- soft glow ---------- */
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
const rt = (s) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: s, depthBuffer: !!s }), main = rt(4), A = rt(0), B = rt(0), C = rt(0), D = rt(0);
const pass = (fs, u) => new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + fs });
const bright = pass(`uniform sampler2D t;uniform vec2 p;uniform float n;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i-2*(i/2)),float(i/2))*2.-1.;c+=min(texture2D(t,v+o*p).rgb,vec3(2.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(mix(.92,.42,n),mix(1.35,1.,n),l),1.);}`, { t: { value: null }, p: { value: new T.Vector2() }, n: U.uN });
const blur = pass(`uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,v).rgb*.196;c+=(texture2D(t,v+p*1.41).rgb+texture2D(t,v-p*1.41).rgb)*.297;c+=(texture2D(t,v+p*3.29).rgb+texture2D(t,v-p*3.29).rgb)*.095;c+=(texture2D(t,v+p*5.2).rgb+texture2D(t,v-p*5.2).rgb)*.01;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, p: { value: new T.Vector2() } });
const final = pass(`uniform sampler2D t,a,b;uniform float n;void main(){vec3 c=texture2D(t,v).rgb+texture2D(a,v).rgb*mix(.25,.5,n)+texture2D(b,v).rgb*mix(.3,.62,n);
  float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.08);c=c-max(c-.8,0.)+(1.-exp(-max(c-.8,0.)*3.))*.2;vec2 q=v-.5;c*=1.-dot(q,q)*.42;
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(c,1.);}`, { t: { value: main.texture }, a: { value: B.texture }, b: { value: D.texture }, n: U.uN });
const draw = (m, to) => { quad.material = m; R.setRenderTarget(to); R.render(qs, qc); };
function soften(src, a, b, w, h) { blur.uniforms.t.value = src.texture; blur.uniforms.p.value.set(1 / w, 0); draw(blur, a); blur.uniforms.t.value = a.texture; blur.uniforms.p.value.set(0, 1 / h); draw(blur, b); }

let ratio = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.5), W, H;
function size() {
  R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); W = Math.round(innerWidth * ratio); H = Math.round(innerHeight * ratio);
  main.setSize(W, H); for (const t of [A, B]) t.setSize(W >> 2, H >> 2); for (const t of [C, D]) t.setSize(W >> 4, H >> 4);
  cam.aspect = W / H; cam.fov = cam.aspect < 1 ? 62 : 48; cam.updateProjectionMatrix(); U.uPx.value = H / Math.tan(cam.fov * Math.PI / 360) * .5;
}
addEventListener('resize', size); size();

/* ---------- the walk ---------- */
let began = -1, now = 0, walked = 0, sky01 = 0, skyTo = null, yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0, drag = null;
const c = $('c');
c.onpointerdown = e => { drag = [e.clientX, e.clientY]; try { c.setPointerCapture(e.pointerId); } catch (_) {} c.style.cursor = 'grabbing'; };
c.onpointermove = e => { if (!drag) return; yawTo += (e.clientX - drag[0]) * .0032; pitchTo = Math.max(-.45, Math.min(.5, pitchTo + (e.clientY - drag[1]) * .0024)); drag = [e.clientX, e.clientY]; };
c.onpointerup = c.onpointercancel = () => { drag = null; c.style.cursor = ''; };
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const show = (id, i, on) => $(id).children[i].classList.toggle('on', on);
const at = new T.Vector3(), dir = new T.Vector3();

function frame(dt) {
  now += dt; const t = began < 0 ? -1 : now - began;
  const k = t < 0 ? 1 : 1 - ease(clamp(t / (calm ? .01 : 7.5)));
  walked += dt * (.25 + .33 * (1 - k)); const z = -walked;
  // day, sunset, night
  if (t >= 0) { const auto = clamp((t - 11) / 15); if (skyTo === null) sky01 = auto; else sky01 += clamp(skyTo - sky01, -dt / 5, dt / 5); }
  U.uTime.value = now; U.uN.value = sky01;
  yaw += (yawTo - yaw) * Math.min(1, dt * 5); pitch += (pitchTo - pitch) * Math.min(1, dt * 5);
  if (!drag) { yawTo *= 1 - dt * .12; pitchTo *= 1 - dt * .12; }
  const spin = 1.35 * k * k, eye = 1.30 + Math.sin(now * .9) * .012, fx = pathX(z - 5) - pathX(z), f = Math.atan2(fx, 5) + (calm ? 0 : Math.sin(now * .16) * .10);
  { const tall = cam.aspect < 1, q = Math.atan2(fx, 5) + (tall ? -.10 : .34); U.uMoon.value.set(Math.sin(q), tall ? .31 : .20, -Math.cos(q)); }
  const back = 24 * k; cam.position.set(pathX(z) + Math.sin(spin) * back, eye + 15 * k, z + Math.cos(spin) * back);
  const a = f * (1 - k) - spin + 0 - yaw, p = -.15 * (1 - k) - .30 * k + pitch;
  dir.set(Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)); cam.lookAt(at.copy(cam.position).add(dir)); cam.updateMatrixWorld();
  U.uRight.value.setFromMatrixColumn(cam.matrixWorld, 0); U.uUp.value.setFromMatrixColumn(cam.matrixWorld, 1);
  sky.position.copy(cam.position); ground.position.x = cam.position.x; ground.position.z = cam.position.z;
  flies.forEach(o => { const u = o.userData, q = now * .35 + u.p; o.position.set(pathX(z - u.z) + u.x + Math.sin(q) * 1.1, u.y + Math.sin(q * 2.3) * .22, z - u.z + Math.cos(q * .8) * 1.2);
    o.rotation.set(.5, -q * .9 + 2, 0); const w = Math.sin(now * 15 + u.p * 9) * .95 + .15; u.l.rotation.z = w; u.r.rotation.z = w; u.m.color.setScalar(1 - .45 * sky01); });
  // words
  show('day', 0, t > 3.2 && t < 10.5); show('day', 1, t > 4.8 && t < 10.7);
  show('night', 0, t > 20.5 && t < 28); show('night', 1, t > 22.3 && t < 28.2);
  $('open').classList.toggle('on', t > 29.5 && !$('veil').classList.contains('on')); $('bar').classList.toggle('on', t > 3);
}
function render() {
  R.setRenderTarget(main); R.clear(); R.render(scene, cam);
  bright.uniforms.t.value = main.texture; bright.uniforms.p.value.set(1 / W, 1 / H); draw(bright, A); soften(A, halfway(), B, W >> 2, H >> 2);
  soften(B, C, D, W >> 4, H >> 4); soften(D, C, D, W >> 5, H >> 5); draw(final, null);
}
let tmp; function halfway() { tmp ||= rt(0); if (tmp.width !== W >> 2 || tmp.height !== H >> 2) tmp.setSize(W >> 2, H >> 2); return tmp; }

/* ---------- start ---------- */
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const tex = i => { const t = new T.Texture(i); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t; };
Promise.all([load(FLOWERS_DAY), load(FLOWERS_NIGHT)]).then(([d, n]) => {
  U.uDay.value = tex(d); U.uNight.value = tex(n);
  const x = $('posy').getContext('2d'); x.drawImage(d, 0, 0, d.width / 4, d.height / 4, 0, 0, 300, 450);
  $('go').disabled = false; $('go').textContent = GARDEN.button;
  if (/still/.test(location.hash)) { window.still = (s, h) => { if (s >= 0 && began < 0) { began = now; $('gate').classList.add('off'); } while (now - Math.max(began, 0) < s) frame(.05); frame(.001); if (h) h(); render(); }; still(-1); return; }
  let last = performance.now(), slow = 0, count = 0;
  const loop = ms => { requestAnimationFrame(loop); const dt = (ms - last) / 1000; last = ms; frame(clamp(dt, 0, .06)); render();
    if (dt < .3 && ++count > 30) { slow += dt; if (count === 100) { if (slow / 70 > .027 && ratio > .8) { ratio *= .8; size(); } slow = 0; count = 0; } } };   // lower the sharpness a little on slow phones
  requestAnimationFrame(loop);
});
$('go').onclick = () => { if (began >= 0) return; began = now; Music.start(); $('gate').classList.add('off'); setTimeout(() => $('gate').remove(), 1200); };
$('sky').onclick = () => { skyTo = (skyTo ?? (sky01 > .5 ? 1 : 0)) ? 0 : 1; };
$('mute').onclick = () => { $('waves').style.display = Music.toggle() ? '' : 'none'; };
$('open').onclick = () => { $('veil').classList.add('on'); $('close').focus({ preventScroll: true }); };
const shut = () => $('veil').classList.remove('on');
$('close').onclick = shut; $('veil').onclick = e => { if (e.target === $('veil')) shut(); }; addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
})();
