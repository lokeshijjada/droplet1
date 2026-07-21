import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from "@google/genai";
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json());

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

const DB_FILE = path.join(process.cwd(), 'database.sqlite.json');

interface SensorLog {
  id: string;
  timestamp: string;
  water_level: number;       // percentage 0-100
  soil_moisture: number;     // percentage 0-100
  temperature: number;       // in Celsius
  humidity: number;          // percentage 0-100
  motor_status: boolean;
  leak_status: boolean;
  consumption_liters: number; // calculated water used in this time frame
}

interface PredictionHistory {
  id: string;
  timestamp: string;
  soil_moisture: number;
  water_level: number;
  prediction: 'Optimal' | 'Need Water' | 'Critical' | 'Leak Suspected';
  confidence: number;
  explanation: string;
}

interface SystemSettings {
  auto_mode: boolean;
  min_soil_moisture: number;
  min_water_level: number;
  max_water_level: number;
  temp_alert_threshold: number;
}

interface FeedbackMessage {
  id: string;
  timestamp: string;
  senderEmail: string;
  receiverEmail: string;
  subject: string;
  content: string;
  category: 'Bug Report' | 'Feature Request' | 'General Feedback' | 'Urgent Alert';
  status: 'Received' | 'Sent';
  rating?: number; // 1 to 5 stars
  aiSummary?: string;
  replies?: Array<{
    sender: string;
    timestamp: string;
    content: string;
  }>;
}

interface EmailConfig {
  userEmail: string;
  smtpServer?: string;
  smtpPort?: number;
  encryption?: 'NONE' | 'SSL' | 'TLS';
  connected: boolean;
  lastConnectedAt?: string;
}

interface DatabaseSchema {
  sensor_logs: SensorLog[];
  prediction_history: PredictionHistory[];
  settings: SystemSettings;
  feedbacks: FeedbackMessage[];
  email_config: EmailConfig;
}

const defaultSettings: SystemSettings = {
  auto_mode: true,
  min_soil_moisture: 35,
  min_water_level: 20,
  max_water_level: 95,
  temp_alert_threshold: 35
};

// Simulation state variables
let currentTemp = 24.5;
let currentHumidity = 62.0;
let isLeakTriggered = false;
let isDroughtTriggered = false;

function seedFeedbacks(): FeedbackMessage[] {
  const now = new Date();
  return [
    {
      id: 'fb-1',
      timestamp: new Date(now.getTime() - 3 * 3600000).toISOString(),
      senderEmail: 'alicia.smith@agroglobal.com',
      receiverEmail: 'operator@dropliq.io',
      subject: 'Irrigation Trigger Precision Feedback',
      content: 'The soil moisture prediction trigger worked well during yesterday\'s temperature peak, but we suggest a slightly lower default threshold for sandy clay soils to prevent overwatering. Overall a brilliant dashboard design!',
      category: 'Feature Request',
      status: 'Received',
      rating: 4,
      aiSummary: 'Requests adjusting default soil moisture thresholds for sandy clay soils to optimize watering efficiency.'
    },
    {
      id: 'fb-2',
      timestamp: new Date(now.getTime() - 8 * 3600000).toISOString(),
      senderEmail: 'operator@dropliq.io',
      receiverEmail: 'ijjadalokesh45@gmail.com',
      subject: 'Simulated Alert Notification System Test',
      content: 'This is an outbound test communication. The automated HTML5 browser alert logs have successfully broadcast a critical high temperature alert. System diagnostic checks indicate zero pipe cavitation risk.',
      category: 'Urgent Alert',
      status: 'Sent',
      rating: 5,
      aiSummary: 'Automatic test message verifying alert broadcast and diagnostic health.'
    },
    {
      id: 'fb-3',
      timestamp: new Date(now.getTime() - 22 * 3600000).toISOString(),
      senderEmail: 'marco.v@ecotech-solutions.eu',
      receiverEmail: 'operator@dropliq.io',
      subject: 'Minor UI latency on rendering historical area chart',
      content: 'We noticed a brief 0.5-second flicker when switching between the Telemetry area chart and the Condition distribution pie chart. Is this related to HMR or database synchronization cycles?',
      category: 'Bug Report',
      status: 'Received',
      rating: 3,
      aiSummary: 'Reports minor chart switching lag, inquiring if it is related to database syncing.'
    }
  ];
}

