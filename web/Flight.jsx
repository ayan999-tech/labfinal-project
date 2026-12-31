import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Radio, Send, Route, ChevronRight } from "lucide-react";
import { useMission, useRead, pct, fmt } from "./session";
import { Sub } from "./Scene";
const coords = {
  Ice: [305, 44],
  Kite: [91, 185],
  Bell: [305, 276],
  Moth: [519, 185],
};
export function MapView() {
  const { s, m } = useMission(),
    w = s.window;
  const [x, y] = coords[w?.sender] || [0, 0],
    [u, v] = coords[w?.receiver] || [0, 0];
  return (
    <>
      <svg
        className="ocean"
        viewBox="0 0 610 345"
        role="img"
        aria-label={
          w ? w.sender + " to " + w.receiver : "All contacts complete"
        }
      >
        <defs>
          <pattern
            id="dots"
            width="18"
            height="18"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r=".9" fill="#ffffff38" />
          </pattern>
        </defs>
        <rect width="610" height="345" fill="url(#dots)" />
        {[60, 110, 160, 210].map((r) => (
          <circle
            key={r}
            cx="305"
            cy="175"
            r={r}
            fill="none"
            stroke="#ffffff17"
          />
        ))}
        <path
          fill="#a6e6d6"
          opacity=".5"
          d="M0 0H610V20L510 30 487 17 404 22 369 8 230 12 135 38 80 23 0 44Z"
        />
        <path
          fill="#012f2c"
          d="M0 251l91 24 85 53 100 10 139-19 82-40 113-49v115H0"
        />
        {m.windows.slice(s.step).map((l) => (
          <line
            key={l.id}
            x1={coords[l.sender][0]}
            y1={coords[l.sender][1]}
            x2={coords[l.receiver][0]}
            y2={coords[l.receiver][1]}
            stroke="#679c91"
            strokeDasharray="5 7"
          />
        ))}
        {w && (
          <g
            transform={
              "translate(" +
              x +
              " " +
              y +
              ") rotate(" +
              (Math.atan2(v - y, u - x) * 180) / Math.PI +
              ")"
            }
          >
            <path
              stroke="#ffefb3"
              strokeWidth="4"
              d={"M0 0H" + Math.hypot(u - x, v - y)}
            />
            <path
              transform={"translate(" + Math.hypot(u - x, v - y) * 0.54 + " 0)"}
              d="M-9 -11L12 0 -9 11Z"
              fill="#ffefb3"
            />
          </g>
        )}
        {Object.entries(coords).map(([node, [a, b]]) => (
          <g key={node} transform={"translate(" + a + " " + b + ")"}>
            <rect
              x="-81"
              y="-30"
              width="162"
              height="70"
              rx="14"
              stroke={w?.sender === node ? "#ffefb3" : "#6bac9e"}
              strokeWidth="2"
              fill="#01443e"
            />
            {node === "Ice" ? (
              <g transform="translate(-42 -8)" fill="#b7eadb">
                <path d="M-18 9L-4-12 4-2 11-7 21 9Z" />
              </g>
            ) : (
              <g transform="translate(-43 -4) scale(.24)">
                <Sub />
              </g>
            )}
            <text x="19" y="1" fontSize="20" fontWeight="bold">
              {node}
            </text>
            <text y="26" fontSize="14">
              {s.copies[node].join(" · ") || "Empty"}
            </text>
          </g>
        ))}
      </svg>
      <details>
        <summary>Network in text</summary>
        <p>
          {w
            ? w.id +
              " · " +
              w.sender +
              " → " +
              w.receiver +
              " · " +
              w.cost +
              " energy"
            : "Contacts closed"}
        </p>
        {Object.entries(s.copies).map(([n, p]) => (
          <div key={n}>
            {n}: {p.join(", ") || "Empty"}
          </div>
        ))}
      </details>
    </>
  );
}
function Controls() {
  const { s, role, live, busy, send } = useMission(),
    w = s.window;
  const actor = {
    Ready: "pilot",
    Open: "pilot",
    InTransit: "relay",
    Review: "scientist",
  }[s.phase];
  return (
    <section className="panel command">
      <small>
        <Radio /> {w ? w.id + " / " + s.phase : s.phase}
      </small>
      <h2>{w ? w.sender + " → " + w.receiver : "Contacts closed"}</h2>
      {w && (
        <p>
          {w.cost} energy {s.pending ? "spent" : "per send"} ·{" "}
          {s.pending
            ? "Awaiting receipt for " + s.pending
            : s.available.length + " available"}
        </p>
      )}
      {!live ? (
        <b>Read-only snapshot</b>
      ) : !actor ? (
        <b>Published · {s.science.verdict}</b>
      ) : role !== actor ? (
        <b>Waiting for {actor}</b>
      ) : (
        <fieldset disabled={busy} className="actions">
          {s.phase === "Ready" && (
            <button onClick={() => send({ action: "launch" })}>
              Launch dive <ChevronRight />
            </button>
          )}
          {s.phase === "Open" && (
            <>
              {s.available.map((packet) => (
                <button
                  key={packet}
                  onClick={() => send({ action: "send", packet })}
                >
                  <Send /> Send {packet}
                </button>
              ))}
              <button
                className="light"
                onClick={() => send({ action: "wait" })}
              >
                Wait
              </button>
            </>
          )}
          {s.pending &&
            ["received", "lost"].map((outcome) => (
              <button
                key={outcome}
                className={outcome === "lost" ? "light" : ""}
                onClick={() => send({ action: "resolve", outcome })}
              >
                Report {outcome}
              </button>
            ))}
          {s.phase === "Review" && (
            <button onClick={() => send({ action: "publish" })}>
              Publish finding
            </button>
          )}
        </fieldset>
      )}
    </section>
  );
}
export function Score() {
  const { s, m } = useMission();
  return (
    <section className="panel">
      <small>Surface inventory</small>
      <h2>Ice · {s.score.total} pts</h2>
      <div className="chips">
        {m.packets.map((p) => (
          <span
            key={p.id}
            className={s.copies.Ice.includes(p.id) ? "held" : ""}
          >
            {s.copies.Ice.includes(p.id) ? "✓ " : ""}
            {p.id} · {p.value}
          </span>
        ))}
      </div>
      <p>Base value · {s.score.base} points</p>
      {s.score.bonuses.map((b, i) => (
        <div className="pair" key={b.id}>
          <b>
            {b.id} +{m.sets[i].bonus}
          </b>
          <span>
            {b.missing.length
              ? "Missing " + b.missing.join(", ")
              : "Earned +" + b.points}
          </span>
        </div>
      ))}
    </section>
  );
}
function Plan({ data: a }) {
  const { s } = useMission();
  return (
    <>
      <h3>
        {a.action
          ? "Recommended · " + a.action
          : s.pending
            ? "Pending · " + s.pending
            : "Final score"}{" "}
        &nbsp; {fmt(a.expected)} pts
      </h3>
      <p>
        Trace {pct(a.trace)} · Greedy {fmt(a.baseline)} · Advantage{" "}
        {fmt(a.advantage)}
      </p>
      {a.choices.map((c, i) => (
        <details key={c.packet}>
          <summary>
            {c.packet} · {fmt(c.expected)} pts · {c.cost} energy{" "}
            {c.packet !== "WAIT" && "· " + pct(c.q)}
          </summary>
          {Object.entries(a.branches[i])
            .filter(([k]) => k !== "packet")
            .map(([k, b]) => (
              <div className="branch" key={k}>
                <b>
                  {k} → {fmt(b.result.expected)} pts ·{" "}
                  {b.result.action || "Terminal"}
                </b>
                <div>
                  {b.window?.id} · {b.state.energy} energy · Ice:{" "}
                  {b.state.copies.Ice.join(", ") || "Empty"}
                </div>
                {b.choices.map((d) => (
                  <div key={d.packet}>
                    {d.packet} · {fmt(d.expected)} pts → {d.nextSuccess}
                    {d.nextFailure && " / " + d.nextFailure}
                  </div>
                ))}
              </div>
            ))}
        </details>
      ))}
      <small>
        {a.explored} states · {fmt(a.ms)} ms · {fmt(a.processPeakKiB / 1024)}{" "}
        MiB peak
      </small>
    </>
  );
}
function Advice() {
  const { s, m, path, route } = useMission();
  const future = m.windows.slice(s.step + Number(!!s.pending));
  const [link, pick] = useState(future[0]?.id || ""),
    [q, set] = useState("0"),
    [query, preview] = useState("");
  const url = path + "/advice?at=" + s.version;
  const official = useRead(url);
  const altered = useRead(query ? url + query : null);
  const { data: a, error } = query ? altered : official;
  return (
    <section className="panel">
      <small>
        <Route /> Routing advice ·{" "}
        <Link to={route("contacts", s.version)}>v{s.version}</Link>
      </small>
      {future.length > 0 && (
        <div className="actions">
          <select
            aria-label="Preview contact"
            value={link}
            onChange={(e) => pick(e.target.value)}
          >
            {future.map((w) => (
              <option key={w.id}>{w.id}</option>
            ))}
          </select>
          <input
            aria-label="Chance of success"
            type="number"
            min="0"
            max="1"
            step=".01"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <button
            disabled={!q || +q < 0 || +q > 1}
            onClick={() =>
              preview("&link=" + encodeURIComponent(link) + "&q=" + q)
            }
          >
            Set chance
          </button>
          <button
            className="light"
            onClick={() => preview("&remove=" + encodeURIComponent(link))}
          >
            Remove
          </button>
          <button className="light" onClick={() => preview("&constant=1")}>
            Constant
          </button>
        </div>
      )}
      {query && (
        <p className="banner">
          Preview ·{" "}
          {query.includes("constant")
            ? "Constant forecast"
            : query.includes("remove")
              ? "Removed " + decodeURIComponent(query.split("=")[1])
              : decodeURIComponent(query.split("=")[1].split("&")[0]) +
                " at " +
                pct(Number(query.split("=")[2]))}
          <button onClick={() => preview("")}>Reset</button>
        </p>
      )}
      {query && a && official.data && (
        <p>
          Official {official.data.action || s.pending} ·{" "}
          {fmt(official.data.expected)} pts · Trace {pct(official.data.trace)}
          <br />
          Preview change {fmt(a.expected - official.data.expected)} pts ·{" "}
          {fmt((a.trace - official.data.trace) * 100)} percentage points
        </p>
      )}
      {error || (!a ? "Calculating…" : <Plan data={a} />)}
    </section>
  );
}
export default function Flight() {
  const { s, m, model } = useMission();
  return (
    <div className="desk">
      <div className="stack">
        <section className="panel">
          <small>Contact network</small>
          <MapView />
        </section>
        <section className="panel">
          <h2>Contact windows</h2>
          <p>{model.version} · N noise / T turbulence / R range</p>
          <div className="scroll" tabIndex="0">
            <table>
              <thead>
                <tr>
                  {["ID", "Link", "Cost", "N / T / R", "Chance", "Status"].map(
                    (h) => (
                      <th key={h}>{h}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {m.windows.map((w, i) => {
                  const [a, b, c, d] = model.w,
                    p =
                      1 /
                      (1 +
                        Math.exp(
                          -(
                            a +
                            (b * w.noise) / 100 +
                            (c * w.turbulence) / 100 +
                            (d * w.range) / 25
                          ),
                        ));
                  return (
                    <tr key={w.id} className={s.step === i ? "now" : ""}>
                      <td>{w.id}</td>
                      <td>
                        {w.sender} → {w.receiver}
                      </td>
                      <td>{w.cost}</td>
                      <td>
                        {w.noise} / {w.turbulence} / {w.range}
                      </td>
                      <td>{pct(p)}</td>
                      <td>
                        {s.receipts[i]
                          ? s.receipts[i].packet + " " + s.receipts[i].result
                          : i === s.step
                            ? s.pending || s.phase
                            : "Upcoming"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <div className="stack">
        <Controls />
        <Advice />
        <Score />
      </div>
    </div>
  );
}
