// Built-in text, Korean and English: the `fileUpload` section of `Messages` (locale/messages.ts).
import type { MessageSection } from "../locale/messages.js";
import { plural } from "../locale/text.js";
import { formatBytes } from "./files.js";

export const fileUploadMessages: MessageSection<"fileUpload"> = {
  name: "fileUpload",
  ko: {
    dropzone: "파일을 끌어 놓거나 눌러서 고르세요",
    type: (f) => `${f.name}: 받을 수 없는 형식입니다.`,
    size: (f, max) => `${f.name}: ${formatBytes(max)}보다 큽니다.`,
    count: (f, max) => `${f.name}: 최대 ${max}개까지 올릴 수 있습니다.`,
    remove: (f) => `${f.name} 삭제`,
    progress: (f) => `${f.name} 업로드`,
  },
  en: {
    dropzone: "Drop files here or click to browse",
    type: (f) => `${f.name}: This file type isn't accepted.`,
    size: (f, max) => `${f.name}: Larger than ${formatBytes(max)}.`,
    count: (f, max) => `${f.name}: You can upload up to ${max} ${plural(max, "file", "files")}.`,
    remove: (f) => `Remove ${f.name}`,
    progress: (f) => `Uploading ${f.name}`,
  },
};