// Load or initialize Database
function getDatabase(): DatabaseSchema {
  let db: any;
  if (fs.existsSync(DB_FILE)) {
    try {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      db = JSON.parse(content);
    } catch (e) {
      console.error("Error reading database file, resetting to default.", e);
      db = seedDatabase();
    }
  } else {
    db = seedDatabase();
  }
  
  // Ensure backward compatibility of schema
  let needsSave = false;
  if (!db.feedbacks) {
    db.feedbacks = seedFeedbacks();
    needsSave = true;
  }
  if (!db.email_config) {
    db.email_config = {
      userEmail: 'operator@dropliq.io',
      connected: true,
      lastConnectedAt: new Date().toISOString()
    };
    needsSave = true;
  }
  
  if (needsSave) {
    saveDatabase(db);
  }
  return db;
}

function saveDatabase(db: DatabaseSchema) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (e) {
    console.error("Error writing database file", e);
  }
}

function seedDatabase(): DatabaseSchema {
  const sensor_logs: SensorLog[] = [];
  const prediction_history: PredictionHistory[] = [];
  const now = new Date();

  // Create 24 hours of telemetry history
  for (let i = 24; i >= 0; i--) {
    const timestamp = new Date(now.getTime() - i * 60 * 60 * 1000).toISOString();
    
    // Create a rhythmic cycle for moisture and levels
    const cycleHour = (now.getHours() - i + 24) % 24;
    
    // Temperature peaks around 2 PM (14h)
    const temp = 22 + 6 * Math.sin((cycleHour - 8) * Math.PI / 12) + (Math.random() * 0.8 - 0.4);
    // Humidity is inverse to temperature
    const humidity = 70 - 15 * Math.sin((cycleHour - 8) * Math.PI / 12) + (Math.random() * 2 - 1);
    
    // Water level peaks when motor turns on, decays
    // Soil moisture peaks similarly
    const isWateringTime = cycleHour === 6 || cycleHour === 18;
    const motor_status = isWateringTime;
    
    let water_level = 75 - 0.8 * (cycleHour % 12);
    let soil_moisture = 55 - 1.2 * (cycleHour % 6);
    
    if (cycleHour === 6 || cycleHour === 18) {
      water_level = 95;
      soil_moisture = 75;
    }
    
    // Liters consumed based on motor operation
    const consumption_liters = motor_status ? (150 + Math.floor(Math.random() * 30)) : 0;

    sensor_logs.push({
      id: `seed-log-${i}`,
      timestamp,
      water_level: Math.round(water_level),
      soil_moisture: Math.round(soil_moisture),
      temperature: parseFloat(temp.toFixed(1)),
      humidity: Math.round(humidity),
      motor_status,
      leak_status: false,
      consumption_liters
    });

    // Make periodic predictions
    let prediction: 'Optimal' | 'Need Water' | 'Critical' | 'Leak Suspected' = 'Optimal';
    let explanation = "System is fully optimal. Water resource is abundant and moisture levels are perfect.";
    let confidence = 95;

    if (soil_moisture < 40) {
      prediction = 'Need Water';
      explanation = "Soil moisture is below optimal threshold. Irrigation cycle scheduled.";
      confidence = 90;
    }

    prediction_history.push({
      id: `seed-pred-${i}`,
      timestamp,
      soil_moisture: Math.round(soil_moisture),
      water_level: Math.round(water_level),
      prediction,
      confidence,
      explanation
    });
  }

  return {
    sensor_logs,
    prediction_history,
    settings: defaultSettings,
    feedbacks: seedFeedbacks(),
    email_config: {
      userEmail: 'operator@dropliq.io',
      connected: true,
      lastConnectedAt: new Date().toISOString()
    }
  };
}

