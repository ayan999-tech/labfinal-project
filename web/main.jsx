import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter,
  Routes,
  Route,
  Link,
  useNavigate,
  useParams,
  Navigate,
} from "react-router-dom";
import { Provider } from "react-redux";
import {
  Waves,
  Compass,
  Radio,
  Microscope,
  ArrowRight,
  LogOut,
  Network,
  AudioLines,
  BookOpen,
  Eye,
  EyeOff,
  Zap,
  Package,
  Layers,
} from "lucide-react";
import "bootstrap/dist/css/bootstrap.min.css";
import "./style.css";
import { Dive, api, useRead, store, reset } from "./session";
import Scene from "./Scene";
import Flight from "./Flight";
import { Signal, Journal } from "./Evidence";
const brand = (
  <strong className="brand">
    <Waves size={32} /> Nereid
  </strong>
);
const roles = {
  pilot: [Compass, "Plan routes and transmit packets."],
  relay: [Radio, "Confirm delivery or report a loss."],
  scientist: [Microscope, "Analyze recordings and publish findings."],
};
function Login({ enter, expired }) {
  const [name, user] = useState("pilot"),
    [password, pass] = useState(""),
    [visible, toggle] = useState(false),
    [error, msg] = useState(expired ? "Session expired. Sign in again." : ""),
    [busy, lock] = useState(false);
  async function login(e) {
    e.preventDefault();
    lock(true);
    msg("");
    try {
      const info = await api("login", { name, password });
      sessionStorage.token = info.token;
      sessionStorage.role = info.role;
      enter(info.role);
    } catch (x) {
      msg(x.status === 401 ? "Check your role and password." : x.message);
    } finally {
      lock(false);
    }
  }
  return (
    <main className="landing">
      <div className="gate">
        <section className="hero">
          <Scene />
          <div>
            {brand}
            <h1>
              Under the ice.
              <br />
              <em>On the signal.</em>
            </h1>
            <p>
              Guide the explorers, recover their recordings and trace the source
              of a mysterious echo.
            </p>
          </div>
          <small>01 &nbsp; / &nbsp; UNDER-ICE RESEARCH PROGRAM</small>
        </section>
        <form className="login" onSubmit={login}>
          <small>
            <Radio /> MISSION CONTROL
          </small>
          <h2>Sign in</h2>
          <p>Choose your role to open the console.</p>
          <fieldset disabled={busy}>
            <legend>Operator role</legend>
            <div className="roles">
              {Object.entries(roles).map(([n, [Icon]]) => (
                <button
                  type="button"
                  key={n}
                  aria-pressed={name === n}
                  onClick={() => {
                    user(n);
                    msg("");
                  }}
                >
                  <Icon />
                  {n}
                </button>
              ))}
            </div>
            <p className="hint">{roles[name][1]}</p>
            <label htmlFor="password">Password</label>
            <div className="pass">
              <input
                id="password"
                required
                autoComplete="current-password"
                type={visible ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => pass(e.target.value)}
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => toggle(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="submit">
              {busy ? "Signing in…" : "Open console"}
              <ArrowRight />
            </button>
          </fieldset>
        </form>
      </div>
      <div className="splash">{brand}</div>
    </main>
  );
}
function Mission({ role, logout }) {
  const { id, page, at } = useParams(),
    go = useNavigate(),
    [draft, edit] = useState(id);
  const path = "api/dive/" + id,
    live = at === undefined;
  const {
    data: s,
    error,
    refresh,
  } = useRead(path + (live ? "" : "?at=" + at), live);
  const [busy, lock] = useState(false),
    [notice, note] = useState(""),
    [problem, warn] = useState("");
  const key = "pending-" + role + "-" + id;
  const [pending, save] = useState(() =>
    JSON.parse(sessionStorage.getItem(key) || "null"),
  );
  const route = (tab, v = at) =>
    "/" + id + "/" + tab + (v === undefined ? "" : "/" + v);
  async function send(cmd) {
    const body = cmd.key
      ? cmd
      : { ...cmd, key: crypto.randomUUID(), version: s.version };
    lock(true);
    note("");
    warn("");
    sessionStorage.setItem(key, JSON.stringify(body));
    try {
      const result = await api(path, body);
      note("Accepted · " + body.action + " · v" + result.version);
    } catch (e) {
      if (!e.status || e.status >= 500) {
        save(body);
        warn(
          "Response interrupted. Retry the saved command to confirm its status.",
        );
        lock(false);
        return;
      }
      warn(e.message);
    }
    sessionStorage.removeItem(key);
    save(null);
    await refresh();
    lock(false);
  }
  const invalid = !/^[a-z0-9-]{1,40}$/.test(draft);
  return (
    <>
      <header>
        <div className="wrap bar">
          {brand}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!invalid) {
                sessionStorage.dive = draft;
                go("/" + draft + "/contacts");
                if (draft === id) refresh();
              }
            }}
          >
            <input
              aria-label="Dive name"
              value={draft}
              onChange={(e) => edit(e.target.value)}
              placeholder="Dive name"
            />
            <button disabled={busy || invalid}>Open</button>
          </form>
          <span className="role">{role}</span>
          <button onClick={logout} aria-label="Sign out" title="Sign out">
            <LogOut />
          </button>
        </div>
      </header>
      <main className="wrap">
        {invalid && (
          <p role="alert">Use 1–40 lowercase letters, numbers or hyphens.</p>
        )}
        <nav>
          {[
            [Network, "contacts", "Contacts"],
            [AudioLines, "signal", "Signal room"],
            [BookOpen, "journal", "Black box"],
          ].map(([Icon, tab, label]) => (
            <Link
              key={tab}
              to={route(tab)}
              aria-current={page === tab ? "page" : undefined}
            >
              <Icon />
              {label}
            </Link>
          ))}
        </nav>
        {!live && (
          <div className="banner">
            Historical preview · v{at} · Read only{" "}
            <Link to={"/" + id + "/" + page}>Return to live</Link>
          </div>
        )}
        {(problem || error) && (
          <p role="alert">
            {error || problem} <button onClick={refresh}>Refresh</button>
          </p>
        )}
        {live && pending && (
          <button disabled={busy} onClick={() => send(pending)}>
            Retry {pending.action} from v{pending.version}
          </button>
        )}
        {notice && <div role="status">{notice}</div>}
        {!s ? (
          !error && <p>Connecting…</p>
        ) : (
          <Dive.Provider
            value={{
              s,
              m: s.frozen.mission,
              model: s.frozen.model,
              id,
              role,
              path,
              route,
              live,
              send,
              busy: busy || !!pending || !!error,
            }}
          >
            <div className="summary">
              <div>
                <small>
                  {id} &nbsp; / &nbsp; v{s.version} ·{" "}
                  {live ? "Live" : "History"}
                </small>
                <h1>{s.frozen.mission.name}</h1>
              </div>
              <div className="stats">
                {[
                  [Layers, s.phase, "Phase"],
                  [Zap, s.energy, "Energy"],
                  [Package, s.score.total, "Points"],
                ].map(([Icon, n, label]) => (
                  <div key={label}>
                    <Icon />
                    <div>
                      <small>{label}</small>
                      <b>{n}</b>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {page === "signal" ? (
              <Signal key={s.version} />
            ) : page === "journal" ? (
              <Journal />
            ) : (
              <Flight key={s.version} />
            )}
          </Dive.Provider>
        )}
      </main>
    </>
  );
}
function Console(props) {
  const { id, at, page } = useParams();
  if (
    !/^[a-z0-9-]{1,40}$/.test(id) ||
    !["contacts", "signal", "journal"].includes(page) ||
    (at && !/^\d+$/.test(at))
  )
    return <Navigate to="/" replace />;
  return <Mission {...props} key={id + "-" + at} />;
}
function App() {
  const [role, enter] = useState(sessionStorage.role),
    [expired, mark] = useState(false);
  function logout(exp = false) {
    delete sessionStorage.token;
    delete sessionStorage.role;
    store.dispatch(reset());
    mark(exp);
    enter("");
  }
  useEffect(() => {
    const end = () => logout(true);
    window.addEventListener("expired", end);
    return () => window.removeEventListener("expired", end);
  }, []);
  return role ? (
    <Routes>
      <Route
        path="/:id/:page/:at?"
        element={<Console role={role} logout={() => logout()} />}
      />
      <Route
        path="*"
        element={
          <Navigate
            replace
            to={"/" + (sessionStorage.dive || "abyss") + "/contacts"}
          />
        }
      />
    </Routes>
  ) : (
    <Login enter={enter} expired={expired} />
  );
}
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <HashRouter>
      <App />
    </HashRouter>
  </Provider>,
);
