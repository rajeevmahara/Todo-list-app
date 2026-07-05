// ============================================================
// TaskFlow — script.js
// Features: Login, OTP verify, LocalStorage, Tasks CRUD,
//           Category, Priority, Due Date, Search, Dark Mode
// ============================================================

// ---- CONSTANTS ----
const STORAGE_USER  = "tf_user";   // { name, phone }
const STORAGE_TASKS = "tf_tasks";  // task array

// ---- STATE ----
let currentUser = null;   // { name, phone }
let tasks       = [];
let nextId      = 1;
let generatedOTP = "";
let currentFilter = "all";

// ---- DOM REFS ----
const authWrapper = document.getElementById("auth-wrapper");
const appWrapper  = document.getElementById("app-wrapper");

// Auth screens
const screenLogin = document.getElementById("screen-login");
const screenOtp   = document.getElementById("screen-otp");
const inputName   = document.getElementById("input-name");
const inputPhone  = document.getElementById("input-phone");
const loginError  = document.getElementById("login-error");
const btnSendOtp  = document.getElementById("btn-send-otp");

const otpSub      = document.getElementById("otp-sub");
const otpDigits   = document.querySelectorAll(".otp-digit");
const otpError    = document.getElementById("otp-error");
const btnVerify   = document.getElementById("btn-verify-otp");
const btnResend   = document.getElementById("btn-resend");
const btnBack     = document.getElementById("btn-back");

// App
const greetingText  = document.getElementById("greeting-text");
const greetingSub   = document.getElementById("greeting-sub");
const profileAvatar = document.getElementById("profile-avatar");
const todayCount    = document.getElementById("today-task-count");
const totalCountEl  = document.getElementById("total-count");
const completedEl   = document.getElementById("completed-count");
const pendingEl     = document.getElementById("pending-count");
const progressPct   = document.getElementById("progress-percent");
const progressBar   = document.getElementById("progress-bar");

const taskInput  = document.getElementById("task-input");
const catSelect  = document.getElementById("cat-select");
const priSelect  = document.getElementById("pri-select");
const dueDate    = document.getElementById("due-date");
const addTaskBtn = document.getElementById("add-task-btn");

const todoList       = document.getElementById("todo-list");
const completedList  = document.getElementById("completed-list");
const emptyTodo      = document.getElementById("empty-todo");
const emptyDone      = document.getElementById("empty-done");
const searchInput    = document.getElementById("search-input");
const darkToggle     = document.getElementById("dark-toggle");
const btnLogout      = document.getElementById("btn-logout");
const navLinks       = document.querySelectorAll(".nav-link[data-filter]");
const toastEl        = document.getElementById("toast");

// ============================================================
// BOOT
// ============================================================
(function boot() {
    const saved = localStorage.getItem(STORAGE_USER);
    if (saved) {
        currentUser = JSON.parse(saved);
        loadTasks();
        showApp();
    } else {
        showAuth();
    }

    // dark mode preference
    if (localStorage.getItem("tf_dark") === "1") {
        document.body.classList.add("dark");
        darkToggle.textContent = "☀️";
    }
})();

// ============================================================
// AUTH FLOW
// ============================================================

// — Phone + Name → Send OTP —
btnSendOtp.addEventListener("click", handleSendOtp);
inputPhone.addEventListener("keydown", e => { if (e.key === "Enter") handleSendOtp(); });

function handleSendOtp() {
    const name  = inputName.value.trim();
    const phone = inputPhone.value.trim();

    if (!name) {
        showLoginError("Please enter your name.");
        inputName.focus();
        return;
    }
    if (!/^\d{10}$/.test(phone)) {
        showLoginError("Enter a valid 10-digit phone number.");
        inputPhone.focus();
        return;
    }

    // Generate OTP
    generatedOTP = String(Math.floor(1000 + Math.random() * 9000));

    // Show OTP screen
    otpSub.textContent = `OTP sent to +91 ${phone.slice(0,5)}XXXXX`;
    showLoginError("");
    switchToScreen(screenOtp);

    // clear digits
    otpDigits.forEach(d => d.value = "");
    otpError.textContent = "";

    // Show SMS notification popup
    showSmsPopup(phone, generatedOTP);
}