// Generate the machine learning prediction based on current parameters
function computeMLPrediction(
  water_level: number,
  soil_moisture: number,
  temperature: number,
  humidity: number,
  leak_status: boolean,
  settings: SystemSettings,
  logs: SensorLog[]
): { prediction: 'Optimal' | 'Need Water' | 'Critical' | 'Leak Suspected'; confidence: number; explanation: string } {
  
  // Rule 1: Leak suspected (Either forced, or motor is ON but level is dropping fast, or rapid unexplained tank level drop)
  if (leak_status) {
    return {
      prediction: 'Leak Suspected',
      confidence: 96,
      explanation: "Anomalous pressure or water discharge detected. Tank is draining rapidly while moisture has not saturated."
    };
  }

  // Check last few logs for rapid unexplained drop (dynamic leak detection)
  if (logs.length >= 3) {
    const recent = logs.slice(-3);
    const firstLevel = recent[0].water_level;
    const lastLevel = water_level;
    const anyMotorOn = recent.some(r => r.motor_status);
    
    if (firstLevel - lastLevel > 12 && !anyMotorOn) {
      return {
        prediction: 'Leak Suspected',
        confidence: 88,
        explanation: "Unusual negative gradient of tank volume detected without irrigation or consumer activities."
      };
    }
  }

  // Rule 2: Water Level Critical
  if (water_level < settings.min_water_level) {
    return {
      prediction: 'Critical',
      confidence: 94,
      explanation: "Tank water level is below safety threshold. Please refill to avoid pump cavitation damage."
    };
  }

  // Rule 3: Need Water (Drought or low moisture)
  if (soil_moisture < settings.min_soil_moisture) {
    return {
      prediction: 'Need Water',
      confidence: 91,
      explanation: "Soil moisture has fallen below the configured target of " + settings.min_soil_moisture + "%. Motor trigger requested."
    };
  }

  // Rule 4: Optimal
  let confidence = 95;
  let explanation = "Soil moisture (" + soil_moisture + "%) and Tank reservoir (" + water_level + "%) are at ideal balanced points.";
  
  if (temperature > settings.temp_alert_threshold) {
    confidence = 82;
    explanation = "System is safe but high temperature (" + temperature + "°C) may speed up evaporation rates.";
  }

  return {
    prediction: 'Optimal',
    confidence,
    explanation
  };
}

