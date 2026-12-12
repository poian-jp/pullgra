const messages: Record<string, string> = {
  gh_not_installed: "GitHub CLI（gh）が見つかりません",
  gh_not_logged_in: "GitHub CLI にログインしていません",
  gh_consent_required: "GitHub CLI の利用に同意してください",
  github_request_failed: "GitHub との通信に失敗しました",
  provider_not_implemented: "このサービスにはまだ対応していません",
  invalid_request: "入力内容を確認してください",
};

export function messageFor(code: string): string {
  return messages[code] ?? "処理に失敗しました";
}

export function commandErrorCode(error: unknown): string | null {
  return errorCode(error);
}

export function commandErrorMessage(error: unknown): string {
  const code = errorCode(error);
  return code ? messageFor(code) : messageFor("unknown");
}

function errorCode(error: unknown): string | null {
  if (typeof error === "string") {
    const parsed = parseJson(error);
    if (parsed !== null) {
      return errorCode(parsed);
    }
    return codeIfKnown(error);
  }
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = error.code;
    return typeof code === "string" ? codeIfKnown(code) : null;
  }
  return null;
}

function codeIfKnown(code: string): string | null {
  return code in messages ? code : null;
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}
