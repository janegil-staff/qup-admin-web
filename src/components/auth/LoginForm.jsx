// src/components/auth/LoginForm.jsx
"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, safeNext } from "@/lib/api";
import { Alert, Button, Field, Input } from "../ui";

export function LoginForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(params.get("expired") ? "Your session ended. Please sign in again." : "");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/login", { method: "POST", body: { email: email.trim(), password } });
      window.location.assign(safeNext(params.get("next")));
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Alert>{error}</Alert>
      <Field label="Email">
        <Input type="email" name="email" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password">
        <Input type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Button type="submit" className="w-full" loading={loading} disabled={!email.trim() || !password}>
        Sign in
      </Button>
    </form>
  );
}
