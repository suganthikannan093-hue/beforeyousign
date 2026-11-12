import { NavLink } from "react-router-dom";

export function Header() {
  return (
    <header className="site-header wrap">
      <NavLink to="/" className="brand">
        <span className="seal">BYS</span>
        <span>
          <span className="brand-name">BeforeYouSign</span>
          <span className="brand-tag">Read this before you sign or pay</span>
        </span>
      </NavLink>
      <nav className="nav" aria-label="Primary">
        <NavLink to="/" end>
          Home
        </NavLink>
        <NavLink to="/nano-test">Nano test</NavLink>
      </nav>
    </header>
  );
}
