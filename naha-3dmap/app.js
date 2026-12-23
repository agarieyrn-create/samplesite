"use strict";
(() => {
const C = window.Cesium, $ = id => document.getElementById(id);
const fatal = msg => { const d = document.createElement("div"); d.id = "fatal"; d.innerHTML = "<p></p><button type='button'>もう一度ひらく</button>"; d.firstChild.textContent = msg; d.lastChild.onclick = () => location.reload(); document.body.append(d); };
if (!C) return fatal("地図の部品を読み込めませんでした。電波のよい場所で、もう一度ひらいてください。");

/* ===== データの場所（すべて公式の配信） ===== */
const PLATEAU = "https://assets.cms.plateau.reearth.io/assets/";
const LOD1 = PLATEAU + "47/475c4c-bc8a-46aa-a443-332d4be8d1bb/47201_naha-shi_city_2020_citygml_7_op_bldg_3dtiles_lod1/";
const LOD2 = PLATEAU + "4c/53c8dd-e920-48f6-a493-f52155496a57/47201_naha-shi_city_2020_citygml_7_op_bldg_3dtiles_lod2/";
// LOD2配信のうち、写真つきの建物が入っているタイルの番号（全502枚を調べた結果）
const LOD2_TILES = new Set([72,171,179,180,181,182,185,186,187,189,201,216,217,218,219,221,222,223,224,227,231,232,233,234,278,279,291,292,319,320,321,322,326,329,330,331,332,334,335,336,337,350,352,439,440,441,442,444,445,449,450,510,511,512,515,516,518,531,533]);
const GSI = "https://cyberjapandata.gsi.go.jp/xyz/";
const ORTHO = "https://api.plateauview.mlit.go.jp/tiles/plateau-ortho-2023/{z}/{x}/{y}.png";
// 標高(海抜)と、建物データの高さ(楕円体高)の差。429棟の足元と標高タイルを比べた中央値は31.24m
const GEOID = 31.2;

// 表示されないときの調べもの用：アドレスの最後に ?check を付けて開くと、3Dを使わずに各配信元につながるかだけを試す
if (location.search === "?check") {
  const img = u => new Promise((ok, ng) => { const m = new Image(); m.crossOrigin = "anonymous"; m.onload = () => { const c = document.createElement("canvas"); c.width = c.height = 1; const g = c.getContext("2d"); g.drawImage(m, 0, 0); g.getImageData(0, 0, 1, 1); ok(); }; m.onerror = () => ng(Error("読めません")); m.src = u; });
  const get = async u => { const r = await fetch(u); if (!r.ok) throw Error(r.status); return r; };
  const tile = async base => { const t = await (await get(base + "tileset.json")).json(); let u; (function w(n) { if (n.content && !(n.children || []).length) u ||= n.content.uri || n.content.url; (n.children || []).forEach(w); })(t.root); await (await get(base + u)).arrayBuffer(); };
  const worker = () => new Promise((ok, ng) => { const w = new Worker(URL.createObjectURL(new Blob([`import("${window.CESIUM_BASE_URL}Workers/createVerticesFromHeightmap.js").then(()=>postMessage(1),()=>postMessage(0))`], { type: "text/javascript" })), { type: "module" }); w.onmessage = e => e.data ? ok() : ng(Error("読めません")); w.onerror = () => ng(Error("動きません")); });
  const jobs = { "建物（箱型）": tile(LOD1), "建物（写真つき）": tile(LOD2), "地面の写真（高精細）": img(ORTHO.replace("{z}/{x}/{y}", "16/56012/27819")), "地面の写真（新しい）": img(GSI + "seamlessphoto/16/56012/27819.jpg"), "標準地図": img(GSI + "std/16/56012/27819.png"), "標高（細かい）": img(GSI + "dem5a_png/15/28006/13909.png"), "標高（広い）": img(GSI + "dem_png/14/14003/6954.png"), "地図の部品": worker(), "3D表示": (async () => { if (!document.createElement("canvas").getContext("webgl2")) throw Error("この端末では使えません"); })() };
  document.body.innerHTML = "<h1 style='font-size:18px;margin:20px'>つながり具合の確認</h1><ul id='check' style='margin:20px;line-height:2'></ul>";
  for (const [n, j] of Object.entries(jobs)) { const li = document.createElement("li"); li.textContent = n + "：確認中"; $("check").append(li); j.then(() => li.textContent = n + "：OK", e => li.textContent = n + "：だめ（" + e.message + "）"); }
  return;
}

const phone = matchMedia("(max-width:720px),(max-height:480px)").matches || (matchMedia("(pointer:coarse)").matches && Math.min(screen.width, screen.height) < 820);
const D2R = Math.PI / 180;

/* ===== 標高タイル → 地形 ===== */
const mercator = new C.WebMercatorTilingScheme();
const demCache = new Map();
async function loadDem(kind, z, x, y) {
  const res = await fetch(`${GSI}${kind}/${z}/${x}/${y}.png`);
  if (!res.ok) return null;
  const blob = await res.blob();
  let bmp;
  try { bmp = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" }); }
  catch { bmp = await createImageBitmap(blob); }
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  const px = g.getImageData(0, 0, 256, 256).data, out = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) {
    const v = px[i * 4] * 65536 + px[i * 4 + 1] * 256 + px[i * 4 + 2];
    out[i] = v === 8388608 || px[i * 4 + 3] === 0 ? NaN : (v > 8388608 ? v - 16777216 : v) * 0.01;
  }
  return fillHoles(out);
}
// 池や崖で標高が抜けている所を、まわりの一番低い高さで埋める(海はそのまま)
function fillHoles(h) {
  const seen = new Uint8Array(65536), W = 256;
  for (let s = 0; s < 65536; s++) {
    if (seen[s] || !Number.isNaN(h[s])) continue;
    const cells = [s]; seen[s] = 1; let low = Infinity;
    for (let k = 0; k < cells.length; k++) {
      const c = cells[k], x = c % W;
      for (const n of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c - W, c + W < 65536 ? c + W : -1]) {
        if (n < 0) continue;
        if (!Number.isNaN(h[n])) low = Math.min(low, h[n]); else if (!seen[n]) { seen[n] = 1; cells.push(n); }
      }
    }
    if (low > 6 && low < Infinity) for (const c of cells) h[c] = low;
  }
  return h;
}
function dem(kind, z, x, y) {
  const key = `${kind}/${z}/${x}/${y}`;
  let p = demCache.get(key);
  if (p) { demCache.delete(key); demCache.set(key, p); return p; }
  p = loadDem(kind, z, x, y).catch(() => { demCache.delete(key); return null; });
  demCache.set(key, p);
  if (demCache.size > 160) demCache.delete(demCache.keys().next().value);
  return p;
}
const lon2x = (lo, z) => (lo + 180) / 360 * 2 ** z;
const lat2y = (la, z) => (1 - Math.asinh(Math.tan(la * D2R)) / Math.PI) / 2 * 2 ** z;
const NEAR = { w: lon2x(127.55, 14), e: lon2x(127.82, 14), n: lat2y(26.32, 14), s: lat2y(26.12, 14) }; // 標高を読む範囲(那覇とその周り)
// 1点を双線形補間で読む。fx,fy はタイル内の位置(0〜1)
function sample(t, fx, fy) {
  if (!t) return NaN;
  const u = Math.min(254.999, Math.max(0, fx * 256 - 0.5)), v = Math.min(254.999, Math.max(0, fy * 256 - 0.5));
  const x = u | 0, y = v | 0, a = u - x, b = v - y, i = y * 256 + x;
  const h = t[i] * (1 - a) * (1 - b) + t[i + 1] * a * (1 - b) + t[i + 256] * (1 - a) * b + t[i + 257] * a * b;
  return Number.isNaN(h) ? t[(b > .5 ? y + 1 : y) * 256 + (a > .5 ? x + 1 : x)] : h;
}
const N = 65;
async function heights(x, y, level) {
  const out = new Float32Array(N * N).fill(GEOID), k = 2 ** (level - 14);
  const near = level >= 9 && x < NEAR.e * k && x + 1 > NEAR.w * k && y < NEAR.s * k && y + 1 > NEAR.n * k;
  if (!near) return out;
  let fine = null, coarse, z = Math.min(level, 15), s = 2 ** (level - z), fx0 = (x % s) / s, fy0 = (y % s) / s;
  if (level >= 15) {
    const X = Math.floor(x / s), Y = Math.floor(y / s);
    fine = await dem("dem5a_png", 15, X, Y);
    coarse = await dem("dem_png", 14, X >> 1, Y >> 1);
  } else coarse = await dem("dem_png", level, x, y);
  const s14 = level >= 15 ? s * 2 : 1, gx0 = (x % s14) / s14, gy0 = (y % s14) / s14;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / (N - 1), v = j / (N - 1);
    let h = fine ? sample(fine, fx0 + u / s, fy0 + v / s) : NaN;
    if (Number.isNaN(h)) h = sample(coarse, gx0 + u / s14, gy0 + v / s14);
    if (!Number.isNaN(h)) out[j * N + i] = h + GEOID;
  }
  return out;
}
async function groundAt(lo, la) {
  const x = lon2x(lo, 15), y = lat2y(la, 15); let h = sample(await dem("dem5a_png", 15, x | 0, y | 0), x % 1, y % 1);
  if (Number.isNaN(h)) h = sample(await dem("dem_png", 14, x >> 1, y >> 1), x / 2 % 1, y / 2 % 1);
  return (Number.isNaN(h) ? 0 : h) + GEOID;
}

