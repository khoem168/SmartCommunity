import { apiFetch } from "./api";
import { compressImageFile } from "../utils/imageCompress";

export const fetchProfileRequest = () => apiFetch("/profile");

export const updateBasicProfileRequest = (payload) =>
  apiFetch("/auth/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const createProfileItemRequest = (resource, payload) =>
  apiFetch(`/profile/${resource}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateProfileItemRequest = (resource, itemId, payload) =>
  apiFetch(`/profile/${resource}/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export const deleteProfileItemRequest = (resource, itemId) =>
  apiFetch(`/profile/${resource}/${itemId}`, { method: "DELETE" });

const uploadImage = async (path, file, maxSize = 512) => {
  const readyFile = await compressImageFile(file, { maxSize, quality: 0.86 });
  const body = new FormData();
  body.append("image", readyFile);
  return apiFetch(path, { method: "POST", body });
};

export const uploadAvatarRequest = (file) =>
  uploadImage("/profile/avatar", file, 512);

export const uploadProjectImageRequest = (file) =>
  uploadImage("/profile/project-image", file, 1280);
