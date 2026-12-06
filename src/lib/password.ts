// 회원 비밀번호 규칙 (lftall-api #69 · auth/Password.java 와 같게): 8~72자 + 영문 · 숫자 · 특수문자 모두.
// 가입 · 비밀번호 재설정 화면이 같이 씁니다. 서버도 같은 검사를 해서 틀리면 400 VALIDATION_FAILED (fields.password).

export const PASSWORD_HINT = "8~72자, 영문 · 숫자 · 특수문자를 모두 넣어 주세요";

/** 규칙에 맞으면 null, 아니면 무엇이 틀렸는지 — 화면 문구는 messages auth.pwLength · auth.pwMix (L-3a #139) */
export function passwordIssue(pw: string): "length" | "mix" | null {
  if (pw.length < 8 || pw.length > 72) return "length";
  const letter = /[A-Za-z]/.test(pw);
  const digit = /[0-9]/.test(pw);
  // 공백 · 한글 같은 글자는 특수문자로 안 침 (!@#$%^&* 같은 기호만)
  const special = /[^A-Za-z0-9\s\p{L}\p{N}]/u.test(pw);
  if (!letter || !digit || !special) return "mix";
  return null;
}

/** 규칙에 맞으면 null, 아니면 화면에 보일 한국어 문구 */
export function passwordProblem(pw: string): string | null {
  const k = passwordIssue(pw);
  return k === "length" ? "8~72자로 정해 주세요" : k === "mix" ? "영문 · 숫자 · 특수문자를 모두 넣어 주세요" : null;
}