const terrain = new C.CustomHeightmapTerrainProvider({ callback: heights, width: N, height: N, tilingScheme: mercator });
terrain.getTileDataAvailable = (x, y, level) => level <= 17; // 5mより細かい標高はないので、それより上は引き伸ばす

/* ===== 表示の土台 ===== */
let viewer;
try {
  viewer = new C.Viewer("map", {
    baseLayer: false, animation: false, timeline: false, geocoder: false, homeButton: false, sceneModePicker: false,
    baseLayerPicker: false, navigationHelpButton: false, fullscreenButton: false, infoBox: false, selectionIndicator: false,
    creditContainer: $("cesium-credit"), requestRenderMode: true, maximumRenderTimeChange: Infinity,
    msaaSamples: phone ? 2 : 4, showRenderLoopErrors: false, shouldAnimate: false,
    terrainProvider: terrain
  });
} catch (e) { console.error(e); return fatal("この端末では3D表示を始められませんでした。SafariまたはChromeの新しい版でひらいてください。"); }
const { scene, camera, clock } = viewer, globe = scene.globe, ctl = scene.screenSpaceCameraController;
scene.renderError.addEventListener((_, e) => { console.error(e); fatal("表示が止まりました。ほかのタブを閉じて、もう一度ひらいてください。"); });
viewer.screenSpaceEventHandler.removeInputAction(C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
viewer.useBrowserRecommendedResolution = false;
viewer.resolutionScale = Math.min(devicePixelRatio || 1, phone ? 1.6 : 2);
scene.highDynamicRange = false;
scene.fog.density = 1.2e-4; scene.fog.minimumBrightness = .35;
scene.skyBox && (scene.skyBox.show = false);
globe.baseColor = C.Color.fromCssColorString("#3f6b80");
globe.depthTestAgainstTerrain = true;
globe.maximumScreenSpaceError = phone ? 2.6 : 1.6;
globe.tileCacheSize = phone ? 60 : 200;
globe.showGroundAtmosphere = true;

// 操作：左ドラッグ=移動、右ドラッグ=回転と傾き、ホイール=拡大。タッチは1本指で移動、2本指で拡大・回転・傾き
const T = C.CameraEventType, K = C.KeyboardEventModifier;
ctl.zoomEventTypes = [T.WHEEL, T.PINCH];
ctl.tiltEventTypes = [T.RIGHT_DRAG, T.MIDDLE_DRAG, T.PINCH, { eventType: T.LEFT_DRAG, modifier: K.CTRL }, { eventType: T.LEFT_DRAG, modifier: K.SHIFT }];
ctl.lookEventTypes = [];
ctl.minimumZoomDistance = 25; ctl.maximumZoomDistance = 30000;
ctl.inertiaZoom = .7; ctl.inertiaTranslate = .85; ctl.inertiaSpin = .85;

/* ===== 地面の写真 ===== */
const gsiLook = { saturation: 1.08, contrast: 1.1, brightness: 1.02, gamma: .92 }, orthoLook = { saturation: 1.05, gamma: 1.15 };
const gsiPhoto = new C.UrlTemplateImageryProvider({ url: GSI + "seamlessphoto/{z}/{x}/{y}.jpg", minimumLevel: 2, maximumLevel: 18 });
const grounds = {
  gsi: globeLayer(gsiPhoto, gsiLook),
  plateau: globeLayer(new C.UrlTemplateImageryProvider({ url: ORTHO, minimumLevel: 10, maximumLevel: 19, rectangle: C.Rectangle.fromDegrees(127.6, 26.165, 127.76, 26.275) }), orthoLook),
  map: globeLayer(new C.UrlTemplateImageryProvider({ url: GSI + "std/{z}/{x}/{y}.png", minimumLevel: 2, maximumLevel: 18 }), {})
};
function globeLayer(provider, look) { const l = new C.ImageryLayer(provider, look); l._base = look.brightness || 1; l.show = false; globe.imageryLayers.add(l); return l; }

// 箱型の建物の屋根に貼る写真。1段細かいタイル4枚を1枚にして、ぼやけを減らす。高精細の写真がない所は国土地理院の写真で補う
const picture = url => new Promise((ok, ng) => { const m = new Image(); m.crossOrigin = "anonymous"; m.onload = () => ok(m); m.onerror = ng; m.src = url; });
class RoofPhoto {
  constructor(max) { this.tilingScheme = mercator; this.rectangle = mercator.rectangle; this.tileWidth = this.tileHeight = 512; this.maximumLevel = max - 1; this.minimumLevel = 0; this.errorEvent = new C.Event(); this.hasAlphaChannel = false; }
  getTileCredits() { return undefined; }
  pickFeatures() { return undefined; }
  async requestImage(x, y, level) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 512;
    const g = cv.getContext("2d"), z = level + 1; g.fillStyle = "#b9b6ae"; g.fillRect(0, 0, 512, 512);
    await Promise.all([0, 1, 2, 3].map(async k => {
      const i = k & 1, j = k >> 1, X = x * 2 + i, Y = y * 2 + j;
      try { if (z < 10) throw 0; g.drawImage(await picture(ORTHO.replace("{z}", z).replace("{x}", X).replace("{y}", Y)), i * 256, j * 256); }
      catch { try {
        if (z < 19) g.drawImage(await picture(`${GSI}seamlessphoto/${z}/${X}/${Y}.jpg`), i * 256, j * 256);
        else g.drawImage(await picture(`${GSI}seamlessphoto/18/${X >> 1}/${Y >> 1}.jpg`), (X & 1) * 128, (Y & 1) * 128, 128, 128, i * 256, j * 256, 256, 256);
      } catch { /* 写真がない所は無地のまま */ } }
    }));
    return cv;
  }
}

