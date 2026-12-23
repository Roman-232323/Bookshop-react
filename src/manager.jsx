import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { api } from "./api";
import {
  useData,
  useAction,
  Field,
  Feedback,
  Result,
  money,
  useDocumentTitle,
} from "./shared";
import { Catalog, OrderInfo } from "./shop";

const statuses = {
  new: "Новый",
  confirmed: "Подтверждён",
  shipped: "Передан в доставку",
  done: "Выполнен",
  cancelled: "Отменён",
};
const next = {
  new: ["confirmed", "cancelled"],
  confirmed: ["shipped", "cancelled"],
  shipped: ["done"],
};

function ManagerOrders() {
  const [params, set] = useSearchParams(),
    query = useData("/manager/orders/?" + params),
    action = useAction();
  useDocumentTitle("Управление заказами");
  function change(id, status) {
    action.run(async () => {
      await api("/manager/orders/" + id + "/", {
        method: "PATCH",
        body: { status },
      });
      query.retry();
    });
  }
  return (
    <>
      <div className="row">
        <h1>Заказы</h1>
        <select
          aria-label="Статус заказа"
          value={params.get("status") || ""}
          onChange={(e) =>
            set(e.target.value ? { status: e.target.value } : {})
          }
        >
          <option value="">Все статусы</option>
          {Object.entries(statuses).map(([v, s]) => (
            <option key={v} value={v}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <Feedback action={action} />
      <Result query={query}>
        {(orders) =>
          orders.length ? (
            orders.map((order) => (
              <article className="panel" key={order.id}>
                <h2>
                  №{order.id} · {order.status_label} · {money(order.total)}
                </h2>
                <OrderInfo order={order} />
                <div className="row">
                  {next[order.status]?.map((status) => (
                    <button
                      key={status}
                      className={status === "cancelled" ? "secondary" : ""}
                      disabled={action.busy}
                      onClick={() => change(order.id, status)}
                    >
                      {statuses[status]}
                    </button>
                  ))}
                </div>
              </article>
            ))
          ) : (
            <p>Заказов нет.</p>
          )
        }
      </Result>
    </>
  );
}
function Editor({ refs, book = {} }) {
  const action = useAction(),
    nav = useNavigate(),
    [file, select] = useState(null),
    [preview, show] = useState(book.image);
  const url = "/manager/books/" + (book.id ? book.id + "/" : "");
  useEffect(() => {
    if (!file) {
      show(book.image);
      return;
    }
    const src = URL.createObjectURL(file);
    show(src);
    return () => URL.revokeObjectURL(src);
  }, [file, book.image]);
  function submit(e) {
    e.preventDefault();
    const body = new FormData(e.target);
    if (!file) body.delete("image");
    body.set("is_active", String(body.has("is_active")));
    action.run(async () => {
      await api(url, { method: book.id ? "PATCH" : "POST", body });
      nav("/manager/books");
    });
  }
  return (
    <form className="panel editor" onSubmit={submit}>
      <Field
        name="name"
        label="Название"
        required
        defaultValue={book.name}
        error={action.error}
      />
      <Field
        name="description"
        label="Описание"
        defaultValue={book.description}
        error={action.error}
      />
      {[
        ["category", "Категория", "categories"],
        ["genre", "Жанр", "genres"],
        ["publisher", "Издательство", "publishers"],
        ["authors", "Авторы (Ctrl для нескольких)", "authors"],
      ].map(([key, title, field]) => (
        <Field key={key} label={title} name={key} error={action.error}>
          <select
            name={key}
            multiple={key === "authors"}
            required
            defaultValue={book[key] ?? (key === "authors" ? [] : "")}
          >
            {key !== "authors" && <option value="">Выберите</option>}
            {refs[field].map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </Field>
      ))}
      {[
        ["year", "Год", 1, 1],
        ["price", "Цена, ₽", 0.01, 0.01],
        ["stock", "Остаток", 0, 1],
      ].map(([key, title, min, step]) => (
        <Field
          name={key}
          label={title}
          key={key}
          type="number"
          step={step}
          min={min}
          required
          defaultValue={book[key]}
          error={action.error}
        />
      ))}
      <label>
        Возраст
        <select name="age" defaultValue={book.age}>
          {[0, 6, 12, 16, 18].map((x) => (
            <option value={x} key={x}>
              {x}+
            </option>
          ))}
        </select>
      </label>
      <Field
        name="image"
        type="file"
        accept="image/*"
        label="Обложка"
        onChange={(e) => select(e.target.files[0])}
        error={action.error}
      />
      {preview && <img src={preview} width="100" alt="Предпросмотр обложки" />}
      <label>
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={book.is_active ?? true}
        />{" "}
        Показывать в каталоге
      </label>
      <Feedback action={action} />
      <div className="row">
        <button disabled={action.busy}>Сохранить</button>
        {book.id && (
          <button
            type="button"
            className="secondary"
            disabled={action.busy}
            onClick={() => {
              if (confirm("Удалить книгу «" + book.name + "»?"))
                action.run(async () => {
                  await api(url, { method: "DELETE" });
                  nav("/manager/books");
                });
            }}
          >
            Удалить
          </button>
        )}
        <Link to="/manager/books">Назад</Link>
      </div>
    </form>
  );
}
function BookForm() {
  const { id } = useParams(),
    create = id === "new",
    refs = useData("/catalog/references/"),
    query = useData(create ? null : "/manager/books/" + id + "/");
  const title = create ? "Новая книга" : "Редактирование книги";
  useDocumentTitle(title);
  return (
    <>
      <h1>{title}</h1>
      <Result query={refs}>
        {(data) =>
          create ? (
            <Editor refs={data} />
          ) : (
            <Result query={query}>
              {(book) => <Editor book={book} refs={data} />}
            </Result>
          )
        }
      </Result>
    </>
  );
}
export default function Manager({ page }) {
  if (page === "books") return <Catalog manager />;
  if (page === "edit") return <BookForm />;
  return <ManagerOrders />;
}
