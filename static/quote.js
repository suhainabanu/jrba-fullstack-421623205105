
// AI-assisted (ChatGPT), reviewed and tested by me.

"use strict";

function buildQuoteUrl(courtId, playDate, startHour, hours) {
    const params = new URLSearchParams({
        court_id: String(courtId),
        date: playDate,
        start_hour: String(startHour),
        hours: String(hours)
    });

    return `/api/quote?${params.toString()}`;
}

function quoteSummary(quote) {
    if (!quote || typeof quote.total !== "number") {
        return "Unable to calculate the price.";
    }

    return [
        `Subtotal: ₹${quote.subtotal}`,
        `GST: ₹${quote.gst}`,
        `Total: ₹${quote.total}`
    ].join(" | ");
}

function slotLabel(hour) {
    const start = `${String(hour).padStart(2, "0")}:00`;
    const end = `${String(hour + 1).padStart(2, "0")}:00`;
    return `${start} - ${end}`;
}

function todayISO() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}