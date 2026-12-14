import { useEffect, useRef, useState } from "react";
import { FiArrowLeft, FiArrowRight, FiShield } from "react-icons/fi";
import { useGlobleContext } from "../../context/GlobleContext";
import { useLanguage } from "../../context/LanguageContext";
import { ButtonLoader } from "../ui/LoadingStates";
import OtpCodeInput from "./OtpCodeInput";

const copy = {
  km: {
    title: "ផ្ទៀងផ្ទាត់ពីរជំហាន",
    text: "បើកកម្មវិធី Authenticator នៅលើទូរសព្ទ ហើយបញ្ចូលលេខកូដ ៦ ខ្ទង់ដែលកំពុងបង្ហាញ។",
    recoveryText: "បញ្ចូលលេខកូដសង្គ្រោះមួយក្នុងចំណោមលេខកូដ ១០ តួអក្សរដែលអ្នកបានរក្សាទុក។ ប្រើបានតែម្តងប៉ុណ្ណោះ។",
    codeLabel: "លេខកូដ ៦ ខ្ទង់",
    recoveryLabel: "លេខកូដសង្គ្រោះ (១០ តួអក្សរ)",
    trust: "ទុកចិត្តឧបករណ៍នេះរយៈពេល ៣០ ថ្ងៃ",
    submit: "ផ្ទៀងផ្ទាត់",
    useRecovery: "បាត់ទូរសព្ទ? ប្រើលេខកូដសង្គ្រោះ",
    useApp: "ប្រើលេខកូដ ៦ ខ្ទង់ពីកម្មវិធីវិញ",
    back: "ត្រឡប់ក្រោយ",
    attempts: (n) => `នៅសល់ ${n} ដងទៀត។`,
    expired: "ជំហាននេះផុតកំណត់ហើយ។ សូមចូលគណនីម្តងទៀត។",
    errors: {
      TWO_FACTOR_INVALID_CODE: "លេខកូដមិនត្រឹមត្រូវទេ។ សូមពិនិត្យម៉ោងនៅលើទូរសព្ទ ហើយប្រើលេខកូដថ្មីបំផុត។",
      TWO_FACTOR_LOCKED: "បញ្ចូលលេខកូដខុសច្រើនដងពេក។ សូមរង់ចាំ ១០ នាទី ហើយព្យាយាមម្តងទៀត។",
      TWO_FACTOR_RESET_REQUIRED: "ការផ្ទៀងផ្ទាត់ពីរជំហានត្រូវកំណត់ឡើងវិញដោយអ្នកគ្រប់គ្រង។",
    },
    recoveryLeft: (n) => `អ្នកនៅសល់លេខកូដសង្គ្រោះ ${n}។ បង្កើតថ្មីនៅក្នុងការកំណត់ → សុវត្ថិភាព។`,
  },
  en: {
    title: "Two-step verification",
    text: "Open your authenticator app and enter the current 6-digit code.",
    recoveryText: "Enter one of your saved 10-character recovery codes. Each code works once.",
    codeLabel: "6-digit code",
    recoveryLabel: "Recovery code (10 characters)",
    trust: "Trust this device for 30 days",
    submit: "Verify & Sign In",
    useRecovery: "Lost your phone? Use a recovery code",
    useApp: "Use a 6-digit code from the app instead",
    back: "Back",
    attempts: (n) => `${n} attempts left.`,
    expired: "This step expired. Please sign in again.",
    errors: {},
    recoveryLeft: (n) => `You have ${n} recovery codes left. Make new ones in Settings → Security.`,
  },
};

/**
 * The second sign-in step for accounts with two-factor authentication.
 */
