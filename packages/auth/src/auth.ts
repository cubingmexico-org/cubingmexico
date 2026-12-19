import { betterAuth, type BetterAuthOptions } from "better-auth";
import { createAuthMiddleware, isAPIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { customSession, genericOAuth } from "better-auth/plugins";
import { SESSION_HINT_COOKIE, SESSION_HINT_MAX_AGE } from "./session-hint";
import { wcaFetch, wcaUrl } from "@workspace/wca";
import {
  tokensFromWcaResponse,
  trustedOriginsFromEnv,
  userFromWcaProfile,
  wcaAccountSubject,
  wcaIdFromUser,
  type WCAProfile,
  type WCATokenResponse,
} from "./wca-profile";

const cookieDomain = process.env.AUTH_COOKIE_DOMAIN?.trim() || undefined;

const options = {
  advanced: {
    crossSubDomainCookies: {
      enabled: Boolean(cookieDomain),
      domain: cookieDomain,
    },
  },
  trustedOrigins: trustedOriginsFromEnv(),
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      const setHint = (present: boolean) =>
        ctx.setCookie(SESSION_HINT_COOKIE, present ? "1" : "", {
          ...ctx.context.authCookies.sessionToken.attributes,
          httpOnly: false,
          maxAge: present ? SESSION_HINT_MAX_AGE : 0,
        });

      if (ctx.path === "/sign-out") {
        setHint(false);
      } else if (ctx.path === "/get-session") {
        const returned = ctx.context.returned;
        if (!isAPIError(returned)) setHint(Boolean(returned));
      } else if (ctx.context.newSession) {
        setHint(true);
      }
    }),
  },
  user: {
    additionalFields: {
      wcaId: {
        type: "string",
        required: false,
        returned: true,
        input: false,
      },
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 2 * 60 * 60,
      strategy: "jwe" as const,
      refreshCache: true,
      version: "4",
    },
  },
  account: {
    storeStateStrategy: "cookie" as const,
    storeAccountCookie: true,
    accountLinking: {
      enabled: true,
      trustedProviders: ["wca"],
    },
  },
  plugins: [
    genericOAuth({
      config: [
        {
          providerId: "wca",
          clientId: process.env.WCA_CLIENT_ID || "",
          clientSecret: process.env.WCA_CLIENT_SECRET || "",
          redirectURI: `${process.env.BETTER_AUTH_URL}/api/auth/callback/wca`,
          // Explicit endpoints instead of discovery, which better-auth 1.7 fetches at startup.
          authorizationUrl: wcaUrl("/oauth/authorize"),
          tokenUrl: wcaUrl("/oauth/token"),
          userInfoUrl: wcaUrl("/api/v0/me"),
          scopes: ["public", "manage_competitions"],
          getToken: async ({ code, redirectURI, codeVerifier }) => {
            const response = await wcaFetch("/oauth/token", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                grant_type: "authorization_code",
                client_id: process.env.WCA_CLIENT_ID,
                client_secret: process.env.WCA_CLIENT_SECRET,
                code: code,
                redirect_uri: redirectURI,
                code_verifier: codeVerifier,
              }),
            });

            if (!response.ok) {
              const errorText = await response.text();
              console.error("WCA Token Error:", errorText);
              throw new Error("Failed to retrieve WCA token");
            }

            return tokensFromWcaResponse(
              (await response.json()) as WCATokenResponse,
            );
          },
          getUserInfo: async ({ accessToken }) => {
            const response = await wcaFetch("/api/v0/me", {
              headers: {
                Authorization: `Bearer ${accessToken}`,
              },
            });

            if (!response.ok) {
              const errorText = await response.text();
              console.error("WCA Profile Error:", response.status, errorText);
              throw new Error("Failed to retrieve WCA profile");
            }

            const profile = (await response.json()) as WCAProfile;
            return { ...profile, id: profile.me.id, emailVerified: true };
          },
          // The WCA's /me has no OIDC `sub`; keep the identity the account always had.
          accountSubject: ({ profile }) =>
            wcaAccountSubject(profile as unknown as WCAProfile),
          mapProfileToUser: (profile) =>
            userFromWcaProfile(profile as unknown as WCAProfile),
        },
      ],
    }),
  ],
} satisfies BetterAuthOptions;

export const auth = betterAuth({
  ...options,
  plugins: [
    ...(options.plugins ?? []),
    customSession(async ({ user, session }) => {
      return {
        user: {
          ...user,
          wcaId: wcaIdFromUser(user),
        },
        session,
      };
    }, options),
    nextCookies(),
  ],
});
