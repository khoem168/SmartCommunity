// Cambodian naming convention puts family name first and given name last
// (e.g. "Kry Soranuth" -> "Soranuth", "Heang Chheng Khoem" -> "Khoem").
export const getGreetingName = (user, fallback = "") => {
  const fullName = String(user?.fullName || user?.name || "").trim();
  const parts = fullName ? fullName.split(/\s+/).filter(Boolean) : [];
  const rawGiven =
    parts.length > 0
      ? parts[parts.length - 1]
      : String(user?.email || "").split("@")[0] || fallback;

  if (!rawGiven) return fallback;

  // Normalize all-uppercase Latin names (e.g. "SORANUTH" -> "Soranuth") without altering Khmer script
  if (
    /^[A-Z]+$/.test(rawGiven) &&
    rawGiven.length > 2
  ) {
    return rawGiven.charAt(0) + rawGiven.slice(1).toLowerCase();
  }
  return rawGiven;
};