const TwoFactorStep = ({ challenge, onSuccess, onTelegramApproval, onCancel }) => {
  const { completeTwoFactor } = useGlobleContext();
  const { language } = useLanguage();
  const text = copy[language === "en" ? "en" : "km"];
  const [useRecovery, setUseRecovery] = useState(false);
  const [value, setValue] = useState("");
  const [trustDevice, setTrustDevice] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const recoveryRef = useRef(null);

  useEffect(() => {
    if (useRecovery) recoveryRef.current?.focus();
  }, [useRecovery]);

  const submit = async (event) => {
    event.preventDefault();
    const clean = useRecovery ? value.trim() : value.replace(/\D/g, "");
    if (!useRecovery && clean.length !== 6) return;
    if (useRecovery && clean.replace(/-/g, "").length < 10) return;
    setLoading(true);
    setError("");
    try {
      const response = await completeTwoFactor({
        challengeToken: challenge.challengeToken,
        rememberMe: challenge.rememberMe,
        trustDevice,
        ...(useRecovery ? { recoveryCode: clean } : { code: clean }),
      });
      if (response?.telegramApprovalRequired) {
        onTelegramApproval?.({ ...response, trustDevice });
        return;
      }
      if (!response?.user || !response?.token) {
        setError(text.expired);
        return;
      }
      onSuccess(
        response.recoveryCodesLeft !== undefined
          ? text.recoveryLeft(response.recoveryCodesLeft)
          : "",
      );
    } catch (err) {
      if (err.code === "TWO_FACTOR_CHALLENGE_EXPIRED") {
        setError(text.expired);
      } else {
        const attemptsLeft = err.body?.attemptsLeft;
        const message = text.errors[err.code] || err.message;
        setError(`${message}${attemptsLeft ? ` ${text.attempts(attemptsLeft)}` : ""}`);
      }
      setValue("");
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = useRecovery
    ? value.replace(/-/g, "").trim().length >= 10
    : value.length === 6;

  return (
    <form className="auth-form two-factor-step" onSubmit={submit} noValidate>
      <div className="two-factor-icon" aria-hidden="true">
        <FiShield />
      </div>
      <h2>{text.title}</h2>
      <p className="two-factor-text">{useRecovery ? text.recoveryText : text.text}</p>

      {error && (
        <div className="auth-error ios-alert-glass" role="alert">
          {error}
        </div>
      )}

      <label className="two-factor-label" htmlFor={useRecovery ? "two-factor-recovery" : "login-otp-0"}>
        {useRecovery ? text.recoveryLabel : text.codeLabel}
      </label>

      {useRecovery ? (
        <input
          ref={recoveryRef}
          id="two-factor-recovery"
          className="two-factor-input recovery"
          value={value}
          onChange={(event) =>
            setValue(
              event.target.value
                .toLowerCase()
                .replace(/[^a-z0-9-]/g, "")
                .slice(0, 14),
            )
          }
          inputMode="text"
          autoComplete="off"
          placeholder="xxxxx-xxxxx"
          aria-describedby="two-factor-help"
        />
      ) : (
        <OtpCodeInput
          value={value}
          onChange={setValue}
          disabled={loading}
          autoFocus
          ariaLabel={text.codeLabel}
          idPrefix="login-otp"
        />
      )}

      <label className="auth-checkbox ios-checkbox-label two-factor-trust">
        <input
          type="checkbox"
          checked={trustDevice}
          onChange={(event) => setTrustDevice(event.target.checked)}
        />
        <span className="ios-checkbox-custom" />
        <span>{text.trust}</span>
      </label>

      <button
        type="submit"
        className="btn btn-primary auth-submit ios-submit-btn"
        disabled={loading || !canSubmit}
      >
        {loading ? (
          <ButtonLoader>{text.submit}</ButtonLoader>
        ) : (
          <>
            <span>{text.submit}</span>
            <FiArrowRight className="submit-arrow" />
          </>
        )}
      </button>

      <div className="two-factor-links" id="two-factor-help">
        <button
          type="button"
          className="auth-link-sm"
          onClick={() => {
            setUseRecovery((v) => !v);
            setValue("");
            setError("");
          }}
        >
          {useRecovery ? text.useApp : text.useRecovery}
        </button>
        <button type="button" className="auth-link-sm" onClick={onCancel}>
          <FiArrowLeft /> {text.back}
        </button>
      </div>
    </form>
  );
};

export default TwoFactorStep;
