# DropliQ 💧
### Smart Water Management & Precision Irrigation Predictor
#### **Made with ❤️ by Lokesh**

**DropliQ** is a highly sophisticated, full-stack telemetry and diagnostic control panel engineered to maximize agricultural and residential water efficiency. Created by **Lokesh**, this platform pairs physical sensor simulation, predictive machine learning thresholds, a secure SMTP email dispatch hub, and real-time Gemini AI-powered feedback management to provide water operators with complete oversight of their water enclaves.

---

## 🎨 Design Philosophy & Visual Craft

DropliQ rejects standard templated aesthetics in favor of a deliberate, professional visual identity:
* **Elite Light Theme**: Standardized on high-contrast, premium layouts built around sophisticated neutrals, generous negative space, and a mathematically proportioned typographic scale.
* **Awwwards-Inspired Opening Preloader**: On load, operators are greeted by an elegant, hardware-accelerated, non-linear introduction animation. It features interactive liquid morphs, particle mesh glows, real-time diagnostic checks, and a custom cubic-bezier monospace percentage count.
* **Flattened Structural Hierarchy**: Depth is communicated cleanly through subtle borders, negative space, and line heights, avoiding nested-card clutter or visual noise.

---

## 🚀 Key Modules & Capabilities

### 1. Telemetry & Analytics Dashboard
* **Real-Time Moisture Tracker**: Dynamic charting mapping soil saturation, ambient temperatures, and flow metrics.
* **Leak & Drought Warning Indicators**: Live predictive thresholds with automatic alert triggers to minimize pipe cavitation or crop stress.
* **D3 & Recharts Analytics**: Interactive historical telemetry charts depicting cumulative consumption and fluid distribution profiles.

### 2. Connected Email Hub
* **SMTP Configurator**: Operators can link outgoing server hosts, ports, encryption settings, and custom sender identities.
* **Dispatch Outbox**: Fully interactive custom email dispatch form simulating real-world outgoing operator/alert notifications.
* **Outbound Archive Logs**: Structured history tracking of sent messages with quick-delete options.

### 3. Feedback Board & AI Ticket System
* **Operator Review Inbox**: Live board of incoming telemetry issues, feature requests, and system diagnostics submitted by regional fields.
* **Gemini Auto-Analysis**: Integrates the **Gemini 3.6-Flash SDK** server-side to instantly summarize incoming tickets with precise diagnostic observations.
* **Smart Draft Generator**: Automated preparation of official professional replies, which can be custom edited or directly submitted to communication threads.

### 4. Enterprise Identity Management
* **Secure Authentication**: Built-in authentication (integrated with Firebase backend services) protecting critical water valves and control panels from unauthorized access.

---

## 🛠️ Technology Stack

* **Front-End**: React 18+, TypeScript, Motion, Tailwind CSS, Lucide React
* **Back-End**: Node.js, Express, tsx, esbuild
* **Database & Auth**: SQLite/JSON state engine, Firebase Web Services
* **AI Engine**: @google/genai TypeScript SDK (Gemini 3.6-Flash)
* **Data Visualization**: Recharts, D3

---

## 📦 Getting Started

### Prerequisites
* Node.js (v18+)
* npm

### Installation
1. Clone the repository and navigate to the project root:
   ```bash
   cd dropliq
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

### Running the Application

* **Local Development Mode** (boots full-stack Express server + live Vite dev middleware on port 3000):
  ```bash
  npm run dev
  ```
* **Production Build** (compiles client-side assets and bundles the TypeScript Express server to CommonJS):
  ```bash
  npm run build
  ```
* **Production Run** (starts the optimized Node server):
  ```bash
  npm run start
  ```

---

*Engineered with precision for a sustainable tomorrow. Made by Lokesh.*
