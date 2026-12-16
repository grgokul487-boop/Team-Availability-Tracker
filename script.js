"use strict";

// The member list as last confirmed by the server.
// Cards and counters are always drawn from this data.
let members = [];

const REQUEST_TIMEOUT_MS = 10000;

const grid = document.getElementById("members");
const message = document.getElementById("message");
const messageText = document.getElementById("message-text");
const retryButton = document.getElementById("retry-button");
const toasts = document.getElementById("toasts");

/** Call the API. Returns the JSON data, or throws an Error with a friendly message. */
async function api(url, options = {}) {
    let response;
    try {
        response = await fetch(url, {
            ...options,
            cache: "no-store",
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch (error) {
        if (error.name === "TimeoutError") {
            throw new Error("The server took too long to respond. Please try again.");
        }
        throw new Error("Can't reach the server. Check your connection and that the app is running.");
    }

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error("The server sent an unexpected response. Please try again.");
    }

    if (!response.ok) {
        throw new Error(data?.error || `Request failed (HTTP ${response.status}).`);
    }
    return data;
}

function showError(text) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "alert");

    const label = document.createElement("span");
    label.textContent = text;

    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", "Dismiss");
    close.addEventListener("click", () => toast.remove());

    toast.append(label, close);
    toasts.replaceChildren(toast);
    setTimeout(() => toast.remove(), 7000);
}

function updateCounts() {
    const available = members.filter((member) => member.available).length;
    document.getElementById("total-count").textContent = members.length;
    document.getElementById("available-count").textContent = available;
    document.getElementById("unavailable-count").textContent = members.length - available;
}

/** Make one card (color, label, toggle) match the given member data. */
function paintCard(card, member) {
    card.classList.toggle("available", member.available);
    card.classList.toggle("unavailable", !member.available);
    card.querySelector(".status-text").textContent = member.available ? "Available" : "Unavailable";
    card.querySelector("input").checked = member.available;
}

function createCard(member) {
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.id = member.id;
    card.innerHTML = `
        <div class="card-top">
            <div class="avatar" aria-hidden="true"></div>
            <div class="member-info">
                <h3 class="member-name"></h3>
                <p class="member-role"></p>
            </div>
        </div>
        <div class="card-bottom">
            <span class="status"><span class="dot"></span><span class="status-text"></span></span>
            <label class="switch">
                <input type="checkbox" role="switch">
                <span class="slider"></span>
            </label>
        </div>`;

    // textContent (not innerHTML) so names from the database can't inject HTML.
    const initials = member.name.split(/\s+/).map((word) => word[0]).slice(0, 2).join("");
    card.querySelector(".avatar").textContent = initials.toUpperCase();
    card.querySelector(".member-name").textContent = member.name;
    card.querySelector(".member-role").textContent = member.role;

    const input = card.querySelector("input");
    input.setAttribute("aria-label", `Availability for ${member.name}`);
    input.addEventListener("change", () => handleToggle(member.id, card, input));

    paintCard(card, member);
    return card;
}

async function handleToggle(id, card, input) {
    const previous = members.find((member) => member.id === id);
    const wanted = input.checked;
    input.disabled = true; // block double clicks while we wait

    try {
        const updated = await api(`/members/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ available: wanted }),
        });
        if (updated.id !== id || typeof updated.available !== "boolean") {
            throw new Error("The server sent an unexpected response. Please try again.");
        }

        // Confirmed by the server: only now change the card and the counts.
        members = members.map((member) => (member.id === id ? updated : member));
        paintCard(card, updated);
        updateCounts();
    } catch (error) {
        paintCard(card, previous); // put the toggle back where it was
        showError(`Couldn't update ${previous.name}. ${error.message}`);
        // The request may have reached the server even though the reply was lost,
        // so ask the server what is really saved.
        await resync(id);
    } finally {
        input.disabled = false;
    }
}

async function resync(failedId) {
    try {
        const fresh = await api("/members");
        for (const member of fresh) {
            const card = grid.querySelector(`[data-id="${member.id}"]`);
            // Leave cards alone if they have their own request in progress.
            if (!card || (member.id !== failedId && card.querySelector("input").disabled)) continue;
            members = members.map((old) => (old.id === member.id ? member : old));
            paintCard(card, member);
        }
        updateCounts();
    } catch {
        // Still offline: the last confirmed state stays on screen.
    }
}

async function loadMembers() {
    message.hidden = false;
    retryButton.hidden = true;
    messageText.textContent = "Loading team members…";

    try {
        members = await api("/members");
        grid.replaceChildren(...members.map(createCard));
        updateCounts();
        message.hidden = members.length > 0;
        if (members.length === 0) messageText.textContent = "No team members found.";
    } catch (error) {
        messageText.textContent = `Couldn't load the team. ${error.message}`;
        retryButton.hidden = false;
    }
}

retryButton.addEventListener("click", loadMembers);

// Mobile navigation menu
const menuButton = document.getElementById("menu-button");
const navLinks = document.getElementById("nav-links");

function setMenu(open) {
    navLinks.classList.toggle("open", open);
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

menuButton.addEventListener("click", () => setMenu(!navLinks.classList.contains("open")));
navLinks.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setMenu(false);
});

loadMembers();
