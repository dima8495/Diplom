"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Nav from "./Nav";
import { apiFetch } from "@/lib/api";

const PAYMENT_METHODS = new Set(["card", "cash"]);
const WEEKDAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье", "По записи"];
const COACH_POS = { "Иван Петров": "center 24%", "Алексей Смирнов": "center 20%", "Петр Фаменко": "center 18%" };
const CONTACT_PHONE = "+79055056030";
const CONTACT_PHONE_DISPLAY = "+7 (905) 505-60-30";
const TELEGRAM_URL = "https://t.me/+79055056030";
const WHATSAPP_URL = "https://wa.me/79055056030";

const PRICE_PLANS = [
  { title: "Разовое посещение", price: "от 1 000 ₽", note: "Групповая тренировка, 60–75 минут", featured: false },
  { title: "Абонемент 8 занятий", price: "8 000 ₽", note: "Выгоднее на 20%, срок действия — 2 месяца", featured: true },
  { title: "Персональная", price: "от 3 500 ₽", note: "Индивидуальное занятие с тренером", featured: false },
];

const REVIEWS = [
  { name: "Алексей М.", text: "Занимаюсь боксом три месяца — техника подаётся понятно, тренер видит ошибки и объясняет без давления. Удобно записываться через сайт.", rating: 5 },
  { name: "Марина К.", text: "Отвела сына на детскую группу. Ребёнок с нетерпением ждёт тренировки, а мне нравится, что расписание всегда актуальное на сайте.", rating: 5 },
  { name: "Дмитрий В.", text: "Пробовал несколько залов — здесь лучший баланс цены и качества. Вечерние слоты подходят после работы, админ быстро подтверждает запись.", rating: 4 },
];

function formatPrice(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return `${new Intl.NumberFormat("ru-RU").format(n)} ₽`;
}

function validateForm(data) {
  const errors = {};
  if (!data.fullName || data.fullName.trim().length < 2) errors.fullName = "Введите имя и фамилию.";
  if (!/^\+?[0-9\s()-]{10,20}$/.test(data.phone || "")) errors.phone = "Введите корректный номер телефона.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || "")) errors.email = "Введите корректный email.";
  if (!data.trainingTitle) errors.trainingTitle = "Выберите тренировку.";
  if (!data.consent) errors.consent = "Подтвердите согласие на обработку данных.";
  if (!data.paymentMethod || !PAYMENT_METHODS.has(data.paymentMethod)) errors.paymentMethod = "Выберите способ оплаты.";
  return errors;
}

