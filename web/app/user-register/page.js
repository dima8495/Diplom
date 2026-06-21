import { Suspense } from "react";
import RegisterForm from "@/components/RegisterForm";

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="site-boxeo min-vh-100 d-flex align-items-center justify-content-center">Загрузка…</div>}>
      <RegisterForm />
    </Suspense>
  );
}
