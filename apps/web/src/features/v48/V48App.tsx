import { AppContext } from "./context";
import { useCallback, useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { api, setCsrf, query } from "./api";
import type { Session, State } from "./api";
import { ErrorBox } from "./ui";
import { Documents, DocumentDetail } from "./Documents";
import { Obligations } from "./Finance";
import { Registry, EntityForm } from "./Registry";
import { Banking } from "./Banking";
import { Planning } from "./Planning";
import { Reports } from "./Reports";
import { Overview, Operations } from "./Overview";
import "./v48.css";

let sessionRequest: Promise<Session> | undefined;
function bootstrap() {
  if (!sessionRequest)
    sessionRequest = (async () => {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const token = params.get("access");
      if (token) {
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search,
        );
        await api("/auth/login", {
          method: "POST",
          body: JSON.stringify({ token }),
        });
      }
      const me = await api("/me");
      setCsrf(me.csrf);
      return me;
    })();
  return sessionRequest;
}
const groups = [
  {
    title: "ROTINA",
    items: [
      ["/", "◈", "Visão geral"],
      ["/inbox", "↙", "Caixa de entrada"],
      ["/documents", "▤", "Documentos"],
      ["/obligations", "⇄", "Obrigações"],
      ["/banking", "≋", "Bancos e conciliação"],
      ["/planning", "□", "Planejamento"],
    ],
  },
  {
    title: "ESTRUTURA",
    items: [
      ["/parties", "◎", "Pessoas"],
      ["/assets", "⌂", "Ativos"],
      ["/contracts", "≡", "Contratos"],
      ["/categories", "⊞", "Classificações"],
    ],
  },
  {
    title: "CONFERÊNCIA",
    items: [
      ["/reports", "▥", "Caixa e resultado"],
      ["/closings", "✓", "Fechamento e entrega"],
      ["/operations", "◌", "Processamento"],
      ["/audit", "↺", "Histórico de decisões"],
    ],
  },
];

