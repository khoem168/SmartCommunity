import { useCallback, useEffect, useState } from "react";
import {
  FiCheck,
  FiCopy,
  FiExternalLink,
  FiLink2,
  FiRefreshCw,
  FiTrash2,
} from "react-icons/fi";
import { FaTelegramPlane } from "react-icons/fa";
import { useGlobleContext } from "../../context/GlobleContext";
import { useLanguage } from "../../context/LanguageContext";
import { apiFetch } from "../../services/api";

const TelegramConnectCard = () => {
  const { user } = useGlobleContext();
  const { language } = useLanguage();
  const isKm = language === "km";

  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [linkPayload, setLinkPayload] = useState(null);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadStatus = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch("/telegram/me");
      setStatus(res);
      if (res?.linked) setLinkPayload(null);
    } catch (err) {
      setError(
        err.message ||
          (isKm
            ? "មិនអាចទាញស្ថានភាព Telegram បានទេ។"
            : "Could not load Telegram connection status."),
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id, isKm]);

  useEffect(() => {
    Promise.resolve().then(() => {
      setStatus(null);
      setLinkPayload(null);
      setNotice("");
      setError("");
      loadStatus();
    });
  }, [loadStatus]);

  if (!user) return null;

  const handleConnect = async () => {
    setBusy("connect");
    setNotice("");
    setError("");
    try {
      const res = await apiFetch("/telegram/me/link-token", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setLinkPayload(res);
      if (res?.deepLink) {
        window.open(res.deepLink, "_blank", "noopener,noreferrer");
      }
      setNotice(
        isKm
          ? "សូមចុច Start នៅក្នុង Telegram ដើម្បីបញ្ចប់ការភ្ជាប់ រួចចុច «ពិនិត្យស្ថានភាព»។"
          : "Tap Start in Telegram to finish linking, then click Check Status.",
      );
    } catch (err) {
      setError(
        err.message ||
          (isKm ? "មិនអាចបង្កើតតំណភ្ជាប់ Telegram បានទេ។" : "Failed to generate Telegram link."),
      );
    } finally {
      setBusy("");
    }
  };

  const handleToggleNotifications = async () => {
    if (!status?.linked) return;
    const nextValue = !status.notificationsEnabled;
    setBusy("toggle");
    setError("");
    setNotice("");
    try {
      const res = await apiFetch("/telegram/me/preferences", {
        method: "PATCH",
        body: JSON.stringify({ notificationsEnabled: nextValue }),
      });
      setStatus((prev) =>
        prev ? { ...prev, notificationsEnabled: Boolean(res.notificationsEnabled) } : prev,
      );
    } catch (err) {
      setError(
        err.message ||
          (isKm ? "មិនអាចរក្សាទុកការកំណត់បានទេ។" : "Failed to update notification preference."),
      );
    } finally {
      setBusy("");
    }
  };

  const handleDisconnect = async () => {
    setBusy("disconnect");
    setError("");
    setNotice("");
    try {
      await apiFetch("/telegram/me/link", { method: "DELETE" });
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              linked: false,
              telegramUsername: null,
              telegramFirstName: null,
              notificationsEnabled: false,
            }
          : prev,
      );
      setLinkPayload(null);
      setNotice(isKm ? "បានផ្តាច់គណនី Telegram រួចរាល់។" : "Telegram account disconnected.");
    } catch (err) {
      setError(err.message || (isKm ? "ផ្តាច់មិនបានជោគជ័យទេ។" : "Failed to disconnect."));
    } finally {
      setBusy("");
    }
  };

  const handleCopyCommand = async () => {
    if (!linkPayload?.command) return;
    try {
      await navigator.clipboard.writeText(linkPayload.command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const botUsername = status?.botUsername || "smartcommunitykh_bot";
  const botUrl = `https://t.me/${botUsername}`;

  return (
    <section className="settings-card security-card telegram-member-card" aria-labelledby="tg-member-heading">
      <div className="security-head">
        <span className="security-icon tg-soc-icon" aria-hidden="true">
          <FaTelegramPlane />
        </span>
        <div>
          <h2 id="tg-member-heading">
            {isKm ? "ការជូនដំណឹងតាម Telegram" : "Telegram Notifications"}
          </h2>
          <p className="settings-help" style={{ margin: 0 }}>
            {isKm
              ? "ភ្ជាប់គណនី 1-Click ដើម្បីទទួលដំណឹង Skill Swap, អ្នកណែនាំ 1:1, ការបង់ប្រាក់ និងកម្មសិក្សា។"
              : "Link your Telegram in 1 click for instant Skill Swap, mentorship, payment, and internship updates."}
          </p>
        </div>
        <span className={`security-badge ${status?.linked ? "on" : "off"}`}>
          <FiLink2 aria-hidden="true" />
          {status?.linked
            ? isKm
              ? "បានភ្ជាប់"
              : "Connected"
            : isKm
              ? "មិនទាន់ភ្ជាប់"
              : "Not linked"}
        </span>
      </div>

      {notice && <div className="tg-soc-alert success">{notice}</div>}
      {error && <div className="tg-soc-alert error">{error}</div>}

      {loading && !status ? (
        <p className="settings-loading">
          {isKm ? "កំពុងពិនិត្យស្ថានភាព Telegram..." : "Checking Telegram status..."}
        </p>
      ) : status?.linked ? (
        <>
          <div className="tg-member-connected-bar">
            <div>
              <strong>
                {status.telegramUsername
                  ? `@${status.telegramUsername}`
                  : status.telegramFirstName || "Telegram Connected"}
              </strong>
              <small>
                {isKm ? `ភ្ជាប់ជាមួយ @${botUsername}` : `Linked with @${botUsername}`}
              </small>
            </div>
            <a href={botUrl} target="_blank" rel="noreferrer" className="tg-soc-bot-link">
              {isKm ? "បើក Bot" : "Open Bot"} <FiExternalLink />
            </a>
          </div>

          <label className="settings-toggle">
            <span>
              <b>{isKm ? "ទទួលដំណឹងសិក្សា និងការងារតាម Telegram" : "Receive study & career updates on Telegram"}</b>
              <small>
                {isKm
                  ? "ផ្ញើសារខ្លីៗពេលមានការណាត់ជួប, Skill Swap ឬការបង់ប្រាក់ជោគជ័យ"
                  : "Concise alerts for bookings, Skill Swap requests, and unlocked courses"}
              </small>
            </span>
            <span className="settings-toggle-control">
              <input
                type="checkbox"
                checked={Boolean(status.notificationsEnabled)}
                disabled={busy === "toggle"}
                onChange={handleToggleNotifications}
              />
              <span className="settings-toggle-switch" />
            </span>
          </label>

          <div className="tg-soc-actions">
            <button
              type="button"
              className="btn outline"
              onClick={handleDisconnect}
              disabled={busy !== ""}
            >
              <FiTrash2 />
              <span>
                {busy === "disconnect"
                  ? isKm
                    ? "កំពុងផ្តាច់..."
                    : "Disconnecting..."
                  : isKm
                    ? "ផ្តាច់គណនី Telegram"
                    : "Disconnect Telegram"}
              </span>
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="tg-soc-actions">
            <button
              type="button"
              className="btn primary"
              onClick={handleConnect}
              disabled={busy !== "" || status?.configured === false}
            >
              <FaTelegramPlane />
              <span>
                {busy === "connect"
                  ? isKm
                    ? "កំពុងបង្កើតតំណភ្ជាប់..."
                    : "Preparing link..."
                  : isKm
                    ? "ភ្ជាប់ Telegram (1-Click)"
                    : "Connect Telegram (1-Click)"}
              </span>
            </button>

            {linkPayload && (
              <button
                type="button"
                className="btn outline"
                onClick={loadStatus}
                disabled={busy !== "" || loading}
              >
                <FiRefreshCw className={loading ? "spin" : ""} />
                <span>{isKm ? "ពិនិត្យស្ថានភាព" : "Check Status"}</span>
              </button>
            )}

            <a href={botUrl} target="_blank" rel="noreferrer" className="btn outline">
              <FiExternalLink />
              <span>@{botUsername}</span>
            </a>
          </div>

          {linkPayload?.deepLink && (
            <div className="tg-soc-claim-box">
              <div className="tg-soc-claim-copy">
                <strong>
                  {isKm ? "បើ Telegram មិនបើកដោយស្វ័យប្រវត្តិ" : "If Telegram did not open automatically"}
                </strong>
                <small>
                  {isKm
                    ? "ចុចបើកតំណខាងស្តាំ ឬចម្លងពាក្យបញ្ជាទៅផ្ញើក្នុង Bot (មានសុពលភាព 15 នាទី)៖"
                    : "Open the link or paste this one-time command into the bot (valid 15 min):"}
                </small>
              </div>
              <div className="tg-soc-claim-controls">
                <a
                  href={linkPayload.deepLink}
                  target="_blank"
                  rel="noreferrer"
                  className="tg-soc-bot-link"
                  style={{ fontWeight: 700, marginRight: 6 }}
                >
                  {isKm ? "បើក Telegram" : "Open Telegram"} <FiExternalLink />
                </a>
                <button
                  type="button"
                  className="tg-soc-mini-btn"
                  onClick={handleCopyCommand}
                  aria-label="Copy link command"
                  title={isKm ? "ចម្លងពាក្យបញ្ជា" : "Copy command"}
                >
                  {copied ? <FiCheck /> : <FiCopy />}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default TelegramConnectCard;
