import { NavLink } from "react-router-dom";
import { useOnline } from "../lib/offline";

export function Header() {
  const online = useOnline();
  return (
    <header className="site-header wrap">
      <NavLink to="/" className="brand">
        <span className="seal" aria-hidden="true">
          BYS
        </span>
        <span>
          <span className="brand-name">BeforeYouSign</span>
          <span className="brand-tag">Read this before you sign or pay</span>
        </span>
      </NavLink>
      <nav className="nav" aria-label="Primary">
        <span
          className={`net-pill ${online ? "net-on" : "net-off"}`}
          role="status"
          aria-live="polite"
        >
          <span className="badge-dot" aria-hidden="true" />
          {online ? "Online" : "Offline"}
        </span>
        <NavLink to="/" end>
          Home
        </NavLink>
        <NavLink to="/wallet">Wallet</NavLink>
        <NavLink to="/nano-test">Nano test</NavLink>
      </nav>
    </header>
  );
}
