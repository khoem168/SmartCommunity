import { useEffect, useRef } from "react";

/**
 * Clean 6-digit segmented OTP input (3 + 3 visual grouping) designed for
 * effortless typing, paste-all, backspace navigation, and mobile autofill
 * across laptops and all phone widths down to 320px.
 */
const OtpCodeInput = ({
  value = "",
  onChange,
  disabled = false,
  autoFocus = false,
  ariaLabel = "6-digit verification code",
  idPrefix = "otp-digit",
}) => {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  useEffect(() => {
    if (autoFocus && !disabled) {
      const targetIdx = Math.min(value.length, 5);
      refs.current[targetIdx]?.focus();
    }
  }, [autoFocus, disabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (nextDigits, focusIdx = null) => {
    const joined = nextDigits.join("").replace(/\D/g, "").slice(0, 6);
    onChange(joined);
    if (focusIdx !== null && refs.current[focusIdx]) {
      refs.current[focusIdx].focus();
      refs.current[focusIdx].select?.();
    }
  };

  const handleChange = (index, raw) => {
    const clean = String(raw || "").replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[index] = "";
      commit(next);
      return;
    }
    // Multi-digit input (paste or iOS/Android SMS/Authenticator autofill)
    if (clean.length > 1) {
      const filled = Array.from({ length: 6 }, (_, i) => clean[i] || "");
      const nextFocus = Math.min(clean.length, 5);
      commit(filled, nextFocus);
      return;
    }
    const next = [...digits];
    next[index] = clean[0];
    commit(next, index < 5 ? index + 1 : 5);
  };

  const handleKeyDown = (index, event) => {
    if (event.key === "Backspace") {
      if (digits[index]) {
        event.preventDefault();
        const next = [...digits];
        next[index] = "";
        commit(next, index);
      } else if (index > 0) {
        event.preventDefault();
        const next = [...digits];
        next[index - 1] = "";
        commit(next, index - 1);
      }
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      refs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      event.preventDefault();
      refs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event) => {
    const pasted = (event.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    const filled = Array.from({ length: 6 }, (_, i) => pasted[i] || "");
    commit(filled, Math.min(pasted.length, 5));
  };

  return (
    <div className="otp-boxes" role="group" aria-label={ariaLabel} onPaste={handlePaste}>
      {digits.map((digit, index) => (
        <span key={index} className={`otp-slot${index === 2 ? " otp-slot-gap" : ""}`}>
          <input
            ref={(el) => { refs.current[index] = el; }}
            id={`${idPrefix}-${index}`}
            type="text"
            size={1}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={6}
            value={digit}
            disabled={disabled}
            aria-label={`${ariaLabel} ${index + 1}`}
            className={`otp-box${digit ? " is-filled" : ""}`}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onFocus={(e) => e.target.select()}
          />
        </span>
      ))}
    </div>
  );
};

export default OtpCodeInput;
