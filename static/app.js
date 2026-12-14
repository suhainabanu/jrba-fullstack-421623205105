
// AI-assisted (ChatGPT), reviewed and tested by me.

"use strict";

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const userInfo = document.getElementById("user-info");
const logoutButton = document.getElementById("logout-btn");
const authSection = document.getElementById("auth-section");
const courtSelect = document.getElementById("court-select");
const dateInput = document.getElementById("date-input");
const hoursSelect = document.getElementById("hours-select");
const slotsContainer = document.getElementById("slots");
const quoteElement = document.getElementById("quote");
const messageElement = document.getElementById("message");
const bookButton = document.getElementById("book-btn");
const myBookings = document.getElementById("my-bookings");

let selectedHour = null;
let currentUser = null;
let currentQuote = null;

async function api(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("The server returned an invalid response.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
    }

    return data;
}

function showMessage(message, isError = false) {
    messageElement.textContent = message;
    messageElement.className = isError ? "error-message" : "success-message";
}

function resetQuote() {
    currentQuote = null;
    quoteElement.textContent =
        "Select an available slot to view your price.";
    bookButton.disabled = true;
}

function updateUserDisplay() {
    if (currentUser) {
        userInfo.textContent =
            `Welcome, ${currentUser.name} (${currentUser.role})`;
        authSection.hidden = true;
        logoutButton.hidden = false;
    } else {
        userInfo.textContent = "Welcome, Player";
        authSection.hidden = false;
        logoutButton.hidden = true;
    }
}

async function loadCourts() {
    courtSelect.replaceChildren();

    const loadingOption = document.createElement("option");
    loadingOption.value = "";
    loadingOption.textContent = "Loading courts...";
    courtSelect.appendChild(loadingOption);

    try {
        const courts = await api("/api/courts");
        courtSelect.replaceChildren();

        if (!Array.isArray(courts) || courts.length === 0) {
            const option = document.createElement("option");
            option.value = "";
            option.textContent = "No active courts available";
            courtSelect.appendChild(option);
            showMessage("No active courts are currently available.", true);
            return;
        }

        courts.forEach(court => {
            const option = document.createElement("option");
            option.value = court.id;
            option.textContent =
                `${court.name} - ₹${court.price_per_hour}/hour`;
            courtSelect.appendChild(option);
        });
    } catch (error) {
        courtSelect.replaceChildren();
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "Unable to load courts";
        courtSelect.appendChild(option);
        showMessage(error.message, true);
    }
}

async function loadSlots() {
    selectedHour = null;
    resetQuote();

    slotsContainer.textContent = "Loading available slots...";

    const courtId = courtSelect.value;
    const playDate = dateInput.value;

    if (!courtId || !playDate) {
        slotsContainer.textContent =
            "Choose a court and date to view slots.";
        return;
    }

    try {
        const result = await api(
            `/api/courts/${encodeURIComponent(courtId)}/slots?date=${encodeURIComponent(playDate)}`
        );

        if (!Array.isArray(result.slots)) {
            throw new Error("Invalid slot information received.");
        }

        slotsContainer.replaceChildren();

        result.slots.forEach(slot => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = slotLabel(slot.hour);
            button.className = slot.available ? "available" : "booked";
            button.disabled = !slot.available;

            button.addEventListener("click", () => {
                selectedHour = slot.hour;

                slotsContainer.querySelectorAll("button")
                    .forEach(item => item.classList.remove("selected"));

                button.classList.add("selected");
                loadQuote();
            });

            slotsContainer.appendChild(button);
        });

        if (result.slots.length === 0) {
            slotsContainer.textContent = "No slots available.";
        }
    } catch (error) {
        slotsContainer.textContent = error.message;
        showMessage(error.message, true);
    }
}

async function loadQuote() {
    resetQuote();

    if (selectedHour === null || !courtSelect.value) {
        return;
    }

    try {
        const url = buildQuoteUrl(
            courtSelect.value,
            dateInput.value,
            selectedHour,
            Number(hoursSelect.value)
        );

        currentQuote = await api(url);
        quoteElement.textContent = quoteSummary(currentQuote);

        if (currentUser) {
            bookButton.disabled = false;
            showMessage("Your quotation is ready.");
        } else {
            showMessage("Please log in before booking.");
        }
    } catch (error) {
        currentQuote = null;
        showMessage(error.message, true);
    }
}

