import { useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  FiAlertCircle,
  FiCheck,
  FiDownload,
  FiRefreshCw,
  FiShield,
  FiX,
} from "react-icons/fi";
import { ButtonLoader } from "../../components/ui/LoadingStates";

/* Official geometric 8-pointed Khmer star Bakong emblem */
const BakongStarEmblem = ({ className = "", color = "#E1232E", size = 46 }) => (
  <svg
    className={className}
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
  >
    {/* Outer 8-point Khmer star silhouette (two overlapping rotated squares with right notch) */}
    <path
      d="M32 4 L40.8 12.8 L53 12.8 L53 25 L59 31 L59 33 L53 39 L53 51.2 L40.8 51.2 L32 60 L23.2 51.2 L11 51.2 L11 39 L3 32 L11 25 L11 12.8 L23.2 12.8 Z"
      stroke={color}
      strokeWidth="4.2"
      strokeLinejoin="miter"
    />
    {/* Right opening break forming the Bakong "C" motif */}
    <rect x="47" y="25.5" width="16" height="13" fill="#ffffff" />
    {/* Inner geometric "C" ring */}
    <path
      d="M42.5 23.5 L32 19 L21.5 23.5 L21.5 40.5 L32 45 L42.5 40.5"
      stroke={color}
      strokeWidth="4.2"
      strokeLinecap="square"
      strokeLinejoin="miter"
    />
  </svg>
);

/* Compact centered circular red Bakong seal inside the QR code */
const BakongQrCenterSeal = () => (
  <span className="bk-qr-center-seal" aria-hidden="true">
    <svg width="26" height="26" viewBox="0 0 64 64" fill="none">
      <path
        d="M32 6 L40 14 L51 14 L51 25 L58 32 L51 39 L51 50 L40 50 L32 58 L24 50 L13 50 L13 39 L6 32 L13 25 L13 14 L24 14 Z"
        stroke="#ffffff"
        strokeWidth="4.5"
      />
      <rect x="46" y="25" width="16" height="14" fill="#E1232E" />
      <path
        d="M42 24 L32 20 L22 24 L22 40 L32 44 L42 40"
        stroke="#ffffff"
        strokeWidth="4.2"
        strokeLinecap="square"
      />
    </svg>
  </span>
);

/* Official KHQR geometric red footer mark */
const KhqrWordmarkSvg = () => (
  <svg
    className="bk-khqr-logo"
    width="86"
    height="22"
    viewBox="0 0 132 34"
    fill="none"
    aria-label="KHQR"
  >
    {/* K */}
    <path
      d="M3 5 H9 V16 L20 5 H27.5 L15.5 17 L28.5 29 H20.8 L9 17.8 V29 H3 V5 Z"
      fill="#E1232E"
    />
    {/* H */}
    <path
      d="M35 5 H41 V14.2 H55 V5 H61 V29 H55 V19.5 H41 V29 H35 V5 Z"
      fill="#E1232E"
    />
    {/* Q with iconic mini QR square inside */}
    <rect
      x="70"
      y="5.5"
      width="23"
      height="23"
      rx="4.5"
      stroke="#E1232E"
      strokeWidth="4.5"
    />
    <rect x="76.5" y="12" width="10" height="10" rx="1.5" fill="#E1232E" />
    <path d="M88 24 L96 31" stroke="#E1232E" strokeWidth="4.5" strokeLinecap="round" />
    {/* R curved style matching official KHQR */}
    <path
      d="M104 29 V17 C104 10.2 109.2 5.5 116 5.5 H122 C125.5 5.5 128 8 128 11.2 C128 14.5 125.5 17 121.8 17 H115 L127.5 29 H119.5 L110 19.5 V29 H104 Z"
      fill="#E1232E"
    />
  </svg>
);

