import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheck,
  FiCheckCircle,
  FiCopy,
  FiDownload,
  FiExternalLink,
  FiKey,
  FiShield,
  FiSmartphone,
} from "react-icons/fi";
import { useGlobleContext } from "../../context/GlobleContext";
import { useLanguage } from "../../context/LanguageContext";
import OtpCodeInput from "../../components/auth/OtpCodeInput";
import {
  twoFactorDisableRequest,
  twoFactorEnableRequest,
  twoFactorRecoveryCodesRequest,
  twoFactorSetupRequest,
  twoFactorStatusRequest,
} from "../../services/authService";

const copy = {
  km: {
    title: "សុវត្ថិភាពគណនី",
    heading: "ការផ្ទៀងផ្ទាត់ពីរជំហាន (2FA)",
    intro:
      "បន្ថែមស្រទាប់ការពារមួយកម្រិតទៀតដោយប្រើលេខកូដ ៦ ខ្ទង់ពីកម្មវិធីទូរសព្ទ។ ឥតគិតថ្លៃ និងដំណើរការដោយគ្មានអ៊ីនធឺណិត។",
    on: "បានបើក",
    off: "មិនទាន់បើក",
    required: "គណនីអ្នកគ្រប់គ្រងត្រូវតែបើក 2FA មុនពេលប្រើឧបករណ៍គ្រប់គ្រង។",
    start: "ចាប់ផ្តើមបើក 2FA",
    wizardSteps: ["កម្មវិធី", "ភ្ជាប់ QR / Key", "បញ្ជាក់ ៦ ខ្ទង់"],
    step1Title: "ដំឡើងកម្មវិធី Authenticator (ឥតគិតថ្លៃ)",
    step1Desc:
      "ប្រើកម្មវិធីណាមួយខាងក្រោមលើទូរសព្ទរបស់អ្នក (បើមានរួចហើយ ចុច «បន្ត» ភ្លាមៗ)៖",
    appGoogleDesc: "ពេញនិយម · App Store & Google Play",
    appMsDesc: "សុវត្ថិភាពខ្ពស់ · App Store & Google Play",
    step2Title: "ស្កេនកូដ QR ឬចុចភ្ជាប់ផ្ទាល់លើទូរសព្ទ",
    step2Desc:
      "លើកុំព្យូទ័រ៖ ស្កេន QR ដោយកម្មវិធី Authenticator។ លើទូរសព្ទ៖ ចុចប៊ូតុង «បើកក្នុងកម្មវិធី» ឬចម្លងលេខកូដខាងក្រោម។",
    openApp: "បើកក្នុងកម្មវិធី Authenticator",
    manualLabel: "លេខកូដភ្ជាប់ដោយដៃ (Setup Key)",
    copyKey: "ចម្លង Key",
    copiedKey: "បានចម្លង Key",
    step3Title: "បញ្ចូលលេខកូដ ៦ ខ្ទង់ដើម្បីបញ្ជាក់",
    step3Desc:
      "បើកកម្មវិធី Authenticator រួចវាយ ឬ Paste លេខកូដ ៦ ខ្ទង់ដែលកំពុងបង្ហាញ៖",
    next: "បន្តទៅជំហានបន្ទាប់",
    back: "ត្រឡប់ក្រោយ",
    confirm: "បញ្ជាក់ និងបើក 2FA",
    cancel: "បោះបង់",
    savedTitle: "រក្សាទុកលេខកូដសង្គ្រោះទាំង ១០ នេះ",
    savedText:
      "ប្រើលេខកូដណាមួយ បើអ្នកបាត់ទូរសព្ទ។ លេខកូដនីមួយៗប្រើបានតែម្តង ហើយនឹងមិនបង្ហាញម្តងទៀតទេ។",
    copy: "ចម្លងទាំងអស់",
    copied: "បានចម្លង",
    download: "ទាញយក .txt",
    done: "ខ្ញុំបានរក្សាទុករួចហើយ",
    enabledSince: "បានបើកតាំងពី",
    codesLeft: (n) => `កូដសង្គ្រោះនៅសល់៖ ${n}`,
    newCodes: "បង្កើតកូដសង្គ្រោះថ្មី",
    disable: "បិទ 2FA",
    disableWarn: "បើបិទ គណនីរបស់អ្នកនឹងការពារដោយពាក្យសម្ងាត់តែប៉ុណ្ណោះ។",
    regenerateHint: "បញ្ចូលលេខកូដ ៦ ខ្ទង់ពីកម្មវិធីដើម្បីបង្កើតកូដសង្គ្រោះថ្មី ១០ ខ្ទង់ (កូដចាស់នឹងលែងប្រើបាន)។",
    password: "ពាក្យសម្ងាត់បច្ចុប្បន្ន",
    code: "លេខកូដ ៦ ខ្ទង់",
    recoveryCode: "លេខកូដសង្គ្រោះ (១០ តួអក្សរ)",
    useRecovery: "បាត់ទូរសព្ទ? ប្រើលេខកូដសង្គ្រោះជំនួស",
    useAppCode: "ប្រើលេខកូដ ៦ ខ្ទង់ពីកម្មវិធីវិញ",
    confirmDisable: "បញ្ជាក់បិទ 2FA",
    confirmNewCodes: "បង្កើតកូដថ្មី",
    enabledMsg: "បានបើកការផ្ទៀងផ្ទាត់ពីរជំហានដោយជោគជ័យ!",
    disabledMsg: "បានបិទការផ្ទៀងផ្ទាត់ពីរជំហានរួចរាល់។",
    loadError: "មិនអាចផ្ទុកការកំណត់សុវត្ថិភាពបានទេ។",
    errors: {
      TWO_FACTOR_INVALID_CODE: "លេខកូដមិនត្រឹមត្រូវទេ។ សូមប្រើលេខកូដថ្មីបំផុតពីកម្មវិធី។",
      TWO_FACTOR_LOCKED: "បញ្ចូលលេខកូដខុសច្រើនដងពេក។ សូមរង់ចាំ ១០ នាទី។",
      TWO_FACTOR_NO_SETUP: "សូមចាប់ផ្តើមការរៀបចំម្តងទៀត។",
      INVALID_PASSWORD: "ពាក្យសម្ងាត់មិនត្រឹមត្រូវទេ។",
    },
  },
  en: {
    title: "Account Security",
    heading: "Two-step verification (2FA)",
    intro:
      "Add a second layer of protection using a 6-digit code from an authenticator app on your phone. Free and works offline.",
    on: "Active",
    off: "Off",
    required: "Administrator accounts must turn on 2FA before using admin tools.",
    start: "Set up 2FA",
    wizardSteps: ["Get App", "Link QR / Key", "Verify Code"],
    step1Title: "Install a free authenticator app",
    step1Desc:
      "Use either app below on your phone (if you already have one, tap Next right away):",
    appGoogleDesc: "Popular · App Store & Google Play",
    appMsDesc: "Trusted · App Store & Google Play",
    step2Title: "Scan QR code or connect on phone",
    step2Desc:
      "On laptop: scan the QR code with your app. On phone: tap Open in Authenticator or copy the setup key below.",
    openApp: "Open in Authenticator App",
    manualLabel: "Manual Setup Key",
    copyKey: "Copy Key",
    copiedKey: "Key Copied",
    step3Title: "Enter the 6-digit verification code",
    step3Desc:
      "Open your authenticator app and type or paste the current 6-digit code:",
    next: "Next step",
    back: "Back",
    confirm: "Confirm & Enable 2FA",
    cancel: "Cancel",
    savedTitle: "Save these 10 recovery codes",
    savedText:
      "Use any code if you lose your phone. Each works once and won't be shown again.",
    copy: "Copy all",
    copied: "Copied",
    download: "Download .txt",
    done: "I've saved them",
    enabledSince: "Active since",
    codesLeft: (n) => `Recovery codes left: ${n}`,
    newCodes: "Generate new recovery codes",
    disable: "Turn off 2FA",
    disableWarn: "If turned off, your account is protected by your password only.",
    regenerateHint: "Enter a current 6-digit code to issue 10 fresh recovery codes (old codes will stop working).",
    password: "Current password",
    code: "6-digit code",
    recoveryCode: "Recovery code (10 characters)",
    useRecovery: "Lost your phone? Use a recovery code instead",
    useAppCode: "Use a 6-digit authenticator code instead",
    confirmDisable: "Confirm turn off",
    confirmNewCodes: "Generate new codes",
    enabledMsg: "Two-step verification is now active!",
    disabledMsg: "Two-step verification has been turned off.",
    loadError: "Couldn't load security settings.",
    errors: {},
  },
};

