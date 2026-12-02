import { Eye, EyeOff, Maximize } from "lucide-react";
import React from "react";
import styles from "./TopRightControls.module.css";

export default function TopRightControls({ hudVisible, setHudVisible }) {
  return (
    <div className={styles["top-right-controls"]}>
      <button
        type="button"
        className={styles["icon-btn"]}
        onClick={() => setHudVisible((v) => !v)}
        title="Toggle HUD (Enter)"
      >
        {hudVisible
          ? <EyeOff size={24} color="#333" />
          : <Eye size={24} color="#333" />}
      </button>
    </div>
  );
}