/* ===== 建物 ===== */
const state = { mode: "photo", selected: null, hidden: new Set() };
const RAMP = [[6, "#dfe8d8", "6mまで"], [12, "#b5d3a0", "12mまで"], [20, "#f3d36b", "20mまで"], [31, "#ec9b45", "31mまで"], [45, "#d65a35", "45mまで"], [999, "#8f1f3c", "45mより高い"]];
// 画面に出たとき凡例と同じ色に見えるよう、明るさの曲線を先に戻しておく
const css = v => { const c = C.Color.fromCssColorString(v); for (const k of ["red", "green", "blue"]) c[k] = c[k] ** 2.2; return c; };
const rampColors = RAMP.map(r => css(r[1])), LODC = { 1: css("#c9d0d3"), 2: css("#d9713c") }, PICKED = css("#ffd23f");
const uniforms = () => ({ u_plain: { type: C.UniformType.FLOAT, value: 0 }, u_sun: { type: C.UniformType.VEC3, value: new C.Cartesian3(1, 1, 1) }, u_day: { type: C.UniformType.FLOAT, value: 1 } });
const shade = `
  vec3 n = normalize(fsInput.attributes.normalEC);
  vec3 up = normalize(czm_viewRotation * normalize(fsInput.attributes.positionWC));
  float top = smoothstep(.45, .8, dot(n, up));
  float lam = max(dot(n, czm_lightDirectionEC), 0.0);`;
