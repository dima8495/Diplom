"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import Nav from "./Nav";
import { apiFetch } from "@/lib/api";

const SAFE_ADMIN = new Set(["/admin", "/profile"]);

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const redirect = params.get("redirect") || "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    const { response, data } = await apiFetch("/api/user/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) return setMessage(data.message || "Ошибка авторизации.");
    const target =
      data.accountType === "admin"
        ? SAFE_ADMIN.has(redirect)
          ? redirect
          : "/admin"
        : redirect === "/"
          ? "/cabinet"
          : redirect;
    router.replace(target);
  }

  const q = redirect !== "/" ? `?redirect=${encodeURIComponent(redirect)}` : "";

  return (
    <div className="d-flex flex-column min-vh-100 site-boxeo bx-auth-page">
      <Nav />
      <main className="container flex-grow-1 py-5">
        <div className="row justify-content-center">
          <div className="col-lg-5">
            <h1 className="h3 mb-2">Вход</h1>
            <div className="card border-secondary-subtle shadow-sm">
              <div className="card-body p-4">
                <form onSubmit={onSubmit}>
                  <div className="mb-3"><label className="form-label">Email или логин</label><input className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
                  <div className="mb-4"><label className="form-label">Пароль</label><input className="form-control" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
                  <button className="btn btn-primary w-100" type="submit">Войти</button>
                </form>
                <p className="text-secondary small mt-3 mb-0">Нет аккаунта? <Link href={`/user-register${q}`}>Зарегистрироваться</Link></p>
              </div>
            </div>
            {message && <p className="auth-message mt-3 small" style={{ color: "#d96b5a" }}>{message}</p>}
          </div>
        </div>
      </main>
    </div>
  );
}