const SecuritySettings = () => {
  const { user } = useGlobleContext();
  const { language } = useLanguage();
  const text = copy[language === "en" ? "en" : "km"];

  const [status, setStatus] = useState(null);
  const [mode, setMode] = useState("idle"); // idle | setup | codes | disable | regenerate
  const [wizardStep, setWizardStep] = useState(1); // 1 | 2 | 3
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [copied, setCopied] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      setStatus(await twoFactorStatusRequest());
    } catch {
      setError(text.loadError);
    }
  }, [text.loadError]);

  useEffect(() => {
    if (!user?.id) return undefined;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;
      setStatus(null);
      setMode("idle");
      setSetup(null);
      setError("");
      setMessage("");
    });
    twoFactorStatusRequest()
      .then((data) => {
        if (!cancelled) setStatus(data);
      })
      .catch(() => {
        if (!cancelled) setError(text.loadError);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, text.loadError]);

  const reset = (nextMode = "idle") => {
    setMode(nextMode);
    setWizardStep(1);
    setCode("");
    setRecoveryInput("");
    setUseRecovery(false);
    setPassword("");
    setError("");
  };

  const run = async (action) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (err) {
      setError(text.errors[err.code] || err.message);
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const beginSetup = () =>
    run(async () => {
      const data = await twoFactorSetupRequest();
      setSetup(data);
      reset("setup");
    });

  const confirmSetup = (event) => {
    event.preventDefault();
    if (code.length !== 6) return;
    run(async () => {
      const response = await twoFactorEnableRequest(code);
      setRecoveryCodes(response.recoveryCodes || []);
      setSetup(null);
      reset("codes");
      await load();
    });
  };

  const disable = (event) => {
    event.preventDefault();
    run(async () => {
      const payload = useRecovery
        ? { password, recoveryCode: recoveryInput.trim() }
        : { password, code };
      await twoFactorDisableRequest(payload);
      reset();
      setMessage(text.disabledMsg);
      await load();
    });
  };

  const regenerate = (event) => {
    event.preventDefault();
    if (code.length !== 6) return;
    run(async () => {
      const response = await twoFactorRecoveryCodesRequest(code);
      setRecoveryCodes(response.recoveryCodes || []);
      reset("codes");
      await load();
    });
  };

  const codesText = recoveryCodes.join("\n");
  const copyText = async (value, setter) => {
    try {
      await navigator.clipboard.writeText(value);
      setter(true);
      window.setTimeout(() => setter(false), 2000);
    } catch {
      setter(false);
    }
  };

  const downloadCodes = () => {
    const blob = new Blob(
      [`Smart Community recovery codes (${user?.email || ""})\nEach code works once.\n\n${codesText}\n`],
      { type: "text/plain" },
    );
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "smart-community-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const needsPassword = user?.authProvider !== "google";
  const formattedSecret = setup?.secret ? setup.secret.match(/.{1,4}/g)?.join(" ") || setup.secret : "";

  return (
    <section id="security" className="settings-card security-card" aria-labelledby="security-heading">
      <p className="settings-kicker">{text.title}</p>
      <div className="security-head">
        <span className="security-icon" aria-hidden="true">
          <FiShield />
        </span>
        <div>
          <h2 id="security-heading">{text.heading}</h2>
          <p className="settings-help" style={{ margin: 0 }}>{text.intro}</p>
        </div>
        {status && (
          <span className={`security-badge ${status.enabled ? "on" : "off"}`}>
            {status.enabled ? <FiCheckCircle /> : null} {status.enabled ? text.on : text.off}
          </span>
        )}
      </div>

      {status?.requiredForRole && !status.enabled && (
        <p className="security-warning" role="status">{text.required}</p>
      )}
      {message && <p className="settings-message" role="status">{message}</p>}
      {error && <p className="settings-error" role="alert">{error}</p>}

      {mode === "idle" && status && !status.enabled && (
        <div className="security-actions">
          <button type="button" className="btn primary" onClick={beginSetup} disabled={busy}>
            <FiSmartphone /> <span>{text.start}</span>
          </button>
        </div>
      )}

      {mode === "setup" && setup && (
        <form className="security-setup twofa-wizard" onSubmit={confirmSetup}>
          {/* Clean Step-by-Step Progress Bar */}
          <ol className="twofa-stepper" aria-label="2FA Setup Steps">
            {text.wizardSteps.map((label, idx) => {
              const stepNum = idx + 1;
              const isActive = wizardStep === stepNum;
              const isDone = wizardStep > stepNum;
              return (
                <li
                  key={label}
                  className={`twofa-stepper-item${isActive ? " is-active" : ""}${isDone ? " is-done" : ""}`}
                >
                  <button
                    type="button"
                    className="twofa-stepper-btn"
                    onClick={() => { setError(""); setWizardStep(stepNum); }}
                    aria-current={isActive ? "step" : undefined}
                  >
                    <span className="twofa-step-dot">
                      {isDone ? <FiCheck /> : stepNum}
                    </span>
                    <span className="twofa-step-label">{label}</span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* STEP 1: Install Authenticator App */}
          {wizardStep === 1 && (
            <div className="twofa-panel">
              <div className="twofa-panel-head">
                <h3>{text.step1Title}</h3>
                <p>{text.step1Desc}</p>
              </div>
              <div className="twofa-app-grid">
                <div className="twofa-app-tile">
                  <span className="twofa-app-icon"><FiShield /></span>
                  <div>
                    <strong>Google Authenticator</strong>
                    <small>{text.appGoogleDesc}</small>
                  </div>
                </div>
                <div className="twofa-app-tile">
                  <span className="twofa-app-icon"><FiSmartphone /></span>
                  <div>
                    <strong>Microsoft Authenticator</strong>
                    <small>{text.appMsDesc}</small>
                  </div>
                </div>
              </div>
              <div className="security-actions twofa-nav-actions">
                <button type="button" className="btn primary" onClick={() => setWizardStep(2)}>
                  <span>{text.next}</span> <FiArrowRight />
                </button>
                <button type="button" className="btn outline" onClick={() => { setSetup(null); reset(); }}>
                  {text.cancel}
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: Scan QR (Laptop) or 1-Tap Open / Copy Key (Phone) */}
          {wizardStep === 2 && (
            <div className="twofa-panel">
              <div className="twofa-panel-head">
                <h3>{text.step2Title}</h3>
                <p>{text.step2Desc}</p>
              </div>

              <div className="twofa-qr-layout">
                <div className="security-qr">
                  <QRCodeSVG value={setup.otpauthUrl} size={172} marginSize={2} title="2FA QR code" />
                </div>

                <div className="twofa-qr-side">
                  <a href={setup.otpauthUrl} className="btn outline twofa-open-app-btn">
                    <FiExternalLink /> <span>{text.openApp}</span>
                  </a>

                  <div className="twofa-secret-box">
                    <small>{text.manualLabel}</small>
                    <div className="twofa-secret-row">
                      <code className="security-secret">{formattedSecret}</code>
                      <button
                        type="button"
                        className="tg-soc-mini-btn"
                        onClick={() => copyText(setup.secret, setCopiedKey)}
                        aria-label={text.copyKey}
                        title={copiedKey ? text.copiedKey : text.copyKey}
                      >
                        {copiedKey ? <FiCheck /> : <FiCopy />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="security-actions twofa-nav-actions">
                <button type="button" className="btn primary" onClick={() => setWizardStep(3)}>
                  <span>{text.next}</span> <FiArrowRight />
                </button>
                <button type="button" className="btn outline" onClick={() => setWizardStep(1)}>
                  <FiArrowLeft /> <span>{text.back}</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: 6-Digit Segmented Verification */}
          {wizardStep === 3 && (
            <div className="twofa-panel twofa-panel-verify">
              <div className="twofa-panel-head">
                <h3>{text.step3Title}</h3>
                <p>{text.step3Desc}</p>
              </div>

              <OtpCodeInput
                value={code}
                onChange={setCode}
                disabled={busy}
                autoFocus
                ariaLabel={text.code}
                idPrefix="setup-otp"
              />

              <div className="security-actions twofa-nav-actions">
                <button type="submit" className="btn primary" disabled={busy || code.length !== 6}>
                  <FiCheckCircle /> <span>{text.confirm}</span>
                </button>
                <button type="button" className="btn outline" onClick={() => setWizardStep(2)} disabled={busy}>
                  <FiArrowLeft /> <span>{text.back}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      )}

      {mode === "codes" && (
        <div className="security-codes-box">
          <h3><FiKey /> {text.savedTitle}</h3>
          <p>{text.savedText}</p>
          <ul className="security-codes">
            {recoveryCodes.map((item) => (
              <li key={item}><code>{item}</code></li>
            ))}
          </ul>
          <div className="security-actions">
            <button type="button" className="btn outline" onClick={() => copyText(codesText, setCopied)}>
              {copied ? <FiCheck /> : <FiCopy />} <span>{copied ? text.copied : text.copy}</span>
            </button>
            <button type="button" className="btn outline" onClick={downloadCodes}>
              <FiDownload /> <span>{text.download}</span>
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setRecoveryCodes([]);
                reset();
                setMessage(text.enabledMsg);
              }}
            >
              <FiCheckCircle /> <span>{text.done}</span>
            </button>
          </div>
        </div>
      )}

      {mode === "idle" && status?.enabled && (
        <div className="security-enabled">
          <div className="twofa-status-strip">
            {status.enabledAt && (
              <span>
                <FiCheckCircle /> {text.enabledSince}{" "}
                <strong>{new Date(status.enabledAt).toLocaleDateString(language === "en" ? "en-US" : "km-KH")}</strong>
              </span>
            )}
            <span>
              <FiKey /> {text.codesLeft(status.recoveryCodesLeft)}
            </span>
          </div>
          <div className="security-actions">
            <button type="button" className="btn outline" onClick={() => reset("regenerate")}>
              <FiKey /> <span>{text.newCodes}</span>
            </button>
            <button type="button" className="btn security-danger" onClick={() => reset("disable")}>
              {text.disable}
            </button>
          </div>
        </div>
      )}

      {(mode === "disable" || mode === "regenerate") && (
        <form className="security-setup twofa-panel" onSubmit={mode === "disable" ? disable : regenerate}>
          {mode === "disable" ? (
            <p className="security-warning">{text.disableWarn}</p>
          ) : (
            <p className="settings-help" style={{ margin: 0 }}>{text.regenerateHint}</p>
          )}

          {mode === "disable" && needsPassword && (
            <label>
              <span>{text.password}</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
          )}

          {mode === "disable" && useRecovery ? (
            <label>
              <span>{text.recoveryCode}</span>
              <input
                className="security-code-input security-recovery-input"
                value={recoveryInput}
                onChange={(event) =>
                  setRecoveryInput(
                    event.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]/g, "")
                      .slice(0, 14),
                  )
                }
                autoComplete="off"
                placeholder="xxxxx-xxxxx"
                autoFocus
              />
            </label>
          ) : (
            <div className="twofa-otp-field">
              <span className="twofa-field-label">{text.code}</span>
              <OtpCodeInput
                value={code}
                onChange={setCode}
                disabled={busy}
                autoFocus={!needsPassword || mode === "regenerate"}
                ariaLabel={text.code}
                idPrefix="manage-otp"
              />
            </div>
          )}

          {mode === "disable" && (
            <button
              type="button"
              className="security-toggle-link"
              onClick={() => {
                setUseRecovery((prev) => !prev);
                setCode("");
                setRecoveryInput("");
                setError("");
              }}
            >
              {useRecovery ? text.useAppCode : text.useRecovery}
            </button>
          )}

          <div className="security-actions">
            <button
              type="submit"
              className={`btn ${mode === "disable" ? "security-danger" : "primary"}`}
              disabled={
                busy ||
                (mode === "disable" && useRecovery
                  ? recoveryInput.replace(/-/g, "").trim().length < 10
                  : code.length !== 6) ||
                (mode === "disable" && needsPassword && !password)
              }
            >
              {mode === "disable" ? text.confirmDisable : text.confirmNewCodes}
            </button>
            <button type="button" className="btn outline" onClick={() => reset()}>
              {text.cancel}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

export default SecuritySettings;
