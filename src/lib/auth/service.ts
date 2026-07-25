type AuthClient = {
  auth: {
    signInWithOtp(input: {
      email: string;
      options: { shouldCreateUser: boolean; emailRedirectTo?: string };
    }): Promise<{ error: unknown }>;
    verifyOtp(input: { email: string; token: string; type: "email" }): Promise<{ error: unknown }>;
    signOut(): Promise<{ error: unknown }>;
  };
};

type AuthFailure = {
  message?: string;
  status?: number;
};

function isTransientFailure(error: unknown) {
  const candidate = (error || {}) as AuthFailure;
  const message = candidate.message?.toLowerCase() || "";
  return (
    error instanceof TypeError ||
    [502, 503, 504].includes(candidate.status || 0) ||
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("timeout")
  );
}

async function requestOtp(
  client: AuthClient,
  email: string,
  emailRedirectTo?: string,
): Promise<{ error: unknown }> {
  try {
    return await client.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo },
    });
  } catch (error) {
    if (!isTransientFailure(error)) throw error;
    return client.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo },
    });
  }
}

export function createAuthService(client: AuthClient) {
  return {
    async requestEmailCode(email: string, emailRedirectTo?: string) {
      let result = await requestOtp(client, email, emailRedirectTo);
      if (result.error && isTransientFailure(result.error)) {
        result = await requestOtp(client, email, emailRedirectTo);
      }
      const { error } = result;
      if (error) throw error;
    },
    async verifyEmailCode(email: string, token: string) {
      const { error } = await client.auth.verifyOtp({ email, token, type: "email" });
      if (error) throw error;
    },
    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) throw error;
    },
  };
}
