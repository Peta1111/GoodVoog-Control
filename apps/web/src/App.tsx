import { useEffect, useState, type FormEvent } from "react";
import {
  Activity, Bell, Boxes, ChartNoAxesCombined, ChevronRight, LayoutDashboard,
  Menu, Package, PlugZap, Settings, ShieldCheck, ShoppingBag, Wallet, X, Bot, Pencil
} from "lucide-react";

declare global {
  interface Window {
    Telegram?: { WebApp?: { initData: string; ready: () => void; expand: () => void } };
  }
}

const API = import.meta.env.VITE_API_URL || "";
const nav = [
  ["Обзор", LayoutDashboard], ["Товары", Package], ["Заказы", ShoppingBag],
  ["Автоматизация", Bot], ["Аналитика", ChartNoAxesCombined],
  ["Интеграции", PlugZap], ["Настройки", Settings]
] as const;

type Automation = { key: string; title: string; description?: string; enabled: boolean; status?: string };
type ActivityItem = { id: number; type: string; title: string; detail: string; created_at: string | null };
type NoticeItem = { id: string; type: string; severity: "warning" | "critical"; title: string; detail: string; product_id: number; created_at: string | null };
type Dashboard = { stats: { accounts: number; active_lots: number | null; orders_today: number | null; revenue_today: number | null }; platform_status: string };

const initial: Automation[] = [
  { key: "low_stock", title: "Контроль остатков", description: "Настройка уведомлений. Проверка остатков пока не подключена.", enabled: false },
  { key: "chat_assistant", title: "Помощник чата", description: "Подготовка черновиков. Автоматическая отправка отключена.", enabled: false },
  { key: "price_guard", title: "Контроль цены", description: "Настройка правила минимальной цены. Мониторинг пока не подключён.", enabled: false },
  { key: "lot_schedule", title: "Расписание лотов", description: "Ожидает проверки разрешённого интерфейса Playerok.", enabled: false }
];

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}


type ProductRow = { id: number; title: string; price: number; stock: number; low_stock_threshold: number; status: string; low_stock: boolean };

