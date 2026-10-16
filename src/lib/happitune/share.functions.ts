import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const publishSchema = z.object({
  token: z.string().min(16).max(64),
  secret: z.string().min(16).max(128),
  payload: z.unknown(),
});

const revokeSchema = z.object({
  token: z.string().min(16).max(64),
  secret: z.string().min(16).max(128),
});

const readSchema = z.object({ token: z.string().min(16).max(64) });

/** Durata massima di una condivisione: 48 ore. */
export const SHARE_DURATION_MS = 48 * 60 * 60 * 1000;

export const publishSnapshot = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => publishSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const expiresAt = new Date(Date.now() + SHARE_DURATION_MS).toISOString();

    const { data: existing } = await supabaseAdmin
      .from("shared_snapshots")
      .select("token, manage_secret")
      .eq("token", data.token)
      .maybeSingle();

    if (existing && existing.manage_secret !== data.secret) {
      throw new Error("Token non disponibile");
    }

    const { error } = await supabaseAdmin.from("shared_snapshots").upsert(
      {
        token: data.token,
        manage_secret: data.secret,
        payload: data.payload as never,
        expires_at: expiresAt,
        revoked: false,
      },
      { onConflict: "token" },
    );
    if (error) throw new Error("Impossibile pubblicare i dati condivisi");
    return { expiresAt };
  });

export const revokeSnapshot = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => revokeSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("shared_snapshots")
      .delete()
      .eq("token", data.token)
      .eq("manage_secret", data.secret);
    if (error) throw new Error("Impossibile revocare la condivisione");
    return { ok: true };
  });

export const readSnapshot = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => readSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("shared_snapshots")
      .select("payload, expires_at, revoked")
      .eq("token", data.token)
      .maybeSingle();
    if (error) throw new Error("Impossibile leggere i dati condivisi");
    if (!row || row.revoked || new Date(row.expires_at).getTime() <= Date.now()) {
      return { status: "unavailable" as const, payload: null, expiresAt: null };
    }
    return { status: "ok" as const, payload: row.payload, expiresAt: row.expires_at };
  });
