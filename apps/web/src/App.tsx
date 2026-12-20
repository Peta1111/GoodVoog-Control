import { useEffect, useState } from "react";
import {
  Activity, Bell, Boxes, ChartNoAxesCombined, ChevronRight, LayoutDashboard,
  Menu, Package, PlugZap, Settings, ShieldCheck, ShoppingBag, Wallet, X, Bot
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

export default function App() {
  const [page, setPage] = useState("Обзор");
  const [menu, setMenu] = useState(false);
  const [items, setItems] = useState(initial);
  const [token, setToken] = useState<string | null>(null);
  const [authState, setAuthState] = useState("Демо-режим");
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);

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
        const [automationResponse, dashboardResponse, activityResponse] = await Promise.all([
          fetch(API + "/api/automations", { headers }),
          fetch(API + "/api/dashboard", { headers }),
          fetch(API + "/api/activity", { headers })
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
      <header><button className="hamb" onClick={() => setMenu(true)}><Menu /></button>Рабочее пространство　/　{page}<div className="headright"><i />Сервис доступен <Bell size={18} /><b>G</b></div></header>
      <section>
        <div className="intro"><div><small>GOODVOOG CONTROL / WORKSPACE</small><h1>{page === "Обзор" ? "Панель управления" : page}</h1><p>Контроль магазина и настройки автоматизации.</p></div><button className="cta" onClick={() => setPage("Интеграции")}><PlugZap size={16} /> Подключить магазин</button></div>
        <div className="notice"><ShieldCheck /><div><b>{authState}</b><p>{dashboard?.platform_status === "connected" ? "Магазин синхронизирован." : "Playerok пока не подключён. Показатели магазина появятся после подключения подтверждённой интеграции."}</p></div></div>
        <div className="stats">{stats.map(([title, value, note, Icon]) => <article key={title}><span>{title}<Icon size={17} /></span><strong>{value}</strong><small>{note}</small></article>)}</div>
        <div className="sect"><div><h2>Автоматизация</h2><p>Сейчас сохраняются только настройки — фоновые действия не выполняются.</p></div><button onClick={() => setPage("Автоматизация")}>Все настройки <ChevronRight size={15} /></button></div>
        <div className="columns">
          <article className="panel"><div className="paneltitle"><Bot /><div><b>Помощники и правила</b><small>Сохранённые параметры</small></div></div>
            {items.map(item => <div className="auto" key={item.key}><div><b>{item.title}</b><p>{item.description}</p><small>{item.enabled ? "Настройка включена" : "Настройка выключена"} · без выполнения</small></div><button aria-label={(item.enabled ? "Выключить " : "Включить ") + item.title} className={item.enabled ? "switch on" : "switch"} onClick={() => toggle(item.key)}><i /></button></div>)}
          </article>
          <article className="panel"><div className="paneltitle"><PlugZap /><div><b>Интеграции</b><small>Внешние сервисы</small></div></div><div className="playerok"><b>P</b><div><strong>Playerok</strong><small>Не подключён</small></div><em>Ожидает</em></div><p className="muted">Не используем пароли, cookies или неподтверждённые методы доступа. Интеграция будет включена после проверки официально разрешённого способа.</p><button className="outline" onClick={() => setPage("Интеграции")}>Настроить интеграции <ChevronRight size={15} /></button></article>
        </div>
        <div className="bottom">
          <article className="panel"><div className="paneltitle"><Activity /><div><b>Последняя активность</b><small>События аккаунта и настроек</small></div></div>
            {activity.length ? <div className="events">{activity.slice(0, 6).map(event => <div className="event" key={event.id}><b>{event.title}</b><small>{event.detail} · {formatDate(event.created_at)}</small></div>)}</div> : <div className="empty">Пока нет событий<small>История появится после авторизации и изменения настроек.</small></div>}
          </article>
          <article className="panel plan"><small>СТАТУС ПРОЕКТА</small><h3>{dashboard ? "Аккаунт авторизован" : "Демонстрационный режим"}</h3><p>Подключение Playerok, синхронизация товаров, платежи и выполнение автоматизаций ещё не активированы.</p><button className="outline" onClick={() => setPage("Настройки")}>Открыть настройки <ChevronRight size={15} /></button></article>
        </div>
        <footer>GOODVOOG CONTROL <span>v0.3.0 · Integration pending</span></footer>
      </section>
    </main>
  </div>;
}
