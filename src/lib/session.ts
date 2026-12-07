import { jwtVerify } from "jose";
import { getJwtSecret } from "./config";

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

export async function verifySession(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return payload as unknown as SessionUser;
  } catch {
    return null;
  }
}
