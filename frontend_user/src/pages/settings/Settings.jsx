import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FiBell, FiCamera, FiMoon, FiSave } from "react-icons/fi";
import { useGlobleContext } from "../../context/GlobleContext";
import { useLanguage } from "../../context/LanguageContext";
import { useTheme } from "../../context/ThemeContext";
import { fetchNotificationPreferences, updateNotificationPreferences } from "../../services/notificationService";
import { uploadAvatarRequest } from "../../services/profileService";
import UserAvatar from "../../components/ui/UserAvatar";
import SecuritySettings from "./SecuritySettings";
import PasskeySettings from "./PasskeySettings";
import TelegramConnectCard from "./TelegramConnectCard";
import TelegramSecuritySettings from "./TelegramSecuritySettings";
import "./Settings.css";

const preferenceOptions = [
  ["mentorship", "mentorshipUpdates"], ["message", "messageUpdates"], ["skillExchange", "exchangeUpdates"],
  ["session", "sessionUpdates"], ["internship", "internshipUpdates"], ["forum", "forumUpdates"], ["system", "systemUpdates"],
];

const Settings = () => {
  const { user, updateUser, refreshUser } = useGlobleContext();
  const { t, language } = useLanguage();
  const location = useLocation();
  const isKm = language === "km";
  const { theme, setTheme } = useTheme();
  const [form, setForm] = useState({
    fullName: "",
    bio: "",
    availability: "Flexible schedule",
    darkMode: theme === "dark",
  });
  const [preferences, setPreferences] = useState(null);
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    const rawBio = user.bio || "";
    Promise.resolve().then(() => {
      setForm((current) => ({
        ...current,
        fullName: user.fullName || "",
        bio:
          isKm &&
          rawBio
            .toLowerCase()
            .includes("friendly community member focused on building practical web projects")
            ? "សមាជិកសហគមន៍ដែលផ្តោតលើការបង្កើតគម្រោងគេហទំព័រជាក់ស្តែង និងការចែករំលែកចំណេះដឹងមូលដ្ឋានផ្នែក Frontend។"
            : rawBio,
        availability: user.availability || "Flexible schedule",
      }));
    });
  }, [user, isKm]);

  useEffect(() => {
    Promise.resolve().then(() => {
      setForm((current) => ({ ...current, darkMode: theme === "dark" }));
    });
  }, [theme]);

  useEffect(() => {
    if (!user) return;
    fetchNotificationPreferences()
      .then((response) => setPreferences(response.preferences))
      .catch((cause) => setError(cause.message || t("refresh.settingsLoadError")));
  }, [t, user]);

  useEffect(() => {
    if (!user || location.hash !== "#security") return;
    const scrollToSecurity = () => {
      document.getElementById("security")?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    };
    const t1 = window.setTimeout(scrollToSecurity, 260);
    const t2 = window.setTimeout(scrollToSecurity, 550);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [user, location.hash, preferences]);

  if (!user) return <main className="settings-page"><div className="container"><section className="settings-empty"><h1>{t("refresh.settingsTitle")}</h1><p>{t("refresh.settingsText")}</p><Link to="/login" className="btn primary">{t("nav.signIn")}</Link></section></div></main>;
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const handleThemeToggle = (checked) => {
    change("darkMode", checked);
    setTheme(checked ? "dark" : "light");
  };
  const togglePreference = (key) => setPreferences((current) => ({ ...current, [key]: !current?.[key] }));
  const save = async (event) => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await Promise.all([updateUser(form), preferences ? updateNotificationPreferences(preferences) : Promise.resolve()]);
      setMessage(t("refresh.saved"));
    } catch (cause) { setError(cause.message || t("refresh.saveFailed")); }
    finally { setBusy(false); }
  };
  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    setAvatarError("");
    setAvatarMessage("");
    try {
      await uploadAvatarRequest(file);
      await refreshUser();
      setAvatarMessage(isKm ? "បានប្តូររូបថត Profile ដោយជោគជ័យ!" : "Profile picture updated!");
    } catch (cause) {
      setAvatarError(cause.message || (isKm ? "មិនអាចបញ្ចូលរូបថតបានទេ។" : "Unable to upload photo."));
    } finally {
      setAvatarBusy(false);
      event.target.value = "";
    }
  };

  return <main className="settings-page"><div className="container"><section className="settings-header"><p className="settings-kicker">{t("refresh.workspace")}</p><h1>{t("refresh.settingsTitle")}</h1><p>{t("refresh.settingsText")}</p></section><form className="settings-card" onSubmit={save}>
    <fieldset><legend>{t("refresh.account")}</legend><div className="settings-avatar-row"><UserAvatar user={user} size={68} /><div className="settings-avatar-meta"><strong>{isKm ? "រូបថត Profile" : "Profile Picture"}</strong><small>{isKm ? "គាំទ្រ JPG, PNG, WebP (បង្រួមទំហំស្វ័យប្រវត្តិ)" : "Supports JPG, PNG, WebP (auto-optimized)"}</small><div className="settings-avatar-actions"><label className={`settings-avatar-btn ${avatarBusy ? "is-busy" : ""}`}><FiCamera aria-hidden="true" /><span>{avatarBusy ? (isKm ? "កំពុងបញ្ចូល..." : "Uploading...") : (isKm ? "ប្តូររូបថត Profile" : "Change Photo")}</span><input type="file" accept="image/*" onChange={handleAvatarChange} disabled={avatarBusy} hidden /></label>{avatarMessage && <span className="settings-avatar-status is-success" role="status">{avatarMessage}</span>}{avatarError && <span className="settings-avatar-status is-error" role="alert">{avatarError}</span>}</div></div></div><label>{t("refresh.fullName")}<input required type="text" value={form.fullName} onChange={(event) => change("fullName", event.target.value)} /></label><label>{t("refresh.email")}<input type="email" value={user.email || ""} disabled /></label><label>{t("refresh.bio")}<textarea value={form.bio} onChange={(event) => change("bio", event.target.value)} /></label><label>{t("refresh.availability")}<select value={form.availability} onChange={(event) => change("availability", event.target.value)}><option value="Flexible schedule">{t("refresh.flexible")}</option><option value="Part time">{t("refresh.partTime")}</option><option value="Full time">{t("refresh.fullTime")}</option><option value="Open to project work">{t("refresh.projectWork")}</option></select></label></fieldset>
    <fieldset><legend>{t("refresh.appearance")}</legend><label className="settings-toggle"><span><FiMoon /> <b>{t("refresh.darkMode")}</b><small>{t("refresh.darkModeText")}</small></span><span className="settings-toggle-control"><input type="checkbox" checked={form.darkMode} onChange={(event) => handleThemeToggle(event.target.checked)} /><span className="settings-toggle-switch" /></span></label></fieldset>
    <fieldset><legend>{t("refresh.notificationTitle")}</legend><p className="settings-help"><FiBell /> {t("refresh.notificationText")}</p><div className="settings-toggle-grid">{preferences ? preferenceOptions.map(([key, label]) => <label className="settings-toggle" key={key}><span><b>{t(`refresh.${label}`)}</b></span><span className="settings-toggle-control"><input type="checkbox" checked={Boolean(preferences[key])} onChange={() => togglePreference(key)} /><span className="settings-toggle-switch" /></span></label>) : <p className="settings-loading">{t("refresh.loading")}</p>}</div><Link className="settings-push-link" to="/notifications">{t("refresh.pushSettings")}</Link></fieldset>
    <div className="settings-actions"><button type="submit" className="btn primary" disabled={busy}><FiSave /> {busy ? t("refresh.saving") : t("refresh.save")}</button>{message && <span className="settings-message">{message}</span>}{error && <span className="settings-error">{error}</span>}</div>
  </form><TelegramConnectCard /><TelegramSecuritySettings /><SecuritySettings /><PasskeySettings /></div></main>;
};
export default Settings;