async function loadMyBookings() {
    myBookings.replaceChildren();

    if (!currentUser) {
        const item = document.createElement("li");
        item.textContent = "Log in to view your bookings.";
        myBookings.appendChild(item);
        return;
    }

    try {
        const bookings = await api("/api/bookings/mine");

        if (!Array.isArray(bookings) || bookings.length === 0) {
            const item = document.createElement("li");
            item.textContent = "You have no bookings yet.";
            myBookings.appendChild(item);
            return;
        }

        bookings.forEach(booking => {
            const item = document.createElement("li");
            item.dataset.id = booking.id;

            const details = document.createElement("span");
            details.textContent =
                `${booking.court_name} | ${booking.play_date} | ` +
                `${slotLabel(booking.start_hour)} | ` +
                `${booking.hours} hour(s) | ₹${booking.amount} | ` +
                `${booking.status}`;

            item.appendChild(details);

            if (booking.status === "booked") {
                const cancelButton = document.createElement("button");
                cancelButton.type = "button";
                cancelButton.textContent = "Cancel Booking";

                cancelButton.addEventListener("click", async () => {
                    cancelButton.disabled = true;

                    try {
                        await api(
                            `/api/bookings/${booking.id}/cancel`,
                            { method: "POST" }
                        );

                        showMessage("Booking cancelled successfully.");
                        await loadMyBookings();
                        await loadSlots();
                    } catch (error) {
                        showMessage(error.message, true);
                        cancelButton.disabled = false;
                    }
                });

                item.appendChild(cancelButton);
            }

            myBookings.appendChild(item);
        });
    } catch (error) {
        const item = document.createElement("li");
        item.textContent = error.message;
        myBookings.appendChild(item);
    }
}

async function checkLogin() {
    try {
        currentUser = await api("/api/auth/me");
    } catch {
        currentUser = null;
    }

    updateUserDisplay();
    await loadMyBookings();
}

loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    try {
        const user = await api("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({
                email: document.getElementById("login-email").value,
                password: document.getElementById("login-password").value
            })
        });

        currentUser = user;
        loginForm.reset();

        updateUserDisplay();
        showMessage("Login successful. Welcome to Aadukalam!");

        await loadMyBookings();
        await loadSlots();
    } catch (error) {
        showMessage(error.message, true);
    }
});

registerForm.addEventListener("submit", async event => {
    event.preventDefault();

    try {
        const user = await api("/api/auth/register", {
            method: "POST",
            body: JSON.stringify({
                name: document.getElementById("reg-name").value,
                email: document.getElementById("reg-email").value,
                password: document.getElementById("reg-password").value
            })
        });

        currentUser = user;
        registerForm.reset();

        updateUserDisplay();
        showMessage("Account created successfully. Welcome!");

        await loadMyBookings();
        await loadSlots();
    } catch (error) {
        showMessage(error.message, true);
    }
});

logoutButton.addEventListener("click", async () => {
    try {
        await api("/api/auth/logout", { method: "POST" });

        currentUser = null;
        selectedHour = null;

        updateUserDisplay();
        resetQuote();
        showMessage("You have logged out successfully.");

        await loadMyBookings();
        await loadSlots();
    } catch (error) {
        showMessage(error.message, true);
    }
});

courtSelect.addEventListener("change", loadSlots);
dateInput.addEventListener("change", loadSlots);

hoursSelect.addEventListener("change", () => {
    if (selectedHour !== null) {
        loadQuote();
    }
});

bookButton.addEventListener("click", async () => {
    if (!currentUser || selectedHour === null || !currentQuote) {
        showMessage("Please log in and select an available slot.", true);
        return;
    }

    bookButton.disabled = true;

    try {
        const result = await api("/api/bookings", {
            method: "POST",
            body: JSON.stringify({
                court_id: Number(courtSelect.value),
                play_date: dateInput.value,
                start_hour: selectedHour,
                hours: Number(hoursSelect.value)
            })
        });

        showMessage(
            `BOOKING CONFIRMED! Your booking ID is ${result.booking_id}.`
        );

        const success = document.createElement("div");
        success.className = "booking-success";
        success.textContent =
            `Confirmed. Booking #${result.booking_id} — ₹${result.amount}`;
        quoteElement.appendChild(success);

        selectedHour = null;
        resetQuote();

        await loadSlots();
        await loadMyBookings();
    } catch (error) {
        showMessage(error.message, true);
        await loadSlots();
    }
});

async function startApp() {
    dateInput.value = todayISO();
    dateInput.min = todayISO();

    await loadCourts();
    await checkLogin();
    await loadSlots();
}

startApp();