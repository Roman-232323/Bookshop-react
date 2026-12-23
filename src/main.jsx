import {
  Component,
  lazy,
  Suspense,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Outlet,
  Link,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router";
import { api, session } from "./api";
import { AuthContext, CartContext, Loading, useDocumentTitle } from "./shared";
import { Catalog, Product, Login, Cart, Orders, Order } from "./shop";
import "./style.css";

const Manager = lazy(() => import("./manager"));
const Reports = lazy(() => import("./reports"));

class Boundary extends Component {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    return this.state.broken ? (
      <section role="alert">
        <h1>Не удалось открыть страницу</h1>
        <a href="/">Вернуться в каталог</a>
      </section>
    ) : (
      this.props.children
    );
  }
}
function Providers() {
  const [user, setUser] = useState(null),
    [checking, setChecking] = useState(true);
  const [lines, change] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("basket")) || [];
    } catch {
      return [];
    }
  });
  const navigate = useNavigate();
  function update(book, quantity) {
    change((old) =>
      quantity <= 0
        ? old.filter((l) => l.book.id !== book.id)
        : old.some((l) => l.book.id === book.id)
          ? old.map((l) => (l.book.id === book.id ? { book, quantity } : l))
          : [...old, { book, quantity }],
    );
  }
  useEffect(() => {
    localStorage.setItem("basket", JSON.stringify(lines));
  }, [lines]);
  useEffect(() => {
    function sync(e) {
      if (e.key === "basket") change(JSON.parse(e.newValue || "[]"));
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    function expired() {
      setUser(null);
      navigate("/login", { replace: true });
    }
    window.addEventListener("expired", expired);
    return () => window.removeEventListener("expired", expired);
  }, [navigate]);
  useEffect(() => {
    if (localStorage.getItem("access"))
      api("/auth/me/")
        .then(setUser)
        .catch(() => setUser(null))
        .finally(() => setChecking(false));
    else setChecking(false);
  }, []);
  return (
    <AuthContext.Provider value={{ user, setUser, checking }}>
      <CartContext.Provider value={{ lines, update, clear: () => change([]) }}>
        <Outlet />
      </CartContext.Provider>
    </AuthContext.Provider>
  );
}
function RequireAuth({ manager = false }) {
  const { user, checking } = useContext(AuthContext),
    from = useLocation();
  if (checking) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from }} />;
  if (manager && !user.is_manager)
    return (
      <section>
        <h1>403 · Нет доступа</h1>
        <Link to="/">В каталог</Link>
      </section>
    );
  return <Outlet />;
}
function RequireManager() {
  return <RequireAuth manager />;
}
function Layout({ manager = false }) {
  const { user, setUser, checking } = useContext(AuthContext),
    { lines } = useContext(CartContext);
  const [dark, toggle] = useState(() =>
    localStorage.theme
      ? localStorage.theme === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const loc = useLocation(),
    navigate = useNavigate(),
    main = useRef(null);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    main.current.focus();
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useDocumentTitle(manager ? "Управление" : "Книжный магазин");
  return (
    <>
      <a href="#main" className="skip">
        К содержанию
      </a>
      <header>
        <nav className="wrap">
          <Link to="/" className="logo">
            <svg
              width="35"
              height="32"
              viewBox="0 0 36 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              aria-hidden="true"
            >
              <path d="M2 5Q10 3 18 10Q25 3 34 5V26Q25 24 18 30Q11 24 2 26Z M18 10V30 M8 0L18 5L28 0" />
            </svg>
            Переплёт
          </Link>
          <NavLink to="/">Каталог</NavLink>
          {manager ? (
            <>
              <NavLink to="/manager/orders">Заказы</NavLink>
              <NavLink to="/manager/books">Книги</NavLink>
              <NavLink to="/manager/reports">Отчёты</NavLink>
            </>
          ) : (
            <>
              {user && <NavLink to="/orders">Мои заказы</NavLink>}
              {user?.is_manager && <NavLink to="/manager">Управление</NavLink>}
              <NavLink className="basket" to="/cart">
                Корзина <b>{lines.reduce((s, l) => s + l.quantity, 0)}</b>
              </NavLink>
            </>
          )}
          <button
            className="ghost theme"
            aria-label="Тёмная тема"
            aria-pressed={dark}
            onClick={() => {
              localStorage.theme = dark ? "light" : "dark";
              toggle(!dark);
            }}
          >
            {dark ? "☀" : "☾"}
          </button>
          {!checking &&
            (user ? (
              <button
                className="ghost"
                onClick={() => {
                  session(null);
                  setUser(null);
                  navigate("/");
                }}
              >
                Выйти
              </button>
            ) : (
              <NavLink to="/login">Войти</NavLink>
            ))}
        </nav>
      </header>
      <main className="wrap" id="main" tabIndex={-1} ref={main}>
        <Boundary key={loc.pathname}>
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </Boundary>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Routes>
      <Route element={<Providers />}>
        <Route element={<Layout />}>
          <Route index element={<Catalog />} />
          <Route path="products/:id" element={<Product />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Login register />} />
          <Route path="cart" element={<Cart />} />
          <Route element={<RequireAuth />}>
            <Route path="checkout" element={<Cart checkout />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<Order />} />
          </Route>
          <Route
            path="*"
            element={
              <>
                <h1>404 · Страница не найдена</h1>
                <Link to="/">В каталог</Link>
              </>
            }
          />
        </Route>
        <Route path="manager" element={<Layout manager />}>
          <Route element={<RequireManager />}>
            <Route index element={<Navigate to="/manager/orders" replace />} />
            <Route path="orders" element={<Manager page="orders" />} />
            <Route path="books" element={<Manager page="books" />} />
            <Route path="books/:id" element={<Manager page="edit" />} />
            <Route path="reports" element={<Reports />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  </BrowserRouter>,
);
