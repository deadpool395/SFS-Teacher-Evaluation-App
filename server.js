require("dotenv").config();
const express = require("express");
const bodyParser = require("body-parser");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { appendTeacherSheet } = require("./googleservice");
const { getSheetNames, getTeacherData } = require("./googleservice");
const PDFDocument = require("pdfkit");
const { ChartJSNodeCanvas } = require("chartjs-node-canvas");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));


//  Configure Multer for file uploads

const storage = multer.diskStorage({
  destination: function (req, file, cb) {

    const teacherName = req.body.teacherName;
    const activityName = req.body.activityName;

    const basePath = path.join(
  process.env.FILE_UPLOAD_PATH,
  teacherName,
  activityName
);
  console.log("Saving to:", basePath); // 👈 ADD THIS DEBUG LINE
    fs.mkdirSync(basePath, { recursive: true });

    cb(null, basePath);
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname);
  }
});

const upload = multer({ storage });

// route for handling activity uploads
app.post("/upload-activity", upload.array("files"), (req, res) => {

  const { teacherName, activityName, description } = req.body;

  const uploadedFiles = req.files.map(file => file.originalname);

  res.json({
    success: true,
    files: uploadedFiles
  });
});



app.get("/download/:name", async (req, res) => {

  const teacherName = req.params.name;
  const data = await getTeacherData(teacherName);

  const doc = new PDFDocument({ margin: 50 });

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${teacherName}-self-appraisal-report.pdf"`
  );
  res.setHeader("Content-Type", "application/pdf");

  doc.pipe(res);

  // 🎨 HEADER
  doc.rect(0, 0, doc.page.width, 80)
     .fill("#4e73df");

  doc.fillColor("white")
     .fontSize(20)
     .text("Teacher Self-Appraisal Report", 50, 30);

  doc.fillColor("black");
  doc.moveDown(4);

  doc.fontSize(16)
     .text(`Teacher: ${teacherName}`, { align: "left" });

  doc.moveDown(2);

  // 📊 DOMAIN AVERAGES SECTION
  doc.fontSize(18).fillColor("#1cc88a")
     .text("Domain Averages");
  doc.moveDown();

  for (let domain in data.averages) {
    doc.fillColor("black")
       .fontSize(12)
       .text(`${domain}: ${data.averages[domain]} / 5`);
  }

  doc.moveDown(2);

  // ⚠ IMPROVEMENT SECTION
  if (data.improvement.length > 0) {

    doc.fillColor("#e74a3b")
       .fontSize(16)
       .text("Domains to be Improved");
    doc.moveDown();

    data.improvement.forEach(domain => {
      doc.fontSize(12).text(`• ${domain}`);
    });

    doc.moveDown(2);
  }

  // 📈 GENERATE CHART IMAGE
  const width = 600;
  const height = 400;
  const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });

  const chartConfig = {
    type: "bar",
    data: {
      labels: Object.keys(data.averages),
      datasets: [{
        label: "Average Score (Out of 5)",
        data: Object.values(data.averages),
        backgroundColor: "#4e73df"
      }]
    },
    options: {
      scales: {
        y: { beginAtZero: true, max: 5 }
      }
    }
  };

  const image = await chartJSNodeCanvas.renderToBuffer(chartConfig);

  doc.addPage();

  doc.fontSize(18)
     .fillColor("#36b9cc")
     .text("Performance Graph");
  doc.moveDown();

  doc.image(image, {
    fit: [500, 300],
    align: "center"
  });

  doc.moveDown(2);

  // 📋 DETAILED BREAKDOWN
doc.addPage();

doc.fontSize(18)
   .fillColor("#858796")
   .text("Detailed Breakdown");
doc.moveDown();

for (let domain in data.detailedData) {

  doc.fillColor("#4e73df")
     .fontSize(14)
     .text(domain);

  doc.moveDown(0.5);

  data.detailedData[domain].forEach(item => {

    // 🔵 Activity Section
    if (item.files && item.files !== "") {

  if (!doc._extraInitiativePrinted) {

    doc.fillColor("#4e73df")
       .fontSize(14)
       
       .text("What are the extra initiatives/activities/responsibilities/certificate courses you individually or in a team undertook for the past year 2025-2026? List and upload them with proper document attachments.");

    doc.moveDown();

    doc._extraInitiativePrinted = true;
  }

  doc.fillColor("#1cc88a")
     .fontSize(12)
     .text(`Activity: ${item.question}`);

  doc.moveDown(0.2);

  doc.fillColor("black")
     .fontSize(11)
     .text(`Description: ${item.score}`);

  doc.moveDown(0.2);

  doc.fillColor("#36b9cc")
     .text(`Files Submitted: ${item.files}`);

  doc.moveDown(0.8);
}

    // 🟢 Reflective text answer
    else if (isNaN(parseFloat(item.score))) {

      doc.fillColor("black")
         .fontSize(11)
         .text(`Q: ${item.question}`);

      doc.moveDown(0.2);

      doc.text(`Answer: ${item.score}`);

      doc.moveDown(0.8);
    }

    // 🟡 Scale Question
    else {

      doc.fillColor("black")
         .fontSize(11)
         .text(`Q: ${item.question}`);

      doc.fillColor("#4e73df")
         .text(`Score: ${item.score}`);

      doc.moveDown(0.8);
    }

  });

  doc.moveDown();
}

  // 📝 FOOTER
  doc.addPage();
  doc.fontSize(14)
     .fillColor("gray")
     .text("Generated by Teacher Evaluation System", {
       align: "center"
     })
     .text("Powered by Daniel", {
       align: "center"
     });

  doc.end();
});




// Serve admin page
app.get("/admin", (req, res) => {
  res.sendFile(__dirname + "/public/admin.html");
});

// Login verification
app.post("/admin-login", (req, res) => {
  const { password } = req.body;

  if (password === process.env.ADMIN_PASSWORD) {
    res.json({ success: true });
  } else {
    res.json({ success: false });
  }
});

// Get teacher sheet names
app.get("/teachers", async (req, res) => {
  const names = await getSheetNames();
  res.json(names);
});

// Get teacher data
app.get("/teacher/:name", async (req, res) => {
  const data = await getTeacherData(req.params.name);
  res.json(data);
});


app.use(bodyParser.json());
app.use(express.static("public"));

const questions = JSON.parse(fs.readFileSync("questions.json"));

app.get("/questions", (req, res) => {
  res.json(questions);
});

app.post("/submit", async (req, res) => {
  try {

    const { teacherName, responses } = req.body;

    const flatData = [];

    responses.forEach(domain => {

      domain.answers.forEach(ans => {

        // 🔵 If this is activity question (array of activities)
        if (Array.isArray(ans.answer)) {

          ans.answer.forEach(activity => {

            flatData.push([
              teacherName,
              domain.domain,
              activity.activityName,
              activity.description,
              activity.files ? activity.files.join(", ") : ""
            ]);

          });

        }

        // 🟢 Normal question
        else {

          flatData.push([
            teacherName,
            domain.domain,
            ans.question,
            ans.answer
          ]);

        }

      });

    });

    // Pass structured responses (used for formatting + merging)
    await appendTeacherSheet(teacherName, responses);

    res.json({ success: true });

  } catch (error) {
    console.error(error);
    res.json({ success: false });
  }
});

app.listen(process.env.PORT || 3000, () => {
    console.log("Server running...");
  });