export default function HomePage() {
  const [user, setUser] = useState(null);
  const [coaches, setCoaches] = useState([]);
  const [trainings, setTrainings] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [filters, setFilters] = useState({ training: "", coach: "", weekday: "", audience: "" });
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", trainingTitle: "", paymentMethod: "cash", consent: false });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState({ text: "", ok: false });

  const cabinet = useMemo(() => {
    if (!user) return { href: "/user-login?redirect=%2Fcabinet", text: "Вход" };
    if (user.accountType === "admin") return { href: "/admin", text: "Админ" };
    return { href: "/cabinet", text: "Кабинет" };
  }, [user]);

  useEffect(() => {
    async function load() {
      const me = await apiFetch("/api/user/me");
      if (me.response.ok) setUser(me.data);
      const [c, t] = await Promise.all([apiFetch("/api/coaches"), apiFetch("/api/trainings")]);
      if (c.response.ok) setCoaches(c.data);
      if (t.response.ok) setTrainings(t.data);
    }
    load().catch(() => setMessage({ text: "Не удалось загрузить данные сайта.", ok: false }));
  }, []);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || user.fullName || "",
        phone: prev.phone || user.phone || "",
        email: prev.email || user.email || "",
      }));
    }
  }, [user]);

  useEffect(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => v && params.set(k, v));
    const q = params.toString();
    apiFetch(q ? `/api/schedule?${q}` : "/api/schedule")
      .then(({ response, data }) => response.ok && setSchedule(data))
      .catch(() => setMessage({ text: "Не удалось загрузить расписание.", ok: false }));
  }, [filters]);

  async function submitApplication(e) {
    e.preventDefault();
    const payload = { ...form, fullName: form.fullName.trim(), phone: form.phone.trim(), email: form.email.trim() };
    const nextErrors = validateForm(payload);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const { response, data } = await apiFetch("/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      if (response.status === 401) setUser(null);
      if (data.errors) setErrors(data.errors);
      setMessage({ text: data.message || "Ошибка отправки формы.", ok: false });
      return;
    }
    setMessage({ text: data.message || "Заявка успешно отправлена.", ok: true });
    setForm({ fullName: user?.fullName || "", phone: user?.phone || "", email: user?.email || "", trainingTitle: "", paymentMethod: "cash", consent: false });
  }

  return (
    <div className="d-flex flex-column min-vh-100 site-boxeo bx-home">
      <header className="bx-hero-shell">
        <Nav variant="hero" cabinetHref={cabinet.href} cabinetText={cabinet.text} />
        <div className="bx-hero py-5">
          <div className="container bx-hero-inner">
            <div className="row">
              <div className="col-lg-7">
                <p className="bx-hero-kicker mb-2">Москва · группы и персонал</p>
                <h1 className="bx-hero-title mb-3">Техника.<br /><span>Характер.</span><br />Результат.</h1>
                <p className="bx-hero-lead mb-4">Классический бокс, кикбоксинг и функциональная подготовка — от первых шагов в зале до уверенной работы в парах.</p>
                <div className="d-flex flex-wrap gap-2 mb-4 bx-hero-actions">
                  <a className="btn btn-primary btn-lg" href="#application">Онлайн-запись</a>
                  <a className="btn btn-outline-primary" href="#schedule">Расписание</a>
                </div>
                <div className="row bx-hero-stats">
                  <div className="col-4"><div className="bx-stat"><div className="bx-stat-value">8+</div><div className="bx-stat-label">лет команды</div></div></div>
                  <div className="col-4"><div className="bx-stat"><div className="bx-stat-value">3</div><div className="bx-stat-label">направления</div></div></div>
                  <div className="col-4"><div className="bx-stat"><div className="bx-stat-value">вечер</div><div className="bx-stat-label">удобные слоты</div></div></div>
                </div>
              </div>
              <div className="col-lg-5">
                <div className="bx-poster">
                  <h2 className="mb-3">Почему к нам приходят</h2>
                  <ul><li>Тренеры с опытом соревнований</li><li>Понятная подача техники</li><li>Группы по уровню и персональные планы</li></ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="container py-4 flex-grow-1">
        <section id="about" className="bx-section">
          <div className="bx-section-head"><h2 className="section-heading h4 mb-0">О клубе</h2></div>
          <div className="bx-section-body">
            <div className="row align-items-center">
              <div className="col-lg-7">
                <p className="mb-3">
                  ООО «Боксео» — школа бокса и единоборств в Москве. Мы объединяем классическую школу ударов,
                  современную разминку и функциональную подготовку, чтобы занятия были полезными и безопасными
                  для новичков и опытных спортсменов.
                </p>
                <p className="text-secondary mb-0">
                  В зале работают тренеры с соревновательным опытом. Группы формируются по уровню подготовки:
                  можно начать с нуля, прогрессировать в парной работе или выбрать персональный формат.
                  Расписание и запись на тренировки доступны онлайн — без звонков и ожидания ответа администратора.
                </p>
              </div>
              <div className="col-lg-5 mt-4 mt-lg-0">
                <ul className="bx-about-list list-unstyled mb-0">
                  <li><strong>8+ лет</strong> — команда тренеров и методика занятий</li>
                  <li><strong>3 направления</strong> — бокс, кикбоксинг, функциональная подготовка</li>
                  <li><strong>Группы и персонал</strong> — взрослые, детские и индивидуальные тренировки</li>
                  <li><strong>Онлайн-запись</strong> — заявка с сайта сразу попадает администратору</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="coaches" className="bx-section">
          <div className="bx-section-head"><h2 className="section-heading h4 mb-0">Наши тренеры</h2></div>
          <div className="bx-section-body">
            <div className="row">
              {coaches.map((coach) => (
                <div className="col-md-4" key={coach.id}>
                  <div className="card coach-card-bx h-100 border-secondary-subtle shadow-sm bg-body">
                    <img src={coach.photo} className="card-img-top" style={{ height: 220, objectFit: "cover", objectPosition: COACH_POS[coach.name] || "center 22%" }} alt={coach.name} />
                    <div className="card-body">
                      <h3 className="card-title h5">{coach.name}</h3>
                      <p className="card-text small text-secondary">{coach.qualification}</p>
                      <p className="card-text small text-secondary mb-0">{coach.achievements}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="trainings" className="bx-section">
          <div className="bx-section-head"><h2 className="section-heading h4 mb-0">Услуги и направления</h2></div>
          <div className="bx-section-body">
            <div className="row align-items-stretch">
              {trainings.map((t) => (
                <div className="col-md-4 d-flex" key={t.id}>
                  <div className="card training-card-bx h-100 w-100 border-secondary-subtle shadow-sm bg-body">
                    <div className="card-body d-flex flex-column">
                      <h3 className="card-title h5">{t.title}</h3>
                      <p className="small text-secondary mb-2">{t.duration}</p>
                      <div className="bx-training-price-slot">
                        {formatPrice(t.price) && <p className="price-display mb-0">{formatPrice(t.price)}</p>}
                      </div>
                      <p className="card-text text-secondary small flex-grow-1 mb-0">{t.description}</p>
                      <a className="btn btn-primary w-100 mt-3" href="#application">Записаться</a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="prices" className="bx-section bx-section--accent">
          <div className="bx-section-head"><h2 className="section-heading h4 mb-0">Стоимость</h2></div>
          <div className="bx-section-body">
            <div className="row align-items-stretch">
              {PRICE_PLANS.map((plan) => (
                <div className="col-md-4 d-flex" key={plan.title}>
                  <div className={`card bx-price-card h-100 w-100 border-secondary-subtle shadow-sm bg-body${plan.featured ? " bx-price-card--featured" : ""}`}>
                    <div className="card-body d-flex flex-column text-center p-4">
                      <div className="bx-price-badge-slot">
                        {plan.featured && <span className="bx-price-badge">Популярный</span>}
                      </div>
                      <h3 className="card-title h5">{plan.title}</h3>
                      <p className="price-display my-3">{plan.price}</p>
                      <p className="card-text text-secondary small flex-grow-1">{plan.note}</p>
                      <a className="btn btn-primary w-100 mt-3" href="#application">Записаться</a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {trainings.some((t) => formatPrice(t.price)) && (
              <div className="mt-4">
                <h3 className="h6 text-secondary mb-3">Цены по направлениям</h3>
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0 small">
                    <thead className="table-secondary">
                      <tr><th>Тренировка</th><th>Длительность</th><th>Стоимость</th></tr>
                    </thead>
                    <tbody>
                      {trainings.filter((t) => formatPrice(t.price)).map((t) => (
                        <tr key={t.id}>
                          <td>{t.title}</td>
                          <td>{t.duration}</td>
                          <td className="price-display" style={{ fontSize: "1.25rem" }}>{formatPrice(t.price)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>

        <section id="schedule" className="bx-section">
          <div className="bx-section-head"><h2 className="section-heading h4 mb-0">Расписание</h2></div>
          <div className="bx-section-body">
            <div className="row mb-3">
              <div className="col-md-3 col-sm-6"><label className="form-label small">Тренировка</label><select className="form-select form-select-sm" value={filters.training} onChange={(e) => setFilters({ ...filters, training: e.target.value })}><option value="">Все</option>{trainings.map((t) => <option key={t.id} value={t.title}>{t.title}</option>)}</select></div>
              <div className="col-md-3 col-sm-6"><label className="form-label small">Тренер</label><select className="form-select form-select-sm" value={filters.coach} onChange={(e) => setFilters({ ...filters, coach: e.target.value })}><option value="">Все</option>{coaches.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}</select></div>
              <div className="col-md-3 col-sm-6"><label className="form-label small">День</label><select className="form-select form-select-sm" value={filters.weekday} onChange={(e) => setFilters({ ...filters, weekday: e.target.value })}><option value="">Все</option>{WEEKDAYS.map((d) => <option key={d} value={d}>{d}</option>)}</select></div>
              <div className="col-md-3 col-sm-6"><label className="form-label small">Группа</label><select className="form-select form-select-sm" value={filters.audience} onChange={(e) => setFilters({ ...filters, audience: e.target.value })}><option value="">Все</option><option value="adults">Взрослые</option><option value="kids">Детские</option></select></div>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-secondary"><tr><th>Тренировка</th><th>Тренер</th><th>День</th><th>Время</th></tr></thead>
                <tbody>
                  {schedule.length ? schedule.map((item) => (
                    <tr key={item.id}><td>{item.training_title}</td><td>{item.coach_name}</td><td>{item.weekday}</td><td>{item.start_time}</td></tr>
                  )) : <tr><td colSpan={4} className="text-secondary">По выбранным фильтрам занятий нет</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="application" className="bx-section bx-section--accent">
          <div className="bx-section-head"><h2 className="section-heading h4 mb-0">Запись на тренировку</h2></div>
          <div className="bx-section-body">
            {!user ? (
              <div className="mb-4">
                <p className="text-secondary mb-2">Войдите или зарегистрируйтесь, чтобы отправить заявку.</p>
                <div className="d-flex flex-wrap gap-2">
                  <Link className="btn btn-primary" href="/user-login?redirect=%2F%23application">Вход</Link>
                  <Link className="btn btn-outline-primary" href="/user-register?redirect=%2F%23application">Регистрация</Link>
                </div>
              </div>
            ) : (
              <p className="text-secondary mb-4">Вы вошли как <strong>{user.isAdminFallback ? user.fullName : user.email}</strong>. <Link href="/cabinet">Мои заявки</Link></p>
            )}
            <form onSubmit={submitApplication}>
              <div className="row">
                <div className="col-md-6 mb-3"><label className="form-label">Имя и фамилия</label><input className="form-control" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />{errors.fullName && <small className="error">{errors.fullName}</small>}</div>
                <div className="col-md-6 mb-3"><label className="form-label">Телефон</label><input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />{errors.phone && <small className="error">{errors.phone}</small>}</div>
              </div>
              <div className="mb-3"><label className="form-label">Email</label><input className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />{errors.email && <small className="error">{errors.email}</small>}</div>
              <div className="mb-3"><label className="form-label">Тренировка</label><select className="form-select" value={form.trainingTitle} onChange={(e) => setForm({ ...form, trainingTitle: e.target.value })}><option value="">Выберите тренировку</option>{trainings.map((t) => <option key={t.id} value={t.title}>{t.title}</option>)}</select>{errors.trainingTitle && <small className="error">{errors.trainingTitle}</small>}</div>
              <div className="mb-3"><span className="form-label d-block">Способ оплаты</span><label><input type="radio" name="pay" checked={form.paymentMethod === "card"} onChange={() => setForm({ ...form, paymentMethod: "card" })} /> Картой</label>{" "}<label><input type="radio" name="pay" checked={form.paymentMethod === "cash"} onChange={() => setForm({ ...form, paymentMethod: "cash" })} /> Наличными</label>{errors.paymentMethod && <small className="error d-block">{errors.paymentMethod}</small>}</div>
              <div className="mb-3"><label><input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} /> Согласие на обработку данных</label>{errors.consent && <small className="error d-block">{errors.consent}</small>}</div>
              <button type="submit" className="btn btn-primary btn-lg">Отправить заявку</button>
              {message.text && <p style={{ color: message.ok ? "#6b9b6e" : "#d96b5a" }} className="mt-3">{message.text}</p>}
            </form>
          </div>
        </section>

        <section id="reviews" className="bx-section">
          <div className="bx-section-head"><h2 className="section-heading h4 mb-0">Отзывы</h2></div>
          <div className="bx-section-body">
            <div className="row">
              {REVIEWS.map((review) => (
                <div className="col-md-4" key={review.name}>
                  <article className="bx-review-card h-100">
                    <div className="bx-review-stars" aria-label={`Оценка ${review.rating} из 5`}>
                      {Array.from({ length: 5 }, (_, i) => (
                        <span key={i} className={i < review.rating ? "bx-star is-on" : "bx-star"}>★</span>
                      ))}
                    </div>
                    <p className="bx-quote bx-review-text">{review.text}</p>
                    <p className="bx-review-author mb-0">{review.name}</p>
                  </article>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="contacts" className="bx-section">
          <div className="bx-section-head"><h2 className="section-heading h4 mb-0">Контакты</h2></div>
          <div className="bx-section-body">
            <p className="mb-2"><a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE_DISPLAY}</a></p>
            <p className="text-secondary small mb-3">г. Москва, ул. Примерная, 28</p>
            <div className="d-flex flex-wrap gap-2 bx-contact-links">
              <a className="btn btn-outline-primary btn-sm" href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer">Telegram</a>
              <a className="btn btn-outline-primary btn-sm" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bx-footer py-4 mt-auto">
        <div className="container small text-secondary d-flex justify-content-between flex-wrap gap-2">
          <span>© ООО «Боксео»</span>
          <Link href={cabinet.href}>{cabinet.text}</Link>
        </div>
      </footer>
    </div>
  );
}
