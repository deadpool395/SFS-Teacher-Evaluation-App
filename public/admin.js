async function login() {
  const password = document.getElementById("adminPassword").value;

  const res = await fetch("/admin-login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password })
  });

  const data = await res.json();

  if (data.success) {
    document.getElementById("loginSection").style.display = "none";
    document.getElementById("dashboard").style.display = "block";
    loadTeachers();
  } else {
    alert("Incorrect password");
  }
}

async function loadTeachers() {
  const res = await fetch("/teachers");
  const teachers = await res.json();

  const select = document.getElementById("teacherSelect");
  select.innerHTML = "<option>Select Teacher</option>";

  teachers.forEach(name => {
    select.innerHTML += `<option value="${name}">${name}</option>`;
  });
}

let chartInstance;

async function loadTeacherData() {
    document.getElementById("downloadBtn").disabled = false;
  const teacher = document.getElementById("teacherSelect").value;
  if (!teacher) return;

  const res = await fetch(`/teacher/${teacher}`);
  const data = await res.json();

  const labels = Object.keys(data.averages);
  const values = Object.values(data.averages);

  if (chartInstance) chartInstance.destroy();

  const ctx = document.getElementById("chart").getContext("2d");

  chartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [{
        label: "Average Score (Out of 5)",
        data: values,
        backgroundColor: "rgba(54, 162, 235, 0.7)"
      }]
    },
    options: {
      scales: {
        y: { beginAtZero: true, max: 5 }
      }
    }
  });

  const box = document.getElementById("improvementBox");

  if (data.improvement.length > 0) {
    box.innerHTML = `
      <div class="alert alert-warning">
        <strong>These domains are to be Improved:</strong>
        <ul>
          ${data.improvement.map(d => `<li>${d}</li>`).join("")}
        </ul>
      </div>
    `;
  } else {
    box.innerHTML = `
      <div class="alert alert-success">
        All domains are performing above average.
      </div>
    `;
  }


  const detailsSection = document.getElementById("detailsSection");
detailsSection.innerHTML = "";

for (let domain in data.detailedData) {

  let domainHtml = `
    <div class="card mb-4 shadow-sm">
      <div class="card-header bg-primary text-white">
        <strong>${domain}</strong>
        <span class="float-end">
          Avg: ${data.averages[domain] || "-"}
        </span>
      </div>
      <div class="card-body">
  `;

  data.detailedData[domain].forEach(item => {

    // 🔵 Activity entries (has files column)
    if (item.files && item.files !== "") {

  // Show question once
  if (!domainHtml.includes("Extra Initiatives Section")) {

    domainHtml += `
      <div class="alert alert-info mt-3">
        <strong>
        What are the extra initiatives/activities/responsibilities/certificate courses you individually or in a team undertook for the past year 2025-2026? List and upload them with proper document attachments.
        </strong>
      </div>
    `;

    domainHtml += `<div id="Extra Initiatives Section"></div>`;
  }

  domainHtml += `
    <div class="border p-3 mb-3 rounded bg-light">
      <h6 class="text-success">Activity: ${item.question}</h6>
      <p><strong>Description:</strong> ${item.score}</p>
      <p><strong>Files Submitted:</strong> ${item.files}</p>
    </div>
  `;
}

    // 🟢 Normal reflective text question
    else if (isNaN(parseFloat(item.score))) {

      domainHtml += `
        <div class="mb-3">
          <p><strong>Question:</strong> ${item.question}</p>
          <p><strong>Answer:</strong> ${item.score}</p>
        </div>
      `;

    }

    // 🟡 Scale question
    else {

      domainHtml += `
        <div class="mb-2">
          <p><strong>${item.question}</strong></p>
          <p class="fw-bold text-primary">Score: ${item.score}</p>
        </div>
      `;

    }

  });

  domainHtml += `
      </div>
    </div>
  `;

  detailsSection.innerHTML += domainHtml;
}

}


function downloadReport() {
  const teacher = document.getElementById("teacherSelect").value;

  if (!teacher) {
    alert("Please select a teacher first.");
    return;
  }

  window.open(`/download/${teacher}`, "_blank");
}
