import { getSupabaseClient } from "@/lib/supabase";

function formatSecret(secret) {
  return String(secret || "").replace(/\s/g, "").match(/.{1,4}/g)?.join(" ") || "";
}

async function getFactors() {
  const { data, error } = await getSupabaseClient().auth.mfa.listFactors();
  if (error) throw error;
  return data.all || [];
}

async function challengeForFactor(factor, management = false) {
  const { data, error } = await getSupabaseClient().auth.mfa.challenge({ factorId: factor.id });
  if (error) throw error;
  return {
    factorId: factor.id,
    challengeId: data.id,
    next_step: "verify",
    mfa_methods: [factor.factor_type === "phone" ? "sms" : "totp"],
    phone_hint: factor.phone || "",
    mfa_management_token: management ? "supabase-session" : undefined,
  };
}

async function pendingChallenge(management = false) {
  const supabase = getSupabaseClient();
  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError) throw assuranceError;
  if (assurance.currentLevel === "aal2" || assurance.nextLevel !== "aal2") return null;

  const factors = await getFactors();
  const factor = factors.find((item) => item.status === "verified");
  if (factor) return challengeForFactor(factor, management);

  return {
    next_step: "enroll",
    mfa_methods: ["totp"],
    mfa_management_token: management ? "supabase-session" : undefined,
  };
}

export async function loginWithMfa(email, password) {
  const { error } = await getSupabaseClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  const challenge = await pendingChallenge();
  return challenge ? { mfa_required: true, ...challenge } : { mfa_required: false };
}

export async function loginWithSocial(provider, returnTo) {
  const supabaseProvider = provider === "microsoft" ? "azure" : provider;
  const callback = new URL("/mfa", window.location.origin);
  if (returnTo && returnTo !== "/") callback.searchParams.set("returnTo", returnTo);

  const { error } = await getSupabaseClient().auth.signInWithOAuth({
    provider: supabaseProvider,
    options: { redirectTo: callback.href },
  });
  if (error) throw error;
}

export function loginWithGoogle(returnTo) {
  return loginWithSocial("google", returnTo);
}

export async function signInWithProvider(provider, returnTo) {
  return loginWithSocial(provider, returnTo);
}

export async function signInToManageMfa(email, password) {
  const { error } = await getSupabaseClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return (await pendingChallenge(true)) || { next_step: "enroll", mfa_methods: ["totp"], mfa_management_token: "supabase-session" };
}

export async function resumeMfa() {
  const supabase = getSupabaseClient();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) return null;

  const challenge = await pendingChallenge();
  return challenge || { access_token: sessionData.session.access_token };
}

export function finishSignIn(_accessToken, returnTo) {
  window.location.assign(returnTo || "/");
}

export function mfaSession(challenge = {}) {
  const supabase = getSupabaseClient();
  let factorId = challenge.factorId || null;
  let challengeId = challenge.challengeId || null;
  let phoneFactorId = null;
  let initialSignInCodeReused = false;

  const beginChallenge = async (targetFactorId = factorId) => {
    if (!targetFactorId) throw new Error("Set up an authenticator before verifying a code.");
    const { data, error } = await supabase.auth.mfa.challenge({ factorId: targetFactorId });
    if (error) throw error;
    factorId = targetFactorId;
    challengeId = data.id;
    return data;
  };

  const verifyCode = async (code, targetFactorId = factorId, targetChallengeId = challengeId) => {
    if (!targetChallengeId) {
      const challengeData = await beginChallenge(targetFactorId);
      targetChallengeId = challengeData.id;
    }
    const { data, error } = await supabase.auth.mfa.verify({
      factorId: targetFactorId,
      challengeId: targetChallengeId,
      code,
    });
    if (error) throw error;
    challengeId = null;
    return { access_token: data.session?.access_token };
  };

  const findFactor = async (method) => {
    const factors = await getFactors();
    return factors.find((factor) => factor.factor_type === (method === "sms" ? "phone" : "totp") && factor.status === "verified");
  };

  return {
    verify: (code) => verifyCode(code),
    sendSignInCode: async () => {
      if (!factorId) throw new Error("No verified MFA factor is available.");
      if (challengeId && !initialSignInCodeReused) {
        initialSignInCodeReused = true;
        return { id: challengeId };
      }
      return beginChallenge();
    },
    setupAuthenticator: async () => {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "KistSx authenticator",
      });
      if (error) throw error;
      factorId = data.id;
      return {
        qr_code: data.totp.qr_code,
        secret_formatted: formatSecret(data.totp.secret),
      };
    },
    confirmAuthenticator: async (code) => {
      await beginChallenge();
      return verifyCode(code);
    },
    sendPhoneCode: async (phoneNumber) => {
      if (!phoneFactorId) {
        const { data, error } = await supabase.auth.mfa.enroll({
          factorType: "phone",
          phone: phoneNumber,
          friendlyName: "KistSx phone",
        });
        if (error) throw error;
        phoneFactorId = data.id;
      }
      return beginChallenge(phoneFactorId);
    },
    confirmPhone: async (code) => verifyCode(code, phoneFactorId, challengeId),
    status: async () => {
      const factors = await getFactors();
      const verified = factors.filter((factor) => factor.status === "verified");
      const phoneFactor = verified.find((factor) => factor.factor_type === "phone");
      return {
        methods: verified.map((factor) => factor.factor_type === "phone" ? "sms" : "totp"),
        phone_hint: phoneFactor?.phone || "",
      };
    },
    sendProofCode: async (method = "totp") => {
      const factor = await findFactor(method);
      if (!factor) throw new Error("No verified factor is available.");
      factorId = factor.id;
      return beginChallenge(factor.id);
    },
    removeMethod: async (method, code) => {
      const factor = await findFactor(method);
      if (!factor) throw new Error("No verified factor is available.");
      factorId = factor.id;
      const challengeData = challengeId ? { id: challengeId } : await beginChallenge(factor.id);
      await verifyCode(code, factor.id, challengeData.id);
      const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
      if (error) throw error;
      return true;
    },
    forgetDevices: async () => {
      throw new Error("Remembered-device management is not available in Supabase Auth.");
    },
  };
}
