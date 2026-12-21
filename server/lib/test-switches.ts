/**
 * Two settings exist only so the production build can be tested on a developer's own
 * machine: ALLOW_INSECURE_COOKIES=1 (sign-in over plain http://localhost) and
 * EMAIL_OUTBOX_FILE (emails written to a file instead of being sent).
 *
 * If either is left on by mistake on the real site it would weaken it, so in production
 * they are ignored whenever APP_BASE_URL is an https:// address, which every public
 * site has. The server says so in its log at start-up.
 */
function publicHttpsSite(): boolean {
  return process.env.NODE_ENV === "production" && /^https:\/\//i.test(process.env.APP_BASE_URL?.trim() ?? "");
}

export function insecureCookiesAllowed(): boolean {
  return process.env.ALLOW_INSECURE_COOKIES === "1" && !publicHttpsSite();
}

export function emailOutboxFile(): string | null {
  const file = process.env.EMAIL_OUTBOX_FILE;
  return file && !publicHttpsSite() ? file : null;
}

/** Start-up messages about test switches that are set, and whether they are being honoured. */
export function testSwitchWarnings(): string[] {
  const warnings: string[] = [];
  if (process.env.NODE_ENV !== "production") return warnings;
  if (process.env.ALLOW_INSECURE_COOKIES === "1") {
    warnings.push(
      insecureCookiesAllowed()
        ? "[ENV] ALLOW_INSECURE_COOKIES=1: sign-in cookies are not marked Secure. Only use this for local testing."
        : "[ENV] ALLOW_INSECURE_COOKIES=1 is IGNORED because APP_BASE_URL is an https:// site. Remove it from the settings.",
    );
  }
  if (process.env.EMAIL_OUTBOX_FILE) {
    warnings.push(
      emailOutboxFile()
        ? "[ENV] EMAIL_OUTBOX_FILE is set: emails are written to a file and NOT sent. Only use this for testing."
        : "[ENV] EMAIL_OUTBOX_FILE is IGNORED because APP_BASE_URL is an https:// site. Remove it from the settings.",
    );
  }
  return warnings;
}
