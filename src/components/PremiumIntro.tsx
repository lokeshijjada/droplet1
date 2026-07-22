import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Droplets, Sparkles, Shield, Cpu, Cloud, Check } from 'lucide-react';

interface PremiumIntroProps {
  onComplete: () => void;
}

export default function PremiumIntro({ onComplete }: PremiumIntroProps) {
  const [progress, setProgress] = useState(0);
  const [statusIndex, setStatusIndex] = useState(0);
  const [isDismissed, setIsDismissed] = useState(false);

  const statusMessages = [
    { text: 'INITIATING CORE ENCLAVE...', icon: <Shield className="w-3.5 h-3.5 text-blue-400" /> },
    { text: 'LINKING TELEMETRY FLOWS...', icon: <Droplets className="w-3.5 h-3.5 text-sky-400" /> },
    { text: 'CALIBRATING NEURAL PREDICTOR...', icon: <Cpu className="w-3.5 h-3.5 text-emerald-400" /> },
    { text: 'ESTABLISHING DATABASE SYNC...', icon: <Cloud className="w-3.5 h-3.5 text-indigo-400" /> },
    { text: 'ENGAGING SMART VALVE SECURITY...', icon: <Sparkles className="w-3.5 h-3.5 text-amber-400" /> },
    { text: 'SYSTEM SECURED & READY.', icon: <Check className="w-3.5 h-3.5 text-emerald-500" /> }
  ];

  // Smooth realistic loading counter that simulates real system verification
  useEffect(() => {
    let animationFrameId: number;
    let startTime: number | null = null;
    const duration = 2400; // 2.4 seconds total load time for premium feeling

    const updateProgress = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const linearProgress = Math.min(elapsed / duration, 1);

      // Add a custom easing to make the loading speed feel non-linear and bespoke
      // Starts fast, slows down during telemetry calculation, then finishes fast
      let easedProgress;
      if (linearProgress < 0.4) {
        easedProgress = linearProgress * 1.5; // Fast initial jump
      } else if (linearProgress < 0.8) {
        // Slow plateau while doing complex calibrations
        easedProgress = 0.6 + (linearProgress - 0.4) * 0.5;
      } else {
        // Fast completion phase
        easedProgress = 0.8 + (linearProgress - 0.8) * 1.0;
      }

      const calculatedProgress = Math.min(Math.floor(easedProgress * 100), 100);
      setProgress(calculatedProgress);

      // Map progress range to status index
      if (calculatedProgress < 20) {
        setStatusIndex(0);
      } else if (calculatedProgress < 45) {
        setStatusIndex(1);
      } else if (calculatedProgress < 65) {
        setStatusIndex(2);
      } else if (calculatedProgress < 85) {
        setStatusIndex(3);
      } else if (calculatedProgress < 99) {
        setStatusIndex(4);
      } else {
        setStatusIndex(5);
      }

      if (linearProgress < 1) {
        animationFrameId = requestAnimationFrame(updateProgress);
      } else {
        // Auto dismiss with an elegant delay once it reaches 100%
        setTimeout(() => {
          setIsDismissed(true);
          // Wait for exit animations to complete before callback
          setTimeout(() => {
            onComplete();
          }, 900);
        }, 600);
      }
    };

    animationFrameId = requestAnimationFrame(updateProgress);
    return () => cancelAnimationFrame(animationFrameId);
  }, [onComplete]);

  // Brand Name letter reveal animation parameters
  const brandLetters = "DropliQ".split("");
  
  const containerVariants = {
    hidden: { opacity: 1 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08,
      },
    },
  };

  const letterVariants = {
    hidden: { y: 120, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1,
      transition: {
        duration: 0.8,
        ease: [0.16, 1, 0.3, 1] // Custom premium cubic bezier
      },
    },
  };

  return (
    <AnimatePresence>
      {!isDismissed && (
        <div className="fixed inset-0 z-[9999] overflow-hidden flex flex-col justify-between p-8 md:p-12 bg-[#05070c]" id="awwwards-preloader-root">
          
          {/* TOP CURTAIN PANELS FOR LIQUID DISMISSAL */}
          <div className="absolute inset-0 pointer-events-none flex flex-col z-[100]" id="curtain-container">
            {/* Split shutter screen effect */}
            <motion.div 
              initial={{ y: '0%' }}
              exit={{ y: '-100%' }}
              transition={{ duration: 0.85, ease: [0.85, 0, 0.15, 1], delay: 0 }}
              className="absolute top-0 left-0 w-full h-[51%] bg-[#05070c] border-b border-blue-950/20"
            />
            <motion.div 
              initial={{ y: '0%' }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.85, ease: [0.85, 0, 0.15, 1], delay: 0 }}
              className="absolute bottom-0 left-0 w-full h-[51%] bg-[#05070c] border-t border-blue-950/20"
            />
          </div>

          {/* BACKGROUND PREMIUM GRID & GLOWS */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-30 z-0">
            {/* Ambient mesh gradient */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[120px] animate-pulse" />
            <div className="absolute bottom-1/4 left-1/3 w-[300px] h-[300px] bg-emerald-500/5 rounded-full blur-[90px]" />
            
            {/* Tech line grid */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)]" />
          </div>

          {/* TOP ROW: LOGO & BRAND DESCRIPTION */}
          <div className="relative z-10 flex justify-between items-center w-full">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-600/10 border border-blue-500/20 flex items-center justify-center">
                <Droplets className="w-4 h-4 text-blue-500 animate-pulse" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.25em] text-blue-500">DropliQ AI</span>
            </div>
            
            <div className="hidden sm:flex items-center gap-1.5 bg-blue-950/20 border border-blue-900/30 px-3 py-1 rounded-full text-[9px] font-bold text-slate-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
              <span>SECURE PROTOCOL V3.6</span>
            </div>
          </div>

          {/* MIDDLE ROW: MAIN GIANT TYPOGRAPHY REVEAL & LIQUID MORPH */}
          <div className="relative z-10 flex flex-col items-center justify-center my-auto py-12">
            
            {/* Morphing Water Droplet SVG in background of word */}
            <div className="absolute w-[240px] md:w-[320px] h-[240px] md:h-[320px] opacity-[0.08] pointer-events-none">
              <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" className="w-full h-full text-blue-400 fill-current">
                <path d="M40.1,-60.5C51.6,-53.4,60.5,-41.8,66.4,-28.9C72.3,-16,75.2,-1.7,73.4,12.1C71.6,25.9,65.1,39.2,55.3,49.8C45.5,60.4,32.3,68.2,18.4,70.9C4.5,73.5,-10.1,70.9,-23.4,65.1C-36.8,59.3,-48.9,50.3,-58.5,38.9C-68.1,27.5,-75.2,13.7,-76.3,-0.6C-77.4,-14.9,-72.5,-29.8,-63.9,-41.7C-55.3,-53.7,-42.9,-62.7,-30.2,-68.9C-17.4,-75.2,-4.3,-78.6,4.3,-84.5C12.9,-90.4,28.6,-67.7,40.1,-60.5Z" transform="translate(100 100)" className="animate-[spin_12s_linear_infinite]" />
              </svg>
            </div>

            {/* Giant Title with premium reveal mask */}
            <div className="overflow-hidden h-20 md:h-32 mb-4 flex items-center justify-center">
              <motion.div 
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="flex"
              >
                {brandLetters.map((letter, idx) => (
                  <motion.span
                    key={idx}
                    variants={letterVariants}
                    className="text-5xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-b from-white via-slate-200 to-slate-500 tracking-tight"
                  >
                    {letter}
                  </motion.span>
                ))}
              </motion.div>
            </div>

            {/* Sub-label under logo */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="text-center flex flex-col items-center gap-2"
            >
              <h1 className="text-xs md:text-sm font-bold text-slate-400 tracking-[0.15em] uppercase">
                Smart Water Guard & Irrigation Predictor
              </h1>
              <span className="text-[10px] font-black tracking-[0.25em] text-emerald-400 uppercase bg-emerald-950/40 border border-emerald-800/40 px-3 py-1 rounded-full">
                MADE BY LOKESH
              </span>
            </motion.div>
          </div>

          {/* BOTTOM ROW: MULTI-PART STATS, PROGRESS & LUXURY COUNTER */}
          <div className="relative z-10 w-full grid grid-cols-1 md:grid-cols-3 gap-6 items-end border-t border-slate-900 pt-8">
            
            {/* Status updates column */}
            <div className="flex flex-col gap-2.5 text-left order-2 md:order-1">
              <span className="text-[9px] font-black tracking-widest text-slate-500 uppercase">TELEMETRY DIAGNOSTICS</span>
              
              <AnimatePresence mode="wait">
                <motion.div 
                  key={statusIndex}
                  initial={{ opacity: 0, x: -15 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 15 }}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  className="flex items-center gap-2.5 bg-slate-950/40 border border-slate-900/60 px-3.5 py-2 rounded-xl w-fit"
                >
                  {statusMessages[statusIndex].icon}
                  <span className="text-[10px] font-extrabold text-slate-300 tracking-wider">
                    {statusMessages[statusIndex].text}
                  </span>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Visual Circular or Bar Progress */}
            <div className="flex flex-col gap-2 w-full order-3 md:order-2">
              <div className="flex justify-between items-center text-[9px] font-black text-slate-500 tracking-widest uppercase">
                <span>VERIFYING CORE BALANCES</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1 bg-slate-950 rounded-full overflow-hidden border border-slate-900/50 p-[1px]">
                <motion.div 
                  className="h-full bg-gradient-to-r from-blue-600 via-sky-500 to-emerald-500 rounded-full"
                  initial={{ width: '0%' }}
                  animate={{ width: `${progress}%` }}
                  transition={{ ease: 'easeOut', duration: 0.1 }}
                />
              </div>
            </div>

            {/* Big Awwwards Monospace Percentage Counter */}
            <div className="flex justify-end items-baseline gap-1 order-1 md:order-3">
              <motion.span 
                className="text-6xl md:text-8xl font-black text-slate-200 tracking-tighter select-none font-mono"
                id="preloader-percent-counter"
              >
                {progress.toString().padStart(3, '0')}
              </motion.span>
              <span className="text-xl md:text-2xl font-black text-blue-500 select-none">%</span>
            </div>

          </div>

        </div>
      )}
    </AnimatePresence>
  );
}
