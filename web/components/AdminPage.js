"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Nav from "./Nav";
import { apiFetch } from "@/lib/api";

const PAYMENT = { card: "Картой", cash: "Наличными" };

export default function AdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState("applications");
  const [stats, setStats] = useState({ total: 0, new: 0, confirmed: 0, cancelled: 0 });
  const [apps, setApps] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [meta, setMeta] = useState(null);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterSort, setFilterSort] = useState("date");
  const [message, setMessage] = useState({ text: "", ok: false });
  const [scheduleForm, setScheduleForm] = useState({ id: "", training: "", coach: "", weekday: "", time: "" });
  const [editingSchedule, setEditingSchedule] = useState(false);

  function showMsg(text, ok = false) {
    setMessage({ text, ok });
  }

  const loadStats = useCallback(async () => {
    const { response, data } = await apiFetch("/api/admin/stats");
    if (response.ok) setStats(data);
  }, []);

  const loadApplications = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterStatus) params.set("status", filterStatus);
    if (filterSort) params.set("sort", filterSort);
    const q = params.toString();
    const { response, data } = await apiFetch(q ? `/api/applications?${q}` : "/api/applications");
    if (response.status === 401) return router.replace("/user-login?redirect=%2Fadmin");
    if (!response.ok) return showMsg(data.message || "Ошибка загрузки заявок.");
    setApps(data || []);
  }, [filterStatus, filterSort, router]);

  const loadSchedule = useCallback(async () => {
    const { response, data } = await apiFetch("/api/admin/schedule");
    if (!response.ok) return showMsg(data.message || "Ошибка загрузки расписания.");
    setSchedule(data || []);
  }, []);

  const loadMeta = useCallback(async () => {
    const { response, data } = await apiFetch("/api/admin/meta");
    if (response.ok) setMeta(data);
  }, []);

  useEffect(() => {
    Promise.all([loadMeta(), loadStats(), loadSchedule()]).catch(() => showMsg("Сервер недоступен."));
  }, [loadMeta, loadStats, loadSchedule]);

  useEffect(() => {
    loadApplications().catch(() => showMsg("Сервер недоступен."));
  }, [loadApplications]);

  async function updateStatus(id, status) {
    const { response, data } = await apiFetch(`/api/admin/applications/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) return showMsg(data.message || "Не удалось обновить статус.");
    showMsg("Статус обновлён.", true);
    await Promise.all([loadApplications(), loadStats()]);
  }

  function resetScheduleForm() {
    setScheduleForm({ id: "", training: meta?.trainings?.[0]?.title || "", coach: meta?.coaches?.[0]?.name || "", weekday: meta?.weekdays?.[0] || "", time: "" });
    setEditingSchedule(false);
  }

  function startEdit(item) {
    setScheduleForm({
      id: String(item.id),
      training: item.training_title,
      coach: item.coach_name,
      weekday: item.weekday,
      time: item.start_time,
    });
    setEditingSchedule(true);
  }

  async function deleteScheduleItem(id) {
    if (!confirm("Удалить эту запись из расписания?")) return;
    const { response, data } = await apiFetch(`/api/admin/schedule/${id}`, { method: "DELETE" });
    if (!response.ok) return showMsg(data.message || "Не удалось удалить.");
    showMsg("Запись удалена.", true);
    resetScheduleForm();
    await loadSchedule();
  }

  async function saveSchedule(e) {
    e.preventDefault();
    const payload = {
      training_title: scheduleForm.training,
      coach_name: scheduleForm.coach,
      weekday: scheduleForm.weekday,
      start_time: scheduleForm.time.trim(),
    };
    const isEdit = Boolean(scheduleForm.id);
    const { response, data } = await apiFetch(
      isEdit ? `/api/admin/schedule/${scheduleForm.id}` : "/api/admin/schedule",
      {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    if (!response.ok) return showMsg(data.message || "Ошибка сохранения расписания.");
    showMsg(data.message || "Сохранено.", true);
    resetScheduleForm();
    await loadSchedule();
  }

  async function logout(e) {
    e.preventDefault();
    await apiFetch("/api/logout", { method: "POST" });
    router.replace("/user-login");
  }

  useEffect(() => {
    if (meta && !scheduleForm.training) {
      resetScheduleForm();
    }
  }, [meta]);

  return (
    <div className="d-flex flex-column min-vh-100 site-boxeo">
      <Nav
        hideCabinet
        links={[
          { href: "/profile", label: "Профиль" },
          { href: "/", label: "На главную" },
          { label: "Выйти", onClick: logout },
        ]}
      />

      <main className="container flex-grow-1 py-4">
        <ul className="nav nav-tabs mb-4">
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === "applications" ? " active" : ""}`} onClick={() => setTab("applications")}>Заявки</button>
          </li>
          <li className="nav-item">
            <button type="button" className={`nav-link${tab === "schedule" ? " active" : ""}`} onClick={() => setTab("schedule")}>Расписание</button>
          </li>
        </ul>

        {tab === "applications" && (
          <>
            <div className="row g-3 mb-3">
              {[
                ["total", "Всего заявок"],
                ["new", "Новые"],
                ["confirmed", "Подтверждённые"],
                ["cancelled", "Отменённые"],
              ].map(([key, label]) => (
                <div className="col-6 col-md-3" key={key}>
                  <div className="bx-stat h-100">
                    <div className="bx-stat-value">{stats[key] || 0}</div>
                    <div className="bx-stat-label">{label}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="card border-secondary-subtle shadow-sm">
              <div className="card-body p-4">
                <h1 className="h4 section-heading">Заявки на тренировку</h1>
                <div className="row g-2 mt-2 mb-3">
                  <div className="col-md-4">
                    <label className="form-label small">Статус</label>
                    <select className="form-select form-select-sm" value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); }}>
                      <option value="">Все</option>
                      <option value="new">Новые</option>
                      <option value="confirmed">Подтверждённые</option>
                      <option value="cancelled">Отменённые</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small">Сортировка</label>
                    <select className="form-select form-select-sm" value={filterSort} onChange={(e) => setFilterSort(e.target.value)}>
                      <option value="date">По дате (новые сверху)</option>
                      <option value="id">По ID</option>
                    </select>
                  </div>
                </div>
                <div className="table-responsive rounded-3 border border-secondary-subtle mt-3">
                  <table className="table table-hover align-middle mb-0 small">
                    <thead className="table-secondary">
                      <tr><th>ID</th><th>Имя</th><th>Телефон</th><th>Email</th><th>Тренировка</th><th>Оплата</th><th>Статус</th><th>Дата</th></tr>
                    </thead>
                    <tbody>
                      {!apps.length ? (
                        <tr><td colSpan={8} className="text-secondary">Заявок нет</td></tr>
                      ) : (
                        apps.map((item) => (
                          <tr key={item.id}>
                            <td>{item.id}</td>
                            <td>{item.full_name}</td>
                            <td>{item.phone}</td>
                            <td>{item.email}</td>
                            <td>{item.training_title}</td>
                            <td>{PAYMENT[item.payment_method] || item.payment_method || "—"}</td>
                            <td>
                              <select className="form-select form-select-sm" value={item.status} onChange={(e) => updateStatus(item.id, e.target.value)}>
                                <option value="new">Новая</option>
                                <option value="confirmed">Подтверждена</option>
                                <option value="cancelled">Отменена</option>
                              </select>
                            </td>
                            <td>{new Date(item.created_at).toLocaleString("ru-RU")}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}

        {tab === "schedule" && (
          <div className="row g-4">
            <div className="col-12 col-lg-5">
              <div className="card border-secondary-subtle shadow-sm">
                <div className="card-body p-4">
                  <h2 className="h5 mb-3">{editingSchedule ? "Редактировать запись" : "Добавить в расписание"}</h2>
                  <form onSubmit={saveSchedule}>
                    <div className="mb-3">
                      <label className="form-label">Тренировка</label>
                      <select className="form-select" value={scheduleForm.training} onChange={(e) => setScheduleForm({ ...scheduleForm, training: e.target.value })} required>
                        {meta?.trainings?.map((t) => <option key={t.title} value={t.title}>{t.title}</option>)}
                      </select>
                    </div>
                    <div className="mb-3">
                      <label className="form-label">Тренер</label>
                      <select className="form-select" value={scheduleForm.coach} onChange={(e) => setScheduleForm({ ...scheduleForm, coach: e.target.value })} required>
                        {meta?.coaches?.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="mb-3">
                      <label className="form-label">День</label>
                      <select className="form-select" value={scheduleForm.weekday} onChange={(e) => setScheduleForm({ ...scheduleForm, weekday: e.target.value })} required>
                        {meta?.weekdays?.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div className="mb-3">
                      <label className="form-label">Время</label>
                      <input className="form-control" value={scheduleForm.time} onChange={(e) => setScheduleForm({ ...scheduleForm, time: e.target.value })} placeholder="18:00" required />
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <button type="submit" className="btn btn-primary">Сохранить</button>
                      {editingSchedule && <button type="button" className="btn btn-outline-secondary" onClick={resetScheduleForm}>Отмена</button>}
                    </div>
                  </form>
                </div>
              </div>
            </div>
            <div className="col-12 col-lg-7">
              <div className="card border-secondary-subtle shadow-sm">
                <div className="card-body p-4">
                  <h2 className="h5 mb-3">Текущее расписание</h2>
                  <div className="table-responsive rounded-3 border border-secondary-subtle">
                    <table className="table table-hover align-middle mb-0 small">
                      <thead className="table-secondary">
                        <tr><th>Тренировка</th><th>Тренер</th><th>День</th><th>Время</th><th></th></tr>
                      </thead>
                      <tbody>
                        {!schedule.length ? (
                          <tr><td colSpan={5} className="text-secondary">Расписание пустое</td></tr>
                        ) : (
                          schedule.map((item) => (
                            <tr key={item.id}>
                              <td>{item.training_title}</td>
                              <td>{item.coach_name}</td>
                              <td>{item.weekday}</td>
                              <td>{item.start_time}</td>
                              <td className="text-nowrap">
                                <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => startEdit(item)}>Изменить</button>
                                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => deleteScheduleItem(item.id)}>Удалить</button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {message.text && <p className="mt-3 mb-0 small" style={{ color: message.ok ? "#6b9b6e" : "#d96b5a" }}>{message.text}</p>}
      </main>
    </div>
  );
}
