import { createContext, useState, useEffect, useRef } from "react";
import { api } from "./api";
export const AuthContext = createContext(null);
export const CartContext = createContext(null);
export const money = (n) =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
  }).format(n);
export const message = (e) =>
  e?.data
    ? Object.values(e.data)
        .flat()
        .map((x) =>
          typeof x === "object" ? Object.values(x).flat().join(" ") : x,
        )
        .join(" ")
    : e?.message;

export function useDebounce(value, ms = 350) {
  const [result, set] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => set(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return result;
}
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title + " · Переплёт";
  }, [title]);
}
export function useData(path) {
  const [state, set] = useState({});
  const [tick, reload] = useState(0);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    set({});
    api(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) set({ path, data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) set({ path, error });
      });
    return () => controller.abort();
  }, [path, tick]);
  return {
    ...(state.path === path ? state : {}),
    retry: () => reload((n) => n + 1),
  };
}
export function Loading() {
  return (
    <div role="status" className="loading">
      Загрузка…
    </div>
  );
}
export function Result({ query, children }) {
  if (query.error)
    return (
      <div role="alert">
        {message(query.error)} <button onClick={query.retry}>Повторить</button>
      </div>
    );
  return query.data ? children(query.data) : <Loading />;
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, set] = useState(null);
  async function run(callback) {
    if (busy) return;
    setBusy(true);
    set(null);
    try {
      await callback();
    } catch (e) {
      set(e);
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}
export function Field({ name, label, error, children, ...props }) {
  const detail = error?.data?.[name];
  return (
    <label>
      {label}
      {children || <input name={name} {...props} aria-invalid={!!detail} />}
      {detail && <small className="error">{String(detail)}</small>}
    </label>
  );
}
export function Feedback({ action }) {
  const ref = useRef(null);
  useEffect(() => {
    if (action.error) ref.current?.focus();
  }, [action.error]);
  return action.error ? (
    <p role="alert" ref={ref} tabIndex={-1}>
      {message(action.error)}
    </p>
  ) : null;
}
export function Cover({ book }) {
  if (book.image)
    return (
      <div className="art">
        <img src={book.image} alt="" />
      </div>
    );
  return (
    <div className={"art design" + (book.id % 6)} aria-hidden="true">
      <div className="binding">
        <span>
          {book.author_names.map((a) => a.split(" ").at(-1)).join(" · ")}
        </span>
        <strong>{book.name}</strong>
        <i />
        <small>{book.publisher_name}</small>
      </div>
    </div>
  );
}
