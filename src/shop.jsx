import { useContext, useState, useEffect, useRef } from "react";
import {
  Link,
  useNavigate,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router";
import {
  AuthContext,
  CartContext,
  useDebounce,
  useDocumentTitle,
  useAction,
  useData,
  Field,
  Feedback,
  Result,
  money,
  Cover,
} from "./shared";
import { session, api } from "./api";

function Buy({ book }) {
  const { lines, update } = useContext(CartContext);
  const inside = lines.some((l) => l.book.id === book.id);
  if (inside)
    return (
      <Link className="button secondary" to="/cart">
        В корзине ✓
      </Link>
    );
  return (
    <button disabled={!book.stock} onClick={() => update(book, 1)}>
      {book.stock ? "В корзину" : "Нет в наличии"}
    </button>
  );
}
function Search({ value, commit }) {
  const [text, set] = useState(value),
    debounced = useDebounce(text);
  const lastSent = useRef(value);
  const callback = useRef(commit);
  useEffect(() => {
    callback.current = commit;
  });
  useEffect(() => {
    if (value !== lastSent.current) {
      lastSent.current = value;
      set(value);
    }
  }, [value]);
  useEffect(() => {
    if (debounced !== lastSent.current) {
      lastSent.current = debounced;
      callback.current(debounced);
    }
  }, [debounced]);
  return (
    <input
      type="search"
      aria-label="Поиск книг"
      placeholder="Название или описание"
      value={text}
      onChange={(e) => set(e.target.value)}
    />
  );
}
export function Catalog({ manager = false }) {
  const [params, set] = useSearchParams(),
    page = Number(params.get("page") || 1);
  const books = useData(
    (manager ? "/manager/books/" : "/catalog/products/") + "?" + params,
  );
  const refs = useData("/catalog/references/");
  useDocumentTitle(manager ? "Книги" : "Каталог");
  function change(key, value) {
    const next = new URLSearchParams(params);
    if (key !== "page") next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    set(next, { replace: key === "search" });
    if (key === "page") window.scrollTo(0, 0);
  }
  return (
    <>
      <div className="row title">
        <h1>{manager ? "Книги" : "Каталог книг"}</h1>
        {manager && (
          <Link className="button" to="/manager/books/new">
            Добавить книгу
          </Link>
        )}
      </div>
      <div className="filters">
        <Search
          value={params.get("search") || ""}
          commit={(q) => change("search", q)}
        />
        <Result query={refs}>
          {(data) =>
            [
              ["category", "Все категории", "categories"],
              ["genre", "Все жанры", "genres"],
              ["author", "Все авторы", "authors"],
              ["year", "Все годы", "years"],
            ].map(([key, title, field]) => (
              <select
                key={key}
                aria-label={title}
                value={params.get(key) || ""}
                onChange={(e) => change(key, e.target.value)}
              >
                <option value="">{title}</option>
                {data[field].map((x) => (
                  <option key={x.id || x} value={x.id || x}>
                    {x.name || x}
                  </option>
                ))}
              </select>
            ))
          }
        </Result>
      </div>
      <div className="row tools">
        <span aria-live="polite">
          {books.data ? "Найдено книг: " + books.data.count : "Ищем книги…"}
        </span>
        {!!params.size && (
          <button className="ghost" onClick={() => set({})}>
            Сбросить
          </button>
        )}
        <select
          aria-label="Сортировка"
          value={params.get("ordering") || ""}
          onChange={(e) => change("ordering", e.target.value)}
        >
          <option value="">По умолчанию</option>
          <option value="price">Сначала дешевле</option>
          <option value="-price">Сначала дороже</option>
          <option value="-year">Сначала новые</option>
          <option value="name">По названию</option>
        </select>
      </div>
      <Result query={books}>
        {(data) => (
          <>
            {!data.count && <p>Книг не найдено. Измените условия поиска.</p>}
            <div className="grid">
              {data.results.map((book) => (
                <article key={book.id} className="card">
                  <Link
                    to={
                      manager
                        ? "/manager/books/" + book.id
                        : "/products/" + book.id
                    }
                  >
                    <Cover book={book} />
                    <span className="age">{book.age}+</span>
                    <h2>{book.name}</h2>
                  </Link>
                  <p>{book.author_names.join(", ")}</p>
                  <div className="row bottom">
                    <strong>{money(book.price)}</strong>
                    {manager ? (
                      <Link to={"/manager/books/" + book.id}>
                        {book.is_active ? "Изменить" : "Скрыта"}
                      </Link>
                    ) : (
                      <Buy book={book} />
                    )}
                  </div>
                </article>
              ))}
            </div>
            {(data.previous || data.next) && (
              <nav className="pages" aria-label="Страницы">
                <button
                  disabled={!data.previous}
                  onClick={() => change("page", page - 1)}
                >
                  Назад
                </button>
                {page} из {Math.ceil(data.count / 12)}
                <button
                  disabled={!data.next}
                  onClick={() => change("page", page + 1)}
                >
                  Далее
                </button>
              </nav>
            )}
          </>
        )}
      </Result>
    </>
  );
}
export function Product() {
  const { id } = useParams(),
    query = useData("/catalog/products/" + id + "/");
  useDocumentTitle(query.data?.name || "Книга");
  return (
    <>
      <Link to="/">← Каталог</Link>
      <Result query={query}>
        {(book) => (
          <article className="detail panel">
            <Cover book={book} />
            <div>
              <p>{book.author_names.join(", ")}</p>
              <h1>{book.name}</h1>
              <p>
                {book.genre_name} · {book.age}+ · {book.year} ·{" "}
                {book.publisher_name}
              </p>
              <p>{book.description}</p>
              <p>На складе {book.stock} шт.</p>
              <div className="row">
                <strong>{money(book.price)}</strong>
                <Buy book={book} />
              </div>
            </div>
          </article>
        )}
      </Result>
    </>
  );
}
export function Login({ register = false }) {
  const { setUser } = useContext(AuthContext),
    nav = useNavigate(),
    { state } = useLocation(),
    action = useAction();
  const title = register ? "Регистрация" : "Вход";
  useDocumentTitle(title);
  function submit(e) {
    e.preventDefault();
    const { username, password, birth_date } = Object.fromEntries(
      new FormData(e.target),
    );
    action.run(async () => {
      if (register)
        await api("/auth/register/", {
          guest: true,
          body: { username, password, birth_date: birth_date || null },
        });
      session(
        await api("/auth/token/", {
          guest: true,
          body: { username, password },
        }),
      );
      setUser(await api("/auth/me/"));
      nav(state?.from || "/", { replace: true });
    });
  }
  return (
    <form className="panel narrow" onSubmit={submit}>
      <h1>{title}</h1>
      <Field
        label="Логин"
        name="username"
        required
        autoComplete="username"
        error={action.error}
      />
      <Field
        label="Пароль"
        name="password"
        type="password"
        minLength={register ? 8 : 1}
        required
        autoComplete={register ? "new-password" : "current-password"}
        error={action.error}
      />
      {register && (
        <Field
          label="Дата рождения для книг 18+"
          type="date"
          name="birth_date"
          error={action.error}
        />
      )}
      <Feedback action={action} />
      <button disabled={action.busy}>
        {register ? "Зарегистрироваться" : "Войти"}
      </button>
      <Link state={state} to={register ? "/login" : "/register"}>
        {register ? "Уже есть аккаунт" : "Создать аккаунт"}
      </Link>
    </form>
  );
}
export function Cart({ checkout = false }) {
  const { lines, clear, update } = useContext(CartContext),
    { user, setUser } = useContext(AuthContext),
    nav = useNavigate(),
    action = useAction();
  const adult = lines.some((l) => l.book.age === 18);
  const title = checkout ? "Оформление заказа" : "Корзина";
  useDocumentTitle(title);
  function submit(e) {
    e.preventDefault();
    const { birth_date, ...delivery } = Object.fromEntries(
      new FormData(e.target),
    );
    action.run(async () => {
      if (birth_date) {
        const profile = await api("/auth/me/", {
          method: "PATCH",
          body: { birth_date },
        });
        setUser(profile);
        if (!profile.is_adult)
          throw Error("Для заказа этих книг должно исполниться 18 лет.");
      }
      const order = await api("/orders/", {
        body: {
          ...delivery,
          items: lines.map(({ book, quantity }) => ({
            product_id: book.id,
            quantity,
          })),
        },
      });
      clear();
      nav("/orders/" + order.id, { replace: true });
    });
  }
  return (
    <>
      <h1>{title}</h1>
      {!lines.length ? (
        <p>
          Корзина пуста. <Link to="/">Перейти в каталог</Link>
        </p>
      ) : (
        <div className="columns">
          <section>
            {lines.map(({ book, quantity }) => (
              <div key={book.id} className="panel row">
                <Link to={"/products/" + book.id}>
                  {book.name} · {book.age}+
                </Link>
                {checkout ? (
                  <span>{quantity} шт.</span>
                ) : (
                  <div className="row">
                    <button
                      className="ghost"
                      aria-label={"Уменьшить количество " + book.name}
                      onClick={() => update(book, quantity - 1)}
                    >
                      −
                    </button>
                    {quantity}
                    <button
                      className="ghost"
                      disabled={quantity >= book.stock}
                      aria-label={"Добавить экземпляр " + book.name}
                      onClick={() => update(book, quantity + 1)}
                    >
                      +
                    </button>
                    <button className="ghost" onClick={() => update(book, 0)}>
                      Убрать
                    </button>
                  </div>
                )}
                <strong>{money(book.price * quantity)}</strong>
              </div>
            ))}
          </section>
          <form className="panel" onSubmit={submit}>
            <h2>
              Итого{" "}
              {money(lines.reduce((s, l) => s + l.book.price * l.quantity, 0))}
            </h2>
            {adult && (
              <p>
                В корзине есть книги 18+.{" "}
                {user?.is_adult
                  ? "Возраст подтверждён."
                  : user?.birth_date
                    ? "Покупка доступна с 18 лет."
                    : "Для заказа нужна дата рождения."}
              </p>
            )}
            {checkout ? (
              <>
                {adult && !user?.birth_date && (
                  <Field
                    label="Дата рождения"
                    name="birth_date"
                    type="date"
                    required
                    error={action.error}
                  />
                )}
                <Field
                  label="Получатель"
                  name="full_name"
                  required
                  autoComplete="name"
                  error={action.error}
                />
                <Field
                  label="Телефон"
                  name="phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  error={action.error}
                />
                <Field
                  label="Адрес доставки"
                  name="address"
                  required
                  autoComplete="street-address"
                  error={action.error}
                />
                <Field
                  label="Комментарий"
                  name="comment"
                  error={action.error}
                />
                <Feedback action={action} />
                <button
                  disabled={
                    action.busy ||
                    !!(adult && user?.birth_date && !user.is_adult)
                  }
                >
                  Подтвердить заказ
                </button>
                <Link to="/cart">Изменить корзину</Link>
              </>
            ) : (
              <Link className="button" to="/checkout">
                Оформить заказ
              </Link>
            )}
          </form>
        </div>
      )}
    </>
  );
}
export function OrderInfo({ order }) {
  return (
    <>
      <p>
        {order.full_name} · {order.phone} · {order.address}
      </p>
      {order.comment && <p>{order.comment}</p>}
      {order.items.map((line) => (
        <p key={line.product_id}>
          {line.name} × {line.quantity} · {money(line.total)}
        </p>
      ))}
    </>
  );
}
export function Orders() {
  const query = useData("/orders/");
  useDocumentTitle("Мои заказы");
  return (
    <>
      <h1>Мои заказы</h1>
      <Result query={query}>
        {(orders) =>
          orders.length ? (
            orders.map((o) => (
              <div key={o.id} className="panel row">
                <Link to={"/orders/" + o.id}>Заказ №{o.id}</Link>
                <span>{new Date(o.created_at).toLocaleDateString("ru")}</span>
                {o.status_label}
                <b>{money(o.total)}</b>
              </div>
            ))
          ) : (
            <p>Заказов пока нет.</p>
          )
        }
      </Result>
    </>
  );
}
export function Order() {
  const { id } = useParams(),
    query = useData("/orders/" + id + "/"),
    action = useAction();
  useDocumentTitle("Заказ №" + id);
  return (
    <>
      <Link to="/orders">← Мои заказы</Link>
      <Result query={query}>
        {(o) => (
          <div className="panel">
            <h1>Заказ №{o.id}</h1>
            <b>
              {o.status_label} · {money(o.total)}
            </b>
            <OrderInfo order={o} />
            <Feedback action={action} />
            {o.can_be_cancelled && (
              <button
                disabled={action.busy}
                onClick={() =>
                  action.run(async () => {
                    await api("/orders/" + id + "/cancel/", { method: "POST" });
                    query.retry();
                  })
                }
              >
                Отменить заказ
              </button>
            )}
          </div>
        )}
      </Result>
    </>
  );
}
