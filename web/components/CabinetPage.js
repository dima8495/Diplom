"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Nav from "./Nav";
import { apiFetch } from "@/lib/api";

const PAYMENT = { card: "Картой", cash: "Наличными" };
const STATUS = { new: "Новая", confirmed: "Подтверждена", cancelled: "Отменена" };

export default function CabinetPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [apps, setApps] = useState([]);
  const [profile, setProfile] = useState({ fullName: "", phone: "", email: "" });
  const [message, setMessage] = useState({ text: "", ok: false });

  async function load() {
    const me = await apiFetch("/api/user/me");
    if (!me.response.ok || me.data.accountType === "admin") return router.replace("/user-login?redirect=%2Fcabinet");
    setUser(me.data);
    setProfile({ fullName: me.data.fullName || "", phone: me.data.phone || "", email: me.data.email || "" });
    const list = await apiFetch("/api/user/applications");
    if (list.response.ok) setApps(list.data);
  }

  useEffect(() => { load().catch(() => router.replace("/user-login?redirect=%2Fcabinet")); }, []);

  async function saveProfile(e) {
    e.preventDefault();
    const { response, data } = await apiFetch("/api/user/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fullName: profile.fullName, phone: profile.phone }) });
    setMessage({ text: response.ok ? "Профиль обновлён." : data.message, ok: response.ok });
  }

  async function cancelApp(id) {
    if (!confirm("Отменить эту заявку?")) return;
    await apiFetch(`/api/user/applications/${id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "cancelled" }) });
    load();
  }

  async function logout(e) {
    e.preventDefault();
    await apiFetch("/api/user/logout", { method: "POST" });
    router.replace("/user-login");
  }

  return (
    <div className="d-flex flex-column min-vh-100 site-boxeo bx-auth-page">
      <Nav
        hideCabinet
        links={[
          { href: "/", label: "На главную" },
          { href: "/cabinet", label: "Кабинет" },
          { label: "Выйти", onClick: logout },
        ]}
      />
      <main className="container flex-grow-1 py-4">
        <div className="row">
          <div className="col-lg-4">
            <div className="card border-secondary-subtle shadow-sm p-4">
              <h1 className="h4 mb-3">Личный кабинет</h1>
              {user && <form onSubmit={saveProfile}>
                <div className="mb-2"><label className="form-label">Имя</label><input className="form-control form-control-sm" value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} /></div>
                <div className="mb-2"><label className="form-label">Телефон</label><input className="form-control form-control-sm" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></div>
                <div className="mb-3"><label className="form-label">Email</label><input className="form-control form-control-sm" value={profile.email} disabled /></div>
                <button className="btn btn-outline-primary btn-sm w-100" type="submit">Сохранить профиль</button>
              </form>}
              <Link className="btn btn-primary w-100 mt-3" href="/#application">Новая запись</Link>
              <button className="btn btn-outline-secondary w-100 mt-2" type="button" onClick={logout}>Выйти</button>
            </div>
          </div>
          <div className="col-lg-8">
            <div className="card border-secondary-subtle shadow-sm p-4">
              <h2 className="h5 mb-3">Мои заявки</h2>
              <div className="table-responsive">
                <table className="table table-hover small">
                  <thead className="table-secondary"><tr><th>Тренировка</th><th>Оплата</th><th>Статус</th><th>Дата</th><th></th></tr></thead>
                  <tbody>
                    {apps.map((a) => (
                      <tr key={a.id}>
                        <td>{a.training_title}</td>
                        <td>{PAYMENT[a.payment_method] || a.payment_method}</td>
                        <td><span className="badge text-bg-secondary">{STATUS[a.status] || a.status}</span></td>
                        <td>{new Date(a.created_at).toLocaleString("ru-RU")}</td>
                        <td className="text-end">{a.status !== "cancelled" && <button className="btn btn-sm btn-outline-warning" onClick={() => cancelApp(a.id)}>Отменить</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {message.text && <p style={{ color: message.ok ? "#6b9b6e" : "#d96b5a" }}>{message.text}</p>}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
