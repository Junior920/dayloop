"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { signInWithGoogle } from "@/app/auth/actions";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.7 6.1-14.8z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.7l-6.6-5a12.2 12.2 0 0 1-18.2-6.4H6v5.2A20 20 0 0 0 24 44z"
      />
      <path
        fill="#FBBC05"
        d="M12.7 27.9a12 12 0 0 1 0-7.8v-5.2H6a20 20 0 0 0 0 18.2z"
      />
      <path
        fill="#EA4335"
        d="M24 12c3 0 5.6 1 7.7 3l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 6 14.9l6.7 5.2A12 12 0 0 1 24 12z"
      />
    </svg>
  );
}

function GoogleButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      className="dl-google-button"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? (
        <LoaderCircle
          size={20}
          className="dl-auth-spinner"
          aria-hidden="true"
        />
      ) : (
        <GoogleIcon />
      )}

      <span>
        {pending ? "Connecting to Google..." : "Continue with Google"}
      </span>
    </button>
  );
}

export default function GoogleAuth() {
  return (
    <div className="dl-social-auth">
      <form action={signInWithGoogle}>
        <GoogleButton />
      </form>

      <div className="dl-auth-divider">
        <span />
        <small>or continue with email</small>
        <span />
      </div>
    </div>
  );
}