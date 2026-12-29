
const API_URL = "http://localhost:8080/api/tasks";

// HTML elements
const openModal = document.getElementById("openTaskModal");
const closeModal = document.getElementById("closeTaskModal");
const modal = document.getElementById("taskModal");
const taskForm = document.getElementById("taskForm");

const taskList = document.getElementById("taskList");
const searchInput = document.getElementById("searchInput");
const filterTasks = document.getElementById("filterTasks");

const titleInput = document.getElementById("taskTitle");
const descriptionInput = document.getElementById("taskDescription");
const priorityInput = document.getElementById("taskPriority");
const dateInput = document.getElementById("taskDate");

let tasks = [];

// Set minimum due date
dateInput.min = new Date().toLocaleDateString("en-CA");

// Convert backend task into frontend format
function normalizeTask(task) {
    return {
        id: task.id,
        title: task.title || "",
        description: task.description || "",
        priority: task.priority || "Medium",
        dueDate: task.dueDate || "",
        completed: task.status === "COMPLETED"
    };
}

// API request helper
async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

// Load tasks from Java backend
async function loadTasks() {
    try {
        const data = await apiRequest(API_URL);

        tasks = data.map(normalizeTask);

        renderTasks();
        updateStatistics();

    } catch (error) {
        console.error("Unable to load tasks:", error);

        taskList.innerHTML = `
            <div class="empty-state">
                <h4>Unable to connect</h4>
                <p>Please make sure the Java backend is running on port 8080.</p>
            </div>
        `;
    }
}

// Open modal
openModal.addEventListener("click", () => {
    modal.classList.add("show");
    titleInput.focus();
});

// Close modal
function closeTaskModal() {
    modal.classList.remove("show");
}

closeModal.addEventListener("click", closeTaskModal);

modal.addEventListener("click", event => {
    if (event.target === modal) {
        closeTaskModal();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        closeTaskModal();
    }
});

// Create task using Java API
taskForm.addEventListener("submit", async event => {
    event.preventDefault();

    const task = {
        title: titleInput.value.trim(),
        description: descriptionInput.value.trim(),
        priority: priorityInput.value,
        dueDate: dateInput.value,
        status: "PENDING"
    };

    if (!task.title || !task.dueDate) return;

    try {
        await apiRequest(API_URL, {
            method: "POST",
            body: JSON.stringify(task)
        });

        await loadTasks();

        taskForm.reset();
        dateInput.min = new Date().toLocaleDateString("en-CA");
        closeTaskModal();

    } catch (error) {
        console.error(error);
        alert("Unable to create task. Check your backend connection.");
    }
});

// Toggle task completion
async function toggleTask(id) {
    const task = tasks.find(item => item.id === id);

    if (!task) return;

    const updatedTask = {
        title: task.title,
        description: task.description,
        priority: task.priority,
        dueDate: task.dueDate,
        status: task.completed ? "PENDING" : "COMPLETED"
    };

    try {
        await apiRequest(`${API_URL}/${id}`, {
            method: "PUT",
            body: JSON.stringify(updatedTask)
        });

        await loadTasks();

    } catch (error) {
        console.error(error);
        alert("Unable to update task.");
    }
}

// Delete task
async function deleteTask(id) {
    const confirmed = confirm(
        "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    try {
        await apiRequest(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        await loadTasks();

    } catch (error) {
        console.error(error);
        alert("Unable to delete task.");
    }
}

// Format date
function formatDate(dateString) {
    if (!dateString) return "No deadline";

    const date = new Date(dateString + "T00:00:00");

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

// Render tasks
function renderTasks() {
    const searchTerm = searchInput.value.toLowerCase().trim();
    const filter = filterTasks.value;

    const filteredTasks = tasks.filter(task => {
        const matchesSearch =
            task.title.toLowerCase().includes(searchTerm) ||
            task.description.toLowerCase().includes(searchTerm);

        const matchesFilter =
            filter === "all" ||
            (filter === "completed" && task.completed) ||
            (filter === "pending" && !task.completed);

        return matchesSearch && matchesFilter;
    });

    if (filteredTasks.length === 0) {
        taskList.innerHTML = `
            <div class="empty-state">
                <i data-lucide="inbox"></i>
                <h4>No tasks found</h4>
                <p>Create a task or change your search/filter.</p>
            </div>
        `;

        lucide.createIcons();
        return;
    }

    taskList.innerHTML = filteredTasks.map(task => `
        <div class="task-row ${task.completed ? "is-completed" : ""}">

            <button
                class="task-check ${task.completed ? "done" : ""}"
                data-action="toggle"
                data-id="${task.id}"
                aria-label="Toggle task completion">

                ${task.completed ? '<i data-lucide="check"></i>' : ""}

            </button>

            <div class="task-info">
                <strong>${escapeHTML(task.title)}</strong>

                <small>${formatDate(task.dueDate)}</small>

                ${task.description ? `
                    <p class="task-description">
                        ${escapeHTML(task.description)}
                    </p>
                ` : ""}
            </div>

            <span class="priority ${escapeHTML(task.priority.toLowerCase())}">
                ${escapeHTML(task.priority)}
            </span>

            <button
                class="delete-btn"
                data-action="delete"
                data-id="${task.id}"
                aria-label="Delete task">

                <i data-lucide="trash-2"></i>

            </button>

        </div>
    `).join("");

    lucide.createIcons();
}

// Prevent HTML injection
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// Handle task buttons
taskList.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const id = Number(button.dataset.id);

    if (button.dataset.action === "toggle") {
        toggleTask(id);
    }

    if (button.dataset.action === "delete") {
        deleteTask(id);
    }
});

// Update dashboard statistics
function updateStatistics() {
    const total = tasks.length;

    const completed = tasks.filter(
        task => task.completed
    ).length;

    const pending = total - completed;

    const today = new Date().toLocaleDateString("en-CA");

    const overdue = tasks.filter(task =>
        !task.completed && task.dueDate < today
    ).length;

    document.getElementById("totalTasks").textContent = total;
    document.getElementById("completedTasks").textContent = completed;
    document.getElementById("pendingTasks").textContent = pending;
    document.getElementById("overdueTasks").textContent = overdue;

    const percentage = total === 0
        ? 0
        : Math.round((completed / total) * 100);

    document.getElementById("progressPercent").textContent =
        percentage + "%";

    document.getElementById("progressCircle").style.background =
        `conic-gradient(var(--accent) 0% ${percentage}%, #292837 ${percentage}% 100%)`;

    document.getElementById("progressMessage").textContent =
        total === 0
            ? "Start creating tasks to track your productivity."
            : `${completed} out of ${total} tasks completed. Keep going!`;
}

// Search and filter
searchInput.addEventListener("input", renderTasks);
filterTasks.addEventListener("change", renderTasks);

// Start application
loadTasks();
