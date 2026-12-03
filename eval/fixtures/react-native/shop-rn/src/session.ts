// The app's own login state. `onLogin` runs after the backend accepts the credentials.
let currentEmail: string | null = null;

export function getEmail(): string | null {
  return currentEmail;
}

export async function onLogin(email: string): Promise<void> {
  currentEmail = email;
}

export async function onLogout(): Promise<void> {
  currentEmail = null;
}
