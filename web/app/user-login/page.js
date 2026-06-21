import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="site-boxeo min-vh-100 d-flex align-items-center justify-content-center">Загрузка…</div>}>
      <LoginForm />
    </Suspense>
  );
}
