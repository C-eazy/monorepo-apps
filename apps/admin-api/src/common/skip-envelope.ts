import { SetMetadata } from "@nestjs/common";

export const SKIP_ENVELOPE = "skip-envelope";

/** 文件下载等接口跳过统一 JSON 信封，直接写响应。 */
export const SkipEnvelope = () => SetMetadata(SKIP_ENVELOPE, true);
