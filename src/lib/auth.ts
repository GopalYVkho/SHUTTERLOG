import { getServerSession, type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { getMysqlPool, isMySQLEnabled } from "./mysql";

export function getGoogleCreds(): { clientId: string; clientSecret: string } | null {
  const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID || "").trim();
  const clientSecret = (
    process.env.GOOGLE_CLIENT_SECRET ||
    process.env.AUTH_GOOGLE_SECRET ||
    ""
  ).trim();

  if (
    !clientId ||
    !clientSecret ||
    clientId.includes("your_google_") ||
    clientSecret.includes("your_google_")
  ) {
    return null;
  }
  return { clientId, clientSecret };
}

export function isGoogleAuthConfigured(): boolean {
  return getGoogleCreds() !== null;
}

const googleCreds = getGoogleCreds();
const useSecureCookies =
  Boolean(process.env.VERCEL) ||
  (process.env.NEXTAUTH_URL || "").startsWith("https://");
const cookiePrefix = useSecureCookies ? "__Secure-" : "";

export const authOptions: NextAuthOptions = {
  secret:
    process.env.NEXTAUTH_SECRET ||
    process.env.AUTH_SECRET ||
    "dev-only-fallback-secret-change-in-production",
  useSecureCookies,
  session: {
    strategy: "jwt",
  },
  cookies: {
    pkceCodeVerifier: {
      name: `${cookiePrefix}next-auth.pkce.code_verifier`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
        maxAge: 60 * 15,
      },
    },
    state: {
      name: `${cookiePrefix}next-auth.state`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
        maxAge: 60 * 15,
      },
    },
    callbackUrl: {
      name: `${cookiePrefix}next-auth.callback-url`,
      options: {
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
      },
    },
  },
  providers: googleCreds
    ? [
        GoogleProvider({
          clientId: googleCreds.clientId,
          clientSecret: googleCreds.clientSecret,
          // Raise NextAuth v4's default 3500ms timeout to prevent Vercel cold-start OAuthCallback errors
          httpOptions: {
            timeout: 10000,
          },
          authorization: {
            params: {
              prompt: "select_account",
            },
          },
        }),
      ]
    : [],
  logger: {
    error(code, metadata) {
      console.error("[NextAuth Error]", code, metadata);
    },
  },
  callbacks: {
    async signIn({ user }) {
      // Save/update Google user in MySQL when MySQL is enabled
      if (isMySQLEnabled() && user?.id && user?.email) {
        try {
          const pool = await getMysqlPool();
          await pool.query(
            `INSERT INTO users (id, email, name, image)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               email = VALUES(email),
               name = VALUES(name),
               image = VALUES(image),
               last_login_at = CURRENT_TIMESTAMP(3)`,
            [user.id, user.email, user.name ?? null, user.image ?? null]
          );
        } catch {
          // Do not block sign-in if optional user upsert fails
        }
      }
      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
};

/**
 * Returns the signed-in Google user ID, or "guest" when browsing without sign-in.
 */
export async function getCurrentUserId(): Promise<string> {
  if (!isGoogleAuthConfigured()) return "guest";
  try {
    const session = await getServerSession(authOptions);
    return session?.user?.id || "guest";
  } catch {
    return "guest";
  }
}

