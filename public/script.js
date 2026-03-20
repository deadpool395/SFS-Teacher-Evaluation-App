let domains = [];
let currentDomainIndex = 0;
let teacherName = "";
let responses = [];

async function startEvaluation() {
  teacherName = document.getElementById("teacherName").value.trim();

  if (!teacherName) {
    alert("Please enter your name");
    return;
  }

  const res = await fetch("/questions");
  const data = await res.json();
  domains = data.domains;

  document.getElementById("nameSection").style.display = "none";
  document.getElementById("questionSection").style.display = "block";
  document.getElementById("progressContainer").style.display = "block";

  loadDomain();
  updateProgress();
}

function loadDomain() {

  hasActivitiesAnswer = null;

  const domain = domains[currentDomainIndex];
  // document.getElementById("domainTitle").innerText = domain.name;  //displays domain name at top of question section

  const container = document.getElementById("questionsContainer");

  // Restart animation
  container.classList.remove("fade-in");
  void container.offsetWidth;
  container.classList.add("fade-in");

  container.innerHTML = "";

  domain.questions.forEach((q, index) => {
    const div = document.createElement("div");
    div.classList.add("question");

    // 🔵 SPECIAL ACTIVITY QUESTION HANDLING
    if (
  domain.name === "REFLECTIVE OPEN-ENDED QUESTIONS" &&
  q.toLowerCase().includes("extra initiatives")
) {

  div.innerHTML = `
    <p class="fw-bold">
      ${q}
      <span style="color:red">*</span>
    </p>

    <div class="btn-group mb-3" role="group">
      <button type="button"
              id="activityYesBtn"
              class="btn btn-outline-success"
              onclick="toggleActivity(true)">
        Yes
      </button>

      <button type="button"
              id="activityNoBtn"
              class="btn btn-outline-secondary"
              onclick="toggleActivity(false)">
        No
      </button>
    </div>

    <div id="activitiesSection" style="display:none;">
      <div id="activitiesContainer"></div>

      <button type="button"
              class="btn btn-outline-primary btn-sm mt-2"
              onclick="addActivity()">
        + Add Activity
      </button>
    </div>
  `;
}
    // 🟢 OTHER REFLECTIVE QUESTIONS
    else if (domain.name === "REFLECTIVE OPEN-ENDED QUESTIONS") {

      div.innerHTML = `
        <p>${q} <span style="color:red">*</span></p>
        <textarea id="q-${index}" rows="3" class="form-control"></textarea>
      `;

    }
    // 🟡 SCALE QUESTIONS
    else {

      div.innerHTML = `
        <p>${q} <span style="color:red">*</span></p>
        <div class="scale">
          ${[1,2,3,4,5].map(n =>
            `<label class="d-flex align-items-center">
              <input type="radio" class="me-2" name="q-${index}" value="${n}">
              <span>${n}</span>
            </label>`
          ).join("")}
        </div>
      `;

    }

    container.appendChild(div);
  });

  const btnText = document.getElementById("btnText");

  if (currentDomainIndex === domains.length - 1) {
    btnText.innerText = "Submit";
  } else {
    btnText.innerText = "Next";
  }

  updateProgress();
}

//  ➕ ADD ACTIVITY
function addActivity() {

  const container = document.getElementById("activitiesContainer");

  const activityBlock = document.createElement("div");
  activityBlock.classList.add("card", "p-3", "mb-3", "position-relative");

  activityBlock.innerHTML = `
    <button type="button"
            class="btn btn-sm btn-danger position-absolute top-0 end-0 m-2"
            onclick="removeActivity(this)">
      ❌
    </button>

    <input type="text" 
           placeholder="Title of Initiative" 
           class="form-control mb-2"
           required>

    <textarea 
      placeholder="Description of Initiative"
      class="form-control mb-2" required></textarea>

    <input type="file" 
           multiple 
           class="form-control mb-2">

    <div class="progress mt-2" style="height: 10px; display:none;">
      <div class="progress-bar progress-bar-striped progress-bar-animated bg-primary"
       role="progressbar"
       style="width: 0%">
      </div>
    </div>
  `;

  container.appendChild(activityBlock);
}

function removeActivity(button) {

  const activityCard = button.closest(".card");

  activityCard.remove();
}



let hasActivitiesAnswer = null;



function toggleActivity(answer) {

  hasActivitiesAnswer = answer;

  const yesBtn = document.getElementById("activityYesBtn");
  const noBtn = document.getElementById("activityNoBtn");
  const section = document.getElementById("activitiesSection");

  // Reset styles
  yesBtn.classList.remove("btn-success");
  yesBtn.classList.add("btn-outline-success");

  noBtn.classList.remove("btn-secondary");
  noBtn.classList.add("btn-outline-secondary");

  if (answer) {
    yesBtn.classList.remove("btn-outline-success");
    yesBtn.classList.add("btn-success");

    section.style.display = "block";
  } else {
    noBtn.classList.remove("btn-outline-secondary");
    noBtn.classList.add("btn-secondary");

    section.style.display = "none";
  }
}



function updateProgress() {
  const total = domains.length;
  const current = currentDomainIndex + 1;
  const percent = Math.round((currentDomainIndex / total) * 100);

  document.getElementById("progressBar").style.width = percent + "%";
  document.getElementById("progressText").innerText =
    `Domain ${current} of ${total}`;
  document.getElementById("progressPercent").innerText =
    percent + "%";
}

