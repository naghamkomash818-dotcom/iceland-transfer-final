document.getElementById('customForm').addEventListener('submit', async e => {
    e.preventDefault();

    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    const status = document.getElementById('customStatus');
    const submitButton = form.querySelector('[type="submit"]');

    status.textContent = 'Sending inquiry…';

    if (submitButton) {
        submitButton.disabled = true;
    }

    try {
        const response = await fetch(
            `${window.IT_API_BASE || 'https://iceland-transfer-api-final.onrender.com/api'}/tour-bookings`,
            {
                method: 'POST',

                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify({
                    tourId: 'custom-itinerary',
                    tourName: 'Custom Tour Inquiry',
                    tourType: 'custom',

                    startDate: data.startDate,
                    startTime: 'To be confirmed',

                    passengers: Number(data.passengers),
                    vehicleType: 'to-be-advised',

                    pickupAddress: 'To be confirmed',

                    customer: {
                        name: data.name,
                        email: data.email,
                        phone: data.phone
                    },

                    notes: [
                        `Duration: ${data.days} days`,
                        `Interests: ${data.interest}`,
                        `Pace: ${data.pace}`,
                        `Details: ${data.details}`
                    ].join('\n'),

                    totalPrice: 0
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Could not send inquiry.');
        }

        const reference =
            result.booking?.booking_reference ||
            result.booking_reference ||
            'received';

        status.textContent =
            `Thank you! Your inquiry has been received. Reference: ${reference}`;

        form.reset();

    } catch (error) {

        status.textContent =
            `Unable to send inquiry: ${error.message}. Please contact us by WhatsApp.`;

    } finally {

        if (submitButton) {
            submitButton.disabled = false;
        }
    }
});