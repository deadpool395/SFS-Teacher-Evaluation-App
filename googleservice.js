const { google } = require("googleapis");

const auth = new google.auth.GoogleAuth({
  credentials: {
    type: "service_account",
    project_id: process.env.GOOGLE_PROJECT_ID,
    private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    client_email: process.env.GOOGLE_CLIENT_EMAIL,
  },
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;

async function appendTeacherSheet(teacherName, responses) {
  const client = await auth.getClient();
  const sheets = google.sheets({ version: "v4", auth: client });

  // 1️⃣ Create new sheet
  const addSheetResponse = await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    resource: {
      requests: [{
        addSheet: {
          properties: {
            title: teacherName
          }
        }
      }]
    }
  });

  const sheetId = addSheetResponse.data.replies[0].addSheet.properties.sheetId;

  // 2️⃣ Updated headers (5 columns)
  let rows = [
    ["Teacher Name", "Domain Name", "Question / Activity", "Answer / Description", "Attached Files"]
  ];

  responses.forEach(domain => {

    domain.answers.forEach(ans => {

      // 🔵 Activity question
      if (Array.isArray(ans.answer)) {

        ans.answer.forEach(activity => {
          rows.push([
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

        rows.push([
          teacherName,
          domain.domain,
          ans.question,
          ans.answer,
          ""  // no files
        ]);

      }

    });

  });

  // 3️⃣ Insert values
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${teacherName}!A1`,
    valueInputOption: "USER_ENTERED",
    resource: { values: rows }
  });

  // 4️⃣ Formatting (Bold Header + Autofit)
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    resource: {
      requests: [
        {
          repeatCell: {
            range: {
              sheetId: sheetId,
              startRowIndex: 0,
              endRowIndex: 1
            },
            cell: {
              userEnteredFormat: {
                textFormat: { bold: true }
              }
            },
            fields: "userEnteredFormat.textFormat.bold"
          }
        },
        {
          autoResizeDimensions: {
            dimensions: {
              sheetId: sheetId,
              dimension: "COLUMNS",
              startIndex: 0,
              endIndex: 5   // 🔥 updated to 5 columns
            }
          }
        }
      ]
    }
  });

  // 5️⃣ Merge domain cells visually (safe logic)
  let startRow = 2;
  const mergeRequests = [];

  responses.forEach(domain => {

    let domainLength = 0;

    domain.answers.forEach(ans => {
      if (Array.isArray(ans.answer)) {
        domainLength += ans.answer.length;
      } else {
        domainLength += 1;
      }
    });

    if (domainLength > 1) {
      mergeRequests.push({
        mergeCells: {
          range: {
            sheetId,
            startRowIndex: startRow - 1,
            endRowIndex: startRow - 1 + domainLength,
            startColumnIndex: 1,
            endColumnIndex: 2
          },
          mergeType: "MERGE_ALL"
        }
      });
    }

    startRow += domainLength;
  });

  if (mergeRequests.length > 0) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      resource: { requests: mergeRequests }
    });
  }
}

async function getSheetNames() {
  const client = await auth.getClient();
  const sheets = google.sheets({ version: "v4", auth: client });

  const response = await sheets.spreadsheets.get({
    spreadsheetId: SPREADSHEET_ID
  });

  const sheetNames = response.data.sheets.map(s => s.properties.title);

  // Remove default sheet if exists
  return sheetNames.filter(name => name !== "Sheet1");
}

async function getTeacherData(sheetName) {
  const client = await auth.getClient();
  const sheets = google.sheets({ version: "v4", auth: client });

  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${sheetName}!A2:E`
  });

  const rows = response.data.values || [];

  let domainData = {};
  let detailedData = {};

  let currentDomain = null;

rows.forEach(row => {

  if (row[1]) {
    currentDomain = row[1];  // new domain found
  }

  const domain = currentDomain;
  const question = row[2];
  const score = row[3];
  const files = row[4];

  if (!domain) return; // skip if somehow empty

  if (!domainData[domain]) {
    domainData[domain] = [];
    detailedData[domain] = [];
  }

  const numericScore = parseFloat(score);

  if (!isNaN(numericScore)) {
    domainData[domain].push(numericScore);
  }

  detailedData[domain].push({
    question,
    score,
    files
  });
});

  let averages = {};
  let improvement = [];

  for (let domain in domainData) {
    const avg =
      domainData[domain].reduce((a, b) => a + b, 0) /
      domainData[domain].length;

    averages[domain] = avg.toFixed(2);

    if (avg <= 3) {
      improvement.push(domain);
    }
  }

  return {
    averages,
    improvement,
    detailedData
  };
}





module.exports = {
  appendTeacherSheet,
  getSheetNames,
  getTeacherData
};
