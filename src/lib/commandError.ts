const messages: Record<string, string> = {
  invalid_password: "パスワードが違います",
  password_too_short: "パスワードは8文字以上にしてください",
  password_mismatch: "パスワードが一致しません",
  vault_already_initialized: "トークンは登録済みです",
  vault_not_initialized: "トークンが登録されていません",
  vault_locked: "パスワードを確認してください",
  account_not_found: "トークンが登録されていません",
  github_unauthorized: "GitHub トークンが正しくありません",
  github_request_failed: "GitHub との通信に失敗しました。トークンに問題がないか確認してください",
  provider_not_implemented: "このサービスにはまだ対応していません",
  invalid_request: "入力内容を確認してください",
  saved: "保存しました",
};

export function messageFor(code: string): string {
  return messages[code] ?? "処理に失敗しました";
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