const BakongKhqrModal = ({
  isOpen,
  isKm,
  course,
  payment,
  paymentState,
  paymentError,
  countdown,
  money,
  onClose,
  onRetry,
}) => {
  const qrWrapRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const merchantName = String(
    payment?.merchantName || "CHHENG KHOEM HEANG",
  ).toUpperCase();
  const formattedPrice = money(
    payment?.amount || course?.price || 12,
    payment?.currency || course?.currency || "USD",
  );
  const courseTitle = isKm ? course?.titleKm || course?.title : course?.title;

  // Allow mobile users to save a clean, scannable KHQR card PNG directly to their gallery
  const handleSaveQr = () => {
    const svgEl = qrWrapRef.current?.querySelector("svg");
    if (!svgEl) return;
    try {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svgEl);
      const svgBlob = new Blob([svgString], {
        type: "image/svg+xml;charset=utf-8",
      });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 720;
        canvas.height = 960;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(url);
          return;
        }
        // Pure white standee background
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Top crimson Bakong bar
        ctx.fillStyle = "#E1232E";
        ctx.fillRect(0, 0, canvas.width, 22);

        // Header text
        ctx.fillStyle = "#E1232E";
        ctx.font = "900 44px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("BAKONG KHQR", canvas.width / 2, 108);

        ctx.fillStyle = "#1e293b";
        ctx.font = "500 30px sans-serif";
        ctx.fillText("Scan. Pay. Done.", canvas.width / 2, 160);

        // QR Code centered
        const qrSize = 440;
        const qrX = (canvas.width - qrSize) / 2;
        const qrY = 205;
        ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

        // Centered red Bakong circle seal
        const cx = canvas.width / 2;
        const cy = qrY + qrSize / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 44, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, cy, 38, 0, Math.PI * 2);
        ctx.fillStyle = "#E1232E";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 22px sans-serif";
        ctx.textBaseline = "middle";
        ctx.fillText("KHQR", cx, cy + 1);
        ctx.textBaseline = "alphabetic";

        // Merchant name & amount
        ctx.fillStyle = "#0b1220";
        ctx.font = "800 38px sans-serif";
        ctx.fillText(merchantName, canvas.width / 2, 725);

        ctx.fillStyle = "#E1232E";
        ctx.font = "800 34px sans-serif";
        ctx.fillText(formattedPrice, canvas.width / 2, 780);

        // Bottom crimson accent bar
        ctx.fillStyle = "#E1232E";
        ctx.fillRect(0, canvas.height - 20, canvas.width, 20);

        URL.revokeObjectURL(url);
        const link = document.createElement("a");
        link.download = `bakong-khqr-${payment?.id || "course"}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      };
      img.onerror = () => URL.revokeObjectURL(url);
      img.src = url;
    } catch {
      // Ignore canvas export errors
    }
  };

  const friendlyError =
    String(paymentError || "").includes("BAKONG_") ||
    String(paymentError || "").toLowerCase().includes("not configured")
      ? isKm
        ? "ប្រព័ន្ធទូទាត់ Bakong KHQR កំពុងត្រូវបានកំណត់រចនាសម្ព័ន្ធ។ សូមទាក់ទងអ្នកគ្រប់គ្រង ឬសាកល្បងម្តងទៀតពេលក្រោយ។"
        : "Bakong KHQR checkout is currently being configured by the administrator. Please try again shortly."
      : paymentError;

  return (
    <div
      className="payment-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <section
        className="bk-card-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Bakong KHQR payment"
      >
        {/* Official Top Crimson Red Accent Bar + Top-Left Diagonal Corner Cut */}
        <div className="bk-top-bar" aria-hidden="true">
          <span className="bk-top-wedge" />
        </div>

        {/* Close Button */}
        <button
          type="button"
          className="bk-close-btn"
          onClick={onClose}
          aria-label={isKm ? "បិទផ្ទាំងទូទាត់" : "Close payment"}
        >
          <FiX />
        </button>

        {/* Official Bakong Header Lockup (Matches Reference Standee) */}
        <header className="bk-brand-header">
          <div className="bk-brand-lockup">
            <BakongStarEmblem size={44} />
            <div className="bk-brand-words">
              <span className="bk-khmer-title">បាគង</span>
              <span className="bk-latin-title">B A K O N G</span>
            </div>
          </div>
          <p className="bk-tagline">Scan. Pay. Done.</p>
        </header>

        {/* Body States */}
        <div className="bk-card-body">
          {paymentState === "creating" ? (
            <div className="bk-state-box">
              <div className="bk-loading-ring" aria-hidden="true" />
              <h2>
                <ButtonLoader>
                  {isKm ? "កំពុងបង្កើតកូដ KHQR…" : "Generating KHQR code…"}
                </ButtonLoader>
              </h2>
              <p>
                {isKm
                  ? `កំពុងផ្ទៀងផ្ទាត់តម្លៃវគ្គសិក្សា ${formattedPrice} ដោយសុវត្ថិភាពជាមួយប្រព័ន្ធ Bakong។`
                  : `Securing your ${formattedPrice} course checkout with Bakong KHQR.`}
              </p>
            </div>
          ) : paymentState === "success" ? (
            <div className="bk-state-box is-success">
              <span className="bk-state-icon is-success">
                <FiCheck />
              </span>
              <h2>{isKm ? "ការទូទាត់បានជោគជ័យ!" : "Payment Confirmed!"}</h2>
              <p>
                {isKm
                  ? `វីដេអូមេរៀនទាំងអស់ក្នុងវគ្គ «${courseTitle}» ត្រូវបានដោះសោរួចរាល់។`
                  : `All video lessons in "${courseTitle}" are now unlocked for your account.`}
              </p>
              <button
                type="button"
                className="bk-primary-btn"
                onClick={onClose}
              >
                {isKm ? "ចាប់ផ្តើមទស្សនាវីដេអូ" : "Start Learning Now"}
              </button>
            </div>
          ) : paymentState === "error" && !payment ? (
            <div className="bk-state-box is-error">
              <span className="bk-state-icon is-error">
                <FiAlertCircle />
              </span>
              <h2>{isKm ? "មិនអាចបង្កើតកូដ KHQR បានទេ" : "KHQR Unavailable"}</h2>
              <p>{friendlyError}</p>
              <button
                type="button"
                className="bk-primary-btn"
                onClick={onRetry}
              >
                <FiRefreshCw />
                <span>{isKm ? "ព្យាយាមម្តងទៀត" : "Try Again"}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Compact Course & Amount Pill */}
              <div className="bk-order-pill">
                <span className="bk-order-course" title={courseTitle}>
                  {courseTitle}
                </span>
                <strong className="bk-order-amount">{formattedPrice}</strong>
              </div>

              {/* Iconic Rounded Gray Scanner Viewfinder + Crisp QR + Centered Red Bakong Emblem */}
              <div className="bk-scanner-stage">
                <div className="bk-scanner-frame" ref={qrWrapRef}>
                  <span className="bk-corner tl" aria-hidden="true" />
                  <span className="bk-corner tr" aria-hidden="true" />
                  <span className="bk-corner bl" aria-hidden="true" />
                  <span className="bk-corner br" aria-hidden="true" />

                  <div className="bk-qr-surface">
                    {payment?.qrCode && (
                      <QRCodeSVG
                        value={payment.qrCode}
                        size={208}
                        level="H"
                        bgColor="#ffffff"
                        fgColor="#000000"
                        title="Bakong KHQR payment code"
                      />
                    )}
                    <BakongQrCenterSeal />
                  </div>
                </div>
              </div>

              {/* Bold Uppercase Merchant Name (Matches Reference Standee) */}
              <h2 className="bk-merchant-name">{merchantName}</h2>

              {/* Live Countdown & Action Controls */}
              <div className="bk-status-row">
                <div
                  className={`bk-timer-pill ${
                    paymentState === "expired" ? "is-expired" : ""
                  }`}
                >
                  <span
                    className={`bk-dot ${
                      paymentState === "pending" ? "is-pulsing" : ""
                    }`}
                  />
                  <span>
                    {paymentState === "expired"
                      ? isKm
                        ? "កូដ QR បានផុតកំណត់"
                        : "QR Code Expired"
                      : isKm
                        ? `កំពុងរង់ចាំការស្កេន · ${countdown}`
                        : `Waiting for payment · ${countdown}`}
                  </span>
                </div>

                {paymentState !== "expired" && (
                  <button
                    type="button"
                    className="bk-save-btn"
                    onClick={handleSaveQr}
                  >
                    <FiDownload />
                    <span>{isKm ? "រក្សាទុក QR" : "Save QR"}</span>
                  </button>
                )}
              </div>

              {paymentError && (
                <div className="bk-inline-error">{paymentError}</div>
              )}

              {paymentState === "expired" ? (
                <button
                  type="button"
                  className="bk-primary-btn"
                  onClick={onRetry}
                >
                  <FiRefreshCw />
                  <span>{isKm ? "បង្កើតកូដ KHQR ថ្មី" : "Generate New KHQR"}</span>
                </button>
              ) : (
                <p className="bk-helper-note">
                  <FiShield />
                  <span>
                    {isKm
                      ? "ស្កេនតាម Bakong, ABA, ACLEDA, Wing ឬធនាគារគាំទ្រ KHQR — ដោះសោវីដេអូស្វ័យប្រវត្តិភ្លាមៗ។"
                      : "Scan with Bakong, ABA, ACLEDA, Wing, or any KHQR app — unlocks instantly."}
                  </span>
                </p>
              )}
            </>
          )}
        </div>

        {/* Authentic Official Footer Strip + Iconic Bottom-Right Curved Red Swoosh */}
        <footer className="bk-card-footer">
          <div className="bk-footer-left">
            <div className="bk-member-block">
              <span className="bk-footer-caption">Member of</span>
              <KhqrWordmarkSvg />
            </div>

            <span className="bk-footer-divider" aria-hidden="true" />

            <div className="bk-accepted-block">
              <span className="bk-footer-caption">Accepted here</span>
              <div className="bk-network-badges">
                <span className="bk-badge-unionpay">UnionPay</span>
                <span className="bk-badge-alipay">Alipay+</span>
                <span className="bk-badge-banks">ABA · ACLEDA · Wing</span>
              </div>
            </div>
          </div>

          {/* Iconic Curved Bottom-Right Crimson Ribbon Swoop from Reference Standee */}
          <svg
            className="bk-bottom-swoosh"
            viewBox="0 0 180 120"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M36 120 L58 46 C64 26 82 14 104 16 L180 28 L180 78 L112 66 C104 64.5 98 69 95.5 77 L82 120 Z"
              fill="#E1232E"
            />
          </svg>
        </footer>
      </section>
    </div>
  );
};

export default BakongKhqrModal;