// 箱型：屋根は航空写真のまま、壁は屋根の色をうすく混ぜたコンクリート色にして太陽の向きで明暗をつける
const boxShader = new C.CustomShader({ lightingModel: C.LightingModel.UNLIT, uniforms: uniforms(), fragmentShaderText: `
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {${shade}
  vec3 wall = mix(material.diffuse, vec3(.52, .49, .44), .68);
  vec3 base = mix(mix(wall, material.diffuse, top), material.diffuse, u_plain);
  vec3 light = mix(vec3(.50, .54, .60) + .62 * lam * u_sun, vec3(.80) + .28 * lam * u_sun, top * (1.0 - u_plain));
  material.diffuse = base * light * u_day;
}` });
// 細かいモデル：貼られている写真に、もともと光と影が写っているので控えめに
const fineShader = new C.CustomShader({ lightingModel: C.LightingModel.UNLIT, uniforms: uniforms(), fragmentShaderText: `
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {${shade}
  vec3 photo = material.diffuse * (vec3(.88, .90, .94) + .42 * lam * u_sun);
  vec3 plain = material.diffuse * (vec3(.50, .54, .60) + .62 * lam * u_sun);
  material.diffuse = mix(photo, plain, u_plain) * u_day;
}` });
const prop = (f, k) => f.getProperty(k);
// 細かいモデルがある建物か（箱型のデータ側にも「LOD2を何から作ったか」が入っている。999=未作成）
const lodCache = new Map();
function hasFine(f) {
  if (prop(f, "_lod") === 2) return true;
  const id = prop(f, "gml_id"); let v = lodCache.get(id);
  if (v === undefined) { const q = prop(f, "attributes")?.["uro:DataQualityAttribute"]?.[0]?.["uro:geometrySrcDescLod2_code"]; v = q !== undefined && q !== "999"; lodCache.set(id, v); }
  return v;
}
function colorOf(f, result) {
  let c = C.Color.WHITE;
  if (state.selected && prop(f, "gml_id") === state.selected) c = PICKED;
  else if (state.mode === "height") { const h = prop(f, "bldg:measuredHeight") || 0; c = rampColors[RAMP.findIndex(r => h <= r[0])] || rampColors[5]; }
  else if (state.mode === "lod") c = LODC[hasFine(f) ? 2 : 1];
  return C.Color.clone(c, result);
}
function makeStyle(show) { const s = new C.Cesium3DTileStyle(); s.show = { evaluate: show }; s.color = { evaluateColor: colorOf }; return s; }
let boxes, fine;
const repaint = () => { for (const t of [boxes, fine]) if (t) { t.colorBlendMode = state.mode === "photo" ? C.Cesium3DTileColorBlendMode.HIGHLIGHT : C.Cesium3DTileColorBlendMode.REPLACE; t.customShader.setUniform("u_plain", state.mode === "photo" ? 0 : 1); t.makeStyleDirty(); } scene.requestRender(); };

