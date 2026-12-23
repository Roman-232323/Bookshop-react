import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "./api";
import {
  useData,
  useDocumentTitle,
  useAction,
  Feedback,
  Result,
  money,
} from "./shared";

function Bars({ title, values, rubles = false }) {
  const max = values.reduce((a, [, v]) => Math.max(a, v), 1);
  return (
    <section className="panel">
      <h2>{title}</h2>
      {!values.length && <p>Нет данных за период</p>}
      {values.map(([label, value]) => (
        <div key={label} className="bar">
          <div className="row">
            {label}
            <b>{rubles ? money(value) : value}</b>
          </div>
          <div style={{ width: (100 * value) / max + "%" }} />
        </div>
      ))}
    </section>
  );
}
export default function Reports() {
  const [params, set] = useSearchParams(),
    query = useData("/manager/reports/?" + params),
    action = useAction();
  const [[column, dir], sort] = useState(["revenue", -1]);
  useDocumentTitle("Отчёты");
  useEffect(() => {
    if (query.data && (!params.get("date_from") || !params.get("date_to"))) {
      set(
        { date_from: query.data.date_from, date_to: query.data.date_to },
        { replace: true },
      );
    }
  }, [params, query.data, set]);
  async function download() {
    const url = URL.createObjectURL(
      await api("/manager/reports/csv/?" + params, { blob: true }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "sales-" + params.get("date_from") + ".csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  return (
    <>
      <h1>Отчёты</h1>
      <form
        key={params.toString()}
        className="row panel"
        onSubmit={(e) => {
          e.preventDefault();
          set(new URLSearchParams(new FormData(e.target)));
        }}
      >
        <label>
          С
          <input
            type="date"
            name="date_from"
            required
            defaultValue={params.get("date_from") || ""}
          />
        </label>
        <label>
          По
          <input
            type="date"
            name="date_to"
            required
            defaultValue={params.get("date_to") || ""}
          />
        </label>
        <button>Показать</button>
        <button
          type="button"
          className="secondary"
          onClick={() => action.run(download)}
          disabled={action.busy || !query.data}
        >
          Скачать CSV
        </button>
      </form>
      <Feedback action={action} />
      <Result query={query}>
        {(data) => (
          <>
            <h2>Выручка за период · {money(data.total)}</h2>
            <div className="columns">
              <Bars
                title="Выручка по дням"
                values={data.daily.map((d) => [d.day, d.revenue])}
                rubles
              />
              <Bars title="Заказы по статусам" values={data.statuses} />
            </div>
            <section className="panel">
              <h2>Топ-10 книг</h2>
              <table>
                <thead>
                  <tr>
                    {[
                      ["product__name", "Название"],
                      ["revenue", "Выручка"],
                    ].map(([key, label]) => (
                      <th
                        key={key}
                        aria-sort={
                          column === key
                            ? dir === 1
                              ? "ascending"
                              : "descending"
                            : "none"
                        }
                      >
                        <button
                          className="ghost"
                          onClick={() => sort([key, column === key ? -dir : 1])}
                        >
                          {label}{" "}
                          {column === key ? (dir === 1 ? "↑" : "↓") : "↕"}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...data.top]
                    .sort(
                      (a, b) =>
                        dir *
                        (column === "revenue"
                          ? a.revenue - b.revenue
                          : a[column].localeCompare(b[column], "ru")),
                    )
                    .map((row) => (
                      <tr key={row.product_id}>
                        <td>{row.product__name}</td>
                        <td>{money(row.revenue)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {!data.top.length && <p>За период продаж нет.</p>}
            </section>
          </>
        )}
      </Result>
    </>
  );
}
