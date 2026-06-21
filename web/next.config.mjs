import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: __dirname,
  turbopack: {
    root: __dirname,
  },
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/admin.html", destination: "/admin", permanent: true },
      { source: "/cabinet.html", destination: "/cabinet", permanent: true },
      { source: "/profile.html", destination: "/profile", permanent: true },
      { source: "/user-login.html", destination: "/user-login", permanent: true },
      { source: "/user-register.html", destination: "/user-register", permanent: true },
      { source: "/user-auth.html", destination: "/user-login", permanent: true },
      { source: "/login.html", destination: "/user-login", permanent: true },
    ];
  },
};

export default nextConfig;