// OTP box auto-advance
otpDigits.forEach((box, i) => {
    box.addEventListener("input", () => {
        box.value = box.value.replace(/\D/g, "").slice(0, 1);
        if (box.value && i < otpDigits.length - 1) {
            otpDigits[i + 1].focus();
        }
    });
    box.addEventListener("keydown", e => {
        if (e.key === "Backspace" && !box.value && i > 0) {
            otpDigits[i - 1].focus();
        }
        if (e.key === "Enter") handleVerifyOtp();
    });
});

// — Verify OTP —
btnVerify.addEventListener("click", handleVerifyOtp);

function handleVerifyOtp() {
    const entered = [...otpDigits].map(d => d.value).join("");

    if (entered.length < 4) {
        otpError.textContent = "Please enter the full 4-digit OTP.";
        return;
    }
    if (entered !== generatedOTP) {
        otpError.textContent = "Incorrect OTP. Try again.";
        otpDigits.forEach(d => d.value = "");
        otpDigits[0].focus();
        return;
    }

    // Success
    currentUser = {
        name:  inputName.value.trim(),
        phone: inputPhone.value.trim()
    };
    localStorage.setItem(STORAGE_USER, JSON.stringify(currentUser));
    loadTasks();
    showApp();
    showToast(`Welcome, ${currentUser.name}! 🎉`);
}

// — Resend —
btnResend.addEventListener("click", () => {
    generatedOTP = String(Math.floor(1000 + Math.random() * 9000));
    otpDigits.forEach(d => d.value = "");
    otpError.textContent = "";
    showSmsPopup(inputPhone.value.trim(), generatedOTP);
});

// — Back —
btnBack.addEventListener("click", () => {
    switchToScreen(screenLogin);
});

// — Logout —
btnLogout.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_USER);
    currentUser = null;
    tasks = [];
    // Reset sidebar active state
    navLinks.forEach(l => l.classList.remove("active"));
    document.querySelector(".nav-link[data-filter='all']").classList.add("active");
    showAuth();
    inputName.value = "";
    inputPhone.value = "";
    otpDigits.forEach(d => d.value = "");
    showToast("Logged out.");
});

function showLoginError(msg) { loginError.textContent = msg; }

function switchToScreen(target) {
    document.querySelectorAll(".auth-screen").forEach(s => s.classList.remove("active"));
    target.classList.add("active");
}

function showAuth() {
    authWrapper.classList.remove("hidden");
    appWrapper.classList.add("hidden");
    currentFilter = "all";
    switchToScreen(screenLogin);
}

function showApp() {
    authWrapper.classList.add("hidden");
    appWrapper.classList.remove("hidden");
    setGreeting();
    renderTasks();
}

// ============================================================
// GREETING
// ============================================================
function setGreeting() {
    const name = currentUser.name;
    const hr   = new Date().getHours();
    let prefix = hr < 12 ? "Good Morning" : hr < 17 ? "Good Afternoon" : "Good Evening";

    greetingText.textContent  = `${prefix}, ${name} 👋`;
    greetingSub.textContent   = "Stay productive today!";
    profileAvatar.textContent = name.charAt(0).toUpperCase();
}

// ============================================================
// TASKS — LocalStorage
// ============================================================
function loadTasks() {
    const key = `${STORAGE_TASKS}_${currentUser.phone}`;
    const raw = localStorage.getItem(key);
    if (raw) {
        tasks = JSON.parse(raw);
        nextId = tasks.length ? Math.max(...tasks.map(t => t.id)) + 1 : 1;
    } else {
        // first time seed
        tasks = [
            { id: 1, text: "Buy fresh groceries", category: "Personal", priority: "Low",    dueDate: today(), done: false },
            { id: 2, text: "Finish project report", category: "Work",     priority: "High",   dueDate: today(), done: false },
            { id: 3, text: "Morning workout",        category: "Health",   priority: "Medium", dueDate: today(), done: true  }
        ];
        nextId = 4;
        saveTasks();
    }
}

function saveTasks() {
    const key = `${STORAGE_TASKS}_${currentUser.phone}`;
    localStorage.setItem(key, JSON.stringify(tasks));
}