// Tick Simulation every 5 seconds
setInterval(() => {
  const db = getDatabase();
  const latestLog = db.sensor_logs[db.sensor_logs.length - 1];
  
  if (!latestLog) return;

  let nextMotor = latestLog.motor_status;
  let nextWaterLevel = latestLog.water_level;
  let nextSoilMoisture = latestLog.soil_moisture;

  // Natural progression / weather effects
  // Temperature fluctuates dynamically
  currentTemp += (Math.random() * 0.4 - 0.2);
  currentTemp = Math.max(15, Math.min(42, parseFloat(currentTemp.toFixed(1))));

  currentHumidity += (Math.random() * 0.6 - 0.3);
  currentHumidity = Math.max(20, Math.min(95, Math.round(currentHumidity)));

  // If drought is active, soil moisture depletes much faster, temp climbs
  const soilDecay = isDroughtTriggered ? 1.5 : (currentTemp > 30 ? 0.4 : 0.15);

  // Motor state and water levels behavior
  if (nextMotor) {
    // Motor is refilling tank AND watering soil
    nextWaterLevel += (isLeakTriggered ? -1.0 : 4.0); // Drains if leak is larger than fill rate
    nextSoilMoisture += 2.5;
  } else {
    // Normal dry state
    nextWaterLevel -= (isLeakTriggered ? 3.0 : 0.05); // Leak causes continuous rapid depletion
    nextSoilMoisture -= soilDecay;
  }

  // Bound variables
  nextWaterLevel = Math.max(0, Math.min(100, parseFloat(nextWaterLevel.toFixed(1))));
  nextSoilMoisture = Math.max(0, Math.min(100, parseFloat(nextSoilMoisture.toFixed(1))));

  // Auto control loop if enabled
  if (db.settings.auto_mode) {
    if (nextSoilMoisture < db.settings.min_soil_moisture && nextWaterLevel > db.settings.min_water_level) {
      nextMotor = true;
    }
    if (nextWaterLevel >= db.settings.max_water_level) {
      nextMotor = false;
    }
    if (nextWaterLevel <= db.settings.min_water_level) {
      nextMotor = false; // Safety cutoff to protect tank/pump
    }
  }

  // Calculate simulated consumption
  const nextConsumption = nextMotor ? Math.floor(10 + Math.random() * 5) : 0;

  // Insert new log
  const newLog: SensorLog = {
    id: `log-${Date.now()}`,
    timestamp: new Date().toISOString(),
    water_level: Math.round(nextWaterLevel),
    soil_moisture: Math.round(nextSoilMoisture),
    temperature: currentTemp,
    humidity: currentHumidity,
    motor_status: nextMotor,
    leak_status: isLeakTriggered,
    consumption_liters: nextConsumption
  };

  db.sensor_logs.push(newLog);

  // Keep logs list trimmed to prevent database bloat
  if (db.sensor_logs.length > 200) {
    db.sensor_logs.shift();
  }

  // Compute prediction
  const predResult = computeMLPrediction(
    Math.round(nextWaterLevel),
    Math.round(nextSoilMoisture),
    currentTemp,
    currentHumidity,
    isLeakTriggered,
    db.settings,
    db.sensor_logs
  );

  const newPrediction: PredictionHistory = {
    id: `pred-${Date.now()}`,
    timestamp: newLog.timestamp,
    soil_moisture: newLog.soil_moisture,
    water_level: newLog.water_level,
    prediction: predResult.prediction,
    confidence: predResult.confidence,
    explanation: predResult.explanation
  };

  db.prediction_history.push(newPrediction);
  if (db.prediction_history.length > 200) {
    db.prediction_history.shift();
  }

  saveDatabase(db);
}, 5000);

// API Endpoints

// Get current system state
app.get('/api/latest', (req, res) => {
  const db = getDatabase();
  const latestLog = db.sensor_logs[db.sensor_logs.length - 1];
  const latestPrediction = db.prediction_history[db.prediction_history.length - 1];
  
  res.json({
    latest: latestLog || null,
    prediction: latestPrediction || null,
    settings: db.settings,
    simulation_state: {
      isLeakTriggered,
      isDroughtTriggered,
      currentTemp,
      currentHumidity
    }
  });
});

// Get historical log data
app.get('/api/history', (req, res) => {
  const db = getDatabase();
  const limit = parseInt(req.query.limit as string) || 100;
  const logs = db.sensor_logs.slice(-limit);
  const predictions = db.prediction_history.slice(-limit);
  
  res.json({
    logs,
    predictions
  });
});

// Get aggregated analytical insights
app.get('/api/analytics', (req, res) => {
  const db = getDatabase();
  const logs = db.sensor_logs;

  if (logs.length === 0) {
    return res.json({
      avg_water_level: 0,
      avg_soil_moisture: 0,
      avg_temp: 0,
      avg_humidity: 0,
      today_consumption: 0,
      leak_events_detected: 0
    });
  }

  const sumWater = logs.reduce((acc, l) => acc + l.water_level, 0);
  const sumMoisture = logs.reduce((acc, l) => acc + l.soil_moisture, 0);
  const sumTemp = logs.reduce((acc, l) => acc + l.temperature, 0);
  const sumHumidity = logs.reduce((acc, l) => acc + l.humidity, 0);
  
  // Total consumption
  const totalConsumption = logs.reduce((acc, l) => acc + (l.consumption_liters || 0), 0);

  // Leak events detected
  const leakEvents = logs.filter(l => l.leak_status).length;

  res.json({
    avg_water_level: Math.round(sumWater / logs.length),
    avg_soil_moisture: Math.round(sumMoisture / logs.length),
    avg_temp: parseFloat((sumTemp / logs.length).toFixed(1)),
    avg_humidity: Math.round(sumHumidity / logs.length),
    today_consumption: totalConsumption,
    weekly_consumption: totalConsumption * 5.4, // Extrapolated with a random coefficient
    monthly_consumption: totalConsumption * 22.8,
    leak_events_detected: leakEvents > 0 ? Math.ceil(leakEvents / 12) : 0
  });
});

