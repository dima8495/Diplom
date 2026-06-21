"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import Nav from "./Nav";
import { apiFetch } from "@/lib/api";

export default function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const redirect = params.get("redirect") || "/#application";
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", password: "" });
  const [message, setMessage] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    const { response, data } = await apiFetch("/api/user/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!response.ok) return setMessage(data.message || "Ошибка регистрации.");
    const me = await apiFetch("/api/user/me");
    router.replace(me.response.ok ? redirect : `/user-login?redirect=${encodeURIComponent(redirect)}`);
  }

  return (
    <div className="d-flex flex-column min-vh-100 site-boxeo bx-auth-page">
      <Nav />
      <main className="container flex-grow-1 py-5">
        <div className="row justify-content-center">
          <div className="col-lg-5">
            <h1 className="h3 mb-2">Регистрация</h1>
            <div className="card border-secondary-subtle shadow-sm">
              <div className="card-body p-4">
                <form onSubmit={onSubmit}>
                  {["fullName", "phone", "email", "password"].map((field) => (
                    <div className="mb-3" key={field}>
                      <label className="form-label">{field === "fullName" ? "Имя и фамилия" : field === "phone" ? "Телефон" : field === "email" ? "Email" : "Пароль"}</label>
                      <input className="form-control" type={field === "password" ? "password" : field === "email" ? "email" : "text"} value={form[field]} onChange={(e) => setForm({ ...form, [field]: e.target.value })} required />
                    </div>
                  ))}
                  <button className="btn btn-primary w-100" type="submit">Создать аккаунт</button>
                </form>
                <p className="text-secondary small mt-3 mb-0">Уже есть аккаунт? <Link href="/user-login">Войти</Link></p>
              </div>
            </div>
            {message && <p className="mt-3 small" style={{ color: "#d96b5a" }}>{message}</p>}
          </div>
        </div>
      </main>
    </div>
  );
}
