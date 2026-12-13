import {
  Vector3,
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  PlaneGeometry,
  Mesh,
  ShaderMaterial,
  CanvasTexture,
} from "three";
import { feature } from "topojson-client";
import { geoPath, geoEquirectangular } from "d3-geo";
const rad = Math.PI / 180;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function vec(p) {
  let a = p[1] * rad,
    b = p[2] * rad;
  return new Vector3(
    Math.cos(a) * Math.sin(b),
    Math.sin(a),
    Math.cos(a) * Math.cos(b),
  );
}
export const km = (a, b) => Math.round(6371 * vec(a).angleTo(vec(b)));
const interp = (a, b, s) => {
  let w = a.angleTo(b);
  return a
    .clone()
    .multiplyScalar(Math.sin(w * (1 - s)))
    .addScaledVector(b, Math.sin(w * s))
    .normalize();
};
const ll = (v) => [Math.atan2(v.x, v.z) / rad, Math.asin(v.y) / rad];
const art = (async () => {
  const c = document.createElement("canvas");
  c.width = 4096;
  c.height = 2048;
  const ctx = c.getContext("2d"),
    img = new Image();
  img.src = "night.jpg";
  const [world] = await Promise.all([
    fetch("world.json").then((x) => x.json()),
    img.decode(),
  ]);
  ctx.fillStyle = "#03122b";
  ctx.fillRect(0, 0, 4096, 2048);
  const path = geoPath(
    geoEquirectangular()
      .translate([2048, 1024])
      .scale(2048 / Math.PI),
    ctx,
  );
  ctx.fillStyle = "#113663";
  ctx.strokeStyle = "#3574a0";
  ctx.lineWidth = 1.15;
  for (let f of feature(world, world.objects.countries).features) {
    ctx.beginPath();
    path(f);
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "screen";
  ctx.filter = "contrast(120%) brightness(140%)";
  ctx.drawImage(img, 0, 0, 4096, 2048);
  return c;
})();
function earth(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (gl) {
    const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true }),
      scene = new Scene(),
      cam = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
    const u = { tex: { value: null }, lat: { value: 0 }, lon: { value: 0 } };
    const mat = new ShaderMaterial({
      uniforms: u,
      transparent: true,
      vertexShader:
        "varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}",
      fragmentShader: `
 varying vec2 p;uniform sampler2D tex;uniform float lat,lon;
 void main(){float r=dot(p,p);if(r>1.)discard;
 float z=sqrt(1.-r);float y=p.y*cos(lat)+z*sin(lat);
 vec2 st=vec2(fract(.5+(atan(p.x,z*cos(lat)-p.y*sin(lat))+lon)/6.2831853),.5+asin(clamp(y,-1.,1.))/3.14159265);
 vec3 color=texture2D(tex,st,0.).rgb;
 float edge=pow(1.-z,3.);
 gl_FragColor=vec4(color*(.78+.27*z)+vec3(.025,.32,.68)*edge+vec3(.18,.67,.98)*pow(1.-z,18.),1.);}`,
    });
    const mesh = new Mesh(new PlaneGeometry(2, 2), mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    art.then((c) => {
      u.tex.value = new CanvasTexture(c);
    });
    return {
      draw: (lon, lat, w) => {
        if (!u.tex.value) return false;
        if (canvas.width !== w) renderer.setSize(w, w, false);
        u.lon.value = lon * rad;
        u.lat.value = lat * rad;
        renderer.render(scene, cam);
        return true;
      },
      dispose: () => {
        u.tex.value?.dispose();
        mesh.geometry.dispose();
        mat.dispose();
        renderer.dispose();
      },
    };
  }
  const ctx = canvas.getContext("2d");
  let raw, pix, lookup, prev;
  art.then(
    (c) => (raw = c.getContext("2d").getImageData(0, 0, 4096, 2048).data),
  );
  return {
    draw(lon, lat, w) {
      if (!raw) return false;
      w = Math.min(w, 1050);
      if (canvas.width !== w || lat !== prev) {
        canvas.width = canvas.height = w;
        pix = ctx.createImageData(w, w);
        lookup = new Int32Array(w * w);
        prev = lat;
        for (let j = 0; j < w; j++)
          for (let i = 0; i < w; i++) {
            let x = ((i + 0.5) * 2) / w - 1,
              y = 1 - ((j + 0.5) * 2) / w,
              z = Math.sqrt(1 - x * x - y * y);
            if (isNaN(z)) continue;
            let a = Math.asin(
                y * Math.cos(lat * rad) + z * Math.sin(lat * rad),
              ),
              b = Math.atan2(
                x,
                z * Math.cos(lat * rad) - y * Math.sin(lat * rad),
              );
            lookup[j * w + i] =
              ((1024 - (a * 2048) / Math.PI) | 0) * 4096 +
              ((2048 + (b * 2048) / Math.PI) | 0);
            pix.data[4 * (j * w + i) + 3] = 255;
          }
      }
      let shift = Math.round((lon * 4096) / 360);
      for (let i = 0; i < lookup.length; i++) {
        let n = lookup[i],
          k = 4 * ((n & ~4095) + ((n + shift) & 4095));
        pix.data[4 * i] = raw[k];
        pix.data[4 * i + 1] = raw[k + 1];
        pix.data[4 * i + 2] = raw[k + 2];
      }
      ctx.putImageData(pix, 0, 0);
      return true;
    },
    dispose() {},
  };
}
const hubs =
  "CGK HND SIN ICN HKG DXB DEL SYD LHR SFO JFK CDG BKK KUL NRT PEK TPE CAN PVG HAN SGN MNL DPS PER MEL BNE AKL BOM DOH AUH KTM KIX NGO FUK CTS WUH CCU DAC CMB MAA BWN TYO LAX ORD DFW BOS ATL DEN SEA YVR YYZ MIA GRU EZE SCL BOG MEX CPT JNB NBO CAI MAD FCO AMS IST FRA HEL SVO ATH ADD HNL GUM OSL RUH BAH LIS ZRH".split(
    " ",
  );
