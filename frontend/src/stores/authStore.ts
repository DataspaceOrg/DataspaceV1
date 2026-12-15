import type { LoginResponse, PublicUser } from "../services/userService";

type AuthStoreState = {
  sessionToken: string;
  user: PublicUser;
  expiresAt: string;
};

// TODO: Add Implementation for Listeners for subscribed components. On logout or session expire
// it will refresh the components to attempt and fetch from the backend. 
let session: AuthStoreState | null = null;

export function setSession(data: LoginResponse): void {
  session = {
    sessionToken: data.access_token,
    user: data.user,
    expiresAt: data.expires_at,
  };
  console.log("SESSION CREATED: ", session);
}

export function getSession(): Readonly<AuthStoreState> | null {
  if (session && Date.parse(session.expiresAt) > Date.now()) {
    return session;
  }
  console.log("SESSION FETCHED: ", session);
  return null;
}

export function clearSession(): void {
  session = null;
  console.log("SESSION CLEARED: session = ", session);
}