export function V48App() {
  const [session, setSession] = useState<Session | null>(null);
  const [company, setCompany] = useState("");
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState("");
  const [authError, setAuthError] = useState("");
  const [toast, setToast] = useState("");
  const [menu, setMenu] = useState(false);
  const [newCompany, setNewCompany] = useState(false);
  const [version, setVersion] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    let live = true;
    bootstrap()
      .then((s) => {
        if (live) {
          setSession(s);
          setCompany(s.companies[0]?.id || "");
        }
      })
      .catch((e) => live && setAuthError(e.message));
    fetch("/version.json")
      .then((r) => r.json())
      .then((v) => live && setVersion(v.commit || ""))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const reload = useCallback(async () => {
    if (company) {
      const next = await api("/state" + query(company));
      setState(next);
      setError("");
    }
  }, [company]);
  useEffect(() => {
    let live = true;
    if (!company) return;
    api("/state" + query(company))
      .then((s) => live && setState(s))
      .catch((e) => live && setError(e.message));
    const interval = setInterval(() => {
      api("/state" + query(company))
        .then((s) => live && setState(s))
        .catch((e) => live && setError(e.message));
    }, 8000);
    return () => {
      live = false;
      clearInterval(interval);
    };
  }, [company]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 7000);
    return () => clearTimeout(timer);
  }, [toast]);
  function go(path: string) {
    setMenu(false);
    navigate(path);
  }
  async function logout() {
    await api("/auth/logout", { method: "POST" });
    window.location.replace("/");
  }
  if (!session)
    return (
      <div className="v48-login">
        <div className="login-card">
          <div className="brand-logo">D</div>
          <p className="eyebrow">ERP DOCFLOW · V48</p>
          <h1>
            {authError ? "Acesso privado ao ambiente" : "Abrindo seu ambiente…"}
          </h1>
          {authError ? (
            <>
              <p>
                Use o atalho de acesso da v48. Ele abre o túnel SSH e emite um
                link de uso único para sua sessão.
              </p>
              <ErrorBox error={authError} />
              <p className="muted">
                Se você já está no docflow-host, gere o acesso para a porta
                5182. No Windows, use a porta local 15182.
              </p>
            </>
          ) : (
            <p>Conferindo a sessão…</p>
          )}
          <small>Aplicação independente · v47 e shared-dev preservados</small>
        </div>
      </div>
    );
  if (!state)
    return (
      <div className="v48-login">
        <div className="login-card">
          <h1>Carregando empresa…</h1>
          <ErrorBox error={error} />
          <button onClick={() => reload().catch((e) => setError(e.message))}>
            Tentar novamente
          </button>
        </div>
      </div>
    );
  const path = location.pathname;
  let page;
  if (path === "/") page = <Overview />;
  else if (path === "/inbox" || path === "/documents")
    page = <Documents inbox={path === "/inbox"} />;
  else if (/^\/documents\/[a-f0-9-]+$/.test(path))
    page = <DocumentDetail key={path + company} id={path.split("/")[2]} />;
  else if (path === "/obligations") page = <Obligations />;
  else if (path === "/banking") page = <Banking />;
  else if (path === "/planning") page = <Planning />;
  else if (["/parties", "/assets", "/contracts", "/categories"].includes(path))
    page = <Registry key={path + company} kind={path.slice(1)} />;
  else if (path === "/reports" || path === "/closings")
    page = <Reports closing={path === "/closings"} />;
  else if (path === "/operations" || path === "/audit")
    page = <Operations audit={path === "/audit"} />;
  else
    page = (
      <div className="v48-panel padded">
        <h1>Página não encontrada</h1>
        <button onClick={() => go("/")}>Voltar à visão geral</button>
      </div>
    );
  return (
    <AppContext.Provider
      value={{
        company,
        state,
        session,
        reload,
        notify: setToast,
        navigate: go,
      }}
    >
      <div className="v48-app">
        <a className="skip-link" href="#main">
          Ir para o conteúdo
        </a>
        <aside className={"v48-sidebar " + (menu ? "expanded" : "")}>
          <div className="brand">
            <span className="brand-logo">D</span>
            <div>
              docflow<small>ERP · v48</small>
            </div>
            <button
              className="mobile-only icon-button"
              aria-label="Fechar menu"
              onClick={() => setMenu(false)}
            >
              ×
            </button>
          </div>
          <div className="workspace-name">
            <span className="workspace-dot" />
            Ambiente de avaliação
          </div>
          <nav aria-label="Menu principal">
            {groups.map((g) => (
              <div className="nav-group" key={g.title}>
                <h2>{g.title}</h2>
                {g.items.map(([url, icon, label]) => (
                  <NavLink
                    end={url === "/"}
                    key={url}
                    to={url}
                    onClick={() => setMenu(false)}
                  >
                    <span aria-hidden="true">{icon}</span>
                    {label}
                    {url === "/inbox" && (
                      <b>
                        {
                          state.documents.filter((d) =>
                            ["pending", "deferred"].includes(d.review_state),
                          ).length
                        }
                      </b>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <div className="sidebar-footer">
            <span className="live-dot" />
            Dados persistentes no host
            <small title={version}>Candidato {version.slice(0, 12)}</small>
          </div>
        </aside>
        {menu && (
          <button
            className="menu-backdrop"
            aria-label="Fechar menu"
            onClick={() => setMenu(false)}
          />
        )}
        <div className="v48-workspace">
          <header className="v48-topbar">
            <button
              className="mobile-only icon-button"
              aria-label="Abrir menu"
              onClick={() => setMenu(true)}
            >
              ☰
            </button>
            <div className="company-switch">
              <label htmlFor="company">Empresa</label>
              <select
                id="company"
                value={company}
                onChange={(e) => {
                  setState(null);
                  setCompany(e.target.value);
                  navigate("/");
                }}
              >
                {session.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                className="text-button"
                onClick={() => setNewCompany(true)}
                aria-label="Cadastrar empresa"
              >
                +
              </button>
            </div>
            <div className="session-info">
              <span className="local-pill">● Local</span>
              <span>{session.name}</span>
              <button
                className="text-button"
                onClick={() => logout().catch((e) => setError(e.message))}
              >
                Sair
              </button>
            </div>
          </header>
          <main id="main">
            <ErrorBox error={error} />
            {page}
          </main>
          <footer className="workspace-footer">
            ERP DocFlow · Aplicação v48{" "}
            <span>Originais preservados. Decisões rastreáveis.</span>
          </footer>
        </div>
        {toast && (
          <div className="v48-toast" role="status">
            {toast}
            <button
              className="icon-button"
              aria-label="Dispensar aviso"
              onClick={() => setToast("")}
            >
              ×
            </button>
          </div>
        )}
        {newCompany && (
          <EntityForm kind="companies" onClose={() => setNewCompany(false)} />
        )}
      </div>
    </AppContext.Provider>
  );
}