export function init(el, canvas, overlay, ref, choose, tip) {
  const land = earth(canvas),
    ctx = overlay.getContext("2d"),
    ports = ref.current.db.ports;
  let pos = Object.fromEntries(
    Object.entries(ports).map(([k, p]) => [k, vec(p)]),
  );
  let lon = 121,
    lat = 15,
    zoom = 1,
    goal = null,
    drag = null,
    last = "",
    old = "",
    paths = [],
    clicks = [],
    frame,
    tick = 0,
    previous = 0,
    R,
    W,
    H,
    X,
    Y,
    spin = true,
    show = true,
    hover = null;
  function focus(a, b = a) {
    goal = ll(interp(pos[a], pos[b], 0.5));
    if (a === b) goal = ll(pos[a]);
    zoom = a === b ? 1.55 : 1;
    spin = false;
  }
  function control(a) {
    if (Array.isArray(a)) {
      goal = [a[2], a[1]];
      spin = false;
      zoom = 1.4;
    } else if (a === "home") {
      lon = 121;
      lat = 15;
      zoom = 1;
      goal = null;
      spin = true;
    } else if (a === "spin") {
      spin = !spin;
      goal = null;
    } else if (a === "layers") show = !show;
    else if (typeof a === "string") focus(a);
    else zoom = clamp(zoom * a, 0.6, 3.5);
  }
  function build() {
    const { route, routes, filtered } = ref.current;
    let pool = routes.filter((r) => hubs.includes(r[0]) && hubs.includes(r[1]));
    let selected = [],
      seen = new Set();
    function add(r) {
      let key = [r[0], r[1]].sort().join();
      if (seen.has(key)) return;
      seen.add(key);
      selected.push(r);
    }
    add(route);
    if (!filtered) for (let r of routes.slice(0, 12)) add(r);
    for (let i = 0; i < pool.length && selected.length < 120; i++)
      add(pool[(i * 137 + 25) % pool.length]);
    if (filtered) for (let r of routes.slice(0, 80)) add(r);
    paths = selected
      .map((r, i) => {
        let a = pos[r[0]],
          b = pos[r[1]],
          dist = a.angleTo(b),
          h = Math.min(0.225, dist * 0.14);
        return {
          r,
          i,
          points: Array.from({ length: 81 }, (_, n) =>
            interp(a, b, n / 80).multiplyScalar(
              1 + h * Math.sin((Math.PI * n) / 80),
            ),
          ),
        };
      })
      .reverse();
  }
  function draw(t) {
    frame = requestAnimationFrame(draw);
    if (t - previous < 30) return;
    let dt = Math.min(60, t - previous);
    previous = t;
    tick += dt;
    let { route, routes, progress, follow, play } = ref.current;
    if (last !== routes || old !== route) {
      if (old && old !== route) focus(route[0], route[1]);
      build();
      old = route;
      last = routes;
    }
    if (play && follow && !drag) {
      goal = ll(interp(pos[route[0]], pos[route[1]], progress));
      spin = false;
    }
    if (goal && !drag) {
      let dx = ((((goal[0] - lon + 540) % 360) + 360) % 360) - 180,
        dy = goal[1] - lat;
      lon += dx * 0.105;
      lat += dy * 0.105;
      if (Math.abs(dx) + Math.abs(dy) < 0.05) goal = null;
    } else if (spin && !drag && !hover) lon += dt * 0.00065;
    let w = el.clientWidth,
      h = el.clientHeight,
      dpr = Math.min(2, devicePixelRatio);
    if (!w || !h) return;
    if (W !== w || H !== h) {
      W = w;
      H = h;
      overlay.width = w * dpr;
      overlay.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    R = Math.min(w * 0.41, h * 0.424) * zoom;
    X = w / 2;
    Y = h * 0.492;
    let key = [R, lon, lat, w, h].join();
    if (canvas.key !== key) {
      canvas.style.cssText =
        "left:" +
        (X - R) +
        "px;top:" +
        (Y - R) +
        "px;width:" +
        R * 2 +
        "px;height:" +
        R * 2 +
        "px";
      if (land.draw(lon, lat, Math.min(2050, Math.ceil(2 * R * dpr))))
        canvas.key = key;
    }
    let sn = Math.sin(lon * rad),
      cs = Math.cos(lon * rad),
      sl = Math.sin(lat * rad),
      cl = Math.cos(lat * rad);
    function project(v) {
      let z = v.z * cs + v.x * sn,
        x = v.x * cs - v.z * sn,
        y = v.y * cl - z * sl;
      return [X + R * x, Y - R * y, z * cl + v.y * sl > 0 || x * x + y * y > 1];
    }
    ctx.clearRect(0, 0, w, h);
    clicks = [];
    if (ref.current.radar) {
      let { airborne, plane } = ref.current;
      let cells = new Set();
      for (let f of plane ? [plane, ...airborne] : airborne) {
        let v = vec(f),
          [x, y, ok] = project(v);
        if (!ok || x < 0 || y < 0 || x > w || y > h) continue;
        let cell = Math.round(x / 13) + "-" + Math.round(y / 13);
        if (cells.has(cell)) continue;
        cells.add(cell);
        let g = f[5] * rad,
          la = f[1] * rad,
          lo = f[2] * rad;
        let dir = new Vector3(Math.cos(lo), 0, -Math.sin(lo))
          .multiplyScalar(Math.sin(g))
          .addScaledVector(
            new Vector3(
              -Math.sin(lo) * Math.sin(la),
              Math.cos(la),
              -Math.cos(lo) * Math.sin(la),
            ),
            Math.cos(g),
          );
        let [xx, yy] = project(v.addScaledVector(dir, 0.005));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(yy - y, xx - x));
        ctx.fillStyle = plane === f ? "#ffb950" : "#7ce6ff";
        if (plane === f) ctx.scale(2, 2);
        ctx.fill(new Path2D("M6 0L-4 -3 -2 0 -4 3Z"));
        ctx.restore();
        clicks.push([x, y, f]);
      }
      return;
    }
    let markers = new Set(),
      planes = [];
    for (let { points, i, r } of paths) {
      if (i && !ref.current.layers) continue;
      let f = i ? (i * 0.618 + tick * 0.000022) % 1 : progress;
      let p = points.map(project);
      if (i && !p[0][2] && !p[80][2]) continue;
      let active = false;
      ctx.beginPath();
      for (let [x, y, v] of p) {
        if (!v) {
          active = false;
          continue;
        }
        if (active) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        active = true;
      }
      ctx.strokeStyle = i
        ? "rgba(48,193,255," + (i < 10 ? 0.58 : 0.27) + ")"
        : "#67edff";
      ctx.lineWidth = i ? 1.05 : 2.6;
      if (!i) {
        ctx.shadowColor = "#00ccff";
        ctx.shadowBlur = 12;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      markers.add(r[0]);
      markers.add(r[1]);
      let n = clamp(Math.floor(f * 80), 0, 79),
        a = p[n],
        b = p[n + 1],
        mix = f * 80 - n;
      if (a[2] && (!i || i % 3 === 0 || i < 7))
        planes.push([
          a[0] + (b[0] - a[0]) * mix,
          a[1] + (b[1] - a[1]) * mix,
          Math.atan2(b[1] - a[1], b[0] - a[0]),
          i,
          r,
        ]);
    }
    for (let k of markers) {
      let [x, y, v] = project(pos[k]);
      if (!v) continue;
      let main = route.slice(0, 2).includes(k);
      ctx.beginPath();
      ctx.arc(x, y, main ? 5 : 2.2, 0, 7);
      ctx.fillStyle = main ? "white" : "#51dfff";
      ctx.shadowBlur = main ? 15 : 6;
      ctx.shadowColor = "#00bfff";
      ctx.fill();
      ctx.shadowBlur = 0;
      if (main || (hubs.indexOf(k) >= 0 && hubs.indexOf(k) < 9)) {
        let f = (tick % 2200) / 2200;
        ctx.beginPath();
        ctx.arc(x, y, 5 + f * 17, 0, 7);
        ctx.strokeStyle = "rgba(72,210,255," + (1 - f) + ")";
        ctx.stroke();
      }
    }
    const labels = [];
    for (let k of [...route.slice(0, 2), ...hubs.slice(0, 18)]) {
      if (!markers.has(k)) continue;
      let [x, y, v] = project(pos[k]);
      if (!v) continue;
      let main = route.slice(0, 2).includes(k),
        cx = x + (x > X ? 32 : -32),
        cy = y + (k === route[0] ? 13 : -13);
      if (
        labels.some(
          ([a, b]) => Math.abs(cx - a) < 51 && Math.abs(cy - b) < 27,
        ) ||
        (!main && labels.length > 6)
      )
        continue;
      labels.push([cx, cy]);
      ctx.fillStyle = main ? "#09354e" : "#091628df";
      ctx.strokeStyle = main ? "#4cdbff" : "#36516b";
      ctx.beginPath();
      ctx.roundRect(cx - 22, cy - 11, 44, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.font = "bold 12px Manrope";
      ctx.textAlign = "center";
      ctx.fillStyle = main ? "#baf4ff" : "#d3e3f5";
      ctx.fillText(k, cx, cy + 4);
      clicks.push([cx, cy, k]);
    }
    for (let [x, y, a, i, r] of planes) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      let m = i ? 0.53 : 1.14;
      ctx.scale(m, m);
      ctx.shadowColor = i ? "#0b91d5" : "#00deff";
      ctx.shadowBlur = i ? 5 : 15;
      ctx.fillStyle = i ? "#bdefff" : "white";
      ctx.fill(
        new Path2D(
          "M13 0Q12 -2 7 -2L3 -2 -4 -12 -6 -12 -3 -2 -9 -1.5 -12 -5 -13 -5 -12 0 -13 5 -12 5 -9 1.5 -3 2 -6 12 -4 12 3 2 7 2Q12 2 13 0",
        ),
      );
      ctx.restore();
      clicks.unshift([x, y, r]);
    }
  }
  function hit(e) {
    let rect = overlay.getBoundingClientRect(),
      x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    return clicks.find(
      ([a, b, k]) =>
        Math.abs(a - x) < (typeof k === "string" ? 22 : 12) &&
        Math.abs(b - y) < 13,
    );
  }
  overlay.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, lon, lat];
    overlay.setPointerCapture(e.pointerId);
  };
  overlay.onpointermove = (e) => {
    if (drag) {
      spin = false;
      goal = null;
      lon = drag[2] - ((e.clientX - drag[0]) * 64) / R;
      lat = clamp(drag[3] + ((e.clientY - drag[1]) * 64) / R, -86, 86);
      return;
    }
    let h = hit(e);
    hover = h;
    overlay.style.cursor = h ? "pointer" : "grab";
    tip(h);
  };
  overlay.onpointerleave = () => {
    hover = null;
    tip(null);
  };
  overlay.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 6) {
      let h = hit(e);
      if (h) typeof h[2] === "string" ? focus(h[2]) : choose(h[2]);
    }
    drag = null;
    tip(null);
  };
  overlay.onpointercancel = () => (drag = null);
  overlay.onwheel = (e) => {
    e.preventDefault();
    control(e.deltaY < 0 ? 1.12 : 0.89);
  };
  frame = requestAnimationFrame(draw);
  return {
    control,
    focus,
    stop: () => {
      cancelAnimationFrame(frame);
      land.dispose();
    },
  };
}