async function addBuildings() {
  // 1) 市全体の箱型
  boxes = await C.Cesium3DTileset.fromUrl(LOD1 + "tileset.json", { maximumScreenSpaceError: phone ? 20 : 10, cacheBytes: (phone ? 110 : 420) * 1048576, maximumCacheOverflowBytes: (phone ? 50 : 300) * 1048576, customShader: boxShader, dynamicScreenSpaceError: true, foveatedTimeDelay: .1, shadows: C.ShadowMode.ENABLED });
  boxes.imageryLayers.add(new C.ImageryLayer(new RoofPhoto(phone ? 18 : 19), orthoLook));
  boxes.style = makeStyle(f => !state.hidden.has(prop(f, "gml_id")));
  scene.primitives.add(boxes); watch(boxes);
  // 2) 中心部の細かいモデル：写真つきのタイルだけを取り出して、近づいたときに読む
  const base = await (await fetch(LOD2 + "tileset.json")).json(), leaves = [];
  (function walk(t) { const u = t.content && (t.content.uri || t.content.url); if (u && LOD2_TILES.has(+(/data(\d+)\.b3dm/.exec(u) || [])[1])) leaves.push({ boundingVolume: t.boundingVolume, geometricError: phone ? 34 : 62, refine: "ADD", children: [{ boundingVolume: t.boundingVolume, geometricError: 0, content: { uri: LOD2 + u } }] }); (t.children || []).forEach(walk); })(base.root);
  if (!leaves.length) return;
  const r = [0, 1, 2, 3, 4, 5].map(i => (i === 0 || i === 1 || i === 4 ? Math.min : Math.max)(...leaves.map(l => l.boundingVolume.region[i])));
  const json = { asset: { version: "1.0" }, geometricError: 1e6, root: { boundingVolume: { region: r }, geometricError: 1e6, refine: "ADD", children: leaves } };
  const url = URL.createObjectURL(new Blob([JSON.stringify(json)], { type: "application/json" }));
  fine = await C.Cesium3DTileset.fromUrl(url, { maximumScreenSpaceError: 16, cacheBytes: (phone ? 160 : 700) * 1048576, maximumCacheOverflowBytes: (phone ? 60 : 300) * 1048576, customShader: fineShader, shadows: C.ShadowMode.ENABLED });
  fine.style = makeStyle(f => prop(f, "_lod") === 2);
  scene.primitives.add(fine); watch(fine);
  // 細かいモデルが画面に出た建物は、箱型のほうを消して二重にしない
  const ids = new Map(); let seen = new Set(), last = "";
  fine.tileVisible.addEventListener(t => seen.add(t));
  fine.tileUnload.addEventListener(t => ids.delete(t));
  let timer = 0;
  scene.postRender.addEventListener(() => {
    const now = [...seen]; seen = new Set();
    for (const t of now) if (!ids.has(t)) { const c = t.content, a = []; for (let i = 0; i < c.featuresLength; i++) { const f = c.getFeature(i); if (prop(f, "_lod") === 2) a.push(prop(f, "gml_id")); } ids.set(t, a); }
    const key = now.map(t => ids.get(t)[0]).sort().join();
    if (key === last || timer) return;
    timer = setTimeout(() => { timer = 0; scene.requestRender(); }, 120);
    last = key; state.hidden = new Set(now.flatMap(t => ids.get(t))); boxes.makeStyleDirty(); scene.requestRender();
  });
}

/* ===== 読み込みの進みぐあい ===== */
const wait = { ground: 0 }; let peak = 1, booted = false;
function watch(t) { const k = "t" + Object.keys(wait).length; t.loadProgress.addEventListener((a, b) => { wait[k] = a + b; progress(); }); }
globe.tileLoadProgressEvent.addEventListener(n => { wait.ground = n; progress(); });
let quiet = 0;
function progress() {
  const left = Object.values(wait).reduce((a, b) => a + b, 0), p = $("progress");
  if (left > 0) { peak = Math.max(peak, left); clearTimeout(quiet); quiet = 0; p.classList.remove("done"); p.querySelector("i").style.width = Math.max(4, 100 * (1 - left / peak)) + "%"; p.querySelector("span").textContent = booted ? "読み込み中" : "建物と地面を読み込んでいます"; }
  else if (!quiet) quiet = setTimeout(() => { peak = 1; booted = true; p.classList.add("done"); }, 500);
}

