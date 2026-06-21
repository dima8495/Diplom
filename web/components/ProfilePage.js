"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Nav from "./Nav";
import { apiFetch } from "@/lib/api";

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    apiFetch("/api/me")
      .then(({ response, data }) => {
        if (!response.ok) return router.replace("/user-login?redirect=%2Fprofile");
        setProfile(data);
      })
      .catch(() => router.replace("/user-login?redirect=%2Fprofile"));
  }, [router]);

  async function logout(e) {
    e.preventDefault();
    await apiFetch("/api/logout", { method: "POST" });
    setMessage("Выход выполнен.");
    router.replace("/user-login");
  }

  return (
    <div className="d-flex flex-column min-vh-100 site-boxeo bx-has-page-bg">
      <Nav
        hideCabinet
        links={[
          { href: "/admin", label: "Заявки" },
          { href: "/", label: "На главную" },
          { label: "Выйти", onClick: logout },
        ]}
      />

      <main className="container flex-grow-1 py-5">
        <div className="row justify-content-center">
          <div className="col-12 col-lg-6">
            <div className="card border-secondary-subtle shadow-sm">
              <div className="card-body p-4">
                <h1 className="h3 section-heading">Профиль администратора</h1>
                {profile && (
                  <ul className="list-unstyled border rounded-3 p-3 bg-body-tertiary border-secondary-subtle mb-4">
                    <li className="mb-2"><strong>Логин:</strong> {profile.login}</li>
                    <li className="mb-2"><strong>Роль:</strong> {profile.role}</li>
                    <li className="mb-0"><strong>Вход в систему:</strong> {new Date(profile.loginAt).toLocaleString("ru-RU")}</li>
                  </ul>
                )}
                <Link className="btn btn-primary" href="/admin">Перейти в админ-панель</Link>
                {message && <p className="mt-3 mb-0 small text-secondary">{message}</p>}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
