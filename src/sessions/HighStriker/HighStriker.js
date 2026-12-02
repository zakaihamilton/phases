import React, { useCallback, useEffect, useRef, useState } from "react";
import NarrativePanel from "./components/NarrativePanel";
import NavigationControls from "./components/NavigationControls";
import TopRightControls from "./components/TopRightControls";
import { scenes, towerLevels } from "./data";
import GameEngine from "./GameEngine";
import styles from "./HighStriker.module.css";

export default function HighStriker() {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);

  const getInitialState = () => {
    if (typeof window === "undefined") {
      return { scene: 0, step: 0 };
    }
    const hash = window.location.hash.replace("#", "");
    if (hash.startsWith("high-striker/")) {
      const parts = hash.replace("high-striker/", "").split("/");
      const scene = Number.parseInt(parts[0], 10);
      const step = Number.parseInt(parts[1], 10);
      if (!Number.isNaN(scene) && !Number.isNaN(step)) {
        return {
          scene: Math.max(0, Math.min(scenes.length - 1, scene)),
          step: Math.max(0, Math.min(towerLevels.length - 1, step)),
        };
      }
    }
    return { scene: 0, step: 0 };
  };

  const [initialState] = useState(getInitialState);
  const [currentScene, setCurrentScene] = useState(initialState.scene);
  const [purificationStep, setPurificationStep] = useState(initialState.step);
  const [isAnimating, setIsAnimating] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);

  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.purificationStep = purificationStep;
    }
  }, [purificationStep]);

  const sceneData = scenes[currentScene];

  useEffect(() => {
    if (canvasRef.current) {
      const { scene: initScene, step: initStep } = initialState;
      engineRef.current = new GameEngine(canvasRef.current);
      engineRef.current.purificationStep = initStep;

      // Sync engine with initial state immediately
      if (initScene >= 3 && initScene < 5) {
        engineRef.current.activeTargetLevel = towerLevels[initStep].id;
      } else {
        engineRef.current.activeTargetLevel = -1;
      }
      if (initScene === 5) {
        engineRef.current.playSequence("CONCLUSION", 0, null);
      } else if (initScene === 4) {
        engineRef.current.playSequence(
          "FULL_HIT",
          towerLevels[initStep].ratio,
          null,
        );
      } else if (initScene === 3) {
        engineRef.current.playSequence("SHOOT", 1.0, null);
      } else if (initScene === 2) {
        engineRef.current.playSequence("SWING_IMPACT", 0, null);
      } else if (initScene === 1) {
        engineRef.current.playSequence("WINDUP", 0, null);
      }

      engineRef.current.start();
    }
    return () => {
      if (engineRef.current) {
        engineRef.current.stop();
      }
    };
  }, [initialState]);

  useEffect(() => {
    window.location.hash = `high-striker/${currentScene}/${purificationStep}`;
  }, [currentScene, purificationStep]);

  const processNavigation = useCallback(
    (forward) => {
      let nextScene = currentScene;
      let nextStep = purificationStep;

      if (forward) {
        if (currentScene === 4) {
          // Purification Step
          if (purificationStep < 4) {
            nextStep = purificationStep + 1;
          } else {
            nextScene = 5; // Move to Conclusion
            nextStep = 0;
          }
        } else if (currentScene < 5) {
          nextScene = currentScene + 1;
          nextStep = 0;
        } else return;
      } else {
        if (currentScene === 4 && purificationStep > 0) {
          nextStep = purificationStep - 1;
        } else if (currentScene > 0) {
          nextScene = currentScene - 1;
          if (nextScene === 4) {
            nextStep = 4;
          }
        } else return;
      }

      setCurrentScene(nextScene);
      setPurificationStep(nextStep);

      const engine = engineRef.current;
      if (!engine) return;

      const completeAnim = () => setIsAnimating(false);

      // Keep active target level dynamically attached in scene 4
      if (nextScene >= 3 && nextScene < 5) {
        engine.activeTargetLevel = towerLevels[nextStep].id;
      } else {
        engine.activeTargetLevel = -1;
      }

      if (nextScene === 0) {
        engine.playSequence("RESET_IDLE", 0, null);
      } else if (nextScene === 1) {
        setIsAnimating(true);
        engine.playSequence("WINDUP", 0, completeAnim);
      } else if (nextScene === 2) {
        if (currentScene === 3) engine.puckY = 0;
        setIsAnimating(true);
        engine.playSequence("SWING_IMPACT", 0, completeAnim);
      } else if (nextScene === 3) {
        setIsAnimating(true);
        if (engine.animState === "IDLE" || engine.animState === "WINDUP_HOLD") {
          engine.hammerAngle = Math.PI * 0.85;
        }
        engine.playSequence("SHOOT", 1.0, completeAnim);
      } else if (nextScene === 4) {
        setIsAnimating(true);
        const level = towerLevels[nextStep];
        engine.playSequence(
          "FULL_HIT",
          level ? level.ratio : 1.0,
          completeAnim,
        );
      } else if (nextScene === 5) {
        engine.playSequence("CONCLUSION", 0, null);
      }
    },
    [currentScene, purificationStep],
  );

  const nextStepFn = useCallback(
    () => processNavigation(true),
    [processNavigation],
  );
  const prevStepFn = useCallback(
    () => processNavigation(false),
    [processNavigation],
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        window.location.hash = "";
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        setHudVisible((v) => !v);
        return;
      }
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        nextStepFn();
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevStepFn();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [nextStepFn, prevStepFn]);

  useEffect(() => {
    let touchStartX = 0;
    let touchEndX = 0;

    const handleTouchStart = (e) => {
      touchStartX = e.changedTouches[0].screenX;
    };

    const handleTouchEnd = (e) => {
      touchEndX = e.changedTouches[0].screenX;
      const diff = touchEndX - touchStartX;
      const threshold = 50;

      if (Math.abs(diff) > threshold) {
        if (diff > 0) {
          // Swipe Right -> Previous
          processNavigation(false);
        } else {
          // Swipe Left -> Next
          processNavigation(true);
        }
      }
    };

    const container = document.querySelector(`.${styles["app-container"]}`);
    if (container) {
      container.addEventListener("touchstart", handleTouchStart, {
        passive: true,
      });
      container.addEventListener("touchend", handleTouchEnd, { passive: true });
    }

    return () => {
      if (container) {
        container.removeEventListener("touchstart", handleTouchStart);
        container.removeEventListener("touchend", handleTouchEnd);
      }
    };
  }, [processNavigation]);

  return (
    <div className={styles["app-container"]}>
      <div className={styles.noise} />
      <canvas ref={canvasRef} className={styles["game-canvas"]} />

      <TopRightControls hudVisible={hudVisible} setHudVisible={setHudVisible} />

      <NarrativePanel
        currentScene={currentScene}
        sceneData={sceneData}
        purificationStep={purificationStep}
        hudVisible={hudVisible}
      />

      <NavigationControls
        prevStepFn={prevStepFn}
        nextStepFn={nextStepFn}
        currentScene={currentScene}
        isAnimating={isAnimating}
        hudVisible={hudVisible}
        scenesCount={scenes.length}
        purificationStep={purificationStep}
      />
    </div>
  );
}