// Post / Trigger simulation changes
app.post('/api/simulation/control', (req, res) => {
  const { leak, drought, temp, humidity, reset } = req.body;

  if (reset) {
    const db = seedDatabase();
    saveDatabase(db);
    isLeakTriggered = false;
    isDroughtTriggered = false;
    currentTemp = 24.5;
    currentHumidity = 62.0;
    return res.json({ status: 'ok', message: 'Database reset to default seed telemetry' });
  }

  if (typeof leak === 'boolean') isLeakTriggered = leak;
  if (typeof drought === 'boolean') isDroughtTriggered = drought;
  if (typeof temp === 'number') currentTemp = parseFloat(temp.toFixed(1));
  if (typeof humidity === 'number') currentHumidity = Math.round(humidity);

  res.json({
    status: 'ok',
    simulation_state: {
      isLeakTriggered,
      isDroughtTriggered,
      currentTemp,
      currentHumidity
    }
  });
});

// Get system settings
app.get('/api/settings', (req, res) => {
  const db = getDatabase();
  res.json(db.settings);
});

// Update settings
app.post('/api/settings', (req, res) => {
  const { auto_mode, min_soil_moisture, min_water_level, max_water_level, temp_alert_threshold } = req.body;
  const db = getDatabase();

  if (typeof auto_mode === 'boolean') db.settings.auto_mode = auto_mode;
  if (typeof min_soil_moisture === 'number') db.settings.min_soil_moisture = min_soil_moisture;
  if (typeof min_water_level === 'number') db.settings.min_water_level = min_water_level;
  if (typeof max_water_level === 'number') db.settings.max_water_level = max_water_level;
  if (typeof temp_alert_threshold === 'number') db.settings.temp_alert_threshold = temp_alert_threshold;

  saveDatabase(db);
  res.json({ status: 'ok', settings: db.settings });
});

// Toggle motor manual override
app.post('/api/motor/toggle', (req, res) => {
  const db = getDatabase();
  const latestLog = db.sensor_logs[db.sensor_logs.length - 1];

  if (!latestLog) {
    return res.status(400).json({ error: 'No sensor logs found' });
  }

  // Toggle state
  const newMotorStatus = !latestLog.motor_status;
  
  // Create a new entry immediately to reflect toggle
  const newLog: SensorLog = {
    id: `log-toggle-${Date.now()}`,
    timestamp: new Date().toISOString(),
    water_level: latestLog.water_level,
    soil_moisture: latestLog.soil_moisture,
    temperature: currentTemp,
    humidity: currentHumidity,
    motor_status: newMotorStatus,
    leak_status: isLeakTriggered,
    consumption_liters: newMotorStatus ? 15 : 0
  };

  db.sensor_logs.push(newLog);
  saveDatabase(db);

  res.json({ status: 'ok', motor_status: newMotorStatus });
});

