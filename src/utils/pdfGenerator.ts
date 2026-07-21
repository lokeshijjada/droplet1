import { jsPDF } from 'jspdf';

interface PDFReportData {
  userEmail: string;
  isAnonymous: boolean;
  settings: {
    auto_mode: boolean;
    min_soil_moisture: number;
    min_water_level: number;
    max_water_level: number;
    temp_alert_threshold: number;
  };
  analytics: {
    avg_water_level: number;
    avg_soil_moisture: number;
    avg_temp: number;
    avg_humidity: number;
    today_consumption: number;
    weekly_consumption: number;
    monthly_consumption: number;
    leak_events_detected: number;
  } | null;
  historyLogs: Array<{
    timestamp: string;
    water_level: number;
    soil_moisture: number;
    temperature: number;
    humidity: number;
    motor_status: boolean;
    leak_status: boolean;
    consumption_liters: number;
  }>;
}

export const generatePDFReport = (reportData: PDFReportData) => {
  const { userEmail, isAnonymous, settings, analytics, historyLogs } = reportData;
  
  // Create a new A4 Portrait document (210 x 297 mm)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const totalPagesExp = '{total_pages_count_string}';
  let pageCount = 1;

  // Modern Theme Color Palette
  const colors = {
    primary: { r: 37, g: 99, b: 235 },     // Royal Blue
    darkSlate: { r: 30, g: 41, b: 59 },   // Header Text
    bodyText: { r: 71, g: 85, b: 105 },   // Body Text
    lightSlate: { r: 248, g: 250, b: 252 }, // Card background
    borderGray: { r: 226, g: 232, b: 240 }, // Grid lines
    successGreen: { r: 16, g: 185, b: 129 }, // Nominal status
    alertRed: { r: 239, g: 68, b: 68 },      // Leak / Warning
    accentOrange: { r: 245, g: 158, b: 11 }  // Idle / Warm Alerts
  };

  const drawHeaderAndFooter = (pdfDoc: jsPDF, pageNum: number) => {
    // Top royal blue aesthetic banner
    pdfDoc.setFillColor(colors.primary.r, colors.primary.g, colors.primary.b);
    pdfDoc.rect(0, 0, 210, 8, 'F');

    // Bottom footer text
    pdfDoc.setFont('helvetica', 'normal');
    pdfDoc.setFontSize(8);
    pdfDoc.setTextColor(148, 163, 184);
    
    // Left footer
    pdfDoc.text('DropliQ Smart Analytics Engine - Confidential', 15, 287);
    
    // Right footer (page numbers)
    const pageString = `Page ${pageNum} of ${totalPagesExp}`;
    pdfDoc.text(pageString, 195, 287, { align: 'right' });
  };

  // --- PAGE 1: TITLE, CONFIGS, AND METRICS OVERVIEW ---
  drawHeaderAndFooter(doc, pageCount);

  // Title Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(colors.darkSlate.r, colors.darkSlate.g, colors.darkSlate.b);
  doc.text('DropliQ Water Guard', 15, 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(colors.primary.r, colors.primary.g, colors.primary.b);
  doc.text('SYSTEM REPORT & TELEMETRY SUMMARY', 15, 28);

  // Draw decorative line
  doc.setDrawColor(colors.borderGray.r, colors.borderGray.g, colors.borderGray.b);
  doc.setLineWidth(0.5);
  doc.line(15, 32, 195, 32);

  // Metadata block
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(colors.bodyText.r, colors.bodyText.g, colors.bodyText.b);
  
  const localTime = new Date().toLocaleString('en-US', { hour12: true });
  doc.text(`Generated On: ${localTime}`, 15, 40);
  doc.text(`Authorized Operator: ${userEmail} (${isAnonymous ? 'Demo Guest Session' : 'Verified User'})`, 15, 45);
  doc.text(`Data Target Node: ai-studio-6248c258-77f7-4df2-aa67-3edbf7c6fa75 (Firestore DB Connected)`, 15, 50);

  // ----------------------------------------------------
  // SECTION 1: Calibration Settings Panel
  // ----------------------------------------------------
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(colors.darkSlate.r, colors.darkSlate.g, colors.darkSlate.b);
  doc.text('Threshold & Hardware Calibration', 15, 62);

  // Draw background card for settings
  doc.setFillColor(colors.lightSlate.r, colors.lightSlate.g, colors.lightSlate.b);
  doc.rect(15, 66, 180, 32, 'F');
  doc.setDrawColor(colors.borderGray.r, colors.borderGray.g, colors.borderGray.b);
  doc.rect(15, 66, 180, 32, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(colors.darkSlate.r, colors.darkSlate.g, colors.darkSlate.b);
  
  // Left side settings
  doc.text('Auto-Regulation Mode:', 20, 74);
  doc.text('Min Target Soil Moisture:', 20, 81);
  doc.text('Thermal Cut-off Safety:', 20, 88);

  // Right side settings
  doc.text('Reservoir Safety Lower Bound:', 110, 74);
  doc.text('Reservoir Cap Upper Bound:', 110, 81);
  doc.text('Actuator Protocol:', 110, 88);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(colors.bodyText.r, colors.bodyText.g, colors.bodyText.b);
  
  doc.text(settings.auto_mode ? 'Enabled (Automated Smart Loop)' : 'Disabled (Manual Override)', 62, 74);
  doc.text(`${settings.min_soil_moisture}% RH`, 62, 81);
  doc.text(`${settings.temp_alert_threshold}°C`, 62, 88);

  doc.text(`${settings.min_water_level}% capacity`, 164, 74);
  doc.text(`${settings.max_water_level}% capacity`, 164, 81);
  doc.text('Supply Motor Actuation Feed', 164, 88);


  // ----------------------------------------------------
  // SECTION 2: Water Resource Analytics Summary
  // ----------------------------------------------------
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(colors.darkSlate.r, colors.darkSlate.g, colors.darkSlate.b);
  doc.text('Water Resource Analytics & Forecasting', 15, 110);

  // Draw 4 Metric cards side by side
  const cardWidth = 42;
  const cardHeight = 35;
  const cardY = 114;
  const spacing = 4;

  const metrics = [
    { 
      title: 'Today Usage', 
      value: analytics ? `${analytics.today_consumption} L` : 'N/A', 
      desc: 'Active consumption',
      color: colors.primary
    },
    { 
      title: 'Weekly Forecast', 
      value: analytics ? `${Math.round(analytics.weekly_consumption)} L` : 'N/A', 
      desc: 'Estimated budget',
      color: colors.darkSlate
    },
    { 
      title: 'Monthly Forecast', 
      value: analytics ? `${Math.round(analytics.monthly_consumption)} L` : 'N/A', 
      desc: 'Estimated budget',
      color: colors.darkSlate
    },
    { 
      title: 'Leak Incidents', 
      value: analytics ? `${analytics.leak_events_detected}` : 'N/A', 
      desc: analytics && analytics.leak_events_detected > 0 ? 'CRITICAL LEAKS!' : 'Healthy state',
      color: analytics && analytics.leak_events_detected > 0 ? colors.alertRed : colors.successGreen
    }
  ];

  metrics.forEach((metric, idx) => {
    const cardX = 15 + idx * (cardWidth + spacing);
    
    // Draw card box
    doc.setFillColor(colors.lightSlate.r, colors.lightSlate.g, colors.lightSlate.b);
    doc.rect(cardX, cardY, cardWidth, cardHeight, 'F');
    doc.setDrawColor(colors.borderGray.r, colors.borderGray.g, colors.borderGray.b);
    doc.rect(cardX, cardY, cardWidth, cardHeight, 'S');

    // Accent header line for card
    doc.setFillColor(metric.color.r, metric.color.g, metric.color.b);
    doc.rect(cardX, cardY, cardWidth, 1.5, 'F');

    // Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(metric.title, cardX + 4, cardY + 8);

    // Value
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(metric.color.r, metric.color.g, metric.color.b);
    doc.text(metric.value, cardX + 4, cardY + 20);

    // Desc
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(colors.bodyText.r, colors.bodyText.g, colors.bodyText.b);
    doc.text(metric.desc, cardX + 4, cardY + 30);
  });

  // Average sensor readings panel
  doc.setFillColor(colors.lightSlate.r, colors.lightSlate.g, colors.lightSlate.b);
  doc.rect(15, 155, 180, 16, 'F');
  doc.setDrawColor(colors.borderGray.r, colors.borderGray.g, colors.borderGray.b);
  doc.rect(15, 155, 180, 16, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(colors.darkSlate.r, colors.darkSlate.g, colors.darkSlate.b);
  doc.text('30-Readings Running Average:', 20, 165);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(colors.bodyText.r, colors.bodyText.g, colors.bodyText.b);
  const avgText = analytics 
    ? `Reservoir Level: ${Math.round(analytics.avg_water_level)}%  |  Soil Moisture: ${Math.round(analytics.avg_soil_moisture)}%  |  Temp: ${analytics.avg_temp.toFixed(1)}°C  |  Humidity: ${Math.round(analytics.avg_humidity)}%`
    : 'Awaiting telemetry cycle logs...';
  doc.text(avgText, 66, 165);


  // ----------------------------------------------------
  // SECTION 3: Recent Telemetry Log Table
  // ----------------------------------------------------
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(colors.darkSlate.r, colors.darkSlate.g, colors.darkSlate.b);
  doc.text('Continuous Telemetry Log Dataset', 15, 185);

  // Table Column Definitions
  const colX = {
    time: 15,
    water: 62,
    soil: 87,
    climate: 112,
    pump: 142,
    leak: 164,
    vol: 184
  };

  const drawTableHeader = (pdfDoc: jsPDF, y: number) => {
    pdfDoc.setFillColor(241, 245, 249);
    pdfDoc.rect(15, y, 180, 8, 'F');
    pdfDoc.setDrawColor(colors.borderGray.r, colors.borderGray.g, colors.borderGray.b);
    pdfDoc.line(15, y, 195, y);
    pdfDoc.line(15, y + 8, 195, y + 8);

    pdfDoc.setFont('helvetica', 'bold');
    pdfDoc.setFontSize(8);
    pdfDoc.setTextColor(71, 85, 105);

    pdfDoc.text('TIMESTAMP', colX.time + 2, y + 5.5);
    pdfDoc.text('RESERVOIR', colX.water, y + 5.5);
    pdfDoc.text('SOIL MOIST.', colX.soil, y + 5.5);
    pdfDoc.text('CLIMATE', colX.climate, y + 5.5);
    pdfDoc.text('PUMP', colX.pump, y + 5.5);
    pdfDoc.text('LEAK STATUS', colX.leak, y + 5.5);
    pdfDoc.text('VOLUME', colX.vol, y + 5.5);
  };

  let currentY = 191;
  drawTableHeader(doc, currentY);
  currentY += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  if (historyLogs.length === 0) {
    doc.text('No telemetry data available at this time.', 15 + 2, currentY + 6);
  } else {
    historyLogs.forEach((log, index) => {
      // Manage multi-page overflow
      // If we approach the bottom of page 1, create a new page
      if (currentY > 265) {
        pageCount++;
        doc.addPage();
        drawHeaderAndFooter(doc, pageCount);
        currentY = 20; // reset Y coordinate on new page
        drawTableHeader(doc, currentY);
        currentY += 8;
        
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
      }

      // Alternating row background
      if (index % 2 === 1) {
        doc.setFillColor(250, 250, 250);
        doc.rect(15, currentY, 180, 7.5, 'F');
      }

      // Row divider
      doc.setDrawColor(241, 245, 249);
      doc.line(15, currentY + 7.5, 195, currentY + 7.5);

      // Date parsing
      let dateStr = log.timestamp;
      try {
        const parsed = new Date(log.timestamp);
        dateStr = parsed.toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: false
        });
      } catch (e) {}

      doc.setTextColor(colors.bodyText.r, colors.bodyText.g, colors.bodyText.b);
      doc.text(dateStr, colX.time + 2, currentY + 5);
      doc.text(`${log.water_level}%`, colX.water, currentY + 5);
      doc.text(`${log.soil_moisture}%`, colX.soil, currentY + 5);
      doc.text(`${log.temperature}°C / ${log.humidity}%`, colX.climate, currentY + 5);

      // Pump Status with color
      if (log.motor_status) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(colors.primary.r, colors.primary.g, colors.primary.b);
        doc.text('ACTIVE', colX.pump, currentY + 5);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(148, 163, 184);
        doc.text('Idle', colX.pump, currentY + 5);
      }

      // Leak Status with Warning Highlights
      if (log.leak_status) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(colors.alertRed.r, colors.alertRed.g, colors.alertRed.b);
        doc.text('🚨 LEAK DETECTED', colX.leak, currentY + 5);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(colors.successGreen.r, colors.successGreen.g, colors.successGreen.b);
        doc.text('Nominal', colX.leak, currentY + 5);
      }

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(colors.bodyText.r, colors.bodyText.g, colors.bodyText.b);
      doc.text(`${log.consumption_liters.toFixed(1)} L`, colX.vol, currentY + 5);

      currentY += 7.5;
    });
  }

  // Draw total pages stamp replacing placeholder
  const pagesCount = doc.getNumberOfPages();
  for (let i = 1; i <= pagesCount; i++) {
    doc.setPage(i);
    // Overwrite placeholder text
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    
    // Replace the `{total_pages_count_string}` text using a native internal replacement or redraw
    // Since pageString was right-aligned at 195, let's just draw the final count over it or redraw
    // We can clean it by using jspdf's putTotalPages method:
    doc.putTotalPages(totalPagesExp);
  }

  // Save/Download the file
  const fileTimestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  doc.save(`dropliq-water-report-${fileTimestamp}.pdf`);
};
