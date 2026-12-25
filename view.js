// 控制室与看板。先把战场画进看板贴图，再按 Blender 里的相机贴到弧形巨幕上，叠加离线渲染的分层光，最后做辉光和色调映射。规则都在 game.js。
const View = (() => {
  const cv = document.getElementById('gl'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); R.autoClear = false; } catch (e) { R = null; }
  const T = THREE, PI = Math.PI, scene = new T.Scene(), cam = new T.PerspectiveCamera(45, 2, .1, 2000), EX = { value: .6 }, CLK = { value: 0 };
  const sun = new T.Vector3(-.8, .4, .45).normalize();
  const rnd = (a, b) => a + Math.random() * (b - a);

  const NOISE = `
  float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
   return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
              mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
  float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}`;
  const VS = `varying vec3 vN,vP,vW;varying vec2 vU;void main(){vN=normalize(mat3(modelMatrix)*normal);vP=position;vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const shader = (fs, o = {}) => new T.ShaderMaterial(Object.assign({ vertexShader: VS, fragmentShader: `varying vec3 vN,vP,vW;varying vec2 vU;uniform vec3 sun;uniform float t,ex;${NOISE}${fs}`, uniforms: { sun: { value: sun }, t: { value: 0 }, ex: EX } }, o));

  // 星云只算一次，存成贴图
  const sky = new T.Mesh(new T.SphereGeometry(900, 32, 20));
  if (R) {
    const rt = new T.WebGLRenderTarget(1536, 768), s = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    s.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader(`void main(){
      float a=vU.x*6.28318,b=(vU.y-.5)*3.14159;vec3 d=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));
      float q=fbm(d*2.4+fbm(d*3.+4.)*1.6),w=fbm(d*5.-q*2.);
      float band=smoothstep(.75,.0,abs(d.y*.8+d.x*.35+(q-.5)*.6));
      vec3 c=vec3(.006,.014,.024);
      c+=vec3(.028,.115,.20)*pow(q,2.)*band*1.5;
      c+=vec3(.12,.20,.27)*pow(w,4.)*band*1.8;
      c*=mix(1.,.35,smoothstep(.5,.75,fbm(d*7.+2.))*band);
      gl_FragColor=vec4(c,1.);}`, { depthTest: false })));
    R.setRenderTarget(rt); R.render(s, c); R.setRenderTarget(null);
    sky.material = new T.MeshBasicMaterial({ map: rt.texture, side: T.BackSide, depthWrite: false, fog: false });
    scene.add(sky);
  }
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.18, 'rgba(255,255,255,.7)'); r.addColorStop(.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const pts = (n, f, size, col, o) => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(f(i), i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); const m = new T.Points(g, new T.PointsMaterial(Object.assign({ size, color: col, map: dot, transparent: true, depthWrite: false, blending: T.AdditiveBlending }, o))); m.frustumCulled = false; return m; };
  const onSky = () => { const v = new T.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(800); return [v.x, v.y, v.z]; };
  const stars = [pts(5200, onSky, 3, 0xcfe4ea), pts(420, onSky, 9, 0xffe6cf), pts(80, onSky, 17, 0xbfeaf5)]; scene.add(...stars);
  const dust = pts(320, () => [rnd(-60, 60), rnd(-30, 30), rnd(-200, 20)], .34, 0xd8eef0, { opacity: .6 }); scene.add(dust);

  // 全息材质：轮廓亮、内部暗，带细扫描线
  const holo = (col, fill) => new T.ShaderMaterial({ uniforms: { c: { value: new T.Color(col) }, k: { value: fill }, ex: EX, t: CLK, sun: { value: sun } }, vertexShader: `varying vec3 n,w;varying float vy;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 q=projectionMatrix*viewMatrix*p;vy=q.y/q.w;gl_Position=q;}`, fragmentShader: `uniform vec3 c,sun;uniform float k,ex,t;varying vec3 n,w;varying float vy;void main(){vec3 v=normalize(cameraPosition-w);float d=abs(dot(normalize(n),v)),r=pow(1.-d,2.2),l=max(dot(n,sun),0.);float s=.82+.18*sin(vy*900.);gl_FragColor=vec4((c*(k*(.12+l*.75)+r*1.15)*s+vec3(1.)*pow(r,3.)*.35)*mix(.35,1.,ex),1.);}` });
  const edge = (m, col, op) => { const l = new T.LineSegments(new T.EdgesGeometry(m.geometry, 24), new T.LineBasicMaterial({ color: col, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false })); m.add(l); return m; };

  const lines = (a, col, op, to = scene) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); const m = new T.LineSegments(g, new T.LineBasicMaterial({ color: col, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; to.add(m); return m; };
  const ringA = (r, n, tick, every = 6) => { const a = []; for (let i = 0; i < n; i++) { const q = i / n * 2 * PI, w = (i + 1) / n * 2 * PI; a.push(Math.cos(q) * r, Math.sin(q) * r, 0, Math.cos(w) * r, Math.sin(w) * r, 0); if (tick && i % every === 0) { const l = r * (1 + tick * (i % (every * 5) ? 1 : 2.2)); a.push(Math.cos(q) * r, Math.sin(q) * r, 0, Math.cos(q) * l, Math.sin(q) * l, 0); } } return a; };
  const plane = (() => { const a = []; for (let i = -9; i <= 9; i++) for (let j = -9; j < 9; j++) { const x = i * 9, z = j * 9; if (Math.hypot(x, z) > 84) continue; a.push(x, 0, z, x, 0, z + 9, z, 0, x, z + 9, 0, x); } for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) { const x = i * 9, z = j * 9; if (Math.hypot(x, z) < 84) a.push(x - .7, .02, z, x + .7, .02, z, x, .02, z - .7, x, .02, z + .7, x - .7, .02, z, x + .7, .02, z, x, .02, z - .7, x, .02, z + .7); } return lines(a, 0x5db4d6, 0); })();
  const discs = [24, 48, 78].map((r, i) => { const m = lines(ringA(r, 240, .018, 4), 0x9fe0f5, 0); m.rotation.x = PI / 2; m.userData.s = [.03, -.02, .012][i]; return m; });

  const cloudM = o => new T.ShaderMaterial({ uniforms: { ex: EX, map: { value: dot }, h: { value: 900 }, t: CLK }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `attribute vec4 c;uniform float h,t;varying vec4 k;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(mat3(modelViewMatrix)*normalize(position));float f=${o ? '1.' : 'mix(.16,1.,smoothstep(-.25,.35,dot(n,normalize(-p.xyz))))'};k=vec4(c.rgb,f*(.85+.15*sin(t*2.+position.x*3.)));gl_PointSize=c.a*h/-p.z;gl_Position=projectionMatrix*p;}`, fragmentShader: `uniform sampler2D map;uniform float ex;varying vec4 k;void main(){gl_FragColor=vec4(k.rgb*k.a*ex,1.)*texture2D(map,gl_PointCoord).a;}` });
  const cloud = (n, f, flat) => { const P = new Float32Array(n * 3), C = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const [x, y, z, r, g, b, s] = f(i); P.set([x, y, z], i * 3); C.set([r, g, b, s], i * 4); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('c', new T.BufferAttribute(C, 4)); const m = new T.Points(g, cloudM(flat)); m.frustumCulled = false; return m; };
  // 行星与环：Blender 离线渲染，透明底，始终正对镜头
  const PR = 46, PG = { x: 0, y: 14, z: -130, s: 1 }, planetM = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }), planet = new T.Mesh(new T.PlaneGeometry(PR * 5.2, PR * 5.2 * .48), planetM); planet.renderOrder = -5; planet.visible = false; planet.frustumCulled = false; stars.forEach(m => m.renderOrder = -9); scene.add(planet);

  // 碎石：近处是全息体，远处是一条点云带
  const rockG = [0, 1, 2, 3, 4].map(k => { const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = 1 + .24 * Math.sin(v.x * 3.1 + k * 2) * Math.cos(v.y * 2.7 + k) + .13 * Math.sin(v.z * 6 + k * 5) + .06 * Math.sin(v.x * 13 + v.y * 11 + k); v.multiplyScalar(q); v.y *= .82; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; });
  const rockM = holo(0xcfa878, .62), rockE = rockG.map(g => new T.EdgesGeometry(g, 9)), rockL = new T.LineBasicMaterial({ color: 0xffd9a8, transparent: true, opacity: .34, blending: T.AdditiveBlending, depthWrite: false });
  const rocks = Array.from({ length: 30 }, (_, i) => { const m = new T.Mesh(rockG[i % 5], rockM); m.add(new T.LineSegments(rockE[i % 5], rockL)); m.visible = false; scene.add(m); return m; });
  const M4 = new T.Matrix4(), Q = new T.Quaternion();
  const far = cloud(9000, () => { const x = rnd(-230, 230), g = Math.pow(Math.random(), 4), b = .25 + g * .9; return [x, x * .12 - 14 + (rnd(-9, 9) + rnd(-9, 9)) * (.5 + Math.random()), rnd(-250, -120), b * 1.5, b * 1.2, b * .85, .45 + g * 1.5]; }, true); scene.add(far);

  // 拾光号残骸
  const hullM = holo(0xffc98a, .5), darkM = holo(0xb98a5a, .28);
  const add = (g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const wreck = new T.Group();
  { const Cy = (a, b, l, n = 20) => new T.CylinderGeometry(a, b, l, n), Bx = (a, b, c) => new T.BoxGeometry(a, b, c), H = Math.PI / 2;
    add(wreck, Cy(2.5, 3, 13), hullM, -8, 0, 0, 0, 0, H); add(wreck, Cy(1.2, 2.5, 4), hullM, -16.4, 0, 0, 0, 0, H);
    add(wreck, Cy(1, 1, 12, 10), darkM, 3, .2, 0, 0, 0, H);
    for (let i = 0; i < 5; i++) { add(wreck, Bx(2, 3.2, 3.2), i % 2 ? hullM : darkM, -.2 + i * 2.5, .2 + (i > 3 ? .7 : 0), 0, i * .06, 0, i > 3 ? .3 : 0); add(wreck, new T.TorusGeometry(2.7, .14, 6, 24), hullM, .9 + i * 2.5, .2, 0, 0, H, 0); }
    add(wreck, Cy(3.1, 2.3, 6), hullM, 16.5, 2.6, .8, .1, .2, H + .36); add(wreck, Cy(1.5, 2.3, 2.2), darkM, 20, 4, .8, .1, .2, H + .36);
    add(wreck, Bx(6, .2, 9), hullM, -6, 0, 6.4, .1); add(wreck, Bx(3.4, .2, 5), hullM, -5, .8, -5.6, -.5);
    add(wreck, new T.SphereGeometry(2.1, 20, 10, 0, 6.3, 0, 1.1), hullM, -10, 4, 0, .5); add(wreck, Cy(.12, .12, 3, 6), darkM, -10, 3.4, 0);
    for (let i = 0; i < 12; i++) add(wreck, Bx(rnd(.2, 1), .1, rnd(.2, 1.2)), hullM, rnd(6, 16), rnd(-4, 5), rnd(-3, 3), rnd(0, 6), rnd(0, 6));
    const lit = new T.MeshBasicMaterial({ color: 0xffdf9e }); for (let i = 0; i < 9; i++) add(wreck, Bx(.42, .26, .1), lit, -13 + i * 1.15, .7, 2.72 + i * .02);
  }
  const glow = (col, s) => { const m = new T.Sprite(new T.SpriteMaterial({ map: dot, color: col, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.scale.set(s, s, 1); return m; };
  const beacon = glow(0xffb27a, 5); beacon.position.set(-10, 5.4, 0); wreck.add(beacon); wreck.visible = false; scene.add(wreck);

  // 守卫：断开的圆环围着一只“眼睛”
  const guard = new T.Group(), gM = holo(0xff8a4c, .4), rings = [];
  for (const [r, w, n, gap] of [[7.4, .62, 3, .34], [5, .36, 4, .5]]) { const g = new T.Group(); for (let i = 0; i < n; i++) { const a = Math.PI * 2 / n; add(g, new T.TorusGeometry(r, w, 8, 40, a - gap), gM, 0, 0, 0, 0, 0, i * a); if (n === 3) { const s = add(g, new T.ConeGeometry(.75, 5.4, 5), gM, Math.cos(i * a - gap / 2) * 9, Math.sin(i * a - gap / 2) * 9, 0, 0, 0, i * a - gap / 2 - Math.PI / 2); s.scale.z = .5; } } rings.push(g); guard.add(g); }
  add(guard, new T.IcosahedronGeometry(2.5, 1), holo(0xd0602c, .3), 0, 0, -.8);
  const eye = new T.Mesh(new T.SphereGeometry(1.15, 24, 16), new T.MeshBasicMaterial({ color: 0xffffff })); eye.position.z = 1.3; const halo = glow(0xffffff, 11); halo.position.z = 2.4;
  guard.add(eye, halo); guard.visible = false; scene.add(guard);
  for (const m of [...wreck.children]) if (m.isMesh && m.geometry.type !== 'SphereGeometry') edge(m, 0xffdca8, .34);
  for (const g of guard.children) if (g.isGroup) for (const m of g.children) edge(m, 0xffb080, .22);
  const probe = new T.Group(); add(probe, new T.OctahedronGeometry(.5), hullM, 0, 0, 0); probe.add(glow(0x9fe8f0, 4)); probe.visible = false; scene.add(probe);

  // 望舒号：细长舰身，两侧翼舱
  const flag = new T.Group(), fire = [];
  { const w = holo(0xa8e2f8, .55), d = holo(0x5fa8c8, .4), L = p => new T.LatheGeometry(p.map(a => new T.Vector2(...a)), 28), H = PI / 2, E = m => edge(m, 0xd8f6ff, .3);
    const b = E(add(flag, L([[0, -5.6], [.3, -4.6], [.75, -2.4], [1.05, .4], [1, 2.6], [.7, 3.6], [0, 3.6]]), w, 0, 0, 0, H)); b.scale.set(1.15, 1, .62);
    E(add(flag, new T.BoxGeometry(.5, .5, 2.4), w, 0, .72, 1.1)); E(add(flag, new T.BoxGeometry(.3, .55, .9), d, 0, 1.1, 1.5));
    for (const s of [-1, 1]) { E(add(flag, new T.BoxGeometry(2.6, .1, 1.5), d, s * 1.7, 0, 1.6, 0, s * -.35)); const n = E(add(flag, L([[0, -2.6], [.3, -1.6], [.42, .4], [.34, 1.7], [0, 1.7]]), w, s * 2.9, 0, 1.6, H)); n.scale.z = .8; const e = glow(0xaef0ff, 1.8); e.position.set(s * 2.9, 0, 3.5); fire.push(e); flag.add(e); }
    const e = glow(0xaef0ff, 3); e.position.set(0, 0, 4); fire.push(e); flag.add(e); }
  scene.add(flag);

  // 机型：上下两面都由轮廓向背脊收成棱面，e 在轮廓上为 0，用来描亮边；e 为负是发动机。机头朝 +z
  const craftG = (rim, top, low, jets = []) => {
    const P = [], E = [], tri = (a, b, c, ea, eb, ec) => { P.push(...a, ...b, ...c); E.push(ea, eb, ec); };
    rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length]; tri(top, a, b, 1, 0, 0); tri(low, b, a, 1, 0, 0); });
    for (const [x, y, z, w] of jets) { const a = [x - w, y - w * .5, z], b = [x + w, y - w * .5, z], c = [x + w, y + w * .5, z], d = [x - w, y + w * .5, z]; tri(a, c, b, -1, -1, -1); tri(a, d, c, -1, -1, -1); tri(d, c, [x, y, z + w * 2.4], -1, -1, -1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('e', new T.Float32BufferAttribute(E, 1)); g.computeVertexNormals(); return g;
  };
  const twin = h => [...h, ...h.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])];
  const HERON = craftG(twin([[0, 0, .95], [.16, 0, .3], [1.25, .1, -.18], [1.22, .1, -.42], [.2, 0, -.3], [.24, 0, -.72], [0, 0, -.6]]), [0, .24, -.1], [0, -.12, 0], [[0, .04, -.68, .13]]);
  const FALCON = craftG(twin([[0, 0, 1.2], [.2, 0, .25], [.86, 0, -.72], [.6, 0, -.7], [.24, 0, -.36], [0, 0, -.52]]), [0, .26, -.12], [0, -.12, 0], [[-.15, .04, -.5, .09], [.15, .04, -.5, .09]]);
  const CROW = craftG(twin([[0, 0, .8], [1.05, 0, -.42], [.72, 0, -.62], [.44, 0, -.34], [.2, 0, -.66], [0, 0, -.44]]), [0, .24, -.05], [0, -.14, 0], [[-.3, .04, -.46, .1], [.3, .04, -.46, .1]]);
  // 守卫机：三棱星，绕自己的轴对称，和本体的三根刺同源，一眼能和我方的翼形分开
  const SHARD = craftG(Array.from({ length: 6 }, (_, i) => { const a = i * PI / 3 + PI / 2, r = i % 2 ? .27 : 1; return [Math.cos(a) * r, Math.sin(a) * r, i % 2 ? .1 : -.3]; }), [0, 0, 1], [0, 0, -.35]);
  const craftM = (col, jet) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { c: { value: new T.Color(col) }, j: { value: new T.Color(jet) }, ex: EX, sun: { value: sun } },
    vertexShader: `attribute float e;varying float q;varying vec3 n;void main(){q=e;n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 c,j,sun;uniform float ex;varying float q;varying vec3 n;void main(){vec3 k=normalize(n);float l=max(dot(k,sun),0.)*.6+max(k.y,0.)*.5+.16,r=1.-smoothstep(.0,.2,q);vec3 o=q<-.5?j*1.5:c*l+mix(c,vec3(1.),.45)*r*.9;gl_FragColor=vec4(o*mix(.5,1.,ex),1.);}` });

  /* 编队：画面上一架代表十架。每架都有固定阵位，整支编队当一个整体移动和转向，掉队的从队尾开始少。
     阵位用右、上、前三个轴；k 是第几支编队，n 是现有架数，s 是疏密，ship 表示围着主舰列阵，否则是编队自己在战场上 */
  const DIA = [[0, 0], [-1, -1], [1, -1], [0, -2]];
  const lean = (d, u, side) => { d.set(0, -.36, 1).normalize(); u.set(-side * .3, 1, .36); };   // 围着主舰时机背略朝镜头，看得清机翼
  const FORM = {
    // 展开：四机一组。左右两翼向后上方展成一道长翼，中队在前方开路，像一张侦察网
    open(o, j, k, n, s, ship, d, u) {
      const f = j >> 2, [a, b] = DIA[j & 3], m = Math.ceil(n / 4);
      if (!ship) { const c = f % 5 - 2, r = f / 5 | 0; o.set((c * 3.4 + a) * s, 0, (3 - Math.abs(c) * 1.1 - r * 4 + b) * s); return; }
      lean(d, u, k - 1); if (k === 1) { const w = Math.min(5, m), r = f / w | 0, c = f % w - (w - 1) / 2; o.set((c * 4.6 + a * 1.1) * s, (6.5 + r * 2.7 - Math.abs(c) * .9 + b * .42) * s, (15 - Math.abs(c) * 2 - r * 3 + b) * s); return; }
      const r = f & 1, c = f >> 1, g = Math.min(4, 21 / Math.ceil(m / 2)); o.set((k - 1) * (8 + c * g + r * 1.3 + (k - 1) * a) * s, (-1 + c * g * .3 + r * 2.6 + b * .42) * s, (3 - c * g * .55 - r * 1.5 + b) * s);
    },
    // 护卫：三面弧形盾墙，错缝排列，机腹朝外贴在同一个壳面上
    guard(o, j, k, n, s, ship, d, u) {
      const w = Math.max(5, Math.ceil(n / (ship ? 5 : 4))), r = j / w | 0, c = j % w - (w - 1) / 2 + (r & 1) * .5;
      if (!ship) { const q = c * 1.7 / (6 + r * 1.5), R = 6 + r * 1.5; o.set(Math.sin(q) * R * s, (r - 1.5) * .5 * s, (Math.cos(q) * R - 6) * s); d.set(Math.sin(q), 0, Math.cos(q)); return; }
      const q = (k - 1) * 1.12 + c / w * 1.06, h = -.38 + r * .3; o.set(Math.sin(q) * Math.cos(h) * 1.35, Math.sin(h), Math.cos(q) * Math.cos(h)).multiplyScalar(s); u.copy(o).normalize().negate(); d.set(0, .7, 1).addScaledVector(u, -d.dot(u)).normalize();
    },
    // 突击：实心楔形，尖端朝前，一排比一排多一架
    strike(o, j, k, n, s, ship, d, u) { if (ship) lean(d, u, 0); const r = Math.floor((Math.sqrt(8 * j + 1) - 1) / 2), c = j - r * (r + 1) / 2 - r / 2; o.set(c * 1.75 * s, (ship ? 2.6 - r * .62 : -Math.abs(c) * .1) * s, (6 - r * 1.55) * s); },
    // 守卫机：halo 是围着本体的一圈环，plate 是待命的六角板，drill 是冲锋时拧成的锥
    halo(o, j, k, n, s, t, d) { const q = j / n * 2 * PI + t * (k & 1 ? -.1 : .1), y = Math.sin(q) * s, a = .35 + k * .785; o.set(Math.cos(q) * s * Math.cos(a) , y, Math.cos(q) * s * Math.sin(a)); d.copy(o).normalize(); },
    plate(o, j, k, n, s) { let r = 0, i = j; while (i > 0 && i > r * 6) { i -= r * 6; r++; } if (!r) { o.set(0, 0, 0); return; } i = (i - 1 + r * 6) % (r * 6); const e = i / r | 0, u = i % r / r, a = e * PI / 3, b = a + PI / 3; o.set(((1 - u) * Math.cos(a) + u * Math.cos(b)) * r * 1.9 * s, ((1 - u) * Math.sin(a) + u * Math.sin(b)) * r * 1.9 * s, -r * .5 * s); },
    drill(o, j, k, n, s, t) { const r = Math.floor(Math.sqrt(j)), m = 2 * r + 1, q = (j - r * r) / m * 2 * PI + t * .9 + r * .35; o.set(Math.cos(q) * r * .85 * s, Math.sin(q) * r * .85 * s, (4 - r * 2) * s); }
  };
  const SPREAD = { open: 1.1, guard: 1.15, strike: 1.1 };   // 交战时各阵形的疏密，真编队和推演虚影共用
  class Swarm {
    constructor(groups, size, col, jet, shapes) {
      this.size = size; this.mat = craftM(col, jet); this.p = new Float32Array(groups * size * 3); this.v = new Float32Array(groups * size * 3); this.d = new Float32Array(groups * size * 3); this.u = new Float32Array(groups * size * 3); this.live = new Uint8Array(groups * size); this.k = 1; this.fresh = true;
      this.im = Array.from({ length: groups }, (_, k) => { const m = new T.InstancedMesh(shapes[k % shapes.length], this.mat, size); m.frustumCulled = false; scene.add(m); return m; });
      this.g = Array.from({ length: groups }, () => ({ n: 0, x: 0, y: 0, z: 0, s: 1, form: 'open', yaw: PI, ship: true, face: PI, px: 0, py: 0, pz: 0, roll: 0 })); this.show(false);
    }
    show(v) { this.on = v; this.im.forEach(m => m.visible = v); }
    snap() { this.fresh = true; }
    tint(c) { this.mat.uniforms.c.value.set(c); }
    run(dt, t) {
      if (!this.on) return; const { p, v, d, u, live, size, fresh } = this, w = 3.4, h = Math.min(dt, .05);
      this.g.forEach((g, k) => {
        const m = Math.min(size, Math.ceil(g.n / 10)), im = this.im[k]; let jx = g.x - g.px, jy = g.y - g.py, jz = g.z - g.pz; g.px = g.x; g.py = g.y; g.pz = g.z;
        // 编队中心突然换位置时，各机从原地飞过去，不瞬移
        const jump = fresh || Math.hypot(jx, jy, jz) > 4, q = Math.atan2(Math.sin(g.yaw - g.face), Math.cos(g.yaw - g.face)), turn = fresh ? q : q * (1 - Math.exp(-3.2 * h)); g.face += turn;
        const cy = Math.cos(g.face), sy = Math.sin(g.face), side = dt > 0 && !jump ? (-jx * cy + jz * sy) / dt : 0; if (dt > 0) g.roll += (Math.max(-.7, Math.min(.7, side * .035 - (fresh ? 0 : turn / dt) * .3)) - g.roll) * (1 - Math.exp(-5 * h));
        for (let j = 0; j < size; j++) {
          const i = k * size + j, a = i * 3;
          if (j >= m) { if (live[i]) { live[i] = 0; if (!fresh && fx.length < 90) spark(g.x + p[a], g.y + p[a + 1], g.z + p[a + 2]); M4.makeScale(0, 0, 0); im.setMatrixAt(j, M4); } else if (fresh) { M4.makeScale(0, 0, 0); im.setMatrixAt(j, M4); } continue; }
          dir.set(0, 0, 1); up.set(0, 1, 0); FORM[g.form](slot, j, k, m, g.s, g.form === 'halo' || g.form === 'drill' ? t : g.ship, dir, up);
          // 展开巡航时，两翼轮流派出一组四机向前探路，再归队
          if (g.scout && k !== 1) { const c = t / 11 + (k ? .5 : 0), f = Math.floor(c) * 3 % Math.max(1, m >> 2), q = c % 1; if (j >> 2 === f && q < .8) { const e = Math.sin(q / .8 * PI) ** 2; slot.z += 17 * e; slot.y += 4 * e; } }
          const X = -slot.x * cy + slot.z * sy, Y = slot.y, Z = slot.x * sy + slot.z * cy, fxd = -dir.x * cy + dir.z * sy, fz = dir.x * sy + dir.z * cy, ux = -up.x * cy + up.z * sy, uz = up.x * sy + up.z * cy;
          if (fresh || !live[i]) { live[i] = 1; p[a] = X; p[a + 1] = Y; p[a + 2] = Z; v[a] = v[a + 1] = v[a + 2] = 0; d[a] = fxd; d[a + 1] = dir.y; d[a + 2] = fz; u[a] = ux; u[a + 1] = up.y; u[a + 2] = uz; }
          else if (jump) { p[a] -= jx; p[a + 1] -= jy; p[a + 2] -= jz; }
          // 临界阻尼：干脆地到位，不来回晃
          const W2 = w * (.85 + .3 * ((j * 7 % 11) / 11)), k1 = W2 * W2 * h, k2 = 1 / (1 + 2 * W2 * h + W2 * W2 * h * h);
          v[a] = (v[a] + (X - p[a]) * k1) * k2; v[a + 1] = (v[a + 1] + (Y - p[a + 1]) * k1) * k2; v[a + 2] = (v[a + 2] + (Z - p[a + 2]) * k1) * k2; p[a] += v[a] * h; p[a + 1] += v[a + 1] * h; p[a + 2] += v[a + 2] * h;
          // 平时朝阵形规定的方向，换位飞得快时才转向航向
          const sp = Math.hypot(v[a], v[a + 1], v[a + 2]), b = Math.min(.8, Math.max(0, sp - 5) / 12), e = 1 - Math.exp(-4 * h), o = sp > .01 ? b / sp : 0;
          d[a] += (fxd * (1 - b) + v[a] * o - d[a]) * e; d[a + 1] += (dir.y * (1 - b) + v[a + 1] * o - d[a + 1]) * e; d[a + 2] += (fz * (1 - b) + v[a + 2] * o - d[a + 2]) * e;
          u[a] += (ux - u[a]) * e; u[a + 1] += (up.y - u[a + 1]) * e; u[a + 2] += (uz - u[a + 2]) * e;
          dir.set(d[a], d[a + 1], d[a + 2]).normalize(); ax.set(u[a], u[a + 1], u[a + 2]).cross(dir); if (ax.lengthSq() < 1e-4) ax.set(1, 0, .01).cross(dir); ax.normalize(); up.crossVectors(dir, ax); M4.makeBasis(ax, up, dir); Q.setFromRotationMatrix(M4).multiply(Q2.setFromAxisAngle(Zed, g.roll + (this.spin ? t * .6 + j : 0)));
          M4.compose(v3.set(g.x + p[a], g.y + p[a + 1] + Math.sin(t * .9 + j * 1.7) * .05, g.z + p[a + 2]), Q, size3.setScalar(this.k * (g.k || 1))); im.setMatrixAt(j, M4);
        }
        im.instanceMatrix.needsUpdate = true;
      });
      this.fresh = false;
    }
  }
  const v3 = new T.Vector3(), slot = new T.Vector3(), dir = new T.Vector3(), size3 = new T.Vector3(), up = new T.Vector3(), ax = new T.Vector3(), Zed = new T.Vector3(0, 0, 1), Q2 = new T.Quaternion();
  const spark = (x, y, z) => { const s = glow(0xffb27a, rnd(1.5, 3.6)); s.position.set(x, y, z); scene.add(s); fx.push({ s, v: new T.Vector3(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)), k: .8 }); };

  // 光束与爆炸
  const bolts = [], fx = [], boltG = new T.CylinderGeometry(.13, .13, 6, 6); boltG.rotateX(Math.PI / 2);
  const own = new Swarm(3, 96, 0x9fe2ff, 0xd8f6ff, [HERON, FALCON, CROW]), foe = new Swarm(4, 30, 0xff7a38, 0xffffff, [SHARD]); foe.spin = true;
  const bolt = (from, to, col, time, done) => { const m = new T.Mesh(boltG, new T.MeshBasicMaterial({ color: col })); m.add(glow(col, 3)); m.position.copy(from); m.lookAt(to); scene.add(m); bolts.push({ m, a: from.clone(), b: to.clone(), k: 0, time, done }); };
  const boom = (p, col, size) => { for (let i = 0; i < 14; i++) { const s = glow(i % 3 ? col : 0xffffff, size * rnd(.3, .9)); s.position.copy(p); scene.add(s); fx.push({ s, v: new T.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(size * 1.4), k: 1 }); } };
  const beamM = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xd8f8ff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); beamM.visible = false; scene.add(beamM); let beamK = 0;
  const beam = (a, b) => { beamM.position.copy(a).add(b).multiplyScalar(.5); beamM.lookAt(b); beamM.userData.l = a.distanceTo(b); beamK = 1; };


  /* ================= 看板与控制室 ================= */
  const BW = 1440, BH = 417.6, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, hud = mk(2880, 836), desk = mk(3072, 768), lamp = mk(320, 200); desk.dirty = lamp.dirty = true;
  const aniso = R ? Math.min(8, R.capabilities.getMaxAnisotropy()) : 1, gl2 = R && R.capabilities.isWebGL2, live = c => { const t = new T.CanvasTexture(c); t.premultiplyAlpha = true; t.anisotropy = aniso; t.generateMipmaps = gl2; t.minFilter = gl2 ? T.LinearMipmapLinearFilter : T.LinearFilter; return t; }, hudT = live(hud), deskT = live(desk), glowT = new T.CanvasTexture(lamp); glowT.generateMipmaps = false; glowT.minFilter = T.LinearFilter;
  /* 两档画质：先载入标准底图（2560 宽），屏幕像素够多时再在后台换成 4K（hd/ 下，3840 宽），看板图层也跟着加密。
     右上角可以手动切换，选择会记住 */
  const FILES = { scr: 'plate-scr.jpg', mon: 'plate-mon.jpg', cool: 'plate-cool.jpg', warm: 'plate-warm.jpg', mask: 'mask.png', planet: 'planet.webp' }, sets = {};
  const can4k = !!R && gl2 && R.capabilities.maxTextureSize >= 4096; let loaded = false, want = '', using = '', hq = false;
  try { want = localStorage.getItem('wangshu-quality') || ''; } catch (e) { }
  const auto4k = () => want ? want === '4k' : !navigator.connection?.saveData && innerWidth > innerHeight && innerWidth * Math.min(devicePixelRatio, 2) > 2100;
  const fetchSet = dir => sets[dir] ||= Promise.all(Object.entries(FILES).map(([k, u]) => new Promise(r => { const t = new T.Texture(), i = new Image(), end = () => r([k, t]); t.premultiplyAlpha = k === 'planet'; t.generateMipmaps = gl2; t.minFilter = gl2 ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = k === 'planet' ? aniso : 1; i.onload = () => { t.image = i; t.needsUpdate = true; end(); }; i.onerror = end; i.src = dir + u; }))).then(Object.fromEntries);
  const wear = (p, dir) => { for (const k of ['scr', 'mon', 'cool', 'warm', 'mask']) roomP.uniforms[k].value = p[k]; planetM.map = p.planet; planetM.needsUpdate = true; planet.visible = !!p.planet.image; loaded = true; using = dir; };
  const free = async dir => { const p = await sets[dir]; delete sets[dir]; if (p) Object.values(p).forEach(t => t.dispose()); };
  async function quality() {
    const up = can4k && auto4k(); if (up === hq && using === (up ? 'hd/' : '')) return; hq = up; api.onquality && api.onquality(); hud.width = up ? 3840 : 2880; hud.height = Math.round(hud.width * .29); hudT.dispose(); size();
    const dir = up ? 'hd/' : '', p = await fetchSet(dir); if (hq !== up) return;
    if (Object.values(p).some(t => !t.image)) { delete sets[dir]; if (up) { hq = false; api.onquality && api.onquality(); hud.width = 2880; hud.height = 836; hudT.dispose(); size(); } return; }   // 4K 没载成，就留在标准画质
    for (const t of Object.values(p)) { if (dir) await new Promise(requestAnimationFrame); R.initTexture(t); }   // 逐帧上传，免得卡一下
    if (hq !== up || using === dir) return; const old = using; wear(p, dir); seen = 0; slow = .016; if (old !== dir) free(old);
  }
  const ready = !R ? Promise.resolve() : fetchSet('').then(p => { wear(p, ''); quality(); });

  // Blender 场景里的相机、巨幕圆柱和舰长台，着色器和指针换算共用
  const TX = 18 / 23.5, TY = TX * .625, CAM = [0, -8.4, 3.5], fy = 23.4 / Math.hypot(23.4, .05), fz = .05 / Math.hypot(23.4, .05), RAD = 15, HA = 56 * PI / 180, Z0 = 1.55, ZH = 2 * HA * RAD * .29, SL = Math.atan2(.138, .72), CS = Math.cos(SL), SN = Math.sin(SL), DO = [0, -8.4 + 3.75, 3.5 - 1.15 - .9495], DZ = .0024;
  const DESK = [[-1.06, -.54, -.04, .32], [-.37, .37, -.13, .32], [.54, 1.06, -.04, .32]];   // 舰长台三块屏在台面上的左、右、下、上
  const cast = (px, py) => { // 底图坐标（0..1，左下原点）
    const x = (px * 2 - 1) * TX, y = (py * 2 - 1) * TY, d = [x, fy - y * fz, fz + y * fy], a = d[0] * d[0] + d[1] * d[1], b = CAM[1] * d[1], t = (-b + Math.sqrt(b * b - a * (CAM[1] * CAM[1] - RAD * RAD))) / a;
    const u = (Math.atan2(d[0] * t, CAM[1] + d[1] * t) + HA) / (2 * HA), v = (CAM[2] + d[2] * t - Z0) / ZH, oy = CS * DO[1] + SN * DO[2], oz = -SN * DO[1] + CS * DO[2], dy = CS * d[1] + SN * d[2], dz = -SN * d[1] + CS * d[2], k = (DZ - oz) / dz;
    return { u, v, dx: d[0] * k, dy: oy + dy * k, dk: k > 0 };
  };

  /* ================= 后期 ================= */
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const pass = (fs, u, o) => new T.ShaderMaterial(Object.assign({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + fs }, o));
  const go = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(qs, qc); }, N = v => ({ value: v }), f1 = x => { const s = String(+x.toFixed(6)); return /\./.test(s) ? s : s + '.'; };
  const roomP = pass(`
   uniform sampler2D scr,mon,cool,warm,mask,brd,hud,desk,sta;uniform vec4 place;uniform vec2 vp;uniform vec4 L;uniform vec3 tint,bc,dkc;uniform float red,gain,t,fade;
   vec3 dec(sampler2D s,vec2 p){vec3 y=pow(texture2D(s,p).rgb,vec3(2.2));y=max(y-.00001,0.);return y/max(1.-y,.02);}
   vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
   void main(){
    vec2 px=vec2(u.x*vp.x,(1.-u.y)*vp.y),p=vec2((px.x-place.x)/place.z,1.-(px.y-place.y)/place.w);
    if(p.x<0.||p.x>1.||p.y<0.||p.y>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
    vec3 cs=dec(scr,p),cm=dec(mon,p),cc=dec(cool,p),cw=dec(warm,p);
    cc=mix(cc,vec3(dot(cc,vec3(.25,.5,.25)))*vec3(1.5,.13,.05),red)*tint;
    vec2 cell=floor(p*vec2(140.,90.));float fl=fract(sin(dot(cell,vec2(12.98,78.23))+floor(t*3.)*.37)*4375.5);
    vec3 c=cs*(L.x+bc*3.)+cm*L.y*(.82+.3*fl)+cc*(L.z+bc*.12)+cw*L.w;
    // 被点亮的席位：小屏和灯带更亮，桌面也跟着受光
    vec3 gs=texture2D(sta,p).rgb;c+=gs*(cm*8.+cc*5.+cw*3.+.035);
    vec4 m=texture2D(mask,p);c*=1.-max(.96*m.r,m.g);
    vec2 q=(p*2.-1.)*vec2(${f1(TX)},${f1(TY)});vec3 d=vec3(q.x,${f1(fy)}-q.y*${f1(fz)},${f1(fz)}+q.y*${f1(fy)});
    if(m.r>.004){
     float a=dot(d.xy,d.xy),b=${f1(CAM[1])}*d.y,k=(-b+sqrt(max(0.,b*b-a*${f1(CAM[1] ** 2 - RAD * RAD)})))/a;
     vec2 h=vec2((atan(d.x*k,${f1(CAM[1])}+d.y*k)+${f1(HA)})/${f1(2 * HA)},(${f1(CAM[2])}+d.z*k-${f1(Z0)})/${f1(ZH)});
     vec2 hc=clamp(h,.0005,.9995);vec4 H=texture2D(hud,hc);vec3 s=min(texture2D(brd,hc).rgb,vec3(1.6))*(1.-H.a)+H.rgb;
     c+=(lin(s)+.0012)*gain*m.r;
    }
    if(m.g>.004){
     float oy=${f1(CS * DO[1] + SN * DO[2])},oz=${f1(-SN * DO[1] + CS * DO[2])},dy=${f1(CS)}*d.y+${f1(SN)}*d.z,dz=${f1(-SN)}*d.y+${f1(CS)}*d.z,k=(${f1(DZ)}-oz)/dz;vec2 l=vec2(d.x*k,oy+dy*k);
     float i=l.x<-.45?0.:l.x>.45?2.:1.;vec4 e=${DESK.map((q, i) => (i < 2 ? `i==${i}.?` : '') + `vec4(${q.map(f1)})`).join(':')};vec2 h=(l-e.xz)/(e.yw-e.xz);h=clamp(h,.004,.996);
     vec4 s=texture2D(desk,vec2((i+h.x)/3.,h.y));c+=(lin(s.rgb)+.002)*dkc*m.g;
    }
    if(fade>0.)c*=smoothstep(0.,fade,p.y);
    gl_FragColor=vec4(c,1.);}`, { scr: N(null), mon: N(null), cool: N(null), warm: N(null), mask: N(null), brd: N(null), hud: N(hudT), desk: N(deskT), sta: N(glowT), place: N(new T.Vector4()), vp: N(new T.Vector2()), L: N(new T.Vector4()), tint: N(new T.Vector3(1, 1, 1)), bc: N(new T.Vector3()), dkc: N(new T.Vector3()), red: N(0), gain: N(2.7), t: N(0), fade: N(0) });
  const brightP = pass('uniform sampler2D m;uniform vec2 d;void main(){vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)c+=min(texture2D(m,u+vec2(float(i),float(j))*d).rgb,vec3(6.));c/=9.;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.7,2.2,l),1.);}', { m: N(null), d: N(new T.Vector2()) });
  const copyP = pass('uniform sampler2D m;uniform vec2 d;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=texture2D(m,u+vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*d).rgb;gl_FragColor=vec4(c*.25,1.);}', { m: N(null), d: N(new T.Vector2()) });
  const blurP = pass('uniform sampler2D m;uniform vec2 d;void main(){vec3 c=texture2D(m,u).rgb*.227;c+=(texture2D(m,u+d*1.385).rgb+texture2D(m,u-d*1.385).rgb)*.316;c+=(texture2D(m,u+d*3.23).rgb+texture2D(m,u-d*3.23).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { m: N(null), d: N(new T.Vector2()) });
  // AgX 色调映射，曲线取自 Blender 的 Medium High Contrast，和离线样张一致
  const LUT = [0,0,0,0,0,0,0,0,4.578e-05,0.0001373,0.0003357,0.0006714,0.001144,0.001877,0.002869,0.004227,0.006073,0.00853,0.01172,0.01587,0.02135,0.02835,0.0372,0.04839,0.06058,0.07376,0.08858,0.1051,0.1231,0.1429,0.1657,0.1906,0.2178,0.249,0.2833,0.3204,0.3614,0.4061,0.4526,0.5005,0.5463,0.5901,0.6318,0.6701,0.7055,0.7388,0.7693,0.7969,0.8227,0.8468,0.8681,0.888,0.9066,0.9235,0.939,0.9535,0.9669,0.9791,0.9904,1,1,1,1,1], lutT = new T.DataTexture(new Float32Array(LUT.flatMap(v => [v, v, v, 1])), LUT.length, 1, T.RGBAFormat, T.FloatType); lutT.needsUpdate = true;
  const finP = pass(`uniform sampler2D m,a,b,c,lut;uniform float t,g;
   float cv(float x){x=clamp((log2(max(x,1e-6))+12.47393)/16.5,0.,1.)*${f1(LUT.length - 1)};float i=floor(x);return mix(texture2D(lut,vec2((i+.5)/${f1(LUT.length)},.5)).r,texture2D(lut,vec2((min(i+1.,${f1(LUT.length - 1)})+.5)/${f1(LUT.length)},.5)).r,x-i);}
   void main(){vec2 q=u-.5;float r=dot(q,q);vec2 o=q*r*.0022;vec3 x=vec3(texture2D(m,u+o).r,texture2D(m,u).g,texture2D(m,u-o).b);
    x+=texture2D(a,u).rgb*.05+texture2D(b,u).rgb*.05+texture2D(c,u).rgb*.05;x*=1.-r*.55;
    x=mat3(.842479,.042328,.042376,.078434,.878469,.078434,.079224,.079166,.879143)*x;x=vec3(cv(x.r),cv(x.g),cv(x.b));
    x=mat3(1.196879,-.052897,-.052972,-.098021,1.151903,-.098043,-.099030,-.098961,1.151074)*x;
    float n=fract(sin(dot(u*vec2(1931.,1097.)+t,vec2(12.9898,78.233)))*43758.5453);gl_FragColor=vec4(x+(n-.5)*(.006+.012*g),1.);}`, { m: N(null), a: N(null), b: N(null), c: N(null), lut: N(lutT), t: N(0), g: N(calm ? 0 : 1) });
  let main, brd, B = [], scale = 1;
  const rt = (w, h, ms) => { const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: !!ms, stencilBuffer: false }, x = ms && gl2 ? new T.WebGLMultisampleRenderTarget(w, h, o) : new T.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), o); if (x.samples) x.samples = 4; return x; };

  let shake = 0, time = 0, W = 1, H = 1, tall = 1, ex = .8, grid = 0, mood = 'open', slow = 0, seen = 0, st = 4, narrow = false, ps = 1, push = 1, K = 1, span = [330, 1110]; const v = new T.Vector3();
  const C = { f: new T.Vector3(0, 1, 0), d: 46, p: .1, y: 0 }, G = { f: new T.Vector3(0, 1, 0), d: 46, p: .1, y: 0, zoom: 1, oy: 0, op: 0 };
  // 灯光：看板光、小屏、灯带、顶灯的强度，灯带偏色，灯带转红的程度
  const MOOD = { open: [1.05, 1, 1.08, 1.25, [1, 1, 1], 0], guard: [1, .95, .72, .5, [.72, .95, 1.12], 0], strike: [.9, .9, .85, .2, [1, 1, 1], 1] }, on = [0, 1, 1, 1, 1], now = { L: [1, 1, 1, 1], tint: [1, 1, 1], red: 0, gain: 1 }, burst = new T.Color(0, 0, 0); let burstK = 0;
  const Pl = { x: 0, y: 0, w: 1, h: 1 }, Q0 = { x: 0, y: 0, w: 1, h: 1 };
  function size() {
    const b = cv.parentElement.getBoundingClientRect(); W = b.width; H = b.height; if (!W || !H) return; narrow = W < H;
    Q0.w = narrow ? Math.max(W, H * 1.44) : W; Q0.h = Q0.w * .625; Q0.x = (W - Q0.w) / 2; Q0.y = narrow ? H * .3 - Q0.h * .408 : Math.max(-Q0.h * .055, Math.min(0, (H - Q0.h) / 2)); Object.assign(Pl, Q0); K = Math.min(1.6, Math.max(1, 1440 / Q0.w));
    span = narrow ? [Math.max(0, api.board(0, Q0.y + Q0.h * .36).x) + 10, Math.min(BW, api.board(W, Q0.y + Q0.h * .36).x) - 10] : [330, 1110];
    tall = Math.max(1, Math.min(2.1, 1.35 / ((span[1] - span[0]) / BH))); cam.aspect = BW / BH; cam.setViewOffset(BW, BH, 0, BH * .03, BW, BH); cam.updateProjectionMatrix();
    if (!R) return; const pr = Math.min(devicePixelRatio, hq ? 2 : 1.75) * scale; R.setPixelRatio(pr); R.setSize(W, H, false); const w = Math.round(W * pr), h = Math.round(H * pr), bw = Math.round(Math.min(hq ? 3840 : 2880, Math.max(1000, Q0.w * pr * 1.12))), bh = Math.round(bw * BH / BW);
    [main, brd, ...B.flat()].forEach(x => x && x.dispose()); main = rt(w, h); brd = rt(bw, bh, true); B = [4, 10, 28].map(k => [rt(w / k | 0, h / k | 0), rt(w / k | 0, h / k | 0)]); ps = bh / h; far.material.uniforms.h.value = bh * 1.2; stars.forEach((s, i) => { s.material.size = [2.6, 7, 13][i] * ps; }); dust.material.size = .34 * ps;
  }
  const ray = new T.Raycaster(), flat = new T.Plane(new T.Vector3(0, 1, 0), 0), mix = (a, b, k) => a + (b - a) * k;
  function post() {
    brightP.uniforms.m.value = main.texture; brightP.uniforms.d.value.set(1.4 / main.width, 1.4 / main.height); go(brightP, B[0][0]);
    B.forEach(([a, b], i) => { if (i) { copyP.uniforms.m.value = B[i - 1][0].texture; copyP.uniforms.d.value.set(.8 / B[i - 1][0].width, .8 / B[i - 1][0].height); go(copyP, a); } for (let k = 0; k < (i ? 2 : 1); k++) { blurP.uniforms.m.value = a.texture; blurP.uniforms.d.value.set((1 + k) / a.width, 0); go(blurP, b); blurP.uniforms.m.value = b.texture; blurP.uniforms.d.value.set(0, (1 + k) / a.height); go(blurP, a); } });
    const f = finP.uniforms; f.m.value = main.texture; f.a.value = B[0][0].texture; f.b.value = B[1][0].texture; f.c.value = B[2][0].texture; f.t.value = time % 10; go(finP, null);
  }
  const api = {
    BW, BH, hud, desk, glow: lamp, ready, get HS() { return hud.width / BW; }, can4k, get hq() { return hq; }, setHq(v) { want = v ? '4k' : 'std'; try { localStorage.setItem('wangshu-quality', want); } catch (e) { } scale = 1; return quality(); }, get K() { return K; }, get narrow() { return narrow; }, area: () => span.slice(),
    rocks, wreck, guard, probe, flag, bolt, own, foe, SPREAD, slot: (form, j, n, s) => { FORM[form](slot, j, 0, n, s, form === 'drill' ? 0 : false, dir, up); return { x: slot.x, y: slot.y, z: slot.z }; }, V: T.Vector3, ok: !!R, calm,
    boom(p, c, s) { boom(p, c, s); burst.set(c); burstK = Math.min(2.2, burstK + s * .12); }, beam(a, b) { beam(a, b); burst.set(0xc8efff); burstK = 2.2; },
    kick: a => { if (!calm) shake = Math.min(1.4, shake + a); },
    eye: hex => { eye.material.color.set(hex); halo.material.color.set(hex); },
    // 镜头：看向哪里、离多远、俯角
    cam(x, y, z, d, p) { G.f.set(x, y, z); G.d = d; G.p = p; }, home() { G.zoom = 1; G.oy = G.op = 0; }, cut() { C.f.copy(G.f); C.d = G.d * tall; C.p = G.p; C.y = 0; planet.position.set(PG.x, PG.y, PG.z); planet.scale.setScalar(PG.s); },
    planet(x, y, z, s) { PG.x = x * (narrow ? .3 : 1); PG.y = y; PG.z = z; PG.s = s * (narrow ? .72 : 1); },
    orbit(a, b) { G.oy += a; G.op = Math.min(1.1, Math.max(-.7, G.op + b)); }, zoom(k) { G.zoom = Math.min(1.7, Math.max(.45, G.zoom * k)); },
    light(k, n) { ex = k; if (n) EX.value = k; }, mood: m => { mood = m; }, grid: k => { grid = k; }, stage: n => { st = n; if (n === 0) { on.fill(0); push = 1.05; } },
    // 屏幕像素与控制室底图坐标（0..1，左上原点）互换
    room: (cx, cy) => [(cx - Pl.x) / Pl.w, (cy - Pl.y) / Pl.h], roomAt: (u, v) => [Pl.x + u * Pl.w, Pl.y + v * Pl.h],
    // 屏幕像素 → 看板坐标；不在看板上时夹到边缘
    board(cx, cy) { const h = cast((cx - Pl.x) / Pl.w, 1 - (cy - Pl.y) / Pl.h), on = h.u >= 0 && h.u <= 1 && h.v >= 0 && h.v <= 1, k = h.dk && !on ? DESK.findIndex(([a, b, c, d]) => h.dx >= a && h.dx <= b && h.dy >= c && h.dy <= d) : -1, q = DESK[k]; return { x: Math.min(1, Math.max(0, h.u)) * BW, y: (1 - Math.min(1, Math.max(0, h.v))) * BH, on, desk: k, dx: q ? (h.dx - q[0]) / (q[1] - q[0]) : 0, dy: q ? (q[3] - h.dy) / (q[3] - q[2]) : 0 }; },
    ground(x, y) { ray.setFromCamera({ x: x / BW * 2 - 1, y: 1 - y / BH * 2 }, cam); const o = ray.ray.intersectPlane(flat, new T.Vector3()); if (!o) return null; const l = Math.hypot(o.x, o.z); if (l > 72) { o.x *= 72 / l; o.z *= 72 / l; } return o; },
    at: p => { v.set(p.x, p.y, p.z); const d = v.distanceTo(cam.position); v.project(cam); return { x: (v.x + 1) / 2 * BW, y: (1 - v.y) / 2 * BH, front: v.z < 1, px: k => k * BH / (2 * Math.tan(cam.fov * PI / 360) * d) }; },
    planetAt() { const a = api.at(planet.position); return { x: a.x, y: a.y, r: a.px(PR * planet.scale.x) }; },
    move(dt) { for (let i = bolts.length; i--;) { const b = bolts[i]; b.k += dt / b.time; b.m.position.lerpVectors(b.a, b.b, Math.min(1, b.k)); if (b.k >= 1) { scene.remove(b.m); b.m.material.dispose(); bolts.splice(i, 1); b.done && b.done(); } } },
    draw(dt, flow, mx = 0, my = 0) {
      time += dt; CLK.value = time; shake = Math.max(0, shake - dt * 1.8); const e = 1 - Math.exp(-dt * 2.2), f = 1 - Math.exp(-dt * 7);
      EX.value += (ex - EX.value) * e; C.f.lerp(G.f, e); C.d += (G.d * G.zoom * tall - C.d) * e; C.p += (Math.min(1.45, Math.max(-.2, G.p + G.op + (calm ? 0 : my * .03))) - C.p) * f; C.y += (G.oy + (calm ? 0 : mx * .06 + Math.sin(time * .13) * .02) - C.y) * f;
      cam.position.set(C.f.x + Math.sin(C.y) * Math.cos(C.p) * C.d, C.f.y + Math.sin(C.p) * C.d, C.f.z + Math.cos(C.y) * Math.cos(C.p) * C.d); cam.position.x += rnd(-1, 1) * shake * .4; cam.position.y += rnd(-1, 1) * shake * .4; cam.lookAt(C.f); cam.updateMatrixWorld();
      sky.position.copy(cam.position); stars.forEach(s => { s.position.copy(cam.position); s.material.opacity = EX.value * .9; }); sky.material.color && sky.material.color.setScalar(EX.value * .9);
      plane.material.opacity += (grid * .16 - plane.material.opacity) * e; plane.visible = plane.material.opacity > .003; for (const d of discs) { d.material.opacity += (grid * .5 - d.material.opacity) * e; d.visible = d.material.opacity > .004; d.rotation.z += d.userData.s * dt; }
      planet.position.lerp(v.set(PG.x, PG.y, PG.z), e * .6); planet.scale.setScalar(mix(planet.scale.x, PG.s, e * .6)); planet.quaternion.copy(cam.quaternion); planetM.color.setScalar(.45 + .55 * Math.min(1, EX.value));
      const a = dust.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let z = a.getZ(i) + flow * dt; if (z > 20) z -= 220; a.setZ(i, z); } a.needsUpdate = true;
      wreck.rotation.set(.25 + Math.sin(time * .1) * .06, -.45 + time * .006, .1); beacon.material.opacity = Math.sin(time * 2.4) > .55 ? 1 : .12;
      rings[0].rotation.z = time * .22; rings[1].rotation.z = -time * .35; fire.forEach((s, i) => { s.material.opacity = .7 + Math.sin(time * 30 + i) * .12; });
      beamK = Math.max(0, beamK - dt * 1.5); beamM.visible = beamK > 0; beamM.scale.set(1.3 * beamK, 1.3 * beamK, beamM.userData.l || 1); beamM.material.opacity = beamK;
      for (let i = fx.length; i--;) { const f = fx[i]; f.k -= dt * 1.1; f.s.position.addScaledVector(f.v, dt); f.s.material.opacity = Math.max(0, f.k); if (f.k <= 0) { scene.remove(f.s); f.s.material.dispose(); fx.splice(i, 1); } }
      own.k = foe.k = Math.min(1.5, Math.max(1.25, C.d / tall / 74)); own.run(dt, time); foe.run(dt, time);

      // 控制室灯光：按局势混合四层离线光；开场时逐级点亮
      const M = MOOD[mood] || MOOD.open; for (let i = 1; i < 5; i++) on[i] += ((st >= i ? 1 : 0) - on[i]) * (1 - Math.exp(-dt * [0, 5, 4, 2, 2.6][i])); push += (1 - push) * (1 - Math.exp(-dt * .8));
      const pulse = M[5] && !calm ? .72 + .28 * Math.sin(time * 2.6) : 1, spark1 = on[1] < .9 && st > 0 && !calm ? (Math.sin(time * 61) > -.2 ? 1 : .35) : 1; for (let i = 0; i < 4; i++) now.L[i] += (M[i] - now.L[i]) * e; for (let i = 0; i < 3; i++) now.tint[i] += (M[4][i] - now.tint[i]) * e; now.red += (M[5] - now.red) * e; burstK *= Math.exp(-dt * 3.2);
      if (!R || !main || !loaded) return; const U = roomP.uniforms, z = push * 1.004, sx = calm ? 0 : -mx * Q0.w * .0025 + rnd(-1, 1) * shake * W * .003, sy = calm ? 0 : -my * Q0.w * .0015 + rnd(-1, 1) * shake * W * .003, ax = W / 2, ay = Q0.y + Q0.h * .4;
      Pl.w = Q0.w * z; Pl.h = Q0.h * z; Pl.x = ax + (Q0.x - ax) * z + sx; Pl.y = ay + (Q0.y - ay) * z + (Q0.y > -1 && !narrow ? Math.min(0, sy) : sy);
      U.place.value.set(Pl.x, Pl.y, Pl.w, Pl.h); U.vp.value.set(W, H); U.L.value.set(now.L[0] * on[4], now.L[1] * on[2], now.L[2] * on[1] * spark1 * mix(1, pulse, now.red), now.L[3] * on[3]); U.tint.value.fromArray(now.tint); U.red.value = now.red; U.gain.value = 2.7 * on[4]; U.dkc.value.setScalar(2 * on[2]); U.bc.value.set(burst.r, burst.g, burst.b).multiplyScalar(burstK); U.t.value = calm ? 0 : time; U.fade.value = Pl.y + Pl.h < H - 1 ? .16 : 0;
      hudT.needsUpdate = true; if (desk.dirty) { deskT.needsUpdate = true; desk.dirty = false; } if (lamp.dirty) { glowT.needsUpdate = true; lamp.dirty = false; } R.setRenderTarget(brd); R.clear(); R.render(scene, cam); U.brd.value = brd.texture; go(roomP, main); post();
      // 跟不上时自动降低分辨率；自动选中的 4K 还跟不上，就退回标准画质
      if (dt > .001 && !document.hidden) { slow += (dt - slow) * .04; if (++seen > 90 && slow > .03 && scale > .55) { scale *= .8; seen = 0; slow = .016; size(); if (hq && scale < .7 && want !== '4k') { want = 'std'; scale = 1; quality(); } } }
    }
  };
  new ResizeObserver(size).observe(cv.parentElement); size();
  return api;
})();
