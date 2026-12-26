"use server";
import { redirect } from "next/navigation";
import { client, callback } from "@/lib/auth";

export async function authenticate(_: string, form: FormData) {
  const read = (field: string) => String(form.get(field) ?? "");
  const action = read("action"),
    email = read("email").trim(),
    password = read("password");
  const failed =
    "Couldn’t connect. Check your connection and Dayloop configuration.";
  if (
    action !== "change" &&
    (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254)
  )
    return "Enter a valid email address.";
  if (action !== "recover" && (!password || password.length > 128))
    return "Enter your password (up to 128 characters).";
  if (action === "change" || action === "register") {
    if (password.length < 10) return "Use at least 10 characters.";
    if (password !== read("repeat")) return "The passwords don’t match.";
  }
  try {
    const { auth } = await client(true);
    if (action === "login") {
      const { error } = await auth.signInWithPassword({ email, password });
      if (error)
        return error.status === 429
          ? "Too many attempts. Please wait before trying again."
          : "Check your email and password, and confirm your email before signing in.";
    } else if (action === "register") {
      const name = read("name").trim();
      const interest = read("interest");
      if (
        !name ||
        name.length > 80 ||
        !["customer", "business"].includes(interest)
      )
        return "Enter your name and select a profile.";
      // Preferences only. Do not derive shop permissions from editable metadata.
      const { data, error } = await auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: callback,
          data: { display_name: name, interest },
        },
      });
      if (error)
        return error.status === 429
          ? "Email limit reached. Please wait before trying again."
          : "Sign-up failed. Check your details or use password recovery.";
      if (!data.session)
        return "Check your email for a confirmation link. If you already registered, sign in or reset your password.";
    } else if (action === "recover") {
      const { error } = await auth.resetPasswordForEmail(email, {
        redirectTo: callback,
      });
      if (error)
        return "Couldn’t request a recovery link. Please try again later.";
      return "If this account exists, open the link in this browser. Go to Account → Account settings → Password and security to set a new password.";
    } else if (action === "change") {
      if (!(await auth.getUser()).data.user)
        return "Your session expired. Sign in again.";
      const { error } = await auth.updateUser({ password });
      return error
        ? "Couldn’t update the password. Try a different password or request a fresh recovery link."
        : "Password updated.";
    } else return "Invalid request.";
  } catch {
    return failed;
  }
  redirect("/account");
}
export async function logout() {
  const { auth } = await client(true);
  const { error } = await auth.signOut({ scope: "local" });
  if (error) redirect("/account?error=logout");
  redirect("/sign-in");
}

export async function signInWithGoogle() {
  let destination = "/sign-in?error=google";

  try {
    const { auth } = await client(true);

    const { data, error } = await auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callback,
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (!error && data.url) {
      destination = data.url;
    }
  } catch {
    destination = "/sign-in?error=google";
  }

  redirect(destination);
}
