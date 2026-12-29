import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import './fonts.css';
import "./index.css";
import "./catalog.css";
import "./public-motion.css";
import "./arranger.css";
import "./process-journey.css";
import "./message-action.css";
import "./theme-ideas.css";
import "./styles/animations.css";
import "./refresh.css";
import "./sections.css";
import "./polish.css";
import "./modern.css";
import "./components/showcase.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <BootSplashDismiss />
  </StrictMode>,
);

/** Reveal the mounted app without waiting for fonts or below-the-fold images. */
function BootSplashDismiss() {
  useEffect(()=>{
    const splash=document.getElementById('boot-splash');
    if(!splash) { document.documentElement.classList.add('splash-done'); return; }
    const quick=splash.classList.contains('is-quick') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const started=(window as Window & {__bootStart?:number}).__bootStart??0;
    let timer=0, removeTimer=0, frame=0;
    frame=requestAnimationFrame(()=>{
      timer=window.setTimeout(()=>{
        splash.classList.add('is-done');
        document.documentElement.classList.add('splash-done');
        removeTimer=window.setTimeout(()=>splash.remove(),300);
      },Math.max(0,(quick?0:650)-(performance.now()-started)));
    });
    return ()=>{cancelAnimationFrame(frame);window.clearTimeout(timer);window.clearTimeout(removeTimer);};
  },[]);
  return null;
}
