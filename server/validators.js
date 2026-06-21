const { PAYMENT_METHODS, WEEKDAYS } = require("./constants");

const PHONE_RE = /^\+?[0-9\s()-]{10,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fieldErrors(checks) {
  const errors = {};
  for (const [key, ok, message] of checks) {
    if (!ok) errors[key] = message;
  }
  return errors;
}

function validateApplication(body) {
  const fullName = String(body.fullName || "").trim();
  const phone = String(body.phone || "").trim();
  const email = String(body.email || "").trim();
  const trainingTitle = String(body.trainingTitle || "").trim();
  const paymentMethod = String(body.paymentMethod || "").trim().toLowerCase();
  const consent = Boolean(body.consent);

  const errors = fieldErrors([
    ["fullName", fullName.length >= 2, "Введите имя и фамилию."],
    ["phone", PHONE_RE.test(phone), "Введите корректный номер телефона."],
    ["email", EMAIL_RE.test(email), "Введите корректный email."],
    ["trainingTitle", trainingTitle.length >= 3, "Выберите тренировку."],
    ["consent", consent, "Подтвердите согласие на обработку данных."],
    ["paymentMethod", PAYMENT_METHODS.has(paymentMethod), "Выберите способ оплаты."],
  ]);

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { fullName, phone, email, trainingTitle, consent, paymentMethod },
  };
}

function validateUserRegistration(body) {
  const fullName = String(body.fullName || "").trim();
  const phone = String(body.phone || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "").trim();

  const errors = fieldErrors([
    ["fullName", fullName.length >= 2, "Введите имя и фамилию."],
    ["phone", PHONE_RE.test(phone), "Введите корректный номер телефона."],
    ["email", EMAIL_RE.test(email), "Введите корректный email."],
    ["password", password.length >= 6, "Пароль должен быть не короче 6 символов."],
  ]);

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { fullName, phone, email, password },
  };
}

function validateScheduleItem(body) {
  const trainingTitle = String(body.training_title || body.trainingTitle || "").trim();
  const coachName = String(body.coach_name || body.coachName || "").trim();
  const weekday = String(body.weekday || "").trim();
  const startTime = String(body.start_time || body.startTime || "").trim();

  const errors = fieldErrors([
    ["training_title", trainingTitle.length >= 3, "Укажите тренировку."],
    ["coach_name", coachName.length >= 2, "Укажите тренера."],
    ["weekday", WEEKDAYS.includes(weekday), "Выберите день недели."],
    ["start_time", startTime.length >= 3, "Укажите время."],
  ]);

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    normalized: { trainingTitle, coachName, weekday, startTime },
  };
}

module.exports = { validateApplication, validateUserRegistration, validateScheduleItem };
