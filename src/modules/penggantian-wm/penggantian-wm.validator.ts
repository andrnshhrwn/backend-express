import { z } from "zod";

const kondisiWmLama = z.enum([
  "normal",
  "macet",
  "kaca_pecah",
  "berembun_parah",
  "bodi_korosi",
]);

const nullableString = z.preprocess(
  (value) => {
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed === "" ? null : trimmed;
    }

    return value;
  },
  z.string().max(50).nullable().optional(),
);

const nullableNumber = z.preprocess(
  (value) => {
    if (value === "") return null;

    if (typeof value === "string") {
      return Number(value);
    }

    return value;
  },
  z.number().int().nonnegative().nullable().optional(),
);

const defaultNumber = z.preprocess(
  (value) => {
    if (value === "" || value === undefined) return undefined;

    if (typeof value === "string") {
      return Number(value);
    }

    return value;
  },
  z.number().int().nonnegative().default(0),
);

const optionalNumber = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return undefined;

    if (typeof value === "string") {
      return Number(value);
    }

    return value;
  },
  z.number().int().nonnegative().optional(),
);

/**
 * Koordinat GPS dari multipart/form-data.
 *
 * Field boleh tidak dikirim karena GPS bersifat opsional.
 * Jika dikirim, nilainya harus valid.
 */
const optionalLatitude = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return undefined;

    if (typeof value === "string") return Number(value);

    return value;
  },
  z.number().finite().min(-90).max(90).optional(),
);

const optionalLongitude = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return undefined;

    if (typeof value === "string") return Number(value);

    return value;
  },
  z.number().finite().min(-180).max(180).optional(),
);

const optionalAccuracy = z.preprocess(
  (value) => {
    if (value === undefined || value === "") return undefined;

    if (typeof value === "string") return Number(value);

    return value;
  },
  z.number().finite().nonnegative().optional(),
);

export const penugasanIdSchema = z.object({
  id_penugasan: z.uuid("ID penugasan tidak valid."),
});

export const penggantianWmIdSchema = z.object({
  id: z.uuid("ID penggantian WM tidak valid."),
});

export const submitDataWmLamaSchema = z
  .object({
    no_seri_wm_lama: nullableString,

    stand_wm_lama: nullableNumber,

    kondisi_fisik_wm_lama: kondisiWmLama,
  })
  .strict();

export const selesaikanPenggantianWmSchema = z
  .object({
    id_merk: z.uuid("ID merek WM tidak valid."),

    no_seri_wm_baru: z.string().trim().min(1).max(50),

    stand_awal_wm_baru: defaultNumber,

    tgl_penggantian: z.coerce.date(),

    // GPS opsional
    latitude: optionalLatitude,

    longitude: optionalLongitude,

    accuracy: optionalAccuracy,
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasLatitude = data.latitude !== undefined;
    const hasLongitude = data.longitude !== undefined;
    const hasAccuracy = data.accuracy !== undefined;

    const hasAnyGps = hasLatitude || hasLongitude || hasAccuracy;
    const hasAllGps = hasLatitude && hasLongitude && hasAccuracy;

    if (hasAnyGps && !hasAllGps) {
      ctx.addIssue({
        code: "custom",
        message:
          "Data GPS harus dikirim lengkap: latitude, longitude, dan accuracy.",
        path: ["latitude"],
      });
    }
  });

export const perbaikiPenggantianWmSchema = z
  .object({
    no_seri_wm_lama: nullableString,

    stand_wm_lama: nullableNumber,

    kondisi_fisik_wm_lama: kondisiWmLama.optional(),

    no_seri_wm_baru: z.string().trim().min(1).max(50).optional(),

    stand_awal_wm_baru: optionalNumber,

    tgl_penggantian: z.coerce.date().optional(),
  })
  .strict();

export const listPenggantianWmQuerySchema = z.object({
  id_penugasan: z.uuid().optional(),

  status_validasi: z
    .enum(["menunggu", "disetujui", "ditolak"])
    .optional(),

  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type SubmitDataWmLamaInput = z.infer<
  typeof submitDataWmLamaSchema
>;

export type SelesaikanPenggantianWmInput = z.infer<
  typeof selesaikanPenggantianWmSchema
>;

export type PerbaikiPenggantianWmInput = z.infer<
  typeof perbaikiPenggantianWmSchema
>;

export type ListPenggantianWmQuery = z.infer<
  typeof listPenggantianWmQuerySchema
>;