function ProductsPage({ token }: { token: string | null }) {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("1");
  const [threshold, setThreshold] = useState("1");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editThreshold, setEditThreshold] = useState("1");
  const [editStatus, setEditStatus] = useState("active");

  const headers = token ? { Authorization: "Bearer " + token, "Content-Type": "application/json" } : null;
  useEffect(() => {
    if (!token) return;
    fetch(API + "/api/products", { headers: { Authorization: "Bearer " + token } })
      .then(async response => {
        if (!response.ok) throw new Error("Не удалось загрузить каталог");
        setProducts(await response.json());
      })
      .catch(() => setError("Не удалось загрузить каталог. Проверь подключение API."));
  }, [token]);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!headers) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(API + "/api/products", {
        method: "POST", headers,
        body: JSON.stringify({ title, price: Number(price), stock: Number(stock), low_stock_threshold: Number(threshold), status: "active" })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "Не удалось сохранить товар");
      }
      const product = await response.json();
      setProducts(old => [product, ...old]);
      setTitle(""); setPrice(""); setStock("1"); setThreshold("1");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка сохранения");
    } finally {
      setLoading(false);
    }
  };

  const changeStock = async (product: ProductRow, delta: number) => {
    if (!headers) return;
    const next = Math.max(0, product.stock + delta);
    setError("");
    try {
      const response = await fetch(API + "/api/products/" + product.id, {
        method: "PUT", headers, body: JSON.stringify({ stock: next })
      });
      if (!response.ok) throw new Error("Не удалось изменить остаток");
      const updated = await response.json();
      setProducts(old => old.map(row => row.id === product.id ? updated : row));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка изменения остатка");
    }
  };

  const beginEdit = (product: ProductRow) => {
    setEditingId(product.id);
    setEditTitle(product.title);
    setEditPrice(String(product.price));
    setEditThreshold(String(product.low_stock_threshold));
    setEditStatus(product.status);
    setError("");
  };

  const saveEdit = async (product: ProductRow, event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!headers) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(API + "/api/products/" + product.id, {
        method: "PUT",
        headers,
        body: JSON.stringify({ title: editTitle, price: Number(editPrice), low_stock_threshold: Number(editThreshold), status: editStatus })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "Не удалось обновить товар");
      }
      const updated = await response.json();
      setProducts(old => old.map(row => row.id === product.id ? updated : row));
      setEditingId(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка обновления");
    } finally {
      setLoading(false);
    }
  };

  const remove = async (product: ProductRow) => {
    if (!headers || !window.confirm("Удалить товар «" + product.title + "»?")) return;
    setError("");
    try {
      const response = await fetch(API + "/api/products/" + product.id, { method: "DELETE", headers });
      if (!response.ok) throw new Error("Не удалось удалить товар");
      setProducts(old => old.filter(row => row.id !== product.id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Ошибка удаления");
    }
  };

  if (!token) return <article className="panel catalog-empty"><h2>Каталог товаров</h2><p>Открой Mini App через Telegram, чтобы создать и сохранять товары в своём аккаунте.</p></article>;

  return <div className="catalog">
    <article className="panel">
      <div className="paneltitle"><Package /><div><b>Добавить товар</b><small>Локальный каталог GoodVoog — пока без синхронизации с Playerok</small></div></div>
      <form className="product-form" onSubmit={create}>
        <label>Название<input value={title} onChange={event => setTitle(event.target.value)} minLength={2} maxLength={180} required placeholder="Например, игровой предмет" /></label>
        <div className="product-form-grid">
          <label>Цена, ₽<input type="number" value={price} onChange={event => setPrice(event.target.value)} min="0.01" step="0.01" required /></label>
          <label>Остаток<input type="number" value={stock} onChange={event => setStock(event.target.value)} min="0" max="1000000" step="1" required /></label>
          <label>Порог уведомления<input type="number" value={threshold} onChange={event => setThreshold(event.target.value)} min="0" max="1000000" step="1" required /></label>
        </div>
        <button className="cta" type="submit" disabled={loading}>{loading ? "Сохраняю…" : "Добавить товар"}</button>
      </form>
      {error && <p className="form-error">{error}</p>}
    </article>
    <article className="panel">
      <div className="paneltitle"><Boxes /><div><b>Мои товары</b><small>{products.length} позиций в локальном каталоге</small></div></div>
      {products.length === 0 ? <div className="empty">Каталог пока пуст<small>Добавь первый товар через форму выше.</small></div> :
        <div className="product-list">{products.map(product => editingId === product.id ? <form className="product-edit" key={product.id} onSubmit={event => saveEdit(product, event)}>
          <label>Название<input value={editTitle} onChange={event => setEditTitle(event.target.value)} minLength={2} maxLength={180} required /></label>
          <div className="product-form-grid"><label>Цена, ₽<input type="number" value={editPrice} onChange={event => setEditPrice(event.target.value)} min="0.01" step="0.01" required /></label><label>Порог остатка<input type="number" value={editThreshold} onChange={event => setEditThreshold(event.target.value)} min="0" max="1000000" required /></label><label>Статус<select value={editStatus} onChange={event => setEditStatus(event.target.value)}><option value="active">Активен</option><option value="draft">Черновик</option></select></label></div>
          <div className="edit-actions"><button className="cta" type="submit" disabled={loading}>{loading ? "Сохраняю…" : "Сохранить"}</button><button className="outline" type="button" onClick={() => setEditingId(null)}>Отмена</button></div>
        </form> : <div className="product-row" key={product.id}>
          <div className="product-main"><b>{product.title}</b><small>{product.price.toLocaleString("ru-RU")} ₽ · {product.status === "active" ? "Активен" : "Черновик"}</small><em className={product.low_stock ? "stock-warning" : "stock-ok"}>{product.low_stock ? "Низкий остаток" : "Остаток в норме"} · {product.stock} шт.</em></div>
          <div className="product-actions"><button onClick={() => changeStock(product, -1)} disabled={product.stock === 0} aria-label="Уменьшить остаток">−</button><button onClick={() => changeStock(product, 1)} aria-label="Увеличить остаток">+</button><button onClick={() => beginEdit(product)} aria-label="Редактировать товар"><Pencil size={13} /></button><button onClick={() => remove(product)} aria-label="Удалить товар">×</button></div>
        </div>)}</div>}
    </article>
    <p className="catalog-note">Каталог хранится в GoodVoog. Он не создаёт и не изменяет объявления на Playerok.</p>
  </div>;
}

function IntegrationsPage({ token }: { token: string | null }) {
  const [items, setItems] = useState<Array<{ key: string; name: string; status: string; connected: boolean; supported: boolean; message: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) { setLoading(false); return; }
    fetch(API + "/api/integrations", { headers: { Authorization: "Bearer " + token } })
      .then(async response => {
        if (!response.ok) throw new Error("Не удалось получить статусы интеграций");
        const data = await response.json();
        setItems(data.items || []);
      })
      .catch(() => setError("Не удалось загрузить статусы интеграций. Проверь API."))
      .finally(() => setLoading(false));
  }, [token]);

  if (!token) return <article className="panel section-placeholder"><h2>Интеграции</h2><p>Открой Mini App через Telegram для загрузки статусов подключений.</p></article>;

  return <div className="integration-list">
    <article className="panel">
      <div className="paneltitle"><PlugZap /><div><b>Подключения</b><small>Проверенные статусы без фиктивной синхронизации</small></div></div>
      {loading ? <div className="empty">Загружаем статусы…</div> : error ? <p className="form-error">{error}</p> : items.map(item => <div className="integration-row" key={item.key}>
        <div className="integration-mark">{item.key === "playerok" ? "P" : "T"}</div>
        <div className="integration-copy"><b>{item.name}</b><small>{item.message}</small></div>
        <span className={item.connected ? "integration-state connected" : "integration-state pending"}>{item.connected ? "Подключён" : "Не подключён"}</span>
      </div>)}
    </article>
    <article className="panel integration-warning">
      <b>Почему Playerok отключён?</b>
      <p>Пока не подтверждён официальный или явно разрешённый интерфейс синхронизации. GoodVoog не запрашивает пароль Playerok, cookies или доступ к браузерной сессии.</p>
      <p>До появления безопасного способа подключения каталог товаров остаётся внутренним каталогом GoodVoog. Он не меняет объявления на площадке.</p>
    </article>
  </div>;
}


