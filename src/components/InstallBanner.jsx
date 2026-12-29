// src/components/InstallBanner.jsx
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { X, DeviceMobile, Export, PlusSquare } from '@phosphor-icons/react'
import { t } from '../lib/language';
import { tNodes } from '../lib/translateNodes';

function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isIOSChrome() {
  return /CriOS/i.test(navigator.userAgent);
}

function isInStandaloneMode() {
  return (
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

export default function InstallBanner() {
  const location = useLocation();
  const ios = isIOS();
  const iosChrome = isIOSChrome();
  const [show, setShow] = useState(() => (
    ios && !isInStandaloneMode()
  ));
  const [dismissed, setDismissed] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  const isEmailConfirmation =
    location.pathname === "/email-confirmed" ||
    new URLSearchParams(location.search).has("code") ||
    location.hash.includes("access_token");

  useEffect(() => {
    if (isInStandaloneMode() || dismissed) return;

    if (!ios) {
      const handler = (e) => {
        e.preventDefault();
        setDeferredPrompt(e);
        setShow(true);
      };
      window.addEventListener("beforeinstallprompt", handler);
      return () => window.removeEventListener("beforeinstallprompt", handler);
    }
  }, [dismissed, ios]);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") dismiss();
    }
  };

  const dismiss = () => {
    setDismissed(true);
    setShow(false);
  };

  if (isInStandaloneMode() || !show || isEmailConfirmation) return null;

  return (
    <div data-update-wait className="install-banner" style={styles.overlay}>
      <div style={styles.banner}>
        <button onClick={dismiss} style={styles.closeBtn} aria-label={t('닫기')}>
          <X size={20} weight="bold" color="var(--install-muted)" />
        </button>

        <div style={styles.iconWrapper}>
          <img src="/icon-192.png" alt="uvain" style={styles.icon} />
        </div>

        <div style={styles.titleRow}>
          <p style={styles.title}>{t('앱으로 더 편하게 사용하세요')}</p>
        </div>
        <p style={styles.subtitle}>
          {t('홈 화면에 추가하면 앱처럼 빠르게 실행할 수 있습니다.')}
        </p>

        {ios ? (
          <div style={styles.iosGuide}>
            <div style={styles.iosGrid}>
              <span style={styles.stepNum}>1</span>
              <span style={styles.stepContent}>
                {tNodes(iosChrome ? '상단의 {button}을 탭하세요' : '하단의 {button}을 탭하세요', {
                  button: (
                    <strong style={styles.stepText}>
                      {t('공유 버튼')} <Export size={14} weight="bold" style={{ verticalAlign: "middle" }} />
                    </strong>
                  ),
                })}
              </span>

              <span style={styles.stepNum}>2</span>
              <span style={styles.stepContent}>
                {tNodes('{button}를 선택하세요', {
                  button: (
                    <strong style={styles.stepText}>
                      {t('홈 화면에 추가')} <PlusSquare size={14} weight="bold" style={{ verticalAlign: "middle" }} />
                    </strong>
                  ),
                })}
              </span>

              <span style={styles.stepNum}>3</span>
              <span style={styles.stepContent}>
                {tNodes('오른쪽 상단의 {button}를 탭하세요', {
                  button: <strong style={styles.stepText}>{t('추가')}</strong>,
                })}
              </span>
            </div>
          </div>
        ) : (
          <button onClick={handleInstall} style={styles.installBtn}>
            <DeviceMobile size={18} weight="bold" />
            {t('홈 화면에 추가하기')}
          </button>
        )}

        <button onClick={dismiss} style={styles.laterBtn}>
          {t('나중에 하기')}
        </button>
      </div>
    </div>
  );
}

const styles = {
  overlay: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.5)",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    zIndex: 9999,
    padding: "0 0 env(safe-area-inset-bottom)",
  },
  banner: {
    backgroundColor: "var(--install-bg)",
    borderRadius: "20px 20px 0 0",
    padding: "24px 20px 32px",
    width: "100%",
    maxWidth: "480px",
    textAlign: "center",
    position: "relative",
    boxShadow: "0 -4px 24px rgba(0,0,0,0.15)",
  },
  closeBtn: {
    position: "absolute",
    top: "14px",
    right: "16px",
    background: "none",
    border: "none",
    cursor: "pointer",
    padding: "4px",
    display: "flex",
    alignItems: "center",
  },
  iconWrapper: {
    marginBottom: "12px",
  },
  icon: {
    width: "64px",
    height: "64px",
    borderRadius: "14px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
  },
  titleRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: "6px",
  },
  title: {
    fontSize: "20px",
    fontWeight: "700",
    margin: 0,
    color: "var(--install-text)",
  },
  subtitle: {
    fontSize: "14px",
    color: "var(--install-subtext)",
    margin: "0 0 20px",
    lineHeight: "1.5",
  },
  iosGuide: {
    backgroundColor: "var(--install-panel)",
    borderRadius: "12px",
    padding: "14px 16px",
    marginBottom: "16px",
    display: "flex",
    justifyContent: "center",
  },
  iosGrid: {
    display: "inline-grid",
    gridTemplateColumns: "22px 1fr",
    alignItems: "center",
    gap: "8px 10px",
  },
  stepNum: {
    backgroundColor: "var(--install-strong)",
    color: "var(--install-on-strong)",
    borderRadius: "50%",
    width: "22px",
    height: "22px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "12px",
    fontWeight: "700",
    flexShrink: 0,
  },
  stepContent: {
    fontSize: "14px",
    color: "var(--install-text)",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "4px",
    textAlign: "left",
  },
  stepText: {
    display: "inline-flex",
    alignItems: "center",
    gap: "3px",
  },
  installBtn: {
    width: "100%",
    padding: "14px",
    backgroundColor: "var(--install-strong)",
    color: "var(--install-on-strong)",
    border: "none",
    borderRadius: "12px",
    fontSize: "15px",
    fontWeight: "600",
    cursor: "pointer",
    marginBottom: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
  },
  laterBtn: {
    background: "none",
    border: "none",
    color: "var(--install-muted)",
    fontSize: "14px",
    cursor: "pointer",
    padding: "4px",
  },
};