/* ===== 視点 ===== */
const HOME = { n: "全体", lo: 127.6875, la: 26.2145, h: 62, p: -34, r: 4200 }, START = { lo: 127.6835, la: 26.2150, h: 58, p: -27, r: 1500 };
const hpr = (h, p, r) => new C.HeadingPitchRange(h * D2R, p * D2R, r);
async function flyTo(v, sec = 1.8) {
  stopOrbit();
  const g = await groundAt(v.lo, v.la), tall = innerWidth < innerHeight ? 1.35 : 1;
  camera.flyToBoundingSphere(new C.BoundingSphere(C.Cartesian3.fromDegrees(v.lo, v.la, g + 12), 0), { offset: hpr(v.h, v.p, v.r * tall), duration: sec });
}
function focus() { // 画面のまん中に見えている地面の点
  const c = new C.Cartesian2(scene.canvas.clientWidth / 2, scene.canvas.clientHeight / 2), ray = camera.getPickRay(c), p = ray && globe.pick(ray, scene);
  if (p && C.Cartesian3.distance(p, camera.positionWC) < 40000) return p;
  const k = camera.positionCartographic; return C.Cartesian3.fromRadians(k.longitude, k.latitude, GEOID);
}
function around({ dh = 0, pitch, zoom = 1 }, sec = .45) {
  stopOrbit(); const f = focus(), r = Math.max(60, Math.min(28000, C.Cartesian3.distance(f, camera.positionWC) * zoom));
  camera.flyToBoundingSphere(new C.BoundingSphere(f, 0), { offset: new C.HeadingPitchRange(camera.heading + dh, pitch === undefined ? Math.min(camera.pitch, -8 * D2R) : pitch, r), duration: sec });
}
let orbit = null;
function stopOrbit() { if (!orbit) return; orbit(); orbit = null; $("n-orbit").classList.remove("on"); }
function startOrbit() {
  const f = focus(), r = C.Cartesian3.distance(f, camera.positionWC), p = Math.min(camera.pitch, -12 * D2R); let h = camera.heading, t0 = performance.now(), id;
  const step = t => { h += Math.min(.05, (t - t0) / 1000) * .13; t0 = t; camera.lookAt(f, new C.HeadingPitchRange(h, p, r)); camera.lookAtTransform(C.Matrix4.IDENTITY); scene.requestRender(); id = requestAnimationFrame(step); };
  id = requestAnimationFrame(step); orbit = () => cancelAnimationFrame(id); $("n-orbit").classList.add("on");
}
for (const ev of ["pointerdown", "wheel"]) scene.canvas.addEventListener(ev, () => { stopOrbit(); hideHint(); }, { passive: true });
// 那覇から離れすぎたら戻す
camera.moveEnd.addEventListener(() => { const k = camera.positionCartographic; if (Math.abs(k.longitude / D2R - 127.69) > .35 || Math.abs(k.latitude / D2R - 26.215) > .3) flyTo(HOME); });
camera.percentageChanged = .01;
const steep = () => camera.pitch < -70 * D2R;
camera.changed.addEventListener(() => { $("needle").style.transform = `rotate(${-camera.heading / D2R}deg)`; $("n-tilt").textContent = steep() ? "ななめ" : "真上"; });
$("n-north").onclick = () => around({ dh: -camera.heading > -Math.PI ? -camera.heading : 2 * Math.PI - camera.heading });
$("n-in").onclick = () => around({ zoom: .55 });
$("n-out").onclick = () => around({ zoom: 1.8 });
$("n-tilt").onclick = () => around({ pitch: steep() ? -32 * D2R : -89.5 * D2R }, .8);
$("n-orbit").onclick = () => orbit ? stopOrbit() : startOrbit();
$("n-home").onclick = () => { mark(null); flyTo(HOME); };