export default function App() {
  const [page, setPage] = useState("Обзор");
  const [menu, setMenu] = useState(false);
  const [items, setItems] = useState(initial);
  const [token, setToken] = useState<string | null>(null);
  const [authState, setAuthState] = useState("Демо-режим");
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [notifications, setNotifications] = useState<NoticeItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [apiStatus, setApiStatus] = useState("Проверяем API…");

  useEffect(() => {
    fetch(API + "/health").then(response => { if (!response.ok) throw new Error("API unavailable"); setApiStatus("API доступен"); }).catch(() => setApiStatus("API недоступен"));
  }, []);

  useEffect(() => {
    const web = window.Telegram?.WebApp;
    if (!web?.initData) return;
    web.ready();
    web.expand();
    fetch(API + "/api/auth/telegram", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ init_data: web.initData })
    })
      .then(async response => {
        if (!response.ok) throw new Error("Telegram auth failed");
        return response.json();
      })
      .then(async data => {
        setToken(data.access_token);
        setAuthState("Telegram подключён");
        const headers = { Authorization: "Bearer " + data.access_token };
        const [automationResponse, dashboardResponse, activityResponse, notificationResponse] = await Promise.all([
          fetch(API + "/api/automations", { headers }),
          fetch(API + "/api/dashboard", { headers }),
          fetch(API + "/api/activity", { headers }),
          fetch(API + "/api/notifications", { headers })
        ]);
        if (automationResponse.ok) {
          const rows: Automation[] = await automationResponse.json();
          setItems(initial.map(item => ({
            ...item,
            ...rows.find(row => row.key === item.key),
            description: rows.find(row => row.key === item.key)?.description || item.description
          })));
        }
        if (dashboardResponse.ok) setDashboard(await dashboardResponse.json());
        if (activityResponse.ok) setActivity(await activityResponse.json());
        if (notificationResponse.ok) {
          const notificationData = await notificationResponse.json();
          setNotifications(notificationData.items || []);
        }
      })
      .catch(() => setAuthState("Ошибка авторизации"));
  }, []);

  const toggle = async (key: string) => {
    const item = items.find(row => row.key === key);
    if (!item) return;
    const enabled = !item.enabled;
    if (token) {
      try {
        const response = await fetch(API + "/api/automations/" + key, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
          body: JSON.stringify({ enabled })
        });
        if (!response.ok) throw new Error("save failed");
        const result = await response.json();
        if (result.execution !== "started") setAuthState("Настройка сохранена · выполнение не запущено");
        const events = await fetch(API + "/api/activity", { headers: { Authorization: "Bearer " + token } });
        if (events.ok) setActivity(await events.json());
      } catch {
        setAuthState("Ошибка сохранения");
        return;
      }
    }
    setItems(old => old.map(row => row.key === key ? { ...row, enabled } : row));
  };

  const stats = [
    ["Аккаунты", dashboard ? String(dashboard.stats.accounts) : "—", "Подключённые магазины", Boxes],
    ["Активные лоты", dashboard?.stats.active_lots == null ? "—" : String(dashboard.stats.active_lots), "Нет синхронизации", Package],
    ["Заказы сегодня", dashboard?.stats.orders_today == null ? "—" : String(dashboard.stats.orders_today), "Нет данных", ShoppingBag],
    ["Выручка сегодня", dashboard?.stats.revenue_today == null ? "—" : dashboard.stats.revenue_today.toLocaleString("ru-RU") + " ₽", "Нет данных", Wallet]
  ] as const;

  return <div className="app">
    <aside className={menu ? "side open" : "side"}>
      <div className="brand"><b>G</b><span>goodvoog<small>CONTROL CENTER</small></span><button className="close" onClick={() => setMenu(false)}><X /></button></div>
      <div className="workspace">●　Мой магазин <small>{dashboard ? "Подключён" : "Не подключён"}</small></div>
      <label>РАБОЧЕЕ ПРОСТРАНСТВО</label>
      {nav.map(([name, Icon]) => <button className={page === name ? "nav active" : "nav"} key={name} onClick={() => { setPage(name); setMenu(false); }}><Icon size={17} />{name}</button>)}
      <div className="sidefoot">Поддержка и документация<br /><small>GoodVoog Control</small></div>
    </aside>
    {menu && <button className="shade" onClick={() => setMenu(false)} />}
    <main>
      <header><button className="hamb" onClick={() => setMenu(true)}><Menu /></button>Рабочее пространство　/　{page}<div className="headright"><i className={apiStatus === "API доступен" ? "online" : "offline"} />{apiStatus} <button className="bell-button" aria-label="Уведомления" onClick={async () => { if (token) { const response = await fetch(API + "/api/notifications", { headers: { Authorization: "Bearer " + token } }); if (response.ok) { const data = await response.json(); setNotifications(data.items || []); } } setShowNotifications(value => !value); }}><Bell size={18} />{notifications.length > 0 && <span>{notifications.length > 99 ? "99+" : notifications.length}</span>}</button><b>G</b></div></header>
      {showNotifications && <div className="notification-popover">
        <div className="notification-head"><b>Уведомления</b><button onClick={() => setShowNotifications(false)} aria-label="Закрыть уведомления"><X size={15} /></button></div>
        {notifications.length ? notifications.map(item => <div className="notification-item" key={item.id}>
          <i className={item.severity === "critical" ? "critical" : "warning"} />
          <div><b>{item.title}</b><small>{item.detail}</small></div>
        </div>) : <div className="notification-empty">Новых уведомлений нет<small>Оповещения формируются по остаткам локального каталога.</small></div>}
        <small className="notification-source">Источник: локальный каталог GoodVoog</small>
      </div>}
      <section>
        <div className="intro"><div><small>GOODVOOG CONTROL / WORKSPACE</small><h1>{page === "Обзор" ? "Панель управления" : page}</h1><p>Контроль магазина и настройки автоматизации.</p></div><button className="cta" onClick={() => setPage("Интеграции")}><PlugZap size={16} /> Подключить магазин</button></div>
        <div className="notice"><ShieldCheck /><div><b>{authState}</b><p>{dashboard?.platform_status === "connected" ? "Магазин синхронизирован." : "Playerok пока не подключён. Показатели магазина появятся после подключения подтверждённой интеграции."}</p></div></div>
        {page === "Товары" ? <ProductsPage token={token} /> : page === "Интеграции" ? <IntegrationsPage token={token} /> : page === "Обзор" || page === "Автоматизация" ? <><div className="stats">{stats.map(([title, value, note, Icon]) => <article key={title}><span>{title}<Icon size={17} /></span><strong>{value}</strong><small>{note}</small></article>)}</div>
        <div className="sect"><div><h2>Автоматизация</h2><p>Сейчас сохраняются только настройки — фоновые действия не выполняются.</p></div><button onClick={() => setPage("Автоматизация")}>Все настройки <ChevronRight size={15} /></button></div>
        <div className="columns">
          <article className="panel"><div className="paneltitle"><Bot /><div><b>Помощники и правила</b><small>Сохранённые параметры</small></div></div>
            {items.map(item => <div className="auto" key={item.key}><div><b>{item.title}</b><p>{item.description}</p><small>{item.enabled ? "Настройка включена" : "Настройка выключена"} · без выполнения</small></div><button aria-label={(item.enabled ? "Выключить " : "Включить ") + item.title} className={item.enabled ? "switch on" : "switch"} onClick={() => toggle(item.key)} disabled={!token} title={!token ? "Открой Mini App через Telegram для сохранения настроек" : "Сохранить настройку"}><i /></button></div>)}
          </article>
          <article className="panel"><div className="paneltitle"><PlugZap /><div><b>Интеграции</b><small>Внешние сервисы</small></div></div><div className="playerok"><b>P</b><div><strong>Playerok</strong><small>Не подключён</small></div><em>Ожидает</em></div><p className="muted">Не используем пароли, cookies или неподтверждённые методы доступа. Интеграция будет включена после проверки официально разрешённого способа.</p><button className="outline" onClick={() => setPage("Интеграции")}>Настроить интеграции <ChevronRight size={15} /></button></article>
        </div>
        <div className="bottom">
          <article className="panel"><div className="paneltitle"><Activity /><div><b>Последняя активность</b><small>События аккаунта и настроек</small></div></div>
            {activity.length ? <div className="events">{activity.slice(0, 6).map(event => <div className="event" key={event.id}><b>{event.title}</b><small>{event.detail} · {formatDate(event.created_at)}</small></div>)}</div> : <div className="empty">Пока нет событий<small>История появится после авторизации и изменения настроек.</small></div>}
          </article>
          <article className="panel plan"><small>СТАТУС ПРОЕКТА</small><h3>{dashboard ? "Аккаунт авторизован" : "Демонстрационный режим"}</h3><p>Подключение Playerok, синхронизация товаров, платежи и выполнение автоматизаций ещё не активированы.</p><button className="outline" onClick={() => setPage("Настройки")}>Открыть настройки <ChevronRight size={15} /></button></article>
        </div>
        </> : <article className="panel section-placeholder"><h2>{page}</h2><p>Этот раздел будет подключён к данным аккаунта после завершения интеграции Playerok.</p></article>}
        <footer>GOODVOOG CONTROL <span>v0.3.0 · Integration pending</span></footer>
      </section>
    </main>
  </div>;
}