async function nextDomain() {

  const nextBtn = document.getElementById("nextBtn");
  nextBtn.disabled = true;   // 🔒 Prevent double click

  const domain = domains[currentDomainIndex];
  const domainResponses = [];

  try {

    for (let i = 0; i < domain.questions.length; i++) {

      const q = domain.questions[i];

      // 🔵 SPECIAL ACTIVITY QUESTION
      if (
        domain.name === "REFLECTIVE OPEN-ENDED QUESTIONS" &&
        q.toLowerCase().includes("extra initiatives")
      ) {

        if (hasActivitiesAnswer === null) {
          alert("Please select Yes or No.");
          nextBtn.disabled = false;
          return;
        }

        // 🔵 If NO selected
        if (hasActivitiesAnswer === false) {

          domainResponses.push({
            question: q,
            answer: "No activities provided"
          });

          continue;
        }

        // 🔵 If YES selected
        const activityBlocks = document.querySelectorAll("#activitiesContainer .card");

        if (activityBlocks.length === 0) {
          alert("Please add at least one activity.");
          nextBtn.disabled = false;
          return;
        }

        let activities = [];

        for (let block of activityBlocks) {

          const name = block.querySelector("input").value.trim();
          const desc = block.querySelector("textarea").value.trim();
          const files = block.querySelector("input[type=file]").files;

          if (!name || !desc) {
            alert("Title and description are mandatory.");
            nextBtn.disabled = false;
            return;
          }

          if (!files || files.length === 0) {
            alert("You must upload at least one supporting document.");
            nextBtn.disabled = false;
            return;
          }

          const formData = new FormData();
          formData.append("teacherName", teacherName);
          formData.append("activityName", name);
          formData.append("description", desc);

          for (let file of files) {
            formData.append("files", file);
          }

          const progressBarContainer = block.querySelector(".progress");
          const progressBar = block.querySelector(".progress-bar");

          progressBarContainer.style.display = "block";
          progressBar.style.width = "0%";

          const uploadData = await new Promise((resolve, reject) => {

            const xhr = new XMLHttpRequest();
            xhr.open("POST", "/upload-activity");

            xhr.upload.addEventListener("progress", (e) => {
              if (e.lengthComputable) {
                const percent = Math.round((e.loaded / e.total) * 100);
                progressBar.style.width = percent + "%";
                progressBar.innerText = percent + "%";
              }
            });

            xhr.onload = function () {
                  if (xhr.status === 200) {

                    progressBar.style.width = "100%";
                    progressBar.innerText = "Upload Complete ✓";

                    progressBar.classList.remove("progress-bar-animated");
                    progressBar.classList.remove("progress-bar-striped");
                    progressBar.classList.remove("bg-primary");
                    progressBar.classList.add("bg-success");

                    resolve(JSON.parse(xhr.responseText));

                  } else {
                    reject("Upload failed");
                  }
                };

            xhr.onerror = function () {
              reject("Upload error");
            };

            xhr.send(formData);
          });

          activities.push({
            activityName: name,
            description: desc,
            files: uploadData.files
          });

        }

        domainResponses.push({
          question: q,
          answer: activities
        });

        continue;
      }

      // 🟢 OTHER REFLECTIVE QUESTIONS
      if (domain.name === "REFLECTIVE OPEN-ENDED QUESTIONS") {

        const answer = document.getElementById(`q-${i}`).value.trim();

        if (!answer) {
          alert("All questions are mandatory.");
          nextBtn.disabled = false;
          return;
        }

        domainResponses.push({
          question: q,
          answer
        });
      }

      // 🟡 SCALE QUESTIONS
      else {

        const selected = document.querySelector(`input[name="q-${i}"]:checked`);

        if (!selected) {
          alert("All questions are mandatory.");
          nextBtn.disabled = false;
          return;
        }

        domainResponses.push({
          question: q,
          answer: selected.value
        });
      }
    }

    responses.push({
      domain: domain.name,
      answers: domainResponses
    });

    currentDomainIndex++;

    if (currentDomainIndex < domains.length) {
      loadDomain();
      document.querySelector(".card").scrollIntoView({
        behavior: "smooth"
      });
    } else {
      await submitData();
    }

  } catch (err) {
    alert("Upload failed. Please try again.");
    console.error(err);
  }

  nextBtn.disabled = false;  // 🔓 Re-enable button
}

async function submitData() {
  const btn = document.getElementById("nextBtn");
  const spinner = document.getElementById("btnSpinner");
  const btnText = document.getElementById("btnText");

  btn.disabled = true;
  spinner.classList.remove("d-none");
  btnText.innerText = "Submitting...";

  try {
    const res = await fetch("/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        teacherName,
        responses
      })
    });

    const data = await res.json();

    if (data.success) {
      document.getElementById("questionSection").style.display = "none";
      document.getElementById("progressContainer").style.display = "none";
      document.getElementById("thankYou").style.display = "block";

      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      alert("Submission failed.");
    }

  } catch (err) {
    alert("Server error.");
  }

  btn.disabled = false;
  spinner.classList.add("d-none");
}

function goHome() {
  domains = [];
  currentDomainIndex = 0;
  teacherName = "";
  responses = [];

  document.getElementById("teacherName").value = "";

  document.getElementById("thankYou").style.display = "none";
  document.getElementById("questionSection").style.display = "none";
  document.getElementById("progressContainer").style.display = "none";
  document.getElementById("nameSection").style.display = "block";

  document.getElementById("progressBar").style.width = "0%";
}