/* ===== 太陽と影 ===== */
const SUN = (() => { // 今日の那覇の日の出・日の入り(分, 日本時間)
  const jst = new Date(Date.now() + 324e5), day = (Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate()) - Date.UTC(jst.getUTCFullYear(), 0, 1)) / 864e5 + 1;
  const b = 2 * Math.PI * (day - 81) / 364, eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b), decl = -23.44 * D2R * Math.cos(2 * Math.PI * (day + 10) / 365), la = 26.215 * D2R;
  const noon = 720 - eot + 4 * (135 - 127.685), half = Math.acos((Math.sin(-.833 * D2R) - Math.sin(la) * Math.sin(decl)) / (Math.cos(la) * Math.cos(decl))) / D2R * 4;
  return { jst, noon, half, alt: m => Math.asin(Math.sin(la) * Math.sin(decl) + Math.cos(la) * Math.cos(decl) * Math.cos((m - noon) / 4 * D2R)) };
})();
const sun = $("sun"); sun.min = Math.ceil((SUN.noon - SUN.half) / 5) * 5 + 10; sun.max = Math.floor((SUN.noon + SUN.half) / 5) * 5 - 10; sun.value = 600;
function setSun() {
  const m = +sun.value, j = SUN.jst; $("sun-t").textContent = `${m / 60 | 0}:${String(m % 60).padStart(2, "0")}`;
  clock.currentTime = C.JulianDate.fromDate(new Date(Date.UTC(j.getUTCFullYear(), j.getUTCMonth(), j.getUTCDate(), 0, m) - 324e5));
  const e = Math.max(0, Math.min(1, SUN.alt(m) / (30 * D2R))), day = .62 + .38 * Math.sqrt(e), warm = 1 - Math.min(1, e * 1.6);
  for (const t of [boxShader, fineShader]) { t.setUniform("u_day", day); t.setUniform("u_sun", new C.Cartesian3(1.02 + .12 * warm, 1 - .16 * warm, .95 - .45 * warm)); }
  for (const l of Object.values(grounds)) l.brightness = l._base * day;
  scene.requestRender();
}
sun.oninput = setSun;
const sm = scene.shadowMap; sm.size = phone ? 1024 : 2048; sm.softShadows = !phone; sm.darkness = .62; sm.maximumDistance = phone ? 1500 : 3500; globe.shadows = C.ShadowMode.RECEIVE_ONLY;
if (sm._primitiveBias) { sm._primitiveBias.depthBias = 2e-4; sm._primitiveBias.normalOffsetScale = 1.2; sm.dirty = true; } // 日なたの面に出る細かい縞を消す
$("shadow").checked = viewer.shadows = !phone;
$("shadow").onchange = e => { viewer.shadows = e.target.checked; scene.requestRender(); };

/* ===== 切り替え ===== */
function seg(id, fn) { $(id).onclick = e => { const b = e.target.closest("button"); if (!b) return; for (const x of $(id).children) x.setAttribute("aria-pressed", x === b); fn(b.dataset.v); }; }
seg("mode", v => { state.mode = v; legend(); repaint(); });
seg("ground", setGround);
function setGround(v) { grounds.gsi.show = v !== "map"; grounds.plateau.show = v === "plateau"; grounds.map.show = v === "map"; scene.requestRender(); }
function legend() {
  const L = $("legend"); L.replaceChildren(); L.hidden = state.mode === "photo";
  const rows = state.mode === "height" ? RAMP.map(r => [r[1], r[2]]) : [["#d9713c", "屋根の形と写真あり"], ["#c9d0d3", "箱型"]];
  for (const [c, t] of rows) { const s = document.createElement("span"), i = document.createElement("i"); i.style.background = c; s.append(i, t); L.append(s); }
}

/* ===== 地名 ===== */
const labels = scene.primitives.add(new C.LabelCollection({ scene }));
async function addLabels() {
  const own = window.PLACES.filter(p => !/駅/.test(p.n)).map(p => ({ n: p.t || p.n, lo: p.lo, la: p.la, f: p.f, big: true })), st = window.SPOTS.filter(s => s.n.endsWith("駅"));
  await Promise.all([...own, ...st].map(async p => {
    const g = await groundAt(p.lo, p.la);
    labels.add({ text: p.n, position: C.Cartesian3.fromDegrees(p.lo, p.la, g + (p.big ? 55 : 30)), font: `600 ${p.big ? 15 : 13}px "Hiragino Sans","Yu Gothic UI","Meiryo","Noto Sans CJK JP",sans-serif`, fillColor: C.Color.WHITE, showBackground: true, backgroundColor: C.Color.fromCssColorString(p.big ? "rgba(29,43,51,.86)" : "rgba(28,79,124,.86)"), backgroundPadding: new C.Cartesian2(7, 4), horizontalOrigin: C.HorizontalOrigin.CENTER, verticalOrigin: C.VerticalOrigin.BOTTOM, distanceDisplayCondition: new C.DistanceDisplayCondition(0, p.f || (p.big ? 9000 : 2400)), scaleByDistance: new C.NearFarScalar(800, 1, 8000, .8), disableDepthTestDistance: Infinity });
  }));
  scene.requestRender();
}
$("labels").onchange = e => { labels.show = e.target.checked; scene.requestRender(); };

