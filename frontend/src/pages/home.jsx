import React, { useContext, useState } from "react";
import withAuth from "../utils/withAuth";
import { useNavigate } from "react-router-dom";
import { Button } from "@mui/material";
import RestoreIcon from "@mui/icons-material/Restore";
import LogoutIcon from "@mui/icons-material/Logout";
import VideoCallIcon from "@mui/icons-material/VideoCall";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import KeyboardIcon from "@mui/icons-material/Keyboard";
import { AuthContext } from "../contexts/AuthContext";
import styles from "../styles/home.module.css";

function HomeComponent() {
  const navigate = useNavigate();
  const [meetingCode, setMeetingCode] = useState("");
  const [error, setError] = useState("");

  const { addToUserHistory, userData } = useContext(AuthContext);

  const displayName = userData?.name || userData?.username || "";

  // Join existing meeting
  const handleJoinVideoCall = async (e) => {
    if (e) e.preventDefault();
    const cleanCode = meetingCode.trim();
    if (!cleanCode) {
      setError("Please enter a meeting code to continue.");
      return;
    }
    setError("");

    try {
      await addToUserHistory(cleanCode);
    } catch (err) {
      console.error("Error adding to history:", err);
    }
    navigate(`/${cleanCode}`);
  };

  // Start instant new meeting
  const handleStartNewMeeting = async () => {
    const part1 = Math.random().toString(36).substring(2, 6);
    const part2 = Math.random().toString(36).substring(2, 6);
    const newCode = `meet-${part1}-${part2}`;

    try {
      await addToUserHistory(newCode);
    } catch (err) {
      console.error("Error adding to history:", err);
    }
    navigate(`/${newCode}`);
  };

  // Logout handler
  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/auth");
  };

  return (
    <div className={styles.homeContainer}>
      {/* Modern Navigation Bar */}
      <header className={styles.navbar}>
        <div className={styles.navBrand} onClick={() => navigate("/home")}>
          <span className={styles.logoDot}></span>
          <span className={styles.brandTitle}>Meetora</span>
        </div>

        <div className={styles.navActions}>
          {displayName && (
            <div className={styles.userBadge}>
              <div className={styles.userAvatar}>
                {displayName.charAt(0).toUpperCase()}
              </div>
              <span>{displayName}</span>
            </div>
          )}

          <button
            className={styles.historyBtn}
            onClick={() => navigate("/history")}
            title="View Meeting History"
          >
            <RestoreIcon style={{ fontSize: "18px" }} />
            <span>History</span>
          </button>

          <button
            className={styles.logoutBtn}
            onClick={handleLogout}
            title="Log out of Meetora"
          >
            <LogoutIcon style={{ fontSize: "17px" }} />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Main Hero Section */}
      <main className={styles.heroSection}>
        <div className={styles.heroLeft}>
          <h1 className={styles.heroTitle}>
            Premium Video Meetings, Made{" "}
            <span className={styles.gradientText}>Effortless</span>
          </h1>

          <p className={styles.heroSubtitle}>
            Connect, collaborate, and share with crystal-clear WebRTC video,
            low-latency audio, real-time messaging, and secure instant rooms.
          </p>

          <div className={styles.actionCard}>
            <form onSubmit={handleJoinVideoCall} className={styles.actionRow}>
              <div className={styles.inputWrapper}>
                <KeyboardIcon className={styles.inputIcon} />
                <input
                  type="text"
                  placeholder="Enter a meeting code (e.g. meet-xyz)"
                  value={meetingCode}
                  onChange={(e) => {
                    setMeetingCode(e.target.value);
                    if (error) setError("");
                  }}
                  className={styles.meetingInput}
                />
              </div>

              <Button
                type="submit"
                variant="contained"
                className={styles.joinButton}
              >
                <span>Join Meeting</span>
                <ArrowForwardIcon style={{ fontSize: "18px" }} />
              </Button>
            </form>

            {error && <p className={styles.errorText}>⚠️ {error}</p>}

            <div className={styles.actionDivider}>or start immediately</div>

            <Button
              onClick={handleStartNewMeeting}
              className={styles.startNewMeetingBtn}
            >
              <VideoCallIcon className={styles.startNewMeetingIcon} />
              <span>Start New Instant Meeting</span>
            </Button>

            <div className={styles.actionFooterHint}>
              <span className={styles.hintItem}>🔒 End-to-end encrypted</span>
              <span className={styles.hintItem}>⚡ Zero install required</span>
            </div>
          </div>
        </div>
      </main>

      {/* Sleek Minimalist Footer */}
      <footer className={styles.footer}>
        <div className={styles.footerLeft}>
          <span className={styles.footerDot}></span>
          <span>Meetora • Modern Video Collaboration Platform</span>
        </div>
        <div className={styles.footerRight}>
          <span>Ready for business & personal meetings</span>
        </div>
      </footer>
    </div>
  );
}

export default withAuth(HomeComponent);
