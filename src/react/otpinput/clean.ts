// Pure (no React): a server action can clean a submitted code the same way the field does.

export type OtpInputType = "numeric" | "alphanumeric";

/** Full-width digits and letters (an IME's) become ASCII; anything else (spaces, "-", Hangul) is dropped. */
export const cleanOtp = (text: string, type: OtpInputType = "numeric") => {
  const t = text.normalize("NFKC");
  return type === "numeric" ? t.replace(/[^0-9]/g, "") : t.replace(/[^0-9A-Za-z]/g, "");
};
