module.exports = {
  ADMIN_LOGIN: "admin",
  ADMIN_PASSWORD: "boxeo2026",
  PORT: process.env.PORT || process.env.API_PORT || 3000,
  PAYMENT_METHODS: new Set(["card", "cash"]),
  PAYMENT_LABELS: { card: "Картой", cash: "Наличными" },
  APPLICATION_STATUSES: new Set(["new", "confirmed", "cancelled"]),
  STATUS_LABELS: {
    new: "Новая",
    confirmed: "Подтверждена",
    cancelled: "Отменена",
  },
  WEEKDAYS: [
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
    "Воскресенье",
    "По записи",
  ],
  AUDIENCES: [
    { id: "adults", label: "Взрослые группы" },
    { id: "kids", label: "Детские группы" },
    { id: "all", label: "Все направления" },
  ],
};
