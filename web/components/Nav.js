"use client";

import Link from "next/link";
import { useState } from "react";

export default function Nav({
  variant = "default",
  cabinetHref = "/user-login",
  cabinetText = "Вход",
  links: customLinks,
  hideCabinet = false,
}) {
  const [open, setOpen] = useState(false);
  const hero = variant === "hero";

  const defaultLinks = hero
    ? [
        { href: "/#about", label: "О клубе" },
        { href: "/#trainings", label: "Услуги" },
        { href: "/#coaches", label: "Тренеры" },
        { href: "/#prices", label: "Цены" },
        { href: "/#schedule", label: "Расписание" },
        { href: "/#reviews", label: "Отзывы" },
        { href: "/#contacts", label: "Контакты" },
      ]
    : [{ href: "/", label: "На главную" }];

  const links = customLinks || defaultLinks;

  function closeMenu() {
    setOpen(false);
  }

  return (
    <nav className={`navbar bx-nav${hero ? " bx-nav-on-hero" : ""}`}>
      <div className="container bx-nav-inner">
        <Link className="navbar-brand brand-boxeo" href="/" onClick={closeMenu}>
          Боксео
        </Link>
        <button
          type="button"
          className="bx-nav-toggler"
          aria-expanded={open}
          aria-label="Меню"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="bx-nav-toggler-icon" />
        </button>
        <div className={`bx-nav-collapse${open ? " is-open" : ""}`}>
          <ul className="navbar-nav">
            {links.map((item) => (
              <li key={item.href || item.label}>
                {item.onClick ? (
                  <a
                    className="nav-link"
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      item.onClick(e);
                      closeMenu();
                    }}
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link className="nav-link" href={item.href} onClick={closeMenu}>
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
            {!hideCabinet && (
              <li>
                <Link className="nav-link text-warning" href={cabinetHref} onClick={closeMenu}>
                  {cabinetText}
                </Link>
              </li>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
}
