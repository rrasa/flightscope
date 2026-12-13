import React, { useState as use, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Globe2,
  Building2,
  Plane,
  ChartNoAxesCombined,
  Clock3,
  Info,
  Search,
  SlidersHorizontal,
  ArrowRight,
  Bookmark,
  Plus,
  Minus,
  Layers,
  LocateFixed,
  Orbit,
  Play,
  Pause,
  FastForward,
  RotateCcw,
  ChevronsRight,
  ChevronRight,
  ChevronDown,
  Radio,
  Route,
  CloudSun,
  Wind,
  Mountain,
  Timer,
  PlaneTakeoff,
  PlaneLanding,
  Activity,
  Navigation,
  Eye,
  X,
  Earth,
  MapPin,
  TrendingUp,
  Scan,
  Compass,
  ArrowUpRight,
  ChartSpline,
  CloudRain,
  CalendarDays,
  PanelLeft,
  Focus,
  Database,
  ArrowUpDown,
} from "lucide-react";
import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-600.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/manrope/latin-800.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import { init, km, clamp } from "./globe";
import "./style.css";
let db, ops, model, ports, lines, routes, archive;
const num = (n) => n.toLocaleString("en-US"),
  pad = (n) => ("0" + n).slice(-2),
  dur = (m) => Math.floor(m / 60) + "h " + pad(m % 60) + "m";
const preferred = "GA SQ CX QF EK KE MH AA BA AF NZ JL".split(" ");
const logos =
  "GA SQ QF CX EK NH JL BA QR KE UA DL AA KL LH MH TK AC AF NZ".split(" ");