function today() { return new Date().toISOString().slice(0, 10); }

function formatDate(iso) {
    if (!iso) return "";
    return new Date(iso + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function isOverdue(iso, done) {
    if (!iso || done) return false;
    return iso < today();
}

// ============================================================
// RENDER
// ============================================================
function renderTasks() {
    const q = (searchInput.value || "").toLowerCase();
    todoList.innerHTML      = "";
    completedList.innerHTML = "";

    const prank = { High: 0, Medium: 1, Low: 2 };

    // Always split into two buckets
    let pendingTasks   = [];
    let completedTasks = [];

    tasks.forEach(t => {
        if (q && !t.text.toLowerCase().includes(q)) return;

        if (currentFilter === "pending") {
            if (!t.done) pendingTasks.push(t);
        } else if (currentFilter === "completed") {
            if (t.done)  completedTasks.push(t);
        } else if (currentFilter === "high") {
            if (!t.done && t.priority === "High") pendingTasks.push(t);
        } else {
            // "all" — dono buckets fill karo
            if (t.done) completedTasks.push(t);
            else        pendingTasks.push(t);
        }
    });

    pendingTasks.sort((a, b)   => prank[a.priority] - prank[b.priority]);
    completedTasks.sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)); // recently completed pehle

    pendingTasks.forEach(t   => todoList.appendChild(buildTaskRow(t)));
    completedTasks.forEach(t => completedList.appendChild(buildTaskRow(t)));

    // Column visibility
    const todoCard      = todoList.closest(".card");
    const completedCard = completedList.closest(".card");

    // "all" aur "completed" filter pe completed column hamesha dikhega
    // "pending" aur "high" pe sirf todo column
    if (currentFilter === "pending" || currentFilter === "high") {
        todoCard.style.display      = "";
        completedCard.style.display = "none";
    } else if (currentFilter === "completed") {
        todoCard.style.display      = "none";
        completedCard.style.display = "";
    } else {
        // "all" — dono hamesha visible
        todoCard.style.display      = "";
        completedCard.style.display = "";
    }

    updateStats();
    emptyTodo.style.display = todoList.children.length      ? "none" : "block";
    emptyDone.style.display = completedList.children.length ? "none" : "block";
}

function buildTaskRow(task) {
    const row = document.createElement("div");
    row.className = `task${task.done ? " done" : ""} priority-${task.priority}`;
    row.dataset.id = task.id;
    const overdue = isOverdue(task.dueDate, task.done);
    row.innerHTML = `
        <input type="checkbox" ${task.done ? "checked" : ""} class="task-cb" />
        <div class="task-body">
            <span class="task-title">${escapeHTML(task.text)}</span>
            <div class="task-meta">
                <span class="badge badge-${task.category}">${task.category}</span>
                <span class="pri-dot pri-${task.priority}" title="${task.priority}"></span>
                ${task.dueDate ? `<span class="due${overdue ? " overdue" : ""}">📅 ${formatDate(task.dueDate)}</span>` : ""}
            </div>
        </div>
        <button class="delete-btn" title="Delete">🗑️</button>
    `;
    return row;
}

function escapeHTML(str) {
    const d = document.createElement("div");
    d.textContent = str;
    return d.innerHTML;
}

function updateStats() {
    const total     = tasks.length;
    const completed = tasks.filter(t => t.done).length;
    const pending   = total - completed;
    const pct       = total === 0 ? 0 : Math.round((completed / total) * 100);

    totalCountEl.textContent = total;
    completedEl.textContent  = completed;
    pendingEl.textContent    = pending;
    todayCount.textContent   = tasks.filter(t => t.dueDate === today()).length;
    progressPct.textContent  = pct + "%";
    progressBar.style.width  = pct + "%";
    greetingSub.textContent  = pending === 0 ? "All caught up! 🎉" : `${pending} task${pending > 1 ? "s" : ""} remaining today.`;

    // Column heading badges
    const pb = document.getElementById("pending-badge");
    const cb = document.getElementById("completed-badge");
    if (pb) pb.textContent   = pending;
    if (cb) cb.textContent   = completed;
}

