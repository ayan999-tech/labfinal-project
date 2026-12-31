import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Download, Printer } from "lucide-react";
import { useMission, useRead, omit, fmt } from "./session";
import { Score, MapView } from "./Flight";
function Export({ bundle }) {
  const { id, s } = useMission();
  return (
    <a
      className="button"
      download={id + "-v" + s.version + ".json"}
      href={
        "data:application/json;charset=utf-8," +
        encodeURIComponent(JSON.stringify(bundle))
      }
    >
      <Download /> Export JSON
    </a>
  );
}
function Scope({ a }) {
  const [raw, toggle] = useState(false);
  const times = a.readings.flatMap((r) => (raw ? r.raw : r.times)),
    lo = Math.min(...times),
    hi = Math.max(...times);
  return (
    <section className="panel">
      <h2>Pulse trains</h2>
      {!times.length ? (
        <p>No acoustic recordings at Ice yet.</p>
      ) : (
        <>
          <label>
            <input
              type="checkbox"
              checked={raw}
              onChange={(e) => toggle(e.target.checked)}
            />{" "}
            Local clocks
          </label>
          <svg
            className="ocean"
            viewBox="0 0 600 218"
            role="img"
            aria-label="Recording peaks on a common millisecond axis"
          >
            {a.readings.map((r, i) => (
              <g key={r.id} transform={"translate(0 " + (52 + i * 58) + ")"}>
                <text x="40">{r.node}</text>
                <path d="M80 0H565" stroke="#9fc9c2" />
                {(raw ? r.raw : r.times).map((t, j) => (
                  <path
                    key={j}
                    transform={
                      "translate(" +
                      (90 + (460 * (t - lo)) / (hi - lo || 1)) +
                      " 0)"
                    }
                    d="M-4 0L0-32 4 0"
                    stroke="#ffefb3"
                    fill="none"
                    strokeWidth="3"
                  >
                    <title>
                      #{j + 1} · {fmt(t)} ms
                    </title>
                  </path>
                ))}
              </g>
            ))}
            <text x="89" y="200">
              {Math.round(lo)} ms
            </text>
            <text x="540" y="200">
              {Math.round(hi)} ms
            </text>
          </svg>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Packet</th>
                  <th>Peak</th>
                  <th>Local ms</th>
                  <th>Mission ms</th>
                </tr>
              </thead>
              <tbody>
                {a.readings.map((r) =>
                  r.raw.map((t, i) => (
                    <tr key={r.id + i}>
                      <td>
                        {r.node} / {r.id}
                      </td>
                      <td>#{i + 1}</td>
                      <td>{t}</td>
                      <td>{fmt(r.times[i])}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
function Grid({ fits }) {
  const { m } = useMission(),
    [index, select] = useState(0),
    f = fits[index];
  const range = [...m.grid, ...Object.values(m.nodes).flat()],
    min = Math.min(...range),
    max = Math.max(...range);
  const pos = (x) => 40 + ((x - min) * 280) / (max - min || 1),
    point = ([x, y]) => [pos(x), 360 - pos(y)],
    target = point([f.x, f.y]);
  return (
    <section className="panel">
      <h2>Possible paths</h2>
      <label className="explanation">
        Explanation
        <select value={index} onChange={(e) => select(+e.target.value)}>
          {fits.map((v, i) => (
            <option key={i} value={i}>
              {v.x}, {v.y} m · {v.delay} ms · RMS {fmt(v.rms)}
            </option>
          ))}
        </select>
      </label>
      <svg
        className="gridplot"
        viewBox="0 0 360 360"
        aria-label="Source to candidate and receiver paths, metres"
        role="img"
      >
        {m.grid.map((n) => (
          <g key={n}>
            <path
              stroke="#cadbd3"
              d={"M" + pos(n) + " 20V320M40 " + (360 - pos(n)) + "H340"}
            />
            <text x={pos(n)} y="342">
              {n}
            </text>
            <text x="18" y={364 - pos(n)}>
              {n}
            </text>
          </g>
        ))}
        {["Kite", "Bell", "Moth"].map((n) => {
          const [x, y] = point(m.nodes[n]);
          return (
            <g key={n}>
              <path
                stroke="#117469"
                strokeWidth="2"
                strokeDasharray={n === "Kite" ? "" : "5 4"}
                d={"M" + x + " " + y + "L" + target.join(" ")}
              />
              <circle cx={x} cy={y} r="5" />
              <text x={x + 13} y={y - 10}>
                {n}
              </text>
            </g>
          );
        })}
        {fits.map((v, i) => (
          <circle
            key={i}
            cx={pos(v.x)}
            cy={360 - pos(v.y)}
            r="5"
            fill="#e99441"
          />
        ))}
        <circle
          cx={target[0]}
          cy={target[1]}
          r="9"
          fill="#ffefb3"
          stroke="#013e37"
          strokeWidth="3"
        />
      </svg>
      {fits.map((v, i) => (
        <details key={i} open={i === index}>
          <summary>
            ({v.x}, {v.y}) m · {v.delay} ms · RMS {fmt(v.rms)} ms
          </summary>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Peak</th>
                  <th>Predicted</th>
                  <th>Observed</th>
                  <th>Residual</th>
                </tr>
              </thead>
              <tbody>
                {v.records.map((r) =>
                  r.matches.map((o) => (
                    <tr key={r.id + o.index}>
                      <td>
                        {r.id} #{o.index}
                      </td>
                      <td>{fmt(o.target)}</td>
                      <td>{fmt(o.observed)}</td>
                      <td>{fmt(o.residual)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </details>
      ))}
    </section>
  );
}
function History({ events }) {
  const { route, m } = useMission();
  return (
    <section className="panel">
      <h2>Decision trail</h2>
      <Link to={route("contacts", 0)}>v0 · Opening holdings</Link>
      {events.map((e) => {
        const r = e.snapshot.receipts.at(-1),
          cmd = e.command,
          w =
            cmd.action === "resolve" || cmd.action === "wait"
              ? r?.window
              : cmd.action === "send"
                ? m.windows[e.snapshot.step].id
                : "";
        return (
          <div key={e.version} className="event">
            <Link to={route("journal", e.version)}>v{e.version}</Link>
            <div>
              <b>
                {w} {cmd.action} {cmd.packet || (cmd.outcome ? r.packet : "")}{" "}
                {cmd.outcome}
              </b>
              <div>
                {e.actor} · {new Date(e.at).toLocaleTimeString()}
              </div>
            </div>
            <Link to={route("contacts", e.version - 1)}>Before</Link>
          </div>
        );
      })}
    </section>
  );
}
export function Signal() {
  const { s, m, path, id, model, route } = useMission(),
    dispatch = useDispatch(),
    key = id + "-" + s.version;
  const exclude = useSelector((state) => state[key] || "");
  const { data: a, error } = useRead(
    path + "/analysis?at=" + s.version + "&omit=" + exclude,
  );
  const { data: bundle, error: issue } = useRead(
    path + "/export?at=" + s.version,
  );
  return (
    <>
      <div className="tools">
        <label>
          Signal room{" "}
          <select
            value={exclude}
            onChange={(e) => dispatch(omit({ key, id: e.target.value }))}
          >
            <option value="">Delivered evidence</option>
            {s.science.readings.map((r) => (
              <option key={r.id} value={r.id}>
                Omit {r.id}
              </option>
            ))}
          </select>
        </label>
        {!exclude && bundle && (
          <>
            <button onClick={() => window.print()}>
              <Printer /> Print statement
            </button>
            <Export bundle={bundle} />
          </>
        )}
      </div>
      {issue && <p role="alert">{issue}</p>}
      {!a ? (
        error || "Restoring clocks…"
      ) : (
        <div className="desk">
          <div className="stack">
            <section className="panel command">
              <small>
                {exclude
                  ? "Preview · omitted " + exclude
                  : s.phase === "Published"
                    ? "Published statement"
                    : "Draft finding"}{" "}
                · {model.version}
              </small>
              <h2>{a.verdict}</h2>
              <p>
                {a.missing.length
                  ? "Missing " + a.missing.join(", ")
                  : a.fits.length +
                    (a.fits.length === 1
                      ? " admissible fit at "
                      : " admissible fits at ") +
                    a.locations.length +
                    (a.locations.length === 1
                      ? " location · "
                      : " locations · ") +
                    m.tolerance +
                    " ms tolerance"}
              </p>
              {!exclude &&
                s.absent?.map((p) => (
                  <p key={p.packet}>
                    {p.packet} at {p.holders.join(", ")} ·{" "}
                    {p.reachable
                      ? "Route possible"
                      : "No affordable route to Ice"}
                  </p>
                ))}
              <p>
                Delay alone cannot establish intelligence. Instrument buffering
                could produce a lag. Repeat the pulses with an independently
                timed hydrophone.
              </p>
              <Link to={route("journal", s.version)}>
                Trace evidence at v{s.version}
              </Link>
            </section>
            <Scope a={a} />
            <Score />
          </div>
          <div className="stack">
            {a.fits.length > 0 && <Grid key={exclude} fits={a.fits} />}
            <section className="panel">
              <h2>Clock anchors</h2>
              <p>Local marks at mission times 0 and 20,000 ms</p>
              {Object.entries(m.clocks).map(([n, t]) => (
                <div key={n} className="pair">
                  {n}
                  <b>{t.join(" → ")} ms</b>
                </div>
              ))}
            </section>
            {bundle && <History events={bundle.events} />}
          </div>
        </div>
      )}
    </>
  );
}
export function Journal() {
  const { s, path, route } = useMission();
  const { data: bundle, error } = useRead(path + "/export?at=" + s.version);
  return (
    <>
      <div className="tools">
        <h2>Black box · v{s.version}</h2>
        <Link to={route("signal", s.version)}>View finding</Link>
        {bundle && <Export bundle={bundle} />}
      </div>
      <div className="desk">
        <div className="stack">
          <section className="panel">
            <small>
              {s.phase} · {s.science.verdict}
            </small>
            <h2>
              {s.pending
                ? "Awaiting receipt · " + s.pending
                : "Recorded holdings"}
            </h2>
            <MapView />
          </section>
          <Score />
        </div>
        {bundle ? (
          <History events={bundle.events} />
        ) : (
          error || "Loading journal…"
        )}
      </div>
    </>
  );
}