const airline = (r) => preferred[routes.indexOf(r)] || r[2];
const key = (r) => r[0] + r[1];
const city = (k) => ports[k]?.[0] || k;
const dist = (r) => km(ports[r[0]], ports[r[1]]);
function Icon({ icon: I, label, on, active = false }) {
  return (
    <button
      className={"ic " + (active ? "on" : "")}
      aria-label={label}
      title={label}
      onClick={on}
    >
      <I />
    </button>
  );
}
function Logo({ id }) {
  return logos.includes(id) ? (
    <img className="logo" src={"air/" + id + ".png"} alt="" />
  ) : (
    <span className="logo">{id}</span>
  );
}
function Select({ label, v, on, opts }) {
  return (
    <label>
      {label}
      <div className="select">
        <select
          aria-label={label}
          value={v}
          onChange={(e) => on(e.target.value)}
        >
          {Object.entries(opts).map(([k, n]) => (
            <option value={k} key={k}>
              {n}
            </option>
          ))}
        </select>
        <ChevronDown />
      </div>
    </label>
  );
}
function Clock() {
  let [d, D] = use(new Date());
  useEffect(() => {
    let t = setInterval(() => D(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="clock">
      <Clock3 />
      {d.toISOString().slice(11, 19)} <b>UTC</b>
    </span>
  );
}
function Nav({ page, P, info }) {
  return (
    <nav>
      <button className="brand" onClick={() => P(0)}>
        <svg viewBox="0 0 46 46">
          <circle
            cx="22"
            cy="24"
            r="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeDasharray="62 7 29 10"
            transform="rotate(-36 22 24)"
          />
          <path
            fill="currentColor"
            d="M1 39Q15 28 24 18L11 15L14 12L29 13L38 5Q46 1 42 9L33 18L34 33L31 36L27 23Q17 32 1 39"
          />
        </svg>
        Flight<span>Scope</span>
      </button>
      <div className="navtabs">
        {[Globe2, Building2, Plane, ChartSpline].map((I, i) => (
          <button
            key={i}
            className={page === i ? "active" : ""}
            onClick={() => P(i)}
          >
            <I />
            {["Globe", "Airports", "Airlines", "Delay forecast"][i]}
          </button>
        ))}
      </div>
      <Clock />
      <Icon label="About FlightScope" icon={Info} on={info} />
    </nav>
  );
}
const match = (v, q) =>
  v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .includes(q);
function Globe({
  external,
  page,
  route,
  choose,
  forecast,
  play,
  run,
  progress,
  seek,
}) {
  let [query, Q] = use(""),
    [filter, F] = use(false),
    [region, G] = use(""),
    [carrier, C] = use(""),
    [mode, M] = use(0),
    [saved, S] = use(() => JSON.parse(localStorage.flightBookmarks || "[]")),
    [limit, L] = use(40),
    [hover, T] = use(null),
    [speed, B] = use(1),
    [follow, H] = use(false),
    [layers, Y] = use(true),
    [mobile, U] = use(false),
    [direction, A] = use(""),
    [hide, Z] = use(false);
  let [radar, V] = use(false),
    [snap, N] = use(archive),
    [find, D] = use(""),
    [plane, E] = use(null),
    [msg, Msg] = use(""),
    [busy, Busy] = use(false);
  const airborne = useMemo(
    () =>
      snap.flights.filter((f) =>
        match(f[0] + " " + f[6] + " " + lines[f[6]], find.toLowerCase().trim()),
      ),
    [snap, find],
  );
  const depart = useMemo(() => Date.now(), [route]);
  async function refresh() {
    Busy(true);
    try {
      let res = await fetch("api/radar");
      if (!res.ok) throw Error();
      let next = await res.json();
      if (!next.flights?.length) throw Error();
      N(next);
      E(null);
      Msg(
        next.time <= snap.time
          ? "No newer observations yet."
          : "Observations updated.",
      );
    } catch {
      Msg("Feed unavailable. Showing the last snapshot.");
    } finally {
      Busy(false);
    }
  }
  function toggle() {
    if (!radar) {
      run(false);
      refresh();
    }
    V(!radar);
    T(null);
    H(false);
  }
  function track(f) {
    E(f);
    controller.current.control(f);
    U(false);
  }
  useEffect(() => {
    if (external) {
      reset();
      V(false);
      U(false);
      Y(true);
      controller.current?.focus(route[0], route[1]);
    }
  }, [external]);
  let box = useRef(),
    land = useRef(),
    sky = useRef(),
    controller = useRef(),
    current = useRef(),
    list = useRef();
  const filtered = !!(query || region || carrier || mode === 2);
  const results = useMemo(() => {
    let terms = query
      .toLowerCase()
      .trim()
      .split(/[\s→,\-]+/)
      .filter(Boolean);
    return routes.filter((r) => {
      let [a, b] = r;
      if (
        (mode === 2 && !saved.includes(key(r))) ||
        (carrier && !r.slice(2).includes(carrier)) ||
        (region && ports[a][3] !== region)
      )
        return false;
      if (!query) return true;
      if (
        !direction &&
        terms.length === 2 &&
        terms.every((x) => ports[x.toUpperCase()])
      )
        return key(r) === terms.join("").toUpperCase();
      if (terms.length === 1 && ports[terms[0].toUpperCase()])
        return (
          direction === "origin"
            ? [a]
            : direction === "destination"
              ? [b]
              : [a, b]
        ).includes(terms[0].toUpperCase());
      let ori = a + " " + city(a) + " " + ports[a][5],
        dst = b + " " + city(b) + " " + ports[b][5];
      return terms.every((t, i) =>
        match(
          direction === "origin"
            ? ori
            : direction === "destination"
              ? dst
              : terms.length === 2 && terms.every((x) => ports[x.toUpperCase()])
                ? i
                  ? dst
                  : ori
                : ori +
                  " " +
                  dst +
                  " " +
                  r
                    .slice(2)
                    .map((k) => k + " " + lines[k])
                    .join(" "),
          t,
        ),
      );
    });
  }, [query, region, carrier, mode, saved, direction]);
  const items = mode === 0 && !filtered ? results.slice(0, 12) : results;
  useEffect(() => {
    L(40);
    if (list.current) list.current.scrollTop = 0;
  }, [results]);
  current.current = {
    layers,
    radar,
    airborne,
    plane,
    route,
    db,
    routes: results,
    progress,
    filtered,
    follow,
    play,
  };
  useEffect(() => {
    let c = (controller.current = init(
      box.current,
      land.current,
      sky.current,
      current,
      (r) => {
        if (r.length === 7 && typeof r[1] === "number") track(r);
        else {
          choose(r);
          U(false);
        }
      },
      T,
    ));
    return () => c.stop();
  }, []);
  useEffect(() => {
    if (!play || page) return;
    let t = setInterval(() => seek((p) => Math.min(1, p + 0.001 * speed)), 40);
    return () => clearInterval(t);
  }, [play, speed, page]);
  useEffect(() => {
    if (progress >= 1) run(false);
  }, [progress]);
  function control(x) {
    controller.current.control(x);
  }
  function reset() {
    Q("");
    G("");
    C("");
    A("");
    M(0);
    F(false);
  }
  let id = carrier && route.includes(carrier) ? carrier : airline(route),
    [a, b] = route,
    d = dist(route),
    mins = Math.round((d / 870) * 60 + 32),
    alt = Math.min(37000, d * 65),
    t = Math.min(1, progress * 9, (1 - progress) * 8),
    phase =
      progress === 1
        ? "Landed"
        : progress === 0
          ? "Ready"
          : progress < 0.112
            ? "Climbing"
            : progress > 0.875
              ? "Descending"
              : "Cruising";
  let local = (k) => {
    try {
      return new Date(
        depart + mins * 60000 * (k === a ? 0 : 1),
      ).toLocaleTimeString("en-GB", {
        timeZone: ports[k][4],
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "—";
    }
  };
  return (
    <div
      className={"stage " + (hide ? "hide" : "")}
      style={{ display: page ? "none" : "" }}
    >
      <div className="space" ref={box}>
        <canvas ref={land} className="earth" />
        <canvas ref={sky} className="sky" />
        {hover && (
          <div
            className="tip"
            style={{
              left: clamp(hover[0] + 14, 8, box.current.clientWidth - 202),
              top: Math.max(0, hover[1] - 78),
            }}
          >
            {radar && typeof hover[2][1] === "number" ? (
              <>
                {hover[2][0]}
                <small>
                  {num(hover[2][3])} ft · {hover[2][4]} km/h
                </small>
              </>
            ) : typeof hover[2] === "string" ? (
              <>
                {hover[2]} · {city(hover[2])}
                <small>Click to focus</small>
              </>
            ) : (
              <>
                {hover[2][0]} → {hover[2][1]}
                <small>
                  {lines[airline(hover[2])]} · {num(dist(hover[2]))} km
                </small>
              </>
            )}
          </div>
        )}
      </div>
      <div className="globeTop">
        <button className="mobileBtn" onClick={() => U(true)}>
          <Search /> {radar ? "Find flights" : "Explore routes"}
        </button>
        <Icon icon={PanelLeft} label="Toggle route panel" on={() => Z(!hide)} />
        <div className="badge">
          <button
            className={!radar ? "lit" : ""}
            onClick={() => radar && toggle()}
          >
            <i />
            Simulation
          </button>
          <button
            className={radar ? "lit" : ""}
            onClick={() => !radar && toggle()}
          >
            <Radio />
            Radar
          </button>
        </div>
      </div>
      <aside className={"glass " + (mobile ? "open" : "")}>
        {" "}
        {radar ? (
          <>
            <div className="sidehead">
              <h2>Flight radar</h2>
              <Icon
                label="Exit radar"
                icon={X}
                on={() => {
                  V(false);
                  U(false);
                }}
              />
            </div>
            <div className="search">
              <Search />
              <input
                placeholder="Callsign or airline"
                aria-label="Search flights"
                value={find}
                onChange={(e) => D(e.target.value)}
              />
            </div>
            <p>
              {num(airborne.length)} airborne · OpenSky
              <br />
              <small>
                {new Date(snap.time * 1000)
                  .toISOString()
                  .slice(0, 16)
                  .replace("T", " ")}{" "}
                UTC
              </small>
            </p>
            <div className="routeList">
              {airborne.slice(0, limit).map((f, i) => (
                <button
                  key={i}
                  className="pick radarRow"
                  onClick={() => track(f)}
                >
                  <Logo id={f[6]} />
                  <span>
                    <strong>{f[0]}</strong>
                    <small>{lines[f[6]]}</small>
                  </span>
                  <small>{num(f[3])} ft</small>
                </button>
              ))}
              {limit < airborne.length && (
                <button className="primary" onClick={() => L(limit + 40)}>
                  More flights
                </button>
              )}
              {!airborne.length && <p>No matching flights.</p>}
            </div>
            <div className="count">Airline callsigns · partial coverage</div>
          </>
        ) : (
          <>
            <div className="sidehead">
              <h2>Route explorer</h2>
              <Icon
                icon={SlidersHorizontal}
                label="Route filters"
                active={filter || !!region || !!carrier}
                on={() => F(!filter)}
              />
              <button className="mobileBtn" onClick={() => U(false)}>
                <X />
              </button>
            </div>
            <div className="search">
              <Search />
              <input
                value={query}
                onChange={(e) => Q(e.target.value)}
                placeholder="Search city, airport or airline"
                aria-label="Search routes"
              />
              {query && <Icon label="Clear search" icon={X} on={() => Q("")} />}
            </div>
            {filter && (
              <div className="filters">
                <Select
                  label="Search field"
                  v={direction}
                  on={A}
                  opts={{
                    "": "All fields",
                    origin: "Origin",
                    destination: "Destination",
                  }}
                />
                <Select
                  label="Origin region"
                  v={region}
                  on={G}
                  opts={{
                    "": "All regions",
                    ...Object.fromEntries(
                      [...new Set(Object.values(ports).map((a) => a[3]))]
                        .filter((x) => x.length > 1)
                        .sort()
                        .map((k) => [k, k]),
                    ),
                  }}
                />
                <Select
                  label="Airline"
                  v={carrier}
                  on={C}
                  opts={{
                    "": "All airlines",
                    ...Object.fromEntries(
                      Object.entries(lines)
                        .sort((a, b) => a[1].localeCompare(b[1]))
                        .map(([k, n]) => [k, n + " (" + k + ")"]),
                    ),
                  }}
                />
                <button onClick={reset}>Reset filters</button>
              </div>
            )}
            <div className="segments">
              {["Featured", "All routes", "Saved"].map((n, i) => (
                <button
                  key={n}
                  className={
                    (filtered && mode === 0 ? 1 : mode) === i ? "sel" : ""
                  }
                  onClick={() => (i ? M(i) : reset())}
                >
                  {i === 2 && <Bookmark />}
                  {n}
                </button>
              ))}
            </div>
            <div
              className="routeList"
              ref={list}
              onScroll={(e) => {
                if (
                  e.target.scrollTop + e.target.clientHeight >
                  e.target.scrollHeight - 160
                )
                  L((n) => n + 40);
              }}
            >
              {items.slice(0, limit).map((r) => {
                let k = key(r),
                  c = carrier || airline(r),
                  yes = saved.includes(k);
                return (
                  <div
                    key={k}
                    className={"row " + (r === route ? "selected" : "")}
                  >
                    <button
                      className="pick"
                      onClick={() => {
                        choose(r);
                        controller.current.focus(r[0], r[1]);
                        U(false);
                      }}
                    >
                      <Logo id={c} />
                      <span>
                        <strong>
                          {r[0]} <ArrowRight /> {r[1]}
                        </strong>
                        <small>{lines[c]}</small>
                      </span>
                    </button>
                    <button
                      className={"save " + (yes ? "marked" : "")}
                      title={yes ? "Remove bookmark" : "Save route"}
                      aria-label={(yes ? "Unsave " : "Save ") + k}
                      onClick={() => {
                        let fresh = yes
                          ? saved.filter((z) => z !== k)
                          : [...saved, k];
                        localStorage.flightBookmarks = JSON.stringify(fresh);
                        S(fresh);
                      }}
                    >
                      <Bookmark />
                    </button>
                  </div>
                );
              })}
              {!items.length && (
                <div className="empty">
                  {mode === 2
                    ? "No saved routes match. Use the bookmark on a route to save it."
                    : "No matching routes in this archive."}
                  <button onClick={reset}>Show featured routes</button>
                </div>
              )}
            </div>
            <div className="count">
              <Database />
              {num(mode === 0 && !filtered ? routes.length : items.length)}{" "}
              {filtered ? "matching" : "archived"} routes
            </div>
          </>
        )}
      </aside>
      <div className="tools glass">
        <Icon label="Zoom in" icon={Plus} on={() => control(1.2)} />
        <Icon label="Zoom out" icon={Minus} on={() => control(0.83)} />
        <Icon
          label="Reset globe"
          icon={LocateFixed}
          on={() => {
            H(false);
            control("home");
          }}
        />
        {!radar && (
          <Icon
            label="Toggle route network"
            icon={Layers}
            active={layers}
            on={() => {
              Y(!layers);
              control("layers");
            }}
          />
        )}
        <Icon
          label="Toggle rotation"
          icon={Orbit}
          on={() => {
            H(false);
            control("spin");
          }}
        />
      </div>
      <div className="player glass">
        {radar ? (
          <div className="snapshot">
            <div>
              <h2>
                {plane
                  ? plane[0] + " · " + lines[plane[6]]
                  : num(airborne.length) + " aircraft in snapshot"}
              </h2>
              <p>
                {plane
                  ? num(plane[3]) +
                    " ft · " +
                    plane[4] +
                    " km/h · " +
                    plane[5] +
                    "° · " +
                    plane[1] +
                    ", " +
                    plane[2]
                  : "Select an aircraft to inspect its recorded altitude, speed and heading."}
              </p>
              <small>
                OpenSky snapshot ·{" "}
                {new Date(snap.time * 1000)
                  .toISOString()
                  .slice(0, 19)
                  .replace("T", " ")}{" "}
                UTC · {msg || "Positions are recorded, not simulated."}
              </small>
            </div>
            <button className="primary" disabled={busy} onClick={refresh}>
              <RotateCcw />
              {busy ? "Checking…" : "Refresh"}
            </button>
          </div>
        ) : (
          <>
            <div className="flight">
              <Logo id={id} />
              <div className="ports">
                <strong>
                  <button onClick={() => control(a)}>{a}</button>
                  <ArrowRight />
                  <button onClick={() => control(b)}>{b}</button>
                </strong>
                <small>
                  {city(a)} to {city(b)}
                </small>
              </div>
              <div className="metrics">
                {[
                  [Route, "Distance", num(d), "km"],
                  [
                    Mountain,
                    "Altitude",
                    num(Math.round((t * alt) / 100) * 100),
                    "ft",
                  ],
                  [Activity, "Speed", Math.round(Math.sqrt(t) * 870), "km/h"],
                  [
                    Timer,
                    "Remaining",
                    dur(Math.round(mins * (1 - progress))),
                    "",
                  ],
                ].map(([I, n, v, u]) => (
                  <div key={n}>
                    <small>
                      <I />
                      {n}
                    </small>
                    <b>
                      {v} <em>{u}</em>
                    </b>
                  </div>
                ))}
              </div>
              <button
                className="forecast"
                onClick={forecast}
                title="Delay forecast"
              >
                <ChartSpline />
                <span>Delay forecast</span>
                <ChevronRight />
              </button>
            </div>
            <div className="transport">
              <button
                className="play"
                title={play ? "Pause" : "Play simulation"}
                aria-label={play ? "Pause" : "Play simulation"}
                onClick={() => {
                  if (progress >= 1) seek(0);
                  run(!play);
                }}
              >
                {play ? <Pause /> : <Play />}
              </button>
              <Icon
                icon={RotateCcw}
                label="Restart simulation"
                on={() => {
                  run(false);
                  seek(0);
                }}
              />
              <div className="timeline">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.001}
                  value={progress}
                  aria-label="Flight progress"
                  onChange={(e) => seek(+e.target.value)}
                  style={{ "--p": progress * 100 + "%" }}
                />
                <div>
                  <small>
                    {a} · {local(a)}
                  </small>
                  <small>
                    {phase} · {Math.round(progress * 100)}%
                  </small>
                  <small>
                    {b} · {local(b)}
                  </small>
                </div>
              </div>
              <button
                className="speed"
                onClick={() => B(speed === 4 ? 1 : speed * 2)}
              >
                {speed}×
              </button>
              <Icon
                label="Follow aircraft"
                icon={Focus}
                active={follow}
                on={() => H(!follow)}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
function Page({ title, desc, children }) {
  return (
    <main>
      <div className="eyebrow">FLIGHTSCOPE &nbsp; / &nbsp; ANALYTICS</div>
      <h1>{title}</h1>
      <p>{desc}</p>
      {children}
    </main>
  );
}
function Card({ title, children }) {
  return (
    <section className="glass">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
function Airports({ view }) {
  const [k, K] = use("JFK"),
    [hour, J] = use(17),
    [mode, M] = use("dep");
  let pool = ops[mode],
    v = pool[k],
    max = Math.max(...v),
    total = v.reduce((a, b) => a + b, 0),
    peak = v.indexOf(max);
  let rank = Object.entries(pool).sort((a, b) => b[1][hour] - a[1][hour]);
  return (
    <Page
      title="Airport activity"
      desc="Scheduled flights from New York in 2013. Arrivals cover only flights originating in NYC. All hours are local to the selected airport."
    >
      <div className="cols">
        <Card title="Hourly traffic">
          <div className="inputs">
            <Select
              label="Movement"
              v={mode}
              on={(x) => {
                M(x);
                K(x === "dep" ? "JFK" : "LAX");
              }}
              opts={{ dep: "Departures", arr: "Arrivals" }}
            />
            <Select
              label="Airport"
              v={k}
              on={K}
              opts={Object.fromEntries(
                Object.keys(pool)
                  .sort()
                  .map((x) => [x, x + " · " + city(x)]),
              )}
            />
          </div>
          <div className="big">
            <b>{num(v[hour])}</b> flights at {pad(hour)}:00
          </div>
          <div className="bars">
            {v.map((x, i) => (
              <button
                key={i}
                onClick={() => J(i)}
                title={pad(i) + ":00 · " + x}
                aria-label={"Hour " + i}
                className={i === hour ? "high" : ""}
              >
                <i style={{ height: Math.max(1, (x / max) * 100) + "%" }} />
                <small>{i % 3 ? "" : pad(i)}</small>
              </button>
            ))}
          </div>
          <p>
            Peak time <b>{pad(peak)}:00</b> · {num(total)} scheduled flights in
            the year
          </p>
          <h3>Load index · {Math.round((100 * v[hour]) / max)}%</h3>
          <progress value={v[hour]} max={max} />
          <p>
            Relative to this airport’s busiest hour in the dataset. Runway
            capacity is not measured.
          </p>
          <button
            className="primary"
            disabled={!routes.some((r) => r[mode === "dep" ? 0 : 1] === k)}
            onClick={() => view(k, mode)}
          >
            Explore {k} routes <ArrowRight />
          </button>
        </Card>
        <Card title={"Busiest at " + pad(hour) + ":00"}>
          {rank.slice(0, 9).map(([n, t], i) => (
            <button className="rank" key={n} onClick={() => K(n)}>
              <span>{pad(i + 1)}</span>
              <strong>{n}</strong>
              {city(n)}
              <b>{num(t[hour])}</b>
            </button>
          ))}
          <p>Select a row to see the hourly pattern.</p>
        </Card>
      </div>
    </Page>
  );
}
function Airlines() {
  const [r, R] = use("JFKLAX"),
    [sort, S] = use(2);
  return (
    <Page
      title="Airline performance"
      desc="Compare flights departing New York in 2013. Select a shared corridor for a closer comparison."
    >
      <Card title="Carrier leaderboard">
        <div className="inputs">
          <Select
            label="Route"
            v={r}
            on={R}
            opts={Object.fromEntries(
              Object.keys(ops.stats)
                .filter((k) => ops.stats[k].length)
                .sort()
                .map((k) => [
                  k,
                  k === "All"
                    ? "All NYC routes"
                    : k.slice(0, 3) +
                      " → " +
                      k.slice(3) +
                      " · " +
                      city(k.slice(3)),
                ]),
            )}
          />
          <Select
            label="Rank by"
            v={sort}
            on={(x) => S(+x)}
            opts={{
              1: "Flight volume",
              2: "On-time rate",
              3: "Lowest average delay",
              4: "Fewest cancellations",
              5: "Shortest air time",
            }}
          />
        </div>
        <div className="table">
          <table>
            <thead>
              <tr>
                {[
                  "Airline",
                  "Flights",
                  "On time",
                  "Mean delay",
                  "Cancelled*",
                  "Air time",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...ops.stats[r]]
                .sort((a, b) => (a[sort] - b[sort]) * (sort <= 2 ? -1 : 1))
                .map(([id, n, otp, m, c, t]) => (
                  <tr key={id}>
                    <td>
                      <span>
                        <Logo id={id} />
                        {ops.airlines[id]}
                      </span>
                    </td>
                    <td>{num(n)}</td>
                    <td className="aqua">{otp}%</td>
                    <td>{m} min</td>
                    <td>{c}%</td>
                    <td>{dur(t)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <p>
          On time means arriving less than 15 minutes late. Mean delay counts
          early arrivals as zero. Both use recorded arrivals. *Missing departure
          times serve as a proxy for cancellations. Carriers need at least 10
          recorded arrivals.
        </p>
      </Card>
    </Page>
  );
}
function predict(x) {
  function walk(t) {
    while (Array.isArray(t)) t = t[x[t[0]] < t[1] ? 2 : 3];
    return t;
  }
  const raw = (k) => model[k].trees.reduce((s, t) => s + walk(t), 0);
  return [100 / (1 + Math.exp(-raw("risk"))), Math.max(0, 10 + raw("minutes"))];
}
function Delay({ route, view }) {
  const [r, R] = use(key(route)),
    [x, X] = use([17, 32, 12, 9, 0, 20, 1500, 7]),
    [q, Q] = use(""),
    [open, O] = use(false);
  let a = r.slice(0, 3),
    b = r.slice(3),
    k = km(ports[a], ports[b]),
    prior = model.hist[r],
    f = [...x],
    us = prior != null;
  f[5] = (prior ?? 0.2) * 100;
  f[6] = k / 1.60934;
  const [risk, m] = predict(f),
    names = [
      "Departure hour",
      "Departures in hour",
      "Wind speed",
      "Visibility",
      "Precipitation",
      "History",
      "Distance",
      "Month",
    ],
    baseline = [12, 20, 8, 10, 0, 20, 1000, 7];
  const factors = [0, 1, 2, 3, 4, 7]
    .map((i) => [
      names[i],
      risk - predict(f.map((v, j) => (i === j ? baseline[j] : v)))[0],
      baseline[i],
    ])
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  return (
    <Page
      title="Delay forecast"
      desc="Estimate the chance of arriving at least 15 minutes late. Adjust the scenario to see how the model responds."
    >
      <div className="cols">
        <Card title="Flight conditions">
          <button className="routeChoice" onClick={() => O(!open)}>
            {a} <ArrowRight /> {b}{" "}
            <small>
              {city(a)} to {city(b)}
            </small>
            <ChevronDown />
          </button>
          {open && (
            <div className="choices">
              <input
                autoFocus
                placeholder="Search airport or city"
                aria-label="Search forecast routes"
                value={q}
                onChange={(e) => Q(e.target.value)}
              />
              {routes
                .filter((z) =>
                  q
                    .toLowerCase()
                    .split(/[^a-z0-9]+/)
                    .every((t) =>
                      match(key(z) + " " + city(z[0]) + " " + city(z[1]), t),
                    ),
                )
                .slice(0, 20)
                .map((z) => (
                  <button
                    key={key(z)}
                    onClick={() => {
                      R(key(z));
                      O(false);
                      Q("");
                    }}
                  >
                    {z[0]} → {z[1]} · {city(z[0])} to {city(z[1])}
                  </button>
                ))}
            </div>
          )}
          <div className="chips">
            <button
              onClick={() => {
                R("JFKLAX");
                X([18, 40, 10, 10, 0, 20, 1500, 7]);
                O(false);
              }}
            >
              JFK → LAX · Rush hour
            </button>
            <button
              onClick={() => {
                R("EWRORD");
                X([19, 35, 22, 3, 0.12, 20, 1500, 11]);
                O(false);
              }}
            >
              EWR → ORD · Rain
            </button>
          </div>
          {[
            [0, 0, 23, 1, ":00"],
            [1, 1, 60, 1, " flights"],
            [2, 0, 45, 1, " mph"],
            [3, 0, 10, 0.5, " mi"],
            [4, 0, 0.6, 0.01, " in"],
            [7, 3, 12, 1, ""],
          ].map(([i, min, max, step, u]) => (
            <label className="range" key={i}>
              {names[i]}
              <b>
                {i === 7
                  ? new Date(2024, x[i] - 1).toLocaleString("en", {
                      month: "long",
                    })
                  : x[i] + u}
              </b>
              <input
                aria-label={names[i]}
                type="range"
                value={x[i]}
                min={min}
                max={max}
                step={step}
                onChange={(e) =>
                  X(x.map((v, j) => (j === i ? +e.target.value : v)))
                }
              />
            </label>
          ))}
        </Card>
        <Card title="XGBoost prediction">
          <div className={"notice " + (us ? "ok" : "")}>
            {us
              ? "Historical NYC corridor · 2013"
              : "Exploratory scenario · outside NYC training routes"}
          </div>
          <div className="big">
            <b>{risk.toFixed(1)}%</b> delay probability
          </div>
          <progress max="100" value={risk} />
          <h3>{Math.round(m)} min expected delay</h3>
          <p>
            {us
              ? "Baseline from January–February arrivals: " +
                f[5].toFixed(1) +
                "% late."
              : "Uses a 20% placeholder for route history. This score is an extrapolation and should not be used for travel decisions."}
          </p>
          <h3>Scenario sensitivity</h3>
          {factors.slice(0, 3).map(([n, z, b]) => (
            <div key={n} className="rank">
              {n} vs {b}
              <b style={{ color: z > 0 ? "#ffbc5c" : "#55dbff" }}>
                {z > 0 ? "+" : ""}
                {z.toFixed(1)} pp
              </b>
            </div>
          ))}
          <p>
            Each difference resets one input to its reference value, holding the
            others fixed. These are model responses, not causal effects.
          </p>
          <button className="primary" onClick={() => view(r)}>
            Simulate route <ArrowRight />
          </button>
        </Card>
      </div>
    </Page>
  );
}
function About({ close }) {
  return (
    <div className="shade" onClick={close}>
      <article className="glass" onClick={(e) => e.stopPropagation()}>
        <Icon icon={X} label="Close" on={close} />
        <h2>About FlightScope</h2>
        <p>Built by Rasya Samrid Pratama · Independent portfolio project</p>
        <h3>Globe & journey</h3>
        <p>
          {num(routes.length)} directed routes from{" "}
          <a href="https://openflights.org/data" target="_blank">
            OpenFlights
          </a>{" "}
          (ODbL, historical network). The globe samples routes to keep the map
          readable. Aircraft, altitude, speed and times are simulated along
          great circles. The local clock labels use an illustrative schedule.
        </p>
        <h3>Analytics & forecasts</h3>
        <p>
          nycflights13 supplies 2013 NYC departures and weather. XGBoost uses
          January and February as route history. From March to December, days
          1–23 train the models and later days test them. Only recorded arrivals
          with weather are included.
        </p>
        <p>
          Training · {num(model.train)} flights
          <br />
          Testing · {num(model.test)} flights
          <br />
          ROC-AUC · {model.risk.score} &nbsp; / &nbsp; MAE ·{" "}
          {model.minutes.score.toFixed(1)} min
        </p>
        <p>
          Direction and volume reflect the archive. Fleet rotation data is
          unavailable. Predictions are educational estimates.
        </p>
        <small>
          Three.js · World Atlas / Natural Earth · three-globe night imagery ·
          Airline images via Kiwi.com
        </small>
      </article>
    </div>
  );
}
function App() {
  const [external, Ext] = use(0),
    [page, P] = use(0),
    [route, R] = use(routes[0]),
    [play, run] = use(false),
    [progress, seek] = use(0.38),
    [info, I] = use(false);
  function choose(r) {
    if (!r) return;
    R(r);
    run(false);
    seek(0.38);
    P(0);
  }
  function jump(r) {
    choose(r);
    Ext((v) => v + 1);
  }
  function nav(i) {
    P(i);
    run(false);
  }
  useEffect(() => {
    let handle = (e) => {
      if (e.key === "Escape") I(false);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  return (
    <>
      <Nav {...{ page, P: nav }} info={() => I(true)} />
      <Globe
        {...{
          external,
          page,
          route,
          choose,
          play,
          run,
          progress,
          seek,
          forecast: () => nav(3),
        }}
      />
      {page === 1 && (
        <Airports
          view={(k, m) =>
            jump(routes.find((r) => r[m === "dep" ? 0 : 1] === k))
          }
        />
      )}{" "}
      {page === 2 && <Airlines />}
      {page === 3 && (
        <Delay
          route={route}
          view={(k) => {
            jump(routes.find((r) => key(r) === k));
            seek(0);
            run(true);
          }}
        />
      )}
      {info && <About close={() => I(false)} />}
    </>
  );
}
Promise.all(
  ["network", "ops", "model", "radar"].map((n) =>
    fetch(n + ".json").then((r) => r.json()),
  ),
)
  .then((res) => {
    [db, ops, model, archive] = res;
    ({ ports, lines, routes } = db);
    createRoot(document.getElementById("root")).render(<App />);
  })
  .catch((e) => {
    document.getElementById("root").innerText =
      "Data could not load. Refresh to retry.";
  });