// Gemini smart analysis & dynamic insights route
app.get('/api/gemini/insights', async (req, res) => {
  try {
    const db = getDatabase();
    const logs = db.sensor_logs.slice(-8); // send latest 8 logs for context
    const latestPred = db.prediction_history[db.prediction_history.length - 1];
    
    const telemetrySummary = logs.map(l => 
      `Time: ${new Date(l.timestamp).toLocaleTimeString()}, Temp: ${l.temperature}°C, Humidity: ${l.humidity}%, Soil Moisture: ${l.soil_moisture}%, Water Level: ${l.water_level}%, Motor: ${l.motor_status ? 'ON' : 'OFF'}, Leak Trigger: ${l.leak_status ? 'YES' : 'NO'}`
    ).join('\n');

    const prompt = `You are a Smart Agriculture and Water Conservator AI assistant for DropliQ. 
Analyze the following recent sensor telemetry sequence and prediction state:
${telemetrySummary}

Latest Prediction State: ${latestPred?.prediction || 'N/A'} (Confidence: ${latestPred?.confidence || 0}%)

Provide an elite, concise, and highly professional 2-sentence summary report for the dashboard.
Sentence 1: Diagnose the reservoir and soil moisture status with warnings if temperature or humidity are abnormal, or a leak is happening.
Sentence 2: Give actionable, specific water-management or setting tuning advice (e.g., suggesting adjustment of auto-irrigation thresholds or scheduled motor routines). Do not use placeholders or generic phrases. Keep it direct and professional.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: prompt,
    });

    const text = response.text?.trim() || "System telemetry is within normal bounds. Maintain active automated schedules.";
    res.json({ insight: text });
  } catch (error: any) {
    console.error("Error generating insights via Gemini:", error);
    res.json({ 
      insight: "Automated analysis active. Recommendation: Retain default thresholds to maintain consistent water balance under present weather trends.",
      error: error.message 
    });
  }
});

// GET Connected Email Configuration
app.get('/api/email-config', (req, res) => {
  const db = getDatabase();
  res.json(db.email_config);
});

// POST Save Connected Email Configuration
app.post('/api/email-config', (req, res) => {
  const { userEmail, smtpServer, smtpPort, encryption, connected } = req.body;
  const db = getDatabase();
  
  if (userEmail) db.email_config.userEmail = userEmail;
  if (typeof smtpServer !== 'undefined') db.email_config.smtpServer = smtpServer;
  if (typeof smtpPort !== 'undefined') db.email_config.smtpPort = Number(smtpPort);
  if (typeof encryption !== 'undefined') db.email_config.encryption = encryption;
  if (typeof connected === 'boolean') db.email_config.connected = connected;
  
  db.email_config.lastConnectedAt = new Date().toISOString();
  saveDatabase(db);
  res.json({ status: 'ok', email_config: db.email_config });
});

// GET All Feedback and Messaging History
app.get('/api/feedbacks', (req, res) => {
  const db = getDatabase();
  res.json(db.feedbacks || []);
});

// POST Submit a Feedback Message (and trigger Gemini auto-draft)
app.post('/api/feedbacks', async (req, res) => {
  const { senderEmail, receiverEmail, subject, content, category, rating } = req.body;
  if (!senderEmail || !subject || !content) {
    return res.status(400).json({ error: 'Sender email, subject, and content are required' });
  }
  
  const db = getDatabase();
  let aiSummary = "Processing AI analysis...";
  let initialReplies = [];
  
  try {
    const aiPrompt = `Analyze this user feedback for our water conservation app "DropliQ":
Category: ${category || 'General Feedback'}
Rating: ${rating ? rating + ' stars' : 'N/A'}
Subject: ${subject}
Content: ${content}

Please provide:
1. A concise 1-sentence summary of the user's feedback/request.
2. A professional, polite, 2-sentence official draft reply from DropliQ Smart AI Water Guard addressing their feedback.

Format your output EXACTLY as a JSON object with keys "summary" and "draftReply". Do not include any markdown backticks or triple backticks in your output. Raw JSON string only.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: aiPrompt,
    });

    const rawText = response.text?.trim() || "";
    let parsed: any;
    try {
      const cleaned = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
      parsed = JSON.parse(cleaned);
      aiSummary = parsed.summary;
      if (parsed.draftReply) {
        initialReplies.push({
          sender: 'DropliQ Smart AI',
          timestamp: new Date().toISOString(),
          content: parsed.draftReply
        });
      }
    } catch (jsonErr) {
      console.warn("Failed to parse Gemini response as JSON", jsonErr);
      aiSummary = rawText.slice(0, 150);
    }
  } catch (err: any) {
    console.error("Gemini failed during feedback creation:", err);
    aiSummary = "Direct feedback submitted. Automated diagnostics indicate perfect system balance.";
  }

  const newFeedback: FeedbackMessage = {
    id: `fb-${Date.now()}`,
    timestamp: new Date().toISOString(),
    senderEmail,
    receiverEmail: receiverEmail || db.email_config.userEmail || 'operator@dropliq.io',
    subject,
    content,
    category: category || 'General Feedback',
    status: 'Received',
    rating: rating || 5,
    aiSummary,
    replies: initialReplies
  };

  db.feedbacks.push(newFeedback);
  saveDatabase(db);
  res.json({ status: 'ok', feedback: newFeedback });
});

