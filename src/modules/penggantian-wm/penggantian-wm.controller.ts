
import type { Request, Response, NextFunction } from "express";

import { AppError } from "../../shared/errors/app-error.js";
import { success } from "../../shared/http/response.js";

import { penggantianWmService } from "./penggantian-wm.service.js";

import type {
  SubmitDataWmLamaInput,
  SelesaikanPenggantianWmInput,
  PerbaikiPenggantianWmInput,
  ListPenggantianWmQuery,
} from "./penggantian-wm.validator.js";

// =====================================================
// TIPE FILE HASIL UPLOAD SUPABASE
// =====================================================

interface UploadedStorageFile {
  fieldname: string;
  path: string;
  publicUrl: string | null;
  contentType: string;
  size: number;
}

type RequestWithUploadedStorageFiles = Request & {
  uploadedStorageFiles?: UploadedStorageFile[];
};

// =====================================================
// HELPER
// =====================================================

function getParamId(req: Request, key: string, message: string): string {
  const id = req.params[key];

  if (typeof id !== "string") {
    throw new AppError(400, "INVALID_ID", message);
  }

  return id;
}

function getUploadedStoragePath(
  req: Request,
  fieldname: string,
): string | undefined {
  const uploadedFiles = (
    req as RequestWithUploadedStorageFiles
  ).uploadedStorageFiles ?? [];

  return uploadedFiles.find(
    (file) => file.fieldname === fieldname,
  )?.path;
}

function getUploadedStoragePaths(req: Request) {
  return {
    fotoWmLama: getUploadedStoragePath(req, "foto_wm_lama"),
    fotoWmBaru: getUploadedStoragePath(req, "foto_wm_baru"),
  };
}

function hasPerbaikanData(input: PerbaikiPenggantianWmInput): boolean {
  return Object.values(input).some((value) => value !== undefined);
}

function ensureUploadedStoragePath(
  path: string | undefined,
  fieldname: string,
): string {
  if (!path) {
    throw new AppError(
      500,
      "SUPABASE_UPLOAD_RESULT_NOT_FOUND",
      `Hasil upload Supabase untuk ${fieldname} tidak ditemukan. Periksa urutan middleware upload.`,
    );
  }

  return path;
}

// =====================================================
// CONTROLLER
// =====================================================

export const penggantianWmController = {
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new AppError(401, "UNAUTHORIZED", "Autentikasi diperlukan.");
      }

      const filters = res.locals.validatedQuery as ListPenggantianWmQuery;

      const result = await penggantianWmService.getAll(filters, req.user);

      return success(res, 200, {
        message: "Daftar BAP berhasil diambil.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  async getStok(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new AppError(401, "UNAUTHORIZED", "Autentikasi diperlukan.");
      }

      const result = await penggantianWmService.getStok(req.user);

      return success(res, 200, {
        message: "Ringkasan stok WM berhasil diambil.",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new AppError(401, "UNAUTHORIZED", "Autentikasi diperlukan.");
      }

      const id = getParamId(req, "id", "ID BAP tidak valid.");

      const data = await penggantianWmService.getById(id, req.user);

      return success(res, 200, {
        message: "Detail BAP berhasil diambil.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  // =====================================================
  // TAHAP 1: DATA WM LAMA
  // =====================================================

  async submitDataWmLama(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new AppError(401, "UNAUTHORIZED", "Autentikasi diperlukan.");
      }

      const idPenugasan = getParamId(
        req,
        "id_penugasan",
        "ID penugasan tidak valid.",
      );

      if (!req.file) {
        throw new AppError(
          400,
          "FOTO_WM_LAMA_REQUIRED",
          "Foto WM lama wajib diunggah.",
        );
      }

      const pathImageWmLama = ensureUploadedStoragePath(
        getUploadedStoragePath(req, "foto_wm_lama"),
        "foto_wm_lama",
      );

      const input = req.body as SubmitDataWmLamaInput;

      const data = await penggantianWmService.submitDataWmLama(
        idPenugasan,
        input,
        pathImageWmLama,
        req.user.id_user,
      );

      return success(res, 201, {
        message:
          "Data WM lama berhasil dikonfirmasi. SPK berubah menjadi proses.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  // =====================================================
  // TAHAP 2: SELESAIKAN PEMASANGAN WM BARU
  // =====================================================

  async selesaikan(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new AppError(401, "UNAUTHORIZED", "Autentikasi diperlukan.");
      }

      const idPenggantian = getParamId(req, "id", "ID BAP tidak valid.");

      if (!req.file) {
        throw new AppError(
          400,
          "FOTO_WM_BARU_REQUIRED",
          "Foto WM baru wajib diunggah.",
        );
      }

      const pathImageWmBaru = ensureUploadedStoragePath(
        getUploadedStoragePath(req, "foto_wm_baru"),
        "foto_wm_baru",
      );

      const input = req.body as SelesaikanPenggantianWmInput;

      const data = await penggantianWmService.selesaikan(
        idPenggantian,
        input,
        pathImageWmBaru,
        req.user.id_user,
      );

      return success(res, 200, {
        message:
          "Pekerjaan berhasil diselesaikan. BAP menunggu validasi Admin Pusat.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },

  // =====================================================
  // PERBAIKAN DAN PENGAJUAN ULANG BAP
  // =====================================================

  async perbaiki(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        throw new AppError(401, "UNAUTHORIZED", "Autentikasi diperlukan.");
      }

      const idPenggantian = getParamId(req, "id", "ID BAP tidak valid.");

      const {
        fotoWmLama,
        fotoWmBaru,
      } = getUploadedStoragePaths(req);

      const input = req.body as PerbaikiPenggantianWmInput;

      if (!hasPerbaikanData(input) && !fotoWmLama && !fotoWmBaru) {
        throw new AppError(
          400,
          "PERBAIKAN_KOSONG",
          "Kirim minimal satu perubahan data atau foto untuk memperbaiki BAP.",
        );
      }

      const data = await penggantianWmService.perbaiki(
        idPenggantian,
        input,
        fotoWmLama,
        fotoWmBaru,
        req.user.id_user,
      );

      return success(res, 200, {
        message:
          "Perbaikan BAP berhasil disimpan dan diajukan kembali untuk validasi Admin Pusat.",
        data,
      });
    } catch (error) {
      next(error);
    }
  },
};