/* ===== 場所の一覧と検索 ===== */
const items = new Map();
function mark(p) { for (const [q, b] of items) b.classList.toggle("on", q === p); }
for (const p of window.PLACES) {
  const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.append(p.n);
  if (p.s) { const s = document.createElement("small"); s.textContent = p.s; b.append(s); }
  b.onclick = () => { mark(p); closeInfo(); flyTo(p); tab(null); }; items.set(p, b); li.append(b); $("places").append(li);
}
const norm = s => s.normalize("NFKC").toLowerCase().replace(/[\s・]/g, "").replace(/ヶ/g, "ケ").replace(/高校/g, "高等学校");
const index = [...window.PLACES.map(p => ({ ...p, k: norm(p.n) })), ...window.SPOTS.map(s => ({ ...s, h: 20, p: -32, r: 420, k: norm(s.n) }))];
function search() {
  const q = norm($("q").value), box = $("hits"); box.replaceChildren(); box.hidden = !q; $("places-box").hidden = !!q; if (!q) return;
  const hit = index.filter(i => i.k.includes(q)).sort((a, b) => a.k.indexOf(q) - b.k.indexOf(q)).slice(0, 12);
  if (!hit.length) { const li = document.createElement("li"); li.className = "none"; li.textContent = "見つかりません。駅・学校・役所・病院などの名前で探せます（住所や店名は未対応）。"; box.append(li); }
  for (const i of hit) { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.textContent = i.n; b.onclick = () => { $("q").value = ""; search(); $("q").blur(); mark(null); closeInfo(); flyTo(i); tab(null); }; li.append(b); box.append(li); }
}
$("q").oninput = search;
$("q").onkeydown = e => { if (e.key === "Enter" && !e.isComposing) $("hits").querySelector("button")?.click(); };

/* ===== 建物を押したとき ===== */
const area = v => typeof v === "number" && v > 0 ? `${Math.round(v).toLocaleString()} m²` : null;
function closeInfo() { $("info").hidden = true; if (state.selected) { state.selected = null; repaint(); } }
$("info-x").onclick = closeInfo;
new C.ScreenSpaceEventHandler(scene.canvas).setInputAction(e => {
  const f = scene.pick(e.position, phone ? 9 : 3, phone ? 9 : 3);
  if (!(f instanceof C.Cesium3DTileFeature)) return closeInfo();
  const g = k => prop(f, k), D = "uro:BuildingDetailAttribute_uro:", h = g("bldg:measuredHeight"), kind = g(D + "buildingStructureType"), guess = /一律/.test(g("uro:lod1HeightType") || ""), z = g("_zmin");
  const rows = [
    ["高さ", h > 0 ? `${h.toFixed(1)} m` : null],
    ["構造", kind && kind !== "不明" ? kind : null],
    ["延べ床面積", area(g(D + "totalFloorArea"))],
    ["建築面積", area(g(D + "buildingFootprintArea"))],
    ["地面の標高", typeof z === "number" ? `約 ${z.toFixed(1)} m` : null],
    ["津波の想定", g("津波浸水想定_沖縄県津波浸水想定図_浸水ランク") ? `浸水 ${g("津波浸水想定_沖縄県津波浸水想定図_浸水ランク")}` : null],
    ["モデル", g("_lod") === 2 ? "屋根の形と写真あり" : guess ? "箱型（高さ不明のため3mで表示）" : "箱型"]
  ].filter(r => r[1]);
  $("info").querySelector("h2").textContent = g("gml:name") || "建物";
  $("info").querySelector("dl").replaceChildren(...rows.flatMap(([a, b]) => { const t = document.createElement("dt"), d = document.createElement("dd"); t.textContent = a; d.textContent = b; return [t, d]; }));
  $("info").hidden = false; tab(null); state.selected = g("gml_id"); repaint();
}, C.ScreenSpaceEventType.LEFT_CLICK);

/* ===== スマホの下のボタン・説明 ===== */
function tab(name) { for (const b of $("tabs").children) { const on = b.dataset.t === name && !b.classList.contains("on"); b.classList.toggle("on", on); $(b.dataset.t).classList.toggle("open", on); if (on) closeInfo(); } }
$("tabs").onclick = e => { const b = e.target.closest("button"); if (b) tab(b.dataset.t); };
scene.canvas.addEventListener("pointerdown", () => tab(null), { passive: true });
$("about-open").onclick = () => { $("about").showModal(); $("about").scrollTop = 0; };
function hideHint() { $("hint").hidden = true; }
$("hint").innerHTML = matchMedia("(pointer:coarse)").matches ? "<b>1本指</b>で移動　<b>2本指</b>で拡大・回転・傾き" : "<b>左ドラッグ</b>で移動　<b>右ドラッグ</b>で回転・傾き　<b>ホイール</b>で拡大";
$("hint").hidden = false; setTimeout(hideHint, 12000);

/* ===== 開始 ===== */
setGround("plateau"); setSun(); legend();
camera.setView({ destination: C.Cartesian3.fromDegrees(127.62, 26.19, 9000), orientation: { heading: 60 * D2R, pitch: -40 * D2R, roll: 0 } });
flyTo(START, 0); addLabels();
addBuildings().catch(e => { console.error(e); $("progress").classList.add("done"); if (!boxes) fatal("建物データの配信元につながりませんでした。時間をおいて、もう一度ひらいてください。"); });
window.naha = { viewer, state, flyTo, get boxes() { return boxes; }, get fine() { return fine; } };
})();