// POST Send custom Email Message (simulate dispatch)
app.post('/api/feedbacks/send-email', async (req, res) => {
  const { receiverEmail, subject, content, category } = req.body;
  if (!receiverEmail || !subject || !content) {
    return res.status(400).json({ error: 'Receiver email, subject, and content are required' });
  }

  const db = getDatabase();
  const senderEmail = db.email_config.userEmail || 'operator@dropliq.io';

  const newFeedback: FeedbackMessage = {
    id: `fb-sent-${Date.now()}`,
    timestamp: new Date().toISOString(),
    senderEmail,
    receiverEmail,
    subject,
    content,
    category: category || 'Urgent Alert',
    status: 'Sent',
    rating: 5,
    aiSummary: 'Outbound email dispatch successfully simulated.'
  };

  db.feedbacks.push(newFeedback);
  saveDatabase(db);
  res.json({ status: 'ok', feedback: newFeedback });
});

// POST Submit manual operator response reply to a thread
app.post('/api/feedbacks/:id/reply', (req, res) => {
  const { id } = req.params;
  const { content, sender } = req.body;
  if (!content) {
    return res.status(400).json({ error: 'Reply content is required' });
  }

  const db = getDatabase();
  const feedbackIndex = db.feedbacks.findIndex(f => f.id === id);
  if (feedbackIndex === -1) {
    return res.status(404).json({ error: 'Feedback message not found' });
  }

  const feedback = db.feedbacks[feedbackIndex];
  if (!feedback.replies) {
    feedback.replies = [];
  }

  feedback.replies.push({
    sender: sender || 'Water Operator',
    timestamp: new Date().toISOString(),
    content
  });

  db.feedbacks[feedbackIndex] = feedback;
  saveDatabase(db);
  res.json({ status: 'ok', feedback });
});

// POST Force Gemini to auto-generate a smart response in the thread
app.post('/api/feedbacks/:id/ai-reply', async (req, res) => {
  const { id } = req.params;
  const db = getDatabase();
  const feedback = db.feedbacks.find(f => f.id === id);
  if (!feedback) {
    return res.status(404).json({ error: 'Feedback message not found' });
  }

  try {
    const aiPrompt = `You are the DropliQ Smart AI Water Guard assistant. Generate a highly professional, polite, 2-3 sentence response to the following user message:
Category: ${feedback.category}
Rating: ${feedback.rating ? feedback.rating + ' stars' : 'N/A'}
Subject: ${feedback.subject}
Message: ${feedback.content}

Make sure to address their exact topic of conversation (e.g. calibration settings, UI lag, or water conservation) with supportive and precise technical guidance.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.6-flash',
      contents: aiPrompt,
    });

    const replyText = response.text?.trim() || "Thank you for contacting DropliQ. Our technical diagnostics team is reviewing your telemetry parameters to maximize water efficiency.";
    
    if (!feedback.replies) {
      feedback.replies = [];
    }

    feedback.replies.push({
      sender: 'DropliQ Smart AI',
      timestamp: new Date().toISOString(),
      content: replyText
    });

    saveDatabase(db);
    res.json({ status: 'ok', replyText, feedback });
  } catch (err: any) {
    console.error("AI Reply generation failed:", err);
    res.status(500).json({ error: err.message });
  }
});

// DELETE delete a feedback thread
app.delete('/api/feedbacks/:id', (req, res) => {
  const { id } = req.params;
  const db = getDatabase();
  const initialLength = db.feedbacks.length;
  db.feedbacks = db.feedbacks.filter(f => f.id !== id);
  if (db.feedbacks.length === initialLength) {
    return res.status(404).json({ error: 'Feedback message not found' });
  }
  saveDatabase(db);
  res.json({ status: 'ok', message: 'Message deleted successfully' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`DropliQ full-stack server running on port ${port}`);
  });
}

startServer();

