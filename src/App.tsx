import { Route, Routes } from "react-router-dom";
import { Header } from "./components/Header";
import { Home } from "./pages/Home";
import { NanoTest } from "./pages/NanoTest";
import { Wallet } from "./pages/Wallet";

export default function App() {
  return (
    <div className="app-shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/wallet" element={<Wallet />} />
          <Route path="/nano-test" element={<NanoTest />} />
        </Routes>
      </main>
      <footer className="site-foot">
        <div className="wrap">
          <span>BeforeYouSign · Apache-2.0 · #BuildHybridAI 2026</span>
          <span>Not legal advice. Sample documents are fictional.</span>
        </div>
      </footer>
    </div>
  );
}
