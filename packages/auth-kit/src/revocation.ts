import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

type RevocationFile = {
  /** sid -> 这条作废记录的过期时间（秒） */
  sids: Record<string, number>;
  /** sub -> 这个时间点及之前登录的会话全部作废 */
  subs: Record<string, number>;
};

/**
 * 记下已经退出的会话。Cookie 本身是签名数据，服务端不存会话，
 * 所以 Keycloak 通知退出后，要把对应的 sid 或用户记下来，之后的请求据此拒绝。
 * 记录写在本地文件里，进程重启后仍然有效。
 */
export class SessionRevocation {
  private data: RevocationFile = { sids: {}, subs: {} };

  constructor(
    private readonly file: string,
    private readonly ttlSeconds: number,
  ) {
    this.load();
  }

  revokeSid(sid: string) {
    if (!sid) {
      return;
    }
    this.data.sids[sid] = this.deadline();
    this.save();
  }

  /** 没有 sid 时，作废这个人在此刻之前建立的全部会话。 */
  revokeSubject(sub: string) {
    if (!sub) {
      return;
    }
    this.data.subs[sub] = Math.floor(Date.now() / 1000);
    this.save();
  }

  isRevoked(session: { sid?: string; sub: string; loggedInAt?: number }) {
    this.prune();
    if (session.sid && this.data.sids[session.sid]) {
      return true;
    }
    const revokedAt = this.data.subs[session.sub];
    return typeof revokedAt === "number" && (session.loggedInAt ?? 0) <= revokedAt;
  }

  private deadline() {
    return Math.floor(Date.now() / 1000) + this.ttlSeconds;
  }

  private load() {
    try {
      const parsed = JSON.parse(readFileSync(this.file, "utf8")) as RevocationFile;
      this.data = { sids: parsed.sids ?? {}, subs: parsed.subs ?? {} };
    } catch {
      this.data = { sids: {}, subs: {} };
    }
  }

  private prune() {
    const now = Math.floor(Date.now() / 1000);
    let changed = false;
    for (const [sid, exp] of Object.entries(this.data.sids)) {
      if (exp < now) {
        delete this.data.sids[sid];
        changed = true;
      }
    }
    for (const [sub, at] of Object.entries(this.data.subs)) {
      if (at + this.ttlSeconds < now) {
        delete this.data.subs[sub];
        changed = true;
      }
    }
    if (changed) {
      this.save();
    }
  }

  private save() {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(this.data));
  }
}