// ============================================================
// ADD TASK
// ============================================================
addTaskBtn.addEventListener("click", addTask);
taskInput.addEventListener("keydown", e => { if (e.key === "Enter") addTask(); });

function addTask() {
    const text = taskInput.value.trim();
    if (!text) { taskInput.focus(); return; }

    tasks.unshift({
        id:       nextId++,
        text,
        category: catSelect.value,
        priority: priSelect.value,
        dueDate:  dueDate.value || today(),
        done:     false
    });

    taskInput.value = "";
    dueDate.value   = "";
    saveTasks();
    renderTasks();
    showToast("Task added!");
}

// ============================================================
// DELETE + TOGGLE (event delegation)
// ============================================================
function handleListClick(e) {
    const row = e.target.closest(".task");
    if (!row) return;
    const id = Number(row.dataset.id);

    if (e.target.classList.contains("delete-btn")) {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        renderTasks();
        showToast("Task deleted.");
        return;
    }

    if (e.target.classList.contains("task-cb")) {
        const t = tasks.find(t => t.id === id);
        if (t) {
            t.done   = e.target.checked;
            t.doneAt = t.done ? Date.now() : null; // timestamp for sorting
            saveTasks();
            renderTasks();
        }
    }
}

todoList.addEventListener("click", handleListClick);
completedList.addEventListener("click", handleListClick);

// ============================================================
// SEARCH
// ============================================================
searchInput.addEventListener("input", renderTasks);

// ============================================================
// FILTER (sidebar nav)
// ============================================================
navLinks.forEach(link => {
    link.addEventListener("click", e => {
        e.preventDefault();
        navLinks.forEach(l => l.classList.remove("active"));
        link.classList.add("active");
        currentFilter = link.dataset.filter;
        renderTasks();
    });
});

// ============================================================
// DARK MODE
// ============================================================
darkToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    const isDark = document.body.classList.contains("dark");
    darkToggle.textContent = isDark ? "☀️" : "🌙";
    localStorage.setItem("tf_dark", isDark ? "1" : "0");
});


// ============================================================
// SMS NOTIFICATION POPUP
// ============================================================
const smsOverlay  = document.getElementById("sms-overlay");
const smsPopup    = document.getElementById("sms-popup");
const smsBody     = document.getElementById("sms-body");
const smsTimeEl   = document.getElementById("sms-time");
const smsClose    = document.getElementById("sms-close");
const smsDismiss  = document.getElementById("sms-dismiss");
const smsEnterOtp = document.getElementById("sms-enter-otp");

let smsTimer;

function showSmsPopup(phone, otp) {
    const masked = "+91 " + phone.slice(0,5) + "XXXXX";
    const now    = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    smsTimeEl.textContent = now;
    // Safe DOM construction instead of innerHTML with variables
    smsBody.innerHTML = "";
    const line1 = document.createElement("span");
    line1.textContent = "Your TaskFlow OTP for " + masked + " is:";
    const otpStrong = document.createElement("strong");
    otpStrong.textContent = otp;
    const line2 = document.createElement("span");
    line2.textContent = "Valid for 5 minutes. Do NOT share with anyone.";
    smsBody.appendChild(line1);
    smsBody.appendChild(otpStrong);
    smsBody.appendChild(line2);

    // trigger animation
    smsPopup.classList.remove("hiding", "visible");
    void smsPopup.offsetWidth; // reflow
    smsPopup.classList.add("visible");

    // auto-dismiss after 8s
    clearTimeout(smsTimer);
    smsTimer = setTimeout(hideSmsPopup, 8000);

    // focus first OTP box after short delay (only if otp screen is visible)
    setTimeout(() => {
        if (screenOtp.classList.contains("active")) otpDigits[0].focus();
    }, 300);
}

function hideSmsPopup() {
    clearTimeout(smsTimer);
    smsPopup.classList.add("hiding");
    setTimeout(() => smsPopup.classList.remove("visible", "hiding"), 300);
}

smsClose.addEventListener("click", hideSmsPopup);
smsDismiss.addEventListener("click", hideSmsPopup);
smsEnterOtp.addEventListener("click", () => {
    hideSmsPopup();
    otpDigits[0].focus();
});

// ============================================================
// TOAST
// ============================================================
let toastTimer;
function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2500);
}
